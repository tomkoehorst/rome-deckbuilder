// Speelbaar poppetje: een Romeinse burger in toga, opgebouwd uit eenvoudige vormen.
import * as THREE from 'three/webgpu';

export function createCitizen({ tunic = 0xefe9dc, toga = 0xf4f0e6, skin = 0xc68e62, hair = 0x2b1d14, border = null } = {}) {
  const std = (color, r = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: r });
  const mTunic = std(tunic), mToga = std(toga), mSkin = std(skin, 0.6), mHair = std(hair, 0.9), mShoe = std(0x4a2f1c);
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const add = (geo, m, x, y, z, parent = body) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };

  // benen met heupscharnier
  const legs = [-1, 1].map(s => {
    const hip = new THREE.Group(); hip.position.set(0.11 * s, 0.92, 0); body.add(hip);
    add(new THREE.CapsuleGeometry(0.075, 0.62, 4, 8), mSkin, 0, -0.42, 0, hip);
    add(new THREE.BoxGeometry(0.13, 0.08, 0.26), mShoe, 0, -0.86, 0.05, hip);
    return hip;
  });
  // tuniek en toga
  add(new THREE.CylinderGeometry(0.21, 0.3, 0.75, 12), mTunic, 0, 1.12, 0);
  const t = add(new THREE.CylinderGeometry(0.235, 0.34, 0.95, 12, 1, true), mToga, 0, 1.02, 0); t.material.side = THREE.DoubleSide;
  const sash = add(new THREE.BoxGeometry(0.18, 0.9, 0.5), mToga, 0, 1.35, 0); sash.rotation.z = 0.55; sash.position.x = -0.03;
  if (border) { const b = add(new THREE.BoxGeometry(0.05, 0.92, 0.51), std(border), 0, 1.35, 0); b.rotation.z = 0.55; b.position.x = 0.06; }
  add(new THREE.SphereGeometry(0.25, 14, 10), mToga, 0, 1.5, 0).scale.set(1, 0.6, 0.8);
  // hoofd
  add(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 8), mSkin, 0, 1.64, 0);
  add(new THREE.SphereGeometry(0.13, 16, 12), mSkin, 0, 1.79, 0);
  add(new THREE.SphereGeometry(0.135, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mHair, 0, 1.8, -0.01);
  add(new THREE.BoxGeometry(0.03, 0.05, 0.05), mSkin, 0, 1.78, 0.13);
  // armen met schouderscharnier
  const arms = [-1, 1].map(s => {
    const sh = new THREE.Group(); sh.position.set(0.29 * s, 1.47, 0); body.add(sh);
    add(new THREE.CapsuleGeometry(0.06, 0.5, 4, 8), s < 0 ? mToga : mSkin, 0, -0.3, 0, sh);
    add(new THREE.SphereGeometry(0.06, 8, 6), mSkin, 0, -0.62, 0, sh);
    return sh;
  });

  let phase = 0;
  root.userData.animate = (dt, speed) => {
    const k = Math.min(1, speed / 2);
    phase += dt * (3 + speed * 1.6);
    const sw = Math.sin(phase) * 0.6 * k;
    legs[0].rotation.x = sw; legs[1].rotation.x = -sw;
    arms[0].rotation.x = -sw * 0.25; arms[1].rotation.x = sw * 0.8;
    body.position.y = Math.abs(Math.cos(phase)) * 0.04 * k;
    if (k < 0.05) { const idle = Math.sin(performance.now() / 900) * 0.01; body.position.y = idle; }
  };
  return root;
}
