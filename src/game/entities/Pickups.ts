import Phaser from 'phaser';
import { DEPTH } from '../GameConfig';
import type { CityScene } from '../scenes/CityScene';

export type PickupKind = 'coin' | 'heart' | 'energy';

/** Coins and recovery items, placed in the level or dropped by enemies. */
export class PickupManager {
  readonly group: Phaser.Physics.Arcade.Group;
  total = 0;

  constructor(private scene: CityScene) {
    this.group = scene.physics.add.group({ allowGravity: false });
    if (!scene.anims.exists('coin-spin')) {
      scene.anims.create({ key: 'coin-spin', frames: Array.from({ length: 6 }, (_, i) => ({ key: 'items', frame: `coin_${i}` })), frameRate: 12, repeat: -1 });
    }
    scene.physics.add.collider(this.group, scene.solids, undefined, (a) => !!(a as Phaser.GameObjects.GameObject).getData('dropped'));
    scene.physics.add.overlap(scene.player.obj, this.group, (_p, c) => this.collect(c as Phaser.Physics.Arcade.Sprite));
  }

  place(x: number, y: number, kind: PickupKind = 'coin', dropped = false) {
    const frame = kind === 'coin' ? 'coin_0' : kind === 'heart' ? 'heart' : 'energy';
    const s = this.group.create(x, y, 'items', frame) as Phaser.Physics.Arcade.Sprite;
    s.setDepth(DEPTH.pickup).setData({ kind, dropped, born: this.scene.time.now });
    const body = s.body as Phaser.Physics.Arcade.Body;
    body.setSize(22, 22, true);
    if (kind === 'coin') { s.play({ key: 'coin-spin', startFrame: Phaser.Math.Between(0, 5) }); this.total++; }
    if (dropped) {
      body.setAllowGravity(true); body.setBounce(0.45); body.setDragX(120);
      body.setVelocity(Phaser.Math.Between(-160, 160), Phaser.Math.Between(-420, -260));
      body.setCollideWorldBounds(true);
      this.scene.time.delayedCall(9000, () => { if (s.active) this.scene.tweens.add({ targets: s, alpha: 0.2, yoyo: true, repeat: 6, duration: 120, onComplete: () => s.destroy() }); });
    } else {
      this.scene.tweens.add({ targets: s, y: y - 6, duration: 700 + Phaser.Math.Between(0, 300), yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    return s;
  }

  burst(x: number, y: number, count: number, extra?: PickupKind) {
    for (let i = 0; i < count; i++) this.place(x, y - 40, 'coin', true);
    if (extra) this.place(x, y - 40, extra, true);
  }

  private collect(s: Phaser.Physics.Arcade.Sprite) {
    if (!s.active) return;
    if (s.getData('dropped') && this.scene.time.now - (s.getData('born') as number) < 250) return;
    const kind = s.getData('kind') as PickupKind;
    const p = this.scene.player;
    if (kind === 'coin') { p.coins++; p.score += 25; this.scene.audio.play('coin'); this.scene.effects.floatText(s.x, s.y - 10, '+25', '#ffd84a', 15); }
    if (kind === 'heart') { p.heal(35); p.score += 50; this.scene.audio.play('pickup'); this.scene.effects.floatText(s.x, s.y - 10, '+VIDA', '#ff6b8a', 16); }
    if (kind === 'energy') { p.addEnergy(45); p.score += 50; this.scene.audio.play('pickup'); this.scene.effects.floatText(s.x, s.y - 10, '+ENERGIA', '#2ee6ff', 16); }
    this.scene.effects.burst(s.x, s.y, kind === 'coin' ? 0xffd84a : kind === 'heart' ? 0xff6b8a : 0x2ee6ff, 8, 160);
    this.scene.events.emit('pickup', kind);
    s.destroy();
  }
}
