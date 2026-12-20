/*
 * Het Forum Romanum als plek in de campagne. Je loopt als je eigen personage over het plein
 * (de wereld en renderer komen uit de Forum-wandeling in forum/src), de gebouwen zijn deuren
 * naar spelmomenten en de andere personages lopen rond als poppetjes met een naambordje.
 *
 * Besturing: WASD/pijltjes lopen, Shift rennen, slepen draait de camera, scrollen of knijpen zoomt,
 * tikken op de grond loopt erheen, tikken op een gebouw of persoon opent het bijbehorende paneel.
 */
import * as THREE from "three/webgpu";
import { createRenderer, buildWorld, LAYOUT, groundHeightAt, createCitizen, buildColliders, resolve, distanceTo, INFO } from "../forumBridge";

export type ForumPerson = {
  id: string; name: string; sub?: string;
  color: string;                 // kleur van de ring en het bordje (partij of familie)
  at: [number, number];          // plek waar hij of zij graag staat
  toga?: number; border?: number | null; skin?: number; hair?: number;
  scale?: number;                // kinderen zijn kleiner
};
export type ForumMe = { name: string; border: number | null; present: boolean };

export interface ForumWalk {
  backend: string;
  setPeople(people: ForumPerson[], me: ForumMe): void;
  setActive(on: boolean): void;
  zoom(dir: number): void;
  select(id: string | null): void;
  dispose(): void;
}

type Npc = {
  p: ForumPerson; obj: THREE.Group; ring: THREE.Mesh; label: HTMLButtonElement;
  pos: THREE.Vector3; tx: number; tz: number; wait: number; facing: number; speed: number;
};

/** Hoe de bekende Romeinen er als poppetje uitzien, in lijn met hun getekende portret. */
const KNOWN_LOOK: Record<string, { skin?: number; hair?: number; recede?: number; lean?: number }> = {
  // Cicero naar zijn buste: bleek, grijzend haar, hoog wijkend voorhoofd, een lange smalle gestalte
  cicero: { skin: 0xdcae86, hair: 0x7a6a58, recede: 0.55, lean: 0.92 },
  // Caesar: lang en mager, bleek, dun lichtbruin haar dat terugwijkt
  caesar: { skin: 0xe0b48c, hair: 0x8a6a4a, recede: 0.45, lean: 0.9 },
  // Pompeius: breed en gezet, rossig blond haar
  pompeius: { skin: 0xe8be98, hair: 0x9a6030, lean: 1.12 },
  // Crassus: zwaar, grijzend kortgeknipt haar
  crassus: { skin: 0xc9926a, hair: 0x8a8070, recede: 0.2, lean: 1.1 },
  // Cato: pezig en smal, zwart onrustig haar
  cato: { skin: 0xd6a47c, hair: 0x1f1a17, lean: 0.93 },
};

const WORLD_LIMIT = { minX: -150, maxX: 150, minZ: -110, maxZ: 110 };

