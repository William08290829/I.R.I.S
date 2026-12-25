import { html, fmt, dateTime } from './dom.js';
import { KIND, icon, itemIcon, numInput, stepper } from './parts.js';
import { normBuild, normLevel, planSteps, totalNeeds, resolve, estimate, finishDate } from '../core/calc.js';

const ORDER = ['shell', 'roleExp', 'weaponExp', 'boss', 'weekly', 'forgery', 'enemy', 'collect', 'special'];
const names = (db, ids) => ids.map((id) => db.itemById.get(id).name).join('、');

export function compute(db, state, now) {
  const plan = state.plans[state.activeChar];
  if (!plan) return null;
  const steps = planSteps(db, { charId: state.activeChar, ...plan });
  const need = totalNeeds(steps), result = resolve(db, need, state.inventory), est = estimate(db, result, state.yields);
  const finish = finishDate(db, est, { now, platesNow: state.wallet.plates || 0, weeklyLeft: state.wallet.weeklyLeft ?? db.system.weeklyLimit });
  return { plan, steps, need, result, est, finish };
}
const actName = (db, a) => (a.kind === 'forgery' ? `凝素領域：${db.itemById.get(a.ids[3]).name}系列` : a.ids.length && a.kind !== 'shell' ? `${KIND[a.kind]}：${names(db, a.ids)}` : KIND[a.kind]);

export function report(db, state, now) {
  const r = compute(db, state, now), c = db.charById.get(state.activeChar), w = db.weaponById.get(r.plan.weapon?.id);
  const L = [`I.R.I.S 養成報告：${c.name}${w ? `＋${w.name}` : ''}`, `資料版本 ${db.meta.gameVersion}，產生時間 ${dateTime(now)}`, '', '【合成後缺口】'];
  for (const k of ['roleExp', 'weaponExp']) if (r.result.exp[k].gap) L.push(`${KIND[k]} ${fmt(r.result.exp[k].gap)}（需 ${fmt(r.result.exp[k].need)}，有 ${fmt(r.result.exp[k].have)}）`);
  for (const x of r.result.rows) if (x.gap) L.push(`${db.itemById.get(x.id).name} ${fmt(x.gap)}（需 ${fmt(x.need)}，有 ${fmt(x.have)}${x.made ? `，可合成 ${fmt(x.made)}` : ''}）`);
  if (L.length === 4) L.push('無，素材已足夠');
  L.push('', '【波片估算】');
  for (const a of r.est.activities) L.push(`${actName(db, a)}：${a.runs === null ? '未填每場掉落，無法估算' : `${a.runs} 場，${fmt(a.plates)} 波片`}`);
  if (r.est.activities.length) L.push(`已知合計 ${fmt(r.est.plates)} 波片${r.finish ? `，最早完成 ${dateTime(r.finish.at)}` : ''}`);
  return L.join('\n');
}

function editor(db, state, plan) {
  const c = db.charById.get(state.activeChar), caps = db.system.phaseCaps;
  const cur = normBuild(plan.current, caps), tar = normBuild(plan.target, caps);
  const pair = (label, fn) => html`<tr><th scope="row">${label}</th><td>${fn('current', cur, '目前')}</td><td>${fn('target', tar, '目標')}</td></tr>`;
  const level = (path, v, label, cp) => { const k = cp.indexOf(v.level); return html`${stepper(`${path}.level`, v.level, 1, cp[cp.length - 1], label)}
    ${k >= 0 && k < cp.length - 1 ? html`<label class="asc"><input type="checkbox" data-act="ascend" data-path="${path}" data-phase="${k}" ${v.phase > k ? html`checked` : ''}>已突破</label>` : ''}`; };
  const w = db.weaponById.get(plan.weapon?.id);
  const wcaps = w ? caps.slice(0, w.breach.length + 1) : [];
  return html`<table class="edit"><thead><tr><td></td><th scope="col">目前</th><th scope="col">目標</th></tr></thead><tbody>
    ${pair('等級', (k, v, l) => level(`plan.${k}`, v, `${l}等級`, caps))}
    ${c.skills.map((s, i) => pair(html`${s.type}<small>${s.name}</small>`, (k, v, l) => stepper(`plan.${k}.skills.${i}`, v.skills[i], 1, 10, `${l}${s.type}`)))}
    ${pair('固有技能', (k, v, l) => stepper(`plan.${k}.inherent`, v.inherent, 0, 2, `${l}固有技能`))}
    ${pair(html`屬性節點<small>內圈</small>`, (k, v, l) => stepper(`plan.${k}.small`, v.small, 0, 4, `${l}內圈節點`))}
    ${pair(html`屬性節點<small>外圈</small>`, (k, v, l) => stepper(`plan.${k}.big`, v.big, 0, 4, `${l}外圈節點`))}
    </tbody><tbody class="weap"><tr><th scope="row" colspan="3"><button type="button" class="weapon-btn" data-act="pick-weapon">${w ? html`${icon(db, 'weapon', w.id, w.name, w.rarity)}<span>${w.name}<small>更換武器</small></span>` : html`<span class="ico none"></span><span>加入武器<small>${c.weaponType}</small></span>`}</button>
      ${w ? html`<button type="button" class="link" data-act="clear-weapon">移除</button>` : ''}</th></tr>
    ${w ? html`<tr><th scope="row">武器等級</th>${['current', 'target'].map((k) => html`<td>${level(`plan.weapon.${k}`, normLevel(plan.weapon[k].level, plan.weapon[k].phase, wcaps), k === 'current' ? '目前武器等級' : '目標武器等級', wcaps)}</td>`)}</tr>` : ''}
    </tbody></table>
    <div class="btns"><button type="button" class="btn quiet" data-act="target-max">目標全滿</button><button type="button" class="btn quiet" data-act="target-current">標記目標已完成</button></div>`;
}

