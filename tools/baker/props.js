// 3D street props for the baker. Real-world centimetres, ground at y=0,
// centred on x=0, the visible front faces +Z (towards the camera).
import * as THREE from 'three';
import { mat, taper, sphere, rbox, mesh, D } from './rig.js';

const cyl = (rt, rb, h, s = 24) => new THREE.CylinderGeometry(rt, rb, h, s);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const glow = (color, ei = 1.6) => mat(color, 'leather', { emissive: color, ei, rough: 0.3 });
const metal = (color, rough = 0.45) => mat(color, 'leather', { metal: 0.7, rough });
const glass = (color = '#7fb6d8', opacity = 0.35) => new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.05, metalness: 0.2 });

function textTex(text, bg, fg, w = 512, h = 128, font = 'bold 84px Impact, Arial Black, sans-serif') {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = fg; g.shadowBlur = 14; g.fillText(text, w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function fenceTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.strokeStyle = '#c8ccd2'; g.lineWidth = 3;
  for (let i = -128; i < 256; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke(); g.beginPath(); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 3);
  return t;
}

function planksTex(base = '#a8743c') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let y = 0; y < 128; y += 32) {
    g.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.12})`; g.fillRect(0, y, 128, 32);
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(60,30,10,${0.12 + r() * 0.15})`; g.fillRect(0, y + 3 + r() * 26, 128, 1); }
    g.fillStyle = 'rgba(30,14,4,0.75)'; g.fillRect(0, y, 128, 3);
    g.fillStyle = 'rgba(40,20,6,0.8)'; for (const x of [10, 118]) { g.beginPath(); g.arc(x, y + 16, 2.2, 0, 7); g.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function grilleTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); g.fillStyle = '#26262c'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#0a0a0c'; for (let y = 2; y < 64; y += 5) for (let x = (y % 10 ? 2 : 4.5); x < 64; x += 5) { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 5); return t;
}
function hazardTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 32;
  const g = c.getContext('2d'); g.fillStyle = '#f2c21b'; g.fillRect(0, 0, 128, 32);
  g.fillStyle = '#16161a'; for (let x = -32; x < 160; x += 32) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 16, 32); g.lineTo(x + 48, 0); g.lineTo(x + 32, 0); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1); return t;
}
const tex = (map, rough = 0.7) => new THREE.MeshStandardMaterial({ map, roughness: rough });

function wheel(parent, x, z, r = 30, w = 20) {
  const s = Math.sign(z) || 1, R = [Math.PI / 2, 0, 0];
  mesh(cyl(r, r, w, 28), mat('#141416', 'leather', { rough: 0.8 }), parent, [x, r, z], [1, 1, 1], R);
  mesh(new THREE.TorusGeometry(r * 0.86, r * 0.1, 8, 28), mat('#2a2a2e', 'leather', { rough: 0.6 }), parent, [x, r, z + s * w / 2], [1, 1, 1], [0, 0, 0]);   // sidewall bead
  mesh(cyl(r * 0.6, r * 0.6, w + 1, 22), metal('#3a3c42', 0.4), parent, [x, r, z], [1, 1, 1], R);                // dark rim
  mesh(cyl(r * 0.5, r * 0.56, 3, 22), metal('#d8dce4', 0.22), parent, [x, r, z + s * (w / 2 + 1)], [1, 1, 1], R); // chrome hubcap
  mesh(cyl(r * 0.16, r * 0.16, 4, 12), metal('#7a7e88', 0.3), parent, [x, r, z + s * (w / 2 + 2.5)], [1, 1, 1], R);
}
/** Dark wheel well painted on the body side behind a wheel. */
function arch(parent, x, side, r) {
  mesh(cyl(r * 1.16, r * 1.16, 2, 28, 1, false, 0, Math.PI), mat('#0c0c10', 'leather', { rough: 0.9 }), parent, [x, r, side], [1, 1, 1], [Math.PI / 2, Math.PI / 2, 0]);
}
/** Glass with a sky reflection: dark at the bottom, a light diagonal streak. */
let glassMap = null;
function glassTex() {
  if (glassMap) return glassMap;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#6a86a8'); gr.addColorStop(0.45, '#26364c'); gr.addColorStop(1, '#0e141c');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(220,235,255,0.35)';
  for (const [x, w] of [[40, 34], [96, 12], [170, 26]]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w, 0); g.lineTo(x + w - 90, 256); g.lineTo(x - 90, 256); g.fill(); }
  glassMap = new THREE.CanvasTexture(c); glassMap.colorSpace = THREE.SRGBColorSpace;
  glassMap.wrapS = glassMap.wrapT = THREE.RepeatWrapping; glassMap.repeat.set(1 / 260, 1 / 70); glassMap.offset.set(0.5, -1.25);
  return glassMap;
}
/** Door seams, handle and side mirror on both flanks. */
function doors(parent, xs, y0, y1, side, handleX, mirrorX, mirrorY) {
  const seam = mat('#0e0e12', 'leather');
  for (const s of [-1, 1]) {
    for (const x of xs) mesh(box(1.6, y1 - y0, 1.5), seam, parent, [x, (y0 + y1) / 2, s * side]);
    mesh(rbox(14, 3, 2, 1), metal('#d8dce4', 0.25), parent, [handleX, y1 - 14, s * (side + 0.8)]);
    mesh(rbox(10, 7, 6, 2), metal('#d8dce4', 0.25), parent, [mirrorX, mirrorY, s * (side + 5)]);
  }
}

