// Leaves, fronds, pots and moss.
import * as T from 'three';
import { rnd, span, pick } from './tex.js';
import { W } from './weather.js';
import { mergeAll, move, lathe } from './build.js';

export function leafMat(color, { out = false, ...extra } = {}) {
  const m = new T.MeshStandardMaterial({ color, side: T.DoubleSide, roughness: 0.55, vertexColors: true, ...extra });
  // Leaves stir. uv.y says how far a point is from its root. Outdoor leaves also take the wind and the snow.
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { time: W.time, wind: W.wind, cover: W.cover });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float time,wind; varying float vUp;')
      .replace('#include <project_vertex>', `
        vec4 sw=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          sw=instanceMatrix*sw;
        #endif
        vec3 wp=(modelMatrix*sw).xyz; float k=uv.y*uv.y*${out ? '(.02+.12*wind)' : '.012'}; vUp=uv.y;
        sw.xyz+=vec3(sin(time*1.7+wp.x*2.1+wp.z)*k,sin(time*2.3+wp.x*3.)*k*.4,cos(time*1.3+wp.z*2.7)*k);
        vec4 mvPosition=viewMatrix*modelMatrix*sw; gl_Position=projectionMatrix*mvPosition;`);
    if (out) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float cover; varying float vUp;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.87,.93),smoothstep(1.15-cover*1.1,1.4-cover*.9,vUp+.25)*.9);');
  };
  m.customProgramCacheKey = () => 'leaf' + out;
  return m;
}
function paint(g, f) {
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const v = f(p.getX(i), p.getY(i), p.getZ(i), i); c[i * 3] = v[0]; c[i * 3 + 1] = v[1]; c[i * 3 + 2] = v[2]; }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
}
function fromTris(tris, uvs, cols) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(tris, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals(); return g;
}

