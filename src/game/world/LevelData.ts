import type { EnemyKind } from '../config/EnemyConfig';
import type { PickupKind } from '../entities/Pickups';

export interface PlatformDef { x: number; y: number; w: number; kind?: 'neon' | 'ledge'; solid?: boolean }
export interface EnemyDef { x: number; kind: EnemyKind; min?: number; max?: number; y?: number }
export interface PickupDef { x: number; y: number; kind?: PickupKind }
export interface PropDef { x: number; frame: string; y?: number; depth?: 'back' | 'front'; scale?: number; flip?: boolean }
export interface PitDef { x: number; w: number }
export interface SignDef { x: number; y: number; text: string }
export interface SegmentDef { name: string; from: number; to: number; wall?: boolean }

export interface LevelDef {
  length: number;
  groundY: number;
  segments: SegmentDef[];
  platforms: PlatformDef[];
  enemies: EnemyDef[];
  pickups: PickupDef[];
  props: PropDef[];
  pits: PitDef[];
  signs: SignDef[];
  checkpoints: number[];
  boss: { gateIn: number; gateOut: number; triggerX: number; spawnX: number };
  exitX: number;
}

const G = 480;

function coinArc(x: number, y: number, n: number, step = 36, rise = 18): PickupDef[] {
  const out: PickupDef[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / Math.max(1, n - 1);
    out.push({ x: x + i * step, y: y - Math.sin(t * Math.PI) * rise });
  }
  return out;
}
function coinRow(x: number, y: number, n: number, step = 36): PickupDef[] { return Array.from({ length: n }, (_, i) => ({ x: x + i * step, y })); }