// Classic street cars (generic shapes, no badges), each built from its side
// profile: a round "beetle", a late-60s fastback muscle coupe with hood
// stripes, and a long three-box sedan with a vinyl roof.
function profileBody(pts, depth, material, parent, { spline = false, bevel = 7 } = {}) {
  const sh = new THREE.Shape();
  sh.moveTo(pts[0][0], pts[0][1]);
  if (spline) sh.splineThru(pts.slice(1).map(([x, y]) => new THREE.Vector2(x, y)));
  else for (const [x, y] of pts.slice(1)) sh.lineTo(x, y);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 3, curveSegments: 28 });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return mesh(g, material, parent);
}
const carGlass = () => new THREE.MeshStandardMaterial({ map: glassTex(), roughness: 0.15, metalness: 0.1, emissive: new THREE.Color('#0a1420'), emissiveIntensity: 0.4 });
const chromeM = () => metal('#d8dce4', 0.25);

function beetle(color) {
  const o = new THREE.Object3D();
  const body = mat(color, 'leather', { rough: 0.3, metal: 0.3 });
  // round silhouette: short sloped nose, tall domed cabin, rounded tail
  profileBody([[-190, 36], [-204, 58], [-194, 88], [-156, 116], [-96, 146], [-30, 154], [30, 146], [68, 116], [130, 100], [184, 90], [204, 66], [196, 38], [-190, 36]], 104, body, o, { spline: true, bevel: 10 });
  profileBody([[-134, 112], [-92, 136], [-30, 144], [20, 138], [48, 112]], 128, carGlass(), o, { bevel: 0 });   // side windows
  mesh(rbox(5, 30, 112, 3), body, o, [-40, 128, 0]);                                // window pillar
  for (const x of [-128, 128]) for (const z of [-1, 1]) {
    mesh(sphere(100, 24, 16), body, o, [x, 62, z * 60], [0.62, 0.34, 0.2]);          // separate round fenders
    wheel(o, x, z * 70, 29, 18);
  }
  for (const z of [-1, 1]) {
    mesh(rbox(150, 7, 18, 3), mat('#1a1a1c', 'leather'), o, [0, 34, z * 66]);        // running boards
    mesh(sphere(11, 14, 10), glow('#fff2c0', 2.2), o, [176, 78, z * 60]);             // headlights on the fenders
    mesh(sphere(7, 12, 8), glow('#ff3030', 1.6), o, [-184, 74, z * 62], [1, 1.5, 1]);
  }
  for (const x of [-212, 212]) mesh(rbox(8, 9, 150, 4), chromeM(), o, [x, 40, 0]);  // bumpers
  for (let i = 0; i < 5; i++) mesh(box(3, 3, 46), mat('#1e1e20', 'leather'), o, [-200, 72 + i * 6, 0]);   // engine-lid vents
  doors(o, [-58, 52], 46, 128, 62, 34, 66, 112);
  return o;
}

function muscle(color, stripe = '#141416') {
  const o = new THREE.Object3D();
  const body = mat(color, 'leather', { rough: 0.22, metal: 0.4 });
  const black = mat(stripe, 'leather', { rough: 0.3 });
  // long hood, short deck, low fastback roof
  profileBody([[-234, 28], [-238, 70], [-232, 88], [-160, 92], [-84, 126], [-20, 130], [44, 96], [120, 90], [234, 86], [240, 62], [236, 28]], 168, body, o, { bevel: 7 });
  profileBody([[-150, 96], [-84, 122], [-22, 125], [34, 96]], 182, carGlass(), o, { bevel: 0 });
  for (const z of [-15, 15]) {
    mesh(rbox(190, 2, 14, 1), black, o, [138, 94, z], [1, 1, 1], [0, 0, D(1.2)]);   // hood stripes
    mesh(rbox(66, 2, 14, 1), black, o, [-196, 97, z]);
  }
  mesh(rbox(6, 26, 150, 3), black, o, [247, 60, 0]);                                 // full-width grille
  for (const z of [-1, 1]) {
    mesh(rbox(5, 14, 24, 4), glow('#fff4c8', 2.2), o, [249, 62, z * 60]);
    mesh(rbox(6, 12, 52, 3), glow('#ff2a2a', 1.6), o, [-246, 72, z * 44]);
    mesh(rbox(330, 5, 3, 2), black, o, [10, 70, z * 92]);                            // side stripe
  }
  mesh(rbox(22, 6, 176, 3), body, o, [-228, 96, 0]);                                 // ducktail spoiler
  for (const x of [-250, 250]) mesh(rbox(8, 10, 176, 4), chromeM(), o, [x, 36, 0]);
  for (const x of [-150, 152]) for (const z of [-1, 1]) { arch(o, x, z * 91.5, 34); wheel(o, x, z * 80, 34, 26); }
  doors(o, [-70, 40], 44, 92, 91, 22, 52, 98);
  return o;
}

