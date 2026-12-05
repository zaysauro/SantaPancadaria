import Phaser from 'phaser';
import { DEPTH, FLOOR_BOTTOM, FLOOR_TOP, GAME_HEIGHT } from '../GameConfig';

export interface StageLight { x: number; color: number; radius: number; strength: number }

const THEME = {
  centro: { ambient: 0xff5ab8, reflect: 0.34, rainFar: true, fog: 0x2a1640 },
  industrial: { ambient: 0xff8a3c, reflect: 0.12, rainFar: false, fog: 0x3a1a10 },
  metro: { ambient: 0x7cc4ff, reflect: 0.3, rainFar: false, fog: 0x0e1a2c },
  entretenimento: { ambient: 0xff4ad0, reflect: 0.32, rainFar: false, fog: 0x2c0e30 },
  complexo: { ambient: 0xff4a40, reflect: 0.16, rainFar: false, fog: 0x2a0c10 },
} as const;
export type Theme = keyof typeof THEME;

/**
 * 2.5D dressing on top of the painted layers: wet-floor reflection of the
 * facades, depth shading of the street, foreground silhouettes that scroll
 * faster than the street, light pools and the coloured light that falls on
 * the fighters (see Fighter.syncSprite).
 */
export class Atmosphere {
  lights: StageLight[] = [];
  readonly ambient: number;
  private refl: Phaser.GameObjects.TileSprite | null = null;
  private fg: Phaser.GameObjects.TileSprite | null = null;
  private shade: Phaser.GameObjects.Image;
  private fog: Phaser.GameObjects.Image;
  private rainFar: Phaser.GameObjects.Particles.ParticleEmitter | null = null;

  constructor(private scene: Phaser.Scene, private theme: Theme, midH: number) {
    const cfg = THEME[theme];
    this.ambient = cfg.ambient;
    const W = scene.scale.width;
    // reflection of the facades on the wet street
    const reflKey = `${theme}_refl`;
    if (!scene.textures.exists(reflKey)) this.bakeReflection(reflKey, `${theme}_mid`, midH);
    this.refl = scene.add.tileSprite(0, FLOOR_TOP + 10, W, 150, reflKey).setOrigin(0).setScrollFactor(0)
      .setDepth(DEPTH.floor + 1).setAlpha(cfg.reflect).setBlendMode(Phaser.BlendModes.SCREEN);
    // depth shading: far edge of the street darker, a soft vignette near the camera
    if (!scene.textures.exists('floor_shade')) this.bakeShade();
    this.shade = scene.add.image(0, FLOOR_TOP, 'floor_shade').setOrigin(0).setScrollFactor(0).setDepth(DEPTH.floor + 2).setDisplaySize(W, GAME_HEIGHT - FLOOR_TOP);
    // horizon fog where the street meets the facades
    if (!scene.textures.exists(`fog_${theme}`)) this.bakeFog(`fog_${theme}`, cfg.fog);
    this.fog = scene.add.image(0, FLOOR_TOP - 70, `fog_${theme}`).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.floor + 3).setDisplaySize(W, 120).setAlpha(0.55);
    scene.tweens.add({ targets: this.fog, alpha: 0.35, duration: 3200, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    // foreground silhouettes (faster parallax = closer to the camera)
    const fgKey = `fg_${theme}`;
    if (!scene.textures.exists(fgKey)) this.bakeForeground(fgKey, theme);
    this.fg = scene.add.tileSprite(0, GAME_HEIGHT - 230, W, 230, fgKey).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.front - 1);
    if (cfg.rainFar) {
      this.rainFar = scene.add.particles(0, 0, 'items', { frame: 'rain', x: { min: -100, max: W + 100 }, y: -20, lifespan: 1500, speedY: { min: 300, max: 380 }, speedX: { min: 50, max: 70 }, scale: { min: 0.35, max: 0.55 }, alpha: { start: 0.35, end: 0.05 }, quantity: 2, frequency: 30, rotate: -10 })
        .setScrollFactor(0).setDepth(DEPTH.mid + 3);
    }
  }

