// Baie-Soleil : une île, cinq cabanes hawaïennes, cinq agents, et la grande cabane du chef d'équipe.
// Pour donner un rôle à un agent, remplis son champ `role` ; ses outils et son savoir sont dans atelier.js.
const AGENTS = [
  { nom: 'Solal', cabane: 'Cabane Mimosa', role: '', couleur: '#ffc933', x: -22, z: 9.5, style: 'mimosa',
    perso: { peau: '#c98a5c', cheveux: '#2a1c17', coupe: 'court', tenue: 'chemise', coiffe: 'paille', lei: ['#ffffff', '#ff6f61'] } },
  { nom: 'Coralie', cabane: 'Cabane Corail', role: 'Publie', couleur: '#ff7f96', x: -9.8, z: 9.8, style: 'corail',
    perso: { peau: '#d69d6e', cheveux: '#3a241b', coupe: 'long', tenue: 'pareo', coiffe: 'fleur', lei: ['#ffffff', '#ffd84a'] } },
  { nom: 'Océane', cabane: 'Cabane Lagon', role: 'Spoofer', couleur: '#3f9fe8', x: -23.3, z: -9.6, style: 'lagon',
    perso: { peau: '#bd7c50', cheveux: '#241713', coupe: 'long', tenue: 'pareo', coiffe: 'couronne', lei: ['#ffffff', '#ff8fb0'] } },
  { nom: 'Marina', cabane: 'Cabane du Port', role: 'Mémoire corpo', couleur: '#ff7a3d', x: 9.8, z: -9.8, style: 'port',
    perso: { peau: '#d0935f', cheveux: '#33201a', coupe: 'chignon', tenue: 'pareo', coiffe: 'tiare', lei: ['#ffd84a', '#ffffff'] } },
  { nom: 'Zéphyr', cabane: 'Cabane des Alizés', role: 'Améliore', couleur: '#25bfa3', x: 9.5, z: -22.5, style: 'alizes',
    perso: { peau: '#ab6c40', cheveux: '#1f1512', coupe: 'court', barbe: true, tenue: 'chemise', coiffe: 'feuilles', lei: ['#4a2a18', '#7a4a22'] } },
  // le chef : une cabane plus grande (taille), à qui l'on donne les ordres
  { nom: 'Hélios', cabane: 'Grande Cabane du Soleil', role: 'Chef', couleur: '#a98bf0', x: -12.6, z: -12.6, style: 'soleil', taille: 1.5,
    perso: { peau: '#b5733f', cheveux: '#f4efe6', coupe: 'court', barbe: true, tenue: 'chemise', coiffe: 'soleil', lei: ['#ffd23f', '#ffffff'] } },
];

{
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { sin, cos, PI, abs, min, max, hypot } = Math;

let seed = 7;
const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };

let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true }); }
catch (e) { $('load').textContent = 'La 3D (WebGL) est désactivée dans ce navigateur. Essaie avec Chrome, Safari ou Firefox à jour.'; throw e; }
renderer.setPixelRatio(min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#17a9c4');
scene.add(new THREE.HemisphereLight('#ffffff', '#fff0da', 0.78));
const sun = new THREE.DirectionalLight('#fff0cf', 0.4);
sun.position.set(-38, 70, 34);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 170 });
sun.shadow.normalBias = 0.06;
scene.add(sun);

/* ---------- Petites briques instanciées ---------- */
const mat = new THREE.MeshLambertMaterial();
const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 24).translate(0, .5, 0),
  cone: new THREE.ConeGeometry(1, 1, 10).translate(0, .5, 0),
  sph: new THREE.SphereGeometry(1, 20, 14),
  pyr: new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).toNonIndexed().rotateY(PI / 4).translate(0, .5, 0),
  rond: new THREE.ConeGeometry(1, 1, 36).translate(0, .5, 0),
  prisme: new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-.5, 0), new THREE.Vector2(.5, 0), new THREE.Vector2(0, 1)]), { depth: 1, bevelEnabled: false }).translate(0, 0, -.5),
};
class Lot {
  constructor() { this.l = {}; for (const t in GEO) this.l[t] = []; this.ox = this.oz = 0; }
  // y = base de la pièce (centre pour les sphères)
  add(t, c, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) {
    const m = new THREE.Matrix4().compose(V(x + this.ox, y, z + this.oz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(sx, sy, sz));
    this.l[t].push([m, new THREE.Color(c)]);
  }
  box(c, x, y, z, w, h, d, ry, rx, rz) { this.add('box', c, x, y, z, w, h, d, ry, rx, rz); }
  cyl(c, x, y, z, r, h, rx, ry, rz) { this.add('cyl', c, x, y, z, r, h, r, ry, rx, rz); }
  sph(c, x, y, z, r, ky = 1) { this.add('sph', c, x, y, z, r, r * ky, r); }
  into(parent) {
    for (const t in this.l) {
      const a = this.l[t]; if (!a.length) continue;
      const m = new THREE.InstancedMesh(GEO[t], mat, a.length);
      a.forEach(([x, c], i) => { m.setMatrixAt(i, x); m.setColorAt(i, c); });
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
      parent.add(m);
    }
    return parent;
  }
}
const ville = new Lot();

/* ---------- Île et mer (même contour côté géométrie et côté shader) ---------- */
const ILE = { cx: -5, cz: -2, hx: 27.5, hz: 30, r: 15 };
const sdf = (x, z, o, wob) => {
  const qx = abs(x - o.cx) - o.hx + o.r, qz = abs(z - o.cz) - o.hz + o.r;
  return hypot(max(qx, 0), max(qz, 0)) + min(max(qx, qz), 0) - o.r
    + wob * (sin(x * .21 + 1) + sin(z * .17 + 2) + .6 * sin((x - z) * .31));
};
function plaque(o, wob, off, y, h, color) {
  const pts = [];
  for (let i = 0; i < 180; i++) {
    const a = i / 180 * 2 * PI; let lo = 0, hi = 70;
    for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; sdf(o.cx + cos(a) * m, o.cz + sin(a) * m, o, wob) < off ? lo = m : hi = m; }
    pts.push(new THREE.Vector2(o.cx + cos(a) * lo, -(o.cz + sin(a) * lo)));
  }
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: h, bevelEnabled: false }).rotateX(-PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color }));
  m.position.y = y; m.receiveShadow = true; scene.add(m);
}
plaque(ILE, .7, .9, -1, .62, '#e0bd80');
plaque(ILE, .7, 0, -1, .8, '#f5d79b');
plaque(ILE, .7, -1.1, -1, .9, '#ffe7b3');
plaque({ cx: -6.7, cz: -6.7, hx: 22.2, hz: 22.2, r: 7 }, .12, 0, -.3, .3, '#9ccc3c');

