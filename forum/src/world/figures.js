// Menselijke figuren en paarden, gedeeld door de menigte en de beelden.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lathe } from './builder.js';

// Figuren (eenheid: meter, ca. 1,68 m lang). Vertex-kleuren: wit = instantiekleur, donker = haar/rand.
export function colorize(g, rgb) {
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = rgb[0]; c[i * 3 + 1] = rgb[1]; c[i * 3 + 2] = rgb[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
export function mergeC(list) {
  const norm = list.map((g) => {
    let x = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(x.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) x.deleteAttribute(k);
    if (!x.attributes.uv) x.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2));
    if (!x.attributes.color) colorize(x, [1, 1, 1]);
    return x;
  });
  return mergeGeometries(norm, false);
}
const W = [1, 1, 1];
function torso(hem, hemR) {
  // draaiprofiel van kleding: zoom, heupen, taille, borst, schouders
  const pts = [[0.001, hem], [hemR, hem], [hemR * 0.92, hem + 0.12], [0.165, 0.95], [0.15, 1.06], [0.165, 1.24], [0.19, 1.36], [0.16, 1.42], [0.07, 1.47], [0.001, 1.48]];
  const g = lathe(pts, 14); g.scale(1, 1, 0.62);
  return g;
}
function arm(x, bend) {
  const up = new THREE.CylinderGeometry(0.048, 0.055, 0.3, 6); up.translate(0, -0.15, 0); up.rotateX(bend * 0.3); up.translate(x, 1.39, 0);
  const lo = new THREE.CylinderGeometry(0.038, 0.046, 0.28, 6); lo.translate(0, -0.14, 0); lo.rotateX(-bend); lo.translate(x, 1.12, 0.02 + bend * 0.06);
  return [up, lo];
}
export function clothGeo(type) {
  const parts = [];
  if (type === 'toga') {
    parts.push(torso(0.04, 0.2));
    // balteus: schuine band van de linkerschouder naar de rechterheup
    const band = new THREE.TorusGeometry(0.2, 0.055, 6, 16); band.scale(1, 1.25, 0.72); band.rotateZ(0.6); band.translate(0.0, 1.2, 0); parts.push(band);
    // sinus: hangende plooi voor de buik
    const sinus = new THREE.TorusGeometry(0.15, 0.045, 6, 10, Math.PI); sinus.rotateZ(Math.PI); sinus.rotateX(0.3); sinus.translate(0.03, 0.98, 0.1); parts.push(sinus);
    // plooien over de linkerarm
    const fold = new THREE.CylinderGeometry(0.07, 0.1, 0.62, 6); fold.translate(-0.22, 1.05, 0.02); parts.push(fold);
    parts.push(...arm(0.215, 0.65)); // rechterarm in de toga-mouw
  } else if (type === 'tunic') {
    parts.push(torso(0.5, 0.21));
    const belt = new THREE.TorusGeometry(0.155, 0.02, 4, 16); belt.rotateX(Math.PI / 2); belt.scale(1, 0.62, 1); belt.translate(0, 1.04, 0); parts.push(colorize(belt, [0.35, 0.25, 0.18]));
    for (const sx of [-1, 1]) { const sl = new THREE.CylinderGeometry(0.06, 0.07, 0.16, 6); sl.translate(sx * 0.215, 1.31, 0); parts.push(sl); }
  } else {
    // stola tot de voeten met palla over hoofd en schouders
    parts.push(torso(0.03, 0.19));
    const palla = new THREE.SphereGeometry(0.125, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62); palla.scale(1, 1.1, 1.05); palla.translate(0, 1.58, -0.01); parts.push(palla);
    const drape = lathe([[0.001, 1.5], [0.12, 1.5], [0.24, 1.36], [0.25, 1.0], [0.21, 0.85], [0.001, 0.85]], 12); drape.scale(1, 1, 0.66); drape.translate(0, 0, -0.03); parts.push(drape);
    parts.push(...arm(0.2, 1.1));
  }
  return mergeC(parts);
}
export function skinGeo(type) {
  const parts = [];
  const head = new THREE.SphereGeometry(0.1, 12, 10); head.scale(0.88, 1.1, 1); head.translate(0, 1.585, 0.005); parts.push(head);
  const nose = new THREE.ConeGeometry(0.018, 0.045, 4); nose.rotateX(Math.PI / 2); nose.translate(0, 1.575, 0.1); parts.push(nose);
  const neck = new THREE.CylinderGeometry(0.045, 0.05, 0.1, 6); neck.translate(0, 1.47, 0); parts.push(neck);
  if (type !== 'stola') {
    const hair = new THREE.SphereGeometry(0.104, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.42); hair.scale(0.9, 1.1, 1.02); hair.translate(0, 1.6, -0.006); parts.push(colorize(hair, [0.16, 0.11, 0.08]));
  }
  if (type === 'tunic') {
    for (const sx of [-1, 1]) {
      const leg = new THREE.CylinderGeometry(0.05, 0.06, 0.48, 6); leg.translate(sx * 0.085, 0.27, 0); parts.push(leg);
      const shoe = new THREE.BoxGeometry(0.09, 0.05, 0.2); shoe.translate(sx * 0.085, 0.025, 0.03); parts.push(colorize(shoe, [0.3, 0.2, 0.14]));
    }
    parts.push(...arm(0.215, 0.25), ...arm(-0.215, 0.15));
    const lh = new THREE.SphereGeometry(0.04, 6, 5); lh.translate(-0.215, 0.86, 0.03); parts.push(lh);
  } else {
    for (const sx of [-1, 1]) { const f = new THREE.BoxGeometry(0.09, 0.05, 0.2); f.translate(sx * 0.08, 0.025, 0.05); parts.push(colorize(f, [0.3, 0.2, 0.14])); }
  }
  const hp = type === 'tunic' ? [0.215, 0.85, 0.06] : type === 'toga' ? [0.215, 0.91, 0.24] : [0.2, 0.99, 0.33];
  const hand = new THREE.SphereGeometry(0.04, 6, 5); hand.translate(...hp); parts.push(hand);
  return mergeC(parts);
}


