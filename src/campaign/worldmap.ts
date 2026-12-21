/*
 * Wereldkaart in de stijl van een grand-strategyspel: reliëf, provincies met grenzen,
 * een politieke kaartmodus, steden, legioenen en personages op de kaart.
 * Rendert met WebGPU (three/webgpu), met WebGL2 als terugval.
 */
import * as THREE from "three/webgpu";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { ProvDef } from "./world";

export interface Terrain { w: number; h: number; bounds: { lon0: number; lon1: number; lat0: number; lat1: number }; data: string }
export type MapMode = "politiek" | "terrein";
export type ProvVis = { id: string; owner: "rome" | "vrij"; color: string; label: string; sub?: string };
export type Marker = { id: string; name: string; prov: string; color: string; player?: boolean; army?: boolean; title?: string };
export type MapState = { provs: ProvVis[]; selected: string; markers: Marker[]; mode: MapMode; sites?: { id: string; kind: SiteKind; prov: string; color?: string }[]; patron?: string[]; hideRome?: boolean };
export interface WorldMap {
  backend: string;
  update(s: MapState): void;
  flyTo(prov: string): void;
  pulse(prov: string, tone: "good" | "bad"): void;
  setActive(on: boolean): void;
  dispose(): void;
}

const COS = Math.cos((42 * Math.PI) / 180);
const HSCALE = 1.05;
const PARCH = new THREE.Color("#E8DCC4");

function noise2(seed: number) {
  const perm = new Uint8Array(512);
  let s = seed;
  for (let i = 0; i < 256; i++) perm[i] = i;
  for (let i = 255; i > 0; i--) { s = (s * 1103515245 + 12345) >>> 0; const j = s % (i + 1); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 256; i++) perm[256 + i] = perm[i];
  const grad = (h: number, x: number, y: number) => ((h & 1) ? x : -x) + ((h & 2) ? y : -y);
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x: number, y: number) => {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
    x -= Math.floor(x); y -= Math.floor(y);
    const u = fade(x), v = fade(y);
    const a = perm[X] + Y, b = perm[X + 1] + Y;
    const l1 = grad(perm[a], x, y) + u * (grad(perm[b], x - 1, y) - grad(perm[a], x, y));
    const l2 = grad(perm[a + 1], x, y - 1) + u * (grad(perm[b + 1], x - 1, y - 1) - grad(perm[a + 1], x, y - 1));
    return (l1 + v * (l2 - l1)) * 0.7;
  };
}

function waterNormals(): THREE.CanvasTexture {
  const n = 256, c = document.createElement("canvas"); c.width = c.height = n;
  const g = c.getContext("2d")!, img = g.createImageData(n, n);
  const nz = noise2(7);
  const h = (x: number, y: number) => {
    const f = (k: number) => nz((x / n) * k, (y / n) * k);
    return f(8) * 0.6 + f(16) * 0.3 + f(32) * 0.15;
  };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = h((x + 1) % n, y) - h((x - 1 + n) % n, y), dy = h(x, (y + 1) % n) - h(x, (y - 1 + n) % n);
    const i = (y * n + x) * 4;
    img.data[i] = 128 + dx * 300; img.data[i + 1] = 128 + dy * 300; img.data[i + 2] = 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 10);
  return t;
}

let terrainPromise: Promise<Terrain> | null = null;
export function loadTerrain(url = "terrain.json"): Promise<Terrain> {
  terrainPromise ??= fetch(url).then((r) => { if (!r.ok) throw new Error(`terrain ${r.status}`); return r.json() as Promise<Terrain>; });
  return terrainPromise;
}

const ROADS: [number, number][][] = [
  [[12.48, 41.9], [13.2, 41.5], [14.25, 41.08], [14.78, 41.13], [16.0, 40.9], [17.24, 40.47], [17.94, 40.64]],
  [[12.48, 41.9], [12.6, 42.6], [12.9, 43.3], [12.57, 44.06]],
  [[12.57, 44.06], [11.34, 44.49], [10.3, 44.8], [9.69, 45.05], [9.19, 45.46]],
  [[12.48, 41.9], [11.8, 42.3], [11.1, 42.9], [10.4, 43.72], [9.7, 44.1], [8.93, 44.41], [7.6, 43.9], [6.6, 43.5], [5.6, 43.3]],
  [[19.45, 41.32], [20.4, 41.0], [21.3, 40.7], [22.94, 40.64], [24.0, 40.9]],
  [[12.57, 44.06], [12.2, 44.42], [13.37, 45.77]],
];
const SEAS: { t: string; lon: number; lat: number }[] = [
  { t: "Mare Tyrrhenum", lon: 11.8, lat: 39.9 }, { t: "Mare Adriaticum", lon: 15.6, lat: 42.9 },
  { t: "Mare Ionium", lon: 19.0, lat: 38.0 }, { t: "Mare Internum", lon: 7.5, lat: 38.6 }, { t: "Mare Aegaeum", lon: 24.2, lat: 39.4 },
];

const RIVERS: { t: string; label?: [number, number]; pts: [number, number][] }[] = [
  { t: "Padus", label: [10.9, 45.17], pts: [[7.4, 44.75], [7.75, 45.0], [8.6, 45.1], [9.15, 45.12], [9.7, 45.08], [10.4, 45.0], [11.0, 45.02], [11.6, 44.98], [12.1, 44.95], [12.45, 44.92]] },
  { t: "Tiberis", label: [12.42, 42.55], pts: [[12.05, 43.62], [12.25, 43.25], [12.38, 42.9], [12.55, 42.55], [12.6, 42.25], [12.5, 41.95], [12.38, 41.82], [12.24, 41.73]] },
  { t: "Arnus", label: [11.2, 43.86], pts: [[11.75, 43.85], [11.4, 43.77], [11.0, 43.75], [10.6, 43.7], [10.28, 43.68]] },
  { t: "Volturnus", pts: [[14.2, 41.62], [14.35, 41.3], [14.2, 41.12], [13.93, 41.02]] },
  { t: "Aufidus", pts: [[15.2, 40.9], [15.7, 41.1], [16.2, 41.33]] },
  { t: "Atesis", pts: [[11.1, 46.5], [11.15, 46.0], [11.0, 45.45], [11.6, 45.2], [12.3, 45.15]] },
  { t: "Danuvius", label: [21.9, 44.45], pts: [[18.9, 47.75], [18.95, 47.0], [18.85, 46.2], [18.9, 45.6], [19.4, 45.25], [20.3, 44.9], [21.2, 44.75], [21.7, 44.65], [22.6, 44.6], [23.2, 43.9], [24.3, 43.72], [24.5, 43.7]] },
  { t: "Savus", label: [17.2, 45.28], pts: [[14.3, 46.1], [15.0, 45.95], [16.0, 45.75], [16.9, 45.3], [17.8, 45.1], [18.8, 44.95], [19.6, 44.9], [20.4, 44.82]] },
  { t: "Dravus", pts: [[13.8, 46.6], [15.6, 46.5], [16.9, 46.2], [18.1, 45.75], [18.8, 45.55]] },
  { t: "Axius", pts: [[21.4, 42.05], [21.9, 41.5], [22.4, 41.0], [22.65, 40.6]] },
  { t: "Bagradas", pts: [[8.4, 36.45], [9.2, 36.55], [9.8, 36.8], [10.15, 37.0]] },
  { t: "Rhenus", pts: [[9.5, 47.0], [9.55, 47.5], [8.9, 47.65], [8.0, 47.57], [7.6, 47.56]] },
];
const MOUNTS: { t: string; lon: number; lat: number }[] = [
  { t: "Alpes", lon: 9.8, lat: 46.55 }, { t: "Apenninus", lon: 11.4, lat: 44.12 }, { t: "Apenninus", lon: 15.4, lat: 40.6 },
  { t: "Haemus", lon: 24.1, lat: 42.75 }, { t: "Vesuvius", lon: 14.43, lat: 40.95 }, { t: "Aetna", lon: 15.0, lat: 37.9 }, { t: "Olympus", lon: 22.35, lat: 40.2 },
];
// zeeroutes voor schepen (lon, lat)
const ROUTES: [number, number][][] = [
  [[12.2, 41.62], [11.6, 40.9], [11.0, 39.6], [10.6, 38.4], [10.4, 37.45]],
  [[18.1, 40.65], [18.7, 41.0], [19.3, 41.25]],
  [[14.05, 40.72], [13.8, 39.8], [14.9, 38.6], [15.62, 38.15], [16.6, 37.6], [19.5, 37.5], [21.2, 36.9], [22.9, 36.35], [24.0, 37.1], [23.55, 37.85]],
  [[5.9, 43.15], [7.1, 43.45], [8.3, 43.95], [8.85, 44.3]],
  [[12.6, 37.6], [12.0, 37.4], [11.0, 37.3], [10.4, 37.2]],
];
// kleinere steden: alleen zichtbaar als je ingezoomd bent
const TOWNS: { t: string; lon: number; lat: number }[] = [
  { t: "Verona", lon: 10.99, lat: 45.44 }, { t: "Aquileia", lon: 13.37, lat: 45.77 }, { t: "Ravenna", lon: 12.2, lat: 44.42 },
  { t: "Arretium", lon: 11.88, lat: 43.46 },
  { t: "Ostia", lon: 12.29, lat: 41.75 }, { t: "Neapolis", lon: 14.25, lat: 40.85 },
  { t: "Rhegium", lon: 15.65, lat: 38.11 }, { t: "Messana", lon: 15.55, lat: 38.19 },
  { t: "Lilybaeum", lon: 12.43, lat: 37.8 }, { t: "Carthago", lon: 10.32, lat: 36.85 }, { t: "Narbo", lon: 3.0, lat: 43.18 },
  { t: "Dyrrhachium", lon: 19.45, lat: 41.32 }, { t: "Corinthus", lon: 22.88, lat: 37.91 },
];
// moerassen
const MARSH: [number, number, number][] = [[13.05, 41.4, 0.22], [12.25, 44.85, 0.3], [18.6, 45.9, 0.7], [17.4, 45.3, 0.35], [8.7, 39.9, 0.15]];

