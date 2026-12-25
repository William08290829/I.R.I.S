import { html, date, dateTime } from './dom.js';
import { agenda, formatLeft } from '../core/calendar.js';
import { DAY } from '../core/calc.js';

export const allEvents = (db, state) => [...db.events, ...state.calendar.custom];
const CAT = { event: '活動', story: '劇情', login: '簽到', endgame: '週期挑戰', farm: '雙倍掉落', banner: '喚取', custom: '自訂' };

function row(db, r, state) {
  const { ev } = r, src = db.eventsMeta.sources[ev.source];
  const mark = state.calendar.marks[ev.id] || {};
  const when = r.phase === 'upcoming' ? `${formatLeft(r.start - Date.now())}後開始` : r.end === null ? '永久開放' : r.phase === 'ended' ? '已結束' : `剩 ${formatLeft(r.left)}`;
  return html`<li class="ev u-${r.urgency} ${r.done ? 'is-done' : ''}" data-key="${ev.id}">
    <label class="check"><input type="checkbox" data-act="done" data-id="${ev.id}" ${r.done ? html`checked` : ''}><span class="sr">完成 ${ev.name}</span></label>
    <div class="ev-main"><h3>${ev.name}</h3>
      <p>${CAT[ev.category]}・${dateTime(r.start)} 起${r.end ? html`，至 ${dateTime(r.end)}` : ''}</p>
      ${ev.astrite || ev.reward ? html`<p class="reward">${[ev.astrite && `星聲 ${ev.astrite}`, ev.reward].filter(Boolean).join('、')}</p>` : ''}
      ${ev.cond ? html`<p>條件：${ev.cond}</p>` : ''}
      ${src ? html`<p class="src"><a href="${src.url}" target="_blank" rel="noopener">${src.name}</a>${ev.trust === 'third' ? html`<span class="tag">時間待核</span>` : ''}${ev.note ? html`<span>${ev.note}</span>` : ''}</p>` : ''}
    </div>
    <div class="ev-side"><strong>${when}</strong>
      <label class="hours">預估 <input class="num" type="number" min="0" max="999" step="0.5" value="${mark.hours ?? ''}" placeholder="—" data-set="marks.${ev.id}.hours" aria-label="${ev.name} 預估時數"> 小時</label>
      ${ev.category === 'custom' ? html`<button type="button" class="link" data-act="del-event" data-id="${ev.id}">刪除</button>` : ''}
    </div></li>`;
}

function timeline(rows, now) {
  const from = now - 3 * DAY, to = now + 42 * DAY, pos = (t) => ((Math.min(to, Math.max(from, t)) - from) / (to - from)) * 100;
  const ticks = [];
  const first = Math.ceil((from + 8 * 3600000) / DAY) * DAY - 8 * 3600000;
  for (let t = first; t < to; t += DAY) if (new Date(t + 8 * 3600000).getUTCDay() === 1) ticks.push(t);
  return html`<div class="tl-wrap" tabindex="0" role="region" aria-label="未來六週時間軸"><div class="tl">
    <div class="tl-head">${ticks.map((t) => html`<span style="left:${pos(t).toFixed(2)}%">${date(t)}</span>`)}</div>
    <div class="tl-now" style="left:${pos(now).toFixed(2)}%"><span>現在</span></div>
    ${rows.map((r) => html`<div class="tl-row"><div class="bar u-${r.urgency} ${r.done ? 'is-done' : ''} ${r.phase}" style="left:${pos(r.start).toFixed(2)}%;width:${Math.max(1, pos(r.end) - pos(r.start)).toFixed(2)}%"></div>
      <span class="tl-name" style="${pos(r.start) > 70 ? html`right:${(100 - pos(r.start)).toFixed(2)}%;padding-right:8px` : html`left:${Math.max(pos(r.start), pos(now)).toFixed(2)}%`}">${r.ev.name}</span></div>`)}
  </div></div>`;
}

export function calendar({ db, state, now }) {
  const a = agenda(allEvents(db, state), state.calendar.marks, now);
  const horizon = now + 42 * DAY;
  const bars = [...a.todo, ...a.done, ...a.upcoming].filter((r) => r.end !== null && r.start < horizon);
  const hours = a.todo.reduce((s, r) => s + r.hours, 0), blank = a.todo.filter((r) => !r.hours).length;
  const list = (title, rows, note) => (rows.length ? html`<section><h2>${title}<small>${rows.length} 項</small></h2>${note ? html`<p class="fine">${note}</p>` : ''}<ul class="evs">${rows.map((r) => row(db, r, state))}</ul></section>` : '');
  const fold = (title, rows) => (rows.length ? html`<details class="fold"><summary>${title}（${rows.length}）</summary><ul class="evs">${rows.map((r) => row(db, r, state))}</ul></details>` : '');
  return html`<div class="page">
    <div class="page-head"><h1>活動日曆</h1><p>${a.todo.length} 項限時待完成${hours ? `，已填時數合計 ${hours} 小時` : ''}${blank && a.todo.length ? `（${blank} 項未填）` : ''}。週本次數於 ${dateTime(a.weeklyReset)} 重置，剩 ${formatLeft(a.weeklyReset - now)}。</p></div>
    ${timeline(bars, now)}
    <p class="legend"><span class="k u-high">3 天內截止，或所需時數每天超過 2 小時</span><span class="k u-mid">7 天內截止</span><span class="k u-low">其他</span></p>
    <div class="cal-cols"><div>${list('待完成', a.todo, '依截止時間排序')}${list('不限時', a.open)}</div>
    <div>${list('即將開始', a.upcoming)}
      <section><h2>新增項目</h2><form class="add" data-form="event">
        <label>名稱<input name="name" required maxlength="60"></label>
        <label>開始<input name="start" type="datetime-local" required></label>
        <label>截止<input name="end" type="datetime-local" required></label>
        <button class="btn">加入日曆</button></form><p class="fine">時間以 UTC+8 計。</p></section>
      ${fold('已完成', a.done)}${fold('已結束', a.ended)}</div></div>
    <p class="fine">${db.eventsMeta.note}</p></div>`;
}
