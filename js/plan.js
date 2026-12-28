// The ground plan, in metres. The dome stands at the origin and its front door faces +z, down the lantern path.
// Angles run from +z towards +x: 0 is the front door, 90 degrees the growing wing, -90 the tea wing.
export const R = 6, BAYS = 16, STEP = Math.PI * 2 / BAYS, WALL = 3.4, RISE = 4.6, EYE = 1.35; // EYE: radius of the lantern room on top
export const WING = { x: 8.6, r: 2.7, wall: 2.9, rise: 2 }; // each wing is a smaller glass drum, joined by a short passage
export const PATH_END = 27;
export const pathX = z => z < 7 ? 0 : 1.7 * Math.sin((z - 7) * 0.15) * Math.min(1, (z - 7) / 5);
export const domeY = r => WALL + RISE * Math.sqrt(Math.max(0, 1 - (r / (R + 0.05)) ** 2));
export const at = (a, r, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r];

// The oak units: one run each side of the front door, following the wall round to the wings. Their fronts swell gently towards the middle.
export const UNIT = { from: 15.5, to: 75.5, back: 5.72, top: 0.645 };
export const unitFront = deg => 5.3 - 0.2 * Math.sin(Math.PI * Math.min(1, Math.max(0, (Math.abs(deg) - UNIT.from) / (UNIT.to - UNIT.from)))) ** 2;
export const inUnit = (x, z, pad = 0) => { const d = Math.abs(Math.atan2(x, z)) * 180 / Math.PI, m = pad * 11; return d > UNIT.from - m && d < UNIT.to + m && Math.hypot(x, z) > unitFront(d) - pad; };

// Round things to walk around: [x, z, radius]. Furniture and plants add themselves.
export const SOLIDS = [];
const BODY = 0.26;
// open: true, or { front, tea, grow } saying which doors can be walked through
const inWing = (x, z, pad) => Math.hypot(Math.abs(x) - WING.x, z) < WING.r - pad;
export function canStand(x, z, open) {
  const doorOpen = open === true || open.front;
  for (const s of SOLIDS) if ((x - s[0]) ** 2 + (z - s[1]) ** 2 < (s[2] + BODY) ** 2) return false;
  if (inUnit(x, z, BODY)) return false;
  if (Math.hypot(x, z) < R - 0.45 || inWing(x, z, 1.08)) return true; // the counters and beds keep her off the wings' walls
  const w = Math.abs(x); if (w > 5.3 && w < 7.4 && Math.abs(z) < 0.7) return open === true || (x < 0 ? open.tea : open.grow) || w < 5.62 || w > 6.2;
  if (z > 5.3 && z < 7.4 && Math.abs(x) < 0.72) return doorOpen || z < 5.62 || z > 6.2;
  return z >= 7.4 && z < PATH_END && Math.abs(x - pathX(z)) < 1.15;
}
export const isInside = (x, z) => Math.hypot(x, z) < R + 0.2 || inWing(x, z, 0) || (Math.abs(x) < 8 && Math.abs(z) < 1.2);
// How far outside the glass a point is, in metres: 0 or less is indoors
export const outBy = (x, z) => Math.min(Math.hypot(x, z) - 5.6, Math.hypot(Math.abs(x) - WING.x, z) - 2.3, Math.abs(x) < 8.6 ? Math.abs(z) - 0.9 : 9);

// The same building for the weather shaders: how high the roof is above any point, so nothing falls indoors.
export const ROOF_GLSL = `float roofAt(vec2 p){ float r=length(p),h=-50.; if(r<6.2) h=3.4+4.7*sqrt(max(0.,1.-r*r/38.5)); if(r<1.6) h=10.;
  float s=length(vec2(abs(p.x)-8.6,p.y)); if(s<2.85) h=max(h,2.9+2.1*sqrt(max(0.,1.-s*s/8.2))); if(abs(p.x)<7.&&abs(p.y)<1.3) h=max(h,3.1); return h; }`;
