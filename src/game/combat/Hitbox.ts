import Phaser from 'phaser';
import type { HitboxDef } from '../config/CharacterStats';

/** Converts a facing-relative hitbox definition to a world rectangle anchored at the feet. */
export function worldHitbox(feetX: number, feetY: number, facing: number, box: HitboxDef): Phaser.Geom.Rectangle {
  const x = facing > 0 ? feetX + box.dx : feetX - box.dx - box.w;
  return new Phaser.Geom.Rectangle(x, feetY + box.dy, box.w, box.h);
}

export function bodyRect(body: Phaser.Physics.Arcade.Body): Phaser.Geom.Rectangle {
  return new Phaser.Geom.Rectangle(body.x, body.y, body.width, body.height);
}
