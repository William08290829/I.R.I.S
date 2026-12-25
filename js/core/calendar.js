// 活動日曆計算：狀態、剩餘時間與排序。
import { DAY, nextWeeklyReset } from './calc.js';

export function eventStatus(ev, now) {
  const start = Date.parse(ev.start), end = ev.end ? Date.parse(ev.end) : null;
  const phase = now < start ? 'upcoming' : end !== null && now >= end ? 'ended' : 'active';
  return {
    start, end, phase,
    left: end === null ? null : end - now,
    progress: end === null || phase === 'upcoming' ? 0 : Math.min(1, (now - start) / (end - start)),
  };
}

// 緊急度：以「剩餘天數」與「自填所需時數」判斷，不替使用者評價活動價值。
export function urgency(left, hours) {
  if (left === null) return 'none';
  const days = left / DAY;
  if (days <= 3 || (hours > 0 && hours / Math.max(days, 0.01) >= 2)) return 'high';
  return days <= 7 ? 'mid' : 'low';
}

export function agenda(events, marks, now) {
  const rows = events.map((ev) => {
    const m = marks?.[ev.id] || {};
    const s = eventStatus(ev, now);
    return { ev, ...s, done: !!m.done, hours: Number(m.hours) || 0, urgency: urgency(s.phase === 'active' ? s.left : null, Number(m.hours) || 0) };
  });
  const byEnd = (a, b) => (a.end ?? Infinity) - (b.end ?? Infinity) || a.start - b.start;
  const byStart = (a, b) => a.start - b.start || byEnd(a, b);
  return {
    todo: rows.filter((r) => r.phase === 'active' && !r.done && r.end !== null).sort(byEnd),
    open: rows.filter((r) => r.phase === 'active' && !r.done && r.end === null).sort(byStart),
    upcoming: rows.filter((r) => r.phase === 'upcoming').sort(byStart),
    done: rows.filter((r) => r.phase === 'active' && r.done).sort(byEnd),
    ended: rows.filter((r) => r.phase === 'ended').sort((a, b) => b.end - a.end),
    weeklyReset: nextWeeklyReset(now),
  };
}

export function formatLeft(ms) {
  if (ms <= 0) return '已結束';
  const d = Math.floor(ms / DAY), h = Math.floor((ms % DAY) / 3600000);
  if (d >= 1) return `${d} 天 ${h} 小時`;
  const m = Math.floor((ms % 3600000) / 60000);
  return h >= 1 ? `${h} 小時 ${m} 分` : `${m} 分`;
}
