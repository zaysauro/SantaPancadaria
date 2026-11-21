import type { AttackDef } from './CharacterStats';
import type { WeaponKind } from './Weapons';

export type EnemyKind = 'capanga' | 'ligeira' | 'brutamontes' | 'atirador' | 'armado' | 'elite';

export interface EnemyStats {
  kind: EnemyKind;
  name: string;
  atlas: string;
  scale: number;
  hp: number;
  speed: number;
  runSpeed: number;
  attackRange: number;
  attackCooldown: number;
  attack: AttackDef;
  attack2?: AttackDef;
  armor: boolean;
  ranged?: { minDist: number; maxDist: number; interval: number; speed: number; damage: number };
  weapon?: WeaponKind;    // carried weapon (reach + damage bonus, dropped on death)
  score: number;
  coinDrop: [number, number];
  body: { w: number; h: number };
  weight: number;
  aggression: number;     // 0..1 chance to request an attack slot each decision
  miniBoss?: boolean;
}

export const ENEMIES: Record<EnemyKind, EnemyStats> = {
  capanga: {
    kind: 'capanga', name: 'Capanga', atlas: 'capanga', scale: 0.68, hp: 32, speed: 95, runSpeed: 190,
    attackRange: 58, attackCooldown: 1000, armor: false, score: 100, coinDrop: [1, 2], body: { w: 34, h: 94 }, weight: 1, aggression: 0.6,
    attack: { id: 'thug_punch', anim: 'punch', duration: 600, activeFrom: 280, activeTo: 400, box: { dx: 24, dy: -92, w: 62, h: 50 }, damage: 8, knockback: 240, launch: 0, lunge: 60, energyGain: 0, sfx: 'punch' },
  },
  armado: {
    kind: 'armado', name: 'Armado', atlas: 'armado', scale: 0.68, hp: 40, speed: 90, runSpeed: 180,
    attackRange: 86, attackCooldown: 1300, armor: false, score: 150, coinDrop: [1, 3], body: { w: 34, h: 94 }, weight: 1, aggression: 0.55, weapon: 'cano',
    attack: { id: 'pipe_swing', anim: 'heavy', duration: 760, activeFrom: 380, activeTo: 520, box: { dx: 20, dy: -100, w: 96, h: 70 }, damage: 13, knockback: 320, launch: 180, lunge: 50, energyGain: 0, heavy: true, hitstop: 50, sfx: 'heavy' },
  },
  ligeira: {
    kind: 'ligeira', name: 'Ligeira', atlas: 'ligeira', scale: 0.68, hp: 28, speed: 150, runSpeed: 290,
    attackRange: 66, attackCooldown: 650, armor: false, score: 150, coinDrop: [1, 3], body: { w: 30, h: 90 }, weight: 0.8, aggression: 0.75,
    attack: { id: 'fast_kick', anim: 'kick', frames: [2, 4], duration: 440, activeFrom: 190, activeTo: 300, box: { dx: 26, dy: -110, w: 72, h: 70 }, damage: 7, knockback: 260, launch: 120, lunge: 150, energyGain: 0, sfx: 'kick' },
    attack2: { id: 'fast_jab', anim: 'punch', duration: 360, activeFrom: 140, activeTo: 240, box: { dx: 22, dy: -92, w: 56, h: 48 }, damage: 5, knockback: 160, launch: 0, lunge: 80, energyGain: 0, sfx: 'punch' },
  },
  brutamontes: {
    kind: 'brutamontes', name: 'Brutamontes', atlas: 'brutamontes', scale: 0.86, hp: 95, speed: 65, runSpeed: 125,
    attackRange: 80, attackCooldown: 1500, armor: true, score: 300, coinDrop: [3, 5], body: { w: 46, h: 118 }, weight: 1.8, aggression: 0.5,
    attack: { id: 'brute_smash', anim: 'heavy', duration: 960, activeFrom: 500, activeTo: 680, box: { dx: 30, dy: -118, w: 92, h: 80 }, damage: 18, knockback: 440, launch: 300, lunge: 40, energyGain: 0, heavy: true, hitstop: 80, sfx: 'heavy' },
    attack2: { id: 'brute_grabpunch', anim: 'punch', duration: 700, activeFrom: 320, activeTo: 440, box: { dx: 30, dy: -110, w: 80, h: 70 }, damage: 12, knockback: 300, launch: 0, lunge: 60, energyGain: 0, sfx: 'punch' },
  },
  atirador: {
    kind: 'atirador', name: 'Atirador', atlas: 'atirador', scale: 0.68, hp: 26, speed: 115, runSpeed: 205,
    attackRange: 54, attackCooldown: 1400, armor: false, score: 200, coinDrop: [2, 3], body: { w: 34, h: 94 }, weight: 1, aggression: 0.35,
    ranged: { minDist: 230, maxDist: 420, interval: 1900, speed: 340, damage: 7 },
    attack: { id: 'thrower_jab', anim: 'punch', duration: 520, activeFrom: 240, activeTo: 360, box: { dx: 24, dy: -90, w: 58, h: 48 }, damage: 6, knockback: 200, launch: 0, lunge: 40, energyGain: 0, sfx: 'punch' },
  },
  elite: {
    kind: 'elite', name: 'Capitão Roxo', atlas: 'elite', scale: 0.92, hp: 220, speed: 80, runSpeed: 170,
    attackRange: 84, attackCooldown: 1100, armor: true, score: 1000, coinDrop: [6, 9], body: { w: 48, h: 124 }, weight: 2, aggression: 0.7, miniBoss: true,
    attack: { id: 'elite_smash', anim: 'heavy', duration: 820, activeFrom: 400, activeTo: 560, box: { dx: 30, dy: -120, w: 96, h: 84 }, damage: 16, knockback: 420, launch: 280, lunge: 80, energyGain: 0, heavy: true, hitstop: 70, sfx: 'heavy' },
    attack2: { id: 'elite_rush', anim: 'special', frames: [0, 2], duration: 700, activeFrom: 200, activeTo: 520, box: { dx: 10, dy: -120, w: 90, h: 100 }, damage: 12, knockback: 380, launch: 220, lunge: 420, energyGain: 0, heavy: true, hitstop: 50, sfx: 'special' },
  },
};
