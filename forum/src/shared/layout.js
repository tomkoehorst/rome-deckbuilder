// Plattegrond Forum Romanum, ca. 14 n.Chr. (dood van Augustus).
// 1 eenheid = 1 meter. +X ~ oost (richting Velia), -Z ~ noord (richting Argiletum/Subura),
// oorsprong ~ midden van het plein bij de Lacus Curtius, y = 0 is het plaveisel.
// De plattegrond is geschematiseerd: de echte assen van het Forum lopen NW-ZO; hier ligt de lengteas langs X.
// Posities en maten naar Richardson (1992), Claridge (2010) en Gorski & Packer (2015), afgerond.
//
// rot: rotatie om Y in radialen. De voorgevel van een gebouw kijkt in lokaal +Z;
// wereld-kijkrichting = (sin rot, 0, cos rot). Dus rot 0 = zuid, PI = noord, PI/2 = oost, -PI/2 = west.
// w = breedte (lokaal X), d = diepte (lokaal Z), h = globale hoogte tot nok, base = hoogte van de grond (heuvels).

export const PLAZA = { minX: -50, maxX: 50, minZ: -26, maxZ: 26 };

export const LAYOUT = [
  { id: 'rostra',            x: -56, z: 0,   rot: Math.PI / 2,  w: 24, d: 12, h: 3.5 },
  { id: 'templum-saturni',   x: -80, z: 38,  rot: 2.84,         w: 22, d: 40, h: 22, podium: 8, cols: 'ionic' },
  { id: 'templum-concordiae',x: -100,z: -15, rot: Math.PI / 2,  w: 45, d: 24, h: 22, podium: 5, cols: 'corinthian', pronaos: { w: 34, d: 14 } },
  { id: 'tabularium',        x: -122,z: -5,  rot: Math.PI / 2,  w: 74, d: 14, h: 32 },
  { id: 'carcer',            x: -72, z: -42, rot: Math.PI / 2 + 0.3, w: 10, d: 8, h: 7 },
  { id: 'curia-julia',       x: -38, z: -52, rot: 0.15,         w: 18, d: 26, h: 26 },
  { id: 'comitium',          x: -44, z: -33, rot: 0,            w: 22, d: 12, h: 0.3 },
  { id: 'basilica-aemilia',  x: 20,  z: -46, rot: 0,            w: 84, d: 30, h: 22 },
  { id: 'basilica-julia',    x: 2,   z: 53,  rot: Math.PI,      w: 100,d: 49, h: 22, steps: 1.6 },
  { id: 'templum-divi-iuli', x: 65,  z: -2,  rot: -Math.PI / 2, w: 26, d: 30, h: 18, podium: 5.5, cols: 'ionic' },
  { id: 'arcus-augusti',     x: 66,  z: 20,  rot: -Math.PI / 2, w: 17, d: 5,  h: 14 },
  { id: 'templum-castoris',  x: 76,  z: 55,  rot: Math.PI,      w: 32, d: 50, h: 26, podium: 7, cols: 'corinthian' },
  { id: 'regia',             x: 98,  z: -8,  rot: -Math.PI / 2, w: 20, d: 22, h: 8 },
  { id: 'aedes-vestae',      x: 108, z: 28,  rot: -Math.PI / 2, r: 7.5, h: 15, podium: 3 },
  { id: 'atrium-vestae',     x: 132, z: 46,  rot: -Math.PI / 2, w: 34, d: 40, h: 10 },
  { id: 'lacus-curtius',     x: -6,  z: 8,   rot: 0,            w: 9,  d: 10, h: 0.9 },
  { id: 'milliarium-aureum', x: -48, z: 14,  rot: 0,            r: 0.6, h: 3 },
  { id: 'templum-iovis',     x: -175,z: 45,  rot: 0,            w: 53, d: 63, h: 30, base: 26, cols: 'tuscan' },
];

// Via Sacra en straten (middellijnen, breedte in m).
export const STREETS = [
  { id: 'via-sacra', w: 7, pts: [[190, -22], [130, -20], [95, -22], [82, -18], [80, 14], [55, 20], [30, 22], [-40, 22]] },
  { id: 'vicus-tuscus', w: 6, pts: [[56, 28], [56, 90], [50, 120]] },
  { id: 'vicus-iugarius', w: 5, pts: [[-52, 30], [-70, 60], [-90, 85]] },
  { id: 'argiletum', w: 6, pts: [[-26, -32], [-24, -80], [-30, -140]] },
  { id: 'clivus-capitolinus', w: 5, pts: [[-58, 18], [-95, 5], [-112, 30], [-150, 40]] },
];

// Terrein: Capitolium in het westen, Palatium in het zuiden/zuidoosten, Velia in het oosten.
export function groundHeightAt(x, z) {
  const s = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
  const cap = 26 * s(-112, -135, x);
  const pal = 30 * s(92, 120, z) * s(20, 45, x);
  const vel = 8 * s(150, 200, x);
  return Math.max(cap, pal, vel);
}
