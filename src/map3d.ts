/*
 * 3D-kaart van Italië als diorama: reliëf uit een hoogtekaart, zee, wegen, steden,
 * wolken met schaduw, en de veldtochtroute als vlaggen.
 * Rendert met WebGPU als de browser het kan, anders met WebGL2 (via three/webgpu).
 */
import * as THREE from "three/webgpu";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export interface Terrain { w: number; h: number; bounds: { lon0: number; lon1: number; lat0: number; lat1: number }; data: string }

export type NodeState = "visited" | "current" | "available" | "future";
export interface NodeVis { id: string; lon: number; lat: number; label: string; sub: string; kind: string; state: NodeState }

export interface MapView {
  backend: string;
  update(nodes: NodeVis[], edges: [string, string][]): void;
  focus(lon: number, lat: number): void;
  setTheme(dark: boolean): void;
  dispose(): void;
}

const COS = Math.cos((42 * Math.PI) / 180);
const HSCALE = 0.95;

const PAL = {
  light: { bg: "#FBF8F4", fog: "#F3EEE7", water: "#BFDDF0", plinth: "#EADFCB", plinthSide: "#DCCDB3" },
  dark: { bg: "#24222A", fog: "#2A2731", water: "#5E7E97", plinth: "#3A3542", plinthSide: "#312D38" },
};

const KIND_COLOR: Record<string, string> = {
  debate: "#C4DCEF", battle: "#E9A9A0", event: "#CFC6EA", villa: "#B8D8C8", market: "#F4E6B0", boss: "#E9A9A0",
};

const CITIES: { name: string; lon: number; lat: number; size: number }[] = [
  { name: "Mediolanum", lon: 9.19, lat: 45.46, size: 2 },
  { name: "Ostia", lon: 12.29, lat: 41.75, size: 1 },
  { name: "Capua", lon: 14.25, lat: 41.08, size: 2 },
  { name: "Neapolis", lon: 14.25, lat: 40.85, size: 2 },
  { name: "Ariminum", lon: 12.57, lat: 44.06, size: 1 },
  { name: "Brundisium", lon: 17.94, lat: 40.64, size: 1 },
  { name: "Tarentum", lon: 17.24, lat: 40.47, size: 1 },
  { name: "Ravenna", lon: 12.2, lat: 44.42, size: 1 },
  { name: "Genua", lon: 8.93, lat: 44.41, size: 1 },
  { name: "Aquileia", lon: 13.37, lat: 45.77, size: 1 },
  { name: "Syracusae", lon: 15.29, lat: 37.07, size: 2 },
  { name: "Athenae", lon: 23.72, lat: 37.98, size: 2 },
  { name: "Carthago", lon: 10.32, lat: 36.85, size: 2 },
  { name: "Pharsalus", lon: 22.4, lat: 39.3, size: 1 },
  { name: "Dyrrachium", lon: 19.45, lat: 41.32, size: 1 },
  { name: "Pisae", lon: 10.4, lat: 43.72, size: 1 },
  { name: "Baiae", lon: 14.07, lat: 40.82, size: 1 },
];

const ROADS: [number, number][][] = [
  [[12.48, 41.9], [13.2, 41.5], [14.25, 41.08], [14.78, 41.13], [16.0, 40.9], [17.24, 40.47], [17.94, 40.64]], // Via Appia
  [[12.48, 41.9], [12.6, 42.6], [12.9, 43.3], [12.57, 44.06]], // Via Flaminia
  [[12.57, 44.06], [11.34, 44.49], [10.3, 44.8], [9.69, 45.05], [9.19, 45.46]], // Via Aemilia
  [[12.48, 41.9], [11.8, 42.3], [11.1, 42.9], [10.4, 43.72], [9.7, 44.1], [8.93, 44.41]], // Via Aurelia
  [[19.45, 41.32], [20.4, 41.0], [21.3, 40.7], [22.94, 40.64]], // Via Egnatia
  [[12.29, 41.75], [12.48, 41.9]], // naar Ostia
  [[14.25, 41.08], [14.07, 40.82]], // naar Baiae
];

