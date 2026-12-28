import * as T from 'three';
import { SOLIDS, WALL, PATH_END, pathX, canStand, isInside, outBy, at } from './plan.js';
import { makeSurfaces } from './tex.js';
import { flush } from './build.js';
import { W, WEATHER, SEASONS, LIGHTS, makeClimate, makeSky, makeRain, makeFlurry, makeDrips } from './weather.js';
import { makeMaterials, buildHouse } from './house.js';
import { buildGarden } from './garden.js';
import { furnish } from './comfy.js';
import { makeSound } from './sound.js';
import { STATIONS, stationAt } from './radio.js';
import * as store from './save.js';
import { BLANKETS, ownArt } from './blankets.js';
import { makeLessons, COLOURS } from './crochet.js';
import { drawn } from './tex.js';
import { COATS, EYES } from './cat.js';
import { MUGS, DRINKS, BISCUITS } from './tea.js';
import { makePost } from './post.js';
import { makePlanner } from './planner.js';

const $ = id => document.getElementById(id), V = (x, y, z) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches, canvas = $('view');

// ---------- Saved state. Fields in the settings sheet share their ids with the saved names.
let state = store.load(); const first = !localStorageHas(); const save = () => store.save(state);
function localStorageHas() { try { return !!localStorage.getItem('greenhouse'); } catch { return false; } }
if (first && calm) { state.settings.lightning = 'off'; state.settings.motion = '0.35'; }
const FIELDS = Object.keys(state.settings);
const showFields = () => { for (const k of FIELDS) { const e = $(k); if (e.type === 'checkbox') e.checked = state.settings[k]; else e.value = state.settings[k]; } $('chair').value = state.room.chair; };
showFields();

let renderer;
try { renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { $('loud').textContent = '3D will not start here'; $('how').textContent = 'This browser could not open a 3D view. Chrome on the same phone usually can.'; throw new Error('No WebGL'); }
await new Promise(r => setTimeout(r, 30)); // let the title paint first

// ---------- Scene
const lite = touch || (navigator.deviceMemory || 8) <= 4 || state.settings.quality === 'low';
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(62, 1, 0.05, 260); cam.rotation.order = 'YXZ';
const S = makeSurfaces(lite), M = makeMaterials(S), house = buildHouse(scene, M), F = furnish(scene, M, S, lite); flush(scene);
const garden = buildGarden(scene, M, S, lite), rain = makeRain(lite ? 3200 : 7000), flurry = makeFlurry(lite ? 2600 : 5000), drips = makeDrips(house.drips); scene.add(makeSky(), rain, flurry, drips);
scene.fog = new T.FogExp2(0x445566, 0.006);
const hemi = new T.HemisphereLight(0xffffff, 0x4a3a28, 1), sun = new T.DirectionalLight(0xffffff, 1); sun.position.set(6, 14, 14); sun.castShadow = true; sun.shadow.mapSize.setScalar(lite ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -11.5, right: 11.5, top: 9, bottom: -9, near: 1, far: 40 }); sun.shadow.normalBias = 0.03; sun.shadow.radius = 4; scene.add(hemi, sun);
const pm = new T.PMREMGenerator(renderer), envScene = new T.Scene(), envSky = makeSky(); envSky.scale.setScalar(5); envScene.add(envSky); let env = null; const envWas = new T.Color(9, 9, 9);
const sound = makeSound(); let shadowsDue = 3, started = false;

// ---------- Words on screen: captions are opt-in, notes always show
let capT; function show(t) { $('cap').textContent = t; $('cap').hidden = false; clearTimeout(capT); capT = setTimeout(() => { $('cap').hidden = true; }, 4500); }
const say = t => { if (started && state.settings.captions) show(`[${t}]`); };

const climate = makeClimate(state.world, { say, lightning: () => state.settings.lightning, changed: () => { paintOutside(); save(); }, thunder(delay, k) { const m = state.settings.thunder; sound.thunder(k > 1 ? m : m === 'off' ? 'off' : 'distant', delay, k); if (m !== 'off') setTimeout(() => say(k > 1 ? 'thunder' : 'thunder, a long way off'), delay * 1000); } });
function light(dt) {
  climate.update(dt, started); const g = climate.glow, f = W.flash.value;
  scene.fog.color.copy(W.horizon.value).multiplyScalar(0.95).addScalar(f * 0.05); scene.fog.density = climate.now.fog; hemi.color.copy(W.amb.value).multiplyScalar(1 / Math.max(0.05, climate.amb * 0.55)); hemi.intensity = climate.amb * 0.62; hemi.groundColor.setRGB(0.30, 0.2, 0.12).multiplyScalar(0.4 + 0.5 * g); sun.color.copy(W.sunC.value).multiplyScalar(1 / Math.max(0.05, climate.sun * 0.5)); sun.intensity = climate.sun; scene.environmentIntensity = 0.9;
  const s = SEASONS[climate.season()]; void s; garden.bed.color.copy(climate.tint.bed); garden.heath.color.copy(climate.tint.bed).lerp(new T.Color(1, 1, 1), 0.4); F.tint(climate.tint); garden.lamps(clamp(g * 1.35 - 0.33, 0.02, 1), 1);
  const h = W.horizon.value; if (Math.abs(h.r - envWas.r) + Math.abs(h.g - envWas.g) + Math.abs(h.b - envWas.b) > 0.09 || !env) { envWas.copy(h); const next = pm.fromScene(envScene, 0.03, 0.1, 20); env?.dispose(); env = next; scene.environment = env.texture; }
}

// ---------- Doors open as you come up to them.
const door = { k: 0, open: false, held: false }, teaDoor = { k: 0, open: false }, growDoor = { k: 0, open: false };
function swing(d, leaves, away, side, across, dt) {
  const l = Math.hypot(away, side), want = mode === 'walk' && (l < 1.7 || (path.length && l < 3 && path.some(across))); if (want !== d.open && (want || l > 2.2)) { d.open = want; if (want) sound.ready(); if (started) { sound.once('door'); say(want ? 'doors open' : 'doors close'); } shadowsDue = 50; }
  d.k += ((d.open ? 1 : 0) - d.k) * Math.min(1, dt * 2.6); for (const g of leaves) g.rotation.y = g.userData.shut + g.userData.s * 1.4 * d.k;
}
function doors(dt) {
  swing(growDoor, house.doors.growing, me.x - 5.9, me.z, p => (p[0] - 5.9) * (me.x - 5.9) < 0, dt); swing(teaDoor, house.doors.tea, me.x + 5.9, me.z, p => (p[0] + 5.9) * (me.x + 5.9) < 0, dt);
  const d = Math.hypot(me.x, me.z - 5.9), want = mode === 'walk' && (d < 1.9 || (path.length && d < 3.2 && path.some(p => (p[1] - 5.9) * (me.z - 5.9) < 0))); if (want !== door.open && (want || d > 2.4)) { door.open = want; if (started) { sound.once('door'); say(want ? 'doors open' : 'doors close'); } shadowsDue = 50; }
  door.k += ((door.open ? 1 : 0) - door.k) * Math.min(1, dt * 2.6); for (const g of house.doors.front) g.rotation.y = g.userData.shut + g.userData.s * 1.4 * door.k;
}

