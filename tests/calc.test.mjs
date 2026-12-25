import test from 'node:test';
import assert from 'node:assert/strict';
import { planSteps, totalNeeds, resolve, resolveChain, chainRuns, estimate, finishDate, normLevel, normBuild, nextWeeklyReset, SHELL } from '../js/core/calc.js';
import { db, char, weapon, item } from './helpers.mjs';

const MAX = { level: 90, phase: 6, skills: [10, 10, 10, 10, 10], inherent: 2, small: 4, big: 4 };
const full = (name) => totalNeeds(planSteps(db, { charId: char(name).id, current: {}, target: MAX }));

test('等級與突破階自動校正', () => {
  const caps = db.system.phaseCaps;
  assert.deepEqual(normLevel(20, 0, caps), { level: 20, phase: 0 });
  assert.deepEqual(normLevel(20, 1, caps), { level: 20, phase: 1 });
  assert.deepEqual(normLevel(21, 0, caps), { level: 21, phase: 1 });
  assert.deepEqual(normLevel(90, 0, caps), { level: 90, phase: 6 });
  assert.deepEqual(normLevel('abc', 9, caps), { level: 1, phase: 0 });
});

test('安娜 1→90 全滿：與手算總量一致', () => {
  const n = full('安娜');
  assert.equal(n.roleExp, 2438000);
  // 突破 4+6... 由遊戲表逐階相加
  assert.equal(n.items[item('掙開牢籠的鱗蛻').id], 3 + 6 + 9 + 12 + 16);
  assert.equal(n.items[item('「血與髓」').id], 4 + 8 + 12 + 16 + 20);
  // 週本：技能 7~10 級各 1（4×5）＋固有 1+1＋外圈 4
  assert.equal(n.items[item('敬明日').id], 26);
  // 凝素：技能×5、固有、節點
  assert.equal(n.items[item('雨滴蝕岩').id], 5 * 5);
  assert.equal(n.items[item('細雨蝕岩').id], 5 * 5 + 3);
  assert.equal(n.items[item('陣雨蝕岩').id], 8 * 5 + 3 + 12);
  assert.equal(n.items[item('暴雨蝕岩').id], 11 * 5 + 12);
  const skill = 1500 + 2000 + 4500 + 6000 + 16000 + 30000 + 50000 + 70000 + 100000;
  assert.equal(n.items[SHELL], 853300 + 170000 + skill * 5 + 30000 + 200000 + 400000);
});

test('所有共鳴者都能算滿，且沒有未知素材', () => {
  for (const c of db.characters) {
    const n = full(c.name);
    assert.ok(Object.keys(n.items).every((id) => db.itemById.has(Number(id))), c.name);
    assert.equal(n.roleExp, 2438000, c.name);
  }
});

test('所有武器都能算滿', () => {
  for (const w of db.weapons) {
    const lv = db.system.phaseCaps[w.breach.length];
    const n = totalNeeds(planSteps(db, { weapon: { id: w.id, current: {}, target: { level: lv, phase: w.breach.length } } }));
    assert.ok(n.weaponExp > 0 && n.items[SHELL] > 0, w.name);
  }
  const n = totalNeeds(planSteps(db, { weapon: { id: weapon('魘欲').id, current: {}, target: { level: 90 } } }));
  assert.equal(n.weaponExp, 2692400);
  assert.equal(n.items[SHELL], 2692400 * 0.4 + 330000);
});

test('分段計算相加等於一次算完', () => {
  const id = char('愛彌斯').id;
  const mid = { level: 60, phase: 4, skills: [6, 3, 8, 1, 2], inherent: 1, small: 2, big: 1 };
  const sum = (a, b) => { const n = totalNeeds([...planSteps(db, { charId: id, ...a }), ...planSteps(db, { charId: id, ...b })]); return n; };
  const once = full('愛彌斯');
  const two = sum({ current: {}, target: mid }, { current: mid, target: MAX });
  assert.equal(two.roleExp, once.roleExp);
  for (const k of Object.keys(once.items)) assert.ok(Math.abs(two.items[k] - once.items[k]) <= (Number(k) === SHELL ? 1 : 0), k);
});

