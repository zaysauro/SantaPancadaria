import Phaser from 'phaser';
import { DEPTH } from '../GameConfig';

/** Lightweight visual effects shared by combat, pickups and the world. */
export class Effects {
  constructor(private scene: Phaser.Scene) {}

  spark(x: number, y: number, tint = 0xffffff, scale = 1) {
    const s = this.scene.add.sprite(x, y, 'items', 'spark_0').setDepth(DEPTH.fx).setTint(tint).setScale(scale).setBlendMode(Phaser.BlendModes.ADD);
    s.setAngle(Phaser.Math.Between(0, 360));
    this.scene.tweens.add({ targets: s, scale: scale * 1.6, alpha: 0, duration: 180, onComplete: () => s.destroy() });
    const sp = this.scene.add.sprite(x, y, 'items', 'spark_1').setDepth(DEPTH.fx).setTint(tint).setScale(scale * 0.6).setBlendMode(Phaser.BlendModes.ADD);
    this.scene.time.delayedCall(60, () => sp.setFrame('spark_2'));
    this.scene.time.delayedCall(140, () => sp.destroy());
  }

  dust(x: number, y: number, dir = 1, scale = 1) {
    const d = this.scene.add.sprite(x, y, 'items', 'dust_0').setDepth(DEPTH.fx - 1).setOrigin(0.5, 1).setScale(scale).setAlpha(0.8);
    d.setFlipX(dir < 0);
    this.scene.time.delayedCall(70, () => d.active && d.setFrame('dust_1'));
    this.scene.time.delayedCall(140, () => d.active && d.setFrame('dust_2'));
    this.scene.tweens.add({ targets: d, x: x - dir * 18, alpha: 0, duration: 260, onComplete: () => d.destroy() });
  }

  ring(x: number, y: number, color: 'cyan' | 'magenta', scale = 1.6) {
    const r = this.scene.add.sprite(x, y, 'items', `ring_${color}`).setDepth(DEPTH.fx).setScale(0.3).setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({ targets: r, scale, alpha: 0, duration: 380, ease: 'Cubic.Out', onComplete: () => r.destroy() });
  }

  burst(x: number, y: number, tint: number, count = 12, speed = 220) {
    const emitter = this.scene.add.particles(x, y, 'items', {
      frame: ['spark_0', 'spark_1'], lifespan: { min: 250, max: 520 }, speed: { min: speed * 0.4, max: speed }, angle: { min: 0, max: 360 },
      scale: { start: 0.5, end: 0 }, alpha: { start: 1, end: 0 }, tint, blendMode: Phaser.BlendModes.ADD, gravityY: 500, quantity: count, emitting: false,
    }).setDepth(DEPTH.fx);
    emitter.explode(count);
    this.scene.time.delayedCall(700, () => emitter.destroy());
  }

  trail(target: Phaser.GameObjects.Sprite, tint: number, duration: number) {
    const ev = this.scene.time.addEvent({ delay: 28, repeat: Math.floor(duration / 28), callback: () => {
      if (!target.active) return;
      const g = this.scene.add.image(target.x, target.y, target.texture.key, target.frame.name).setDepth(target.depth - 1)
        .setOrigin(target.originX, target.originY).setScale(target.scaleX, target.scaleY).setFlipX(target.flipX).setTint(tint).setAlpha(0.45).setBlendMode(Phaser.BlendModes.ADD);
      this.scene.tweens.add({ targets: g, alpha: 0, duration: 200, onComplete: () => g.destroy() });
    } });
    return ev;
  }

  floatText(x: number, y: number, text: string, color = '#ffd84a', size = 18) {
    const t = this.scene.add.text(x, y, text, { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: `${size}px`, color, stroke: '#0b1230', strokeThickness: 4 }).setOrigin(0.5).setDepth(DEPTH.fx + 1);
    this.scene.tweens.add({ targets: t, y: y - 48, alpha: 0, duration: 800, ease: 'Cubic.Out', onComplete: () => t.destroy() });
  }

  /** Freezes gameplay for a few ms on impact. The stage scene honours `freezeUntil`. */
  freezeUntil = 0;
  hitstop(ms: number) {
    if (ms <= 0) return;
    this.freezeUntil = Math.max(this.freezeUntil, performance.now() + ms);
    this.scene.anims.pauseAll();
    window.setTimeout(() => { if (this.scene.sys.isActive() && performance.now() >= this.freezeUntil - 1) this.scene.anims.resumeAll(); }, ms);
  }
  get frozen() { return performance.now() < this.freezeUntil; }

