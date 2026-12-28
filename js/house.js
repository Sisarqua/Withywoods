// The building: black iron, copper trim, glass, the tiled floor, and the shells of the two wings.
import * as T from 'three';
import { R, BAYS, STEP, WALL, RISE, EYE, WING, domeY, at, SOLIDS } from './plan.js';
import { add, block, slab, metres, move, bar, rodAt, rod, lathe, pointed, mergeAll, soft } from './build.js';
import { drawn, rnd, span } from './tex.js';
import { W, glassMaterial } from './weather.js';

export const matt = m => { m.envMapIntensity = 0.45; return m; };
export function makeMaterials(S) {
  const std = (o, set, scale = 1) => new T.MeshStandardMaterial({ ...(set || {}), ...(set ? { normalScale: new T.Vector2(scale, scale) } : {}), ...o });
  return {
    iron: std({ color: 0x1b1e1d, metalness: 0.35, envMapIntensity: 0.8 }, S.mottle, 0.4), copper: std({ color: 0xe3a880, metalness: 0.6, envMapIntensity: 1.6 }, S.mottle, 0.5), brass: std({ color: 0xc9a25a, metalness: 0.9, roughness: 0.34, envMapIntensity: 1.5 }),
    brick: std({ color: 0xffffff, envMapIntensity: 0.6 }, S.brick), floor: std({ color: 0xffffff, envMapIntensity: 0.7 }, S.floor, 0.5), flags: std({ color: 0xffffff }, S.flags), terra: matt(std({ color: 0xc06a42 }, S.mottle)), stone: matt(std({ color: 0xa39d90 }, S.mottle)), glaze: std({ color: 0x24443f, roughness: 0.22, envMapIntensity: 1.1 }),
    earth: matt(std({ color: 0x2a1c12, roughness: 1 })), walnut: std({ color: 0x7d5236, envMapIntensity: 0.7 }, S.wood, 0.5), beech: std({ color: 0xd8a066, envMapIntensity: 0.6 }, S.wood, 0.4), black: std({ color: 0x0d0e0e, roughness: 0.8 }), oak: std({ color: 0xffdca8, envMapIntensity: 0.6 }, S.wood, 0.45), oakDark: std({ color: 0x86623c, envMapIntensity: 0.4 }, S.wood, 0.4),
    cord: matt(std({ color: 0x8a9440 }, S.cord)), linen: matt(std({ color: 0x9a9893 }, S.linen, 0.6)), cream: matt(std({ color: 0xeee2cb, side: T.DoubleSide }, S.knit)), heather: matt(std({ color: 0x9c7392, side: T.DoubleSide }, S.knit)), rust: matt(std({ color: 0xb8663c }, S.linen, 0.6)), sheet: matt(std({ color: 0xb9b3a6, side: T.DoubleSide }, S.linen, 0.4)),
    glassWall: glassMaterial(1), glassRoof: glassMaterial(0.6), bark: matt(std({ color: 0x6a5138 }, S.mottle)),
  };
}

