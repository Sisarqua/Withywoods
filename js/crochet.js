// Crochet lessons in UK terms. One real strand of yarn is modelled all the way through: every loop is eight points along it,
// and a stitch is made by moving those points exactly where the hook would take them, so what is left behind is a true stitch.
// Everything is drawn for a right-hander; a left-hander gets the whole scene mirrored and the words swapped.
import * as T from 'three';
import { drawn } from './tex.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), YR = 0.15, WOOL = new T.Color(0xeadfc8), BRIGHT = new T.Color(0xe08a2e), ease = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

// ---------- Tubes of yarn that can be reshaped every frame
const RAD = 10;
class Yarn {
  constructor(mat, max, per = 6) {
    this.max = max; this.per = per; const n = (max * per + 1) * (RAD + 1); this.p = new Float32Array(n * 3); this.n = new Float32Array(n * 3); this.u = new Float32Array(n * 2); this.c = new Float32Array(n * 3); const g = this.g = new T.BufferGeometry(), ix = [];
    for (let i = 0; i < max * per; i++) for (let k = 0; k < RAD; k++) { const a = i * (RAD + 1) + k, b = a + RAD + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.BufferAttribute(this.n, 3)); g.setAttribute('uv', new T.BufferAttribute(this.u, 2)); g.setAttribute('color', new T.BufferAttribute(this.c, 3)); g.setIndex(ix); this.mesh = new T.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  set(pts, col) { // col(i): colour near point i
    const m = pts.length, segs = Math.min(this.max, m - 1) * this.per, P = V(), t = V(), N = V(0, 0.3, 1), B = V(), prev = V(), a = V(), b = V(); let len = 0, o = 0; const at = (i, f, out) => { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[Math.min(m - 1, i + 1)], p3 = pts[Math.min(m - 1, i + 2)], f2 = f * f, f3 = f2 * f; for (const k of ['x', 'y', 'z']) out[k] = 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * f3); return out; };
    for (let j = 0; j <= segs; j++) {
      const i = Math.min(m - 2, Math.floor(j / this.per)), f = j / this.per - i; at(i, f, P); const e = 0.02; t.copy(at(i, Math.min(1, f + e), a)).sub(at(i, Math.max(0, f - e), b)); if (t.lengthSq() < 1e-12) t.set(1, 0, 0); t.normalize(); N.addScaledVector(t, -N.dot(t)); if (N.lengthSq() < 1e-6) N.set(t.y, -t.x, 0.1); N.normalize(); B.crossVectors(t, N); if (j) len += P.distanceTo(prev); prev.copy(P); const c = col ? col(i + f) : WOOL;
      for (let k = 0; k <= RAD; k++) { const q = k / RAD * 6.2832, x = Math.cos(q), y = Math.sin(q), nx = N.x * x + B.x * y, ny = N.y * x + B.y * y, nz = N.z * x + B.z * y; this.p[o * 3] = P.x + nx * YR; this.p[o * 3 + 1] = P.y + ny * YR; this.p[o * 3 + 2] = P.z + nz * YR; this.n[o * 3] = nx; this.n[o * 3 + 1] = ny; this.n[o * 3 + 2] = nz; this.u[o * 2] = len * 1.15; this.u[o * 2 + 1] = k / RAD; this.c[o * 3] = c.r; this.c[o * 3 + 1] = c.g; this.c[o * 3 + 2] = c.b; o++; }
    }
    this.g.setDrawRange(0, segs * RAD * 6); this.count = segs; for (const k of ['position', 'normal', 'uv', 'color']) this.g.attributes[k].needsUpdate = true; return this;
  }
  part(k) { this.g.setDrawRange(0, Math.floor(this.count * Math.min(1, Math.max(0, k))) * RAD * 6); }
}

// ---------- What a loop looks like once it is part of the fabric. a: along the work, l: across, n: out of the page
const frame = (o, a, l, n) => q => o.clone().addScaledVector(a, q[0]).addScaledVector(l, q[1]).addScaledVector(n, q[2]);
const LINK = [[0, -0.02, -0.02], [0.45, -0.34, 0.13], [1.0, -0.35, 0.1], [1.32, -0.13, -0.1], [1.32, 0.13, -0.1], [1.0, 0.35, 0.1], [0.45, 0.34, 0.13], [0.5, 0, -0.3]];
const LEFT = V(-1, 0, 0), UP = V(0, 1, 0), OUT_ = V(0, 0, 1);
const chainLink = o => LINK.map(frame(o, LEFT, UP, OUT_)); // lies flat, its V facing you
const topLink = o => LINK.map(frame(o, LEFT, V(0, 0.42, -0.9).normalize(), V(0, 0.9, 0.42).normalize())); // the V along the top of a row
const legs = (foot, x, y, w = 0.2) => { const h = y - foot.y; return [V(foot.x + 0.1, foot.y - 0.02, foot.z - 0.3), V(foot.x + 0.08, foot.y - 0.04, foot.z + 0.2), V(foot.x + 0.13, foot.y + h * 0.45, 0.22), V(x + w, y - 0.12, 0.12), V(x - w, y - 0.12, -0.02), V(foot.x - 0.1, foot.y + h * 0.45, 0.2), V(foot.x - 0.08, foot.y - 0.02, foot.z + 0.2), V(foot.x - 0.12, foot.y, foot.z - 0.3)]; };
const wrapAt = (x, y) => [V(x + 0.05, y - 0.2, -0.28), V(x + 0.34, y - 0.24, -0.1), V(x + 0.3, y - 0.18, 0.24), V(x + 0.08, y, 0.36), V(x - 0.12, y + 0.12, 0.36), V(x - 0.32, y + 0.24, 0.2), V(x - 0.3, y + 0.2, -0.14), V(x - 0.05, y + 0.05, -0.3)];