const seaU = { t: { value: 0 } };
const sea = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-PI / 2), new THREE.ShaderMaterial({
  uniforms: seaU,
  vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `precision highp float;varying vec2 p;uniform float t;
  float sd(vec2 v){vec2 q=abs(v-vec2(${ILE.cx}.,${ILE.cz}.))-vec2(27.5,30.)+15.;
    return length(max(q,0.))+min(max(q.x,q.y),0.)-15.+.7*(sin(v.x*.21+1.)+sin(v.y*.17+2.)+.6*sin((v.x-v.y)*.31));}
  void main(){
    float d=sd(p)+.35*sin(p.x*.5+t)+.35*sin(p.y*.6-t*.8);
    vec3 c=mix(vec3(.55,.92,.86),vec3(.16,.76,.82),smoothstep(0.,7.,d));
    c=mix(c,vec3(.07,.62,.76),smoothstep(6.,20.,d));
    c=mix(c,vec3(.04,.49,.68),smoothstep(18.,46.,d));
    float e=1.5+.7*sin(t*.7);
    c=mix(c,vec3(1.),1.-smoothstep(e-.15,e+.1,d));
    float k=mod(t*.22,1.);
    float w=7.-5.*k;
    c=mix(c,vec3(1.),.6*sin(k*3.1416)*(1.-smoothstep(.12,.3,abs(d-w))));
    vec2 r=vec2(p.x-p.y,(p.x+p.y)*1.9);
    float g=sin(r.x*.55+sin(r.y*.3+t*.5)*1.6)*sin(r.y*.62+t*.6+sin(r.x*.21)*2.);
    c+=.16*smoothstep(.9,.97,g)*smoothstep(4.,10.,d);
    gl_FragColor=vec4(c,1.);}` }));
sea.position.y = -.75; scene.add(sea);

/* ---------- Rues : un rond-point et quatre avenues ---------- */
const ARMS = [0, 1, 2, 3].map(i => ({ a: i * PI / 2, end: i === 0 || i === 3 ? 11.3 : 24.5 })); // est, nord, ouest, sud
const ASPH = '#454a52', KERB = '#e9e2d3', LINE = '#ffffff';
ville.cyl(KERB, 0, 0, 0, 7.9, .06); ville.cyl(ASPH, 0, 0, 0, 7.4, .1);
for (const { a, end } of ARMS) {
  const dx = cos(a), dz = -sin(a), mid = end / 2;
  ville.box(KERB, dx * mid, 0, dz * mid, end, .05, 6, a);
  ville.box(ASPH, dx * mid, 0, dz * mid, end, .09, 5, a);
  ville.cyl(KERB, dx * end, 0, dz * end, 3.9, .055); ville.cyl(ASPH, dx * end, 0, dz * end, 3.4, .095);
  for (let s = 8.8; s < end - 2; s += 2) ville.box(LINE, dx * s, .09, dz * s, 1, .03, .18, a);
}
// Place commune
ville.cyl('#fff6e2', 0, 0, 0, 4.5, .3); ville.cyl('#ffd98a', 0, .3, 0, 4, .03); ville.cyl('#fff1cf', 0, .3, 0, 3.4, .05);
for (let i = 0; i < 16; i++) ville.box('#ffc65c', cos(i * PI / 8) * 3.72, .3, -sin(i * PI / 8) * 3.72, .42, .06, .42, i * PI / 8);
ville.cyl('#ffffff', 0, .3, 0, .3, 1); ville.cyl('#2bb5c9', 0, 1.3, 0, 1.35, .16); ville.cyl('#ffffff', 0, 1.46, 0, 1.1, .03);

/* ---------- Végétation ---------- */
function arbre(x, z, s = 1) {
  ville.cyl('#a8622c', x, 0, z, .13 * s, 2 * s);
  ville.cyl('#a8622c', x, .8 * s, z, .08 * s, 1, 0, 0, .9);
  ville.sph('#4fa52d', x, 2.8 * s, z, 1.3 * s); ville.sph('#5fb536', x - .9 * s, 1.8 * s, z + .15, .68 * s);
}
function buisson(x, z, s = 1) {
  ville.sph('#2e8636', x, .55 * s, z, .95 * s, .85);
  ville.sph('#37963f', x + .6 * s, .4 * s, z + .3 * s, .6 * s, .85);
  for (let i = 0; i < 14; i++) {
    const a = rnd(0, 2 * PI), e = rnd(.15, 1.4);
    ville.sph(i % 3 ? '#ffd75e' : '#ff8fa8', x + cos(a) * cos(e) * .95 * s, .55 * s + sin(e) * .8 * s, z + sin(a) * cos(e) * .95 * s, .12 * s);
  }
}
function palmier(x, z, h = 4.5) {
  const a = rnd(0, 2 * PI), lean = rnd(.3, .9); let px = x, pz = z;
  for (let i = 0; i < 9; i++) {
    const k = i / 8; px = x + cos(a) * lean * k * k * 1.6; pz = z + sin(a) * lean * k * k * 1.6;
    ville.cyl(i % 2 ? '#b98850' : '#c99a60', px, h * i / 9, pz, .24 - .08 * k, h / 9 + .05);
  }
  for (let i = 0; i < 9; i++) {
    const b = i * 2 * PI / 9 + rnd(-.15, .15), L = [1.1, 1, .8]; let r = 0, y = h, tilt = .35;
    L.forEach((l, j) => {
      const m = r + cos(tilt) * l / 2, my = y + sin(tilt) * l / 2;
      ville.box(j % 2 ? '#3f9f3a' : '#56b544', px + cos(b) * m, my, pz - sin(b) * m, l + .1, .07, [.5, .62, .36][j], b, 0, tilt);
      r += cos(tilt) * l; y += sin(tilt) * l; tilt -= .75;
    });
  }
  for (let i = 0; i < 3; i++) ville.sph('#7a4a22', px + cos(i * 2.1) * .28, h - .12, pz + sin(i * 2.1) * .28, .19);
}
for (const [x, z, s] of [[-20, -17, 1.1], [-23, -21, 0.95], [-16.5, -20, 1], [-8, -22, 0.95], [-12.5, -24, 1], [-17, -25, 0.95], [-18, -5, 0.8], [-7, -25.5, 1], [5.2, -15.5, 0.8], [13, -16, 0.8], [-16, 6, 0.8], [-15.6, 13, 0.8], [-27.5, 4.6, 0.8], [-21, -25, 1], [-22.5, -17.5, 0.9], [-4.9, -21, 0.9]]) arbre(x, z, s);
for (const [x, z, s] of [[-6.5, -5.6, 1], [-5, -12, 0.9], [-14, -5, 0.9], [5, -5.8, 0.8], [14, -5, 1], [4.8, -18, 0.9], [-5.2, 5.9, 0.8], [-5, 13.4, 0.9], [-17, 9.5, 0.9], [-27.3, 14, 0.8], [6, 6, 0.9], [13.5, 5, 0.9], [4.8, 10, 0.8], [-5.2, -5, 0.8]]) buisson(x, z, s);
for (const [x, z, h] of [[6.5, 13.6, 4.6], [13.6, 12.6, 5], [15.6, -14.8, 4.6], [15, -27.4, 4.8], [18, -23, 5], [19.4, -9.6, 4.4], [18, 6, 5.2], [18.4, 13, 4.5], [-28.6, 16, 5], [-19, 17.6, 4.8], [-9, 18, 5.3], [1.5, 17.8, 4.7], [-29.6, -4, 4.8], [-29.6, -17, 4.6], [-3.6, 7.4, 3.9]]) palmier(x, z, h);

