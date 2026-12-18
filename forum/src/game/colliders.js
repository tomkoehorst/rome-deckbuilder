// Botsingsvormen (2D, bovenaanzicht) afgeleid van de gedeelde plattegrond.
import { LAYOUT } from '../shared/layout.js';

const WALKABLE = new Set(['comitium']);
// Zijtrappen/platforms die de graphics buiten w laten uitsteken (m, totaal).
const EXTRA_W = { 'templum-divi-iuli': 7, 'templum-castoris': 7 };

function rect(x, z, rot, w, d, ox = 0, oz = 0, id) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return { type: 'rect', id, x: x + ox * c + oz * s, z: z - ox * s + oz * c, rot, hw: w / 2, hd: d / 2 };
}

export function buildColliders() {
  const out = [];
  for (const L of LAYOUT) {
    if (WALKABLE.has(L.id) || L.base) continue;
    if (L.r) { out.push({ type: 'circle', id: L.id, x: L.x, z: L.z, r: L.r + (L.podium ? 1.5 : 0.5) }); continue; }
    if (L.id === 'arcus-augusti') { // alleen de pijlers, je kunt door de bogen lopen
      for (const px of [-7.5, -3.2, 3.2, 7.5]) out.push(rect(L.x, L.z, L.rot, 2, L.d, px, 0, L.id));
      continue;
    }
    const front = L.podium ? Math.ceil(L.podium / 0.3) * 0.4 : L.steps ? 2 : L.id === 'curia-julia' ? 2.7 : 0;
    const pad = L.steps ? 4 : 0.6;
    out.push(rect(L.x, L.z, L.rot, L.w + pad + (EXTRA_W[L.id] ?? 0), L.d + pad + front, 0, front / 2, L.id));
    if (L.pronaos) out.push(rect(L.x, L.z, L.rot, L.pronaos.w, L.pronaos.d + 6, 0, L.d / 2 + L.pronaos.d / 2 + 3, L.id));
  }
  return out;
}

// Duwt een cirkel (x, z, straal) uit alle vormen. Geeft {x, z} terug.
export function resolve(cols, x, z, r) {
  for (let pass = 0; pass < 2; pass++) for (const c of cols) {
    if (c.type === 'circle') {
      const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), m = c.r + r;
      if (d < m && d > 1e-4) { x = c.x + dx / d * m; z = c.z + dz / d * m; }
      continue;
    }
    const co = Math.cos(c.rot), si = Math.sin(c.rot), dx = x - c.x, dz = z - c.z;
    let lx = dx * co - dz * si, lz = dx * si + dz * co; // naar lokaal
    const ex = c.hw + r, ez = c.hd + r;
    if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
      if (ex - Math.abs(lx) < ez - Math.abs(lz)) lx = Math.sign(lx || 1) * ex; else lz = Math.sign(lz || 1) * ez;
      x = c.x + lx * co + lz * si; z = c.z - lx * si + lz * co;
    }
  }
  return { x, z };
}

// Afstand van een punt tot een gebouw (voor de "dichtbij"-hint).
export function distanceTo(L, x, z) {
  if (L.r) return Math.max(0, Math.hypot(x - L.x, z - L.z) - L.r);
  const co = Math.cos(L.rot), si = Math.sin(L.rot), dx = x - L.x, dz = z - L.z;
  const lx = Math.abs(dx * co - dz * si) - L.w / 2, lz = Math.abs(dx * si + dz * co) - L.d / 2;
  return Math.hypot(Math.max(lx, 0), Math.max(lz, 0));
}