const REGIONS: { t: string; lon: number; lat: number; sea?: boolean }[] = [
  { t: "Italia", lon: 15.6, lat: 41.4 },
  { t: "Gallia Cisalpina", lon: 10.4, lat: 45.2 },
  { t: "Illyricum", lon: 17.6, lat: 44.0 },
  { t: "Graecia", lon: 21.9, lat: 39.0 },
  { t: "Africa", lon: 9.4, lat: 36.4 },
  { t: "Sicilia", lon: 14.2, lat: 37.5 },
  { t: "Sardinia", lon: 9.0, lat: 40.0 },
  { t: "Corsica", lon: 9.1, lat: 42.4 },
  { t: "Mare Tyrrhenum", lon: 11.6, lat: 39.9, sea: true },
  { t: "Mare Adriaticum", lon: 15.4, lat: 43.1, sea: true },
  { t: "Mare Ionium", lon: 18.8, lat: 38.2, sea: true },
];

let terrainPromise: Promise<Terrain> | null = null;
export function loadTerrain(url = "terrain.json"): Promise<Terrain> {
  terrainPromise ??= fetch(url).then((r) => {
    if (!r.ok) throw new Error(`terrain ${r.status}`);
    return r.json() as Promise<Terrain>;
  });
  return terrainPromise;
}