/* ---------- Plage ---------- */
function parasol(x, z, c, h = 2.5) {
  ville.cyl('#ffffff', x, 0, z, .06, h);
  for (let i = 0; i < 8; i++) { // pans alternés
    const g = i * PI / 4; ville.add('box', i % 2 ? '#ffffff' : c, x + cos(g) * .72, h - .28, z - sin(g) * .72, 1.35, .07, 1.02, g, 0, -.36);
  }
  ville.sph(c, x, h + .06, z, .14);
}
function transat(x, z, c) {
  ville.box('#ffffff', x, .18, z, .85, .1, 2); ville.box(c, x, .28, z, .7, .07, 1.9);
  ville.box(c, x, .3, z - .85, .7, .09, .95, 0, .75);
  for (const i of [-.35, .35]) for (const j of [-.8, .8]) ville.box('#ffffff', x + i, 0, z + j, .08, .2, .08);
}
const COL = AGENTS.map(a => a.couleur);
[[-24.5, 20], [-20, 21], [-15.3, 20.3], [-10.6, 21.4], [-6, 20.2]].forEach(([x, z], i) => { parasol(x, z, COL[i]); transat(x - 1, z + .6, COL[i]); transat(x + 1, z + .6, COL[(i + 2) % 5]); });
[[19, -19], [18.8, 1.5]].forEach(([x, z], i) => { parasol(x, z, COL[3 - i]); transat(x + .9, z + .8, COL[i]); });
[['#ff6f91', -17.7, 23.8, .3], ['#3fd0b6', -12.5, 24.6, -.2], ['#ffc933', -3.2, 23.4, .5], ['#62b6f0', -22.4, 23.6, -.4]].forEach(([c, x, z, r]) => { ville.box(c, x, -.08, z, 1, .06, 2, r); ville.box('#ffffff', x, -.07, z, 1.01, .06, .4, r); });
// Poste de secours
{
  const x = 1.5, z = 22;
  for (const i of [-.9, .9]) for (const j of [-.9, .9]) ville.box('#ffffff', x + i, -.1, z + j, .18, 2, .18);
  ville.box('#ffffff', x, 1.8, z, 2.7, .16, 2.7); ville.box('#ef4b4b', x, 1.96, z - .3, 1.9, 1.5, 1.7); ville.box('#8fd3ee', x, 2.45, z + .56, 1.3, .7, .06);
  ville.box('#ffffff', x, 3.46, z - .1, 2.4, .18, 2.3); ville.cyl('#ffffff', x + .9, 3.6, z - .9, .04, 1.5); ville.box('#ffc933', x + 1.4, 4.6, z - .9, 1, .5, .05);
  for (let i = 0; i < 5; i++) ville.box('#ffffff', x, .1 + i * .36, z + 2.5 - i * .25, .9, .08, .3);
}
// Beach-volley
{
  const x = 10, z = 20;
  for (const s of [-1, 1]) { ville.box('#ffffff', x, -.09, z + s * 2.3, 7.5, .05, .1); ville.box('#ffffff', x + s * 3.75, -.09, z, .1, .05, 4.7); ville.cyl('#ef4b4b', x, -.1, z + s * 2.6, .08, 2.2); }
  for (let i = 0; i < 4; i++) ville.box('#ffffff', x, 1.25 + i * .25, z, .04, .05, 5.2);
  for (let i = 0; i < 14; i++) ville.box('#ffffff', x, 1.25, z - 2.5 + i * .385, .04, .8, .04);
  ville.sph('#ffd23f', x + 1.9, .18, z + .9, .28);
}
// Planches de surf et château de sable
['#ff8552', '#62b6f0', '#ffc933'].forEach((c, i) => ville.add('sph', c, 5 + i * .9, .9, 16.9, .33, 1.15, .09, .1, -.12));
for (const [a, b, h] of [[0, 0, .8], [-.6, -.5, .55], [.6, -.5, .55], [-.6, .6, .55], [.6, .6, .55]]) { ville.cyl('#e9bf76', -1 + a, -.1, 25 + b, .3, h); ville.add('cone', '#e0b068', -1 + a, h - .1, 25 + b, .33, .4, .33); }
// Ponton et bateaux amarrés
for (let i = 0; i < 22; i++) ville.box(i % 2 ? '#c98d52' : '#d99f63', 18.5 + i * .72, -.02, -6, .66, .14, 2.3);
for (let i = 0; i < 6; i++) for (const s of [-1, 1]) ville.cyl('#8f5c31', 22.5 + i * 2.2, -1.2, -6 + s * 1.2, .14, 1.9);
function bateau(c, voile) {
  const b = new Lot();
  b.add('sph', '#ffffff', 0, .05, 0, 2, .55, .8); b.box(c, 0, .28, 0, 3.1, .16, 1.15); b.box('#ffffff', 0, .42, 0, 2.5, .05, .85);
  if (voile) b.cyl('#a8703c', .2, .4, 0, .06, 4.4); else { b.box('#ffffff', -.1, .45, 0, 1.2, .75, .9); b.box('#4aa3cf', .1, .7, 0, 1.03, .32, .94); }
  const g = b.into(new THREE.Group());
  if (voile) for (const [x0, x1, h, k] of [[.1, -1.6, 4, c], [.35, 1.7, 3.4, '#ffffff']]) {
    const geo = new THREE.BufferGeometry().setFromPoints([V(x0, 1, 0), V(x1, 1, .25), V(x0, 1 + h * .85, 0)]); geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: k, side: THREE.DoubleSide })));
  }
  scene.add(g); return g;
}
const quai = [[27, -3.3, '#ff8552'], [30.5, -8.8, '#3fd0b6'], [31.8, -3.3, '#ffc933']].map(([x, z, c]) => { const b = bateau(c); b.position.set(x, -.6, z); return b; });
const voiliers = [bateau('#ff6f61', 1), bateau('#ffc933', 1)];
for (let i = 0; i < 9; i++) ville.sph(i % 2 ? '#ffffff' : '#ef4b4b', -24 + i * 4.2, -.6, 33.5 + sin(i) * .6, .33);

