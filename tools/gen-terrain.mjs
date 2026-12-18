// Bouwt een gestileerde hoogtekaart van Italië en omgeving uit Natural Earth-kustlijnen
// (world-atlas land-10m) plus handgetekende bergruggen. Uitvoer: public/terrain.json
import { readFileSync, writeFileSync } from "node:fs";
import { feature } from "topojson-client";

export const B = { lon0: 5.5, lon1: 24.5, lat0: 36.0, lat1: 47.8 };
const W = 512, H = 428;
const topo = JSON.parse(readFileSync("node_modules/world-atlas/land-10m.json", "utf8"));
const land = feature(topo, topo.objects.land);
const rings = [];
for (const f of land.features ?? [land]) {
  const g = f.geometry;
  const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  for (const p of polys) for (const r of p) {
    if (r.some(([x, y]) => x > B.lon0 - 2 && x < B.lon1 + 2 && y > B.lat0 - 2 && y < B.lat1 + 2)) rings.push(r);
  }
}
const gx = (lon) => ((lon - B.lon0) / (B.lon1 - B.lon0)) * (W - 1);
const gy = (lat) => ((B.lat1 - lat) / (B.lat1 - B.lat0)) * (H - 1);
// scanline fill (even-odd over alle ringen)
const mask = new Uint8Array(W * H);
for (let y = 0; y < H; y++) {
  const xs = [];
  for (const r of rings) {
    for (let i = 0; i < r.length - 1; i++) {
      const y1 = gy(r[i][1]), y2 = gy(r[i + 1][1]);
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
        const x1 = gx(r[i][0]), x2 = gx(r[i + 1][0]);
        xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
      }
    }
  }
  xs.sort((a, b) => a - b);
  for (let k = 0; k + 1 < xs.length; k += 2) {
    for (let x = Math.max(0, Math.ceil(xs[k])); x <= Math.min(W - 1, Math.floor(xs[k + 1])); x++) mask[y * W + x] = 1;
  }
}
// afstand tot de kust (chamfer, in cellen), voor land en zee apart
function dist(target) {
  const d = new Float32Array(W * H).fill(1e9);
  for (let i = 0; i < W * H; i++) if (mask[i] !== target) d[i] = 0;
  const pass = (xs, ys, dx) => {
    for (const y of ys) for (const x of xs) {
      const i = y * W + x;
      for (const [ox, oy, c] of dx) {
        const nx = x + ox, ny = y + oy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const v = d[ny * W + nx] + c;
        if (v < d[i]) d[i] = v;
      }
    }
  };
  const r = (n) => [...Array(n).keys()];
  pass(r(W), r(H), [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.414], [1, -1, 1.414]]);
  pass(r(W).reverse(), r(H).reverse(), [[1, 0, 1], [0, 1, 1], [1, 1, 1.414], [-1, 1, 1.414]]);
  return d;
}
const dLand = dist(1), dSea = dist(0);
// ruis
function hash(x, y) { let h = (x * 374761393 + y * 668265263) ^ 0x5bd1e995; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const s = (t) => t * t * (3 - 2 * t);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * s(xf) + (c - a) * s(yf) + (a - b - c + d) * s(xf) * s(yf);
}
const fbm = (x, y) => { let v = 0, a = 0.5, f = 1; for (let o = 0; o < 5; o++) { v += a * vnoise(x * f, y * f); a *= 0.5; f *= 2.03; } return v; };
const ridge = (x, y) => { let v = 0, a = 0.5, f = 1; for (let o = 0; o < 5; o++) { v += a * (1 - Math.abs(2 * vnoise(x * f + 31, y * f + 17) - 1)); a *= 0.5; f *= 2.1; } return v; };
// bergruggen: [lon, lat] polylijnen met hoogte en breedte (graden)
const ranges = [
  { h: 1.0, w: 0.85, p: [[6.9, 43.9], [6.8, 44.6], [7.0, 45.3], [7.6, 45.9], [8.6, 46.35], [9.8, 46.45], [11.0, 46.7], [12.3, 46.6], [13.4, 46.4], [14.3, 46.3], [15.2, 46.6]] },
  { h: 0.5, w: 0.5, p: [[8.6, 44.45], [9.8, 44.35], [10.9, 44.1], [11.9, 43.7], [12.7, 43.2], [13.3, 42.6], [13.9, 42.0], [14.5, 41.5], [15.2, 40.9], [15.8, 40.3], [16.1, 39.6], [16.1, 38.9], [15.9, 38.3]] },
  { h: 0.42, w: 0.35, p: [[8.8, 42.9], [9.15, 42.2], [9.25, 41.6]] },
  { h: 0.3, w: 0.4, p: [[9.4, 41.0], [9.3, 40.2], [8.9, 39.4]] },
  { h: 0.32, w: 0.35, p: [[13.2, 37.9], [14.2, 37.95], [15.2, 38.0]] },
  { h: 0.55, w: 0.6, p: [[14.6, 46.2], [15.4, 45.4], [16.4, 44.6], [17.6, 43.8], [18.8, 43.0], [19.8, 42.3], [20.4, 41.4], [21.0, 40.5], [21.5, 39.6], [21.9, 38.8], [22.2, 38.0]] },
  { h: 0.45, w: 0.6, p: [[21.0, 42.8], [22.5, 42.3], [23.9, 42.0]] },
  { h: 0.32, w: 0.6, p: [[5.5, 37.0], [7.2, 36.6], [8.8, 36.4], [10.2, 36.3]] },
  { h: 0.4, w: 0.7, p: [[5.5, 45.0], [5.9, 44.0], [6.4, 43.6]] },
  { h: 0.35, w: 0.35, p: [[22.0, 37.8], [22.4, 37.2], [22.3, 36.6]] },
];
const peaks = [
  { lon: 15.0, lat: 37.75, h: 0.75, w: 0.28 }, // Etna
  { lon: 14.43, lat: 40.82, h: 0.32, w: 0.12 }, // Vesuvius
  { lon: 22.35, lat: 40.08, h: 0.55, w: 0.3 }, // Olympus
  { lon: 7.8, lat: 45.9, h: 0.25, w: 0.25 }, // Monte Rosa
  { lon: 6.86, lat: 45.83, h: 0.3, w: 0.25 }, // Mont Blanc
];
const cosLat = Math.cos((42 * Math.PI) / 180);
function segDist(px, py, ax, ay, bx, by) {
  ax *= cosLat; bx *= cosLat; px *= cosLat;
  const dx = bx - ax, dy = by - ay; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
const out = new Uint8Array(W * H);
let maxH = 0;
const hf = new Float32Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x;
  const lon = B.lon0 + (x / (W - 1)) * (B.lon1 - B.lon0);
  const lat = B.lat1 - (y / (H - 1)) * (B.lat1 - B.lat0);
  if (!mask[i]) { hf[i] = -Math.min(1, dSea[i] / 22); continue; }
  const inland = Math.min(1, dLand[i] / 10);
  let m = 0;
  for (const r of ranges) {
    let d = 1e9;
    for (let k = 0; k < r.p.length - 1; k++) d = Math.min(d, segDist(lon, lat, r.p[k][0], r.p[k][1], r.p[k + 1][0], r.p[k + 1][1]));
    const t = Math.max(0, 1 - d / r.w);
    m = Math.max(m, r.h * t * t * (3 - 2 * t));
  }
  for (const p of peaks) {
    const d = Math.hypot((lon - p.lon) * cosLat, lat - p.lat);
    const t = Math.max(0, 1 - d / p.w);
    m = Math.max(m, p.h * t * t);
  }
  const n = fbm(x / 22, y / 22);
  const r = ridge(x / 14, y / 14);
  let h = 0.04 + 0.06 * n + m * (0.55 + 0.75 * r);
  h *= 0.35 + 0.65 * Math.min(1, inland * 1.6);
  hf[i] = h;
  maxH = Math.max(maxH, h);
}
for (let i = 0; i < W * H; i++) {
  const v = hf[i];
  out[i] = v < 0 ? Math.round(63 * (1 + v)) : 64 + Math.round(191 * Math.min(1, v / maxH));
}
writeFileSync("public/terrain.json", JSON.stringify({ w: W, h: H, bounds: B, data: Buffer.from(out).toString("base64") }));
console.log("terrain", W, H, "land cells", mask.reduce((a, b) => a + b, 0), "maxH", maxH.toFixed(2));