  /** Debris chunks for broken props. */
  debris(x: number, y: number, tint: number, dir: number, shards = false) {
    for (let i = 0; i < 7; i++) {
      const frame = shards && i % 2 ? `shard_${i % 2}` : `debris_${i % 4}`;
      const tex = shards && i % 2 ? 'items' : 'props';
      const d = this.scene.add.image(x, y, tex, frame).setDepth(DEPTH.fx).setTint(shards && i % 2 ? 0xffffff : tint).setScale(Phaser.Math.FloatBetween(0.8, 1.4));
      const vx = dir * Phaser.Math.Between(40, 180) + Phaser.Math.Between(-80, 80), vy = -Phaser.Math.Between(160, 340);
      const ground = y + Phaser.Math.Between(10, 60);
      this.scene.tweens.add({ targets: d, x: x + vx * 0.6, angle: Phaser.Math.Between(-360, 360), duration: 600, ease: 'Linear' });
      this.scene.tweens.add({ targets: d, y: { value: ground, ease: 'Bounce.Out' }, duration: 600, onStart: () => this.scene.tweens.add({ targets: d, y: y + vy * 0.25, duration: 180, yoyo: true, ease: 'Quad.Out' }) });
      this.scene.tweens.add({ targets: d, alpha: 0, delay: 900, duration: 400, onComplete: () => d.destroy() });
    }
  }
  shards(x: number, y: number) {
    for (let i = 0; i < 6; i++) {
      const d = this.scene.add.image(x, y, 'items', `shard_${i % 2}`).setDepth(DEPTH.fx).setScale(Phaser.Math.FloatBetween(0.7, 1.2));
      this.scene.tweens.add({ targets: d, x: x + Phaser.Math.Between(-60, 60), y: y + Phaser.Math.Between(10, 50), angle: Phaser.Math.Between(-300, 300), alpha: 0, duration: 500, ease: 'Quad.Out', onComplete: () => d.destroy() });
    }
  }

  /** Impact marks that stay on the floor for a while (gritty noir action). */
  private marks: Phaser.GameObjects.Image[] = [];
  splat(x: number, z: number, dir: number, big = false) {
    if (!this.scene.textures.exists('splat_0')) this.bakeSplats();
    const m = this.scene.add.image(x + dir * Phaser.Math.Between(8, 30), z + Phaser.Math.Between(-3, 4), `splat_${Phaser.Math.Between(0, 2)}`)
      .setDepth(DEPTH.floorDecor + 1).setFlipX(dir < 0).setScale(big ? 1.25 : 0.85, big ? 1.25 : 0.85).setAlpha(0.85);
    this.marks.push(m);
    if (this.marks.length > 28) this.marks.shift()!.destroy();
    this.scene.tweens.add({ targets: m, alpha: 0, delay: 16000, duration: 3000, onComplete: () => { this.marks = this.marks.filter(k => k !== m); m.destroy(); } });
  }
  /** Three pixel-art splatter shapes, flattened for the floor's perspective. */
  private bakeSplats() {
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let v = 0; v < 3; v++) {
      const t = this.scene.textures.createCanvas(`splat_${v}`, 48, 16)!, g = t.getContext();
      const blob = (cx: number, cy: number, r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.ellipse(cx, cy, r, r * 0.42, 0, 0, Math.PI * 2); g.fill(); };
      blob(14, 8, 6 + v, '#2a0508');                                         // pool
      for (let i = 0; i < 9; i++) { const d = 6 + rnd() * 30; blob(14 + d, 8 + (rnd() - 0.5) * 7, Math.max(0.8, 3.2 - d / 12), '#3a070c'); }   // drops thrown along the hit
      blob(12, 7, 3 + v * 0.6, '#5a0c14'); g.fillStyle = '#8a2a30'; g.fillRect(11, 6, 2, 1);   // wet highlight
      t.setFilter(Phaser.Textures.FilterMode.NEAREST); t.refresh();
    }
  }

  shake(intensity = 0.004, duration = 120) { this.scene.cameras.main.shake(duration, intensity); }
  flash(color = 0xffffff, duration = 80) { const c = (color >> 16) & 255, m = (color >> 8) & 255, y = color & 255; this.scene.cameras.main.flash(duration, c, m, y, true); }
}
