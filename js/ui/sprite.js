// I.R.I.S. 像素人偶：以低解析度畫布逐部位繪製，姿勢由參數控制。純運算、不碰 DOM，方便測試。
export const W = 150, H = 166;
const C = {
  hair0: '#1f5a78', hair1: '#3a93b1', hair2: '#63c3d6', hair3: '#94e0e8', hair4: '#cdf6f3',
  skin0: '#8d5262', skin1: '#f0bfae', skin2: '#fde5d8', blush: '#f2a09c', mouth: '#a8485a',
  navy0: '#0f1524', navy1: '#232d44', navy2: '#34435f', navy3: '#4d6085', teal: '#36a596',
  black0: '#090a10', black1: '#171923', black2: '#292c3a', gold1: '#b9862f', gold2: '#f3cf68',
  lime0: '#77852a', lime1: '#bccb3a', lime2: '#e9f283', lav0: '#7a76a4', lav1: '#b9b4d8', lav2: '#e4e1f4',
  sock0: '#a094b8', sock1: '#cfc2d6', sock2: '#f6ecef', white0: '#8f8aa3', white1: '#d5cfda', white2: '#fbf8f7', orange: '#e27a34', red: '#dc3a45', sky: '#8fd6ef',
  eye0: '#152a45', eye1: '#2f7fae', eye2: '#6fd0e6', wood0: '#5a2c1c', wood1: '#a75a2c', wood2: '#d98a45', steel: '#dfe4ee',
  disc: '#22383f', disc2: '#294850', bench0: '#0c1220', bench1: '#1d2740', bench2: '#2e3d62', bench3: '#6d86c4', holo0: '#3f7f74', holo1: '#a9e06a', holo2: '#ecffb0',
};
const names = Object.keys(C), id = Object.fromEntries(names.map((n, i) => [n, i + 1]));
const rgb = [[0, 0, 0], ...names.map((n) => [1, 3, 5].map((i) => parseInt(C[n].slice(i, i + 2), 16)))];
const R = Math.round;

class Layer {
  constructor() { this.a = new Uint8Array(W * H); }
  px(c, ...p) { for (let i = 0; i < p.length; i += 2) { const x = R(p[i]), y = R(p[i + 1]); if (x >= 0 && x < W && y >= 0 && y < H) this.a[y * W + x] = id[c]; } return this; }
  rect(c, x, y, w, h) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(c, x + i, y + j); return this; }
  poly(c, p) {
    let lo = Infinity, hi = -Infinity;
    for (let i = 1; i < p.length; i += 2) { lo = Math.min(lo, p[i]); hi = Math.max(hi, p[i]); }
    for (let y = Math.floor(lo); y <= hi; y++) {
      const xs = [], s = y + 0.5;
      for (let i = 0; i < p.length; i += 2) {
        const x1 = p[i], y1 = p[i + 1], x2 = p[(i + 2) % p.length], y2 = p[(i + 3) % p.length];
        if (y1 <= s !== y2 <= s) xs.push(x1 + ((s - y1) / (y2 - y1)) * (x2 - x1));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = R(xs[i]); x < R(xs[i + 1]); x++) this.px(c, x, y);
    }
    return this;
  }
  line(c, ...p) {
    for (let i = 0; i + 3 < p.length; i += 2) {
      const n = Math.max(Math.abs(p[i + 2] - p[i]), Math.abs(p[i + 3] - p[i + 1]), 1);
      for (let k = 0; k <= n; k++) this.px(c, p[i] + ((p[i + 2] - p[i]) * k) / n, p[i + 1] + ((p[i + 3] - p[i + 1]) * k) / n);
    }
    return this;
  }
  ell(c, cx, cy, rx, ry) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.02) this.px(c, x, y); return this; }
  limb(c, x0, y0, x1, y1, w0, w1) { const n = Math.max(1, Math.hypot(x1 - x0, y1 - y0) * 1.5); for (let k = 0; k <= n; k++) { const t = k / n, w = (w0 + (w1 - w0) * t) / 2; this.ell(c, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, w, w); } return this; }
  // 疊到畫面上，並在外圍補一圈描邊；shift(y) 讓整列位移，用來做傾斜與擺動
  to(out, line, shift = () => 0, dy = 0) {
    const { a } = this, at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : a[y * W + x]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let v = at(x, y);
      if (!v && line && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) v = id[line];
      if (!v) continue;
      const X = x + R(shift(y)), Y = y + dy;
      if (X >= 0 && X < W && Y >= 0 && Y < H) out.a[Y * W + X] = v;
    }
  }
}
const mirror = (p) => p.map((v, i) => (i % 2 ? v : 150 - v));

