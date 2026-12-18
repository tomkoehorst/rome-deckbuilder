// Architectonische bouwstenen volgens de Romeinse zuilorden (Vitruvius, De architectura III-IV),
// met verhoudingen uitgedrukt in de onderdiameter D van de zuil.
//  - Toscaans/Dorisch: zuil 7-8 D, eenvoudig kapiteel (echinus + abacus)
//  - Ionisch: zuil 9 D, volutenkapiteel, Attische basis
//  - Korinthisch: zuil 10 D, kelkkapiteel met twee kransen acanthusbladeren, helices en holle abacus

import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { T, boxM, boxB, lathe, profileExtrude, slab } from './builder.js';

const protoCache = new Map();
function cached(key, fn) {
  if (!protoCache.has(key)) {
    const geo = fn();
    geo.computeBoundingSphere();
    protoCache.set(key, { key, geo });
  }
  return protoCache.get(key);
}
function merge(list) {
  const norm = list.map((g) => {
    let x = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(x.attributes)) if (!['position', 'normal', 'uv'].includes(k)) x.deleteAttribute(k);
    if (!x.attributes.uv) x.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2));
    return x;
  });
  return mergeGeometries(norm, false);
}

export const ORDER = {
  tuscan: { h: 7.5, base: 0.5, cap: 0.5, ent: 1.9, fluted: false },
  doric: { h: 8, base: 0.0, cap: 0.5, ent: 2.0, fluted: true },
  ionic: { h: 9, base: 0.5, cap: 0.55, ent: 2.1, fluted: true },
  corinthian: { h: 10, base: 0.5, cap: 1.17, ent: 2.3, fluted: true },
};

// ---------- zuildelen ----------

// Attische basis: plint + torus + scotia + torus
export function columnBase(D, order) {
  return cached(`base_${order}_${D.toFixed(3)}`, () => {
    const r = D / 2, Hb = ORDER[order].base * D;
    if (Hb === 0) return new THREE.BufferGeometry();
    const parts = [];
    const plinthH = Hb * 0.33;
    parts.push(boxB(D * 1.42, plinthH, D * 1.42));
    const pts = [];
    const y0 = plinthH, h = Hb - plinthH;
    if (order === 'tuscan') {
      for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; pts.push([r + Math.sin(a) * h * 0.5 + 0.02 * D, y0 + (1 - Math.cos(a)) * h * 0.5]); }
      pts.push([r * 1.02, Hb]);
    } else {
      // onderste torus
      for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; pts.push([r * 1.18 + Math.sin(a) * h * 0.22, y0 + (1 - Math.cos(a)) * h * 0.2]); }
      // scotia (holle lijst)
      for (let i = 1; i <= 6; i++) { const a = (i / 6) * Math.PI; pts.push([r * 1.12 - Math.sin(a) * h * 0.15, y0 + h * 0.4 + (1 - Math.cos(a)) * h * 0.15]); }
      // bovenste torus
      for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; pts.push([r * 1.04 + Math.sin(a) * h * 0.16, y0 + h * 0.72 + (1 - Math.cos(a)) * h * 0.14]); }
      pts.push([r * 1.02, Hb]);
    }
    pts.unshift([0.001, y0]);
    pts.push([0.001, Hb]);
    parts.push(lathe(pts, 32));
    return merge(parts);
  });
}

// Zuilschacht met entasis (zwelling), apophyge onderaan en astragaal bovenaan. UV genormaliseerd voor cannelures.
export function columnShaft(D, Hs, order) {
  return cached(`shaft_${order}_${D.toFixed(3)}_${Hs.toFixed(2)}`, () => {
    const r = D / 2, rt = r * 0.84;
    const pts = [[0.001, 0]];
    pts.push([r * 1.1, 0]);
    for (let i = 1; i <= 3; i++) { const a = (i / 3) * Math.PI / 2; pts.push([r + (1 - Math.sin(a)) * r * 0.1, (1 - Math.cos(a)) * D * 0.1]); }
    const N = 10;
    for (let i = 1; i < N; i++) {
      const t = i / N;
      const k = t < 0.33 ? 0 : Math.pow((t - 0.33) / 0.67, 1.4);
      pts.push([r - (r - rt) * k, D * 0.1 + t * (Hs - D * 0.2)]);
    }
    pts.push([rt, Hs - D * 0.12]);
    pts.push([rt * 1.07, Hs - D * 0.1]); pts.push([rt * 1.08, Hs - D * 0.06]); pts.push([rt * 1.07, Hs - D * 0.03]); // astragaal
    pts.push([rt, Hs - D * 0.02]); pts.push([rt * 1.02, Hs]);
    pts.push([0.001, Hs]);
    return lathe(pts, 40, true);
  });
}

