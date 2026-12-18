// Procedurele texturen voor het Forum Romanum (ca. 14 n.Chr.).
// Alles wordt bij het laden in canvassen getekend: geen externe bestanden nodig.
// Elke generator geeft { map, normalMap, roughnessMap } terug; texturen zijn naadloos herhaalbaar.
// Schaal: elke textuur beslaat `meters` x `meters` in de wereld (UV in meters, zie geometry.js).

import * as THREE from 'three/webgpu';

// ---------- ruis ----------
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
}
function hash2(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177 | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
// periodieke value noise (periode p in roostercellen)
function vnoise(x, y, p, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const m = (a) => ((a % p) + p) % p;
  const a = hash2(m(xi), m(yi), seed), b = hash2(m(xi + 1), m(yi), seed);
  const c = hash2(m(xi), m(yi + 1), seed), d = hash2(m(xi + 1), m(yi + 1), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// fbm op genormaliseerde coördinaten [0,1): tileable
function fbm(u, v, base, oct, seed, gain = 0.5) {
  let amp = 1, sum = 0, norm = 0, f = base;
  for (let i = 0; i < oct; i++) {
    sum += amp * vnoise(u * f, v * f, f, seed + i * 17);
    norm += amp; amp *= gain; f *= 2;
  }
  return sum / norm;
}

// ---------- canvas helpers ----------
function canvas(n) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  return c;
}
function toTexture(c, srgb, repeat = 1) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.repeat.set(repeat, repeat);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}
function heightToNormal(h, n, strength) {
  const c = canvas(n), ctx = c.getContext('2d');
  const img = ctx.createImageData(n, n), d = img.data;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const l = h[y * n + ((x - 1 + n) % n)], r = h[y * n + ((x + 1) % n)];
      const t = h[((y - 1 + n) % n) * n + x], b = h[((y + 1) % n) * n + x];
      let nx = (l - r) * strength, ny = (b - t) * strength, nz = 1;
      const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
      const i = (y * n + x) * 4;
      d[i] = (nx * 0.5 + 0.5) * 255; d[i + 1] = (ny * 0.5 + 0.5) * 255; d[i + 2] = (nz * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
function bufToCanvas(rgb, n) {
  const c = canvas(n), ctx = c.getContext('2d');
  const img = ctx.createImageData(n, n), d = img.data;
  for (let i = 0, j = 0; i < n * n; i++, j += 3) {
    d[i * 4] = Math.max(0, Math.min(255, rgb[j] * 255));
    d[i * 4 + 1] = Math.max(0, Math.min(255, rgb[j + 1] * 255));
    d[i * 4 + 2] = Math.max(0, Math.min(255, rgb[j + 2] * 255));
    d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
function grayToCanvas(g, n) {
  const rgb = new Float32Array(n * n * 3);
  for (let i = 0; i < n * n; i++) rgb[i * 3] = rgb[i * 3 + 1] = rgb[i * 3 + 2] = g[i];
  return bufToCanvas(rgb, n);
}
function pack({ rgb, height, rough, n, normalStrength = 2, meters = 1 }) {
  const rep = 1 / meters;
  return {
    map: toTexture(bufToCanvas(rgb, n), true, rep),
    normalMap: height ? toTexture(heightToNormal(height, n, normalStrength), false, rep) : null,
    roughnessMap: rough ? toTexture(grayToCanvas(rough, n), false, rep) : null,
    meters,
  };
}

// ---------- generatoren ----------

// Wit marmer (Luna/Carrara) of gekleurd marmer met aders.
export function marble({ n = 512, meters = 3, base = [0.84, 0.82, 0.78], vein = [0.5, 0.5, 0.53], veins = 0.6, seed = 1, rough = 0.32, blocks = null } = {}) {
  const rgb = new Float32Array(n * n * 3), h = new Float32Array(n * n), r = new Float32Array(n * n);
  const R = rng(seed);
  const blockTint = [];
  for (let i = 0; i < 64; i++) blockTint.push(0.95 + R() * 0.07);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, i = y * n + x;
    const f = fbm(u, v, 4, 5, seed);
    const w = fbm(u, v, 2, 4, seed + 7);
    const t = Math.sin((u * 3 + v * 2) * Math.PI * 2 + w * 9 + f * 4);
    let vn = Math.pow(1 - Math.abs(t), 28) * veins * (0.4 + w * 0.8);
    vn += Math.pow(1 - Math.abs(Math.sin((u - v * 2) * Math.PI * 4 + f * 7)), 60) * veins * 0.35;
    vn *= 0.55;
    let tint = 0.94 + f * 0.1;
    let joint = 0;
    if (blocks) {
      // opus quadratum: blokken met voegen (blocks = [kolommen, rijen])
      const by = Math.floor(v * blocks[1]);
      const bx = Math.floor(u * blocks[0] + (by % 2) * 0.5);
      tint *= blockTint[(bx * 7 + by * 13) & 63];
      const fx = (u * blocks[0] + (by % 2) * 0.5) % 1, fy = (v * blocks[1]) % 1;
      const e = Math.min(fx, 1 - fx) * meters / blocks[0] * n / meters, ey = Math.min(fy, 1 - fy) * meters / blocks[1] * n / meters;
      joint = Math.max(0, 1 - Math.min(e, ey) / 1.6);
    }
    for (let k = 0; k < 3; k++) rgb[i * 3 + k] = (base[k] * tint * (1 - vn) + vein[k] * vn) * (1 - joint * 0.35);
    h[i] = f * 0.6 - joint * 1.5;
    r[i] = rough + (1 - f) * 0.12 + joint * 0.3;
  }
  return pack({ rgb, height: h, rough: r, n, normalStrength: 3, meters });
}

// Travertijn: crème met horizontale strepen en poriën.
export function travertine({ n = 512, meters = 2, seed = 3, base = [0.86, 0.80, 0.68] } = {}) {
  const rgb = new Float32Array(n * n * 3), h = new Float32Array(n * n), r = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, i = y * n + x;
    const streak = fbm(u, v * 1, 2, 5, seed) * 0.5 + fbm(u * 1, v, 16, 3, seed + 3) * 0.5;
    const pore = vnoise(u * 64, v * 128, 64, seed + 9);
    const p = pore > 0.78 ? (pore - 0.78) * 4.5 : 0;
    const tint = 0.88 + streak * 0.2;
    rgb[i * 3] = base[0] * tint * (1 - p * 0.45);
    rgb[i * 3 + 1] = base[1] * tint * (1 - p * 0.5);
    rgb[i * 3 + 2] = base[2] * tint * (1 - p * 0.55);
    h[i] = streak * 0.5 - p * 1.6;
    r[i] = 0.72 + p * 0.2 - streak * 0.1;
  }
  return pack({ rgb, height: h, rough: r, n, normalStrength: 3, meters });
}

// Plaveisel van het Forum: grote travertijnplaten (Lucius Naevius Surdinus, ca. 12 v.Chr.).
export function pavement({ n = 1024, meters = 12, seed = 5 } = {}) {
  const rgb = new Float32Array(n * n * 3), h = new Float32Array(n * n), r = new Float32Array(n * n);
  const R = rng(seed);
  // rijen platen met willekeurige lengtes (in meters)
  const rows = [];
  let yy = 0;
  while (yy < meters - 0.6) { const hgt = 1.2 + R() * 0.9; rows.push([yy, Math.min(meters, yy + hgt)]); yy += hgt; }
  rows[rows.length - 1][1] = meters;
  const rowCuts = rows.map(() => { const cuts = [0]; let x = R() * 1.5; while (x < meters - 0.8) { cuts.push(x); x += 1.6 + R() * 2.2; } cuts.push(meters); return { cuts, tint: [] }; });
  rowCuts.forEach((rc) => { for (let k = 0; k < rc.cuts.length; k++) rc.tint.push([0.82 + R() * 0.22, R()]); });
  for (let y = 0; y < n; y++) {
    const my = (y / n) * meters;
    let ri = rows.findIndex((rw) => my >= rw[0] && my < rw[1]); if (ri < 0) ri = rows.length - 1;
    const rw = rows[ri], rc = rowCuts[ri];
    for (let x = 0; x < n; x++) {
      const mx = (x / n) * meters, u = x / n, v = y / n, i = y * n + x;
      let ci = 0; while (ci < rc.cuts.length - 2 && mx >= rc.cuts[ci + 1]) ci++;
      // afstand tot de voeg in meters
      const dx = Math.min(mx - rc.cuts[ci], rc.cuts[ci + 1] - mx);
      const dy = Math.min(my - rw[0], rw[1] - my);
      const dj = Math.min(dx, dy);
      const joint = Math.max(0, 1 - dj / 0.025);
      const edge = Math.max(0, 1 - dj / 0.09); // afgesleten randen
      const [tint, var2] = rc.tint[ci];
      const streak = fbm(u, v, 6, 4, seed + ci) * 0.6 + fbm(u, v, 48, 2, seed + 30) * 0.4;
      const pore = vnoise(u * 900, v * 1400, 900, seed + 9);
      const p = pore > 0.86 ? (pore - 0.86) * 4 : 0;
      const dirt = fbm(u, v, 3, 4, seed + 77);
      const wear = Math.max(0, dirt - 0.45) * 0.4;
      const t = tint * (0.8 + streak * 0.3) * (1 - joint * 0.6) * (1 - wear * 0.7) * (1 - p * 0.35);
      rgb[i * 3] = (0.74 + var2 * 0.05) * t;
      rgb[i * 3 + 1] = (0.68 + var2 * 0.03) * t;
      rgb[i * 3 + 2] = 0.57 * t;
      h[i] = streak * 0.4 - joint * 2 - edge * 0.4 - p * 0.5;
      r[i] = 0.62 + p * 0.25 + joint * 0.3 - wear * 0.3;
    }
  }
  return pack({ rgb, height: h, rough: r, n, normalStrength: 4, meters });
}

// Basaltplaveisel (selce) van de straten: veelhoekige blokken (Voronoi).
export function basalt({ n = 512, meters = 5, seed = 11 } = {}) {
  const R = rng(seed);
  const pts = [];
  const cells = 9;
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) pts.push([(i + 0.15 + R() * 0.7) / cells, (j + 0.15 + R() * 0.7) / cells, 0.8 + R() * 0.35]);
  const rgb = new Float32Array(n * n * 3), h = new Float32Array(n * n), r = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, i = y * n + x;
    let d1 = 9, d2 = 9, id = 0;
    for (let k = 0; k < pts.length; k++) {
      let dx = Math.abs(u - pts[k][0]); dx = Math.min(dx, 1 - dx);
      let dy = Math.abs(v - pts[k][1]); dy = Math.min(dy, 1 - dy);
      const d = dx * dx + dy * dy;
      if (d < d1) { d2 = d1; d1 = d; id = k; } else if (d < d2) d2 = d;
    }
    const edge = (Math.sqrt(d2) - Math.sqrt(d1)) * meters;
    const joint = Math.max(0, 1 - edge / 0.03);
    const dome = Math.min(1, edge / 0.12);
    const f = fbm(u, v, 24, 3, seed);
    const t = pts[id][2] * (0.8 + f * 0.3) * (1 - joint * 0.6);
    rgb[i * 3] = 0.25 * t; rgb[i * 3 + 1] = 0.245 * t; rgb[i * 3 + 2] = 0.24 * t;
    h[i] = dome * 1.2 + f * 0.2;
    r[i] = 0.72 - dome * 0.12 + joint * 0.25; // gepolijst door wielen en voeten
  }
  return pack({ rgb, height: h, rough: r, n, normalStrength: 5, meters });
}

// Dakpannen: tegulae (plat) met imbrices (halfrond) erover, terracotta.
export function roofTiles({ n = 512, meters = 3, seed = 13 } = {}) {
  const R = rng(seed);
  const cols = 5, rows = 5; // 0.6 m x 0.6 m
  const tints = []; for (let i = 0; i < cols * rows; i++) tints.push(0.82 + R() * 0.3);
  const rgb = new Float32Array(n * n * 3), h = new Float32Array(n * n), r = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, i = y * n + x;
    const cx = (u * cols) % 1, cy = (v * rows) % 1;
    const ci = Math.floor(u * cols), ri = Math.floor(v * rows);
    // imbrex: halfronde dekpan over de naad op cx = 0
    const dx = Math.min(cx, 1 - cx);
    const imb = dx < 0.14 ? Math.sqrt(1 - (dx / 0.14) ** 2) : 0;
    // overlap van de rij: getrapte rand onderaan elke pan
    const step = cy;
    const tg = 0.25 + step * 0.35;
    const f = fbm(u, v, 16, 3, seed);
    const tint = tints[(ri * cols + ci) % tints.length] * (0.9 + f * 0.2);
    const isImb = imb > 0;
    const ht = isImb ? 1 + imb * 1.6 + step * 0.3 : tg;
    const shade = isImb ? 0.85 + imb * 0.2 : 0.75 + step * 0.25;
    const lip = cy > 0.96 ? 0.6 : 1;
    rgb[i * 3] = 0.66 * tint * shade * lip;
    rgb[i * 3 + 1] = 0.33 * tint * shade * lip;
    rgb[i * 3 + 2] = 0.2 * tint * shade * lip;
    h[i] = ht + f * 0.1;
    r[i] = 0.7 + f * 0.15;
  }
  return pack({ rgb, height: h, rough: r, n, normalStrength: 6, meters });
}

