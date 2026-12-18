// Renderer voor het Forum Romanum: WebGPU (met automatische WebGL2-terugval),
// fysieke lucht, zon met cascaded shadow maps, omgevingslicht uit de lucht,
// ambient occlusion (GTAO), bloom, atmosferische nevel en FXAA.
//
// Interface (afgesproken met de gameplay-thread):
//   createRenderer(canvas) -> { renderer, scene, camera, render(dt), resize(w,h), setQuality(q), backend, sun, materials }
// URL-opties: ?webgl  forceert WebGL2;  ?q=low|medium|high  kwaliteit;  ?time=15.5  uur van de dag.

import * as THREE from 'three/webgpu';
import { pass, mrt, output, normalView, vec4, renderOutput, uniform } from 'three/tsl';
import { SkyMesh } from 'three/addons/objects/SkyMesh.js';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { Materials } from './materials.js';

const params = new URLSearchParams(location.search);

// Zonnestand voor Rome (41,9° NB) halverwege augustus — Augustus stierf op 19 augustus 14 n.Chr. in Nola.
// Het Forum ligt hier geschematiseerd met de lengteas langs X (+X ≈ oost).
export function sunDirection(hour = 16) {
  const lat = THREE.MathUtils.degToRad(41.9);
  const decl = THREE.MathUtils.degToRad(13.5);
  const H = THREE.MathUtils.degToRad((hour - 12) * 15);
  const alt = Math.asin(Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(H));
  let az = Math.acos((Math.sin(decl) - Math.sin(alt) * Math.sin(lat)) / (Math.cos(alt) * Math.cos(lat)));
  if (H > 0) az = Math.PI * 2 - az; // azimut vanaf noord, met de klok mee
  // wereld: noord = -Z, oost = +X
  return new THREE.Vector3(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt)).normalize();
}

export async function createRenderer(canvas, opts = {}) {
  const forceWebGL = params.has('webgl') || opts.forceWebGL;
  let quality = params.get('q') || opts.quality || 'high';
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL, powerPreference: 'high-performance' });
  await renderer.init();
  const isWebGPU = !!renderer.backend?.isWebGPUBackend;
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality === 'high' ? 1.5 : 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.75;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.2, 3000);
  camera.position.set(30, 2, 10);

  // ---------- lucht en zon ----------
  const hour = parseFloat(params.get('time') || opts.hour || 15.3);
  const sunDir = sunDirection(hour);
  const sky = new SkyMesh();
  sky.scale.setScalar(2600);
  sky.turbidity.value = 3.2;
  sky.rayleigh.value = 1.4;
  sky.mieCoefficient.value = 0.004;
  sky.mieDirectionalG.value = 0.82;
  sky.sunPosition.value.copy(sunDir);
  sky.frustumCulled = false;
  scene.add(sky);

  const sun = new THREE.DirectionalLight(0xffe6c4, 3.4);
  sun.position.copy(sunDir).multiplyScalar(400);
  sun.castShadow = true;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  let csm = null;
  function setupShadows() {
    if (quality === 'low') {
      sun.shadow.mapSize.set(2048, 2048);
      Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 1, far: 900 });
      delete sun.shadow.shadowNode;
      csm = null;
    } else {
      sun.shadow.mapSize.set(2048, 2048);
      csm = new CSMShadowNode(sun, { cascades: quality === 'high' ? 4 : 3, maxFar: 420, mode: 'practical', lightMargin: 220 });
      csm.fade = true;
      sun.shadow.shadowNode = csm;
    }
  }
  setupShadows();

  const hemi = new THREE.HemisphereLight(0xe6e2da, 0xc49e70, 0.45);
  scene.add(hemi);

  // nevel: warme, stoffige stadslucht
  const haze = new THREE.Color(0xb8c2cc);
  scene.fog = new THREE.FogExp2(haze, 0.0009);

  // omgevingslicht uit de lucht (zonder zonneschijf)
  const pmrem = new THREE.PMREMGenerator(renderer);
  {
    const envScene = new THREE.Scene();
    const envSky = new SkyMesh();
    envSky.scale.setScalar(1000);
    for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) envSky[k].value = sky[k].value;
    envSky.sunPosition.value.copy(sunDir);
    envSky.showSunDisc.value = false;
    envScene.add(envSky);
    // warme bodem zodat reflecties van onderen niet blauw zijn
    const ground = new THREE.Mesh(new THREE.CircleGeometry(900, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9a8a70 }));
    ground.position.y = -5;
    envScene.add(ground);
    const rt = pmrem.fromScene(envScene, 0.02, 1, 3000);
    scene.environment = rt.texture;
    scene.environmentIntensity = 0.18;
  }

  // ---------- nabewerking ----------
  let pipeline = null;
  function setupPost() {
    pipeline?.dispose?.();
    pipeline = null;
    if (quality === 'low') return;
    pipeline = new THREE.RenderPipeline(renderer);
    const scenePass = pass(scene, camera);
    scenePass.setMRT(mrt({ output, normal: normalView }));
    const color = scenePass.getTextureNode('output');
    const depth = scenePass.getTextureNode('depth');
    const nrm = scenePass.getTextureNode('normal');
    const aoPass = ao(depth, nrm, camera);
    aoPass.resolutionScale = quality === 'high' ? 0.75 : 0.5;
    aoPass.radius.value = 1.6;
    aoPass.distanceExponent.value = 1.4;
    aoPass.thickness.value = 2.0;
    const aoTex = aoPass.getTextureNode();
    const lit = vec4(color.rgb.mul(aoTex.r.mul(0.85).add(0.15)), color.a);
    const bl = bloom(lit, 0.12, 0.35, 0.92);
    const composed = lit.add(bl);
    pipeline.outputColorTransform = false;
    pipeline.outputNode = fxaa(renderOutput(composed));
  }
  setupPost();

  if (params.has('direct')) { scene.environmentIntensity = 0; hemi.intensity = 0; }
  const materials = new Materials({ quality });
  scene.userData.materials = materials;

  const api = {
    renderer, scene, camera, sun, sky, materials,
    backend: isWebGPU ? 'WebGPU' : 'WebGL 2',
    get quality() { return quality; },
    render(dt) {
      if (!csm) {
        // eenvoudige schaduwcamera volgt de camera
        const t = camera.position;
        sun.target.position.set(Math.round(t.x / 4) * 4, 0, Math.round(t.z / 4) * 4);
        sun.position.copy(sun.target.position).addScaledVector(sunDir, 400);
      }
      if (pipeline) pipeline.render(); else renderer.render(scene, camera);
    },
    resize(w, h) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (csm?.camera) csm.updateFrustums();
    },
    setQuality(q) {
      if (q === quality) return;
      quality = q;
      renderer.setPixelRatio(Math.min(devicePixelRatio, quality === 'high' ? 1.5 : 1));
      setupShadows();
      setupPost();
    },
  };
  return api;
}
