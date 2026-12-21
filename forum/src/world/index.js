// Bouwt de hele wereld van het Forum Romanum (14 n.Chr.) uit layout.js.
// buildWorld(scene) -> { buildings: [{ id, root }], update(dt, ctx) }
// Materialen komen van de renderer (scene.userData.materials).

import * as THREE from 'three/webgpu';
import { LAYOUT, groundHeightAt } from '../shared/layout.js';
import { Materials } from '../render/materials.js';
import { Builder, T, boxB, lathe } from './builder.js';
import { statueProto, pedestal, column } from './arch.js';
import { upgradeScans } from './scans.js';
import * as B from './buildings.js';
import { buildGround, buildPaving, buildVegetation, buildCity } from './terrain.js';
import { buildCrowd } from './crowd.js';

// Per gebouw-id: bouwfunctie en eventuele hoogte-correctie.
const SPECS = {
  'rostra': (b, m, L) => B.rostra(b, m, L),
  'templum-saturni': (b, m, L) => B.temple(b, m, {
    id: L.id, w: L.w, d: L.d, P: L.podium, order: 'ionic', n: 6, ic: 1.6, front: 'stairs', aerarium: true,
    // CIL VI 1316: herbouw door L. Munatius Plancus uit oorlogsbuit (42 v.Chr.)
    inscription: 'L·PLANCVS·L·F·COS·IMP·ITER·DE·MANIBIIS', pedimentStatues: 7,
  }),
  'templum-concordiae': (b, m, L) => B.concordia(b, m, { ...L, P: L.podium }),
  'tabularium': (b, m, L) => B.tabularium(b, m, L),
  'carcer': (b, m, L) => B.carcer(b, m, L),
  'curia-julia': (b, m, L) => B.curia(b, m, L),
  'comitium': (b, m, L) => B.comitium(b, m, L),
  'basilica-aemilia': (b, m, L) => B.basilicaAemilia(b, m, L),
  'basilica-julia': (b, m, L) => B.basilicaJulia(b, m, L),
  'templum-divi-iuli': (b, m, L) => B.temple(b, m, {
    // Vitruvius (III.3.2) noemt deze tempel als voorbeeld van pycnostyle: tussenruimte 1,5 D.
    // Munten van Octavianus tonen DIVO IVL op de architraaf.
    id: L.id, w: L.w, d: L.d, P: L.podium, order: 'ionic', n: 6, ic: 1.5, front: 'rostra', platformDepth: 7.5, platformH: 3.6,
    inscription: 'DIVO·IVLIO', pedimentStatues: 5,
  }),
  'arcus-augusti': (b, m, L) => B.arcusAugusti(b, m, L),
  'templum-castoris': (b, m, L) => B.temple(b, m, {
    // Herbouwd door Tiberius, ingewijd 6 n.Chr.: Korinthisch octastyle peripteros, 11 zuilen op de flanken.
    id: L.id, w: L.w, d: L.d, P: L.podium, order: 'corinthian', n: 8, ic: 1.85, peripteral: true, pronaosDepth: 3,
    front: 'tribunal', platformDepth: 6, platformH: 3.6, pedimentStatues: 9,
    friezePaint: { ground: '#e9e2d4', motif: '#b88a3e', repeat: 10 },
  }),
  'regia': (b, m, L) => B.regia(b, m, L),
  'aedes-vestae': (b, m, L) => B.tholos(b, m, { r: L.r, P: L.podium, n: 20 }),
  'atrium-vestae': (b, m, L) => B.atriumVestae(b, m, L),
  'lacus-curtius': (b, m, L) => B.lacusCurtius(b, m, L),
  'milliarium-aureum': (b, m, L) => B.milliarium(b, m, L),
  'templum-iovis': (b, m, L) => B.temple(b, m, {
    // Herbouwd door Q. Lutatius Catulus (69 v.Chr.), Korinthische zuilen (Sulla nam zuilen van het Olympieion mee),
    // vergulde bronzen dakpannen; drie rijen zuilen voor, peripteros sine postico.
    id: L.id, w: L.w, d: L.d, P: 4, order: 'corinthian', n: 6, ic: 3, peripteral: true, sinePostico: true, pronaos: 3, pronaosFull: true,
    front: 'stairs', roofMat: 'roofGilded', quadriga: true, pedimentStatues: 9,
  }),
};
const Y_OFFSET = { tabularium: 1 };