// ---------- Moving about
const me = { x: 0, z: 19, yaw: 0, pitch: 0.12, eye: 1.6 }; // yaw 0 looks towards -z, at the front door
let mode = 'gate', seat = null, lying = false, wrapped = false, path = [], then = null, glide = null, brisk = 1;
const free = (x, z) => canStand(x, z, { front: door.k > 0.5, tea: teaDoor.k > 0.5, grow: growDoor.k > 0.5 });
function route(tx, tz) { // cheapest way across a quarter-metre grid
  const G = 0.25, nx = 93, nz = 134, id = (i, j) => j * nx + i, X = i => -11.5 + i * G, Z = j => -6 + j * G, ok = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && canStand(X(i), Z(j), true);
  const near = (x, z) => { let b = null, bd = 9e9; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const d = (X(i) - x) ** 2 + (Z(j) - z) ** 2; if (d < bd && ok(i, j)) { bd = d; b = [i, j]; } } return b; };
  const a = near(me.x, me.z), b = near(tx, tz), D = new Float32Array(nx * nz).fill(1e9), prev = new Int32Array(nx * nz).fill(-1), open = [[0, ...a]]; D[id(...a)] = 0;
  while (open.length) { let k = 0; for (let q = 1; q < open.length; q++) if (open[q][0] < open[k][0]) k = q; const [, i, j] = open.splice(k, 1)[0]; if (i === b[0] && j === b[1]) break; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) if ((u || v) && ok(i + u, j + v) && ok(i + u, j) && ok(i, j + v)) { const n = id(i + u, j + v), d = D[id(i, j)] + Math.hypot(u, v); if (d < D[n] - 1e-4) { D[n] = d; prev[n] = id(i, j); open.push([d + Math.hypot(i + u - b[0], j + v - b[1]), i + u, j + v]); } } }
  const pts = []; for (let n = id(...b); n >= 0; n = prev[n]) pts.push([X(n % nx), Z(Math.floor(n / nx))]); pts.reverse();
  const clear = (p, q) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.08); for (let i = 0; i <= n; i++) if (!canStand(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n, true)) return false; return true; };
  const out = [pts[0]]; let i = 0; while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !clear(pts[i], pts[j])) j--; out.push(pts[j]); i = j; } return out.slice(1);
}
const aim = (from, to) => { const d = to.clone().sub(from); return [Math.atan2(-d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z))]; }, wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
function moveTo(pos, yaw, pitch, secs = 1.3) { if (state.settings.motion === '0') secs = 0.01; glide = { t: 0, secs, from: cam.position.clone(), y0: me.yaw, p0: me.pitch, pos, yaw: me.yaw + wrapA(yaw - me.yaw), pitch }; }
function cut(fn) { $('veil').style.opacity = 1; setTimeout(() => { fn(); $('veil').style.opacity = 0; }, calm ? 60 : 380); }
const rest = V(0, 0, 0); // where the seated eye sits when the chair is still
function look(eye, target, secs, now) { const [y, p] = aim(eye, target); rest.copy(eye); if (now) { me.yaw = y; me.pitch = p; cam.position.copy(eye); glide = null; } else moveTo(eye.clone(), y, p, secs); }
function sitOn(t, now) { if (wrapped) cover(false); if (t.seat.key && state.visit?.s === t.seat.key) { post.smooth(); if (!now) show(`Still warm. ${state.visit.f || 'Somebody'} hasn’t been gone long.`); } mode = 'seat'; seat = t; lying = false; path = []; const s = t.seat; look(s.eye, s.look, s.kind === 'sit' ? 1.7 : 1.1, now); if (s.kind === 'sit' || s.kind === 'water') sound.once('cloth'); if (s.kind === 'water' && !now) show('Drag a finger across the water.'); F.rocker.on = !!s.rock; acts(true); }
function rise() { if (!seat) return; if (seat === F.pool.thing) F.pool.touch(null); cover(false); const s = seat.seat; me.x = s.stand.x; me.z = s.stand.z; mode = 'walk'; seat = null; lying = false; F.rocker.on = false; moveTo(V(me.x, me.eye, me.z), me.yaw, clamp(me.pitch, -0.3, 0.3), 1); acts(true); }
function lie() { const s = seat.seat; lying = !lying; look(lying ? s.lie : s.eye, lying ? s.up : s.look, 2.4); sound.once('cloth'); acts(true); }
let lean = false; function leanIn() { lean = !lean; const s = seat.seat; if (lean) look(s.eye.clone().lerp(s.over, 0.52).setY(0.93), s.over, 1.4); else look(s.eye, s.look, 1.4); lying = false; acts(true); }
function cover(on) { if (!seat?.seat.throw) { wrapped = false; return; } if (wrapped === on) return; wrapped = on; const s = seat.seat; s.throw.visible = !on; s.lap.visible = on; sound.once('cloth'); shadowsDue = 2; acts(true); }
function turn(t) { const s = t.seat; s.face(s.turnTo() === 'the door' ? 'door' : 'chair'); state.room.facing[s.key] = s.facing; sound.once('cloth'); shadowsDue = 90; save(); acts(true); paintObjects(); }
function heard(k) { if (!k) return; sound.once(k); const c = { strike: 'a match strikes', stub: 'stubbed out', grind: 'the grinder turns', pour: 'water on leaves', wind: 'a handle winds', draw: 'a slow breath in', 'tea:pour_hot': 'hot water pours', 'tea:milk': 'pouring', 'tea:tap': 'the tap runs', 'tea:tap2': 'the tap runs', 'tea:fridge_open': 'the fridge opens', 'tea:crunch': 'crunch', 'tea:sip': 'a sip', 'garden:snip': 'snip', 'garden:pick': 'something comes free of the soil', 'garden:leaf': 'leaves rustle', 'tea:spoon': 'a spoon in a mug' }[k]; if (c) say(c); }
function remember() { const r = state.room, J = F.joint; r.smoking = J.lit; r.tin = J.tin + (J.where === 'hand' && !J.lit && J.k === 1 ? 1 : 0); r.ground = J.ground; r.lamps = F.lamps.on; r.candle = F.wick.on; r.vent = F.vent.on; save(); acts(true); paintObjects(); }
const did = k => { heard(k); remember(); };
function use(t) { if (t.seat) { if (t === F.pane) t.open(); return sitOn(t); } if (t.crochet) return takeUp(); const panel = t.panel, k = t.use(); if (k && t.note) show(t.note); if (panel) openSheet(panel); did(k); }
F.joint.finished = () => { if (F.joint.breath) { F.joint.breath = false; sound.once('exhale'); } remember(); };
// ---------- Crochet: settle in the nearest chair, or the one she is in, and take up the hook
const lessons = makeLessons({ renderer, $, btn: (...a) => btn(...a), sound, state, save, onSquare: ownBlanket, onClose() { shadowsDue = 4; quality(); acts(true); wake(); } });
function takeUp() { if (F.gifts.held) letGo(); F.tea.rest(); if (F.joint.where === 'hand' && !F.joint.busy) did(F.joint.lit ? F.joint.k < 0.25 ? F.joint.out() : F.joint.back() : F.joint.back()); closeSheet(); sound.once('cloth'); cut(() => { if (mode !== 'seat' || seat.seat.kind !== 'sit') { path = []; glide = null; sitOn(me.x > 0 ? F.seats.rocker : F.seats.round, true); } if (lean) leanIn(); lessons.open(); }); }
const squares = () => state.items.filter(o => o?.kind === 'square' && Array.isArray(o.c));
function ownBlanket() { const s = squares(); if (!s.length) return; const m = F.blankets.own, old = m.map, hex = k => '#' + (COLOURS[k] || COLOURS.cream).toString(16).padStart(6, '0'); m.map = drawn(640, 1024, ownArt(s, hex)); m.map.wrapS = m.map.wrapT = T.RepeatWrapping; m.map.repeat.set(1 / 2.3, 1 / 3.9); m.needsUpdate = true; if (old && old !== F.blankets.cream.map) old.dispose(); BLANKETS.own = { name: 'Your own squares', css: `linear-gradient(90deg,${s.slice(-1)[0].c.map(hex).join(',')})` }; }
ownBlanket();
// What can be done with the smoke just now. near: the table is within arm's reach.
function smokeActs(near) {
  const J = F.joint, a = (n, f) => [n, () => did(f())]; if (J.busy) return []; if (J.where === 'hand') { if (!J.lit) return [a('Light it', J.light), ...(near ? [a('Put it back', J.back)] : [])]; return J.k < 0.25 ? near ? [a('Stub it out', J.out)] : [] : [a('Take a draw', J.draw), ...(near ? [...(J.ash > 0.003 ? [a('Tap the ash', J.tap)] : []), a('Put it down', J.back)] : [])]; }
  if (!near) return []; return J.where === 'tray' ? J.lit ? [a('Pick it up', J.take), a('Put it out', J.out)] : [a('Light the one in the ashtray', J.light)] : J.tin ? [a('Take one from the tin', J.fresh)] : [];
}
const tableActs = () => { const J = F.joint; return J.busy ? [] : [...smokeActs(true), ...(J.where === 'hand' ? [] : [...(J.ground ? J.tin < 6 ? [['Roll one', () => did(J.roll())]] : [] : [['Grind some more', () => did(J.grind())]]), [F.wick.verb(), () => use(F.wick)]])]; };
function goUse(t) { const s = t.seat?.stand || t.from || t.at, d = Math.hypot(t.at.x - me.x, t.at.z - me.z); if (mode === 'seat' && seat !== t) { if (!t.seat && Math.hypot(t.at.x - cam.position.x, t.at.z - cam.position.z) < 5) return use(t); rise(); } else if (mode === 'seat') return; if (d < (t.reach || 1.6)) return use(t); path = route(s.x, s.z); then = () => use(t); brisk = 1; }

