// Blokmodel van het Forum (tijdelijk). De graphics-thread vervangt dit door gedetailleerde gebouwen.
// Leest alle posities uit ../shared/layout.js.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYOUT, STREETS, PLAZA, groundHeightAt } from '../shared/layout.js';

// ---------- texturen ----------
function canvasTex(size, draw, rep = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.repeat.set(rep, rep); return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);
function speckle(g, s, n, cols, r = 1.5) { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.globalAlpha = rnd(0.05, 0.25); g.fillRect(rnd(0, s), rnd(0, s), rnd(0.5, r), rnd(0.5, r)); } g.globalAlpha = 1; }

const TEX = {
  marble: () => canvasTex(512, (g, s) => {
    g.fillStyle = '#eee8dc'; g.fillRect(0, 0, s, s); speckle(g, s, 4000, ['#d8d0c0', '#fffaf0']);
    g.strokeStyle = 'rgba(150,140,130,0.18)';
    for (let i = 0; i < 9; i++) { g.lineWidth = rnd(0.5, 2); g.beginPath(); g.moveTo(rnd(0, s), 0); g.bezierCurveTo(rnd(0, s), s / 3, rnd(0, s), s * 2 / 3, rnd(0, s), s); g.stroke(); }
  }),
  travertine: () => canvasTex(512, (g, s) => {
    g.fillStyle = '#d9ccb0'; g.fillRect(0, 0, s, s);
    const n = 4, k = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const l = rnd(-10, 10); g.fillStyle = `hsl(40,${rnd(22, 32)}%,${76 + l * 0.5}%)`; g.fillRect(i * k + 2, j * k + 2, k - 4, k - 4); }
    speckle(g, s, 6000, ['#a8987a', '#f2e8d2', '#8d7d62'], 3);
    g.fillStyle = 'rgba(90,75,55,0.5)'; for (let i = 0; i <= n; i++) { g.fillRect(i * k - 1, 0, 2, s); g.fillRect(0, i * k - 1, s, 2); }
  }),
  tuff: () => canvasTex(512, (g, s) => {
    g.fillStyle = '#b3a27c'; g.fillRect(0, 0, s, s);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) { g.fillStyle = `hsl(42,${rnd(20, 30)}%,${rnd(52, 62)}%)`; g.fillRect(c * 128 + (r % 2) * 64 + 2, r * 64 + 2, 124, 60); }
    speckle(g, s, 8000, ['#6f6349', '#d8cba8'], 3);
  }),
  stucco: () => canvasTex(256, (g, s) => { g.fillStyle = '#e4dac6'; g.fillRect(0, 0, s, s); speckle(g, s, 3000, ['#c9bda4', '#f5eee0'], 2); }),
  tiles: () => canvasTex(256, (g, s) => {
    g.fillStyle = '#8c3f26'; g.fillRect(0, 0, s, s);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `hsl(${rnd(12, 20)},${rnd(45, 60)}%,${rnd(32, 42)}%)`; g.fillRect(x * 32 + 3, y * 16 + 1, 26, 13); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x * 32, y * 16, 3, 16); }
  }),
  ground: () => canvasTex(512, (g, s) => { g.fillStyle = '#9d8f6b'; g.fillRect(0, 0, s, s); speckle(g, s, 20000, ['#7d8a4c', '#b8a77f', '#6b6a40', '#cfc09a'], 4); }),
  basalt: () => canvasTex(256, (g, s) => {
    g.fillStyle = '#3a3835'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) { g.fillStyle = `hsl(30,4%,${rnd(28, 40)}%)`; g.beginPath(); const x = rnd(0, s), y = rnd(0, s), r = rnd(14, 24); for (let a = 0; a < 6; a++) { const an = a / 6 * Math.PI * 2 + rnd(-0.3, 0.3); g.lineTo(x + Math.cos(an) * r, y + Math.sin(an) * r); } g.fill(); }
  }),
  brick: () => canvasTex(256, (g, s) => {
    g.fillStyle = '#b6a48a'; g.fillRect(0, 0, s, s);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 6; x++) { g.fillStyle = `hsl(${rnd(14, 24)},${rnd(40, 55)}%,${rnd(38, 48)}%)`; g.fillRect(x * 44 + (y % 2) * 22, y * 8 + 1, 41, 6); }
  }),
};

