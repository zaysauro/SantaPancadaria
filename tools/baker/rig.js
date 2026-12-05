// Procedural 3D fighter rig for the sprite baker.
// Units are centimetres. The fighter faces +X, up is +Y, its right side is +Z
// (towards the camera). Every limb segment hangs along -Y in its own frame.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const D = THREE.MathUtils.degToRad;
const texCache = new Map();

/** Grey-scale fabric/skin detail textures, multiplied with the material colour. */
function fabric(kind) {
  if (texCache.has(kind)) return texCache.get(kind);
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const img = g.createImageData(256, 256);
  let seed = 1234 + kind.length * 77;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    let v = 0.86 + rnd() * 0.1;
    if (kind === 'denim') v = 0.78 + 0.16 * (((x + y) % 6) < 3 ? 1 : 0.4) + rnd() * 0.08;
    if (kind === 'knit') v = 0.84 + 0.08 * Math.sin(x * 0.9) + rnd() * 0.07;
    if (kind === 'leather') v = 0.9 + rnd() * 0.05 - (rnd() < 0.02 ? 0.12 : 0);
    if (kind === 'skin') v = 0.94 + rnd() * 0.05;
    if (kind === 'canvas') v = 0.82 + 0.1 * ((x % 4 < 2) !== (y % 4 < 2) ? 1 : 0) + rnd() * 0.06;
    const i = (y * 256 + x) * 4, b = Math.round(Math.min(1, v) * 255);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = b; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(kind, t);
  return t;
}

/** Rendering style: 'toon' gives the flat, banded look of the 16-bit sheets. */
export const STYLE = { toon: true };
let ramp = null;
function toonRamp() {
  if (ramp) return ramp;
  // 3 hard light bands: core shadow, mid tone, lit
  const data = new Uint8Array([100, 100, 100, 255, 182, 182, 182, 255, 255, 255, 255, 255]);
  ramp = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.generateMipmaps = false; ramp.needsUpdate = true;
  return ramp;
}

export function mat(color, kind = 'cotton', o = {}) {
  let m;
  if (STYLE.toon) {
    m = new THREE.MeshToonMaterial({ color: new THREE.Color(color), gradientMap: toonRamp() });
    if (o.metal) m.color.multiplyScalar(1.05);
  } else {
    m = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color), roughness: o.rough ?? (kind === 'leather' ? 0.45 : kind === 'skin' ? 0.62 : 0.86),
      metalness: o.metal ?? 0, map: fabric(kind), bumpMap: fabric(kind), bumpScale: kind === 'skin' ? 0.2 : 0.8,
    });
  }
  if (o.emissive) { m.emissive = new THREE.Color(o.emissive); m.emissiveIntensity = o.ei ?? 1; }
  return m;
}

/** Surface of revolution hanging down from y=0 to y=-len: radius r1 at the top, r2 at the bottom, rounded ends. */
export function taper(r1, r2, len, opts = {}) {
  const pts = [];
  const capTop = opts.capTop ?? true, capBot = opts.capBot ?? true;
  const n = 7;
  if (capTop) for (let i = 0; i <= n; i++) { const a = (Math.PI / 2) * (i / n); pts.push(new THREE.Vector2(Math.sin(a) * r1, Math.cos(a) * r1 * 0.9)); }
  else pts.push(new THREE.Vector2(0.001, 0), new THREE.Vector2(r1, 0));
  const mid = opts.bulge ?? 0;
  for (let i = 1; i < 6; i++) { const t = i / 6; const r = r1 + (r2 - r1) * t + Math.sin(t * Math.PI) * mid; pts.push(new THREE.Vector2(r, -len * t)); }
  if (capBot) for (let i = 0; i <= n; i++) { const a = (Math.PI / 2) * (i / n); pts.push(new THREE.Vector2(Math.cos(a) * r2, -len - Math.sin(a) * r2 * 0.9)); }
  else pts.push(new THREE.Vector2(r2, -len), new THREE.Vector2(0.001, -len));
  const g = new THREE.LatheGeometry(pts, 20);
  g.computeVertexNormals();
  return g;
}

