// CropWork Pro : survol 3D de la ferme pilote par le defilement
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { tracteur, dechaumeur, presse, benne, botte, hangar } from './engins.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const racine = document.documentElement, scene2 = $('.scene'), toile = $('#toile'), vol = $('#vol'), coque = $('#coque');
const lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mel = (a, b, t) => a + (b - a) * t, borne = (x, a, b) => Math.min(b, Math.max(a, x));
const calme = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- formulaires, menu ---------- */
for (const [id, msg] of [['#f-tarifs', 'Aperçu : l’envoi sera branché avec votre adresse.'], ['#f-contact', 'Aperçu : l’envoi sera branché avec votre adresse.']])
  $(id).addEventListener('submit', e => { e.preventDefault(); $(id + ' .retour').textContent = msg; });
addEventListener('scroll', () => $('.haut').classList.toggle('plein', scrollY > innerHeight * .5), { passive: true });

/* ---------- etapes : camera (x est, y nord, z altitude), champ, decalage du sujet ---------- */
// dx : le sujet glisse vers la droite pour laisser la place au texte ; dy : vers le haut sur telephone
const ARRETS = [
  { p: [81, -108, 34], v: [-15, -22, 8], f: 31, dx: 0, dy: -.02, b: .00065 },
  { p: [30, -520, 330], v: [-20, -45, 0], f: 34, dx: .1, dy: .1, b: .00028 },
  { suit: true, p: [34, -30, 13.5], v: [-5, 5, 1], f: 30, dx: .15, dy: .12, b: .0007 },
  { p: [-85, -560, 330], v: [-75, -20, 0], f: 34, dx: .13, dy: .1, b: .0003 },
  { p: [-246, 44, 9.5], v: [-286, 98, 1], f: 30, dx: .16, dy: .12, b: .0008 },
  { p: [-309, -10, 14], v: [-271, 22, -2.2], p2: [-297, 16, 3.6], v2: [-276, 23.4, -2.3], f: 32, dx: .13, dy: .1, b: .0007 },
  { p: [-256.5, -1, 3.4], v: [-257, 20, 1.5], f: 32, dx: .1, dy: .02, b: .0007 },
  { p: [-225, -35, 8.5], v: [-243, -3, 1.6], f: 30, dx: .16, dy: .12, b: .0008 },
  { p: [35, -52, 1010], v: [35, -51, 0], f: 30, dx: .18, dy: .13, b: .00006 },
];
// cadrages propres au telephone tenu debout
const ETROIT = { 1: { p: [10, -640, 440], v: [-5, -60, 0] }, 3: { p: [-85, -800, 560], v: [-85, -40, 0] }, 7: { p: [-219, -50, 13], v: [-242.5, -2, 1.4] } };
const N = ARRETS.length - 1;
// les scenes longues (equipe, batiment, passeport) recoivent plus de defilement
const PLUS = { 3: 1.7, 4: 1.6, 5: 1, 6: .9 }, REPERES = [[0, 0]]; for (let i = 0, u = 0, d = 0; i <= N; i++) { const a = Math.max(0, i - .36), b = Math.min(N, i + .36); u += a - d; REPERES.push([u, a]); u += b - a + (PLUS[i] || 0); REPERES.push([u, b]); d = b; }
const LONG = REPERES.at(-1)[0], suivre = (x, de, vers) => { for (let i = 1; i < REPERES.length; i++) if (x <= REPERES[i][de]) { const p = REPERES[i - 1], q = REPERES[i], l = q[de] - p[de]; return l ? p[vers] + (q[vers] - p[vers]) * (x - p[de]) / l : q[vers]; } return REPERES.at(-1)[vers]; };
vol.style.height = LONG * 150 + 100 + 'vh'; vol.dataset.reperes = JSON.stringify(REPERES); [...vol.querySelectorAll(':scope>i')].forEach((e, i) => { e.style.top = suivre(i, 1, 0) * 150 + 'vh'; });
let but = 0, t = 0, W = 1, H = 1, etroit = false, visible = true;
const lireDefilement = () => { const r = vol.getBoundingClientRect(); but = suivre(borne(-r.top / (r.height - innerHeight), 0, 1) * LONG, 0, 1); visible = r.bottom > 0; };
const local = i => borne((t - (i - .36)) / .72, 0, 1); // avancement dans l'arret i

