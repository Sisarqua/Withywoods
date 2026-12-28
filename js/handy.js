// The small things you can do with your hands: the smoke, rolling, the candle, the roof vent and drawing on a misted pane.
import * as T from 'three';
import { W } from './weather.js';
import { at, R, STEP, WALL, RISE, EYE } from './plan.js';
import { rnd, span } from './tex.js';
import { bar, rod, move, mergeAll } from './build.js';

const V = (x, y, z) => new T.Vector3(x, y, z), ease = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

// ---------- One in the hand. It lives in the ashtray, the tin or the hand, burns down as it is smoked, and grows ash.
export function makeSmoke({ TB, tray1, lit, parts, smoke, haloTex, paperMat, ashMat, herbMat, tick, grinderLid, tinned }) {
  const L = 0.066, trayPos = lit.position.clone(), trayQ = lit.quaternion.clone(), hand = new T.Group(), HOLD = V(0.062, -0.088, -0.25), holdQ = new T.Quaternion().setFromEuler(new T.Euler(-0.75, 0, 0.5)), MOUTH = V(0.004, -0.062, -0.115), mouthQ = new T.Quaternion().setFromEuler(new T.Euler(-1.42, 0, 0.03));
  hand.position.copy(HOLD); hand.quaternion.copy(holdQ);
  const J = { where: 'tray', lit: false, k: 0.9, ash: 0, busy: 0, tin: 4, ground: 1, hand, now: '' }; let job = null, heat = 0, thick = 0;
  const ashy = new T.Mesh(new T.CylinderGeometry(0.0034, 0.0039, 1, 8), ashMat); lit.add(ashy);
  const size = () => { const [b, c, ember] = parts, l = L * J.k; b.scale.y = J.k; b.position.y = l / 2; c.position.y = l + 0.002; ember.position.y = l + 0.005; ashy.visible = J.ash > 0.001; ashy.scale.y = Math.max(0.001, J.ash); ashy.position.y = l + 0.006 + J.ash / 2; };
  const place = () => { if (J.where === 'hand') { hand.add(lit); lit.position.set(0, 0, 0); lit.quaternion.identity(); } else { tray1.add(lit); lit.position.copy(trayPos); lit.quaternion.copy(trayQ); } lit.visible = J.where !== 'none'; tinned.forEach((m, i) => { m.visible = i < J.tin; }); size(); };
  const run = (secs, fn, done) => { J.busy = secs; job = { t: 0, secs, fn, done }; };
  // Breath: soft puffs that leave the mouth together and come apart
  const puffs = [...Array(16)].map(() => { const m = new T.Sprite(new T.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, opacity: 0, color: 0xcfcac4 })); m.visible = false; m.renderOrder = 9; m.frustumCulled = false; return m; }); let cam = null, gone = 9;
  const breathe = () => { gone = 0; const d = V(0, -0.12, -1).applyQuaternion(cam.quaternion), s = V(0, -0.06, -0.12).applyQuaternion(cam.quaternion).add(cam.position); puffs.forEach((m, i) => { m.userData = { p: s.clone(), v: d.clone().multiplyScalar(span(0.55, 0.95)).add(V(span(-0.11, 0.11), span(-0.03, 0.1), span(-0.11, 0.11))), late: i * 0.075, s: span(0.7, 1.3) }; }); };
  J.join = (c, scene) => { cam = c; c.add(hand); scene.add(c, ...puffs); place(); };
  J.set = o => { Object.assign(J, o); place(); };
  J.light = () => { J.lit = true; size(); return 'strike'; };
  J.take = () => { J.where = 'hand'; place(); return 'paper'; };
  J.fresh = () => { J.tin--; J.k = 1; J.ash = 0; J.lit = false; J.where = 'hand'; place(); return 'paper'; };
  J.back = () => { if (!J.lit && J.k === 1) { J.tin++; J.where = 'none'; } else J.where = 'tray'; place(); return 'paper'; };
  J.tap = () => { J.ash = 0; size(); return 'tap'; };
  J.out = () => { J.lit = false; J.ash = 0; if (J.where === 'hand') J.where = J.k < 0.3 ? 'none' : 'tray'; else if (J.k < 0.3) J.where = 'none'; place(); return 'stub'; };
  J.draw = () => { let burnt = 0; run(2.7, (u, dt) => { const e = u < 1.9 ? ease(u / 0.6) : 1 - ease((u - 1.95) / 0.6); hand.position.lerpVectors(HOLD, MOUTH, e); hand.quaternion.slerpQuaternions(holdQ, mouthQ, e); const on = u > 0.6 && u < 1.8; heat += ((on ? 1 : 0) - heat) * Math.min(1, dt * 6); if (on) { const b = Math.min(0.1 - burnt, dt * 0.085); burnt += b; J.k = Math.max(0.18, J.k - b); J.ash = Math.min(0.016, J.ash + b * 0.07); size(); } }, () => { hand.position.copy(HOLD); hand.quaternion.copy(holdQ); breathe(); J.breath = true; }); return 'draw'; };
  const lidP = grinderLid.position.clone(), lidQ = grinderLid.quaternion.clone(), onP = V(0.02, 0.0335, 0.21), onQ = new T.Quaternion(), spin = new T.Quaternion();
  J.grind = () => { run(3.4, u => { const e = u < 2.8 ? ease(u / 0.5) : 1 - ease((u - 2.85) / 0.5); grinderLid.position.lerpVectors(lidP, onP, e); grinderLid.position.y += Math.sin(e * Math.PI) * 0.035; spin.setFromAxisAngle(V(0, 1, 0), Math.sin(u * 7) * 0.9); grinderLid.quaternion.slerpQuaternions(lidQ, u > 0.5 && u < 2.8 ? spin : onQ, e); }, () => { grinderLid.position.copy(lidP); grinderLid.quaternion.copy(lidQ); J.ground = 1; }); return 'grind'; };
  // Rolling: a paper laid flat, a line of green, then it curls shut and goes in the tin
  const spot = V(-0.02, 0.004, 0.3), leaf = new T.Mesh(new T.PlaneGeometry(0.076, 0.036, 1, 12), paperMat.clone()), herb = new T.Mesh(mergeAll([...Array(60)].map(() => move(new T.IcosahedronGeometry(span(0.0012, 0.0026), 0), span(-0.032, 0.032), 0.002, span(-0.003, 0.003)))), herbMat), G = new T.Group(); leaf.material.side = T.DoubleSide; G.add(leaf, herb); G.position.copy(spot); G.rotation.y = 0.12; G.visible = false; TB.add(G);
  const curl = k => { const p = leaf.geometry.attributes.position, uv = leaf.geometry.attributes.uv; for (let i = 0; i < p.count; i++) { const s = (uv.getY(i) - 0.5) * 0.036, r = 0.0045 + (1 - k) * (1 - k) * 0.16, a = s / r; p.setXYZ(i, p.getX(i), r - Math.cos(a) * r, Math.sin(a) * r); } leaf.geometry.computeVertexNormals(); };
  J.roll = () => { G.visible = true; const end = V(0.02, 0.03, -0.09); run(4.6, u => { const inn = ease(u / 0.5); leaf.material.opacity = 1; G.scale.setScalar(Math.max(0.01, inn)); herb.scale.set(ease((u - 0.6) / 0.9) || 0.001, 1, 1); curl(ease((u - 1.7) / 1.5)); herb.visible = u > 0.6 && u < 3; G.position.lerpVectors(spot, end, ease((u - 3.5) / 1)); G.position.y += Math.sin(ease((u - 3.5) / 1) * Math.PI) * 0.06; }, () => { G.visible = false; J.tin = Math.min(6, J.tin + 1); J.ground = 0; place(); }); return 'paper'; };
  const tip = V(0, 0, 0); let glow = 0;
  tick.push((dt, t) => {
    if (job) { job.t += dt; J.busy = Math.max(0.001, job.secs - job.t); job.fn(Math.min(job.t, job.secs), dt); if (job.t >= job.secs) { const d = job.done; job = null; J.busy = 0; heat = 0; d(); J.finished?.(); } }
    const held = J.where === 'hand'; if (!job && held) { hand.position.set(HOLD.x + Math.sin(t * 0.9) * 0.0016, HOLD.y + Math.sin(t * 1.3) * 0.0022, HOLD.z); }
    if (J.lit && J.where !== 'none' && !job && J.k > 0.2) { J.k -= dt * 0.0011; J.ash = Math.min(0.016, J.ash + dt * 0.00009); size(); } // it burns down slowly on its own too
    const ember = parts[2]; ember.visible = J.lit; ember.scale.setScalar(0.92 + 0.1 * Math.sin(t * 2.1) * Math.sin(t * 0.7) + heat * 0.35); ember.material.color.setRGB(3.4 + heat * 3.2, 0.85 + heat * 0.75, 0.16 + heat * 0.08);
    thick += ((J.lit && J.where !== 'none' ? 1 : 0) - thick) * Math.min(1, dt * (J.lit ? 0.6 : 1.4)); glow += ((held ? 1 : 0) - glow) * Math.min(1, dt * 3);
    if (J.where !== 'none') { ember.updateWorldMatrix(true, false); ember.getWorldPosition(tip); smoke.forEach(m => m.position.copy(tip)); }
    smoke.forEach((m, i) => { m.material.uniforms.on.value = thick * (i ? 0.6 : 1) * (held ? 0.75 : 1); m.material.uniforms.tall.value = 1 - 0.72 * glow; m.visible = thick > 0.01; });
    if (gone < 6) { gone += dt; for (const m of puffs) { const o = m.userData, u = gone - o.late; m.visible = u > 0 && u < 4.5; if (!m.visible) continue; const s = 1 - Math.exp(-u * 1.5); m.position.copy(o.p).addScaledVector(o.v, s * 0.95); m.position.y += u * u * 0.012; m.scale.setScalar((0.05 + s * 0.42) * o.s); m.material.opacity = 0.17 * Math.min(1, u * 4) * Math.pow(Math.max(0, 1 - u / 4.5), 1.5); } }
  });
  return J;
}