// Cannelures voor zuilschachten: alleen een normal map; `flutes` per textuurbreedte.
export function flutes({ n = 256, perTile = 4, doric = false } = {}) {
  const h = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const t = ((x / n) * perTile) % 1;
    let v;
    if (doric) v = Math.sqrt(Math.max(0, 1 - ((t - 0.5) * 2) ** 2)) * -1; // scherpe ribben
    else {
      // concave groef met vlakke lijst (fillet) ertussen
      const fillet = 0.18;
      if (t < fillet / 2 || t > 1 - fillet / 2) v = 0;
      else { const s = (t - fillet / 2) / (1 - fillet); v = -Math.sqrt(Math.max(0, 1 - ((s - 0.5) * 2) ** 2)); }
    }
    h[y * n + x] = v;
  }
  const nm = toTexture(heightToNormal(h, n, 7), false, 1);
  return nm;
}

// Baksteen (opus testaceum), voor achterwanden en de Curia-kern.
export function brick({ n = 512, meters = 2, seed = 17 } = {}) {
  const R = rng(seed);
  const rows = 44; // ca. 4.5 cm per laag
  const rgb = new Float32Array(n * n * 3), h = new Float32Array(n * n), r = new Float32Array(n * n);
  const tints = []; for (let i = 0; i < 4096; i++) tints.push([0.85 + R() * 0.3, R()]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, i = y * n + x;
    const row = Math.floor(v * rows), fy = (v * rows) % 1;
    const len = 6.5;
    const bx = u * len + (row % 2) * 0.5, col = Math.floor(bx), fx = bx % 1;
    const mortar = fy < 0.22 || fx < 0.03;
    const [t, hue] = tints[(row * 31 + col) % 4096];
    const f = fbm(u, v, 32, 3, seed);
    if (mortar) { rgb[i * 3] = 0.62 * (0.9 + f * 0.2); rgb[i * 3 + 1] = 0.58 * (0.9 + f * 0.2); rgb[i * 3 + 2] = 0.5 * (0.9 + f * 0.2); h[i] = -1; r[i] = 0.95; }
    else { rgb[i * 3] = (0.6 + hue * 0.12) * t; rgb[i * 3 + 1] = (0.32 + hue * 0.06) * t; rgb[i * 3 + 2] = 0.2 * t; h[i] = f * 0.4; r[i] = 0.85; }
  }
  return pack({ rgb, height: h, rough: r, n, normalStrength: 3, meters });
}

