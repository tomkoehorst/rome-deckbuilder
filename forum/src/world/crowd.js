// Menigte op het Forum: burgers in toga, mensen in gekleurde tunieken, vrouwen in stola en palla.
// Lopers wandelen tussen doelen op het plein; luisteraars staan voor de Rostra; mensen zitten op de
// treden van de Basilica Julia (waar nog steeds spelborden in de treden gekrast staan).

import * as THREE from 'three/webgpu';
import { PLAZA, groundHeightAt } from '../shared/layout.js';
import { lathe } from './builder.js';
import { merge } from './arch.js';

const CLOTH = [
  0xf1ece0, 0xf1ece0, 0xeee6d6, 0xe8dfcc, // toga's (ongeverfde wol)
  0xa8643a, 0x8c4a2e, 0x6d5a3c, 0x9b8a62, // tunieken: aarde- en mosterdtinten
  0x58708c, 0x4a5f4a, 0x8a3b32, 0xc7a35a, // wede-blauw, groen, meekrap-rood, geel (stola/palla)
  0x7a5a7a, 0xd8cbb0,
];

function bodyGeo() {
  // lichaam met kleding tot de enkels, schouders en armen
  const body = lathe([[0.001, 0.05], [0.2, 0.05], [0.22, 0.4], [0.19, 0.9], [0.2, 1.25], [0.23, 1.42], [0.12, 1.52], [0.001, 1.55]], 12);
  body.scale(1, 1, 0.72);
  const parts = [body];
  for (const sx of [-1, 1]) { const a = new THREE.CylinderGeometry(0.045, 0.06, 0.62, 6); a.translate(sx * 0.25, 1.12, 0); a.rotateZ(sx * 0.06); parts.push(a); }
  // draperie van de toga over de linkerschouder
  const dr = new THREE.BoxGeometry(0.14, 0.75, 0.42); dr.rotateZ(0.5); dr.translate(-0.03, 1.2, 0); parts.push(dr);
  return merge(parts);
}
function headGeo() {
  const parts = [];
  const h = new THREE.SphereGeometry(0.11, 10, 8); h.scale(0.9, 1.08, 1); h.translate(0, 1.67, 0); parts.push(h);
  const n = new THREE.CylinderGeometry(0.05, 0.06, 0.1, 6); n.translate(0, 1.56, 0); parts.push(n);
  for (const sx of [-1, 1]) { const hand = new THREE.SphereGeometry(0.045, 6, 5); hand.translate(sx * 0.27, 0.8, 0); parts.push(hand); }
  for (const sx of [-1, 1]) { const f = new THREE.BoxGeometry(0.09, 0.06, 0.2); f.translate(sx * 0.08, 0.03, 0.04); parts.push(f); }
  return merge(parts);
}

function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

// eenvoudige vrije plekken op het plein (vermijdt Lacus Curtius, Rostra en de beelden-rij)
function freeSpot(R) {
  for (let k = 0; k < 20; k++) {
    const x = PLAZA.minX + 4 + R() * (PLAZA.maxX - PLAZA.minX - 4);
    const z = PLAZA.minZ + 2 + R() * (PLAZA.maxZ - PLAZA.minZ - 4);
    if (Math.abs(x + 6) < 7 && Math.abs(z - 8) < 7) continue; // Lacus Curtius
    if (x < -44 && Math.abs(z) < 9) continue; // voor de Rostra
    if (Math.abs(z) > 19 && Math.abs(x % 10) < 2) continue; // eerbeelden
    return [x, z];
  }
  return [0, 0];
}

