// Terrein, plaveisel, straten, heuvels met bomen en de stad eromheen.

import * as THREE from 'three/webgpu';
import { texture, positionWorld, mix, smoothstep, vec2, float, normalWorld } from 'three/tsl';
import { PLAZA, STREETS, LAYOUT, groundHeightAt } from '../shared/layout.js';
import { Builder, T, boxB, boxM, lathe } from './builder.js';
import { cached, merge } from './arch.js';

// Grond: TSL-materiaal dat aangestampte aarde in het dal mengt met gras op de heuvels.
export function buildGround(scene, mats) {
  const S = 900, N = 225;
  const g = new THREE.PlaneGeometry(S, S, N, N);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, groundHeightAt(p.getX(i), p.getZ(i)) - 0.06);
  g.computeVertexNormals();
  const grass = mats.get('grass'), earth = mats.get('earth');
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 });
  const uvW = positionWorld.xz;
  const gCol = texture(grass.map, uvW.mul(1 / 8));
  const eCol = texture(earth.map, uvW.mul(1 / 6));
  const slope = float(1).sub(normalWorld.y);
  const t = smoothstep(1.0, 5.0, positionWorld.y).mul(float(1).sub(smoothstep(0.25, 0.6, slope).mul(0.6)));
  m.colorNode = mix(eCol, gCol, t);
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  mesh.name = 'ground';
  scene.add(mesh);
  return mesh;
}

// Het travertijnen plein en de basaltstraten.
export function buildPaving(scene, mats) {
  const b = new Builder(mats);
  // plein (iets groter dan PLAZA om tot aan de gevels te reiken)
  const x0 = PLAZA.minX - 18, x1 = PLAZA.maxX + 8, z0 = PLAZA.minZ - 8, z1 = PLAZA.maxZ + 4;
  const pg = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 1, 1);
  const uv = pg.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0), uv.getY(i) * (z1 - z0));
  pg.rotateX(-Math.PI / 2);
  b.add('pavement', pg, T((x0 + x1) / 2, 0.02, (z0 + z1) / 2));
  // straten als stroken over het terrein met travertijnen stoepranden
  for (const st of STREETS) {
    const pts = [];
    for (let i = 0; i < st.pts.length - 1; i++) {
      const [ax, az] = st.pts[i], [bx, bz] = st.pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(len / 2));
      for (let k = 0; k < n; k++) pts.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
    }
    pts.push(st.pts[st.pts.length - 1]);
    const strip = (w, y, matKey, offset = 0) => {
      const pos = [], uvs = [], idx = [];
      let along = 0;
      for (let i = 0; i < pts.length; i++) {
        const [x, z] = pts[i];
        const [nx, nz] = pts[Math.min(i + 1, pts.length - 1)], [px, pz] = pts[Math.max(i - 1, 0)];
        let dx = nx - px, dz = nz - pz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const ox = -dz, oz = dx;
        if (i) along += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
        for (const s of [-1, 1]) {
          const px2 = x + ox * (offset + s * w / 2), pz2 = z + oz * (offset + s * w / 2);
          pos.push(px2, Math.max(groundHeightAt(px2, pz2), 0) + y, pz2);
          uvs.push(s * w / 2, along);
        }
        if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(idx); g.computeVertexNormals();
      // zorg dat de normalen omhoog wijzen
      const nn = g.attributes.normal; if (nn.getY(0) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
      b.add(matKey, g);
    };
    strip(st.w, 0.05, 'basalt');
    strip(0.5, 0.17, 'travertine', st.w / 2 + 0.25);
    strip(0.5, 0.17, 'travertine', -st.w / 2 - 0.25);
  }
  const group = b.build('paving', { castShadow: false });
  scene.add(group);
  return group;
}