test('目標低於目前時需求為零', () => {
  assert.deepEqual(planSteps(db, { charId: char('安娜').id, current: MAX, target: {} }), []);
});

test('合成只用剩餘量，逐階往上', () => {
  const rows = resolveChain([1, 2, 3, 4], { 1: 5, 2: 2, 3: 1, 4: 2 }, { 1: 20, 2: 5 });
  assert.deepEqual(rows.map((r) => [r.made, r.used, r.gap]), [[0, 15, 0], [5, 6, 0], [2, 0, 0], [0, 0, 2]]);
});

test('合成前後的低階等值守恆', () => {
  for (let t = 0; t < 500; t++) {
    const r = (n) => (t * 7919 + n * 104729) % 40;
    const need = { 1: r(1), 2: r(2), 3: r(3), 4: r(4) }, have = { 1: r(5), 2: r(6), 3: r(7), 4: r(8) };
    const rows = resolveChain([1, 2, 3, 4], need, have);
    rows.forEach((x, i) => {
      assert.ok(x.used <= Math.max(0, x.have + x.made - x.need));
      if (i) assert.equal(x.made * 3, rows[i - 1].used);
    });
  }
});

test('場數：未填掉落就不估', () => {
  const rows = [1, 2, 3, 4].map((id) => ({ id, need: 9, have: 0, gap: 9 }));
  assert.equal(chainRuns(rows, [null, null, null, null]), null);
  assert.equal(chainRuns(rows, [1, 1, 1, 1]), 9);
  assert.equal(chainRuns([{ need: 0, have: 0, gap: 0 }, { need: 0, have: 0, gap: 0 }, { need: 0, have: 0, gap: 0 }, { need: 1, have: 0, gap: 1 }], [27, 0, 0, 0]), 1);
  assert.equal(chainRuns(rows, [5, 0, 0, 0]), Math.ceil((9 + 27 + 81 + 243) / 5));
});

test('估算：缺資料時不給完成日，填齊後才給', () => {
  const need = full('安娜'), r = resolve(db, need, {});
  const e = estimate(db, r, {});
  assert.deepEqual(e.activities.filter((a) => a.runs !== null).map((a) => a.kind), ['shell']);
  assert.equal(e.activities.find((a) => a.kind === 'shell').runs, Math.ceil(need.items[SHELL] / 84000));
  assert.equal(finishDate(db, e, { now: 0 }), null);
  const e2 = estimate(db, r, { roleExp: 50000, boss: 4, weekly: 3, forgery: [4, 3, 2, 1] });
  assert.equal(e2.unknown.length, 0);
  assert.equal(e2.weeklyRuns, 9);
  const now = Date.parse('2026-12-25T12:00+08:00');
  const f = finishDate(db, e2, { now, weeklyLeft: 3 });
  assert.equal(f.byWeekly, Date.parse('2027-01-04T04:00+08:00'));
  assert.equal(f.byPlates - now, e2.plates * 6 * 60000);
});

test('週重置：週一 04:00（UTC+8）', () => {
  const t = (s) => Date.parse(s + '+08:00');
  assert.equal(nextWeeklyReset(t('2026-12-28T03:59')), t('2026-12-28T04:00'));
  assert.equal(nextWeeklyReset(t('2026-12-28T04:00')), t('2027-01-04T04:00'));
  assert.equal(nextWeeklyReset(t('2026-12-27T23:00')), t('2026-12-28T04:00'));
});

test('normBuild 補齊並夾住範圍', () => {
  assert.deepEqual(normBuild({ level: 999, skills: [99, -1], inherent: 9 }, db.system.phaseCaps),
    { level: 90, phase: 6, skills: [10, 1, 1, 1, 1], inherent: 2, small: 0, big: 0 });
});