// Acanthusblad: platte vorm met gelobde rand, naar buiten gekruld.
function acanthusLeaf(w, h, curl) {
  const shape = new THREE.Shape();
  const lobes = 4, pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, y = t * h;
    const env = Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.95) * (1 - t * 0.35);
    const lobe = 0.75 + 0.25 * Math.abs(Math.sin(t * lobes * Math.PI));
    pts.push([(w / 2) * env * lobe, y]);
  }
  shape.moveTo(0, 0);
  pts.forEach(([x, y]) => shape.lineTo(x, y));
  for (let i = pts.length - 1; i >= 0; i--) shape.lineTo(-pts[i][0], pts[i][1]);
  const g = new THREE.ShapeGeometry(shape, 6);
  // krul: z = curl * (y/h)^2.5, met overhangende punt; middennerf iets naar voren
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), t = y / h;
    let z = curl * Math.pow(t, 2.4) + Math.abs(x / (w / 2)) * -0.15 * curl * (1 - t);
    let yy = y;
    if (t > 0.8) { yy = h * 0.8 + (y - h * 0.8) * 0.4; z += (t - 0.8) * curl * 2.5; }
    p.setXYZ(i, x, yy, z);
  }
  g.computeVertexNormals();
  return g;
}

// Spiraalcurve (voluut/helix) voor TubeGeometry.
class Spiral extends THREE.Curve {
  constructor(R, turns, b, plane = 'xy', start = new THREE.Vector3(), rise = 0) {
    super(); this.R = R; this.turns = turns; this.b = b; this.plane = plane; this.start = start; this.rise = rise;
  }
  getPoint(t, target = new THREE.Vector3()) {
    const th = t * this.turns * Math.PI * 2;
    const r = this.R * Math.exp(-this.b * th);
    const a = Math.cos(th) * r, c = -Math.sin(th) * r;
    if (this.plane === 'xy') target.set(a, c, 0); else target.set(0, c, a);
    return target.add(this.start);
  }
}