// ---------- Loops while the hook has them
const Z = OUT_, axes = u => { const f = Z.clone().addScaledVector(u, -u.z).normalize(), up = new T.Vector3().crossVectors(u, f); if (up.y < 0) up.negate(); return [f, up]; }, RR = 0.41;
const onHook = (hook, spec) => { // spec.s: how far back from the tip. spec.at: left standing where the hook has gone. spec.b: foot, spec.hole: comes up through the fabric
  const [f, up] = axes(hook.u), c = spec.at || hook.h.clone().addScaledVector(hook.u, -spec.s), p = (a, b) => c.clone().addScaledVector(f, a * RR).addScaledVector(up, b * RR), b = spec.b, d = spec.hole ? 0.28 : 0.14;
  if (spec.wrap) return [spec.wrap.clone(), p(-1.1, -0.8), p(-1.05, 0), p(-0.62, 0.86), p(0.62, 0.86), p(1.05, 0), p(0.75, -0.85), p(-0.2, -1.25)];
  return [V(b.x + 0.08, b.y, b.z - d), V(b.x + 0.06, b.y + 0.04, b.z + (spec.hole ? 0.22 : -0.06)), p(-1, 0), p(-0.6, 0.85), p(0.6, 0.85), p(1, 0), V(b.x - 0.06, b.y + 0.04, b.z + (spec.hole ? 0.24 : 0.1)), V(b.x - 0.1, b.y, b.z - d)];
};
const caught = (hook, e, g) => { const [f, up] = axes(hook.u), c = hook.h.clone().addScaledVector(hook.u, -0.42), p = (a, b) => c.clone().addScaledVector(f, a * 0.3).addScaledVector(up, b * 0.3), q = p(-1.3, -1.2); return [e.clone().lerp(q, 0.35).add(V(0, 0, -0.1)), e.clone().lerp(q, 0.75).add(V(0, 0, -0.12)), p(-1, 0), p(-0.6, 0.85), p(0.6, 0.85), p(1, -0.1), p(0.3, -1.1), p(-0.8, -1.3).lerp(g, 0.12)]; };
const dragged = (hook, gate) => { const [f, up] = axes(hook.u), c = hook.h.clone().addScaledVector(hook.u, -0.42), p = (a, b) => c.clone().addScaledVector(f, a * 0.3).addScaledVector(up, b * 0.3), g = (x, z) => gate.clone().add(V(x, -0.08, z)); return [g(-0.55, -0.14), g(0, -0.12), p(-1, 0), p(-0.6, 0.85), p(0.6, 0.85), p(1, 0), g(0, 0.12), g(-0.55, 0.12)]; };

const WORK = V(-1, 0, 0), INTO = V(-0.3, -0.38, -0.87).normalize(), ch = 0.78; // ch: how high the hook rides over the work
const sit = (x, y, s = 1) => ({ h: V(x - s, y + ch, 0.05), u: WORK });
// Each maker returns the moves of one stitch. A move: hook, loops, count on the hook, words. `from` is where the loop on the hook stands.
function chainMoves(o) {
  const c = o.clone().add(V(-0.1, ch, 0.05)), n = o.clone().add(V(-1, 0, 0)), P = { b: o };
  return { ids: 2, rest: [chainLink(o)], next: n, moves: [
    { hook: sit(o.x, o.y), L: [{ ...P, s: 0.9 }, null] }, { hook: sit(o.x, o.y, 1.25), L: [{ ...P, s: 1.15 }, 'yo'] }, { hook: sit(o.x, o.y, -0.75), L: [{ ...P, at: c }, { drag: c }] }, { hook: sit(o.x - 0.35, o.y, 0.4), L: [0, { b: n, s: 0.55 }] }, { hook: sit(n.x, n.y), L: [0, { b: n, s: 0.9 }] }] };
}
function dcMoves(o, H, n) {
  const c = o.clone().add(V(-0.1, ch, 0.05)), P = { b: o }, yTop = n.y, q = V(n.x + 0.15, o.y + ch, 0.05), In = { h: H.clone().addScaledVector(INTO, 0.95), u: INTO }, Up = { h: V(n.x - 0.45, o.y + ch, 0.05), u: WORK }, Q = { b: H, hole: 1 };
  return { ids: 3, rest: [topLink(o), legs(H, n.x, yTop)], next: n, moves: [
    { hook: sit(o.x, o.y), L: [{ ...P, s: 0.9 }, null, null] }, { hook: { h: H.clone().add(V(0.1, 0.2, 0.75)), u: INTO }, L: [{ ...P, s: 1.1 }, null, null] }, { hook: In, L: [{ ...P, s: 2.3 }, null, null] }, { hook: In, L: [{ ...P, s: 2.3 }, 'yo', null] }, { hook: { h: H.clone().add(V(0.15, 0.25, 0.75)), u: INTO }, L: [{ ...P, s: 1.25 }, { ...Q, s: 0.4 }, null] }, { hook: Up, L: [{ ...P, s: 1.4 }, { ...Q, s: 0.62 }, null] },
    { hook: { h: V(n.x - 0.75, o.y + ch, 0.05), u: WORK }, L: [{ ...P, at: c }, { ...Q, at: q }, 'yo'] }, { hook: sit(o.x, o.y, -0.95), L: [{ ...P, at: c }, { ...Q, at: q }, { drag: q }] }, { hook: sit(n.x, n.y, 0.5), L: [0, 0, { b: n, s: 0.62 }] }, { hook: sit(n.x, n.y), L: [0, 0, { b: n, s: 0.9 }] }] };
}
function trMoves(o, H, n) {
  const c = o.clone().add(V(-0.1, ch, 0.05)), base = o.clone().add(V(-0.15, 0, -0.1)), P = { b: o }, mid = V((H.x + n.x) / 2, H.y + (n.y - H.y) * 0.45, 0), y = o.y + ch, W1 = { wrap: base }, In = { h: H.clone().addScaledVector(INTO, 0.95), u: INTO }, Q = { b: H, hole: 1 }, q = V(n.x + 0.02, y, 0.05), w = V(n.x + 0.46, y, 0.05), hk = x => ({ h: V(x, y, 0.05), u: WORK }), R1 = { b: mid };
  return { ids: 5, rest: [topLink(o), wrapAt(mid.x, mid.y), legs(H, mid.x, mid.y), legs(mid.clone().add(V(0, 0, 0)), n.x, n.y)], next: n, moves: [
    { hook: sit(o.x, o.y), L: [{ ...P, s: 0.9 }, null, null, null, null] }, { hook: sit(o.x, o.y, 1.2), L: [{ ...P, s: 1.15 }, 'yo', null, null, null] }, { hook: sit(o.x, o.y, 1.5), L: [{ ...P, s: 1.5 }, { ...W1, s: 0.85 }, null, null, null] }, { hook: { h: H.clone().add(V(0.1, 0.2, 0.75)), u: INTO }, L: [{ ...P, s: 1.7 }, { ...W1, s: 1.1 }, null, null, null] }, { hook: In, L: [{ ...P, s: 2.75 }, { ...W1, s: 2.15 }, null, null, null] }, { hook: In, L: [{ ...P, s: 2.75 }, { ...W1, s: 2.15 }, 'yo', null, null] },
    { hook: hk(n.x - 0.6), L: [{ ...P, s: 1.5 }, { ...W1, s: 1.06 }, { ...Q, s: 0.62 }, null, null] }, { hook: hk(n.x - 0.85), L: [{ ...P, at: c }, { ...W1, at: w }, { ...Q, at: q }, 'yo', null] }, { hook: hk(n.x + 1.0), L: [{ ...P, at: c.clone().add(V(0.55, 0, 0)) }, { ...W1, at: w }, { ...Q, at: q }, { drag: q }, null] }, { hook: hk(n.x - 0.5), L: [{ ...P, s: 1.4 }, 1, 2, { ...R1, s: 0.62 }, null] },
    { hook: hk(n.x - 0.8), L: [{ ...P, at: c }, 1, 2, { ...R1, at: q }, 'yo'] }, { hook: sit(o.x, o.y, -0.95), L: [{ ...P, at: c }, 1, 2, { ...R1, at: q }, { drag: q }] }, { hook: sit(n.x, n.y, 0.5), L: [0, 1, 2, 3, { b: n, s: 0.62 }] }, { hook: sit(n.x, n.y), L: [0, 1, 2, 3, { b: n, s: 0.9 }] }] };
}
// Turns a move into the hook, and every point of the loose part of the strand
function solve(st, m, tailEnd) {
  const g = V(st.next.x - 3.4, Math.max(m.hook.h.y, st.next.y + ch) + 1.5, -1.5), out = []; let e = tailEnd; const slackFrom = m.L.findIndex(l => l === null);
  m.L.forEach((l, i) => { let p; if (l === null) { const k = m.L.length - slackFrom + 1, a = (i - slackFrom) / k, b = 1 / k; p = [...Array(8)].map((_, j) => { const t = a + b * (j + 0.5) / 8, v = e.clone().lerp(g, t); v.y -= Math.sin(t * Math.PI) * 0.35; return v; }); } else { p = typeof l === 'number' ? st.rest[l] : l === 'yo' ? caught(m.hook, e, g) : l.drag ? dragged(m.hook, l.drag) : onHook(m.hook, l); if (m.L[i + 1] !== null || i === slackFrom - 1) e = p[7]; } out.push(...p); });
  const last = slackFrom < 0 ? out.at(-1) : null; if (last) { const a = last.clone().lerp(g, 0.45); a.y -= 0.25; a.z -= 0.2; out.push(a); } else out.push(e.clone().lerp(g, 1 - 0.5 / (m.L.length - slackFrom + 1))); out.push(g, g.clone().add(V(-2.6, 0.9, -0.8)), g.clone().add(V(-7, 0.3, -1.4))); return { h: m.hook.h, u: m.hook.u, p: out };
}

