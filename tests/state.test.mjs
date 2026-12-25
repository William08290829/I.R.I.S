import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, sanitize } from '../js/core/state.js';
import { agenda, eventStatus, urgency, formatLeft } from '../js/core/calendar.js';
import { db, char, weapon } from './helpers.mjs';

test('空白狀態可往返', () => assert.deepEqual(sanitize(JSON.parse(JSON.stringify(emptyState())), db), emptyState()));

test('拒絕不相干的檔案', () => {
  assert.throws(() => sanitize([], db)); assert.throws(() => sanitize({ a: 1 }, db)); assert.throws(() => sanitize({ schema: 99 }, db));
});

test('濾掉未知 ID、負數與不相容武器', () => {
  const id = char('安娜').id;
  const s = sanitize({ schema: 1, inventory: { 2: 100, 999: 5, 43010001: -3 }, owned: { [id]: { chain: 9 }, 1: {} },
    plans: { [id]: { target: { level: 90 }, weapon: { id: weapon('碎骨').id } } }, calendar: { custom: [{ id: 'x"><b', name: '<img>', start: '2027-01-01', end: '2027-01-02' }, { name: '壞', start: 'x' }] } }, db);
  assert.deepEqual(s.inventory, { 2: 100 });
  assert.deepEqual(s.owned, { [id]: { chain: 6 } });
  assert.equal(s.plans[id].weapon, null);
  assert.equal(s.activeChar, id);
  assert.equal(s.calendar.custom.length, 1);
  assert.match(s.calendar.custom[0].id, /^[\w-]+$/);
  assert.deepEqual(sanitize(s, db), s);
});

test('活動資料格式正確', () => {
  const ids = new Set();
  for (const e of db.events) {
    assert.ok(!ids.has(e.id), e.id); ids.add(e.id);
    assert.ok(Number.isFinite(Date.parse(e.start)), e.id);
    if (e.end) assert.ok(Date.parse(e.end) > Date.parse(e.start), e.id);
    assert.ok(db.eventsMeta.sources[e.source], e.id);
    assert.ok(['official', 'third'].includes(e.trust), e.id);
  }
});

test('待辦依截止排序，完成與結束的會移出', () => {
  const now = Date.parse('2026-12-25T12:00+08:00');
  const a = agenda(db.events, { '40-dice': { done: true } }, now);
  assert.equal(a.todo[0].ev.id, 'tower-1207');
  assert.ok(a.todo.every((r, i) => !i || a.todo[i - 1].end <= r.end));
  assert.deepEqual(a.done.map((r) => r.ev.id), ['40-dice']);
  assert.ok(a.upcoming.some((r) => r.ev.id === '40-dream'));
  const later = agenda(db.events, {}, Date.parse('2027-03-01T00:00+08:00'));
  assert.equal(later.todo.length, 0);
});

test('截止邊界與緊急度', () => {
  const e = { start: '2027-01-01T00:00+08:00', end: '2027-01-02T00:00+08:00' };
  assert.equal(eventStatus(e, Date.parse(e.end)).phase, 'ended');
  assert.equal(eventStatus(e, Date.parse(e.end) - 1).phase, 'active');
  assert.equal(urgency(3 * 864e5, 0), 'high'); assert.equal(urgency(6 * 864e5, 0), 'mid');
  assert.equal(urgency(10 * 864e5, 30), 'high'); assert.equal(urgency(null, 5), 'none');
  assert.equal(formatLeft(864e5 + 36e5), '1 天 1 小時'); assert.equal(formatLeft(59e3 * 5), '4 分');
});
