// Pose library and animation clips for the baker.
// A pose is a flat object of named degrees/centimetres; missing keys = 0.
//   body: pitch (fall back +), yaw (spin), lift (cm after grounding), dx (cm forward)
//   lean (spine forward +), chestLean, twist (chest yaw: + = right shoulder forward), hipTwist, side
//   headLean (+ = nod down), headTurn
//   lSh/rSh: [swing (+ forward/up), abd (+ out to the side), twist]  lEl/rEl: bend (+)
//   lHip/rHip: [swing (+ forward), abd]  lKn/rKn: bend (+)  lAn/rAn: flex (+ toes up)
//   hair: swing (+ = backwards, e.g. running)
import * as THREE from 'three';

const D = THREE.MathUtils.degToRad;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

export const GUARD = {
  lean: 6, twist: -14, hipTwist: -8, headLean: -2, headTurn: 8,
  lSh: [52, 12, 0], lEl: 112, rSh: [34, 18, 0], rEl: 128,
  lHip: [12, 4], lKn: 16, rHip: [-12, 6], rKn: 18, rAn: 4,
};
export const RELAX = {
  lean: 3, twist: -6, lSh: [6, 10, 0], lEl: 18, rSh: [4, 10, 0], rEl: 22,
  lHip: [4, 3], lKn: 5, rHip: [-3, 3], rKn: 6,
};

function mix(a, b, t) {
  const out = {};
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    const va = a[k] ?? (Array.isArray(b[k]) ? b[k].map(() => 0) : 0);
    const vb = b[k] ?? (Array.isArray(a[k]) ? a[k].map(() => 0) : 0);
    out[k] = Array.isArray(va) || Array.isArray(vb)
      ? [0, 1, 2].map(i => lerp((va?.[i] ?? 0), (vb?.[i] ?? 0), t))
      : lerp(va, vb, t);
  }
  return out;
}
const P = (base, over) => ({ ...base, ...over });

/** Keyframed clip: keys = [[t, pose], ...] sampled at `times`. */
function keyed(keys, times) {
  return times.map(t => {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const [t0, p0] = keys[i], [t1, p1] = keys[Math.min(i + 1, keys.length - 1)];
    const u = t1 === t0 ? 0 : ease(Math.min(1, Math.max(0, (t - t0) / (t1 - t0))));
    return mix(p0, p1, u);
  });
}
const range = (n, loop = true) => Array.from({ length: n }, (_, i) => i / (loop ? n : n - 1));

// ---------------------------------------------------------------- cycles
function idle(n, style) {
  const base = style.relaxed ? RELAX : GUARD;
  return range(n).map(p => {
    const s = Math.sin(p * Math.PI * 2);
    return P(base, {
      lKn: base.lKn + 4 + 4 * s, rKn: base.rKn + 4 + 4 * s, lean: base.lean + 1.5 * s,
      lSh: [base.lSh[0] + 3 * s, base.lSh[1], 0], rSh: [base.rSh[0] - 2 * s, base.rSh[1], 0],
      lEl: base.lEl + 4 * s, rEl: base.rEl - 3 * s, headLean: (base.headLean ?? 0) - 2 * s, hair: 2 * s,
      lift: -0.6 + 0.6 * s,
    });
  });
}

function walk(n, style) {
  const amp = style.walkAmp ?? 26;
  return range(n).map(p => {
    const a = p * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    const guard = style.relaxed ? 0 : 1;
    return {
      lean: 7, twist: -8 + 7 * s, hipTwist: -4 - 6 * s, headTurn: 6,
      lHip: [amp * s, 3], rHip: [-amp * s, 3],
      lKn: 6 + 36 * Math.max(0, c) + 6 * Math.max(0, -s), rKn: 6 + 36 * Math.max(0, -c) + 6 * Math.max(0, s),
      lAn: 8 * Math.max(0, -s), rAn: 8 * Math.max(0, s),
      lSh: [guard * 40 - 16 * s, 12, 0], rSh: [guard * 26 + 16 * s, 14, 0], lEl: guard * 85 + 20, rEl: guard * 95 + 20,
      lift: 1.5 * Math.abs(c), hair: 4 + 3 * c,
    };
  });
}

function run(n) {
  return range(n).map(p => {
    const a = p * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    return {
      lean: 20, twist: 10 * s, hipTwist: -8 * s, headLean: -10, headTurn: 6,
      lHip: [8 + 46 * s, 2], rHip: [8 - 46 * s, 2],
      lKn: 18 + 70 * Math.max(0, c) + 20 * Math.max(0, -s), rKn: 18 + 70 * Math.max(0, -c) + 20 * Math.max(0, s),
      lAn: 14 * Math.max(0, -s), rAn: 14 * Math.max(0, s),
      lSh: [10 - 52 * s, 10, 0], rSh: [10 + 52 * s, 10, 0], lEl: 92, rEl: 92,
      lift: 5 + 6 * Math.abs(Math.sin(a + 0.6)), hair: 24 + 6 * c,
    };
  });
}