function mat(tex, opts = {}) { return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, ...opts }); }
let M;
function initMaterials() {
  M = {
    marble: mat(TEX.marble(), { roughness: 0.45 }),
    trav: mat(TEX.travertine()),
    tuff: mat(TEX.tuff(), { roughness: 0.95 }),
    stucco: mat(TEX.stucco(), { roughness: 0.85 }),
    tiles: mat(TEX.tiles(), { roughness: 0.75 }),
    ground: mat(TEX.ground(), { roughness: 1 }),
    basalt: mat(TEX.basalt(), { roughness: 0.7 }),
    brick: mat(TEX.brick(), { roughness: 0.9 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x9a7444, metalness: 0.35, roughness: 0.45 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xe0b85c, metalness: 0.45, roughness: 0.35 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x18140f, roughness: 0.9 }),
    black: new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3 }),
    red: new THREE.MeshStandardMaterial({ color: 0x8e2a1e, roughness: 0.7 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x2d4a7a, roughness: 0.7 }),
    house: [0xd8b98a, 0xcf9f6c, 0xe2cfa5, 0xc78d5e, 0xbfa47f].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 })),
  };
}

// Triplanaire UV's in meters zodat texturen niet uitrekken.
function worldUV(geo, scale = 4) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u / scale; uv[i * 2 + 1] = v / scale;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

// Verzamelt onderdelen per materiaal en voegt ze samen tot weinig meshes.
class Builder {
  constructor() { this.parts = new Map(); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); }
  add(geo, material, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, keepUV = false) {
    let g = keepUV ? (geo.index ? geo.toNonIndexed() : geo.clone()) : worldUV(geo);
    if (g.groups) g.clearGroups();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    this.e.set(rx, ry, rz); this.q.setFromEuler(this.e);
    this.m.compose(new THREE.Vector3(x, y, z), this.q, new THREE.Vector3(1, 1, 1));
    g = g.clone(); g.applyMatrix4(this.m);
    if (!this.parts.has(material)) this.parts.set(material, []);
    this.parts.get(material).push(g);
  }
  box(w, h, d, material, x, y, z, ry = 0) { this.add(new THREE.BoxGeometry(w, h, d), material, x, y + h / 2, z, ry); }
  cyl(r, h, material, x, y, z, seg = 16, r2 = r) { this.add(new THREE.CylinderGeometry(r2, r, h, seg), material, x, y + h / 2, z); }
  build(group) {
    for (const [material, geos] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(geos), material);
      mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    }
    return group;
  }
}

// ---------- bouwstenen ----------
const colCache = new Map();
function columnGeo(order, r, h) {
  const key = `${order}${r}${h}`; if (colCache.has(key)) return colCache.get(key);
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(r * 1.35, 0), new THREE.Vector2(r * 1.35, r * 0.25), new THREE.Vector2(r * 1.2, r * 0.35), new THREE.Vector2(r * 1.05, r * 0.5)];
  const shaftH = order === 'corinthian' ? h * 0.88 : order === 'ionic' ? h * 0.93 : h * 0.95;
  for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(r * (1 - 0.15 * t * t), r * 0.5 + t * (shaftH - r * 0.5))); }
  if (order === 'corinthian') { pts.push(new THREE.Vector2(r * 0.95, shaftH + r * 0.1), new THREE.Vector2(r * 1.3, h - r * 0.35), new THREE.Vector2(r * 1.45, h - r * 0.3)); }
  else if (order === 'ionic') { pts.push(new THREE.Vector2(r * 1.05, shaftH + r * 0.15), new THREE.Vector2(r * 1.15, h - r * 0.3)); }
  else { pts.push(new THREE.Vector2(r * 1.15, shaftH + r * 0.2), new THREE.Vector2(r * 1.2, h - r * 0.3)); }
  pts.push(new THREE.Vector2(r * 1.5, h - r * 0.3), new THREE.Vector2(r * 1.5, h), new THREE.Vector2(0, h));
  const parts = [new THREE.LatheGeometry(pts, 16)];
  if (order === 'ionic') { const v = new THREE.CylinderGeometry(r * 0.38, r * 0.38, r * 2.7, 10); v.rotateZ(Math.PI / 2); v.translate(0, h - r * 0.55, 0); parts.push(v.toNonIndexed()); }
  const g = mergeGeometries(parts.map(p => p.index ? p.toNonIndexed() : p));
  colCache.set(key, g); return g;
}

