import Phaser from 'phaser';
import { DEPTH } from '../GameConfig';
import type { CityScene } from '../scenes/CityScene';
import type { Side } from './Fighter';

export interface ProjectileSpec {
  x: number; y: number; vx: number; vy: number; texture: string; frame: string; side: Side; damage: number;
  gravity: boolean; lifetime: number; scale: number; pierce: boolean; flipX: boolean; tint: number;
  knockback: number; launch: number; heavy: boolean; spin: number; groundHug?: boolean;
}

/** Pooled projectiles for bottles, energy balls, crescents and ground shockwaves. */
export class ProjectileManager {
  readonly group: Phaser.Physics.Arcade.Group;
  constructor(private scene: CityScene) {
    this.group = scene.physics.add.group({ allowGravity: false, maxSize: 40 });
  }

  spawn(spec: ProjectileSpec) {
    let s = this.group.get(spec.x, spec.y, spec.texture, spec.frame) as Phaser.Physics.Arcade.Sprite | null;
    if (!s) return null;
    s.setActive(true).setVisible(true).setTexture(spec.texture, spec.frame).setScale(spec.scale).setFlipX(spec.flipX).setTint(spec.tint).setDepth(DEPTH.projectile).setAlpha(1).setAngle(0);
    s.setBlendMode(spec.texture === 'items' && spec.frame.startsWith('ball') ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
    const body = s.body as Phaser.Physics.Arcade.Body;
    body.enable = true;
    body.reset(spec.x, spec.y);
    body.setAllowGravity(spec.gravity);
    body.setSize(s.width * 0.6, s.height * 0.6, true);
    body.setVelocity(spec.vx, spec.vy);
    body.setBounce(0, 0);
    s.setData({ spec, born: this.scene.time.now, hits: new Set<unknown>() });
    return s;
  }

  update() {
    const now = this.scene.time.now;
    const player = this.scene.player;
    for (const obj of this.group.getChildren()) {
      const s = obj as Phaser.Physics.Arcade.Sprite;
      if (!s.active) continue;
      const spec = s.getData('spec') as ProjectileSpec;
      const body = s.body as Phaser.Physics.Arcade.Body;
      if (spec.spin) s.angle += spec.spin;
      else if (spec.gravity) s.setRotation(Math.atan2(body.velocity.y, body.velocity.x) + (spec.flipX ? Math.PI : 0));
      if (spec.groundHug) { s.y = this.scene.groundTopAt(s.x) - 16; body.setVelocityY(0); }
      const old = now - (s.getData('born') as number) > spec.lifetime;
      const offWorld = s.x < -100 || s.x > this.scene.levelLength + 100 || s.y > 700;
      const blocked = body.blocked.left || body.blocked.right || (body.blocked.down && !spec.groundHug);
      if (old || offWorld || blocked) { this.kill(s, !old); continue; }
      const rect = new Phaser.Geom.Rectangle(body.x, body.y, body.width, body.height);
      const hits = s.getData('hits') as Set<unknown>;
      const targets = spec.side === 'player' ? this.scene.hostiles() : [player];
      for (const t of targets) {
        if (!t.alive || hits.has(t)) continue;
        const br = new Phaser.Geom.Rectangle(t.body.x, t.body.y, t.body.width, t.body.height);
        if (!Phaser.Geom.Intersects.RectangleToRectangle(rect, br)) continue;
        const ok = this.scene.damage.applyDirect(t, { damage: spec.damage, knockback: spec.knockback, launch: spec.launch, heavy: spec.heavy, dir: Math.sign(body.velocity.x) || 1, hitstop: 0, source: null, sfx: 'hit', point: { x: s.x, y: s.y } });
        hits.add(t);
        if (ok && spec.side === 'player') { player.score += 5; player.addEnergy(2); }
        if (!spec.pierce) { this.kill(s, true); break; }
      }
    }
  }

  private kill(s: Phaser.Physics.Arcade.Sprite, fx: boolean) {
    if (fx) this.scene.effects.spark(s.x, s.y, 0xffffff, 0.7);
    (s.body as Phaser.Physics.Arcade.Body).enable = false;
    this.group.killAndHide(s);
  }

  clear() { this.group.clear(true, true); }
}