/** Lathe from an explicit [radius, y] profile (y descending). */
export function profile(prof, segs = 24) {
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y)), segs);
  g.computeVertexNormals();
  return g;
}

export function sphere(r, ws = 20, hs = 14, phiStart = 0, phiLen = Math.PI * 2, thetaStart = 0, thetaLen = Math.PI) {
  return new THREE.SphereGeometry(r, ws, hs, phiStart, phiLen, thetaStart, thetaLen);
}
export function rbox(w, h, d, r = 1.5) { return new RoundedBoxGeometry(w, h, d, 3, r); }

export function mesh(geo, material, parent, pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(...pos); m.scale.set(...scale); m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}

function joint(parent, name, pos) {
  const j = new THREE.Object3D(); j.name = name; j.position.set(...pos); parent.add(j); return j;
}

/**
 * Builds the skeleton and dresses it according to a character spec.
 * Returns { root, joints, spec, H }.
 */
export function buildFighter(spec) {
  const H = spec.height ?? 178;
  const k = H / 178;                                    // proportional scale
  const b = { shoulder: 1, chest: 1, belly: 0, arm: 1, leg: 1, neck: 1, head: 1, hips: 1, ...spec.build };
  const root = new THREE.Object3D();
  const J = {};
  const legLen = 82 * k * (spec.legScale ?? 1);
  const thighL = legLen * 0.5, shinL = legLen * 0.45;
  J.body = joint(root, 'body', [0, 0, 0]);            // whole-body pitch/yaw (knockdowns, spins)
  J.pelvis = joint(J.body, 'pelvis', [0, legLen + 6 * k, 0]);
  J.spine = joint(J.pelvis, 'spine', [0, 11 * k, 0]);
  J.chest = joint(J.spine, 'chest', [0, 19 * k, 0]);
  J.neck = joint(J.chest, 'neck', [0.5 * k, 25 * k, 0]);
  J.head = joint(J.neck, 'head', [0.8 * k, 7 * k * b.neck, 0]);
  const shW = 20.5 * k * b.shoulder;
  for (const s of ['l', 'r']) {
    const z = s === 'r' ? 1 : -1;
    J[s + 'Sh'] = joint(J.chest, s + 'Sh', [-0.5 * k, 20.5 * k, z * shW]);
    J[s + 'El'] = joint(J[s + 'Sh'], s + 'El', [0, -28 * k, 0]);
    J[s + 'Hand'] = joint(J[s + 'El'], s + 'Hand', [0, -25 * k, 0]);
    J[s + 'Hip'] = joint(J.pelvis, s + 'Hip', [0, -2 * k, z * 9.5 * k * b.hips]);
    J[s + 'Kn'] = joint(J[s + 'Hip'], s + 'Kn', [0, -thighL, 0]);
    J[s + 'An'] = joint(J[s + 'Kn'], s + 'An', [0, -shinL, 0]);
  }
  J.hair = joint(J.head, 'hair', [-6 * k, 6 * k, 0]);
  dress(spec, J, k, b, { thighL, shinL });
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, J, spec, H, k };
}

