// The old radio. Six stations along one dial with static between them: five recordings and one made in code.
export const STATIONS = [
  { f: 9, name: 'Woodland birds', note: 'early, before anyone is up' }, { f: 25, name: 'Crackling fire', note: 'no chimney to sweep' }, { f: 41, name: 'The sea', note: 'long slow waves on shingle' },
  { f: 58, name: 'Night insects', note: 'and one owl' }, { f: 75, name: 'Steam train', note: 'from inside the carriage' }, { f: 91, name: 'Soft drones', note: 'warm, and going nowhere' },
];
const HALF = 5.5; // how far either side of a station you can still hear it
export const stationAt = f => STATIONS.find(s => Math.abs(s.f - f) < 2.6);
const near = (s, f) => { const k = Math.max(0, 1 - Math.abs(s.f - f) / HALF); return k * k * (3 - 2 * k); };

export function makeRadio(ctx, out, { white, real, loop, filt, gain, chain }) {
  const R = Math.random, span = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0], sr = ctx.sampleRate;
  // A small wooden box: little deep bass, soft top. Then a touch of the room.
  const input = gain(1), power = gain(0), dist = gain(1), roomG = gain(0.16), hall = ctx.createConvolver(); 
  // The box itself does the work on a phone: a warm valve adds overtones to deep sounds, and its small speaker leans on the middle, which is all a phone can play
  const valve = ctx.createWaveShaper(), lean = filt('peaking', 1300, 0.55); lean.gain.value = 7; valve.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = (i / 1024 - 1) * 2.2; return (Math.tanh(x + 0.25) - Math.tanh(0.25)) / 2; }); chain(input, filt('highpass', 130), valve, lean, filt('lowpass', 6800), power, dist, out);
  { const n = sr * 2.2 | 0, b = ctx.createBuffer(2, n, sr); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += 0.35 * ((R() * 2 - 1) - y); d[i] = y * Math.pow(1 - i / n, 3.2); } } hall.buffer = b; }
  chain(power, hall, roomG, dist);
  const to = (p, v, t = 0.3) => p.setTargetAtTime(v, ctx.currentTime, t), pan = v => { const p = ctx.createStereoPanner(); p.pan.value = v; return p; };
  const tone = (bus, type, t, pts, amp, dur, side = 0) => { const o = ctx.createOscillator(), g = gain(0); o.type = type; pts.forEach(([k, f], i) => i ? o.frequency.linearRampToValueAtTime(f, t + k * dur) : o.frequency.setValueAtTime(f, t)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + Math.min(0.03, dur * 0.25)); g.gain.setValueAtTime(amp, t + dur * 0.55); g.gain.linearRampToValueAtTime(0, t + dur); chain(o, g, pan(side), bus); o.start(t); o.stop(t + dur + 0.02); return g; };

  // Five stations are real recordings, fetched when the needle first comes near, and they skip the valve, which would only dirty them.
  const tape = {}, clean = filt('highpass', 120), REC = { birds: ['birds', 1.25], fire: ['fire', 2.6], sea: ['sea', 1.9], insects: ['crickets', 1.15], train: ['train', 1.6] }; clean.connect(power);
  // The last builds itself the first time the needle comes near, then plans a few seconds ahead: tick(from, to)
  const make = {
    drones(bus) {
      const tame = filt('lowpass', 2000, 0.4), CH = [[220, 329.63, 440, 554.37, 659.26], [196, 293.66, 440, 493.88, 587.33], [174.61, 349.23, 440, 523.25, 659.26], [196, 293.66, 392, 493.88, 739.99]]; tame.connect(bus); let i = 0;
      const chord = (t, len) => CH[i++ % 4].forEach((f, k) => { for (const d of [-1, 1]) { const o = ctx.createOscillator(), g = gain(0), a = [0.05, 0.036, 0.034, 0.024, 0.018][k]; o.type = k < 2 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = d * (3 + k * 1.3); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 6); g.gain.setValueAtTime(a, t + len - 7); g.gain.linearRampToValueAtTime(0, t + len); chain(o, g, pan(d * 0.35), tame); o.start(t); o.stop(t + len + 0.1); } });
      let a = 0, n = 0; const bell = [880, 1108.73, 1318.51, 987.77, 1479.98]; return (t, e) => { a ||= t; n ||= t + 8; a = Math.max(a, t); n = Math.max(n, t); while (a < e) { chord(a, 20); a += 13.5; } while (n < e) { const g = gain(0), o = ctx.createOscillator(); o.frequency.value = pick(bell); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(0.018, n + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, n + 5); chain(o, g, pan(span(-0.6, 0.6)), bus); o.start(n); o.stop(n + 5.1); n += span(6, 13); } };
    },
  };
  const LEVEL = { drones: 3 }, keys = [...Object.keys(REC), 'drones'], live = {}; let planned = 0;
  const hiss = gain(0); chain(loop(white), filt('bandpass', 1700, 0.35), filt('lowpass', 3800), hiss, input); const whistle = ctx.createOscillator(), wg = gain(0); whistle.type = 'sine'; whistle.frequency.value = 600; chain(whistle, wg, input); whistle.start();
  let last = -1, moving = 0;
  return {
    update(r, close) {
      const t = ctx.currentTime; to(power.gain, r.on ? 1 : 0, r.on ? 0.25 : 0.06); to(dist.gain, 0.35 + 0.65 * close, 0.4); if (!r.on) return; let best = 0; moving = last >= 0 && Math.abs(r.f - last) > 0.05 ? 1 : moving * 0.6; last = r.f;
      STATIONS.forEach((s, i) => { const k = keys[i], v = near(s, r.f); best = Math.max(best, v); if (REC[k]) { if (v > 0 && !tape[k]) { const g = tape[k] = gain(0); g.connect(clean); real(REC[k][0], g, 0.5).catch(() => { setTimeout(() => delete tape[k], 5000); }); } if (tape[k]) to(tape[k].gain, v * REC[k][1], 0.12); return; } if (v > 0 && !live[k]) { const g = gain(0); g.connect(input); live[k] = { g, plan: make[k](g) }; } if (live[k]) to(live[k].g.gain, v * LEVEL[k], 0.12); });
      // Static is quiet by design, and settles a little if you park between stations
      to(hiss.gain, (1 - best) * 0.055 + 0.0015, 0.1); to(wg.gain, moving * best * (1 - best) * 0.03, 0.08); const s = STATIONS.reduce((a, b) => Math.abs(b.f - r.f) < Math.abs(a.f - r.f) ? b : a); to(whistle.frequency, 250 + Math.abs(s.f - r.f) * 330, 0.05);
      if (t > planned - 1.2) { STATIONS.forEach((q, i) => { const k = keys[i]; if (live[k] && near(q, r.f) > 0.02) live[k].plan(Math.max(t, planned), Math.max(t, planned) + 2.5); }); planned = Math.max(t, planned) + 2.5; }
    },
  };
}