// ---------- bomen ----------
function cypressProto() {
  return cached('tree_cypress', () => {
    const g = lathe([[0.001, 0], [0.9, 1.2], [1.1, 3], [0.95, 6], [0.6, 9], [0.25, 11], [0.001, 12]], 10);
    return g;
  });
}
function pineCanopyProto() {
  return cached('tree_pine_canopy', () => {
    const parts = [];
    for (let i = 0; i < 6; i++) {
      const s = new THREE.SphereGeometry(2.6, 10, 6); s.scale(1.2, 0.45, 1.2);
      const a = (i / 6) * Math.PI * 2; s.translate(Math.cos(a) * 2.6, 11 + Math.sin(i * 2.1) * 0.6, Math.sin(a) * 2.6); parts.push(s);
    }
    const top = new THREE.SphereGeometry(3.4, 12, 8); top.scale(1.3, 0.42, 1.3); top.translate(0, 11.8, 0); parts.push(top);
    return merge(parts);
  });
}
function trunkProto() {
  return cached('tree_trunk', () => {
    const t = new THREE.CylinderGeometry(0.22, 0.38, 11.5, 7); t.translate(0, 5.75, 0); t.rotateZ(0.08); return t;
  });
}
function broadProto() {
  return cached('tree_broad', () => {
    const parts = [];
    for (let i = 0; i < 5; i++) { const s = new THREE.IcosahedronGeometry(2.2 - i * 0.15, 1); s.translate(Math.sin(i * 2.4) * 1.6, 4 + i * 0.6, Math.cos(i * 2.4) * 1.6); parts.push(s); }
    return merge(parts);
  });
}
function smallTrunk() {
  return cached('tree_trunk_small', () => { const t = new THREE.CylinderGeometry(0.15, 0.25, 4.5, 6); t.translate(0, 2.25, 0); return t; });
}

function rngf(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

function insideBuilding(x, z, pad = 4) {
  for (const L of LAYOUT) {
    const c = Math.cos(-L.rot), s = Math.sin(-L.rot);
    const dx = x - L.x, dz = z - L.z;
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (L.r) { if (Math.hypot(dx, dz) < L.r + pad) return true; continue; }
    if (Math.abs(lx) < L.w / 2 + pad && Math.abs(lz) < L.d / 2 + pad + (L.podium ? L.podium * 1.4 : 0)) return true;
  }
  return false;
}
function nearStreet(x, z, pad = 3) {
  for (const st of STREETS) for (let i = 0; i < st.pts.length - 1; i++) {
    const [ax, az] = st.pts[i], [bx, bz] = st.pts[i + 1];
    const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / l2));
    if (Math.hypot(x - ax - vx * t, z - az - vz * t) < st.w / 2 + pad) return true;
  }
  return false;
}
function onPlaza(x, z, pad = 6) {
  return x > PLAZA.minX - 25 - pad && x < PLAZA.maxX + 15 + pad && z > PLAZA.minZ - 10 - pad && z < PLAZA.maxZ + 6 + pad;
}

export function buildVegetation(scene, mats) {
  const b = new Builder(mats);
  const R = rngf(1234);
  for (let i = 0; i < 2600; i++) {
    const x = -330 + R() * 660, z = -300 + R() * 600;
    const y = groundHeightAt(x, z);
    if (y < 3 || insideBuilding(x, z, 6) || nearStreet(x, z, 3)) continue;
    // op de Palatijn en het Capitool: tuinen tussen de huizen
    const k = R();
    const s = 0.8 + R() * 0.5;
    if (k < 0.35) b.addInstance(cypressProto(), 'leaves', T(x, y - 0.2, z, R() * 6, 0, 0, s));
    else if (k < 0.6) { b.addInstance(trunkProto(), 'bark', T(x, y - 0.2, z, R() * 6, 0, 0, s)); b.addInstance(pineCanopyProto(), 'leaves', T(x, y - 0.2, z, R() * 6, 0, 0, s)); }
    else { b.addInstance(smallTrunk(), 'bark', T(x, y - 0.1, z, R() * 6, 0, 0, s)); b.addInstance(broadProto(), k < 0.8 ? 'leavesOlive' : 'leaves', T(x, y - 0.1, z, R() * 6, 0, 0, s)); }
  }
  const group = b.build('vegetation');
  scene.add(group);
  return group;
}