const PLACES = {
  dome: { name: 'Under the dome', at: [0.4, 3.6], look: [0, 1.7, -0.6] }, round: { name: 'Round chair', seat: F.seats.round }, rocker: { name: 'Rocking chair', seat: F.seats.rocker }, table: { name: 'Smoking table', seat: F.seats.table },
  tea: { name: 'Tea wing', at: [-7.5, 0.1], look: [-10.6, 1.15, 0.1] }, grow: { name: 'Growing wing', at: [7.15, 0.35], look: [9.6, 1.1, 0.1] }, pool: { name: 'By the stone pool', seat: F.pool.thing }, climbers: { name: 'Under the flowers', at: [0, -2.9], look: [0.2, 5.4, 2.4] }, path: { name: 'Lantern path', at: [pathX(17), 17], look: [0, 3.2, 0] }, door: { name: 'By the front door', at: [0.55, 9.4], look: [0, 2.6, 0] },
};
function enter(k) { const p = PLACES[k]; cover(false); path = []; then = null; glide = null; seat = null; F.rocker.on = false; if (p.seat) { me.x = p.seat.seat.stand.x; me.z = p.seat.seat.stand.z; sitOn(p.seat, true); } else { mode = 'walk'; [me.x, me.z] = p.at; cam.position.set(me.x, me.eye, me.z); [me.yaw, me.pitch] = aim(cam.position, V(...p.look)); } acts(true); }

// ---------- Input: drag to look, tap to walk or use, thumb pad or keys to move
const keys = new Set(), pad = { x: 0, y: 0 }, ray = new T.Raycaster(); let drag = null;
canvas.addEventListener('pointerdown', e => { if (!started || drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, d: 0, t: performance.now() }; if (!lessons.on && spun(e)) { drag.spin = performance.now(); F.gifts.flick(e.clientX, e.clientY, 0.016); } else if (!lessons.on && !glide && !lean && furry(e)) drag.fur = true; else if (seat === F.pool.thing || (mode === 'walk' && !lessons.on && Math.hypot(me.x - F.pool.at[0], me.z - F.pool.at[1]) < 2)) { const q = wet(e); if (q) { drag.wet = true; F.pool.touch(q); } } try { canvas.setPointerCapture(e.pointerId); } catch { /* the finger has already lifted */ } closeSheet(); });
canvas.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.d += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; if (drag.spin) { const now = performance.now(); F.gifts.flick(e.clientX, e.clientY, (now - drag.spin) / 1000); drag.spin = now; return; } if (lessons.on) return lessons.turn(dx, dy); if (seat === F.pane && !glide) return finger(e); if (drag.fur) { furry(e); return; } if (drag.wet) return F.pool.touch(wet(e)); const k = cam.fov * Math.PI / 180 / innerHeight * 1.15; me.yaw += dx * k; me.pitch = clamp(me.pitch + dy * k, wrapped && mode === 'seat' ? -0.92 : -1.35, 1.5); if (glide && drag.d > 14) glide.free = true; });
const wet = e => { cam.updateMatrixWorld(); ray.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); return F.pool.over(ray.ray); };
const furry = e => { cam.updateMatrixWorld(); ray.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); return ['lap', 'arms'].includes(F.cat.mode) && F.cat.rub(ray); };
const finger = e => { cam.updateMatrixWorld(); ray.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); const h = ray.intersectObject(F.pane.mesh, false)[0]; if (h) F.pane.stroke(h.uv); else F.pane.lift(); };
const spun = e => { if (!F.gifts.held) return false; cam.updateMatrixWorld(); ray.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); return F.gifts.touched(ray.ray); };
const end = e => { if (!drag || e.pointerId !== drag.id) return; if (drag.spin) { const tap = drag.d < 12; drag = null; F.gifts.release(); if (tap) reveal(); return; } if (seat === F.pool.thing && drag.d < 12 && e.type === 'pointerup') { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('#acts button'); if (b) { F.pool.touch(null); drag = null; b.click(); return; } } if (drag.fur) { F.cat.lift0(); const tap = drag.d < 12; drag = null; if (tap && F.cat.mode === 'arms') reveal(); return; } if (drag.wet) { F.pool.touch(null); const sit = mode === 'walk' && drag.d < 12 && e.type === 'pointerup'; drag = null; if (sit) press(e.clientX, e.clientY); return; } if (lessons.on) { drag = null; return; } if (seat === F.pane) { if (drag.d < 12 && !glide) finger(e); F.pane.lift(); drag = null; return; } const tap = drag.d < 12 && performance.now() - drag.t < 500; drag = null; if (tap && e.type === 'pointerup') press(e.clientX, e.clientY); };
canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
const floorPlane = new T.Plane(V(0, 1, 0), 0);
// What can be done with something she is carrying stays out of sight until she taps it
let handyTill = 0; const told = {}, handy = () => { if (F.tea.busy && handyTill) handyTill = performance.now() + 6000; return performance.now() < handyTill; }, reveal = () => { handyTill = handy() ? 0 : performance.now() + 6000; acts(true); }, tell = (k, text, wait) => { if (told[k]) return; told[k] = true; setTimeout(() => show(text()), wait); };
function press(x, y) {
  cam.updateMatrixWorld(); ray.setFromCamera(new T.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam); if (F.tea.holding() && !F.tea.busy && !lean && F.tea.touched(ray.ray)) return reveal(); let best = null, bd = 1e9;
  for (const t of F.things) { t.hit.updateWorldMatrix(true, false); const i = ray.intersectObject(t.hit, false)[0]; if (i) { const d = i.distance - (t.seat ? 0 : 0.35); if (d < bd) { bd = d; best = t; } } } // small things win over the furniture they sit on
  const g = ray.ray.intersectPlane(floorPlane, V(0, 0, 0)), gd = g ? g.distanceTo(cam.position) : 1e9; if (best === seat && best) best = null; if (best === F.cat.thing && F.cat.mode === 'arms') return reveal();
  if (best && bd < 12 && bd < gd + 0.6 && isInside(me.x, me.z) === isInside(best.at.x, best.at.z)) return goUse(best);
  if (g && gd < 26) { if (mode === 'seat') { if (gd < 2) return; rise(); } path = route(g.x, g.z); then = null; brisk = 1; const p = path.at(-1) || [me.x, me.z]; marker.position.set(p[0], 0.03, p[1]); marker.userData.t = 1; }
}
const marker = new T.Mesh(new T.RingGeometry(0.13, 0.165, 32), new T.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0, depthWrite: false })); marker.rotation.x = -Math.PI / 2; marker.renderOrder = 4; scene.add(marker); marker.userData.t = 0;
canvas.addEventListener('keydown', e => { if (!started || lessons.on) return; const k = e.key.toLowerCase(); if (k === 'enter' || k === ' ') { const b = $('acts').querySelector('button'); if (b) b.click(); else if (F.tea.holding() || F.cat.mode === 'arms') reveal(); e.preventDefault(); } else if (/^(arrow(up|down|left|right)|[wasdqe])$/.test(k)) { keys.add(k); e.preventDefault(); } else if (k === 'escape') rise(); });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
const st = $('stick'), nub = st.firstElementChild; let sid = null;
const stick = e => { const b = st.getBoundingClientRect(), x = (e.clientX - b.left - b.width / 2) / 44, y = (e.clientY - b.top - b.height / 2) / 44, l = Math.max(1, Math.hypot(x, y)); pad.x = x / l; pad.y = y / l; nub.style.transform = `translate(${pad.x * 34}px,${pad.y * 34}px)`; };
st.addEventListener('pointerdown', e => { sid = e.pointerId; st.setPointerCapture(sid); stick(e); e.preventDefault(); }); st.addEventListener('pointermove', e => e.pointerId === sid && stick(e)); for (const n of ['pointerup', 'pointercancel']) st.addEventListener(n, () => { sid = null; pad.x = pad.y = 0; nub.style.transform = ''; });

