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

  hitstop(ms: number) {
    if (ms <= 0) return;
    const scene = this.scene;
    scene.physics.world.timeScale = 1; // placeholder; we pause the world briefly
    scene.physics.world.pause();
    scene.anims.pauseAll();
    window.setTimeout(() => { if (scene.sys.isActive()) { scene.physics.world.resume(); scene.anims.resumeAll(); } }, ms);
  }

  shake(intensity = 0.004, duration = 120) { this.scene.cameras.main.shake(duration, intensity); }
  flash(color = 0xffffff, duration = 80) { const c = (color >> 16) & 255, m = (color >> 8) & 255, y = color & 255; this.scene.cameras.main.flash(duration, c, m, y, true); }
}