function gable(w, hgt, len) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, hgt); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); return g;
}
function roof(b, w, len, y, z0, pitch = 0.32, mt = M.tiles, ry = 0, gm = M.marble) {
  const hgt = w / 2 * pitch;
  b.add(gable(w, hgt, len), gm, 0, y, z0, ry);
  const slope = Math.hypot(w / 2, hgt), ang = Math.atan2(hgt, w / 2), c = Math.cos(ry), sn = Math.sin(ry);
  for (const sg of [-1, 1]) b.add(new THREE.BoxGeometry(slope + 0.6, 0.35, len + 0.6), mt, sg * w / 4 * c, y + hgt / 2 + 0.2, z0 - sg * w / 4 * sn, ry, 0, -sg * ang);
  return hgt;
}

function temple(L) {
  const b = new Builder(), w = L.w, d = L.d, ph = L.podium ?? 3, base = L.base ?? 0;
  const order = L.cols ?? 'corinthian';
  const colsFront = w > 40 ? 8 : w > 28 ? 8 : 6;
  const r = Math.min(0.85, w / colsFront * 0.17), colH = r * 2 * (order === 'tuscan' ? 7 : order === 'ionic' ? 9 : 10);
  const pod = L.pronaos ? null : 1;
  // podium + trap voor
  if (pod) {
    b.box(w, ph, d, M.trav, 0, base, 0);
    b.box(w + 0.6, 0.5, d + 0.6, M.marble, 0, base + ph - 0.5, 0);
    const steps = Math.ceil(ph / 0.3), sw = w * 0.6;
    for (let i = 0; i < steps; i++) b.box(sw, ph - i * (ph / steps), 0.4, M.marble, 0, base, d / 2 + 0.2 + (steps - i - 1) * 0.4);
    // zuilen: prostyle voorhal + peripteros of halve zuilen
    const sp = (w - 2) / (colsFront - 1), y0 = base + ph;
    const peri = L.id === 'templum-castoris' || L.id === 'templum-iovis';
    const rows = peri ? Math.round((d - 2) / sp) + 1 : 3;
    for (let i = 0; i < colsFront; i++) for (let j = 0; j < rows; j++) {
      const x = -w / 2 + 1 + i * sp, z = d / 2 - 1 - j * sp;
      if (!peri && j > 0 && i > 0 && i < colsFront - 1) continue;
      if (peri && j > 0 && j < rows - 1 && i > 0 && i < colsFront - 1) continue;
      b.add(columnGeo(order, r, colH), M.marble, x, y0, z, 0, 0, 0, true);
    }
    const cellaD = peri ? d - sp * 2.2 : d - sp * 2.4, cellaW = peri ? w - sp * 2 : w - 0.4;
    const cz = peri ? -sp * 0.1 : -d / 2 + cellaD / 2;
    b.box(cellaW, colH, cellaD, peri ? M.marble : M.stucco, 0, y0, cz);
    b.box(3.2, colH * 0.55, 0.3, M.dark, 0, y0, cz + cellaD / 2 + 0.05);
    const eH = r * 2.4;
    b.box(w, eH, d, M.marble, 0, y0 + colH, 0);
    b.box(w + 0.1, eH * 0.35, d + 0.1, M.red, 0, y0 + colH + eH * 0.35, 0);
    roof(b, w + 0.8, d + 0.8, y0 + colH + eH, 0, 0.3, L.id === 'templum-iovis' ? M.gold : M.tiles);
    if (L.id === 'templum-divi-iuli') { // nis met altaar in de voorkant van het podium
      b.add(new THREE.CylinderGeometry(3.5, 3.5, ph + 0.05, 20, 1, false, -Math.PI / 2, Math.PI), M.dark, 0, base + ph / 2, d / 2 + 0.01);
      b.box(2, 1.1, 1.4, M.marble, 0, base, d / 2 + 0.2);
      for (let i = -1; i <= 1; i += 2) for (let k = 0; k < 3; k++) b.add(new THREE.ConeGeometry(0.35, 1.6, 8), M.bronze, i * (6 + k * 2.4), base + ph * 0.6, d / 2 + 0.6, 0, Math.PI / 2);
    }
  } else { // Concordia: dwarse cella + voorhal
    const pw = L.pronaos.w, pd = L.pronaos.d;
    b.box(w, ph, d, M.trav, 0, base, 0);
    b.box(pw, ph, pd, M.trav, 0, base, d / 2 + pd / 2);
    for (let i = 0; i < 14; i++) b.box(pw * 0.5, ph - i * ph / 14, 0.4, M.marble, 0, base, d / 2 + pd + 0.2 + (13 - i) * 0.4);
    const y0 = base + ph; const r2 = 0.75, ch = 14;
    b.box(w, ch, d, M.marble, 0, y0, 0);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) b.add(columnGeo('corinthian', r2, ch), M.marble, -pw / 2 + 1.2 + i * (pw - 2.4) / 5, y0, d / 2 + pd - 1 - j * 5, 0, 0, 0, true);
    b.box(pw, 1.8, pd, M.marble, 0, y0 + ch, d / 2 + pd / 2);
    b.box(w, 1.8, d, M.marble, 0, y0 + ch, 0);
    roof(b, pw, pd, y0 + ch + 1.8, d / 2 + pd / 2, 0.3);
    const g = new THREE.BoxGeometry(w, 0.4, d); b.add(g, M.tiles, 0, y0 + ch + 2.2, 0);
    b.box(3.5, 8, 0.3, M.dark, 0, y0, d / 2 + 0.05);
  }
  return b;
}

