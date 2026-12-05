// Sprite baker page: renders every clip of a character with three.js and
// hands PNG frames back to the Playwright driver (tools/baker/bake.mjs).
import * as THREE from 'three';
import { buildFighter } from './rig.js';
import { clips, applyPose } from './anims.js';
import { CHARS } from './chars.js';
import { PROPS } from './props.js';

const PX_PER_CM = 0.72;     // final sprite resolution: 1 art pixel = 1 game pixel
const SS = 4;               // supersampling factor (the packer box-filters down to pixel art)
const VIEW_YAW = -38;       // degrees the fighter is turned towards the camera
const ELEV = 9;             // camera elevation in degrees

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;   // flat palette colours, no filmic desaturation
renderer.shadowMap.enabled = false;   // cast shadows read as noise at sprite size (and acne on toon bands)
renderer.shadowMap.type = THREE.BasicShadowMap; // hard cast shadows = clean pixel-art shapes
renderer.setClearColor(0x000000, 0);
document.body.appendChild(renderer.domElement);

// Depth pass (no AA): view depth packed in R/G, read by the packer to draw the
// inner lines a pixel artist puts where one shape overlaps another.
const dRenderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
dRenderer.setPixelRatio(1);
dRenderer.outputColorSpace = THREE.LinearSRGBColorSpace;
dRenderer.setClearColor(0x000000, 0);
const depthMat = new THREE.ShaderMaterial({
  uniforms: { uNear: { value: 1200 }, uRange: { value: 600 } },
  vertexShader: 'varying float vZ; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vZ = -mv.z; gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'uniform float uNear; uniform float uRange; varying float vZ; void main(){ float d = clamp((vZ-uNear)/uRange,0.0,1.0)*65535.0; float hi = floor(d/256.0); gl_FragColor = vec4(hi/255.0, (d-hi*256.0)/255.0, 0.0, 1.0); }',
});
function depthShot(scene, cam, w, h, near, range) {
  dRenderer.setSize(w, h, false);
  depthMat.uniforms.uNear.value = near; depthMat.uniforms.uRange.value = range;
  const prev = scene.overrideMaterial; scene.overrideMaterial = depthMat;
  dRenderer.render(scene, cam);
  scene.overrideMaterial = prev;
  return dRenderer.domElement.toDataURL('image/png');
}

/** Swaps any non-toon material (glass, printed signs) for a banded toon one. */
function toonify(obj) {
  obj.traverse(o => {
    if (!o.isMesh || o.material.isMeshToonMaterial) return;
    const m = o.material;
    const t = new THREE.MeshToonMaterial({ color: m.color ?? new THREE.Color('#fff'), map: m.map ?? null, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, side: m.side });
    if (m.emissive) { t.emissive = m.emissive; t.emissiveIntensity = m.emissiveIntensity; t.emissiveMap = m.emissiveMap ?? null; }
    o.material = t;
  });
}

function makeScene(H) {
  // Lighting tuned for the 16-bit look: warm key, cool purple ambient (shadows
  // shift hue instead of going grey) and a cyan rim that reads as a 1px highlight.
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xd4ccf2, 0x5a3c5c, 1.15));
  const key = new THREE.DirectionalLight(0xfff1dc, 2.3);
  key.position.set(70, 280, 320);
  key.castShadow = !window.NOSHADOW;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -H, right: H, top: H * 1.6, bottom: -H * 0.4, near: 1, far: 1200 });
  key.shadow.bias = -0.001; key.shadow.normalBias = 1.2;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fe2ff, 1.1);
  rim.position.set(220, 140, -240);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffd8e8, 0.35);
  fill.position.set(240, 40, 200);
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
  const ppc = PX_PER_CM * (spec.px ?? 1);   // big bosses are baked larger so they still draw 1:1 (crisp pixels)
  const w = Math.round(Wcm * ppc * SS), h = Math.round((top - bottom) * ppc * SS);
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
  const out = {}, dep = {};
  for (const [name, poses] of Object.entries(all)) {
    if (only && !only.includes(name)) continue;
    out[name] = []; dep[name] = [];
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
      dep[name].push(depthShot(scene, cam, w, h, 1500 - H * 1.8, H * 3.6));
    }
  }
  return { size: [w, h], pivot, ss: SS, height: H * (spec.px ?? 1), frames: out, depth: dep, depthRange: H * 3.6 };
}

/** Bakes street props at the in-game scale (0.72 px/cm) x SS. */
async function bakeProps(only) {
  const PX = 0.72 * SS, out = {};
  for (const [name, make] of Object.entries(PROPS)) {
    if (only && !only.includes(name)) continue;
    const obj = make();
    toonify(obj);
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
    const url = renderer.domElement.toDataURL('image/png');
    const ext = Math.max(size.x, size.y, size.z) * 1.5;
    out[name] = { url, durl: depthShot(scene, cam, w, h, 2000 - ext, ext * 2), drange: ext * 2, pivot: [(pv.x * 0.5 + 0.5) * w, (1 - (pv.y * 0.5 + 0.5)) * h] };
  }
  return out;
}

window.bakeProps = bakeProps;
window.bake = bake;
window.CHAR_IDS = Object.keys(CHARS);
window.bakerReady = true;