export function columnCapital(D, order) {
  return cached(`cap_${order}_${D.toFixed(3)}`, () => {
    const r = D / 2, rt = r * 0.84, Hc = ORDER[order].cap * D;
    const parts = [];
    if (order === 'tuscan' || order === 'doric') {
      // hals, echinus (kwartrond) en vierkante abacus
      const pts = [[0.001, 0], [rt * 1.02, 0], [rt * 1.02, Hc * 0.25], [rt * 1.08, Hc * 0.3], [rt * 1.08, Hc * 0.35]];
      for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; pts.push([rt * 1.05 + Math.sin(a) * r * 0.35, Hc * 0.35 + (1 - Math.cos(a)) * Hc * 0.27]); }
      pts.push([0.001, Hc * 0.62]);
      parts.push(lathe(pts, 32));
      const ab = boxB(D * 1.22, Hc * 0.38, D * 1.22); ab.translate(0, Hc * 0.62, 0); parts.push(ab);
    } else if (order === 'ionic') {
      // echinus met eierlijst-suggestie, kussens (pulvini) en voluten aan voor- en achterkant
      const pts = [[0.001, 0], [rt * 1.02, 0]];
      for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; pts.push([rt * 1.02 + Math.sin(a) * r * 0.25, (1 - Math.cos(a)) * Hc * 0.4]); }
      pts.push([0.001, Hc * 0.4]);
      parts.push(lathe(pts, 32));
      // kussen: cilinder van voor naar achter, ingesnoerd in het midden (balteus)
      const VR = D * 0.23; // voluutstraal
      const vx = r * 1.25; // afstand voluutoog tot as
      const cy = Hc * 0.42;
      const bol = [];
      for (let i = 0; i <= 10; i++) { const t = i / 10; bol.push([VR * (0.98 - 0.25 * Math.sin(t * Math.PI)), (t - 0.5) * D * 0.95]); }
      for (const sx of [-1, 1]) {
        const g = lathe([[0.001, -D * 0.475], ...bol, [0.001, D * 0.475]], 20);
        g.rotateX(Math.PI / 2); g.translate(sx * vx, cy, 0); parts.push(g);
        // voluutspiralen als buizen op voor- en achtervlak
        for (const sz of [-1, 1]) {
          const curve = new Spiral(VR, 2.6, 0.11, 'xy');
          const tube = new THREE.TubeGeometry(curve, 90, D * 0.03, 6, false);
          if (sx < 0) tube.scale(-1, 1, 1);
          tube.translate(sx * vx, cy, sz * D * 0.48);
          parts.push(tube);
          const eye = new THREE.SphereGeometry(D * 0.04, 10, 8); eye.translate(sx * vx, cy, sz * D * 0.48); parts.push(eye);
          const disc = new THREE.CylinderGeometry(VR * 0.97, VR * 0.97, D * 0.04, 24); disc.rotateX(Math.PI / 2); disc.translate(sx * vx, cy, sz * D * 0.47); parts.push(disc);
        }
      }
      // canalis: verbindt de voluten boven de echinus
      const can = boxB(vx * 2, VR * 0.55, D * 0.95); can.translate(0, cy + VR * 0.55, 0); parts.push(can);
      const ab = boxB(D * 1.12, Hc * 0.14, D * 1.12); ab.translate(0, Hc - Hc * 0.14, 0); parts.push(ab);
      const ab2 = boxB(D * 1.05, Hc * 0.06, D * 1.05); ab2.translate(0, Hc - Hc * 0.2, 0); parts.push(ab2);
    } else {
      // Korinthisch: kelk (kalathos)
      const kal = [[0.001, 0], [rt, 0]];
      for (let i = 1; i <= 8; i++) { const t = i / 8; kal.push([rt + (r * 1.02 - rt) * Math.pow(t, 2), t * Hc * 0.86]); }
      kal.push([r * 1.08, Hc * 0.86]); kal.push([0.001, Hc * 0.86]);
      parts.push(lathe(kal, 32));
      // twee kransen van 8 acanthusbladeren
      const leaf1 = acanthusLeaf(D * 0.34, Hc * 0.36, D * 0.16);
      const leaf2 = acanthusLeaf(D * 0.36, Hc * 0.6, D * 0.2);
      for (let k = 0; k < 8; k++) {
        const a1 = (k / 8) * Math.PI * 2;
        const g1 = leaf1.clone(); g1.translate(0, 0, rt * 0.98); g1.rotateY(a1); parts.push(g1);
        const a2 = a1 + Math.PI / 8;
        const g2 = leaf2.clone(); g2.translate(0, 0, rt * 1.0); g2.rotateY(a2); parts.push(g2);
      }
      // stengels (caulicoli) met helices en hoekvoluten onder de abacushoeken
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        const vol = new THREE.TubeGeometry(new Spiral(D * 0.12, 1.4, 0.18, 'zy'), 40, D * 0.035, 6, false);
        vol.translate(0, Hc * 0.72, r * 0.98);
        vol.rotateY(a);
        parts.push(vol);
        const stem = new THREE.CylinderGeometry(D * 0.035, D * 0.045, Hc * 0.3, 6);
        stem.translate(0, Hc * 0.55, r * 0.92); stem.rotateY(a);
        parts.push(stem);
        // kleine helices naar het midden van elke zijde
        const hel = new THREE.TubeGeometry(new Spiral(D * 0.06, 1.2, 0.2, 'zy'), 24, D * 0.02, 5, false);
        hel.scale(1, 1, -1);
        hel.translate(0, Hc * 0.78, r * 0.82); hel.rotateY(a + Math.PI / 4 - 0.25);
        parts.push(hel);
      }
      // abacus met holle zijden en afgeschuinde hoeken
      const s = D * 0.72; // halve diagonaal-ish
      const shape = new THREE.Shape();
      const corner = s, cut = D * 0.06, sag = D * 0.12;
      const pts = [];
      for (let k = 0; k < 4; k++) {
        const a0 = (k / 4) * Math.PI * 2;
        const c = (x, z) => [x * Math.cos(a0) - z * Math.sin(a0), x * Math.sin(a0) + z * Math.cos(a0)];
        pts.push(c(corner, -corner + cut));
        for (let i = 1; i < 8; i++) { const t = i / 8; pts.push(c(corner - Math.sin(t * Math.PI) * sag, -corner + cut + t * (2 * corner - 2 * cut))); }
        pts.push(c(corner, corner - cut));
        pts.push(c(corner - cut, corner));
      }
      pts.forEach(([x, z], i) => (i ? shape.lineTo(x, z) : shape.moveTo(x, z)));
      const ab = new THREE.ExtrudeGeometry(shape, { depth: Hc * 0.14, bevelEnabled: false });
      ab.rotateX(Math.PI / 2); ab.translate(0, Hc, 0);
      parts.push(ab);
      // bloem (fleuron) midden op elke abacuszijde
      for (let k = 0; k < 4; k++) {
        const f = new THREE.SphereGeometry(D * 0.06, 8, 6); f.scale(1, 1, 0.6);
        f.translate(0, Hc * 0.93, corner - sag * 0.9); f.rotateY((k / 4) * Math.PI * 2); parts.push(f);
      }
    }
    return merge(parts);
  });
}