function basilica(L, aemilia) {
  const b = new Builder(), w = L.w, d = L.d, st = L.steps ?? 0.4;
  const bays = aemilia ? 16 : 18, bw = w / bays;
  for (let i = 0; i < 5; i++) b.box(w + 4 - i * 0.8, st - i * st / 5, d + 4 - i * 0.8, M.marble, 0, 0, 0);
  const y0 = st, h1 = 9, h2 = 8;
  // binnenhal (middenschip hoger)
  b.box(w - 2 * bw, h1 + h2, d - 2 * bw, M.stucco, 0, y0, 0);
  b.box(w * 0.7, 5, d * 0.45, M.stucco, 0, y0 + h1 + h2, 0);
  // arcaden twee verdiepingen, alle zijden waar zichtbaar
  const sides = aemilia ? [[0, d / 2, w, 0]] : [[0, d / 2, w, 0], [0, -d / 2, w, Math.PI], [w / 2, 0, d, Math.PI / 2], [-w / 2, 0, d, -Math.PI / 2]];
  for (const [cx, cz, len, ry] of sides) {
    const n = Math.round(len / bw), s = len / n;
    for (let f = 0; f < 2; f++) {
      const y = y0 + f * h1, hh = f ? h2 : h1;
      for (let i = 0; i <= n; i++) {
        const t = -len / 2 + i * s, px = cx + Math.cos(ry) * t, pz = cz - Math.sin(ry) * t;
        b.box(1.4, hh - 1.4, 1.4, aemilia ? M.marble : M.marble, px, y, pz, ry);
        b.add(new THREE.CylinderGeometry(0.4, 0.45, hh - 1.4, 10), M.marble, px + Math.sin(ry) * 0.8, y + (hh - 1.4) / 2, pz + Math.cos(ry) * 0.8);
      }
      for (let i = 0; i < n; i++) { // boog als halve ring
        const t = -len / 2 + (i + 0.5) * s, px = cx + Math.cos(ry) * t, pz = cz - Math.sin(ry) * t;
        const a = new THREE.CylinderGeometry(s / 2 - 0.7, s / 2 - 0.7, 1.4, 12, 1, true, Math.PI / 2, Math.PI);
        a.rotateX(Math.PI / 2); a.rotateY(ry);
        b.add(a, M.marble, px, y + hh - 1.4 - (s / 2 - 0.7) * 0.15, pz, 0, 0, 0);
        b.box(s, (s / 2) * 0.6, 1.4, M.marble, px, y + hh - 1.4 - 0.1 + 0.15, pz, ry);
      }
      b.box(len + 1.4, 1.4, 1.8, M.marble, cx, y + hh - 1.4, cz, ry);
    }
  }
  if (aemilia) { // tabernae achter de portiek
    for (let i = 0; i < 16; i++) b.box(bw - 1, 5, 0.3, M.dark, -w / 2 + bw * (i + 0.5), y0, d / 2 - bw + 0.4);
    b.box(w, 3, 1.5, M.stucco, 0, y0 + h1 + h2, d / 2);
  }
  // daken
  b.box(w + 1, 0.4, d + 1, M.tiles, 0, y0 + h1 + h2 - 0.1, 0);
  roof(b, d * 0.45 + 1, w * 0.7 + 1, y0 + h1 + h2 + 5, 0, 0.35, M.tiles, Math.PI / 2, M.stucco);
  return b;
}