// ---------- A finished piece: chains and rows, in the order they were worked
const SP = 1;
function piece({ chains = 0 }) { // returns points, and where the next loop stands
  const pts = []; let o = V(0, 0, 0); const start = V(1.5, -1.6, 0.1); pts.push(start.clone().add(V(0.6, -1.6, 0)), start, V(0.35, -0.35, 0), V(0.18, -0.02, 0.1)); for (let i = 0; i < chains; i++) { pts.push(...chainLink(o)); o = o.clone().add(V(-SP, 0, 0)); } return { pts, o };
}

const HOOKS = (() => { // a hook: shaft, thumb rest, throat cut on one side only
  const prof = [[0, 0.02], [0.09, 0], [0.17, 0.08], [0.2, 0.2], [0.2, 0.3], [0.2, 0.42], [0.2, 0.55], [0.205, 0.72], [0.215, 1.0], [0.22, 3], [0.23, 4.2], [0.3, 4.6], [0.33, 6], [0.34, 9], [0.3, 11.8], [0, 12]], g = new T.LatheGeometry(prof.map(p => new T.Vector2(...p)), 24), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i), d = y > 0.25 && y < 0.6 ? 0.21 : 0; if (d && z > 0) p.setZ(i, z - d * Math.min(1, z / 0.12)); } g.computeVertexNormals(); return g; });

export const COLOURS = { cream: 0xe9dcc4, ochre: 0xd99a3a, brick: 0xa8432f, heather: 0x8a5b80, moss: 0x6f8246, loch: 0x4d7690, rose: 0xc77a88, bark: 0x6b4a34 };
const CSS = c => '#' + c.toString(16).padStart(6, '0');

