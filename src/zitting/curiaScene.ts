// De Curia in 3D: senatoren in toga op getrapte banken die reageren op wat er in de zitting gebeurt.
// Rechthoekige zaal zoals de Curia Julia: banken in drie treden langs de lange wanden, tegenover elkaar,
// met de verhoging voor de consuls aan het eind en een vloer van opus sectile.
import * as THREE from "three/webgpu";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { FoeStep, State, Venue } from "./logic";
import { createRenderer, buildWorld, type ForumRenderer } from "../forumBridge";

export type CuriaHandle = {
  backend: string;
  update(s: State, pickable: boolean, narrated?: boolean): void;
  /** Eén zet van de tegenstander naspelen (null = hij staat op; outro = klaar, eventueel stemmen). */
  foeBeat(step: FoeStep | null, outro: boolean): void;
  setSound(on: boolean): void;
  dispose(): void;
};

type Fig = {
  block: number; home: THREE.Vector3; yaw: number; skin: THREE.Color; toga: THREE.Color;
  stand: number; standT: number; cheer: number; clap: number; shake: number; attn: number;
  phase: number; walk: THREE.Vector3 | null; pos: THREE.Vector3; delay: number;
};
type Block = { id: string; name: string; side: number; z: number; figs: number[]; cushions: THREE.Mesh[]; label: HTMLButtonElement; lean: number; top: THREE.Vector3 };

const HALL_W = 15, HALL_L = 26, WALL_H = 8, FS = 1.22;
const FORUM_Z = -16; // verschuiving van het Forum onder de zitting (m)
const TIER_X = [4.3, 5.5, 6.7], TIER_Y = [0.35, 0.8, 1.25];
const C = {
  toga: 0xf7f3ea, marble: 0xf1ece4, wall: 0xf3e8d8, stucco: 0xe6d6c0, floorA: "#efe7da", floorB: "#c9a9a6", floorC: "#b9cbb8", floorD: "#8f7f8f",
  purple: 0x6b3e7a, bronze: 0x9c7a4c, coral: new THREE.Color("#E9A9A0"), sage: new THREE.Color("#9CCBB3"), stone: new THREE.Color("#E4E0E8"),
};

/** Het uiterlijk per plek: kleuren, licht, vloer en wat er aan de wanden en op de vloer staat. */
type Theme = { bg: string; hemi: [number, number, number]; sun: [number, number]; wall: number; stucco: number; tier: number; floor: "opus" | "planks" | "cobble" | "tiles"; floorCol: [string, string]; walls: boolean; windows: boolean; statue: boolean };
const THEMES: Record<string, Theme> = {
  curia: { bg: "#E9DFD0", hemi: [0xfff8ee, 0xb8a89a, 1.7], sun: [0xfff0dc, 2.2], wall: C.wall, stucco: C.stucco, tier: C.marble, floor: "opus", floorCol: ["#efe7da", "#c9a9a6"], walls: true, windows: true, statue: true },
  raadhuis: { bg: "#EADFCB", hemi: [0xfff3e0, 0xc2ad8c, 2.0], sun: [0xffeccc, 2.2], wall: 0xf0dcb8, stucco: 0xd9b98a, tier: 0xd2aa78, floor: "planks", floorCol: ["#d8bb8e", "#c6a574"], walls: true, windows: true, statue: false },
  basilica: { bg: "#EDE6DA", hemi: [0xfff8ee, 0xc2b4a4, 1.8], sun: [0xfff3df, 2.3], wall: 0xf1e6d2, stucco: 0xd9c4a0, tier: 0xe8dccb, floor: "tiles", floorCol: ["#efe5d3", "#b9a587"], walls: true, windows: true, statue: false },
  villa: { bg: "#EFDCC4", hemi: [0xfff0d8, 0xc79a78, 1.8], sun: [0xffe1b8, 2.4], wall: 0xc4573f, stucco: 0xf1dfb9, tier: 0xe8d6b2, floor: "tiles", floorCol: ["#e7d3ad", "#8f6b4a"], walls: true, windows: false, statue: false },
  herberg: { bg: "#7A5A44", hemi: [0xffeacb, 0xb8936a, 2.6], sun: [0xffd09a, 1.9], wall: 0xb88a5c, stucco: 0x8a6240, tier: 0xcaa066, floor: "planks", floorCol: ["#c09868", "#a98048"], walls: true, windows: false, statue: false },
  markt: { bg: "#CFE3EE", hemi: [0xf4f8ff, 0xd8c7a6, 1.9], sun: [0xfff6df, 2.6], wall: 0xe9dcc4, stucco: 0xd3b88a, tier: 0xd6c4a2, floor: "cobble", floorCol: ["#cdbb96", "#a99575"], walls: false, windows: false, statue: false },
  tent: { bg: "#CFC8B8", hemi: [0xfff3e2, 0xb09c80, 1.9], sun: [0xffeccc, 2.0], wall: 0xc9715a, stucco: 0xa4503c, tier: 0xb99a6a, floor: "planks", floorCol: ["#b39a70", "#9c845c"], walls: true, windows: false, statue: false },
};