function step(dt) {
  const K = k => (keys.has(k) ? 1 : 0); me.yaw += (K('q') - K('e')) * dt * 1.5; const fx = K('d') + K('arrowright') - K('a') - K('arrowleft') + pad.x, fz = K('s') + K('arrowdown') - K('w') - K('arrowup') + pad.y, l = Math.hypot(fx, fz);
  if (glide) { glide.t += dt / glide.secs; const k = Math.min(1, glide.t), e = k * k * (3 - 2 * k); cam.position.lerpVectors(glide.from, glide.pos, e); if (!glide.free) { me.yaw = glide.y0 + (glide.yaw - glide.y0) * e; me.pitch = glide.p0 + (glide.pitch - glide.p0) * e; } if (k === 1) { glide = null; acts(true); } return; }
  if (l > 0.12 && mode === 'seat') return rise();
  if (mode === 'seat') { if (seat.seat.turned && !lean) { rest.copy(lying ? seat.seat.lie : seat.seat.eye); me.yaw += seat.seat.turned; shadowsDue = 2; } cam.position.copy(rest); if (seat.seat.rock) { const a = seat.seat.yaw, z = 1.2 * F.rocker.k; cam.position.x += Math.sin(a) * z; cam.position.z += Math.cos(a) * z; } return; }
  if (mode !== 'walk') return; const watch = F.units.busy > 0 ? F.units.can.position : F.tea.busy && !F.tea.still ? F.tea.watch : F.grow.busy ? F.grow.watch : F.parcels.busy ? F.parcels.watch : null; if (watch && !path.length && !drag && l < 0.12) { const [y, p] = aim(cam.position, watch); me.yaw += wrapA(y - me.yaw) * Math.min(1, dt * 2.5); me.pitch += (p - me.pitch) * Math.min(1, dt * 2.5); } let vx = 0, vz = 0;
  if (l > 0.12) { path = []; then = null; const s = 1.8 * Math.min(1, l) / Math.max(1e-3, l), c = Math.cos(me.yaw), n = Math.sin(me.yaw); vx = (fx * c + fz * n) * s; vz = (-fx * n + fz * c) * s; }
  else if (path.length) { const [x, z] = path[0], dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz); if (d < 0.08) { path.shift(); if (!path.length) { brisk = 1; if (then) { const f = then; then = null; f(); return; } } } else { const sp = Math.min(1.75 * brisk, 0.35 + d * 2.4 + (path.length > 1 ? 2 : 0)); vx = dx / d * sp; vz = dz / d * sp; if (!drag) { me.yaw += wrapA(Math.atan2(-dx, -dz) - me.yaw) * Math.min(1, dt * 1.6); me.pitch += (0.02 - me.pitch) * Math.min(1, dt * 0.8); } } }
  const nx = me.x + vx * dt, nz = me.z + vz * dt; if (free(nx, nz)) { me.x = nx; me.z = nz; } else if (free(nx, me.z)) me.x = nx; else if (free(me.x, nz)) me.z = nz;
  cam.position.set(me.x, cam.position.y + (me.eye - cam.position.y) * Math.min(1, dt * 5), me.z);
}

