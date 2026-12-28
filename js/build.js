// Small modelling helpers. Shapes that never move are gathered by material and merged, which keeps drawing cheap.
import * as T from 'three';

const bins = new Map();
const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v3 = (x, y, z) => new T.Vector3(x, y, z);

// Lays textures on in metres, whatever the shape, by looking at which way each face points.
export function metres(g, size = 1) {
  g = g.index ? g.toNonIndexed() : g;
  g.computeVertexNormals();
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  const a = v3(), b = v3(), c = v3(), n = v3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.copy(b).sub(a).cross(c.clone().sub(a));
    const x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z);
    [a, b, c].forEach((t, k) => {
      const o = (i + k) * 2;
      if (y >= x && y >= z) { uv[o] = t.x / size; uv[o + 1] = t.z / size; }
      else if (x >= z) { uv[o] = t.z / size; uv[o + 1] = t.y / size; }
      else { uv[o] = t.x / size; uv[o + 1] = t.y / size; }
    });
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  return g;
}
export const move = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) =>
  g.applyMatrix4(m4.compose(v3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), Array.isArray(s) ? v3(...s) : v3(s, s, s)));

export function add(mat, g) {
  if (g.index) g = g.toNonIndexed();
  if (!bins.has(mat)) bins.set(mat, []);
  bins.get(mat).push(g); return g;
}
export function mergeAll(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const out = new T.BufferGeometry();
  for (const [name, k] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const arr = new Float32Array(n * k); let o = 0;
    for (const g of list) { const at = g.attributes[name]; if (at) arr.set(at.array, o); o += g.attributes.position.count * k; }
    out.setAttribute(name, new T.BufferAttribute(arr, k));
  }
  return out;
}
export function flush(scene, noCast = []) {
  const made = new Map();
  for (const [mat, list] of bins) {
    const m = new T.Mesh(mergeAll(list), mat);
    m.castShadow = !noCast.includes(mat); m.receiveShadow = true; scene.add(m); made.set(mat, m);
  }
  bins.clear(); return made;
}

// Box given by its two opposite corners.
export const slab = (x0, y0, z0, x1, y1, z1) => { const g = new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return g; };
export const block = (mat, size, ...c) => add(mat, metres(slab(...c), size));

// Box with softened edges, for furniture.
export function soft(w, h, d, r) {
  r = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
  const g = new T.BoxGeometry(w, h, d, 6, 6, 6), p = g.attributes.position, a = v3(), b = v3();
  const remap = (x, s) => { const k = Math.round((x / s + 0.5) * 6), i = s / 2; return [-i, -i + r * 0.3, -i + r, 0, i - r, i - r * 0.3, i][k]; };
  for (let i = 0; i < p.count; i++) {
    a.set(remap(p.getX(i), w), remap(p.getY(i), h), remap(p.getZ(i), d));
    b.set(Math.max(-w / 2 + r, Math.min(w / 2 - r, a.x)), Math.max(-h / 2 + r, Math.min(h / 2 - r, a.y)), Math.max(-d / 2 + r, Math.min(d / 2 - r, a.z)));
    a.sub(b); if (a.lengthSq() > 1e-9) a.setLength(r); a.add(b); p.setXYZ(i, a.x, a.y, a.z);
  }
  g.computeVertexNormals(); return g;
}
export function softAt(mat, size, x0, y0, z0, x1, y1, z1, r = 0.02) {
  const g = soft(x1 - x0, y1 - y0, z1 - z0, r); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const n = metres(g, size); return add(mat, n);
}

// Straight bar between two points.
export function bar(a, b, w, h = w) {
  a = Array.isArray(a) ? v3(...a) : a; b = Array.isArray(b) ? v3(...b) : b;
  const d = b.clone().sub(a), l = d.length(), g = new T.BoxGeometry(w, h, l + Math.min(w, h) * 0.6);
  const m = new T.Matrix4().lookAt(b, a, Math.abs(d.y) > l * 0.98 ? v3(1, 0, 0) : v3(0, 1, 0));
  g.applyMatrix4(m); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g;
}
export const barAt = (mat, a, b, w, h) => add(mat, metres(bar(a, b, w, h), 1.2));
export const line = (mat, pts, w, h) => { for (let i = 1; i < pts.length; i++) barAt(mat, pts[i - 1], pts[i], w, h); };
export const rod = (a, b, r, n = 10) => {
  a = Array.isArray(a) ? v3(...a) : a; b = Array.isArray(b) ? v3(...b) : b;
  const d = b.clone().sub(a), g = new T.CylinderGeometry(r, r, d.length(), n);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g;
};
export const rodAt = (mat, a, b, r, n) => add(mat, rod(a, b, r, n));
export const lathe = (pts, n = 20) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n);

