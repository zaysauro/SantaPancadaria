import type { EnemyKind } from '../config/EnemyConfig';
import type { PickupKind } from '../entities/Pickups';
import type { WeaponKind } from '../config/Weapons';

export type Theme = 'centro' | 'industrial' | 'metro' | 'entretenimento' | 'complexo';
export type Track = 'city' | 'industrial' | 'metro' | 'party' | 'fortress';

export interface SpawnDef { kind: EnemyKind; side?: 'left' | 'right'; delay?: number }
export interface WaveDef { x: number; spawns: SpawnDef[]; maxActive?: number; label?: string }
export interface PropDef { x: number; z?: number; frame?: string; destructible?: string; wall?: boolean; y?: number; scale?: number; flip?: boolean; alpha?: number }
export interface ItemDef { x: number; z: number; kind: PickupKind }
export interface WeaponDef { x: number; z: number; kind: WeaponKind }
export type StageEvent = 'rain' | 'snow' | 'steam' | 'train' | 'party' | 'alarm' | 'sparks';

export interface StageDef {
  id: number;
  name: string;
  subtitle: string;
  theme: Theme;
  track: Track;
  length: number;
  waves: WaveDef[];
  props: PropDef[];
  items: ItemDef[];
  weapons: WeaponDef[];
  events: StageEvent[];
  boss: { id: string; triggerX: number };
}

const Z = { back: 365, mid: 430, front: 495 };

const w = (x: number, spawns: SpawnDef[], maxActive = 4, label?: string): WaveDef => ({ x, spawns, maxActive, label });
const d = (x: number, z: number, destructible: string): PropDef => ({ x, z, destructible });
const p = (x: number, z: number, frame: string, extra: Partial<PropDef> = {}): PropDef => ({ x, z, frame, ...extra });
const wall = (x: number, y: number, frame: string, extra: Partial<PropDef> = {}): PropDef => ({ x, y, frame, wall: true, ...extra });
const coins = (x: number, z: number, n: number, step = 34): ItemDef[] => Array.from({ length: n }, (_, i) => ({ x: x + i * step, z, kind: 'coin' as PickupKind }));