// A whole fern: arching fronds with paired leaflets. arch 0 is upright, 1 is well bent over.
export function fern({ fronds = 15, len = 0.6, arch = 0.8, pairs = 13, wide = 0.3, tint = [0.32, 0.6, 0.16] } = {}) {
  const t = [], u = [], c = [], v = new T.Vector3(), s = new T.Vector3(), n = new T.Vector3();
  const push = (p, k, g) => { t.push(p.x, p.y, p.z); u.push(0, k); c.push(tint[0] * g, tint[1] * g, tint[2] * g); };
  for (let f = 0; f < fronds; f++) {
    const yaw = f / fronds * 6.283 + span(-0.25, 0.25), L = len * span(0.7, 1.12), lift = span(0.75, 1.35) * (1.3 - arch * 0.5), bend = arch * span(1.3, 2.3), shade = span(0.6, 1.15);
    const pts = []; let a = lift; const p = new T.Vector3(Math.cos(yaw) * 0.02, 0, Math.sin(yaw) * 0.02);
    for (let i = 0; i <= pairs; i++) { pts.push(p.clone()); a -= bend / pairs; p.add(v.set(Math.cos(yaw) * Math.cos(a), Math.sin(a), Math.sin(yaw) * Math.cos(a)).multiplyScalar(L / pairs)); }
    s.set(-Math.sin(yaw), 0, Math.cos(yaw));
    for (let i = 0; i < pairs; i++) {
      const k = i / pairs, k2 = (i + 1) / pairs, A = pts[i], B = pts[i + 1], g = shade * (0.65 + 0.5 * k);
      const w = 0.004; for (const [P, Q, R] of [[A.clone().addScaledVector(s, w), A.clone().addScaledVector(s, -w), B]]) { push(P, k, g * 0.5); push(Q, k, g * 0.5); push(R, k2, g * 0.5); }
      if (i < 2) continue;
      const l = L * wide * Math.sin(Math.pow(1 - k, 0.8) * Math.PI * 0.82 + 0.16), d = B.clone().sub(A);
      for (const e of [-1, 1]) {
        const m = A.clone().addScaledVector(d, 0.42).addScaledVector(s, e * l * 0.55); m.y += l * 0.1;
        const tip = A.clone().addScaledVector(d, 0.95).addScaledVector(s, e * l); tip.y -= l * 0.16;
        const b = A.clone().addScaledVector(d, 1.02), mid = A.clone().addScaledVector(d, 1.15).addScaledVector(s, e * l * 0.5);
        push(A, k, g * 0.8); push(m, k, g); push(b, k, g * 0.8); push(m, k, g); push(tip, k2, g * 1.2); push(mid, k2, g); push(m, k, g); push(mid, k2, g); push(b, k, g * 0.8);
      }
    }
  }
  return fromTris(t, u, c);
}
export function blades({ n = 26, h = 0.9, spread = 0.12, w = 0.012, tint = [0.34, 0.62, 0.16] } = {}) {
  const t = [], u = [], c = [];
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.28, r = rnd() * spread, H = h * span(0.55, 1.1), lean = span(0.02, 0.3) * H, ya = rnd() * 6.28, sx = Math.cos(ya) * w, sz = Math.sin(ya) * w, x = Math.cos(a) * r, z = Math.sin(a) * r, g = span(0.6, 1.15);
    const at = k => [x + Math.cos(a) * lean * k * k, H * k, z + Math.sin(a) * lean * k * k];
    for (let j = 0; j < 4; j++) {
      const k = j / 4, k2 = (j + 1) / 4, A = at(k), B = at(k2), wa = 1 - k * 0.8, wb = j === 3 ? 0 : 1 - k2 * 0.8;
      const q = [[A, wa, k], [A, -wa, k], [B, wb, k2], [A, -wa, k], [B, -wb, k2], [B, wb, k2]];
      for (const [p, ww, kk] of q) { t.push(p[0] + sx * ww, p[1], p[2] + sz * ww); u.push(0, kk); const l = g * (0.45 + 0.7 * kk); c.push(tint[0] * l, tint[1] * l, tint[2] * l); }
    }
  }
  return fromTris(t, u, c);
}
// Bushy herb or heather: many stalks set with small leaves. top colours the flower end.
export function sprigs({ n = 34, h = 0.34, spread = 0.09, leaf = 0.03, tint = [0.4, 0.62, 0.18], top = null, rows = 11, flare = 0.35 } = {}) {
  const t = [], u = [], c = [];
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.28, r = Math.sqrt(rnd()) * spread, H = h * span(0.6, 1.1), lean = r / spread * flare * H, g = span(0.65, 1.15);
    for (let j = 1; j <= rows; j++) {
      const k = j / rows, x = Math.cos(a) * (r + lean * k), y = H * k, z = Math.sin(a) * (r + lean * k), col = top && k > 0.42 ? top : tint, l = leaf * (1.15 - k * 0.6), b = g * (0.6 + 0.6 * k);
      for (let m = 0; m < 3; m++) {
        const ya = j * 2.4 + m * 2.09 + i, cx = Math.cos(ya), cz = Math.sin(ya);
        t.push(x, y - l * 0.2, z, x + cx * l + cz * l * 0.22, y + l * 0.5, z + cz * l - cx * l * 0.22, x + cx * l - cz * l * 0.22, y + l * 0.62, z + cz * l + cx * l * 0.22);
        for (let q = 0; q < 3; q++) { u.push(0, k); c.push(col[0] * b, col[1] * b, col[2] * b); }
      }
    }
  }
  return fromTris(t, u, c);
}
const fan = (pts, tint, vein) => {
  const t = [], u = [], c = [];
  for (let i = 0; i < pts.length - 1; i++) {
    t.push(0, 0.12, 0.02, pts[i][0], pts[i][1], -0.03 * (i % 2), pts[i + 1][0], pts[i + 1][1], -0.03 * ((i + 1) % 2)); u.push(0, 0.2, 0, 0.5, 0, 0.5);
    c.push(...tint.map(v => v * vein), ...tint, ...tint);
  }
  return fromTris(t, u, c);
};
const mirrorPts = h => [...h, ...h.slice(0, -1).reverse().map(p => [-p[0], p[1]])];
// Unit leaves, stem at the origin, about 1 long along +y.
export const ivyLeaf = () => fan(mirrorPts([[0, 0], [0.3, -0.12], [0.36, 0.1], [0.62, 0.3], [0.32, 0.48], [0.22, 0.7], [0, 1.02]]), [1, 1, 1], 1.25);
export const mapleLeaf = () => fan(mirrorPts([[0, 0], [0.3, -0.16], [0.26, 0.04], [0.68, 0.12], [0.5, 0.26], [0.74, 0.52], [0.42, 0.48], [0.3, 0.42], [0.3, 0.72], [0.14, 0.74], [0, 1.08]]), [1, 1, 1], 0.7);

