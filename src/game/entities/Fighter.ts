import Phaser from 'phaser';
import type { AttackDef } from '../config/CharacterStats';
import type { HitInfo } from '../combat/DamageSystem';
import type { Hittable } from '../combat/Hitbox';
import type { StageScene } from '../scenes/StageScene';
import { GRAVITY } from '../GameConfig';

export type Side = 'player' | 'enemy';

/**
 * Base class for every fighter. The street is a shallow 3D space:
 *   x = along the street, z = depth (also the screen y of the feet and the draw
 *   order), h = height above the floor (jumps/launches, gravity applies here).
 * The sprite is re-anchored to the feet each frame using the per-frame pivots
 * exported by the sprite pipeline, so hit volumes never depend on frame size.
 */
export abstract class Fighter implements Hittable {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly shadow: Phaser.GameObjects.Image;
  x: number; z: number; h = 0;
  vx = 0; vz = 0; vh = 0;
  facing = 1;
  hp: number; maxHp: number;
  bodyW: number; bodyH: number;
  state = 'idle';
  stateSince = 0;
  invulnerableUntil = 0;
  hitstunUntil = 0;
  alive = true;
  color = 0xffffff;
  weight = 1;
  abstract readonly side: Side;
  protected animKey: string;
  protected flashTween: Phaser.Tweens.Tween | null = null;
  protected landedCallback: ((hard: boolean) => void) | null = null;

  constructor(public scene: StageScene, x: number, z: number, texture: string, framePrefix: string, animKey: string, scale: number, bodyW: number, bodyH: number, maxHp: number) {
    this.animKey = animKey;
    this.maxHp = maxHp; this.hp = maxHp;
    this.x = x; this.z = z;
    this.bodyW = bodyW; this.bodyH = bodyH;
    this.shadow = scene.add.image(x, z, 'items', 'shadow').setAlpha(0.55).setScale(bodyW / 40, 0.9);
    this.sprite = scene.add.sprite(x, z, texture, `${framePrefix}/idle/0`).setScale(scale);
  }

  // ---- Hittable
  get feetX() { return this.x; }
  get feetY() { return this.z - this.h; }
  get grounded() { return this.h <= 0; }
  get invulnerable() { return this.scene.time.now < this.invulnerableUntil; }
  get now() { return this.scene.time.now; }

  setState(s: string) { if (this.state !== s) { this.state = s; this.stateSince = this.now; } }
  get stateTime() { return this.now - this.stateSince; }

  hasAnim(anim: string) { return this.scene.anims.exists(`${this.animKey}-${anim}`); }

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
    const key = `${this.animKey}-${a}-${lo}-${hi}-${Math.round(durationMs)}`;
    if (!this.scene.anims.exists(key)) {
      const count = hi - lo + 1;
      this.scene.anims.create({ key, frames: base.frames.slice(lo, hi + 1).map(f => ({ key: f.textureKey, frame: f.textureFrame })), duration: durationMs * (count / (count + 0.35)), repeat: 0 });
    }
    this.sprite.play(key, false);
  }

  /** Integrates velocity, gravity in h, friction and arena clamping. */
  integrate(dt: number, dragX: number) {
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    if (this.h > 0 || this.vh !== 0) {
      this.vh -= GRAVITY * dt;
      this.h += this.vh * dt;
      if (this.h <= 0) { this.h = 0; const hard = this.vh < -500; this.vh = 0; this.onLand(hard); }
    } else if (dragX > 0 && this.vx !== 0) {
      const d = dragX * dt;
      this.vx = Math.abs(this.vx) <= d ? 0 : this.vx - Math.sign(this.vx) * d;
    }
    const a = this.scene.arena;
    this.z = Phaser.Math.Clamp(this.z, a.zMin, a.zMax);
    this.x = Phaser.Math.Clamp(this.x, a.xMin + this.bodyW / 2, a.xMax - this.bodyW / 2);
  }

  protected onLand(_hard: boolean) { /* hook */ }

  syncSprite() {
    this.sprite.setPosition(this.x, this.z - this.h + 1).setDepth(this.z + (this.side === 'player' ? 0.5 : 0));
    this.sprite.setFlipX(this.facing < 0);
    const s = Phaser.Math.Clamp(1 - this.h / 260, 0.45, 1);
    this.shadow.setPosition(this.x, this.z + 2).setScale((this.bodyW / 40) * s, 0.9 * s).setAlpha(0.5 * s).setDepth(this.z - 0.9);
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

  distanceTo(o: { x: number; z: number }) { return Math.hypot(o.x - this.x, (o.z - this.z) * 1.6); }

  abstract takeHit(info: HitInfo): boolean;
  onHitLanded(_def: AttackDef, _target: Hittable) { /* hook */ }
  abstract update(time: number, delta: number): void;

  destroy() {
    this.flashTween?.stop();
    this.sprite.destroy();
    this.shadow.destroy();
  }
}