// ---------------------------------------------------------------- strikes
const JAB_EXT = P(GUARD, { lean: 10, twist: -30, hipTwist: -12, lSh: [88, 4, 0], lEl: 4, rSh: [38, 18, 0], rEl: 130, lHip: [16, 4], lKn: 20, rHip: [-18, 6], dx: 6, headLean: 4 });
const CROSS_EXT = P(GUARD, { lean: 14, twist: 26, hipTwist: 18, lSh: [40, 14, 0], lEl: 122, rSh: [86, -14, 0], rEl: 3, lHip: [18, 4], lKn: 26, rHip: [-24, 6], rKn: 6, rAn: 16, dx: 10, headLean: 6 });

function strikes(style) {
  const out = {};
  out.jab = keyed([[0, GUARD], [0.3, JAB_EXT], [0.55, JAB_EXT], [1, GUARD]], [0, 0.18, 0.34, 0.6, 0.85]);
  out.cross = keyed([[0, GUARD], [0.15, P(GUARD, { twist: -24, rSh: [30, 20, 0] })], [0.4, CROSS_EXT], [0.6, CROSS_EXT], [1, GUARD]], [0, 0.16, 0.36, 0.58, 0.82]);
  // heavy: wind-up then rising uppercut / haymaker
  const wind = P(GUARD, { lean: 0, twist: -38, hipTwist: -20, rSh: [-20, 24, 0], rEl: 95, lSh: [60, 10, 0], lEl: 100, lKn: 34, rKn: 38, lHip: [20, 6], rHip: [-16, 8], dx: -2 });
  const upper = P(GUARD, { lean: -12, chestLean: -6, twist: 34, hipTwist: 22, rSh: [156, -6, 0], rEl: 48, lSh: [30, 20, 0], lEl: 110, lKn: 10, rKn: 4, lHip: [16, 4], rHip: [-24, 6], rAn: 24, dx: 10, headLean: -14, lift: 4 });
  out.heavy = keyed([[0, GUARD], [0.3, wind], [0.5, upper], [0.72, upper], [1, GUARD]], [0, 0.16, 0.3, 0.44, 0.58, 0.76, 0.92]);
  // kick: chamber + high snap kick with the lead leg
  const chamber = P(GUARD, { lean: -8, twist: -30, hipTwist: -34, lHip: [86, 10], lKn: 112, lAn: -10, rKn: 10, rHip: [-4, 6], lSh: [40, 30, 0], rSh: [20, 40, 0], lEl: 90, rEl: 80 });
  const kickExt = P(GUARD, { lean: -22, twist: -36, hipTwist: -44, lHip: [108, 18], lKn: 4, lAn: -20, rKn: 6, rHip: [-2, 8], rAn: 10, lSh: [20, 50, 0], rSh: [-10, 60, 0], lEl: 60, rEl: 50, headLean: 6, hair: 16, dx: 4 });
  out.kick = keyed([[0, GUARD], [0.25, chamber], [0.45, kickExt], [0.66, kickExt], [0.82, chamber], [1, GUARD]], [0, 0.14, 0.28, 0.42, 0.58, 0.76, 0.92]);
  // sweep / slide: low extended leg
  const slide = P(GUARD, { pitch: 38, lean: -6, lHip: [86, 6], lKn: 6, rHip: [30, 6], rKn: 100, lSh: [30, 40, 0], rSh: [-40, 30, 0], lEl: 30, rEl: 40, headLean: 20, hair: 30 });
  out.sweep = keyed([[0, GUARD], [0.3, slide], [0.75, slide], [1, GUARD]], [0, 0.2, 0.4, 0.6, 0.85]);
  // overhead weapon swing (one hand)
  const raise = P(GUARD, { lean: -4, twist: -30, rSh: [178, 20, 0], rEl: 70, lSh: [50, 20, 0], lEl: 80, lKn: 24, rKn: 26 });
  const down = P(GUARD, { lean: 22, twist: 24, hipTwist: 14, rSh: [62, -6, 0], rEl: 8, lSh: [20, 26, 0], lEl: 70, lHip: [24, 4], lKn: 34, rHip: [-20, 6], dx: 10, headLean: 10 });
  out.swing = keyed([[0, GUARD], [0.35, raise], [0.55, down], [0.75, down], [1, GUARD]], [0, 0.18, 0.36, 0.5, 0.66, 0.86]);
  // overhead throw
  const back = P(GUARD, { lean: -14, twist: -42, rSh: [150, 30, 0], rEl: 100, lSh: [80, 20, 0], lEl: 30, lHip: [20, 6], lKn: 18, rKn: 30 });
  const rel = P(GUARD, { lean: 20, twist: 30, rSh: [95, -10, 0], rEl: 10, lSh: [10, 30, 0], lEl: 60, lHip: [24, 6], lKn: 34, rHip: [-22, 6], dx: 8 });
  out.throw = keyed([[0, GUARD], [0.4, back], [0.6, rel], [1, GUARD]], [0, 0.2, 0.38, 0.52, 0.7, 0.9]);
  // special: charged energy blast (both palms) or spinning crescent kick
  if (style.special === 'spin') {
    const spinKick = (yaw) => P(kickExt, { yaw, lHip: [96, 30], lean: -16, hair: 30 + (yaw / 360) * 20 });
    out.special = [P(GUARD, { lKn: 30, rKn: 30 }), chamber, spinKick(-60), spinKick(-140), spinKick(-220), spinKick(-300), P(kickExt, { yaw: -360 }), P(chamber, { yaw: -360 })];
  } else {
    const charge = P(GUARD, { lean: 4, twist: -44, hipTwist: -24, rSh: [10, 40, 0], rEl: 120, lSh: [30, 30, 0], lEl: 120, lKn: 46, rKn: 50, lHip: [26, 10], rHip: [-24, 12], dx: -4 });
    const blast = P(GUARD, { lean: 18, twist: 20, hipTwist: 20, rSh: [90, -6, 0], rEl: 0, lSh: [86, 10, 0], lEl: 8, lHip: [34, 6], lKn: 44, rHip: [-34, 8], rKn: 6, rAn: 20, dx: 18, headLean: 6 });
    out.special = keyed([[0, GUARD], [0.35, charge], [0.5, blast], [0.85, blast], [1, GUARD]], [0, 0.12, 0.24, 0.36, 0.48, 0.62, 0.78, 0.92]);
  }
  // shoulder charge / dash attack
  const tackle = P(GUARD, { lean: 30, twist: -50, hipTwist: -30, lSh: [20, 40, 0], lEl: 110, rSh: [-20, 30, 0], rEl: 100, lHip: [40, 4], lKn: 40, rHip: [-30, 4], rKn: 20, headLean: -10, dx: 10, hair: 26 });
  out.charge = keyed([[0, GUARD], [0.3, tackle], [1, tackle]], [0, 0.3, 0.6, 0.9]);
  // air attacks
  out.airkick = [P(GUARD, { lHip: [80, 10], lKn: 100, rHip: [30, 6], rKn: 110, lean: -6 }), P(GUARD, { lHip: [84, 14], lKn: 4, rHip: [26, 6], rKn: 120, lean: -16, lSh: [20, 50, 0], rSh: [0, 60, 0], hair: -20 })];
  out.airpunch = [P(GUARD, { lHip: [40, 6], lKn: 90, rHip: [20, 6], rKn: 100, rSh: [140, 10, 0], rEl: 90 }), P(GUARD, { lHip: [40, 6], lKn: 90, rHip: [20, 6], rKn: 100, lean: 20, rSh: [70, 0, 0], rEl: 4, twist: 20, hair: -20 })];
  // grab & knee
  const grab = P(GUARD, { lean: 12, lSh: [80, 6, 0], lEl: 40, rSh: [76, -8, 0], rEl: 46, twist: 0, hipTwist: 0 });
  out.grab = [grab, P(grab, { lean: 14, lEl: 50, rEl: 54 })];
  out.knee = keyed([[0, grab], [0.45, P(grab, { lean: 18, rHip: [92, 4], rKn: 120, rAn: -10, lKn: 8, dx: 4 })], [1, grab]], [0, 0.25, 0.45, 0.7]);
  return out;
}

