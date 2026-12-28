// Rain and most radio stations are real recordings in ../sound. Thunder, wind and the small sounds are made in code.
import { makeRadio } from './radio.js';

// Kitchen sounds, all recorded, share one file: [start, length] in seconds for each take.
export const KITCHEN = { pour_hot: [[0.15, 4.091]], cup: [[4.331, 0.34], [4.761, 0.495]], sip: [[5.346, 0.62]], milk: [[6.056, 1.654], [7.8, 1.968]], fridge_open: [[9.858, 0.483]], fridge_shut: [[10.431, 0.42], [10.941, 0.557]], cup_open: [[11.588, 0.494], [12.172, 0.459]], cup_shut: [[12.72, 0.54], [13.351, 0.455]], crunch: [[13.895, 0.506], [14.491, 0.261], [14.842, 0.286], [15.217, 0.517]], spoon: [[15.824, 0.247], [16.161, 0.187], [16.438, 0.188], [16.716, 0.185], [16.99, 0.204], [17.284, 0.235]], plate: [[17.61, 0.421], [18.12, 0.445], [18.655, 0.246], [18.991, 0.249]], knob: [[19.33, 0.184], [19.605, 0.193]], tap: [[19.887, 4.1]], tap2: [[24.077, 3.8]] };
export const GARDEN = { snip: [[0.15, 0.401], [0.641, 0.27], [1.001, 0.367], [1.458, 0.286]], pick: [[1.833, 0.413], [2.337, 0.314], [2.741, 0.222], [3.052, 0.245]], leaf: [[3.388, 0.467], [3.944, 0.406], [4.44, 0.443]] };
export const WATER = { dip: [[0.15, 0.586], [0.826, 0.475], [1.391, 0.648]], swish: [[2.496, 0.614], [3.2, 0.517], [3.807, 0.636], [4.532, 0.574]] };
export const CAT = { trill: [[0.15, 0.76], [1, 0.78], [1.87, 0.77], [2.73, 0.68]], mew: [[3.5, 0.88], [4.47, 0.79], [5.35, 0.87]], thump: [[6.31, 0.242], [6.642, 0.186]] };

