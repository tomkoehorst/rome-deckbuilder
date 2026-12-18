// Eenvoudige renderer (tijdelijk). Wordt vervangen door de graphics-thread.
import * as THREE from 'three/webgpu';

function skyTexture() {
  const c = document.createElement('canvas'); c.width = 16; c.height = 256;
  const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#3f78b8'); gr.addColorStop(0.42, '#9cc3e4'); gr.addColorStop(0.5, '#e9dcc0'); gr.addColorStop(1, '#c9b48f');
  g.fillStyle = gr; g.fillRect(0, 0, 16, 256);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export async function createRenderer(canvas) {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: /[?&]webgl/.test(location.search) });
  await renderer.init();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = skyTexture();
  scene.fog = new THREE.Fog(0xd9cdb2, 160, 520);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.2, 1500);

  scene.add(new THREE.HemisphereLight(0xcfe2ff, 0x9a8466, 1.3));
  const sun = new THREE.DirectionalLight(0xfff0d6, 3.2);
  sun.position.set(-90, 140, 110);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -190, right: 190, top: 190, bottom: -190, near: 10, far: 500 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);

  return {
    renderer, scene, camera,
    backend: renderer.backend?.isWebGPUBackend ? 'WebGPU' : 'WebGL 2',
    render() { renderer.render(scene, camera); },
    resize(w, h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); },
    setQuality() {},
  };
}