// ---------- What is within reach. Settled in a seat, the buttons fade back after a few seconds; any touch brings them up.
let hush; const wake = () => { document.body.classList.remove('quiet'); clearTimeout(hush); hush = setTimeout(() => document.body.classList.add('quiet'), 5000); }; for (const n of ['pointerdown', 'keydown']) addEventListener(n, wake, true); wake();
let lastActs = '';
function acts(force) { document.body.classList.toggle('dabble', seat === F.pool.thing);
  let list = []; if (mode !== 'seat') lean = false;
  if (mode === 'seat' && !glide) { const s = seat.seat; if (s.kind === 'sit' || s.kind === 'look') list.push(...((F.tea.hasMug() || F.tea.holding()) && handy() ? F.tea.acts('table') : [])); const J = F.joint, held = J.where === 'hand' && !lean && s.kind === 'sit'; if (held) list.push(...smokeActs(true)); if (s.kind === 'water') list.push(['Feed the fish', () => { F.pool.feed(); sound.once('water:dip'); }], ['Fish names and spout', () => openSheet('fish')]); if (s.kind === 'glass') list.push(['Breathe on the glass', () => heard(F.pane.breathe())]); if (s.kind === 'sit') { if (held) list.push([lying ? 'Sit back up' : 'Lie back', lie]); else if (F.tea.holding() && !lean) list.push([lying ? 'Sit back up' : 'Lie back', lie]); else if (!lean) list.push([lying ? 'Sit back up' : 'Lie back', lie], [wrapped ? 'Put the blanket back' : 'Pull the blanket over', () => cover(!wrapped)], [`Face ${s.turnTo()}`, () => turn(seat)]); if (!held && !F.tea.holding() && !(lean && J.busy)) { list.push([lean ? 'Sit back' : 'Lean over the table', leanIn]); if (!lean && !lying) list.push(['Crochet', takeUp]); } } if (s.kind === 'look' || lean) list.unshift(...tableActs()); if (s.kind === 'sit' && !lean && !J.busy && !held && !F.tea.holding()) { if (F.cat.mode === 'lap') list = [[`Let ${F.cat.the()} down`, () => { F.cat.down(); acts(true); }], ...list.filter(a => /Crochet|Sit back|Lie back/.test(a[0]))]; else if (F.cat.mode !== 'jump') list.push([`Call ${F.cat.the()} over`, () => F.cat.call()]); } if (!(lean || J.busy)) list.push([s.kind === 'sit' || s.kind === 'water' ? 'Get up' : 'Step back', rise]); }
  else if (mode === 'walk' && !path.length && !glide) { const f = V(-Math.sin(me.yaw), 0, -Math.cos(me.yaw)); list = F.things.filter(t => !t.idle || t.idle()).map(t => { const d = V(t.at.x - me.x, 0, t.at.z - me.z), l = d.length(); return [t, l, d.dot(f) / Math.max(l, 0.2)]; }).filter(([t, l, a]) => l < (t.reach || 1.9) + 0.2 && a > 0.55 && isInside(me.x, me.z)).sort((a, b) => a[1] * (2 - a[2]) - b[1] * (2 - b[2])).slice(0, 2).flatMap(([t]) => { const x = t.extra?.(); return [[t.verb(), () => use(t)], ...(x ? [[x[0], () => { const p = x[1](); if (p) openSheet(p); acts(true); }]] : [])]; }).slice(0, 3); if (F.joint.where === 'hand') list = [...smokeActs(false), ...list].slice(0, 3); if (F.tea.hasMug() && F.tea.full()) list = list.filter(a => a[0] !== 'Hang the mug up'); if (F.tea.holding() && handy()) list = [...F.tea.acts(me.x < -7 ? 'counter' : null), ...list].slice(0, 3); if (F.cat.mode === 'arms') { list = list.filter(a => !/^(Stroke|Pick up)/.test(a[0])); if (handy()) list = [[`Put ${F.cat.the()} down`, () => { handyTill = 0; F.cat.down(); acts(true); }], ...list].slice(0, 3); tell('cat', () => `Tap ${F.cat.the()} when your arms get tired.`, 5000); } if (F.tea.busy || F.grow.busy || F.parcels.busy) list = []; }
  if (F.gifts.held) { const down = ['Put the spinner down', letGo]; if (mode === 'seat') list = handy() ? [down, ...list.filter(a => a[0] === 'Get up' || a[0] === 'Step back')] : []; else list = handy() ? [down, ...list].slice(0, 2) : list.slice(0, 1); tell('spin', () => 'Tap it to put it down.', 9000); }
  if (F.tea.hasMug() && !F.tea.busy) tell('mug', () => 'Tap your mug when you want a sip.', 1200);
  document.body.classList.toggle('resting', mode === 'seat'); document.body.classList.toggle('mugged', mode === 'walk' && (F.tea.holding() || !!F.gifts.held)); const key = list.map(a => a[0]).join('|'); void force; if (key === lastActs) return; lastActs = key; const box = $('acts'), had = box.contains(document.activeElement); box.replaceChildren(...list.map(([n, f]) => { const b = document.createElement('button'); b.textContent = n; b.onclick = f; return b; })); box.hidden = !list.length; if (had) (box.querySelector('button') || canvas).focus();
}

