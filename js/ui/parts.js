// 共用元件
import { html } from './dom.js';
export const KIND = {
  shell: '貝幣', roleExp: '共鳴者經驗', weaponExp: '武器經驗', boss: '首領素材', weekly: '週本素材',
  forgery: '凝素領域', enemy: '敵人掉落', collect: '地區特產', special: '特殊取得',
};
export const icon = (db, kind, id, name, rarity) => {
  const key = `${kind}/${id}`;
  return db.missingIcons.has(key)
    ? html`<span class="ico r${rarity} none" title="${name}（來源尚無圖片）"></span>`
    : html`<span class="ico r${rarity}"><img src="assets/img/${key}.webp" alt="" width="64" height="64" loading="lazy" decoding="async"></span>`;
};
export const itemIcon = (db, id) => { const m = db.itemById.get(id); return icon(db, 'item', id, m.name, m.rarity); };
export const numInput = (path, value, label, opt = {}) => html`<input class="num" type="number" inputmode="${opt.step ? 'decimal' : 'numeric'}" min="0" ${opt.max !== undefined ? html`max="${opt.max}"` : ''} step="${opt.step || 1}" value="${value ?? ''}" placeholder="${opt.ph ?? '0'}" aria-label="${label}" data-set="${path}">`;
export const stepper = (path, value, lo, hi, label) => html`<span class="step">
  <button type="button" data-act="step" data-path="${path}" data-to="${value - 1}" ${value <= lo ? 'disabled' : ''} aria-label="${label}減一">−</button>
  <input type="number" inputmode="numeric" min="${lo}" max="${hi}" value="${value}" aria-label="${label}" data-set="${path}">
  <button type="button" data-act="step" data-path="${path}" data-to="${value + 1}" ${value >= hi ? 'disabled' : ''} aria-label="${label}加一">＋</button></span>`;
