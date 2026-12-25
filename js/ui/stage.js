// 封面人偶的互動：視線跟隨、懸停揮手、點擊反應、指到功能時展示、久未操作會睡著。
import { W, H, draw } from './sprite.js';

const HOLD = { wave: 1.8, poke: 1.5, cheer: 2.1, kick: 2.2, read: 5, guitar: 7 }; // 各姿勢持續秒數
const BODY = ['guitar', 'read', 'cheer'];
const SLEEP_AFTER = 45, FPS = 12;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const now = () => performance.now() / 1000;
let canvas = null, ctx, img, raf = 0, last = 0, turn = 0, wired = false;
const s = { pose: 'idle', from: 0, glyph: null, tx: 0, ty: 0, x: 0, y: 0, active: 0, waved: -99, blinkAt: 3 };

const setPose = (p) => { s.pose = p; s.from = now(); };
const current = () => canvas?.isConnected;

function paint(t) {
  const c = calm.matches;
  draw({ pose: s.pose, t: c ? 1.1 : t, since: c ? 0.25 : t - s.from, lookX: s.x, lookY: s.y, blink: !c && t > s.blinkAt, glyph: s.glyph }, img.data);
  ctx.putImageData(img, 0, 0);
  canvas.dataset.pose = s.pose;
}
function tick() {
  raf = 0;
  if (!current()) return;
  raf = requestAnimationFrame(tick);
  const t = now();
  if (t - last < 1 / FPS) return;
  last = t;
  if (HOLD[s.pose] && t - s.from > HOLD[s.pose]) setPose(s.glyph ? 'search' : 'idle');
  if (s.pose === 'idle' && t - s.active > SLEEP_AFTER) setPose('sleep');
  const k = calm.matches ? 1 : 0.35;
  s.x += (s.tx - s.x) * k; s.y += (s.ty - s.y) * k;
  if (t > s.blinkAt + 0.16) s.blinkAt = t + 2 + Math.random() * 3.5;
  paint(t);
}
function resize() {
  if (!current()) return;
  const box = canvas.closest('figure').parentElement, wide = innerWidth > 980, dpr = devicePixelRatio || 1;
  const w = wide ? (box.clientWidth - 96) * 0.534 : box.clientWidth - 48, h = wide ? innerHeight - 190 : innerHeight * 0.55;
  // 對齊裝置像素，避免像素格大小不一
  const k = Math.max(1, Math.floor(Math.min(w / W, h / H) * dpr) / dpr);
  document.documentElement.style.setProperty('--iris', k);
}
function wake() { s.active = now(); if (s.pose === 'sleep') setPose('poke'); }

function wire() {
  wired = true;
  addEventListener('pointermove', (e) => {
    if (!current()) return;
    wake();
    const r = canvas.getBoundingClientRect(), lim = (v) => Math.max(-1, Math.min(1, v));
    s.tx = lim((e.clientX - r.left - r.width / 2) / (innerWidth * 0.35)); s.ty = lim((e.clientY - r.top - r.height * 0.3) / (innerHeight * 0.45));
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { s.tx = s.ty = 0; });
  addEventListener('resize', resize);
  const show = (e) => { const a = current() && e.target.closest?.('.entries a'); if (a) { wake(); s.glyph = a.dataset.glyph; setPose('search'); } };
  const hide = (e) => { if (s.glyph && !e.relatedTarget?.closest?.('.entries a')) { s.glyph = null; if (s.pose === 'search') setPose('idle'); } };
  document.addEventListener('pointerover', show); document.addEventListener('focusin', show);
  document.addEventListener('pointerout', hide); document.addEventListener('focusout', hide);
}

export function mountStage() {
  const el = document.getElementById('iris');
  if (!el) { canvas = null; return; }
  if (el !== canvas) {
    canvas = el; ctx = el.getContext('2d'); img = ctx.createImageData(W, H);
    s.active = now(); s.glyph = null; setPose('idle');
    el.parentElement.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && s.pose === 'idle' && now() - s.waved > 6) { s.waved = now(); setPose('wave'); } });
    if (!wired) wire();
    resize(); paint(now());
  }
  if (!raf) raf = requestAnimationFrame(tick);
}

// 點頭會害羞；點身體輪流彈吉他、讀文獻、舉手歡呼；點腿會晃腳。鍵盤觸發視為點身體。
export function touchIris(ev) {
  if (!current()) return;
  const r = canvas.getBoundingClientRect(), y = ev.detail ? ((ev.clientY - r.top) / r.height) * H : H / 2;
  s.active = now();
  setPose(y < 68 ? 'poke' : y > 122 ? 'kick' : BODY[turn++ % BODY.length]);
}