function matRow(db, r) {
  const m = db.itemById.get(r.id);
  return html`<tr class="${r.gap ? '' : 'ok'}" data-key="m${r.id}"><th scope="row">${itemIcon(db, r.id)}<span>${m.name}${m.from.length ? html`<small>${m.from[0]}</small>` : ''}</span></th>
    <td>${fmt(r.need)}</td><td>${numInput(`inventory.${r.id}`, r.have || '', `${m.name} 持有量`)}</td>
    <td class="made">${r.made ? `+${fmt(r.made)}` : ''}</td><td class="gap">${r.gap ? fmt(r.gap) : '足夠'}</td></tr>`;
}
function expRows(db, kind, e) {
  if (!e.need) return '';
  const top = db.items.filter((m) => m.kind === kind).sort((a, b) => b.exp - a.exp)[0];
  return html`<tr class="${e.gap ? '' : 'ok'}" data-key="${kind}"><th scope="row">${itemIcon(db, top.id)}<span>${KIND[kind]}<small>持有量在「漂泊者」的庫存填寫</small></span></th>
    <td>${fmt(e.need)}</td><td>${fmt(e.have)}</td><td class="made"></td><td class="gap">${e.gap ? html`${fmt(e.gap)}<small>約 ${fmt(Math.ceil(e.gap / top.exp))} 個${top.name}</small>` : '足夠'}</td></tr>`;
}

function yieldsForm(state) {
  const f = (k, l) => html`<label>${l}${numInput(`yields.${k}`, state.yields[k], `${l}每場平均`, { step: 'any', ph: '—' })}</label>`;
  return html`<details class="fold yields"><summary>每場平均掉落（依你的實測）</summary>
    <p class="fine">遊戲沒有公開隨機掉落量，查到的攻略數字互相不一致，所以不預填。刷 5～10 場取平均填入即可；貝幣副本固定 84,000，已內建。</p>
    <div class="fields">${f('roleExp', '共鳴者經驗（經驗值）')}${f('weaponExp', '武器經驗（經驗值）')}${f('boss', '首領素材（個）')}${f('weekly', '週本素材（個）')}</div>
    <fieldset class="fields"><legend>凝素領域（個）</legend>${['二星', '三星', '四星', '五星'].map((n, i) => html`<label>${n}${numInput(`yields.forgery.${i}`, state.yields.forgery[i], `凝素${n}每場平均`, { step: 'any', ph: '—' })}</label>`)}</fieldset></details>`;
}

