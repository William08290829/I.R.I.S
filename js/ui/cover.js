import { html } from './dom.js';
import { agenda, formatLeft } from '../core/calendar.js';
import { allEvents } from './calendar.js';

export function cover({ db, state, now }) {
  const a = agenda(allEvents(db, state), state.calendar.marks, now);
  const plans = Object.keys(state.plans).length;
  const next = a.todo[0];
  return html`<section class="cover">
    <div class="cover-text">
      <h1>I.R.I.S</h1>
      <p class="lead">${next ? html`最近截止：<strong>${next.ev.name}</strong>，剩 ${formatLeft(next.left)}` : '目前沒有未完成的限時項目'}</p>
      <nav class="entries" aria-label="功能">
        <a href="#/build" data-glyph="build"><b>養成計算</b><span>${plans ? `${plans} 名共鳴者的養成目標` : '選一名共鳴者，算出素材缺口'}</span></a>
        <a href="#/rover" data-glyph="rover"><b>漂泊者</b><span>庫存、持有角色、喚取狀態與備份</span></a>
        <a href="#/calendar" data-glyph="calendar"><b>活動日曆</b><span>${a.todo.length} 項待完成，${a.upcoming.length} 項即將開始</span></a>
      </nav>
      <p class="fine">資料版本 ${db.meta.gameVersion}，活動核對於 ${db.eventsMeta.checkedAt}</p>
    </div>
    <figure class="portrait"><button type="button" data-act="iris" aria-label="和 I.R.I.S. 互動"><canvas id="iris" width="150" height="166"></canvas></button>
      <figcaption>點點看她的頭、身體或腳。造型取自《鳴潮》I.R.I.S.，© KURO GAMES</figcaption></figure>
  </section>`;
}