// ---------- Four glass flaps in the little room on top of the dome, wound open by a brass handle on a pillar
export function makeVent(scene, M, { mesh, flat, tick, thing, hitBox }) {
  const er = EYE, ey = WALL + 0.08 + RISE * Math.sin(Math.acos(EYE / (R + 0.05))), flaps = [], w = 0.98, h = 0.7;
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) * Math.PI / 2, G = new T.Group(); G.position.set(...at(a, er + 0.03, ey + 0.87)); G.rotation.order = 'YXZ'; G.rotation.y = a; const f = [bar([-w / 2, 0, 0], [w / 2, 0, 0], 0.04), bar([-w / 2, -h, 0], [w / 2, -h, 0], 0.04), bar([-w / 2, 0, 0], [-w / 2, -h, 0], 0.04), bar([w / 2, 0, 0], [w / 2, -h, 0], 0.04), bar([0, 0, 0], [0, -h, 0], 0.02)]; mesh(mergeAll(f.map(flat)), M.copper, G); const p = new T.Mesh(new T.PlaneGeometry(w, h).translate(0, -h / 2, 0), M.glassRoof); p.renderOrder = 3; G.add(p); scene.add(G); flaps.push(G); }
  const A = 3.5 * STEP - STEP, P = at(A, R - 0.13, 1.32), crank = new T.Group(); crank.position.set(...P); crank.rotation.y = A + Math.PI; scene.add(crank); // on the pillar over the bookshelves
  mesh(mergeAll([move(new T.CylinderGeometry(0.05, 0.05, 0.03, 24), 0, 0, 0.01, Math.PI / 2), move(new T.CylinderGeometry(0.012, 0.012, 0.08, 10), 0, 0, 0.05, Math.PI / 2)].map(flat)), M.brass, crank); const wheel = new T.Group(); wheel.position.z = 0.085; crank.add(wheel);
  mesh(mergeAll([move(new T.TorusGeometry(0.085, 0.009, 8, 32), 0, 0, 0), rod([-0.085, 0, 0], [0.085, 0, 0], 0.006, 6), rod([0, -0.085, 0], [0, 0.085, 0], 0.006, 6), rod([0.062, 0.062, 0], [0.062, 0.062, 0.05], 0.011, 10)].map(flat)), M.brass, wheel); mesh(rod([0.03, 0, 0.012], [0.03, 2.05, 0.012], 0.004, 5), M.brass, crank);
  const v = thing({ name: 'Roof vent handle', on: false, k: 0, at: V(P[0], 1.32, P[2]), from: V(...at(A, 4.6)), reach: 1.75, hit: hitBox(0.42, 0.5, 0.42, ...at(A, R - 0.2, 1.32)), verb: () => v.on ? 'Close the roof vent' : 'Open the roof vent', use() { v.on = !v.on; return 'wind'; } });
  tick.push(dt => { const d = (v.on ? 1 : 0) - v.k; if (Math.abs(d) > 0.0005) { v.k += Math.sign(d) * Math.min(Math.abs(d), dt * 0.42); wheel.rotation.z = -v.k * 14; for (const G of flaps) G.rotation.x = -ease(v.k) * 1.2; } }); return v;
}