// Scatters copies of one leaf. each: [position, direction the leaf hangs, face normal, size, [r, g, b]]
export function scatterLeaves(geo, mat, each) {
  const m = new T.InstancedMesh(geo, mat, each.length), x = new T.Vector3(), M = new T.Matrix4(), col = new T.Color();
  each.forEach(([p, d, n, s, c], i) => {
    d = d.clone().normalize(); x.crossVectors(d, n).normalize(); const z = new T.Vector3().crossVectors(x, d);
    M.makeBasis(x.multiplyScalar(s), d.clone().multiplyScalar(s), z.multiplyScalar(s)); M.setPosition(p); m.setMatrixAt(i, M); m.setColorAt(i, col.setRGB(...c));
  });
  m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; return m;
}
// Ivy hanging down or climbing a wall. Each strand is [x, y, z, length, dirY]; the wall faces +z unless nx is given.
export function ivy(strands, density = 1, nx = 0) {
  const out = [];
  for (const [x0, y0, z0, len, dir = -1] of strands) {
    let x = x0, y = y0, z = z0, a = span(-0.3, 0.3); const n = Math.floor(len / 0.055 * density);
    for (let i = 0; i < n; i++) {
      a += span(-0.35, 0.35); a *= 0.93; if (nx) z += Math.sin(a) * 0.05; else x += Math.sin(a) * 0.05; y += dir * 0.05 / density * (len / (n * 0.05 / density));
      const taper = 1 - i / n * 0.45, side = span(-0.11, 0.11) * taper, off = span(0.015, 0.085), s = span(0.055, 0.125) * taper, g = span(0.45, 1.15), old = rnd() < 0.07;
      const pos = nx ? new T.Vector3(x + nx * off, y, z + side) : new T.Vector3(x + side, y, z + off);
      const d = nx ? new T.Vector3(nx * span(0.1, 0.6), -1, span(-0.9, 0.9)) : new T.Vector3(span(-0.9, 0.9), -1, span(0.1, 0.6));
      const nn = nx ? new T.Vector3(nx, span(0, 0.7), span(-0.5, 0.5)) : new T.Vector3(span(-0.5, 0.5), span(0, 0.7), 1);
      out.push([pos, d, nn, s, old ? [0.42 * g, 0.3 * g, 0.05] : [0.115 * g, 0.24 * g, 0.055 * g]]);
    }
  }
  return out;
}