// ---------------------------------------------------------------- reactions
function reactions() {
  const out = {};
  const snap = P(GUARD, { lean: -18, chestLean: -10, headLean: -28, lSh: [70, 40, 0], lEl: 60, rSh: [40, 50, 0], rEl: 50, lHip: [10, 6], rHip: [-18, 8], lKn: 20, rKn: 26, hair: -20, dx: -6 });
  out.hit = [snap, P(snap, { lean: -10, headLean: -14 }), P(GUARD, { lean: 0 })];
  const gut = P(GUARD, { lean: 38, chestLean: 14, headLean: 14, lSh: [30, 10, 0], lEl: 100, rSh: [26, 10, 0], rEl: 110, lKn: 30, rKn: 34, hair: 20, dx: -4 });
  out.hit2 = [gut, P(gut, { lean: 28 }), P(GUARD, { lean: 10 })];
  out.knockdown = [
    P(snap, { pitch: 18, lift: 8 }),
    { pitch: 42, lean: -10, headLean: -20, lSh: [90, 60, 0], rSh: [110, 70, 0], lEl: 30, rEl: 30, lHip: [40, 10], rHip: [20, 10], lKn: 40, rKn: 30, lift: 18, hair: -40 },
    { pitch: 66, lean: 4, headLean: -10, lSh: [130, 60, 0], rSh: [140, 60, 0], lEl: 30, rEl: 20, lHip: [60, 12], rHip: [40, 10], lKn: 50, rKn: 60, lift: 14, hair: -40 },
    { pitch: 82, lean: 10, headLean: 10, lSh: [150, 60, 0], rSh: [160, 50, 0], lEl: 30, rEl: 30, lHip: [50, 12], rHip: [30, 10], lKn: 50, rKn: 40, lift: 4, hair: -30 },
    { pitch: 90, lean: 0, headLean: 6, lSh: [160, 50, 0], rSh: [150, 60, 0], lEl: 20, rEl: 30, lHip: [24, 10], rHip: [10, 10], lKn: 30, rKn: 18, hair: -20 },
  ];
  const lying = { pitch: 92, lean: 0, headLean: 2, headTurn: 20, lSh: [150, 60, 0], rSh: [140, 70, 0], lEl: 30, rEl: 50, lHip: [14, 12], rHip: [30, 8], lKn: 24, rKn: 50, hair: -10 };
  out.lying = [lying];
  out.getup = [
    P(lying, { lSh: [120, 40, 0], rSh: [100, 40, 0] }),
    { pitch: 52, lean: 22, headLean: 8, lSh: [-30, 20, 0], rSh: [-36, 20, 0], lEl: 10, rEl: 10, lHip: [86, 10], rHip: [70, 10], lKn: 70, rKn: 110 },
    { pitch: 18, lean: 40, headLean: -6, lSh: [10, 20, 0], rSh: [-20, 20, 0], lEl: 30, rEl: 30, lHip: [96, 10], rHip: [10, 8], lKn: 100, rKn: 120 },
    P(GUARD, { lean: 30, lKn: 60, rKn: 70, lHip: [40, 6], rHip: [10, 6] }),
    P(GUARD, { lKn: 30, rKn: 32 }),
  ];
  out.held = [P(gut, { lean: 30, lSh: [10, 30, 0], rSh: [10, 30, 0], lEl: 30, rEl: 30 }), P(gut, { lean: 40, headLean: 24 })];
  return out;
}

