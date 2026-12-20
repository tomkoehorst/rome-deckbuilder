// Materiaalbibliotheek: PBR-materialen met procedurele texturen.
// Polychromie: Romeinse gebouwen waren gedeeltelijk beschilderd (friezen, kapitelen, timpanen),
// brons was glanzend en veel daklijsten/beelden waren verguld.

import * as THREE from 'three/webgpu';
import * as TX from './textures.js';
import { applyScan } from './scanned.js';

function std(params) {
  const m = new THREE.MeshStandardMaterial(params);
  return m;
}
function withTex(tex, extra = {}) {
  return std({ map: tex.map, normalMap: tex.normalMap, roughnessMap: tex.roughnessMap, roughness: 1, metalness: 0, ...extra });
}

export class Materials {
  constructor({ quality = 'high' } = {}) {
    this.q = quality;
    this.cache = new Map();
    this.defs = this._defs();
  }
  get(key) {
    if (this.cache.has(key)) return this.cache.get(key);
    const def = this.defs[key];
    if (!def) { console.warn('onbekend materiaal', key); return this.get('marble'); }
    const m = applyScan(def(), key); // gescande textuur erover zodra die geladen is
    m.name = key;
    this.cache.set(key, m);
    return m;
  }
  set(key, mat) { this.cache.set(key, mat); mat.name = key; }

