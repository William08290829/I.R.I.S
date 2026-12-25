import { buildDb, FILES } from './core/db.js';
import { normBuild, normLevel, raiseTo } from './core/calc.js';
import * as store from './store.js';
import { html, render } from './ui/dom.js';
import { icon } from './ui/parts.js';
import { cover } from './ui/cover.js';
import { build, report } from './ui/build.js';
import { rover } from './ui/rover.js';
import { calendar } from './ui/calendar.js';
import { mountStage, touchIris } from './ui/stage.js';

const $ = (id) => document.getElementById(id);
const PAGES = { '': ['I.R.I.S', cover], build: ['養成計算', build], rover: ['漂泊者', rover], calendar: ['活動日曆', calendar] };
let db, toastTimer;
const route = () => { const r = location.hash.replace(/^#\/?/, ''); return r in PAGES ? r : ''; };

function toast(msg) { $('toast').textContent = msg; $('toast').classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3500); }

function draw() {
  const r = route(), [title, page] = PAGES[r];
  document.title = r ? `${title}｜I.R.I.S` : 'I.R.I.S';
  document.body.dataset.page = r || 'cover';
  render($('nav'), html`<div class="nav"><a class="brand" href="#/">I.R.I.S</a><nav aria-label="主要">${Object.entries(PAGES).filter(([k]) => k).map(([k, [t]]) => html`<a href="#/${k}" ${k === r ? html`aria-current="page"` : ''}>${t}</a>`)}</nav></div>
    ${store.isTrial() ? html`<div class="banner">試算模式：修改不會保存<button type="button" class="link" data-act="trial">結束並還原</button></div>` : ''}
    ${store.notice.text ? html`<div class="banner warn">${store.notice.text}</div>` : ''}
    ${store.file.status === 'error' || store.file.status === 'paused' ? html`<div class="banner warn">${store.file.status === 'paused' ? '本機檔案同步已暫停' : store.file.error}<button type="button" class="link" data-act="file-resume">重新連線</button></div>` : ''}`);
  render($('app'), page({ db, state: store.state(), now: Date.now(), trial: store.isTrial(), file: store.file }));
  mountStage();
}

// --- 修改狀態 ---
const caps = () => db.system.phaseCaps;
const val = (v) => (v === '' ? null : Number(v));
function normPlan(s) {
  const p = s.plans[s.activeChar]; if (!p) return;
  p.current = normBuild(p.current, caps()); p.target = normBuild(p.target, caps());
  const w = p.weapon && db.weaponById.get(p.weapon.id);
  if (w) for (const k of ['current', 'target']) p.weapon[k] = normLevel(p.weapon[k].level, p.weapon[k].phase, caps().slice(0, w.breach.length + 1));
}
// 目前值提高時目標跟著提高；目標不會被調到低於目前
function lift(s) {
  const p = s.plans[s.activeChar]; if (!p) return;
  normPlan(s); p.target = raiseTo(p.target, p.current);
  if (p.weapon) { const { current: a, target: b } = p.weapon; if (b.level < a.level || (b.level === a.level && b.phase < a.phase)) p.weapon.target = { ...a }; }
}
function set(path, raw) {
  const keys = path.split('.'), v = val(raw);
  store.update((s) => {
    const whole = (max = 1e9) => (v === null || !Number.isFinite(v) ? null : Math.min(max, Math.max(0, Math.floor(v))));
    if (keys[0] === 'inventory') { const n = whole(); if (n) s.inventory[keys[1]] = n; else delete s.inventory[keys[1]]; return; }
    if (keys[0] === 'marks') { (s.calendar.marks[keys[1]] ??= { done: false, hours: null }).hours = v === null ? null : Math.min(999, Math.max(0, v)); return; }
    if (keys[0] === 'yields') { const o = keys[2] ? s.yields.forgery : s.yields; o[keys[2] ?? keys[1]] = v === null || !(v >= 0) ? null : v; return; }
    if (keys[0] === 'owned') { s.owned[keys[1]].chain = whole(6); return; }
    if (keys[0] === 'wallet') { s.wallet[keys[1]] = whole(keys[1] === 'weeklyLeft' ? db.system.weeklyLimit : 1e9); return; }
    if (keys[0] === 'gacha') { s.gacha[keys[1]] = whole(79); return; }
    let o = s.plans[s.activeChar];
    for (const k of keys.slice(1, -1)) o = o[k];
    o[keys.at(-1)] = v ?? 0;
    lift(s);
  });
}

// --- 選擇視窗 ---
let pick = null;
function drawPicker() {
  const { kind, q = '', filter = '' } = pick, s = store.state();
  const isW = kind === 'weapon', type = isW && db.charById.get(s.activeChar).weaponType;
  const pool = isW ? db.weapons.filter((w) => w.weaponType === type) : db.characters;
  const groups = isW ? [] : [...new Set(db.characters.map((c) => c.element))];
  const list = pool.filter((x) => x.name.includes(q.trim()) && (!filter || x.element === filter));
  const on = (x) => (kind === 'owned' ? !!s.owned[x.id] : isW ? s.plans[s.activeChar].weapon?.id === x.id : !!s.plans[x.id]);
  render($('picker'), html`<div class="pick"><header><h2>${{ char: '選擇共鳴者', owned: '持有的共鳴者', weapon: `選擇${type}` }[kind]}</h2><button type="button" class="btn quiet" data-act="close">${kind === 'owned' ? '完成' : '關閉'}</button></header>
    <div class="pick-tools"><input type="search" placeholder="搜尋名稱" aria-label="搜尋名稱" value="${q}" data-search>${groups.map((g) => html`<button type="button" class="pill" aria-pressed="${g === filter}" data-act="filter" data-id="${g}">${g}</button>`)}</div>
    <ul class="grid">${list.map((x) => html`<li data-key="k${x.id}"><button type="button" data-act="choose" data-id="${x.id}" class="${on(x) ? 'on' : ''}" aria-pressed="${on(x)}">${icon(db, isW ? 'weapon' : 'role', x.id, x.name, x.rarity)}<span>${x.name}</span></button></li>`)}</ul>
    ${list.length ? '' : html`<p class="empty">沒有符合的結果。</p>`}</div>`);
}
function openPicker(kind) { pick = { kind }; drawPicker(); $('picker').showModal(); $('picker').querySelector('[data-search]').value = ''; $('picker').scrollTop = 0; }

const FULL = { level: 90, phase: 6, skills: [10, 10, 10, 10, 10], inherent: 2, small: 4, big: 4 };
function choose(id) {
  if (pick.kind === 'owned') { store.update((s) => { if (s.owned[id]) delete s.owned[id]; else s.owned[id] = { chain: null }; }); drawPicker(); return; }
  store.update((s) => {
    if (pick.kind === 'char') { s.plans[id] ??= { current: normBuild({}, caps()), target: structuredClone(FULL), weapon: null }; s.activeChar = id; }
    else { const top = caps()[db.weaponById.get(id).breach.length]; s.plans[s.activeChar].weapon = { id, current: { level: 1, phase: 0 }, target: { level: top, phase: 6 } }; normPlan(s); }
  });
  $('picker').close();
}

const ACT = {
  iris: (e, ev) => touchIris(ev),
  step: (e) => set(e.dataset.path, e.dataset.to),
  activate: (e) => store.update((s) => { s.activeChar = Number(e.dataset.id); }),
  'pick-char': () => openPicker('char'), 'pick-weapon': () => openPicker('weapon'), 'pick-owned': () => openPicker('owned'),
  close: () => $('picker').close(),
  filter: (e) => { pick.filter = pick.filter === e.dataset.id ? '' : e.dataset.id; drawPicker(); },
  choose: (e) => choose(Number(e.dataset.id)),
  'clear-weapon': () => store.update((s) => { s.plans[s.activeChar].weapon = null; }),
  'remove-plan': () => { const n = db.charById.get(store.state().activeChar).name; if (confirm(`移除 ${n} 的養成目標？庫存不受影響。`)) store.update((s) => { delete s.plans[s.activeChar]; s.activeChar = Number(Object.keys(s.plans)[0]) || null; }); },
  'target-max': () => store.update((s) => { const p = s.plans[s.activeChar]; p.target = structuredClone(FULL); if (p.weapon) p.weapon.target = { level: 90, phase: 6 }; normPlan(s); }),
  'target-current': () => { if (confirm('把「目前」更新為目標值？庫存不會自動扣除，請另外更新。')) store.update((s) => { const p = s.plans[s.activeChar]; p.current = structuredClone(p.target); if (p.weapon) p.weapon.current = { ...p.weapon.target }; }); },
  'copy-report': async () => { try { await navigator.clipboard.writeText(report(db, store.state(), Date.now())); toast('已複製文字報告'); } catch { toast('瀏覽器不允許寫入剪貼簿'); } },
  trial: () => store.setTrial(!store.isTrial()),
  export: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([store.exportText()], { type: 'application/json' })); a.download = `iris-account-${new Date(Date.now() + 288e5).toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); },
  'file-new': () => store.linkFile(false), 'file-open': () => store.linkFile(true), 'file-resume': () => store.resumeFile(), 'file-unlink': () => store.unlinkFile(),
  'del-event': (e) => { if (confirm('刪除這個自訂項目？')) store.update((s) => { s.calendar.custom = s.calendar.custom.filter((x) => x.id !== e.dataset.id); delete s.calendar.marks[e.dataset.id]; }); },
};
const CHANGE = {
  done: (e) => store.update((s) => { (s.calendar.marks[e.dataset.id] ??= { done: false, hours: null }).done = e.checked; }),
  ascend: (e) => store.update((s) => { let o = s.plans[s.activeChar]; for (const k of e.dataset.path.split('.').slice(1)) o = o[k]; o.phase = Number(e.dataset.phase) + (e.checked ? 1 : 0); lift(s); }),
  guaranteed: (e) => store.update((s) => { s.gacha.charGuaranteed = e.checked; }),
  import: async (e) => {
    const f = e.files[0]; e.value = ''; if (!f) return;
    try { const o = JSON.parse(await f.text()); if (confirm('匯入會取代目前的帳號資料，要繼續嗎？')) { store.replaceAll(o); toast('匯入完成'); } }
    catch (err) { toast(`匯入失敗：${err instanceof SyntaxError ? '檔案不是有效的 JSON' : err.message}`); }
  },
};

document.addEventListener('click', (ev) => { const e = ev.target.closest('button[data-act]'); if (e) ACT[e.dataset.act]?.(e, ev); if (ev.target === $('picker')) $('picker').close(); });
document.addEventListener('change', (ev) => {
  const e = ev.target;
  if (e.dataset.set) { set(e.dataset.set, e.value); e.value = e.getAttribute('value') ?? ''; }
  else if (e.dataset.act) CHANGE[e.dataset.act]?.(e);
});
document.addEventListener('input', (ev) => { if ('search' in ev.target.dataset) { pick.q = ev.target.value; drawPicker(); } });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.dataset?.set) ev.target.blur(); });
document.addEventListener('wheel', () => { if (document.activeElement?.type === 'number') document.activeElement.blur(); }, { passive: true });
document.addEventListener('submit', (ev) => {
  const form = ev.target; if (form.dataset.form !== 'event') return;
  ev.preventDefault();
  const d = new FormData(form), start = Date.parse(`${d.get('start')}+08:00`), end = Date.parse(`${d.get('end')}+08:00`);
  if (!(end > start)) return toast('截止時間要晚於開始時間');
  store.update((s) => s.calendar.custom.push({ id: `c-${Date.now().toString(36)}`, name: d.get('name').trim() || '未命名', category: 'custom', start: new Date(start).toISOString(), end: new Date(end).toISOString() }));
  form.reset();
});

try {
  const raw = Object.fromEntries(await Promise.all(FILES.map(async (f) => { const r = await fetch(`data/${f}.json`, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${f}.json：HTTP ${r.status}`); return [f, await r.json()]; })));
  db = buildDb(raw);
  await store.init(db);
  store.subscribe(draw);
  addEventListener('hashchange', () => { if ($('picker').open) $('picker').close(); draw(); scrollTo(0, 0); $('app').focus({ preventScroll: true }); });
  setInterval(() => { if (!document.hidden) draw(); }, 60000);
  draw();
} catch (e) {
  render($('app'), html`<p class="empty">資料載入失敗（${e.message}）。${location.protocol === 'file:' ? '請不要直接開啟 index.html，改用 python3 -m http.server 8080 後連到 http://localhost:8080。' : '請重新整理，若持續發生請檢查 data 資料夾。'}</p>`);
}