// Plaatst een complete zuil (basis, schacht, kapiteel) via instancing.
// Geeft de bovenkant (hoogte) terug.
export function column(b, x, y, z, D, order, H = null, { shaftMat = null, ry = 0 } = {}) {
  const O = ORDER[order];
  H = H || O.h * D;
  const Hb = O.base * D, Hc = O.cap * D, Hs = H - Hb - Hc;
  const smat = shaftMat || (O.fluted ? 'shaftFluted' : 'shaftPlain');
  if (Hb > 0) b.addInstance(columnBase(D, order), 'marble', T(x, y, z, ry));
  b.addInstance(columnShaft(D, Hs, order), smat, T(x, y + Hb, z, ry));
  b.addInstance(columnCapital(D, order), 'capital', T(x, y + Hb + Hs, z, ry));
  return y + H;
}

// Pilaster/halfzuil tegen een muur (zelfde onderdelen, half in de muur verzonken).
export function engagedColumn(b, x, y, z, D, order, H, ry = 0) {
  return column(b, x, y, z, D, order, H, { ry });
}

// ---------- hoofdgestel (entablement) ----------
// Profielen in (s = uitsprong t.o.v. architraafvlak, y omhoog). Hoogte totaal ≈ ORDER.ent * D.
export function entablatureHeights(D, order) {
  const e = ORDER[order].ent * D;
  return { arch: e * 0.32, frieze: e * 0.3, cornice: e * 0.38, total: e };
}

export function entablatureProfile(D, order) {
  const { arch, frieze, cornice } = entablatureHeights(D, order);
  const p = [];
  p.push([-0.6 * D, 0]);
  if (order === 'tuscan' || order === 'doric') {
    p.push([0, 0], [0, arch * 0.85], [0.04 * D, arch * 0.85], [0.04 * D, arch]);
  } else {
    // drie fasciae, elk iets verder naar voren
    p.push([0, 0], [0, arch * 0.28], [0.03 * D, arch * 0.3], [0.03 * D, arch * 0.6], [0.06 * D, arch * 0.62], [0.06 * D, arch * 0.85], [0.1 * D, arch * 0.9], [0.1 * D, arch]);
  }
  const fy = arch, cy = arch + frieze;
  p.push([0.02 * D, fy], [0.02 * D, cy]); // fries
  // kroonlijst: lijstwerk, tandlijst-zone, corona (hangplaat), sima
  p.push([0.08 * D, cy + cornice * 0.06], [0.08 * D, cy + cornice * 0.12]);
  p.push([0.3 * D, cy + cornice * 0.3]);
  p.push([0.32 * D, cy + cornice * 0.34], [0.65 * D, cy + cornice * 0.42]);
  p.push([0.68 * D, cy + cornice * 0.44], [0.68 * D, cy + cornice * 0.72]); // corona
  p.push([0.72 * D, cy + cornice * 0.74], [0.72 * D, cy + cornice * 0.78]);
  for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; p.push([0.72 * D + Math.sin(a) * 0.12 * D, cy + cornice * 0.78 + (1 - Math.cos(a)) * cornice * 0.22]); } // sima (cyma recta-achtig)
  p.push([-0.6 * D, cy + cornice]);
  return p;
}

