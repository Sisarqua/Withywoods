// Sky, light, falling rain and snow, drifting leaves, and what water does on glass.
import * as T from 'three';
import { ROOF_GLSL } from './plan.js';

const C = h => new T.Color(h);
// Shared by every weather shader. The climate below moves these; nothing else does.
export const W = {
  time: { value: 0 }, rain: { value: 0.5 }, snow: { value: 0 }, cover: { value: 0 }, gloom: { value: 0.4 }, wind: { value: 0.3 }, flash: { value: 0 }, mist: { value: 0.3 }, stars: { value: 0 },
  zenith: { value: C(0) }, horizon: { value: C(0) }, cloud: { value: C(0) }, amb: { value: C(0) }, sunC: { value: C(0) }, sunD: { value: new T.Vector3(0.3, 0.6, 0.7).normalize() },
  fogD: { value: 0.02 }, glow: { value: 1 }, leafA: { value: C(0) }, leafB: { value: C(0) }, leafC: { value: C(0) }, leaves: { value: 1 }, blossom: { value: 0 }, turf: { value: C(0) }, litter: { value: 0 }, fall: { value: 0 }, fallC: { value: C(0) },
  motion: { value: 1 },
};
export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}`;
export const OUT = `
        #include <tonemapping_fragment>
        #include <colorspace_fragment>`;
export const FOG = 'uniform vec3 horizon; uniform float fogD,flash; vec3 fogged(vec3 c,float d){ float f=1.-exp(-fogD*fogD*d*d); return mix(c,horizon*.95+flash*.05,f); }';

