// Low oak units that follow the wall each side of the front door, and what is kept in them.
import * as T from 'three';
import { UNIT, unitFront, at } from './plan.js';
import { rnd, span, pick, drawn, frondLines } from './tex.js';
import { add, move, rod, lathe, slab, soft, mergeAll, metres } from './build.js';
import { matt } from './house.js';
import { BLANKETS } from './blankets.js';

const V = (x, y, z) => new T.Vector3(x, y, z), RAD = Math.PI / 180, TOP = UNIT.top;
// A length of curved board: angles in degrees, r0 and r1 may be numbers or functions of the angle. Grain runs along it.
export function arc(d0, d1, r0, r1, y0, y1, size = 1.1, outer = false) { // outer: also close the side facing away from the middle
  const n = Math.max(1, Math.ceil(Math.abs(d1 - d0) / 1.5)), P = [], N = [], U = [], f = (r, d) => typeof r === 'function' ? r(d) : r;
  const quad = (a, b, c, d, n1, n2, ua, ub, uc, ud) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); N.push(...n1, ...n2, ...n2, ...n1, ...n2, ...n1); U.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud); };
  for (let i = 0; i < n; i++) {
    const a = d0 + (d1 - d0) * i / n, b = d0 + (d1 - d0) * (i + 1) / n, p = (d, r, y) => at(d * RAD, r, y), ia = f(r0, a), ib = f(r0, b), oa = f(r1, a), ob = f(r1, b), la = a * RAD * 5.4 / size, lb = b * RAD * 5.4 / size, dn = d => at(d * RAD, -1), up = [0, 1, 0], down = [0, -1, 0];
    quad(p(b, ib, y0), p(a, ia, y0), p(a, ia, y1), p(b, ib, y1), dn(b), dn(a), [lb, y0 / size], [la, y0 / size], [la, y1 / size], [lb, y1 / size]);
    quad(p(b, ib, y1), p(a, ia, y1), p(a, oa, y1), p(b, ob, y1), up, up, [lb, ib / size], [la, ia / size], [la, oa / size], [lb, ob / size]);
    if (outer) quad(p(a, oa, y0), p(b, ob, y0), p(b, ob, y1), p(a, oa, y1), at(a * RAD, 1), at(b * RAD, 1), [la, y0 / size], [lb, y0 / size], [lb, y1 / size], [la, y1 / size]);
    quad(p(a, ia, y0), p(b, ib, y0), p(b, ob, y0), p(a, oa, y0), down, down, [la, ia / size], [lb, ib / size], [lb, ob / size], [la, oa / size]);
  }
  for (const [d, s] of [[d0, -1], [d1, 1]]) { const c = [Math.cos(d * RAD) * s, 0, -Math.sin(d * RAD) * s], i = f(r0, d), o = f(r1, d), q = [at(d * RAD, i, y0), at(d * RAD, o, y0), at(d * RAD, o, y1), at(d * RAD, i, y1)], u = [[i / size, y0 / size], [o / size, y0 / size], [o / size, y1 / size], [i / size, y1 / size]]; if (s > 0) quad(q[0], q[1], q[2], q[3], c, c, ...u); else quad(q[1], q[0], q[3], q[2], c, c, u[1], u[0], u[3], u[2]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
  // Runs on the far side of the door count their angles backwards, so their faces need turning round
  if (d1 < d0) for (const k of ['position', 'normal', 'uv']) { const t = g.attributes[k], w = t.itemSize, A = t.array; for (let i = 0; i < t.count; i += 3) for (let c = 0; c < w; c++) { const x = A[(i + 1) * w + c]; A[(i + 1) * w + c] = A[(i + 2) * w + c]; A[(i + 2) * w + c] = x; } }
  return g;
}

export function buildUnits(scene, M, S, { thing, tick, pot, mesh, hitBox, blankets, halo, flat }) {
  const F = d => unitFront(d), glowMat = new T.MeshBasicMaterial({ toneMapped: false }), spot = (deg, r, y = 0) => at(deg * RAD, r, y), slats = (list, d0, d1, y0, y1) => { const s = Math.sign(d0), a = Math.abs(d0), b = Math.abs(d1), n = Math.round((b - a) / 0.5); for (let i = 0; i < n; i++) { const d = s * (a + (i + 0.5) / n * (b - a)), [x, , z] = spot(d, F(d) + 0.026); const g = metres(new T.BoxGeometry(y1 - y0, 0.03, 0.026), 1.1), uv = g.attributes.uv, o = rnd() * 0.3 + 0.35, q = rnd(); for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) + o, uv.getY(k) + q); list.push(move(g, x, (y0 + y1) / 2, z, 0, d * RAD, Math.PI / 2)); } };
  let washMat;
  // s is the side of the room: -1 tea wing, 1 growing wing. Sections are [from, to, kind] in degrees from the door.
  const runs = [{ s: -1, parts: [[15.5, 26, 'slats'], [26, 42, 'open'], [42, 60, 'doors'], [60, 75.5, 'slats']] }, { s: 1, parts: [[15.5, 29, 'open'], [29, 45, 'slats'], [45, 60, 'open'], [60, 75.5, 'slats']] }], doors = [];
  for (const { s, parts } of runs) {
    const a = UNIT.from * s, b = UNIT.to * s, A = (m, ...q) => add(m, arc(...q));
    A(M.black, a, b, d => F(d) + 0.07, UNIT.back - 0.04, 0, 0.07); A(M.oak, a, b, d => F(d) + 0.03, UNIT.back, 0.07, 0.1); A(M.oakDark, a, b, UNIT.back - 0.04, UNIT.back, 0.1, 0.6); A(M.oak, a - s * 0.25, b + s * 0.25, d => F(d) - 0.02, UNIT.back + 0.03, 0.6, TOP);
    add(glowMat, arc(a, b, d => F(d) + 0.012, d => F(d) + 0.022, 0.588, 0.6)); // the strip of light under the lip
    for (const d of [...parts.map(p => p[0] * s), b]) { const e = 0.2 * s, o = d === a ? 0 : d === b ? -2 * e : -e; A(M.oak, d + o, d + o + 2 * e, q => F(q) + 0.03, UNIT.back, 0.1, 0.6); }
    for (const [d0, d1, kind] of parts) {
      const x = d0 * s, y = d1 * s; if (kind === 'slats') { A(M.oakDark, x, y, d => F(d) + 0.04, d => F(d) + 0.055, 0.1, 0.6); const L = []; slats(L, x + s * 0.3, y - s * 0.3, 0.1, 0.588); L.forEach(g => add(M.oak, g)); }
      if (kind === 'open') A(M.oak, x, y, d => F(d) + 0.05, UNIT.back, 0.335, 0.355);
      if (kind === 'doors') for (const k of [0, 1]) { // two curved leaves, hung on their outer edges
        const mid = (x + y) / 2, h = k ? y - s * 0.3 : x + s * 0.3, e = mid + (k ? s : -s) * 0.06, L = [arc(...(k ? [e, h] : [h, e]), d => F(d) + 0.035, d => F(d) + 0.05, 0.105, 0.584)]; slats(L, ...(k ? [e, h] : [h, e]), 0.105, 0.584);
        const G = new T.Group(), [hx, , hz] = spot(h, F(h) + 0.045); G.position.set(hx, 0, hz); scene.add(G); const g = mergeAll(L.map(flat)); g.translate(-hx, 0, -hz); mesh(g, M.oak, G); const kp = spot(e + (k ? s : -s) * 0.7, F(e) - 0.004, 0.4); mesh(new T.SphereGeometry(0.014, 12, 8).translate(kp[0] - hx, kp[1], kp[2] - hz), M.brass, G); doors.push([G, (k ? 1 : -1) * s]); }
    }
  }

  // Its light washing down the slats
  { const wash = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, map: drawn(4, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#fff'); q.addColorStop(0.25, '#777'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, w, h); }) }); washMat = wash;
    for (const s of [-1, 1]) { const g = arc(UNIT.from * s, UNIT.to * s, d => F(d) + 0.004, d => F(d) + 0.005, 0.2, 0.6), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5, (p.getY(i) - 0.2) / 0.4); const m = new T.Mesh(g, wash); m.renderOrder = 2; scene.add(m); } }

  // ---------- Left: yarn stash, blanket cupboard, crochet basket
  const COL = [0xe9dcc4, 0xc7793a, 0x7f5272, 0x4d6f7c, 0x9fae7c, 0xa8432f, 0xd9b35c, 0x5f7d6d, 0xb8697a, 0x37505f, 0xcbb8a0, 0x6b4a34], balls = [];
  const wound = matt(new T.MeshStandardMaterial({ roughness: 1, map: drawn(256, 128, (g, w, h) => { g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 330; i++) { const x = rnd() * w, y = rnd() * h, a = pick([0.5, -0.45, 1.5]) + span(-0.12, 0.12), l = span(30, 80); g.strokeStyle = i % 2 ? 'rgba(255,255,255,.8)' : 'rgba(70,70,70,.55)'; g.lineWidth = i % 2 ? 2.6 : 1.4; for (const o of [-w, 0, w]) { g.beginPath(); g.moveTo(x + o, y); g.quadraticCurveTo(x + o + Math.cos(a) * l / 2 + 4, y + Math.sin(a) * l / 2 - 4, x + o + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } } }) }));
  const ball = (x, y, z, r, c) => balls.push([x, y + r * 0.97, z, r, c]);
  for (const y of [0.1, 0.355]) for (let i = 0; i < 9; i++) { const d = -(27.4 + i * 1.62), r = span(0.052, 0.068); const c = COL[(i * 5 + (y > 0.2 ? 3 : 0)) % COL.length]; ball(...spot(d, F(d) + 0.14, y), r, c); ball(...spot(d - 0.4, F(d) + 0.28, y), r * 0.96, COL[(i * 7 + 2) % COL.length]); if (i % 2 && i < 8) ball(...spot(d - 0.8, F(d) + 0.18, y + r * 1.62), r * 0.9, COL[(i * 3 + 5) % COL.length]); }
  // folded blankets, two stacks, one of each pattern
  Object.keys(BLANKETS).forEach((k, i) => { const col = i % 2, row = i >> 1, d = -(46.6 + col * 8.8 + span(-0.3, 0.3)), g = soft(0.56, 0.094, 0.36, 0.045), u = metres(g, 0.5), [x, , z] = spot(d, F(d) + 0.27); mesh(move(u, 0, 0, 0), blankets[k], scene).position.set(x, 0.15 + row * 0.1, z); const m = scene.children.at(-1); m.rotation.y = d * RAD + span(-0.04, 0.04); });
  const basketAt = spot(-34, 5.46, TOP), basket = new T.Group(); basket.position.set(...basketAt); basket.rotation.y = -34 * RAD + Math.PI; scene.add(basket);
  const wicker = matt(new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.9, map: drawn(512, 128, (g, w, h) => { g.fillStyle = '#4a3018'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 32; x++) { const k = span(0.8, 1.12), e = (x + y) % 2; g.fillStyle = `rgb(${176 * k | 0},${128 * k | 0},${74 * k | 0})`; g.beginPath(); g.ellipse(x * 16 + 8, y * 16 + 8, e ? 9.5 : 6, 6.6, 0, 0, 7); g.fill(); } }) }));
  { mesh(lathe([[0, 0.004], [0.13, 0.004], [0.15, 0.02], [0.175, 0.13], [0.168, 0.13], [0.145, 0.022], [0, 0.014]], 36), wicker, basket); mesh(move(new T.TorusGeometry(0.172, 0.011, 8, 36), 0, 0.131, 0, Math.PI / 2), wicker, basket); mesh(move(new T.TorusGeometry(0.168, 0.009, 7, 30, Math.PI), 0, 0.131, 0), wicker, basket);
    const P = V(...basketAt), t = basket.rotation.y; for (const [x, z, r, c] of [[-0.06, 0.05, 0.066, 0xb8697a], [0.07, 0.04, 0.062, 0x5f7d6d], [0.0, -0.06, 0.064, 0xe9dcc4]]) ball(P.x + Math.cos(t) * x + Math.sin(t) * z, P.y + 0.055, P.z - Math.sin(t) * x + Math.cos(t) * z, r, c);
    const steel = new T.MeshStandardMaterial({ color: 0xc8c6be, metalness: 0.9, roughness: 0.3 }), hook = new T.Group(); mesh(rod([0, 0, 0], [0, 0.13, 0], 0.0028, 8), steel, hook); mesh(rod([0, -0.06, 0], [0, 0.02, 0], 0.0062, 10), matt(new T.MeshStandardMaterial({ color: 0xa8432f, roughness: 0.6 })), hook); mesh(new T.SphereGeometry(0.0036, 8, 6).translate(0, 0.131, 0), steel, hook); hook.position.set(0.05, 0.19, 0.02); hook.rotation.set(0.4, 0, -0.9); basket.add(hook);
    // a square somebody has started, lying beside the basket
    const g = new T.PlaneGeometry(0.17, 0.17, 10, 10), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) p.setZ(i, 0.006 + 0.006 * Math.sin(p.getX(i) * 40) * Math.sin(p.getY(i) * 31)); g.rotateX(-Math.PI / 2); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.48 + 0.48, uv.getY(i) * 0.48); g.computeVertexNormals(); const sq = mesh(g, blankets.granny, basket); sq.position.set(-0.28, 0, 0.03); sq.rotation.y = 0.3; }
  { const im = new T.InstancedMesh(new T.SphereGeometry(1, 20, 14), wound, balls.length), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color(); balls.forEach(([x, y, z, r, col], i) => { im.setMatrixAt(i, m4.compose(V(x, y, z), q.setFromEuler(e.set(rnd() * 6, rnd() * 6, rnd() * 6)), V(r, r * 0.95, r))); im.setColorAt(i, c.set(col)); }); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); }

  // ---------- Right: a shelf kept clear for parcels, books, and somewhere for the pots
  const paper = matt(new T.MeshStandardMaterial({ color: 0xe4d9c0, roughness: 0.95 })), cloths = [0x5a2a24, 0x2c4238, 0xa8854a, 0x31475a, 0x6d4a5f, 0x8b5a34, 0xc9b88f, 0x3c3a36].map(c => matt(new T.MeshStandardMaterial({ color: c, roughness: 0.8 })));
  const book = (d, y, h, t, w, i, tilt = 0) => { const [x, , z] = spot(d, F(d) + 0.17), turn = d * RAD + Math.PI; const c = i % cloths.length, G = g => move(move(g, 0, 0, 0, 0, 0, tilt), x, y, z, 0, turn); add(cloths[c], G(slab(-t / 2, 0, -w / 2, t / 2, h, w / 2))); add(paper, G(slab(-t / 2 + 0.003, 0.004, -w / 2 - 0.001, t / 2 - 0.003, h + 0.001, w / 2 - 0.006))); if (i % 3 === 0) add(M.brass, G(slab(-t / 2 - 0.0006, h * 0.72, w / 2 - 0.02, t / 2 + 0.0006, h * 0.76, w / 2 + 0.0008))); };
  let n = 0; for (const [y, from, to, top] of [[0.355, 46, 55.5, 0.2], [0.1, 49.4, 59.2, 0.2]]) for (let d = from; d < to;) { const t = span(0.018, 0.042), a = t / 5.35 / RAD; book(d + a / 2, y, span(0.15, top), t, span(0.12, 0.16), n++ * 5 + 1); d += a + 0.03; }
  book(56.3, 0.355, 0.17, 0.03, 0.13, 4, -0.2);
  { const C = spot(46.9, F(46.9) + 0.2, 0.1); add(M.stone, move(lathe([[0, 0], [0.05, 0], [0.075, 0.05], [0.07, 0.11], [0.035, 0.15], [0.042, 0.17], [0.034, 0.17], [0, 0.12]], 24), ...C)); }
  // A clock that keeps the right time
  const clock = new T.Group(); clock.position.set(...spot(38.5, 5.44, TOP)); clock.rotation.y = 38.5 * RAD + Math.PI; scene.add(clock);
  const face = new T.MeshStandardMaterial({ roughness: 0.6, envMapIntensity: 0.5, map: drawn(256, 256, g => { g.fillStyle = '#efe5cd'; g.fillRect(0, 0, 256, 256); g.strokeStyle = g.fillStyle = '#2a2118'; for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283, l = i % 5 ? 5 : 14; g.lineWidth = i % 5 ? 1.5 : 4; g.beginPath(); g.moveTo(128 + Math.sin(a) * 114, 128 - Math.cos(a) * 114); g.lineTo(128 + Math.sin(a) * (114 - l), 128 - Math.cos(a) * (114 - l)); g.stroke(); } g.font = '30px Metamorphous,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['XII', 'III', 'VI', 'IX'].forEach((t, i) => { const a = i * Math.PI / 2; g.fillText(t, 128 + Math.sin(a) * 78, 128 - Math.cos(a) * 80); }); }) });
  { const body = new T.TorusGeometry(0.098, 0.014, 10, 40); mesh(move(body, 0, 0.12, 0), M.brass, clock); mesh(move(new T.CylinderGeometry(0.098, 0.098, 0.04, 36), 0, 0.12, -0.012, Math.PI / 2), M.brass, clock); mesh(move(new T.CircleGeometry(0.094, 36), 0, 0.12, 0.0095), face, clock, false); for (const x of [-0.055, 0.055]) mesh(move(new T.SphereGeometry(0.016, 10, 8), x, 0.014, 0), M.brass, clock); mesh(move(new T.TorusGeometry(0.022, 0.005, 6, 18), 0, 0.25, 0), M.brass, clock); }
  const hand = (w, l) => { const h = mesh(slab(-w, -0.012, 0, w, l, 0.002), M.black, clock, false); h.position.set(0, 0.12, 0.012); return h; }, hour = hand(0.0032, 0.048), minute = hand(0.0022, 0.073); minute.position.z = 0.0145; let due = 0; tick.push(dt => { due -= dt; if (due > 0) return; due = 5; const t = new Date(), m = t.getMinutes() + t.getSeconds() / 60; minute.rotation.z = -m / 60 * 6.283; hour.rotation.z = -(t.getHours() % 12 + m / 60) / 12 * 6.283; });
  // A pressed fern in a frame, stones off a beach, three candles in glass, dried grasses in stoneware
  { const G = new T.Group(); G.position.set(...spot(65, 5.52, TOP)); G.rotation.set(-0.16, 65 * RAD + Math.PI, 0, 'YXZ'); scene.add(G); const w = 0.13, h = 0.34, art = new T.MeshStandardMaterial({ roughness: 0.7, envMapIntensity: 0.5, map: drawn(256, 340, (g, W, H) => { g.fillStyle = '#eee4cc'; g.fillRect(0, 0, W, H); frondLines(g, 118, 300, 235, -1.5, '#4d5a2c', 3); frondLines(g, 150, 306, 150, -1.0, '#66703a', 2.4); g.fillStyle = '#5a4a34'; g.font = 'italic 15px serif'; g.fillText('Dryopteris', 90, 328); }) }); mesh(new T.PlaneGeometry(w * 2 - 0.02, h - 0.02).translate(0, h / 2, 0.004), art, G, false); mesh(mergeAll([slab(-w, 0, -0.008, -w + 0.016, h, 0.012), slab(w - 0.016, 0, -0.008, w, h, 0.012), slab(-w, 0, -0.008, w, 0.016, 0.012), slab(-w, h - 0.016, -0.008, w, h, 0.012), slab(-w, 0, -0.01, w, h, -0.004)].map(flat)), M.walnut, G); }
  { let y = TOP; const [x, , z] = spot(-20, 5.45); for (const [r, h] of [[0.075, 0.05], [0.058, 0.04], [0.042, 0.03], [0.026, 0.022]]) { add(M.stone, move(new T.SphereGeometry(1, 18, 12), x + span(-0.006, 0.006), y + h / 2, z, 0, rnd() * 3, 0, [r, h / 2, r * 0.82])); y += h * 0.93; } }
  const jar = new T.MeshStandardMaterial({ color: 0xd9cbb0, roughness: 0.1, transparent: true, opacity: 0.32, side: T.DoubleSide, depthWrite: false }), wax = new T.MeshStandardMaterial({ color: 0xf3dfb8, roughness: 0.6, emissive: 0xff8a30, emissiveIntensity: 0.6 }), lights = [];
  for (const [d, r, h] of [[-65.2, 5.46, 0.13], [-66.9, 5.55, 0.1], [-67.3, 5.38, 0.08]]) { const [x, , z] = spot(d, r); mesh(move(lathe([[0, 0.002], [0.04, 0.002], [0.044, 0.01], [0.044, h], [0.041, h], [0.041, 0.012], [0, 0.01]], 22), x, TOP, z), jar, scene, false); mesh(move(new T.CylinderGeometry(0.038, 0.038, h * 0.5, 18), x, TOP + 0.012 + h * 0.25, z), wax, scene, false); lights.push(halo(scene, x, TOP + h * 0.75, z, 0.42, 0.3)); }

  // Copper watering can, small brass rose on the spout
  const can = new T.Group(), home = V(...spot(32.6, 5.42, TOP)); can.position.copy(home); can.rotation.y = 32.6 * RAD + 1.2; scene.add(can);
  { const cop = [lathe([[0, 0], [0.085, 0], [0.09, 0.012], [0.082, 0.12], [0.058, 0.145], [0.05, 0.145], [0.075, 0.115], [0, 0.11]], 28), rod([0.075, 0.035, 0], [0.225, 0.17, 0], 0.011, 10), move(lathe([[0.01, 0], [0.026, 0.026], [0.024, 0.032], [0, 0.034]], 16), 0.222, 0.166, 0, 0, 0, -0.85), move(new T.TorusGeometry(0.066, 0.007, 7, 22, Math.PI * 1.1), -0.07, 0.095, 0, 0, 0, Math.PI * 0.42), move(new T.TorusGeometry(0.05, 0.006, 7, 20, Math.PI), 0, 0.142, 0)]; mesh(mergeAll(cop.map(flat)), M.copper, can); }
  const drops = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(new Float32Array(40 * 6), 3)), new T.LineBasicMaterial({ color: 0xcfdfe6, transparent: true, opacity: 0.7 })); drops.visible = false; drops.frustumCulled = false; scene.add(drops);

  // ---------- Pots, up off the floor
  const small = [[21.5, 5.5, 6, 0.75], [25.5, 5.44, 0, 0.62], [44, 5.5, 1, 0.8], [49, 5.42, 4, 0.8], [53.5, 5.52, 5, 0.62], [58, 5.42, 7, 0.95], [70, 5.46, 0, 0.78], [73.4, 5.55, 6, 0.72], [-24.6, 5.52, 5, 0.55], [-28, 5.44, 6, 0.7], [-42.5, 5.52, 7, 0.95], [-47, 5.42, 4, 0.8], [-52.5, 5.5, 0, 0.75], [-58, 5.46, 1, 0.72], [-71.6, 5.48, 4, 0.9]];
  small.forEach(([d, r, k, s], i) => { const p = spot(d, r); pot(p[0], p[2], span(0.075, 0.105), span(0.13, 0.17), k, s, [M.terra, M.glaze, M.terra, M.stone][i % 4], TOP); });
  { const p = spot(-61.6, 5.52); pot(p[0], p[2], 0.06, 0.2, 5, 0.5, M.stone, TOP); }

  // ---------- Using them
  const reach = (d, r, y) => V(...spot(d, r, y)), out = { can, doors, glowMat, wax, open: false, busy: 0 };
  let swing = 0; tick.push(dt => { swing += ((out.open ? 1 : 0) - swing) * Math.min(1, dt * 3.4); for (const [G, k] of doors) G.rotation.y = k * swing * 1.75; });
  thing({ name: 'Blanket cupboard', at: reach(-51, 5.3, 0.5), from: reach(-51, 4.45), reach: 1.7, hit: hitBox(1.7, 0.6, 0.5, ...spot(-51, 5.42, 0.3)), verb: () => 'Choose a blanket', panel: 'cupboard', use() { out.open = true; return 'wood'; } });
  thing({ name: 'Crochet basket', at: reach(-34, 5.4, 0.8), from: reach(-34, 4.5), reach: 1.6, hit: hitBox(0.75, 0.75, 0.6, ...spot(-34, 5.42, 0.6)), verb: () => 'Learn to crochet', crochet: true, use: () => 'cloth' });
  thing({ name: 'Watering can', at: reach(32.6, 5.4, 0.8), from: reach(36, 4.1), reach: 2, idle: () => out.busy <= 0, hit: hitBox(0.5, 0.4, 0.5, ...spot(32.6, 5.42, 0.85)), verb: () => 'Water the plants', note: 'The plants have had a drink.', use() { if (out.busy > 0) return null; out.busy = 7.5; return 'pour'; } });
  const visits = [[25.5, 5.44], [44, 5.5], [49, 5.42]], from = V(0, 0, 0), to = V(0, 0, 0); tick.push((dt, t) => {
    if (out.busy <= 0) { drops.visible = false; return; } out.busy = Math.max(0, out.busy - dt); const u = 7.5 - out.busy, leg = Math.min(3, Math.floor(u / 1.9)), k = Math.min(1, (u - leg * 1.9) / 0.6), e = k * k * (3 - 2 * k), stop = i => i < 0 || i > 2 ? home : to.set(...spot(visits[i][0] - 1.6, visits[i][1] - 0.05, TOP + 0.36)).clone();
    from.copy(stop(leg - 1)); can.position.copy(from).lerp(stop(leg), e); if (leg === 0 || leg === 3) can.position.y += Math.sin(e * Math.PI) * 0.12; const tilt = leg < 3 ? Math.min(1, Math.max(0, (u - leg * 1.9 - 0.5) * 3)) * Math.min(1, Math.max(0, (leg * 1.9 + 1.85 - u) * 5)) : 0, a = (leg < 3 ? visits[leg][0] : 32.6) * RAD; can.rotation.set(0, leg < 3 ? a : 32.6 * RAD + 1.2 * e, -tilt * 0.62, 'YXZ');
    drops.visible = tilt > 0.7; if (drops.visible) { const p = drops.geometry.attributes.position, s = can.localToWorld(V(0.245, 0.19, 0)); for (let i = 0; i < 40; i++) { const f = (t * 2.2 + i * 0.377) % 1, x = Math.sin(i * 12.9) * 0.02, z = Math.cos(i * 7.7) * 0.02, y = s.y - 0.24 * f * f - 0.05 * f, q = s.x + x + Math.cos(a) * 0.05 * f, w = s.z + z - Math.sin(a) * 0.05 * f; p.setXYZ(i * 2, q, y, w); p.setXYZ(i * 2 + 1, q, y - 0.012 - 0.02 * f, w); } p.needsUpdate = true; }
  });
  out.glow = (k, fl) => { glowMat.color.setRGB(1.0 * k + 0.12, 0.6 * k + 0.09, 0.26 * k + 0.06); washMat.color.setRGB(0.24 * k, 0.135 * k, 0.05 * k); for (const h of lights) h.material.opacity = 0.26 * fl; };
  return out;
}