$$('[data-va]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const r = vol.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + (r.height - innerHeight) * suivre(+a.dataset.va, 1, 0) / LONG, behavior: calme.matches ? 'auto' : 'smooth' }); }));

/* ---------- chargement ---------- */
const suivi = { recu: 0, total: 7.6e6 };
async function octets(url) { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const l = r.body.getReader(), m = []; for (;;) { const { done, value } = await l.read(); if (done) break; m.push(value); suivi.recu += value.length; $('#pct').textContent = Math.min(99, Math.round(suivi.recu / suivi.total * 100)); } return new Blob(m); }
const json = async u => JSON.parse(await (await octets(u)).text());
async function texture(u, couleur = true) { const im = await createImageBitmap(await octets(u), { imageOrientation: 'flipY', premultiplyAlpha: 'none' }); const x = new THREE.Texture(im); x.flipY = false; x.colorSpace = couleur ? THREE.SRGBColorSpace : THREE.NoColorSpace; x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; x.needsUpdate = true; return x; }

demarrer().catch(e => { console.error('3D indisponible', e); racine.classList.add('sans3d'); vol.style.height = ''; $$('.textes article').forEach(a => a.classList.add('la')); });

async function demarrer() {
  const rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance' });
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', 'vec3 CustomToneMapping(vec3 color){color=AgXToneMapping(color);float g=dot(color,vec3(.2126,.7152,.0722));color=max(mix(vec3(g),color,1.22),0.);return pow(color,vec3(1.13))*1.09;}');
  rendu.toneMapping = THREE.CustomToneMapping; rendu.toneMappingExposure = 1.55; rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap;
  const A = 'assets/', [T, M, tPres, tChaume, tLab, tCour, tLoin, tLum, tTeinte] = await Promise.all([json(A + 'terrain.json'), json(A + 'modeles.json'), texture(A + 'near.webp'), texture(A + 'chaume.webp'), texture(A + 'laboure.webp'), texture(A + 'cour.webp'), texture(A + 'loin.webp'), texture(A + 'lumiere.webp'), texture(A + 'teinte.png')]);
  const ani = rendu.capabilities.getMaxAnisotropy(); for (const x of [tPres, tChaume, tLab, tCour, tLoin]) x.anisotropy = Math.min(8, ani); tLum.channel = 1;

  const monde = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 1, 9000); monde.fog = new THREE.FogExp2('#DFD8C8', .0006);
  const v3 = (x, y, z) => new THREE.Vector3(x, z, -y); // repere carte vers repere 3D
  const alti = (x, y) => { const g = T.pres, u = borne((x - g.o) / g.pas, 0, g.n - 1.001), v = borne((y - g.o) / g.pas, 0, g.n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, h = (p, q) => g.h[q * g.n + p] / 100; return mel(mel(h(i, j), h(i + 1, j), a), mel(h(i, j + 1), h(i + 1, j + 1), a), b); };

  /* ciel */
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(8000, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){float h=normalize(d).y;vec3 c=mix(vec3(.875,.845,.785),vec3(.79,.845,.875),smoothstep(-.01,.13,h));c=mix(c,vec3(.55,.69,.80),smoothstep(.1,.55,h));gl_FragColor=vec4(c,1.);}' })); monde.add(ciel);

  /* lumieres pour les objets ; le sol a sa lumiere precalculee */
  const dirSoleil = v3(-.88, -.30, .40).normalize(), soleil = new THREE.DirectionalLight(new THREE.Color(1, .85, .64), 6.2); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.normalBias = .05; soleil.shadow.bias = -.0006; soleil.shadow.radius = 2.5; monde.add(soleil, soleil.target, new THREE.HemisphereLight(new THREE.Color(.62, .75, 1), new THREE.Color(.42, .36, .22), 1.9));
  { const env = new THREE.Scene(); env.add(ciel.clone()); const sol = new THREE.Mesh(new THREE.CircleGeometry(5000, 24), new THREE.MeshBasicMaterial({ color: '#6E6046' })); sol.rotation.x = -Math.PI / 2; sol.position.y = -6; env.add(sol); const p = new THREE.PMREMGenerator(rendu); monde.environment = p.fromScene(env, 0, .1, 9000).texture; monde.environmentIntensity = .55; }

  /* ---------- sol ---------- */
  const U = { uTeinte: { value: tTeinte }, uForce: { value: 0 }, uRayon: { value: 0 }, uCentre: { value: new THREE.Vector2(20, -42) }, uS: { value: 0 }, uLab: { value: tLab }, uBruit: { value: 1 } };
  const matSol = (map, travail) => { const m = new THREE.MeshBasicMaterial({ map, lightMap: tLum, lightMapIntensity: 1.6 * Math.PI }); m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;' + (travail ? 'attribute vec2 rs;varying vec2 vRS;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=vec2(position.x,-position.z);' + (travail ? 'vRS=rs;' : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vP;uniform sampler2D uTeinte,uLab;uniform float uForce,uRayon,uS;uniform vec2 uCentre;${travail ? 'varying vec2 vRS;' : ''}
float ha(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float br(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ha(i),ha(i+vec2(1,0)),f.x),mix(ha(i+vec2(0,1)),ha(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
${travail ? `{float j=(br(vP*2.6)-.5)*.5;float a=1.-smoothstep(0.,.3,vRS.x+j*.6-${(T.DR - 2.7).toFixed(2)});float b=(1.-smoothstep(0.,.3,vRS.x+j*.6-${(T.DR + 2.7).toFixed(2)}))*(1.-smoothstep(-.3,.3,vRS.y+j-uS));vec3 l=texture2D(uLab,vMapUv).rgb;diffuseColor.rgb=mix(diffuseColor.rgb,l,max(a,b));}` : ''}
{float dd=length(vViewPosition0);float pres=1.-smoothstep(40.,190.,dd);diffuseColor.rgb*=1.+pres*(.30*(br(vP*5.)-.5)+.34*(br(vP*15.)-.5));
vec4 tt=texture2D(uTeinte,vP/1000.+.5);float r=length(vP-uCentre);float av=1.-smoothstep(uRayon-70.,uRayon,r);diffuseColor.rgb=mix(diffuseColor.rgb,tt.rgb*.62,tt.a*uForce*av);}`).replace('void main() {', 'varying vec3 vViewPosition0;\nvoid main() {');
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vViewPosition0;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvViewPosition0=mvPosition.xyz;'); }; m.customProgramCacheKey = () => 'sol' + !!travail; return m; };
  const PATCH = [{ x: -185, y: -210, t: 340, map: tChaume, travail: true }, { x: -385, y: -40, t: 200, map: tCour }];
  function nappe(g, x0, y0, n, pas, uv, garde) { const p = [], a = [], b = [], idx = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = x0 + i * pas, y = y0 + j * pas; p.push(x, alti(x, y), -y); a.push(...uv(x, y)); b.push(x / 1000 + .5, y / 1000 + .5); } for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { if (garde && !garde(x0 + (i + .5) * pas, y0 + (j + .5) * pas)) continue; const k = j * n + i; idx.push(k, k + 1, k + n + 1, k, k + n + 1, k + n); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(a, 2)); g.setAttribute('uv1', new THREE.Float32BufferAttribute(b, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }
  const horsPatch = (x, y) => !PATCH.some(q => x > q.x && x < q.x + q.t && y > q.y && y < q.y + q.t);
  monde.add(new THREE.Mesh(nappe(new THREE.BufferGeometry(), -500, -500, 201, 5, (x, y) => [x / 1000 + .5, y / 1000 + .5], horsPatch), matSol(tPres)));
  for (const q of PATCH) { const g = nappe(new THREE.BufferGeometry(), q.x, q.y, q.t / 5 + 1, 5, (x, y) => [(x - q.x) / q.t, (y - q.y) / q.t]); if (q.travail) { const rs = []; T.rs.r.forEach((r, i) => rs.push(r, T.rs.s[i])); g.setAttribute('rs', new THREE.Float32BufferAttribute(rs, 2)); } monde.add(new THREE.Mesh(g, matSol(q.map, q.travail))); }
  const ombre = new THREE.Mesh(nappe(new THREE.BufferGeometry(), -500, -500, 201, 5, () => [0, 0]), new THREE.ShadowMaterial({ color: '#10161C', opacity: .62, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); ombre.receiveShadow = true; monde.add(ombre);
  { const L = T.loin, p = [], a = [], idx = []; for (let j = 0; j < L.n; j++) for (let i = 0; i < L.n; i++) { const x = L.o + i * L.pas, y = L.o + j * L.pas; p.push(x, L.h[j * L.n + i] / 100 - .6, -y); a.push(i / (L.n - 1), j / (L.n - 1)); if (i < L.n - 1 && j < L.n - 1 && !(Math.abs(x + 15) < 478 && Math.abs(y + 15) < 478)) { const k = j * L.n + i; idx.push(k, k + 1, k + L.n + 1, k, k + L.n + 1, k + L.n); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(a, 2)); g.setIndex(idx); monde.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tLoin, color: new THREE.Color(1.16, 1.06, .95) }))); const fond = new THREE.Mesh(new THREE.CircleGeometry(8000, 40), new THREE.MeshBasicMaterial({ color: '#8E8762' })); fond.rotation.x = -Math.PI / 2; fond.position.y = -26; monde.add(fond); }

  /* ---------- arbres ---------- */
  const geoDe = m => { const g = new THREE.BufferGeometry(), p = m.p.slice(); for (let i = 0; i < p.length; i += 3) { const y = p[i + 1]; p[i + 1] = p[i + 2]; p[i + 2] = -y; } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(m.c, 3)); g.setIndex(m.i); g.computeVertexNormals(); return g; };
  const matArbre = new THREE.MeshLambertMaterial({ vertexColors: true }); matArbre.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=(instanceMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vO;float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.30+.80*n3(vO*1.7)+.55*n3(vO*4.6)+.45*n3(vO*11.);').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nfloat pr=1.-smoothstep(90.,320.,length(vViewPosition));vec3 bn=vec3(n3(vO*3.3),n3(vO*3.3+7.),n3(vO*3.3+13.))-.5+.7*(vec3(n3(vO*8.),n3(vO*8.+7.),n3(vO*8.+13.))-.5);if(pr>.01&&dot(normalize(vViewPosition),normal)<pr*(.62*n3(vO*7.)-.02))discard;normal=normalize(normal+bn*1.5*(.35+.65*pr));'); };
  { const pres = (x, y) => Math.min(Math.hypot(x - 10, y + 20) - 60, Math.hypot(x + 262, y - 60)) < 175, lots = {}; T.arbres.forEach(([x, y, s], i) => { const loin = !pres(x, y); if (loin && innerWidth < 820 && i % 2) return; const k = loin ? 'loin' + i % 2 : 'arbre' + i % 4; (lots[k] ??= []).push([x, y, s, i]); }); const O = new THREE.Object3D(), c = new THREE.Color();
    for (const k in lots) { const im = new THREE.InstancedMesh(geoDe(M[k]), matArbre, lots[k].length); lots[k].forEach(([x, y, s, i], n) => { const z = Math.max(Math.abs(x), Math.abs(y)) < 498 ? alti(x, y) : loinAlt(x, y); O.position.set(x, z - .05 * s, -y); O.scale.set(s, s * (.9 + (i * 7 % 10) / 40), s); O.rotation.y = i * 1.7 % 6.28; O.updateMatrix(); im.setMatrixAt(n, O.matrix); const a = (i * 13 % 17) / 17; c.setRGB(.050 + .045 * a, .072 + .040 * a, .018 + .012 * a); im.setColorAt(n, c); }); im.computeBoundingSphere(); monde.add(im); } }
  function loinAlt(x, y) { const g = T.loin, u = borne((x - g.o) / g.pas, 0, g.n - 1.001), v = borne((y - g.o) / g.pas, 0, g.n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, h = (p, q) => g.h[q * g.n + p] / 100; return mel(mel(h(i, j), h(i + 1, j), a), mel(h(i, j + 1), h(i + 1, j + 1), a), b); }

  /* ---------- engins ---------- */
  const base = new THREE.Matrix4();
  function caler(o, x, y, cap, e = 1) { const d = 1.6, n = new THREE.Vector3(-(alti(x + d, y) - alti(x - d, y)) / (2 * d), 1, (alti(x, y + d) - alti(x, y - d)) / (2 * d)).normalize(), a = new THREE.Vector3(Math.cos(cap), 0, -Math.sin(cap)); a.addScaledVector(n, -a.dot(n)).normalize(); const b = new THREE.Vector3().crossVectors(a, n); base.makeBasis(a, n, b); o.quaternion.setFromRotationMatrix(base); o.position.set(x, alti(x, y), -y); o.scale.setScalar(e); }
  const attelage = (outil, dx, c) => { const g = new THREE.Group(), tr = tracteur(c); g.add(tr); if (outil) { outil.position.x = dx; g.add(outil); } g.userData.roues = tr.userData.roues; monde.add(g); return g; };
  const T1 = attelage(dechaumeur(), -3.4), T2 = attelage(dechaumeur(4.4), -3.4, '#2F5F3C'), T3 = attelage(benne(), -4.9, '#A63D24');
  caler(T2, -128, 205, 1.3, 1.12); caler(T3, 25, -160, -.6, 1.12);
  const cour = [[tracteur('#2F5F3C'), -249, -6, 1.12], [presse(), -243.2, -4.4, 1.08], [benne(), -237, -3, 1.08], [dechaumeur(4.6), -255.5, -4.8, 1]]; cour.forEach(([o, x, y, e]) => { caler(o, x, y, -1.18, e); monde.add(o); });
  const etable = hangar(); etable.position.copy(v3(-262, 21, alti(-262, 21) - .1)); etable.rotation.y = -.42; monde.add(etable);
  for (const [x, y, z, a] of [[-279, 8, 0, .3], [-279.4, 9.4, 0, .3], [-278.8, 8.6, .95, .34], [-281.6, 7.3, 0, .3]]) { const b = botte(); b.position.copy(v3(x, y, alti(x, y) + z)); b.rotation.y = a; monde.add(b); }
  const trajet = s => { const u = borne((s - T.s0) / T.ds, 0, T.trace.length - 1.001), i = u | 0, a = u - i, p = T.trace[i], q = T.trace[i + 1]; return [mel(p[0], q[0], a), mel(p[1], q[1], a), mel(p[2], q[2], a)]; };

  /* ---------- troupeau et cloture ---------- */
  const matVache = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), gB = geoDe(M.vache_broute), gD = geoDe(M.vache_debout); const vaches = [];
  [[-283, 92, .4, 0], [-290, 99, 2.5, 0], [-277, 103, -.5, 1], [-296, 90, 1.2, 0], [-286, 110, 3.4, 0], [-300, 106, .2, 1], [-272, 91, 2.9, 0], [-293, 119, -1, 0], [-308, 97, 1.9, 0], [-279, 117, .9, 0], [-268, 108, 3.9, 0], [-303, 123, 2.6, 1]].forEach(([x, y, a, d], i) => { const m = new THREE.Mesh(d ? gD : gB, matVache); m.castShadow = true; caler(m, x, y, a, .98 + (i % 3) * .07); m.userData = { x, y, a, i }; monde.add(m); vaches.push(m); });
  // lot de broutards en stabulation, sans cage a l'interieur
  const jeune = (x, z, a, d, e) => { const m = new THREE.Mesh(d ? gD : gB, matVache); m.castShadow = true; m.position.set(x, .26, z); m.rotation.y = a; m.scale.setScalar(e); etable.add(m); return m; };
  [[-9.6, 4.3, -1.5, 1, .74], [-7.4, 3.9, -1.8, 1, .70], [-5, 1.2, .4, 0, .72], [-3.4, 4.4, -1.4, 1, .76], [-1.300, 3.8, -1.7, 1, .69], [.6, .6, 2.9, 0, .72], [1.9, 4.200, -1.300, 1, .73], [-8.4, -1.4, 3.3, 0, .71], [-2.2, -1.900, .2, 1, .70], [3.6, -1.2, -2.3, 0, .73], [9.900, .4, -2.6, 1, .71], [-10.4, .6, -.6, 0, .7]].forEach(q => jeune(...q));
  // parc de contention exterieur, contre le pignon ouest : enclos, box de tri, couloir le long du mur et cage de pesee
  const ct = Math.cos(-.42), sn = Math.sin(-.42), versCarte = (x, z) => [-262 + x * ct + z * sn, 21 + x * sn - z * ct], auParc = (x, z, h) => { const [a, b] = versCarte(x, z); return v3(a, b, alti(a, b) + h); };
  { const G = '#B4BAB6', V = '#1E5B3A', pieces = [], O = new THREE.Object3D(), haut = new THREE.Vector3(0, 1, 0);
    const barre = (a, b, w, h = w, c = G) => { O.position.copy(a).add(b).multiplyScalar(.5); O.up.copy(Math.abs(b.y - a.y) > a.distanceTo(b) * .9 ? new THREE.Vector3(1, 0, 0) : haut); O.lookAt(b); O.scale.set(w, h, a.distanceTo(b)); O.updateMatrix(); pieces.push([O.matrix.clone(), c]); };
    const poteau = (x, z, h = 1.75, c = G, w = .1) => barre(auParc(x, z, -.1), auParc(x, z, h), w, w, c);
    const cloture = (x1, z1, x2, z2, tole) => { const n = Math.max(1, Math.round(Math.hypot(x2 - x1, z2 - z1) / 3.4)); for (let i = 0; i < n; i++) { const A = [mel(x1, x2, i / n), mel(z1, z2, i / n)], B = [mel(x1, x2, (i + 1) / n), mel(z1, z2, (i + 1) / n)]; poteau(...A); poteau(...B); if (tole) { barre(auParc(...A, .62), auParc(...B, .62), .04, .95); for (const h of [1.3, 1.58]) barre(auParc(...A, h), auParc(...B, h), .05); } else for (const h of [.3, .55, .8, 1.05, 1.3, 1.58]) barre(auParc(...A, h), auParc(...B, h), .05); } };
    cloture(-21.4, -8.6, -21.4, 9.2); cloture(-21.4, -8.6, -12.5, -8.6); cloture(-21.4, 9.2, -12.5, 9.2); // enclos
    cloture(-12.5, -5, -12.5, 9.2); cloture(-13.5, -1.2, -13.5, 1.5, true); cloture(-13.5, 4.5, -13.5, 9.2); // couloir
    cloture(-16.6, -5, -16.6, -1.8, true); cloture(-16.6, -5, -12.5, -5, true); cloture(-16.6, -1.8, -14.9, .2); cloture(-16.6, -8.6, -16.6, -5); // box de tri et portillons
    // cage de pesee : plateau, montants verts, portes a guillotine, afficheur
    const z0 = 1.65, z1 = 4.35, xa = -12.5, xb = -13.5; barre(auParc(-13, z0, .06), auParc(-13, z1, .06), 1, .12, '#6E746F');
    for (const x of [xa, xb]) { for (const z of [z0, z1]) poteau(x, z, 2.35, V, .12); for (const h of x === xb ? [.4, 1.62] : [.4, .8, 1.2, 1.62]) barre(auParc(x, z0, h), auParc(x, z1, h), .05, .05, h > 1.6 ? V : G); }
    for (const z of [z0, z1]) { barre(auParc(xa, z, 2.35), auParc(xb, z, 2.35), .12, .12, V); for (const x of [-12.7, -13, -13.3]) barre(auParc(x, z, .15), auParc(x, z, 2.3), .045); }
    poteau(-13.75, 1.2, 1.7, G, .07); barre(auParc(-13.75, .95, 1.85), auParc(-13.75, 1.45, 1.85), .14, .36, '#22282A'); barre(auParc(-13.83, 1.01, 1.88), auParc(-13.83, 1.39, 1.88), .02, .2, '#F0774A');
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .42, metalness: .35 }), pieces.length), c = new THREE.Color(); pieces.forEach(([m, k], i) => { im.setMatrixAt(i, m); im.setColorAt(i, c.set(k)); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; monde.add(im);
    const bete = (x, z, dx, dz, d, e, h = 0) => { const m = new THREE.Mesh(d ? gD : gB, matVache), [a, b] = versCarte(x, z); m.castShadow = true; caler(m, a, b, Math.atan2(dx * sn - dz * ct, dx * ct + dz * sn), e); m.position.y += h; monde.add(m); };
    bete(-13, 2.8, 0, 1, 1, .74, .12); bete(-13, -.9, 0, 1, 1, .72); [[-18.6, -5.6, .5, 1, 1], [-19.2, -1.6, .2, 1, 0], [-17.9, 1.9, .9, -.5, 1], [-19.6, 4.6, .4, -1, 1], [-16.6, 5.9, -1, -.6, 0], [-14.8, -3.4, .5, 1, 1]].forEach(([x, z, dx, dz, d], i) => bete(x, z, dx, dz, d, .7 + i % 3 * .03)); }
  { const P = T.parcelles.find(p => p.id === 142).ring, pos = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d / 4.5)); for (let k = 0; k < n; k++) { const x = mel(a[0], b[0], k / n), y = mel(a[1], b[1], k / n); if (Math.hypot(x + 262, y - 60) < 190 && Math.hypot(x + 235, y + 6) > 24) pos.push([x, y]); } } const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(.06, .07, 1.35, 6), new THREE.MeshLambertMaterial({ color: '#6B5840' }), pos.length), m = new THREE.Matrix4(); pos.forEach(([x, y], i) => { m.makeTranslation(x, alti(x, y) + .62, -y); im.setMatrixAt(i, m); }); monde.add(im); }

  /* ---------- contours des parcelles, liaisons de l'equipe ---------- */
  const lignes = []; function ligne(pts, coul, ep, op = 1) { const g = new LineGeometry(); g.setPositions(pts.flatMap(p => [p.x, p.y, p.z])); const m = new LineMaterial({ color: coul, linewidth: ep, dashed: true, transparent: true, opacity: op, dashSize: 1, gapSize: 1e6, fog: false }); m.toneMapped = false; const l = new Line2(g, m); l.computeLineDistances(); let L = 0; for (let i = 1; i < pts.length; i++) L += pts[i].distanceTo(pts[i - 1]); l.userData.L = L; l.trace = q => { l.visible = q > .001; m.dashSize = Math.max(.001, L * 1.001 * q); }; l.renderOrder = 3; l.trace(0); monde.add(l); lignes.push(l); return l; }
  const contours = T.parcelles.map((P, i) => { const r = P.ring.concat([P.ring[0]]).map(([x, y]) => v3(x, y, alti(x, y) + 1.1)); return { P, l: ligne(r, P.id === 193 ? '#E5673A' : '#FFFFFF', P.id === 193 ? 4.5 : 2.4), i }; });
  const FERME = [-247, 7], arc = (a, b, h) => { const p = []; for (let i = 0; i <= 60; i++) { const k = i / 60; p.push(v3(mel(a[0], b[0], k), mel(a[1], b[1], k), mel(alti(...a), alti(...b), k) + 4 + h * 4 * k * (1 - k))); } return p; };
  const pTil = trajet(74), arcs = [[[pTil[0], pTil[1]], 58], [[-128, 205], 40], [[25, -160], 52]].map(([b, h]) => { const p = arc(FERME, b, h); return { p, l: ligne(p, '#F0774A', 4) }; });
  const billes = arcs.map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: '#FFFFFF', toneMapped: false, fog: false })); m.renderOrder = 4; monde.add(m); return m; });
  const guide = ligne(T.trace.filter((_, i) => i % 2 === 0 && i > 36).map(([x, y]) => v3(x, y, alti(x, y) + .35)), '#F0774A', 3.5, .95);

  /* ---------- etiquettes ---------- */
  const boite = $('#etiquettes'), etis = [];
  const eti = (arret, pos, html, de, a, o = {}) => { const e = document.createElement('div'); e.className = 'eti ' + (o.cl || ''); const h = innerWidth <= 820 ? o.hm ?? o.h : o.h; if (h) e.style.setProperty('--h', h + 'px'); e.innerHTML = '<div>' + html + '</div>'; boite.append(e); etis.push({ e, arret, pos, de, a, ...o }); return e; };
  for (const { P, i } of contours) if ([193, 234, 195, 56, 59, 142, 316].includes(P.id)) eti(1, () => v3(P.c[0], P.c[1], alti(...P.c)), `<b>${P.nom}</b>${String(P.ha.toFixed(1)).replace('.', ',')} ha · ${P.culture}`, .18 + .06 * i, 1.2, { cl: 'nu' + ([195, 56, 316].includes(P.id) ? ' sec' : '') });
  const surT1 = (dx, dz) => () => { const p = T1.position.clone(); p.y += dz; return p.add(new THREE.Vector3(dx, 0, 0).applyQuaternion(T1.quaternion)); };
  eti(2, surT1(-.5, 3.4), '<b>Déchaumage en cours</b>Mathis · Déchaumeur 5 m · 8 cm', .12, 1.2, { h: 54 });
  eti(2, () => { const x = T1.position.x + 13, y = -T1.position.z + 15; return v3(x, y, alti(x, y)); }, '<b>Les Tilleuls</b><span id="fait">0,0</span> ha faits sur 5,0', .4, 1.2, { h: 30, cl: 'sec' });
  const posFerme = () => v3(FERME[0], FERME[1], alti(...FERME) + 6);
  eti(3, posFerme, '<b>Vous</b>à la ferme', 0, .13, { h: 34 }); eti(3, () => v3(pTil[0], pTil[1], alti(pTil[0], pTil[1]) + 5), '<b>Mathis</b>Les Tilleuls', .02, .13, { h: 34 });
  eti(3, () => v3(-128, 205, alti(-128, 205) + 4), '<b>Julie</b>Les Hautes Bornes', .04, .13, { h: 24, cl: 'sec' }); eti(3, () => v3(25, -160, alti(25, -160) + 4), '<b>Karim</b>Le Colombier', .06, .13, { h: 24, cl: 'sec' });
  const surV = i => () => { const p = vaches[i].position.clone(); p.y += 1.7; return p; };
  eti(4, surV(0), '<b>Vaches allaitantes</b>25 animaux · au pré depuis 12 jours', .04, .32, { h: 86 });
  eti(4, surV(3), '<b>Changement de pré</b>Vendredi · vers La Noue', .12, .32, { h: 84, hm: 120 });
  const dansEtable = (x, y, z) => () => etable.localToWorld(new THREE.Vector3(x, y, z));
  eti(5, dansEtable(-5, 3.4, 6.9), '<b>Lot Broutards</b>22 animaux · 8 au parc', .05, .36, { h: 30, hm: 74 });
  eti(5, () => auParc(-13, 3, 2.4), '<b>Pesée : <span id="kg">0</span> kg</b>GMQ : 1 200 g/j<svg width="132" height="34" viewBox="0 0 132 34" fill="none"><path d="M2 31C20 28 30 25 46 22S80 14 96 10 118 5 128 4" stroke="#1E5B3A" stroke-width="3" stroke-linecap="round"/><circle cx="128" cy="4" r="4" fill="#D9653B"/></svg>', .42, 1.2, { h: 64, hm: 60 });
  eti(5, () => auParc(-14.8, -3.4, 1.4), '<b>Parc de contention</b>8 broutards à peser', .2, 1.2, { h: 70, cl: 'sec' });
  eti(7, () => { const p = cour[0][0].position.clone(); p.y += 3.6; return p; }, '<b>Tracteur 150 ch</b>4 120 h · vidange à 4 200 h', .1, 1.2, { h: 74 });
  eti(7, () => { const p = cour[1][0].position.clone(); p.y += 2.4; return p; }, '<b>Presse</b>Entretien fait le 2 décembre', .32, 1.2, { h: 128, cl: 'sec' });
  eti(7, () => { const p = cour[2][0].position.clone(); p.y += 2.6; return p; }, '<b>Benne 18 t</b>À jour', .5, 1.2, { h: 34 });
  /* passeport : un telephone passe au-dessus du document, le cadre, le lit et remplit la fiche */
  const papier = '<div class="papier"><img src="assets/passeport.webp" alt=""></div>';
  const scan = document.createElement('div'); scan.className = 'scan'; scan.setAttribute('aria-hidden', 'true');
  scan.innerHTML = papier + '<div class="appareil"><div class="ecran"><div class="viseur">' + papier + '<div class="voile"></div><div class="cadre"><i></i><i></i><i></i><i></i><em></em></div><p class="titre">Scanner un passeport</p><p class="aide"><span>Cadrez le passeport</span><span>Lecture en cours…</span><span>Passeport reconnu</span></p><b class="declic"></b></div><div class="fiche"><h3>Nouvel animal</h3><dl><dt>N° national</dt><dd>FR 71 1256 7891</dd><dt>Race</dt><dd>Charolais</dd><dt>Sexe</dt><dd>Mâle</dd><dt>Né le</dt><dd>04/06/1998</dd><dt>Mère</dt><dd>FR 71 1234 5679</dd></dl><p class="ok"><span>Ajouter l’animal</span><span>Animal ajouté</span></p></div><div class="flash"></div></div></div>';
  boite.after(scan); const papiers = [...scan.querySelectorAll('.papier')], appareil = scan.querySelector('.appareil'), cadre = scan.querySelector('.cadre'), fiche = scan.querySelector('.fiche'), flash = scan.querySelector('.flash'), aides = [...scan.querySelectorAll('.aide span')], champs = [...scan.querySelectorAll('dd')], oks = [...scan.querySelectorAll('.ok span')], laser = scan.querySelector('.cadre em');
  const un = (l, n) => l.forEach((e, j) => e.classList.toggle('la', j === n));
  function passeport(q, la) {
    scan.classList.toggle('la', la); if (!la) return;
    const w = scan.clientWidth, h = scan.clientHeight, pw = papiers[0].offsetWidth, ph = papiers[0].offsetHeight, aw = appareil.offsetWidth, ah = appareil.offsetHeight, px = (w - pw) / 2, py = (h - ph) / 2, e = lisse(.04, .30, q);
    const ax = mel(w - aw * .55, (w - aw) / 2, e), ay = mel(h * .34, (h - ah) / 2, e); appareil.style.transform = `translate(${ax}px,${ay}px) rotate(${mel(9, 0, e)}deg)`;
    papiers[0].style.transform = `translate(${px}px,${py}px) rotate(-6deg)`; const z = (aw - 18) * .86 / pw; papiers[1].style.width = pw + 'px'; papiers[1].style.transform = `translate(${px - ax - 9}px,${py - ay - 9}px) rotate(${mel(-6, 0, lisse(.28, .36, q))}deg) scale(${mel(1, z, lisse(.24, .36, q))})`;
    cadre.classList.toggle('pris', q > .36); const lec = lisse(.38, .56, q); laser.style.opacity = q > .37 && q < .575 ? 1 : 0; laser.style.transform = `translateY(${lec * cadre.clientHeight}px)`; un(aides, q < .37 ? 0 : q < .57 ? 1 : 2); flash.style.opacity = q > .57 && q < .64 ? 1 - lisse(.575, .635, q) : 0; fiche.style.transform = `translateY(${(1 - lisse(.62, .72, q)) * 103}%)`; champs.forEach((c, n) => c.classList.toggle('la', q > .70 + n * .025)); un(oks, q > .9 ? 1 : 0); oks[0].parentNode.classList.toggle('fait', q > .9);
  }

  /* equipe : la tache part du telephone du patron, arrive chez le salarie, revient faite */
  const duo = document.createElement('div'); duo.className = 'duo'; duo.setAttribute('aria-hidden', 'true');
  duo.innerHTML = `<i class="fil"><b></b></i>
<div class="tel pat"><span class="role">Patron</span><div class="ecran"><div class="notif"><b>Mathis a terminé</b>Déchaumage · Les Tilleuls</div>
<div class="page saisie"><h3>Nouvelle tâche</h3><label>Travail</label><p>Déchaumage</p><label>Parcelle</label><p>Les Tilleuls · 5,0 ha</p><label>Pour</label><p>Mathis</p><label>Quand</label><p>Aujourd’hui</p><div class="cta">Envoyer à Mathis</div><u class="doigt"></u></div>
<div class="page plan"><h3>Planning</h3><small>Aujourd’hui</small><div class="tache"><b>Déchaumage</b>Les Tilleuls · Mathis<em><span>Envoyée</span><span>Faite à 16 h 40</span></em></div><small>Demain</small><div class="tache"><b>Pressage</b>Les Hautes Bornes · Julie<em class="gris"><span class="la">Prévue</span></em></div></div></div></div>
<div class="tel sal"><span class="role s">Salarié</span><div class="ecran"><div class="notif"><b>Nouvelle tâche</b>Déchaumage · Les Tilleuls</div>
<div class="page"><h3>Mes tâches</h3><small>Mathis · aujourd’hui</small><div class="vide">Rien de prévu pour l’instant</div><div class="tache neuve"><b>Déchaumage</b>Les Tilleuls · 5,0 ha<br>Déchaumeur 5 m · 8 cm<div class="cta"><span>Valider la tâche</span><span>Fait à 16 h 40</span></div></div><u class="doigt"></u></div></div></div>`;
  boite.after(duo); const d$ = q => duo.querySelector(q), pat = d$('.pat'), sal = d$('.sal'), fil = d$('.fil'), pt = d$('.fil b'), saisies = [...duo.querySelectorAll('.saisie p')], [n1, n2] = duo.querySelectorAll('.notif'), doigts = duo.querySelectorAll('.doigt'), neuve = d$('.neuve'), vide = d$('.vide'), statut = [...duo.querySelectorAll('.plan .tache:nth-of-type(1) em span')], bouts = [...neuve.querySelectorAll('.cta span')], envoi = d$('.saisie .cta');
  const appui = (e, bouton, q, a) => { const z = lisse(a - .035, a, q) * (1 - lisse(a + .02, a + .045, q)); e.style.opacity = z; const p = e.parentNode.getBoundingClientRect(), b = bouton.getBoundingClientRect(), k = e.parentNode.offsetWidth / p.width; e.style.transform = `translate(${(b.left + b.width / 2 - p.left) * k - 22}px,${(b.top + b.height / 2 - p.top) * k - 22 + (1 - lisse(a - .035, a, q)) * 40}px) scale(${1.25 - .3 * lisse(a - .012, a, q) * (1 - lisse(a + .005, a + .02, q))})`; bouton.classList.toggle('presse', q > a - .004 && q < a + .018); };
  function equipe(q, la) {
    duo.classList.toggle('la', la); if (!la) return; const w = duo.clientWidth, h = duo.clientHeight, lw = pat.offsetWidth, lh = pat.offsetHeight, y = (h - lh) / 2 + 10, e1 = lisse(.13, .21, q), e2 = lisse(.16, .24, q);
    if (etroit) { const f = lisse(.46, .52, q) * (1 - lisse(.74, .80, q)), c = (w - lw) / 2; pat.style.transform = `translate(${c - f * lw * .52}px,${y + (1 - e1) * 60}px) scale(${1 - .17 * f})`; sal.style.transform = `translate(${c + (1 - f) * lw * .52}px,${y + (1 - e2) * 60}px) scale(${.83 + .17 * f})`; pat.style.zIndex = f < .5 ? 2 : 1; sal.style.zIndex = f < .5 ? 1 : 2; pat.style.filter = `brightness(${1 - .35 * f})`; sal.style.filter = `brightness(${.65 + .35 * f})`; }
    else { const ec = Math.min(w - 2 * lw, 130), x = (w - 2 * lw - ec) / 2; pat.style.transform = `translate(${x}px,${y + (1 - e1) * 70}px) perspective(1500px) rotateY(9deg)`; sal.style.transform = `translate(${x + lw + ec}px,${y + (1 - e2) * 70}px) perspective(1500px) rotateY(-9deg)`; fil.style.transform = `translate(${x + lw}px,${y + lh * .42}px)`; fil.style.width = ec + 'px'; }
    pat.style.opacity = e1; sal.style.opacity = e2; saisies.forEach((p, i) => p.classList.toggle('la', q > .24 + i * .042)); appui(doigts[0], envoi, q, .43);
    pat.classList.toggle('envoye', q > .455); const va = lisse(.455, .515, q), re = lisse(.72, .78, q), u = q < .6 ? va : 1 - re; fil.style.opacity = (va > 0 && va < 1) || (re > 0 && re < 1) ? 1 : .25 * e2; pt.style.left = u * 100 + '%'; pt.style.opacity = (va > 0 && va < 1) || (re > 0 && re < 1) ? 1 : 0;
    n2.classList.toggle('la', q > .515 && q < .60); vide.style.opacity = q < .56 ? 1 : 0; neuve.classList.toggle('la', q > .575); appui(doigts[1], neuve.querySelector('.cta'), q, .685); const ok = q > .70; un(bouts, ok ? 1 : 0); neuve.classList.toggle('faite', ok); n1.classList.toggle('la', q > .785); un(statut, q > .80 ? 1 : 0); statut[0].parentNode.classList.toggle('faite', q > .80);
  }

  /* soin : saisie d'un vaccin et calcul du cout de la dose (52,45 / 100 x 4 = 2,10) */
  const soin = document.createElement('div'); soin.className = 'duo soin'; soin.setAttribute('aria-hidden', 'true');
  soin.innerHTML = `<div class="tel"><div class="ecran"><div class="notif"><b>Soin enregistré</b>Registre sanitaire à jour</div><div class="page saisie"><h3>Nouveau soin</h3><small>Vaches allaitantes · 25 animaux</small>
<label>Intervention</label><p class="la choix">Déparasitage</p><label>Produit</label><p>Vaccin clostridies</p>
<div class="deux"><div><label>Prix du flacon</label><p>52,45 €</p></div><div><label>Contenance</label><p>100 mL</p></div><div><label>Dose</label><p>4 mL</p></div><div><label>Dose donnée</label><p>par animal</p></div></div>
<div class="cout"><span>Coût de la dose</span><b>0,00 €</b></div><div class="cta">Enregistrer</div>
<div class="liste"><span>Déparasitage</span><span class="vise">Vaccination</span><span>Traitement / antibiotique</span><span>Vitamines / minéraux</span></div><u class="doigt"></u></div></div></div>
<div class="calcul"><div><b>52,45 €</b><span>prix du flacon</span></div><div><b>÷ 100 mL</b><span>contenance</span></div><div><b>× 4 mL</b><span>dose par animal</span></div><div class="res"><b>= 2,10 €</b><span>par animal</span></div><div class="lot"><span>Pour le lot de 25</span><b>52,45 €</b></div></div>`;
  boite.after(soin); const v$ = q => soin.querySelector(q), vTel = v$('.tel'), vChoix = v$('.choix'), vChamps = [...soin.querySelectorAll('.saisie p:not(.choix)')], vListe = v$('.liste'), vCout = v$('.cout'), vVal = v$('.cout b'), vCalc = v$('.calcul'), vLignes = [...vCalc.children], vNotif = v$('.notif'), vDoigt = v$('.doigt');
  function soigner(q, la) {
    soin.classList.toggle('la', la); if (!la) return; const w = soin.clientWidth, h = soin.clientHeight, lw = vTel.offsetWidth, lh = vTel.offsetHeight, cw = vCalc.offsetWidth, cote = !etroit && w > lw + cw + 30, ec = cote ? Math.min(70, w - lw - cw) : 0, x = cote ? (w - lw - cw - ec) / 2 : (w - lw) / 2, e = lisse(.33, .40, q);
    vTel.style.transform = `translate(${x}px,${(h - lh) / 2 + (1 - e) * 70}px)` + (etroit ? '' : ' perspective(1500px) rotateY(7deg)'); vTel.style.opacity = e; vCalc.style.display = cote ? '' : 'none'; vCalc.style.transform = `translate(${x + lw + ec}px,${(h - vCalc.offsetHeight) / 2}px)`; vCalc.style.opacity = lisse(.54, .57, q);
    vListe.classList.toggle('la', q > .415 && q < .49); if (q < .49) appui(vDoigt, v$('.vise'), q, .47); else appui(vDoigt, v$('.cta'), q, .87); vChoix.textContent = q > .475 ? 'Vaccination' : 'Déparasitage';
    [.52, .565, .605, .645, .665].forEach((s, i) => vChamps[i].classList.toggle('la', q > s)); [.565, .605, .645, .70, .77].forEach((s, i) => vLignes[i].classList.toggle('la', q > s)); vVal.textContent = (52.45 / 100 * 4 * lisse(.69, .74, q)).toFixed(2).replace('.', ',') + ' €'; vCout.classList.toggle('la', q > .69); vNotif.classList.toggle('la', q > .895);
  }

  /* telephone de l'accueil : les ecrans de l'appli defilent */
  const vitrine = $('.vitrine'), ecrans = [...vitrine.querySelectorAll('img')]; let nE = 0; setInterval(() => { if (t < .5 && !document.hidden && !calme.matches) un(ecrans, nE = (nE + 1) % ecrans.length); }, 3400);

  /* ---------- cadre ---------- */
  function taille() { W = scene2.clientWidth; H = scene2.clientHeight; etroit = W <= 820; rendu.setPixelRatio(Math.min(devicePixelRatio || 1, etroit ? 2 : 1.75)); rendu.setSize(W, H, false); cam.aspect = W / H; for (const l of lignes) l.material.resolution.set(W, H); lireDefilement(); }
  addEventListener('resize', taille); addEventListener('load', taille); addEventListener('scroll', lireDefilement, { passive: true }); taille();
  const P = new THREE.Vector3(), V = new THREE.Vector3(), foyer = new THREE.Vector3(), tmp = new THREE.Vector3();
  const vue = i => { const a = ARRETS[i], q = local(i), d = (q - .5); if (a.suit) { const s = T1.position; return [new THREE.Vector3(s.x + a.p[0] - d * 9, s.y + a.p[2], s.z - a.p[1] - d * 7), new THREE.Vector3(s.x + a.v[0], s.y + a.v[2], s.z - a.v[1])]; } if (a.p2) { const k = lisse(.16, .44, q), p = v3(...a.p).lerp(v3(...a.p2), k), v = v3(...a.v).lerp(v3(...a.v2), k); if (etroit) p.sub(v).multiplyScalar(1.4).add(v); return [p, v]; } const m = etroit && ETROIT[i] || a, p = v3(...m.p), v = v3(...m.v); if (i && i < N) { p.sub(v).applyAxisAngle(new THREE.Vector3(0, 1, 0), -d * .16).add(v); } return [p, v]; };
  let avant = performance.now(), prete = false, sPrec = null;

  function image(maintenant) {
    requestAnimationFrame(image); const dt = Math.min(.12, (maintenant - avant) / 1000); avant = maintenant; if (!visible && prete) return;
    t = calme.matches || !prete ? but : t + (but - t) * (1 - Math.exp(-dt * 5.5)); if (Math.abs(but - t) < .0004) t = but;
    // tracteur : avance avec le defilement, la terre travaillee suit
    const s = t < 1 ? mel(-6, 12, t) : t < 2.5 ? mel(12, 74, (t - 1) / 1.5) : 74, p = trajet(s); caler(T1, p[0], p[1], p[2], 1.12); U.uS.value = s - 4.6; if (sPrec !== null) for (const r of T1.userData.roues) r.rotation.z -= (s - sPrec) / (r.userData.r * 1.12); sPrec = s;
    const fait = $('#fait'); if (fait) fait.textContent = (2.4 + (s + 6) / 80 * .6).toFixed(1).replace('.', ',');
    // camera
    const i = Math.min(N - 1, Math.floor(t)), k = calme.matches ? (t - i > .5 ? 1 : 0) : lisse(.34, .80, t - i), [p0, v0] = vue(i), [p1, v1] = vue(i + 1), a = ARRETS[i], b = ARRETS[i + 1]; P.lerpVectors(p0, p1, k); V.lerpVectors(v0, v1, k); P.y += Math.sin(Math.PI * k) * Math.min(60, p0.distanceTo(p1) * (i === 4 ? .24 : .10)) * (i === N - 1 ? 0 : 1); const sol = alti(P.x, -P.z) + 3; if (P.y < sol) P.y = sol;
    const large = cam.aspect; let f = mel(a.f, b.f, k); if (large < 1) f = mel(f, 52, .8); else if (large < 1.5) f *= 1.12; cam.fov = f; cam.position.copy(P); cam.up.set(0, 1, 0); if (t > N - .9) cam.up.set(0, 1, 0).lerp(tmp.set(0, 0, -1), lisse(N - .66, N - .2, t)).normalize(); cam.lookAt(V); const dx = etroit ? 0 : mel(a.dx, b.dx, k), dy = mel(a.dy, b.dy, k) * (etroit ? 1 : .12); cam.setViewOffset(W, H, -dx * W, dy * H, W, H); monde.fog.density = mel(a.b, b.b, k); ciel.position.copy(P);
    // ombres autour du sujet
    foyer.copy(V); const demi = borne(P.distanceTo(V) * .55, 34, 260); soleil.target.position.copy(foyer); soleil.position.copy(foyer).addScaledVector(dirSoleil, 420); const oc = soleil.shadow.camera; if (Math.abs(oc.right - demi) > 1.5) { oc.left = oc.bottom = -demi; oc.right = oc.top = demi; oc.near = 10; oc.far = 900; oc.updateProjectionMatrix(); }
    // parcelles
    const q1 = local(1), fin = lisse(N - .55, N - .2, t), ouvre = lisse(.62, 1.02, t) * (1 - lisse(1.36, 1.62, t)); U.uForce.value = Math.max(.5 * ouvre, .5 * fin); U.uRayon.value = fin > 0 ? 900 : 60 + 620 * lisse(.72, 1.22, t); contours.forEach(({ l, i, P }) => { const o = fin > 0 ? fin : lisse(.66 + i * .035, .98 + i * .035, t) * (1 - lisse(1.36, 1.6, t) * (P.id === 193 ? 0 : 1)); l.trace(P.id === 193 && t > 1.6 && t < 2.6 ? 1 - lisse(1.7, 1.85, t) : P.id === 193 && t >= 2.6 && fin === 0 ? 0 : o); });
    guide.visible = t > 1.55 && t < 2.6; if (guide.visible) { guide.trace(1); guide.material.opacity = .9 * lisse(1.62, 1.85, t) * (1 - lisse(2.36, 2.55, t)); }
    // equipe : aller de la tache, retour de la notification
    const q3 = Math.min(1, local(3) * 3), sur = lisse(2.55, 2.64, t) * (1 - lisse(3.36, 3.5, t)); arcs.forEach((A, n) => { const d = n ? .1 * n : 0; A.l.trace(sur ? lisse(2.6 + d * .4, 2.7 + d * .4, t) : 0); A.l.material.opacity = sur; const m = billes[n]; m.visible = sur > .1 && q3 > .1; if (!m.visible) return; let u = n ? (maintenant / 2600 + n * .4) % 1 : q3 < .5 ? lisse(.1, .34, q3) : 1 - lisse(.56, .74, q3); if (n && q3 < .35 + d) u = lisse(.08 + d, .32 + d, q3); const x = u * 60, j = Math.min(59, x | 0); m.position.lerpVectors(A.p[j], A.p[j + 1], x - j); m.scale.setScalar(P.distanceTo(m.position) * .0052); });
    // vaches
    if (!calme.matches && t > 3.3 && t < 5) for (const m of vaches) { const { x, y, a, i } = m.userData, w = maintenant / 1000; const av = Math.sin(w * .12 + i * 2) * .5; caler(m, x + Math.cos(a) * av, y + Math.sin(a) * av, a + Math.sin(w * .2 + i) * .06, .98 + (i % 3) * .07); m.rotateZ(Math.sin(w * 1.1 + i * 1.3) * .012); }
    // etiquettes
    cam.updateMatrixWorld(); for (const o of etis) { const q = local(o.arret), la = Math.abs(t - o.arret) < .42 && q >= o.de && q < o.a; o.e.classList.toggle('la', la); if (Math.abs(t - o.arret) < .6) { tmp.copy(o.pos()).project(cam); let x = (tmp.x + 1) / 2 * W; const y = (1 - tmp.y) / 2 * H; if (etroit && !o.cl?.startsWith('nu')) { const d = o.e.firstChild.offsetWidth / 2 + 8, c = borne(x, d, W - d); o.e.firstChild.style.marginLeft = (c - x) + 'px'; } else o.e.firstChild.style.marginLeft = ''; o.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } }
    // bascule : le poids monte puis se stabilise
    { const k = $('#kg'), v = lisse(.46, .66, local(5)); k.textContent = Math.round(250 + 68 * v + (v > 0 && v < 1 ? Math.sin(maintenant / 60) * 4 : 0)).toString().replace('-', ''); }
    // passeport
    const l6 = Math.abs(t - 6) < .42, l3 = Math.abs(t - 3) < .42 && local(3) > .13; passeport(local(6), l6); equipe(local(3), l3); const l4 = Math.abs(t - 4) < .42 && local(4) > .33; soigner(local(4), l4); toile.classList.toggle('flou', l6 || l3 || l4); const va = lisse(.12, .5, t); vitrine.style.opacity = 1 - lisse(.3, .5, t); vitrine.style.visibility = t < .5 ? 'visible' : 'hidden'; vitrine.style.setProperty('--va', va);
    // telephone : le paysage se referme dans l'ecran
    const z = lisse(N - .42, N - .06, t), hT = Math.min(H * (etroit ? .53 : .78), 700), lT = hT * 390 / 844, cx = W * (etroit ? .5 : .5 + ARRETS[N].dx), cy = H * (etroit ? .385 : .53), x0 = mel(0, cx - lT / 2, z), x1 = mel(W, cx + lT / 2, z), y0 = mel(0, cy - hT / 2, z), y1 = mel(H, cy + hT / 2, z), ray = mel(0, 46, z); toile.style.clipPath = z > 0 ? `inset(${y0}px ${W - x1}px ${H - y1}px ${x0}px round ${ray}px)` : ''; coque.style.visibility = z > .02 ? 'visible' : 'hidden'; coque.style.opacity = lisse(.25, .8, z); coque.style.transform = `translate(${x0}px,${y0}px)`; coque.style.width = x1 - x0 + 'px'; coque.style.height = y1 - y0 + 'px'; coque.style.setProperty('--ui', lisse(.82, 1, z));
    // textes
    $$('.textes article').forEach((e, n) => e.classList.toggle('la', Math.abs(t - n) < (n ? .37 : .4))); scene2.classList.toggle('visite', t > .6 && t < N - .45); const actif = Math.round(t); $$('.etapes a').forEach(e => { const la = +e.dataset.va === actif; if (la !== e.classList.contains('la')) { e.classList.toggle('la', la); la ? e.setAttribute('aria-current', 'step') : e.removeAttribute('aria-current'); if (la && etroit) e.parentNode.scrollTo({ left: e.offsetLeft - 40, behavior: 'smooth' }); } });
    rendu.render(monde, cam); if (!prete) { prete = true; scene2.classList.add('prete'); window.__prete = true; }
  }
  requestAnimationFrame(image);
}
$$('.textes article')[0].classList.add('la');