function curia(L) {
  const b = new Builder(), w = L.w, d = L.d;
  for (let i = 0; i < 6; i++) b.box(w * 0.7, 1.8 - i * 0.3, 0.45, M.marble, 0, 0, d / 2 + 0.25 + (5 - i) * 0.45);
  b.box(w, 1.8, d, M.trav, 0, 0, 0);
  b.box(w, 19, d, M.brick, 0, 1.8, 0);
  b.box(w + 0.05, 13, 0.3, M.stucco, 0, 1.8, d / 2); // stuc met marmerimitatie op de gevel
  b.box(w + 0.6, 1.2, d + 0.6, M.stucco, 0, 20.8, 0);
  for (let i = -1; i <= 1; i++) b.box(3, 4.5, 0.4, M.dark, i * 5, 15, d / 2 + 0.05);
  b.box(3.4, 7.5, 0.4, M.bronze, 0, 1.8, d / 2 + 0.08);
  const g = gable(w + 0.6, 5.5, d + 0.6); b.add(g, M.stucco, 0, 22, 0);
  const slope = Math.hypot(w / 2, 5.5), ang = Math.atan2(5.5, w / 2 + 0.3);
  b.add(new THREE.BoxGeometry(slope + 0.6, 0.35, d + 1), M.tiles, -w / 4, 22 + 2.9, 0, 0, 0, ang);
  b.add(new THREE.BoxGeometry(slope + 0.6, 0.35, d + 1), M.tiles, w / 4, 22 + 2.9, 0, 0, 0, -ang);
  b.add(new THREE.SphereGeometry(0.9, 12, 8), M.gold, 0, 28.3, d / 2); // Victoria-akroterion (vereenvoudigd)
  return b;
}

function rostra(L) {
  const b = new Builder(), w = L.w, d = L.d, h = L.h;
  b.box(w, h, d, M.marble, 0, 0, 0);
  b.box(w + 0.4, 0.4, d + 0.4, M.marble, 0, h, 0);
  for (let i = 0; i < 11; i++) b.box(0.25, 1, 0.25, M.marble, -w / 2 + 1 + i * (w - 2) / 10, h + 0.4, d / 2 - 0.2);
  b.box(w, 0.15, 0.2, M.marble, 0, h + 1.35, d / 2 - 0.2);
  for (let i = 0; i < 9; i++) { const x = -w / 2 + 2 + i * (w - 4) / 8; b.add(new THREE.ConeGeometry(0.4, 2, 8), M.bronze, x, h * 0.55, d / 2 + 0.9, 0, Math.PI / 2); b.add(new THREE.BoxGeometry(0.2, 0.9, 1), M.bronze, x, h * 0.55, d / 2 + 0.4); }
  for (let i = 0; i < 6; i++) b.box(2.4, 0.3, 0.45, M.marble, 0, i * 0.3 - 0.3 + 0.3, -d / 2 - 0.25 - i * 0.45 + 0.0);
  return b;
}

function round(L) { // Vesta
  const b = new Builder(), r = L.r, ph = L.podium;
  b.cyl(r + 0.5, ph, M.trav, 0, 0, 0, 40);
  for (let i = 0; i < 8; i++) b.box(3, ph - i * ph / 8, 0.35, M.marble, 0, 0, r + 0.3 + (7 - i) * 0.35);
  const ch = 9;
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; b.add(columnGeo('corinthian', 0.42, ch), M.marble, Math.sin(a) * (r - 0.6), ph, Math.cos(a) * (r - 0.6), 0, 0, 0, true); }
  b.cyl(r - 2.3, ch, M.marble, 0, ph, 0, 32);
  b.cyl(r + 0.2, 1.1, M.marble, 0, ph + ch, 0, 40);
  b.add(new THREE.ConeGeometry(r + 0.6, 4.5, 40), M.bronze, 0, ph + ch + 1.1 + 2.25, 0);
  b.box(2, 5, 0.3, M.dark, 0, ph, r - 2.2);
  return b;
}