// ---------- The lessons. {near} is the hook-hand side, {far} the other.
const LESSONS = [
  { name: 'Before you start', note: 'what to pick up', kind: 'hold', steps: [
    ['Smooth, light-coloured double knitting wool and a 4 mm hook. Pale wool shows you the stitches. Dark or fluffy wool hides them, and you will swear at it.', 0],
    ['Hold the hook in your {near} hand, like a pencil or like a butter knife. Both are right. Your thumb and finger sit on the flat part.', 1],
    ['The wool runs over the first finger of your {far} hand and through your other fingers, so it slides but never flops. That gentle drag is called tension. It takes a while and everybody’s is bad at first.', 2] ] },
  { name: 'Slip knot', note: 'how it gets on the hook', kind: 'knot', steps: [
    ['Pull out some wool and leave a tail about as long as your hand. The other end goes to the ball.', 0], ['Make a loop, with the ball end crossing over the top of the tail.', 1], ['Take the ball end round behind the loop, so it lies across the back of the hole.', 2], ['Put the hook into the hole, under that strand at the back, and pull it through towards you.', 3], ['Pull the ball end to snug the loop. It should slide on the hook, not strangle it.', 4] ] },
  { name: 'Chain', note: 'ch, the start of nearly everything', kind: 'ch', steps: [
    ['One loop on the hook. Pinch the knot underneath with your {far} hand.', 0, 1], ['Yarn over: the wool goes behind the hook and over the top, and the hook catches it.', 1, 1], ['Turn the hook down a little and pull the wool through the loop.', 3, 1], ['The old loop drops off. That is one chain, and there is still one loop on the hook.', 4, 1], ['Do it again. Yarn over, pull through. Keep them loose enough to get the hook back into.', 'more', 1], ['Count the little Vs. The loop on the hook never counts, and neither does the knot.', 'count', 1] ] },
  { name: 'Double crochet', note: 'dc, small and dense', kind: 'dc', steps: [
    ['Here is a short chain. Leave the first chain next to the hook alone and find the second. It is lit up.', 0, 1], ['Put the hook in, front to back.', 2, 1], ['Yarn over, behind the work. Drag the picture sideways to look round the back.', 3, 1], ['Pull it back through to the front. Two loops on the hook.', 5, 2], ['Yarn over again.', 6, 2], ['Pull through both loops.', 7, 1], ['One loop left. That is a double crochet.', 9, 1], ['One in each chain, all the way along.', 'more', 1] ] },
  { name: 'Turn and go back', note: 'where rows come from', kind: 'turn', steps: [
    ['At the end of a row, make one chain. It lifts you up to the height of the next row.', 'lift'], ['Turn the whole thing over like a page, so you can work back the way you came.', 'flip'], ['Your stitches now have a row of Vs along the top. Skip the turning chain. The first stitch is right at the edge, and it is the one everybody misses.', 0, 1], ['Go under both strands of the V, not just one.', 2, 1], ['Then it is the same double crochet as before.', 9, 1], ['Count at the end of every row. If the number shrinks, you missed the first or the last stitch.', 'more', 1] ] },
  { name: 'Treble', note: 'tr, tall and quick', kind: 'tr', steps: [
    ['A treble starts with an extra yarn over, before the hook goes anywhere.', 2, 2], ['Skip three chains and put the hook in the fourth from the hook. The three you skipped stand in for the first treble.', 4, 2], ['Yarn over and pull it back to the front. Three loops on the hook.', 6, 3], ['Yarn over, and pull through two loops only.', 9, 2], ['Yarn over again, and pull through the last two.', 11, 1], ['One loop left. That is a treble. Yarn over, in, pull up, through two, through two.', 13, 1], ['One in each chain. They grow fast. On later rows, chain 3 to turn, and put your last treble in the top of the old chain 3.', 'more', 1] ] },
  { name: 'Granny square', note: 'trebles in threes', kind: 'granny', steps: [
    ['Chain 4, then slip stitch into the first chain to make a ring. To slip stitch: hook in, yarn over, pull through everything.', 'ring'], ['Chain 3. That counts as your first treble. Work 2 more trebles into the middle of the ring, then chain 2 for a corner.', 'r1a'], ['3 trebles into the ring, then chain 2. Do that until you have three groups.', 'r1b'], ['One more group of 3, chain 2, and slip stitch into the top of the first chain 3. Round one: 12 trebles.', 'r1c'], ['Round two. Join a new colour in any corner gap, or slip stitch along to one. Chain 3 and 2 trebles in that gap, then chain 1.', 'r2a'], ['Next corner: 3 trebles, chain 2, 3 trebles, chain 1. Go round. End with 3 trebles and chain 2 in the first corner, and join. 24 trebles.', 'r2b'], ['Round three is the same, plus one group of 3 and chain 1 in each gap along the sides. 36 trebles. Every round after adds one more group to each side.', 'r3'], ['Cut the wool, leaving a hand’s length, and pull the end right through the last loop. Thread it on a blunt needle, weave it in one way, then back the other.', 'end'] ] },
];