function floorTexture(kind: Theme["floor"] = "opus", col: [string, string] = ["#efe7da", "#c9a9a6"]): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const g = c.getContext("2d")!;
  if (kind !== "opus") {
    g.fillStyle = col[0]; g.fillRect(0, 0, 512, 512);
    if (kind === "planks") for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? col[0] : col[1]; g.fillRect(0, i * 64, 512, 62); g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(0, i * 64 + 62, 512, 2); for (let k = 0; k < 3; k++) g.fillRect(((i * 97 + k * 170) % 512), i * 64, 2, 62); }
    else if (kind === "cobble") for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { g.fillStyle = (i * 7 + j * 13) % 3 ? col[0] : col[1]; g.fillRect(i * 32 + 1, j * 32 + 1, 30, 30); }
    else for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? col[1] : col[0]; g.fillRect(i * 64, j * 64, 64, 64); g.strokeStyle = "rgba(60,40,30,.25)"; g.strokeRect(i * 64, j * 64, 64, 64); }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(HALL_W / 5, HALL_L / 5);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  const n = 4, sz = 512 / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = i * sz, y = j * sz;
    g.fillStyle = C.floorA; g.fillRect(x, y, sz, sz);
    g.fillStyle = (i + j) % 2 ? C.floorB : C.floorC;
    g.fillRect(x + 10, y + 10, sz - 20, sz - 20);
    g.fillStyle = C.floorA;
    g.beginPath(); g.arc(x + sz / 2, y + sz / 2, sz * 0.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = (i + j) % 2 ? C.floorC : C.floorD;
    g.beginPath(); g.arc(x + sz / 2, y + sz / 2, sz * 0.18, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(90,70,60,.25)"; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, sz - 2, sz - 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(HALL_W / 5, HALL_L / 5);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

class Crowd {
  ctx: AudioContext | null = null; gain: GainNode | null = null; buf: AudioBuffer | null = null; on = false;
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const ctx = new AudioContext(); this.ctx = ctx;
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    this.buf = buf;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 450; bp.Q.value = 0.7;
    const g = ctx.createGain(); g.gain.value = 0.04;
    src.connect(bp).connect(g).connect(ctx.destination); src.start();
    this.gain = g;
  }
  stop() { this.ctx?.suspend(); }
  murmur(level: number, secs = 1.6) {
    if (!this.on || !this.ctx || !this.gain) return;
    const t = this.ctx.currentTime, g = this.gain.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0.04 + 0.22 * level, t + 0.25); g.linearRampToValueAtTime(0.04, t + secs);
  }
  applause(n: number, secs = 1.6) {
    if (!this.on || !this.ctx) return;
    const ctx = this.ctx;
    const white = ctx.createBuffer(1, 2048, ctx.sampleRate), d = white.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 180);
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1200; hp.connect(ctx.destination);
    const claps = Math.min(140, n * 12);
    for (let i = 0; i < claps; i++) {
      const s = ctx.createBufferSource(); s.buffer = white; s.playbackRate.value = 0.7 + Math.random() * 0.6;
      const g = ctx.createGain(); g.gain.value = 0.05 + Math.random() * 0.08;
      s.connect(g).connect(hp);
      s.start(ctx.currentTime + Math.random() * secs * (0.5 + 0.5 * Math.random()));
    }
  }
}