// Paard (schofthoogte ca. 1,55 m), naar rechts (+X) gericht; pose 'walk' heft een voorbeen (adventus-houding).
export function horseGeo(pose = 'walk') {
  const parts = [];
  const barrel = new THREE.CapsuleGeometry(0.33, 0.85, 6, 12); barrel.rotateZ(Math.PI / 2); barrel.scale(1, 0.95, 0.78); barrel.translate(0, 1.22, 0); parts.push(barrel);
  const chest = new THREE.SphereGeometry(0.36, 12, 10); chest.scale(1, 1.05, 0.85); chest.translate(0.52, 1.25, 0); parts.push(chest);
  const rump = new THREE.SphereGeometry(0.38, 12, 10); rump.scale(1.05, 1, 0.9); rump.translate(-0.55, 1.28, 0); parts.push(rump);
  // hals schuin omhoog en hoofd
  const neck = new THREE.CylinderGeometry(0.16, 0.27, 0.75, 10); neck.rotateZ(-0.75); neck.translate(0.85, 1.62, 0); neck.scale(1, 1, 0.75); parts.push(neck);
  const head = new THREE.CylinderGeometry(0.08, 0.13, 0.55, 8); head.rotateZ(-2.2); head.translate(1.27, 1.86, 0); head.scale(1, 1, 0.8); parts.push(head);
  for (const sz of [-1, 1]) { const ear = new THREE.ConeGeometry(0.035, 0.12, 4); ear.translate(1.1, 2.12, sz * 0.06); parts.push(ear); }
  const mane = new THREE.BoxGeometry(0.6, 0.12, 0.05); mane.rotateZ(-0.75); mane.translate(0.78, 1.82, 0); parts.push(mane);
  const tail = new THREE.CylinderGeometry(0.03, 0.09, 0.75, 6); tail.rotateZ(-0.35); tail.translate(-0.98, 0.98, 0); parts.push(tail);
  // benen: bovenbeen + onderbeen + hoef
  const leg = (x, z, lift) => {
    const up = new THREE.CylinderGeometry(0.075, 0.11, 0.5, 6); up.translate(0, -0.25, 0);
    const lo = new THREE.CylinderGeometry(0.045, 0.06, 0.48, 6); lo.translate(0, -0.24, 0);
    const hoof = new THREE.CylinderGeometry(0.06, 0.07, 0.08, 6); hoof.translate(0, -0.52, 0);
    lo.rotateZ(lift * 1.6); hoof.rotateZ(lift * 1.6);
    lo.translate(0, -0.5, 0); hoof.translate(0, -0.5, 0);
    for (const g of [up, lo, hoof]) { g.rotateZ(-lift * 0.7); g.translate(x, 1.08, z); parts.push(g); }
  };
  leg(0.55, 0.14, pose === 'walk' ? 0.45 : 0); leg(0.55, -0.14, 0); leg(-0.6, 0.15, 0); leg(-0.6, -0.15, pose === 'walk' ? -0.15 : 0);
  return mergeC(parts);
}

// Ruiter in tuniek en paludamentum (veldheersmantel), zittend, rechterarm geheven (adlocutio).
export function riderGeo() {
  const parts = [];
  const body = lathe([[0.001, 0], [0.2, 0], [0.19, 0.2], [0.17, 0.38], [0.19, 0.55], [0.21, 0.66], [0.1, 0.74], [0.001, 0.75]], 12); body.scale(1, 1, 0.7); parts.push(body);
  for (const sz of [-1, 1]) { const th = new THREE.CylinderGeometry(0.075, 0.085, 0.45, 6); th.rotateZ(Math.PI / 2); th.translate(0.18, 0.05, sz * 0.2); parts.push(th);
    const sh = new THREE.CylinderGeometry(0.05, 0.065, 0.5, 6); sh.translate(0.38, -0.2, sz * 0.24); parts.push(sh); }
  const cloak = new THREE.CylinderGeometry(0.2, 0.32, 0.75, 10, 1, true, Math.PI * 0.6, Math.PI * 1.1); cloak.translate(-0.05, 0.35, 0); parts.push(cloak);
  const arm = new THREE.CylinderGeometry(0.04, 0.05, 0.6, 6); arm.translate(0, 0.3, 0); arm.rotateZ(-0.6); arm.rotateX(-0.4); arm.translate(0.12, 0.62, 0.2); parts.push(arm);
  const head = new THREE.SphereGeometry(0.1, 12, 10); head.scale(0.9, 1.1, 1); head.translate(0.02, 0.86, 0); parts.push(head);
  return mergeC(parts);
}