export function makeLessons({ renderer, $, btn, sound, state, save, onClose, onSquare }) {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 0.1, 120), world = new T.Group(), spinG = new T.Group(); scene.add(spinG); spinG.add(world); scene.background = drawn(16, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#31433a'); q.addColorStop(0.6, '#1d2823'); q.addColorStop(1, '#141a17'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
  const key = new T.DirectionalLight(0xfff0da, 3.1); key.position.set(-5, 9, 10); key.castShadow = true; key.shadow.mapSize.setScalar(1024); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); key.shadow.normalBias = 0.05; key.shadow.radius = 3; const rim = new T.DirectionalLight(0xffb070, 1.4); rim.position.set(7, 2, -6); scene.add(key, key.target, rim, new T.HemisphereLight(0xfff4e2, 0x4a3a2a, 1.15));
  const ply = drawn(64, 64, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = -2; i < 4; i++) { g.strokeStyle = 'rgba(80,55,30,.3)'; g.lineWidth = 5; g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 32, h); g.stroke(); g.strokeStyle = 'rgba(90,60,30,.16)'; g.lineWidth = 2; for (const o of [9, 16, 23]) { g.beginPath(); g.moveTo(i * 32 + o, 0); g.lineTo(i * 32 + o + 32, h); g.stroke(); } } }); ply.wrapS = ply.wrapT = T.RepeatWrapping; ply.repeat.set(1.6, 1);
  const wool = new T.MeshStandardMaterial({ map: ply, vertexColors: true, roughness: 0.95 }), strand = new Yarn(wool, 90, 12), fabric = new Yarn(wool, 700, 8); const fab = new T.Group(); fab.add(fabric.mesh); world.add(strand.mesh, fab);
  const hook = new T.Group(); hook.add(new T.Mesh(HOOKS(), new T.MeshStandardMaterial({ color: 0xc0714a, metalness: 0.55, roughness: 0.32, emissive: 0x3a1608 }))); hook.children[0].castShadow = true; world.add(hook);
  const spot = new T.Mesh(new T.TorusGeometry(0.42, 0.045, 10, 40), new T.MeshBasicMaterial({ color: 0xffc65a, transparent: true, depthTest: false, toneMapped: false })); spot.renderOrder = 5; world.add(spot); const extra = new T.Group(); world.add(extra);
  let L = null, li = 0, si = 0, play = null, on = false, focus = V(), aimAt = V(), dist = 13, wantD = 13, slow = 1, yaw = 0, pitch = 0, now = null, setup = null, glowI = -1;
  const words = t => { const left = state.craft.left; return t.replace(/\{near\}/g, left ? 'left' : 'right').replace(/\{far\}/g, left ? 'right' : 'left'); };
  const qh = new T.Quaternion(), roll = new T.Quaternion(), DOWN = V(0, -1, 0); const holdHook = (h, u, turn = 0) => { hook.position.copy(h); hook.quaternion.copy(qh.setFromUnitVectors(DOWN, u)).multiply(roll.setFromAxisAngle(UP, turn)); };
  const show = s => { now = s; holdHook(s.h, s.u); strand.set([...setup.tail, ...s.p], i => { const k = i - setup.tail.length; return glowI >= 0 && k > glowI * 8 - 0.5 && k < glowI * 8 + 7.6 ? BRIGHT : WOOL; }); };
  const between = (a, b, k) => { const e = ease(k), u = a.u.clone().lerp(b.u, e).normalize(); return { h: a.h.clone().lerp(b.h, e), u, p: a.p.map((p, i) => p.clone().lerp(b.p[i] || p, e)) }; };
  // Moves of one stitch, solved, with the last couple of points of the finished work so the strand joins up
  const prep = (pts, st) => { const tail = pts.slice(-2); return { st, tail, S: st.moves.map(m => solve(st, m, pts.at(-1))), pts }; };
  const place = pts => { fabric.set(pts, () => WOOL); fabric.mesh.visible = pts.length > 1; };
  const LAST = { ch: 4, dc: 9, turn: 9, tr: 13 };
  const glowFor = (st, i) => { let g = -1; st.moves[i].L.forEach((l, k) => { if (l !== null && k && typeof l === 'object' || l === 'yo') g = k; }); return i === st.moves.length - 1 || i === 0 ? -1 : g; };

  // ---------- Setting the scene for each lesson
  const N = 6, rowTop = 1.0;
  let made = null; // { pts, o, k }: the piece as it stands, before the stitch being shown
  function begin(kind) {
    extra.clear(); fab.rotation.set(0, 0, 0); fab.position.set(0, 0, 0); fab.scale.setScalar(1); world.rotation.set(0, 0, 0); spot.visible = false; hook.visible = strand.mesh.visible = fabric.mesh.visible = true; glowI = -1; yaw = pitch = 0; wantD = 12;
    if (kind === 'ch') { made = piece({ chains: 0 }); }
    if (kind === 'dc' || kind === 'tr') { // The row grows to the left, so the chain is laid out turned round: its newest chain is at the right
      const n = N + 1, pts = []; for (let i = n; i >= 2; i--) pts.push(...LINK.map(q => V(-(i - 0.5) * SP + q[0] * 1 + SP * 0, q[1], q[2]))); pts.unshift(V(-n - 1.4, -1.9, 0.1), V(-n - 0.3, -0.6, 0.1), V(-n + 0.3, -0.06, 0.1));
      made = { pts, o: V(0.62, 0.12, 0), n, kind, k: 0 }; }
    if (kind === 'turn') { const pts = [V(3, -2.4, 0.1), V(1.3, -0.8, 0.1)]; for (let i = 0; i < N; i++) { pts.push(...LINK.map(q => V(-i + 0.5 - q[0], q[1] * 0.8, q[2] - 0.05))); } pts.push(V(-N + 0.3, 0.2, -0.3)); for (let i = N - 1; i >= 0; i--) { const x = -i; pts.push(...legs(V(x, 0, 0), x, rowTop).map(p => V(2 * x - p.x, p.y, p.z)), ...LINK.map(frame(V(x, rowTop, 0), V(1, 0, 0), V(0, 0.42, -0.9).normalize(), V(0, 0.9, 0.42).normalize()))); } made = { pts, o: V(1, rowTop, 0), kind, k: 0 }; }
  }
  // The next stitch of the current lesson
  function stitch() {
    const k = made.k || 0; if (L.kind === 'ch') return chainMoves(made.o);
    if (L.kind === 'dc') { const x = -(1.5 + k) + 0.05; return dcMoves(made.o, V(x, 0, 0), V(x, 1, 0)); }
    if (L.kind === 'tr') { const x = -(1.5 + k) + 0.05; return trMoves(made.o, V(x, 0, 0), V(x, 2.45, 0)); }
    if (L.kind === 'turn') { const x = -k - 0.05; return dcMoves(made.o, V(x, rowTop - 0.12, 0), V(x, rowTop * 2, 0)); }
  }
  function commit() { const st = setup.st; made.pts = [...made.pts, ...st.rest.flat()]; made.o = st.next.clone(); made.k = (made.k || 0) + 1; place(made.pts); }
  function ready() { // the pieces that come before the taught stitch: turning chains
    if (L.kind === 'dc') { const o0 = V(-0.35, 0.05, 0); made.pts.push(...LINK.map(frame(o0, V(-0.15, 0.98, 0), V(-0.98, -0.15, 0), OUT_))); made.o = V(-0.45, 0.95, 0); }
    if (L.kind === 'tr') { for (let i = 0; i < 3; i++) made.pts.push(...LINK.map(frame(V(-0.3 - i * 0.05, 0.05 + i * 0.82, 0), V(-0.06, 0.84, 0), V(-0.98, -0.06, 0), OUT_))); made.o = V(-0.45, 2.45, 0); }
    if (L.kind === 'turn') { made.pts.push(...LINK.map(frame(V(0.98, rowTop, 0), V(0, 0.95, 0), V(-1, 0, 0), OUT_))); made.o = V(0.98, rowTop * 2, 0); }
  }

  // ---------- Slip knot and holding: the same strand, taken through set shapes
  const S = a => a.map(p => V(...p)), KNOT = [S([[-1.2, -3.6, 0], [-1.1, -2.4, 0], [-1.0, -1.4, 0], [-0.9, -0.5, 0], [-0.8, 0.3, 0], [-0.5, 1.0, 0], [0.1, 1.5, 0], [0.8, 1.7, 0], [1.4, 1.8, 0], [2.0, 1.85, 0], [2.6, 1.9, 0], [3.4, 2.0, 0], [4.4, 2.1, 0], [7, 2.3, 0]]),
    S([[-0.5, -3.6, 0], [-0.3, -1.5, 0], [-1.1, -0.3, 0], [-1.0, 0.9, 0], [0, 1.5, 0], [1.0, 0.9, 0], [1.1, -0.2, 0], [0.3, -1.1, 0.3], [-0.6, -1.7, 0.3], [-1.5, -2.0, 0.1], [-2.3, -1.9, 0], [-3, -1.6, 0], [-4, -1.2, 0], [-7, -0.6, 0]]),
    S([[-0.5, -3.6, 0], [-0.3, -1.5, 0], [-1.1, -0.3, 0], [-1.0, 0.9, 0], [0, 1.5, 0], [1.0, 0.9, 0], [1.1, -0.2, 0], [0.3, -1.1, 0.32], [-0.9, -1.3, 0.15], [-1.8, -0.5, -0.2], [-1.2, 0.2, -0.38], [0, 0.3, -0.4], [1.8, 0.4, -0.3], [7, 1.0, -0.2]]),
    S([[-0.5, -3.6, 0], [-0.3, -1.4, 0], [-1.0, -0.4, 0], [-0.8, 0.6, 0], [0, 1.0, 0], [0.8, 0.6, 0], [0.9, -0.3, 0], [0.3, -1.0, 0.32], [-0.8, -1.1, 0.1], [-1.2, -0.4, -0.35], [-0.34, 0.6, -0.05], [-0.36, 2.2, 0.36], [0.36, 2.2, -0.1], [1.6, -0.3, -0.45]]),
    S([[-0.6, -3.8, 0], [-0.2, -1.5, 0], [-0.4, -0.9, 0.05], [-0.36, -0.5, 0.16], [0, -0.32, 0.22], [0.36, -0.5, 0.16], [0.38, -0.85, 0.05], [0.1, -1.05, 0.25], [-0.35, -0.95, 0.12], [-0.35, -0.6, -0.2], [-0.24, -0.1, -0.05], [-0.36, 1.0, 0.34], [0.36, 1.0, -0.2], [0.7, -0.6, -0.35]])];
  const TAILS = [[[9, 2.4, 0]], [[-9, -0.4, 0]], [[9, 1.2, -0.2]], [[3.4, -0.6, -0.5], [9, -0.2, -0.4]], [[2.6, -0.8, -0.4], [9, -0.4, -0.4]]].map(a => { a = S(a); return a.length < 2 ? [a[0].clone().lerp(V(0, 0, 0), 0.12), a[0]] : a; });
  const KH = [[V(6, 5, 2), WORK], [V(6, 5, 2), WORK], [V(4, 3.2, 2), WORK], [V(-0.9, 1.9, 0.12), WORK], [V(-1.05, 0.72, 0.08), WORK]];
  const knotAt = i => ({ h: KH[i][0], u: KH[i][1], p: [...KNOT[i], ...TAILS[i]] });

  // ---------- Granny square, seen flat. Rounds are built from the same trebles, standing out from the middle.
  const flat = (pts, sideI) => { const a = sideI * Math.PI / 2; return pts.map(p => V(p.x * Math.cos(a) + p.y * Math.sin(a), -p.x * Math.sin(a) + p.y * Math.cos(a), p.z)); };
  function rounds() { // groups in the order they are worked: { r, c: 'group' | 'gap', pts }
    const D = n => n * 1.62 + 0.85, out = [], ring = [], link = (A, B, far) => { const d = B.clone().sub(A), up = V(-d.y, d.x, 0).normalize(); if (up.dot(far) < 0) up.negate(); return LINK.map(frame(A, d.multiplyScalar(0.9), up.multiplyScalar(0.8), OUT_)); };
    for (let i = 0; i < 4; i++) { const at = k => V(-Math.sin(k * 1.5708) * 0.72, Math.cos(k * 1.5708) * 0.72, 0); ring.push(...link(at(i), at(i + 1), at(i + 0.5))); } out.push({ r: 0, pts: ring });
    for (let n = 1; n <= 3; n++) for (let s = 0; s < 4; s++) for (let j = 0; j < n; j++) { const c = D(n), half = n === 1 ? 0 : c - 2.05, t = n === 1 ? 0 : half - j * 2 * half / (n - 1), y0 = n === 1 ? 0.6 : D(n - 1) - 0.12, fh = n === 1 ? 0 : D(n - 1) - 0.42, ft = n === 1 ? 0 : fh - j * 2 * fh / (n - 1), pts = []; for (let q = 0; q < 3; q++) { const x = t + (1 - q) * 0.92, H = V(ft + (1 - q) * 0.28, y0, 0), mid = V((H.x + x) / 2, (y0 + c) / 2 - 0.1, 0); pts.push(...wrapAt(mid.x, mid.y), ...legs(H, mid.x, mid.y), ...legs(mid, x, c), ...topLink(V(x, c, 0)).map(p => V(x + (p.x - x) * 0.92, p.y, p.z))); }
      const end = V(t - 1.15, c, 0); if (j === n - 1) pts.push(...link(end, V(-c - 0.1, c + 0.1, 0), V(0, 1, 0)), ...link(V(-c - 0.1, c + 0.1, 0), V(-c, half + 1.4, 0), V(-1, 0, 0))); else pts.push(...link(end, V(t - 2 * half / (n - 1) + 1.2, c, 0), V(0, 1, 0))); out.push({ r: n, pts: flat(pts, -s) }); }
    return out;
  }
  let sq = null; const PART = { ring: [0, 1], r1a: [1, 2], r1b: [2, 4], r1c: [4, 5], r2a: [5, 6], r2b: [6, 13], r3: [13, 25], end: [25, 25] };
  function granny() { extra.clear(); sq = rounds().map(o => { const col = new T.Color(COLOURS[['ochre', 'ochre', 'heather', 'cream'][o.r]]), y = new Yarn(wool, o.pts.length); y.set(o.pts, () => col); y.mesh.visible = false; extra.add(y.mesh); return { ...o, y }; }); }

  // ---------- Playing a step. A script is a list of { secs, at(k), done }.
  function run(list) { if (!list.length) return; play = { list, i: 0, t: 0 }; if (list[0]?.start) list[0].start(); }
  const pose = i => setup.S[i], tween = (a, b, secs) => ({ secs, start: () => { glowI = glowFor(setup.st, b); if (setup.st.moves[b].L.includes('yo')) sound.once('paper'); }, at: k => show(between(pose(a), pose(b), k)) });
  const make = () => { setup = prep(made.pts, stitch()); };
  function step(anim = true) {
    const [text, act, loops] = L.steps[si]; $('l-title').textContent = L.name; $('l-text').textContent = words(text); $('l-count').textContent = loops ? `${loops} ${loops > 1 ? 'loops' : 'loop'} on the hook` : ''; $('l-count').hidden = !loops; $('l-where').textContent = `${si + 1} of ${L.steps.length}`; $('l-back').disabled = si === 0 && li === 0; $('l-next').textContent = si < L.steps.length - 1 ? 'Next' : li < LESSONS.length - 1 ? 'Next lesson' : 'I made one';
    const K = L.kind; spot.visible = false; play = null;
    if (K === 'hold') { begin(K); fabric.mesh.visible = false; setup = { tail: [] }; const ys = act === 2; show({ h: V(-3.4, 0.6, 0.4), u: WORK, p: S([[-9, -1.2, 0], [-4, -1.6, 0], [-1.5, -1.1, 0], [0.5, -1.7, 0], [2, -1.2, 0], [4, -1.6, 0], [9, -1.3, 0]]) }); focus.set(0.3, -0.2, 0); wantD = ys ? 14 : 21; hook.visible = !ys; if (act === 1) { spot.visible = true; spot.position.set(1.9, 0.6, 0.85); spot.scale.set(1.6, 0.95, 1); } if (ys) { const f = [[-1.9, 0.9], [-0.6, 0.2], [0.6, 0], [1.8, -0.3]]; const skin = new T.MeshStandardMaterial({ color: 0xb07f60, roughness: 1 }); extra.clear(); f.forEach(([x, y], i) => { const m = new T.Mesh(new T.CapsuleGeometry(0.42, 3.4, 8, 20), skin); m.position.set(x, y - 1.9, 0); m.castShadow = m.receiveShadow = true; m.rotation.z = (1.5 - i) * -0.05; extra.add(m); }); const w = [[-8, 3.4, -0.4], [-3.6, 1.5, 0]]; f.forEach(([x], i) => { const z = i % 2 ? -1 : 1, y = 0.75 - i * 0.55; w.push([x - 0.48, y + 0.2, z * 0.6], [x, y, z * 0.74], [x + 0.48, y - 0.2, z * 0.6]); }); w.push([2.55, -1.3, 0], [2.28, -1.55, 0.46], [1.8, -1.75, 0.68], [1.32, -1.95, 0.5], [0.9, -2.6, 0.72], [0.6, -4.4, 0.8], [0.4, -8, 0.8]); strand.set(S(w), () => WOOL); focus.set(0, -0.5, 0); } else extra.clear(); aimAt.copy(focus); return; }
    if (K === 'knot') { if (si === 0 || !anim) begin(K); fabric.mesh.visible = false; setup = { tail: [] }; aimAt.set(0, 0, 0); wantD = 14; hook.visible = act > 1; const b = knotAt(act), a = act ? knotAt(act - 1) : b; if (!anim || !act) return show(b); const via = act === 3 ? { ...a, h: V(-0.2, 0.3, 0.3) } : null; run(via ? [{ secs: 1.4, at: k => show(between({ ...a, h: V(3.2, 1.6, 1.2) }, via, k)) }, { secs: 2, at: k => show(between(via, b, k)) }] : [{ secs: 2, at: k => show(between(a, b, k)) }]); return; }
    if (K === 'granny') { if (!sq || !extra.children.length) { begin(K); granny(); } hook.visible = strand.mesh.visible = fabric.mesh.visible = false; const [a, b] = PART[act], r = sq[Math.min(24, Math.max(a, b - 1))].r; sq.forEach((o, i) => { o.y.mesh.visible = i < a || !anim && i < b; o.y.part(1); }); wantD = [9, 17, 25, 33][r]; aimAt.set(0, 0, 0); if (!anim) return; if (act === 'end') { const q = sq.at(-1).pts.at(-1), y = new Yarn(wool, 8, 12); y.set([q, q.clone().add(V(0.5, 0.7, 0.4)), q.clone().add(V(1.6, 1.0, 0.3)), q.clone().add(V(3.2, 0.7, 0.2)), q.clone().add(V(4.8, 1.1, 0.1))], () => new T.Color(COLOURS.cream)); y.part(0); extra.add(y.mesh); return run([{ secs: 2, at: k => y.part(k) }]); } run([...Array(b - a)].map((_, i) => ({ secs: act === 'ring' ? 2 : b - a > 6 ? 0.55 : 1.5, start: () => { sq[a + i].y.mesh.visible = true; sq[a + i].y.part(0); if (i % 3 === 0) sound.once('paper'); }, at: k => sq[a + i].y.part(k) }))); return; }
    // Stitches worked with the hook
    const prevAct = si ? L.steps[si - 1][1] : null;
    if (si === 0 || !made || made.kind !== K && K !== 'ch') { begin(K); if (K === 'turn') { place(made.pts); } else { ready(); place(made.pts); } made.kind = K; if (K !== 'turn') make(); }
    if (act === 'lift') { fab.rotation.y = 0; hook.visible = strand.mesh.visible = false; aimAt.set(-N + 2.2, 1, 0); fab.scale.set(-1, 1, 1); fab.position.x = -N + 1; const base = made.pts, link = LINK.map(frame(V(0.98, rowTop, 0), V(0, 0.95, 0), V(-1, 0, 0), OUT_)); place([...base, ...link]); const all = base.length + 8; run([{ secs: 1.6, at: k => fabric.part((base.length + 8 * k) / all) }]); return; }
    if (act === 'flip') { place(made.pts.concat(LINK.map(frame(V(0.98, rowTop, 0), V(0, 0.95, 0), V(-1, 0, 0), OUT_)))); hook.visible = strand.mesh.visible = false; aimAt.set(-1.4, 1, 0); wantD = 15; const f = k => { const e = ease(k) * Math.PI; fab.scale.set(1, 1, 1); fab.rotation.y = Math.PI - e; fab.position.x = (1 - ease(k)) * (-N + 1); }; if (anim) run([{ secs: 2.4, at: f }]); else f(1); return; }
    if (K === 'turn' && prevAct === 'flip' || K === 'turn' && act === 0) { begin('turn'); made.kind = K; ready(); place(made.pts); make(); }
    if (made.k && typeof act === 'number') { begin(K); ready(); made.kind = K; made.k = 0; place(made.pts); make(); }
    hook.visible = strand.mesh.visible = true; if (K === 'dc' && act === 0) { spot.visible = true; spot.position.set(-1.45, 0, 0.3); spot.scale.set(1, 1, 1); } if (K === 'turn' && act === 0) { spot.visible = true; spot.position.set(-0.05, rowTop + 0.02, 0.35); spot.scale.set(1.25, 0.7, 1); } if (K === 'tr' && act === 4) { spot.visible = true; spot.position.set(-1.45, 0, 0.3); spot.scale.set(1, 1, 1); }
    aimAt.set(setup.st.next.x + 0.7, setup.st.next.y * 0.6 + 0.35, 0); wantD = K === 'tr' ? 14 : 11.5;
    if (typeof act === 'number') { const from = typeof prevAct === 'number' ? prevAct : 0; if (!anim || act === 0) { glowI = -1; return show(pose(act)); } const l = []; for (let i = from; i < act; i++) l.push(tween(i, i + 1, i === act - 1 && act === LAST[K] ? 0.8 : 1.25)); run(l); return; }
    // 'more': work several stitches in a row, then leave the piece on show
    const M = LAST[K], reps = act === 'count' ? 0 : K === 'ch' ? 5 : N - 1, l = []; if (act === 'count') { glowI = -1; show(pose(0)); aimAt.set(-2.5, 0.2, 0); wantD = 14; const marks = () => { extra.clear(); for (let i = 0; i < made.k; i++) extra.add(tag(String(i + 1), V(-i - 0.65, -0.85, 0.2))); }; marks(); return; }
    for (let r = 0; r <= reps; r++) { if (r) for (let i = 0; i < M; i++) l.push(tween(i, i + 1, r === 1 ? 0.6 : 0.26)); l.push({ secs: 0.01, start() { commit(); make(); glowI = -1; show(pose(0)); aimAt.set(setup.st.next.x + 1.2, setup.st.next.y * 0.55 + 0.35, 0); }, at() {} }); } wantD = K === 'tr' ? 16 : 14; if (!anim) { for (let r = 0; r <= reps; r++) { commit(); make(); } show(pose(0)); aimAt.set(setup.st.next.x + 1.2, setup.st.next.y * 0.55 + 0.35, 0); return; } run(l);
  }
  const tags = {}; const tag = (t, p) => { tags[t] ||= new T.SpriteMaterial({ map: drawn(64, 64, g => { g.fillStyle = '#ffc65a'; g.font = '700 46px Cabin,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 32, 34); }), depthTest: false, toneMapped: false }); const s = new T.Sprite(tags[t]); s.position.copy(p); s.scale.setScalar(0.62); s.userData.flip = true; return s; };

  // ---------- Buttons
  const go = (l, s) => { li = l; L = LESSONS[l]; si = s; sq = null; made = null; extra.clear(); state.craft.at = l; save(); paint(); if (s) for (let i = 0; i <= s; i++) { si = i; step(false); } else step(); focus.copy(aimAt); dist = wantD; };
  const paint = () => { $('l-list').replaceChildren(...LESSONS.map((o, i) => btn(o.name, () => { $('l-list').hidden = true; go(i, 0); }, i === li, state.craft.done.includes(i) ? 'done' : o.note))); $('l-left').setAttribute('aria-pressed', state.craft.left); $('l-slow').setAttribute('aria-pressed', slow > 1); world.scale.x = 1; spinG.scale.x = state.craft.left ? -1 : 1; };
  $('l-next').onclick = () => { if (si < L.steps.length - 1) { si++; step(); return; } if (!state.craft.done.includes(li)) state.craft.done.push(li); save(); if (li < LESSONS.length - 1) go(li + 1, 0); else picker(); };
  $('l-back').onclick = () => { if (si) { const s = si - 1; go(li, s); } else if (li) go(li - 1, LESSONS[li - 1].steps.length - 1); }; $('l-again').onclick = () => { const s = si; if (L.kind === 'granny' || L.kind === 'knot') return step(); if (s) go(li, s - 1); si = s; step(); };
  $('l-slow').onclick = () => { slow = slow > 1 ? 1 : 2.2; paint(); }; $('l-left').onclick = () => { state.craft.left = !state.craft.left; save(); paint(); step(false); }; $('l-menu').onclick = () => { paint(); $('l-list').hidden = !$('l-list').hidden; $('l-made').hidden = true; }; $('l-close').onclick = () => close();
  // A real square, finished with real wool: choose its colours and it joins the blanket
  let pickC = ['ochre', 'heather', 'cream'], ring = 0;
  const picker = () => { $('l-made').hidden = false; $('l-list').hidden = true; const n = state.items.filter(o => o.kind === 'square').length; $('l-tally').textContent = n ? `${n} ${n === 1 ? 'square' : 'squares'} made so far. Your blanket is made from all of them.` : 'Every real square you finish goes on your own blanket in the cupboard. Pick the colours you used, from the middle out.'; $('l-rings').replaceChildren(...['Middle', 'Round two', 'Round three'].map((t, i) => { const b = btn(t, () => { ring = i; picker(); }, ring === i), s = document.createElement('i'); s.className = 'swatch'; s.style.background = CSS(COLOURS[pickC[i]]); b.prepend(s); return b; })); $('l-cols').replaceChildren(...Object.entries(COLOURS).map(([k, c]) => { const b = document.createElement('button'); b.className = 'dot'; b.style.background = CSS(c); b.setAttribute('aria-label', k); b.setAttribute('aria-pressed', pickC[ring] === k); b.onclick = () => { pickC[ring] = k; ring = Math.min(2, ring + 1); picker(); }; return b; })); };
  $('l-add').onclick = () => { state.items.push({ kind: 'square', c: [...pickC], at: Date.now() }); save(); sound.once('cloth'); onSquare(); ring = 0; picker(); }; $('l-done').onclick = () => { $('l-made').hidden = true; };
  function close() { on = false; $('lesson').hidden = true; document.body.classList.remove('crafting'); onClose(); }

  return {
    get on() { return on; }, scene, cam, LESSONS, go, step, picker, get info() { return { li, si, busy: !!play, loops: L?.steps[si][2], act: L?.steps[si][1] }; },
    open() { on = true; $('lesson').hidden = false; $('l-list').hidden = true; $('l-made').hidden = true; document.body.classList.add('crafting'); go(Math.min(LESSONS.length - 1, state.craft.at), 0); },
    close, turn(dx, dy) { yaw = Math.max(-2.4, Math.min(2.4, yaw + dx * 0.008)); pitch = Math.max(-0.7, Math.min(1.1, pitch + dy * 0.006)); },
    draw(dt, t) {
      if (play) { play.t += dt / slow; const c = play.list[play.i]; c.at(Math.min(1, play.t / c.secs)); if (play.t >= c.secs) { play.i++; play.t = 0; const n = play.list[play.i]; if (n) n.start?.(); else { play = null; if (setup?.st) glowI = -1; } } }
      const k = Math.min(1, dt * 3); focus.lerp(aimAt, k); const w = innerWidth, h = innerHeight, tall = w / h; dist += (wantD * Math.max(1, 0.72 / Math.max(0.42, tall) * 1.0) - dist) * k; const m = state.craft.left ? -1 : 1, F = V(focus.x * m, focus.y, focus.z);
      cam.aspect = tall; const low = tall < 1 ? $('l-card').offsetHeight || $('l-made').offsetHeight : 0; if (low) cam.setViewOffset(w, h, 0, low / 2 - 12, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); const p = 0.16 + pitch, y = yaw + 0.12 * m; cam.position.set(F.x + Math.sin(y) * Math.cos(p) * dist, F.y + Math.sin(p) * dist, F.z + Math.cos(y) * Math.cos(p) * dist); cam.lookAt(F);
      key.position.set(F.x - 5, F.y + 9, 10); key.target.position.copy(F); spot.material.opacity = 0.65 + 0.35 * Math.sin(t * 4); for (const s of extra.children) if (s.userData.flip) s.scale.x = Math.abs(s.scale.x); renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam);
    },
  };
}
