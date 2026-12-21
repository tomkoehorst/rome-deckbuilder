// Gescande 3D-modellen (fotogrammetrie van echte Romeinse beelden en bouwdelen) in plaats van de zelfgebouwde vormen.
// Bestanden staan in forum/assets/models als .bin (zie tools/scan2bin.mjs): alleen de vorm, geen textuur.
// Het materiaal blijft van ons: schoon marmer, brons of verguldsel, zoals het er in 14 n.Chr. bij stond,
// niet het verweerde oppervlak van de scan. Bronnen en licenties: forum/assets/models/BRONNEN.md.
//
// Werkwijze: elk prototype begint met de zelfgebouwde geometrie. Daarna wordt de scan geladen en
// in precies dezelfde ruimte geschaald (zelfde hoogte en voet), en wordt de geometrie van de meshes verwisseld.
// Lukt het laden niet, dan blijft alles zoals het was.

import * as THREE from 'three/webgpu';

// welk prototype (sleutel in arch.js `cached`) door welke scan vervangen wordt
// fit: 'box' = in de hele begrenzing passen (kapitelen), 'height' = gelijke hoogte, verhoudingen behouden (beelden)
export const SCANS = {
  togate: { file: 'statue_togate.bin', fit: 'height', match: /^statue_togate$/ },
};

export function scanKeyFor(protoKey) {
  for (const [k, s] of Object.entries(SCANS)) if (s.match.test(protoKey)) return k;
  return null;
}

function baseUrl() {
  const g = globalThis.__forumModelBase;
  if (g) return g.endsWith('/') ? g : g + '/';
  return new URL('../../assets/models/', import.meta.url).href;
}

// .bin lezen: 'RSC1', u32 nVert, u32 nIdx, f32 afmetingen xyz, int16 posities, indices
function parse(buf) {
  const dv = new DataView(buf);
  if (String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3)) !== 'RSC1') throw new Error('geen RSC1');
  const n = dv.getUint32(4, true), ni = dv.getUint32(8, true);
  const size = [dv.getFloat32(12, true), dv.getFloat32(16, true), dv.getFloat32(20, true)];
  const q = new Int16Array(buf, 24, n * 3);
  let off = 24 + n * 6; off += off % 4;
  const idx = n < 65536 ? new Uint16Array(buf, off, ni) : new Uint32Array(buf, off, ni);
  // naar eenheden: x/z gecentreerd, y van 0 (voet) tot size.y
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (q[i * 3] / 32767) * size[0] / 2;
    pos[i * 3 + 1] = (q[i * 3 + 1] / 32767) * size[1] / 2 + size[1] / 2;
    pos[i * 3 + 2] = (q[i * 3 + 2] / 32767) * size[2] / 2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx.slice(), 1));
  return { g, size };
}

const loads = new Map();
function load(key) {
  if (!loads.has(key)) {
    // sommige hosts (zoals artifacts) serveren geen .bin: dan staat het bestand ook als <naam>.bin.txt
    const url = baseUrl() + SCANS[key].file;
    const get = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
    loads.set(key, get(url).catch(() => get(url + '.txt'))
      .then(parse));
  }
  return loads.get(key);
}

// Maak een kopie van de scan die precies in de begrenzing van de oude geometrie past.
function fitTo(scan, old, fit) {
  old.computeBoundingBox();
  const bb = old.boundingBox, s = scan.size;
  const w = bb.max.x - bb.min.x, h = bb.max.y - bb.min.y, d = bb.max.z - bb.min.z;
  const g = scan.g.clone();
  if (fit === 'box') g.scale(w / s[0], h / s[1], d / s[2]);
  else { const k = h / s[1]; g.scale(k, k, k); }
  g.translate((bb.min.x + bb.max.x) / 2, bb.min.y, (bb.min.z + bb.max.z) / 2);
  g.computeVertexNormals();
  // lege uv's zodat materialen met texturen niet klagen
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.computeBoundingSphere();
  return g;
}

// Zoek in de scène alle meshes met een prototype dat een scan heeft, en verwissel de geometrie zodra die binnen is.
export function upgradeScans(scene) {
  if (globalThis.__forumNoScans) return Promise.resolve();
  const byKey = new Map();
  scene.traverse((o) => {
    const k = o.isMesh && o.geometry?.userData?.scanKey;
    if (k) { if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(o); }
  });
  return Promise.all([...byKey].map(([k, meshes]) => load(k).then((scan) => {
    const fitted = new Map(); // oude geometrie -> nieuwe, zodat gedeelde prototypes gedeeld blijven
    for (const m of meshes) {
      const old = m.geometry;
      if (!fitted.has(old)) fitted.set(old, fitTo(scan, old, SCANS[k].fit));
      m.geometry = fitted.get(old);
      if (m.isInstancedMesh) m.computeBoundingSphere();
    }
  }).catch(() => { /* geen scan: de zelfgebouwde vorm blijft */ })));
}