export async function createMap(
  host: HTMLElement,
  overlay: HTMLElement,
  terrain: Terrain,
  opts: { onPick: (id: string) => void; dark: boolean; reducedMotion: boolean; forceWebGL?: boolean },
): Promise<MapView> {
  const { w: W, h: H, bounds: B } = terrain;
  const raw = Uint8Array.from(atob(terrain.data), (c) => c.charCodeAt(0));
  const lonC = (B.lon0 + B.lon1) / 2;
  const latC = (B.lat0 + B.lat1) / 2;
  const width = (B.lon1 - B.lon0) * COS;
  const depth = B.lat1 - B.lat0;
  const toX = (lon: number) => (lon - lonC) * COS;
  const toZ = (lat: number) => -(lat - latC);

  const heightAtCell = (i: number) => {
    const v = raw[i];
    if (v < 64) return -0.05 - ((64 - v) / 64) * 0.32;
    const h = (v - 64) / 191;
    return 0.015 + Math.pow(h, 1.3) * HSCALE;
  };
  const heights = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) heights[i] = heightAtCell(i);
  const sample = (lon: number, lat: number) => {
    const fx = ((lon - B.lon0) / (B.lon1 - B.lon0)) * (W - 1);
    const fy = ((B.lat1 - lat) / (B.lat1 - B.lat0)) * (H - 1);
    const x0 = Math.max(0, Math.min(W - 2, Math.floor(fx)));
    const y0 = Math.max(0, Math.min(H - 2, Math.floor(fy)));
    const tx = Math.min(1, Math.max(0, fx - x0));
    const ty = Math.min(1, Math.max(0, fy - y0));
    const a = heights[y0 * W + x0], b = heights[y0 * W + x0 + 1], c = heights[(y0 + 1) * W + x0], d = heights[(y0 + 1) * W + x0 + 1];
    return a * (1 - tx) * (1 - ty) + b * tx * (1 - ty) + c * (1 - tx) * ty + d * tx * ty;
  };
  const ground = (lon: number, lat: number) => Math.max(0, sample(lon, lat));

  // ---------- renderer ----------
  const forceWebGL = opts.forceWebGL || /[?&]webgl\b/.test(location.search) || !("gpu" in navigator);
  const renderer = new THREE.WebGPURenderer({ antialias: true, alpha: false, forceWebGL });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  await renderer.init();
  const backend = (renderer.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend ? "WebGPU" : "WebGL2";
  const canvas = renderer.domElement;
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  let pal = opts.dark ? PAL.dark : PAL.light;
  scene.background = new THREE.Color(pal.bg);
  scene.fog = new THREE.Fog(pal.fog, 22, 46);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 3.5;
  controls.maxDistance = 24;
  controls.maxPolarAngle = 1.22;
  controls.minPolarAngle = 0.15;
  controls.screenSpacePanning = false;
  controls.target.set(toX(12.8), 0, toZ(42.0));

  // ---------- licht ----------
  const hemi = new THREE.HemisphereLight("#FFF6EA", "#C9DCCB", 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#FFF0DA", 2.6);
  sun.position.set(-7, 11, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera as THREE.OrthographicCamera;
  sc.left = -width / 2 - 1; sc.right = width / 2 + 1; sc.top = depth / 2 + 1; sc.bottom = -depth / 2 - 1; sc.near = 1; sc.far = 40;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  (sun.shadow as unknown as { intensity: number }).intensity = 0.55;
  scene.add(sun);

  // ---------- reliëf ----------
  const geo = new THREE.PlaneGeometry(width, depth, W - 1, H - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(W * H * 3);
  const cSea0 = new THREE.Color("#D7ECF2"), cSea1 = new THREE.Color("#94B9D6");
  const cSand = new THREE.Color("#F2E3B3"), cLow = new THREE.Color("#BEDDB4"), cMid = new THREE.Color("#A6CC9E");
  const cHill = new THREE.Color("#DCD3A8"), cRock = new THREE.Color("#CFC8D6"), cSnow = new THREE.Color("#FFFFFF");
  const tmp = new THREE.Color();
  const mix = (a: THREE.Color, b: THREE.Color, t: number) => tmp.copy(a).lerp(b, Math.max(0, Math.min(1, t)));
  for (let i = 0; i < W * H; i++) {
    const y = heights[i];
    pos.setY(i, y);
    let c: THREE.Color;
    if (y < 0) c = mix(cSea0, cSea1, (-y - 0.05) / 0.3);
    else if (y < 0.03) c = mix(cSand, cLow, (y - 0.015) / 0.015);
    else if (y < 0.14) c = mix(cLow, cMid, (y - 0.03) / 0.11);
    else if (y < 0.3) c = mix(cMid, cHill, (y - 0.14) / 0.16);
    else if (y < 0.5) c = mix(cHill, cRock, (y - 0.3) / 0.2);
    else c = mix(cRock, cSnow, (y - 0.5) / 0.15);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
  land.receiveShadow = true;
  land.castShadow = true;
  scene.add(land);

  // zee
  const waterMat = new THREE.MeshStandardMaterial({ color: pal.water, transparent: true, opacity: 0.72, roughness: 0.25, metalness: 0.05 });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.004;
  water.receiveShadow = true;
  scene.add(water);

  // diorama-rand: wanden die het reliëf volgen, plus een sokkel
  const baseY = -0.55;
  const skirtMat = new THREE.MeshStandardMaterial({ color: pal.plinthSide, roughness: 1 });
  const waterSideMat = new THREE.MeshStandardMaterial({ color: pal.water, roughness: 0.4, transparent: true, opacity: 0.85 });
  function skirt(cells: number[], from: THREE.Vector3, to: THREE.Vector3) {
    const n = cells.length;
    const p: number[] = [], wp: number[] = [];
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1);
      const x = from.x + (to.x - from.x) * t, z = from.z + (to.z - from.z) * t;
      const y = heights[cells[k]];
      p.push(x, Math.min(y, 0) - 0.002, z, x, baseY, z);
      wp.push(x, 0.004, z, x, Math.min(y, 0.004), z);
    }
    const idx: number[] = [];
    for (let k = 0; k < n - 1; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, skirtMat);
    (m.material as THREE.Material).side = THREE.DoubleSide;
    scene.add(m);
    const gw = new THREE.BufferGeometry();
    gw.setAttribute("position", new THREE.Float32BufferAttribute(wp, 3));
    gw.setIndex(idx);
    gw.computeVertexNormals();
    const mw = new THREE.Mesh(gw, waterSideMat);
    (mw.material as THREE.Material).side = THREE.DoubleSide;
    scene.add(mw);
    // land boven zeeniveau langs de rand
    const lp: number[] = [];
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1);
      const x = from.x + (to.x - from.x) * t, z = from.z + (to.z - from.z) * t;
      const y = heights[cells[k]];
      lp.push(x, Math.max(y, 0), z, x, 0, z);
    }
    const gl = new THREE.BufferGeometry();
    gl.setAttribute("position", new THREE.Float32BufferAttribute(lp, 3));
    gl.setIndex(idx);
    gl.computeVertexNormals();
    const ml = new THREE.Mesh(gl, new THREE.MeshStandardMaterial({ color: "#CDB892", roughness: 1, side: THREE.DoubleSide }));
    scene.add(ml);
  }
  const hw = width / 2, hd = depth / 2;
  skirt([...Array(W).keys()], new THREE.Vector3(-hw, 0, -hd), new THREE.Vector3(hw, 0, -hd));
  skirt([...Array(W).keys()].map((x) => (H - 1) * W + x), new THREE.Vector3(-hw, 0, hd), new THREE.Vector3(hw, 0, hd));
  skirt([...Array(H).keys()].map((y) => y * W), new THREE.Vector3(-hw, 0, -hd), new THREE.Vector3(-hw, 0, hd));
  skirt([...Array(H).keys()].map((y) => y * W + W - 1), new THREE.Vector3(hw, 0, -hd), new THREE.Vector3(hw, 0, hd));
  const plinthMat = new THREE.MeshStandardMaterial({ color: pal.plinth, roughness: 0.9 });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.28, depth + 0.6), plinthMat);
  plinth.position.y = baseY - 0.14;
  plinth.receiveShadow = true;
  scene.add(plinth);

  // ---------- wegen ----------
  const roadMat = new THREE.MeshStandardMaterial({ color: "#E7C99A", roughness: 0.9 });
  for (const road of ROADS) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k < road.length - 1; k++) {
      const [a0, a1] = road[k], [b0, b1] = road[k + 1];
      const steps = Math.max(2, Math.ceil(Math.hypot((b0 - a0) * COS, b1 - a1) / 0.04));
      for (let t = 0; t < steps; t++) {
        const lon = a0 + ((b0 - a0) * t) / steps, lat = a1 + ((b1 - a1) * t) / steps;
        pts.push(new THREE.Vector3(toX(lon), ground(lon, lat) + 0.012, toZ(lat)));
      }
    }
    const last = road[road.length - 1];
    pts.push(new THREE.Vector3(toX(last[0]), ground(last[0], last[1]) + 0.012, toZ(last[1])));
    const p: number[] = [];
    const idx: number[] = [];
    const wr = 0.022;
    for (let k = 0; k < pts.length; k++) {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
      const nx = (-dz / l) * wr, nz = (dx / l) * wr;
      p.push(pts[k].x + nx, pts[k].y, pts[k].z + nz, pts[k].x - nx, pts[k].y, pts[k].z - nz);
      if (k < pts.length - 1) { const i = k * 2; idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, roadMat);
    m.receiveShadow = true;
    scene.add(m);
  }

  // ---------- steden ----------
  const wallMat = new THREE.MeshStandardMaterial({ color: "#FFFDF8", roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ color: "#E9A08F", roughness: 0.8 });
  const houseGeo = new THREE.BoxGeometry(0.045, 0.035, 0.045);
  const roofGeo = new THREE.ConeGeometry(0.04, 0.025, 4);
  roofGeo.rotateY(Math.PI / 4);
  function town(lon: number, lat: number, n: number, spread: number, seed: number) {
    const g = new THREE.Group();
    for (let k = 0; k < n; k++) {
      const a = seed * 7.1 + k * 2.399, r = spread * Math.sqrt((k + 0.5) / n);
      const lo = lon + (Math.cos(a) * r) / COS, la = lat + Math.sin(a) * r;
      const y = ground(lo, la);
      const s = 0.8 + ((k * 37 + seed) % 5) * 0.08;
      const h = new THREE.Mesh(houseGeo, wallMat);
      h.position.set(toX(lo), y + 0.0175 * s, toZ(la));
      h.scale.setScalar(s);
      h.castShadow = true;
      const r2 = new THREE.Mesh(roofGeo, roofMat);
      r2.position.set(toX(lo), y + 0.035 * s + 0.012 * s, toZ(la));
      r2.scale.setScalar(s);
      r2.castShadow = true;
      g.add(h, r2);
    }
    scene.add(g);
  }
  CITIES.forEach((c, i) => town(c.lon, c.lat, c.size === 2 ? 7 : 4, c.size === 2 ? 0.07 : 0.045, i + 1));

  // Rome: tempel, Colosseum-achtige ring en een wirwar van huizen
  const rome = new THREE.Group();
  const rx = toX(12.48), rz = toZ(41.9), ry = ground(12.48, 41.9);
  const marble = new THREE.MeshStandardMaterial({ color: "#FFFFFF", roughness: 0.6 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.14), marble);
  base.position.set(0, 0.015, 0);
  rome.add(base);
  const colGeo = new THREE.CylinderGeometry(0.008, 0.009, 0.11, 10);
  for (let k = 0; k < 6; k++) for (const zz of [-0.05, 0.05]) {
    const col = new THREE.Mesh(colGeo, marble);
    col.position.set(-0.085 + k * 0.034, 0.085, zz);
    col.castShadow = true;
    rome.add(col);
  }
  const ent = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.14), marble);
  ent.position.y = 0.15;
  rome.add(ent);
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.075, 0); roofShape.lineTo(0.075, 0); roofShape.lineTo(0, 0.05); roofShape.closePath();
  const roofG = new THREE.ExtrudeGeometry(roofShape, { depth: 0.23, bevelEnabled: false });
  roofG.rotateY(Math.PI / 2);
  roofG.translate(-0.115, 0.16, 0);
  const temRoof = new THREE.Mesh(roofG, roofMat);
  temRoof.castShadow = true;
  rome.add(temRoof);
  const arena = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 8, 28), marble);
  arena.rotation.x = Math.PI / 2;
  arena.position.set(0.2, 0.025, 0.12);
  arena.castShadow = true;
  rome.add(arena);
  rome.position.set(rx, ry, rz);
  rome.scale.setScalar(1.25);
  scene.add(rome);
  town(12.48, 41.9, 14, 0.16, 99);

  // ---------- wolken ----------
  const cloudMat = new THREE.MeshStandardMaterial({ color: "#FFFFFF", emissive: "#FFFFFF", emissiveIntensity: 0.35, roughness: 1, transparent: true, opacity: 0.9 });
  const puff = new THREE.IcosahedronGeometry(1, 2);
  const clouds: { g: THREE.Group; speed: number }[] = [];
  for (let k = 0; k < 6; k++) {
    const g = new THREE.Group();
    const n = 4 + (k % 3);
    for (let j = 0; j < n; j++) {
      const m = new THREE.Mesh(puff, cloudMat);
      const r = 0.11 + ((j * 13 + k * 7) % 5) * 0.025;
      m.scale.set(r * 1.3, r * 0.8, r);
      m.position.set((j - n / 2) * 0.12, ((j * 5) % 3) * 0.03, ((j * 3) % 4) * 0.05 - 0.08);
      m.castShadow = true;
      g.add(m);
    }
    g.position.set(-hw + ((k * 0.37) % 1) * width, 2.2 + (k % 3) * 0.3, -hd + ((k * 0.61 + 0.2) % 1) * depth);
    scene.add(g);
    clouds.push({ g, speed: 0.05 + (k % 4) * 0.02 });
  }

  let fly: { from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; t0: number; dur: number } | null = null;
  // ---------- vlaggen voor de route ----------
  const pinGroup = new THREE.Group();
  scene.add(pinGroup);
  const poleGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.42, 8);
  const flagGeo = new THREE.BoxGeometry(0.16, 0.1, 0.008);
  flagGeo.translate(0.08, 0, 0);
  const ringGeo = new THREE.TorusGeometry(0.11, 0.014, 8, 36);
  ringGeo.rotateX(Math.PI / 2);
  const poleMat = new THREE.MeshStandardMaterial({ color: "#8A8594", roughness: 0.6 });
  const pins = new Map<string, { g: THREE.Group; ring: THREE.Mesh; flag: THREE.Mesh; top: THREE.Vector3; state: NodeState; base: number }>();
  const edgeGroup = new THREE.Group();
  scene.add(edgeGroup);
  const edgeMat = new THREE.MeshStandardMaterial({ color: "#3D3A44", roughness: 0.7 });
  const edgeMatDim = new THREE.MeshStandardMaterial({ color: "#8A8594", roughness: 0.7, transparent: true, opacity: 0.55 });
  const dotGeo = new THREE.SphereGeometry(0.018, 8, 6);
  const dots: { m: THREE.Mesh; a: THREE.Vector3; b: THREE.Vector3; t: number; lift: number; live: boolean }[] = [];

  // ---------- labels (HTML) ----------
  overlay.textContent = "";
  const regionEls = REGIONS.map((r) => {
    const el = document.createElement("span");
    el.className = r.sea ? "map-region map-sea" : "map-region";
    el.textContent = r.t;
    overlay.appendChild(el);
    return { el, v: new THREE.Vector3(toX(r.lon), r.sea ? 0.02 : ground(r.lon, r.lat) + 0.05, toZ(r.lat)) };
  });
  const labelEls = new Map<string, HTMLButtonElement>();

  function update(nodes: NodeVis[], edges: [string, string][]) {
    // vlaggen
    for (const p of pins.values()) pinGroup.remove(p.g);
    pins.clear();
    for (const el of labelEls.values()) el.remove();
    labelEls.clear();
    for (const n of nodes) {
      const g = new THREE.Group();
      const y = ground(n.lon, n.lat);
      g.position.set(toX(n.lon), y, toZ(n.lat));
      const dim = n.state === "visited" || n.state === "future";
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 0.21;
      pole.castShadow = true;
      const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({
        color: n.state === "visited" ? "#D9D4DE" : KIND_COLOR[n.kind] ?? "#FFFFFF", roughness: 0.6,
        transparent: n.state === "future", opacity: n.state === "future" ? 0.65 : 1,
      }));
      flag.position.set(0.01, 0.37, 0);
      flag.castShadow = true;
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshStandardMaterial({
        color: n.state === "current" ? "#F4E6B0" : n.state === "available" ? "#FFFFFF" : "#CFC8D6",
        emissive: n.state === "available" ? "#FFF3C4" : "#000000", emissiveIntensity: n.state === "available" ? 0.6 : 0,
        roughness: 0.5,
      }));
      ring.position.y = 0.01;
      ring.visible = !dim || n.state === "visited";
      if (n.state === "visited") ring.scale.setScalar(0.6);
      g.add(pole, flag, ring);
      if (dim) g.scale.setScalar(0.75);
      pinGroup.add(g);
      pins.set(n.id, { g, ring, flag, top: new THREE.Vector3(toX(n.lon), y + 0.5, toZ(n.lat)), state: n.state, base: y });

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `map-pin map-pin-${n.state}`;
      btn.dataset.node = n.id;
      const strong = document.createElement("strong");
      strong.textContent = n.label;
      const small = document.createElement("small");
      small.textContent = n.sub;
      btn.append(strong, small);
      btn.disabled = n.state !== "available";
      btn.setAttribute("aria-label", `${n.label}, ${n.sub}${n.state === "available" ? ", kies deze route" : ""}`);
      btn.addEventListener("click", () => n.state === "available" && opts.onPick(n.id));
      overlay.appendChild(btn);
      labelEls.set(n.id, btn);
    }
    // paden: bolletjes in een boog tussen knopen
    edgeGroup.clear();
    dots.length = 0;
    const byId = new Map(nodes.map((n) => [n.id, n]));
    for (const [a, b] of edges) {
      const na = byId.get(a), nb = byId.get(b);
      if (!na || !nb) continue;
      const live = (na.state === "current" && nb.state === "available") || (na.state === "visited" && (nb.state === "visited" || nb.state === "current"));
      const ahead = na.state === "available";
      if (!live && !ahead) continue;
      const A = new THREE.Vector3(toX(na.lon), ground(na.lon, na.lat) + 0.05, toZ(na.lat));
      const Bv = new THREE.Vector3(toX(nb.lon), ground(nb.lon, nb.lat) + 0.05, toZ(nb.lat));
      const dist = A.distanceTo(Bv);
      const count = Math.max(4, Math.round(dist / 0.16));
      for (let k = 1; k < count; k++) {
        const m = new THREE.Mesh(dotGeo, live ? edgeMat : edgeMatDim);
        m.castShadow = live;
        edgeGroup.add(m);
        dots.push({ m, a: A, b: Bv, t: k / count, lift: Math.min(1.2, 0.25 + dist * 0.12), live });
      }
    }
    placeDots(0);
    // camera: kader de huidige plek en de bestemmingen die je kunt kiezen
    const focusPts = nodes.filter((n) => n.state === "current" || n.state === "available");
    if (focusPts.length) fit(focusPts.map((n) => new THREE.Vector3(toX(n.lon), ground(n.lon, n.lat), toZ(n.lat))));
  }

  function fit(pts: THREE.Vector3[]) {
    const c = new THREE.Vector3();
    pts.forEach((p) => c.add(p));
    c.divideScalar(pts.length);
    c.y = 0;
    let spread = 0;
    for (const p of pts) spread = Math.max(spread, Math.hypot(p.x - c.x, p.z - c.z));
    const aspect = Math.max(0.5, camera.aspect || 1.4);
    const dist = Math.max(5.5, Math.min(20, (3.2 + spread * 2.6) / Math.min(1, aspect)));
    const to = c.clone().add(new THREE.Vector3(0.05, 0.64, 0.77).normalize().multiplyScalar(dist));
    if (opts.reducedMotion) { controls.target.copy(c); camera.position.copy(to); return; }
    fly = { from: camera.position.clone(), to, tFrom: controls.target.clone(), tTo: c, t0: performance.now(), dur: 1800 };
  }

  function placeDots(time: number) {
    for (const d of dots) {
      const t = d.live && !opts.reducedMotion ? (d.t + time * 0.08) % 1 : d.t;
      d.m.position.lerpVectors(d.a, d.b, t);
      d.m.position.y += Math.sin(Math.PI * t) * d.lift;
    }
  }

  // ---------- camera-vlucht ----------
  function focus(lon: number, lat: number) {
    const tTo = new THREE.Vector3(toX(lon), 0, toZ(lat));
    const offset = new THREE.Vector3(0.6, 6.2, 7.6);
    const to = tTo.clone().add(offset);
    if (opts.reducedMotion) {
      controls.target.copy(tTo);
      camera.position.copy(to);
      return;
    }
    fly = { from: camera.position.clone(), to, tFrom: controls.target.clone(), tTo, t0: performance.now(), dur: 1800 };
  }
  camera.position.set(toX(13.5), 22, toZ(40.5));
  camera.lookAt(controls.target);

  // ---------- grootte ----------
  const ro = new ResizeObserver(() => {
    const r = host.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
  });
  ro.observe(host);

  // ---------- lus ----------
  const v = new THREE.Vector3();
  const start = performance.now();
  function project(p: THREE.Vector3, el: HTMLElement, minDist = 0) {
    v.copy(p).project(camera);
    const r = overlay.getBoundingClientRect();
    const inView = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
    const d = camera.position.distanceTo(p);
    el.style.visibility = inView && d > minDist ? "visible" : "hidden";
    el.style.transform = `translate(-50%, -100%) translate(${((v.x + 1) / 2) * r.width}px, ${((1 - v.y) / 2) * r.height}px)`;
  }
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    const time = (now - start) / 1000;
    if (fly) {
      const t = Math.min(1, (now - fly.t0) / fly.dur);
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      camera.position.lerpVectors(fly.from, fly.to, e);
      controls.target.lerpVectors(fly.tFrom, fly.tTo, e);
      if (t >= 1) fly = null;
    }
    // houd het doel boven de kaart
    controls.target.x = Math.max(-hw, Math.min(hw, controls.target.x));
    controls.target.z = Math.max(-hd, Math.min(hd, controls.target.z));
    controls.update();
    if (!opts.reducedMotion) {
      for (const c of clouds) {
        c.g.position.x += c.speed * 0.016;
        if (c.g.position.x > hw + 1) c.g.position.x = -hw - 1;
      }
      for (const p of pins.values()) {
        if (p.state === "available") {
          p.g.position.y = p.base + 0.03 + Math.sin(time * 2.4) * 0.03;
          p.ring.scale.setScalar(1 + 0.18 * Math.sin(time * 3));
        }
        p.flag.rotation.y = Math.sin(time * 1.7 + p.base * 10) * 0.25;
      }
      placeDots(time);
    }
    renderer.render(scene, camera);
    for (const r of regionEls) project(r.v, r.el, 2.5);
    for (const [id, el] of labelEls) { const p = pins.get(id); if (p) project(p.top, el); }
  });

  function setTheme(dark: boolean) {
    pal = dark ? PAL.dark : PAL.light;
    (scene.background as THREE.Color).set(pal.bg);
    (scene.fog as THREE.Fog).color.set(pal.fog);
    waterMat.color.set(pal.water);
    waterSideMat.color.set(pal.water);
    plinthMat.color.set(pal.plinth);
    skirtMat.color.set(pal.plinthSide);
  }

  return {
    backend,
    update,
    focus,
    setTheme,
    dispose() {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      canvas.remove();
      overlay.textContent = "";
    },
  };
}
