import Phaser from 'phaser';
import type { Hittable } from '../combat/Hitbox';
import type { HitInfo } from '../combat/DamageSystem';
import type { StageScene } from '../scenes/StageScene';
import type { PickupKind } from './Pickups';
import type { WeaponKind } from '../config/Weapons';

export interface DestructibleDef { frame: string; hp: number; w: number; h: number; drops?: (PickupKind | `weapon_${WeaponKind}`)[]; debrisTint?: number; shards?: boolean }

export const DESTRUCTIBLES: Record<string, DestructibleDef> = {
  crate: { frame: 'crate', hp: 20, w: 46, h: 46, drops: ['coin', 'coin', 'food_pastel'], debrisTint: 0xb07838 },
  crate_big: { frame: 'crate_big', hp: 35, w: 66, h: 66, drops: ['coin', 'coin', 'coin', 'weapon_taco'], debrisTint: 0xb07838 },
  barrel: { frame: 'barrel', hp: 30, w: 40, h: 54, drops: ['coin', 'coin', 'weapon_cano'], debrisTint: 0x4860a0 },
  drum: { frame: 'drum', hp: 30, w: 44, h: 58, drops: ['coin', 'food_coxinha'], debrisTint: 0xa03030 },
  trash_can: { frame: 'trash_can', hp: 16, w: 36, h: 50, drops: ['coin', 'weapon_garrafa'], debrisTint: 0x3c6a46 },
  trash_bag: { frame: 'trash_bag', hp: 10, w: 44, h: 36, drops: ['coin'], debrisTint: 0x30303a },
  cone: { frame: 'cone', hp: 8, w: 24, h: 30, drops: ['coin'], debrisTint: 0xff7a1e },
  vending: { frame: 'vending', hp: 60, w: 70, h: 130, drops: ['food_refri', 'food_refri', 'coin', 'coin', 'energy'], debrisTint: 0xc83c48, shards: true },
  newsbox: { frame: 'newsbox', hp: 18, w: 36, h: 60, drops: ['coin', 'coin'], debrisTint: 0x2864b4 },
  table: { frame: 'table', hp: 24, w: 86, h: 60, drops: ['food_pizza', 'coin'], debrisTint: 0xc83c5a },
  chair: { frame: 'chair', hp: 10, w: 40, h: 60, drops: ['coin'], debrisTint: 0x3c3c46 },
  speaker: { frame: 'speaker', hp: 40, w: 70, h: 120, drops: ['coin', 'coin', 'energy'], debrisTint: 0x222228 },
  planter: { frame: 'planter', hp: 14, w: 56, h: 70, drops: ['coin', 'food_acai'], debrisTint: 0x6e4632 },
  server: { frame: 'server', hp: 50, w: 90, h: 130, drops: ['coin', 'coin', 'coin', 'energy'], debrisTint: 0x283c50, shards: true },
  camera: { frame: 'camera', hp: 8, w: 40, h: 40, drops: ['coin'], debrisTint: 0x50546a },
  machine: { frame: 'machine', hp: 55, w: 110, h: 100, drops: ['coin', 'coin', 'weapon_cano', 'food_coxinha'], debrisTint: 0x50606a },
  sign_exit: { frame: 'sign_exit', hp: 14, w: 160, h: 50, drops: ['weapon_placa'], debrisTint: 0x1e3c8c },
};

/** Breakable street furniture: reacts to hits, breaks into debris and drops items. */
export class Destructible implements Hittable {
  readonly def: DestructibleDef;
  readonly s: Phaser.GameObjects.Image;
  readonly shadow: Phaser.GameObjects.Image;
  hp: number; h = 0; alive = true;
  bodyW: number; bodyH: number;
  private lastHit = 0;
  constructor(private scene: StageScene, public x: number, public z: number, public id: string, private hangY = 0) {
    this.def = DESTRUCTIBLES[id];
    this.hp = this.def.hp; this.bodyW = this.def.w; this.bodyH = this.def.h;
    this.h = hangY;
    this.s = scene.add.image(x, z - hangY, 'props', this.def.frame).setOrigin(0.5, 1).setDepth(z);
    this.shadow = scene.add.image(x, z + 2, 'items', 'shadow').setScale(this.def.w / 44, 0.7).setAlpha(0.4).setDepth(z - 0.8);
    if (hangY) this.shadow.setVisible(false);
  }
  get invulnerable() { return this.scene.time.now - this.lastHit < 80; }

  takeHit(info: HitInfo): boolean {
    if (!this.alive) return false;
    this.lastHit = this.scene.time.now;
    this.hp -= info.damage;
    this.s.setTintFill(0xffffff); this.scene.time.delayedCall(60, () => this.alive && this.s.clearTint());
    this.scene.tweens.add({ targets: this.s, x: this.x + info.dir * 6, angle: info.dir * 6, duration: 60, yoyo: true, onComplete: () => this.s.setPosition(this.x, this.z - this.h).setAngle(0) });
    this.scene.audio.play(this.def.shards ? 'break' : 'punch');
    if (this.hp <= 0) this.breakApart(info.dir);
    return true;
  }

  private breakApart(dir: number) {
    this.alive = false;
    const cx = this.x, cy = this.z - this.h - this.def.h / 2;
    this.scene.effects.debris(cx, cy, this.def.debrisTint ?? 0xaaaaaa, dir, this.def.shards);
    this.scene.effects.burst(cx, cy, 0xffffff, 8, 180);
    this.scene.audio.play('break');
    this.scene.effects.shake(0.003, 90);
    this.scene.player.score += 50;
    const drops = this.def.drops ?? [];
    for (const d of drops) {
      if (d.startsWith('weapon_')) this.scene.weapons.drop(d.replace('weapon_', '') as WeaponKind, this.x + Phaser.Math.Between(-10, 10), this.z);
      else if (d === 'coin' || Math.random() < 0.7) this.scene.pickups.place(this.x, this.z, d as PickupKind, true);
    }
    this.scene.events.emit('destroyed', this.id);
    this.scene.tweens.add({ targets: this.s, alpha: 0, scaleY: 0.3, y: this.z, duration: 160, onComplete: () => { this.s.destroy(); this.shadow.destroy(); } });
    this.scene.removeDestructible(this);
  }
  destroy() { this.s.destroy(); this.shadow.destroy(); }
}
