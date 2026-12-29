// Engins et batiment, construits en code (unites : metres, x vers l'avant, y vers le haut)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const cache = {};
const mat = (c, r = .6, m = 0) => cache[c + r + m] ??= new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const NOIR = () => mat('#1E2221', .85), VERRE = () => mat('#22343A', .12, .35), ACIER = () => mat('#8F958F', .4, .5);
const poser = (g, m, x = 0, y = 0, z = 0) => { const k = new THREE.Mesh(g, m); k.position.set(x, y, z); return k; };
const boite = (w, h, d, m, x, y, z, r = .05) => poser(r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.02, h / 2.02, d / 2.02)) : new THREE.BoxGeometry(w, h, d), m, x, y, z);
const tube = (a, b, h, m, x, y, z, s = 24) => poser(new THREE.CylinderGeometry(a, b, h, s), m, x, y, z);
const profil = (pts, ep, m, b = .05) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: ep, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 2 }); g.translate(0, 0, -ep / 2); return poser(g, m); };

// regroupe les pieces par matiere pour limiter les appels de dessin
function fondre(groupe) {
  groupe.updateMatrixWorld(true); const inv = groupe.matrixWorld.clone().invert(), par = new Map(), garder = [];
  const visite = o => { if (o.userData.mobile) { garder.push(o); return; } if (o.isMesh) { let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); for (const a of Object.keys(g.attributes)) if (!['position', 'normal'].includes(a)) g.deleteAttribute(a); g.morphAttributes = {}; par.has(o.material) || par.set(o.material, []); par.get(o.material).push(g); } o.children.forEach(visite); };
  groupe.children.forEach(visite); const r = new THREE.Group(); par.forEach((gs, m) => { const k = new THREE.Mesh(mergeGeometries(gs), m); k.castShadow = true; r.add(k); }); garder.forEach(o => r.add(o)); return r;
}
function roue(r, w, jante = '#D8CDB2') {
  const g = new THREE.Group(), N = NOIR(), t = tube(r * .93, r * .93, w, N, 0, 0, 0, 36); t.rotation.x = Math.PI / 2; g.add(t);
  for (let i = 0; i < 20; i++) for (const s of [-1, 1]) { const a = (i + (s > 0 ? .5 : 0)) / 20 * Math.PI * 2, l = boite(r * .13, r * .15, w * .56, N, Math.cos(a) * r * .95, Math.sin(a) * r * .95, s * w * .24, 0); l.rotation.set(0, 0, a + Math.PI / 2); l.rotateY(s * .45); g.add(l); }
  for (const [k, e, c] of [[.58, 1.04, jante], [.42, 1.07, '#BDB193'], [.15, 1.2, '#77705D']]) { const d = tube(r * k, r * k, w * e, mat(c, .5), 0, 0, 0, 28); d.rotation.x = Math.PI / 2; g.add(d); }
  const f = fondre(g); f.userData = { mobile: true, r }; return f;
}
export function tracteur(couleur = '#A63D24') {
  const g = new THREE.Group(), B = mat(couleur, .38), D = NOIR(), roues = [];
  for (const z of [-1, 1]) {
    const a = roue(.98, .56), v = roue(.7, .42); a.position.set(-.95, .98, z); v.position.set(1.42, .7, z * .92); g.add(a, v); roues.push(a, v);
    const p = []; for (let i = 0; i <= 18; i++) { const t = .12 + i / 18 * 2.75; p.push([Math.cos(t) * 1.17, Math.sin(t) * 1.17]); } for (let i = 18; i >= 0; i--) { const t = .12 + i / 18 * 2.75; p.push([Math.cos(t) * 1.08, Math.sin(t) * 1.08]); }
    const aile = profil(p, .5, B, .02); aile.position.set(-.95, .98, z * .98); g.add(aile, boite(.5, .07, .4, D, .15, .75, z * .82), boite(.45, .07, .35, D, .15, 1.05, z * .78), boite(.05, .36, .2, D, .28, 2.35, z * 1.02), boite(.04, .04, .4, D, .25, 2.5, z * .85));
  }
  g.add(boite(3, .5, .62, D, .35, .92, 0), boite(.2, .2, 1.7, D, 1.42, .7, 0), profil([[.1, 1.12], [2.12, 1.05], [2.3, 1.3], [2.2, 1.68], [1.9, 1.82], [.1, 1.98]], .72, B, .07), boite(.06, .42, .6, D, 2.34, 1.38, 0, .03));
  const phare = mat('#FFF3CF', .2); for (const z of [-.26, .26]) g.add(boite(.05, .12, .2, phare, 2.38, 1.56, z, .02));
  for (const z of [-1, 1]) for (let i = 0; i < 4; i++) g.add(boite(.26, .26, .03, D, .55 + i * .34, 1.42, z * .43, 0));
  g.add(boite(.5, .5, .8, D, 2.62, .86, 0), profil([[-1.38, 1.3], [.12, 1.3], [.3, 1.95], [.08, 2.82], [-1.25, 2.82], [-1.5, 2]], 1.3, VERRE(), .03), boite(1.65, .55, 1.36, B, -.68, 1.42, 0, .08));
  for (const z of [-.67, .67]) for (const [x1, y1, x2, y2] of [[.12, 1.3, .32, 1.95], [.32, 1.95, .08, 2.84], [-1.5, 2, -1.25, 2.84], [-1.38, 1.3, -1.5, 2], [-.62, 1.5, -.62, 2.84]]) { const b = boite(Math.hypot(x2 - x1, y2 - y1), .07, .07, D, (x1 + x2) / 2, (y1 + y2) / 2, z, 0); b.rotation.z = Math.atan2(y2 - y1, x2 - x1); g.add(b); }
  g.add(boite(1.85, .17, 1.6, B, -.6, 2.95, 0, .08), boite(1.3, .05, 1.1, mat('#D9D2C0', .6), -.6, 3.05, 0, .02), tube(.07, .08, .16, mat('#E8952B', .4), -1.2, 3.15, .5, 14), tube(.06, .06, 1.1, D, .5, 2.35, .52, 10), tube(.09, .09, .5, ACIER(), .5, 2.2, .52, 12), boite(.7, .1, .5, D, -1.9, .8, 0));
  const f = fondre(g); f.userData.roues = roues; return f;
}
export function dechaumeur(w = 5.4) {
  const g = new THREE.Group(), R = mat('#2B5A40', .45), D = NOIR(), S = ACIER(); g.add(boite(1.5, .16, .16, R, .7, .72, 0));
  for (const x of [-.1, -.95]) { g.add(boite(.18, .18, w, R, x, .78, 0)); for (let z = -w / 2 + .2; z < w / 2; z += .4) { const d = tube(.34, .34, .05, S, x - .05, .3, z, 18); d.rotation.set(Math.PI / 2, 0, x > -.5 ? .3 : -.3); g.add(d, boite(.06, .45, .06, D, x, .55, z, 0)); } }
  for (const z of [-w * .3, 0, w * .3]) g.add(boite(1.9, .13, .13, R, -.75, .88, z)); const r = tube(.3, .3, w, D, -1.7, .32, 0, 12); r.rotation.x = Math.PI / 2; g.add(r); return fondre(g);
}
export function presse() {
  const g = new THREE.Group(), B = mat('#2B5A40', .42), D = NOIR(); g.add(boite(2.9, 1.25, 1.35, B, -.4, 1.4, 0, .12), boite(1, .75, 1.5, B, 1.15, 1.2, 0, .1), boite(1.7, .06, .9, mat('#D9D2C0', .6), -.4, 2.05, 0, .02), boite(1.7, .14, .14, D, 2.2, .75, 0));
  for (const z of [-.69, .69]) { g.add(boite(2.3, .06, .03, mat('#D9D2C0', .6), -.4, 1.62, z, 0)); for (let i = 0; i < 5; i++) g.add(boite(.03, .8, .03, D, -1.5 + i * .55, 1.35, z, 0)); }
  const p = tube(.3, .3, 2.1, mat('#C08E36', .5), 1.5, .4, 0, 14); p.rotation.x = Math.PI / 2; g.add(p); for (const z of [-1, 1]) for (const x of [-.95, -.05]) { const w = roue(.52, .4); w.position.set(x, .52, z * .85); g.add(w); } const c = boite(1.1, .1, 1, D, -2.3, .75, 0); c.rotation.z = .25; g.add(c); return fondre(g);
}
export function benne() {
  const g = new THREE.Group(), B = mat('#7C2F22', .5), D = NOIR(); g.add(profil([[-2.1, .95], [1.9, .95], [2.1, 2.2], [-2.2, 2.2]], 1.6, B, .05), boite(4, .1, 1.5, mat('#C79A45', .9), -.02, 2.22, 0, .04), boite(1.6, .14, .14, D, 2.6, .75, 0), boite(3.6, .16, .8, D, -.1, .8, 0));
  for (let i = -4; i <= 4; i++) for (const z of [-.87, .87]) g.add(boite(.07, 1.15, .06, B, i * .44, 1.55, z, 0)); for (const z of [-1, 1]) for (const x of [-1.1, .1]) { const w = roue(.58, .4); w.position.set(x, .58, z * .8); g.add(w); } return fondre(g);
}
export function botte() { const g = new THREE.Group(), P = mat('#B9974F', 1); g.add(boite(2.2, .9, 1.1, P, 0, .45, 0, .06)); for (const z of [-.33, 0, .33]) g.add(boite(2.22, .92, .025, mat('#8E7238', 1), 0, .45, z, 0)); return fondre(g); }