/* ---------- Cabanes hawaïennes ---------- */
const PAILLE = ['#d9ac5c', '#e6bf72', '#cf9f50'], BOIS = '#a86b3c', BOIS2 = '#bd7f4b', BAMBOU = ['#e8c98a', '#dcb872'];
// rangée de brins qui pendent au bord d'un toit
function frange(b, x0, y, z0, x1, z1) {
  const n = Math.round(hypot(x1 - x0, z1 - z0) / .2), a = -Math.atan2(z1 - z0, x1 - x0);
  for (let i = 0; i < n; i++) { const k = (i + .5) / n, l = rnd(.3, .6); b.box(PAILLE[i % 3], x0 + (x1 - x0) * k, y - l, z0 + (z1 - z0) * k, .17, l + .1, .09, a); }
}
// toit de chaume à quatre pans, en couches
function chaume4(b, y, w, h, couches = 4) {
  const q = w / 2 - .06;
  frange(b, -q, y + .1, q, q, q); frange(b, q, y + .1, q, q, -q); frange(b, q, y + .1, -q, -q, -q); frange(b, -q, y + .1, -q, -q, q);
  for (let i = 0; i < couches; i++) { const k = i / couches; b.add('pyr', PAILLE[i % 3], 0, y + h * k, 0, w * (1 - k) + .25 * k, h * (1 - k) * 1.02, w * (1 - k) + .25 * k); }
}
// toit rond
function chaumeRond(b, y, r, h, couches = 4) {
  for (let i = 0; i < 44; i++) { const a = i * PI / 22, l = rnd(.3, .6); b.box(PAILLE[i % 3], cos(a) * (r - .1), y + .1 - l, -sin(a) * (r - .1), .1, l + .1, .36, a); }
  for (let i = 0; i < couches; i++) { const k = i / couches, q = r * (1 - k) + .15 * k; b.add('rond', PAILLE[i % 3], 0, y + h * k, 0, q, h * (1 - k) * 1.02, q); }
}
// toit à deux pans ; ry = PI/2 tourne le faîtage
function chaume2(b, y, w, h, d, ry = 0, couches = 5) {
  const L = hypot(w / 2, h), a = Math.atan2(h, w / 2), c = cos(ry), s = sin(ry);
  b.add('prisme', '#c9984a', 0, y, 0, w - .2, h - .1, d - .7, ry);
  for (const e of [-1, 1]) {
    for (let i = 0; i < couches; i++) { const k = (i + .5) / couches, u = e * w / 2 * (1 - k); b.box(PAILLE[i % 3], u * c, y + h * k, -u * s, L / couches + .22, .16, d, ry, 0, -e * (a - .07)); }
    const u = e * (w / 2 - .02), v = d / 2;
    frange(b, u * c + v * s, y + .1, -u * s + v * c, u * c - v * s, -u * s - v * c);
  }
  b.cyl(BOIS, -s * d / 2 - s * .15, y + h + .08, -c * d / 2 - c * .15, .13, d + .3, PI / 2, ry);
}
const face = (b, k, half, c, u, y, w, h, d = .1) => { const a = k * PI / 2, v = half + d / 2; b.box(c, u * cos(a) + v * sin(a), y, -u * sin(a) + v * cos(a), w, h, d, a); };
function murs(b, half, y, h) { // rondins de bambou
  b.box('#c99d58', 0, y, 0, half * 2, h, half * 2);
  const n = Math.round(half * 2 / .3);
  for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) { const a = k * PI / 2, u = -half + (i + .5) * half * 2 / n; b.cyl(BAMBOU[i % 2], u * cos(a) + half * sin(a), y, -u * sin(a) + half * cos(a), .15, h); }
}
function ouvertures(b, half, y, c) {
  face(b, 0, half + .1, '#5b3a22', 0, y, 1.5, 2.45); face(b, 0, half + .1, c, 0, y + .08, 1.2, 2.25, .16); b.sph('#fff3c4', .4, y + 1.1, half + .3, .08);
  face(b, 0, half + .08, BOIS, 0, y + 2.45, 1.8, .16, .25);
  for (const k of [1, 2, 3]) { face(b, k, half + .1, BOIS, 0, y + 1, 1.7, 1.25); face(b, k, half + .1, '#39606b', 0, y + 1.12, 1.4, 1, .14); for (const u of [-1.05, 1.05]) face(b, k, half + .1, c, u, y + 1, .5, 1.25, .16); face(b, k, half + .1, c, 0, y + .84, 2, .14, .4); }
}
const fleur = (b, c, x, y, z, r = .16) => { for (let i = 0; i < 5; i++) b.sph(c, x + cos(i * 1.257) * r, y + sin(i * 1.257) * r, z + .02 * i, r * .75); b.sph('#ffd84a', x, y, z + .1, r * .55); };
const SOL = 1; // hauteur de la terrasse
// Chaque style renvoie la hauteur du faîte
const STYLES = {
  mimosa(b, c) { murs(b, 2.1, SOL, 2.9); ouvertures(b, 2.1, SOL, c); chaume4(b, SOL + 2.8, 6, 3.3); b.sph(c, 0, 7.15, 0, .22); return 7.2; },
  corail(b, c) {
    b.cyl('#c99d58', 0, SOL, 0, 2.2, 2.8); for (let i = 0; i < 46; i++) { const a = i * 2 * PI / 46; b.cyl(BAMBOU[i % 2], cos(a) * 2.2, SOL, sin(a) * 2.2, .15, 2.8); }
    ouvertures(b, 2.25, SOL, c); chaumeRond(b, SOL + 2.7, 3.2, 3); b.sph(c, 0, 6.75, 0, .22); return 6.8;
  },
  lagon(b, c) { // grande cabane en A
    chaume2(b, SOL, 5.8, 6.6, 5, 0, 8);
    b.box('#5b3a22', 0, SOL, 2.16, 1.8, 2.7, .12); b.box(c, 0, SOL + .1, 2.2, 1.45, 2.45, .16);
    b.cyl(BOIS, 0, SOL + 3.75, 2.1, .52, .16, PI / 2); b.cyl('#bfeaf5', 0, SOL + 3.75, 2.2, .38, .12, PI / 2);
    for (const e of [-1, 1]) b.box(BOIS2, e * 1.45, SOL, 2.5, .2, 7.35, .2, 0, 0, e * Math.atan2(2.9, 6.6));
    return 8.2;
  },
  port(b, c) {
    murs(b, 2.1, SOL, 2.7); ouvertures(b, 2.1, SOL, c); chaume2(b, SOL + 2.55, 6, 2.7, 5.8, PI / 2);
    for (const [u, k] of [['#ffffff', 0], [c, .75]]) b.add('sph', u, 2.55, SOL + 1.35, -1.75 - k * .2, .1, 1.4, .36, 0, 0, .12);
    return 6.5;
  },
  alizes(b, c) { // deux étages de chaume
    murs(b, 2.1, SOL, 2.7); ouvertures(b, 2.1, SOL, c); chaume4(b, SOL + 2.55, 6, 2, 3);
    b.box('#c99d58', 0, 4.4, 0, 2, 1.7, 2); for (let k = 0; k < 4; k++) face(b, k, 1, c, 0, 5, 1.3, .6);
    chaume4(b, 5.95, 3.6, 2.1, 3); b.sph(c, 0, 8.1, 0, .2); return 8.1;
  },
  soleil(b, c) { // la grande maison : deux toits et un soleil doré
    murs(b, 2.3, SOL, 2.8); ouvertures(b, 2.3, SOL, c); chaume4(b, SOL + 2.65, 6.5, 1.9, 3);
    b.box('#c99d58', 0, 4.5, 0, 2.8, 1.7, 2.8); for (let k = 0; k < 4; k++) for (const u of [-.75, .75]) face(b, k, 1.4, c, u, 5, 1, .6);
    chaume4(b, 6, 4.6, 2.5, 4); b.cyl(BOIS, 0, 8.3, 0, .09, .6);
    b.add('cyl', '#ffc21f', -.07, 9.5, -.07, .62, .14, .62, PI / 4, PI / 2); b.add('cyl', '#ffe27a', 0, 9.5, 0, .44, .14, .44, PI / 4, PI / 2);
    for (let i = 0; i < 12; i++) { const a = i * PI / 6, r = .9; b.sph('#ffc21f', cos(a) * r * Math.SQRT1_2, 9.5 + sin(a) * r, -cos(a) * r * Math.SQRT1_2, i % 2 ? .1 : .16); }
    return 10.5;
  },
};
function terrasse(b, c) {
  for (const i of [-3.5, 0, 3.5]) for (const j of [-3.5, 0, 3.5]) b.cyl('#7d4d29', i, -.1, j, .2, 1);
  for (let i = 0; i < 16; i++) b.box(i % 2 ? BOIS2 : '#c98a54', -3.75 + i * .5, SOL - .18, 0, .47, .18, 8);
  for (let i = 0; i < 3; i++) b.box(i % 2 ? BOIS2 : '#c98a54', -1.1, .1 + i * .28, 5 - i * .33, 1.9, .14, .42);
  for (const [x, z] of [[-3.8, 3.8], [3.8, -3.8]]) { // torches
    b.cyl('#8a5730', x, SOL, z, .09, 2.3); b.cyl('#5b3a22', x, SOL + 2.2, z, .2, .35); b.add('sph', '#ff9a2e', x, SOL + 2.78, z, .17, .33, .17); b.add('sph', '#ffe27a', x, SOL + 2.7, z + .05, .1, .2, .14);
  }
  // rambarde de bambou et guirlande de fleurs
  for (const [x0, z0, x1, z1] of [[-3.8, 3.8, -2.4, 3.8], [.4, 3.8, 1.6, 3.8], [3.8, -3.8, 3.8, 1.6]]) {
    const l = hypot(x1 - x0, z1 - z0), v = z0 !== z1, n = Math.round(l / .7);
    b.box('#dcb872', (x0 + x1) / 2, SOL + .85, (z0 + z1) / 2, v ? .13 : l, .12, v ? l : .13);
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; b.cyl('#e8c98a', x, SOL, z, .07, .9); b.sph(i % 2 ? '#ffffff' : c, x, SOL + .95, z, .15); }
  }
  // table basse et ordinateur
  for (const e of [-.85, .85]) b.box('#8a5730', 2.85 + e * .7, SOL, 2.85 - e * .7, .14, .75, .6, PI / 4);
  b.box('#d99f63', 2.85, SOL + .75, 2.85, 2.1, .1, .85, PI / 4);
  b.box('#31505e', 2.9, SOL + .85, 2.9, .8, .48, .06, PI / 4, .25);
  b.add('sph', '#8a5a33', 2.25, SOL + .98, 3.4, .16, .16, .16); // noix de coco
}

