import Phaser from 'phaser';
import { DEPTH, FLOOR_TOP, GAME_HEIGHT } from '../GameConfig';
import type { StageDef } from './StageDefs';
import type { StageScene } from '../scenes/StageScene';
import { Destructible, DESTRUCTIBLES } from '../entities/Destructible';
import { Atmosphere, type Theme } from './Atmosphere';

/** Static painted backdrop (sky, facades, floor) for menus and result screens. */
const NEON_COLORS: Record<string, number> = {
  neon_star: 0xffe14a, neon_heart: 0xff3f8e, neon_cocktail: 0x3ff0ff, neon_note: 0xff4ad8, neon_arrow: 0xffb03a, neon_lips: 0xff2a4a, neon_bolt: 0x7ae8ff, neon_crown: 0xffd23a,
};

export function addPaintedBackdrop(scene: Phaser.Scene, theme: string, width: number) {
  const midH = (scene.textures.get(`${theme}_mid`).getSourceImage() as HTMLImageElement).height;
  const sky = scene.add.tileSprite(0, 0, width, 540, `${theme}_sky`).setOrigin(0);
  const mid = scene.add.tileSprite(0, FLOOR_TOP + 12 - midH, width, midH, `${theme}_mid`).setOrigin(0);
  const floor = scene.add.tileSprite(0, FLOOR_TOP, width, 220, `${theme}_floor`).setOrigin(0);
  return { sky, mid, floor };
}

/**
 * Builds a stage from its definition: sky, distant skyline (parallax), facade
 * wall, textured floor band, foreground strip, wall decorations, street props,
 * destructibles and the theme's ambient animation (rain, steam, trains, lights).
 */
export class StageBuilder {
  private sky!: Phaser.GameObjects.Image;
  private far!: Phaser.GameObjects.TileSprite;
  private mid!: Phaser.GameObjects.TileSprite;
  private floor!: Phaser.GameObjects.TileSprite;
  private front: Phaser.GameObjects.TileSprite | null = null;
  /** Static street dressing, hidden while outside the camera (Phaser draws off-screen images too). */
  private decor: Phaser.GameObjects.Image[] = [];
  private haze: Phaser.GameObjects.Rectangle | null = null;
  private rain: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private snow: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  private steamSpots: number[] = [];
  private train: Phaser.GameObjects.Image | null = null;
  trainActive = false;
  atmos!: Atmosphere;

  constructor(private scene: StageScene, private def: StageDef) {}