// Hoofdgestel langs lokale X, lengte L, met tandlijst (dentils) en voor Korinthisch modillons.
// Frame: architraafvlak op z=0, buitenkant +Z, onderkant y=0.
export function entablature(b, L, D, order, { mat = 'marble', friezeMat = null, dentils = true, triglyphs = null } = {}) {
  const prof = entablatureProfile(D, order);
  b.add(mat, profileExtrude(prof, L));
  const { arch, frieze, cornice } = entablatureHeights(D, order);
  const cy = arch + frieze;
  if (friezeMat) {
    const fr = new THREE.PlaneGeometry(L, frieze * 0.96);
    b.add(friezeMat, fr, T(0, arch + frieze / 2, 0.021 * D + 0.005));
  }
  if ((order === 'ionic' || order === 'corinthian') && dentils) {
    const dw = 0.12 * D, step = 0.2 * D;
    const proto = cached(`dentil_${D.toFixed(3)}`, () => boxM(dw, cornice * 0.16, 0.2 * D));
    const n = Math.floor(L / step);
    for (let i = 0; i < n; i++) b.addInstance(proto, mat, T(-L / 2 + step * (i + 0.5), cy + cornice * 0.22, 0.2 * D));
  }
  if (order === 'corinthian') {
    // modillons: consoles onder de corona
    const step = 0.62 * D;
    const proto = cached(`modillion_${D.toFixed(3)}`, () => {
      const s = new THREE.Shape();
      s.moveTo(0, 0); s.lineTo(0.42 * D, 0); s.quadraticCurveTo(0.42 * D, -0.1 * D, 0.36 * D, -0.1 * D); s.lineTo(0.1 * D, -0.06 * D); s.quadraticCurveTo(0, -0.12 * D, 0, -0.05 * D); s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.14 * D, bevelEnabled: false });
      g.translate(0, 0, -0.07 * D); g.rotateY(-Math.PI / 2);
      return g;
    });
    const n = Math.floor(L / step);
    for (let i = 0; i < n; i++) b.addInstance(proto, mat, T(-L / 2 + step * (i + 0.5), cy + cornice * 0.44, 0.26 * D));
  }
  if (triglyphs) {
    // Dorisch fries: trigliefen met metopen (triglyphs = afstand)
    const proto = cached(`trig_${D.toFixed(3)}`, () => {
      const parts = [boxM(0.5 * D, frieze * 0.98, 0.06 * D)];
      for (const gx of [-0.125, 0, 0.125]) { const gl = boxM(0.04 * D, frieze * 0.8, 0.07 * D); gl.translate(gx * D, -frieze * 0.06, 0.012 * D); parts.push(gl); }
      return merge(parts);
    });
    const n = Math.round(L / triglyphs);
    for (let i = 0; i <= n; i++) b.addInstance(proto, mat, T(-L / 2 + (i * L) / n, arch + frieze / 2, 0.05 * D));
  }
  return arch + frieze + cornice;
}

// Profiel van een podium: voetlijst, wand (die) en kroonlijst. Rechthoek w x d, hoogte P.
export function podium(b, w, d, P, { mat = 'marble', core = 'travertine', front = true } = {}) {
  const baseP = [[-0.4, 0], [0.35, 0], [0.35, 0.25], [0.28, 0.3]];
  for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; baseP.push([0.28 - Math.sin(a) * 0.2, 0.3 + (1 - Math.cos(a)) * 0.3]); }
  baseP.push([0.05, 0.62], [0, 0.65], [0, P - 0.75]);
  for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; baseP.push([Math.sin(a) * 0.22, P - 0.75 + (1 - Math.cos(a)) * 0.3]); }
  baseP.push([0.25, P - 0.42], [0.3, P - 0.4], [0.3, P - 0.12], [0.36, P - 0.1], [0.36, P], [-0.4, P]);
  // vier zijden
  const sides = [
    [0, d / 2, 0, w], [0, -d / 2, Math.PI, w], [w / 2, 0, Math.PI / 2, d], [-w / 2, 0, -Math.PI / 2, d],
  ];
  for (const [x, z, ry, L] of sides) {
    if (!front && z > 0) continue;
    b.add(mat, profileExtrude(baseP, L + 0.72), T(x, 0, z, ry));
  }
  const top = boxB(w - 0.1, 0.2, d - 0.1); top.translate(0, P - 0.2, 0);
  b.add(core, top);
}

