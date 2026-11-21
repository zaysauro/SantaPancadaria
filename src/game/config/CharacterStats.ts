import type { HeroId } from '../GameConfig';

/** Rectangle relative to the fighter's feet position and facing direction (+x = forward). */
export interface HitboxDef { dx: number; dy: number; w: number; h: number; depth?: number }

export interface AttackDef {
  id: string;
  anim: string;            // animation key suffix, e.g. 'punch'
  frames?: [number, number]; // optional sub-range of frames of that animation
  duration: number;        // total ms (startup + active + recovery)
  activeFrom: number;      // ms
  activeTo: number;        // ms
  box: HitboxDef;
  damage: number;
  knockback: number;       // horizontal impulse applied to target
  launch: number;          // vertical impulse (negative = up)
  lunge: number;           // forward velocity given to the attacker during startup
  energyGain: number;
  heavy?: boolean;         // causes knockdown
  hitstop?: number;        // ms of freeze on hit
  sfx: string;
  comboNext?: number;      // ms window after end to chain the next combo step
}

export interface HeroStats {
  id: HeroId;
  name: string;
  color: number;
  maxHp: number;
  maxEnergy: number;
  walkSpeed: number;
  runSpeed: number;
  accel: number;
  airAccel: number;
  groundDrag: number;
  airDrag: number;
  jumpVelocity: number;
  jumpCut: number;          // multiplier applied to vy when jump released early
  dashSpeed: number;
  dashDuration: number;
  dashCooldown: number;
  dashDamage: number;
  body: { w: number; h: number };
  combo: AttackDef[];       // J chain
  alt: AttackDef;           // K when energy is insufficient (kick/heavy)
  air: AttackDef;           // J in the air
  charge: AttackDef;        // J while running
  weaponSwing: AttackDef;   // J while holding a weapon
  special: AttackDef & { cost: number; projectile?: 'crescent' | 'shock' };
  description: string;
}

const brunoCombo: AttackDef[] = [
  { id: 'punch1', anim: 'punch', frames: [0, 1], duration: 300, activeFrom: 80, activeTo: 180, box: { dx: 26, dy: -92, w: 70, h: 54 }, damage: 7, knockback: 170, launch: 60, lunge: 90, energyGain: 7, sfx: 'punch', comboNext: 260 },
  { id: 'punch2', anim: 'punch', frames: [2, 3], duration: 320, activeFrom: 80, activeTo: 190, box: { dx: 28, dy: -96, w: 74, h: 58 }, damage: 8, knockback: 200, launch: 80, lunge: 110, energyGain: 8, sfx: 'punch', comboNext: 280 },
  { id: 'heavy', anim: 'heavy', duration: 520, activeFrom: 180, activeTo: 320, box: { dx: 30, dy: -100, w: 86, h: 70 }, damage: 16, knockback: 420, launch: 260, lunge: 160, energyGain: 12, heavy: true, hitstop: 70, sfx: 'heavy' },
];

const miyukiCombo: AttackDef[] = [
  { id: 'jab1', anim: 'punch', frames: [0, 1], duration: 240, activeFrom: 60, activeTo: 150, box: { dx: 24, dy: -90, w: 64, h: 50 }, damage: 5, knockback: 150, launch: 40, lunge: 110, energyGain: 7, sfx: 'punch', comboNext: 320 },
  { id: 'jab2', anim: 'punch', frames: [1, 2], duration: 240, activeFrom: 60, activeTo: 150, box: { dx: 26, dy: -92, w: 66, h: 50 }, damage: 5, knockback: 160, launch: 40, lunge: 120, energyGain: 7, sfx: 'punch', comboNext: 320 },
  { id: 'highkick', anim: 'kick', frames: [2, 4], duration: 420, activeFrom: 110, activeTo: 240, box: { dx: 30, dy: -120, w: 92, h: 84 }, damage: 12, knockback: 380, launch: 300, lunge: 170, energyGain: 12, heavy: true, hitstop: 60, sfx: 'kick' },
];