  _defs() {
    const N = this.q === 'low' ? 256 : 512;
    const big = this.q === 'low' ? 512 : 1024;
    const flutesN = TX.flutes({ perTile: 4 });
    flutesN.repeat.set(6, 1);
    const once = (f) => { let v; return () => (v ||= f()); };
    const marbleT = once(() => TX.marble({ n: N, meters: 3 }));
    const ashlarT = once(() => TX.marble({ n: big, meters: 6, blocks: [3, 10], veins: 0.25, seed: 4 }));
    return {
      marble: () => withTex(marbleT()),
      marbleWarm: () => withTex(marbleT(), { color: new THREE.Color(1.0, 0.95, 0.86) }),
      marbleAshlar: () => withTex(ashlarT()),
      // zuilschacht: wit marmer met cannelures (24 groeven rond)
      shaftFluted: () => {
        const t = TX.marble({ n: N, meters: 1, seed: 8 });
        t.map.repeat.set(4, 5); t.roughnessMap.repeat.set(4, 5);
        const m = std({ map: t.map, roughnessMap: t.roughnessMap, roughness: 1, normalMap: flutesN, normalScale: new THREE.Vector2(1.2, 1.2) });
        return m;
      },
      shaftPlain: () => withTex(TX.marble({ n: N, meters: 2, seed: 9, veins: 0.35 })),
      // gekleurde marmersoorten (Basilica Aemilia, Curia, Concordia)
      giallo: () => withTex(TX.marble({ n: N, meters: 2, base: [0.86, 0.72, 0.42], vein: [0.62, 0.38, 0.2], veins: 0.7, seed: 41, rough: 0.22 })),
      pavonazzetto: () => withTex(TX.marble({ n: N, meters: 2, base: [0.92, 0.89, 0.86], vein: [0.45, 0.2, 0.32], veins: 1.4, seed: 43, rough: 0.22 })),
      africano: () => withTex(TX.marble({ n: N, meters: 2, base: [0.18, 0.17, 0.16], vein: [0.6, 0.25, 0.2], veins: 1.5, seed: 47, rough: 0.2 })),
      cipollino: () => withTex(TX.marble({ n: N, meters: 2, base: [0.72, 0.78, 0.7], vein: [0.3, 0.45, 0.35], veins: 1.6, seed: 53, rough: 0.25 })),
      nero: () => withTex(TX.marble({ n: N, meters: 2, base: [0.06, 0.06, 0.07], vein: [0.4, 0.4, 0.42], veins: 0.5, seed: 59, rough: 0.15 })),
      travertine: () => withTex(TX.travertine({ n: N, meters: 2.5 })),
      pavement: () => withTex(TX.pavement({ n: big, meters: 12 })),
      basalt: () => withTex(TX.basalt({ n: N, meters: 5 })),
      roof: () => withTex(TX.roofTiles({ n: N, meters: 3 })),
      // vergulde bronzen dakpannen (Capitolijnse tempel, Catulus) en bronzen pannen (Vesta)
      roofGilded: () => { const t = TX.roofTiles({ n: N, meters: 3, seed: 14 }); return std({ color: 0xe8b860, metalness: 1, roughness: 0.45, normalMap: t.normalMap }); },
      roofBronze: () => { const t = TX.roofTiles({ n: N, meters: 2, seed: 15 }); return std({ color: 0x9a7048, metalness: 1, roughness: 0.5, normalMap: t.normalMap }); },
      floorSectile: () => withTex(TX.opusSectile({ n: N, meters: 3 })),
      coffers: () => { const t = TX.coffers({}); const m = withTex(t); m.metalness = 0; return m; },
      earth: () => withTex(TX.travertine({ n: N, meters: 6, seed: 81, base: [0.6, 0.53, 0.44] })),
      brick: () => withTex(TX.brick({ n: N, meters: 2 })),
      stucco: () => withTex(TX.stucco({ n: N, meters: 4 })),
      stuccoMarble: () => withTex(TX.stucco({ n: N, meters: 6, base: [0.93, 0.91, 0.86], blocks: [2, 6], seed: 61 })),
      stuccoPlain: () => withTex(TX.stucco({ n: N, meters: 5, base: [0.86, 0.8, 0.7], blocks: null, seed: 63 })),
      stuccoOchre: () => withTex(TX.stucco({ n: N, meters: 5, base: [0.82, 0.62, 0.38], blocks: null, seed: 67 })),
      stuccoRed: () => withTex(TX.stucco({ n: N, meters: 5, base: [0.55, 0.18, 0.12], blocks: null, seed: 71 })),
      tufa: () => withTex(TX.tufa({ n: N, meters: 4 })),
      peperino: () => withTex(TX.tufa({ n: N, meters: 4, base: [0.48, 0.47, 0.44], seed: 73 })),
      grass: () => withTex(TX.grass({ n: N, meters: 8 })),
      // metalen
      bronze: () => std({ color: 0x8a5e38, metalness: 1, roughness: 0.42 }),
      darkBronze: () => std({ color: 0x5a4030, metalness: 1, roughness: 0.55 }),
      gilded: () => std({ color: 0xe8b450, metalness: 1, roughness: 0.32 }),
      // beschildering (polychromie)
      paintRed: () => std({ color: 0x8e2a1e, roughness: 0.75 }),
      paintBlue: () => std({ color: 0x1f4a8c, roughness: 0.75 }), // Egyptisch blauw
      paintOchre: () => std({ color: 0xc8963c, roughness: 0.75 }),
      paintGreen: () => std({ color: 0x2f5a3a, roughness: 0.75 }),
      paintBlack: () => std({ color: 0x151312, roughness: 0.7 }),
      wood: () => std({ color: 0x4a3222, roughness: 0.8 }),
      interiorDark: () => std({ color: 0x2a2420, roughness: 0.9 }),
      leaves: () => std({ color: 0x2f4a26, roughness: 0.9, side: THREE.DoubleSide }),
      leavesOlive: () => std({ color: 0x5b6b48, roughness: 0.9, side: THREE.DoubleSide }),
      bark: () => std({ color: 0x4b3a2c, roughness: 1 }),
      water: () => std({ color: 0x1c2a2a, roughness: 0.05, metalness: 0.1 }),
      nicheWall: () => { const t = ashlarT(); return std({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, side: THREE.DoubleSide }); },
      capital: () => {
        const t = marbleT();
        return std({ map: t.map, roughnessMap: t.roughnessMap, roughness: 1, side: THREE.DoubleSide });
      },
      skin: () => std({ color: 0xb58463, roughness: 0.7 }),
      cloth: () => std({ color: 0xffffff, roughness: 0.95 }), // menigte: kleur per instantie
    };
  }
}