// --- 部位 ---
function bench(out) {
  const l = new Layer();
  l.rect('bench2', 4, 122, 142, 5).rect('bench3', 4, 122, 142, 1).rect('bench1', 6, 127, 138, 14).rect('bench2', 6, 132, 138, 1).rect('bench0', 6, 138, 138, 1);
  l.rect('bench0', 40, 133, 1, 5).rect('bench0', 109, 133, 1, 5).rect('lime0', 112, 135, 8, 1).rect('lime1', 122, 135, 3, 1).to(out, 'bench0');
}
// 披在肩上的外套：袖子空垂，往兩側攤開
function coat(out, sway) {
  const l = new Layer(), f = (y) => (y > 96 ? (sway * (y - 96)) / 22 : 0);
  l.poly('navy1', [58, 69, 51, 74, 49, 90, 39, 101, 9, 116, 6, 121, 18, 132, 38, 123, 54, 112, 64, 98, 64, 76]).poly('navy2', [53, 74, 57, 76, 55, 92, 44, 104, 15, 119, 11, 117, 40, 101, 50, 90]);
  l.line('navy3', 52, 76, 50, 90, 40, 101, 12, 115).line('gold1', 12, 116, 20, 127).px('gold2', 10, 116, 11, 116, 10, 117, 11, 117).line('teal', 8, 121, 17, 130);
  l.poly('navy1', [92, 69, 99, 74, 102, 90, 113, 106, 138, 122, 145, 136, 139, 137, 122, 124, 102, 116, 88, 100, 86, 76]).poly('navy2', [97, 74, 93, 76, 96, 92, 108, 108, 134, 125, 136, 122, 112, 106, 101, 90]);
  l.line('navy3', 98, 76, 101, 90, 112, 106, 134, 120).line('gold1', 137, 123, 133, 131).px('gold2', 135, 120, 136, 120, 135, 121, 136, 121);
  l.to(out, 'navy0', f);
}
// 翹腳：後腿踩向左下，前腿從右側跨過來；kick 讓前腿的小腿晃動
function legs(out, kick) {
  new Layer().poly('sock0', [58, 100, 76, 100, 100, 117, 95, 126, 74, 130, 50, 128, 43, 118]).poly('sock1', [74, 104, 96, 117, 90, 123, 78, 125]).to(out, 'lav0');
  const a = new Layer(), sa = new Layer();
  a.poly('sock2', [48, 121, 53, 115, 62, 114, 65, 123, 62, 135, 56, 150, 48, 150, 47, 134]).poly('sock1', [59, 114, 65, 123, 62, 135, 56, 150, 53, 150, 57, 134, 59, 124]).px('blush', 52, 119, 53, 118, 54, 118).to(out, 'lav0');
  sa.poly('black1', [47, 147, 57, 148, 58, 153, 57, 158, 38, 158, 36, 156, 38, 153, 44, 151]).poly('sock2', [49, 146, 55, 146, 55, 150, 50, 150]).line('black2', 40, 154, 47, 152).px('white1', 42, 155, 43, 155).line('black0', 37, 157, 57, 157).to(out, 'navy3');
  const b = new Layer(), sb = new Layer(), g = (y) => (y > 114 ? (kick * (y - 114)) / 38 : 0), up = -R(Math.abs(kick) / 3);
  b.poly('sock2', [57, 108, 61, 101, 69, 100, 75, 105, 79, 119, 89, 147, 81, 149, 67, 128, 59, 115]).poly('sock1', [58, 113, 67, 128, 81, 149, 84, 148, 71, 126, 62, 111]).px('blush', 65, 104, 66, 104, 67, 104, 66, 105).to(out, 'lav0', g, up);
  sb.poly('black1', [79, 146, 88, 145, 92, 149, 99, 152, 101, 155, 100, 157, 82, 157, 80, 152]).poly('sock2', [80, 144, 87, 144, 88, 148, 82, 149]).line('black2', 89, 150, 97, 153).px('white1', 94, 154, 95, 154).line('black0', 82, 156, 100, 156).to(out, 'navy3', g, up);
}
function skirt(out, sway) {
  const f = (y) => (y > 108 ? (sway * (y - 108)) / 16 : 0);
  const p = new Layer();
  p.poly('white2', [64, 94, 86, 94, 104, 108, 124, 122, 112, 124, 92, 117, 76, 106, 62, 105, 50, 112, 40, 123, 26, 122, 46, 104]);
  for (const [x, y] of [[96, 117], [102, 119], [108, 121], [114, 122], [32, 121], [44, 117]]) p.px('white1', x, y, x, y + 1);
  p.to(out, 'white0', f);
  const d = new Layer();
  d.poly('black1', [64, 88, 86, 88, 102, 106, 121, 119, 110, 121, 92, 113, 76, 102, 62, 101, 48, 108, 38, 120, 29, 119, 46, 102]);
  d.poly('black2', [84, 94, 90, 98, 108, 116, 102, 115, 90, 106]).line('orange', 45, 109, 40, 116);
  d.line('gold1', 72, 94, 78, 99, 84, 100, 92, 108, 104, 115).line('gold1', 82, 92, 88, 96, 88, 101, 96, 107, 108, 115).px('gold2', 84, 100, 88, 101).line('gold1', 58, 97, 52, 102, 44, 107, 36, 116);
  d.to(out, 'black0', f);
}
function body(out) {
  const d = new Layer();
  d.poly('black1', [64, 76, 86, 76, 86, 97, 64, 97]).line('gold1', 69, 86, 73, 90, 73, 96).line('gold1', 81, 86, 77, 90, 77, 96).to(out, 'black0');
  for (const m of [(q) => q, mirror]) {
    const c = new Layer();
    c.poly('navy2', m([66, 69, 58, 71, 56, 80, 57, 100, 62, 104, 65, 98, 65, 90, 67, 82, 71, 76])).line('navy3', ...m([60, 73, 60, 82])).line('teal', ...m([68, 72, 64, 82, 65, 92]));
    c.to(out, 'navy0');
  }
  const t = new Layer();
  t.poly('lav2', [68, 68, 82, 68, 80, 82, 75, 87, 70, 82]).poly('white2', [66, 74, 70, 76, 76, 86, 74, 88, 68, 82]).poly('white1', [84, 74, 80, 76, 74, 87, 77, 87, 82, 82]);
  t.poly('gold1', [74, 74, 77, 74, 78, 82, 75, 85, 73, 82]).line('gold2', 75, 74, 75, 83).to(out, 'navy0');
  new Layer().rect('white2', 85, 84, 4, 2).px('red', 88, 86, 89, 86, 88, 87).px('sky', 85, 87, 86, 87).to(out);
}
function bow(out) {
  const b = new Layer();
  for (const m of [(q) => q, mirror]) b.poly('lime1', m([65, 67, 74, 70, 74, 74, 65, 77])).line('lime2', ...m([66, 69, 72, 71])).line('lime2', ...m([66, 73, 71, 73])).line('lime0', ...m([66, 76, 71, 74]));
  b.ell('gold1', 75, 72, 2, 2).px('gold2', 74, 71, 75, 71, 74, 72).to(out, 'lime0');
}
const ARM = { // 肩膀相對座標：手肘、手掌（x 往外為正）
  cheek: [15, 97, 11, 60], lap: [27, 97, -17, 103], rest: [19, 94, 6, 103], wave: [26, 84, 33, 64], palm: [27, 93, 35, 77],
  strum: [23, 90, 4, 97], fret: [24, 87, 33, 81], up: [29, 74, 34, 51], shy: [20, 86, 9, 82], hold: [23, 94, 12, 93],
};
function arm(out, side, pose, wag = 0) {
  const [ex, ey, hx, hy] = ARM[pose], X = (x) => 75 + side * x, wx = hx + wag, l = new Layer();
  const len = Math.hypot(wx - ex, hy - ey), q = 1 - 6 / len, far = q + 1.5 / len;
  l.limb('lav2', X(17), 77, X(ex), ey, 8, 9).limb('lav2', X(ex), ey, X(ex + (wx - ex) * q), ey + (hy - ey) * q, 9, 7);
  l.limb('lav1', X(ex) + 2, ey + 2, X(ex + (wx - ex) * 0.6) + 2, ey + (hy - ey) * 0.6 + 1, 4, 3);
  l.limb('white2', X(ex + (wx - ex) * q), ey + (hy - ey) * q, X(ex + (wx - ex) * far), ey + (hy - ey) * far, 6, 6);
  l.to(out, 'lav0');
  const h = new Layer();
  h.ell('skin2', X(wx), hy, 3, 3);
  if (pose === 'wave' || pose === 'up') h.line('skin2', X(wx - 2), hy - 5, X(wx - 1), hy - 2).line('skin2', X(wx), hy - 6, X(wx), hy - 2).line('skin2', X(wx + 2), hy - 5, X(wx + 2), hy - 2).line('skin2', X(wx - 4), hy - 1, X(wx - 3), hy);
  if (pose === 'palm') h.line('skin2', X(wx - 1), hy - 2, X(wx + 5), hy - 3).line('skin1', X(wx), hy + 1, X(wx + 3), hy);
  if (pose === 'cheek') { for (const [i, n] of [[4, 5], [2, 8], [0, 8], [-2, 6]]) h.line('skin2', X(wx + i), hy - n, X(wx + i), hy); h.line('skin1', X(wx + 1), hy - 6, X(wx + 1), hy - 2).line('skin1', X(wx - 1), hy - 5, X(wx - 1), hy - 2); }
  if (pose === 'lap') h.line('skin2', X(wx - 7), hy + 2, X(wx), hy).line('skin2', X(wx - 6), hy + 3, X(wx), hy + 1).line('skin2', X(wx - 5), hy, X(wx), hy - 1);
  h.px('skin1', X(wx) + 1, hy + 2, X(wx) + 2, hy + 1).to(out, 'skin0');
  // 肩部與唱片徽章
  const s = new Layer();
  s.poly('navy2', [X(9), 69, X(15), 70, X(21), 75, X(22), 81, X(13), 82, X(10), 76]).line('navy3', X(14), 71, X(20), 76).line('gold2', X(12), 70, X(12), 74).line('gold1', X(13), 70, X(13), 74);
  s.to(out, 'navy0');
  new Layer().ell('white2', X(18), 78, 3, 3).px('sky', X(17), 76, X(16), 77).px('blush', X(19), 80, X(20), 79).px('gold1', X(18), 78).to(out, 'white0');
}
function hairBack(out, f, dy, swing) {
  const l = new Layer();
  l.poly('hair1', [53, 34, 97, 34, 101, 50, 102, 57, 105, 61, 109, 61, 106, 66, 101, 69, 95, 69, 89, 66, 61, 66, 55, 69, 49, 69, 44, 66, 41, 61, 45, 61, 48, 57, 49, 50]);
  l.poly('hair0', [60, 50, 90, 50, 90, 67, 60, 67]);
  for (const m of [(q) => q, mirror]) l.poly('hair2', m([49, 50, 53, 50, 53, 62, 50, 66, 46, 65, 43, 62, 47, 62, 50, 58])).line('hair3', ...m([50, 54, 50, 60, 47, 63])).line('hair0', ...m([54, 58, 54, 63, 51, 67]));
  l.to(out, 'hair0', (y) => f(y) + (y > 56 ? (swing * (y - 56)) / 8 : 0), dy);
}
function face(out, f, dy, o) {
  new Layer().rect('skin1', 71, 62, 8, 8).to(out, 'skin0', undefined, 0);
  const l = new Layer();
  l.poly('skin2', [56, 34, 95, 34, 96, 50, 94, 56, 88, 61, 79, 66, 72, 66, 63, 61, 57, 56, 55, 50]);
  l.poly('skin1', [56, 44, 80, 44, 78, 51, 56, 51]);
  // 眼睛（畫面右側露出；左側藏在瀏海後，驚訝時才看得到）
  const eye = (cx) => {
    const { ex, ey } = o;
    if (o.eyes === 'closed') l.line('eye0', cx - 4, 50, cx - 2, 51, cx + 2, 51, cx + 4, 50);
    else if (o.eyes === 'happy') l.line('eye0', cx - 4, 51, cx - 1, 48, cx + 1, 48, cx + 4, 51);
    else if (o.eyes === 'tight') l.line('eye0', cx + 3, 46, cx - 2, 49, cx + 3, 52);
    else {
      l.rect('white2', cx - 4, 46, 9, 7).rect('eye1', cx - 2 + ex, 45 + ey, 5, 8).rect('eye0', cx - 2 + ex, 45 + ey, 5, 3).rect('eye0', cx + ex, 48 + ey, 1, 2).px('eye2', cx - 1 + ex, 51 + ey, cx + ex, 51 + ey, cx + 1 + ex, 51 + ey, cx + ex, 52 + ey, cx + 1 + ex, 50 + ey).rect('white2', cx - 2 + ex, 46 + ey, 2, 2).px('white2', cx + 2 + ex, 50 + ey);
      l.line('eye0', cx - 4, 45, cx + 4, 44).line('eye0', cx - 3, 44, cx + 3, 43).px('eye0', cx + 5, 45, cx + 5, 46, cx + 6, 44).line('skin0', cx - 2, 53, cx + 2, 53);
      if (o.eyes === 'half') l.rect('skin2', cx - 4, 43, 9, 4).line('eye0', cx - 4, 47, cx + 5, 46);
    }
  };
  eye(87); if (o.eyes === 'tight') eye(63);
  l.line('hair0', 83, 40, 90, 39);
  l.px('blush', 90, 56, 91, 56, 92, 55, 89, 57, 90, 57, 62, 56, 63, 56, 61, 55);
  if (o.shy) l.rect('blush', 87, 55, 6, 2).rect('blush', 60, 55, 6, 2);
  if (o.mouth === 'open') l.rect('mouth', 74, 58, 5, 3).px('blush', 75, 60, 76, 60, 77, 60);
  else if (o.mouth === 'o') l.rect('mouth', 75, 58, 2, 3);
  else if (o.mouth === 'wavy') l.px('mouth', 73, 59, 74, 58, 75, 59, 76, 59, 77, 58, 78, 59);
  else l.px('mouth', 73, 58, 74, 59, 75, 59, 76, 59, 77, 59, 78, 58);
  l.to(out, 'skin0', f, dy);
}
function hairFront(out, f, dy, swing, bounce) {
  const l = new Layer(), b = bounce;
  // 頭頂與瀏海：畫面左側長瀏海蓋住一隻眼
  l.poly('hair2', [75, 18, 88, 20, 97, 28, 101, 40, 100, 56, 97, 64, 94, 61, 95, 52, 93, 43, 89, 35, 83, 30, 84, 40, 82, 49 + b, 80, 52 + b, 74, 53 + b, 73, 51 + b, 71, 54 + b, 65, 54 + b, 64, 52 + b, 62, 53 + b, 57, 52 + b, 56, 61, 53, 64, 50, 56, 49, 40, 53, 28, 62, 20]);
  l.poly('hair3', [74, 20, 80, 21, 80, 32, 78, 46 + b, 75, 48 + b, 76, 34]).poly('hair3', [66, 21, 71, 20, 70, 34, 68, 47 + b, 64, 46 + b, 64, 32]).poly('hair3', [89, 24, 95, 30, 98, 40, 98, 48, 95, 40, 90, 31]);
  l.poly('hair3', [55, 30, 60, 23, 58, 34, 56, 46, 53, 46]);
  l.line('hair1', 76, 19, 73, 26, 72, 40, 71, 50 + b).line('hair1', 77, 19, 82, 26, 84, 31).line('hair1', 62, 24, 60, 34, 60, 49 + b).line('hair1', 86, 23, 93, 32, 97, 44, 98, 56).line('hair1', 51, 38, 52, 54);
  l.line('hair4', 65, 27, 70, 25).line('hair4', 74, 25, 79, 26).line('hair4', 57, 31, 59, 29).line('hair4', 90, 28, 93, 32).px('hair4', 66, 28, 67, 28, 75, 26, 76, 26);
  l.to(out, 'hair0', (y) => f(y) + (y > 50 ? (swing * (y - 50)) / 14 : 0), dy);
  // 箭頭髮夾
  new Layer().line('white2', 91, 41, 95, 37).line('white2', 92, 42, 96, 38).line('white2', 92, 36, 97, 36, 97, 41).px('blush', 93, 40, 95, 38).to(out, 'white0', f, dy);
}
function guitar(out, t) {
  const l = new Layer();
  l.limb('wood0', 80, 96, 113, 80, 3, 3).line('steel', 76, 97, 112, 79);
  l.poly('wood0', [111, 77, 118, 73, 120, 78, 113, 83]).px('gold2', 113, 76, 116, 75, 115, 81, 118, 79);
  l.ell('wood1', 60, 105, 11, 10).ell('wood1', 73, 99, 9, 8).ell('wood2', 58, 103, 8, 6).ell('wood2', 72, 97, 6, 5).ell('black1', 68, 101, 3, 3).rect('wood0', 56, 106, 2, 5);
  l.line(t % 2 ? 'steel' : 'gold2', 57, 107, 80, 96).to(out, 'wood0');
}
const GLYPH = {
  search: (l, x, y) => l.ell('holo2', x + 8, y + 7, 5, 5).ell('disc', x + 8, y + 7, 3, 3).line('holo2', x + 12, y + 11, x + 16, y + 15).line('holo2', x + 12, y + 12, x + 15, y + 15),
  build: (l, x, y) => l.rect('holo2', x + 2, y + 10, 4, 6).rect('holo2', x + 8, y + 6, 4, 10).rect('holo2', x + 14, y + 2, 4, 14),
  rover: (l, x, y) => l.ell('holo2', x + 10, y + 5, 3, 3).poly('holo2', [x + 3, y + 17, x + 5, y + 11, x + 15, y + 11, x + 17, y + 17]),
  calendar: (l, x, y) => { l.rect('holo2', x + 2, y + 2, 16, 14).rect('disc', x + 4, y + 6, 12, 8); for (let i = 0; i < 6; i++) l.rect(i === 4 ? 'red' : 'holo2', x + 5 + (i % 3) * 4, y + 7 + (i > 2) * 4, 2, 2); return l; },
};
function hologram(out, glyph, t) {
  const l = new Layer(), y = 43 + R(Math.sin(t * 2.2));
  l.rect('disc', 100, y, 24, 21); l.line('holo1', 100, y, 123, y, 123, y + 20, 100, y + 20, 100, y);
  GLYPH[glyph](l, 102, y + 1);
  l.px('holo1', 110, y + 24, 113, y + 24, 111, y + 27, 112, y + 27).to(out);
}

