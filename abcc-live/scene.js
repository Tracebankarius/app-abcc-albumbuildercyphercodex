/* ================= THE ABCC SCENE =================
   One real 3D sculpture behind the whole app: a gold Metatron's Cube with neon
   light running inside it and a CD at its heart. On the Player that CD is the
   disc you play. Everything here is geometry and light; there are no pictures
   to go blurry. If a phone can't run it, the page falls back to a still sky. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => still.matches || (window.settingsReduceMotion && window.settingsReduceMotion());
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping; // keeps gold gold and blue blue when they get bright
renderer.toneMappingExposure = 1;
const scene = new THREE.Scene();
const FOV = 28, camera = new THREE.PerspectiveCamera(FOV, 1, .1, 100);
camera.position.z = 14;

/* ---------- a studio to reflect: dark room, warm key strips, blue rim strips ---------- */
function studio() {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: 0x05070d, side: THREE.BackSide })));
  const strip = (x, y, z, w, h, c, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  strip(-6, 8, 7, 7, 2, 0xfff1d6, 13); strip(7, 5, 8, 2, 8, 0xffdfae, 7); strip(0, -9, 5, 12, 1.2, 0xffb45a, 4);
  strip(-10, -1, 2, 1.2, 12, 0x6fc0ff, 2.6); strip(11, -3, -2, 1.4, 10, 0x6fb0ff, 2.2); strip(-7, -5, 7, 5, 1.4, 0xffd9a0, 5); strip(0, 3, 12, 1.2, 1.2, 0xffffff, 18);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .02).texture; p.dispose(); return t;
}
const env = studio();

/* ---------- sky: deep navy, drifting nebula, stars ---------- */
const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, uniforms: { t: { value: 0 }, asp: { value: 1 }, c: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 u;void main(){u=position.xy;gl_Position=vec4(position.xy,1.,1.);}',
  fragmentShader: `varying vec2 u;uniform float t,asp;uniform vec2 c;
    float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
    float star(vec2 p,float k,float d){vec2 g=floor(p*k),f=fract(p*k)-.5;float r=h(g);if(r<d)return 0.;vec2 o=(vec2(h(g+7.),h(g+13.))-.5)*.7;
      float tw=.65+.35*sin(t*(.4+r*2.)+r*40.);return smoothstep(.09,.0,length(f-o))*tw*(r-d)/(1.-d);}
    void main(){vec2 p=vec2(u.x*asp,u.y);vec2 q=p*1.15;float r=length(p-c);
      float w=fbm(q*1.3+fbm(q*1.1+t*.006)*1.7);float cloud=smoothstep(.44,.86,w)*smoothstep(.15,.95,r);
      vec3 col=mix(vec3(.0004,.0008,.0028),vec3(.0010,.0030,.0105),smoothstep(1.7,0.,r));
      col+=vec3(.004,.018,.062)*cloud*1.2;col+=vec3(.030,.017,.005)*smoothstep(.52,.9,fbm(q*1.7-4.))*cloud*1.1;
      col+=vec3(.001,.012,.050)*exp(-r*r*3.6);
      float s=star(p,26.,.93)*1.0+star(p+9.,13.,.965)*2.2;col+=s*.75*mix(vec3(.7,.85,1.),vec3(1.,.85,.6),h(floor(p*13.)));
      gl_FragColor=vec4(col,1.);}` }));
sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