function movement(style) {
  const out = {};
  out.crouch = [P(GUARD, { lKn: 40, rKn: 44, lean: 14, lift: 0 }), P(GUARD, { lKn: 70, rKn: 76, lean: 24, lHip: [40, 6], rHip: [0, 8], lSh: [40, 20, 0], rSh: [30, 24, 0] }), P(GUARD, { lKn: 92, rKn: 100, lean: 30, lHip: [52, 8], rHip: [6, 10], lSh: [30, 20, 0], rSh: [20, 30, 0], lEl: 80, rEl: 90 })];
  out.jump_start = [P(GUARD, { lKn: 60, rKn: 64, lean: 18, lHip: [36, 6], rHip: [4, 6] }), P(GUARD, { lKn: 6, rKn: 10, lean: -4, lSh: [120, 20, 0], rSh: [110, 20, 0], lEl: 50, rEl: 60, rAn: -10, lAn: -10, hair: -20 })];
  out.jump = [P(GUARD, { lHip: [60, 8], lKn: 90, rHip: [30, 8], rKn: 100, lean: 4, lSh: [80, 30, 0], rSh: [60, 30, 0], hair: -26 }), P(GUARD, { lHip: [70, 8], lKn: 110, rHip: [40, 8], rKn: 120, lean: 8, lSh: [70, 30, 0], rSh: [50, 30, 0], hair: -16 })];
  out.fall = [P(GUARD, { lHip: [30, 8], lKn: 50, rHip: [0, 8], rKn: 40, lSh: [90, 40, 0], rSh: [70, 40, 0], hair: 20 }), P(GUARD, { lHip: [20, 8], lKn: 30, rHip: [-6, 8], rKn: 26, lSh: [70, 40, 0], rSh: [60, 40, 0], hair: 26 })];
  out.dash = [P(GUARD, { lean: 26, lHip: [40, 4], lKn: 50, rHip: [-40, 4], rKn: 30, lSh: [-20, 20, 0], rSh: [-30, 20, 0], lEl: 40, rEl: 40, headLean: -12, hair: 34 }), P(GUARD, { lean: 30, lHip: [30, 4], lKn: 70, rHip: [-46, 4], rKn: 40, lSh: [-30, 20, 0], rSh: [-36, 20, 0], lEl: 30, rEl: 30, headLean: -14, hair: 40 })];
  const v1 = P(RELAX, { rSh: [176, 8, 0], rEl: 20, lSh: [10, 16, 0], lEl: 60, headLean: -12, lean: -4 });
  const v2 = P(RELAX, { rSh: [168, 4, 0], rEl: 50, lSh: [20, 16, 0], lEl: 90, headLean: -6, lean: -2, lift: 2 });
  out.victory = style.victory === 'both'
    ? [P(RELAX, { lSh: [160, 20, 0], rSh: [160, 20, 0], lEl: 30, rEl: 30 }), P(RELAX, { lSh: [170, 26, 0], rSh: [170, 26, 0], lEl: 10, rEl: 10, lift: 3, headLean: -12 }), P(RELAX, { lSh: [160, 20, 0], rSh: [160, 20, 0], lEl: 30, rEl: 30 }), P(RELAX, { lSh: [170, 26, 0], rSh: [170, 26, 0], lEl: 10, rEl: 10, lift: 3, headLean: -12 })]
    : [P(GUARD, {}), v1, v2, v1, v2, v1];
  out.taunt = [P(RELAX, { rSh: [70, 10, 0], rEl: 70, headLean: -6 }), P(RELAX, { rSh: [74, 10, 0], rEl: 110, headLean: -8, lean: -4 }), P(RELAX, { rSh: [70, 10, 0], rEl: 70, headLean: -6 }), P(RELAX, { rSh: [74, 10, 0], rEl: 110, headLean: -8, lean: -4 })];
  return out;
}

