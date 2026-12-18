// Verzamelt geometrie per materiaal en voegt die samen tot weinig draw calls.
// Herhaalde onderdelen (zuilen, kapitelen, beelden) worden als InstancedMesh gebouwd.

import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3(1, 1, 1);
const _p = new THREE.Vector3();

export function T(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) {
  _e.set(rx, ry, rz, 'YXZ');
  _q.setFromEuler(_e);
  _p.set(x, y, z);
  _s.set(s, s, s);
  return new THREE.Matrix4().compose(_p, _q, _s);
}
export function TS(x, y, z, ry, sx, sy, sz) {
  _e.set(0, ry, 0);
  _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.clone(), new THREE.Vector3(sx, sy, sz));
}

function normalizeGeom(g) {
  let geo = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
  if (!geo.attributes.normal) geo.computeVertexNormals();
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
  geo.morphAttributes = {};
  geo.clearGroups();
  return geo;
}

export class Builder {
  constructor(materials) {
    this.mats = materials;
    this.parts = new Map();     // matKey -> [geometry]
    this.inst = new Map();      // protoKey|matKey -> { geo, mat, matrices: [] }
    this.base = new THREE.Matrix4(); // transform die op alles wordt toegepast (lokaal gebouwframe)
    this.stack = [];
  }
  push(m) { this.stack.push(this.base.clone()); this.base = this.base.clone().multiply(m); return this; }
  pop() { this.base = this.stack.pop(); return this; }

  add(matKey, geo, m = null) {
    const g = normalizeGeom(geo).clone();
    const full = m ? this.base.clone().multiply(m) : this.base;
    g.applyMatrix4(full);
    if (!this.parts.has(matKey)) this.parts.set(matKey, []);
    this.parts.get(matKey).push(g);
    return this;
  }

  // proto: { key, geo } — één geometrie die vaak terugkomt
  addInstance(proto, matKey, m) {
    const k = proto.key + '|' + matKey;
    if (!this.inst.has(k)) this.inst.set(k, { geo: proto.geo, matKey, list: [] });
    this.inst.get(k).list.push(this.base.clone().multiply(m));
    return this;
  }

  build(name = 'building', { castShadow = true, receiveShadow = true } = {}) {
    const group = new THREE.Group();
    group.name = name;
    for (const [matKey, geos] of this.parts) {
      // splits grote merges om 32-bits limieten en culling-granulariteit te sparen
      const merged = mergeGeometries(geos, false);
      if (!merged) { console.warn('merge mislukt', name, matKey); continue; }
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, this.mats.get(matKey));
      mesh.castShadow = castShadow; mesh.receiveShadow = receiveShadow;
      mesh.name = name + ':' + matKey;
      group.add(mesh);
      geos.forEach((g) => g.dispose());
    }
    for (const [, it] of this.inst) {
      const im = new THREE.InstancedMesh(it.geo, this.mats.get(it.matKey), it.list.length);
      it.list.forEach((m, i) => im.setMatrixAt(i, m));
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = castShadow; im.receiveShadow = receiveShadow;
      im.name = name + ':inst:' + it.matKey;
      group.add(im);
    }
    return group;
  }
}

// ---------- basisgeometrie met UV in meters ----------

// Doos met UV's in meters per vlak, zodat texturen overal dezelfde schaal hebben.
export function boxM(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  // volgorde vlakken: +x, -x, +y, -y, +z, -z (elk 4 vertices)
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]);
    }
  }
  return g;
}

// Doos waarvan de onderkant op y=0 ligt.
export function boxB(w, h, d) {
  const g = boxM(w, h, d);
  g.translate(0, h / 2, 0);
  return g;
}

// Draaiprofiel: pts = [[r, y], ...]; UV: u rond, v = afstand langs profiel in meters (of genormaliseerd).
export function lathe(pts, seg = 32, normalizeV = false) {
  const v2 = pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y));
  const g = new THREE.LatheGeometry(v2, seg);
  if (!normalizeV) {
    // v in meters langs het profiel, u in meters rond de omtrek op gemiddelde straal
    const uv = g.attributes.uv;
    const lens = [0];
    for (let i = 1; i < v2.length; i++) lens.push(lens[i - 1] + v2[i].distanceTo(v2[i - 1]));
    const rAvg = pts.reduce((a, p) => a + p[0], 0) / pts.length;
    const circ = Math.PI * 2 * rAvg;
    for (let i = 0; i < uv.count; i++) {
      const j = i % v2.length;
      uv.setXY(i, uv.getX(i) * circ, lens[j]);
    }
  }
  return g;
}

// Extrusie van een 2D-profiel (in vlak s=buiten, y=omhoog) over lengte L langs lokale X,
// gecentreerd op x=0. Buitenkant wijst naar +Z.
export function profileExtrude(profile, L) {
  const shape = new THREE.Shape();
  profile.forEach(([s, y], i) => (i ? shape.lineTo(s, y) : shape.moveTo(s, y)));
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: L, bevelEnabled: false, steps: 1 });
  g.translate(0, 0, -L / 2);
  g.rotateY(-Math.PI / 2); // z -> -x, x(s) -> z
  return g;
}

// Driehoek/veelhoek als plaat (dikte t langs z), punten in xy.
export function slab(points, t) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false });
  g.translate(0, 0, -t / 2);
  return g;
}

// Muur met boogopeningen (arcade): breedte W, hoogte H, dikte t; bogen: [{x, w, h}] (h = hoogte tot kruin).
export function arcadeWall(W, H, t, arches, segs = 12) {
  const shape = new THREE.Shape();
  shape.moveTo(-W / 2, 0); shape.lineTo(W / 2, 0); shape.lineTo(W / 2, H); shape.lineTo(-W / 2, H); shape.closePath();
  for (const a of arches) {
    const r = a.w / 2, spring = a.h - r;
    const hole = new THREE.Path();
    hole.moveTo(a.x - r, a.y0 || 0);
    hole.lineTo(a.x - r, spring);
    if (a.rect) hole.lineTo(a.x - r, a.h), hole.lineTo(a.x + r, a.h);
    else for (let i = 1; i < segs; i++) { const th = Math.PI - (i / segs) * Math.PI; hole.lineTo(a.x + Math.cos(th) * r, spring + Math.sin(th) * r); }
    hole.lineTo(a.x + r, spring);
    hole.lineTo(a.x + r, a.y0 || 0);
    hole.closePath();
    shape.holes.push(hole);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: segs });
  g.translate(0, 0, -t / 2);
  return g;
}

// Binnenkant van een boog (intrados) als halve cilinderschaal, zodat bogen dikte tonen.
export function archSoffit(w, h, t, segs = 12) {
  const r = w / 2, spring = h - r;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const th = (i / segs) * Math.PI;
    const x = Math.cos(th) * r, y = spring + Math.sin(th) * r;
    pos.push(x, y, -t / 2, x, y, t / 2);
    uv.push(th * r, 0, th * r, t);
  }
  for (let i = 0; i < segs; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // normalen naar binnen (naar de as van de boog)
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) { const x = g.attributes.position.getX(i), y = g.attributes.position.getY(i) - spring; const l = Math.hypot(x, y) || 1; n.setXYZ(i, -x / l, -y / l, 0); }
  return g;
}

// Zadeldakvlak: rechthoekige plaat die van nok naar goot helt.
export function roofPlane(len, slopeLen, t = 0.25) {
  const g = boxM(len, t, slopeLen);
  return g;
}