/** FASE 1 — CIDADE NEON. All positions in world pixels; ground top at y=480. */
export const STAGE_ONE: LevelDef = {
  length: 7800,
  groundY: G,
  segments: [
    { name: 'CENTRO DA CIDADE', from: 0, to: 1900 },
    { name: 'AVENIDA NEON', from: 1900, to: 3900 },
    { name: 'BECOS', from: 3900, to: 5700, wall: true },
    { name: 'ÁREA DO CHEFE', from: 5700, to: 7100 },
    { name: 'SAÍDA', from: 7100, to: 7800 },
  ],
  platforms: [
    // Centro — gentle introduction
    { x: 620, y: G - 110, w: 192 }, { x: 980, y: G - 170, w: 192 }, { x: 1320, y: G - 120, w: 128 },
    // Avenida — rising neon walkways
    { x: 2050, y: G - 120, w: 192 }, { x: 2330, y: G - 210, w: 192 }, { x: 2620, y: G - 290, w: 256 }, { x: 2980, y: G - 190, w: 192 },
    { x: 3260, y: G - 120, w: 192 }, { x: 3560, y: G - 230, w: 192, kind: 'ledge' },
    // Becos — tighter, ledges on brick walls
    { x: 4080, y: G - 140, w: 128, kind: 'ledge' }, { x: 4320, y: G - 250, w: 192, kind: 'ledge' }, { x: 4620, y: G - 150, w: 128, kind: 'ledge' },
    { x: 4900, y: G - 240, w: 256, kind: 'ledge' }, { x: 5260, y: G - 140, w: 192, kind: 'ledge' }, { x: 5500, y: G - 260, w: 128, kind: 'ledge' },
    // Boss arena side platforms
    { x: 5900, y: G - 170, w: 192 }, { x: 6760, y: G - 170, w: 192 },
  ],
  pits: [ { x: 2840, w: 112 }, { x: 4770, w: 104 } ],
  enemies: [
    { x: 760, kind: 'capanga', min: 640, max: 900 },
    { x: 1180, kind: 'capanga', min: 1050, max: 1400 },
    { x: 1560, kind: 'capanga', min: 1450, max: 1800 },
    { x: 1620, kind: 'ligeira', min: 1450, max: 1850 },
    // Avenida
    { x: 2200, kind: 'capanga', min: 2000, max: 2400 },
    { x: 2420, kind: 'atirador', y: G - 210, min: 2340, max: 2510 },
    { x: 2700, kind: 'ligeira', min: 2500, max: 2800 },
    { x: 3120, kind: 'capanga', min: 3000, max: 3300 },
    { x: 3200, kind: 'brutamontes', min: 3050, max: 3500 },
    { x: 3650, kind: 'atirador', y: G - 230, min: 3570, max: 3740 },
    { x: 3750, kind: 'ligeira', min: 3550, max: 3880 },
    // Becos
    { x: 4150, kind: 'capanga', min: 4000, max: 4300 },
    { x: 4250, kind: 'ligeira', min: 4000, max: 4500 },
    { x: 4420, kind: 'atirador', y: G - 250, min: 4330, max: 4500 },
    { x: 4680, kind: 'brutamontes', min: 4500, max: 4760 },
    { x: 5050, kind: 'capanga', min: 4920, max: 5200 },
    { x: 5120, kind: 'ligeira', min: 4920, max: 5400 },
    { x: 5350, kind: 'atirador', min: 5250, max: 5450 },
    { x: 5520, kind: 'brutamontes', min: 5400, max: 5650 },
    { x: 5560, kind: 'capanga', min: 5400, max: 5680 },
  ],
  pickups: [
    ...coinRow(300, G - 60, 5), ...coinArc(640, G - 160, 5), ...coinArc(1000, G - 220, 5), ...coinRow(1340, G - 170, 3),
    { x: 1180, y: G - 60, kind: 'heart' }, ...coinRow(1700, G - 60, 4),
    ...coinArc(2060, G - 170, 5), ...coinArc(2340, G - 260, 5), ...coinRow(2640, G - 340, 7), ...coinArc(2850, G - 90, 4, 38, 60),
    { x: 3000, y: G - 240, kind: 'energy' }, ...coinRow(3280, G - 170, 5), ...coinArc(3580, G - 280, 5), ...coinRow(3400, G - 60, 4),
    ...coinRow(4100, G - 190, 3), ...coinRow(4340, G - 300, 5), { x: 4640, y: G - 200, kind: 'heart' }, ...coinArc(4780, G - 80, 4, 36, 70),
    ...coinRow(4920, G - 290, 7), ...coinRow(5280, G - 190, 5), { x: 5540, y: G - 310, kind: 'energy' }, ...coinRow(5600, G - 60, 3),
    { x: 5940, y: G - 220, kind: 'heart' }, { x: 6800, y: G - 220, kind: 'energy' },
    ...coinRow(7250, G - 60, 8),
  ],
  props: [
    { x: 140, frame: 'lamp_post', depth: 'back' }, { x: 420, frame: 'car_a', depth: 'back' }, { x: 560, frame: 'trash_can', depth: 'back' },
    { x: 860, frame: 'bus_stop', depth: 'back' }, { x: 1090, frame: 'hydrant', depth: 'front' }, { x: 1240, frame: 'lamp_post', depth: 'back' },
    { x: 1500, frame: 'dumpster', depth: 'back' }, { x: 1680, frame: 'car_b', depth: 'back' }, { x: 1880, frame: 'cone', depth: 'front' },
    { x: 2000, frame: 'lamp_post', depth: 'back' }, { x: 2260, frame: 'phone_booth', depth: 'back' }, { x: 2500, frame: 'barrel', depth: 'front' },
    { x: 2560, frame: 'barrel', depth: 'front' }, { x: 2780, frame: 'arrow_sign', y: G - 120, depth: 'back' }, { x: 3060, frame: 'car_a', depth: 'back' },
    { x: 3400, frame: 'lamp_post', depth: 'back' }, { x: 3480, frame: 'trash_can', depth: 'front' }, { x: 3820, frame: 'bus_stop', depth: 'back' },
    { x: 3960, frame: 'graffiti_a', y: G - 150, depth: 'back' }, { x: 4200, frame: 'dumpster', depth: 'back' }, { x: 4480, frame: 'graffiti_b', y: G - 160, depth: 'back' },
    { x: 4580, frame: 'crate', depth: 'front' }, { x: 4620, frame: 'crate', y: G - 48, depth: 'front' }, { x: 4700, frame: 'arrow_sign', y: G - 120, depth: 'back' },
    { x: 5000, frame: 'graffiti_c', y: G - 170, depth: 'back' }, { x: 5100, frame: 'trash_can', depth: 'front' }, { x: 5230, frame: 'barrel', depth: 'front' },
    { x: 5450, frame: 'fence', depth: 'back' }, { x: 5600, frame: 'cone', depth: 'front' },
    { x: 5760, frame: 'lamp_post', depth: 'back' }, { x: 6060, frame: 'car_b', depth: 'back' }, { x: 6500, frame: 'dumpster', depth: 'back' }, { x: 7000, frame: 'lamp_post', depth: 'back' },
    { x: 7200, frame: 'bus_stop', depth: 'back' }, { x: 7450, frame: 'car_a', depth: 'back' }, { x: 7620, frame: 'lamp_post', depth: 'back' },
  ],
  signs: [
    { x: 240, y: G - 180, text: '← →  MOVER      ESPAÇO  PULAR' },
    { x: 700, y: G - 250, text: 'J  SOCO / COMBO      K  ESPECIAL' },
    { x: 1100, y: G - 300, text: 'SHIFT  DASH      T  TROCAR' },
    { x: 2840, y: G - 190, text: 'CUIDADO: BURACO' },
  ],
  checkpoints: [1960, 3950, 5720],
  boss: { gateIn: 5800, gateOut: 7040, triggerX: 6080, spawnX: 6900 },
  exitX: 7700,
};
