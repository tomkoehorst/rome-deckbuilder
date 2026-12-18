// De Curia in 3D: senatoren in toga op getrapte banken die reageren op wat er in de zitting gebeurt.
// Rechthoekige zaal zoals de Curia Julia: banken in drie treden langs de lange wanden, tegenover elkaar,
// met de verhoging voor de consuls aan het eind en een vloer van opus sectile.
import * as THREE from "three/webgpu";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { State } from "./logic";

export type CuriaHandle = {
  backend: string;
  update(s: State, pickable: boolean): void;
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
const TIER_X = [4.3, 5.5, 6.7], TIER_Y = [0.35, 0.8, 1.25];
const C = {
  toga: 0xf7f3ea, marble: 0xf1ece4, wall: 0xf3e8d8, stucco: 0xe6d6c0, floorA: "#efe7da", floorB: "#c9a9a6", floorC: "#b9cbb8", floorD: "#8f7f8f",
  purple: 0x6b3e7a, bronze: 0x9c7a4c, coral: new THREE.Color("#E9A9A0"), sage: new THREE.Color("#9CCBB3"), stone: new THREE.Color("#E4E0E8"),
};

function floorTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const g = c.getContext("2d")!;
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

function skyTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = 4; c.height = 256;
  const g = c.getContext("2d")!, gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, "#9FC3DD"); gr.addColorStop(0.55, "#CFE0EA"); gr.addColorStop(1, "#F3E7D3");
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function slabTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const g = c.getContext("2d")!;
  let a = 7; const r = () => ((a = (a * 1103515245 + 12345) >>> 0) / 4294967296);
  g.fillStyle = "#cfc3ad"; g.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 8; row++) {
    let x = row % 2 ? -32 : 0;
    while (x < 512) {
      const w = 48 + r() * 50, l = 218 + r() * 22;
      g.fillStyle = `rgb(${l},${l - 8 - r() * 6},${l - 24 - r() * 8})`;
      g.fillRect(x + 2, row * 64 + 2, w - 4, 60);
      x += w;
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 14);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// Een eenvoudige stem van de zaal: gefilterde ruis voor rumoer en korte klappen voor applaus.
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
  onPick: (id: string) => void; reducedMotion: boolean; forceWebGL?: boolean; venue?: "curia" | "forum";
}): Promise<CuriaHandle> {
  const forum = opts.venue === "forum";
  const tierX = forum ? [4.2, 5.1, 6.0] : TIER_X, tierY = forum ? [0, 0, 0] : TIER_Y;
  const forceWebGL = opts.forceWebGL || /[?&]webgl\b/.test(location.search) || !("gpu" in navigator);
  const renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  await renderer.init();
  const backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? "WebGPU" : "WebGL2";
  host.appendChild(renderer.domElement);
  renderer.domElement.style.display = "block";
  renderer.domElement.setAttribute("aria-hidden", "true");

  const scene = new THREE.Scene();
  scene.background = forum ? skyTexture() : new THREE.Color("#E9DFD0");
  if (forum) scene.fog = new THREE.Fog(0xe6e4dc, 34, 80);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);
  camera.position.set(0, 16, 19);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1, -1.5);
  controls.enableDamping = true; controls.enablePan = false;
  controls.minDistance = 10; controls.maxDistance = 32;
  controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.3;
  controls.minAzimuthAngle = -0.9; controls.maxAzimuthAngle = 0.9;
  controls.update();

  // Licht: daglicht door de hoge ramen
  scene.add(new THREE.HemisphereLight(0xfff8ee, 0xb8a89a, 1.7));
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.2);
  sun.position.set(-9, 18, 6); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 50 });
  sun.shadow.bias = -0.0008; sun.shadow.intensity = 0.6;
  scene.add(sun);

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
    const floor = add(new THREE.PlaneGeometry(HALL_W, HALL_L), mat(0xffffff, 0.6, { map: floorTexture() }), 0, 0, 0, false);
    floor.rotation.x = -Math.PI / 2;
    const wallM = mat(C.wall, 0.95), stucco = mat(C.stucco, 0.95);
    // Wanden (de voorwand blijft open zodat je naar binnen kijkt)
    add(new THREE.BoxGeometry(0.6, WALL_H, HALL_L), wallM, -HALL_W / 2 - 0.3, WALL_H / 2, 0);
    add(new THREE.BoxGeometry(0.6, WALL_H, HALL_L), wallM, HALL_W / 2 + 0.3, WALL_H / 2, 0);
    add(new THREE.BoxGeometry(HALL_W + 1.2, WALL_H, 0.6), wallM, 0, WALL_H / 2, -HALL_L / 2 - 0.3);
    // Pilasters en ramen
    const pil = new THREE.BoxGeometry(0.35, WALL_H - 1, 0.5), win = new THREE.PlaneGeometry(1.4, 2.6);
    const winM = new THREE.MeshBasicNodeMaterial({ color: 0xfff6df });
    for (const side of [-1, 1]) {
      for (let k = -3; k <= 3; k++) add(pil, stucco, side * (HALL_W / 2 - 0.05), (WALL_H - 1) / 2, k * 3.6, false);
      for (let k = -2; k <= 2; k++) {
        const w = new THREE.Mesh(win, winM); w.position.set(side * (HALL_W / 2 - 0.01), WALL_H - 2.6, k * 3.6 + 1.8);
        w.rotation.y = -side * Math.PI / 2; scene.add(w);
      }
    }
    // Kroonlijst
    add(new THREE.BoxGeometry(0.9, 0.4, HALL_L), stucco, -HALL_W / 2 + 0.1, WALL_H - 0.6, 0, false);
    add(new THREE.BoxGeometry(0.9, 0.4, HALL_L), stucco, HALL_W / 2 - 0.1, WALL_H - 0.6, 0, false);
    // Treden voor de banken
    for (const side of [-1, 1]) TIER_X.forEach((x, i) => {
      add(new THREE.BoxGeometry(1.15, TIER_Y[i], benchLen), marble, side * x, TIER_Y[i] / 2, -0.2);
    });
    // Verhoging met curulische stoelen en het beeld van Victoria
    add(new THREE.BoxGeometry(6.5, 0.6, 3.2), marble, 0, 0.3, -HALL_L / 2 + 1.8);
    for (const x of [-1.2, 1.2]) {
      add(new THREE.BoxGeometry(0.9, 0.12, 0.7), bronze, x, 1.05, -HALL_L / 2 + 1.6);
      for (const dz of [-0.3, 0.3]) { const leg = add(new THREE.TorusGeometry(0.28, 0.035, 6, 16, Math.PI), bronze, x, 0.62, -HALL_L / 2 + 1.6 + dz); leg.rotation.y = Math.PI / 2; leg.rotation.z = Math.PI; }
    }
    add(new THREE.CylinderGeometry(0.45, 0.55, 1.8, 16), marble, 0, 1.5, -HALL_L / 2 + 0.5);
    add(new THREE.ConeGeometry(0.35, 1.3, 12), gold, 0, 3.05, -HALL_L / 2 + 0.5);
    add(new THREE.SphereGeometry(0.17, 12, 10), gold, 0, 3.85, -HALL_L / 2 + 0.5);
    for (const side of [-1, 1]) { const w = add(new THREE.ConeGeometry(0.22, 1.1, 4), gold, side * 0.4, 3.5, -HALL_L / 2 + 0.6); w.rotation.z = side * -0.9; }
    // Deuren aan de voorkant (alleen de drempel)
    add(new THREE.BoxGeometry(4, 0.08, 0.8), bronze, 0, 0.04, HALL_L / 2 - 0.4, false);
  } else buildForum();

  // Het Forum Romanum in de open lucht: travertijn, zuilengangen, de Rostra met bronzen scheepssnavels
  // en een tempelfront aan het eind. De menigte staat op het plein.
  function buildForum() {
    const ground = add(new THREE.PlaneGeometry(90, 90), mat(0xffffff, 0.9, { map: slabTexture() }), 0, 0, 0, false);
    ground.rotation.x = -Math.PI / 2;
    const trav = mat(0xece3d2, 0.75), tufa = mat(0xd8c6a6, 0.9), roof = mat(0xc0704f, 0.8), brick = mat(0xd9a27e, 0.92);
    const colGeo = new THREE.CylinderGeometry(0.28, 0.33, 6, 14), capGeo = new THREE.BoxGeometry(0.8, 0.3, 0.8), baseGeo = new THREE.BoxGeometry(0.8, 0.25, 0.8);
    const column = (x: number, z: number, hgt = 6, base = 0) => {
      const c = add(colGeo, trav, x, base + 0.25 + hgt / 2, z); c.scale.y = hgt / 6;
      add(capGeo, trav, x, base + 0.4 + hgt, z, false); add(baseGeo, trav, x, base + 0.12, z, false);
    };
    // Zuilengangen links en rechts (basilica's)
    for (const side of [-1, 1]) {
      const x = side * 10.2;
      for (let k = -5; k <= 2; k++) column(x, k * 2.6 - 1);
      add(new THREE.BoxGeometry(1.2, 0.8, 20.4), trav, x, 6.95, -5.6);
      add(new THREE.BoxGeometry(6, 9, 20.4), tufa, x + side * 3.6, 4.5, -5.6);
      const r = add(new THREE.BoxGeometry(7.6, 0.3, 21), roof, x + side * 2.6, 7.55, -5.6); r.rotation.z = side * -0.18;
      for (let k = -5; k <= 1; k++) {
        const arch = add(new THREE.PlaneGeometry(1.4, 3.4), mat(0x6f5a4c, 1), x + side * 0.62, 2.0, k * 2.6 + 0.3, false);
        arch.rotation.y = -side * Math.PI / 2;
      }
    }
    // Tempelfront aan het eind (als de tempel van Saturnus)
    const tz = -16.5;
    add(new THREE.BoxGeometry(12, 3, 7), tufa, 0, 1.5, tz - 2);
    for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(8, 0.25, 0.5), trav, 0, 0.12 + i * 0.25 * 1.2, tz + 2.2 - i * 0.45, false);
    for (let i = 0; i < 6; i++) column(-5 + i * 2, tz + 0.6, 7, 3);
    add(new THREE.BoxGeometry(12.4, 1.0, 1.6), trav, 0, 10.9, tz + 0.4);
    const ped = new THREE.Shape(); ped.moveTo(-6.4, 0); ped.lineTo(6.4, 0); ped.lineTo(0, 2.4); ped.closePath();
    const pedM = add(new THREE.ExtrudeGeometry(ped, { depth: 1.4, bevelEnabled: false }), trav, 0, 11.4, tz - 0.3);
    pedM.castShadow = false;
    add(new THREE.BoxGeometry(11.6, 8, 6.5), mat(0xe2d4bd, 0.9), 0, 7, tz - 3.2);
    // De Rostra: het sprekersplatform met scheepssnavels
    const rz = -9.2;
    add(new THREE.BoxGeometry(7, 1.5, 2.4), trav, 0, 0.75, rz);
    add(new THREE.BoxGeometry(7.2, 0.18, 2.6), trav, 0, 1.58, rz, false);
    for (let i = 0; i < 6; i++) {
      const prow = add(new THREE.ConeGeometry(0.22, 0.9, 6), bronze, -2.9 + i * 1.16, 0.9, rz + 1.45);
      prow.rotation.x = Math.PI / 2;
    }
    // Erezuil met beeld en een paar curulische stoelen voor de magistraten
    add(new THREE.CylinderGeometry(0.35, 0.4, 5, 14), trav, -5.2, 2.5, -11.5);
    add(new THREE.SphereGeometry(0.4, 12, 10), gold, -5.2, 5.4, -11.5);
    for (const x of [-1, 1]) add(new THREE.BoxGeometry(0.9, 0.12, 0.7), bronze, x, 2.0, rz - 0.4);
    // Huizen en heuvels in de verte (Palatijn en Capitool)
    const r2 = (() => { let a = 99; return () => ((a = (a * 1103515245 + 12345) >>> 0) / 4294967296); })();
    for (let i = 0; i < 26; i++) {
      const ang = (i / 26) * Math.PI * 2, d = 26 + r2() * 8;
      const x = Math.sin(ang) * d, z = -Math.cos(ang) * d * 0.9 - 4;
      if (z > 6 && Math.abs(x) < 14) continue;
      const hh = 3 + r2() * 5, ww = 3 + r2() * 3;
      const hm = add(new THREE.BoxGeometry(ww, hh, ww), r2() < 0.5 ? brick : tufa, x, hh / 2, z, false);
      hm.rotation.y = ang;
      const rf = add(new THREE.ConeGeometry(ww * 0.78, 1.2, 4), roof, x, hh + 0.6, z, false); rf.rotation.y = ang + Math.PI / 4;
    }
    const hill = mat(0x9fae86, 1);
    for (const [x, z, r] of [[-30, -30, 14], [26, -34, 16], [0, -44, 18]] as const) {
      const hl = add(new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), hill, x, -2, z, false); hl.scale.y = 0.45;
    }
    const pine = mat(0x5e7d5a, 1), trunk = mat(0x7a5a44, 1);
    for (let i = 0; i < 14; i++) {
      const x = (r2() - 0.5) * 60, z = -30 - r2() * 12, y = 2 + r2() * 3;
      add(new THREE.CylinderGeometry(0.15, 0.2, 2.4, 6), trunk, x, y + 1.2, z, false);
      const cr = add(new THREE.SphereGeometry(1.6, 10, 6), pine, x, y + 2.8, z, false); cr.scale.y = 0.45;
    }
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

  function update(s: State, pickable: boolean) {
    if (s.sc.id !== scenarioId) { scenarioId = s.sc.id; buildBlocks(s); prev = null; }
    const leans = Object.fromEntries(s.groups.map((g) => [g.id, g.lean]));
    for (const b of blocks) {
      const g = s.groups.find((x) => x.id === b.id)!;
      b.lean = g.lean;
      const col = leanColor(g.lean);
      b.cushions.forEach((c) => (c.material as THREE.MeshStandardNodeMaterial).color.copy(col));
      const pips = Array.from({ length: 9 }, (_, i) => {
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
      if (roundChanged) {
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
      if (s.phase === "end" && prev.phase !== "end") startDiscessio(s);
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
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.position.setLength(w < 520 ? 33 : 25);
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
        tmpLook.copy(speaker.position).sub(f.pos);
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
    foe.position.lerp(fa ? new THREE.Vector3(-1.6, 0, foeHome.z + 1.2) : foeHome, Math.min(1, dt * 2));
    const fl = fa ? Math.atan2(speakerHome.x - foe.position.x, speakerHome.z - foe.position.z) : Math.PI / 2;
    foe.rotation.y += (fl - foe.rotation.y) * Math.min(1, dt * 4);
    (foe.userData.arm as THREE.Mesh).rotation.z = 0.3 + fa * (1.7 + Math.sin(clock * 4) * 0.3 * motion);

    placeLabels(w, h);
    renderer.render(scene, camera);
  });

  return {
    backend,
    update,
    setSound(on) { audio.on = on; if (on) audio.start(); else audio.stop(); },
    dispose() {
      renderer.setAnimationLoop(null);
      ro.disconnect(); controls.dispose(); audio.stop();
      for (const b of blocks) b.label.remove();
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}
