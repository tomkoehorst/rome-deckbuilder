// Forum Romanum, 14 n.Chr.: wandel met WASD, klik op gebouwen voor uitleg.
import * as THREE from 'three/webgpu';
import { createRenderer } from './render/index.js';
import { buildWorld } from './world/index.js';
import { LAYOUT, groundHeightAt } from './shared/layout.js';
import { createCitizen } from './game/player.js';
import { buildColliders, resolve, distanceTo } from './game/colliders.js';
import { showInfo, hideInfo, infoOpen, setupIntro, setHover, setNear, createMinimap } from './game/ui.js';
import { INFO } from './game/buildings-info.js';

const $ = id => document.getElementById(id);
const status = t => { $('loading-text').textContent = t; };

async function start() {
  setupIntro();
  const canvas = $('scene');
  status('Renderer starten…');
  const R = await createRenderer(canvas);
  const { scene, camera } = R;
  status('Forum opbouwen…');
  await new Promise(r => setTimeout(r, 0));
  const world = buildWorld(scene);
  $('backend').textContent = R.backend ?? (R.renderer.backend?.isWebGPUBackend ? 'WebGPU' : 'WebGL 2');

  // gebouw-id per object, voor het aanklikken
  const pickables = [];
  for (const b of world.buildings) { if (!INFO[b.id]) continue; b.root.traverse(o => { if (o.isMesh) { o.userData.bid = b.id; pickables.push(o); } }); }

  // speler
  const player = createCitizen({ border: 0x7a1f2b });
  scene.add(player);
  const pos = new THREE.Vector3(8, 0, 6);
  let facing = -Math.PI / 2; // kijkt naar het westen: Rostra en Capitolium
  const colliders = buildColliders();

  // camera-baan
  let yaw = facing + Math.PI, pitch = 0.32, dist = 9, camTarget = new THREE.Vector3();
  const keys = new Set();
  // Toetsen op fysieke positie (e.code), zodat Shift, CapsLock of een ander toetsenbord-
  // layout het loslaten niet kan missen. Bij focusverlies alles los.
  const CODE = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', KeyQ: 'q', KeyR: 'r', KeyE: 'e', ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'a', ArrowRight: 'd', ShiftLeft: 'shift', ShiftRight: 'shift', Escape: 'escape', KeyF: 'f', Space: 'up', KeyC: 'down' };
  const down = new Map(); // code -> naam
  let lastCode = null, lastTime = 0; // vangnet als een keyup wegvalt (bv. buiten de pagina losgelaten)
  const sync = () => { keys.clear(); for (const k of down.values()) keys.add(k); };
  addEventListener('keydown', e => {
    if (e.target.closest?.('input,textarea')) return;
    const k = CODE[e.code]; if (!k) return;
    if (k === 'up') e.preventDefault();
    down.set(e.code, k); sync(); lastCode = e.code; lastTime = performance.now();
    if (e.repeat) return;
    if (k === 'escape') { hideInfo(); select(null); }
    if (k === 'e' && nearId) { showInfo(nearId); select(nearId); }
    if (k === 'f') toggleFly();
  }, true);
  addEventListener('keyup', e => { down.delete(e.code); lastCode = null; if (!e.shiftKey) { down.delete('ShiftLeft'); down.delete('ShiftRight'); } sync(); }, true);
  const releaseAll = () => { down.clear(); keys.clear(); };
  addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', releaseAll);
  addEventListener('contextmenu', releaseAll);

  // Vliegmodus: F wisselt, Spatie stijgt, C daalt, Shift is sneller. Zonder botsingen;
  // bij landen val je terug naar de grond en word je uit gebouwen geduwd.
  let flying = false, vy = 0, airborne = false;
  const FLY_MAX = 160;
  function toggleFly() {
    flying = !flying; vy = 0;
    if (flying) { airborne = true; pos.y += 1.5; dist = Math.max(dist, 14); }
    $('fly').hidden = !flying;
  }

  let drag = null, mouse = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    mouse = { x: e.clientX, y: e.clientY };
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.x = e.clientX; drag.y = e.clientY;
    yaw -= dx * 0.005; pitch = Math.min(1.35, Math.max(-0.05, pitch + dy * 0.004));
  });
  canvas.addEventListener('pointerup', e => {
    if (drag && drag.moved < 6) { const id = pick(e.clientX, e.clientY); if (id) { showInfo(id); select(id); } else { hideInfo(); select(null); } }
    drag = null;
  });
  canvas.addEventListener('wheel', e => { e.preventDefault(); dist = Math.min(flying ? 90 : 40, Math.max(3, dist * (1 + Math.sign(e.deltaY) * 0.1))); }, { passive: false });
  $('info-close').addEventListener('click', () => { hideInfo(); select(null); });

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(x, y) {
    const r = canvas.getBoundingClientRect();
    ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables, false)[0];
    return hit?.object.userData.bid ?? null;
  }

  // selectie: gouden contour op de grond
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xf2c14e, transparent: true, opacity: 0.9, depthWrite: false });
  let ring = null, selected = null;
  function select(id) {
    selected = id;
    if (ring) { scene.remove(ring); ring.geometry.dispose(); ring = null; }
    const L = LAYOUT.find(l => l.id === id); if (!L) return;
    let geo;
    if (L.r) geo = new THREE.RingGeometry(L.r + 1, L.r + 1.6, 48);
    else {
      const s = new THREE.Shape(), hw = L.w / 2 + 1.5, hd = L.d / 2 + 1.5, t = 0.6;
      s.moveTo(-hw, -hd); s.lineTo(hw, -hd); s.lineTo(hw, hd); s.lineTo(-hw, hd); s.closePath();
      const h = new THREE.Path(); h.moveTo(-hw + t, -hd + t); h.lineTo(-hw + t, hd - t); h.lineTo(hw - t, hd - t); h.lineTo(hw - t, -hd + t); h.closePath();
      s.holes.push(h); geo = new THREE.ShapeGeometry(s);
    }
    ring = new THREE.Mesh(geo, ringMat); ring.rotation.order = 'YXZ'; ring.rotation.set(-Math.PI / 2, L.rot, 0);
    ring.position.set(L.x, (L.base ?? groundHeightAt(L.x, L.z)) + 0.08, L.z); scene.add(ring);
  }

  const minimap = createMinimap($('minimap'));
  let nearId = null, hoverT = 0;

  function resize() { R.resize(innerWidth, innerHeight); }
  addEventListener('resize', resize); resize();

  const clock = new THREE.Clock();
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), move = new THREE.Vector3();
  let speed = 0;

  function frame() {
    const dt = Math.min(0.05, clock.getDelta());
    // Een vastgehouden toets herhaalt zijn keydown; stopt dat lang, dan is de keyup gemist.
    if (lastCode && down.has(lastCode) && performance.now() - lastTime > 1300) { down.delete(lastCode); lastCode = null; sync(); }
    // beweging relatief aan de camera
    fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw)); right.set(-fwd.z, 0, fwd.x);
    move.set(0, 0, 0);
    if (keys.has('w') || keys.has('arrowup')) move.add(fwd);
    if (keys.has('s') || keys.has('arrowdown')) move.sub(fwd);
    if (keys.has('d') || keys.has('arrowright')) move.add(right);
    if (keys.has('a') || keys.has('arrowleft')) move.sub(right);
    if (keys.has('q')) yaw += dt * 1.8;
    if (keys.has('r')) yaw -= dt * 1.8;
    const target = move.lengthSq() ? (flying ? (keys.has('shift') ? 45 : 16) : (keys.has('shift') ? 7 : 3.2)) : 0;
    speed += (target - speed) * Math.min(1, dt * (target ? 8 : 14));
    if (!target && speed < 0.15) speed = 0; // echt stilstaan
    if (move.lengthSq()) {
      move.normalize();
      const want = Math.atan2(move.x, move.z);
      let d = want - facing; d = Math.atan2(Math.sin(d), Math.cos(d)); facing += d * Math.min(1, dt * 12);
    }
    if (speed > 0.01) {
      const dir = new THREE.Vector3(Math.sin(facing), 0, Math.cos(facing));
      let nx = pos.x + dir.x * speed * dt, nz = pos.z + dir.z * speed * dt;
      if (!airborne) {
        const h0 = groundHeightAt(pos.x, pos.z), h1 = groundHeightAt(nx, nz);
        if (h1 - h0 > speed * dt * 0.5) { nx = pos.x; nz = pos.z; } // te steil
        const r = resolve(colliders, nx, nz, 0.4); nx = r.x; nz = r.z;
      }
      pos.x = Math.max(-330, Math.min(330, nx)); pos.z = Math.max(-330, Math.min(330, nz));
    }
    const ground = groundHeightAt(pos.x, pos.z);
    if (flying) {
      const vt = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0);
      vy += (vt * (keys.has('shift') ? 30 : 12) - vy) * Math.min(1, dt * 6);
      pos.y = Math.min(ground + FLY_MAX, Math.max(ground + 0.3, pos.y + vy * dt));
    } else if (airborne) { // vallen na het landen
      vy -= 22 * dt; pos.y += vy * dt;
      if (pos.y <= ground) { pos.y = ground; vy = 0; airborne = false; const r = resolve(colliders, pos.x, pos.z, 0.4); pos.x = r.x; pos.z = r.z; }
    } else pos.y = ground;
    player.position.copy(pos); player.rotation.y = facing;
    player.userData.animate(dt, airborne ? 0 : speed, airborne ? (flying ? Math.min(1, speed / 16) : -1) : null);
    if (flying) $('alt').textContent = Math.round(pos.y - ground);

    // camera volgt soepel
    camTarget.lerp(new THREE.Vector3(pos.x, pos.y + 1.6, pos.z), 1 - Math.exp(-dt * 10));
    const cp = Math.cos(pitch);
    camera.position.set(camTarget.x + Math.sin(yaw) * cp * dist, camTarget.y + Math.sin(pitch) * dist, camTarget.z + Math.cos(yaw) * cp * dist);
    camera.position.y = Math.max(camera.position.y, groundHeightAt(camera.position.x, camera.position.z) + 0.5);
    camera.lookAt(camTarget);

    // dichtstbijzijnde gebouw
    let best = null, bd = airborne ? 0 : 7;
    for (const L of LAYOUT) { if (!INFO[L.id]) continue; const d = distanceTo(L, pos.x, pos.z); if (d < bd) { bd = d; best = L.id; } }
    if (best !== nearId) { nearId = best; setNear(nearId); }

    // hover-label (niet elke frame raycasten)
    if ((hoverT += dt) > 0.12 && !drag && mouse) { hoverT = 0; const id = pick(mouse.x, mouse.y); setHover(id, mouse.x, mouse.y); canvas.style.cursor = id ? 'pointer' : 'grab'; }

    world.update?.(dt, { player: pos, camera });
    R.render(dt);
    minimap({ x: pos.x, z: pos.z }, facing, selected);
  }

  $('loading').hidden = true;
  $('intro').hidden = false;
  $('intro-go').addEventListener('click', () => { $('intro').hidden = true; canvas.focus(); });
  R.renderer.setAnimationLoop(frame);
  window.__forum = { toggleFly, get flying() { return flying; }, get speed() { return speed; }, pos, showInfo, select, setYaw: v => { yaw = v; }, setPitch: v => { pitch = v; }, setDist: v => { dist = v; }, keys, setFacing: v => { facing = v; } };
}

start().catch(err => {
  console.error(err);
  status('Er ging iets mis bij het starten: ' + (err?.message ?? err));
});