// Stucwerk (marmorino): gladde kalkpleister, licht, soms met ingekraste "blokvoegen".
export function stucco({ n = 512, meters = 4, seed = 19, base = [0.9, 0.87, 0.8], blocks = [4, 8] } = {}) {
  const rgb = new Float32Array(n * n * 3), h = new Float32Array(n * n), r = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, i = y * n + x;
    const f = fbm(u, v, 6, 5, seed);
    let joint = 0;
    if (blocks) {
      const by = Math.floor(v * blocks[1]);
      const fx = (u * blocks[0] + (by % 2) * 0.5) % 1, fy = (v * blocks[1]) % 1;
      const ex = Math.min(fx, 1 - fx) * (n / blocks[0]), ey = Math.min(fy, 1 - fy) * (n / blocks[1]);
      joint = Math.max(0, 1 - Math.min(ex, ey) / 1.2);
    }
    const t = (0.92 + f * 0.12) * (1 - joint * 0.25);
    for (let k = 0; k < 3; k++) rgb[i * 3 + k] = base[k] * t;
    h[i] = f * 0.3 - joint;
    r[i] = 0.55 + f * 0.2;
  }
  return pack({ rgb, height: h, rough: r, n, normalStrength: 2.5, meters });
}

// Tufsteen / peperino in grote blokken (opus quadratum), voor Tabularium, Carcer, podia.
export function tufa({ n = 512, meters = 4, seed = 23, base = [0.58, 0.53, 0.44] } = {}) {
  const rgb = new Float32Array(n * n * 3), h = new Float32Array(n * n), r = new Float32Array(n * n);
  const R = rng(seed); const tints = []; for (let i = 0; i < 256; i++) tints.push(0.85 + R() * 0.25);
  const bc = 3, br = 7; // blokken ca. 1.2 x 0.6 m (2 x 1 Romeinse voet-verhouding)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, i = y * n + x;
    const by = Math.floor(v * br); const bx = Math.floor(u * bc + (by % 2) * 0.5);
    const fx = (u * bc + (by % 2) * 0.5) % 1, fy = (v * br) % 1;
    const ex = Math.min(fx, 1 - fx) * (n / bc), ey = Math.min(fy, 1 - fy) * (n / br);
    const joint = Math.max(0, 1 - Math.min(ex, ey) / 2);
    const f = fbm(u, v, 12, 5, seed);
    const pore = vnoise(u * 160, v * 160, 160, seed + 4); const p = pore > 0.75 ? (pore - 0.75) * 3 : 0;
    const t = tints[(bx * 5 + by * 11) & 255] * (0.85 + f * 0.25) * (1 - joint * 0.5) * (1 - p * 0.4);
    for (let k = 0; k < 3; k++) rgb[i * 3 + k] = base[k] * t;
    h[i] = f * 0.8 - joint * 2 - p;
    r[i] = 0.88;
  }
  return pack({ rgb, height: h, rough: r, n, normalStrength: 3, meters });
}

