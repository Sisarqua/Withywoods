// What this greenhouse remembers, kept on this phone only. items holds what she has made and been given: squares, mugs, jars, presents, notes and cuttings waiting for a jar.
const KEY = 'greenhouse', V = 1;
const fresh = () => ({
  v: V, id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36), made: Date.now(),
  world: { season: 'auto', weather: 'steady', wander: true, light: 'dusk', rainSound: 'skylight' },
  room: { chair: 'olive', lamps: true, candle: true, vent: false, spout: true, smoking: false, tin: 4, ground: 1, facing: { round: 'door', rocker: 'door' }, blankets: { round: 'cream', rocker: 'heather' }, watered: 0, radio: { on: false, f: 25 } },
  settings: { bright: 1.15, quality: 'auto', lightning: 'full', thunder: 'full', motion: '1', eye: '1.6', 'v-rain': 0.45, 'v-radio': 0.6, 'v-thunder': 0.1, 'v-house': 0.15, 'v-objects': 0.7, mono: false, captions: false, stay: false },
  tea: { mug: 0, where: 'hook', kind: '', milk: 0, level: 0, made: 0, sog: false, biscuit: '', bites: 0, wet: 0, can: false, cups: 0, usualMug: 0, usualKind: '', usualMilk: 0 },
  cat: { name: '', coat: 0, eyes: 0 },
  fish: ['', '', '', ''],
  grow: { started: false, basket: [], larder: [], vase: [], picked: 0 },
  craft: { left: false, at: 0, done: [] },
  gown: -1, planner: { names: [], days: [] }, // the gown being worn, and the family planner, which never goes in a parcel
  plants: [], items: [], parcels: { waiting: [], sent: [], opened: [], name: '' }, visit: null,
});
// Saved values win, but anything missing or of the wrong kind falls back to a fresh start's.
function over(base, got) {
  if (Array.isArray(base)) return Array.isArray(got) ? got : base;
  if (base && typeof base === 'object') { const o = { ...base }; if (got && typeof got === 'object' && !Array.isArray(got)) for (const k in base) if (k in got) o[k] = over(base[k], got[k]); return o; }
  return typeof got === typeof base ? got : base;
}
export let kept = true; // false when this browser will not store anything
export function load() { try { const t = localStorage.getItem(KEY); localStorage.setItem(KEY + '-test', '1'); localStorage.removeItem(KEY + '-test'); return over(fresh(), t ? JSON.parse(t) : null); } catch { kept = false; return fresh(); } }
let due; const write = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); kept = true; } catch { kept = false; } };
export function save(s) { clearTimeout(due); due = setTimeout(() => write(s), 250); }
export const saveNow = s => { clearTimeout(due); write(s); };
// A backup is a line of text: it can be pasted into a message or a note, which works on any host.
export const toCode = s => 'GREENHOUSE1.' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(s)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function fromCode(text) {
  const m = /GREENHOUSE1\.([\w-]+)/.exec(text.replace(/\s+/g, '')); if (!m) return null;
  try { const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); return o?.v === V ? over(fresh(), o) : null; } catch { return null; }
}
