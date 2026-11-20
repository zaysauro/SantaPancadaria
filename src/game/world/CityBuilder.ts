import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT } from '../GameConfig';
import type { LevelDef } from './LevelData';
import type { CityScene } from '../scenes/CityScene';

/**
 * Builds the illustrated, multi-plane city for a level definition:
 * sky → distant skyline → neon facades → brick alley walls → street props →
 * ground & platforms → foreground rain, traffic and flickering lights.
 */
export class CityBuilder {
  private sky!: Phaser.GameObjects.Image;
  private far!: Phaser.GameObjects.TileSprite;
  private mid!: Phaser.GameObjects.TileSprite;
  private walls: Phaser.GameObjects.TileSprite[] = [];
  private rain!: Phaser.GameObjects.Particles.ParticleEmitter;
  private cars: Phaser.GameObjects.Image[] = [];
  private lights: Phaser.GameObjects.Image[] = [];
  private haze: Phaser.GameObjects.Rectangle | null = null;
  readonly groundTops: { x0: number; x1: number; y: number }[] = [];

  constructor(private scene: CityScene, private level: LevelDef) {}

  build() {
    const s = this.scene, L = this.level;
    const cam = s.cameras.main;
    const VW = s.scale.width;
    this.sky = s.add.image(0, 0, 'sky').setOrigin(0).setScrollFactor(0).setDepth(DEPTH.sky).setDisplaySize(VW, GAME_HEIGHT);
    this.far = s.add.tileSprite(0, 0, VW, 540, 'far').setOrigin(0).setScrollFactor(0).setDepth(DEPTH.far);
    this.mid = s.add.tileSprite(0, 0, VW, 540, 'mid').setOrigin(0).setScrollFactor(0).setDepth(DEPTH.mid);
    s.game.events.on('relayout', this.onRelayout, this);
    s.events.once(Phaser.Scenes.Events.SHUTDOWN, () => s.game.events.off('relayout', this.onRelayout, this));
    // alley brick walls behind the Becos segment (scroll with the world)
    for (const seg of L.segments) {
      if (!seg.wall) continue;
      const w = s.add.tileSprite(seg.from, L.groundY - 330, seg.to - seg.from, 330, 'brick').setOrigin(0, 0).setDepth(DEPTH.wall).setAlpha(0.95);
      this.walls.push(w);
      const shade = s.add.rectangle(seg.from, L.groundY - 330, seg.to - seg.from, 330, 0x0b1230, 0.35).setOrigin(0).setDepth(DEPTH.wall);
      void shade;
      // fade edges
      s.add.image(seg.from, L.groundY - 330, '__WHITE').setOrigin(1, 0).setDisplaySize(60, 330).setTint(0x0b1230).setAlpha(0.5).setDepth(DEPTH.wall);
    }
    this.buildGround();
    this.buildPlatforms();
    this.buildProps();
    this.buildSigns();
    this.buildAmbient();
    cam.setBounds(0, 0, L.length, GAME_HEIGHT);
  }

  private onRelayout(w: number) {
    this.sky.setDisplaySize(w, GAME_HEIGHT);
    this.far.setSize(w, 540); this.mid.setSize(w, 540);
    this.rain.setPosition(0, 0); this.rain.updateConfig({ x: { min: -100, max: w + 100 } });
    this.haze?.setSize(w, GAME_HEIGHT);
  }