// ---------- The sheet
const shutBiscuits = () => { if (F.tea.open) { F.tea.open = false; sound.once('tea:cup_shut'); shadowsDue = 60; } };
const TABS = ['weather', 'radio', 'places', 'comfort'];
const tab = k => { for (const t of TABS) $('t-' + t).setAttribute('aria-selected', t === k); for (const s of document.querySelectorAll('[data-tab]')) s.hidden = s.dataset.tab !== k; if (k !== 'cupboard' && F.units.open) F.units.open = false; if (k !== 'biscuits') shutBiscuits(); $('body').scrollTop = 0; }; TABS.forEach(t => { $('t-' + t).onclick = () => tab(t); }); tab('weather');
function openSheet(k) { fold(false); if (k === 'cat' && mode === 'walk' && !path.length) { const c = F.cat.pos, [y, a] = aim(V(me.x, me.eye, me.z), V(c.x, c.y + 0.15, c.z)); if (Math.hypot(c.x - me.x, c.z - me.z) < 3) moveTo(V(me.x, me.eye, me.z), y, clamp(a - 0.3, -1.3, 1), 0.7); } if (k === 'mugs') paintMugs(); if (k === 'bed') paintBed(); if (k === 'cat') paintCat(); if (k === 'fish') paintSpout(); if (['post', 'opened', 'present'].includes(k)) post.paint(k); if (k === 'planner') planner.paint(); if (k === 'biscuits') { paintBiscuits(); shadowsDue = 60; } tab(k); $('sheet').hidden = false; $('body').scrollTop = 0; $('low').hidden = true; document.body.classList.add('sheeted'); $('open').setAttribute('aria-expanded', true); paintObjects(); if (k === 'cupboard') { paintCupboard(); shadowsDue = 60; } ($('t-' + k) || $('shut')).focus({ preventScroll: true }); }
function closeSheet() { fold(false); shutBiscuits(); if (F.units.open) { F.units.open = false; sound.once('wood'); shadowsDue = 60; } $('sheet').hidden = true; document.body.classList.remove('sheeted'); $('open').setAttribute('aria-expanded', false); $('low').hidden = !started; }
$('open').onclick = () => openSheet('weather'); $('tune').onclick = () => openSheet('radio'); $('shut').onclick = () => { closeSheet(); $('open').focus(); }; $('sheet').addEventListener('keydown', e => { if (e.key === 'Escape') $('shut').click(); });
const btn = (text, fn, on, small) => { const b = document.createElement('button'); b.textContent = text; if (small) { const s = document.createElement('small'); s.textContent = small; b.append(s); } if (on !== undefined) b.setAttribute('aria-pressed', on); b.onclick = fn; return b; };
const refill = (box, list) => { const i = [...box.children].indexOf(document.activeElement); box.replaceChildren(...list); box.children[i]?.focus({ preventScroll: true }); };
$('places').append(...Object.entries(PLACES).map(([k, p]) => btn(p.name, () => { closeSheet(); cut(() => enter(k)); canvas.focus(); })));
function paintObjects() { refill($('objects'), F.things.filter(t => (!t.seat || t === F.pane) && !t.hide?.()).map(t => btn(t.verb(), () => { if (t.seat || t.from) { closeSheet(); cut(() => { const s = t.seat?.stand || t.from; if (mode === 'seat') rise(); glide = null; path = []; me.x = s.x; me.z = s.z; cam.position.set(s.x, me.eye, s.z); [me.yaw, me.pitch] = aim(cam.position, t.at); use(t); }); } else use(t); }, undefined, t.name))); }
function paintCupboard() { for (const c of ['round', 'rocker']) refill($('for-' + c), Object.entries(BLANKETS).map(([k, b]) => { const e = btn(b.name, () => { state.room.blankets[c] = k; F.dress(c, k); sound.once('cloth'); save(); closeSheet(); canvas.focus(); const at = F.seats[c].at; if (mode === 'walk') moveTo(V(me.x, me.eye, me.z), ...aim(cam.position, V(at.x, 0.6, at.z)), 1); show(`${b.name}, on the ${c === 'round' ? 'round chair' : 'rocker'}.`); }, state.room.blankets[c] === k), i = document.createElement('i'); i.className = 'swatch'; i.style.background = b.css; e.prepend(i); return e; })); }
let pickMug = state.tea.usualMug, pickKind = state.tea.usualKind || 'tea'; // what the mug panel has chosen so far
const dot = c => { const i = document.createElement('i'); i.className = 'swatch'; i.style.background = '#' + c.toString(16).padStart(6, '0'); return i; };
function paintMugs() { refill($('mugs'), MUGS.map(([n, c], i) => { const b = btn(n, () => { pickMug = i; paintMugs(); }, pickMug === i); b.prepend(dot(c)); return b; })); refill($('drinks'), Object.entries(DRINKS).map(([k, d]) => btn(d.name, () => { pickKind = k; pourIt(); }, pickKind === k, d.note))); }
function paintSpout() { refill($('spout'), [btn(F.pool.on ? 'Quieten the spout' : 'Turn the spout on', () => { state.room.spout = F.pool.on = !F.pool.on; sound.once('tea:knob'); hear(); save(); closeSheet(); acts(true); }), btn('Trail a finger for me', () => { closeSheet(); if (seat !== F.pool.thing) return; F.pool.trail(); }, undefined, 'no dragging needed')]); }
// Choices that change the view fold the menu down so the change can be seen. A tap on what is left opens it up again.
const fold = on => document.body.classList.toggle('folded', on);
for (const id of ['states', 'seasons', 'lights', 'coats', 'cat-eyes']) $(id).addEventListener('click', e => { if (e.target.closest('button')) fold(true); });
$('body').addEventListener('click', e => { if (document.body.classList.contains('folded') && e.isTrusted) { fold(false); e.stopPropagation(); e.preventDefault(); } }, true);
function paintCat() { const c = state.cat; $('cat-name').value = c.name; const again = () => { F.cat.dress(); save(); paintCat(); }; refill($('coats'), COATS.map(([n, t], i) => btn(n, () => { c.coat = i; again(); }, c.coat === i, t))); refill($('cat-eyes'), EYES.map(([n], i) => btn(n, () => { c.eyes = i; again(); }, c.eyes === i))); }
function paintBed() { const c = F.grow.card(), bar = $('bed-bar'); $('bed-name').textContent = c.title; $('bed-text').replaceChildren(...c.lines.filter(Boolean).map(l => { const p = document.createElement('p'); p.textContent = l; return p; })); bar.hidden = c.bar === undefined; bar.value = c.bar || 0; refill($('bed-do'), c.list.map(([n, small, f]) => btn(n, () => { if (f() === 'close') { closeSheet(); canvas.focus(); } else paintBed(); }, undefined, small))); }
function paintBiscuits() { const gifts = post.jars(); $('jars-h').hidden = !gifts.length; refill($('jars'), gifts.map(j => btn(BISCUITS[j.b].name, () => { F.tea.biscuit(j.b); post.eat(j); closeSheet(); canvas.focus(); if (!j.left) show('That was the last one in the jar. No witnesses.'); }, undefined, `${j.left} left${j.from ? `, from ${j.from}` : ''}`))); refill($('tins'), Object.entries(BISCUITS).map(([k, b]) => btn(b.name, () => { F.tea.biscuit(k); closeSheet(); canvas.focus(); }, undefined, b.note))); }
const post = makePost({ $, F, state, save, show, sound, btn, refill, dot, openSheet, closeSheet, squares, ownBlanket, shadows: () => { shadowsDue = 8; }, lookAt(t) { canvas.focus(); if (mode === 'walk' && !path.length) moveTo(V(me.x, me.eye, me.z), ...aim(cam.position, V(t.at.x, t.at.y, t.at.z)), 1); }, changed() { shadowsDue = 8; remember(); } });
const planner = makePlanner({ $, state, save }); $('pl-move').onclick = () => { F.parcels.holding = state.items.find(i => i.kind === 'thing' && i.k === 'planner'); openSheet('present'); };
function letGo() { F.gifts.drop(); handyTill = 0; F.parcels.arrange(); shadowsDue = 8; sound.once('tea:plate'); acts(true); } // the spinner goes back where it lives
function pourIt() { closeSheet(); canvas.focus(); if (F.tea.choose(pickMug, pickKind)) goUse(F.tea.urn); }
function paintOutside() {
  const w = state.world; refill($('states'), [...Object.entries(WEATHER).map(([k, s]) => btn(s.name, () => { w.wander = false; climate.set(k); paintOutside(); save(); }, !w.wander && w.weather === k, s.note)), btn('Let it wander', () => { w.wander = true; paintOutside(); save(); }, w.wander, `now: ${WEATHER[w.weather].name.toLowerCase()}`)]);
  refill($('rains'), [['skylight', 'On a skylight', 'heavy, coming in waves'], ['roof', 'On a tin roof', 'steady and drumming'], ['canvas', 'On a tent', 'close, with single drops'], ['country', 'Out in a field', 'light and soft']].map(([k, n, t]) => btn(n, () => { w.rainSound = sound.S.rainKind = k; hear(); paintOutside(); save(); if (climate.now.rain < 0.05) show('Pick a rainy weather to hear it.'); }, w.rainSound === k, t))); sound.S.rainKind = (w.rainSound = ['skylight', 'roof', 'canvas', 'country'].includes(w.rainSound) ? w.rainSound : 'skylight');
  refill($('seasons'), [btn('Follow the year', () => { w.season = 'auto'; paintOutside(); save(); }, w.season === 'auto', w.season === 'auto' ? `now: ${climate.season()}` : 'by the calendar'), ...Object.entries(SEASONS).map(([k, s]) => btn(s.name, () => { w.season = k; paintOutside(); save(); }, w.season === k, s.note))]);
  refill($('lights'), Object.entries(LIGHTS).map(([k, s]) => btn(s.name, () => { w.light = k; paintOutside(); save(); }, w.light === k, s.note)));
}