/* ---------- the sculpture ---------- */
const sculpt = new THREE.Group(); scene.add(sculpt);
const gold = new THREE.MeshStandardMaterial({ color: 0xffd064, metalness: 1, roughness: .16, envMap: env, envMapIntensity: 1.7, emissive: 0x3a2400, emissiveIntensity: .5 });
const neon = new THREE.MeshBasicMaterial({ color: new THREE.Color(0, .74, 1.75) });
const core = new THREE.MeshBasicMaterial({ color: new THREE.Color(.62, 1.75, 2.1) });
// thirteen equal circles: one in the middle, six round it, six round those. The CD's radius is 1; its rim touches the inner six.
const STEP = 1.43, RING = .43, pt = (r, i) => new THREE.Vector3(r * Math.cos(Math.PI / 6 + i * Math.PI / 3), r * Math.sin(Math.PI / 6 + i * Math.PI / 3), 0);
const outer = [0, 1, 2, 3, 4, 5].map(i => pt(STEP * 2, i)), inner = [0, 1, 2, 3, 4, 5].map(i => pt(STEP, i));
const up = new THREE.Vector3(0, 1, 0);
function rods(pairs, radius, mat, z, sides = 12, into = sculpt) {
  const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(radius, radius, 1, sides, 1, true), mat, pairs.length), o = new THREE.Object3D();
  pairs.forEach(([a, b], i) => { const d = b.clone().sub(a); o.position.copy(a).add(b).multiplyScalar(.5); o.position.z += z; o.quaternion.setFromUnitVectors(up, d.clone().normalize()); o.scale.set(1, d.length(), 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  into.add(m); return m;
}
const pairs = (A, B, f) => A.flatMap((a, i) => B.map((b, j) => f(i, j) ? [a, b] : null)).filter(Boolean);
// Everything lies in one flat plane, so no part can slide against another as it tilts; layers are set by draw order instead of depth.
const flat = (m, extra) => Object.assign(m.clone(), { depthTest: false, depthWrite: false }, extra);
const goldF = flat(gold), neonF = flat(neon), coreF = flat(core), goldTop = flat(gold, { transparent: true }), etch = flat(core, { transparent: true, opacity: .30 });
neonF.color = neon.color; // breathes together with the rest
const layer = (m, n) => { m.renderOrder = n; return m; };
// a line from the centre of every circle to the centre of every other. Lines that lie along a longer one are that same line.
const frame6 = pairs(outer, outer, (i, j) => j === (i + 1) % 6), stars = pairs(outer, outer, (i, j) => j === (i + 2) % 6);
const lit = [...pairs(outer, outer, (i, j) => j - i === 3), ...pairs(outer, inner, (i, j) => (j - i) % 3 !== 0), ...pairs(inner, inner, (i, j) => i < j && j - i !== 3)];
layer(rods(lit, .0145, neonF, 0, 8), 1); layer(rods(lit, .0058, coreF, 0, 6), 2);
layer(rods(stars, .034, goldF, 0, 24), 3); layer(rods(frame6, .046, goldF, 0, 24), 4);
const face = [...lit, ...stars].map(([a, b]) => { // only the part of each line that lies over the disc
  const d = b.clone().sub(a), A = d.dot(d), B = 2 * a.dot(d), C = a.dot(a) - .96, q = B * B - 4 * A * C; if (q <= 0) return null;
  const u = Math.max(0, (-B - Math.sqrt(q)) / 2 / A), v = Math.min(1, (-B + Math.sqrt(q)) / 2 / A); return v - u > .01 ? [a.clone().addScaledVector(d, u), a.clone().addScaledVector(d, v)] : null;
}).filter(Boolean);
layer(rods(face, .0062, etch, 0, 6), 21); // the same lines, faint, across the face of the CD
const ringG = new THREE.TorusGeometry(RING - .04, .04, 28, 160), ringN = new THREE.TorusGeometry(RING - .125, .0115, 10, 120), ballG = new THREE.SphereGeometry(.105, 48, 32);
[...outer, ...inner].forEach(p => {
  const n = layer(new THREE.Mesh(ringN, neonF), 5); n.position.copy(p); sculpt.add(n);
  const r = layer(new THREE.Mesh(ringG, goldF), 6); r.position.copy(p); sculpt.add(r);
  const b = layer(new THREE.Mesh(ballG, goldF), 7); b.position.copy(p); b.scale.setScalar(.72); sculpt.add(b);
});
sculpt.add(layer(new THREE.Mesh(ringG, goldTop), 22)); // the thirteenth circle, round the hub

/* ---------- the CD: light splitting off real grooves ---------- */
const cd = new THREE.Mesh(new THREE.RingGeometry(.125, 1, 256, 1), new THREE.ShaderMaterial({
  transparent: true, uniforms: { rot: { value: 0 }, founder: { value: 0 }, sway: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec3 P,W;varying mat3 M;void main(){P=position;W=(modelMatrix*vec4(position,1.)).xyz;M=mat3(modelMatrix);gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}',
  fragmentShader: `varying vec3 P,W;varying mat3 M;uniform float rot,founder;uniform vec2 sway;
    float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    vec3 bump(vec3 x){return max(vec3(0.),1.-x*x);}
    vec3 spec(float w){return bump(vec3(4.*(w-.75),4.*(w-.5),4.*(w-.25)));}
    void main(){float r=length(P.xy);vec2 rd=P.xy/r;float a=atan(P.y,P.x);
      vec3 N=normalize(M*vec3(0,0,1)),R=normalize(M*vec3(rd,0)),V=normalize(cameraPosition-W);
      float g=.5+.5*sin(r*1500.),an=a+rot;
      float data=smoothstep(.375,.385,r)*smoothstep(.985,.975,r);
      vec3 silver=vec3(.30,.33,.39),col=vec3(0.),rain=vec3(0.),tint=vec3(0.);float sh=0.;
      vec3 L[4];L[0]=vec3(-5.+sway.x*5.,7.+sway.y*4.,9.);L[1]=vec3(6.+sway.x*6.,-4.+sway.y*5.,8.);L[2]=vec3(7.,6.,5.);L[3]=vec3(-8.,-5.,6.);
      for(int i=0;i<4;i++){vec3 l=normalize(L[i]-W),H=l+V;float k=i<2?1.:.45;
        float u=dot(H,R);float e=exp(-u*u*(i<2?150.:260.));sh+=e*k;tint+=(.5+.5*cos(6.2832*(vec3(0.,.34,.67)+r*1.15+u*2.6+float(i)*.23)))*e*k;
        float d=abs(u)*2.35;for(int m=1;m<4;m++){float y=d/float(m)*1.9-.95;rain+=spec(y)*k*(m==1?.95:.34)*smoothstep(.02,.16,abs(u));}}
      float streak=.5+.5*sin(an*2.);
      float lum=dot(rain,vec3(.3,.59,.11));rain=max(vec3(0.),mix(vec3(lum),rain,2.05));
      col=silver*vec3(.6,.75,1.2)*(.05+.10*streak)+rain*.52*(.84+.16*g)+tint*tint*.54+vec3(.95,.98,1.)*pow(sh,3.)*.10;
      col+=(h(floor(vec2(an*180.,r*160.)))-.5)*.022;
      col=mix(col,col*vec3(1.35,.95,.42)+vec3(.10,.05,0.),founder);
      // clear hub, moulded ring, mirror band
      vec3 hub=vec3(.30,.42,.56)*(.35+.4*sh)+vec3(.9,.97,1.)*pow(sh*.6,2.)*.6;
      float ridge=smoothstep(.016,.0,abs(r-.29))+.7*smoothstep(.01,.0,abs(r-.375))+smoothstep(.014,.0,abs(r-.145));
      hub+=vec3(.75,.88,1.)*ridge*(.22+.7*sh);
      float al=mix(.62,1.,data);al=mix(al,1.,min(1.,ridge));
      float edge=smoothstep(.972,.992,r);vec3 rim=mix(vec3(.8,.92,1.),vec3(1.,.72,.25),founder)*(.55+1.1*sh);
      col=mix(hub,col,data);col=mix(col,rim,edge);al=mix(al,.95,edge);
      gl_FragColor=vec4(col,al*smoothstep(1.,.996,r));
    }` }));
cd.material.depthTest = false; cd.renderOrder = 20; sculpt.add(cd);

/* ---------- every other screen has a form of its own ---------- */
const edges = g => { const e = new THREE.EdgesGeometry(g, 1).attributes.position, o = []; for (let i = 0; i < e.count; i += 2) o.push([new THREE.Vector3().fromBufferAttribute(e, i), new THREE.Vector3().fromBufferAttribute(e, i + 1)]); return o; };
const corners = E => { const seen = new Map(); E.flat().forEach(v => seen.set(v.toArray().map(n => n.toFixed(3)).join(), v)); return [...seen.values()]; };
const forms = {};
function form(name, build) { const g = new THREE.Group(); build(g); g.visible = false; scene.add(g); forms[name] = g; }
function cage(g, geo, mat, radius, ball) { const E = edges(geo); rods(E, radius, mat, 0, 18, g); if (ball) corners(E).forEach(v => { const b = new THREE.Mesh(ballG, gold); b.position.copy(v); b.scale.setScalar(ball); g.add(b); }); }
const glow = (g, geo, radius = .011) => { cage(g, geo, neon, radius); cage(g, geo, core, radius * .45); };
const hoop = (g, x, y, rad, tube, mat) => { const m = new THREE.Mesh(new THREE.TorusGeometry(rad, tube, 14, 128), mat); m.position.set(x, y, 0); g.add(m); return m; };
form('shelf', g => { // flower of life
  const R = .62; for (let q = -2; q <= 2; q++) for (let w = -2; w <= 2; w++) if (Math.abs(q + w) <= 2) { const x = R * (q + w / 2), y = R * w * Math.sqrt(3) / 2; hoop(g, x, y, R, .0115, neon); hoop(g, x, y, R, .005, core); }
  hoop(g, 0, 0, 1.92, .045, gold); hoop(g, 0, 0, 2.06, .018, gold); });
form('chart', g => { // a cube within a cube
  cage(g, new THREE.BoxGeometry(2.3, 2.3, 2.3), gold, .036, 1); glow(g, new THREE.BoxGeometry(1.15, 1.15, 1.15), .013);
  const a = corners(edges(new THREE.BoxGeometry(2.3, 2.3, 2.3))); const P = a.map(v => [v, v.clone().multiplyScalar(.5)]); rods(P, .010, neon, 0, 8, g); rods(P, .0045, core, 0, 6, g); });
form('ledger', g => { // a chain: each link held by the one before
  for (let i = -2; i <= 2; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(.56, .075, 28, 128), gold); m.position.y = i * .86; m.rotation.y = i % 2 ? Math.PI / 2 : 0; g.add(m); const n = new THREE.Mesh(new THREE.TorusGeometry(.40, .011, 10, 96), neon); n.position.copy(m.position); n.rotation.copy(m.rotation); g.add(n); } });
form('contest', g => { // a crown of nested stars
  [2.05, 1.5, 1.05, .7].forEach((q, i) => [0, 1].forEach(f => { const T = [0, 1, 2].map(k => new THREE.Vector3(q * Math.cos(Math.PI / 2 + f * Math.PI + k * Math.PI * 2 / 3), q * Math.sin(Math.PI / 2 + f * Math.PI + k * Math.PI * 2 / 3), (f ? -.12 : .12))); const P = [[T[0], T[1]], [T[1], T[2]], [T[2], T[0]]];
    if (i === 0) { rods(P, .036, gold, 0, 20, g); T.forEach(v => { const b = new THREE.Mesh(ballG, gold); b.position.copy(v); g.add(b); }); } else { rods(P, .0115, neon, 0, 8, g); rods(P, .005, core, 0, 6, g); } }));
  hoop(g, 0, 0, .3, .03, gold); hoop(g, 0, 0, 2.2, .012, neon); });
form('forums', g => { // two tetrahedra meeting: the star tetrahedron
  const t = new THREE.TetrahedronGeometry(1.95), u = new THREE.TetrahedronGeometry(1.95); u.rotateX(Math.PI / 2); u.scale(1, 1, 1);
  cage(g, t, gold, .038, 1); const k = new THREE.TetrahedronGeometry(1.95); k.scale(-1, -1, -1); glow(g, k, .016); });
form('settings', g => { cage(g, new THREE.IcosahedronGeometry(1.95), gold, .034, .9); glow(g, new THREE.DodecahedronGeometry(1.12), .013); });

/* ---------- light spill ---------- */
const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, target);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .55, .62, .72);
composer.addPass(bloom); composer.addPass(new OutputPass());