export async function createCuria(host: HTMLElement, overlay: HTMLElement, opts: {
  onPick: (id: string) => void; reducedMotion: boolean; forceWebGL?: boolean; venue?: Venue;
}): Promise<CuriaHandle> {
  const qv = /[?&]venue=(\w+)/.exec(location.search); if (qv) opts = { ...opts, venue: qv[1] as Venue };  // om een plek te bekijken (testen)
  const forum = opts.venue === "forum";
  const tierX = forum ? [4.2, 5.1, 6.0] : TIER_X, tierY = forum ? [0, 0, 0] : TIER_Y;
  const forceWebGL = opts.forceWebGL || /[?&]webgl\b/.test(location.search) || !("gpu" in navigator);
  let renderer: THREE.WebGPURenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera;
  // Op het Forum gebruiken we de echte Forum-wereld en -renderer (lucht, zon, schaduw) uit forum/src.
  let FR: ForumRenderer | null = null;
  let forumWorld: ReturnType<typeof buildWorld> | null = null;
  if (forum) {
    const canvas = document.createElement("canvas");
    host.appendChild(canvas);
    const small = Math.min(innerWidth, innerHeight) < 700 || matchMedia("(pointer: coarse)").matches;
    FR = await createRenderer(canvas, { forceWebGL, quality: small ? "low" : "high" });
    ({ renderer, scene, camera } = FR);
    camera.fov = 36; camera.near = 0.2; camera.updateProjectionMatrix();
  } else {
    renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.NeutralToneMapping;
    await renderer.init();
    host.appendChild(renderer.domElement);
    scene = new THREE.Scene();
    scene.background = new THREE.Color("#E9DFD0");
    camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);
  }
  const backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? "WebGPU" : "WebGL2";
  renderer.domElement.style.display = "block";
  renderer.domElement.style.width = "100%"; renderer.domElement.style.height = "100%";
  renderer.domElement.setAttribute("aria-hidden", "true");
  // Op het Forum iets lager, zodat de Rostra en het Capitool achter de zitting te zien zijn
  if (forum) camera.position.set(0, 10, 21); else camera.position.set(0, 16, 19);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, forum ? 2.2 : 1, -1.5);
  controls.enableDamping = true; controls.enablePan = false;
  controls.minDistance = 10; controls.maxDistance = 32;
  controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.3;
  controls.minAzimuthAngle = -0.9; controls.maxAzimuthAngle = 0.9;
  controls.update();
  const camHome = controls.target.clone();

  // Licht: daglicht door de hoge ramen (op het Forum zorgt de Forum-renderer voor zon en lucht)
  const T = THEMES[opts.venue ?? "curia"] ?? THEMES.curia;
  let hemiL: THREE.HemisphereLight | null = null, sunL: THREE.DirectionalLight | null = null;
  const dusk = new THREE.Color(0xff9a5c), sunBase = new THREE.Color(T.sun[0]);
  if (!forum) {
    scene.background = new THREE.Color(T.bg);
    hemiL = new THREE.HemisphereLight(T.hemi[0], T.hemi[1], T.hemi[2]); scene.add(hemiL);
    const sun = new THREE.DirectionalLight(T.sun[0], T.sun[1]); sunL = sun;
    sun.position.set(-9, 18, 6); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 50 });
    sun.shadow.bias = -0.0008; sun.shadow.intensity = 0.6;
    scene.add(sun);
  }

  const mat = (color: number | string | THREE.Color, rough = 0.85, extra: Partial<THREE.MeshStandardNodeMaterialParameters> = {}) =>
    new THREE.MeshStandardNodeMaterial({ color, roughness: rough, metalness: 0, ...extra });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, shadow = true) => {
    const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z);
    mesh.castShadow = shadow; mesh.receiveShadow = true; scene.add(mesh); return mesh;
  };

  const marble = mat(C.marble, 0.55), bronze = mat(C.bronze, 0.4, { metalness: 0.6 }), gold = mat(0xd9b36a, 0.35, { metalness: 0.8 });
  const benchLen = 17.5;
  if (!forum) {
    // Vloer
    const floor = add(new THREE.PlaneGeometry(HALL_W, HALL_L), mat(0xffffff, 0.6, { map: floorTexture(T.floor, T.floorCol) }), 0, 0, 0, false);
    floor.rotation.x = -Math.PI / 2;
    const wallM = mat(T.wall, 0.95), stucco = mat(T.stucco, 0.95), tierM = mat(T.tier, 0.6);
    // Wanden (de voorwand blijft open zodat je naar binnen kijkt)
    if (T.walls) {
      add(new THREE.BoxGeometry(0.6, WALL_H, HALL_L), wallM, -HALL_W / 2 - 0.3, WALL_H / 2, 0);
      add(new THREE.BoxGeometry(0.6, WALL_H, HALL_L), wallM, HALL_W / 2 + 0.3, WALL_H / 2, 0);
      add(new THREE.BoxGeometry(HALL_W + 1.2, WALL_H, 0.6), wallM, 0, WALL_H / 2, -HALL_L / 2 - 0.3);
    }
    // Pilasters en ramen
    const pil = new THREE.BoxGeometry(0.35, WALL_H - 1, 0.5), win = new THREE.PlaneGeometry(1.4, 2.6);
    const winM = new THREE.MeshBasicNodeMaterial({ color: 0xfff6df });
    if (T.walls) for (const side of [-1, 1]) {
      for (let k = -3; k <= 3; k++) add(pil, stucco, side * (HALL_W / 2 - 0.05), (WALL_H - 1) / 2, k * 3.6, false);
      if (T.windows) for (let k = -2; k <= 2; k++) {
        const w = new THREE.Mesh(win, winM); w.position.set(side * (HALL_W / 2 - 0.01), WALL_H - 2.6, k * 3.6 + 1.8);
        w.rotation.y = -side * Math.PI / 2; scene.add(w);
      }
    }
    // Kroonlijst
    if (T.walls) {
      add(new THREE.BoxGeometry(0.9, 0.4, HALL_L), stucco, -HALL_W / 2 + 0.1, WALL_H - 0.6, 0, false);
      add(new THREE.BoxGeometry(0.9, 0.4, HALL_L), stucco, HALL_W / 2 - 0.1, WALL_H - 0.6, 0, false);
    }
    // Treden voor de banken
    for (const side of [-1, 1]) TIER_X.forEach((x, i) => {
      add(new THREE.BoxGeometry(1.15, TIER_Y[i], benchLen), tierM, side * x, TIER_Y[i] / 2, -0.2);
    });
    // Verhoging met curulische stoelen en het beeld van Victoria
    add(new THREE.BoxGeometry(6.5, 0.6, 3.2), marble, 0, 0.3, -HALL_L / 2 + 1.8);
    for (const x of [-1.2, 1.2]) {
      add(new THREE.BoxGeometry(0.9, 0.12, 0.7), bronze, x, 1.05, -HALL_L / 2 + 1.6);
      for (const dz of [-0.3, 0.3]) { const leg = add(new THREE.TorusGeometry(0.28, 0.035, 6, 16, Math.PI), bronze, x, 0.62, -HALL_L / 2 + 1.6 + dz); leg.rotation.y = Math.PI / 2; leg.rotation.z = Math.PI; }
    }
    if (T.statue) {
    add(new THREE.CylinderGeometry(0.45, 0.55, 1.8, 16), marble, 0, 1.5, -HALL_L / 2 + 0.5);
    add(new THREE.ConeGeometry(0.35, 1.3, 12), gold, 0, 3.05, -HALL_L / 2 + 0.5);
    add(new THREE.SphereGeometry(0.17, 12, 10), gold, 0, 3.85, -HALL_L / 2 + 0.5);
    for (const side of [-1, 1]) { const w = add(new THREE.ConeGeometry(0.22, 1.1, 4), gold, side * 0.4, 3.5, -HALL_L / 2 + 0.6); w.rotation.z = side * -0.9; }
    }
    addProps();
    // Deuren aan de voorkant (alleen de drempel)
    add(new THREE.BoxGeometry(4, 0.08, 0.8), bronze, 0, 0.04, HALL_L / 2 - 0.4, false);
  } else buildForum();

  /** Decor per plek: vaten en lantaarns in de herberg, kramen op het plein, zuilen in de basilica en de villa, een kaartentafel in de tent. */
  function addProps() {
    const v = opts.venue ?? "curia";
    const wood = mat(0x7a5535, 0.8), dark = mat(0x4a3224, 0.85), clay = mat(0xb5683f, 0.7), cloth = (c: number) => mat(c, 0.9);
    const glow = new THREE.MeshBasicNodeMaterial({ color: 0xffc678 });
    const barrel = (x: number, z: number) => { add(new THREE.CylinderGeometry(0.55, 0.6, 1.1, 14), wood, x, 0.55, z); add(new THREE.TorusGeometry(0.57, 0.04, 6, 16), dark, x, 0.3, z).rotation.x = Math.PI / 2; add(new THREE.TorusGeometry(0.57, 0.04, 6, 16), dark, x, 0.8, z).rotation.x = Math.PI / 2; };
    const amphora = (x: number, z: number, h = 1, y = 0) => { add(new THREE.SphereGeometry(0.3 * h, 12, 10), clay, x, 0.45 * h + y, z); add(new THREE.CylinderGeometry(0.12 * h, 0.2 * h, 0.5 * h, 10), clay, x, 0.9 * h + y, z); };
    const column = (x: number, z: number, h = WALL_H - 1.4) => { add(new THREE.CylinderGeometry(0.36, 0.42, h, 16), marble, x, h / 2, z); add(new THREE.BoxGeometry(1.0, 0.3, 1.0), marble, x, h + 0.15, z); add(new THREE.BoxGeometry(1.0, 0.3, 1.0), marble, x, 0.15, z); };
    const stall = (x: number, z: number, c: number, face: number) => {
      add(new THREE.BoxGeometry(2.6, 0.9, 1.3), wood, x, 0.45, z);
      const roof = add(new THREE.BoxGeometry(3.0, 0.12, 1.9), cloth(c), x, 2.5, z + face * 0.25); roof.rotation.x = face * 0.18;
      for (const dx of [-1.35, 1.35]) add(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 6), dark, x + dx, 1.25, z + face * 0.8);
      for (let k = 0; k < 3; k++) add(new THREE.SphereGeometry(0.22, 10, 8), cloth([0xd4503c, 0xe0a63a, 0x7fae5a][k]), x - 0.8 + k * 0.8, 1.05, z);
    };
    const lantern = (x: number, y: number, z: number) => { add(new THREE.SphereGeometry(0.2, 10, 8), glow, x, y, z, false); add(new THREE.CylinderGeometry(0.01, 0.01, 1.4, 4), dark, x, y + 0.8, z, false); };
    if (v === "herberg") {
      for (const x of [-HALL_W / 2 + 1, HALL_W / 2 - 1]) for (const z of [-8, -6.6, 2, 5, 8.6]) barrel(x, z);
      barrel(-1.6, -HALL_L / 2 + 0.9); barrel(1.6, -HALL_L / 2 + 0.9);
      add(new THREE.BoxGeometry(6.5, 1.1, 1.0), wood, 0, 0.55, -HALL_L / 2 + 1.4);
      for (const x of [-2.4, -1.2, 0, 1.2, 2.4]) amphora(x, -HALL_L / 2 + 1.4, 0.8, 1.1);
      add(new THREE.BoxGeometry(2.2, 0.12, 1.1), wood, 0, 0.75, 6.2); for (const dx of [-0.9, 0.9]) add(new THREE.BoxGeometry(0.12, 0.75, 0.9), dark, dx, 0.37, 6.2);
      for (const x of [-4.6, 0, 4.6]) for (const z of [-7, -1, 5]) lantern(x, 4.2, z);
      for (const z of [-4, 1, 6]) { const l = new THREE.PointLight(0xffa850, 14, 12); l.position.set(0, 3.6, z); scene.add(l); }
    } else if (v === "markt") {
      stall(-HALL_W / 2 + 0.2, -7, 0xc4573f, 1); stall(-HALL_W / 2 + 0.2, 0, 0x3f7fa8, 1); stall(HALL_W / 2 - 0.2, -4, 0xe0a63a, 1); stall(HALL_W / 2 - 0.2, 4, 0x7fae5a, 1);
      for (const [x, z] of [[-6.4, 6], [-5.6, 7], [6.2, 8], [5.4, -9]]) amphora(x, z);
      add(new THREE.CylinderGeometry(0.9, 1.0, 0.9, 16), marble, 0, 0.45, 9); add(new THREE.CylinderGeometry(0.75, 0.75, 0.05, 16), new THREE.MeshStandardNodeMaterial({ color: "#6fb0c8", roughness: 0.1 }), 0, 0.85, 9);
    } else if (v === "villa") {
      for (const side of [-1, 1]) for (let k = -3; k <= 3; k++) column(side * (HALL_W / 2 - 1.4), k * 3.6, 5.2);
      add(new THREE.BoxGeometry(5, 0.04, 7), new THREE.MeshStandardNodeMaterial({ color: "#6fb0c8", roughness: 0.1 }), 0, 0.02, 3);
      for (const x of [-2.9, 2.9]) amphora(x, 3, 1.3);
      for (const z of [-9.5, -5.5]) for (const x of [-5.4, 5.4]) { add(new THREE.CylinderGeometry(0.3, 0.38, 0.5, 10), clay, x, 0.25, z); add(new THREE.SphereGeometry(0.45, 10, 8), mat(0x6f9a58, 0.9), x, 0.8, z); }
    } else if (v === "basilica") {
      for (const side of [-1, 1]) for (let k = -3; k <= 3; k++) column(side * (HALL_W / 2 - 1.1), k * 3.6);
      add(new THREE.BoxGeometry(7.5, 0.35, 3.6), marble, 0, 0.17, -HALL_L / 2 + 2); add(new THREE.BoxGeometry(5.5, 0.35, 2.6), marble, 0, 0.5, -HALL_L / 2 + 1.7);
      add(new THREE.BoxGeometry(1.1, 0.9, 0.8), mat(0x7a5535, 0.7), 0, 1.1, -HALL_L / 2 + 1.6);
    } else if (v === "tent") {
      add(new THREE.BoxGeometry(3.4, 0.9, 1.8), wood, 0, 0.45, -HALL_L / 2 + 1.8); add(new THREE.BoxGeometry(3.0, 0.03, 1.5), mat(0xe9dfc3, 0.9), 0, 0.92, -HALL_L / 2 + 1.8);
      for (const x of [-4.6, 4.6]) for (const z of [-6, 0, 6]) { add(new THREE.CylinderGeometry(0.05, 0.05, 3.4, 6), dark, x, 1.7, z); add(new THREE.BoxGeometry(0.06, 0.7, 0.5), cloth(0xb4543f), x, 3.0, z); }
      for (const [x, z] of [[-6, 8], [6, 8], [6.4, -8], [-6.4, -8]]) { add(new THREE.CylinderGeometry(0.09, 0.09, 3.2, 6), dark, x, 1.6, z); add(new THREE.ConeGeometry(0.35, 0.8, 8), cloth(0xc9b27c), x, 3.4, z); }
    } else if (v === "raadhuis") {
      add(new THREE.BoxGeometry(6.5, 0.45, 3.2), mat(0x8a5f38, 0.7), 0, 0.22, -HALL_L / 2 + 1.8);
      for (const x of [-1.2, 1.2]) add(new THREE.BoxGeometry(0.9, 0.12, 0.7), mat(0x6b3e2a, 0.6), x, 0.75, -HALL_L / 2 + 1.6);
      for (const x of [-3, 3]) add(new THREE.BoxGeometry(0.1, 3.4, 0.9), cloth(0x8a3b2f), x, 3.8, -HALL_L / 2 + 0.4);
    }
  }

  // Het echte Forum Romanum (de 3D-wandeling, toestand 14 n.Chr.) als decor. De zitting speelt op het plein
  // tussen de Lacus Curtius en de tempel van Caesar; de sprekers kijken naar het westen, met de Rostra,
  // de tempel van Concordia, het Tabularium en het Capitool op de achtergrond.
  // Forum-coördinaten (x, z) komen hier terecht op (-z, x + FORUM_Z): -Z van de zitting = west op het Forum.
  function buildForum() {
    const before = new Set(scene.children);
    forumWorld = buildWorld(scene);
    const fw = new THREE.Group();
    fw.name = "forum-romanum";
    for (const o of [...scene.children]) if (!before.has(o)) fw.add(o);
    fw.rotation.y = -Math.PI / 2;
    fw.position.set(0, 0, FORUM_Z);
    scene.add(fw);
  }

  // Figuren: één set instanced meshes voor alle senatoren
  const bodyGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0, 0), new THREE.Vector2(0.34, 0), new THREE.Vector2(0.33, 0.25), new THREE.Vector2(0.27, 0.62),
    new THREE.Vector2(0.24, 0.85), new THREE.Vector2(0.2, 0.98), new THREE.Vector2(0.1, 1.04), new THREE.Vector2(0, 1.05),
  ], 14);
  bodyGeo.scale(FS, FS, FS);
  const headGeo = new THREE.SphereGeometry(0.15 * FS, 14, 10);
  const stripeGeo = new THREE.BoxGeometry(0.07, 0.7, 0.02); stripeGeo.translate(0, 0.45, 0.29); stripeGeo.scale(FS, FS, FS);
  const sashGeo = new THREE.TorusGeometry(0.27, 0.05, 6, 20); sashGeo.rotateZ(0.6); sashGeo.rotateX(0.2); sashGeo.translate(0, 0.72, 0); sashGeo.scale(FS, FS, FS);
  const handGeo = new THREE.SphereGeometry(0.06 * FS, 8, 6);
  const MAXF = 90;
  const mkInst = (geo: THREE.BufferGeometry, m: THREE.Material, n = MAXF) => {
    const im = new THREE.InstancedMesh(geo, m, n); im.castShadow = true; im.receiveShadow = true;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; scene.add(im); return im;
  };
  const bodies = mkInst(bodyGeo, mat(0xffffff, 0.9));
  const sashes = mkInst(sashGeo, mat(0xffffff, 0.9));
  const heads = mkInst(headGeo, mat(0xffffff, 0.7));
  const stripes = mkInst(stripeGeo, mat(C.purple, 0.8));
  const hands = mkInst(handGeo, mat(0xffffff, 0.7), MAXF * 2);

  // Spreker (jij) en tegenstander: losse figuren
  const person = (toga: number, border: boolean) => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(bodyGeo, mat(toga, 0.9)); b.castShadow = true; g.add(b);
    const s = new THREE.Mesh(sashGeo, mat(toga, 0.9)); s.castShadow = true; g.add(s);
    const h = new THREE.Mesh(headGeo, mat(0xd9a988, 0.7)); h.position.y = 1.18 * FS; h.castShadow = true; g.add(h);
    if (border) { const hem = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.035, 6, 24), mat(C.purple)); hem.rotation.x = Math.PI / 2; hem.position.y = 0.04; g.add(hem); }
    const st = new THREE.Mesh(stripeGeo, mat(C.purple)); g.add(st);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.4, 4, 8), mat(toga, 0.9));
    arm.position.set(0.28, 0.82, 0.05); arm.rotation.z = 0.3; arm.castShadow = true; g.add(arm);
    g.userData.arm = arm;
    g.scale.setScalar(1.05);
    scene.add(g); return g;
  };
  const speaker = person(0xfbf8f2, true);
  const speakerHome = new THREE.Vector3(0, 0, 3.5);
  speaker.position.copy(speakerHome);
  const foe = person(0xe6dfd2, true);
  const foeHome = new THREE.Vector3(-3.2, 0, -7.6);
  foe.position.copy(foeHome); foe.rotation.y = Math.PI / 2;

  const figs: Fig[] = [];
  let blocks: Block[] = [];
  let scenarioId = "";
  const rng = (() => { let a = 1234567; return () => ((a = (a * 1103515245 + 12345) >>> 0) / 4294967296); })();
  const skins = ["#e8c2a0", "#d9a988", "#c48f6c", "#b67b58", "#e3b896"].map((c) => new THREE.Color(c));

  function buildBlocks(s: State) {
    for (const b of blocks) { b.cushions.forEach((c) => { scene.remove(c); c.geometry.dispose(); (c.material as THREE.Material).dispose(); }); b.label.remove(); }
    blocks = []; figs.length = 0;
    const total = s.groups.reduce((a, g) => a + g.votes, 0);
    const n = s.groups.length, leftN = Math.ceil(n / 2);
    const perSide = [leftN, n - leftN];
    s.groups.forEach((g, gi) => {
      const side = gi < leftN ? -1 : 1;
      const idx = gi < leftN ? gi : gi - leftN, cnt = perSide[side < 0 ? 0 : 1];
      const span = benchLen - 1;
      const len = span / cnt;
      const zc = -span / 2 + len * (idx + 0.5) - 0.2;
      const count = Math.max(5, Math.min(24, Math.round((g.votes / total) * 72)));
      const cols = Math.ceil(count / 3);
      const step = Math.min(0.78, (len - 0.5) / cols);
      const b: Block = { id: g.id, name: g.name, side, z: zc, figs: [], cushions: [], label: document.createElement("button"), lean: g.lean, top: new THREE.Vector3(side * tierX[2], 3.4, zc) };
      for (let t = 0; t < 3; t++) {
        const cu = new THREE.Mesh(new THREE.BoxGeometry(0.9, forum ? 0.01 : 0.06, len - 0.35), mat(C.stone, 0.95));
        cu.position.set(side * tierX[t], tierY[t] + (forum ? 0.005 : 0.03), zc); cu.receiveShadow = true; scene.add(cu); b.cushions.push(cu);
      }
      for (let k = 0; k < count; k++) {
        const t = k % 3, c = Math.floor(k / 3);
        const z = zc - ((cols - 1) * step) / 2 + c * step + (t % 2 ? step * 0.3 : 0);
        const home = new THREE.Vector3(side * tierX[t], tierY[t], z);
        const toga = new THREE.Color(C.toga).offsetHSL(0, 0, (rng() - 0.5) * 0.05);
        figs.push({ block: blocks.length, home, pos: home.clone(), yaw: side > 0 ? -Math.PI / 2 : Math.PI / 2, skin: skins[Math.floor(rng() * skins.length)], toga,
          stand: 0, standT: 0, cheer: 0, clap: 0, shake: 0, attn: 0, phase: rng() * 10, walk: null, delay: rng() * 0.5 });
        b.figs.push(figs.length - 1);
      }
      b.label.type = "button";
      b.label.className = "curia-label";
      b.label.addEventListener("click", () => { if (b.label.dataset.pick === "1") opts.onPick(b.id); });
      overlay.appendChild(b.label);
      blocks.push(b);
    });
    const N = figs.length;
    for (const im of [bodies, sashes, heads, stripes]) im.count = N;
    hands.count = N * 2;
    figs.forEach((f, i) => {
      bodies.setColorAt(i, f.toga); sashes.setColorAt(i, f.toga.clone().offsetHSL(0, 0, -0.03));
      heads.setColorAt(i, f.skin); hands.setColorAt(i * 2, f.skin); hands.setColorAt(i * 2 + 1, f.skin);
    });
    for (const im of [bodies, sashes, heads, hands]) if (im.instanceColor) im.instanceColor.needsUpdate = true;
    // De tegenstander zit vooraan bij de eerste groep
    foeHome.set(-3.3, 0, blocks[0] ? blocks[0].z : -6);
    foe.position.copy(foeHome);
  }

  // Animatie-aansturing
  type Speak = { to: THREE.Vector3; look: THREE.Vector3; until: number; gesture: number };
  let speak: Speak | null = null;
  let foeAct = 0;
  const foeGoal = new THREE.Vector3(), foeLook = new THREE.Vector3();
  const camFocus = new THREE.Vector3();
  let focusUntil = 0;
  let pendingEnd: State | null = null;   // de stemming wacht tot de verteller klaar is
  let crowdNoise = 0; // achtergrondrumoer, stijgt bij schandaal
  const audio = new Crowd();
  let clock = 0;
  let prev: { leans: Record<string, number>; round: number; phase: string; log: number; scandal: number; hand: number } | null = null;

  const leanColor = (l: number) => (l > 0 ? C.stone.clone().lerp(C.sage, Math.min(1, l / 4)) : C.stone.clone().lerp(C.coral, Math.min(1, -l / 4)));

  function react(b: Block, d: number, at: number, applause = false) {
    for (const i of b.figs) {
      const f = figs[i];
      if (d > 0) { f.standT = at + 0.05 + f.delay; f.stand = Math.max(f.stand, 0.001); f.cheer = Math.min(1.4, 0.6 + 0.25 * d); if (applause) f.clap = 1.6; }
      else { f.shake = Math.min(1.5, 0.6 + 0.3 * -d); if (rng() < 0.25) { f.standT = at + f.delay; f.cheer = 0.25; } }
    }
    if (d > 0 && applause) audio.applause(b.figs.length, 1.8);
    else audio.murmur(Math.min(1, Math.abs(d) * 0.35));
  }

  function foeBeat(step: FoeStep | null, outro: boolean) {
    if (outro) {
      foeAct = 0; focusUntil = 0;
      if (pendingEnd) { startDiscessio(pendingEnd); pendingEnd = null; }
      return;
    }
    if (!step) {
      // Hij staat op en loopt naar het midden
      foeAct = clock + 1.8;
      foeGoal.set(-1.6, 0, foeHome.z + 1.2); foeLook.copy(speakerHome);
      audio.murmur(0.25, 0.8);
      return;
    }
    const targets = step.hits.map((h) => blocks.find((b) => b.id === h.group)).filter((b): b is Block => !!b);
    const t0 = targets[0];
    foeAct = clock + 2.7;
    if (step.kind === "cancelled") {
      // Halverwege zijn zin valt de spreker hem in de rede
      foeGoal.set(-1.2, 0, 0); foeLook.copy(speakerHome);
      speak = { to: speakerHome.clone().lerp(foeGoal, 0.35), look: foeGoal.clone(), until: clock + 2.2, gesture: 1 };
      audio.murmur(0.5, 1);
      return;
    }
    if (t0 && step.kind !== "backbench") {
      foeGoal.set(t0.side * 2.3, 0, t0.z + 0.5);
      foeLook.set(t0.side * 6, 1, t0.z);
      camFocus.set(t0.side * 2.2, forum ? 2.2 : 1, t0.z * 0.6 - 1);
      focusUntil = clock + 2.5;
    } else { foeGoal.set(-1.6, 0, foeHome.z + 1.2); foeLook.copy(speakerHome); }
    for (const h of step.hits) {
      const b = blocks.find((x) => x.id === h.group); if (!b) continue;
      const d = h.after - h.before;
      for (const i of b.figs) figs[i].attn = 1;
      if (d) react(b, d, clock + 0.8 + targets.indexOf(b) * 0.15);
    }
    if (step.kind === "expose") { crowdNoise = 1; audio.murmur(0.9, 2); }
  }

  function update(s: State, pickable: boolean, narrated = false) {
    if (s.sc.id !== scenarioId) { scenarioId = s.sc.id; buildBlocks(s); prev = null; }
    // Het licht schuift mee met de zitting: van ochtend naar avondgloed
    if (hemiL && sunL) {
      const t = s.phase === "end" ? 1 : s.rounds > 1 ? (s.round - 1) / (s.rounds - 1) : 0;
      hemiL.intensity = T.hemi[2] * (1 - 0.2 * t);
      sunL.color.copy(sunBase).lerp(dusk, t * 0.6); sunL.intensity = T.sun[1] * (1 - 0.22 * t); sunL.position.x = -9 + 16 * t;
    }
    const leans = Object.fromEntries(s.groups.map((g) => [g.id, g.lean]));
    for (const b of blocks) {
      const g = s.groups.find((x) => x.id === b.id)!;
      b.lean = g.lean;
      const col = leanColor(g.lean);
      b.cushions.forEach((c) => (c.material as THREE.MeshStandardNodeMaterial).color.copy(col));
      const hidePips = s.rounds > 1 && ((s.phase === "play" && s.round === s.rounds) || s.phase === "end") && !s.zaalOnly;
      const pips = hidePips ? "" : Array.from({ length: 9 }, (_, i) => {
        const v = i - 4; const on = (g.lean < 0 && v < 0 && v >= Math.max(g.lean, -4)) || (g.lean > 0 && v > 0 && v <= Math.min(g.lean, 4));
        return `<i class="${v === 0 ? "mid" : on ? (v > 0 ? "yes" : "no") : ""}"></i>`;
      }).join("");
      b.label.innerHTML = `<b>${g.name}</b><span>${g.votes} · ${g.lean > 0 ? "voor" : g.lean < 0 ? "tegen" : "onbeslist"}</span><em>${pips}</em>`;
      b.label.dataset.pick = pickable ? "1" : "0";
      b.label.classList.toggle("is-pick", pickable);
      b.label.tabIndex = pickable ? 0 : -1;
      b.label.setAttribute("aria-label", `${g.name}, ${g.votes} stemmen${pickable ? ", kies als doel" : ""}`);
    }
    crowdNoise = Math.min(1, s.scandal / 5);
    if (prev) {
      const roundChanged = s.round !== prev.round || (s.phase === "end" && prev.phase === "play");
      const lastLog = s.log.slice(-(Math.max(0, s.log.length - prev.log) || 0));
      const applause = lastLog.some((l) => l.text.startsWith("Applaus"));
      const gang = lastLog.some((l) => l.text.startsWith("In de wandelgang"));
      // Wie werd er aangesproken?
      const changed = s.groups.filter((g) => g.lean !== prev!.leans[g.id]);
      if (roundChanged && narrated && s.foeTurn) {
        // De verteller speelt de zetten één voor één af via foeBeat
      } else if (roundChanged) {
        foeAct = clock + 2.2;
        for (const g of changed) { const b = blocks.find((x) => x.id === g.id)!; react(b, g.lean - prev.leans[g.id], clock + 0.7); }
      } else if (s.hand.length < prev.hand || changed.length) {
        const target = changed[0] ? blocks.find((x) => x.id === changed[0].id) : null;
        if (target) {
          const front = new THREE.Vector3(target.side * 2.6, 0, target.z);
          const look = new THREE.Vector3(target.side * 5, 1, target.z);
          speak = gang
            ? { to: new THREE.Vector3(target.side * 3.4, 0, target.z + 1.2), look, until: clock + 2.6, gesture: 0 }
            : { to: front.lerp(speakerHome, 0.45), look, until: clock + 2.2, gesture: 1 };
          for (const g of changed) {
            const b = blocks.find((x) => x.id === g.id)!;
            const d = g.lean - prev.leans[g.id];
            react(b, d, clock + (gang ? 0.9 : 0.35), applause && d > 0);
            for (const i of b.figs) figs[i].attn = 1;
          }
        } else {
          speak = { to: speakerHome.clone(), look: new THREE.Vector3(0, 1, -8), until: clock + 1.2, gesture: 1 };
        }
        if (gang) audio.murmur(0.15, 0.8);
      }
      if (s.phase === "end" && prev.phase !== "end") { if (narrated && s.foeTurn) pendingEnd = s; else startDiscessio(s); }
    }
    if (s.phase !== "end" && prev?.phase === "end") figs.forEach((f) => { f.walk = null; f.pos.copy(f.home); });
    prev = { leans, round: s.round, phase: s.phase, log: s.log.length, scandal: s.scandal, hand: s.hand.length };
  }

  // Discessio: bij de stemming lopen de senatoren naar de kant van hun keuze.
  function startDiscessio(s: State) {
    let yi = 0, ni = 0;
    for (const b of blocks) {
      const g = s.groups.find((x) => x.id === b.id)!;
      for (const i of b.figs) {
        const f = figs[i];
        if (g.lean === 0) { f.shake = 1; continue; }
        const k = g.lean > 0 ? yi++ : ni++;
        const sx = g.lean > 0 ? -1 : 1;
        f.walk = new THREE.Vector3(sx * (0.9 + (k % 5) * 0.62), 0, -8.4 + Math.floor(k / 5) * 0.62);
        f.delay = rng() * 1.2;
        f.standT = clock + f.delay;
        if (g.lean > 0) f.clap = 2.5;
      }
    }
    audio.murmur(0.8, 3);
  }

  // Labels boven de blokken
  const v = new THREE.Vector3();
  function placeLabels(w: number, h: number) {
    for (const b of blocks) {
      v.copy(b.top).project(camera);
      const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
      b.label.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      b.label.style.visibility = v.z < 1 ? "visible" : "hidden";
    }
  }

  const dummy = new THREE.Object3D();
  const mHand = new THREE.Matrix4();
  let w = 1, h = 1;
  const ro = new ResizeObserver(() => {
    w = host.clientWidth || 1; h = host.clientHeight || 1;
    if (FR) FR.resize(w, h); else renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (forum) camera.position.sub(controls.target).setLength(w < 520 ? 33 : 24).add(controls.target);
    else camera.position.setLength(w < 520 ? 33 : 25);
    camera.updateProjectionMatrix();
  });
  ro.observe(host);

  const tmpLook = new THREE.Vector3();
  let lastT = performance.now();
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    const motion = opts.reducedMotion ? 0.15 : 1;
    clock += dt;
    controls.update();

    figs.forEach((f, i) => {
      const standing = f.walk || forum ? 1 : (clock >= f.standT && f.standT > 0 && clock < f.standT + 1.8) ? 1 : 0;
      f.stand += (standing - f.stand) * Math.min(1, dt * 6);
      f.cheer = Math.max(0, f.cheer - dt * 0.55);
      f.clap = Math.max(0, f.clap - dt * 0.6);
      f.shake = Math.max(0, f.shake - dt * 0.6);
      f.attn = Math.max(0, f.attn - dt * 0.35);
      if (f.walk && clock > f.standT) {
        const d = v.copy(f.walk).sub(f.pos); const dist = d.length();
        if (dist > 0.05) f.pos.addScaledVector(d.normalize(), Math.min(dist, dt * 2.2));
      }
      const t = clock + f.phase;
      const walking = f.walk && f.pos.distanceTo(f.walk) > 0.06;
      const sy = 0.68 + 0.32 * f.stand;
      const bob = (f.cheer > 0.05 ? Math.abs(Math.sin(t * 9)) * 0.09 * f.cheer : 0) + (walking ? Math.abs(Math.sin(t * 10)) * 0.05 : 0);
      const breathe = Math.sin(t * 1.4) * 0.01 + crowdNoise * Math.sin(t * 7.3) * 0.015;
      let yaw = f.yaw;
      if (walking) yaw = Math.atan2(f.walk!.x - f.pos.x, f.walk!.z - f.pos.z);
      else if (f.walk) yaw = 0;
      else {
        tmpLook.copy(clock < foeAct ? foe.position : speaker.position).sub(f.pos);
        const toSpeaker = Math.atan2(tmpLook.x, tmpLook.z);
        yaw = f.yaw + (toSpeaker - f.yaw) * (0.35 + 0.5 * f.attn);
      }
      yaw += Math.sin(t * 13) * 0.25 * f.shake * motion + Math.sin(t * 0.7) * 0.06;
      const lean = Math.sin(t * 11) * 0.08 * f.shake * motion;
      dummy.position.set(f.pos.x, f.pos.y + bob * motion + breathe, f.pos.z);
      dummy.rotation.set(0, yaw, lean); dummy.scale.set(1, sy, 1); dummy.updateMatrix();
      bodies.setMatrixAt(i, dummy.matrix); sashes.setMatrixAt(i, dummy.matrix); stripes.setMatrixAt(i, dummy.matrix);
      const headY = f.pos.y + bob * motion + breathe + (1.05 * sy + 0.12) * FS;
      dummy.position.set(f.pos.x, headY, f.pos.z); dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, yaw + Math.sin(t * 15) * 0.5 * f.shake * motion, 0); dummy.updateMatrix();
      heads.setMatrixAt(i, dummy.matrix);
      // Handen: klappen voor de borst, anders in de toga
      const clap = Math.min(1, f.clap);
      const spread = 0.07 + Math.abs(Math.sin(t * 16)) * 0.1 * clap * motion;
      const hy = f.pos.y + bob * motion + ((0.55 + 0.25 * clap) * sy + 0.1 * clap) * FS;
      const fwd = 0.2 + 0.12 * clap;
      for (const sgn of [-1, 1]) {
        const lx = sgn * (clap > 0.05 ? spread : 0.24) * FS, lz = (clap > 0.05 ? fwd : 0.1) * FS;
        const c = Math.cos(yaw), sn = Math.sin(yaw);
        mHand.makeTranslation(f.pos.x + lx * c + lz * sn, hy, f.pos.z - lx * sn + lz * c);
        hands.setMatrixAt(i * 2 + (sgn > 0 ? 1 : 0), mHand);
      }
    });
    for (const im of [bodies, sashes, heads, stripes, hands]) im.instanceMatrix.needsUpdate = true;

    // Spreker
    const goal = speak && clock < speak.until ? speak.to : speakerHome;
    speaker.position.lerp(goal, Math.min(1, dt * 2.4));
    const look = speak && clock < speak.until ? speak.look : new THREE.Vector3(0, 1, -8);
    const want = Math.atan2(look.x - speaker.position.x, look.z - speaker.position.z);
    speaker.rotation.y += (((want - speaker.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 5);
    const arm = speaker.userData.arm as THREE.Mesh;
    const gest = speak && clock < speak.until && speak.gesture ? 1 : 0;
    arm.rotation.z = 0.3 + gest * (1.5 + Math.sin(clock * 5) * 0.25 * motion);
    arm.position.y = 0.82 + gest * 0.12;
    // Tegenstander staat op als hij spreekt
    const fa = clock < foeAct ? 1 : 0;
    if (fa && foeGoal.lengthSq() === 0) { foeGoal.set(-1.6, 0, foeHome.z + 1.2); foeLook.copy(speakerHome); }
    foe.position.lerp(fa ? foeGoal : foeHome, Math.min(1, dt * 2));
    const fl = fa ? Math.atan2(foeLook.x - foe.position.x, foeLook.z - foe.position.z) : Math.PI / 2;
    // De camera kijkt even mee naar de groep die hij toespreekt
    controls.target.lerp(clock < focusUntil ? camFocus : camHome, Math.min(1, dt * (opts.reducedMotion ? 6 : 1.6)));
    foe.rotation.y += (fl - foe.rotation.y) * Math.min(1, dt * 4);
    (foe.userData.arm as THREE.Mesh).rotation.z = 0.3 + fa * (1.7 + Math.sin(clock * 4) * 0.3 * motion);

    placeLabels(w, h);
    if (FR) { forumWorld?.update?.(dt); FR.render(dt); } else renderer.render(scene, camera);
  });

  return {
    backend,
    update,
    foeBeat,
    setSound(on) { audio.on = on; if (on) audio.start(); else audio.stop(); },
    dispose() {
      renderer.setAnimationLoop(null);
      ro.disconnect(); controls.dispose(); audio.stop();
      for (const b of blocks) b.label.remove();
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}