function dress(spec, J, k, b, L) {
  const skin = mat(spec.skin, 'skin');
  const top = spec.top, legs = spec.legs, shoes = spec.shoes;
  const topMat = mat(top.color, top.fabric ?? (top.type === 'jacket' ? 'leather' : 'knit'));
  const trimMat = mat(top.trim ?? top.color, 'knit');
  const legMat = mat(legs.color, legs.fabric ?? (legs.type === 'jeans' || legs.type === 'shorts' ? 'denim' : 'canvas'));
  const bulk = top.bulk ?? 1.0;

  // ---------------- torso ----------------
  const cw = 17.2 * k * b.chest * bulk, belly = b.belly;
  // chest (from chest joint up to shoulders)
  const chestG = profile([[0, 27 * k], [cw * 0.55, 26.5 * k], [cw * 0.98, 22.5 * k], [cw * 1.04, 15 * k], [cw * (0.94 + belly * 0.1), 6 * k], [cw * (0.86 + belly * 0.2), 0], [cw * (0.84 + belly * 0.25), -3 * k]]);
  const torsoDepth = 0.7 + belly * 0.15;
  mesh(chestG, top.type === 'tank' || top.type === 'none' ? skin : topMat, J.chest, [0, 0, 0], [torsoDepth, 1, 1]);
  // abdomen
  const abG = profile([[cw * (0.86 + belly * 0.25), 3 * k], [cw * (0.84 + belly * 0.45), -6 * k], [cw * (0.84 + belly * 0.4), -13 * k], [cw * 0.82, -18 * k], [0, -19 * k]]);
  const abMat = top.type === 'crop' ? skin : topMat;
  mesh(abG, abMat, J.chest, [belly * 2 * k, 0, 0], [torsoDepth + belly * 0.25, 1, 1]);
  if (top.type === 'tank') {
    // tank top over a skin torso
    const tankG = profile([[cw * 0.5, 17 * k], [cw * 1.0, 14 * k], [cw * (0.95 + belly * 0.1), 6 * k], [cw * (0.88 + belly * 0.2), 0], [cw * (0.86 + belly * 0.45), -6 * k], [cw * (0.86 + belly * 0.4), -13 * k], [cw * 0.84, -18 * k], [0, -19 * k]]);
    mesh(tankG, topMat, J.chest, [belly * 2 * k, 0, 0], [(torsoDepth + 0.04) * 1.03, 1, 1.03]);
  }
  // hoodie: kangaroo pocket, hood, waistband, drawstrings
  if (top.type === 'hoodie') {
    mesh(rbox(9 * k, 10 * k, cw * 1.25, 2 * k), trimMat, J.chest, [cw * torsoDepth * 0.82 + belly * 3 * k, -10 * k, 0], [0.35, 1, 1]);
    mesh(new THREE.TorusGeometry(cw * 0.55, 4.2 * k, 10, 20, Math.PI * 1.4), topMat, J.chest, [-3 * k, 24 * k, 0], [1, 0.75, 1], [Math.PI / 2, 0, Math.PI * 0.8]);
    mesh(taper(cw * 0.85, cw * 0.85, 3.5 * k, { capTop: false, capBot: false }), trimMat, J.chest, [belly * 2 * k, -16 * k, 0], [torsoDepth + 0.05 + belly * 0.25, 1, 1.04]);
    const strMat = mat(top.strings ?? '#e8e8e8', 'cotton');
    for (const z of [-3, 3]) mesh(taper(0.45 * k, 0.45 * k, 11 * k), strMat, J.chest, [cw * torsoDepth * 0.95, 22 * k, z * k], [1, 1, 1], [0, 0, D(8)]);
  }
  if (top.type === 'jacket' || top.type === 'coat' || top.type === 'suit' || top.type === 'vest') {
    // open front with an inner shirt stripe
    const inner = mat(top.inner ?? '#1a1a1a', 'cotton');
    mesh(rbox(3 * k, 26 * k, cw * 0.55, 1 * k), inner, J.chest, [cw * torsoDepth * 0.93, 10 * k, 0]);
    mesh(rbox(3 * k, 18 * k, cw * 0.42, 1 * k), inner, J.chest, [cw * torsoDepth * 0.92 + belly * 4 * k, -8 * k, 0]);
    // collar / lapels
    mesh(new THREE.TorusGeometry(cw * 0.42, 2.4 * k, 8, 16, Math.PI * 1.2), trimMat, J.chest, [0, 23.5 * k, 0], [1.0, 0.8, 1], [Math.PI / 2, 0, Math.PI * 0.9]);
    if (top.type === 'coat') mesh(profile([[cw * 0.86, 0], [cw * 0.98, -14 * k], [cw * 1.12, -36 * k], [cw * 1.1, -37 * k]]), topMat, J.pelvis, [0, 6 * k, 0], [torsoDepth + 0.1, 1, 1.02]);
  }
  if (top.type === 'overalls') {
    const bib = mat(top.bib ?? top.color, 'canvas');
    mesh(rbox(3 * k, 18 * k, cw * 1.0, 1 * k), bib, J.chest, [cw * torsoDepth * 0.9 + belly * 3 * k, 2 * k, 0]);
    for (const z of [-1, 1]) mesh(rbox(2 * k, 26 * k, 3 * k, 0.8 * k), bib, J.chest, [cw * torsoDepth * 0.6, 12 * k, z * cw * 0.5], [1, 1, 1], [0, 0, D(-8)]);
  }
  if (top.chain) {
    const gold = mat(top.chain, 'leather', { metal: 0.9, rough: 0.25 });
    mesh(new THREE.TorusGeometry(cw * 0.5, 0.9 * k, 6, 24), gold, J.chest, [3 * k, 19 * k, 0], [1, 1, 1], [Math.PI / 2 - 0.5, 0, 0]);
  }
  // crossbody strap + bag
  if (spec.strap) {
    const sm = mat(spec.strap.color, 'leather');
    const strap = new THREE.Mesh(new THREE.TorusGeometry(cw * 1.02, 1.1 * k, 6, 32), sm);
    strap.scale.set(torsoDepth * 1.05, 1.15, 1); strap.rotation.set(0, Math.PI / 2, D(-32)); strap.position.set(0, 7 * k, 0);
    J.chest.add(strap);
    mesh(rbox(5 * k, 9 * k, 12 * k, 2 * k), mat(spec.strap.bag ?? spec.strap.color, 'leather'), J.chest, [cw * torsoDepth * 0.95, -6 * k, -5 * k], [1, 1, 1], [0.3, 0, D(-20)]);
  }
  if (spec.vest) {
    const vm = mat(spec.vest, 'canvas');
    mesh(chestG, vm, J.chest, [0.5 * k, -1 * k, 0], [torsoDepth * 1.18, 0.86, 1.12]);
  }

  // ---------------- pelvis / hips ----------------
  const hw = 15.2 * k * b.hips;
  const hipG = profile([[hw * 0.88, 9 * k], [hw * 1.0, 3 * k], [hw * 1.02, -4 * k], [hw * 0.7, -10 * k], [0, -11 * k]]);
  const shorts = legs.type === 'shorts';
  mesh(hipG, legMat, J.pelvis, [0, 0, 0], [0.72 + belly * 0.12, 1, 1]);
  if (legs.belt) mesh(taper(hw * 1.02, hw * 1.02, 2.4 * k, { capTop: false, capBot: false }), mat(legs.belt, 'leather'), J.pelvis, [0, 8.5 * k, 0], [0.74 + belly * 0.12, 1, 1]);

  // ---------------- head ----------------
  const hs = k * b.head * 1.2;            // chunky 16-bit proportions: big head
  const headMat = skin;
  mesh(sphere(10.2 * hs, 28, 20), headMat, J.head, [0.6 * hs, 10.5 * hs, 0], [1.0, 1.12, 0.84]);
  // jaw
  mesh(sphere(7.4 * hs, 20, 14), headMat, J.head, [3.0 * hs, 4.8 * hs, 0], [1.05, 0.85, 0.95]);
  // nose
  mesh(sphere(1.7 * hs, 10, 8), headMat, J.head, [10.4 * hs, 8.6 * hs, 0], [1.1, 1.4, 0.9]);
  // ears
  for (const z of [-1, 1]) mesh(sphere(2.2 * hs, 10, 8), headMat, J.head, [-0.5 * hs, 9.5 * hs, z * 8.4 * hs], [0.6, 1.1, 0.4]);
  // eyes and brows
  const eyeMat = mat('#1a120e', 'leather', { rough: 0.2 });
  const whiteMat = mat('#efe9e2', 'skin', { rough: 0.3 });
  const browMat = mat(spec.face?.brows ?? '#2a1a12', 'cotton');
  for (const z of [-1, 1]) {
    // sprite-scale eyes: a solid dark oval reads as the 1x2 px eye of the 2D sheets
    if (!STYLE.toon) mesh(sphere(1.25 * hs, 10, 8), whiteMat, J.head, [8.2 * hs, 11.4 * hs, z * 3.4 * hs], [0.6, 0.8, 1.1]);
    mesh(sphere(STYLE.toon ? 1.2 * hs : 0.8 * hs, 8, 6), eyeMat, J.head, [8.6 * hs, 11.2 * hs, z * 3.3 * hs], STYLE.toon ? [0.6, 1.25, 0.85] : [1, 1, 1]);
    mesh(rbox(1.2 * hs, STYLE.toon ? 1.6 * hs : 1.0 * hs, 3.8 * hs, 0.4 * hs), browMat, J.head, [8.6 * hs, 13.6 * hs, z * 3.5 * hs], [1, 1, 1], [z * D(spec.face?.browAngle ?? 8), 0, 0]);
  }
  // mouth
  mesh(rbox(0.8 * hs, 0.7 * hs, 3.4 * hs, 0.3 * hs), mat('#6a2a24', 'skin'), J.head, [9.4 * hs, 4.9 * hs, 0]);
  const f = spec.face ?? {};
  if (f.beard) {
    const bm = mat(f.beardColor ?? '#22160f', 'knit');
    if (f.beard === 'goatee' || f.beard === 'full') mesh(sphere(4.2 * hs, 14, 10), bm, J.head, [7.6 * hs, 2.6 * hs, 0], [0.8, 1.0, 0.9]);
    if (f.beard === 'full' || f.beard === 'stubble') mesh(sphere(7.7 * hs, 20, 14, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), bm, J.head, [3.0 * hs, 5.6 * hs, 0], [1.08, 0.9, 1.0]);
    if (f.beard === 'goatee' || f.beard === 'mustache' || f.beard === 'full') mesh(rbox(1.6 * hs, 1.4 * hs, 5.2 * hs, 0.6 * hs), bm, J.head, [9.4 * hs, 6.3 * hs, 0]);
  }
  if (f.glasses || f.shades) {
    const gm = mat(f.glassesColor ?? '#0e0e10', 'leather', { rough: 0.3, metal: 0.4 });
    for (const z of [-1, 1]) {
      if (f.shades) mesh(rbox(1.0 * hs, 2.6 * hs, 4.0 * hs, 0.8 * hs), mat(f.shades, 'leather', { rough: 0.1, metal: 0.6 }), J.head, [9.4 * hs, 11.4 * hs, z * 3.4 * hs]);
      else mesh(new THREE.TorusGeometry(2.1 * hs, STYLE.toon ? 0.62 * hs : 0.35 * hs, 6, 16), gm, J.head, [9.6 * hs, 11.4 * hs, z * 3.4 * hs], [1, 0.85, 1], [0, Math.PI / 2, 0]);
    }
    mesh(rbox(0.5 * hs, 0.5 * hs, 2.2 * hs, 0.2 * hs), gm, J.head, [9.8 * hs, 11.8 * hs, 0]);
    for (const z of [-1, 1]) mesh(rbox(9 * hs, 0.5 * hs, 0.5 * hs, 0.2 * hs), gm, J.head, [5 * hs, 12 * hs, z * 6.4 * hs]);
  }
  hairAndHat(spec, J, hs, k);

  // ---------------- neck ----------------
  mesh(taper(5.0 * k * b.neck, 5.6 * k * b.neck, 8 * k, { capTop: true, capBot: true }), skin, J.neck, [0, 8 * k, 0], [0.95, 1, 1]);

  // ---------------- arms ----------------
  const sleeve = top.type === 'tank' || top.type === 'none' || top.type === 'vest' ? 'none' : top.sleeves ?? 'long';
  const ar = 6.5 * k * b.arm;
  for (const s of ['l', 'r']) {
    // deltoid
    mesh(sphere(ar * 1.35, 16, 12), sleeve === 'none' ? skin : topMat, J[s + 'Sh'], [0, -1 * k, 0]);
    const upMat = sleeve === 'none' ? skin : topMat;
    mesh(taper(ar * (sleeve === 'none' ? 1.1 : 1.25) * bulk, ar * (sleeve === 'none' ? 0.9 : 1.1) * bulk, 26 * k, { bulge: sleeve === 'none' ? ar * 0.15 : 0 }), upMat, J[s + 'Sh'], [0, -1 * k, 0]);
    const loMat = sleeve === 'long' ? topMat : skin;
    mesh(taper(ar * (sleeve === 'long' ? 1.12 * bulk : 0.95), ar * (sleeve === 'long' ? 0.95 * bulk : 0.72), 23 * k), loMat, J[s + 'El'], [0, 0, 0]);
    if (sleeve === 'short') mesh(taper(ar * 1.32 * bulk, ar * 1.3 * bulk, 9 * k, { capBot: false }), topMat, J[s + 'Sh'], [0, -1 * k, 0]);
    if (sleeve === 'long' && top.cuff !== false) mesh(taper(ar * 0.92, ar * 0.92, 3.5 * k, { capTop: false, capBot: false }), trimMat, J[s + 'El'], [0, -20 * k, 0]);
    // fist
    const handMat = spec.gloves ? mat(spec.gloves, 'leather') : skin;
    mesh(rbox(10.6 * k * b.arm, 9.6 * k, 8.8 * k * b.arm, 3 * k), handMat, J[s + 'Hand'], [0.6 * k, -4.6 * k, 0], [1.18, 1.18, 1.18]);
    mesh(rbox(3.4 * k, 5 * k, 3.4 * k, 1.4 * k), handMat, J[s + 'Hand'], [5 * k, -2.6 * k, (s === 'r' ? -1 : 1) * 2.8 * k], [1.18, 1.18, 1.18], [0, 0, D(-30)]);
  }

  // ---------------- legs ----------------
  const lr = 9.4 * k * b.leg;
  const baggy = legs.baggy ?? 1;
  for (const s of ['l', 'r']) {
    if (shorts) {
      mesh(taper(lr * 1.18 * baggy, lr * 1.12 * baggy, 17 * k, { capBot: false }), legMat, J[s + 'Hip'], [0, 1 * k, 0]);
      mesh(taper(lr * 0.98, lr * 0.74, L.thighL), skin, J[s + 'Hip'], [0, 0, 0]);
      mesh(taper(lr * 0.74, lr * 0.5, L.shinL, { bulge: lr * 0.12 }), skin, J[s + 'Kn'], [0, 0, 0]);
      mesh(sphere(lr * 0.7, 14, 10), skin, J[s + 'Kn'], [0, 0, 0]);
      if (legs.socks) mesh(taper(lr * 0.56, lr * 0.52, 7 * k, { capTop: false }), mat(legs.socks, 'knit'), J[s + 'An'], [0, 6 * k, 0]);
    } else if (legs.type === 'leggings') {
      mesh(taper(lr * 1.0, lr * 0.74, L.thighL), legMat, J[s + 'Hip'], [0, 0, 0]);
      mesh(taper(lr * 0.74, lr * 0.5, L.shinL, { bulge: lr * 0.12 }), legMat, J[s + 'Kn'], [0, 0, 0]);
      mesh(sphere(lr * 0.7, 14, 10), legMat, J[s + 'Kn'], [0, 0, 0]);
    } else {
      mesh(taper(lr * 1.08 * baggy, lr * 0.86 * baggy, L.thighL + 2 * k), legMat, J[s + 'Hip'], [0, 1 * k, 0]);
      mesh(taper(lr * 0.88 * baggy, lr * 0.78 * baggy, L.shinL - 1 * k, { capBot: false }), legMat, J[s + 'Kn'], [0, 0, 0]);
      // stacked cuff over the shoe
      mesh(taper(lr * 0.8 * baggy, lr * 0.84 * baggy, 4 * k, { capTop: false }), legMat, J[s + 'An'], [0.5 * k, 3 * k, 0]);
      if (legs.stripe) mesh(rbox(1 * k, L.thighL + L.shinL, 1.2 * k, 0.4 * k), mat(legs.stripe, 'cotton'), J[s + 'Hip'], [0, -(L.thighL) * 0.5, (s === 'r' ? 1 : -1) * lr * 0.95 * baggy]);
    }
    // shoe: sole + upper + toe cap
    const up = mat(shoes.upper, shoes.type === 'boot' ? 'leather' : 'canvas'), sole = mat(shoes.sole ?? '#e9e9e9', 'leather', { rough: 0.7 });
    const boot = shoes.type === 'boot';
    mesh(rbox(29 * k, 4.4 * k, 12.4 * k, 1.8 * k), sole, J[s + 'An'], [5 * k, -7.2 * k, 0]);
    mesh(rbox(25 * k, boot ? 14 * k : 10 * k, 11.6 * k, 4 * k), up, J[s + 'An'], [4 * k, boot ? -0.8 * k : -2.2 * k, 0]);
    mesh(sphere(5.8 * k, 12, 10), up, J[s + 'An'], [14.5 * k, -3.4 * k, 0], [1.3, 0.8, 1.0]);
    if (shoes.accent) mesh(rbox(10 * k, 1.2 * k, 10.4 * k, 0.5 * k), mat(shoes.accent, 'leather'), J[s + 'An'], [5 * k, -2.6 * k, 0], [1, 1, 1], [0, 0, D(-12)]);
  }
}