export const HEROES: Record<HeroId, HeroStats> = {
  bruno: {
    id: 'bruno', name: 'BRUNO', color: 0x2ee6ff, maxHp: 100, maxEnergy: 100,
    walkSpeed: 170, runSpeed: 290, accel: 1500, airAccel: 1000, groundDrag: 1700, airDrag: 420,
    jumpVelocity: -660, jumpCut: 0.45, dashSpeed: 640, dashDuration: 190, dashCooldown: 720, dashDamage: 4,
    body: { w: 34, h: 94 },
    combo: brunoCombo,
    alt: brunoCombo[2],
    air: { id: 'airpunch', anim: 'punch', frames: [2, 2], duration: 320, activeFrom: 60, activeTo: 200, box: { dx: 22, dy: -90, w: 70, h: 60 }, damage: 8, knockback: 220, launch: 120, lunge: 0, energyGain: 8, sfx: 'punch' },
    charge: { id: 'shoulder', anim: 'special', frames: [1, 2], duration: 420, activeFrom: 60, activeTo: 260, box: { dx: 10, dy: -100, w: 80, h: 80 }, damage: 12, knockback: 380, launch: 220, lunge: 360, energyGain: 10, heavy: true, hitstop: 50, sfx: 'heavy' },
    weaponSwing: { id: 'swing', anim: 'heavy', duration: 400, activeFrom: 120, activeTo: 240, box: { dx: 20, dy: -104, w: 100, h: 74 }, damage: 14, knockback: 300, launch: 140, lunge: 60, energyGain: 6, hitstop: 40, sfx: 'heavy' },
    special: { id: 'shock', anim: 'special', duration: 900, activeFrom: 300, activeTo: 620, box: { dx: 20, dy: -110, w: 150, h: 110 }, damage: 30, knockback: 560, launch: 380, lunge: 520, energyGain: 0, heavy: true, hitstop: 90, sfx: 'special', cost: 50, projectile: 'shock' },
    description: 'Equilíbrio entre força e agilidade. Golpes de rua pesados e energia azul.',
  },
  miyuki: {
    id: 'miyuki', name: 'MIYUKI', color: 0xff3fa4, maxHp: 100, maxEnergy: 100,
    walkSpeed: 190, runSpeed: 335, accel: 1700, airAccel: 1150, groundDrag: 1800, airDrag: 380,
    jumpVelocity: -700, jumpCut: 0.45, dashSpeed: 720, dashDuration: 170, dashCooldown: 600, dashDamage: 4,
    body: { w: 32, h: 92 },
    combo: miyukiCombo,
    alt: miyukiCombo[2],
    air: { id: 'airkick', anim: 'kick', frames: [2, 2], duration: 320, activeFrom: 60, activeTo: 220, box: { dx: 20, dy: -100, w: 84, h: 70 }, damage: 7, knockback: 220, launch: 140, lunge: 0, energyGain: 8, sfx: 'kick' },
    charge: { id: 'slide', anim: 'kick', frames: [0, 1], duration: 400, activeFrom: 50, activeTo: 240, box: { dx: 10, dy: -90, w: 84, h: 70 }, damage: 10, knockback: 340, launch: 200, lunge: 400, energyGain: 10, heavy: true, hitstop: 40, sfx: 'kick' },
    weaponSwing: { id: 'swing', anim: 'punch', frames: [1, 2], duration: 340, activeFrom: 100, activeTo: 210, box: { dx: 20, dy: -100, w: 96, h: 70 }, damage: 12, knockback: 280, launch: 120, lunge: 70, energyGain: 6, hitstop: 40, sfx: 'heavy' },
    special: { id: 'crescent', anim: 'kick', frames: [0, 2], duration: 700, activeFrom: 160, activeTo: 420, box: { dx: 26, dy: -120, w: 120, h: 100 }, damage: 22, knockback: 460, launch: 340, lunge: 260, energyGain: 0, heavy: true, hitstop: 80, sfx: 'special', cost: 40, projectile: 'crescent' },
    description: 'Golpes rápidos e chutes acrobáticos. Muita mobilidade e energia rosa.',
  },
};
