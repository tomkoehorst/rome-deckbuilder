// Gescande PBR-texturen (fotogrammetrie) van Poly Haven, licentie CC0: vrij te gebruiken, geen naamsvermelding nodig.
// Bron: https://polyhaven.com/textures. Bestanden staan in forum/assets/textures als <id>_diff/_nor/_rough.jpg (1k, pavement 2k).
//
// Werkwijze: elk materiaal begint met zijn procedurele textuur. Zodra de drie gescande bestanden binnen zijn,
// worden ze verwisseld. Lukt het laden niet (bestand ontbreekt, offline), dan blijft de procedurele versie staan.

import * as THREE from 'three/webgpu';

// Welke gescande textuur bij welk materiaal hoort.
// meters = hoeveel meter de textuur in de wereld beslaat (UV's zijn in meters, zie world/builder.js).
export const SCANS = {
  // grote travertijnplaten van het Forumplein (Surdinus, ca. 12 v.Chr.)
  pavement: { id: 'sandstone_blocks_08', meters: 6, color: [0.94, 0.89, 0.8], normal: 1.6 },
  // travertijnblokken in muren en podia
  travertine: { id: 'sandstone_blocks_08', meters: 3, color: [1.02, 0.98, 0.9] },
  // veelhoekig basalt (selce) van de Via Sacra
  basalt: { id: 'grey_stone_path', meters: 1.8, color: [0.72, 0.71, 0.7], normal: 1.3 },
  // tufsteen in opus quadratum (Tabularium, Carcer)
  tufa: { id: 'yellow_stone_wall', meters: 3.5, color: [0.95, 0.9, 0.8] },
  // peperino: grijze vulkanische steen
  peperino: { id: 'rock_wall_08', meters: 3 },
  // baksteen (opus latericium)
  brick: { id: 'red_brick', meters: 1.4 },
  // kalkpleister; de kleur van elke variant komt uit `color`
  stucco: { id: 'white_stucco_02', meters: 1.8, color: [0.92, 0.88, 0.8] },
  stuccoMarble: { id: 'white_stucco_02', meters: 1.8, color: [0.96, 0.94, 0.89] },
  stuccoPlain: { id: 'white_stucco_02', meters: 1.8, color: [0.88, 0.82, 0.71] },
  stuccoOchre: { id: 'white_stucco_02', meters: 1.8, color: [0.85, 0.64, 0.39] },
  stuccoRed: { id: 'white_stucco_02', meters: 1.8, color: [0.58, 0.19, 0.13] },
  // terracotta dakpannen (tegulae en imbrices)
  roof: { id: 'clay_roof_tiles_02', meters: 2.5 },
};

// Map met de texturen. In de losse Forum-wandeling ligt die naast src/; de campagne zet window.__forumTextureBase.
function baseUrl() {
  const g = globalThis.__forumTextureBase;
  if (g) return g.endsWith('/') ? g : g + '/';
  return new URL('../../assets/textures/', import.meta.url).href;
}

const loader = new THREE.TextureLoader();
const sets = new Map(); // id -> Promise<{map, normalMap, roughnessMap}>

function load(url, srgb) {
  return new Promise((ok, fail) => {
    loader.load(url, (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = 8;
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      ok(t);
    }, undefined, fail);
  });
}

function loadSet(id) {
  if (!sets.has(id)) {
    const b = baseUrl() + id;
    sets.set(id, Promise.all([load(b + '_diff.jpg', true), load(b + '_nor.jpg', false), load(b + '_rough.jpg', false)])
      .then(([map, normalMap, roughnessMap]) => ({ map, normalMap, roughnessMap })));
  }
  return sets.get(id);
}

// Eén gescande set kan door meerdere materialen met een andere schaal gebruikt worden: dan krijgt elk een kloon.
function scaled(tex, meters) {
  const t = tex.userData.used ? tex.clone() : tex;
  tex.userData.used = true;
  t.repeat.set(1 / meters, 1 / meters);
  t.needsUpdate = true;
  return t;
}

// Zet de gescande textuur op het materiaal zodra die geladen is. Geeft het materiaal direct terug.
export function applyScan(mat, key) {
  const s = SCANS[key];
  if (!s || globalThis.__forumNoScans) return mat;
  loadSet(s.id).then((set) => {
    mat.map = scaled(set.map, s.meters);
    mat.normalMap = scaled(set.normalMap, s.meters);
    mat.roughnessMap = scaled(set.roughnessMap, s.meters);
    mat.roughness = 1;
    mat.normalScale = new THREE.Vector2(s.normal ?? 1, s.normal ?? 1);
    if (s.color) mat.color.setRGB(...s.color);
    else mat.color.setRGB(1, 1, 1);
    mat.needsUpdate = true;
  }).catch(() => { /* geen gescande textuur: de procedurele blijft staan */ });
  return mat;
}
