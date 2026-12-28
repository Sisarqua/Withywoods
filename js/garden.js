// Outside: the woods, the ground, the lantern path and its borders. One tree shader handles all four seasons.
import * as T from 'three';
import { W, NOISE, OUT, FOG } from './weather.js';
import { rnd, span, pick, reseed } from './tex.js';
import { mergeAll, move, lathe, metres, slab } from './build.js';
import { fern, blades, sprigs, paddles, leafMat, boulder } from './plants.js';
import { pathX, PATH_END } from './plan.js';

// One picture holding four things: leaves, bare twigs, fir needles, and plain bark.
function atlas() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.clearRect(0, 0, 512, 512);
  const shade = v => `rgb(${v},${v},${v})`;
  for (let i = 0; i < 95; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 100, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, s = span(9, 17); g.save(); g.translate(x, y); g.rotate(rnd() * 6.28); g.fillStyle = shade(130 + rnd() * 125 | 0); g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.8, -s * 0.2, 0, s); g.quadraticCurveTo(-s * 0.8, -s * 0.2, 0, -s); g.fill(); g.restore(); }
  const twig = (x, y, a, l, w) => { if (l < 7) return; const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; if (X < 262 || X > 506 || Y < 4 || Y > 252) return; g.strokeStyle = shade(150 + rnd() * 60 | 0); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); twig(X, Y, a + span(-0.25, 0.25), l * 0.8, w * 0.8); if (rnd() < 0.85) twig(X, Y, a + pick([-1, 1]) * span(0.4, 0.9), l * 0.68, w * 0.65); };
  g.lineCap = 'round'; for (let i = 0; i < 5; i++) twig(384, 250, -1.57 + (i - 2) * 0.3, span(38, 50), 4.5);
  for (let i = 0; i < 520; i++) { const k = rnd(), x = 128 + (rnd() - 0.5) * 12, y = 268 + k * 236, l = 105 * Math.pow(k, 0.7) * span(0.35, 1) + 8, s = pick([-1, 1]); g.strokeStyle = shade(95 + rnd() * 140 | 0); g.lineWidth = span(1.8, 3.4); g.beginPath(); g.moveTo(x, y - l * 0.35); g.quadraticCurveTo(x + s * l * 0.5, y - l * 0.1, x + s * l, y + l * 0.12); g.stroke(); }
  g.fillStyle = '#aaa'; g.fillRect(256, 256, 256, 256); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${pick(['0,0,0', '255,255,255'])},${rnd() * 0.22})`; g.fillRect(256 + rnd() * 250, 256 + rnd() * 200, span(1, 4), span(8, 50)); }
  const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; // read as plain light and dark, so no colour space
}
const CELL = { leaf: [0, 0.5], twig: [0.5, 0.5], needle: [0, 0], bark: [0.5, 0] };

class Growth { // gathers triangles for one kind of tree
  constructor() { this.p = []; this.n = []; this.u = []; this.k = []; }
  tri(kind, id, ...v) { for (const [p, n, a, b] of v) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); const c = CELL[kind]; this.u.push(c[0] + (0.02 + a * 0.96) * 0.5, c[1] + (0.02 + b * 0.96) * 0.5); this.k.push({ leaf: 0, twig: 1, needle: 2, bark: 3 }[kind], id); } }
  limb(a, b, ra, rb, sides) { const d = b.clone().sub(a).normalize(), x = new T.Vector3(d.y, -d.x, 0.01).normalize(), y = new T.Vector3().crossVectors(d, x), id = rnd(), ring = (c, r, i) => { const t = i / sides * 6.283, n = x.clone().multiplyScalar(Math.cos(t)).addScaledVector(y, Math.sin(t)); return [c.clone().addScaledVector(n, r), n, i / sides, c === a ? 0 : 1]; }; for (let i = 0; i < sides; i++) { const A = ring(a, ra, i), B = ring(a, ra, i + 1), C = ring(b, rb, i), D = ring(b, rb, i + 1); this.tri('bark', id, A, B, D); this.tri('bark', id, A, D, C); } }
  card(kind, at, up, side, w, h, from, id = rnd()) { const s = side.clone().multiplyScalar(w / 2), u = up.clone().multiplyScalar(h), o = at.clone(); const pt = (i, j) => { const p = o.clone().addScaledVector(s, i).addScaledVector(u, j), n = from ? p.clone().sub(from).normalize() : new T.Vector3(0, 1, 0); return [p, n, (i + 1) / 2, j]; }; const A = pt(-1, 0), B = pt(1, 0), C = pt(1, 1), D = pt(-1, 1); this.tri(kind, id, A, B, C); this.tri(kind, id, A, C, D); }
  geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('kind', new T.Float32BufferAttribute(this.k, 2)); return g; }
}
const dir = () => new T.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
function broadleaf(depth, cards, spread) { // about 1 high; scaled up where it is planted
  const G = new Growth(), tips = [];
  const grow = (p, d, l, r, n) => { const e = p.clone().addScaledVector(d, l); G.limb(p, e, r, r * 0.68, n > 2 ? 6 : 3); if (n === 0) { tips.push([e, d]); return; } if (n < 3) tips.push([e, d]); const c = n === depth ? 4 : 2 + (rnd() < 0.55 ? 1 : 0), a0 = rnd() * 6.28; for (let i = 0; i < c; i++) { const a = a0 + i / c * 6.283 + span(-0.4, 0.4), t = span(0.3, 0.85) * spread, side = new T.Vector3(Math.cos(a), 0, Math.sin(a)), q = d.clone().multiplyScalar(Math.cos(t)).addScaledVector(side, Math.sin(t)); q.y += 0.12; grow(e, q.normalize(), l * span(0.6, 0.82), r * 0.62, n - 1); } };
  grow(new T.Vector3(0, -0.02, 0), new T.Vector3(span(-0.05, 0.05), 1, span(-0.05, 0.05)).normalize(), 0.3, 0.022, depth); const mid = new T.Vector3(0, 0.55, 0);
  for (const [e, d] of tips) { const s = dir().cross(d).normalize(); G.card('twig', e.clone().addScaledVector(d, -0.03), d, s, 0.2, 0.2, null); if (rnd() < 0.5) G.card('twig', e.clone().addScaledVector(d, -0.03), d, s.clone().cross(d), 0.18, 0.19, null); for (let i = 0; i < cards; i++) { const u = dir(), q = dir().cross(u).normalize(), z = span(0.15, 0.27); G.card('leaf', e.clone().addScaledVector(dir(), 0.07).addScaledVector(u, -z / 2), u, q, z, z, mid); } }
  return G.geo();
}
function firTree(tiers) {
  const G = new Growth(); G.limb(new T.Vector3(0, -0.02, 0), new T.Vector3(0, 0.98, 0), 0.016, 0.003, 5);
  for (let i = 0; i < tiers; i++) { const k = i / tiers, y = 0.13 + k * 0.83, n = Math.round(8 - k * 3), L = 0.26 * Math.pow(1 - k, 0.8) + 0.03; for (let j = 0; j < n; j++) { const a = j / n * 6.283 + i * 1.3 + span(-0.2, 0.2), l = L * span(0.75, 1.15), o = new T.Vector3(Math.cos(a), -0.32 + k * 0.5, Math.sin(a)).normalize(), side = new T.Vector3(-Math.sin(a), span(-0.25, 0.25), Math.cos(a)).normalize(), root = new T.Vector3(0, y, 0); G.card('needle', root.clone().addScaledVector(o, l), o.clone().negate(), side, l * 0.95, l, null); } }
  return G.geo();
}

export function buildGarden(scene, M, S, lite) {
  reseed(20261); const tex = atlas(), group = new T.Group(); scene.add(group);
  // ---------- Trees
  const treeMat = new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: { ...W, map: { value: tex } },
    vertexShader: `attribute vec2 kind; attribute float ir; uniform float time,wind; varying vec2 u,k; varying vec3 n,p; varying float r,hi; void main(){ u=uv; k=kind; r=ir; hi=position.y; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); float s=position.y*position.y*(.05+.4*wind); w.x+=sin(time*.8+w.z*.3+ir*20.)*s*.5+sin(time*2.7+w.x*1.7+w.y*2.)*.03*(1.+3.*wind)*step(kind.x,2.5); w.z+=cos(time*.6+w.x*.3+ir*9.)*s*.3; p=w.xyz; n=normalize(mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 leafA,leafB,leafC,amb,sunC,sunD; uniform float leaves,blossom,cover,glow; varying vec2 u,k; varying vec3 n,p; varying float r,hi; ${FOG}
      void main(){ vec4 t=texture2D(map,u); vec3 c; vec3 N=normalize(n);
        if(k.x<.5){ if(t.a<.45||k.y>leaves) discard; vec3 l=r<.33?leafA:r<.66?leafB:leafC; l=mix(l,leafB,fract(k.y*13.)*.4); float bl=step(r,.34)*blossom; l=mix(l,vec3(.93,.66,.74),bl*step(fract(k.y*7.7),.85)); c=l*(.35+.85*t.r)*(.55+.6*hi); }
        else if(k.x<1.5){ if(t.a<.4) discard; c=vec3(.16,.12,.09)*t.r*1.2; }
        else if(k.x<2.5){ if(t.a<.4) discard; c=mix(vec3(.045,.085,.05),vec3(.07,.12,.06),r)*(.4+1.1*t.r); }
        else c=mix(vec3(.13,.1,.08),vec3(.2,.18,.16),step(.8,r))*t.r*1.3;
        float up=k.x>1.5&&k.x<2.5?.85*t.r+.25:max(N.y,0.); c=mix(c,vec3(.8,.86,.93),smoothstep(1.05-cover*.75,1.25-cover*.6,up+.1*t.r)*cover);
        float d=distance(p,cameraPosition), h=length(p.xz)-6.; vec3 L=amb*(.75+.35*N.y)+sunC*(.35+.65*max(dot(N,sunD),0.)); L+=vec3(1.,.46,.14)*glow*.55*exp(-max(h,0.)*.24)*exp(-p.y*.12);
        gl_FragColor=vec4(fogged(c*L*1.7,d),1.);${OUT} }`,
  });
  const kinds = [broadleaf(4, 3, 1), broadleaf(4, 3, 0.75), broadleaf(3, 6, 1.15), firTree(15)], far = [broadleaf(3, 4, 0.95), firTree(9)], plots = [[], [], [], [], [], []];
  const clear = (x, z, m) => Math.hypot(x, z) < 11.5 + m || (Math.abs(z) < 5 && Math.abs(x) < 13 + m) || (z > 4 && Math.abs(x - pathX(Math.min(z, PATH_END))) < (z > PATH_END ? 0.5 : 3.2 + m));
  // Trees that frame the first view, then a wood that thickens as it goes back
  for (const [x, z, k, s] of [[-6.5, 16, 1, 9], [7.2, 14.5, 0, 9.5], [-10, 10.5, 3, 12], [11.5, 9, 2, 9], [-13, -6, 3, 14], [12.5, -9, 3, 15], [2, -14, 0, 12], [-6, -13.5, 1, 13], [6.8, 21, 2, 8], [-5.2, 23, 0, 9]]) plots[k].push([x, z, s]);
  let tries = 0; while (plots.slice(0, 4).flat().length < (lite ? 48 : 70) && tries++ < 3000) { const a = rnd() * 6.283, d = 13 + rnd() * 17, x = Math.sin(a) * d, z = Math.cos(a) * d; if (clear(x, z, 1) || plots.flat().some(q => Math.hypot(q[0] - x, q[1] - z) < 2.6)) continue; plots[pick([0, 0, 1, 1, 2, 3, 3])].push([x, z, span(8, 14)]); }
  for (let i = 0; i < (lite ? 230 : 380); i++) { const a = rnd() * 6.283, d = 30 + Math.pow(rnd(), 0.8) * 42, x = Math.sin(a) * d, z = Math.cos(a) * d; if (!clear(x, z, 1)) plots[rnd() < 0.62 ? 4 : 5].push([x, z, span(10, 18)]); }
  const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  [...kinds, ...far].forEach((g, i) => { const im = new T.InstancedMesh(g, treeMat, plots[i].length), ir = new Float32Array(plots[i].length); plots[i].forEach(([x, z, s], j) => { ir[j] = rnd(); im.setMatrixAt(j, m4.compose(new T.Vector3(x, 0, z), q.setFromAxisAngle(up, rnd() * 6.28), new T.Vector3(s, s * span(0.95, 1.15), s))); }); g.setAttribute('ir', new T.InstancedBufferAttribute(ir, 1)); im.frustumCulled = false; group.add(im); });

  // ---------- Ground, and a pale far line of trees where the wood runs out of sight
  const ground = new T.Mesh(new T.CircleGeometry(150, 48), new T.ShaderMaterial({ uniforms: { ...W },
    vertexShader: 'varying vec3 p; void main(){ vec4 w=modelMatrix*vec4(position,1.); p=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 p; uniform vec3 turf,amb,sunC,leafA,leafB; uniform float litter,cover,glow; ${NOISE}${FOG}
      void main(){ vec2 q=p.xz; float d=distance(p,cameraPosition), a=fb(q*.45), b=fb(q*3.1), f=d<18.?vn(q*vec2(38.,34.)):.5; vec3 c=turf*(.45+.6*a+.35*b)*(.6+.8*f); c=mix(c,vec3(.13,.1,.07),smoothstep(.5,.75,a)*.55);
        vec2 id=floor(q*7.), o=fract(q*7.)-.5; float h=h21(id); o=mat2(cos(h*6.),-sin(h*6.),sin(h*6.),cos(h*6.))*(o-(vec2(h21(id+3.),h21(id+5.))-.5)*.4); float lf=step(length(o*vec2(1.,1.9)),.34)*step(h,litter); c=mix(c,mix(leafA,leafB,h21(id+9.))*(.45+.6*h21(id+1.)),lf*smoothstep(26.,10.,d)); c=mix(c,mix(leafA,leafB,b)*.5,litter*.5*smoothstep(10.,26.,d));
        float sn=smoothstep(1.04-cover*1.12,1.24-cover*1.04,a*.6+b*.35+f*.08); c=mix(c,vec3(.78,.84,.92)*(.86+.14*b),sn*step(.02,cover));
        float r=max(length(q)-6.,0.); vec3 L=amb+sunC*.7+vec3(1.,.44,.12)*glow*1.1*exp(-r*.42); gl_FragColor=vec4(fogged(c*L*1.25,d),1.);${OUT} }` }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.06; group.add(ground);
  const back = new T.Mesh(new T.CylinderGeometry(78, 78, 34, 64, 1, true).translate(0, 15, 0), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, uniforms: { ...W },
    vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; uniform vec3 leafB,amb; ${NOISE}${FOG} void main(){ float a=atan(p.x,p.z)*30.; float t=9.+8.*vn(vec2(a*.35,1.))+5.*pow(abs(fract(a*.9)-.5)*2.,1.)*vn(vec2(floor(a*.9),4.))+2.5*vn(vec2(a*4.,p.y*.5)); float k=smoothstep(t+.6,t-.8,p.y); gl_FragColor=vec4(fogged(leafB*amb*.22,46.),k*.85);${OUT} }` })); back.renderOrder = -8; group.add(back);

  // ---------- Path of flagstones
  { const n = 150, g = new T.PlaneGeometry(1, 1, 6, n), p = g.attributes.position, uv = g.attributes.uv; for (let j = 0; j <= n; j++) for (let i = 0; i <= 6; i++) { const k = j * 7 + i, z = 7 + (PATH_END + 12 - 7) * j / n, edge = i === 0 || i === 6 ? 0.09 * Math.sin(z * 2.3 + i) + 0.05 * Math.sin(z * 5.9 + i * 2) : 0, u = (i / 6 - 0.5) * 2.5; p.setXYZ(k, pathX(Math.min(z, PATH_END + 4)) + u + Math.sign(u) * edge, i % 6 ? 0.012 : -0.07, z); uv.setXY(k, u / 2.8 + 0.5, z / 2.8); } g.computeVertexNormals(); { const N = g.attributes.normal; if (N.getY(10) < 0) { for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0); g.setIndex([...g.index.array].reverse()); } }
    M.flags.onBeforeCompile = s => { Object.assign(s.uniforms, { cover: W.cover, rain: W.rain, litter: W.litter, leafA: W.leafA, leafB: W.leafB }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float cover,rain,litter; uniform vec3 leafA,leafB; ${NOISE}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float open1=smoothstep(7.1,7.5,vW.z), pud=smoothstep(.45,.7,fb(vW.xz*.9))*open1; roughnessFactor=mix(roughnessFactor,mix(.42,.1,pud),smoothstep(0.,.3,rain)*open1); diffuseColor.rgb*=1.-.35*smoothstep(0.,.3,rain)*open1;
        vec2 id=floor(vW.xz*7.), o=fract(vW.xz*7.)-.5; float h=h21(id); o=mat2(cos(h*6.),-sin(h*6.),sin(h*6.),cos(h*6.))*o; float lf=step(length(o*vec2(1.,1.9)),.34)*step(h,litter*.35)*open1; diffuseColor.rgb=mix(diffuseColor.rgb,mix(leafA,leafB,h21(id+9.))*.7,lf);
        float sn=smoothstep(1.02-cover*1.12,1.16-cover*1.02,fb(vW.xz*1.7)*.7+.3*smoothstep(.3,1.2,abs(vW.x-${'1.7*sin((vW.z-7.)*.15)*min(1.,(vW.z-7.)/5.)'})))*open1*step(.02,cover); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.81,.9),sn); roughnessFactor=mix(roughnessFactor,.9,sn);`); };
    const m = new T.Mesh(g, M.flags); m.receiveShadow = true; group.add(m); }

  // ---------- Lanterns down both sides, and one each side of the door
  const spots = []; for (let z = 8.6, i = 0; z < PATH_END; z += 1.75 + (i % 3) * 0.25, i++) { const s = i % 2 ? 1 : -1; spots.push([pathX(z) + s * (1.62 + 0.18 * Math.sin(i * 7)), 0, z, 1 + 0.12 * Math.sin(i * 3)]); } spots.push([-1.45, 0, 7, 1.35], [1.45, 0, 7, 1.35]);
  const frame = [slab(-0.13, 0, -0.13, 0.13, 0.04, 0.13), slab(-0.12, 0.38, -0.12, 0.12, 0.41, 0.12), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => slab(a * 0.1 - 0.012, 0.04, b * 0.1 - 0.012, a * 0.1 + 0.012, 0.38, b * 0.1 + 0.012)), move(new T.ConeGeometry(0.17, 0.13, 4), 0, 0.475, 0, 0, Math.PI / 4), move(new T.TorusGeometry(0.045, 0.008, 5, 14), 0, 0.57, 0), slab(-0.16, -0.12, -0.16, 0.16, 0, 0.16)].map(g => metres(g, 1.2));
  const put = (geo, mat) => { const im = new T.InstancedMesh(geo, mat, spots.length); spots.forEach(([x, y, z, s], i) => im.setMatrixAt(i, m4.compose(new T.Vector3(x, y + 0.05, z), q.setFromAxisAngle(up, i), new T.Vector3(s, s, s)))); im.frustumCulled = false; group.add(im); return im; };
  put(mergeAll(frame), M.iron); const lampMat = new T.MeshBasicMaterial({ toneMapped: false, fog: false }); put(slab(-0.092, 0.05, -0.092, 0.092, 0.37, 0.092), lampMat);
  const haloMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { ...W, on: { value: 1 } }, vertexShader: 'attribute vec4 seed; varying vec2 u; varying float d,s; uniform float time,motion; void main(){ u=uv*2.-1.; vec4 c=viewMatrix*vec4(seed.xyz,1.); d=-c.z; s=.9+.1*sin(time*5.*motion+seed.x*30.)*sin(time*3.3*motion+seed.z*9.); float pull=1.-min(.18,.7/d); c.xyz*=pull; c.xy+=position.xy*seed.w*pull; gl_Position=projectionMatrix*c; }', fragmentShader: `varying vec2 u; varying float d,s; uniform float fogD,on; void main(){ float r=length(u), a=max(0.,1.-r); a=a*a*a*.8+pow(a,1.6)*.12; gl_FragColor=vec4(vec3(1.,.4,.08)*a*s*on*exp(-fogD*d*.5),1.);${OUT} }` });
  const hg = new T.InstancedBufferGeometry(), pl = new T.PlaneGeometry(1, 1); hg.index = pl.index; hg.setAttribute('position', pl.attributes.position); hg.setAttribute('uv', pl.attributes.uv); hg.setAttribute('seed', new T.InstancedBufferAttribute(new Float32Array(spots.flatMap(([x, y, z, s]) => [x, y + 0.26 * s, z, 1.5 * s])), 4)); hg.instanceCount = spots.length; const halos = new T.Mesh(hg, haloMat); halos.frustumCulled = false; halos.renderOrder = 7; group.add(halos);
  // The pools of light they throw on the ground
  const pg = new T.PlaneGeometry(2.6, 2.6); pg.rotateX(-Math.PI / 2); const pools = new T.InstancedMesh(pg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: haloMat.uniforms, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform float on; void main(){ float a=max(0.,1.-length(u)); gl_FragColor=vec4(vec3(1.,.42,.1)*a*a*.11*on,1.);${OUT} }` }), spots.length); spots.forEach(([x, , z], i) => pools.setMatrixAt(i, m4.makeTranslation(x, 0.03, z))); pools.frustumCulled = false; pools.renderOrder = 2; group.add(pools);

  // ---------- Borders: ferns, hostas, heather and grasses, thickest by the path and around the walls
  const bed = leafMat(0xffffff, { out: true, roughness: 0.7, envMapIntensity: 0.5 }), heath = leafMat(0xffffff, { out: true, roughness: 0.8, envMapIntensity: 0.5 });
  const shapes = [[fern({ fronds: 12, pairs: 9, len: 0.7 }), bed], [paddles({ n: 16, len: 0.34, wide: 0.12, stalk: 0.16, lift: 1, bend: 1.4, tint: [0.36, 0.55, 0.3] }), bed], [blades({ n: 34, h: 0.75, spread: 0.12, w: 0.014 }), bed], [sprigs({ n: 34, h: 0.42, spread: 0.16, leaf: 0.05, rows: 8, flare: 0.8, tint: [0.2, 0.34, 0.14], top: [0.62, 0.3, 0.5] }), heath], [sprigs({ n: 46, h: 0.85, spread: 0.34, leaf: 0.11, rows: 7, flare: 0.5, tint: [0.2, 0.36, 0.14] }), bed]], lists = shapes.map(() => []);
  const sow = (x, z, k, s) => lists[k].push([x, z, s * span(0.8, 1.2)]);
  for (let i = 0; i < (lite ? 240 : 360); i++) { const z = span(7.4, PATH_END + 3), s = pick([-1, 1]), o = 1.85 + Math.pow(rnd(), 1.6) * 3.4; sow(pathX(z) + s * o, z, pick(o < 2.5 ? [1, 3, 0, 2, 3, 1] : [0, 4, 4, 2, 0]), o < 2.5 ? 0.85 : 1.3); }
  for (let i = 0; i < (lite ? 120 : 190); i++) { const a = span(0.32, 5.96), r = span(6.7, 8.6), x = Math.sin(a) * r, z = Math.cos(a) * r; if (Math.abs(z) < 3.1 && Math.abs(x) < 11.6) continue; sow(x, z, pick([0, 4, 0, 1, 3, 4, 2]), span(0.9, 1.4)); }
  for (let i = 0; i < 46; i++) { const a = rnd() * 6.283, s = pick([-1, 1]), x = s * 8.6 + Math.sin(a) * 3.3, z = Math.cos(a) * 3.3; if (Math.hypot(x, z) > 6.8) sow(x, z, pick([0, 4, 3, 1]), 1.1); }
  shapes.forEach(([g, mat], i) => { const im = new T.InstancedMesh(g, mat, lists[i].length); lists[i].forEach(([x, z, s], j) => { im.setMatrixAt(j, m4.compose(new T.Vector3(x, -0.05, z), q.setFromAxisAngle(up, rnd() * 6.28), new T.Vector3(s, s, s))); const g2 = span(0.55, 1.1); im.setColorAt(j, new T.Color(g2, g2, g2)); }); im.frustumCulled = false; im.receiveShadow = false; group.add(im); });
  const rocks = []; for (let i = 0; i < 40; i++) { const z = span(8, PATH_END), s = pick([-1, 1]), r = span(0.07, 0.2); rocks.push(metres(move(boulder(r, 0.6), pathX(z) + s * span(1.45, 1.8), r * 0.15, z), 1)); } const rk = new T.Mesh(mergeAll(rocks), M.stone); group.add(rk);

  return { group, bed, heath, lamps(on, k) { haloMat.uniforms.on.value = on * k; lampMat.color.setRGB(on * k + 0.03, 0.36 * on * k + 0.028, 0.06 * on * k + 0.024); } };
}