// ---------- What each choice means
export const WEATHER = {
  clear: { name: 'Dry and clear', note: 'suspicious', rain: 0, snow: 0, gloom: 0, wind: 0.1, fog: 0.011, mist: 0.05, says: 'quiet outside' },
  mist: { name: 'Mist', note: 'the woods go soft', rain: 0, snow: 0, gloom: 0.45, wind: 0.05, fog: 0.034, mist: 0.3, says: 'mist, very quiet' },
  smirr: { name: 'Smirr', note: 'fine drizzle', rain: 0.14, snow: 0, gloom: 0.35, wind: 0.12, fog: 0.022, mist: 0.35, says: 'fine rain, very quiet' },
  steady: { name: 'Steady rain', note: 'the good stuff', rain: 0.52, snow: 0, gloom: 0.6, wind: 0.3, fog: 0.025, mist: 0.4, says: 'steady rain on glass' },
  stoating: { name: 'Stoating', note: 'full Scottish biblical', rain: 1, snow: 0, gloom: 0.75, wind: 0.5, fog: 0.028, mist: 0.5, says: 'heavy rain, loud on the glass' },
  storm: { name: 'Storm', note: 'thunder about', rain: 0.85, snow: 0, gloom: 1, wind: 0.9, fog: 0.022, mist: 0.4, says: 'heavy rain and wind' },
  snow: { name: 'Snow', note: 'any month you like', rain: 0, snow: 1, gloom: 0.4, wind: 0.14, fog: 0.028, mist: 0.6, says: 'snow, everything hushed' },
};
const WANDER = { clear: ['mist', 'smirr'], mist: ['smirr', 'clear', 'steady'], smirr: ['steady', 'mist', 'clear'], steady: ['smirr', 'stoating', 'storm'], stoating: ['steady', 'storm'], storm: ['stoating', 'steady'], snow: ['mist', 'snow', 'clear'] };
export const SEASONS = {
  spring: { name: 'Spring', note: 'blossom', leaf: [0x9dbb52, 0x7da345, 0xc3cf7c], leaves: 0.8, blossom: 1, turf: 0x5d7a35, litter: 0.05, cover: 0, fall: 0.35, fallC: 0xf6cdd6, bed: 0xe4f0b8, trail: 0xa88fe0, rose: 0xf3d9d6 },
  summer: { name: 'Summer', note: 'heavy green', leaf: [0x476f2c, 0x5c8436, 0x365c2a], leaves: 1, blossom: 0, turf: 0x4c6c2c, litter: 0, cover: 0, fall: 0, fallC: 0x88aa55, bed: 0xc9dc9a, trail: 0xf2ece0, rose: 0xf0b9a8 },
  autumn: { name: 'Autumn', note: 'copper', leaf: [0xb4551c, 0xcf8f2b, 0x83341a], leaves: 0.74, blossom: 0, turf: 0x5f5a2d, litter: 0.75, cover: 0, fall: 0.6, fallC: 0xd07a28, bed: 0xd9ab63, trail: 0xecc0b2, rose: 0xe9c08a },
  winter: { name: 'Winter', note: 'bare and hushed', leaf: [0x6e5138, 0x7a5a38, 0x574233], leaves: 0.05, blossom: 0, turf: 0x53573a, litter: 0.35, cover: 0.45, fall: 0, fallC: 0x775533, bed: 0xa9a888, trail: 0xf4f2ff, rose: 0xf5efe4 },
};
export const seasonNow = (d = new Date()) => ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][d.getMonth()];
// zenith, horizon, cloud, then the same three under heavy cloud; ambient strength, sun colour and strength, stars, lamp glow
const LIGHT = {
  day: [0x4f86c6, 0xbfd6e4, 0xf4f6f6, 0x7f8d99, 0xa9b4ba, 0xc3cacc, 2.6, 0xfff0d2, 3.2, 0, 0.25],
  dusk: [0x46588a, 0xc9a19a, 0xe6b9a4, 0x4d5468, 0x86879a, 0x8d8d9f, 1.5, 0xffb98a, 1.1, 0.1, 1],
  night: [0x13203c, 0x30425f, 0x3d4e6c, 0x161f2f, 0x2a3646, 0x323f51, 0.95, 0x9db8e8, 0.5, 1, 1.15],
};
export const LIGHTS = { clock: { name: 'Real time', note: 'as it is outside' }, day: { name: 'Daylight', note: 'middle of the day' }, dusk: { name: 'Dusk', note: 'lamps lit' }, night: { name: 'Night', note: 'dark, and warm inside' } };
// Rough Scottish sunrise and sunset, so real time means winter dusk at half past three.
function clockMix(d = new Date()) {
  const day = (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5, k = Math.cos((day - 172) / 365 * 6.283), h = d.getHours() + d.getMinutes() / 60, up = 6.5 - 2 * k, down = 18.8 + 3.2 * k; // clock hours, summer time folded in
  const near = Math.min(Math.abs(h - up), Math.abs(h - down)), light = h > up && h < down; return near < 0.75 ? { dusk: 1 } : near < 1.5 ? { dusk: 1 - (near - 0.75) / 0.75, [light ? 'day' : 'night']: (near - 0.75) / 0.75 } : { [light ? 'day' : 'night']: 1 };
}
const mixes = L => { const m = L === 'clock' ? clockMix() : { [L]: 1 }, o = [...Array(11)].map((_, i) => i < 6 || i === 7 ? C(0) : 0); for (const k in m) LIGHT[k].forEach((v, i) => { if (typeof o[i] === 'number') o[i] += v * m[k]; else o[i].add(C(v).multiplyScalar(m[k])); }); return o; };

export function makeClimate(world, on) {
  const now = { rain: 0, snow: 0, gloom: 0, wind: 0, fog: 0.02, mist: 0, leaves: 1, blossom: 0, litter: 0, cover: 0, fall: 0 }, cur = mixes('dusk'), tint = {}; let first = true, turn = 600, strike = 12, grumble = 30, flash = { t: 99, k: 0 }, sun = 1;
  const season = () => world.season === 'auto' ? seasonNow() : world.season;
  const api = {
    now, season, tint, get sun() { return sun; }, amb: 1, glow: 1,
    set(k) { world.weather = k; turn = 60 * (8 + Math.random() * 12); on.say(WEATHER[k].says); },
    jump() { first = true; },
    update(dt, live) {
      const w = WEATHER[world.weather], s = SEASONS[season()], e = first ? 1 : Math.min(1, dt * 0.5), slow = first ? 1 : Math.min(1, dt * 0.35), ease = (k, v, q = e) => { now[k] += (v - now[k]) * q; };
      for (const k of ['rain', 'snow', 'gloom', 'wind', 'mist']) ease(k, w[k]); ease('fog', w.fog); for (const k of ['leaves', 'blossom', 'litter', 'fall']) ease(k, s[k], slow);
      { const lie = w.snow ? 1 : w.rain ? s.cover * (0.6 - 0.4 * w.rain) : s.cover; now.cover = first ? lie : now.cover < lie ? now.cover + (lie - now.cover) * Math.min(1, dt * 0.12) : Math.max(lie, now.cover - dt * (0.1 + 0.08 * now.rain)); } // builds slowly, melts right away to nothing in under ten seconds ease('mist', w.mist + s.cover * 0.35);
      if (world.wander && live) { turn -= dt; if (turn < 0) { let next = WANDER[world.weather]; if (season() === 'winter') next = [...next, 'snow']; api.set(next[Math.random() * next.length | 0]); on.changed(); } }
      const L = mixes(world.light); L.forEach((v, i) => { if (typeof v === 'number') cur[i] += (v - cur[i]) * e; else cur[i].lerp(v, e); });
      const g = Math.min(1, now.gloom * 1.05); W.zenith.value.copy(cur[0]).lerp(cur[3], g); W.horizon.value.copy(cur[1]).lerp(cur[4], g).multiplyScalar(1 - g * 0.16); W.cloud.value.copy(cur[2]).lerp(cur[5], g);
      const mode = on.lightning(), soft = mode !== 'full', up = soft ? 0.7 : 0.25, down = soft ? 2.4 : 1.4; flash.t += dt; const q = flash.t < up ? flash.t / up : Math.max(0, 1 - (flash.t - up) / down); W.flash.value = mode === 'off' ? 0 : q * q * (3 - 2 * q) * flash.k * (soft ? 0.5 : 1);
      if (live && world.weather === 'storm') { strike -= dt; if (strike < 0) { strike = 22 + Math.random() * 40; flash = { t: 0, k: 0.6 + Math.random() * 0.4 }; on.thunder(3 + Math.random() * 8, 1.35); } }
      else if (live && w.rain > 0.4) { grumble -= dt; if (grumble < 0) { grumble = (world.weather === 'stoating' ? 60 : 120) * (0.7 + Math.random() * 0.9); on.thunder(0, 0.7); } }
      const f = W.flash.value; W.rain.value = now.rain; W.snow.value = now.snow; W.cover.value = now.cover; W.gloom.value = now.gloom; W.wind.value = now.wind; W.mist.value = now.mist; W.fogD.value = now.fog; W.stars.value = cur[9] * Math.max(0, 1 - now.gloom * 2);
      api.amb = cur[6] * (1 - g * 0.22) + f; W.amb.value.copy(W.horizon.value).lerp(W.zenith.value, 0.35).multiplyScalar(api.amb * 0.55 + now.cover * 0.1); sun = cur[8] * (1 - g * 0.85); W.sunC.value.copy(cur[7]).multiplyScalar(sun * 0.5); W.glow.value = cur[10] * (0.75 + g * 0.35); api.glow = W.glow.value;
      ['leafA', 'leafB', 'leafC'].forEach((k, i) => W[k].value.lerp(C(s.leaf[i]), slow)); W.turf.value.lerp(C(s.turf), slow); W.fallC.value.lerp(C(s.fallC), slow); for (const k of ['bed', 'trail', 'rose']) (tint[k] ??= C(s[k])).lerp(C(s[k]), slow);
      W.leaves.value = now.leaves; W.blossom.value = now.blossom; W.litter.value = now.litter; W.fall.value = now.fall * (0.4 + now.wind); first = false;
    },
  };
  return api;
}

export function makeSky() {
  const mat = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: { ...W },
    vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 d; uniform float time,gloom,flash,stars,fogD; uniform vec3 zenith,horizon,cloud,sunC,sunD; ${NOISE}
      void main(){ vec3 r=normalize(d); float up=max(r.y,0.02);
        vec2 p=r.xz/(up+.22)*1.5+vec2(time*.010,time*.004);
        float a=fb(p*vec2(.7,1.3)), b=fb(p*vec2(1.7,2.8)+a*1.7+4.), c=smoothstep(.62-gloom*.55,.95-gloom*.4,a*.55+b*.55);
        vec3 col=mix(horizon,zenith,smoothstep(0.,.6,up));
        if(stars>.01){ vec3 q=r*70.; vec2 s=vec2(atan(q.x,q.z)*34.*(1.-r.y*.6),r.y*52.); vec2 i=floor(s),f=fract(s)-.5; float h=h21(i); col+=smoothstep(.075,.0,length(f-(vec2(h21(i+3.),h21(i+7.))-.5)*.6))*step(.93,h)*stars*(1.-c)*smoothstep(.05,.3,r.y)*(.5+.5*sin(time*(1.+h*2.)+h*90.))*.9; }
        col=mix(col,cloud*(.72+.45*b)*(1.-gloom*.18),c*smoothstep(.0,.22,r.y)*.85);
        col+=sunC*pow(max(dot(r,sunD),0.),14.)*.16*(1.-gloom*.8);
        col=mix(col,horizon,smoothstep(.16+fogD*14.,-.01,r.y));
        float bolt=smoothstep(-.1,.95,dot(r,normalize(vec3(-.45,.2,.8)))); col+=vec3(.55,.6,.78)*flash*bolt*bolt*(.45+c*.7);
        gl_FragColor=vec4(col,1.);${OUT} }`,
  });
  const m = new T.Mesh(new T.SphereGeometry(1, 40, 24), mat); m.frustumCulled = false; m.renderOrder = -10; return m;
}

const quads = (count, seeds) => {
  const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  g.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 4)); g.instanceCount = count; return g;
};
const random4 = n => { const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); return s; };
const loose = (geo, mat, order) => { const m = new T.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; return m; };

// Falling rain: thin streaks in a box that travels with the camera, hidden under any roof.
export function makeRain(count) {
  const m = loose(quads(count, random4(count)), new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...W, size: { value: new T.Vector3(30, 16, 30) } },
    vertexShader: `attribute vec4 seed; uniform float time,rain,wind; uniform vec3 size; varying float a; varying vec2 u; ${ROOF_GLSL}
      void main(){ u=uv; float sp=mix(3.2,9.,smoothstep(.1,.8,rain))*(.8+.4*seed.w); vec3 v=vec3(-wind*2.2,-sp,-wind*1.1);
        vec3 p=seed.xyz*size+v*time; vec3 c=cameraPosition-size*.5; p=mod(p-c,size)+c;
        float len=mix(.07,.5,smoothstep(.05,1.,rain))*(.7+.6*seed.w); vec3 dir=normalize(v), side=normalize(cross(dir,cameraPosition-p)); float dist=distance(p,cameraPosition);
        float w=.003+dist*.0008; a=step(roofAt(p.xz),p.y-.1)*step(0.,p.y)*step(seed.w,.2+rain*.9)*step(.01,rain)*smoothstep(15.,9.,dist)*smoothstep(.7,1.8,dist)*mix(.26,.5,rain);
        gl_Position=projectionMatrix*viewMatrix*vec4(p+side*position.x*w+dir*position.y*len,1.); if(a<=0.) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `uniform vec3 horizon,cloud; uniform float flash; varying float a; varying vec2 u; void main(){ gl_FragColor=vec4(horizon*1.2+cloud*.4+flash*.3,a*(1.-abs(u.y*2.-1.)));${OUT} }`,
  }), 5); m.onBeforeRender = () => {}; return m;
}
// Snow, and in their seasons blossom petals and autumn leaves: slow things that wander as they fall.
export function makeFlurry(count) {
  return loose(quads(count, random4(count)), new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { ...W, size: { value: new T.Vector3(30, 14, 30) } },
    vertexShader: `attribute vec4 seed; uniform float time,snow,fall,wind; uniform vec3 size; varying float a,leaf; varying vec2 u; ${ROOF_GLSL}
      void main(){ u=uv; leaf=step(.8,fract(seed.w*7.31)); float sp=mix(.55+.5*seed.w,.7+.5*seed.w,leaf); vec3 q=seed.xyz*size+vec3(-wind*1.6,-sp,-wind*.8)*time;
        q.xz+=vec2(sin(time*.7+seed.w*40.),cos(time*.6+seed.x*40.))*mix(.25,.55,leaf); vec3 c=cameraPosition-size*.5; vec3 p=mod(q-c,size)+c; float dist=distance(p,cameraPosition);
        float amt=mix(snow,fall*.8,leaf); a=step(roofAt(p.xz),p.y-.12)*step(0.,p.y)*step(fract(seed.w*3.17),amt)*step(.01,amt)*smoothstep(15.,8.,dist)*smoothstep(.5,1.4,dist)*mix(.85,1.,leaf);
        float s=mix(.022+.03*seed.w,.075,leaf), r=time*(1.+seed.x*2.)+seed.y*6.; vec2 o=position.xy*s; o*=mix(1.,.35+.65*abs(cos(r*1.3)),leaf); o=mat2(cos(r),-sin(r),sin(r),cos(r))*o;
        vec4 mv=viewMatrix*vec4(p,1.); mv.xy+=o; gl_Position=projectionMatrix*mv; if(a<=0.) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `uniform vec3 horizon,fallC,amb; varying float a,leaf; varying vec2 u; void main(){ vec2 q=u*2.-1.; float d=length(q); float s=mix(smoothstep(1.,.2,d),step(abs(q.y),(1.-q.x*q.x)*.62),leaf); vec3 c=mix(horizon*.8+vec3(.35)*(horizon+.15),fallC*(amb*1.4+.12),leaf); gl_FragColor=vec4(c,a*s);${OUT} }`,
  }), 5);
}
// Drips that let go of an edge. starts: [x, y, z, how far they fall]
export function makeDrips(starts) {
  const g = quads(starts.length, new Float32Array(starts.flat())); g.setAttribute('ph', new T.InstancedBufferAttribute(new Float32Array(starts.map(() => Math.random())), 1));
  return loose(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...W },
    vertexShader: `attribute vec4 seed; attribute float ph; uniform float time,rain; varying float a; varying vec2 u;
      void main(){ u=uv; float per=mix(3.4,.8,rain)*(.6+ph*.8), t=mod(time+ph*17.,per), f=max(0.,t-per*.35), d=4.9*f*f; vec3 p=seed.xyz-vec3(0.,d,0.); a=d<seed.w?smoothstep(.0,.2,rain)*mix(.45,.75,rain):0.;
        vec3 side=normalize(cross(vec3(0,1,0),cameraPosition-p)); gl_Position=projectionMatrix*viewMatrix*vec4(p+side*position.x*.007+vec3(0,1,0)*position.y*(.016+min(f,.5)*.22),1.); if(a<=0.) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `uniform vec3 horizon,cloud; varying float a; varying vec2 u; void main(){ gl_FragColor=vec4(horizon*1.4+cloud*.6,a*(1.-abs(u.x*2.-1.)*.6));${OUT} }`,
  }), 6);
}

