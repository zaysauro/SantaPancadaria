// Sprite baker page: renders every clip of a character with three.js and
// hands PNG frames back to the Playwright driver (tools/baker/bake.mjs).
import * as THREE from 'three';
import { buildFighter } from './rig.js';
import { clips, applyPose } from './anims.js';
import { CHARS } from './chars.js';
import { PROPS } from './props.js';

const PX_PER_CM = 0.9;      // final sprite resolution
const SS = 2;               // supersampling factor (the packer downsamples)
const VIEW_YAW = -38;       // degrees the fighter is turned towards the camera
const ELEV = 9;             // camera elevation in degrees

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x000000, 0);
document.body.appendChild(renderer.domElement);

function makeScene(H) {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xc4d0ff, 0x4a3a36, 1.7));
  const key = new THREE.DirectionalLight(0xfff0de, 3.1);
  key.position.set(-120, 260, 260);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -H, right: H, top: H * 1.6, bottom: -H * 0.4, near: 1, far: 1200 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.6; key.shadow.radius = 3;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fd6ff, 2.2);
  rim.position.set(200, 160, -260);
  scene.add(rim);
  const rim2 = new THREE.DirectionalLight(0xff9ad0, 0.9);
  rim2.position.set(-260, 120, -200);
  scene.add(rim2);
  const fill = new THREE.DirectionalLight(0xffffff, 1.1);
  fill.position.set(220, 60, 200);
  scene.add(fill);
  return scene;
}

/** Bakes one character. Returns { size:[w,h], pivot:[x,y], frames:{ name: [dataURL...] } } at SS resolution. */
async function bake(id, only) {
  const spec = CHARS[id];
  const fig = buildFighter(spec);
  const H = fig.H;
  const scene = makeScene(H);
  const holder = new THREE.Object3D();
  holder.rotation.y = THREE.MathUtils.degToRad(VIEW_YAW);
  holder.add(fig.root);
  scene.add(holder);

  const Wcm = H * 2.3, top = H * 1.25, bottom = -H * 0.07;
  const w = Math.round(Wcm * PX_PER_CM * SS), h = Math.round((top - bottom) * PX_PER_CM * SS);
  renderer.setSize(w, h, false);
  const cam = new THREE.OrthographicCamera(-Wcm / 2, Wcm / 2, top, bottom, 1, 4000);
  const el = THREE.MathUtils.degToRad(ELEV);
  cam.position.set(0, Math.sin(el) * 1500, Math.cos(el) * 1500);
  cam.lookAt(0, 0, 0);
  // re-centre the frustum vertically around the ground after tilting
  cam.updateMatrixWorld();
  const pv = new THREE.Vector3(0, 0, 0).project(cam);
  const pivot = [(pv.x * 0.5 + 0.5) * w, (1 - (pv.y * 0.5 + 0.5)) * h];

  const all = clips(spec.style ?? {});
  const box = new THREE.Box3();
  const pel = new THREE.Vector3();
  const out = {};
  for (const [name, poses] of Object.entries(all)) {
    if (only && !only.includes(name)) continue;
    out[name] = [];
    for (const pose of poses) {
      applyPose(fig, pose);
      fig.root.position.set(pose.dx ?? 0, 0, 0);
      fig.root.updateMatrixWorld(true);
      // centre fallen bodies on the pivot so the shadow stays under them
      const pitch = Math.abs(pose.pitch ?? 0);
      if (pitch > 5) {
        fig.J.pelvis.getWorldPosition(pel);
        holder.worldToLocal(pel);
        fig.root.position.x -= pel.x * Math.min(1, pitch / 70) * 0.8;
        fig.root.updateMatrixWorld(true);
      }
      box.setFromObject(fig.root);
      fig.root.position.y = -box.min.y + (pose.lift ?? 0);
      renderer.render(scene, cam);
      out[name].push(renderer.domElement.toDataURL('image/png'));
    }
  }
  return { size: [w, h], pivot, ss: SS, height: H, frames: out };
}

/** Bakes street props at the in-game scale (0.72 px/cm) x SS. */
async function bakeProps(only) {
  const PX = 0.72 * SS, out = {};
  for (const [name, make] of Object.entries(PROPS)) {
    if (only && !only.includes(name)) continue;
    const obj = make();
    const scene = makeScene(300);
    const holder = new THREE.Object3D(); holder.rotation.y = THREE.MathUtils.degToRad(-16); holder.add(obj); scene.add(holder);
    holder.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(holder);
    const size = b.getSize(new THREE.Vector3());
    const pad = 20;
    const wcm = Math.max(size.x, size.z) * 1.15 + pad * 2, hcm = size.y + pad * 2 + 30;
    const w = Math.round(wcm * PX), h = Math.round(hcm * PX);
    renderer.setSize(w, h, false);
    const cam = new THREE.OrthographicCamera(-wcm / 2, wcm / 2, size.y + pad + 10, -pad - 20, 1, 5000);
    const el = THREE.MathUtils.degToRad(ELEV + 3);
    cam.position.set((b.min.x + b.max.x) / 2, Math.sin(el) * 2000, Math.cos(el) * 2000);
    cam.lookAt((b.min.x + b.max.x) / 2, 0, 0);
    cam.updateMatrixWorld();
    renderer.render(scene, cam);
    const pv = new THREE.Vector3((b.min.x + b.max.x) / 2, 0, 0).project(cam);
    out[name] = { url: renderer.domElement.toDataURL('image/png'), pivot: [(pv.x * 0.5 + 0.5) * w, (1 - (pv.y * 0.5 + 0.5)) * h] };
  }
  return out;
}

window.bakeProps = bakeProps;
window.bake = bake;
window.CHAR_IDS = Object.keys(CHARS);
window.bakerReady = true;
