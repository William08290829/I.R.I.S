import { html, fmt } from './dom.js';
import { KIND, icon, itemIcon, numInput } from './parts.js';

export function rover({ db, state, trial, file }) {
  const { wallet: w, gacha: g } = state;
  const owned = db.characters.filter((c) => state.owned[c.id]);
  const f = (path, v, label, max) => html`<label>${label}${numInput(path, v, label, { max, ph: '—' })}</label>`;
  const have = (k) => db.items.filter((m) => m.kind === k && state.inventory[m.id]).length;
  const chained = new Set(db.chains.flat());
  const listOf = (k) => [...db.chains.filter((ch) => db.itemById.get(ch[0]).kind === k).flat().map((id) => db.itemById.get(id)), ...db.items.filter((m) => m.kind === k && !chained.has(m.id))];
  return html`<div class="page"><div class="page-head"><h1>漂泊者</h1><p>這裡的庫存是全系統唯一來源，養成計算讀寫的是同一份。</p></div>
    <div class="rover"><div>
      <section class="panel"><h2>資源與喚取</h2><div class="fields">
        ${f('wallet.astrite', w.astrite, '星聲')}${f('wallet.radiant', w.radiant, '浮金波紋（限定角色）')}${f('wallet.forging', w.forging, '鑄潮波紋（限定武器）')}${f('wallet.lustrous', w.lustrous, '喚聲渦紋（常駐）')}
        ${f('wallet.plates', w.plates, '目前結晶波片')}${f('wallet.weeklyLeft', w.weeklyLeft, '本週週本剩餘次數', db.system.weeklyLimit)}
        ${f('gacha.charPity', g.charPity, '限定角色已墊抽數', 79)}${f('gacha.weaponPity', g.weaponPity, '限定武器已墊抽數', 79)}</div>
        <label class="line"><input type="checkbox" data-act="guaranteed" ${g.charGuaranteed ? html`checked` : ''}>限定角色下次五星為大保底</label></section>
      <section><h2>持有共鳴者<small>${owned.length} 名</small></h2>
        ${owned.length ? html`<ul class="owned">${owned.map((c) => html`<li data-key="o${c.id}">${icon(db, 'role', c.id, c.name, c.rarity)}<b>${c.name}</b>
          <label>共鳴鏈 ${numInput(`owned.${c.id}.chain`, state.owned[c.id].chain, `${c.name}共鳴鏈`, { max: 6, ph: '—' })}</label></li>`)}</ul>` : html`<p class="empty">還沒有登記共鳴者。</p>`}
        <button type="button" class="btn" data-act="pick-owned">編輯持有名單</button></section></div>
    <div><section class="panel"><h2>資料保存</h2>
        <p>變更會自動存在這個瀏覽器。</p>
        ${file.supported ? html`<p class="file ${file.status}">${{ none: '尚未連結本機檔案。連結後每次變更都會同步寫入，AI 也能直接讀取這個檔案。', linked: `已同步到 ${file.name}`, paused: `${file.name} 需要重新授權才能同步`, error: file.error }[file.status]}</p>
          <div class="btns">${file.status === 'none' ? html`<button type="button" class="btn" data-act="file-new">建立同步檔案</button><button type="button" class="btn quiet" data-act="file-open">連結既有檔案</button>`
            : html`${file.status !== 'linked' ? html`<button type="button" class="btn" data-act="file-resume">重新連線</button>` : ''}<button type="button" class="btn quiet" data-act="file-unlink">解除連結</button>`}</div>`
          : html`<p>這個瀏覽器不支援同步到本機檔案，請用電腦版 Chrome 或 Edge，或手動匯出備份。</p>`}
        <div class="btns"><button type="button" class="btn quiet" data-act="export">匯出 JSON</button><label class="btn quiet">匯入 JSON<input class="sr" type="file" accept="application/json,.json" data-act="import"></label></div></section>
      <section class="panel"><h2>試算模式</h2><p>${trial ? '試算中：任何修改都不會寫回帳號，結束後全部還原。' : '想試改庫存或目標又不想影響帳號時開啟。'}</p>
        <button type="button" class="btn ${trial ? '' : 'quiet'}" data-act="trial">${trial ? '結束試算並還原' : '開始試算'}</button></section>
      <section><h2>素材庫存</h2>${['shell', 'roleExp', 'weaponExp', 'weekly', 'boss', 'forgery', 'enemy', 'collect', 'special'].map((k) => html`<details class="fold" data-key="inv-${k}"><summary>${KIND[k]}<small>已填 ${have(k)}／${listOf(k).length}</small></summary>
        <ul class="inv">${listOf(k).map((m) => html`<li>${itemIcon(db, m.id)}<span>${m.name}</span>${numInput(`inventory.${m.id}`, state.inventory[m.id] || '', `${m.name} 持有量`)}</li>`)}</ul></details>`)}</section>
    </div></div>
    <p class="fine">素材與角色資料：遊戲版本 ${db.meta.gameVersion}，建置於 ${db.meta.builtAt.slice(0, 10)}。來源：${db.meta.sources.map((s, i) => html`${i ? '；' : ''}<a href="${s.url}" target="_blank" rel="noopener">${s.name}</a>（${s.what}）`)}。遊戲圖像與名稱版權屬庫洛遊戲，本站為玩家自用的非官方工具。${db.missingIcons.size ? `有 ${fmt(db.missingIcons.size)} 個新項目來源尚無圖片，以空框顯示。` : ''}</p></div>`;
}