export function makeSound(testCtx) { // testCtx: an OfflineAudioContext, for checking levels
  let ctx, radio, out, buses = {}, nodes = {}; const S = { on: false, rainKind: 'skylight', mono: false, levels: { rain: 0.45, thunder: 0.1, house: 0.15, objects: 0.7, radio: 0.6 } };
  const noise = (secs, f) => { const b = ctx.createBuffer(1, secs * ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0); f(d); const n = 2000; for (let i = 0; i < n; i++) d[i] = d[i] * (i / n) + d[d.length - n + i] * (1 - i / n); return b; };
  const loop = (buf, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopEnd = buf.duration - 2000 / ctx.sampleRate; s.playbackRate.value = rate; s.start(0, Math.random() * 2); return s; };
  const filt = (type, f, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
  const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const chain = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n[n.length - 1]; };
  const loud = (k, v) => k === 'rain' ? 2.4 * Math.pow(v, 1.15) : k === 'radio' ? 1.5 * Math.pow(v, 1.4) : (k === 'thunder' ? 3 : 2) * v; // the radio sits just over the rain, not on top of it
  function build() {
    ctx = testCtx || new (window.AudioContext || window.webkitAudioContext)(); out = gain(0); const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; nodes.mono = gain(1); const soft = ctx.createWaveShaper(); soft.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = i / 1024 - 1, a = Math.abs(x); return a < 0.7 ? x : Math.sign(x) * (0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); }); chain(out, nodes.mono, comp, soft, ctx.destination); // rounds off peaks so a loud downpour never crackles
    for (const k in S.levels) { buses[k] = gain(loud(k, S.levels[k])); buses[k].connect(out); }
    const white = noise(5, d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }), brown = noise(7, d => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.4; } });
    // Rain is real rain: four public domain field recordings (credits in sound/CREDITS.md). Each is fetched when first wanted, its end melted into its
    // beginning so the loop has no seam, and played twice from different places, one to each side, which turns one microphone into a room.
    const clips = {}, clip = S.clip = name => clips[name] ||= fetch(new URL(`../sound/${name}.mp3`, import.meta.url)).then(q => { if (!q.ok) throw new Error(q.status); return q.arrayBuffer(); }).then(q => ctx.decodeAudioData(q)).then(raw => {
      const sr = raw.sampleRate, d = raw.getChannelData(0), skip = 0.15 * sr | 0, over = 2.5 * sr | 0, n = d.length - skip * 2 - over, b = ctx.createBuffer(1, n, sr), o = b.getChannelData(0); for (let i = 0; i < n; i++) o[i] = d[skip + i]; for (let i = 0; i < over; i++) { const k = i / over * 1.5708; o[i] = d[skip + i] * Math.sin(k) + d[skip + n + i] * Math.cos(k); } return b; }).catch(e => { setTimeout(() => delete clips[name], 4000); throw e; });
    const real = S.real = (name, bus, wide = 0.75) => clip(name).then(b => { const at = Math.random() * b.duration; [-1, 1].forEach((side, i) => { const s = ctx.createBufferSource(), p = ctx.createStereoPanner(); p.pan.value = side * wide; s.buffer = b; s.loop = true; chain(s, p, bus); s.start(0, (at + i * b.duration * 0.43) % b.duration); }); });
    const packs = {}; S.pack = name => packs[name] ||= fetch(new URL(`../sound/${name}.mp3`, import.meta.url)).then(q => { if (!q.ok) throw new Error(q.status); return q.arrayBuffer(); }).then(q => ctx.decodeAudioData(q)).catch(e => { delete packs[name]; throw e; });
    S.pour = {}; S.makeRain = k => { if (S.pour[k]) return; const g = gain(0); g.connect(buses.rain); S.pour[k] = g; real(`rain-${k}`, g).catch(() => { setTimeout(() => delete S.pour[k], 5000); }); };
    // Thunder rolls: overlapping swells of noise that darken as they go. It keeps enough middle to be heard on a phone, which cannot play the deep part.
    const roll = close => { const sr = 12000, n = 11 * sr | 0, b = ctx.createBuffer(2, n, sr), L = b.getChannelData(0), R = b.getChannelData(1), env = new Float32Array(n); let top = 0;
      const swell = (t0, up, down, a) => { for (let i = t0 * sr | 0; i < n; i++) { const t = i / sr - t0; env[i] += a * (t < up ? Math.sin(t / up * 1.571) ** 2 : Math.exp(-(t - up) / down)); } };
      swell(0, close ? 0.12 : 0.9, close ? 0.5 : 1.3, close ? 1 : 0.6); for (let k = 0; k < 9; k++) { const t = 0.5 + k * 0.75 + Math.random() * 0.6; swell(t, 0.08 + Math.random() * 0.35, 0.25 + Math.random() * 0.8, (0.35 + 0.65 * Math.random()) * Math.exp(-t / 4)); }
      for (const [d, seed] of [[L, 0], [R, 1]]) { let lo = 0, a = 0, c = 0, h = 0; for (let i = 0; i < n; i++) { const t = i / sr, w = Math.random() * 2 - 1, k = 1 - Math.exp(-6.283 * (180 + (close ? 1500 : 620) * Math.exp(-t / (close ? 1.6 : 3))) / sr); lo += 0.032 * (w - lo); a += k * (w - a); c += k * (a - c); h += 0.048 * (c - h); d[i] = Math.tanh((lo * 2.5 + (c - h) * 3.5) * env[i]) * Math.min(1, (11 - t) / 2.5); top = Math.max(top, Math.abs(d[i])); } }
      for (const d of [L, R]) for (let i = 0; i < n; i++) d[i] *= 0.9 / top; return b; };
    S.rolls = { distant: [roll(false), roll(false)], full: [roll(true)] };
    const voice = (name, bus, src, ...fx) => { const g = gain(0); chain(src, ...fx, g, buses[bus]); nodes[name] = g; };
    const roofed = nodes.roofed = filt('lowpass', 7000, 0.5); buses.rain.disconnect(); chain(buses.rain, roofed, out); // the glass keeps the brightest part outside
    voice('wind', 'house', loop(brown, 0.7), nodes.windF = filt('bandpass', 320, 0.9)); voice('woods', 'house', loop(white, 0.6), filt('bandpass', 900, 0.4), filt('lowpass', 2200)); // air moving in the leaves
    S.brown = brown; S.white = white; radio = makeRadio(ctx, buses.radio, { white, real, loop, filt, gain, chain });
  }
  const to = (g, v, t = 0.35) => g.gain.setTargetAtTime(v, ctx.currentTime, t);
  return {
    S,
    start() { if (!ctx) build(); ctx.resume?.()?.catch?.(() => {}); S.on = true; to(out, 0.9, 0.6); }, stop() { S.on = false; if (ctx) to(out, 0, 0.15); },
    level(k, v) { S.levels[k] = v; if (ctx) to(buses[k], loud(k, v), 0.05); }, mono(v) { S.mono = v; if (ctx) { nodes.mono.channelCount = v ? 1 : 2; nodes.mono.channelCountMode = v ? 'explicit' : 'max'; } },
    get radio() { return radio; },
    // p: rain, snow, wind, out (0 indoors, 1 on the path), door (0 shut, 1 open), doorNear, radio { on, f }, radioNear
    update(p) {
      if (!ctx || !S.on) return; const open = Math.max(p.out, p.door * p.doorNear * 0.55), r = p.rain, wet = Math.min(1, r * 8), hush = 1 - 0.55 * p.snow;
      const T = ctx.currentTime, vent = p.vent || 0, near = Math.max(open, vent * 0.65);
      if (wet > 0.01) S.makeRain(S.rainKind); for (const k in S.pour) to(S.pour[k], k === S.rainKind ? wet * (0.4 + 1.1 * r) * (0.9 + 0.35 * near) : 0, 0.5);
      nodes.roofed.frequency.setTargetAtTime(7000 + 9000 * near, T, 0.6);
      const gust = 0.6 + 0.4 * Math.sin(T * 0.31) * Math.sin(T * 0.13 + 1); to(nodes.wind, p.wind * gust * hush * (0.2 + 0.5 * open), 0.9); nodes.windF.frequency.setTargetAtTime(260 + 260 * gust * p.wind, T, 1.2); to(nodes.woods, (0.02 + 0.12 * p.wind) * gust * hush * p.leaves * (0.25 + 0.75 * open), 1.2);
      if (p.purr > 0.02 && !S.motor) { const g = S.motor = gain(0); g.connect(buses.objects); S.real('purr', g, 0.2).catch(() => { setTimeout(() => { S.motor = null; }, 5000); }); } if (S.motor) to(S.motor, (p.purr || 0) * 1.6, 0.6);
      if (p.pool > 0.03 && !S.brook) { const g = S.brook = gain(0); g.connect(buses.objects); S.real('pool', g, 0.35).catch(() => { setTimeout(() => { S.brook = null; }, 5000); }); } if (S.brook) to(S.brook, p.pool || 0, 0.5); // the spout
      radio.update(p.radio, p.radioNear);
    },
    thunder(mode, delay, k = 1) { if (!ctx || !S.on || mode === 'off') return; const set = S.rolls[mode] || S.rolls.distant, s = ctx.createBufferSource(), g = gain((mode === 'full' ? 1.15 : 0.9) * k); s.buffer = set[Math.random() * set.length | 0]; s.playbackRate.value = 0.85 + Math.random() * 0.3; chain(s, g, buses.thunder); s.start(ctx.currentTime + delay); },
    ready() { if (ctx) for (const n of ['tea', 'garden']) S.pack(n).catch(() => {}); }, // called as a wing's doors open, so the first sound is not late
    once(kind) {
      if (!ctx || !S.on) return; if (kind.includes(':')) { const [pack, name] = kind.split(':'), l = ({ tea: KITCHEN, garden: GARDEN, water: WATER, cat: CAT })[pack][name], [a, d] = l[Math.random() * l.length | 0]; S.pack(pack).then(b => { const s = ctx.createBufferSource(); s.buffer = b; chain(s, gain({ pour_hot: 0.45, milk: 0.3, tap: 0.45, tap2: 0.75, cup: 0.5, plate: 0.55, crunch: 0.6 }[name] || 0.8), buses.objects); s.start(0, Math.max(0, a - 0.01), d + 0.05); }).catch(() => {}); return; } const t = ctx.currentTime, g = gain(0), env = (a, d) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + d); }; g.connect(buses.objects);
      const nz = (type, f, q, a, d, f2) => { const s = ctx.createBufferSource(), b = filt(type, f, q); s.buffer = S.white; if (f2) b.frequency.linearRampToValueAtTime(f2, t + d); chain(s, b, g); env(a, d); s.start(t, Math.random() * 3); s.stop(t + d + 0.05); }, tone = (f, f2, a, d) => { const o = ctx.createOscillator(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d * 0.6); o.connect(g); env(a, d); o.start(t); o.stop(t + d + 0.05); };
      const nzAt = (type, f, q, a, d, f2) => { const s = ctx.createBufferSource(), b = filt(type, f, q), h = gain(0), n = ctx.currentTime; s.buffer = S.white; if (f2) { b.frequency.setValueAtTime(f, n); b.frequency.linearRampToValueAtTime(f2, n + d); } h.gain.setValueAtTime(0, n); h.gain.linearRampToValueAtTime(a, n + d * 0.2); h.gain.exponentialRampToValueAtTime(0.0008, n + d); chain(s, b, h, buses.objects); s.start(n, Math.random() * 3); s.stop(n + d + 0.05); }, again = (n, gap, fn) => { for (let i = 0; i < n; i++) setTimeout(() => S.on && fn(i), i * gap * 1000); };
      ({ click: () => nz('bandpass', 2600, 2, 0.4, 0.05), wood: () => nz('bandpass', 420, 1.2, 0.5, 0.4, 260), door: () => nz('bandpass', 300, 0.8, 0.35, 1.1, 190), plink: () => nz('bandpass', 620, 0.6, 0.3, 0.3, 260), strike: () => nz('highpass', 1800, 0.5, 0.18, 0.6), puff: () => nz('bandpass', 700, 0.6, 0.25, 0.4, 260), cup: () => tone(1450, 1380, 0.05, 0.18), stub: () => nz('bandpass', 1500, 0.8, 0.08, 0.22, 700), lamp: () => nz('bandpass', 1900, 1.6, 0.2, 0.05), paper: () => nz('bandpass', 2400, 0.7, 0.07, 0.3, 1500), tap: () => nz('bandpass', 1100, 3, 0.3, 0.05), draw: () => { nz('bandpass', 1500, 0.8, 0.05, 1.9, 2300); }, exhale: () => nz('bandpass', 900, 0.6, 0.07, 1.7, 420), breath: () => nz('bandpass', 700, 0.6, 0.12, 1.2, 380), grind: () => again(9, 0.27, () => nzAt('bandpass', 1500, 1.5, 0.13, 0.2, 2300)), wind: () => again(14, 0.17, i => nzAt('bandpass', i % 2 ? 1700 : 2300, 6, 0.3, 0.05)), pour: () => again(46, 0.12, () => nzAt('bandpass', 700 + Math.random() * 1500, 2.5, 0.05 + Math.random() * 0.12, 0.09)), cloth: () => nz('bandpass', 900, 0.5, 0.12, 0.7, 500) })[kind]?.();
    },
  };
}