// Big paddle leaves on stalks, for bananas, hostas and anything tropical. Each leaf splits along a pale midrib.
export function paddles({ n = 9, len = 0.9, wide = 0.2, stalk = 0.5, lift = 1.2, bend = 1.5, tint = [0.3, 0.55, 0.18] } = {}) {
  const t = [], u = [], c = [], S = 9, push = (p, k, g) => { t.push(p.x, p.y, p.z); u.push(0, k); c.push(tint[0] * g, tint[1] * g, tint[2] * g); };
  for (let i = 0; i < n; i++) {
    const yaw = i * 2.4 + span(-0.3, 0.3), L = len * span(0.75, 1.1), H = stalk * span(0.6, 1.1), g = span(0.6, 1.1), side = new T.Vector3(-Math.sin(yaw), 0, Math.cos(yaw));
    let a = lift * span(0.85, 1.1); const p = new T.Vector3(), rows = [[p.clone(), 0.004]];
    for (let j = 0; j < 3; j++) { p.add(new T.Vector3(Math.cos(yaw) * Math.cos(a), Math.sin(a), Math.sin(yaw) * Math.cos(a)).multiplyScalar(H / 3)); rows.push([p.clone(), 0.006]); }
    for (let j = 1; j <= S; j++) { a -= bend * span(0.8, 1.1) / S * (0.4 + j / S); p.add(new T.Vector3(Math.cos(yaw) * Math.cos(a), Math.sin(a), Math.sin(yaw) * Math.cos(a)).multiplyScalar(L / S)); const k = j / S; rows.push([p.clone(), wide * Math.pow(Math.sin(Math.PI * Math.pow(k * 0.97 + 0.02, 0.75)), 0.7)]); }
    for (let j = 0; j < rows.length - 1; j++) { const [A, wa] = rows[j], [B, wb] = rows[j + 1], k = j / rows.length, k2 = (j + 1) / rows.length;
      for (const e of [-1, 1]) { const C = A.clone().addScaledVector(side, e * wa), D = B.clone().addScaledVector(side, e * wb); C.y += wa * 0.35; D.y += wb * 0.35; push(A, k, g * 1.5); push(C, k, g * 0.8); push(B, k2, g * 1.5); push(C, k, g * 0.8); push(D, k2, g * (j % 2 ? 0.85 : 1)); push(B, k2, g * 1.5); } }
  }
  return fromTris(t, u, c);
}
// An open bloom, face towards +z, about 1 across. rows of cupped petals.
export function bloom(petals = 6, rows = 2, heart = [0.9, 0.7, 0.25]) {
  const t = [], u = [], c = [];
  for (let r = 0; r < rows; r++) for (let i = 0; i < petals; i++) {
    const a = (i + r * 0.5) / petals * 6.283, w = 3.6 / petals * (1 - r * 0.15), R = 0.5 * (1 - r * 0.3), z = 0.05 + r * 0.07, P = (rr, aa, zz) => [Math.cos(aa) * rr, Math.sin(aa) * rr, zz], g = 0.82 + r * 0.12 + (i % 2) * 0.06;
    const q = [P(0, a, z), P(R * 0.62, a - w / 2, z + 0.1), P(R, a - w * 0.2, z + 0.13), P(R, a + w * 0.2, z + 0.13), P(R * 0.62, a + w / 2, z + 0.1)];
    for (const [x, y, k] of [[0, 1, 2], [0, 2, 3], [0, 3, 4]]) for (const v of [x, y, k]) { t.push(...q[v]); u.push(0, 0.3); const l = v ? g : g * 0.72; c.push(l, l, l); }
  }
  for (let i = 0; i < 5; i++) { const a = i * 1.257; t.push(0, 0, 0.2 + rows * 0.03, Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0.15 + rows * 0.03, Math.cos(a + 1.257) * 0.09, Math.sin(a + 1.257) * 0.09, 0.15 + rows * 0.03); for (let k = 0; k < 3; k++) { u.push(0, 0.3); c.push(...heart); } }
  return fromTris(t, u, c);
}
// A hanging wisteria tassel: hangs down from the origin, 1 long.
export function tassel(n = 74) {
  const t = [], u = [], c = [];
  for (let i = 0; i < n; i++) {
    const k = i / n, a = i * 2.4, r = 0.15 * Math.pow(1 - k, 0.7) * Math.min(1, k * 9 + 0.35), y = -k - 0.02, s = 0.062 * (1 - k * 0.55) * span(0.85, 1.15), g = 1.02 - k * 0.4 + span(-0.1, 0.1), c0 = Math.cos(a), s0 = Math.sin(a);
    // each floret: a rounded five-point petal facing out and a little up, its lip catching the light
    const P = (w, h, o) => [c0 * (r + o * s) - s0 * w * s, y + h * s, s0 * (r + o * s) + c0 * w * s], q = [P(0, 1.1, 0.15), P(-0.95, 0.45, 0.5), P(-0.6, -0.75, 0.75), P(0.6, -0.75, 0.75), P(0.95, 0.45, 0.5)], lum = [0.86, 1, 1.16, 1.16, 1];
    for (const v of [0, 1, 2, 0, 2, 3, 0, 3, 4]) { t.push(...q[v]); u.push(0, k); const l = g * lum[v]; c.push(l, l, l); }
  }
  return fromTris(t, u, c);
}

export const potShape = (r, h) => lathe([[0, 0], [r * 0.68, 0], [r * 0.74, h * 0.05], [r * 0.95, h * 0.78], [r * 1.06, h * 0.8], [r * 1.08, h * 0.98], [r * 0.98, h], [r * 0.93, h * 0.9], [0, h * 0.88]], 22);
export const urnShape = (r, h) => lathe([[0, 0], [r * 0.6, 0], [r * 0.72, h * 0.1], [r * 1.02, h * 0.45], [r * 1.05, h * 0.62], [r * 0.86, h * 0.86], [r * 0.95, h * 0.95], [r * 0.93, h], [r * 0.8, h * 0.94], [r * 0.76, h * 0.86], [0, h * 0.86]], 24);
export function boulder(r, squash = 0.7) {
  const g = new T.IcosahedronGeometry(r, 2), p = g.attributes.position, s = rnd() * 50;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin(x / r * 3 + s) * Math.cos(z / r * 2.6 + s) + 0.07 * Math.sin(y / r * 7 + s); p.setXYZ(i, x * k, y * k * squash, z * k); }
  g.computeVertexNormals(); return g;
}
export { paint, mergeAll, move, rnd, span, pick };