// Trap: n treden van breedte w, totale hoogte H en diepte Dd, oplopend naar -Z (voorkant op z=0).
export function stairs(b, w, H, Dd, mat = 'marble') {
  const n = Math.max(1, Math.round(H / 0.26));
  const rise = H / n, run = Dd / n;
  for (let i = 0; i < n; i++) {
    const g = boxB(w, rise * (i + 1), run);
    g.translate(0, 0, -run * (i + 0.5));
    b.add(mat, g);
  }
}

// Fronton (timpaan + schuine kroonlijsten) en zadeldak.
// Frame: voorgevel op z=0 (architraafvlak), breedte W (buitenmaat architraaf), dak loopt naar -Z over lengte L.
export function pedimentAndRoof(b, W, L, D, order, y0, { pitch = 0.24, roofMat = 'roof', tympanumMat = 'paintBlue', back = true, statues = null, acroteria = true, mat = 'marble' } = {}) {
  const hw = W / 2 + 0.7 * D; // tot buitenrand corona
  const ridge = hw * pitch;
  const { cornice } = entablatureHeights(D, order);
  // timpaan (iets terugliggend)
  const tri = slab([[-W / 2 + 0.2 * D, 0], [W / 2 - 0.2 * D, 0], [0, ridge * 0.92]], 0.3);
  b.add(tympanumMat, tri, T(0, y0, -0.15));
  if (back) b.add(tympanumMat, tri, T(0, y0, -L + 0.15));
  // schuine kroonlijsten
  const rake = [[-0.4 * D, 0], [0.4 * D, 0], [0.45 * D, cornice * 0.2], [0.65 * D, cornice * 0.35], [0.7 * D, cornice * 0.65], [0.82 * D, cornice * 0.85], [0.84 * D, cornice], [-0.4 * D, cornice]];
  const ang = Math.atan2(ridge, hw);
  const rl = Math.hypot(hw, ridge);
  for (const zf of back ? [0, -L] : [0]) {
    const flip = zf === 0 ? 0 : Math.PI;
    for (const sx of [-1, 1]) {
      const g = profileExtrude(rake, rl + 0.3);
      g.rotateZ(sx * -ang);
      g.translate(sx * hw / 2, ridge / 2 - 0.05, 0);
      if (flip) g.rotateY(Math.PI);
      b.add(mat, g, T(0, y0, zf + (flip ? 0 : 0)));
    }
    // horizontale geison onder het timpaan is al onderdeel van het hoofdgestel
  }
  // dakvlakken
  const slope = Math.hypot(hw + 0.3, ridge);
  for (const sx of [-1, 1]) {
    const g = boxM(slope, 0.25, L + 0.6);
    g.rotateZ(sx * -ang);
    g.translate(sx * (hw + 0.3) / 2, y0 + ridge / 2 + cornice * 0.9, -L / 2);
    b.add(roofMat, g);
  }
  // nokpannen
  const rg = new THREE.CylinderGeometry(0.18, 0.18, L + 0.6, 8, 1, false, 0, Math.PI); rg.rotateX(Math.PI / 2); rg.rotateZ(Math.PI / 2 - Math.PI / 2);
  b.add(roofMat, rg, T(0, y0 + ridge + cornice * 0.9 + 0.08, -L / 2));
  // akroteria (vergulde beelden op nok en hoeken)
  if (acroteria) {
    for (const zf of back ? [0, -L] : [0]) {
      b.addInstance(statueProto('victory'), 'gilded', T(0, y0 + ridge + cornice, zf, zf ? Math.PI : 0, 0, 0, D * 1.4));
      for (const sx of [-1, 1]) b.addInstance(statueProto('acroterion'), 'gilded', T(sx * (hw - 0.4), y0 + cornice, zf, 0, 0, 0, D * 1.1));
    }
  }
  // beelden in het timpaan
  if (statues) {
    const n = statues;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n * 2 - 1; // -1..1
      const hAvail = ridge * 0.88 * (1 - Math.abs(t)) - 0.1;
      if (hAvail < 0.6) continue;
      const kind = Math.abs(t) > 0.7 ? 'reclining' : 'togate';
      b.addInstance(statueProto(kind), 'marbleWarm', T(t * (W / 2 - 0.8 * D), y0 + 0.02, -0.05, 0, 0, 0, Math.min(hAvail, 2.6 * D)));
    }
  }
  return y0 + ridge + cornice;
}