// ---------- A cold pane that takes a drawing. Breathe on it, draw with a fingertip, and it runs a little.
export function makePane(scene, { tick, thing, hitBox }) {
  const aa = -5 * STEP, half = STEP / 2, face = R * Math.cos(half), w = 2.2, h = 1.34, W2 = 1024, H2 = 624, c = document.createElement('canvas'); c.width = W2; c.height = H2; const g = c.getContext('2d'), tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0, fog: false }), m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.position.set(...at(aa, face - 0.006, 0.66 + h / 2)); m.rotation.y = aa + Math.PI; m.renderOrder = 4; scene.add(m);
  const mist = () => { g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W2, H2); g.fillStyle = 'rgba(255,255,255,.62)'; g.fillRect(0, 0, W2, H2); for (let i = 0; i < 90; i++) { const x = rnd() * W2, y = rnd() * H2, r = span(40, 150), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,255,255,${span(0.05, 0.2)})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${span(0.05, 0.3)})`; g.beginPath(); g.arc(rnd() * W2, rnd() * H2, span(0.6, 2), 0, 7); g.fill(); } tex.needsUpdate = true; };
  let runs = [], prev = null, want = 0; const wipe = (x, y, r, k = 1) => { g.globalCompositeOperation = 'destination-out'; const q = g.createRadialGradient(x, y, r * 0.35, x, y, r); q.addColorStop(0, `rgba(0,0,0,${k})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const P = thing({ name: 'Misted window', at: V(...at(aa, 5.6, 1.35)), reach: 1.9, hit: hitBox(0.9, 1.3, 0.9, ...at(aa, 5.75, 1.33)), verb: () => 'Draw on the glass', mesh: m, drawn: false,
    seat: { kind: 'glass', eye: V(...at(aa - 0.045, 4.85, 1.5)), look: V(...at(aa - 0.045, 5.9, 1.36)), stand: V(...at(aa - 0.045, 4.7)) },
    open() { if (!P.drawn) mist(); want = 1; }, breathe() { mist(); runs = []; P.drawn = false; mat.opacity = 0; want = 1; return 'breath'; }, lift() { prev = null; },
    stroke(uv) { const x = uv.x * W2, y = (1 - uv.y) * H2; P.drawn = true; if (prev) { const d = Math.hypot(x - prev[0], y - prev[1]), n = Math.ceil(d / 4); for (let i = 1; i <= n; i++) wipe(prev[0] + (x - prev[0]) * i / n, prev[1] + (y - prev[1]) * i / n, 11); } else wipe(x, y, 11); if (rnd() < 0.05 && runs.length < 8) runs.push({ x, y, v: span(14, 46), left: span(30, 170) }); prev = [x, y]; tex.needsUpdate = true; } });
  tick.push(dt => { mat.opacity += (want * 0.9 - mat.opacity) * Math.min(1, dt * 1.1); m.visible = mat.opacity > 0.01; mat.color.copy(W.horizon.value).multiplyScalar(0.9).addScalar(0.1 + 0.1 * W.glow.value); if (runs.length) { for (const o of runs) { const s = o.v * dt * (0.4 + rnd()); o.y += s; o.left -= s; o.x += span(-0.6, 0.6); wipe(o.x, o.y, 4.2, 0.8); } runs = runs.filter(o => o.left > 0 && o.y < H2); tex.needsUpdate = true; } });
  return P;
}
