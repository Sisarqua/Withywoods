// Every texture is drawn here in code, so nothing has to be downloaded.
import * as T from 'three';

const N = 256, field = new Float32Array(N * N);
let seed = 7;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const reseed = v => { seed = v; };
export const pick = a => a[Math.floor(rnd() * a.length)];
export const span = (a, b) => a + rnd() * (b - a);
for (let i = 0; i < N * N; i++) field[i] = rnd();

// Value noise that tiles every N cells.
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const at = (a, b) => field[((b % N + N) % N) * N + ((a % N + N) % N)];
  return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
}
// u and v run 0 to 1. f must be a power of two so the pattern still tiles.
const fbm = (u, v, f, oct = 4) => {
  let s = 0, a = 0.5, t = 0;
  for (let i = 0; i < oct; i++) { s += a * noise(u * f, v * f); t += a; a *= 0.5; f *= 2; }
  return s / t;
};

// paint(u, v) returns [height, red, green, blue, roughness], each 0 to 1.
function surface(size, strength, paint) {
  const col = new Uint8Array(size * size * 4), nor = new Uint8Array(size * size * 4), rou = new Uint8Array(size * size * 4);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, p = paint(x / size, y / size);
    h[i] = p[0];
    for (let c = 0; c < 3; c++) col[i * 4 + c] = Math.max(0, Math.min(255, p[c + 1] * 255));
    col[i * 4 + 3] = rou[i * 4 + 3] = nor[i * 4 + 3] = 255;
    rou[i * 4 + 1] = p[4] * 255;
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    const dx = (h[y * size + (x + 1) % size] - h[y * size + (x + size - 1) % size]) * strength;
    const dy = (h[((y + 1) % size) * size + x] - h[((y + size - 1) % size) * size + x]) * strength;
    const l = Math.hypot(dx, dy, 1);
    nor[i * 4] = (-dx / l * 0.5 + 0.5) * 255; nor[i * 4 + 1] = (-dy / l * 0.5 + 0.5) * 255; nor[i * 4 + 2] = (1 / l * 0.5 + 0.5) * 255;
  }
  const make = (data, srgb) => {
    const t = new T.DataTexture(data, size, size);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true;
    return t;
  };
  return { map: make(col, true), normalMap: make(nor), roughnessMap: make(rou) };
}

// A running bond of blocks: returns distance to the joint and a random id for the block.
function bond(rows, minW, maxW) {
  const lines = [];
  for (let r = 0; r < rows; r++) {
    const cuts = []; let x = 0;
    while (x < 1) { cuts.push(x); x += span(minW, maxW); }
    if (1 - cuts[cuts.length - 1] < minW * 0.6) cuts.pop();
    lines.push({ cuts, ids: cuts.map(() => rnd()), off: rnd() });
  }
  return (u, v) => {
    const r = Math.min(rows - 1, Math.floor(v * rows)), L = lines[r], uu = (u + L.off) % 1;
    let k = L.cuts.length - 1; while (L.cuts[k] > uu) k--;
    const a = L.cuts[k], b = L.cuts[k + 1] ?? 1, fv = v * rows - r;
    return { d: Math.min(uu - a, b - uu, Math.min(fv, 1 - fv) / rows), id: L.ids[k] };
  };
}
const step = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