export async function createForumWalk(host: HTMLElement, overlay: HTMLElement, opts: {
  onDoor: (id: string) => void; onPerson: (id: string) => void; onNear: (id: string | null) => void;
  forceWebGL?: boolean; reducedMotion?: boolean;
}): Promise<ForumWalk> {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;outline:none;touch-action:none;cursor:grab";
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", "Het Forum Romanum in 3D");
  host.appendChild(canvas);
  const small = Math.min(innerWidth, innerHeight) < 700 || matchMedia("(pointer: coarse)").matches;
  const R = await createRenderer(canvas, { forceWebGL: opts.forceWebGL, quality: small ? "low" : "high" });
  const { scene, camera, renderer } = R;
  // even ademhalen zodat de laadtekst zichtbaar blijft
  await new Promise((r) => setTimeout(r, 0));
  const world = buildWorld(scene);

  // ---------- gebouwen om aan te klikken ----------
  const pickables: THREE.Object3D[] = [];
  for (const b of world.buildings) {
    if (!INFO[b.id]) continue;
    b.root.traverse((o: THREE.Object3D) => { if ((o as THREE.Mesh).isMesh) { o.userData.bid = b.id; pickables.push(o); } });
  }

  // ---------- jij ----------
  let player = createCitizen({ border: 0x7a1f2b });
  scene.add(player);
  const pos = new THREE.Vector3(10, 0, 8);
  let facing = -Math.PI / 2;
  const colliders = buildColliders();
  let meInfo: ForumMe = { name: "Jij", border: 0x7a1f2b, present: true };
  const meLabel = document.createElement("span");
  meLabel.className = "fw-label fw-me";
  overlay.appendChild(meLabel);

  // ---------- andere personages ----------
  const npcs = new Map<string, Npc>();
  const ringGeo = new THREE.RingGeometry(0.42, 0.56, 28).rotateX(-Math.PI / 2);
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  function wander(n: Npc) {
    const [ax, az] = n.p.at;
    const a = rnd() * Math.PI * 2, r = 1 + rnd() * 5;
    const t = resolve(colliders, ax + Math.cos(a) * r, az + Math.sin(a) * r, 0.5);
    n.tx = t.x; n.tz = t.z;
  }
  function makeNpc(p: ForumPerson): Npc {
    const look = KNOWN_LOOK[p.id];
    const hairColor = look?.hair ?? p.hair ?? 0x2b1d14;
    const obj = createCitizen({ toga: p.toga ?? 0xf4f0e6, tunic: p.toga ?? 0xefe9dc, border: p.border ?? null, skin: look?.skin ?? p.skin ?? 0xc68e62, hair: hairColor });
    if (look?.recede) {
      // wijkende haarlijn: kantel de haarkap naar achteren zodat het hoge voorhoofd vrijkomt
      obj.traverse((o: THREE.Object3D) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && (m.material as THREE.MeshStandardMaterial).color?.getHex() === hairColor) { m.rotation.x = -look.recede!; m.position.z -= 0.02; m.scale.set(0.97, 0.92, 0.97); }
      });
    }
    const sc = p.scale ?? 1, lean = look?.lean ?? 1;
    obj.scale.set(sc * lean, sc, sc * lean);
    obj.traverse((o: THREE.Object3D) => { if ((o as THREE.Mesh).isMesh) o.userData.pid = p.id; });
    scene.add(obj);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.85, depthWrite: false }));
    scene.add(ring);
    const label = document.createElement("button");
    label.type = "button";
    label.className = "fw-label";
    label.addEventListener("click", () => opts.onPerson(p.id));
    overlay.appendChild(label);
    const start = resolve(colliders, p.at[0] + (rnd() - 0.5) * 4, p.at[1] + (rnd() - 0.5) * 4, 0.5);
    const n: Npc = { p, obj, ring, label, pos: new THREE.Vector3(start.x, 0, start.z), tx: start.x, tz: start.z, wait: rnd() * 4, facing: rnd() * 6.28, speed: 0.9 + rnd() * 0.4 };
    return n;
  }
  function dropNpc(n: Npc) {
    scene.remove(n.obj, n.ring); n.label.remove();
    n.obj.traverse((o: THREE.Object3D) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    (n.ring.material as THREE.Material).dispose();
  }
  function labelHtml(name: string, sub: string | undefined, color: string) {
    const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
    return `<i style="background:${esc(color)}"></i><b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}`;
  }

  function setPeople(people: ForumPerson[], me: ForumMe) {
    const want = new Set(people.map((p) => p.id));
    for (const [id, n] of npcs) if (!want.has(id)) { dropNpc(n); npcs.delete(id); }
    for (const p of people) {
      let n = npcs.get(p.id);
      const changed = n && (n.p.border !== p.border || n.p.toga !== p.toga || n.p.scale !== p.scale);
      if (n && changed) { dropNpc(n); npcs.delete(p.id); n = undefined; }
      if (!n) { n = makeNpc(p); npcs.set(p.id, n); }
      n.p = p;
      (n.ring.material as THREE.MeshBasicMaterial).color.set(p.color);
      n.label.innerHTML = labelHtml(p.name, p.sub, p.color);
      n.label.setAttribute("aria-label", `${p.name}${p.sub ? `, ${p.sub}` : ""}: wie is dit?`);
    }
    if (me.border !== meInfo.border) {
      scene.remove(player);
      player = createCitizen({ border: me.border });
      scene.add(player);
    }
    meInfo = me;
    player.visible = true;
    meLabel.innerHTML = labelHtml(me.present ? "Jij" : "Jij (in gedachten)", me.name, "#D4A537");
  }

  // ---------- camera en invoer ----------
  let yaw = facing + Math.PI, pitch = 0.3, dist = 10;
  const camTarget = new THREE.Vector3(pos.x, 1.6, pos.z);
  const keys = new Set<string>();
  const CODE: Record<string, string> = { KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d", KeyQ: "q", KeyR: "r", KeyE: "e", ArrowUp: "w", ArrowDown: "s", ArrowLeft: "a", ArrowRight: "d", ShiftLeft: "shift", ShiftRight: "shift" };
  const down = new Map<string, string>();
  const sync = () => { keys.clear(); for (const k of down.values()) keys.add(k); };
  let active = true;
  let walkTo: THREE.Vector3 | null = null;
  let nearId: string | null = null;
  const typing = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.("input,textarea,select");
  const onKeyDown = (e: KeyboardEvent) => {
    if (!active || typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = CODE[e.code]; if (!k) return;
    if (["w", "a", "s", "d"].includes(k) && (e.target as HTMLElement | null)?.closest?.("[role=dialog]")) return;
    down.set(e.code, k); sync(); walkTo = null;
    if (e.code.startsWith("Arrow") && !(e.target as HTMLElement | null)?.closest?.("button,a")) e.preventDefault();
    if (!e.repeat && k === "e" && nearId) opts.onDoor(nearId);
  };
  const onKeyUp = (e: KeyboardEvent) => { down.delete(e.code); if (!e.shiftKey) { down.delete("ShiftLeft"); down.delete("ShiftRight"); } sync(); };
  const releaseAll = () => { down.clear(); keys.clear(); };
  addEventListener("keydown", onKeyDown, true);
  addEventListener("keyup", onKeyUp, true);
  addEventListener("blur", releaseAll);
  document.addEventListener("visibilitychange", releaseAll);

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function setRay(x: number, y: number) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  }
  const npcMeshes = () => { const out: THREE.Object3D[] = []; for (const n of npcs.values()) n.obj.traverse((o: THREE.Object3D) => { if ((o as THREE.Mesh).isMesh) out.push(o); }); return out; };
  function pick(x: number, y: number): { kind: "person" | "door"; id: string; dist: number } | { kind: "ground"; point: THREE.Vector3 } | null {
    setRay(x, y);
    const person = ray.intersectObjects(npcMeshes(), false)[0];
    const bld = ray.intersectObjects(pickables, false)[0];
    if (person && (!bld || person.distance < bld.distance + 1)) return { kind: "person", id: person.object.userData.pid, dist: person.distance };
    // grond: snijpunt met het vlak y = 0, dan bijstellen op de heuvels
    const t = -ray.ray.origin.y / ray.ray.direction.y;
    const ground = t > 0 ? ray.ray.origin.clone().addScaledVector(ray.ray.direction, t) : null;
    if (bld && (!ground || bld.distance < ground.distanceTo(ray.ray.origin) - 0.5)) return { kind: "door", id: bld.object.userData.bid, dist: bld.distance };
    if (ground && t < 260) return { kind: "ground", point: ground };
    return null;
  }

  const pointers = new Map<number, { x: number; y: number }>();
  let drag: { x: number; y: number; moved: number } | null = null, pinch = 0, mouse: { x: number; y: number } | null = null;
  canvas.addEventListener("pointerdown", (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, moved: 0 };
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); if (drag) drag.moved = 99; }
  });
  canvas.addEventListener("pointermove", (e) => {
    mouse = { x: e.clientX, y: e.clientY };
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0) dist = Math.min(45, Math.max(3, dist * (pinch / d)));
      pinch = d; return;
    }
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.x = e.clientX; drag.y = e.clientY;
    yaw -= dx * 0.005; pitch = Math.min(1.35, Math.max(-0.05, pitch + dy * 0.004));
  });
  const endPointer = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = 0;
    if (drag && drag.moved < 8 && e.type === "pointerup" && pointers.size === 0) {
      const hit = pick(e.clientX, e.clientY);
      if (hit?.kind === "person") opts.onPerson(hit.id);
      else if (hit?.kind === "door") { select(hit.id); opts.onDoor(hit.id); }
      else if (hit?.kind === "ground") { walkTo = hit.point; walkTo.y = 0; select(null); }
    }
    if (pointers.size === 0) drag = null;
  };
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); dist = Math.min(45, Math.max(3, dist * (1 + Math.sign(e.deltaY) * 0.1))); }, { passive: false });

  // ---------- selectie: gouden contour om een gebouw ----------
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xf2c14e, transparent: true, opacity: 0.9, depthWrite: false });
  let selRing: THREE.Mesh | null = null;
  function select(id: string | null) {
    if (selRing) { scene.remove(selRing); selRing.geometry.dispose(); selRing = null; }
    const L = LAYOUT.find((l) => l.id === id); if (!L) return;
    let geo: THREE.BufferGeometry;
    if (L.r) geo = new THREE.RingGeometry(L.r + 1, L.r + 1.6, 48);
    else {
      const s = new THREE.Shape(), hw = (L.w ?? 0) / 2 + 1.5, hd = (L.d ?? 0) / 2 + 1.5, t = 0.6;
      s.moveTo(-hw, -hd); s.lineTo(hw, -hd); s.lineTo(hw, hd); s.lineTo(-hw, hd); s.closePath();
      const h = new THREE.Path(); h.moveTo(-hw + t, -hd + t); h.lineTo(-hw + t, hd - t); h.lineTo(hw - t, hd - t); h.lineTo(hw - t, -hd + t); h.closePath();
      s.holes.push(h); geo = new THREE.ShapeGeometry(s);
    }
    selRing = new THREE.Mesh(geo, ringMat); selRing.rotation.order = "YXZ"; selRing.rotation.set(-Math.PI / 2, L.rot, 0);
    selRing.position.set(L.x, (L.base ?? groundHeightAt(L.x, L.z)) + 0.08, L.z); scene.add(selRing);
  }

  // ---------- grootte ----------
  let W = 1, H = 1;
  const ro = new ResizeObserver(() => {
    W = host.clientWidth || 1; H = host.clientHeight || 1;
    R.resize(W, H);
  });
  ro.observe(host);

  // ---------- naambordjes ----------
  const pv = new THREE.Vector3();
  function placeLabel(el: HTMLElement, at: THREE.Vector3, h: number, maxD = 70) {
    pv.set(at.x, at.y + h, at.z);
    const d = pv.distanceTo(camera.position);
    pv.project(camera);
    const vis = pv.z < 1 && Math.abs(pv.x) < 1.1 && Math.abs(pv.y) < 1.1 && d < maxD;
    el.style.visibility = vis ? "visible" : "hidden";
    if (vis) el.style.transform = `translate(${((pv.x + 1) / 2) * W}px, ${((1 - pv.y) / 2) * H}px) translate(-50%, -100%)`;
  }

  // ---------- lus ----------
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), move = new THREE.Vector3();
  const camDir = new THREE.Vector3(), camRay = new THREE.Raycaster();
  let speed = 0, hoverT = 0, last = performance.now();
  function frame() {
    const now = performance.now(); const dt = Math.min(0.05, (now - last) / 1000); last = now;
    fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw)); right.set(-fwd.z, 0, fwd.x);
    move.set(0, 0, 0);
    if (keys.has("w")) move.add(fwd);
    if (keys.has("s")) move.sub(fwd);
    if (keys.has("d")) move.add(right);
    if (keys.has("a")) move.sub(right);
    if (keys.has("q")) yaw += dt * 1.8;
    if (keys.has("r")) yaw -= dt * 1.8;
    if (!move.lengthSq() && walkTo) {
      move.set(walkTo.x - pos.x, 0, walkTo.z - pos.z);
      if (move.length() < 0.4) { walkTo = null; move.set(0, 0, 0); }
    }
    const target = move.lengthSq() ? (keys.has("shift") || (walkTo && move.length() > 25) ? 7 : 3.2) : 0;
    speed += (target - speed) * Math.min(1, dt * (target ? 8 : 14));
    if (!target && speed < 0.15) speed = 0;
    if (move.lengthSq()) {
      move.normalize();
      const want = Math.atan2(move.x, move.z);
      let d = want - facing; d = Math.atan2(Math.sin(d), Math.cos(d)); facing += d * Math.min(1, dt * 12);
    }
    if (speed > 0.01) {
      let nx = pos.x + Math.sin(facing) * speed * dt, nz = pos.z + Math.cos(facing) * speed * dt;
      const h0 = groundHeightAt(pos.x, pos.z), h1 = groundHeightAt(nx, nz);
      if (h1 - h0 > speed * dt * 0.5) { nx = pos.x; nz = pos.z; walkTo = null; }
      const r = resolve(colliders, nx, nz, 0.4);
      if (walkTo && Math.hypot(r.x - nx, r.z - nz) > 0.05 && Math.hypot(r.x - pos.x, r.z - pos.z) < speed * dt * 0.2) walkTo = null; // vast tegen een muur
      pos.x = Math.max(WORLD_LIMIT.minX, Math.min(WORLD_LIMIT.maxX, r.x)); pos.z = Math.max(WORLD_LIMIT.minZ, Math.min(WORLD_LIMIT.maxZ, r.z));
    }
    pos.y = groundHeightAt(pos.x, pos.z);
    player.position.copy(pos); player.rotation.y = facing;
    player.userData.animate(dt, speed);

    // personages wandelen rond hun favoriete plek en kijken naar je als je dichtbij komt
    for (const n of npcs.values()) {
      const toMe = Math.hypot(pos.x - n.pos.x, pos.z - n.pos.z);
      let sp = 0;
      if (toMe < 3) {
        const want = Math.atan2(pos.x - n.pos.x, pos.z - n.pos.z);
        let d = want - n.facing; d = Math.atan2(Math.sin(d), Math.cos(d)); n.facing += d * Math.min(1, dt * 4);
      } else if (n.wait > 0) n.wait -= dt;
      else {
        const dx = n.tx - n.pos.x, dz = n.tz - n.pos.z, dd = Math.hypot(dx, dz);
        if (dd < 0.3) { n.wait = 3 + rnd() * 7; wander(n); }
        else {
          sp = n.speed * (opts.reducedMotion ? 0.6 : 1);
          const want = Math.atan2(dx, dz);
          let d = want - n.facing; d = Math.atan2(Math.sin(d), Math.cos(d)); n.facing += d * Math.min(1, dt * 6);
          const r = resolve(colliders, n.pos.x + Math.sin(n.facing) * sp * dt, n.pos.z + Math.cos(n.facing) * sp * dt, 0.4);
          n.pos.x = r.x; n.pos.z = r.z;
        }
      }
      // niet door de speler heen
      const px = n.pos.x - pos.x, pz = n.pos.z - pos.z, pd = Math.hypot(px, pz);
      if (pd < 0.85 && pd > 1e-3) { n.pos.x = pos.x + (px / pd) * 0.85; n.pos.z = pos.z + (pz / pd) * 0.85; }
      n.pos.y = groundHeightAt(n.pos.x, n.pos.z);
      n.obj.position.copy(n.pos); n.obj.rotation.y = n.facing;
      n.obj.userData.animate(dt, sp);
      n.ring.position.set(n.pos.x, n.pos.y + 0.04, n.pos.z);
    }

    // camera volgt soepel
    camTarget.lerp(new THREE.Vector3(pos.x, pos.y + 1.6, pos.z), 1 - Math.exp(-dt * 10));
    const cp = Math.cos(pitch);
    camera.position.set(camTarget.x + Math.sin(yaw) * cp * dist, camTarget.y + Math.sin(pitch) * dist, camTarget.z + Math.cos(yaw) * cp * dist);
    // niet door muren heen kijken: camera naar voren als er een gebouw tussen zit
    camDir.copy(camera.position).sub(camTarget); const want = camDir.length(); camDir.normalize();
    camRay.set(camTarget, camDir); camRay.far = want;
    const block = camRay.intersectObjects(pickables, false)[0];
    if (block) camera.position.copy(camTarget).addScaledVector(camDir, Math.max(1.2, block.distance - 0.6));
    camera.position.y = Math.max(camera.position.y, groundHeightAt(camera.position.x, camera.position.z) + 0.5);
    camera.lookAt(camTarget);

    // dichtstbijzijnde gebouw
    let best: string | null = null, bd = 7;
    for (const L of LAYOUT) { if (!INFO[L.id]) continue; const d = distanceTo(L, pos.x, pos.z); if (d < bd) { bd = d; best = L.id; } }
    if (best !== nearId) { nearId = best; opts.onNear(nearId); }

    // muis boven iets: handje
    if ((hoverT += dt) > 0.15 && !drag && mouse) {
      hoverT = 0;
      const h = pick(mouse.x, mouse.y);
      canvas.style.cursor = h && h.kind !== "ground" ? "pointer" : "grab";
      canvas.title = h?.kind === "door" ? INFO[h.id]?.name ?? "" : h?.kind === "person" ? npcs.get(h.id)?.p.name ?? "" : "";
    }

    world.update?.(dt, { player: pos, camera });
    R.render(dt);
    placeLabel(meLabel, pos, 2.35, 40);
    for (const n of npcs.values()) placeLabel(n.label, n.pos, 2.3 * (n.p.scale ?? 1) + 0.1);
  }
  renderer.setAnimationLoop(frame);
  // hulpmiddel voor tests: ?debug in de adresbalk
  if (/[?&]debug/.test(location.search)) (window as unknown as Record<string, unknown>).__forumWalk = {
    pos, door: (id: string) => opts.onDoor(id), person: (id: string) => opts.onPerson(id),
    look: (y: number, p: number, d: number) => { yaw = y; pitch = p; dist = d; },
    walk: (x: number, z: number) => { walkTo = new THREE.Vector3(x, 0, z); },
  };

  return {
    backend: R.backend,
    setPeople,
    setActive(on) {
      active = on; last = performance.now(); releaseAll();
      renderer.setAnimationLoop(on ? frame : null);
      if (on) canvas.focus({ preventScroll: true });
    },
    zoom(dir) { dist = Math.min(45, Math.max(3, dist * (dir > 0 ? 1.25 : 0.8))); },
    select,
    dispose() {
      renderer.setAnimationLoop(null);
      removeEventListener("keydown", onKeyDown, true);
      removeEventListener("keyup", onKeyUp, true);
      removeEventListener("blur", releaseAll);
      document.removeEventListener("visibilitychange", releaseAll);
      ro.disconnect();
      for (const n of npcs.values()) n.label.remove();
      meLabel.remove();
      renderer.dispose(); canvas.remove();
    },
  };
}