function hairAndHat(spec, J, hs, k) {
  const h = spec.hair ?? { type: 'short' };
  const hm = mat(h.color ?? '#20140e', 'knit', { rough: 0.6 });
  const headC = [0.6 * hs, 10.5 * hs, 0];
  const scalp = (thetaLen = 0.5, sx = 1.04, sy = 1.15, sz = 0.9, offX = -0.4) => mesh(sphere(10.6 * hs, 28, 18, 0, Math.PI * 2, 0, Math.PI * thetaLen), hm, J.head, [headC[0] + offX * hs, headC[1] + 0.3 * hs, 0], [sx, sy, sz], [0, 0, D(14)]);
  switch (h.type) {
    case 'bald': break;
    case 'buzz': scalp(0.42, 1.02, 1.13, 0.87); break;
    case 'short': scalp(0.46); mesh(sphere(10.4 * hs, 20, 14), hm, J.head, [headC[0] - 2.2 * hs, headC[1] - 0.5 * hs, 0], [0.9, 1.08, 0.9]); break;
    case 'slick': scalp(0.47, 1.06, 1.17, 0.9); mesh(sphere(10 * hs, 20, 14), hm, J.head, [headC[0] - 2.5 * hs, headC[1] + 0.5 * hs, 0], [1.0, 1.0, 0.88]); break;
    case 'mohawk': scalp(0.38, 1.0, 1.1, 0.86); mesh(rbox(20 * hs, 7 * hs, 3 * hs, 1.4 * hs), mat(h.crest ?? '#c03bff', 'knit'), J.head, [headC[0] - 1 * hs, headC[1] + 10 * hs, 0], [1, 1, 1], [0, 0, D(-8)]); break;
    case 'spiky': {
      scalp(0.5, 1.06, 1.18, 0.92);
      for (let i = 0; i < 9; i++) {
        const a = (i / 8) * Math.PI - Math.PI / 2;
        const cone = new THREE.ConeGeometry(2.6 * hs, 9 * hs, 6);
        mesh(cone, hm, J.head, [headC[0] - 2 * hs + Math.sin(a) * 2 * hs, headC[1] + 9 * hs, Math.cos(a) * 6 * hs], [1, 1, 1], [Math.cos(a) * 0.5, 0, D(30) + Math.sin(a) * 0.3]);
      }
      break;
    }
    case 'ponytail': case 'long': case 'bun': {
      scalp(0.55, 1.07, 1.17, 0.94);
      mesh(sphere(10.7 * hs, 22, 16), hm, J.head, [headC[0] - 2.6 * hs, headC[1] - 0.6 * hs, 0], [0.92, 1.1, 0.95]);
      if (h.type === 'long') {
        // long wavy hair hanging from the back of the head (its own joint for secondary motion)
        const len = (h.length ?? 40) * k;
        const hairG = profile([[0.001, 4 * hs], [9 * hs, 2 * hs], [10.5 * hs, -6 * hs], [11 * hs, -len * 0.45], [10 * hs, -len * 0.8], [7 * hs, -len], [0.001, -len - 1]], 18);
        mesh(hairG, hm, J.hair, [0, 0, 0], [0.52, 1, 1.15]);
        for (const z of [-1, 1]) mesh(taper(3.4 * hs, 2.2 * hs, 22 * hs), hm, J.head, [2.2 * hs, 13 * hs, z * 9 * hs], [0.75, 1, 0.8], [z * D(-6), 0, D(4)]);
        // fringe
        mesh(sphere(8 * hs, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.35), hm, J.head, [5.6 * hs, 16.6 * hs, 0], [0.9, 0.7, 1.0], [0, 0, D(-38)]);
      } else if (h.type === 'ponytail') {
        mesh(taper(3.6 * hs, 1.6 * hs, (h.length ?? 30) * k, { bulge: 2 * hs }), hm, J.hair, [0, 2 * hs, 0], [1, 1, 1], [0, 0, D(-20)]);
      } else {
        mesh(sphere(5 * hs, 14, 10), hm, J.head, [headC[0] - 7 * hs, headC[1] + 6 * hs, 0]);
      }
      break;
    }
  }
  if (h.hat === 'cap' || h.hat === 'capBack') {
    const cm = mat(h.capColor ?? '#18181c', 'canvas');
    const back = h.hat === 'capBack';
    mesh(sphere(10.9 * hs, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), cm, J.head, [headC[0] - 0.4 * hs, headC[1] + 1.4 * hs, 0], [1.05, 1.0, 0.92], [0, 0, D(10)]);
    const brim = new THREE.CylinderGeometry(9 * hs, 9 * hs, 1.1 * hs, 22, 1, false, 0, Math.PI);
    mesh(brim, cm, J.head, [headC[0] + (back ? -7 : 6.5) * hs, headC[1] + 3.8 * hs, 0], [1.1, 1, 0.92], [0, back ? Math.PI / 2 : -Math.PI / 2, D(back ? 12 : -8)]);
    if (h.logo) mesh(rbox(0.6 * hs, 3 * hs, 4 * hs, 0.3 * hs), mat(h.logo, 'cotton'), J.head, [headC[0] + (back ? -10.6 : 9.9) * hs, headC[1] + 6.6 * hs, 0], [1, 1, 1], [0, 0, D(back ? 20 : -22)]);
  }
  if (h.hat === 'hardhat') {
    const hm2 = mat(h.capColor ?? '#f2c21b', 'leather', { rough: 0.35 });
    mesh(sphere(11.6 * hs, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), hm2, J.head, [headC[0], headC[1] + 1.5 * hs, 0], [1.05, 0.95, 0.95]);
    mesh(new THREE.CylinderGeometry(14 * hs, 14 * hs, 1.2 * hs, 24), hm2, J.head, [headC[0] + 1 * hs, headC[1] + 1.8 * hs, 0], [1.05, 1, 0.92]);
  }
  if (h.hat === 'beret') {
    const bm = mat(h.capColor ?? '#9c1c22', 'knit');
    mesh(sphere(11.5 * hs, 22, 12), bm, J.head, [headC[0] - 0.5 * hs, headC[1] + 7.5 * hs, 2 * hs], [1.05, 0.38, 1.0], [D(-12), 0, D(8)]);
  }
  if (h.hat === 'bandana') {
    const bm = mat(h.capColor ?? '#c3262c', 'cotton');
    mesh(sphere(10.9 * hs, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), bm, J.head, [headC[0] - 0.4 * hs, headC[1] + 0.8 * hs, 0], [1.04, 1.1, 0.9], [0, 0, D(12)]);
    mesh(taper(1.4 * hs, 0.8 * hs, 10 * hs), bm, J.head, [headC[0] - 10 * hs, headC[1] + 2 * hs, 0], [1, 1, 1], [0, 0, D(-50)]);
  }
  if (h.hood) {
    const hood = mat(h.hood, 'knit');
    mesh(sphere(12.6 * hs, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), hood, J.head, [headC[0] - 1.8 * hs, headC[1] + 0.2 * hs, 0], [1.05, 1.16, 0.98], [0, 0, D(28)]);
  }
}

export { D };
