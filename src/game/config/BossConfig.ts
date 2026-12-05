import type { AttackDef } from './CharacterStats';

export type BossMove = 'punch' | 'smash' | 'dash' | 'projectile' | 'spread' | 'shockwave' | 'summon' | 'sign' | 'taunt';

export interface BossPhase {
  hpAbove: number;                           // phase is active while hp/maxHp > hpAbove
  speedMul: number;
  cooldown: number;                          // ms between actions
  near: Partial<Record<BossMove, number>>;   // weights when close (< 150)
  mid: Partial<Record<BossMove, number>>;    // 150..360
  far: Partial<Record<BossMove, number>>;    // > 360
  tint?: number;
}

export interface BossStage { hp: number; phases: BossPhase[]; name?: string }

export interface BossDef {
  id: string;
  name: string;
  title: string;
  atlas: string;
  scale: number;
  speed: number;
  runSpeed: number;
  body: { w: number; h: number };
  weight: number;
  score: number;
  stages: BossStage[];                       // >1 = multi-stage fight with a refilled bar
  punch: AttackDef; smash: AttackDef; dash: AttackDef;
  projectileFrame: string;
  summonKind?: 'capanga' | 'ligeira' | 'armado';
  music: 'boss';
}

const punch = (dmg: number, w = 96): AttackDef => ({ id: 'boss_punch', anim: 'cross', duration: 540, activeFrom: 230, activeTo: 370, box: { dx: 34, dy: -130, w, h: 76 }, damage: dmg, knockback: 330, launch: 0, lunge: 120, energyGain: 0, sfx: 'punch' });
const smash = (dmg: number): AttackDef => ({ id: 'boss_smash', anim: 'heavy', duration: 1050, activeFrom: 540, activeTo: 740, box: { dx: 26, dy: -150, w: 140, h: 110 }, damage: dmg, knockback: 520, launch: 380, lunge: 60, energyGain: 0, heavy: true, hitstop: 100, sfx: 'heavy' });
const dash = (dmg: number, lunge = 600): AttackDef => ({ id: 'boss_dash', anim: 'charge', duration: 800, activeFrom: 210, activeTo: 610, box: { dx: 10, dy: -140, w: 110, h: 120 }, damage: dmg, knockback: 480, launch: 300, lunge, energyGain: 0, heavy: true, hitstop: 80, sfx: 'special' });