// Paillote-bar de la plage
{
  const b = ville, x = 10, z = 8.6; b.ox = x; b.oz = z;
  b.box(BOIS2, 0, 0, 0, 5.2, .25, 4); for (const i of [-2.2, 2.2]) for (const j of [-1.6, 1.6]) b.cyl('#8a5730', i, .2, j, .13, 2.6);
  b.box('#dcb872', 0, .25, 1.1, 4, 1, .7); b.box(BOIS, 0, 1.25, 1.15, 4.3, .12, .95); b.box('#dcb872', 1.75, .25, 0, .7, 1, 2.2); b.box(BOIS, 1.8, 1.25, 0, .95, .12, 2.6);
  ['#ff6f61', '#ffc933', '#25bfa3', '#ff7f96'].forEach((c, i) => { b.cyl(c, -1.5 + i * .8, 1.37, 1.2, .12, .32); b.cyl('#8a5730', -1.5 + i * 1, .25, 2, .24, .6); });
  chaume4(b, 2.7, 5.6, 2.1, 3); b.ox = b.oz = 0;
}

/* ---------- Les agents : les habitants de l'île ---------- */
const BOULE = new THREE.SphereGeometry(1, 36, 26), lam = c => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });
function habitant(ag) {
  const p = ag.perso, c = ag.couleur, g = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(); g.add(body); body.add(head); head.position.y = 2.22;
  const put = (geo, col, x, y, z, sx = 1, sy = sx, sz = sx, q = body) => { const m = new THREE.Mesh(geo, lam(col)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; q.add(m); return m; };
  const S = BOULE, jupe = p.tenue === 'pareo';
  for (const s of [-1, 1]) { put(S, '#8a5730', s * .2, .07, .08, .17, .07, .28); put(new THREE.CapsuleGeometry(.13, .45, 4, 12), p.peau, s * .2, .42, 0); if (!jupe) put(new THREE.CylinderGeometry(.19, .22, .42, 16), '#fff1d2', s * .2, .72, 0); }
  // buste
  put(new THREE.CylinderGeometry(.33, .42, .8, 24), c, 0, 1.2, 0, 1, 1, .82); put(S, c, 0, 1.58, 0, .36, .1, .3);
  if (jupe) put(new THREE.CylinderGeometry(.4, .58, .75, 24), c, 0, .74, 0, 1, 1, .85);
  put(new THREE.CylinderGeometry(.14, .15, .25, 14), p.peau, 0, 1.72, 0);
  // motif hibiscus
  const motif = (x, y, z, r) => { for (let i = 0; i < 5; i++) put(S, '#ffffff', x + cos(i * 1.257) * r, y + sin(i * 1.257) * r, z, r * .7, r * .7, .025); put(S, '#ffd84a', x, y, z + .02, r * .45, r * .45, .03); };
  motif(-.17, 1.3, .31, .065); motif(.18, 1.05, .32, .065); if (jupe) { motif(-.2, .68, .42, .08); motif(.24, .55, .44, .075); }
  // collier (lei)
  for (let i = 0; i < 16; i++) { const a = i * PI / 8; put(S, p.lei[i % p.lei.length], sin(a) * .31, 1.56 - (cos(a) + 1) * .09, cos(a) * .29 + .03, .085); }
  // tête
  put(S, p.peau, 0, 0, 0, .56, .58, .53, head); for (const s of [-1, 1]) put(S, p.peau, s * .55, -.04, 0, .09, .13, .09, head);
  put(S, p.peau, 0, -.07, .54, .065, .055, .06, head);
  const eyes = [-1, 1].map(s => { const m = put(S, '#21150f', s * .2, .04, .49, .06, .085, .04, head); put(S, p.cheveux, s * .2, .19, .485, .1, .022, .03, head).rotation.z = -s * .2; put(S, '#e8836b', s * .33, -.13, .41, .085, .055, .03, head); return m; });
  const sourire = put(new THREE.TorusGeometry(.13, .024, 8, 20, PI), '#7a2e25', 0, -.15, .51, 1, 1, 1, head); sourire.rotation.z = PI; sourire.rotation.x = .2; sourire.castShadow = false;
  // cheveux : calotte inclinée vers l'arrière
  put(new THREE.SphereGeometry(1, 32, 20, 0, 2 * PI, 0, PI * .52), p.cheveux, 0, .05, -.04, .61, .62, .59, head).rotation.x = -.5;
  if (p.coupe === 'long') { put(S, p.cheveux, 0, -.42, -.3, .5, .78, .24, head); for (const s of [-1, 1]) put(S, p.cheveux, s * .46, -.36, -.08, .15, .52, .2, head); }
  if (p.coupe === 'chignon') put(S, p.cheveux, 0, .66, -.18, .27, .25, .27, head);
  if (p.barbe) { put(S, p.cheveux, 0, -.37, .2, .36, .22, .3, head); for (const s of [-1, 1]) put(S, p.cheveux, s * .42, -.24, .14, .12, .24, .2, head); }
  const petales = (x, y, z, r, col) => { for (let i = 0; i < 5; i++) put(S, col, x + cos(i * 1.257) * r, y + sin(i * 1.257) * r, z, r * .72, r * .72, r * .4, head); put(S, '#ffd23f', x, y, z + r * .35, r * .45, r * .45, r * .4, head); };
  if (p.coiffe === 'fleur') petales(.47, .2, .3, .15, '#ff4f86');
  if (p.coiffe === 'tiare') petales(.42, .32, .28, .14, '#ffffff');
  if (p.coiffe === 'couronne') for (let i = 0; i < 18; i++) { const a = i * PI / 9; put(S, ['#ffffff', '#ff8fb0', '#3f9f3a'][i % 3], sin(a) * .6, .36 + cos(a) * .05, cos(a) * .53 - .05, .115, .1, .115, head); }
  if (p.coiffe === 'feuilles') for (let i = 0; i < 20; i++) { const a = i * PI / 10, f = put(S, i % 2 ? '#3f9f3a' : '#63bb4c', sin(a) * .6, .38 + cos(a) * .05, cos(a) * .53 - .05, .06, .17, .1, head); f.rotation.set(0, a, i % 2 ? .5 : -.5); }
  if (p.coiffe === 'soleil') for (let i = 0; i < 16; i++) { const a = i * PI / 8; put(S, '#ffd23f', sin(a) * .58, .36, cos(a) * .55 - .05, .12, .09, .12, head); put(GEO.cone, '#ffc21f', sin(a) * .58, .4, cos(a) * .55 - .05, .09, i % 2 ? .22 : .38, .09, head); }
  if (p.coiffe === 'paille') { put(GEO.cyl, '#f0cf85', 0, .3, -.06, .98, .05, .98, head).rotation.x = -.14; put(S, '#f0cf85', 0, .35, -.09, .52, .42, .52, head); put(GEO.cyl, c, 0, .35, -.09, .54, .12, .54, head).rotation.x = -.14; }
  const arms = [-1, 1].map(s => {
    const a = new THREE.Group(); a.position.set(s * .4, 1.52, 0); body.add(a);
    put(new THREE.CapsuleGeometry(.095, .55, 4, 12), p.peau, 0, -.38, 0, 1, 1, 1, a); put(S, p.peau, 0, -.74, 0, .125, .125, .125, a);
    if (!jupe) put(new THREE.CylinderGeometry(.13, .18, .36, 16), c, 0, -.14, 0, 1, 1, 1, a); return a;
  });
  scene.add(g); return { g, body, head, eyes, arms };
}

const hits = [];
AGENTS.forEach((ag, i) => {
  const g = new THREE.Group(), b = new Lot(), q = ag.taille || 1;
  terrasse(b, ag.couleur);
  b.ox = b.oz = -1.1; const h = STYLES[ag.style](b, ag.couleur) * q; b.ox = b.oz = 0;
  if (ag.style !== 'lagon') for (const u of [-2.6, .4]) fleur(b, ag.couleur, u, SOL + 2.35, 1.35);
  b.into(g); g.scale.setScalar(q); g.position.set(ag.x, 0, ag.z); scene.add(g);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(8 * q, h, 8 * q), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(ag.x, h / 2, ag.z); hit.userData.i = i; scene.add(hit); hits.push(hit);
  ag.h = h; ag.bureau = V(ag.x + 2 * q, SOL * q, ag.z + 2 * q); ag.faite = V(ag.x - 1.1 * q, h + .5, ag.z - 1.1 * q);
  const t = PI * 1.25 - ([-.5, -1.5, -2.5, 1.5, 2.5, .5][i]) * .8; // en arc derrière la table, tournés vers nous
  ag.table = V(sin(t) * 3.1, .36, cos(t) * 3.1); ag.versTable = PI / 4 + Math.atan2(sin(t + PI * .75), cos(t + PI * .75)) * .5;
  ag.r = habitant(ag); ag.k = 0;
});

/* ---------- Voitures : une boucle unique, donc jamais de collision ---------- */
const route = [];
ARMS.forEach(({ a, end }) => {
  const dx = cos(a), dz = -sin(a), rx = -dz, rz = dx, L = 1.25, p = (s, o) => route.push(V(dx * s + rx * o, .1, dz * s + rz * o));
  for (let s = 7.6; s < end - 2.4; s += 2) p(s, L);
  for (let k = -2; k <= 2; k++) { const q = k * PI / 4; p(end + cos(q) * 2, -sin(q) * 2); }
  for (let s = end - 2.6; s > 7.4; s -= 2) p(s, -L);
  for (const q of [.42, .785, 1.15]) route.push(V(cos(a + q) * 5.9, .1, -sin(a + q) * 5.9));
});
const boucle = new THREE.CatmullRomCurve3(route, true, 'centripetal'); boucle.arcLengthDivisions = 800;
const autos = ['#ff5a52', '#ffffff', '#3fd0b6', '#ffc933', '#62b6f0'].map((c, i) => {
  const b = new Lot(), toitC = c === '#ffffff' ? '#ff5a52' : '#ffffff';
  b.box(c, 0, .28, 0, 1.25, .5, 2.5); b.box('#3d6f8c', 0, .78, -.15, 1.08, .45, 1.4); b.box(toitC, 0, 1.2, -.15, 1.14, .12, 1.4);
  for (const s of [-1, 1]) { b.box('#fff6c9', s * .42, .5, 1.22, .24, .18, .1); b.box('#d8343a', s * .42, .5, -1.22, .24, .16, .1); for (const z of [-.8, .8]) { b.cyl('#2b2f36', s * .68 + .1, .28, z, .28, .2, 0, 0, PI / 2); b.cyl('#ffffff', s * .7 + .12, .28, z, .13, .24, 0, 0, PI / 2); } }
  if (i === 1 || i === 3) b.add('sph', i === 1 ? '#3fd0b6' : '#ff8552', 0, 1.42, -.1, .24, .07, 1.25); // planche de surf
  const g = b.into(new THREE.Group()); scene.add(g); return g;
});
ville.into(scene);

/* ---------- Mouettes et avions en papier (les messages entre agents) ---------- */
const tri = (...p) => { const g = new THREE.BufferGeometry().setFromPoints(p); return g; };
const mouettes = [0, 1, 2].map(() => {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6).scale(.8, .7, 2), m));
  g.ailes = [-1, 1].map(s => { const a = new THREE.Mesh(tri(V(0, 0, .3), V(0, 0, -.25), V(s * 1.5, .1, -.3)), m); g.add(a); return a; });
  scene.add(g); return g;
});
const avGeo = tri(V(0, 0, 1), V(-.75, .15, -.7), V(-.08, 0, -.6), V(0, 0, 1), V(.08, 0, -.6), V(.75, .15, -.7), V(0, 0, 1), V(0, -.4, -.6), V(0, .02, -.6));
const avions = [0, 1, 2, 3].map(i => {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(avGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide })));
  g.trace = [1, 2, 3, 4, 5, 6].map(k => { const m = new THREE.Mesh(GEO.sph, new THREE.MeshBasicMaterial({ color: '#ffffff' })); m.scale.setScalar(.17 - k * .017); scene.add(m); return m; });
  g.visible = false; g.scale.setScalar(1.15); g.attente = .6 + i * 1.3; g.p = -1; g.trace.forEach(m => m.visible = false); scene.add(g); return g;
});
const arc = (a, b, k, up, out) => { out.lerpVectors(a, b, k); out.y += 4 * up * k * (1 - k); return out; };
const tmp = V(0, 0, 0), tmp2 = V(0, 0, 0);
function lancer(g) {
  const i = Math.floor(Math.random() * AGENTS.length), j = i === 5 ? Math.floor(Math.random() * 5) : Math.random() < .5 ? 5 : (i + 1 + Math.floor(Math.random() * 4)) % 5; // souvent par le chef
  g.a = AGENTS[i].bureau.clone().add(V(0, 2.5, 0)); g.b = AGENTS[j].bureau.clone().add(V(0, 2.5, 0));
  g.d = g.a.distanceTo(g.b); g.p = 0; g.visible = true;
  g.trace.forEach(m => m.material.color.set(AGENTS[i].couleur));
}