export function buildCrowd(scene, mats, { count = 260 } = {}) {
  const R = rng(4242);
  const bodies = new THREE.InstancedMesh(bodyGeo(), mats.get('cloth'), count);
  const heads = new THREE.InstancedMesh(headGeo(), mats.get('skin'), count);
  bodies.castShadow = heads.castShadow = true;
  bodies.receiveShadow = true;
  bodies.name = 'crowd';
  const col = new THREE.Color();
  const people = [];
  const skinTones = [0xc89068, 0xb57a52, 0x9c6a48, 0xd9a47c, 0x8a5a3a];
  for (let i = 0; i < count; i++) {
    let mode, x, z, ry, s = 0.92 + R() * 0.16;
    if (i < 46) {
      // luisteraars voor de Rostra (spreker staat op het platform)
      mode = 'listen';
      const a = (R() - 0.5) * 1.6, r = 8 + R() * 14;
      x = -50 + Math.cos(a) * r; z = Math.sin(a) * r * 1.2;
      ry = Math.atan2(-56 - x, -z) + (R() - 0.5) * 0.4;
    } else if (i < 70) {
      // zittend of staand op de treden van de Basilica Julia
      mode = 'sit';
      x = -45 + R() * 92; z = 27.6 + R() * 1.6;
      ry = Math.PI + (R() - 0.5) * 0.8;
    } else if (i < 110) {
      // groepjes in gesprek
      mode = 'talk';
      const g = Math.floor((i - 70) / 4);
      const gx = -35 + ((g * 37) % 80), gz = -18 + ((g * 23) % 36);
      const a = ((i - 70) % 4) * (Math.PI / 2) + R() * 0.4;
      x = gx + Math.cos(a) * 0.9; z = gz + Math.sin(a) * 0.9;
      ry = Math.atan2(gx - x, gz - z);
    } else {
      mode = 'walk';
      [x, z] = freeSpot(R);
      ry = R() * Math.PI * 2;
    }
    const kind = R();
    col.setHex(mode === 'listen' && R() < 0.7 ? CLOTH[Math.floor(R() * 4)] : CLOTH[Math.floor(R() * CLOTH.length)]);
    col.offsetHSL(0, 0, (R() - 0.5) * 0.06);
    bodies.setColorAt(i, col);
    heads.setColorAt(i, new THREE.Color(skinTones[Math.floor(R() * skinTones.length)]));
    const p = { mode, x, z, ry, s, speed: 0.9 + R() * 0.6, phase: R() * 10, tx: x, tz: z, wait: R() * 4 };
    people.push(p);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  function write(i, p, bob = 0, lean = 0) {
    const y = groundHeightAt(p.x, p.z) + (p.mode === 'sit' ? 0.3 + ((p.z - 27.6) / 1.6) * 1.2 : 0.02);
    e.set(lean, p.ry, 0, 'YXZ'); q.setFromEuler(e);
    sc.set(p.s, p.mode === 'sit' ? p.s * 0.72 : p.s, p.s);
    m.compose(v.set(p.x, y + bob, p.z), q, sc);
    bodies.setMatrixAt(i, m); heads.setMatrixAt(i, m);
  }
  people.forEach((p, i) => write(i, p));
  bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
  bodies.computeBoundingSphere(); heads.computeBoundingSphere();
  bodies.frustumCulled = heads.frustumCulled = false;
  scene.add(bodies, heads);

  let t = 0;
  function update(dt) {
    t += dt;
    for (let i = 0; i < people.length; i++) {
      const p = people[i];
      if (p.mode === 'walk') {
        if (p.wait > 0) { p.wait -= dt; write(i, p); continue; }
        const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz);
        if (d < 0.5) { [p.tx, p.tz] = freeSpot(Math.random); p.wait = Math.random() < 0.3 ? 2 + Math.random() * 6 : 0; continue; }
        const want = Math.atan2(dx, dz);
        let da = want - p.ry; da = Math.atan2(Math.sin(da), Math.cos(da));
        p.ry += da * Math.min(1, dt * 3);
        p.x += Math.sin(p.ry) * p.speed * dt; p.z += Math.cos(p.ry) * p.speed * dt;
        p.phase += dt * p.speed * 5.5;
        write(i, p, Math.abs(Math.sin(p.phase)) * 0.05, 0.04);
      } else if (p.mode === 'talk' || p.mode === 'listen') {
        // licht wiegen en af en toe gebaren (alleen houding, goedkoop)
        write(i, p, 0, Math.sin(t * 0.7 + p.phase) * 0.02);
      }
    }
    bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
  }
  return { update, bodies, heads };
}