// Opus sectile: vloer van gekleurde marmerplaten (giallo antico, pavonazzetto, porfier-achtig rood).
export function opusSectile({ n = 512, meters = 3, seed = 83 } = {}) {
  const rgb = new Float32Array(n * n * 3), h = new Float32Array(n * n), r = new Float32Array(n * n);
  const cells = 4;
  const cols = [[0.86, 0.72, 0.42], [0.9, 0.86, 0.84], [0.5, 0.16, 0.14], [0.22, 0.3, 0.24]];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, i = y * n + x;
    const cu = (u * cells) % 1, cv = (v * cells) % 1;
    const ci = Math.floor(u * cells), cj = Math.floor(v * cells);
    // vierkant met ingeschreven ruit/cirkel
    const dx = Math.abs(cu - 0.5), dy = Math.abs(cv - 0.5);
    const inDisk = Math.hypot(dx, dy) < 0.28;
    const inDiamond = dx + dy < 0.45;
    let c = (ci + cj) % 2 ? cols[0] : cols[1];
    if (inDiamond) c = cols[2 + ((ci + cj) % 2)];
    if (inDisk) c = cols[(ci + cj) % 2];
    const edge = Math.min(cu, 1 - cu, cv, 1 - cv);
    const joint = edge < 0.006 || Math.abs(dx + dy - 0.45) < 0.004 || Math.abs(Math.hypot(dx, dy) - 0.28) < 0.004;
    const f = fbm(u, v, 8, 4, seed);
    const vein = Math.pow(1 - Math.abs(Math.sin((u * 7 + v * 3) * Math.PI * 2 + f * 8)), 20) * 0.4;
    for (let k = 0; k < 3; k++) rgb[i * 3 + k] = joint ? 0.45 : c[k] * (0.9 + f * 0.15) * (1 - vein * 0.5);
    h[i] = joint ? -1 : 0;
    r[i] = joint ? 0.8 : 0.25 + f * 0.1;
  }
  return pack({ rgb, height: h, rough: r, n, normalStrength: 2, meters });
}