function sedan(color, roof = '#e8e2d0') {
  const o = new THREE.Object3D();
  const body = mat(color, 'leather', { rough: 0.25, metal: 0.38 });
  // three boxes: hood, cabin with upright glass, long trunk
  profileBody([[-242, 30], [-246, 70], [-238, 86], [-150, 90], [-110, 128], [20, 130], [70, 90], [238, 84], [246, 66], [242, 30]], 162, body, o, { bevel: 7 });
  profileBody([[-140, 94], [-106, 122], [16, 124], [58, 94]], 176, carGlass(), o, { bevel: 0 });
  mesh(rbox(128, 5, 160, 3), mat(roof, 'leather', { rough: 0.5 }), o, [-44, 136, 0]);   // vinyl roof
  for (const z of [-1, 1]) {
    for (const zz of [64, 40]) mesh(cyl(9, 9, 6, 16), glow('#fff4c8', 2.2), o, [252, 64, z * zz], [1, 1, 1], [0, 0, Math.PI / 2]);
    mesh(rbox(6, 14, 40, 3), glow('#ff2a2a', 1.6), o, [-252, 70, z * 56]);
    mesh(rbox(400, 4, 3, 1), chromeM(), o, [0, 76, z * 88.5]);
  }
  mesh(rbox(6, 26, 120, 3), mat('#18181a', 'leather'), o, [252, 60, 0]);
  for (const x of [-256, 256]) mesh(rbox(8, 10, 178, 4), chromeM(), o, [x, 40, 0]);
  for (const x of [-152, 152]) for (const z of [-1, 1]) { arch(o, x, z * 88.5, 32); wheel(o, x, z * 78, 32, 22); }
  doors(o, [-112, -40, 66], 44, 88, 88.5, -60, 60, 96);
  return o;
}

/** Vending machine header: red with a white wave, no lettering. */
function headerTex() {
  const c = document.createElement('canvas'); c.width = 192; c.height = 40; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 40); gr.addColorStop(0, '#ff5a4a'); gr.addColorStop(1, '#b0141e');
  g.fillStyle = gr; g.fillRect(0, 0, 192, 40);
  g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath();
  for (let x = 0; x <= 192; x += 4) g.lineTo(x, 22 + Math.sin(x / 192 * Math.PI * 2) * 8);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, 2, 192, 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Lit bus-stop poster: a neon sunset over a skyline, no lettering. */
function posterTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 192; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, '#1a1048'); gr.addColorStop(0.55, '#c8307a'); gr.addColorStop(1, '#ff9a3c');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 192);
  g.fillStyle = '#ffd86a'; g.beginPath(); g.arc(64, 112, 34, Math.PI, 0); g.fill();
  g.fillStyle = '#1a1048'; for (let y = 96; y < 112; y += 5) g.fillRect(28, y, 72, 2);
  g.fillStyle = '#120a2a';
  for (const [x, w, h] of [[0, 18, 50], [16, 14, 70], [30, 20, 40], [52, 12, 84], [66, 22, 56], [90, 16, 76], [108, 20, 46]]) g.fillRect(x, 192 - h, w, h);
  g.fillStyle = '#ffe08a'; for (let i = 0; i < 40; i++) g.fillRect((i * 37) % 124 + 2, 192 - ((i * 53) % 60) - 6, 2, 2);
  g.strokeStyle = '#ff5ac0'; g.lineWidth = 3; g.strokeRect(4, 4, 120, 184);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Pictogram canvas: no lettering, just shapes (exit arrow and running figure). */
function exitTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 144;
  const g = c.getContext('2d');
  g.fillStyle = '#1a7a3a'; g.fillRect(0, 0, 512, 144);
  g.strokeStyle = '#e8fff0'; g.lineWidth = 8; g.strokeRect(10, 10, 492, 124);
  g.fillStyle = '#e8fff0';
  g.fillRect(70, 28, 60, 88);                                    // door
  g.fillStyle = '#1a7a3a'; g.fillRect(84, 40, 32, 76);
  g.fillStyle = '#e8fff0';
  g.beginPath(); g.arc(190, 40, 13, 0, Math.PI * 2); g.fill();   // running figure
  g.lineWidth = 12; g.lineCap = 'round'; g.strokeStyle = '#e8fff0';
  g.beginPath(); g.moveTo(184, 58); g.lineTo(172, 90); g.lineTo(150, 112); g.moveTo(172, 90); g.lineTo(198, 102); g.lineTo(204, 122);
  g.moveTo(184, 62); g.lineTo(160, 70); g.moveTo(184, 62); g.lineTo(212, 78); g.stroke();
  g.beginPath(); g.moveTo(270, 72); g.lineTo(420, 72); g.stroke();   // arrow
  g.beginPath(); g.moveTo(452, 72); g.lineTo(400, 34); g.lineTo(400, 110); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function crate(size) {
  const o = new THREE.Object3D();
  const wood = tex(planksTex()), dark = mat('#6e4820', 'canvas');
  mesh(rbox(size, size, size, 2), wood, o, [0, size / 2, 0]);
  const t = size * 0.12;
  for (const y of [t / 2, size - t / 2]) for (const z of [-1, 1]) mesh(box(size + 1, t, t), dark, o, [0, y, z * (size / 2 - t / 2 + 0.6)]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) mesh(box(t, size + 1, t), dark, o, [x * (size / 2 - t / 2 + 0.6), size / 2, z * (size / 2 - t / 2 + 0.6)]);
  mesh(box(size * 1.3, t * 0.9, 2), dark, o, [0, size / 2, size / 2 + 0.8], [1, 1, 1], [0, 0, D(45)]);
  return o;
}