/* ---------- Caméra ---------- */
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400);
const CENTRE = V(-4, 1, -4), DIR = V(1, .8165, 1).normalize().multiplyScalar(150);
const ctl = new THREE.OrbitControls(cam, renderer.domElement);
ctl.target.copy(CENTRE); cam.position.copy(CENTRE).add(DIR);
Object.assign(ctl, { enableDamping: true, dampingFactor: .08, minPolarAngle: .35, maxPolarAngle: 1.25, minZoom: .7, maxZoom: 9, rotateSpeed: .6 });
let hauteur = 54, but = null;
ctl.addEventListener('start', () => but = null);
renderer.domElement.addEventListener('wheel', () => but = null, { passive: true });
function cadre() {
  const w = innerWidth, h = innerHeight, r = w / h;
  hauteur = max(55, (r < 1 ? 58 : 76) / r);
  Object.assign(cam, { top: hauteur / 2, bottom: -hauteur / 2, left: -hauteur * r / 2, right: hauteur * r / 2 });
  cam.updateProjectionMatrix(); renderer.setSize(w, h, false);
}
addEventListener('resize', cadre); cadre();

/* ---------- Interface ---------- */
let choisi = -1, reunion = false;
const tags = AGENTS.map((ag, i) => {
  const b = document.createElement('button'), dot = document.createElement('i'), t = document.createElement('span'), f = document.createElement('small');
  f.textContent = ag.role || 'À définir'; t.append(ag.nom, f); // la fonction sous le prénom
  b.id = 'agent-' + (i + 1); b.style.setProperty('--c', ag.couleur); b.append(dot, t); b.setAttribute('aria-pressed', false);
  b.onclick = () => choisir(i); $('tags').append(b); return b;
});
function viser(ag) {
  const p = reunion ? V(0, 1, 0) : V(ag.x, ag.taille ? 5.5 : 3.2, ag.z);
  const z = reunion ? hauteur / 18 : hauteur / (ag.taille ? (innerWidth <= 640 ? 32 : 27) : 19);
  if (innerWidth <= 640) p.y -= hauteur / z * .1; // laisse la place à la fiche
  but = { p, z };
}
function vueVille() { but = { p: CENTRE.clone(), z: 1 }; }
function choisir(i) {
  choisi = i; const ag = AGENTS[i];
  tags.forEach((t, k) => t.setAttribute('aria-pressed', k === i));
  $('card').hidden = $('home').hidden = i < 0;
  if (i < 0) return vueVille();
  $('name').textContent = ag.nom; $('place').textContent = ag.cabane; $('role').textContent = ag.role || 'Rôle à définir';
  $('card').style.setProperty('--c', ag.couleur);
  const a = typeof ATELIERS === 'object' && ATELIERS[ag.nom];
  $('entrer').hidden = !a; $('state').textContent = a ? `Ses outils : ${a.outils.map(o => o.nom).join(' et ')}.` : 'En place, pas encore connecté à une IA.';
  viser(ag);
}
window.Village = { choisir: n => choisir(AGENTS.findIndex(a => a.nom === n)) };
$('close').onclick = $('home').onclick = () => choisir(-1);
addEventListener('keydown', e => e.key === 'Escape' && choisi >= 0 && choisir(-1));
$('meet').onclick = () => {
  reunion = !reunion; $('meet').setAttribute('aria-pressed', reunion);
  $('meet').textContent = reunion ? 'Retour aux cabanes' : 'Réunir l’équipe';
  if (choisi >= 0) choisir(-1);
  but = reunion ? { p: V(0, 2.5, 0), z: hauteur / 18 } : { p: CENTRE.clone(), z: 1 };
  $('home').hidden = true;
};
// une étiquette proche du bord reste entière à l'écran
const bord = (t, x) => { const m = (t.l ||= t.offsetWidth) / 2 + 4; return x > -m && x < innerWidth + m ? max(m, min(innerWidth - m, x)) : x; };
document.fonts?.ready.then(() => tags.forEach(t => t.l = 0)); addEventListener('resize', () => tags.forEach(t => t.l = 0));
const ray = new THREE.Raycaster(); let bas = null;
const pointe = e => { ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); return ray.intersectObjects(hits)[0]; };
const toile = renderer.domElement;
toile.addEventListener('pointerdown', e => bas = e.isPrimary ? [e.clientX, e.clientY] : null);
toile.addEventListener('pointerup', e => { if (bas && hypot(e.clientX - bas[0], e.clientY - bas[1]) < 6) { const h = pointe(e); if (h) choisir(h.object.userData.i); } bas = null; });
toile.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) toile.style.cursor = pointe(e) ? 'pointer' : ''; });