export function build({ db, state, now }) {
  const ids = Object.keys(state.plans).map(Number);
  const strip = html`<div class="strip">${ids.map((id) => { const c = db.charById.get(id); return html`<button type="button" class="chip ${id === state.activeChar ? 'on' : ''}" aria-pressed="${id === state.activeChar}" data-act="activate" data-id="${id}" data-key="p${id}">${icon(db, 'role', id, c.name, c.rarity)}<span>${c.name}</span></button>`; })}
    <button type="button" class="btn" data-act="pick-char">${ids.length ? '加入共鳴者' : '選擇共鳴者'}</button></div>`;
  const r = compute(db, state, now);
  if (!r) return html`<div class="page"><div class="page-head"><h1>養成計算</h1></div>${strip}<p class="empty">選一名共鳴者，設定目前與目標等級，就會列出素材缺口與所需波片。</p></div>`;
  const c = db.charById.get(state.activeChar), { rows, exp } = r.result;
  const all = [...rows].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  // 合成鏈中即使自身不需要的低階素材，也要能填持有量，因此列在足夠區
  const short = all.filter((x) => x.gap), ok = all.filter((x) => !x.gap);
  const expShort = ['roleExp', 'weaponExp'].filter((k) => exp[k].gap), expOk = ['roleExp', 'weaponExp'].filter((k) => exp[k].need && !exp[k].gap);
  const total = all.filter((x) => x.need).length + expShort.length + expOk.length, lack = short.length + expShort.length;
  const head = html`<thead><tr><th scope="col">素材</th><th scope="col">需要</th><th scope="col">持有</th><th scope="col">合成</th><th scope="col">還缺</th></tr></thead>`;
  return html`<div class="page"><div class="page-head"><h1>養成計算</h1></div>${strip}
    <div class="build"><section class="panel who"><header>${icon(db, 'role', c.id, c.name, c.rarity)}<div><h2>${c.name}</h2><p>${c.rarity} 星・${c.element}・${c.weaponType}</p></div>
      <button type="button" class="link" data-act="remove-plan">移除此目標</button></header>${editor(db, state, r.plan)}</section>
    <section class="result"><h2>${!total ? '目標與目前相同，沒有需要的素材' : lack ? html`還缺 <b>${lack}</b> 種素材<small>共需 ${total} 種，已計入 3 合 1 合成</small>` : html`素材已足夠<small>共 ${total} 種</small>`}</h2>
      ${lack ? html`<div class="scroll"><table class="mats">${head}<tbody>${expShort.map((k) => expRows(db, k, exp[k]))}${short.map((x) => matRow(db, x))}</tbody></table></div>` : ''}
      ${ok.length || expOk.length ? html`<details class="fold" data-key="ok"><summary>已足夠或可用於合成（${ok.length + expOk.length}）</summary><div class="scroll"><table class="mats">${head}<tbody>${expOk.map((k) => expRows(db, k, exp[k]))}${ok.map((x) => matRow(db, x))}</tbody></table></div></details>` : ''}
      ${total ? html`<h2>波片估算</h2>
      ${r.est.activities.length ? html`<div class="scroll"><table class="acts"><thead><tr><th scope="col">刷取</th><th scope="col">場數</th><th scope="col">波片</th></tr></thead><tbody>${r.est.activities.map((a) => html`<tr><th scope="row">${actName(db, a)}</th><td>${a.runs === null ? '未填掉落' : fmt(a.runs)}</td><td>${a.runs === null ? '—' : fmt(a.plates)}</td></tr>`)}</tbody>
        <tfoot><tr><th scope="row">已知合計</th><td></td><td>${fmt(r.est.plates)}</td></tr></tfoot></table></div>` : html`<p>不需要再花波片。</p>`}
      <p class="finish">${r.finish ? (r.est.activities.length ? html`最早完成：<strong>${dateTime(r.finish.at)}</strong>（受${r.finish.limit === 'weekly' ? '週本次數' : '波片回復'}限制）` : '') : `${r.est.unknown.length} 項還沒有每場掉落資料，填寫後才能估算完成日。`}
        ${r.est.manual.length ? `另有 ${r.est.manual.length} 種素材需在大世界取得，不計波片。` : ''}</p>
      ${yieldsForm(state)}
      <details class="fold"><summary>計算過程（${r.steps.length} 步）</summary><div class="scroll"><table class="steps"><tbody>${r.steps.map((s) => html`<tr><th scope="row">${s.label}</th><td>${[s.roleExp && `共鳴者經驗 ${fmt(s.roleExp)}`, s.weaponExp && `武器經驗 ${fmt(s.weaponExp)}`, ...s.cost.map(([id, q]) => `${db.itemById.get(id).name} ${fmt(q)}`)].filter(Boolean).join('、')}</td></tr>`)}</tbody></table></div>
        <p class="fine">貝幣：角色經驗 ×${db.system.roleShellPerExp}、武器經驗 ×${db.system.weaponShellPerExp}。估算以期望值計，不計副本同時掉落的其他素材，也不計經驗素材溢出；波片以 ${db.system.plateMinutes} 分鐘回復 1 點、從不溢出計。</p></details>
      <button type="button" class="btn quiet" data-act="copy-report">複製文字報告</button>` : ''}
    </section></div></div>`;
}
