import Phaser from 'phaser';
import { GRAVITY } from '../GameConfig';
import type { StageScene } from '../scenes/StageScene';

export type PickupKind = 'coin' | 'heart' | 'energy' | 'food_pastel' | 'food_coxinha' | 'food_acai' | 'food_pizza' | 'food_refri' | 'oneup';

const HEAL: Partial<Record<PickupKind, number>> = { heart: 35, food_pastel: 20, food_coxinha: 25, food_acai: 30, food_pizza: 50, food_refri: 15 };
const SCORE: Partial<Record<PickupKind, number>> = { coin: 25, heart: 50, energy: 50, oneup: 500, food_pastel: 100, food_coxinha: 100, food_acai: 150, food_pizza: 200, food_refri: 80 };

interface Item { kind: PickupKind; x: number; z: number; h: number; vh: number; vx: number; s: Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Image; born: number; dropped: boolean }

/** Coins, food, energy and extra lives lying on the street (with little arcs when dropped). */
export class PickupManager {
  list: Item[] = [];
  total = 0;

  constructor(private scene: StageScene) {
    if (!scene.anims.exists('coin-spin')) scene.anims.create({ key: 'coin-spin', frames: Array.from({ length: 6 }, (_, i) => ({ key: 'items', frame: `coin_${i}` })), frameRate: 12, repeat: -1 });
  }

  place(x: number, z: number, kind: PickupKind = 'coin', dropped = false) {
    const frame = kind === 'coin' ? 'coin_0' : kind;
    const s = this.scene.add.sprite(x, z, 'items', frame).setOrigin(0.5, 1);
    const shadow = this.scene.add.image(x, z, 'items', 'shadow').setScale(0.45, 0.4).setAlpha(0.35);
    const it: Item = { kind, x, z, h: dropped ? 30 : 0, vh: dropped ? Phaser.Math.Between(260, 420) : 0, vx: dropped ? Phaser.Math.Between(-140, 140) : 0, s, shadow, born: this.scene.time.now, dropped };
    if (kind === 'coin') { s.play({ key: 'coin-spin', startFrame: Phaser.Math.Between(0, 5) }); this.total++; }
    if (kind === 'oneup' || kind === 'energy') this.scene.tweens.add({ targets: s, scaleX: 1.15, scaleY: 1.15, duration: 400, yoyo: true, repeat: -1 });
    this.list.push(it);
    if (dropped) this.scene.time.delayedCall(11000, () => { if (this.list.includes(it)) this.scene.tweens.add({ targets: s, alpha: 0.2, yoyo: true, repeat: 6, duration: 120, onComplete: () => this.remove(it) }); });
    return it;
  }

  burst(x: number, z: number, count: number, extra?: PickupKind) {
    for (let i = 0; i < count; i++) this.place(x, Phaser.Math.Clamp(z + Phaser.Math.Between(-16, 16), this.scene.arena.zMin, this.scene.arena.zMax), 'coin', true);
    if (extra) this.place(x, z, extra, true);
  }

  private remove(it: Item) { this.list = this.list.filter(q => q !== it); it.s.destroy(); it.shadow.destroy(); }

  update(dt: number) {
    const p = this.scene.player;
    const now = this.scene.time.now;
    for (const it of [...this.list]) {
      if (it.h > 0 || it.vh !== 0) {
        it.vh -= GRAVITY * dt; it.h += it.vh * dt; it.x += it.vx * dt;
        if (it.h <= 0) { it.h = 0; if (it.vh < -120) it.vh = -it.vh * 0.4; else { it.vh = 0; it.vx = 0; } }
      }
      const bob = it.dropped ? 0 : Math.sin(now / 300 + it.x) * 3;
      it.s.setPosition(it.x, it.z - it.h - 2 + bob).setDepth(it.z - 0.4);
      it.shadow.setPosition(it.x, it.z + 2).setDepth(it.z - 0.8);
      if (!p.alive || (it.dropped && now - it.born < 300)) continue;
      if (Math.abs(p.x - it.x) < 26 && Math.abs(p.z - it.z) < 22 && p.h < 40) this.collect(it);
    }
  }

  private collect(it: Item) {
    const p = this.scene.player;
    const kind = it.kind;
    p.score += SCORE[kind] ?? 0;
    if (kind === 'coin') { p.coins++; this.scene.audio.play('coin'); this.scene.effects.floatText(it.x, it.z - 30, '+25', '#ffd84a', 15); }
    else if (kind === 'energy') { p.addEnergy(45); this.scene.audio.play('pickup'); this.scene.effects.floatText(it.x, it.z - 30, '+ENERGIA', '#2ee6ff', 16); }
    else if (kind === 'oneup') { this.scene.addLife(); this.scene.audio.play('oneup'); this.scene.effects.floatText(it.x, it.z - 30, '1UP!', '#60ff90', 20); }
    else { const heal = HEAL[kind] ?? 20; p.heal(heal); this.scene.audio.play('eat'); this.scene.effects.floatText(it.x, it.z - 30, `+${heal} VIDA`, '#ff6b8a', 16); }
    this.scene.effects.burst(it.x, it.z - 10, kind === 'coin' ? 0xffd84a : kind === 'energy' ? 0x2ee6ff : 0xff6b8a, 8, 160);
    this.scene.events.emit('pickup', kind);
    this.remove(it);
  }

  clear() { for (const it of this.list) { it.s.destroy(); it.shadow.destroy(); } this.list = []; }
}
