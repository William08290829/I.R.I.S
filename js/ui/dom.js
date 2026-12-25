// 小型樣板工具：自動跳脫、保留焦點的 DOM 更新。
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const out = (v) => (v === null || v === undefined || v === false ? '' : Array.isArray(v) ? v.map(out).join('')
  : v instanceof Safe ? v.s : String(v).replace(/[&<>"']/g, (c) => ESC[c]));
export const html = (s, ...v) => new Safe(s.reduce((a, x, i) => a + x + (i < v.length ? out(v[i]) : ''), ''));

function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName || a.id !== b.id || a.dataset?.key !== b.dataset?.key) { a.replaceWith(b); return; }
  if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
  if (a.nodeType !== 1) return;
  const was = a.getAttribute('value');
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(a.nodeName === 'DETAILS' && name === 'open')) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value && !(a.nodeName === 'DETAILS' && name === 'open')) a.setAttribute(name, value);
  const kids = [...b.childNodes];
  while (a.childNodes.length > kids.length) a.lastChild.remove();
  kids.forEach((k, i) => (a.childNodes[i] ? morph(a.childNodes[i], k) : a.append(k)));
  // 正在輸入的欄位不打斷，除非底層資料真的變了（例如結束試算、檔案同步）
  if (a.nodeName === 'INPUT' && (a !== document.activeElement || was !== b.getAttribute('value'))) {
    if (a.type === 'checkbox') a.checked = b.hasAttribute('checked');
    else if (a.type !== 'file') a.value = b.getAttribute('value') ?? '';
  }
}
export function render(root, content) {
  const t = document.createElement('template');
  t.innerHTML = String(content);
  const kids = [...t.content.childNodes];
  while (root.childNodes.length > kids.length) root.lastChild.remove();
  kids.forEach((k, i) => (root.childNodes[i] ? morph(root.childNodes[i], k) : root.append(k)));
}

export const fmt = (n) => Math.round(n).toLocaleString('zh-Hant-TW');
const D = new Intl.DateTimeFormat('zh-Hant-TW', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', weekday: 'short' });
const DT = new Intl.DateTimeFormat('zh-Hant-TW', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const date = (t) => D.format(t);
export const dateTime = (t) => DT.format(t);
