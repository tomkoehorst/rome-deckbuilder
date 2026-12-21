// Zet een gescand glTF/GLB-model om naar een klein binair bestand voor de Forum-wandeling.
// Gebruik: node scan2bin.mjs <in.glb|gltf> <out.bin> <doel-driehoeken> [rotX-graden]
// Formaat: 'RSC1', u32 nVert, u32 nIdx, f32 sx, sy, sz (afmetingen), dan int16 xyz (genormaliseerd -32767..32767 t.o.v. halve afmetingen),
// dan indices (u16 als nVert < 65536, anders u32). Oorsprong: midden van de voet (y = 0 onderaan).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, dedup, flatten, join, prune } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import { writeFileSync } from 'node:fs';

const [, , inp, out, targetStr, rotXStr] = process.argv;
const target = +targetStr || 20000;
import { readFileSync } from 'node:fs';
let P = [], I = [];
if (inp.toLowerCase().endsWith('.obj')) {
  const lines = readFileSync(inp, 'utf8').split('\n');
  for (const l of lines) {
    if (l.charCodeAt(0) === 118 && l.charCodeAt(1) === 32) { const a = l.split(' '); P.push(+a[1], +a[2], +a[3]); }
    else if (l.charCodeAt(0) === 102) { const a = l.trim().split(/\s+/).slice(1).map((x) => parseInt(x) - 1); for (let k = 1; k < a.length - 1; k++) I.push(a[0], a[k], a[k + 1]); }
  }
} else if (inp.toLowerCase().endsWith('.stl')) {
  // binair STL: 80 bytes kop, u32 aantal, per driehoek 50 bytes; hoekpunten samenvoegen op positie
  const b = readFileSync(inp); const n = b.readUInt32LE(80); const map = new Map();
  for (let t = 0; t < n; t++) {
    const o = 84 + t * 50 + 12;
    for (let k = 0; k < 3; k++) {
      const x = b.readFloatLE(o + k * 12), y = b.readFloatLE(o + k * 12 + 4), z = b.readFloatLE(o + k * 12 + 8);
      const key = x + ',' + y + ',' + z; let id = map.get(key);
      if (id === undefined) { id = P.length / 3; map.set(key, id); P.push(x, y, z); }
      I.push(id);
    }
  }
} else {
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });
const doc = await io.read(inp);
// alles behalve geometrie weg
for (const t of doc.getRoot().listTextures()) t.dispose();
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
  for (const s of p.listSemantics()) if (s !== 'POSITION') p.setAttribute(s, null);
}
await doc.transform(dedup(), flatten(), join({ keepNamed: false }), weld(), prune());

// alle driehoeken in wereldcoördinaten verzamelen
for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh(); if (!mesh) continue;
  const M = node.getWorldMatrix();
  for (const prim of mesh.listPrimitives()) {
    if (prim.getMode() !== 4) continue;
    const pos = prim.getAttribute('POSITION'); const idx = prim.getIndices();
    const base = P.length / 3; const v = [0, 0, 0];
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, v);
      const x = M[0] * v[0] + M[4] * v[1] + M[8] * v[2] + M[12];
      const y = M[1] * v[0] + M[5] * v[1] + M[9] * v[2] + M[13];
      const z = M[2] * v[0] + M[6] * v[1] + M[10] * v[2] + M[14];
      P.push(x, y, z);
    }
    if (idx) for (let i = 0; i < idx.getCount(); i++) I.push(base + idx.getScalar(i));
    else for (let i = 0; i < pos.getCount(); i++) I.push(base + i);
  }
}
}
let pos = new Float32Array(P), ind = new Uint32Array(I); P = null; I = null;
console.log('in:', pos.length / 3, 'vert', ind.length / 3, 'tri');

// optioneel draaien om X (als het model niet rechtop staat)
const rx = (+rotXStr || 0) * Math.PI / 180;
if (rx) for (let i = 0; i < pos.length; i += 3) { const y = pos[i + 1], z = pos[i + 2]; pos[i + 1] = y * Math.cos(rx) - z * Math.sin(rx); pos[i + 2] = y * Math.sin(rx) + z * Math.cos(rx); }

// vereenvoudigen met meshoptimizer
await MeshoptSimplifier.ready;
const ratio = Math.min(1, target * 3 / ind.length);
if (ratio < 1) {
  const [res] = MeshoptSimplifier.simplify(ind, pos, 3, Math.floor(ind.length * ratio / 3) * 3, 0.05, ['LockBorder']);
  ind = res;
}
// ongebruikte hoekpunten verwijderen
const remap = new Int32Array(pos.length / 3).fill(-1); const NP = []; let n = 0;
const NI = new Uint32Array(ind.length);
for (let i = 0; i < ind.length; i++) { const k = ind[i]; if (remap[k] < 0) { remap[k] = n++; NP.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]); } NI[i] = remap[k]; }
pos = new Float32Array(NP); ind = NI;

// begrenzing, voet op y = 0, midden op x/z
const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < pos.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], pos[i + a]); mx[a] = Math.max(mx[a], pos[i + a]); }
const size = [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]];
const c = [(mx[0] + mn[0]) / 2, (mx[1] + mn[1]) / 2, (mx[2] + mn[2]) / 2];
const q = new Int16Array(pos.length);
for (let i = 0; i < pos.length; i += 3) for (let a = 0; a < 3; a++) q[i + a] = Math.round(((pos[i + a] - c[a]) / (size[a] / 2)) * 32767);
const big = n >= 65536;
const head = new ArrayBuffer(4 + 8 + 12); const dv = new DataView(head);
[82, 83, 67, 49].forEach((b, i) => dv.setUint8(i, b));
dv.setUint32(4, n, true); dv.setUint32(8, ind.length, true);
dv.setFloat32(12, size[0], true); dv.setFloat32(16, size[1], true); dv.setFloat32(20, size[2], true);
const idxBuf = big ? new Uint32Array(ind) : new Uint16Array(ind);
const pad = (q.byteLength % 4) ? 2 : 0;
writeFileSync(out, Buffer.concat([Buffer.from(head), Buffer.from(q.buffer), Buffer.alloc(pad), Buffer.from(idxBuf.buffer)]));
console.log('uit:', n, 'vert', ind.length / 3, 'tri', 'afmetingen', size.map((v) => v.toFixed(3)).join(' x '));