// ---------- The radio: turn the brass knob, slide along the dial, or pick a station and watch the needle travel
const rd = state.room.radio, RAIL = f => 5 + f * 0.9; let seek = null; const needle = document.createElement('i');
$('scale').append(...STATIONS.map(s => { const e = document.createElement('span'); e.textContent = s.name.replace(/^(Woodland|Crackling|The|Night|Steam|Soft) /, ''); e.style.left = RAIL(s.f) + '%'; return e; }), needle);
function paintRadio() {
  const s = stationAt(rd.f); $('set').classList.toggle('playing', rd.on); needle.style.left = RAIL(rd.f) + '%'; $('knob').style.transform = `rotate(${(rd.f - 50) * 7.2}deg)`; $('knob').setAttribute('aria-valuenow', Math.round(rd.f)); $('knob').setAttribute('aria-valuetext', s ? s.name : 'Between stations'); $('power').textContent = rd.on ? 'Turn it off' : 'Turn it on'; $('power').setAttribute('aria-pressed', rd.on);
  const a = $('on-air'), n = rd.on ? s ? s.name : 'Static' : 'Off', d = rd.on ? s ? s.note : 'keep turning' : 'the dial still turns'; if (a.dataset.n !== n) { a.dataset.n = n; const b = document.createElement('b'), t = document.createElement('small'); b.textContent = n; t.textContent = d; a.replaceChildren(b, t); if (rd.on) say(s ? 'radio: ' + s.name.toLowerCase() : 'radio static'); }
  [...$('stations').children].forEach((b, i) => b.setAttribute('aria-pressed', rd.on && s === STATIONS[i])); F.setRadio(rd.on, rd.f);
}
const tuneTo = f => { rd.f = clamp(f, 0, 100); paintRadio(); save(); }, power = on => { rd.on = on; if (on && !sound.S.on) { sound.start(); muteText(); } sound.once('lamp'); paintRadio(); save(); };
$('stations').append(...STATIONS.map(s => btn(s.name, () => { if (!rd.on) power(true); seek = s.f; }, false, s.note))); $('power').onclick = () => power(!rd.on);
const kb = $('knob'); let turnA = null; const angle = e => { const b = kb.getBoundingClientRect(); return Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2); };
kb.addEventListener('pointerdown', e => { kb.setPointerCapture(e.pointerId); turnA = angle(e); seek = null; }); kb.addEventListener('pointermove', e => { if (turnA === null) return; const a = angle(e); tuneTo(rd.f + wrapA(a - turnA) * 180 / Math.PI / 7.2); turnA = a; }); for (const n of ['pointerup', 'pointercancel']) kb.addEventListener(n, () => { turnA = null; });
kb.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key]; if (d) { seek = null; tuneTo(rd.f + d); e.preventDefault(); } });
const sc = $('scale'); let sliding = false; const slide = e => { const b = sc.getBoundingClientRect(); seek = null; tuneTo(((e.clientX - b.left) / b.width * 100 - 5) / 0.9); }; sc.addEventListener('pointerdown', e => { sliding = true; sc.setPointerCapture(e.pointerId); slide(e); }); sc.addEventListener('pointermove', e => sliding && slide(e)); for (const n of ['pointerup', 'pointercancel']) sc.addEventListener(n, () => { sliding = false; });

// ---------- Settings, sound and backup
const CHAIR = { olive: 0x969f62, forest: 0x47664a };
function apply() { const s = state.settings; for (const k of FIELDS) { const e = $(k); s[k] = e.type === 'checkbox' ? e.checked : e.type === 'range' ? +e.value : e.value; } state.room.chair = $('chair').value; M.cord.color.set(CHAIR[state.room.chair] || CHAIR.olive); renderer.toneMappingExposure = s.bright; me.eye = +s.eye; W.motion.value = +s.motion; for (const k of ['rain', 'thunder', 'house', 'objects', 'radio']) sound.level(k, s['v-' + k]); sound.mono(s.mono); quality(); save(); }
$('sheet').addEventListener('input', e => { if (e.target.id !== 'code') apply(); });
const muteText = () => { $('mute').textContent = sound.S.on ? 'Sound on' : 'Sound off'; $('mute').setAttribute('aria-pressed', sound.S.on); }; $('mute').onclick = () => { if (sound.S.on) sound.stop(); else sound.start(); muteText(); };
let away; document.addEventListener('visibilitychange', () => { clearInterval(away); if (document.hidden) { store.saveNow(state); if (!sound.S.on) return; if (state.settings.stay) away = setInterval(hear, 1000); else { sound.stop(); sound.S.back = true; } } else if (sound.S.back) { sound.S.back = false; sound.start(); } });
$('backup').onclick = async () => { const c = store.toCode(state); try { await navigator.clipboard.writeText(c); show('Backup copied. Paste it into a note or a message to yourself.'); } catch { $('paste').hidden = false; $('code').value = c; $('code').select(); show('Copy the text in the box to keep it.'); } };
$('restore').onclick = () => { $('paste').hidden = !$('paste').hidden; $('code').value = ''; if (!$('paste').hidden) $('code').focus(); };
$('load').onclick = () => { const o = store.fromCode($('code').value); if (!o) return show('That does not look like a greenhouse backup. Check that the whole line was copied.'); store.saveNow(o); location.reload(); };
if (!store.kept) $('kept').textContent = 'This browser is not letting the greenhouse save anything, so changes last only until you close it. Copy a backup to keep them.';

// ---------- Picture size follows how fast this device can draw
const RATIOS = [0.55, 0.7, 0.85, 1, 1.25, 1.5, 2]; let q = lite ? 3 : 4, frames = 0, spent = 0, slow = 0, settle = 1;
function quality() { const w = innerWidth, h = innerHeight, m = state.settings.quality, k = m === 'high' ? Math.min(2, devicePixelRatio) : m === 'low' ? 0.7 : Math.min(RATIOS[q], devicePixelRatio); if (renderer.getPixelRatio() !== k || renderer.domElement.width !== Math.floor(w * k) || renderer.domElement.height !== Math.floor(h * k)) { renderer.setPixelRatio(k); renderer.setSize(w, h, false); } cam.aspect = w / h; cam.fov = clamp(62 + (1 - cam.aspect) * 34, 58, 80); cam.updateProjectionMatrix(); }
addEventListener('resize', quality);
function pacing(ms) { if (state.settings.quality !== 'auto' || document.hidden) return; frames++; spent += ms; if (frames < 45) return; const a = spent / frames; frames = spent = 0; if (settle > 0) { settle--; return; } if (a > 34 && q > 0) { q--; settle = 1; slow++; quality(); } else if (a < 18.5 && q < (lite ? 5 : 6) && slow < 3) { q++; settle = 1; quality(); } }

const near = p => Math.hypot(p.x - cam.position.x, p.z - cam.position.z) < 4.5;
function hear() { const s = cam.position, out = clamp(outBy(s.x, s.z) / 1.1, 0, 1), nr = (x, z, r) => 1 / (1 + ((s.x - x) ** 2 + (s.z - z) ** 2) / (r * r)); sound.update({ rain: climate.now.rain, snow: climate.now.snow, wind: climate.now.wind, leaves: 0.3 + 0.7 * climate.now.leaves, out, door: door.k, doorNear: nr(0, 6, 3), vent: F.vent.k, purr: F.cat.purring * nr(F.cat.pos.x, F.cat.pos.z, 0.9), pool: F.pool.on ? nr(...F.pool.at, 1.7) : 0, radio: rd, radioNear: nr(-2.7, 0.35, 4.5) * (1 - 0.6 * out * (1 - 0.5 * door.k)) }); }