// Pointed Gothic arch: points from one foot, over the tip, to the other. put(u, y) places them in the wall.
export function pointed(cx, w, y0, h, put, n = 7) {
  const pts = [];
  // Two arcs, each centred near the opposite foot, scaled to the wanted height.
  for (const s of [-1, 1]) {
    const side = [];
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 3; side.push([cx + s * (w / 2 - w * (1 - Math.cos(a))), y0 + Math.sin(a) / 0.866 * h]); }
    pts.push(...(s < 0 ? side : side.reverse().slice(1)));
  }
  return pts.map(p => put(p[0], p[1]));
}

export function pillow(w, h, d) {
  const g = new T.BoxGeometry(w, h, d, 12, 12, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w * 2, v = p.getY(i) / h * 2, f = Math.pow(Math.max(0, (1 - u ** 4) * (1 - v ** 4)), 0.55);
    p.setZ(i, Math.sign(p.getZ(i)) * (0.01 + d / 2 * f));
    p.setX(i, p.getX(i) * (1 - 0.07 * (1 - v * v) * u * u)); p.setY(i, p.getY(i) * (1 - 0.07 * (1 - u * u) * v * v));
  }
  g.computeVertexNormals(); return g;
}

// A throw left where it was last used: bunched on the seat, with one uneven edge trailing over the front (front edge at z = 0).
export function crumple(width, back, trail, y0, seed = 1, skew = 0.2) {
  const nu = 72, nv = 72, g = new T.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, uv = g.attributes.uv, r = 0.06;
  const wob = (t, k) => 0.5 + 0.3 * Math.sin(t * 5.1 + seed * k) + 0.2 * Math.sin(t * 11.7 + seed * 2.3 * k), ridge = t => Math.pow(0.5 + 0.5 * Math.cos(t * 2), 2.2);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const k = j * (nu + 1) + i, u = i / nu, v = j / nv, b = back * (0.72 + 0.28 * wob(u, 1.7)), h = trail * (0.25 + 0.75 * wob(u, 1)), s = -b + v * (b + h);
    const edge = Math.min(1, Math.min(u, 1 - u, v, 1 - v) / 0.1), on = s < 0 ? 1 : Math.max(0.3, 1 - s / 0.12), a = u * 3.1 + v * 1.4, c = u * 1.3 - v * 2.6;
    const lift = 0.012 + (0.07 * ridge(a * 2.3 + Math.sin(c * 2.2 + seed) * 0.8 + seed) + 0.045 * ridge(c * 3.4 + Math.sin(a * 2.7) * 0.7 + seed * 2) + 0.008 * Math.sin(a * 9 + c * 5)) * (0.18 + 0.82 * edge) * on;
    const x = (u - 0.5) * width * (0.86 + 0.2 * Math.sin(v * 4 + seed)) + skew * (v - 0.5) + 0.05 * Math.sin(v * 9 + seed * 3) + 0.03 * Math.sin(c * 7);
    let y = y0, z = s, ny = 1, nz = 0; if (s > 0) { const q = Math.min(Math.PI / 2, s / r); y = y0 - r + r * Math.cos(q) - Math.max(0, s - r * Math.PI / 2); z = r * Math.sin(q); ny = Math.cos(q); nz = Math.sin(q); }
    p.setXYZ(k, x, y + Math.max(0.006, lift) * ny, z + Math.max(0.006, lift) * nz); uv.setXY(k, u * width / 0.5, v * (back + trail) / 0.5);
  }
  g.computeVertexNormals(); return g;
}

// A throw laid over an edge: follows a path of [y, z] points, with folds.
export function drape(width, path, folds = 5, seed = 1, depth = 0.03) {
  const len = [0]; for (let i = 1; i < path.length; i++) len.push(len[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const L = len[len.length - 1], nu = 44, nv = 40, g = new T.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, uv = g.attributes.uv;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const k = j * (nu + 1) + i, s = j / nv * L; let a = 1; while (a < path.length - 1 && len[a] < s) a++;
    const f = (s - len[a - 1]) / (len[a] - len[a - 1]), A = path[a - 1], B = path[a];
    let y = A[0] + (B[0] - A[0]) * f, z = A[1] + (B[1] - A[1]) * f; const l = Math.hypot(B[0] - A[0], B[1] - A[1]), ny = Math.abs((B[1] - A[1]) / l), nz = Math.abs((B[0] - A[0]) / l), u = i / nu;
    const w = Math.sin(u * folds * 6.28 + seed + Math.sin(j * 0.13 + seed) * 1.4) * 0.6 + Math.sin(u * folds * 11 + j * 0.22 + seed * 2) * 0.4;
    const lift = (0.5 + 0.5 * w) * depth * (0.5 + 0.5 * Math.min(1, s / 0.3));
    p.setXYZ(k, (u - 0.5) * width * (1 + 0.07 * Math.sin(j * 0.2 + seed)) + Math.sin(j * 0.11 + seed) * 0.04, y + ny * lift, z + nz * lift);
    uv.setXY(k, u * width / 0.5, s / 0.5);
  }
  g.computeVertexNormals(); return g;
}