// Cassettenplafond (lacunaria): verdiepte vakken, beschilderd blauw met vergulde rozet en rode lijst.
export function coffers({ n = 256, meters = 1.4 } = {}) {
  const rgb = new Float32Array(n * n * 3), h = new Float32Array(n * n), r = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, i = y * n + x;
    const d = Math.min(u, 1 - u, v, 1 - v); // afstand tot de rand van het vak
    const cx = u - 0.5, cy = v - 0.5, rr = Math.hypot(cx, cy), a = Math.atan2(cy, cx);
    let c, ht;
    if (d < 0.1) { c = [0.86, 0.83, 0.77]; ht = 1; }                 // ribbe (marmer)
    else if (d < 0.14) { c = [0.62, 0.16, 0.12]; ht = 0.75 - (d - 0.1) * 6; } // rode lijst
    else if (d < 0.18) { c = [0.8, 0.78, 0.72]; ht = 0.5 - (d - 0.14) * 4; }  // trap
    else { c = [0.1, 0.22, 0.48]; ht = 0.3; }                         // blauwe bodem
    const petal = 0.1 + 0.04 * Math.cos(a * 8);
    if (rr < petal) { c = [0.86, 0.66, 0.28]; ht = 0.45 + (petal - rr) * 3; r[i] = 0.3; } else r[i] = 0.75;
    for (let k = 0; k < 3; k++) rgb[i * 3 + k] = c[k];
    h[i] = ht;
  }
  return pack({ rgb, height: h, rough: r, n, normalStrength: 5, meters });
}