let W = 0, H = 0, slow = 0, dpr = Math.min(2.5, devicePixelRatio || 1);
function size() {
  W = innerWidth; H = innerHeight; renderer.setPixelRatio(dpr); composer.setPixelRatio(dpr);
  renderer.setSize(W, H, false); composer.setSize(W, H);
  camera.aspect = W / H; camera.updateProjectionMatrix(); sky.material.uniforms.asp.value = W / H;
}
size(); addEventListener('resize', size);

/* ---------- tilt the phone, or drag, and the light moves ---------- */
const aim = new THREE.Vector2(), sway = new THREE.Vector2(); let base = null;
addEventListener('pointermove', e => aim.set((e.clientX / W - .5) * 1.6, (.5 - e.clientY / H) * 1.6), { passive: true });
addEventListener('deviceorientation', e => {
  if (e.beta == null) return; base = base || [e.beta, e.gamma];
  base[0] += (e.beta - base[0]) * .01; base[1] += (e.gamma - base[1]) * .01;
  aim.set(THREE.MathUtils.clamp((e.gamma - base[1]) / 22, -1, 1), THREE.MathUtils.clamp((e.beta - base[0]) / 22, -1, 1));
});

/* ---------- where the sculpture sits on each screen ---------- */
const disc = document.getElementById('disc'), wrap = document.getElementById('discWrap'), intro = document.getElementById('intro'), stage = document.getElementById('introStage');
// the CD inside an open book is this same CD, drawn in the middle of the screen and copied into the page
const book = document.getElementById('bookModal'), tray = document.getElementById('bookDisc'), ink = tray.getContext('2d');
const reading = () => book.classList.contains('show') && tray.offsetWidth > 0;
const page = document.querySelector('main');
const now = { x: 0, y: 0, s: 1, dim: 1 }; let first = true;
function goal() {
  const wpp = 2 * camera.position.z * Math.tan(FOV * Math.PI / 360) / H, at = (r, px, dim) => ({ x: (r.left + r.width / 2 - W / 2) * wpp, y: (H / 2 - r.top - r.height / 2) * wpp, s: px * wpp, dim });
  if (reading()) return { x: 0, y: 0, s: tray.offsetWidth / 2 * wpp, dim: 1 };
  if (intro.style.display !== 'none') { const r = stage.getBoundingClientRect(); return at(r, Math.min(W * .485 / 2.94, r.height * .5 / 3.34, 130), 1); }
  const v = document.querySelector('#view-player');
  if (v && v.style.display !== 'none') { const r = wrap.getBoundingClientRect(); return at(r, r.width / 2, 1); }
  // behind the reading screens the shape bows out as soon as the page is scrolled, so nothing slides across it
  const shape = forms[(document.querySelector('.navbtn.active') || {}).dataset?.view];
  const r = page.getBoundingClientRect(), k = r.width / (page.offsetWidth || r.width || 1); // it moves over with the page when the menu opens
  return { x: (r.left + r.width / 2 - W / 2) * wpp, y: -H * .02 * wpp, s: Math.min(W, 560) * .5 / (shape ? 2.13 : 2.94) * wpp * k * (k < 1 ? .9 : 1), dim: .3 * Math.max(.2, 1 - page.scrollTop / 140) };
}
let spin = .12, rot = 0, last = 0, t = 0;
let lost = false;
function frame(ms) {
  if (lost) return; requestAnimationFrame(frame);
  if (document.hidden) return;
  const dt = Math.min(.1, (ms - last) / 1000 || .016); last = ms; const quiet = calm(); if (!quiet) t += dt;
  const inBook = reading(), g = goal(), k = first || inBook ? 1 : 1 - Math.exp(-dt * 7), onPlayer = g.dim === 1 && intro.style.display === 'none';
  now.x += (g.x - now.x) * k; now.y += (g.y - now.y) * (onPlayer && Math.abs(g.s - now.s) < .02 ? 1 : k); now.s += (g.s - now.s) * k; now.dim += (g.dim - now.dim) * k; first = false;
  sway.lerp(quiet ? new THREE.Vector2() : aim, 1 - Math.exp(-dt * 4));
  sculpt.position.set(now.x, now.y, 0); sculpt.scale.setScalar(now.s);
  const view = inBook || intro.style.display !== 'none' ? 'player' : (document.querySelector('.navbtn.active') || {}).dataset?.view, solo = forms[view];
  sculpt.visible = !solo;
  for (const n in forms) { const f = forms[n]; f.visible = f === solo; if (!f.visible) continue; f.position.copy(sculpt.position); f.scale.copy(sculpt.scale);
    const flat = n === 'shelf' || n === 'contest'; f.rotation.set(-sway.y * .3 + (flat ? Math.sin(t * .3) * .16 : .42), sway.x * .4 + (flat ? Math.sin(t * .22) * .28 : t * .14), 0); }
  sculpt.rotation.set(-sway.y * .26 + Math.sin(t * .31) * .05, sway.x * .32 + Math.sin(t * .23) * .09, 0);
  if (inBook) sculpt.rotation.set(0, 0, 0);
  cd.visible = !disc.classList.contains('noCD');
  if (sculpt.bare !== inBook) { sculpt.bare = inBook; sculpt.children.forEach(m => { if (m !== cd) m.visible = !inBook; }); }
  spin += ((disc.classList.contains('spinning') && !quiet ? 7 : quiet ? 0 : .12) - spin) * (1 - Math.exp(-dt * 1.6)); rot += spin * dt;
  const u = cd.material.uniforms; u.rot.value = rot; u.sway.value.set(sway.x + Math.sin(t * .4) * .25, sway.y + Math.cos(t * .33) * .2); u.founder.value += ((disc.classList.contains('founderDisc') ? 1 : 0) - u.founder.value) * k;
  const beat = 1 + .12 * Math.sin(t * 1.3); neon.color.setRGB(0, .74 * beat, 1.75 * beat);
  sky.material.uniforms.t.value = t; sky.material.uniforms.c.value.set(now.x / (Math.tan(FOV * Math.PI / 360) * 14), now.y / (Math.tan(FOV * Math.PI / 360) * 14));
  canvas.style.opacity = now.dim.toFixed(3);
  composer.render();
  if (inBook) { const k2 = canvas.width / W, d = tray.offsetWidth * k2, n = tray.width; ink.clearRect(0, 0, n, n); ink.save(); ink.beginPath(); ink.arc(n / 2, n / 2, n * .494, 0, Math.PI * 2); ink.clip(); ink.drawImage(canvas, (canvas.width - d) / 2, (canvas.height - d) / 2, d, d, 0, 0, n, n); ink.restore(); }
  // a phone that can't keep up gets fewer pixels, never a stutter
  slow = dt > .034 ? slow + 1 : Math.max(0, slow - .5); if (slow > 45 && dpr > 1.25) { dpr = Math.max(1.25, dpr - .5); slow = 0; size(); }
}
document.documentElement.classList.add('has-scene');
// Phones sometimes take the 3D picture away, mostly after switching to another app. The browser then shows a white page
// with a sad face. Instead: put in a clean canvas, fall back to the drawn CD, and build the whole scene again.
canvas.addEventListener('webglcontextlost', () => {
  lost = true; const fresh = document.createElement('canvas'); fresh.id = 'scene'; fresh.setAttribute('aria-hidden', 'true'); canvas.replaceWith(fresh);
  document.documentElement.classList.remove('has-scene');
  const n = window.sceneBuilds = (window.sceneBuilds || 0) + 1; if (n > 6) return;
  const again = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', again); setTimeout(() => import('./scene.js?again=' + n).catch(() => {}), 400 * n); };
  document.addEventListener('visibilitychange', again); again();
});
requestAnimationFrame(frame);