/** All clips for a character: { name: pose[] } */
export function clips(style = {}) {
  return {
    idle: idle(8, style), walk: walk(10, style), run: run(8),
    ...movement(style), ...strikes(style), ...reactions(),
  };
}

// ---------------------------------------------------------------- applying
const SIDES = ['l', 'r'];
export function applyPose(fig, pose) {
  const J = fig.J, g = (k, i) => (Array.isArray(pose[k]) ? pose[k][i] ?? 0 : 0), v = (k) => pose[k] ?? 0;
  J.body.rotation.set(0, D(v('yaw')), D(v('pitch')));
  J.pelvis.rotation.set(0, D(v('hipTwist')), 0);
  J.spine.rotation.set(D(v('side')), D((v('twist') - v('hipTwist')) * 0.4), D(-v('lean') * 0.55));
  J.chest.rotation.set(0, D((v('twist') - v('hipTwist')) * 0.6), D(-(v('lean') * 0.45 + v('chestLean'))));
  J.neck.rotation.set(0, D(v('headTurn') * 0.4 - v('twist') * 0.3), D(-v('headLean') * 0.4));
  J.head.rotation.set(0, D(v('headTurn') * 0.6 - v('twist') * 0.3), D(-v('headLean') * 0.6));
  for (const s of SIDES) {
    const z = s === 'r' ? 1 : -1;
    // shoulder: swing about Z (forward), abduction about X (outwards), twist about Y
    const sh = J[s + 'Sh'];
    sh.rotation.order = 'ZXY';
    sh.rotation.set(D(-z * g(s + 'Sh', 1)), D(g(s + 'Sh', 2)), D(g(s + 'Sh', 0)));
    J[s + 'El'].rotation.set(0, 0, D(v(s + 'El')));
    J[s + 'Hand'].rotation.set(0, 0, D(-8));
    const hip = J[s + 'Hip'];
    hip.rotation.order = 'ZXY';
    hip.rotation.set(D(-z * g(s + 'Hip', 1)), 0, D(g(s + 'Hip', 0)));
    J[s + 'Kn'].rotation.set(0, 0, D(-v(s + 'Kn')));
    // keep feet roughly flat: compensate thigh+knee unless flexed explicitly
    const flat = -(g(s + 'Hip', 0) - v(s + 'Kn'));
    J[s + 'An'].rotation.set(0, 0, D(flat * (pose.pitch ? 0.3 : 0.85) + v(s + 'An')));
  }
  J.hair.rotation.set(0, 0, D(v('hair') * 0.8 + 6));
}
