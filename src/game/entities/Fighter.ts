import Phaser from 'phaser';
import type { AttackDef } from '../config/CharacterStats';
import type { HitInfo } from '../combat/DamageSystem';
import type { CityScene } from '../scenes/CityScene';

export type Side = 'player' | 'enemy';

/**
 * Base class for every fighter (heroes, enemies, boss). The physics body is an
 * invisible Arcade image; the visual sprite is re-anchored to the body's feet
 * every frame using the per-frame pivots exported by the sprite pipeline.
 * This keeps hitboxes independent from sprite dimensions and guarantees feet
 * stay on the floor regardless of the animation frame.
 */
export abstract class Fighter {
  readonly obj: Phaser.Physics.Arcade.Image;
  readonly body: Phaser.Physics.Arcade.Body;
  readonly sprite: Phaser.GameObjects.Sprite;
  facing = 1;
  hp: number;
  maxHp: number;
  state = 'idle';
  stateSince = 0;
  invulnerableUntil = 0;
  hitstunUntil = 0;
  alive = true;
  color = 0xffffff;
  abstract readonly side: Side;
  protected animKey: string;
  protected flashTween: Phaser.Tweens.Tween | null = null;

  constructor(public scene: CityScene, x: number, y: number, texture: string, framePrefix: string, animKey: string, scale: number, bodyW: number, bodyH: number, maxHp: number) {
    this.animKey = animKey;
    this.maxHp = maxHp; this.hp = maxHp;
    this.obj = scene.physics.add.image(x, y - bodyH / 2, '__DEFAULT').setVisible(false);
    this.body = this.obj.body as Phaser.Physics.Arcade.Body;
    this.body.setSize(bodyW, bodyH, true);
    this.body.setMaxVelocityY(1400);
    this.sprite = scene.add.sprite(x, y, texture, `${framePrefix}/idle/0`).setScale(scale);
    this.obj.setData('fighter', this);
  }

  get feetX() { return this.body.center.x; }
  get feetY() { return this.body.bottom; }
  get grounded() { return this.body.blocked.down || this.body.touching.down; }
  get invulnerable() { return this.scene.time.now < this.invulnerableUntil; }
  get now() { return this.scene.time.now; }

  setState(s: string) { if (this.state !== s) { this.state = s; this.stateSince = this.now; } }
  get stateTime() { return this.now - this.stateSince; }

  hasAnim(anim: string) { return this.scene.anims.exists(`${this.animKey}-${anim}`); }

  /** Plays a full animation, falling back through the candidates list. */
  play(anim: string, ignoreIfPlaying = true, ...fallbacks: string[]) {
    for (const a of [anim, ...fallbacks]) {
      if (this.hasAnim(a)) { this.sprite.play(`${this.animKey}-${a}`, ignoreIfPlaying); return a; }
    }
    return null;
  }

  /** Plays a frame sub-range timed to last exactly `durationMs`. */
  playTimed(anim: string, frames: [number, number] | undefined, durationMs: number, fallback?: string) {
    let a = anim;
    if (!this.hasAnim(a) && fallback && this.hasAnim(fallback)) a = fallback;
    if (!this.hasAnim(a)) return;
    const base = this.scene.anims.get(`${this.animKey}-${a}`);
    const total = base.frames.length;
    const [f0, f1] = frames ?? [0, total - 1];
    const lo = Phaser.Math.Clamp(f0, 0, total - 1), hi = Phaser.Math.Clamp(f1, lo, total - 1);
    const key = `${this.animKey}-${a}-${lo}-${hi}-${durationMs}`;
    if (!this.scene.anims.exists(key)) {
      const count = hi - lo + 1;
      this.scene.anims.create({
        key,
        frames: base.frames.slice(lo, hi + 1).map(f => ({ key: f.textureKey, frame: f.textureFrame })),
        duration: durationMs * (count / (count + 0.35)), // hold the last frame a little
        repeat: 0,
      });
    }
    this.sprite.play(key, false);
  }

  syncSprite() {
    this.sprite.setPosition(this.feetX, this.feetY + 1);
    this.sprite.setFlipX(this.facing < 0);
  }

  face(dir: number) { if (dir !== 0) this.facing = dir > 0 ? 1 : -1; }

  flash(color = 0xffffff, times = 3) {
    this.flashTween?.stop();
    this.sprite.setTintFill(color);
    this.flashTween = this.scene.tweens.addCounter({ from: 0, to: times * 2, duration: times * 120, onUpdate: (tw) => {
      const v = Math.floor(tw.getValue() ?? 0);
      if (v % 2 === 0) this.sprite.setTintFill(color); else this.sprite.clearTint();
    }, onComplete: () => this.sprite.clearTint() });
  }

  blink(durationMs: number) {
    this.flashTween?.stop();
    this.sprite.clearTint();
    this.flashTween = this.scene.tweens.add({ targets: this.sprite, alpha: { from: 1, to: 0.35 }, duration: 80, yoyo: true, repeat: Math.floor(durationMs / 160), onComplete: () => { this.sprite.setAlpha(1); } });
  }

  abstract takeHit(info: HitInfo): boolean;
  onHitLanded(_def: AttackDef, _target: Fighter) { /* hook */ }
  abstract update(time: number, delta: number): void;

  destroy() {
    this.flashTween?.stop();
    this.sprite.destroy();
    this.obj.destroy();
  }
}