export type SiteKind = "villa" | "tempel" | "aquaduct" | "theater" | "haven" | "markt" | "basiliek" | "bad";
export type Site = { id: string; kind: SiteKind; prov: string; color?: string };

export async function createWorldMap(host: HTMLElement, overlay: HTMLElement, terrain: Terrain, provDefs: ProvDef[], opts: {
  onSelect: (prov: string) => void; reducedMotion: boolean; forceWebGL?: boolean;
  onCity?: (prov: string) => void;   // ver ingezoomd op Rome: naar het Forum
  info?: Record<string, { land: string; goods: string[] }>;
}): Promise<WorldMap> {
  const { texture: tslTexture, mix: tslMix, dot: tslDot, vec3: tslVec3 } = THREE.TSL;
  const { w: W, h: H, bounds: B } = terrain;
  const raw = Uint8Array.from(atob(terrain.data), (c) => c.charCodeAt(0));
  const lonC = (B.lon0 + B.lon1) / 2, latC = (B.lat0 + B.lat1) / 2;
  const width = (B.lon1 - B.lon0) * COS, depth = B.lat1 - B.lat0;
  const toX = (lon: number) => (lon - lonC) * COS;
  const toZ = (lat: number) => -(lat - latC);
  const cellLon = (x: number) => B.lon0 + (x / (W - 1)) * (B.lon1 - B.lon0);
  const cellLat = (y: number) => B.lat1 - (y / (H - 1)) * (B.lat1 - B.lat0);
  const info = opts.info ?? {};
  const T0 = performance.now(); const mark = (n: string) => { if (/debug/.test(location.search)) console.log(`map ${n} ${Math.round(performance.now() - T0)}ms`); };

  // ---------- hoogte (licht verzacht tegen trapjes) ----------
  const edge = (x: number, y: number) => Math.min(x, y, W - 1 - x, H - 1 - y);
  const h0 = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) { const v = raw[i]; h0[i] = v < 64 ? -0.05 - ((64 - v) / 64) * 0.3 : 0.015 + Math.pow((v - 64) / 191, 1.25) * HSCALE; }
  // zacht land/zee-veld (-1..1): de kustlijn volgt dit veld, zodat er geen trapjes van het raster overblijven
  let sm = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) sm[i] = h0[i] > 0 ? 1 : -1;
  for (let pass = 0; pass < 3; pass++) {
    const o = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const wgt = (dx ? 1 : 2) * (dy ? 1 : 2); s += sm[yy * W + xx] * wgt; n += wgt;
      }
      o[y * W + x] = s / n;
    }
    sm = o;
  }
  const heights = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    let s = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      const v = h0[yy * W + xx]; if ((v > 0) !== (h0[i] > 0)) continue;
      const wgt = dx || dy ? 1 : 2; s += v * wgt; n += wgt;
    }
    let h = s / n;
    const c = sm[i], ac = Math.min(1, Math.abs(c) * 1.6);
    if (ac < 1) { const hs = c > 0 ? Math.max(h, 0.008) : Math.min(h, -0.02); h = c * 0.04 * (1 - ac) + hs * ac; }
    const e = edge(x, y);
    if (e < 6) h = h * (e / 6) + -0.02 * (1 - e / 6);
    heights[i] = h;
  }
  const sampleG = (fx: number, fy: number) => {
    const x0 = Math.max(0, Math.min(W - 2, Math.floor(fx))), y0 = Math.max(0, Math.min(H - 2, Math.floor(fy)));
    const tx = Math.min(1, Math.max(0, fx - x0)), ty = Math.min(1, Math.max(0, fy - y0));
    const a = heights[y0 * W + x0], b = heights[y0 * W + x0 + 1], c = heights[(y0 + 1) * W + x0], d = heights[(y0 + 1) * W + x0 + 1];
    return a * (1 - tx) * (1 - ty) + b * tx * (1 - ty) + c * (1 - tx) * ty + d * tx * ty;
  };
  const sample = (lon: number, lat: number) => sampleG(((lon - B.lon0) / (B.lon1 - B.lon0)) * (W - 1), ((B.lat1 - lat) / (B.lat1 - B.lat0)) * (H - 1));
  const ground = (lon: number, lat: number) => Math.max(0, sample(lon, lat));

  mark("heights");
  // ---------- provincies in hoge resolutie (verwrongen Voronoi op het land) ----------
  const PW = 1024, PH = Math.round((PW * H) / W);
  const pLon = (x: number) => B.lon0 + (x / (PW - 1)) * (B.lon1 - B.lon0);
  const pLat = (y: number) => B.lat1 - (y / (PH - 1)) * (B.lat1 - B.lat0);
  const nz = noise2(42), nz2 = noise2(9), nz3 = noise2(77);
  const seeds: { p: number; lon: number; lat: number }[] = [];
  provDefs.forEach((p, pi) => p.seeds.forEach(([lon, lat]) => seeds.push({ p: pi + 1, lon, lat })));
  const prov = new Uint8Array(PW * PH);
  // landdekking per pixel (0..1), zodat de kust in de politieke laag zacht verloopt in plaats van trapjes
  const cov = new Float32Array(PW * PH);
  const sx = (W - 1) / (PW - 1), sy = (H - 1) / (PH - 1);
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
    const fx = x * sx, fy = y * sy;
    if (Math.min(fx, fy, W - 1 - fx, H - 1 - fy) < 3) continue;
    const h = sampleG(fx, fy);
    if (h > 0.05) { cov[y * PW + x] = 1; continue; }
    if (h < -0.06) continue;
    let n = 0;
    for (let j = -1.5; j <= 1.5; j++) for (let k = -1.5; k <= 1.5; k++) if (sampleG(fx + k * sx * 0.25, fy + j * sy * 0.25) >= 0.004) n++;
    cov[y * PW + x] = n / 16;
  }
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
    const fx = (x / (PW - 1)) * (W - 1), fy = (y / (PH - 1)) * (H - 1);
    if (cov[y * PW + x] <= 0) continue;
    const lon = pLon(x), lat = pLat(y);
    const wl = lon + nz(lon * 1.3, lat * 1.3) * 0.45 + nz3(lon * 6, lat * 6) * 0.05, wa = lat + nz(lon * 1.3 + 50, lat * 1.3 + 50) * 0.45 + nz3(lon * 6 + 9, lat * 6) * 0.05;
    let best = 0, bd = 1e9;
    for (const s of seeds) { const d = ((wl - s.lon) * COS) ** 2 + (wa - s.lat) ** 2; if (d < bd) { bd = d; best = s.p; } }
    prov[y * PW + x] = bd < 1.35 * 1.35 ? best : 255;
  }
  // nette regiogrenzen: twee keer een meerderheidsfilter (3x3) haalt de rafelrandjes en losse pixels weg
  for (let pass = 0; pass < 2; pass++) {
    const src = prov.slice();
    for (let y = 1; y < PH - 1; y++) for (let x = 1; x < PW - 1; x++) {
      const i = y * PW + x; if (!src[i]) continue;
      const cnt = new Map<number, number>();
      for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const q = src[i + j * PW + k]; if (q) cnt.set(q, (cnt.get(q) ?? 0) + 1); }
      let bq = src[i], bc = cnt.get(src[i]) ?? 0;
      for (const [q, c] of cnt) if (c > bc) { bq = q; bc = c; }
      prov[i] = bq;
    }
  }
  const provAt = (lon: number, lat: number) => {
    const x = Math.round(((lon - B.lon0) / (B.lon1 - B.lon0)) * (PW - 1)), y = Math.round(((B.lat1 - lat) / (B.lat1 - B.lat0)) * (PH - 1));
    if (x < 0 || y < 0 || x >= PW || y >= PH) return 0;
    return prov[y * PW + x];
  };
  const pidOf = (id: number) => (id && id !== 255 ? provDefs[id - 1].id : null);
  // randen per pixel: 1 = grens met andere provincie, 2 = kust
  const edgeKind = new Uint8Array(PW * PH);
  const provPixels: number[][] = provDefs.map(() => []);
  for (let y = 1; y < PH - 1; y++) for (let x = 1; x < PW - 1; x++) {
    const i = y * PW + x, id = prov[i]; if (!id) continue;
    if (id !== 255) provPixels[id - 1].push(i);
    const n = [prov[i - 1], prov[i + 1], prov[i - PW], prov[i + PW]];
    const n2 = [prov[i - PW - 1], prov[i - PW + 1], prov[i + PW - 1], prov[i + PW + 1]];
    if (n.some((o) => o && o !== id) || (y % 2 === 0 && n2.some((o) => o && o !== id))) edgeKind[i] = 1; else if (cov[i] < 1) edgeKind[i] = 2;
  }

  mark("provinces");
  // ---------- basiskleuren: geschilderd terrein in hoge resolutie ----------
  const TW = 2048, TH = Math.round((TW * H) / W);
  const baseCanvas = document.createElement("canvas"); baseCanvas.width = TW; baseCanvas.height = TH;
  const bctx = baseCanvas.getContext("2d")!;
  const img = bctx.createImageData(TW, TH), px = img.data;
  const hex = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const K = {
    deep: hex("#2C5A80"), shallow: hex("#7DB8C8"), foam: hex("#D6EAE6"), sand: hex("#E6D6A6"), low: hex("#AEBC7A"), mid: hex("#869E5E"), forest: hex("#56764A"),
    pine: hex("#47664A"), hill: hex("#B6A375"), rock: hex("#9A9188"), snow: hex("#F6F5F1"), dry: hex("#CDB884"), desert: hex("#D9C38E"), marsh: hex("#7E8C5C"),
    field: hex("#D8C27A"), fieldG: hex("#9DB36A"), vine: hex("#6E7F45"), olive: hex("#8C9670"), terra: hex("#CBBF9F"),
  };
  const lerp3 = (o: number[], a: number[], b: number[], t: number) => { t = t < 0 ? 0 : t > 1 ? 1 : t; o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; return o; };
  const mixIn = (o: number[], b: number[], t: number) => lerp3(o, o, b, t);
  const col = [0, 0, 0];
  const goodsAt = (id: number) => (id && id !== 255 ? info[provDefs[id - 1].id]?.goods ?? [] : []);
  for (let y = 0; y < TH; y++) {
    const fy = (y / (TH - 1)) * (H - 1), lat = B.lat1 - (y / (TH - 1)) * (B.lat1 - B.lat0);
    for (let x = 0; x < TW; x++) {
      const fx = (x / (TW - 1)) * (W - 1), lon = B.lon0 + (x / (TW - 1)) * (B.lon1 - B.lon0);
      const h = sampleG(fx, fy);
      const fine = nz3(lon * 40, lat * 40) * 0.5 + nz3(lon * 90, lat * 90) * 0.3;
      if (h < 0) {
        const t = Math.pow(Math.min(1, (-h - 0.01) / 0.28), 0.55);
        lerp3(col, K.shallow, K.deep, t);
        if (h > -0.014) mixIn(col, K.foam, (h + 0.014) / 0.014 * 0.6);
      } else {
        const n1 = nz2(lon * 2.2, lat * 2.2) * 0.5 + nz2(lon * 6, lat * 6) * 0.25 + fine * 0.12;
        const southDry = Math.max(0, Math.min(1, (40.5 - lat) / 4)) * 0.6;
        if (h < 0.022) lerp3(col, K.sand, K.low, (h - 0.006) / 0.016);
        else if (h < 0.16) { lerp3(col, K.low, K.mid, (h - 0.022) / 0.14); if (n1 > 0.08) mixIn(col, lat > 44.3 ? K.pine : K.forest, Math.min(1, (n1 - 0.08) * 4)); }
        else if (h < 0.36) { lerp3(col, K.mid, K.hill, (h - 0.16) / 0.2); if (n1 > 0.1) mixIn(col, K.pine, Math.min(0.85, (n1 - 0.1) * 3)); }
        else if (h < 0.6) lerp3(col, K.hill, K.rock, (h - 0.36) / 0.24);
        else lerp3(col, K.rock, K.snow, (h - 0.6) / 0.12 + fine * 0.6);
        if (h < 0.36) mixIn(col, K.dry, southDry * (0.6 + n1));
        if (lat < 37.2) mixIn(col, K.desert, Math.min(0.7, (37.2 - lat) * 0.8));
        // akkers, wijngaarden en olijfgaarden in de vlaktes en lage heuvels
        if (h > 0.02 && h < 0.2 && n1 < 0.1) {
          const id = provAt(lon, lat), g = goodsAt(id);
          const cx = Math.floor((lon * 0.8 + lat * 0.35) * 26), cy = Math.floor((lat * 0.8 - lon * 0.35) * 26);
          const hsh = ((cx * 73856093) ^ (cy * 19349663)) >>> 0;
          const cultivated = (hsh % 7) < 4 && n1 < 0.02;
          if (cultivated) {
            const k = hsh % 3;
            if (k === 0 && g.includes("graan")) mixIn(col, (hsh >> 4) % 2 ? K.field : K.fieldG, 0.55);
            else if (k === 1 && g.includes("wijn") && Math.sin((lon * 0.6 + lat) * 900) > 0.2) mixIn(col, K.vine, 0.55);
            else if (k === 2 && g.includes("olijven") && Math.sin(lon * 1100) * Math.sin(lat * 1100) > 0.35) mixIn(col, K.olive, 0.7);
            else mixIn(col, (hsh >> 5) % 2 ? K.fieldG : K.low, 0.25);
          }
        }
        // moerassen
        for (const [mlon, mlat, r] of MARSH) {
          const d = Math.hypot((lon - mlon) * COS, lat - mlat) / r;
          if (d < 1 && h < 0.12) { const t = (1 - d) * (0.6 + fine); mixIn(col, K.marsh, Math.min(0.8, t)); if (fine > 0.22 && d < 0.8) mixIn(col, K.shallow, 0.6); }
        }
        // terra incognita buiten de bekende provincies
        if (provAt(lon, lat) === 255) mixIn(col, K.terra, 0.25);
        // geschilderde schaduw: licht uit het noordwesten op de hellingen, voor reliëf in de textuur zelf
        const gx = sampleG(fx + 1, fy) - sampleG(fx - 1, fy), gy = sampleG(fx, fy + 1) - sampleG(fx, fy - 1);
        const lit = Math.max(-0.5, Math.min(0.5, (gx * 0.7 + gy * 0.7) * 5.5));
        const shade = 1 + fine * 0.07 + lit * (h > 0.02 ? 0.55 : 0.2);
        col[0] *= shade; col[1] *= shade; col[2] *= shade;
      }
      const o = (y * TW + x) * 4;
      px[o] = col[0]; px[o + 1] = col[1]; px[o + 2] = col[2]; px[o + 3] = 255;
    }
  }
  bctx.putImageData(img, 0, 0);
  // rivieren met een groene oever
  const lx = (lon: number) => ((lon - B.lon0) / (B.lon1 - B.lon0)) * TW, ly = (lat: number) => ((B.lat1 - lat) / (B.lat1 - B.lat0)) * TH;
  const riverPath = (pts: [number, number][]) => {
    bctx.beginPath();
    pts.forEach(([lon, lat], k) => {
      if (k === 0) { bctx.moveTo(lx(lon), ly(lat)); return; }
      const [plon, plat] = pts[k - 1];
      for (let t = 1; t <= 6; t++) {
        const lo = plon + ((lon - plon) * t) / 6, la = plat + ((lat - plat) * t) / 6;
        const wob = t < 6 ? nz(lo * 9, la * 9) * 0.05 : 0;
        bctx.lineTo(lx(lo + wob), ly(la + wob * 0.6));
      }
    });
  };
  bctx.lineJoin = bctx.lineCap = "round";
  for (const r of RIVERS) { riverPath(r.pts); bctx.strokeStyle = "rgba(70,100,55,.35)"; bctx.lineWidth = 7; bctx.stroke(); }
  for (const r of RIVERS) { riverPath(r.pts); bctx.strokeStyle = "#5F96B8"; bctx.lineWidth = r.t === "Danuvius" || r.t === "Padus" ? 3.2 : 2.2; bctx.stroke(); }
  const baseTex = new THREE.CanvasTexture(baseCanvas);
  baseTex.colorSpace = THREE.SRGBColorSpace; baseTex.anisotropy = 8; baseTex.generateMipmaps = true;

  mark("base");
  // ---------- politieke laag en markering ----------
  const polCanvas = document.createElement("canvas"); polCanvas.width = PW; polCanvas.height = PH;
  const pctx = polCanvas.getContext("2d")!; const polImg = pctx.createImageData(PW, PH);
  const polTex = new THREE.CanvasTexture(polCanvas); polTex.colorSpace = THREE.SRGBColorSpace; polTex.anisotropy = 4;
  const hiCanvas = document.createElement("canvas"); hiCanvas.width = PW; hiCanvas.height = PH;
  const hctx = hiCanvas.getContext("2d")!; const hiImg = hctx.createImageData(PW, PH);
  const hiTex = new THREE.CanvasTexture(hiCanvas); hiTex.colorSpace = THREE.SRGBColorSpace;

  mark("pol");
  // ---------- renderer ----------
  const forceWebGL = opts.forceWebGL || /[?&]webgl\b/.test(location.search) || !("gpu" in navigator);
  const renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  await renderer.init();
  const backend = (renderer.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend ? "WebGPU" : "WebGL2";
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { display: "block", width: "100%", height: "100%" });
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.background = PARCH.clone();
  scene.fog = new THREE.Fog(PARCH.clone(), 28, 64);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 200);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 2.2, maxDistance: 24, maxPolarAngle: 1.08, minPolarAngle: 0.12, screenSpacePanning: false });
  controls.target.set(toX(13.6), 0, toZ(42.0));
  camera.position.set(toX(13.6), 15, toZ(42.0) + 9);
  controls.update();

  scene.add(new THREE.HemisphereLight("#FFF4E2", "#8C9A88", 1.25));
  const sun = new THREE.DirectionalLight("#FFE8C8", 3.0);
  sun.position.set(-9, 9, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -width / 2 - 1, right: width / 2 + 1, top: depth / 2 + 1, bottom: -depth / 2 - 1, near: 1, far: 50 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  (sun.shadow as unknown as { intensity: number }).intensity = 0.7;
  scene.add(sun);

  mark("renderer");
  // ---------- reliëf ----------
  const geo = new THREE.PlaneGeometry(width, depth, W - 1, H - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < W * H; i++) { const h = heights[i]; pos.setY(i, h < 0 ? h * 0.22 : h); } // zeebodem ondiep houden: anders zakt hij onder de tafel
  geo.computeVertexNormals();
  const landMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
  {
    const b = tslTexture(baseTex), p = tslTexture(polTex), hi = tslTexture(hiTex);
    const lum = tslDot(b.rgb, tslVec3(0.3, 0.59, 0.11));
    const polC = p.rgb.mul(lum.mul(0.7).add(0.5));
    landMat.colorNode = tslMix(tslMix(b.rgb, polC, p.a), hi.rgb, hi.a);
  }
  const tmp = new THREE.Color(), tmp2 = new THREE.Color();
  const land = new THREE.Mesh(geo, landMat);
  land.receiveShadow = true; land.castShadow = true;
  scene.add(land);

  // tafel onder de kaart en een lijst eromheen
  const table = new THREE.Mesh(new THREE.PlaneGeometry(width * 4, depth * 4), new THREE.MeshStandardNodeMaterial({ color: "#D9C9A8", roughness: 1 }));
  table.rotation.x = -Math.PI / 2; table.position.y = -0.09; table.receiveShadow = true; scene.add(table);
  {
    const c = document.createElement("canvas"); c.width = 512; c.height = 64;
    const g = c.getContext("2d")!;
    g.fillStyle = "#7A2E26"; g.fillRect(0, 0, 512, 64);
    g.fillStyle = "#5C2019"; g.fillRect(0, 0, 512, 6); g.fillRect(0, 58, 512, 6);
    g.strokeStyle = "#E0B860"; g.lineWidth = 4; g.lineCap = "square";
    for (let k = 0; k < 8; k++) { // meanderband
      const x = k * 64 + 8;
      g.beginPath(); g.moveTo(x, 48); g.lineTo(x, 16); g.lineTo(x + 40, 16); g.lineTo(x + 40, 40); g.lineTo(x + 16, 40); g.lineTo(x + 16, 28); g.lineTo(x + 28, 28);
      g.moveTo(x, 48); g.lineTo(x + 64, 48); g.stroke();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
    const fw = 0.34, fh = 0.1;
    const bar = (len: number, x: number, z: number, rot: number) => {
      const tt = t.clone(); tt.needsUpdate = true; tt.repeat.set(Math.round(len / 0.5), 1);
      const top = new THREE.MeshStandardNodeMaterial({ map: tt, roughness: 0.55, metalness: 0.15 });
      const side = new THREE.MeshStandardNodeMaterial({ color: "#5C2019", roughness: 0.7 });
      const m = new THREE.Mesh(new THREE.BoxGeometry(len, fh, fw), [side, side, top, side, side, side]);
      m.position.set(x, -0.03, z); m.rotation.y = rot; m.castShadow = true; m.receiveShadow = true; scene.add(m);
    };
    bar(width + fw * 2, 0, -depth / 2 - fw / 2, 0); bar(width + fw * 2, 0, depth / 2 + fw / 2, Math.PI);
    bar(depth, -width / 2 - fw / 2, 0, Math.PI / 2); bar(depth, width / 2 + fw / 2, 0, -Math.PI / 2);
  }

  // zee met bewegende golfjes
  const wn = waterNormals();
  const waterMat = new THREE.MeshStandardNodeMaterial({ color: "#3D7DA8", transparent: true, opacity: 0.5, roughness: 0.16, metalness: 0.1, normalMap: wn });
  waterMat.normalScale = new THREE.Vector2(0.35, 0.35);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), waterMat);
  water.rotation.x = -Math.PI / 2; water.position.y = 0.004; water.receiveShadow = true;
  scene.add(water);

  // ---------- wegen ----------
  const roadMat = new THREE.MeshStandardNodeMaterial({ color: "#D9C08F", roughness: 0.9 });
  for (const road of ROADS) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k < road.length - 1; k++) {
      const [a0, a1] = road[k], [b0, b1] = road[k + 1];
      const steps = Math.max(2, Math.ceil(Math.hypot((b0 - a0) * COS, b1 - a1) / 0.03));
      for (let t = 0; t < steps; t++) { const lon = a0 + ((b0 - a0) * t) / steps, lat = a1 + ((b1 - a1) * t) / steps; pts.push(new THREE.Vector3(toX(lon), ground(lon, lat) + 0.008, toZ(lat))); }
    }
    const last = road[road.length - 1];
    pts.push(new THREE.Vector3(toX(last[0]), ground(last[0], last[1]) + 0.008, toZ(last[1])));
    const p: number[] = [], idx: number[] = [], wr = 0.012;
    for (let k = 0; k < pts.length; k++) {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
      const nx = (-dz / l) * wr, nzz = (dx / l) * wr;
      p.push(pts[k].x + nx, pts[k].y, pts[k].z + nzz, pts[k].x - nx, pts[k].y, pts[k].z - nzz);
      if (k < pts.length - 1) { const i = k * 2; idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, roadMat); m.receiveShadow = true; scene.add(m);
  }

  mark("relief");
  // ---------- bomen: dennen in de bergen, loofbos in het laagland, olijven in het zuiden ----------
  const dummy = new THREE.Object3D();
  {
    const pineGeo = new THREE.ConeGeometry(0.014, 0.05, 6); pineGeo.translate(0, 0.03, 0);
    const leafGeo = new THREE.IcosahedronGeometry(0.017, 0); leafGeo.translate(0, 0.03, 0);
    const oliveGeo = new THREE.IcosahedronGeometry(0.009, 0); oliveGeo.translate(0, 0.012, 0);
    const cypGeo = new THREE.ConeGeometry(0.006, 0.05, 5); cypGeo.translate(0, 0.025, 0);
    const lists: Record<string, THREE.Matrix4[]> = { pine: [], leaf: [], olive: [], cyp: [] };
    const nzT = noise2(5);
    let seed = 17; const r = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
    for (let lat = B.lat0 + 0.3; lat < B.lat1 - 0.2; lat += 0.055) for (let lon = B.lon0 + 0.3; lon < B.lon1 - 0.3; lon += 0.055 / COS) {
      const lo = lon + (r() - 0.5) * 0.06, la = lat + (r() - 0.5) * 0.05;
      const h = sample(lo, la); if (h < 0.03 || h > 0.55) continue;
      const id = provAt(lo, la); if (!id) continue;
      const n1 = nz2(lo * 2.2, la * 2.2) * 0.5 + nz2(lo * 6, la * 6) * 0.25 + nzT(lo * 20, la * 20) * 0.1;
      const g = goodsAt(id);
      let kind: string | null = null;
      if (n1 > 0.12) kind = h > 0.22 || la > 44.3 ? "pine" : "leaf";
      else if (n1 < -0.05 && h < 0.18 && g.includes("olijven") && r() < 0.5) kind = "olive";
      else if (h < 0.2 && la < 44 && r() < 0.035) kind = "cyp";
      if (!kind) continue;
      const s = 0.75 + r() * 0.6;
      dummy.position.set(toX(lo), h - 0.002, toZ(la)); dummy.rotation.set(0, r() * 6, 0); dummy.scale.set(s, s * (0.85 + r() * 0.4), s); dummy.updateMatrix();
      lists[kind].push(dummy.matrix.clone());
    }
    const mats: Record<string, [THREE.BufferGeometry, string]> = { pine: [pineGeo, "#3F5E40"], leaf: [leafGeo, "#5E8048"], olive: [oliveGeo, "#8A9670"], cyp: [cypGeo, "#35523A"] };
    for (const k of Object.keys(lists)) {
      const l = lists[k]; if (!l.length) continue;
      const im = new THREE.InstancedMesh(mats[k][0], new THREE.MeshStandardNodeMaterial({ color: mats[k][1], roughness: 0.95, flatShading: true }), l.length);
      l.forEach((mt, i) => {
        im.setMatrixAt(i, mt);
        im.setColorAt(i, tmp.set(mats[k][1]).offsetHSL(0, 0, (((i * 7919) % 100) / 100 - 0.5) * 0.08));
      });
      im.castShadow = true; im.receiveShadow = true; scene.add(im);
    }
  }

  mark("trees");
  // ---------- steden ----------
  const wallMat = new THREE.MeshStandardNodeMaterial({ color: "#F4EEE2", roughness: 0.8 });
  const roofMat = new THREE.MeshStandardNodeMaterial({ color: "#B8574A", roughness: 0.75 });
  const houseGeo = new THREE.BoxGeometry(0.03, 0.022, 0.03);
  const roofGeo = new THREE.ConeGeometry(0.026, 0.016, 4); roofGeo.rotateY(Math.PI / 4);
  const houses: THREE.Matrix4[] = [], roofs: THREE.Matrix4[] = [];
  function town(lon: number, lat: number, n: number, spread: number, seed: number) {
    for (let k = 0; k < n; k++) {
      const a = seed * 7.1 + k * 2.399, rr = spread * Math.sqrt((k + 0.5) / n);
      const lo = lon + (Math.cos(a) * rr) / COS, la = lat + Math.sin(a) * rr;
      if (sample(lo, la) < 0.004) continue;
      const y = ground(lo, la), s = 0.8 + ((k * 37 + seed) % 5) * 0.09;
      dummy.position.set(toX(lo), y + 0.011 * s, toZ(la)); dummy.scale.setScalar(s); dummy.rotation.set(0, a, 0); dummy.updateMatrix(); houses.push(dummy.matrix.clone());
      dummy.position.y = y + 0.022 * s + 0.008 * s; dummy.updateMatrix(); roofs.push(dummy.matrix.clone());
    }
  }
  const cities = provDefs.filter((p) => p.city).map((p) => p.city!);
  cities.forEach((c, i) => town(c.lon, c.lat, c.name === "Roma" ? 40 : 12, c.name === "Roma" ? 0.17 : 0.06, i + 3));
  const VILLAGES: [number, number][] = [[11.25, 43.77], [13.37, 45.77], [14.78, 41.13], [16.87, 41.12], [15.55, 38.19], [13.36, 38.11], [12.43, 37.8], [8.53, 39.9], [10.95, 44.65], [11.34, 44.49], [10.33, 44.8], [7.68, 45.07], [9.66, 45.7], [12.25, 41.75], [14.25, 40.83], [19.45, 41.32], [21.0, 41.1], [22.6, 38.25], [22.93, 37.94], [21.8, 39.36], [24.4, 40.95], [10.6, 35.82], [16.6, 41.2], [18.17, 40.35], [14.18, 42.47], [6.9, 43.7], [5.05, 43.53], [8.95, 39.7], [16.37, 39.3]];
  VILLAGES.forEach(([lon, lat], i) => town(lon, lat, 4, 0.03, i * 11 + 50));
  TOWNS.forEach((t, i) => town(t.lon, t.lat, 7, 0.045, i * 5 + 90));
  for (const [list, g, m] of [[houses, houseGeo, wallMat], [roofs, roofGeo, roofMat]] as const) {
    const im = new THREE.InstancedMesh(g, m, list.length);
    list.forEach((mt, i) => im.setMatrixAt(i, mt));
    im.castShadow = true; im.receiveShadow = true; scene.add(im);
  }
  // Rome: tempel op het Capitool, een arena en muren
  const marble = new THREE.MeshStandardNodeMaterial({ color: "#FFFFFF", roughness: 0.55 });
  const rome = new THREE.Group();
  const rbase = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.13), marble); rbase.position.y = 0.015; rome.add(rbase);
  const colGeo = new THREE.CylinderGeometry(0.007, 0.008, 0.1, 10);
  for (let k = 0; k < 6; k++) for (const zz of [-0.045, 0.045]) { const col = new THREE.Mesh(colGeo, marble); col.position.set(-0.08 + k * 0.032, 0.08, zz); col.castShadow = true; rome.add(col); }
  const ent = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.018, 0.13), marble); ent.position.y = 0.138; rome.add(ent);
  const rs = new THREE.Shape(); rs.moveTo(-0.07, 0); rs.lineTo(0.07, 0); rs.lineTo(0, 0.045); rs.closePath();
  const rg = new THREE.ExtrudeGeometry(rs, { depth: 0.21, bevelEnabled: false }); rg.rotateY(Math.PI / 2); rg.translate(-0.105, 0.147, 0);
  const tr = new THREE.Mesh(rg, roofMat); tr.castShadow = true; rome.add(tr);
  const arena = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.02, 8, 28), marble); arena.rotation.x = Math.PI / 2; arena.position.set(0.19, 0.022, 0.11); arena.castShadow = true; rome.add(arena);
  const wallRing = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.008, 4, 48), new THREE.MeshStandardNodeMaterial({ color: "#D8CCB6", roughness: 0.9 })); wallRing.rotation.x = Math.PI / 2; wallRing.position.y = 0.012; rome.add(wallRing);
  rome.position.set(toX(12.48), ground(12.48, 41.9), toZ(41.9)); rome.scale.setScalar(1.4); scene.add(rome);

  // ---------- vulkanen met rook ----------
  const smoke: { m: THREE.Mesh; base: THREE.Vector3; t: number }[] = [];
  for (const [lon, lat] of [[14.43, 40.82], [15.0, 37.75]] as [number, number][]) {
    const y = ground(lon, lat);
    const crater = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.03, 12, 1, true), new THREE.MeshStandardNodeMaterial({ color: "#5A4A42", roughness: 1, side: THREE.DoubleSide }));
    crater.position.set(toX(lon), y + 0.012, toZ(lat)); scene.add(crater);
    for (let k = 0; k < 7; k++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.03, 1), new THREE.MeshStandardNodeMaterial({ color: "#E8E2DA", roughness: 1, transparent: true, opacity: 0.6, depthWrite: false }));
      const base = new THREE.Vector3(toX(lon), y + 0.03, toZ(lat));
      m.position.copy(base); scene.add(m); smoke.push({ m, base, t: k / 7 });
    }
  }

  // ---------- schepen ----------
  const ships: { g: THREE.Group; path: THREE.Vector3[]; len: number; t: number; speed: number }[] = [];
  {
    const hullGeo = new THREE.CapsuleGeometry(0.014, 0.07, 3, 8); hullGeo.rotateX(Math.PI / 2); hullGeo.scale(1, 0.55, 1);
    const hullMat = new THREE.MeshStandardNodeMaterial({ color: "#6B4A32", roughness: 0.8 });
    const sailMat = new THREE.MeshStandardNodeMaterial({ color: "#F3EBDD", roughness: 0.9, side: THREE.DoubleSide });
    const stripe = new THREE.MeshStandardNodeMaterial({ color: "#A8322B", roughness: 0.9, side: THREE.DoubleSide });
    ROUTES.forEach((route, k) => {
      const path = route.map(([lon, lat]) => new THREE.Vector3(toX(lon), 0.012, toZ(lat)));
      let len = 0; for (let i = 1; i < path.length; i++) len += path[i].distanceTo(path[i - 1]);
      const g = new THREE.Group();
      const hull = new THREE.Mesh(hullGeo, hullMat); hull.castShadow = true; g.add(hull);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.06, 4), hullMat); mast.position.y = 0.03; g.add(mast);
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.035), sailMat); sail.position.set(0, 0.04, 0); sail.rotation.y = Math.PI / 2; sail.castShadow = true; g.add(sail);
      const st = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.007), stripe); st.position.set(0.0005, 0.04, 0); st.rotation.y = Math.PI / 2; g.add(st);
      g.scale.setScalar(1.3); scene.add(g);
      ships.push({ g, path, len, t: (k * 0.37) % 1, speed: 0.12 / len });
    });
  }
  const along = (path: THREE.Vector3[], len: number, t: number, out: THREE.Vector3) => {
    let d = t * len;
    for (let i = 1; i < path.length; i++) {
      const s = path[i].distanceTo(path[i - 1]);
      if (d <= s) return out.lerpVectors(path[i - 1], path[i], d / s);
      d -= s;
    }
    return out.copy(path[path.length - 1]);
  };

  // ---------- wolken ----------
  const cloudMat = new THREE.MeshStandardNodeMaterial({ color: "#FFFFFF", emissive: "#FFFFFF", emissiveIntensity: 0.4, roughness: 1, transparent: true, opacity: 0.85, depthWrite: false });
  const puff = new THREE.IcosahedronGeometry(1, 2);
  const clouds: { g: THREE.Group; speed: number }[] = [];
  for (let k = 0; k < 7; k++) {
    const g = new THREE.Group(); const n = 4 + (k % 3);
    for (let j = 0; j < n; j++) {
      const m = new THREE.Mesh(puff, cloudMat); const r = 0.12 + ((j * 13 + k * 7) % 5) * 0.03;
      m.scale.set(r * 1.4, r * 0.6, r); m.position.set((j - n / 2) * 0.13, ((j * 5) % 3) * 0.03, ((j * 3) % 4) * 0.05 - 0.08); m.castShadow = true; g.add(m);
    }
    g.position.set(-width / 2 + ((k * 0.37) % 1) * width, 2.6 + (k % 3) * 0.35, -depth / 2 + ((k * 0.61 + 0.2) % 1) * depth);
    scene.add(g); clouds.push({ g, speed: 0.04 + (k % 4) * 0.015 });
  }

  // ---------- legioenen ----------
  const tunic = new THREE.MeshStandardNodeMaterial({ color: "#A8322B", roughness: 0.7 });
  const steel = new THREE.MeshStandardNodeMaterial({ color: "#C9C4BC", roughness: 0.35, metalness: 0.7 });
  const gold = new THREE.MeshStandardNodeMaterial({ color: "#E0B44C", roughness: 0.3, metalness: 0.85 });
  const soldierGeo = new THREE.CapsuleGeometry(0.011, 0.025, 3, 6);
  const shieldGeo = new THREE.BoxGeometry(0.022, 0.03, 0.005);
  function legion(color: string) {
    const g = new THREE.Group();
    const sm = new THREE.InstancedMesh(soldierGeo, tunic, 16), sh = new THREE.InstancedMesh(shieldGeo, new THREE.MeshStandardNodeMaterial({ color, roughness: 0.6 }), 16);
    let k = 0;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      dummy.position.set((c - 1.5) * 0.032, 0.024, (r - 1.5) * 0.032); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); sm.setMatrixAt(k, dummy.matrix);
      dummy.position.set((c - 1.5) * 0.032, 0.022, (r - 1.5) * 0.032 + 0.013); dummy.updateMatrix(); sh.setMatrixAt(k, dummy.matrix); k++;
    }
    sm.castShadow = sh.castShadow = true; g.add(sm, sh);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.16, 6), steel); pole.position.set(0, 0.08, -0.075); g.add(pole);
    const eagle = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.03, 4), gold); eagle.position.set(0, 0.17, -0.075); eagle.castShadow = true; g.add(eagle);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.006, 0.01), gold); wing.position.set(0, 0.168, -0.075); g.add(wing);
    const banner = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.035, 0.003), new THREE.MeshStandardNodeMaterial({ color, roughness: 0.6 })); banner.position.set(0, 0.125, -0.075); banner.castShadow = true; g.add(banner);
    g.userData.banner = banner;
    g.scale.setScalar(1.5);
    return g;
  }

  // ---------- jouw bezittingen: villa's en schenkingen ----------
  const stone = new THREE.MeshStandardNodeMaterial({ color: "#F6F0E4", roughness: 0.6 });
  const goldRoof = new THREE.MeshStandardNodeMaterial({ color: "#D4A537", roughness: 0.4, metalness: 0.4 });
  function siteModel(kind: SiteKind) {
    const g = new THREE.Group();
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
    if (kind === "villa") {
      add(new THREE.BoxGeometry(0.07, 0.022, 0.05), stone, 0, 0.011, 0);
      const r = add(new THREE.ConeGeometry(0.05, 0.02, 4), roofMat, 0, 0.032, 0); r.rotation.y = Math.PI / 4; r.scale.set(1, 1, 0.75);
      add(new THREE.BoxGeometry(0.03, 0.002, 0.03), new THREE.MeshStandardNodeMaterial({ color: "#7DB8C8" }), 0.055, 0.002, 0.02);
      for (const x of [-0.05, -0.04]) add(new THREE.ConeGeometry(0.006, 0.05, 5), new THREE.MeshStandardNodeMaterial({ color: "#35523A" }), x, 0.025, 0.03);
    } else if (kind === "tempel") {
      add(new THREE.BoxGeometry(0.06, 0.014, 0.08), stone, 0, 0.007, 0);
      for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.003, 0.003, 0.04, 6), stone, -0.021 + i * 0.014, 0.034, 0.034);
      add(new THREE.BoxGeometry(0.05, 0.036, 0.05), stone, 0, 0.032, -0.008);
      const r = add(new THREE.ConeGeometry(0.045, 0.02, 4), goldRoof, 0, 0.062, 0); r.rotation.y = Math.PI / 4; r.scale.set(0.8, 1, 1.25);
    } else if (kind === "aquaduct") {
      for (let i = 0; i < 6; i++) { add(new THREE.BoxGeometry(0.008, 0.05, 0.012), stone, -0.05 + i * 0.02, 0.025, 0); }
      add(new THREE.BoxGeometry(0.12, 0.01, 0.014), stone, 0, 0.055, 0);
    } else if (kind === "theater") {
      const t = add(new THREE.TorusGeometry(0.035, 0.012, 6, 16, Math.PI), stone, 0, 0.004, 0); t.rotation.x = -Math.PI / 2;
      add(new THREE.BoxGeometry(0.07, 0.03, 0.008), stone, 0, 0.015, 0.002);
    } else if (kind === "haven") {
      add(new THREE.BoxGeometry(0.1, 0.01, 0.03), stone, 0, 0.005, 0);
      add(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 6), stone, -0.04, 0.03, 0.02); add(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 6), stone, 0.04, 0.03, 0.02);
      add(new THREE.BoxGeometry(0.04, 0.025, 0.03), roofMat, 0, 0.022, -0.01);
    } else if (kind === "markt") {
      for (const x of [-0.035, 0, 0.035]) { const r = add(new THREE.ConeGeometry(0.02, 0.02, 4), roofMat, x, 0.03, 0); r.rotation.y = Math.PI / 4; add(new THREE.CylinderGeometry(0.002, 0.002, 0.025, 4), stone, x, 0.013, 0); }
    } else if (kind === "basiliek") {
      add(new THREE.BoxGeometry(0.1, 0.03, 0.045), stone, 0, 0.015, 0);
      add(new THREE.BoxGeometry(0.105, 0.008, 0.05), goldRoof, 0, 0.034, 0);
    } else {
      add(new THREE.BoxGeometry(0.06, 0.02, 0.05), stone, 0, 0.01, 0);
      add(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 12), goldRoof, 0, 0.026, 0);
      add(new THREE.SphereGeometry(0.02, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), stone, 0, 0.032, 0);
    }
    g.scale.setScalar(1.25);
    return g;
  }
  const siteObjs = new Map<string, THREE.Group>();

  mark("models");
  // ---------- overlay: provincienamen, steden, rivieren, gebergten, personages ----------
  overlay.textContent = "";
  type Lbl = { el: HTMLElement; v: THREE.Vector3; min?: number; max?: number };
  const provLabels = new Map<string, Lbl>();
  const cityEls = new Map<string, HTMLElement>();
  const lbls: Lbl[] = [];
  for (const p of provDefs) {
    const el = document.createElement("button");
    el.type = "button"; el.className = "wm-prov";
    el.addEventListener("click", () => opts.onSelect(p.id));
    overlay.appendChild(el);
    const l = { el, v: new THREE.Vector3(toX(p.label[0]), ground(p.label[0], p.label[1]) + 0.08, toZ(p.label[1])) };
    provLabels.set(p.id, l); lbls.push(l);
    if (p.city) {
      const c = document.createElement("span"); c.className = "wm-city"; c.textContent = p.city.name; overlay.appendChild(c); cityEls.set(p.id, c);
      lbls.push({ el: c, v: new THREE.Vector3(toX(p.city.lon), ground(p.city.lon, p.city.lat) + 0.05, toZ(p.city.lat)), max: 11 });
    }
  }
  for (const t of TOWNS) { const el = document.createElement("span"); el.className = "wm-town"; el.textContent = t.t; overlay.appendChild(el); lbls.push({ el, v: new THREE.Vector3(toX(t.lon), ground(t.lon, t.lat) + 0.04, toZ(t.lat)), max: 6 }); }
  for (const s of SEAS) { const el = document.createElement("span"); el.className = "wm-sea"; el.textContent = s.t; overlay.appendChild(el); lbls.push({ el, v: new THREE.Vector3(toX(s.lon), 0.02, toZ(s.lat)), min: 4 }); }
  for (const r of RIVERS) if (r.label) { const el = document.createElement("span"); el.className = "wm-river"; el.textContent = r.t; overlay.appendChild(el); lbls.push({ el, v: new THREE.Vector3(toX(r.label[0]), ground(r.label[0], r.label[1]) + 0.02, toZ(r.label[1])), max: 9 }); }
  for (const m of MOUNTS) { const el = document.createElement("span"); el.className = "wm-mount"; el.textContent = m.t; overlay.appendChild(el); lbls.push({ el, v: new THREE.Vector3(toX(m.lon), ground(m.lon, m.lat) + 0.1, toZ(m.lat)), max: 13, min: 2.5 }); }
  const markerEls = new Map<string, { el: HTMLElement; v: THREE.Vector3 }>();
  const armies = new Map<string, THREE.Group>();

  // ---------- kleuren per provincie ----------
  const provIndex = new Map(provDefs.map((p, i) => [p.id, i + 1]));
  let state: MapState | null = null;
  const pulseUntil = new Map<number, { t: number; tone: "good" | "bad" }>();
  const BORDER = hex("#3A2E2A"), NATB = hex("#7A1F1A"), COAST = hex("#2E3B44");
  function paintPolitical() {
    if (!state) return;
    const political = state.mode === "politiek";
    const colr: number[][] = [[0, 0, 0]], owner: string[] = ["x"];
    provDefs.forEach((p) => { const v = state!.provs.find((q) => q.id === p.id); colr.push(hex(v?.color ?? "#cccccc")); owner.push(v?.owner ?? "x"); });
    const d = polImg.data;
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      const i = y * PW + x, id = prov[i], o = i * 4;
      if (!id) { d[o + 3] = 0; continue; }
      let r = 0, g = 0, b = 0, a = 0;
      if (id === 255) { if (political) { [r, g, b] = K.terra; a = 120; } }
      else if (political) {
        [r, g, b] = colr[id]; a = 200;
        if (owner[id] === "vrij" && ((x + y) % 9) < 3) { r *= 0.78; g *= 0.78; b *= 0.78; }
      }
      const ek = edgeKind[i];
      if (ek === 1) {
        // nationale grens als de buren een andere eigenaar hebben
        let nat = false;
        for (const n of [i - 1, i + 1, i - PW, i + PW, i - 2, i + 2, i - 2 * PW, i + 2 * PW]) { const q = prov[n]; if (q && q !== id && (owner[q] !== owner[id] || q === 255 || id === 255)) nat = true; }
        const c = nat ? NATB : BORDER, s = political ? (nat ? 0.95 : 0.7) : nat ? 0.6 : 0.3;
        r = r * (1 - s) + c[0] * s; g = g * (1 - s) + c[1] * s; b = b * (1 - s) + c[2] * s; a = Math.max(a, (political ? 245 : 150) * (nat ? 1 : 0.85));
        if (!political && a < 150) a = 150 * s / 0.6;
      } else if (ek === 2) {
        const s = 0.45;
        if (political) { r = r * (1 - s) + COAST[0] * s; g = g * (1 - s) + COAST[1] * s; b = b * (1 - s) + COAST[2] * s; a = 230; }
        else { r = COAST[0]; g = COAST[1]; b = COAST[2]; a = 55; }
      }
      d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = a * cov[i];
    }
    pctx.putImageData(polImg, 0, 0);
    polTex.needsUpdate = true;
  }
  let lastHi: number[] = [];
  function paintHighlight(time: number) {
    if (!state) return;
    const d = hiImg.data;
    for (const i of lastHi) d[i * 4 + 3] = 0;
    lastHi = [];
    const paint = (pid: number, rgb: number[], fill: number, edgeA: number) => {
      for (const i of provPixels[pid - 1]) {
        const o = i * 4, e = edgeKind[i] === 1 || edgeKind[i] === 2;
        d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = (e ? edgeA : fill) * cov[i];
        lastHi.push(i);
      }
    };
    const sel = provIndex.get(state.selected);
    if (sel) paint(sel, [255, 240, 200], 46, 235);
    for (const [pid, p] of pulseUntil) {
      if (p.t <= time) continue;
      const k = Math.min(1, (p.t - time) / 1.5) * (0.6 + 0.4 * Math.sin(time * 8));
      paint(pid, p.tone === "good" ? [247, 224, 138] : [224, 90, 74], Math.round(120 * k), Math.round(200 * k));
    }
    hctx.putImageData(hiImg, 0, 0);
    hiTex.needsUpdate = true;
  }

  function placeAt(provId: string, k: number) {
    const p = provDefs.find((q) => q.id === provId)!;
    const [lon, lat] = p.city ? [p.city.lon, p.city.lat] : p.label;
    const a = k * 2.1;
    const lo = lon + (Math.cos(a) * 0.35 * Math.min(1, k)) / COS, la = lat + Math.sin(a) * 0.3 * Math.min(1, k) - 0.18;
    return new THREE.Vector3(toX(lo), ground(lo, la), toZ(la));
  }
  function sitePos(provId: string, k: number) {
    const p = provDefs.find((q) => q.id === provId)!;
    const [lon, lat] = p.city ? [p.city.lon, p.city.lat] : p.label;
    for (let tries = 0; tries < 12; tries++) {
      const a = 0.8 + k * 1.7 + tries * 0.9, rr = 0.16 + tries * 0.03;
      const lo = lon + (Math.cos(a) * rr) / COS, la = lat + Math.sin(a) * rr;
      if (sample(lo, la) > 0.01) return new THREE.Vector3(toX(lo), ground(lo, la), toZ(la));
    }
    return new THREE.Vector3(toX(lon), ground(lon, lat), toZ(lat));
  }

  function update(s: MapState) {
    const needPol = !state || state.mode !== s.mode || JSON.stringify(state.provs.map((p) => p.color + p.owner)) !== JSON.stringify(s.provs.map((p) => p.color + p.owner));
    state = s;
    rome.visible = !s.hideRome;
    for (const pv of s.provs) {
      const l = provLabels.get(pv.id); if (!l) continue;
      l.el.innerHTML = `<b>${pv.label}</b>${pv.sub ? `<small>${pv.sub}</small>` : ""}`;
      l.el.classList.toggle("is-sel", pv.id === s.selected);
      l.el.classList.toggle("is-vrij", pv.owner === "vrij");
      l.el.setAttribute("aria-label", `${pv.label}${pv.sub ? ", " + pv.sub : ""}, kies deze provincie`);
    }
    for (const [pid, el] of cityEls) el.classList.toggle("is-patron", !!s.patron?.includes(pid));
    // personages
    const seen = new Set<string>();
    const perProv = new Map<string, number>();
    for (const m of s.markers) {
      seen.add(m.id);
      const k = perProv.get(m.prov) ?? 0; perProv.set(m.prov, k + 1);
      const v = placeAt(m.prov, k + 0.6);
      let rec = markerEls.get(m.id);
      if (!rec) {
        const el = document.createElement("span"); el.className = "wm-coin"; overlay.appendChild(el);
        rec = { el, v: v.clone() }; markerEls.set(m.id, rec);
      }
      rec.el.classList.toggle("is-player", !!m.player);
      rec.el.style.setProperty("--ring", m.color);
      rec.el.innerHTML = `<i>${m.name.slice(0, 2)}</i><span>${m.name}${m.title ? `<small>${m.title}</small>` : ""}</span>`;
      rec.v.copy(v).setY(v.y + 0.12);
      let army = armies.get(m.id);
      if (m.army && !army) { army = legion(m.color); scene.add(army); armies.set(m.id, army); army.userData.to = v.clone(); army.position.copy(v); }
      if (army) {
        if (!m.army) { scene.remove(army); armies.delete(m.id); }
        else army.userData.to = v.clone().add(new THREE.Vector3(0.12, 0, 0.06));
      }
    }
    for (const [id, rec] of markerEls) if (!seen.has(id)) { rec.el.remove(); markerEls.delete(id); const a = armies.get(id); if (a) { scene.remove(a); armies.delete(id); } }
    // bezittingen
    const want = new Set((s.sites ?? []).map((x) => x.id));
    const perSite = new Map<string, number>();
    for (const st of s.sites ?? []) {
      const k = perSite.get(st.prov) ?? 0; perSite.set(st.prov, k + 1);
      if (siteObjs.has(st.id)) continue;
      const g = siteModel(st.kind);
      if (st.color) g.traverse((o: any) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.lerp(new THREE.Color(st.color), 0.55); } });
      g.position.copy(sitePos(st.prov, k)); g.rotation.y = k * 1.3; scene.add(g); siteObjs.set(st.id, g);
      g.scale.setScalar(0.01); g.userData.grow = 0;
    }
    for (const [id, g] of siteObjs) if (!want.has(id)) { scene.remove(g); siteObjs.delete(id); }
    if (needPol) paintPolitical();
    paintHighlight(clockT);
  }

  let fly: { from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; t0: number; dur: number } | null = null;
  function flyTo(provId: string) {
    const p = provDefs.find((q) => q.id === provId); if (!p) return;
    const tTo = new THREE.Vector3(toX(p.label[0]), 0, toZ(p.label[1]));
    const dir = camera.position.clone().sub(controls.target);
    const dist = Math.min(Math.max(dir.length(), 6), 11);
    const to = tTo.clone().add(dir.normalize().multiplyScalar(dist));
    if (opts.reducedMotion) { controls.target.copy(tTo); camera.position.copy(to); return; }
    fly = { from: camera.position.clone(), to, tFrom: controls.target.clone(), tTo, t0: performance.now(), dur: 1400 };
  }

  // klikken op de kaart: welke provincie?
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down: { x: number; y: number } | null = null;
  canvas.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener("pointerup", (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(land)[0]; if (!hit) return;
    const id = pidOf(provAt(hit.point.x / COS + lonC, latC - hit.point.z));
    if (id) opts.onSelect(id);
  });

  const ro = new ResizeObserver(() => {
    const r = host.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
    renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
  });
  ro.observe(host);

  const v = new THREE.Vector3(), v2 = new THREE.Vector3();
  function project(l: { el: HTMLElement; v: THREE.Vector3; min?: number; max?: number }, rw: number, rh: number, dist: number) {
    v.copy(l.v).project(camera);
    const inView = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && (!l.min || dist > l.min) && (!l.max || dist < l.max);
    l.el.style.visibility = inView ? "visible" : "hidden";
    l.el.style.transform = `translate(-50%, -50%) translate(${((v.x + 1) / 2) * rw}px, ${((1 - v.y) / 2) * rh}px)`;
  }
  let clockT = 0, last = performance.now(), lastRecolor = 0;
  const romeDef = provDefs.find((p) => p.city?.name === "Roma")?.city;
  const romeAt = romeDef ? { x: toX(romeDef.lon), z: toZ(romeDef.lat) } : null;
  let cityArmed = true;
  const loop = () => {
    const now = performance.now(); const dt = Math.min(0.05, (now - last) / 1000); last = now; clockT += dt;
    if (fly) {
      const t = Math.min(1, (now - fly.t0) / fly.dur); const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      camera.position.lerpVectors(fly.from, fly.to, e); controls.target.lerpVectors(fly.tFrom, fly.tTo, e); if (t >= 1) fly = null;
    }
    controls.target.x = Math.max(-width / 2, Math.min(width / 2, controls.target.x));
    controls.target.z = Math.max(-depth / 2, Math.min(depth / 2, controls.target.z));
    controls.update();
    for (const g of siteObjs.values()) if (g.userData.grow < 1) { g.userData.grow = Math.min(1, g.userData.grow + dt * 1.5); g.scale.setScalar(1.25 * (1 - (1 - g.userData.grow) ** 3)); }
    if (!opts.reducedMotion) {
      wn.offset.x = (clockT * 0.006) % 1; wn.offset.y = (clockT * 0.004) % 1;
      for (const c of clouds) { c.g.position.x += c.speed * dt; if (c.g.position.x > width / 2 + 1) c.g.position.x = -width / 2 - 1; }
      for (const a of armies.values()) {
        const to = a.userData.to as THREE.Vector3; a.position.lerp(to, Math.min(1, dt * 1.2));
        (a.userData.banner as THREE.Mesh).rotation.y = Math.sin(clockT * 2) * 0.3;
      }
      for (const s of smoke) {
        s.t = (s.t + dt * 0.12) % 1;
        s.m.position.set(s.base.x + s.t * 0.12 + Math.sin(s.t * 6) * 0.01, s.base.y + s.t * 0.28, s.base.z - s.t * 0.04);
        s.m.scale.setScalar(0.6 + s.t * 2.2);
        (s.m.material as THREE.MeshStandardNodeMaterial).opacity = 0.55 * (1 - s.t) * Math.min(1, s.t * 6);
      }
      for (const sh of ships) {
        sh.t += dt * sh.speed * 0.4;
        const tt = sh.t % 2, fwd = tt < 1, u = fwd ? tt : 2 - tt;
        along(sh.path, sh.len, u, v2); sh.g.position.copy(v2);
        along(sh.path, sh.len, Math.min(1, Math.max(0, u + (fwd ? 0.01 : -0.01))), v);
        sh.g.rotation.y = Math.atan2(v.x - v2.x, v.z - v2.z);
        sh.g.position.y = 0.008 + Math.sin(clockT * 2 + sh.len) * 0.002;
      }
      if (pulseUntil.size && clockT - lastRecolor > 0.12) {
        lastRecolor = clockT;
        for (const [k, p] of pulseUntil) if (p.t < clockT) pulseUntil.delete(k);
        paintHighlight(clockT);
      }
    } else {
      for (const a of armies.values()) a.position.copy(a.userData.to as THREE.Vector3);
      for (const sh of ships) { along(sh.path, sh.len, 0.5, v2); sh.g.position.copy(v2); }
    }
    renderer.render(scene, camera);
    const r = overlay.getBoundingClientRect();
    const dist = camera.position.distanceTo(controls.target);
    // Helemaal inzoomen op Rome brengt je naar het Forum; pas weer uitzoomen zet de trigger opnieuw klaar.
    if (opts.onCity && romeAt) {
      const near = Math.hypot(controls.target.x - romeAt.x, controls.target.z - romeAt.z) < 0.9;
      if (cityArmed && !fly && near && dist < 2.75) { cityArmed = false; opts.onCity("latium"); }
      else if (!cityArmed && dist > 4.2) cityArmed = true;
    }
    const co = Math.max(0, Math.min(0.75, (dist - 9) / 8));
    cloudMat.opacity = co; for (const c of clouds) c.g.visible = co > 0.02;
    overlay.style.setProperty("--zoom", String(Math.max(0.65, Math.min(1.25, 12 / dist))));
    for (const l of lbls) project(l, r.width, r.height, dist);
    for (const m of markerEls.values()) project(m, r.width, r.height, dist);
  };
  renderer.setAnimationLoop(loop);
  void tmp2;

  mark("done");
  return {
    backend, update, flyTo,
    setActive(on) { last = performance.now(); renderer.setAnimationLoop(on ? loop : null); },
    pulse(provId, tone) { const id = provIndex.get(provId); if (id) { pulseUntil.set(id, { t: clockT + 2.5, tone }); paintHighlight(clockT); } },
    dispose() { renderer.setAnimationLoop(null); ro.disconnect(); controls.dispose(); renderer.dispose(); canvas.remove(); overlay.textContent = ""; },
  };
}