function drumP(color, label, h = 88) {
  const o = new THREE.Object3D();
  const m = metal(color, 0.5);
  mesh(cyl(29, 29, h, 30), m, o, [0, h / 2, 0]);
  for (const y of [4, h * 0.33, h * 0.66, h - 4]) mesh(new THREE.TorusGeometry(29.5, 1.6, 8, 30), m, o, [0, y, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  if (label) mesh(box(26, 22, 2), mat(label, 'leather'), o, [0, h * 0.5, 29.5]);
  mesh(cyl(4, 4, 2, 12), metal('#888'), o, [12, h + 1, 8]);
  return o;
}

export const PROPS = {
  car_a: () => beetle('#e2c25a'),
  car_b: () => muscle('#d8571e'),
  car_c: () => sedan('#2f5e3e'),
  crate: () => crate(66),
  crate_big: () => crate(92),
  drum: () => drumP('#a82424', '#f2c21b'),
  barrel: () => {
    const o = new THREE.Object3D(); const m = mat('#2f5fb8', 'leather', { rough: 0.35 });
    mesh(taper(27, 27, 72, { bulge: 4 }), m, o, [0, 76, 0]);
    for (const y of [20, 52]) mesh(new THREE.TorusGeometry(29, 2, 8, 30), m, o, [0, y, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    return o;
  },
  trash_can: () => {
    const o = new THREE.Object3D(); const m = metal('#2f6a46', 0.55);
    mesh(cyl(27, 23, 70, 28), m, o, [0, 35, 0]);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; mesh(box(2, 66, 3), m, o, [Math.cos(a) * 26, 35, Math.sin(a) * 26], [1, 1, 1], [0, -a, 0]); }
    mesh(sphere(29, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), m, o, [0, 70, 0], [1, 0.32, 1]);
    mesh(new THREE.TorusGeometry(6, 1.5, 6, 12, Math.PI), metal('#ccc'), o, [0, 79, 0]);
    return o;
  },
  trash_bag: () => {
    const o = new THREE.Object3D(); const m = mat('#16161c', 'leather', { rough: 0.25 });
    mesh(sphere(30, 18, 14), m, o, [-14, 26, 0], [1.1, 0.85, 0.9]); mesh(sphere(26, 18, 14), m, o, [22, 22, 6], [1, 0.85, 0.9]);
    mesh(taper(5, 2, 12), m, o, [-14, 58, 0]);
    return o;
  },
  cone: () => {
    const o = new THREE.Object3D(); const or = mat('#ff6a10', 'leather', { rough: 0.4 });
    mesh(rbox(38, 4, 38, 1.5), or, o, [0, 2, 0]);
    mesh(cyl(2.5, 15, 44, 20), or, o, [0, 26, 0]);
    mesh(cyl(9.2, 11.6, 9, 20), mat('#f4f4f4', 'leather'), o, [0, 24, 0]);
    return o;
  },
  vending: () => {
    const o = new THREE.Object3D();
    mesh(rbox(96, 186, 78, 4), mat('#c22a38', 'leather', { rough: 0.35 }), o, [0, 93, 0]);
    mesh(box(62, 120, 2), glow('#2a3850', 0.5), o, [-10, 112, 38.5]);
    for (let r = 0; r < 4; r++) { mesh(box(60, 2, 6), metal('#9aa4b0', 0.3), o, [-10, 62 + r * 28, 40]); for (let c = 0; c < 4; c++) mesh(cyl(4.5, 4.5, 14, 10), glow(['#ff4040', '#40c0ff', '#ffd040', '#60ff80'][(r + c) % 4], 0.35), o, [-31 + c * 14, 70 + r * 28, 41]); }
    mesh(box(64, 122, 1), glass('#cfe6ff', 0.12), o, [-10, 112, 45]);
    mesh(box(16, 50, 2), mat('#1a1a1e', 'leather'), o, [34, 120, 39.5]);
    mesh(box(70, 16, 3), mat('#111', 'leather'), o, [-10, 24, 39.5]);
    const ht = headerTex();
    mesh(box(96, 20, 2), new THREE.MeshStandardMaterial({ map: ht, emissiveMap: ht, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.8 }), o, [0, 176, 39.5]);
    return o;
  },
  newsbox: () => {
    const o = new THREE.Object3D(); const m = metal('#2a62b8', 0.45);
    mesh(rbox(50, 62, 46, 3), m, o, [0, 62, 0]);
    mesh(box(36, 26, 2), glass('#d8e8f0', 0.6), o, [0, 72, 23.5]);
    mesh(sphere(25, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), m, o, [0, 93, 0], [1, 0.3, 0.92]);
    for (const x of [-20, 20]) for (const z of [-18, 18]) mesh(cyl(2, 2, 32, 8), metal('#333'), o, [x, 16, z]);
    return o;
  },
  table: () => {
    const o = new THREE.Object3D();
    mesh(cyl(56, 56, 5, 36), mat('#c83c5a', 'leather', { rough: 0.3 }), o, [0, 76, 0]);
    mesh(cyl(4, 4, 72, 10), metal('#222'), o, [0, 38, 0]);
    mesh(cyl(26, 28, 4, 24), metal('#222'), o, [0, 2, 0]);
    mesh(cyl(4, 4, 18, 12), glass('#6ad06a', 0.75), o, [10, 88, 6]); mesh(cyl(7, 7, 2, 16), mat('#f2c21b', 'skin'), o, [-18, 80, -6]);
    return o;
  },
  chair: () => {
    const o = new THREE.Object3D(); const m = metal('#34343c', 0.4), seat = mat('#c83c5a', 'leather', { rough: 0.35 });
    mesh(rbox(44, 5, 42, 2), seat, o, [0, 46, 0]);
    mesh(rbox(5, 42, 42, 2), seat, o, [-20, 72, 0], [1, 1, 1], [0, 0, D(-6)]);
    for (const x of [-18, 18]) for (const z of [-17, 17]) mesh(cyl(1.6, 1.6, 46, 8), m, o, [x, 23, z]);
    return o;
  },
  speaker: () => {
    const o = new THREE.Object3D();
    mesh(rbox(92, 168, 62, 4), mat('#1e1e24', 'leather', { rough: 0.6 }), o, [0, 84, 0]);
    mesh(box(84, 160, 1), tex(grilleTex()), o, [0, 84, 31.2]);
    for (const x of [-44, 44]) for (const y of [4, 164]) mesh(rbox(12, 12, 66, 3), metal('#8a8c94', 0.3), o, [x, y, 0]);
    mesh(rbox(30, 6, 8, 3), metal('#555'), o, [0, 168, 0]);
    for (const [y, r] of [[118, 30], [48, 30]]) {
      mesh(cyl(r, r, 3, 32), mat('#0a0a0c', 'knit'), o, [0, y, 31], [1, 1, 1], [Math.PI / 2, 0, 0]);
      mesh(new THREE.TorusGeometry(r, 2.4, 8, 32), glow('#ff3fa4', 1.6), o, [0, y, 32]);
      mesh(sphere(9, 14, 10), metal('#3a3a40', 0.3), o, [0, y, 31], [1, 1, 0.5]);
    }
    return o;
  },
  planter: () => {
    const o = new THREE.Object3D();
    mesh(rbox(78, 52, 70, 3), mat('#9a5636', 'canvas'), o, [0, 26, 0]);
    const g = mat('#2f7a3a', 'knit');
    for (const [x, y, z, r] of [[-18, 64, 0, 24], [16, 70, 6, 26], [0, 86, -6, 22], [-4, 62, 18, 18]]) mesh(sphere(r, 14, 10), g, o, [x, y, z]);
    return o;
  },
  server: () => {
    const o = new THREE.Object3D();
    mesh(rbox(110, 186, 82, 3), metal('#1e2632', 0.5), o, [0, 93, 0]);
    for (let i = 0; i < 10; i++) {
      mesh(box(96, 12, 2), metal('#2c3644', 0.4), o, [0, 22 + i * 16, 41.5]);
      for (let j = 0; j < 5; j++) mesh(box(3, 3, 2), glow(Math.random() < 0.7 ? '#40ff9a' : '#ff4040', 2.2), o, [26 + j * 5, 22 + i * 16, 42.5]);
    }
    return o;
  },
  camera: () => {
    const o = new THREE.Object3D(); const m = mat('#d8dade', 'leather', { rough: 0.35 });
    mesh(box(8, 40, 8), metal('#444'), o, [-20, 20, 0]);
    mesh(rbox(40, 18, 18, 4), m, o, [0, 44, 0], [1, 1, 1], [0, 0, D(-12)]);
    mesh(cyl(6, 6, 4, 14), mat('#111', 'leather', { rough: 0.1 }), o, [20, 40, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
    mesh(sphere(2, 8, 6), glow('#ff2020', 3), o, [10, 54, 9]);
    return o;
  },
  machine: () => {
    const o = new THREE.Object3D(); const m = metal('#56646e', 0.5);
    mesh(rbox(150, 120, 90, 4), m, o, [0, 64, 0]);
    mesh(rbox(160, 10, 96, 2), metal('#2a2e32'), o, [0, 4, 0]);
    mesh(box(50, 38, 2), mat('#14181c', 'leather', { rough: 0.15 }), o, [-36, 84, 45.5]);
    for (const [x, y, c] of [[24, 96, '#ffb020'], [40, 96, '#ffb020'], [24, 80, '#ff3030'], [40, 80, '#30ff80']]) mesh(cyl(4, 4, 3, 12), glow(c, 2), o, [x, y, 46], [1, 1, 1], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 6; i++) mesh(box(3, 50, 2), metal('#3a444c'), o, [10 + i * 10, 52, 45.5]);
    mesh(cyl(9, 9, 60, 14), metal('#8a7a60'), o, [56, 150, -20]);
    mesh(box(152, 12, 1), tex(hazardTex(), 0.6), o, [0, 16, 45.6]);
    for (const x of [-70, 70]) for (const y of [20, 118]) mesh(cyl(2.4, 2.4, 3, 8), metal('#c8c8c8', 0.3), o, [x, y, 46], [1, 1, 1], [Math.PI / 2, 0, 0]);
    mesh(new THREE.TorusGeometry(16, 6, 10, 18, Math.PI / 2), metal('#8a7a60'), o, [40, 128, -20], [1, 1, 1], [0, 0, 0]);
    mesh(rbox(40, 24, 30, 3), metal('#3a4048', 0.4), o, [-50, 136, -10]);
    for (let i = 0; i < 4; i++) mesh(box(34, 2, 1), mat('#0a0c0e', 'leather'), o, [-50, 130 + i * 4, 5.5]);
    return o;
  },
  sign_exit: () => {
    const o = new THREE.Object3D();
    const t = exitTex();
    mesh(box(220, 62, 8), new THREE.MeshStandardMaterial({ map: t, emissive: new THREE.Color('#4adf7a'), emissiveIntensity: 0.6, emissiveMap: t }), o, [0, 31, 0]);
    return o;
  },
  hydrant: () => {
    const o = new THREE.Object3D(); const m = metal('#c8202a', 0.4);
    mesh(cyl(14, 16, 6, 18), m, o, [0, 3, 0]); mesh(cyl(11, 12, 48, 18), m, o, [0, 30, 0]);
    mesh(sphere(12, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), m, o, [0, 54, 0]);
    mesh(cyl(3, 3, 6, 10), m, o, [0, 66, 0]);
    for (const z of [-1, 1]) mesh(cyl(5, 5, 10, 12), m, o, [0, 38, z * 13], [1, 1, 1], [Math.PI / 2, 0, 0]);
    mesh(cyl(6, 6, 8, 12), metal('#d8c24a'), o, [12, 36, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
    return o;
  },
  bench: () => {
    const o = new THREE.Object3D(); const wood = mat('#9a6a3c', 'canvas'), m = metal('#2a2a30');
    for (let i = 0; i < 3; i++) mesh(rbox(160, 4, 12, 1.5), wood, o, [0, 44, -14 + i * 14]);
    for (let i = 0; i < 2; i++) mesh(rbox(160, 12, 4, 1.5), wood, o, [0, 64 + i * 16, -24], [1, 1, 1], [D(10), 0, 0]);
    for (const x of [-66, 66]) { mesh(box(5, 44, 40), m, o, [x, 22, -4]); mesh(box(5, 46, 5), m, o, [x, 66, -24]); }
    return o;
  },
  dumpster: () => {
    const o = new THREE.Object3D(); const m = metal('#2c6a40', 0.55);
    mesh(rbox(190, 100, 100, 4), m, o, [0, 62, 0]);
    mesh(rbox(196, 6, 106, 2), metal('#1e4a2c'), o, [0, 116, -6], [1, 1, 1], [D(-8), 0, 0]);
    for (let i = 0; i < 5; i++) mesh(box(4, 90, 2), metal('#245a36'), o, [-80 + i * 40, 62, 51]);
    for (const x of [-80, 80]) wheel(o, x, 40, 9, 6);
    for (const x of [-96, 96]) mesh(box(6, 20, 40), metal('#1e4a2c'), o, [x, 90, 0]);
    for (const x of [-60, 60]) mesh(new THREE.TorusGeometry(8, 1.6, 6, 12, Math.PI), metal('#999', 0.3), o, [x, 112, 52]);
    return o;
  },
  lamp_post: () => {
    const o = new THREE.Object3D(); const m = metal('#1e2228', 0.5);
    mesh(cyl(9, 11, 14, 16), m, o, [0, 7, 0]); mesh(cyl(4.5, 6, 310, 14), m, o, [0, 160, 0]);
    mesh(new THREE.TorusGeometry(26, 3, 8, 16, Math.PI / 2), m, o, [26, 312, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
    mesh(rbox(34, 12, 22, 4), m, o, [48, 334, 0]);
    mesh(rbox(26, 4, 16, 2), glow('#ffe2a0', 3), o, [48, 327, 0]);
    return o;
  },
  lamp_round: () => {
    const o = new THREE.Object3D(); const m = metal('#2a1e2a', 0.5);
    mesh(cyl(10, 12, 14, 16), m, o, [0, 7, 0]); mesh(cyl(4.5, 5.5, 250, 14), m, o, [0, 130, 0]);
    mesh(sphere(26, 24, 18), glow('#ff8ad8', 2.4), o, [0, 278, 0]);
    mesh(cyl(10, 10, 8, 16), m, o, [0, 254, 0]);
    return o;
  },
  bus_stop: () => {
    const o = new THREE.Object3D(); const m = metal('#2c3240', 0.4);
    for (const x of [-140, 140]) mesh(box(8, 220, 8), m, o, [x, 110, -40]);
    mesh(rbox(310, 8, 110, 3), m, o, [0, 224, -10]);
    mesh(box(280, 170, 2), glass('#8ab8d8', 0.3), o, [0, 120, -44]);
    const pt = posterTex();
    mesh(box(110, 160, 6), new THREE.MeshStandardMaterial({ map: pt, emissiveMap: pt, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.75, roughness: 0.4 }), o, [-90, 118, -40]);   // lit poster (no lettering)
    mesh(box(116, 6, 8), m, o, [-90, 200, -40]); mesh(box(116, 6, 8), m, o, [-90, 36, -40]);
    mesh(rbox(160, 6, 36, 2), mat('#9a6a3c', 'canvas'), o, [40, 48, -26]);
    for (const x of [-30, 110]) mesh(box(5, 46, 5), m, o, [x, 24, -26]);
    return o;
  },
  phone_booth: () => {
    const o = new THREE.Object3D(); const m = metal('#c8a020', 0.45);
    mesh(rbox(92, 8, 92, 3), m, o, [0, 4, 0]); mesh(rbox(98, 22, 98, 6), m, o, [0, 214, 0]);
    for (const x of [-42, 42]) for (const z of [-42, 42]) mesh(box(8, 200, 8), m, o, [x, 104, z]);
    mesh(box(84, 190, 2), glass('#a8c8e0', 0.28), o, [0, 105, 43]);
    mesh(box(84, 190, 2), glass('#a8c8e0', 0.28), o, [43, 105, 0], [1, 1, 1], [0, Math.PI / 2, 0]);
    mesh(rbox(26, 40, 10, 2), metal('#333'), o, [0, 120, -38]);
    mesh(box(70, 14, 2), glow('#ffe060', 1.5), o, [0, 214, 50]);
    return o;
  },
  barrier: () => {
    const o = new THREE.Object3D();
    const g = new THREE.Shape(); g.moveTo(-30, 0); g.lineTo(30, 0); g.lineTo(14, 26); g.lineTo(8, 80); g.lineTo(-8, 80); g.lineTo(-14, 26); g.closePath();
    const ex = new THREE.ExtrudeGeometry(g, { depth: 170, bevelEnabled: true, bevelSize: 1.5, bevelThickness: 1.5, bevelSegments: 2 });
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#e8e8e8' : '#d0242a'; x.beginPath(); x.moveTo(i * 40 - 20, 64); x.lineTo(i * 40 + 20, 0); x.lineTo(i * 40 + 40, 0); x.lineTo(i * 40, 64); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(0.01, 0.01);
    mesh(ex, mat('#cfcac0', 'canvas'), o, [0, 0, 0], [1, 1, 1], [0, Math.PI / 2, 0]).position.x = -85;
    for (let i = 0; i < 5; i++) mesh(box(14, 24, 1), mat(i % 2 ? '#e8e8e8' : '#d0242a', 'leather'), o, [-68 + i * 34, 48, 12.5], [1, 1, 1], [0, 0, D(30)]);
    return o;
  },
  container: (color) => {
    const o = new THREE.Object3D(); const m = metal(color, 0.55);
    mesh(box(300, 250, 230), m, o, [0, 125, 0]);
    for (let i = 0; i < 26; i++) mesh(box(5, 236, 3), m, o, [-140 + i * 11.2, 125, 116]);
    for (const y of [4, 246]) mesh(box(304, 8, 236), metal('#2a2a2a', 0.5), o, [0, y, 0]);
    for (const x of [-148, 148]) for (const z of [-113, 113]) mesh(box(10, 250, 10), metal('#2e2a28', 0.5), o, [x, 125, z]);
    for (const x of [-148, 148]) for (const y of [8, 242]) for (const z of [-113, 113]) mesh(box(14, 14, 14), metal('#1c1a18', 0.5), o, [x, y, z]);
    for (const z of [-60, -20, 20, 60]) { mesh(cyl(2.2, 2.2, 236, 8), metal('#4a4642', 0.4), o, [-153, 125, z]); for (const y of [80, 170]) mesh(box(4, 8, 10), metal('#4a4642'), o, [-155, y, z]); }
    mesh(box(90, 34, 1.5), mat('#2a2622', 'canvas'), o, [90, 214, 117.5]);
    return o;
  },
  forklift: () => {
    const o = new THREE.Object3D(); const y = mat('#f2b81a', 'leather', { rough: 0.4 }), d = metal('#222');
    mesh(rbox(170, 70, 110, 8), y, o, [-10, 70, 0]);
    mesh(rbox(70, 50, 100, 8), y, o, [-80, 120, 0]);
    for (const x of [-60, 50]) for (const z of [-50, 50]) mesh(box(5, 120, 5), d, o, [x, 160, z * 0.9]);
    mesh(rbox(120, 6, 110, 3), d, o, [-5, 222, 0]);
    mesh(rbox(70, 30, 70, 4), mat('#1a1a1a', 'leather'), o, [-20, 120, 0]);
    for (const z of [-40, 40]) { mesh(box(10, 220, 10), d, o, [86, 110, z]); mesh(box(90, 5, 14), d, o, [130, 6, z]); }
    mesh(box(10, 60, 90), d, o, [92, 40, 0]);
    for (const x of [-60, 50]) for (const z of [-58, 58]) wheel(o, x, z, 26, 18);
    return o;
  },
  pipes: () => {
    const o = new THREE.Object3D(); const m = metal('#7a6a58', 0.5), r = metal('#a24a28', 0.6);
    for (const [y, rad, mm] of [[30, 14, m], [60, 10, r], [86, 12, m]]) mesh(cyl(rad, rad, 170, 18), mm, o, [0, y, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
    for (const x of [-70, 70]) { mesh(box(10, 100, 30), metal('#3a3a3a'), o, [x, 50, -6]); mesh(cyl(16, 16, 8, 18), m, o, [x * 0.5, 30, 0], [1, 1, 1], [0, 0, Math.PI / 2]); }
    mesh(cyl(6, 6, 30, 12), m, o, [40, 104, 0]); mesh(new THREE.TorusGeometry(10, 3, 8, 14), glow('#ff3030', 0.6), o, [40, 118, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    return o;
  },
  pillar: () => {
    const o = new THREE.Object3D();
    const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#d6dde2'; g.fillRect(0, 0, 64, 256); g.strokeStyle = '#9aa6ae'; g.lineWidth = 2;
    for (let y = 0; y < 256; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke(); }
    for (let y = 0; y < 256; y += 32) for (const x of [0, 32]) { g.beginPath(); g.moveTo(x + (y % 64 ? 16 : 0), y); g.lineTo(x + (y % 64 ? 16 : 0), y + 16); g.stroke(); }
    g.fillStyle = '#2a64c8'; g.fillRect(0, 150, 64, 14);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1.8);
    mesh(box(62, 460, 62), new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 }), o, [0, 230, 0]);
    mesh(box(76, 20, 76), metal('#3a4048'), o, [0, 10, 0]); mesh(box(80, 24, 80), metal('#3a4048'), o, [0, 452, 0]);
    return o;
  },
  fence: () => {
    const o = new THREE.Object3D(); const m = metal('#7a8088', 0.45);
    for (const x of [-88, 88]) mesh(cyl(3, 3, 150, 10), m, o, [x, 75, 0]);
    mesh(cyl(2.5, 2.5, 180, 10), m, o, [0, 148, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
    mesh(new THREE.PlaneGeometry(176, 140), new THREE.MeshStandardMaterial({ map: fenceTex(), alphaTest: 0.4, transparent: true, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.4 }), o, [0, 76, 0]);
    return o;
  },
  turnstile: () => {
    const o = new THREE.Object3D(); const m = metal('#9aa4ae', 0.3);
    mesh(rbox(40, 100, 90, 6), m, o, [0, 50, 0]);
    mesh(box(30, 4, 26), glow('#40ff9a', 1.6), o, [0, 102, 20]);
    for (let i = 0; i < 3; i++) mesh(cyl(2.5, 2.5, 50, 10), metal('#ddd', 0.2), o, [24, 70, 0], [1, 1, 1], [D(120 * i), 0, Math.PI / 2 - 0.4]);
    return o;
  },
  moto: () => {
    // café-racer style: spoked wheels, teardrop tank, finned engine, chrome pipes
    const o = new THREE.Object3D();
    const red = mat('#c8202e', 'leather', { rough: 0.22, metal: 0.4 }), d = metal('#1c1c20', 0.4), chrome = metal('#d8dce4', 0.2), tyre = mat('#121214', 'leather', { rough: 0.85 });
    for (const x of [-74, 76]) {
      mesh(new THREE.TorusGeometry(28, 7, 12, 32), tyre, o, [x, 36, 0]);
      mesh(new THREE.TorusGeometry(21, 1.6, 6, 32), chrome, o, [x, 36, 0]);
      for (let i = 0; i < 12; i++) mesh(cyl(0.6, 0.6, 40, 4), chrome, o, [x, 36, 0], [1, 1, 1], [0, 0, (i / 12) * Math.PI]);
      mesh(cyl(6, 6, 12, 14), metal('#8a8e96', 0.3), o, [x, 36, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
      mesh(new THREE.TorusGeometry(33, 2.5, 6, 20, Math.PI * 0.55), red, o, [x, 38, 0], [1, 1, 1], [0, 0, x > 0 ? D(10) : D(70)]);   // fenders
    }
    mesh(sphere(24, 24, 16), red, o, [14, 94, 0], [1.3, 0.5, 0.58]);                       // teardrop tank
    mesh(rbox(26, 3, 3, 1), chrome, o, [16, 100, 18]); mesh(rbox(26, 3, 3, 1), chrome, o, [16, 100, -18]);
    mesh(rbox(64, 10, 26, 5), mat('#1a1414', 'leather', { rough: 0.5 }), o, [-36, 90, 0], [1, 1, 1], [0, 0, D(-4)]);   // seat
    mesh(rbox(20, 18, 24, 6), red, o, [-68, 92, 0]);                                           // seat cowl
    mesh(rbox(36, 30, 24, 4), d, o, [4, 54, 0]);                                               // crankcase
    for (let i = 0; i < 6; i++) mesh(rbox(30, 2.5, 30, 1), metal('#4a4c52', 0.35), o, [6, 70 + i * 4, 0], [1, 1, 1], [0, 0, D(-14)]);   // cylinder fins
    mesh(cyl(4, 4, 92, 12), chrome, o, [-34, 34, 16], [1, 1, 1], [0, 0, D(84)]);              // exhaust
    mesh(cyl(6, 5, 34, 12), chrome, o, [-84, 38, 16], [1, 1, 1], [0, 0, D(84)]);
    for (const z of [-8, 8]) mesh(cyl(2.6, 2.6, 78, 10), chrome, o, [64, 70, z], [1, 1, 1], [0, 0, D(-24)]);   // fork
    mesh(cyl(2.4, 2.4, 62, 10), d, o, [52, 112, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);          // clip-on bars
    mesh(cyl(11, 11, 10, 20), chrome, o, [74, 102, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
    mesh(cyl(9, 9, 2, 20), glow('#fff2c0', 2.2), o, [80, 102, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
    mesh(rbox(5, 6, 10, 2), glow('#ff2a2a', 1.6), o, [-80, 96, 0]);
    mesh(rbox(70, 4, 6, 2), d, o, [-20, 44, 0], [1, 1, 1], [0, 0, D(10)]);                    // frame rail
    mesh(cyl(1.6, 1.6, 40, 6), metal('#888'), o, [-20, 18, -10], [1, 1, 1], [0, 0, D(30)]);  // kick-stand
    return o;
  },
};
const container = PROPS.container;
delete PROPS.container;
PROPS.container_a = () => container('#b03a28');
PROPS.container_b = () => container('#2a5aa0');