const lames = (c1, c2, n, vert) => { const k = document.createElement('canvas'); k.width = k.height = 256; const x = k.getContext('2d'); x.fillStyle = c1; x.fillRect(0, 0, 256, 256); for (let i = 0; i < n; i++) { const p = i / n * 256; x.fillStyle = c2; x.globalAlpha = .25 + .5 * Math.abs(Math.sin(i * 12.9)); vert ? x.fillRect(p, 0, 256 / n * .3, 256) : x.fillRect(0, p, 256, 256 / n * .3); } const t = new THREE.CanvasTexture(k); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; };
export function hangar() { // stabulation ouverte : 24 x 13 m
  const g = new THREE.Group(), L = 24, P = 13, H = 4.4, F = 6.9, bois = new THREE.MeshStandardMaterial({ map: lames('#6E563F', '#3E3024', 26, true), roughness: .95 }); bois.map.repeat.set(5, 1);
  const tole = new THREE.MeshStandardMaterial({ map: lames('#767B73', '#5A5F58', 30, true), roughness: .75 }); tole.map.repeat.set(5, 1); const inter = mat('#2A241D', 1), beton = mat('#A09A8B', .95), poteau = mat('#5E4B38', .9);
  const m = (geo, ma, x, y, z) => { const k = poser(geo, ma, x, y, z); k.castShadow = true; k.receiveShadow = true; g.add(k); return k; };
  m(new THREE.BoxGeometry(L, .25, P), beton, 0, .05, 0); m(new THREE.BoxGeometry(L, H, .2), bois, 0, H / 2, -P / 2); for (const s of [-1, 1]) { m(new THREE.BoxGeometry(.2, H, P), bois, s * L / 2, H / 2, 0); const pg = new THREE.Shape([new THREE.Vector2(-P / 2, 0), new THREE.Vector2(P / 2, 0), new THREE.Vector2(0, F - H)]); const pi = m(new THREE.ShapeGeometry(pg), bois, s * L / 2, H, 0); pi.rotation.y = s * Math.PI / 2; pi.material.side = THREE.DoubleSide; }
  m(new THREE.BoxGeometry(L - .4, .1, P - .4), mat('#B08F4E', 1), 0, .2, 0); m(new THREE.BoxGeometry(L - .5, H - .2, .05), inter, 0, H / 2, -P / 2 + .2);
  const pente = Math.hypot(P / 2 + .9, F - H + .35); for (const s of [-1, 1]) { const t = m(new THREE.BoxGeometry(L + 1.4, .12, pente), tole, 0, (F + H) / 2 - .02, s * (P / 4 + .2)); t.rotation.x = s * Math.atan2(F - H, P / 2); }
  for (let i = 0; i <= 4; i++) m(new THREE.BoxGeometry(.3, H, .3), poteau, -L / 2 + .2 + i * (L - .4) / 4, H / 2, P / 2); for (const y of [.55, .95, 1.35]) m(new THREE.BoxGeometry(L, .07, .07), ACIER(), 0, y, P / 2 - .25); return g;
}