function buildProps(scene, mats) {
  const b = new Builder(mats);
  // eerbeelden op voetstukken langs de randen van het plein
  const spots = [];
  for (let x = -38; x <= 38; x += 9.5) { spots.push([x, -22.5, 0]); spots.push([x + 4, 23.5, Math.PI]); }
  spots.forEach(([x, z, ry], i) => {
    const eq = i % 5 === 2;
    const top = pedestal(b, x, 0, z, eq ? 2.6 : 1.3, eq ? 2.4 : 2.0, eq ? 1.4 : 1.3, ry);
    const mat = i % 3 === 0 ? 'gilded' : i % 3 === 1 ? 'bronze' : 'marbleWarm';
    b.addInstance(statueProto(eq ? 'equestrian' : 'togate'), mat, T(x, top, z, ry + (eq ? Math.PI / 2 : 0), 0, 0, eq ? 2.1 : 2.3));
  });
  // Marsyas en de heilige vijgen-, olijf- en wijnstok bij de Lacus Curtius
  b.addInstance(statueProto('marsyas'), 'bronze', T(4, pedestal(b, 4, 0, 2, 1, 1.4, 1), 2, -0.6, 0, 0, 1.9));
  for (const [x, z, k] of [[1, 10, 'leaves'], [3.5, 12, 'leavesOlive'], [6, 10, 'leaves']]) {
    const trunk = new THREE.CylinderGeometry(0.14, 0.2, 2.4, 6); trunk.translate(0, 1.2, 0);
    b.add('bark', trunk, T(x, 0, z));
    const crown = new THREE.IcosahedronGeometry(1.7, 1); crown.scale(1, 0.8, 1); crown.translate(0, 3.2, 0);
    b.add(k, crown, T(x, 0, z));
    b.add('marble', lathe([[1.0, 0], [1.0, 0.5], [0.85, 0.5], [0.85, 0.05], [0.001, 0.05]], 20), T(x, 0, z));
  }
  // Puteal Libonis (rond putdeksel met lieren) en Umbilicus Urbis
  b.add('marble', lathe([[0.001, 0], [1.0, 0], [1.0, 0.1], [0.92, 0.15], [0.92, 0.85], [1.0, 0.9], [1.0, 1.0], [0.001, 1.0]], 24), T(50, 0, 14));
  b.add('brick', lathe([[0.001, 0], [2.2, 0], [2.2, 1.0], [1.6, 1.4], [1.4, 2.3], [0.001, 2.3]], 20), T(-58, 0, -14));
  b.add('stuccoMarble', lathe([[2.25, 0], [2.25, 1.0], [1.65, 1.4], [1.45, 2.3]], 20), T(-58, 0.01, -14));
  // bronzen tribunal-podium van de praetor bij de Basilica Julia (houten verhoging)
  b.add('wood', boxB(6, 1.2, 3), T(-20, 0, 23));
  b.add('wood', boxB(1.0, 0.9, 0.6), T(-20, 1.2, 23)); // sella curulis
  const group = b.build('props');
  scene.add(group);
  return group;
}

// Inscriptie van L. Naevius Surdinus in bronzen letters in het plaveisel (ca. 12 v.Chr.).
function naeviusInscription(scene, mats) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 2048, 128);
  ctx.font = '600 96px "Cinzel", "Times New Roman", serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#c9963c';
  ctx.fillText('L·NAEVIVS·L·F·SVRDINVS·PR', 1024, 68);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, metalness: 0.9, roughness: 0.35, alphaTest: 0.3 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(14, 0.9).rotateX(-Math.PI / 2), m);
  mesh.position.set(-6, 0.035, 17);
  mesh.receiveShadow = true;
  scene.add(mesh);
}

const DEBUG = typeof location !== 'undefined' && /[?&]debug/.test(location.search);

export function buildWorld(scene) {
  const mats = scene.userData.materials || (scene.userData.materials = new Materials());
  const buildings = [];
  for (const L of LAYOUT) {
    const fn = SPECS[L.id];
    if (!fn) continue;
    const b = new Builder(mats);
    const tb = performance.now();
    try { fn(b, mats, L); } catch (err) { console.error('bouwen mislukt:', L.id, err); continue; }
    const root = b.build(L.id);
    const y = L.base ?? (Y_OFFSET[L.id] ?? 0);
    root.position.set(L.x, y, L.z);
    root.rotation.y = L.rot;
    root.userData.id = L.id;
    scene.add(root);
    buildings.push({ id: L.id, root });
    if (DEBUG) console.log('gebouw', L.id, Math.round(performance.now() - tb), 'ms');
  }
  buildGround(scene, mats);
  buildPaving(scene, mats);
  buildProps(scene, mats);
  naeviusInscription(scene, mats);
  const q = scene.userData.quality || 'high';
  buildVegetation(scene, mats);
  buildCity(scene, mats);
  const crowd = buildCrowd(scene, mats, { count: q === 'low' ? 120 : 260 });
  // statische objecten: matrices één keer berekenen
  scene.traverse((o) => { if (o.isMesh && o.parent && o.parent !== scene && !o.isInstancedMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); } });
  // gescande beelden en kapitelen laden en de zelfgebouwde vormen vervangen (op de achtergrond)
  upgradeScans(scene);

  return {
    buildings,
    update(dt) { crowd.update(dt); },
  };
}