// 背景：官方影像中的黃綠虛線圓與漂浮圖形
const BITS = [[30, 60, 0], [7, 20, 1], [128, 22, 2], [118, 60, 0], [22, 84, 2], [120, 98, 1], [34, 104, 1], [112, 92, 0], [40, 10, 2], [104, 7, 1], [6, 44, 0], [140, 40, 0]];
function backdrop(out, o) {
  const l = new Layer(), cx = 75, cy = 80, r = 70;
  l.ell('disc', cx, cy, 64, 64).ell('disc2', cx + o.px * 3, cy - 8 + o.py * 3, 46, 46);
  for (let k = 0; k < 600; k++) { if (k % 30 > 19) continue; const a = (k / 600) * Math.PI * 2 + o.t * 0.05; l.px('lime1', cx + r * Math.cos(a), cy + r * Math.sin(a), cx + (r - 1) * Math.cos(a), cy + (r - 1) * Math.sin(a)); }
  BITS.forEach(([x, y, k], i) => {
    const X = R(x - o.px * (2 + (i % 3) * 2)), Y = R(y - o.py * (2 + (i % 3) * 2) + Math.sin(o.t * 0.9 + i) * 2), c = i % 3 ? 'lime1' : 'lime0';
    if (k === 0) l.rect(c, X, Y, 4, 5);
    else if (k === 1) for (let j = 0; j < 4; j++) l.line(c, X + j, Y + j, X + j, Y + 6 - j).line(c, X + 5 + j, Y + j, X + 5 + j, Y + 6 - j);
    else for (let j = 0; j < 3; j++) l.line(c, X + j, Y + j, X + 4 - j, Y + j).line(c, X + j, Y + 4 - j, X + 4 - j, Y + 4 - j);
  });
  l.to(out);
}
const NOTE = (l, x, y, c) => l.line(c, x + 2, y, x + 2, y + 5).rect(c, x, y + 5, 3, 2).px(c, x + 3, y + 1, x + 4, y + 2);
const HEART = (l, x, y) => l.rect('red', x, y + 1, 5, 2).px('red', x, y, x + 1, y, x + 3, y, x + 4, y, x + 1, y + 3, x + 2, y + 3, x + 3, y + 3, x + 2, y + 4);

