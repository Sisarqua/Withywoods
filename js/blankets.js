// The blankets in the cupboard. Patterns are drawn here and laid over the same chunky knit.
import * as T from 'three';
import { drawn } from './tex.js';

export const BLANKETS = {
  cream: { name: 'Cream cable knit', css: '#e3d5bb', color: 0xeee2cb },
  heather: { name: 'Heather', css: '#94688a', color: 0x9c7392 },
  moss: { name: 'Moss', css: '#5d6b3c', color: 0x76854c },
  ember: { name: 'Ember', css: '#a8502c', color: 0xbb6038 },
  loch: { name: 'Loch blue', css: '#46627a', color: 0x587c9a },
  tartan: { name: 'Old tartan', css: 'repeating-linear-gradient(90deg,#26402f 0 9px,#7d2f26 9px 13px,#26402f 13px 20px,#c9a24e 20px 21px)', art: tartan, size: 0.42 },
  stripes: { name: 'Seaside stripe', css: 'repeating-linear-gradient(#e2d6be 0 8px,#4d6f7c 8px 12px,#e2d6be 12px 18px,#b9744e 18px 21px)', art: stripes, size: 0.6 },
  granny: { name: 'Granny squares', css: 'repeating-linear-gradient(90deg,#33402f 0 2px,#c9803f 2px 8px,#e9dcc0 8px 12px,#7f5272 12px 18px)', art: granny, size: 0.96 },
};
// These only ever arrive in a parcel
export const GIFTED = {
  cats: { name: 'Cats, mostly', css: '#7d9a94', art: cats, size: 0.7 },
  night: { name: 'Night sky', css: 'radial-gradient(circle at 25% 40%,#f1dfae 0 2px,transparent 3px),radial-gradient(circle at 70% 65%,#f1dfae 0 2px,transparent 3px),#22304a', art: night, size: 0.9 },
  meadow: { name: 'Wildflower meadow', css: 'radial-gradient(circle at 20% 50%,#e8b84a 0 4px,transparent 5px),radial-gradient(circle at 50% 35%,#d0707a 0 4px,transparent 5px),radial-gradient(circle at 80% 60%,#f2ead6 0 4px,transparent 5px),#50633f', art: meadow, size: 0.8 },
};
// Loafing black and white cats, no two quite the same way up
function cats(g, w) {
  g.fillStyle = '#7d9a94'; g.fillRect(0, 0, w, w); const N = 3, s = w / N, dab = (x, y, a, b, c, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { g.save(); g.translate((i + 0.5) * s, (j + 0.56) * s); if ((i + j) % 2) g.scale(-1, 1); const u = s / 100, k = '#1d1c1c', q = '#f4eee2'; g.scale(u, u); g.strokeStyle = k; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(24, 12); g.quadraticCurveTo(42, 8, 38, -12); g.stroke(); dab(2, 6, 28, 19, k); dab(-10, 15, 14, 10, q); g.fillStyle = k; for (const e of [-1, 1]) { g.beginPath(); g.moveTo(-20 + e * 14, -14); g.lineTo(-20 + e * 13, -36); g.lineTo(-20 + e * 2, -25); g.fill(); } dab(-20, -13, 15, 13, k); if ((i * 2 + j) % 3) dab(-20, -7, 6, 8, q); else dab(-26, -9, 8, 8, q); for (const e of [-1, 1]) dab(-20 + e * 6, -15, 2, 2.6, '#e2b84c'); dab(-20, -9, 1.6, 1.2, '#c77a78'); dab(-24, 23, 6, 3.6, q); dab(-6, 24, 6, 3.6, q); g.restore(); }
}
function night(g, w) { g.fillStyle = '#22304a'; g.fillRect(0, 0, w, w); for (let i = 0; i < 46; i++) { const x = (i * 0.7548776 % 1) * w, y = (i * 0.5698403 % 1) * w, r = [7, 4, 3][i % 3], n = i % 3 ? 4 : 5; g.fillStyle = i % 4 ? '#f1dfae' : '#cdd8ea'; g.beginPath(); for (let k = 0; k < n * 2; k++) { const a = k / n * Math.PI, q = k % 2 ? r * 0.42 : r * 1.5; g.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } g.fill(); } g.fillStyle = '#f1dfae'; g.beginPath(); g.arc(w * 0.55, w * 0.44, w * 0.075, 0, 7); g.fill(); g.fillStyle = '#22304a'; g.beginPath(); g.arc(w * 0.585, w * 0.425, w * 0.064, 0, 7); g.fill(); }
function meadow(g, w) { g.fillStyle = '#50633f'; g.fillRect(0, 0, w, w); const C = ['#e8b84a', '#d0707a', '#f2ead6', '#8f7bb0', '#d98a4a']; for (let i = 0; i < 34; i++) { const x = (0.06 + 0.88 * (i * 0.7548776 % 1)) * w, y = (0.06 + 0.88 * (i * 0.5698403 % 1)) * w, r = 13 + i % 4 * 4; g.strokeStyle = '#82955c'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y + r * 1.4, x + (i % 2 ? 9 : -9), y + r * 2.1); g.stroke(); g.fillStyle = C[i % 5]; for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + i; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.46, r * 0.27, a, 0, 7); g.fill(); } g.fillStyle = i % 5 ? '#e8b84a' : '#5b3620'; g.beginPath(); g.arc(x, y, r * 0.24, 0, 7); g.fill(); } }
function tartan(g, w) {
  g.fillStyle = '#21402f'; g.fillRect(0, 0, w, w); const bands = [[0.04, 0.2, '#16263a'], [0.3, 0.1, '#7f2b22'], [0.345, 0.012, '#d0ab5a'], [0.52, 0.2, '#16263a'], [0.8, 0.05, '#7f2b22'], [0.9, 0.014, '#e2d6be']];
  for (const turn of [0, 1]) { g.save(); if (turn) { g.translate(w, 0); g.rotate(Math.PI / 2); } g.globalAlpha = turn ? 0.52 : 0.95; for (const [x, t, c] of bands) { g.fillStyle = c; g.fillRect(x * w, 0, t * w, w); } g.restore(); }
  g.globalAlpha = 0.13; g.strokeStyle = '#000'; g.lineWidth = 2; for (let i = -w; i < w; i += 7) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + w, w); g.stroke(); } g.globalAlpha = 1;
}
function stripes(g, w) { g.fillStyle = '#e2d6be'; g.fillRect(0, 0, w, w); for (const [y, h, c] of [[0.06, 0.1, '#4d6f7c'], [0.22, 0.03, '#4d6f7c'], [0.38, 0.07, '#c08055'], [0.55, 0.14, '#7f9a94'], [0.74, 0.03, '#c08055'], [0.86, 0.05, '#4d6f7c']]) { g.fillStyle = c; g.fillRect(0, y * w, w, h * w); } }
// Four by four squares, each three rounds of clusters inside a dark border
function granny(g, w) {
  const N = 4, s = w / N, C = ['#c9803f', '#7f5272', '#a8432f', '#d9b35c', '#5f7d6d', '#5a7a99', '#b8697a', '#e9dcc0']; g.fillStyle = '#2f3b2d'; g.fillRect(0, 0, w, w);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let r = 3; r >= 1; r--) {
    const c = C[(i * 3 + j * 5 + r * 3) % C.length], h = r * s * 0.142, n = r * 2, cx = (i + 0.5) * s, cy = (j + 0.5) * s; g.fillStyle = c;
    for (let side = 0; side < 4; side++) for (let k = 0; k < n; k++) { const t = -h + (k + 0.5) / n * 2 * h, [x, y] = [[t, -h], [h, t], [t, h], [-h, t]][side]; for (let q = -1; q <= 1; q++) { const o = q * h * 0.55 / n * 1.2; g.beginPath(); side % 2 ? g.ellipse(cx + x, cy + y + o, s * 0.066, s * 0.02, 0, 0, 7) : g.ellipse(cx + x + o, cy + y, s * 0.02, s * 0.066, 0, 0, 7); g.fill(); } }
    if (r === 1) { g.beginPath(); g.arc(cx, cy, s * 0.07, 0, 7); g.fill(); g.fillStyle = '#2f3b2d'; g.beginPath(); g.arc(cx, cy, s * 0.02, 0, 7); g.fill(); }
  }
}
// A blanket of the squares she has really made: five across, eight down, repeated until it is full
export function ownArt(squares, hex) { return (g, w, h) => { const X = 5, Y = 8, s = w / X, t = h / Y; g.fillStyle = '#d9ccb2'; g.fillRect(0, 0, w, h); for (let i = 0; i < X * Y; i++) { const x = i % X * s, y = (i / X | 0) * t, q = squares[(i + (i / X | 0) * 2) % squares.length]; g.strokeStyle = 'rgba(90,70,45,.35)'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, s - 2, t - 2); for (let r = 2; r >= 0; r--) { g.fillStyle = hex(q.c[r]); const k = (r + 1) / 3 * 0.94; g.fillRect(x + s * (1 - k) / 2, y + t * (1 - k) / 2, s * k, t * k); g.fillStyle = 'rgba(30,20,10,.28)'; const n = r + 1; for (let e = 0; e <= n; e++) { const f = (1 - k) / 2 + k * e / n; for (const v of [0, 1]) { g.fillRect(x + s * f - 1.5, y + t * ((1 - k) / 2 + v * k * (1 - 0.3 / n)), 3, t * k * 0.3 / n); g.fillRect(x + s * ((1 - k) / 2 + v * k * (1 - 0.3 / n)), y + t * f - 1.5, s * k * 0.3 / n, 3); } } } } }; }
export function blanketMats(S) {
  const out = {}; for (const [k, b] of Object.entries({ ...BLANKETS, ...GIFTED })) { const o = { ...S.knit, side: T.DoubleSide, envMapIntensity: 0.45, color: b.color || 0xffffff }; if (b.art) { o.map = drawn(512, 512, b.art); o.map.wrapS = o.map.wrapT = T.RepeatWrapping; o.map.repeat.setScalar(0.5 / b.size); } out[k] = new T.MeshStandardMaterial(o); }
  out.own = new T.MeshStandardMaterial({ ...S.knit, side: T.DoubleSide, envMapIntensity: 0.45 });
  return out; // blanket uvs count one per half metre, the size of the knit
}