/* ---------- Boucle ---------- */
const horloge = new THREE.Clock(); let T = 0;
function image() {
  if (document.body.classList.contains('atelier')) return setTimeout(image, 200); // la 3D se repose pendant le travail
  const dt = min(horloge.getDelta(), .05); if (!calm) T += dt;
  seaU.t.value = T;
  autos.forEach((a, i) => { const u = (T * .016 + i / autos.length + .03) % 1; boucle.getPointAt(u, a.position); boucle.getTangentAt(u, tmp); a.rotation.y = Math.atan2(tmp.x, tmp.z); });
  voiliers.forEach((v, i) => { const a = T * .025 + 1.15 + i * 2.1; v.position.set(-5 + cos(a) * 45, -.55, -2 + sin(a) * 46); v.rotation.set(sin(T + i) * .05, -a - PI / 2 + PI, 0); });
  quai.forEach((b, i) => { b.position.y = -.6 + sin(T * 1.3 + i) * .07; b.rotation.x = sin(T + i) * .04; });
  mouettes.forEach((m, i) => { const a = -T * .16 - i * 2; m.position.set(-3 + cos(a) * (24 + i * 4), 17 + i * 2, 10 + sin(a) * 18); m.rotation.y = -a + PI; const f = sin(T * 6 + i) * .45; m.ailes[0].rotation.z = -f; m.ailes[1].rotation.z = f; });

  AGENTS.forEach((ag, i) => {
    const r = ag.r, v = reunion ? 1 : 0;
    ag.k = calm ? v : ag.k + max(-dt * .55, min(dt * .55, v - ag.k));
    const k = max(0, min(1, ag.k * 1.4 - i * .1)), e = k * k * (3 - 2 * k), vol = k > 0 && k < 1;
    ag.e = e; arc(ag.bureau, ag.table, e, 4, r.g.position);
    r.g.rotation.y = PI / 4 + (Math.atan2(sin(ag.versTable - PI / 4), cos(ag.versTable - PI / 4))) * e + (vol ? sin(k * PI) * .6 : 0);
    r.g.scale.setScalar((ag.taille ? 1.5 : 1.15) + (ag.taille ? 0 : .2) * e);
    r.body.position.y = vol ? 0 : abs(sin(T * 2 + i)) * .07;
    r.head.rotation.set(vol ? -.15 : -.1 + sin(T * 1.1 + i) * .06, sin(T * .7 + i * 2) * .25, 0);
    const cligne = !calm && (T + i * .9) % 3.7 < .13; r.eyes.forEach(o => o.scale.y = cligne ? .012 : .085);
    const salut = choisi === i;
    r.arms.forEach((a, s) => {
      if (vol) a.rotation.set(0, 0, (s ? 1 : -1) * 2.2);
      else if (salut && s) a.rotation.set(0, 0, 2.5 + sin(T * 8) * .35);
      else if (k === 1) a.rotation.set(-.7 + sin(T * 2.4 + i * 1.7 + s) * .35, 0, (s ? 1 : -1) * .25);
      else a.rotation.set(-1.05 + sin(T * 11 + s * 2 + i) * .12, 0, (s ? -1 : 1) * .1);
    });
  });

  avions.forEach(g => {
    if (g.p < 0) { if (!calm && !reunion && AGENTS[0].k === 0 && (g.attente -= dt) < 0) lancer(g); return; }
    g.p += dt * 9 / g.d;
    if (g.p >= 1.12) { g.p = -1; g.visible = false; g.trace.forEach(m => m.visible = false); g.attente = 1 + Math.random() * 3; return; }
    const at = (p, o) => arc(g.a, g.b, max(0, min(1, p)), 3.5, o);
    at(g.p, g.position); g.visible = g.p < 1; if (g.p < .97) g.lookAt(at(g.p + .03, tmp2));
    g.trace.forEach((m, k) => { const q = g.p - (k + 1.3) * .9 / g.d; m.visible = q > 0 && q < 1; at(q, m.position); });
  });

  if (but) {
    const s = calm ? 1 : 1 - Math.exp(-dt * 4.5);
    tmp.subVectors(but.p, ctl.target).multiplyScalar(s); ctl.target.add(tmp); cam.position.add(tmp);
    cam.zoom += (but.z - cam.zoom) * s; cam.updateProjectionMatrix();
    if (ctl.target.distanceTo(but.p) < .02 && abs(cam.zoom - but.z) < .003) but = null;
  }
  ctl.update();
  tmp.copy(ctl.target).clamp(V(-32, -12, -32), V(24, 18, 28)).sub(ctl.target); ctl.target.add(tmp); cam.position.add(tmp);
  cam.updateMatrixWorld();

  document.body.classList.toggle('pres', cam.zoom > 1.3);
  tags.forEach((t, i) => {
    const ag = AGENTS[i], e = reunion || ag.k > 0 ? ag.e : 0;
    tmp.copy(ag.r.g.position); tmp.y += 4.3; tmp.lerpVectors(ag.faite, tmp, e).project(cam);
    t.style.transform = `translate(${bord(t, (tmp.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - tmp.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`;
  });
  renderer.render(scene, cam);
  requestAnimationFrame(image);
}
image(); $('load').hidden = true;
}