function arch(L) {
  const b = new Builder(), w = L.w, d = L.d;
  const xs = [-w / 2 + 1, -w / 2 + 4.2, -3.2, 3.2, w / 2 - 4.2, w / 2 - 1];
  for (let i = 0; i < 6; i += 2) { const cx = (xs[i] + xs[i + 1]) / 2; b.box(xs[i + 1] - xs[i] + 0, 0, d, M.marble, cx, 0, 0); }
  for (const x of [-w / 2 + 1, -3.2, 3.2, w / 2 - 1]) b.box(2, 8, d, M.marble, x, 0, 0);
  for (const [cx, sw] of [[0, 4.4], [-(w / 2 + 3.2) / 2, w / 2 - 4.2]]) {
    for (const sx of cx ? [cx, -cx] : [0]) {
      const a = new THREE.CylinderGeometry(sw / 2 + 0.01, sw / 2 + 0.01, d, 12, 1, true, Math.PI / 2, Math.PI); a.rotateX(Math.PI / 2);
      b.add(a, M.marble, sx, 8, 0);
    }
  }
  b.box(w, 4, d, M.marble, 0, 8, 0);
  b.box(w + 0.6, 2, d + 0.6, M.marble, 0, 12, 0);
  b.box(4, 1.5, 2.5, M.bronze, 0, 14, 0);
  for (let i = 0; i < 4; i++) b.box(0.6, 1.8, 1.6, M.bronze, -1.5 + i, 15.5, 0);
  return b;
}

function regia(L) {
  const b = new Builder();
  b.box(L.w, 0.6, L.d, M.marble, 0, 0, 0);
  b.box(L.w, 7, L.d * 0.55, M.marble, 0, 0.6, -L.d * 0.2);
  b.box(L.w * 0.6, 5, L.d * 0.4, M.stucco, -L.w * 0.18, 0.6, L.d * 0.27);
  b.box(2.5, 4, 0.3, M.dark, 0, 0.6, L.d * 0.08);
  b.box(L.w + 0.4, 0.4, L.d * 0.55 + 0.4, M.tiles, 0, 7.6, -L.d * 0.2);
  return b;
}

function atrium(L) {
  const b = new Builder(), w = L.w, d = L.d;
  for (const [x, z, ww, dd] of [[0, d / 2 - 4, w, 8], [0, -d / 2 + 4, w, 8], [w / 2 - 4, 0, 8, d - 16], [-w / 2 + 4, 0, 8, d - 16]]) {
    b.box(ww, 9, dd, M.stucco, x, 0, z); b.box(ww + 0.6, 0.4, dd + 0.6, M.tiles, x, 9, z);
    for (let i = 0; i < 4; i++) b.box(1.6, 2.2, 0.2, M.dark, x - ww / 2 + ww * (i + 0.5) / 4, 5, z + dd / 2 + 0.01);
  }
  b.box(w - 16, 0.1, d - 16, M.ground, 0, 0, 0);
  return b;
}

function tabularium(L) {
  const b = new Builder(), w = L.w, d = L.d;
  b.box(w, 22, d, M.tuff, 0, 0, 0);
  for (let i = 0; i < 9; i++) b.box(1.2, 2, 0.3, M.dark, -w / 2 + 6 + i * (w - 12) / 8, 12, d / 2 + 0.01);
  const n = 11, s = (w - 4) / n;
  for (let i = 0; i <= n; i++) { const x = -w / 2 + 2 + i * s; b.box(2.2, 8, 3, M.trav, x, 22, d / 2 - 1.5); b.add(new THREE.CylinderGeometry(0.5, 0.55, 7.5, 10), M.trav, x, 22 + 3.75, d / 2 + 0.3); }
  for (let i = 0; i < n; i++) { const x = -w / 2 + 2 + (i + 0.5) * s; const a = new THREE.CylinderGeometry(s / 2 - 1.1, s / 2 - 1.1, 3, 10, 1, true, Math.PI / 2, Math.PI); a.rotateX(Math.PI / 2); b.add(a, M.trav, x, 22 + 6, d / 2 - 1.5); }
  b.box(w, 2.2, 3, M.trav, 0, 30, d / 2 - 1.5);
  b.box(w, 10, d - 3, M.stucco, 0, 22, -1.5);
  b.box(w + 0.6, 0.4, d + 0.6, M.tiles, 0, 32, 0);
  return b;
}