// ---------- beelden ----------
// Eenvoudige, gestileerde figuren (eenheid: 1 m hoog), te schalen.
export function statueProto(kind) {
  return cached(`statue_${kind}`, () => {
    const parts = [];
    if (kind === 'togate' || kind === 'victory' || kind === 'acroterion') {
      // lichaam met plooiende toga: draaiprofiel
      const body = lathe([[0.001, 0], [0.15, 0], [0.16, 0.1], [0.15, 0.45], [0.13, 0.62], [0.15, 0.72], [0.11, 0.8], [0.06, 0.84], [0.001, 0.86]], 14);
      body.scale(1, 1, 0.75);
      parts.push(body);
      const head = new THREE.SphereGeometry(0.065, 12, 10); head.scale(0.9, 1.1, 1); head.translate(0, 0.92, 0); parts.push(head);
      // rechterarm vooruit (gebaar, adlocutio)
      const arm = new THREE.CylinderGeometry(0.03, 0.035, 0.32, 6); arm.rotateX(-1.1); arm.translate(0.14, 0.66, 0.12); parts.push(arm);
      // toga-sinus: draperie over linkerarm
      const sinus = new THREE.CylinderGeometry(0.05, 0.08, 0.4, 6); sinus.translate(-0.15, 0.55, 0.02); parts.push(sinus);
      if (kind === 'victory') {
        // vleugels
        for (const sx of [-1, 1]) {
          const w = slab([[0, 0], [0.35, 0.25], [0.28, 0.42], [0.05, 0.2]], 0.02);
          w.rotateY(sx * 0.5 + (sx < 0 ? Math.PI : 0)); w.translate(sx * 0.06, 0.58, -0.08); parts.push(w);
        }
        const wreath = new THREE.TorusGeometry(0.06, 0.012, 6, 12); wreath.translate(0.18, 1.02, 0.2); parts.push(wreath);
      }
      if (kind === 'acroterion') {
        // palmet/griffioen-achtige hoekversiering: extra palmet achter
        const pal = slab([[-0.25, 0], [0.25, 0], [0.18, 0.6], [0, 0.75], [-0.18, 0.6]], 0.05); pal.translate(0, 0, -0.12); parts.push(pal);
      }
    } else if (kind === 'reclining') {
      // liggende riviergod in de hoeken van het timpaan
      const body = new THREE.CapsuleGeometry(0.12, 0.6, 4, 8); body.rotateZ(Math.PI / 2 - 0.25); body.translate(0, 0.2, 0); parts.push(body);
      const head = new THREE.SphereGeometry(0.08, 10, 8); head.translate(-0.38, 0.38, 0); parts.push(head);
    } else if (kind === 'equestrian') {
      // ruiter te paard (eenheid: 1 m = schofthoogte-ish)
      const torso = new THREE.CapsuleGeometry(0.22, 0.6, 4, 10); torso.rotateZ(Math.PI / 2); torso.translate(0, 0.85, 0); parts.push(torso);
      const neck = new THREE.CylinderGeometry(0.09, 0.15, 0.5, 8); neck.rotateZ(-0.7); neck.translate(0.5, 1.15, 0); parts.push(neck);
      const head = new THREE.CapsuleGeometry(0.08, 0.25, 4, 8); head.rotateZ(-1.9); head.translate(0.72, 1.32, 0); parts.push(head);
      for (const [lx, lz, rot] of [[0.35, 0.12, -0.5], [0.35, -0.12, 0.1], [-0.35, 0.12, 0], [-0.35, -0.12, 0.05]]) {
        const leg = new THREE.CylinderGeometry(0.04, 0.05, 0.7, 6); leg.translate(0, -0.35, 0); leg.rotateZ(rot); leg.translate(lx, 0.8, lz); parts.push(leg);
      }
      const tail = new THREE.CylinderGeometry(0.02, 0.06, 0.5, 6); tail.rotateZ(-0.4); tail.translate(-0.6, 0.7, 0); parts.push(tail);
      const rider = lathe([[0.001, 0], [0.14, 0], [0.12, 0.35], [0.14, 0.5], [0.06, 0.56], [0.001, 0.58]], 10); rider.translate(0, 1.0, 0); parts.push(rider);
      const rh = new THREE.SphereGeometry(0.07, 10, 8); rh.translate(0, 1.65, 0); parts.push(rh);
      const arm = new THREE.CylinderGeometry(0.025, 0.03, 0.35, 6); arm.rotateZ(-1.2); arm.translate(0.2, 1.42, 0.1); parts.push(arm);
      for (const sz of [-1, 1]) { const lg = new THREE.CylinderGeometry(0.035, 0.035, 0.45, 6); lg.rotateX(sz * 0.25); lg.translate(0.05, 0.9, sz * 0.2); parts.push(lg); }
    } else if (kind === 'quadriga') {
      // vierspan: vier paarden naast elkaar + wagen
      const horse = statueProto('equestrian').geo;
      for (let i = 0; i < 4; i++) {
        const h = horse.clone();
        // ruiter weghalen kan niet eenvoudig; neem paarden zonder ruiter door schaal y van bovendeel niet te wijzigen
        h.translate(0.4, 0, (i - 1.5) * 0.32);
        parts.push(h);
      }
      const car = boxB(0.5, 0.5, 0.8); car.translate(-0.5, 0.4, 0); parts.push(car);
      const wheel = new THREE.TorusGeometry(0.3, 0.04, 6, 16); wheel.translate(-0.5, 0.3, 0.42); parts.push(wheel);
      const w2 = wheel.clone(); w2.translate(0, 0, -0.84); parts.push(w2);
      const god = lathe([[0.001, 0], [0.14, 0], [0.12, 0.5], [0.13, 0.7], [0.06, 0.78], [0.001, 0.8]], 10); god.translate(-0.5, 0.9, 0); parts.push(god);
      const gh = new THREE.SphereGeometry(0.08, 10, 8); gh.translate(-0.5, 1.78, 0); parts.push(gh);
    } else if (kind === 'marsyas') {
      // Silenus Marsyas met wijnzak over de schouder, symbool van libertas
      const body = lathe([[0.001, 0], [0.12, 0.45], [0.18, 0.6], [0.16, 0.85], [0.07, 0.92], [0.001, 0.95]], 12); parts.push(body);
      for (const sx of [-1, 1]) { const l = new THREE.CylinderGeometry(0.04, 0.05, 0.5, 6); l.translate(sx * 0.08, 0.25, 0); parts.push(l); }
      const head = new THREE.SphereGeometry(0.09, 10, 8); head.translate(0, 1.03, 0); parts.push(head);
      const bag = new THREE.SphereGeometry(0.13, 10, 8); bag.scale(1.4, 0.8, 0.8); bag.translate(-0.1, 0.95, -0.12); parts.push(bag);
      const arm = new THREE.CylinderGeometry(0.03, 0.035, 0.4, 6); arm.rotateZ(-2.4); arm.translate(0.15, 0.95, 0); parts.push(arm);
    }
    return merge(parts);
  });
}

// Voetstuk van een eerbeeld met profiellijsten.
export function pedestal(b, x, y, z, w, h, d, ry = 0, mat = 'marble') {
  b.add(mat, boxB(w * 1.12, h * 0.12, d * 1.12), T(x, y, z, ry));
  b.add(mat, boxB(w, h * 0.76, d), T(x, y + h * 0.12, z, ry));
  b.add(mat, boxB(w * 1.12, h * 0.12, d * 1.12), T(x, y + h * 0.88, z, ry));
  return y + h;
}

export { merge, cached };