export function buildHouse(scene, M) {
  // ---------- Floor: tiles, with a copper line let in around the seats and another under the walls
  { const g = new T.CircleGeometry(R + 0.1, 64); g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.2, p.getZ(i) / 1.2); const m = new T.Mesh(g, M.floor); m.receiveShadow = true; scene.add(m); }
  for (const [a, b, m] of [[2.72, 2.76, M.copper], [2.84, 2.86, M.copper], [5.35, 5.45, M.black], [5.52, 5.55, M.copper]]) { const g = new T.RingGeometry(a, b, 72); g.rotateX(-Math.PI / 2); add(m, move(g, 0, 0.004, 0)); }
  block(M.flags, 2.4, -1.05, -0.05, 5.7, 1.05, 0.012, 7.2);

  // ---------- Sixteen bays. Bay 0 is the front door, 4 the growing wing, 12 the tea wing.
  const half = STEP / 2, face = R * Math.cos(half), wide = 2 * R * Math.sin(half), glass = [];
  const bay = i => { const A = i * STEP, s = Math.sin(A), c = Math.cos(A); return (u, y, d = 0) => [s * (face + d) + c * u, y, c * (face + d) - s * u]; };
  const pane = (P, u0, u1, y0, y1, list = glass) => { const g = new T.PlaneGeometry(u1 - u0, y1 - y0, 1, 1), p = g.attributes.position; for (let i = 0; i < 4; i++) { const u = p.getX(i) + (u0 + u1) / 2, y = p.getY(i) + (y0 + y1) / 2; p.setXYZ(i, ...P(u, y)); g.attributes.uv.setXY(i, u + u0 * 3 + rndOff, y); } g.computeVertexNormals(); list.push(g.toNonIndexed()); };
  let rndOff = 0; const B = (m, P, a, b, w, h) => add(m, metres(bar(P(...a), P(...b), w, h), 1.2));
  const arch = (P, m, cx, w, y0, h, t) => { const pts = pointed(cx, w, y0, h, (u, y) => P(u, y)); for (let k = 1; k < pts.length; k++) add(m, metres(bar(pts[k - 1], pts[k], t, t), 1.2)); };
  for (let i = 0; i < BAYS; i++) {
    const P = bay(i), door = i % 4 === 0 && i !== 8, h = wide / 2; rndOff = i * 5.3;
    const [px, , pz] = at(i * STEP + half, R); add(M.iron, metres(move(new T.BoxGeometry(0.17, WALL, 0.17), px, WALL / 2, pz, 0, i * STEP + half), 1.2)); add(M.iron, move(new T.BoxGeometry(0.27, 0.3, 0.27), px, 0.15, pz, 0, i * STEP + half));
    add(M.copper, move(lathe([[0.13, 0], [0.17, 0.04], [0.1, 0.09], [0.12, 0.13], [0.09, 0.16]], 12), px, 2.86, pz));
    if (!door) {
      add(M.brick, move(metres(new T.BoxGeometry(wide, 0.55, 0.22), 1.2), ...P(0, 0.275), 0, i * STEP)); // laid out level first, then turned into the wall
      B(M.iron, P, [-h, 0.58], [h, 0.58], 0.3, 0.06); B(M.copper, P, [-h, 0.62, 0.0], [h, 0.62, 0.0], 0.24, 0.018); pane(P, -h, h, 0.62, 3);
      B(M.iron, P, [0, 0.6], [0, 3], 0.07, 0.07); for (const u of [-h / 2, h / 2]) B(M.iron, P, [u, 0.6], [u, 2.02], 0.028, 0.028); for (const y of [1.08, 1.55, 2.02]) B(M.iron, P, [-h, y], [h, y], 0.028, 0.028);
      for (const u of [-h / 2, h / 2]) { arch(P, M.iron, u, h - 0.1, 2.02, 0.92, 0.05); B(M.iron, P, [u, 2.02], [u, 2.94], 0.022, 0.022); add(M.copper, move(new T.TorusGeometry(0.12, 0.014, 5, 20), ...P(u, 2.42, -0.03), 0, i * STEP)); }
      const o = new T.TorusGeometry(0.1, 0.016, 5, 18); add(M.copper, move(o, ...P(0, 2.8, -0.03), 0, i * STEP));
    } else { B(M.iron, P, [-h, 2.98], [h, 2.98], 0.09, 0.09); for (const u of [-h + 0.12, h - 0.12]) B(M.iron, P, [u, 0], [u, 2.98], 0.09, 0.12); for (const s of [-1, 1]) pane(P, s < 0 ? -h : 0.98, s < 0 ? -0.98 : h, 0.02, 2.95); pane(P, -0.98, 0.98, 2.2, 2.95); arch(P, M.iron, 0, 1.9, 2.18, 0.76, 0.06); B(M.iron, P, [-0.98, 2.18], [0.98, 2.18], 0.07, 0.07); for (const a of [-0.6, -0.3, 0, 0.3, 0.6]) B(M.iron, P, [a * 0.35, 2.2], [a * 1.2, 2.9 - Math.abs(a) * 0.62], 0.02, 0.02); }
    // Frieze: a run of copper rings between two black rails
    B(M.iron, P, [-h, 3.02], [h, 3.02], 0.16, 0.07); B(M.iron, P, [-h, WALL], [h, WALL], 0.26, 0.12); B(M.copper, P, [-h, WALL + 0.07], [h, WALL + 0.07], 0.3, 0.03); pane(P, -h, h, 3.02, WALL);
    for (let k = 0; k < 7; k++) add(M.copper, move(new T.TorusGeometry(0.125, 0.013, 4, 16), ...P(-h + (k + 0.5) * wide / 7, 3.2), 0, i * STEP));
  }

  // ---------- The dome
  const N = 14, prof = []; for (let k = 0; k <= N; k++) { const t = k / N * Math.acos(EYE / (R + 0.05)); prof.push([(R + 0.05) * Math.cos(t), WALL + 0.08 + RISE * Math.sin(t)]); }
  const [er, ey] = prof[N], len = [0]; for (let k = 1; k <= N; k++) len.push(len[k - 1] + Math.hypot(prof[k][0] - prof[k - 1][0], prof[k][1] - prof[k - 1][1]));
  const skin = new T.LatheGeometry(prof.map(p => new T.Vector2(...p)), 64); { const uv = skin.attributes.uv; for (let i = 0; i < uv.count; i++) { const k = Math.round(uv.getY(i) * N); uv.setXY(i, uv.getX(i) * 38, len[k]); } }
  const roof = [skin.toNonIndexed()];
  for (let i = 0; i < 64; i++) { const main = i % 4 === 2, a = i / 64 * Math.PI * 2, top = main || i % 2 === 0 ? N : N - 5; for (let k = 1; k <= top; k++) add(M.iron, metres(bar(at(a, ...prof[k - 1]), at(a, ...prof[k]), main ? 0.075 : 0.022, main ? 0.13 : 0.03), 1.2)); }
  for (let k = 1; k < N; k++) { const heavy = k === 5 || k === 10; add(heavy ? M.copper : M.iron, move(new T.TorusGeometry(prof[k][0], heavy ? 0.032 : 0.013, 5, 64), 0, prof[k][1], 0, Math.PI / 2)); }
  // Lantern room and finial
  add(M.copper, move(new T.TorusGeometry(er + 0.04, 0.07, 8, 40), 0, ey, 0, Math.PI / 2)); add(M.iron, lathe([[er + 0.02, ey - 0.05], [er + 0.18, ey + 0.02], [er + 0.18, ey + 0.12], [er + 0.02, ey + 0.16]], 32));
  const ly = ey + 0.95; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; add(M.iron, metres(bar(at(a, er, ey), at(a, er, ly), 0.06), 1.2)); let q = [er, ly]; for (let k = 1; k <= 6; k++) { const t = k / 6 * 1.45, n = [er * Math.cos(t), ly + 0.75 * Math.sin(t)]; add(M.iron, metres(bar(at(a, ...q), at(a, ...n), 0.045), 1.2)); q = n; } }
  add(M.copper, move(new T.TorusGeometry(er + 0.06, 0.055, 8, 40), 0, ly, 0, Math.PI / 2)); roof.push(new T.CylinderGeometry(er, er, 0.95, 32, 1, true).translate(0, (ey + ly) / 2, 0).toNonIndexed()); roof.push(new T.LatheGeometry([...Array(8)].map((_, k) => new T.Vector2(er * Math.cos(k / 7 * 1.5), ly + 0.75 * Math.sin(k / 7 * 1.5))), 32).toNonIndexed());
  add(M.copper, move(lathe([[0.2, 0], [0.24, 0.06], [0.1, 0.16], [0.07, 0.3], [0.15, 0.42], [0.13, 0.5], [0.05, 0.6], [0.035, 0.9], [0.08, 1.0], [0.03, 1.1], [0.0, 1.5]], 14), 0, ly + 0.72, 0));
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(M.copper, move(new T.TorusGeometry(0.17, 0.018, 5, 14, 4), ...at(a, 0.2, ly + 1.15), 0, a + Math.PI / 2, 0.5)); }
  // Copper cresting along the top of the wall, seen from the path
  for (let i = 0; i < 64; i++) { const a = (i + 0.5) / 64 * Math.PI * 2, p = at(a, R + 0.12, WALL + 0.1); add(M.copper, move(new T.ConeGeometry(0.03, i % 4 === 1 ? 0.42 : 0.24, 5), p[0], p[1] + 0.1, p[2])); }

  // ---------- Wings: two smaller glass drums. They are fitted out in tea.js and grow.js.
  for (const s of [-1, 1]) {
    const cx = s * WING.x, n = 12, st = Math.PI * 2 / n; block(M.brick, 1.2, Math.min(s * 5.95, s * 7), 0, -1.32, Math.max(s * 5.95, s * 7), 3.02, -1.2); block(M.brick, 1.2, Math.min(s * 5.95, s * 7), 0, 1.2, Math.max(s * 5.95, s * 7), 3.02, 1.32); block(M.iron, 1.2, Math.min(s * 5.9, s * 7), 3, -1.36, Math.max(s * 5.9, s * 7), 3.1, 1.36);
    { const g = new T.CircleGeometry(WING.r, 40); g.rotateX(-Math.PI / 2); g.translate(cx, 0.002, 0); add(M.flags, metres(g, 2.4)); block(M.flags, 2.4, Math.min(s * 5.9, s * 7), -0.05, -1.2, Math.max(s * 5.9, s * 7), 0.004, 1.2); }
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) * st, p = q => [cx + Math.sin(a + q * st / 2) * WING.r, Math.cos(a + q * st / 2) * WING.r], A = p(-1), D = p(1), mid = [(A[0] + D[0]) / 2, (A[1] + D[1]) / 2]; if (s * (cx - mid[0]) > 0 && Math.abs(mid[1]) < 1.25) continue;
      const L = Math.hypot(D[0] - A[0], D[1] - A[1]), Q = (u, y) => [A[0] + (D[0] - A[0]) * (u / L + 0.5), y, A[1] + (D[1] - A[1]) * (u / L + 0.5)]; rndOff = i * 3.7;
      for (const e of [A, D]) add(M.iron, metres(bar([e[0], 0, e[1]], [e[0], WING.wall, e[1]], 0.11), 1.2)); B(M.brick, Q, [-L / 2, 0.27], [L / 2, 0.27], 0.18, 0.54); B(M.iron, Q, [-L / 2, 0.56], [L / 2, 0.56], 0.24, 0.05); B(M.iron, Q, [-L / 2, WING.wall], [L / 2, WING.wall], 0.2, 0.12); B(M.copper, Q, [-L / 2, WING.wall + 0.075], [L / 2, WING.wall + 0.075], 0.24, 0.025);
      B(M.iron, Q, [0, 0.55], [0, 2.8], 0.035, 0.035); for (const y of [1.1, 1.65, 2.2]) B(M.iron, Q, [-L / 2, y], [L / 2, y], 0.028, 0.028); arch(Q, M.iron, 0, L - 0.08, 2.2, 0.62, 0.045); pane(Q, -L / 2, L / 2, 0.55, WING.wall);
    }
    const wp = [...Array(9)].map((_, k) => [WING.r * Math.cos(k / 8 * 1.52), WING.wall + 0.05 + WING.rise * Math.sin(k / 8 * 1.52)]), g = new T.LatheGeometry(wp.map(p => new T.Vector2(...p)), 36); { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 17, uv.getY(i) * 3.7); } g.translate(cx, 0, 0); roof.push(g.toNonIndexed());
    const wat = (a, r, y) => { const p = at(a, r, y); p[0] += cx; return p; }; for (let i = 0; i < 24; i++) for (let k = 1; k <= 8; k++) add(M.iron, metres(bar(wat(i / 24 * 6.2832, ...wp[k - 1]), wat(i / 24 * 6.2832, ...wp[k]), i % 2 ? 0.02 : 0.055, i % 2 ? 0.025 : 0.08), 1.2));
    for (const k of [2, 4, 6]) add(M.iron, move(new T.TorusGeometry(wp[k][0], 0.012, 4, 36), cx, wp[k][1], 0, Math.PI / 2)); add(M.copper, move(lathe([[0.16, 0], [0.18, 0.05], [0.06, 0.16], [0.1, 0.28], [0.03, 0.4], [0, 0.75]], 12), cx, WING.wall + WING.rise + 0.02, 0));
  }

  // ---------- Doors. Leaves hang on their outer edges; main.js swings them.
  const doors = {}, pull = lathe([[0, 0], [0.016, 0], [0.02, 0.03], [0.032, 0.045], [0.03, 0.065], [0, 0.075]], 12);
  const leaf = (P, i, s) => {
    const g = new T.Group(), w = 0.95, iron = [], cop = []; const b = (a, c, t, u = t) => iron.push(metres(bar(a, c, t, u), 1.2));
    b([0, 0.06, 0], [w, 0.06, 0], 0.05, 0.12); b([0, 2.1, 0], [w, 2.1, 0], 0.05, 0.1); for (const x of [0.045, w - 0.045]) b([x, 0, 0], [x, 2.15, 0], 0.05, 0.08); iron.push(metres(slab(0.05, 0.1, -0.015, w - 0.05, 0.62, 0.015), 1.2)); b([0, 0.66, 0], [w, 0.66, 0], 0.05, 0.08); b([w / 2, 0.66, 0], [w / 2, 2.1, 0], 0.024); for (const y of [1.14, 1.62]) b([0, y, 0], [w, y, 0], 0.024);
    for (const z of [-1, 1]) { cop.push(move(pull.clone(), w - 0.06, 1.02, z * 0.03, z * Math.PI / 2).toNonIndexed()); cop.push(slab(w - 0.08, 0.95, z * 0.028 - 0.003, w - 0.04, 1.1, z * 0.028 + 0.003).toNonIndexed()); }
    cop.push(move(new T.TorusGeometry(0.15, 0.012, 5, 24), w / 2, 0.36, 0.02).toNonIndexed(), move(new T.TorusGeometry(0.15, 0.012, 5, 24), w / 2, 0.36, -0.02).toNonIndexed());
    const m = new T.Mesh(mergeAll(iron), M.iron), c = new T.Mesh(mergeAll(cop), M.copper), gl = new T.PlaneGeometry(w - 0.08, 1.46); gl.translate(w / 2, 1.38, 0); { const uv = gl.attributes.uv; for (let k = 0; k < 4; k++) uv.setXY(k, uv.getX(k) * 0.87, uv.getY(k) * 1.46); } const v = new T.Mesh(gl, M.glassWall); v.renderOrder = 3; m.castShadow = true; g.add(m, c, v);
    g.position.set(...P(-s * 0.97, 0.01)); g.rotation.y = i * STEP + (s > 0 ? 0 : Math.PI); g.userData.shut = g.rotation.y; g.userData.s = s; scene.add(g); return g;
  };
  for (const [name, i] of [['front', 0], ['growing', 4], ['tea', 12]]) doors[name] = [leaf(bay(i), i, 1), leaf(bay(i), i, -1)];

  const paneMesh = (list, mat, name) => { const m = new T.Mesh(mergeAll(list), mat); m.renderOrder = 3; m.name = name; scene.add(m); return m; };
  paneMesh(glass, M.glassWall, 'glass walls'); paneMesh(roof, M.glassRoof, 'glass dome');
  const drips = []; for (let i = 0; i < 110; i++) { const a = rnd() * 6.283; drips.push([...at(a, R + 0.2, WALL + 0.05), WALL]); }
  return { doors, drips, prof };
}