  addLight(x: number, color: number, radius = 220, strength = 1) {
    this.lights.push({ x, color, radius, strength });
    // pool of light on the street
    const pool = this.scene.add.image(x, FLOOR_TOP + 70, 'fx_glow').setTint(color).setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(radius * 1.6, 120).setAlpha(0.22 * strength).setDepth(DEPTH.floorDecor);
    this.scene.tweens.add({ targets: pool, alpha: 0.12 * strength, duration: 900 + Math.random() * 1400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  /** Colour and strength of the light that falls on a fighter at x. */
  lightAt(x: number): { color: number; alpha: number } {
    let best: StageLight | null = null, bi = 0;
    for (const l of this.lights) {
      const d = Math.abs(l.x - x);
      if (d > l.radius) continue;
      const i = (1 - d / l.radius) ** 2 * l.strength;
      if (i > bi) { bi = i; best = l; }
    }
    return best ? { color: best.color, alpha: 0.07 + bi * 0.26 } : { color: this.ambient, alpha: 0.07 };
  }

  update(scrollX: number) {
    if (this.refl) this.refl.tilePositionX = scrollX;
    if (this.fg) this.fg.tilePositionX = scrollX * 1.4;
  }

  relayout(w: number) {
    this.refl?.setSize(w, 150); this.fg?.setSize(w, 230);
    this.shade.setDisplaySize(w, GAME_HEIGHT - FLOOR_TOP); this.fog.setDisplaySize(w, 120);
    this.rainFar?.updateConfig({ x: { min: -100, max: w + 100 } });
  }

  // ------------------------------------------------------------------ texture bakes
  private canvas(key: string, w: number, h: number) {
    const t = this.scene.textures.createCanvas(key, w, h)!;
    return { t, g: t.getContext() };
  }

  private bakeReflection(key: string, midKey: string, midH: number) {
    const src = this.scene.textures.get(midKey).getSourceImage() as HTMLImageElement;
    const w = src.width, h = 150;
    const { t, g } = this.canvas(key, w, h);
    g.save();
    g.filter = 'blur(1px)';           // 16-bit look: mostly crisp, banded ripples
    g.translate(0, h); g.scale(1, -1);
    // the bottom of the facades, flipped, stretched slightly (rippled water)
    g.drawImage(src, 0, Math.max(0, midH - h * 0.8), w, Math.min(midH, h * 0.8), 0, -6, w, h * 1.05);
    g.restore();
    g.filter = 'none';
    // ripples
    g.globalCompositeOperation = 'destination-out';
    for (let y = 4; y < h; y += 5) { g.fillStyle = `rgba(0,0,0,${0.25 + (y / h) * 0.3})`; g.fillRect(0, y, w, 1 + (y / h) * 1.5); }
    // fade with distance from the wall
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(0,0,0,0.05)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    t.refresh();
  }

  private bakeShade() {
    const h = GAME_HEIGHT - FLOOR_TOP;
    const { t, g } = this.canvas('floor_shade', 64, h);
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(4,2,12,0.55)');
    gr.addColorStop(0.18, 'rgba(4,2,12,0.18)');
    gr.addColorStop(0.55, 'rgba(4,2,12,0.0)');
    gr.addColorStop(1, 'rgba(4,2,12,0.42)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, h);
    void FLOOR_BOTTOM;
    t.refresh();
  }

  private bakeFog(key: string, color: number) {
    const { t, g } = this.canvas(key, 32, 120);
    const c = Phaser.Display.Color.IntegerToColor(color);
    const gr = g.createLinearGradient(0, 0, 0, 120);
    gr.addColorStop(0, `rgba(${c.red},${c.green},${c.blue},0)`);
    gr.addColorStop(0.6, `rgba(${c.red},${c.green},${c.blue},0.6)`);
    gr.addColorStop(1, `rgba(${c.red},${c.green},${c.blue},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 32, 120);
    t.refresh();
  }

  /** Dark, crisp pixel-art silhouettes very close to the camera (16-bit foreground layer). */
  private bakeForeground(key: string, theme: Theme) {
    const W = 1800, H = 230;
    const { t, g } = this.canvas(key, W, H);
    g.imageSmoothingEnabled = false;
    const dark = '#07050c', mid = '#120e1a';
    const rect = (x: number, y: number, w: number, h: number, c = dark) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const rim = (x: number, y: number, h: number, col: string) => { g.fillStyle = col; g.globalAlpha = 0.7; g.fillRect(x, y, 2, h); g.globalAlpha = 1; };
    if (theme === 'centro') {
      // lamp pole, parking meter, low railing
      rect(240, 0, 26, H); rim(262, 0, H, '#ff6ad0'); rect(226, 196, 54, 34);
      rect(820, 120, 12, 110); g.fillStyle = dark; g.beginPath(); g.ellipse(826, 118, 20, 26, 0, 0, Math.PI * 2); g.fill(); rim(830, 100, 120, '#5ae6ff');
      for (let x = 1260; x < 1640; x += 46) rect(x, 150, 9, 80); rect(1250, 150, 400, 10); rect(1250, 190, 400, 8); rim(1250, 150, 4, '#ff6ad0');
    } else if (theme === 'industrial') {
      rect(180, 0, 44, H, mid); rect(170, 40, 64, 14); rect(170, 150, 64, 14); rim(220, 0, H, '#ff9a4a');
      g.strokeStyle = dark; g.lineWidth = 3;
      for (let x = 760; x < 1240; x += 18) { g.beginPath(); g.moveTo(x, 90); g.lineTo(x + 40, H); g.stroke(); g.beginPath(); g.moveTo(x + 40, 90); g.lineTo(x, H); g.stroke(); }
      rect(750, 82, 10, H); rect(1240, 82, 10, H); rect(750, 82, 500, 6);
      g.fillStyle = dark; g.beginPath(); g.ellipse(1560, 200, 70, 40, 0, 0, Math.PI * 2); g.fill(); rect(1490, 120, 140, 80);
    } else if (theme === 'metro') {
      rect(300, 0, 70, H, mid); rim(366, 0, H, '#7cc4ff'); rect(290, 0, 90, 18);
      rect(1200, 0, 70, H, mid); rim(1266, 0, H, '#7cc4ff'); rect(1190, 0, 90, 18);
    } else if (theme === 'entretenimento') {
      for (const x of [200, 330]) { rect(x, 120, 12, 110); g.fillStyle = dark; g.beginPath(); g.arc(x + 6, 118, 10, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = '#3a0c2a'; g.lineWidth = 7; g.beginPath(); g.moveTo(206, 136); g.quadraticCurveTo(270, 176, 336, 136); g.stroke();
      rect(980, 20, 18, H); rim(994, 20, H, '#ff4ad0');
      g.fillStyle = dark; g.beginPath(); g.ellipse(1500, 150, 90, 26, 0, 0, Math.PI * 2); g.fill(); rect(1490, 150, 20, 80);
    } else {
      // complexo: striped barrier and a razor-wire post
      rect(260, 140, 360, 50); g.fillStyle = '#2a1408';
      for (let x = 270; x < 610; x += 60) { g.beginPath(); g.moveTo(x, 140); g.lineTo(x + 30, 140); g.lineTo(x + 10, 190); g.lineTo(x - 20, 190); g.fill(); }
      rect(290, 190, 20, 40); rect(570, 190, 20, 40);
      rect(1300, 0, 20, H); g.strokeStyle = dark; g.lineWidth = 3;
      for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(1310, 40 + i * 12, 30, 0, Math.PI * 2); g.stroke(); }
      rim(1316, 0, H, '#ff4a40');
    }
    t.setFilter(Phaser.Textures.FilterMode.NEAREST);
    t.refresh();
  }
}