function small(L) {
  const b = new Builder();
  if (L.id === 'lacus-curtius') {
    b.box(L.w, 0.05, L.d, M.ground, 0, 0, 0);
    for (let i = 0; i < 24; i++) { const t = i / 24, per = 2 * (L.w + L.d); let p = t * per, x, z; if (p < L.w) { x = -L.w / 2 + p; z = -L.d / 2; } else if ((p -= L.w) < L.d) { x = L.w / 2; z = -L.d / 2 + p; } else if ((p -= L.d) < L.w) { x = L.w / 2 - p; z = L.d / 2; } else { p -= L.w; x = -L.w / 2; z = L.d / 2 - p; } b.box(0.3, 0.9, 0.3, M.marble, x, 0, z); }
    b.box(L.w, 0.12, 0.2, M.marble, 0, 0.9, -L.d / 2); b.box(L.w, 0.12, 0.2, M.marble, 0, 0.9, L.d / 2);
    b.box(0.2, 0.12, L.d, M.marble, -L.w / 2, 0.9, 0); b.box(0.2, 0.12, L.d, M.marble, L.w / 2, 0.9, 0);
    b.cyl(1, 0.8, M.marble, 1.5, 0, 1, 20); b.cyl(0.85, 0.82, M.dark, 1.5, 0, 1, 20);
  } else if (L.id === 'milliarium-aureum') {
    b.box(1.8, 0.6, 1.8, M.marble, 0, 0, 0); b.cyl(L.r, L.h, M.gold, 0, 0.6, 0, 20); b.box(1.6, 0.4, 1.6, M.marble, 0, 0.6 + L.h, 0);
  } else if (L.id === 'comitium') {
    b.box(L.w, 0.08, L.d, M.trav, 0, 0, 0); b.box(4, 0.1, 3.5, M.black, 4, 0, 1);
  } else if (L.id === 'carcer') {
    b.box(L.w, L.h, L.d, M.tuff, 0, 0, 0); b.box(1.6, 2.4, 0.3, M.dark, 0, 0, L.d / 2 + 0.01); b.box(L.w + 0.4, 0.6, L.d + 0.4, M.trav, 0, L.h, 0);
  }
  return b;
}

const BUILDERS = {
  'rostra': rostra, 'templum-saturni': temple, 'templum-concordiae': temple, 'templum-divi-iuli': temple, 'templum-castoris': temple, 'templum-iovis': temple,
  'tabularium': tabularium, 'curia-julia': curia, 'basilica-aemilia': L => basilica(L, true), 'basilica-julia': L => basilica(L, false),
  'arcus-augusti': arch, 'regia': regia, 'aedes-vestae': round, 'atrium-vestae': atrium,
  'lacus-curtius': small, 'milliarium-aureum': small, 'comitium': small, 'carcer': small,
};

// ---------- terrein, straten, achtergrondbebouwing ----------
function terrain(scene) {
  const size = 700, seg = 140;
  const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, groundHeightAt(p.getX(i), p.getZ(i)) - 0.05);
  g.computeVertexNormals();
  const tex = M.ground.map.clone(); tex.repeat.set(size / 8, size / 8); tex.needsUpdate = true;
  const ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
  ground.receiveShadow = true; scene.add(ground);
  // plaveisel van het plein
  const pw = PLAZA.maxX - PLAZA.minX + 30, pd = PLAZA.maxZ - PLAZA.minZ + 6;
  const pg = new THREE.PlaneGeometry(pw, pd); pg.rotateX(-Math.PI / 2);
  const pt = M.trav.map.clone(); pt.repeat.set(pw / 3.2, pd / 3.2); pt.needsUpdate = true;
  const plaza = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: pt, roughness: 0.85 }));
  plaza.position.set((PLAZA.minX + PLAZA.maxX) / 2 + 5, 0.01, (PLAZA.minZ + PLAZA.maxZ) / 2); plaza.receiveShadow = true; scene.add(plaza);
  // straten
  const b = new Builder();
  for (const s of STREETS) for (let i = 0; i < s.pts.length - 1; i++) {
    const [x1, z1] = s.pts[i], [x2, z2] = s.pts[i + 1], len = Math.hypot(x2 - x1, z2 - z1);
    const ang = Math.atan2(x2 - x1, z2 - z1), y = Math.max(groundHeightAt(x1, z1), groundHeightAt(x2, z2));
    const segs = Math.max(1, Math.ceil(len / 6));
    for (let k = 0; k < segs; k++) { const t = (k + 0.5) / segs, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t; b.add(new THREE.BoxGeometry(s.w, 0.1, len / segs + 0.6), M.basalt, x, groundHeightAt(x, z) + 0.03, z, ang); }
  }
  b.build(scene);
}