// ---------- de stad rondom: insulae en domus met pannendaken ----------
function houseProto(w, h, d) {
  return cached(`house_${w}_${h}_${d}`, () => {
    const g = boxB(w, h, d);
    return g;
  });
}
function hipRoofProto(w, d) {
  return cached(`hip_${w}_${d}`, () => {
    const r = Math.min(w, d) * 0.22;
    const g = new THREE.ConeGeometry(Math.SQRT1_2 * 1, 1, 4, 1);
    g.rotateY(Math.PI / 4);
    g.scale(w + 0.8, r, d + 0.8);
    g.translate(0, r / 2, 0);
    // UV in meters voor de dakpannen
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * Math.min(w, d));
    return g;
  });
}
function windowsProto(w, h) {
  return cached(`win_${w}_${h}`, () => {
    const parts = [];
    const floors = Math.max(1, Math.floor((h - 1) / 3.2));
    const cols = Math.max(1, Math.floor(w / 3));
    for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
      const win = boxM(0.8, f === 0 ? 2.4 : 1.1, 0.1);
      win.translate(-w / 2 + (c + 0.5) * (w / cols), f === 0 ? 1.2 : 1.6 + f * 3.2, 0);
      parts.push(win);
    }
    return merge(parts);
  });
}

export function buildCity(scene, mats) {
  const b = new Builder(mats);
  const R = rngf(987);
  const walls = ['stuccoOchre', 'stuccoPlain', 'stuccoRed', 'brick', 'stuccoPlain', 'stuccoOchre'];
  const placed = [];
  const tries = 1400;
  for (let i = 0; i < tries; i++) {
    const x = -320 + R() * 640, z = -290 + R() * 580;
    if (onPlaza(x, z, 22) || insideBuilding(x, z, 7) || nearStreet(x, z, 2.5)) continue;
    const y = groundHeightAt(x, z);
    const onHill = y > 6;
    // dicht bebouwde Subura in het noorden: hoge insulae; op de heuvels: lagere domus met tuinen
    const subura = z < -70 && !onHill;
    if (onHill && R() < 0.55) continue;
    const w = [8, 10, 12, 14, 16][Math.floor(R() * 5)];
    const d = [8, 10, 12, 14][Math.floor(R() * 4)];
    const h = subura ? [9, 12, 15, 18][Math.floor(R() * 4)] : onHill ? [5, 7, 9][Math.floor(R() * 3)] : [7, 9, 12][Math.floor(R() * 3)];
    if (placed.some(([px, pz, pr]) => Math.hypot(px - x, pz - z) < (pr + Math.max(w, d) / 2) * 0.9)) continue;
    placed.push([x, z, Math.max(w, d) / 2]);
    // oriëntatie: volgt grofweg het Forumraster
    const ry = (Math.floor(R() * 4) * Math.PI) / 2 + (R() - 0.5) * 0.2;
    const mat = walls[Math.floor(R() * walls.length)];
    // fundering tot onder de grond (heuvels)
    b.addInstance(houseProto(w, h + 4, d), mat, T(x, y - 4, z, ry));
    b.addInstance(hipRoofProto(w, d), 'roof', T(x, y + h, z, ry));
    for (const [sx, sz, rr] of [[0, d / 2 + 0.02, 0], [0, -d / 2 - 0.02, Math.PI]]) {
      const c = Math.cos(ry), s = Math.sin(ry);
      b.addInstance(windowsProto(w, h), 'interiorDark', T(x + sz * s, y, z + sz * c, ry + rr));
    }
  }
  const group = b.build('city');
  scene.add(group);
  return group;
}