export const BOSSES: Record<string, BossDef> = {
  domneon: {
    id: 'domneon', name: 'PASTOR NEON', title: 'Dono do templo do Centro', atlas: 'domneon', scale: 1, speed: 110, runSpeed: 260, body: { w: 50, h: 140 }, weight: 2.2, score: 3000,
    punch: punch(12), smash: smash(22), dash: dash(16), projectileFrame: 'ball_magenta', music: 'boss',
    stages: [{ hp: 420, phases: [
      { hpAbove: 0.66, speedMul: 1, cooldown: 800, near: { punch: 6, smash: 3 }, mid: { smash: 4, punch: 2 }, far: { projectile: 5, taunt: 1 } },
      { hpAbove: 0.33, speedMul: 1.12, cooldown: 650, near: { punch: 5, smash: 4 }, mid: { smash: 3, dash: 4 }, far: { spread: 4, dash: 4 } },
      { hpAbove: 0, speedMul: 1.35, cooldown: 450, near: { punch: 4, smash: 5 }, mid: { shockwave: 4, dash: 4 }, far: { spread: 3, dash: 5 }, tint: 0xff8080 },
    ] }],
  },
  ferrugem: {
    id: 'ferrugem', name: 'BISPO OSTENTAÇÃO', title: 'Tesoureiro da Ordem', atlas: 'ferrugem', scale: 1, speed: 90, runSpeed: 230, body: { w: 58, h: 160 }, weight: 3, score: 4000,
    punch: punch(14, 110), smash: smash(26), dash: dash(20, 700), projectileFrame: 'drum', music: 'boss',
    stages: [{ hp: 520, phases: [
      { hpAbove: 0.6, speedMul: 1, cooldown: 900, near: { smash: 5, punch: 4 }, mid: { dash: 4, smash: 2 }, far: { projectile: 4, dash: 3 } },
      { hpAbove: 0.3, speedMul: 1.1, cooldown: 700, near: { smash: 5, punch: 3 }, mid: { shockwave: 3, dash: 4 }, far: { projectile: 4, dash: 4 } },
      { hpAbove: 0, speedMul: 1.3, cooldown: 500, near: { smash: 6, punch: 2 }, mid: { shockwave: 5, dash: 4 }, far: { dash: 6, projectile: 3 }, tint: 0xffa060 },
    ] }],
  },
  faisca: {
    id: 'faisca', name: 'APÓSTOLA DO CAOS', title: 'Pregadora dos Túneis', atlas: 'faisca', scale: 1, speed: 170, runSpeed: 360, body: { w: 36, h: 120 }, weight: 1, score: 4500,
    punch: { ...punch(9, 80), anim: 'kick', duration: 420, activeFrom: 160, activeTo: 280 }, smash: { ...smash(16), anim: 'special', duration: 720, activeFrom: 320, activeTo: 480 }, dash: { ...dash(14, 760), anim: 'sweep' },
    projectileFrame: 'weapon_placa', music: 'boss',
    stages: [{ hp: 380, phases: [
      { hpAbove: 0.6, speedMul: 1.1, cooldown: 550, near: { punch: 6, smash: 2 }, mid: { dash: 5, sign: 2 }, far: { sign: 5, dash: 3 } },
      { hpAbove: 0.3, speedMul: 1.25, cooldown: 450, near: { punch: 5, smash: 3 }, mid: { dash: 6, sign: 2 }, far: { sign: 4, dash: 5 } },
      { hpAbove: 0, speedMul: 1.45, cooldown: 350, near: { punch: 5, smash: 4 }, mid: { dash: 6, spread: 2 }, far: { sign: 3, dash: 6 }, tint: 0xa0d0ff },
    ] }],
  },
  mcblitz: {
    id: 'mcblitz', name: 'PROFETA DO APOCALIPSE', title: 'A voz dos megatelões', atlas: 'mcblitz', scale: 1, speed: 120, runSpeed: 280, body: { w: 48, h: 138 }, weight: 1.8, score: 5000,
    punch: punch(12), smash: smash(20), dash: dash(16), projectileFrame: 'ball_magenta', summonKind: 'capanga', music: 'boss',
    stages: [{ hp: 460, phases: [
      { hpAbove: 0.66, speedMul: 1, cooldown: 700, near: { punch: 6, smash: 2 }, mid: { dash: 3, spread: 3, summon: 2 }, far: { spread: 4, summon: 3, taunt: 1 } },
      { hpAbove: 0.33, speedMul: 1.15, cooldown: 600, near: { punch: 5, smash: 4 }, mid: { dash: 4, spread: 3, summon: 2 }, far: { spread: 4, summon: 3, dash: 3 } },
      { hpAbove: 0, speedMul: 1.3, cooldown: 450, near: { punch: 4, smash: 5 }, mid: { shockwave: 3, dash: 4, summon: 2 }, far: { spread: 5, summon: 2, dash: 4 }, tint: 0xffd0ff },
    ] }],
  },
  comandante: {
    id: 'comandante', name: 'PASTORA NAIRA', title: 'Líder da Ordem dos Iluminados', atlas: 'comandante', scale: 1, speed: 120, runSpeed: 290, body: { w: 52, h: 150 }, weight: 2.6, score: 10000,
    punch: punch(14, 100), smash: smash(26), dash: dash(20, 720), projectileFrame: 'ball_red', summonKind: 'armado', music: 'boss',
    stages: [
      { hp: 480, name: 'PASTORA NAIRA', phases: [
        { hpAbove: 0.5, speedMul: 1, cooldown: 700, near: { punch: 6, smash: 3 }, mid: { dash: 4, smash: 2, spread: 2 }, far: { spread: 5, summon: 2, dash: 2 } },
        { hpAbove: 0, speedMul: 1.15, cooldown: 550, near: { punch: 5, smash: 4 }, mid: { dash: 4, shockwave: 3 }, far: { spread: 4, dash: 4, summon: 2 } },
      ] },
      { hp: 560, name: 'PASTORA NAIRA · REVELAÇÃO', phases: [
        { hpAbove: 0.5, speedMul: 1.3, cooldown: 450, near: { punch: 4, smash: 5 }, mid: { dash: 5, shockwave: 4 }, far: { spread: 5, dash: 5 }, tint: 0xff6060 },
        { hpAbove: 0, speedMul: 1.5, cooldown: 350, near: { smash: 6, punch: 3 }, mid: { shockwave: 6, dash: 4 }, far: { spread: 6, dash: 6 }, tint: 0xff3030 },
      ] },
    ],
  },
};