// Glass. uv is in metres with +v uphill, so water always runs the right way down. slope: 1 for a wall, less overhead.
export function glassMaterial(slope = 1) {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { ...W, slope: { value: slope } },
    vertexShader: 'varying vec2 u; varying vec3 p,n; void main(){ u=uv; vec4 w=modelMatrix*vec4(position,1.); p=w.xyz; n=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec2 u; varying vec3 p,n; uniform float time,rain,snow,cover,flash,slope,glow,mist; uniform vec3 horizon,zenith,cloud,amb; ${NOISE}
      // Running drops: x,y = how the surface tilts, z = how wet
      vec3 run(vec2 q,float amt,float sc){ q*=sc; float col=floor(q.x); q.y+=h21(vec2(col,3.))*9.; q.y+=time*(.12+.5*h21(vec2(col,9.)))*slope*(.4+rain);
        vec2 id=vec2(col,floor(q.y*.32)), f=vec2(fract(q.x),fract(q.y*.32)); float r=h21(id+.5); if(r>amt) return vec3(0.); float x=.5+(h21(id)-.5)*.5+sin(q.y*2.6+r*30.)*.07, dx=f.x-x;
        float head=smoothstep(.11,.03,length(vec2(dx,(f.y-.12)*3.2))), tail=smoothstep(.055*(1.2-f.y),.0,abs(dx))*step(.12,f.y)*(1.-f.y)*(.35+.65*step(.45,vn(vec2(dx*4.,q.y*9.)))); float w=max(head,tail*.75); return vec3(dx*w*9.,(f.y-.12)*head*8.,w); }
      vec3 bead(vec2 q,float amt,float sc){ q*=sc; vec2 id=floor(q),f=fract(q)-.5; float r=h21(id); if(r>amt) return vec3(0.); vec2 o=(vec2(h21(id+3.),h21(id+7.))-.5)*.6; float life=fract(time*(.02+.05*rain)+r*9.), rad=(.06+.2*h21(id+11.))*smoothstep(0.,.2,life)*smoothstep(1.,.8,life); vec2 d=f-o; float w=smoothstep(rad,rad*.45,length(d)); return vec3(d/max(rad,.01)*w,w); }
      void main(){ vec3 v=normalize(cameraPosition-p), nn=normalize(n); bool flip=dot(nn,v)<0.; if(flip) nn=-nn; float dist=distance(cameraPosition,p), near=1./(1.+max(0.,dist-2.5)*.1), wet=smoothstep(0.,.12,rain);
        float over=step(slope,.8); vec3 a=vec3(0.);
        if(wet>.01&&dist<16.){ a=run(u,.25+rain*.6,7.)+run(u+vec2(4.3,1.7),rain*.75,12.)*.8+(bead(u,.25+rain*.55,16.)*.9+bead(u+3.1,.3+rain*.5,34.)*.6)*(1.-over*.7);
          float riv=smoothstep(.62-rain*.14,.9,vn(vec2(u.x*13.+sin(u.y*2.+vn(u*2.)*4.)*.5,u.y*.9+time*(.5+rain)*.7)))*(.35+.65*vn(vec2(u.x*40.,u.y*5.+time*3.)))*over; a.z+=riv*(.25+.6*rain);
          // threads of water wide enough to see from the chairs
          float th=vn(vec2(u.x*17.+sin(u.y*1.7+floor(u.x*3.))*.35,u.y*.8+time*.35*(.5+rain))), pulse=vn(vec2(floor(u.x*17.)*3.1,u.y*2.6+time*(1.1+rain))); a.z+=smoothstep(.76-.16*rain,.93,th)*(.25+.75*pulse)*(.3+.5*rain)*(1.-over*.5); a*=wet; }
        float w=clamp(a.z,0.,1.), fr=pow(1.-max(dot(nn,v),0.),4.), away=step(6.3,length(cameraPosition.xz))*step(2.75,length(vec2(abs(cameraPosition.x)-8.6,cameraPosition.z)))*(1.-step(abs(cameraPosition.x),7.4)*step(abs(cameraPosition.z),1.2)); // 0 from anywhere under the glass, wings and passages too
        vec3 sky=mix(horizon,zenith,.35); float lit=clamp(.45-a.y*.55+a.x*.2,0.,1.);
        // Breath on cold panes: gathers low and at the edges, and running drops wipe it clear
        float fogp=mist*smoothstep(.2,.85,fb(u*vec2(1.3,1.1)+3.)*.75+.35*(1.-over)*smoothstep(1.6,.2,u.y))*(1.-w)*mix(1.,.5,over);
        vec3 col=sky*(.75+fr)+cloud*w*lit*1.9+flash*.12; float al=.05+fr*.34+rain*rain*.09+w*(.3+.5*lit)*max(near,.62);
        col=mix(col,sky*.8+vec3(.05),fogp/(fogp+al+.01)); al+=fogp*.34;
        // Snow lies where the glass is flattest, thickest along the bars, with a ragged edge
        float lie=smoothstep(.12,.75,abs(nn.y)), sn=smoothstep(.0,.24,cover*1.25*lie+(fb(u*vec2(2.2,1.3))-.55)*.45-.12*(1.-cover)); vec3 snc=(amb*1.25+horizon*.3)*(flip?.55:1.); col=mix(col,snc,sn); al=mix(al,.93,sn*step(.1,lie)*smoothstep(.02,.12,cover));
        // Lamplight seen from the path
        float win=.55+.45*vn(p.xy*1.1+p.z), low=smoothstep(8.6,1.5,p.y); col=mix(col,vec3(1.,.34,.06)*(.27+.3*win)*glow,away*(1.-fr*.8)*(1.-sn)*clamp(glow,0.,1.)*(.35+.6*low)); al=mix(al,max(al,.2+.32*low),away*min(glow,1.));
        gl_FragColor=vec4(col,clamp(al,0.,.96));${OUT} }`,
  });
}