const tau = Math.PI * 2;
export function makeSurfaces(small) {
  const big = small ? 512 : 1024, mid = 512, out = {}, flags = bond(6, 0.16, 0.34), bricks = bond(12, 0.166, 0.168);
  // Victorian floor: pale octagons with small dark squares between. One tile of texture is 1.2 m, four octagons across.
  const oct = [...Array(16)].map(() => rnd());
  out.floor = surface(big, small ? 1.4 : 2.2, (u, v) => {
    const x = u * 4 % 1 - 0.5, y = v * 4 % 1 - 0.5, id = oct[Math.floor(u * 4) % 4 + Math.floor(v * 4) % 4 * 4], n = fbm(u, v, 8, 5), g = fbm(u, v, 128, 2);
    const m = Math.abs(x) + Math.abs(y), edge = Math.min(0.5 - Math.max(Math.abs(x), Math.abs(y)), Math.abs(m - 0.74) * 0.7), dot = m > 0.74, joint = step(0.006, 0.02, dot ? Math.abs(m - 0.74) * 0.7 : edge);
    const l = (dot ? 0.12 + g * 0.05 : 0.46 + (id - 0.5) * 0.1 + (n - 0.5) * 0.24 + (g - 0.5) * 0.06) * (0.35 + 0.65 * joint);
    return [joint * 0.6 + n * 0.2, l * 1.03, l * 0.95, l * (dot ? 0.95 : 0.8), dot ? 0.3 + n * 0.2 : 0.34 + n * 0.3 - joint * 0.06];
  });
  // Flagstones for the path. One tile is 2.4 m.
  out.flags = surface(big, small ? 3 : 5, (u, v) => {
    const wx = (fbm(u, v, 8, 3) - 0.5) * 0.05, wy = (fbm(v, u, 8, 3) - 0.5) * 0.06, b = flags((u + wx + 1) % 1, Math.min(0.9999, Math.max(0, v + wy * v * (1 - v) * 4))), n = fbm(u, v, 16, 5), j = step(0.004, 0.018, b.d), moss = (1 - j) * 0.7 + step(0.62, 0.8, fbm(u, v, 8, 4)) * 0.4;
    const l = (0.24 + b.id * 0.14 + (n - 0.5) * 0.22) * (0.45 + 0.55 * j);
    return [j * (0.6 + b.id * 0.2) + n * 0.4, l * (1 - moss * 0.35), l * (0.98 + moss * 0.08), l * (0.94 - moss * 0.5), 0.45 + n * 0.4];
  });
  out.brick = surface(mid, 4, (u, v) => {
    const b = bricks(u, v), n = fbm(u, v, 32, 4), j = step(0.003, 0.012, b.d), l = (0.075 + b.id * 0.035 + (n - 0.5) * 0.06) * (0.6 + 0.4 * j);
    return [j * 0.7 + n * 0.3, l, l * 1.02, l, 0.5 + n * 0.3];
  });
  // Corduroy. One tile is 0.25 m and holds 20 ribs, running across it.
  out.cord = surface(mid, 3, (u, v) => {
    const r = Math.abs(Math.sin(v * 20 * Math.PI)), n = fbm(u, v, 16, 4), f = noise(u * 256, v * 64), h = Math.pow(r, 0.55), l = 0.5 + h * 0.26 + (n - 0.5) * 0.3 + (f - 0.5) * 0.12;
    return [h * 0.9 + n * 0.3, l, l, l, 0.95];
  });
  out.linen = surface(mid, 2, (u, v) => {
    const a = noise(u * 256, v * 16) - 0.5, b = noise(u * 16, v * 256) - 0.5, w = Math.sin(u * tau * 64) * Math.sin(v * tau * 64), n = fbm(u, v, 8, 4), l = 0.62 + a * 0.3 + b * 0.3 + w * 0.05 + (n - 0.5) * 0.16;
    return [a + b + w * 0.3 + 0.5, l, l, l, 0.95];
  });
  // Chunky cable knit. One tile is 0.5 m.
  out.knit = surface(mid, 5, (u, v) => {
    const c = u * 10 % 1, s = Math.abs(c - 0.5), wide = Math.floor(u * 10) % 3 === 0, k = Math.abs(Math.sin((v * (wide ? 10 : 22) + s * (wide ? 2.4 : 1.7)) * Math.PI)), cable = Math.pow(Math.sin(c * Math.PI), 0.5), n = fbm(u, v, 64, 2), h = k * 0.55 + cable * (wide ? 0.75 : 0.45), l = 0.42 + h * 0.4 + (n - 0.5) * 0.2;
    return [h, l, l, l, 0.96];
  });
  out.wood = surface(mid, 2, (u, v) => {
    const n = fbm(u, v, 4, 3), g = noise(u * 8 + n * 4, v * 256) * 0.6 + noise(u * 32, v * 128) * 0.4, l = 0.6 + (g - 0.5) * 0.5 + (n - 0.5) * 0.3;
    return [g, l, l, l, 0.42 + g * 0.3];
  });
  // Painted iron, copper, clay and stone all share this quiet mottling.
  out.mottle = surface(mid, 1.6, (u, v) => {
    const n = fbm(u, v, 16, 5), g = fbm(u, v, 128, 2), l = 0.72 + (n - 0.5) * 0.5 + (g - 0.5) * 0.24;
    return [n * 0.7 + g * 0.5, l, l, l, 0.4 + n * 0.45];
  });
  return out;
}

// Cushion fronts and book pages are drawn on a 2D canvas.
export function drawn(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function frondLines(g, x, y, len, ang, colour, width) {
  g.strokeStyle = colour; g.lineWidth = width; g.lineCap = 'round';
  let px = x, py = y, a = ang;
  for (let i = 0; i < 16; i++) {
    const s = len / 16, nx = px + Math.cos(a) * s, ny = py + Math.sin(a) * s, l = len * 0.32 * Math.sin((1 - i / 16) * Math.PI * 0.8 + 0.25);
    g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
    for (const d of [-1, 1]) { g.beginPath(); g.moveTo(nx, ny); g.quadraticCurveTo(nx + Math.cos(a + d * 1.2) * l * 0.6, ny + Math.sin(a + d * 1.2) * l * 0.6, nx + Math.cos(a + d * 0.8) * l, ny + Math.sin(a + d * 0.8) * l); g.stroke(); }
    px = nx; py = ny; a += 0.02;
  }
}