export const STAGES: StageDef[] = [
  {
    id: 1, name: 'CENTRO DA CIDADE', subtitle: 'Noite chuvosa no centro', theme: 'centro', track: 'city', length: 5600, events: ['rain'],
    waves: [
      w(520, [{ kind: 'capanga', side: 'right' }, { kind: 'capanga', side: 'right', delay: 900 }], 3, 'Primeiros capangas'),
      w(1250, [{ kind: 'capanga', side: 'right' }, { kind: 'ligeira', side: 'left', delay: 600 }, { kind: 'capanga', side: 'right', delay: 1800 }]),
      w(2100, [{ kind: 'armado', side: 'right' }, { kind: 'capanga', side: 'left', delay: 400 }, { kind: 'atirador', side: 'right', delay: 1200 }, { kind: 'capanga', side: 'right', delay: 2600 }]),
      w(3000, [{ kind: 'brutamontes', side: 'right' }, { kind: 'capanga', side: 'left', delay: 800 }, { kind: 'ligeira', side: 'right', delay: 1500 }]),
      w(3900, [{ kind: 'ligeira', side: 'left' }, { kind: 'ligeira', side: 'right' }, { kind: 'armado', side: 'right', delay: 1400 }, { kind: 'atirador', side: 'left', delay: 2000 }, { kind: 'capanga', side: 'right', delay: 3000 }], 4),
    ],
    props: [
      wall(700, 330, 'neon_arrow'), wall(1720, 300, 'neon_cocktail'), wall(2620, 318, 'neon_star'), wall(3560, 300, 'neon_bolt'), wall(4420, 330, 'neon_arrow'), wall(5100, 306, 'neon_heart'),
      p(140, Z.back, 'lamp_post'), p(420, Z.back, 'car_a'), d(560, Z.mid, 'trash_can'), p(860, Z.back, 'bus_stop'), d(1000, Z.front, 'cone'), d(1040, Z.front, 'cone'),
      p(1240, Z.back, 'lamp_post'), p(1500, Z.back, 'dumpster'), d(1600, Z.mid, 'crate'), d(1650, Z.front, 'crate_big'), p(1800, Z.back, 'car_b'),
      p(2000, Z.back, 'lamp_post'), p(2260, Z.back, 'phone_booth'), d(2500, Z.mid, 'barrel'), d(2560, Z.front, 'barrel'), d(2700, Z.back, 'newsbox'), p(2900, Z.back, 'car_c'),
      p(3400, Z.back, 'lamp_post'), d(3480, Z.mid, 'trash_can'), d(3520, Z.front, 'trash_bag'), p(3820, Z.back, 'bus_stop'), d(4100, Z.mid, 'crate'), d(4150, Z.mid, 'crate'),
      p(4300, Z.back, 'hydrant'), d(4500, Z.front, 'vending'), p(4700, Z.back, 'lamp_post'), p(4900, Z.back, 'car_b'), p(5300, Z.back, 'lamp_post'), d(5450, Z.mid, 'drum'),
    ],
    items: [...coins(300, Z.mid, 5), { x: 1180, z: Z.front, kind: 'food_pastel' }, ...coins(1700, Z.back, 4), { x: 2420, z: Z.back, kind: 'energy' }, ...coins(2800, Z.front, 5), { x: 3300, z: Z.mid, kind: 'food_coxinha' }, ...coins(3600, Z.mid, 4), { x: 4350, z: Z.front, kind: 'food_pizza' }, ...coins(4800, Z.back, 6), { x: 5200, z: Z.mid, kind: 'heart' }],
    weapons: [{ x: 1300, z: Z.front, kind: 'garrafa' }, { x: 3250, z: Z.mid, kind: 'cano' }],
    boss: { id: 'domneon', triggerX: 4700 },
  },
  {
    id: 2, name: 'DISTRITO INDUSTRIAL', subtitle: 'Galpões abandonados sob a nevasca', theme: 'industrial', track: 'industrial', length: 5800, events: ['steam', 'sparks', 'snow'],
    waves: [
      w(500, [{ kind: 'capanga', side: 'right' }, { kind: 'armado', side: 'right', delay: 800 }], 3),
      w(1300, [{ kind: 'brutamontes', side: 'right' }, { kind: 'capanga', side: 'left', delay: 600 }, { kind: 'capanga', side: 'left', delay: 1800 }]),
      w(2200, [{ kind: 'armado', side: 'left' }, { kind: 'armado', side: 'right' }, { kind: 'atirador', side: 'right', delay: 1200 }, { kind: 'ligeira', side: 'left', delay: 2400 }]),
      w(3100, [{ kind: 'elite', side: 'right' }, { kind: 'capanga', side: 'left', delay: 1500 }, { kind: 'capanga', side: 'left', delay: 3000 }], 3, 'Mini-chefe'),
      w(4000, [{ kind: 'brutamontes', side: 'left' }, { kind: 'brutamontes', side: 'right', delay: 1000 }, { kind: 'atirador', side: 'right', delay: 2000 }, { kind: 'armado', side: 'left', delay: 2800 }]),
    ],
    props: [
      p(200, Z.back, 'container_a'), d(420, Z.mid, 'drum'), d(470, Z.front, 'drum'), p(700, Z.back, 'pipes'), p(950, Z.back, 'forklift'), d(1150, Z.mid, 'crate_big'), d(1220, Z.front, 'crate'),
      p(1400, Z.back, 'container_b'), p(1620, Z.back, 'machine'), d(1800, Z.front, 'barrel'), d(1850, Z.mid, 'barrel'), p(2100, Z.back, 'container_a'), d(2350, Z.mid, 'machine'), p(2500, Z.back, 'pipes'),
      d(2700, Z.front, 'drum'), d(2760, Z.front, 'drum'), d(2820, Z.front, 'drum'), p(3000, Z.back, 'forklift', { flip: true }), p(3300, Z.back, 'container_b'), d(3550, Z.mid, 'crate_big'), p(3800, Z.back, 'machine'),
      d(4000, Z.front, 'crate'), d(4050, Z.front, 'crate'), p(4300, Z.back, 'container_a'), p(4550, Z.back, 'pipes'), d(4800, Z.mid, 'drum'), p(5000, Z.back, 'container_b'), d(5300, Z.mid, 'machine'), p(5600, Z.back, 'forklift'),
    ],
    items: [...coins(320, Z.front, 5), { x: 900, z: Z.mid, kind: 'food_coxinha' }, ...coins(1700, Z.back, 5), { x: 2050, z: Z.front, kind: 'energy' }, ...coins(2600, Z.mid, 4), { x: 3400, z: Z.front, kind: 'food_pizza' }, ...coins(3700, Z.back, 6), { x: 4400, z: Z.mid, kind: 'heart' }, ...coins(4900, Z.front, 5), { x: 5500, z: Z.mid, kind: 'oneup' }],
    weapons: [{ x: 800, z: Z.front, kind: 'cano' }, { x: 2900, z: Z.back, kind: 'taco' }, { x: 4600, z: Z.front, kind: 'cano' }],
    boss: { id: 'ferrugem', triggerX: 4900 },
  },
  {
    id: 3, name: 'BAIRRO SUBTERRÂNEO', subtitle: 'Estação Central, última linha', theme: 'metro', track: 'metro', length: 5600, events: ['train'],
    waves: [
      w(520, [{ kind: 'ligeira', side: 'right' }, { kind: 'ligeira', side: 'left', delay: 700 }], 3),
      w(1300, [{ kind: 'capanga', side: 'right' }, { kind: 'atirador', side: 'right', delay: 600 }, { kind: 'ligeira', side: 'left', delay: 1500 }]),
      w(2200, [{ kind: 'armado', side: 'left' }, { kind: 'ligeira', side: 'right' }, { kind: 'ligeira', side: 'right', delay: 1200 }, { kind: 'atirador', side: 'left', delay: 2200 }]),
      w(3100, [{ kind: 'brutamontes', side: 'right' }, { kind: 'ligeira', side: 'left', delay: 500 }, { kind: 'ligeira', side: 'left', delay: 1500 }, { kind: 'armado', side: 'right', delay: 2600 }]),
      w(4000, [{ kind: 'elite', side: 'left' }, { kind: 'atirador', side: 'right', delay: 1200 }, { kind: 'ligeira', side: 'right', delay: 2400 }, { kind: 'ligeira', side: 'left', delay: 3200 }], 3, 'Mini-chefe'),
    ],
    props: [
      p(120, Z.back, 'pillar'), d(300, Z.mid, 'vending'), p(520, Z.back, 'bench'), d(760, Z.front, 'trash_can'), p(900, Z.back, 'pillar'), d(1100, Z.back, 'newsbox'), p(1300, Z.back, 'turnstile'), p(1350, Z.back, 'turnstile'),
      wall(1500, 220, 'sign_exit'), p(1700, Z.back, 'pillar'), d(1900, Z.mid, 'vending'), p(2100, Z.back, 'bench'), d(2300, Z.front, 'trash_bag'), d(2340, Z.front, 'trash_can'), p(2500, Z.back, 'pillar'),
      d(2800, Z.back, 'sign_exit'), p(3000, Z.back, 'bench'), d(3200, Z.mid, 'vending'), p(3300, Z.back, 'pillar'), d(3600, Z.front, 'crate'), d(3650, Z.front, 'crate'), p(3900, Z.back, 'turnstile'),
      p(4100, Z.back, 'pillar'), d(4300, Z.mid, 'newsbox'), p(4500, Z.back, 'bench'), d(4800, Z.mid, 'vending'), p(4900, Z.back, 'pillar'), wall(5100, 220, 'sign_exit'), p(5400, Z.back, 'bench'),
    ],
    items: [...coins(350, Z.mid, 5), { x: 1000, z: Z.front, kind: 'food_refri' }, ...coins(1600, Z.back, 5), { x: 2050, z: Z.mid, kind: 'energy' }, ...coins(2600, Z.front, 5), { x: 3450, z: Z.mid, kind: 'food_acai' }, ...coins(3800, Z.back, 5), { x: 4650, z: Z.front, kind: 'heart' }, ...coins(5200, Z.mid, 6)],
    weapons: [{ x: 1200, z: Z.mid, kind: 'garrafa' }, { x: 3500, z: Z.front, kind: 'placa' }],
    boss: { id: 'faisca', triggerX: 4700 },
  },
  {
    id: 4, name: 'DISTRITO DO ENTRETENIMENTO', subtitle: 'A rua que nunca dorme', theme: 'entretenimento', track: 'party', length: 5800, events: ['party', 'rain'],
    waves: [
      w(520, [{ kind: 'capanga', side: 'right' }, { kind: 'ligeira', side: 'right', delay: 700 }, { kind: 'capanga', side: 'left', delay: 1600 }]),
      w(1350, [{ kind: 'armado', side: 'right' }, { kind: 'armado', side: 'left', delay: 500 }, { kind: 'atirador', side: 'right', delay: 1400 }]),
      w(2200, [{ kind: 'brutamontes', side: 'left' }, { kind: 'ligeira', side: 'right', delay: 400 }, { kind: 'ligeira', side: 'right', delay: 1200 }, { kind: 'capanga', side: 'left', delay: 2400 }]),
      w(3100, [{ kind: 'elite', side: 'right' }, { kind: 'ligeira', side: 'left', delay: 1000 }, { kind: 'armado', side: 'left', delay: 2200 }], 3, 'Mini-chefe'),
      w(4000, [{ kind: 'atirador', side: 'left' }, { kind: 'atirador', side: 'right' }, { kind: 'brutamontes', side: 'right', delay: 1200 }, { kind: 'ligeira', side: 'left', delay: 2200 }, { kind: 'capanga', side: 'right', delay: 3200 }], 4),
    ],
    props: [
      ...['neon_cocktail', 'neon_note', 'neon_star', 'neon_lips', 'neon_heart', 'neon_crown', 'neon_arrow', 'neon_bolt'].flatMap((f, i) => [wall(260 + i * 700, 232 - (i % 3) * 14, f), wall(610 + i * 700, 250 - (i % 2) * 18, ['neon_heart', 'neon_star', 'neon_note', 'neon_cocktail'][i % 4])]),
      p(150, Z.back, 'lamp_round'), d(380, Z.mid, 'table'), d(440, Z.front, 'chair'), d(330, Z.front, 'chair'), p(700, Z.back, 'moto'), d(950, Z.mid, 'speaker'), p(1150, Z.back, 'lamp_round'),
      d(1400, Z.front, 'planter'), d(1600, Z.mid, 'table'), d(1660, Z.front, 'chair'), p(1900, Z.back, 'moto', { flip: true }), d(2150, Z.front, 'speaker'), p(2350, Z.back, 'lamp_round'), d(2600, Z.mid, 'vending'),
      d(2850, Z.mid, 'table'), d(2900, Z.front, 'chair'), d(2800, Z.front, 'chair'), p(3100, Z.back, 'phone_booth'), d(3350, Z.front, 'planter'), p(3600, Z.back, 'moto'), d(3850, Z.mid, 'speaker'), p(4050, Z.back, 'lamp_round'),
      d(4300, Z.mid, 'table'), d(4360, Z.front, 'chair'), d(4600, Z.front, 'trash_can'), p(4800, Z.back, 'moto', { flip: true }), d(5050, Z.mid, 'speaker'), p(5300, Z.back, 'lamp_round'), d(5500, Z.front, 'planter'),
    ],
    items: [...coins(300, Z.front, 6), { x: 1050, z: Z.mid, kind: 'food_pizza' }, ...coins(1750, Z.back, 5), { x: 2300, z: Z.front, kind: 'energy' }, ...coins(2700, Z.mid, 5), { x: 3500, z: Z.back, kind: 'food_acai' }, ...coins(3950, Z.front, 6), { x: 4700, z: Z.mid, kind: 'heart' }, ...coins(5200, Z.back, 5), { x: 5550, z: Z.mid, kind: 'oneup' }],
    weapons: [{ x: 1200, z: Z.back, kind: 'garrafa' }, { x: 2500, z: Z.front, kind: 'taco' }, { x: 4500, z: Z.mid, kind: 'garrafa' }],
    boss: { id: 'mcblitz', triggerX: 4900 },
  },
  {
    id: 5, name: 'COMPLEXO DO CAOS', subtitle: 'Fortaleza da organização, noite de neve', theme: 'complexo', track: 'fortress', length: 6200, events: ['alarm', 'sparks', 'snow'],
    waves: [
      w(520, [{ kind: 'armado', side: 'right' }, { kind: 'armado', side: 'right', delay: 800 }, { kind: 'atirador', side: 'left', delay: 1600 }]),
      w(1400, [{ kind: 'brutamontes', side: 'right' }, { kind: 'ligeira', side: 'left', delay: 500 }, { kind: 'ligeira', side: 'right', delay: 1300 }, { kind: 'armado', side: 'left', delay: 2400 }]),
      w(2300, [{ kind: 'elite', side: 'right' }, { kind: 'atirador', side: 'left', delay: 1000 }, { kind: 'atirador', side: 'right', delay: 2000 }], 3, 'Mini-chefe'),
      w(3200, [{ kind: 'armado', side: 'left' }, { kind: 'armado', side: 'right' }, { kind: 'brutamontes', side: 'right', delay: 1200 }, { kind: 'ligeira', side: 'left', delay: 2200 }, { kind: 'capanga', side: 'right', delay: 3000 }], 4),
      w(4100, [{ kind: 'elite', side: 'left' }, { kind: 'elite', side: 'right', delay: 1500 }, { kind: 'atirador', side: 'right', delay: 2500 }], 3, 'Dois capitães'),
      w(4900, [{ kind: 'brutamontes', side: 'left' }, { kind: 'ligeira', side: 'right' }, { kind: 'ligeira', side: 'right', delay: 800 }, { kind: 'armado', side: 'left', delay: 1800 }, { kind: 'atirador', side: 'right', delay: 2800 }], 4),
    ],
    props: [
      p(160, Z.back, 'barrier'), d(400, Z.mid, 'crate_big'), d(470, Z.front, 'crate'), p(700, Z.back, 'server'), wall(800, 140, 'camera'), p(1000, Z.back, 'banner'), d(1200, Z.mid, 'drum'), d(1250, Z.front, 'drum'),
      p(1500, Z.back, 'barrier'), d(1750, Z.back, 'server'), wall(1900, 140, 'camera'), p(2100, Z.back, 'banner'), d(2350, Z.mid, 'machine'), p(2600, Z.back, 'container_a'), d(2850, Z.front, 'crate'), d(2900, Z.front, 'crate'),
      p(3100, Z.back, 'server'), wall(3200, 140, 'camera'), d(3400, Z.mid, 'drum'), p(3600, Z.back, 'barrier'), p(3850, Z.back, 'banner'), d(4100, Z.mid, 'server'), p(4350, Z.back, 'container_b'), d(4600, Z.front, 'crate_big'),
      wall(4700, 140, 'camera'), p(4900, Z.back, 'banner'), d(5150, Z.mid, 'machine'), p(5400, Z.back, 'server'), p(5650, Z.back, 'barrier'), p(5900, Z.back, 'banner'), p(6050, Z.back, 'banner'),
    ],
    items: [...coins(320, Z.mid, 5), { x: 950, z: Z.front, kind: 'food_coxinha' }, ...coins(1650, Z.back, 5), { x: 2000, z: Z.mid, kind: 'energy' }, ...coins(2500, Z.front, 5), { x: 3000, z: Z.mid, kind: 'food_pizza' }, ...coins(3700, Z.back, 6), { x: 4250, z: Z.front, kind: 'heart' }, ...coins(4700, Z.mid, 5), { x: 5250, z: Z.front, kind: 'oneup' }, { x: 5700, z: Z.mid, kind: 'food_pizza' }, { x: 5750, z: Z.back, kind: 'energy' }],
    weapons: [{ x: 900, z: Z.front, kind: 'cano' }, { x: 2700, z: Z.mid, kind: 'taco' }, { x: 4450, z: Z.front, kind: 'cano' }],
    boss: { id: 'comandante', triggerX: 5300 },
  },
];