function insideAny(x, z, pad) {
  for (const L of LAYOUT) { const r = (L.r ?? Math.max(L.w, L.d) / 2) + pad; if (Math.abs(x - L.x) < r && Math.abs(z - L.z) < r) return true; }
  if (x > PLAZA.minX - 15 && x < PLAZA.maxX + 40 && z > PLAZA.minZ - 10 && z < PLAZA.maxZ + 10) return true;
  for (const s of STREETS) for (let i = 0; i < s.pts.length - 1; i++) {
    const [x1, z1] = s.pts[i], [x2, z2] = s.pts[i + 1], dx = x2 - x1, dz = z2 - z1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz)));
    if (Math.hypot(x - x1 - dx * t, z - z1 - dz * t) < s.w / 2 + 5) return true;
  }
  return false;
}

function city(scene) {
  const b = new Builder(); let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let x = -240; x < 260; x += 14) for (let z = -240; z < 240; z += 14) {
    const px = x + R() * 6, pz = z + R() * 6;
    if (Math.hypot(px - 10, pz) < 95 || insideAny(px, pz, 8)) continue;
    const w = 8 + R() * 6, d = 8 + R() * 6, h = 6 + R() * (pz < -60 ? 14 : 8), y = groundHeightAt(px, pz) - 0.5, ry = (R() - 0.5) * 0.3;
    const m = M.house[Math.floor(R() * M.house.length)];
    b.box(w, h, d, m, px, y, pz, ry);
    b.box(w + 0.8, 0.4, d + 0.8, M.tiles, px, y + h, pz, ry);
  }
  b.build(scene);
  // cipressen en pijnbomen op de heuvels
  const tb = new Builder(), leaf = new THREE.MeshStandardMaterial({ color: 0x3f5a2c, roughness: 1 }), trunk = new THREE.MeshStandardMaterial({ color: 0x5a4330 });
  for (let i = 0; i < 160; i++) {
    const x = -220 + R() * 440, z = -200 + R() * 400; if (insideAny(x, z, 4)) continue;
    const y = groundHeightAt(x, z); if (y < 3 && R() < 0.8) continue;
    if (R() < 0.5) { tb.add(new THREE.ConeGeometry(1.2, 11, 8), leaf, x, y + 6, z); }
    else { tb.cyl(0.3, 7, trunk, x, y, z, 6); tb.add(new THREE.SphereGeometry(4, 10, 6), leaf, x, y + 8, z); }
  }
  tb.build(scene);
}

function statues(scene) {
  const b = new Builder();
  const spots = [[-30, 24], [-15, 24], [0, 24], [15, 24], [30, 24], [-30, -24], [-10, -24], [10, -24], [30, -24], [42, 10], [42, -10]];
  for (const [x, z] of spots) {
    b.box(1.6, 3.2, 1.6, M.marble, x, 0, z);
    b.cyl(0.32, 1.1, M.bronze, x, 3.2, z, 10); b.cyl(0.35, 0.8, M.bronze, x, 4.3, z, 10, 0.28); b.add(new THREE.SphereGeometry(0.24, 10, 8), M.bronze, x, 5.35, z);
  }
  b.build(scene);
}

export function buildWorld(scene) {
  initMaterials();
  terrain(scene);
  const buildings = [];
  for (const L of LAYOUT) {
    const fn = BUILDERS[L.id]; if (!fn) continue;
    const root = new THREE.Group(); fn(L).build(root);
    root.position.set(L.x, 0, L.z); root.rotation.y = L.rot;
    root.name = L.id; scene.add(root); buildings.push({ id: L.id, root });
  }
  city(scene); statues(scene);
  return { buildings, update() {} };
}