// 坐著也看得到的書本（全息文獻）
function book(out, t) {
  const l = new Layer();
  l.poly('holo1', [60, 80, 74, 83, 74, 98, 60, 95]).poly('holo1', [90, 80, 76, 83, 76, 98, 90, 95]).rect('holo2', 74, 83, 2, 16);
  for (let i = 0; i < 4; i++) l.line('holo0', 62, 84 + i * 3, 62 + ((i * 5 + R(t * 2)) % 7) + 3, 85 + i * 3).line('holo0', 78, 85 + i * 3, 78 + ((i * 3 + R(t * 2)) % 7) + 3, 84 + i * 3);
  l.to(out, 'holo0');
}

export const POSES = {
  idle: { arms: ['cheek', 'lap'], tilt: -2 }, wave: { arms: ['rest', 'wave'], eyes: 'happy', mouth: 'open' },
  search: { arms: ['cheek', 'palm'], tilt: -2 }, guitar: { arms: ['strum', 'fret'], eyes: 'closed' },
  poke: { arms: ['shy', 'shy'], eyes: 'tight', mouth: 'wavy', shy: true }, cheer: { arms: ['up', 'up'], eyes: 'happy', mouth: 'open' },
  read: { arms: ['hold', 'hold'], eyes: 'half', ey: 1 }, kick: { arms: ['cheek', 'lap'], eyes: 'happy', tilt: -2 },
  sleep: { arms: ['cheek', 'lap'], eyes: 'closed', mouth: 'o', tilt: -4 },
};