// ---------- Every frame
let last = 0, tick = 0, time = 0, paused = false;
function draw(dt) {
  time += dt; W.time.value = time; light(dt); doors(dt); step(dt); for (const f of F.tick) f(dt, time);
  if (seek !== null) { const d = seek - rd.f; if (Math.abs(d) < 0.15) { tuneTo(seek); seek = null; } else tuneTo(rd.f + Math.sign(d) * Math.min(Math.abs(d), dt * (10 + Math.abs(d) * 1.6))); }
  cam.rotation.set(me.pitch - (mode === 'seat' && seat.seat.rock ? F.rocker.k : 0), me.yaw, 0); cam.updateMatrixWorld(); marker.userData.t = path.length ? 1 : Math.max(0, marker.userData.t - dt * 3); marker.material.opacity = 0.6 * marker.userData.t * (brisk > 1 ? 0 : 1);
  rain.visible = drips.visible = climate.now.rain > 0.01; flurry.visible = climate.now.snow > 0.01 || W.fall.value > 0.01;
  F.tea.side = (F.tea.side || -1) * (me.x - Math.sin(me.yaw) * 2) < -1 ? -(F.tea.side || -1) : F.tea.side || -1; F.tea.looking = mode === 'seat' && (seat.seat.kind !== 'sit' || lean); F.tea.seated = mode === 'seat' && F.joint.where !== 'hand'; F.cat.seated = mode === 'seat' && seat.seat.kind === 'sit' && !glide ? seat.seat.key : F.cat.seated && mode === 'seat' && seat.seat.kind === 'sit' ? F.cat.seated : null; F.cat.eye = cam.position; wearing(); F.pool.near = Math.hypot(cam.position.x - F.pool.at[0], cam.position.z - F.pool.at[1]) < 9; tick += dt; if (tick > 0.2) { tick = 0; acts(); hear(); } if (shadowsDue > 0) { shadowsDue--; renderer.shadowMap.needsUpdate = shadowsDue % 4 === 0; }
  if (lessons.on) lessons.draw(dt, time); else renderer.render(scene, cam);
}
// In the dressing gown, her sleeves show when she sits and looks down. Anything else in her hands puts them out of sight.
const lapped = { eye: rest, yaw: 0 }; function wearing() {
  const G = F.gifts, sit = mode === 'seat' && seat.seat.kind === 'sit'; if (sit) lapped.yaw = aim(seat.seat.eye, seat.seat.look)[0]; if (sit && seat.seat.rock) { const z = 1.2 * F.rocker.k; lapped.eye = rest.clone().add(V(Math.sin(seat.seat.yaw) * z, 0, Math.cos(seat.seat.yaw) * z)); } else lapped.eye = rest;
  G.sitting = sit ? lapped : null; G.busy = !!glide || lying || lean || lessons.on || !!G.held || F.tea.holding() || F.joint.where === 'hand' || F.cat.mode === 'lap' || F.cat.mode === 'arms'; if (G.held && (F.tea.holding() || F.joint.where === 'hand' || F.cat.mode === 'arms')) letGo();
}
// The first view stands back on the path; a tall phone stands a little further off than a wide screen.
function gate() { mode = 'gate'; const z = cam.aspect < 0.8 ? 20 : 17; me.x = pathX(z); me.z = z; cam.position.set(me.x, me.eye, me.z); [me.yaw, me.pitch] = aim(cam.position, V(0, cam.aspect < 0.8 ? 1.2 : 3.4, 0)); }
quality(); for (const k of ['round', 'rocker']) { F.seats[k].seat.face(state.room.facing[k], true); F.dress(k, state.room.blankets[k]); } F.lamps.on = state.room.lamps; F.wick.on = state.room.candle; F.vent.on = state.room.vent; F.cat.eye = cam.position; F.cat.join({ say: k => near(F.cat.pos) && sound.once(k), note: show, me, saved: state.cat }); F.cat.ready = () => cover(true); F.cat.lifted = () => { if (mode === 'walk' && !path.length && (me.pitch < -0.7 || me.pitch > -0.25)) moveTo(V(me.x, me.eye, me.z), me.yaw, -0.48, 0.7); }; F.cat.onLap = () => { if (mode === 'seat' && !lying && !glide && !drag) look(rest.clone(), F.cat.pos.clone().setY(F.cat.pos.y + 0.12), 1.6); acts(true); }; $('cat-name').oninput = () => { state.cat.name = $('cat-name').value.trim().slice(0, 16); save(); acts(true); }; $('cat-name').onkeydown = e => { if (e.key === 'Enter') closeSheet(); }; $('about-cat').onclick = () => openSheet('cat'); F.pool.on = state.room.spout; F.pool.join({ say: k => sound.once(k), note: show, names: state.fish }); document.querySelectorAll('#shoal input').forEach((el, i) => { el.value = state.fish[i] || ''; el.oninput = () => { state.fish[i] = el.value.trim().slice(0, 16); save(); }; el.onkeydown = e => { if (e.key === 'Enter') closeSheet(); }; }); F.joint.join(cam, scene); post.start(); F.grow.join(state, { say: heard, note: show, changed: () => { shadowsDue = 8; post.root(); remember(); if (!$('sheet').hidden && !document.querySelector('[data-tab=bed]').hidden) paintBed(); } }); F.parcels.join(state, { say: heard, note: show, give: post.place, cam }); F.gifts.join(state, { cam, say: heard, note: show, changed: () => { shadowsDue = 8; remember(); } }); post.haunt(); post.fromAddress(); addEventListener('hashchange', post.fromAddress); F.tea.join(cam, scene, state.tea, { say: heard, note: show, changed: () => { shadowsDue = 8; remember(); } }); F.joint.set({ lit: state.room.smoking, tin: clamp(Math.round(state.room.tin), 0, 6), ground: state.room.ground ? 1 : 0 }); apply(); light(0); climate.jump(); light(0); paintOutside(); paintRadio(); gate(); renderer.compile(scene, cam); draw(0.016); draw(0.016);
function loop(t) { const ms = t - last; last = t; if (!document.hidden && !paused) { draw(clamp(ms / 1000, 0.001, 0.1)); if (started) pacing(Math.min(ms, 200)); } requestAnimationFrame(loop); }
requestAnimationFrame(t => { last = t; loop(t); });

function begin(loud, walk = true) {
  started = true; if (loud) sound.start(); muteText(); $('start').hidden = true; for (const k of ['top', 'low', 'stick']) $(k).hidden = false; mode = 'walk'; save();
  if (walk && state.parcels.waiting.length) setTimeout(() => show(state.parcels.waiting.length > 1 ? 'There are parcels by the front door.' : 'There’s a parcel by the front door.'), 6500);
  if (walk && !state.parcels.waiting.length && state.items.some(i => i.kind === 'thing' && i.k === 'planner') && planner.today().length) setTimeout(() => show(`On the planner today: ${planner.today().slice(0, 3).join('. ')}.`), 6500);
  if (!walk) return; if (calm || state.settings.motion === '0') enter('dome'); else { me.z = Math.min(me.z, 15); me.x = pathX(me.z); cam.position.set(me.x, me.eye, me.z); path = route(0.3, 3.7); brisk = 1.5; } canvas.focus({ preventScroll: true });
}
$('loud').textContent = 'Come in'; $('loud').disabled = $('quiet').disabled = false; $('loud').onclick = () => begin(true); $('quiet').onclick = () => begin(false);
if (!touch) $('how').textContent = 'Drag to look around. Click the floor or use the arrow keys to walk. Click a chair, the ashtray, the radio or a lamp to use it.';
// After an update to the page, carry on from the same spot.
const hot = self.claude?.hot; hot?.snapshot?.(() => ({ started, x: me.x, z: me.z, yaw: me.yaw, seat: Object.keys(PLACES).find(k => seat && PLACES[k].seat === seat) || null })); hot?.ready?.(d => { if (!d?.started) return; begin(false, false); if (d.seat) enter(d.seat); else { me.x = d.x; me.z = d.z; me.yaw = d.yaw; } });
if ('serviceWorker' in navigator && location.protocol === 'https:' && !self.claude) navigator.serviceWorker.register('./sw.js').catch(() => { /* an embedded page may not allow it; the greenhouse works without */ });
window.greenhouse = { T, post, lessons, takeUp, goUse, house, W, scene, cam, me, F, state, climate, sound, renderer, draw, enter, begin, press, route, use, lie, cover, leanIn, gate, tuneTo, paintOutside, openSheet, closeSheet, door, get mode() { return mode; }, get path() { return path; }, set paused(v) { paused = v; }, free, info: () => ({ ...renderer.info.render, ...renderer.info.memory }), SOLIDS };
