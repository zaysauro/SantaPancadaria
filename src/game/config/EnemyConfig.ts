import type { AttackDef } from './CharacterStats';

export type EnemyKind = 'capanga' | 'ligeira' | 'brutamontes' | 'atirador';

export interface EnemyStats {
  kind: EnemyKind;
  name: string;
  atlas: string;
  prefix: string;      // frame name prefix inside the atlas
  scale: number;
  hp: number;
  speed: number;
  runSpeed: number;
  aggroRange: number;
  attackRange: number;
  attackCooldown: number;
  attack: AttackDef;
  armor: boolean;      // ignores light hitstun
  ranged?: { minDist: number; maxDist: number; interval: number; speed: number; damage: number };
  score: number;
  coinDrop: [number, number];
  body: { w: number; h: number };
  hasKick: boolean;
}

export const ENEMIES: Record<EnemyKind, EnemyStats> = {
  capanga: {
    kind: 'capanga', name: 'Capanga', atlas: 'capanga', prefix: 'capanga', scale: 0.68, hp: 30, speed: 90, runSpeed: 190,
    aggroRange: 430, attackRange: 62, attackCooldown: 1100, armor: false, score: 100, coinDrop: [1, 2], body: { w: 34, h: 94 }, hasKick: false,
    attack: { id: 'thug_punch', anim: 'punch', duration: 620, activeFrom: 300, activeTo: 420, box: { dx: 26, dy: -92, w: 62, h: 50 }, damage: 8, knockback: 240, launch: -120, lunge: 60, energyGain: 0, sfx: 'punch' },
  },
  ligeira: {
    kind: 'ligeira', name: 'Ligeira', atlas: 'ligeira', prefix: 'ligeira', scale: 0.68, hp: 26, speed: 140, runSpeed: 280,
    aggroRange: 520, attackRange: 70, attackCooldown: 700, armor: false, score: 150, coinDrop: [1, 3], body: { w: 30, h: 90 }, hasKick: true,
    attack: { id: 'fast_kick', anim: 'kick', frames: [2, 4], duration: 460, activeFrom: 200, activeTo: 320, box: { dx: 26, dy: -110, w: 72, h: 70 }, damage: 7, knockback: 260, launch: -140, lunge: 140, energyGain: 0, sfx: 'kick' },
  },
  brutamontes: {
    kind: 'brutamontes', name: 'Brutamontes', atlas: 'brutamontes', prefix: 'brutamontes', scale: 0.86, hp: 90, speed: 60, runSpeed: 120,
    aggroRange: 420, attackRange: 84, attackCooldown: 1500, armor: true, score: 300, coinDrop: [3, 5], body: { w: 46, h: 118 }, hasKick: false,
    attack: { id: 'brute_smash', anim: 'heavy', duration: 980, activeFrom: 520, activeTo: 700, box: { dx: 34, dy: -118, w: 92, h: 80 }, damage: 18, knockback: 440, launch: -320, lunge: 40, energyGain: 0, heavy: true, hitstop: 80, sfx: 'heavy' },
  },
  atirador: {
    kind: 'atirador', name: 'Atirador', atlas: 'atirador', prefix: 'atirador', scale: 0.68, hp: 24, speed: 110, runSpeed: 200,
    aggroRange: 600, attackRange: 56, attackCooldown: 1400, armor: false, score: 200, coinDrop: [2, 3], body: { w: 34, h: 94 }, hasKick: false,
    ranged: { minDist: 220, maxDist: 420, interval: 1900, speed: 330, damage: 7 },
    attack: { id: 'thrower_jab', anim: 'punch', duration: 520, activeFrom: 240, activeTo: 360, box: { dx: 24, dy: -90, w: 58, h: 48 }, damage: 6, knockback: 200, launch: -100, lunge: 40, energyGain: 0, sfx: 'punch' },
  },
};

export const BOSS = {
  name: 'DOM NEON', atlas: 'domneon', prefix: 'domneon', scale: 1.02, hp: 420, speed: 110, runSpeed: 260,
  body: { w: 50, h: 140 }, score: 3000,
  punch: { id: 'boss_punch', anim: 'punch', duration: 560, activeFrom: 240, activeTo: 380, box: { dx: 36, dy: -130, w: 96, h: 76 }, damage: 12, knockback: 330, launch: -180, lunge: 120, energyGain: 0, sfx: 'punch' } as AttackDef,
  smash: { id: 'boss_smash', anim: 'heavy', duration: 1100, activeFrom: 560, activeTo: 760, box: { dx: 30, dy: -150, w: 140, h: 110 }, damage: 22, knockback: 520, launch: -380, lunge: 60, energyGain: 0, heavy: true, hitstop: 100, sfx: 'heavy' } as AttackDef,
  dash: { id: 'boss_dash', anim: 'special', frames: [0, 2], duration: 820, activeFrom: 220, activeTo: 620, box: { dx: 10, dy: -140, w: 110, h: 120 }, damage: 16, knockback: 480, launch: -300, lunge: 600, energyGain: 0, heavy: true, hitstop: 80, sfx: 'special' } as AttackDef,
};