// s: { pose, t 秒, since 進入姿勢後秒數, lookX/lookY -1..1, blink, glyph }
export function draw(s, rgba) {
  const out = new Layer(), p = POSES[s.pose], t = s.t;
  const breath = Math.sin(t * 2) > 0.2 ? 1 : 0;
  const lift = s.pose === 'cheer' ? R(Math.abs(Math.sin(s.since * 6)) * 4) : 0;
  const swing = s.pose === 'cheer' ? Math.sin(s.since * 12) * 2 : s.pose === 'poke' ? Math.sin(s.since * 30) * 2 * Math.max(0, 1 - s.since) : Math.sin(t * 1.3) * 0.8;
  const kick = ['cheer', 'kick'].includes(s.pose) ? Math.sin(s.since * 9) * 6 : s.pose === 'poke' ? Math.sin(s.since * 26) * 4 * Math.max(0, 1 - s.since) : s.pose === 'guitar' ? (Math.sin(t * 5) > 0 ? 2 : -1) : s.pose === 'sleep' ? 0 : Math.sin(t * 1.6) * 2.4;
  const nod = s.pose === 'guitar' ? (Math.sin(t * 5) > 0 ? 1 : 0) : s.pose === 'sleep' ? R(1 + Math.sin(t * 1.4)) : 0;
  const look = p.eyes && p.eyes !== 'half' ? 0 : 1, lx = s.lookX * look, ly = s.lookY * look;
  const tilt = (p.tilt || 0) + (s.pose === 'guitar' ? Math.sin(t * 2.5) * 2 : 0);
  const headX = lx * (p.arms[0] === 'cheek' ? 1 : 1.6), f = (y) => headX + (tilt * (66 - y)) / 40, dyH = breath + nod + R(ly);
  const eyes = s.blink && !p.eyes ? 'closed' : p.eyes;
  backdrop(out, { px: s.lookX, py: s.lookY, t });
  bench(out);
  const c = new Layer();
  const [a, b] = p.arms, front = (x) => !['wave', 'palm', 'up'].includes(x), wag = s.pose === 'wave' ? R(Math.sin(t * 9) * 3) : s.pose === 'guitar' ? R(Math.sin(t * 10) * 2) : 0;
  const mid = new Layer(), top = new Layer();
  coat(mid, swing);
  hairBack(top, f, dyH - breath, swing);
  mid.to(c, null, undefined, breath);
  top.to(c, null, undefined, breath);
  legs(c, kick); skirt(c, swing);
  const torso = new Layer(); body(torso);
  if (!front(a)) arm(torso, -1, a); if (!front(b)) arm(torso, 1, b, s.pose === 'wave' ? wag : 0);
  torso.to(c, null, undefined, breath);
  const head = new Layer();
  face(head, f, dyH, { eyes, ex: R(lx * 1.4), ey: R(ly) + (p.ey || 0), mouth: p.mouth, shy: p.shy });
  hairFront(head, f, dyH, swing, s.pose === 'cheer' && lift > 2 ? -1 : 0);
  bow(head);
  head.to(c);
  const fr = new Layer();
  if (s.pose === 'guitar') guitar(fr, R(t * 10));
  if (s.pose === 'read') book(fr, t);
  // 托腮的手肘壓在橫放的前臂上，所以前臂先畫
  if (front(b)) arm(fr, 1, b);
  if (front(a)) arm(fr, -1, a, s.pose === 'guitar' ? wag : 0);
  fr.to(c, null, undefined, breath);
  c.to(out, null, undefined, -lift);
  const fx = new Layer(), k = s.since;
  if (s.pose === 'search') hologram(fx, s.glyph || 'search', t);
  if (s.pose === 'guitar') for (let i = 0; i < 3; i++) { const q = (t * 0.7 + i / 3) % 1; NOTE(fx, 114 + i * 7 + R(Math.sin(q * 7) * 2), R(66 - q * 34), i % 2 ? 'lime2' : 'sky'); }
  if (s.pose === 'cheer') for (let i = 0; i < 4; i++) { const q = (k * 0.8 + i / 4) % 1; HEART(fx, [28, 114, 38, 106][i], R(58 - q * 36)); }
  if (s.pose === 'sleep') for (let i = 0; i < 2; i++) { const q = (t * 0.4 + i / 2) % 1, x = R(104 + q * 10), y = R(34 - q * 20); fx.line('sky', x, y, x + 4, y, x, y + 4, x + 4, y + 4); }
  if (s.pose === 'poke' && k < 1.2) fx.line('lime2', 75, 6, 75, 11).line('lime2', 60, 9, 63, 13).line('lime2', 90, 9, 87, 13);
  fx.to(out);
  for (let i = 0; i < W * H; i++) { const v = out.a[i], q = rgb[v]; rgba[i * 4] = q[0]; rgba[i * 4 + 1] = q[1]; rgba[i * 4 + 2] = q[2]; rgba[i * 4 + 3] = v ? 255 : 0; }
  return rgba;
}