  build() {
    const s = this.scene, t = this.def.theme;
    const VW = s.scale.width;
    // painted layers: sky+skyline (slow parallax), facades with the sky cut out (street speed), floor band
    const midTex = s.textures.get(`${t}_mid`).getSourceImage() as HTMLImageElement;
    const midH = midTex.height;
    this.far = s.add.tileSprite(0, 0, VW, 540, `${t}_sky`).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.sky);
    this.sky = this.far as unknown as Phaser.GameObjects.Image;
    this.mid = s.add.tileSprite(0, FLOOR_TOP + 12 - midH, VW, midH, `${t}_mid`).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.mid);
    this.floor = s.add.tileSprite(0, FLOOR_TOP, VW, 220, `${t}_floor`).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.floor);
    this.atmos = new Atmosphere(s, t as Theme, midH);
    if (s.textures.exists(`${t}_front`)) this.front = s.add.tileSprite(0, GAME_HEIGHT - 70, VW, 70, `${t}_front`).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.front);
    s.game.events.on('relayout', this.onRelayout, this);
    s.events.once(Phaser.Scenes.Events.SHUTDOWN, () => s.game.events.off('relayout', this.onRelayout, this));
    this.buildProps();
    this.buildAmbient();
  }

  private onRelayout(w: number) {
    this.far.setSize(w, 540); this.mid.setSize(w, this.mid.height);
    this.floor.setSize(w, 220); this.front?.setSize(w, 70);
    this.haze?.setSize(w, GAME_HEIGHT);
    this.rain?.updateConfig({ x: { min: -100, max: w + 100 } });
    for (const e of this.snow) e.updateConfig({ x: { min: -160, max: w + 60 } });
    this.atmos.relayout(w);
  }

  private buildProps() {
    const s = this.scene;
    for (const p of this.def.props) {
      if (p.destructible) {
        if (!DESTRUCTIBLES[p.destructible]) continue;
        s.destructibles.push(new Destructible(s, p.x, p.z ?? 430, p.destructible));
        continue;
      }
      if (!p.frame) continue;
      if (p.wall) {
        const img = s.add.image(p.x, p.y ?? 300, 'props', p.frame).setDepth(DEPTH.wallDecor).setAlpha(p.alpha ?? 0.95);
        this.decor.push(img);
        if (p.frame.startsWith('neon_')) {
          // tube light: an additive copy that breathes and sometimes stutters, and light thrown on the street
          const col = NEON_COLORS[p.frame] ?? 0xff4ad8;
          const add = s.add.image(p.x, p.y ?? 300, 'props', p.frame).setDepth(DEPTH.wallDecor + 0.1).setBlendMode(Phaser.BlendModes.ADD).setScale(1.08).setAlpha(0.55);
          this.decor.push(add);
          s.tweens.add({ targets: add, alpha: 0.3, duration: 900 + Math.random() * 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
          s.time.addEvent({ delay: 2500 + Math.random() * 3000, loop: true, callback: () => { if (Math.random() < 0.35) s.tweens.add({ targets: [img, add], alpha: 0.15, duration: 50, yoyo: true, repeat: 1 + Math.floor(Math.random() * 3) }); } });
          this.atmos.addLight(p.x, col, 170, 0.6);
        }
        if (p.scale) img.setScale(p.scale);
        continue;
      }
      const z = p.z ?? 430;
      const img = s.add.image(p.x, z + 2, 'props', p.frame).setOrigin(0.5, 1).setDepth(z).setTint(this.atmos.propTint);
      this.decor.push(img);
      if (p.scale) img.setScale(p.scale);
      if (p.flip) img.setFlipX(true);
      if (this.atmos.wet && p.frame !== 'sign_exit') {
        // mirror image on the wet street, squashed and faint
        this.decor.push(s.add.image(p.x, z + 2, 'props', p.frame).setOrigin(0.5, 0).setFlipY(true).setFlipX(!!p.flip)
          .setScale(p.scale ?? 1, (p.scale ?? 1) * 0.55).setAlpha(0.16).setTint(this.atmos.propTint).setDepth(DEPTH.floorDecor + 0.5));
      }
      const shadowW = Math.min(2.6, img.displayWidth / 44);
      this.decor.push(s.add.image(p.x, z + 3, 'items', 'shadow').setScale(shadowW, 0.7).setAlpha(0.4).setDepth(z - 0.8));
      if (p.frame === 'lamp_post' || p.frame === 'lamp_round') {
        const col = p.frame === 'lamp_post' ? 0xffe6a0 : 0xff9ad8;
        const ox = p.frame === 'lamp_post' ? 32 : 0;
        const ly = p.frame === 'lamp_post' ? 236 : 200;
        this.atmos.addLight(p.x + ox, col, 240, 1.1);
        const light = s.add.image(p.x + ox, z - ly, 'items', 'ring_cyan').setTint(col).setScale(1.3).setAlpha(0.18).setBlendMode(Phaser.BlendModes.ADD).setDepth(z + 0.1);
        const cone = s.add.triangle(p.x + ox, z - ly, 0, 0, -80, ly, 80, ly, col, 0.07).setOrigin(0, 0).setBlendMode(Phaser.BlendModes.ADD).setDepth(z + 0.1);
        s.tweens.add({ targets: [light, cone], alpha: { from: 0.05, to: 0.2 }, duration: 1500 + Math.random() * 900, yoyo: true, repeat: -1 });
      }
      if (p.frame === 'machine' || p.frame === 'server') s.tweens.add({ targets: img, alpha: 0.85, duration: 300 + Math.random() * 400, yoyo: true, repeat: -1 });
      if (p.frame === 'pipes') this.steamSpots.push(p.x);
    }
    // neon spill from the shop signs along the facades
    const neon = { centro: [0xff3fa4, 0x2ee6ff, 0xffb040], industrial: [0xff8a3c, 0xffd060], metro: [0x7cc4ff, 0xe0f0ff], entretenimento: [0xff3fd0, 0x9a5cff, 0x2ee6ff], complexo: [0xff3030, 0xff8040] }[this.def.theme as Theme];
    for (let x = 260, i = 0; x < this.def.length; x += 420 + ((i * 137) % 160), i++) this.atmos.addLight(x, neon[i % neon.length], 200, 0.7);
    for (const it of this.def.items) s.pickups.place(it.x, it.z, it.kind);
    for (const wp of this.def.weapons) s.weapons.place(wp.kind, wp.x, wp.z);
    for (let x = 300; x < this.def.length; x += 560) {
      if (this.def.theme === 'metro' || this.def.theme === 'complexo') continue;
      const z = Phaser.Math.Between(FLOOR_TOP + 40, FLOOR_TOP + 160);
      const pd = s.add.image(x, z, 'props', 'puddle').setDepth(DEPTH.floorDecor).setAlpha(0.6).setScale(1 + Math.random() * 0.6, 1);
      this.decor.push(pd);
      s.tweens.add({ targets: pd, alpha: 0.35, duration: 1300 + Math.random() * 600, yoyo: true, repeat: -1 });
    }
  }

  private buildAmbient() {
    const s = this.scene, VW = s.scale.width;
    const ev = this.def.events;
    if (ev.includes('rain')) {
      this.rain = s.add.particles(0, 0, 'items', { frame: 'rain', x: { min: -100, max: VW + 100 }, y: -20, lifespan: 1100, speedY: { min: 520, max: 700 }, speedX: { min: 90, max: 140 }, scale: { min: 0.7, max: 1.3 }, alpha: { start: 0.5, end: 0.1 }, quantity: this.def.theme === 'centro' ? 3 : 1, frequency: 24, rotate: -12 }).setScrollFactor(0).setDepth(DEPTH.rain);
      s.time.addEvent({ delay: 14000, loop: true, callback: () => { if (Math.random() < 0.6) s.cameras.main.flash(120, 120, 140, 200, true); } });
    }
    if (ev.includes('snow')) {
      // blizzard in two depths: fine flakes behind the street, big soft ones in front of the camera
      if (!s.textures.exists('snowflake')) {
        const t = s.textures.createCanvas('snowflake', 8, 8)!, g = t.getContext();
        g.fillStyle = 'rgba(220,232,255,0.35)'; g.fillRect(1, 1, 6, 6);
        g.fillStyle = 'rgba(235,242,255,0.8)'; g.fillRect(2, 2, 4, 4);
        g.fillStyle = '#ffffff'; g.fillRect(3, 3, 2, 2);
        t.refresh();
      }
      const wind = { speedX: { min: -40, max: 110 }, x: { min: -160, max: VW + 60 }, y: -10 };
      this.snow.push(s.add.particles(0, 0, 'snowflake', { ...wind, lifespan: 5200, speedY: { min: 50, max: 90 }, scale: { min: 0.3, max: 0.55 }, alpha: { start: 0.8, end: 0.35 }, quantity: 2, frequency: 55 }).setScrollFactor(0).setDepth(DEPTH.mid + 3));
      this.snow.push(s.add.particles(0, 0, 'snowflake', { ...wind, lifespan: 3200, speedY: { min: 140, max: 210 }, speedX: { min: 30, max: 190 }, scale: { min: 0.8, max: 1.5 }, alpha: { start: 0.95, end: 0.5 }, quantity: 1, frequency: 75 }).setScrollFactor(0).setDepth(DEPTH.rain));
    }
    const hazeColor = { centro: 0xff3fa4, industrial: 0xff8040, metro: 0x80c0ff, entretenimento: 0xff40c0, complexo: 0xff3040 }[this.def.theme];
    this.haze = s.add.rectangle(0, 0, VW, GAME_HEIGHT, hazeColor, 0.04).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.mid + 1).setBlendMode(Phaser.BlendModes.ADD);
    s.tweens.add({ targets: this.haze, alpha: 0.09, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    if (ev.includes('steam')) {
      s.time.addEvent({ delay: 1400, loop: true, callback: () => {
        const cam = s.cameras.main;
        const near = this.steamSpots.filter(x => x > cam.scrollX - 100 && x < cam.scrollX + VW + 100);
        const x = near.length ? Phaser.Math.RND.pick(near) : cam.scrollX + Phaser.Math.Between(100, VW - 100);
        const st = s.add.image(x + Phaser.Math.Between(-30, 30), FLOOR_TOP - 20, 'props', 'steam').setDepth(DEPTH.wallDecor + 1).setAlpha(0.7).setScale(0.6);
        s.tweens.add({ targets: st, y: FLOOR_TOP - 140, scale: 1.6, alpha: 0, duration: 1800, ease: 'Quad.Out', onComplete: () => st.destroy() });
      } });
    }
    if (ev.includes('sparks')) {
      s.time.addEvent({ delay: 2600, loop: true, callback: () => {
        const cam = s.cameras.main;
        s.effects.burst(cam.scrollX + Phaser.Math.Between(80, VW - 80), Phaser.Math.Between(120, 260), 0xffd84a, 10, 180);
        s.cameras.main.flash(60, 255, 220, 120, true);
      } });
    }
    if (ev.includes('party')) {
      s.add.particles(0, 0, 'items', { frame: ['spark_0', 'spark_1'], x: { min: 0, max: VW }, y: { min: 0, max: 300 }, lifespan: 900, speedY: { min: 10, max: 40 }, scale: { start: 0.35, end: 0 }, alpha: { start: 0.9, end: 0 }, tint: [0xff3fa4, 0x2ee6ff, 0xffd84a, 0x80ff80], quantity: 1, frequency: 120, blendMode: Phaser.BlendModes.ADD }).setScrollFactor(0).setDepth(DEPTH.mid + 2);
      s.time.addEvent({ delay: 500, loop: true, callback: () => { this.haze?.setFillStyle(Phaser.Math.RND.pick([0xff3fa4, 0x2ee6ff, 0xffd84a, 0x8040ff]), 0.06); } });
    }
    if (ev.includes('alarm')) {
      const flash = s.add.rectangle(0, 0, VW, GAME_HEIGHT, 0xff2020, 0).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.mid + 2).setBlendMode(Phaser.BlendModes.ADD);
      s.time.addEvent({ delay: 2400, loop: true, callback: () => { s.tweens.add({ targets: flash, alpha: 0.12, duration: 300, yoyo: true }); } });
    }
    if (ev.includes('train')) {
      this.train = s.add.image(-900, GAME_HEIGHT - 44, 'props', 'train').setOrigin(0, 1).setDepth(DEPTH.front + 1).setScrollFactor(0).setVisible(false).setScale(1.15);
      s.time.addEvent({ delay: 16000, startAt: 6000, loop: true, callback: () => this.runTrain() });
    }
  }

  /** Metro event: warning flashes, then a train crosses the foreground tracks. Anyone at the platform edge gets hit. */
  private runTrain() {
    const s = this.scene;
    if (this.trainActive || s.finished) return;
    this.trainActive = true;
    s.events.emit('toast', '⚠ TREM CHEGANDO — AFASTE-SE DA BORDA');
    s.audio.play('alarm');
    const warn = s.add.rectangle(0, GAME_HEIGHT - 70, s.scale.width, 70, 0xffd84a, 0.25).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.front + 2);
    s.tweens.add({ targets: warn, alpha: 0, duration: 250, yoyo: true, repeat: 5, onComplete: () => warn.destroy() });
    s.time.delayedCall(1600, () => {
      s.audio.play('train');
      const tr = this.train!;
      const w = s.scale.width;
      tr.setVisible(true).setX(w + 100);
      s.cameras.main.shake(2200, 0.003);
      s.tweens.add({ targets: tr, x: -tr.displayWidth - 200, duration: 2400, ease: 'Linear', onUpdate: () => {
        const edge = s.arena.zMax - 16;
        for (const f of [s.player, ...s.enemies, ...(s.boss.active ? [s.boss] : [])]) {
          if (f.alive && f.z > edge && f.h < 30 && !f.invulnerable) s.damage.applyDirect(f, { damage: 18, knockback: 420, launch: 360, heavy: true, dir: -1, hitstop: 0, source: null, sfx: 'hit', point: { x: f.x, y: f.z - 40 } });
        }
      }, onComplete: () => { tr.setVisible(false); this.trainActive = false; } });
    });
  }

  update() {
    const cam = this.scene.cameras.main;
    this.far.tilePositionX = cam.scrollX * 0.25;
    this.mid.tilePositionX = cam.scrollX;
    this.floor.tilePositionX = cam.scrollX;
    const l = cam.scrollX - 60, r = cam.scrollX + cam.width + 60;
    for (const d of this.decor) { const hw = d.displayWidth / 2; d.setVisible(d.x + hw > l && d.x - hw < r); }
    if (this.front) this.front.tilePositionX = cam.scrollX * 1.15;
    this.atmos.update(cam.scrollX);
  }
}
