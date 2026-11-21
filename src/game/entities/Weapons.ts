import Phaser from 'phaser';
import type { StageScene } from '../scenes/StageScene';
import { WEAPONS, type WeaponKind } from '../config/Weapons';
import { GRAVITY } from '../GameConfig';

export interface GroundWeapon { kind: WeaponKind; x: number; z: number; h: number; vh: number; vx: number; s: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image; born: number }

/** Weapons lying on the street. The player picks them up with the attack button. */
export class WeaponManager {
  list: GroundWeapon[] = [];
  constructor(private scene: StageScene) {}

  drop(kind: WeaponKind, x: number, z: number, bounce = true) {
    const s = this.scene.add.image(x, z, 'items', WEAPONS[kind].frame).setAngle(-20);
    const shadow = this.scene.add.image(x, z, 'items', 'shadow').setScale(0.6, 0.5).setAlpha(0.35);
    const w: GroundWeapon = { kind, x, z, h: bounce ? 40 : 0, vh: bounce ? 260 : 0, vx: bounce ? Phaser.Math.Between(-80, 80) : 0, s, shadow, born: this.scene.time.now };
    this.list.push(w);
    this.scene.tweens.add({ targets: s, alpha: 0.6, duration: 600, yoyo: true, repeat: -1, delay: 1000 });
    return w;
  }

  place(kind: WeaponKind, x: number, z: number) { return this.drop(kind, x, z, false); }

  nearest(x: number, z: number, dx: number, dz: number) {
    let best: GroundWeapon | null = null, bd = Infinity;
    for (const w of this.list) {
      if (w.h > 4) continue;
      const d = Math.abs(w.x - x);
      if (d <= dx && Math.abs(w.z - z) <= dz && d < bd) { best = w; bd = d; }
    }
    return best;
  }

  remove(w: GroundWeapon) { this.list = this.list.filter(q => q !== w); w.s.destroy(); w.shadow.destroy(); }

  update(dt: number) {
    for (const w of this.list) {
      if (w.h > 0 || w.vh !== 0) {
        w.vh -= GRAVITY * dt; w.h += w.vh * dt; w.x += w.vx * dt;
        if (w.h <= 0) { w.h = 0; if (w.vh < -150) { w.vh = -w.vh * 0.35; } else { w.vh = 0; w.vx = 0; } }
      }
      w.s.setPosition(w.x, w.z - w.h - 4).setDepth(w.z - 0.5);
      w.shadow.setPosition(w.x, w.z + 2).setDepth(w.z - 0.8);
    }
  }
  clear() { for (const w of this.list) { w.s.destroy(); w.shadow.destroy(); } this.list = []; }
}