// Gras en aarde voor de heuvels.
export function grass({ n = 512, meters = 8, seed = 29 } = {}) {
  const rgb = new Float32Array(n * n * 3), h = new Float32Array(n * n), r = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, i = y * n + x;
    const f = fbm(u, v, 4, 6, seed), g = fbm(u, v, 64, 2, seed + 5);
    const dry = Math.max(0, f - 0.5) * 2;
    rgb[i * 3] = (0.27 + dry * 0.2) * (0.7 + g * 0.5);
    rgb[i * 3 + 1] = (0.33 + dry * 0.08) * (0.7 + g * 0.5);
    rgb[i * 3 + 2] = (0.15 + dry * 0.05) * (0.7 + g * 0.5);
    h[i] = g; r[i] = 0.95;
  }
  return pack({ rgb, height: h, rough: r, n, normalStrength: 2, meters });
}

// Gebronsd/verguld metaal: ruwheidsvariatie.
export function metalNoise({ n = 256, seed = 31 } = {}) {
  const g = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) g[y * n + x] = 0.25 + fbm(x / n, y / n, 8, 4, seed) * 0.35;
  return toTexture(grayToCanvas(g, n), false, 1);
}

// Inscriptie in vergulde bronzen letters (litterae aureae) op marmer.
// widthM/heightM in meters; tekst in Romeinse kapitalen met interpuncten.
export function inscription(text, { widthM = 20, heightM = 1, px = 96, color = '#d8a944', bg = '#e9e4da', lines = null } = {}) {
  const w = Math.min(4096, Math.round(widthM * px)), hgt = Math.round(heightM * px);
  const c = document.createElement('canvas'); c.width = w; c.height = hgt;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, hgt);
  // lichte marmernerf
  for (let i = 0; i < 400; i++) { ctx.fillStyle = `rgba(120,115,110,${Math.random() * 0.04})`; ctx.fillRect(Math.random() * w, Math.random() * hgt, Math.random() * 80, 1); }
  const ls = lines || [text];
  const lh = hgt / (ls.length + 0.4);
  ls.forEach((line, li) => {
    let size = lh * 0.72;
    ctx.font = `600 ${size}px "Cinzel", "Trajan Pro", "Times New Roman", serif`;
    const spaced = line.split('').join('\u200A');
    let mw = ctx.measureText(spaced).width;
    if (mw > w * 0.94) { size *= (w * 0.94) / mw; ctx.font = `600 ${size}px "Cinzel", "Trajan Pro", "Times New Roman", serif`; mw = ctx.measureText(spaced).width; }
    const y = lh * (li + 0.5) + lh * 0.2;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // schaduw van de diepe letters
    ctx.fillStyle = 'rgba(40,30,20,0.55)'; ctx.fillText(spaced, w / 2 + size * 0.03, y + size * 0.04);
    ctx.fillStyle = color; ctx.fillText(spaced, w / 2, y);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// Geschilderd fries/ornament (polychromie): ranken op gekleurde grond, voor friezen en plafonds.
export function paintedFrieze({ w = 1024, h = 128, ground = '#8e2a1e', motif = '#e3c070', seed = 37 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = ground; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = motif; ctx.fillStyle = motif; ctx.lineWidth = h * 0.05;
  // rankenfries (rinceau): golvende stengel met spiralen
  const period = h * 1.6;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 2) { const y = h / 2 + Math.sin((x / period) * Math.PI * 2) * h * 0.22; x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
  ctx.stroke();
  for (let k = 0; k < w / period * 2; k++) {
    const x0 = (k + 0.25) * period / 2, up = k % 2 ? 1 : -1;
    const cy = h / 2 + up * h * 0.18;
    ctx.beginPath();
    for (let t = 0; t < 4 * Math.PI; t += 0.15) { const rr = h * 0.2 * (1 - t / (4 * Math.PI)); ctx.lineTo(x0 + Math.cos(t * up) * rr, cy + Math.sin(t) * rr); }
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x0 + period * 0.2, h / 2 - up * h * 0.25, h * 0.05, 0, Math.PI * 2); ctx.fill();
  }
  // randlijsten
  ctx.fillStyle = '#1f3c6e'; ctx.fillRect(0, 0, w, h * 0.08); ctx.fillRect(0, h * 0.92, w, h * 0.08);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}