  private buildGround() {
    const s = this.scene, L = this.level;
    const pits = [...L.pits].sort((a, b) => a.x - b.x);
    let x = 0;
    const spans: [number, number][] = [];
    for (const p of pits) { spans.push([x, p.x]); x = p.x + p.w; }
    spans.push([x, L.length]);
    for (const [x0, x1] of spans) {
      const w = x1 - x0;
      if (w <= 0) continue;
      const top = s.add.tileSprite(x0, L.groundY, w, 64, 'ground').setOrigin(0, 0).setDepth(DEPTH.ground);
      void top;
      s.add.tileSprite(x0, L.groundY + 64, w, GAME_HEIGHT - L.groundY - 64 + 40, 'fill').setOrigin(0, 0).setDepth(DEPTH.ground);
      const body = s.add.rectangle(x0 + w / 2, L.groundY + 32, w, 64).setVisible(false);
      s.physics.add.existing(body, true);
      s.solids.add(body);
      this.groundTops.push({ x0, x1, y: L.groundY });
    }
    for (const p of pits) {
      // pit: neon abyss glow and hazard stripes
      const g = s.add.graphics().setDepth(DEPTH.ground);
      g.fillGradientStyle(0x1a0a30, 0x1a0a30, 0xff3fa4, 0xff3fa4, 1, 1, 0.35, 0.35);
      g.fillRect(p.x, L.groundY + 20, p.w, GAME_HEIGHT - L.groundY);
      g.fillStyle(0xffd84a, 1);
      for (let i = 0; i < 2; i++) { g.fillRect(p.x - 6 + i * (p.w + 4), L.groundY - 4, 8, 6); }
      const glow = s.add.image(p.x + p.w / 2, GAME_HEIGHT, 'items', 'ring_magenta').setDepth(DEPTH.ground).setScale(p.w / 60, 1.4).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD);
      s.tweens.add({ targets: glow, alpha: 0.2, duration: 900, yoyo: true, repeat: -1 });
    }
  }

  private buildPlatforms() {
    const s = this.scene, L = this.level;
    for (const p of L.platforms) {
      const tiles = Math.max(2, Math.round(p.w / 64));
      const kind = p.kind ?? 'neon';
      for (let i = 0; i < tiles; i++) {
        const frame = kind === 'ledge' ? 'ledge' : i === 0 ? 'plat_left' : i === tiles - 1 ? 'plat_right' : 'plat_mid';
        s.add.image(p.x + i * 64, p.y, frame).setOrigin(0, 0).setDepth(DEPTH.platform);
      }
      if (kind === 'neon') {
        const glow = s.add.rectangle(p.x + tiles * 32, p.y + 2, tiles * 64, 6, 0x2ee6ff, 0.25).setDepth(DEPTH.platform - 1).setBlendMode(Phaser.BlendModes.ADD);
        s.tweens.add({ targets: glow, alpha: 0.08, duration: 1200 + Math.random() * 800, yoyo: true, repeat: -1 });
      }
      const body = s.add.rectangle(p.x + tiles * 32, p.y + 10, tiles * 64, 20).setVisible(false);
      s.physics.add.existing(body, true);
      const b = body.body as Phaser.Physics.Arcade.StaticBody;
      b.checkCollision.down = false; b.checkCollision.left = false; b.checkCollision.right = false; // one-way platform
      s.solids.add(body);
      this.groundTops.push({ x0: p.x, x1: p.x + tiles * 64, y: p.y });
    }
  }

  private buildProps() {
    const s = this.scene, L = this.level;
    for (const p of L.props) {
      const img = s.add.image(p.x, p.y ?? L.groundY + 2, 'props', p.frame).setOrigin(0.5, 1).setDepth(p.depth === 'front' ? DEPTH.foreground : DEPTH.decor);
      if (p.scale) img.setScale(p.scale);
      if (p.flip) img.setFlipX(true);
      if (p.frame === 'lamp_post') {
        const light = s.add.image(p.x + 22, (p.y ?? L.groundY) - 190, 'items', 'ring_cyan').setTint(0xffe6a0).setScale(1.3).setAlpha(0.18).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.decor + 1);
        const cone = s.add.triangle(p.x + 22, (p.y ?? L.groundY) - 190, 0, 0, -70, 200, 70, 200, 0xffe6a0, 0.07).setOrigin(0, 0).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.decor + 1);
        this.lights.push(light);
        s.tweens.add({ targets: [light, cone], alpha: { from: 0.05, to: 0.2 }, duration: 1500 + Math.random() * 900, yoyo: true, repeat: -1 });
      }
      if (p.frame === 'puddle') img.setDepth(DEPTH.ground + 1);
      if (p.frame.startsWith('graffiti')) img.setAlpha(0.9);
    }
    // reflective puddles along the street
    for (let x = 300; x < L.length; x += 530) {
      if (L.pits.some(p => x > p.x - 80 && x < p.x + p.w + 80)) continue;
      const pd = s.add.image(x, L.groundY + 10, 'props', 'puddle').setOrigin(0.5, 0.5).setDepth(DEPTH.ground + 1).setAlpha(0.7).setScale(1 + Math.random() * 0.6, 1);
      s.tweens.add({ targets: pd, alpha: 0.45, duration: 1300 + Math.random() * 600, yoyo: true, repeat: -1 });
    }
  }

  private buildSigns() {
    const s = this.scene;
    for (const sg of this.level.signs) {
      const t = s.add.text(sg.x, sg.y, sg.text, { fontFamily: '"Arial Black", Impact, sans-serif', fontSize: '15px', color: '#8be9ff', stroke: '#061024', strokeThickness: 4, align: 'center' }).setOrigin(0.5).setDepth(DEPTH.decor + 2).setAlpha(0.9);
      const box = s.add.rectangle(sg.x, sg.y, t.width + 24, t.height + 14, 0x0b1230, 0.75).setStrokeStyle(2, 0x2ee6ff, 0.8).setDepth(DEPTH.decor + 1);
      s.tweens.add({ targets: [t, box], alpha: 0.65, duration: 900, yoyo: true, repeat: -1 });
    }
  }

  private buildAmbient() {
    const s = this.scene, L = this.level;
    // rain (fixed to the camera)
    this.rain = s.add.particles(0, 0, 'items', {
      frame: 'rain', x: { min: -100, max: s.scale.width + 100 }, y: -20, lifespan: 1100, speedY: { min: 520, max: 700 }, speedX: { min: 90, max: 140 },
      scale: { min: 0.7, max: 1.3 }, alpha: { start: 0.55, end: 0.1 }, quantity: 3, frequency: 24, rotate: -12,
    }).setScrollFactor(0).setDepth(DEPTH.rain);
    // background traffic (moves in the mid plane)
    for (let i = 0; i < 4; i++) {
      const car = s.add.image(-200 - i * 900, L.groundY - 14, 'props', i % 2 ? 'car_a' : 'car_b').setDepth(DEPTH.decor - 1).setScale(0.7).setAlpha(0.85).setFlipX(i % 2 === 0);
      car.setData('speed', (i % 2 ? 1 : -1) * (140 + i * 25));
      this.cars.push(car);
      if (i % 2 === 0) car.x = L.length + 300 + i * 700;
    }
    // flickering neon haze over the facades
    const haze = s.add.rectangle(0, 0, s.scale.width, GAME_HEIGHT, 0xff3fa4, 0.04).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.mid + 1).setBlendMode(Phaser.BlendModes.ADD);
    this.haze = haze;
    s.tweens.add({ targets: haze, alpha: 0.09, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    // lightning flash occasionally
    s.time.addEvent({ delay: 14000, loop: true, callback: () => { if (Math.random() < 0.6) s.cameras.main.flash(120, 120, 140, 200, true); } });
  }

  update(delta: number) {
    const cam = this.scene.cameras.main;
    this.far.tilePositionX = cam.scrollX * 0.15;
    this.mid.tilePositionX = cam.scrollX * 0.45;
    this.mid.tilePositionY = 0;
    const L = this.level;
    for (const car of this.cars) {
      const v = car.getData('speed') as number;
      car.x += v * delta / 1000;
      if (v > 0 && car.x > L.length + 300) car.x = -300;
      if (v < 0 && car.x < -300) car.x = L.length + 300;
    }
  }

  /** Y of the top surface under a world x on the main ground (ignores platforms). */
  groundTopAt(x: number) {
    for (const g of this.groundTops) if (g.y === this.level.groundY && x >= g.x0 && x <= g.x1) return g.y;
    return this.level.groundY + 400; // pit
  }
  hasGroundAt(x: number, y: number) {
    return this.groundTops.some(g => x >= g.x0 && x <= g.x1 && Math.abs(g.y - y) < 14);
  }
}
