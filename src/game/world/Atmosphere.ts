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
  /** Wet, glossy floor: props and fighters get a mirror reflection. */
  readonly wet: boolean;
  /** Multiply tint that puts props under the stage's light. */
  readonly propTint: number;
  private refl: Phaser.GameObjects.TileSprite | null = null;
  private fg: Phaser.GameObjects.TileSprite | null = null;
  private shade: Phaser.GameObjects.Image;
  private fog: Phaser.GameObjects.Image;
  private rainFar: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private vignette: Phaser.GameObjects.Image;

  constructor(private scene: Phaser.Scene, private theme: Theme, midH: number) {
    const cfg = THEME[theme];
    this.ambient = cfg.ambient;
    this.wet = cfg.reflect >= 0.3;
    const a = Phaser.Display.Color.IntegerToColor(cfg.ambient);
    const mix = (c: number) => Math.round(255 * 0.7 + c * 0.2);   // a little darker: night scene, lit by the stage's neon
    this.propTint = Phaser.Display.Color.GetColor(mix(a.red), mix(a.green), mix(a.blue));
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
    // noir vignette: the corners fall into darkness, the eye goes to the fight
    if (!scene.textures.exists('vignette')) this.bakeVignette();
    this.vignette = scene.add.image(0, 0, 'vignette').setOrigin(0).setScrollFactor(0).setDepth(DEPTH.rain + 5).setDisplaySize(W, GAME_HEIGHT);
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
    this.shade.setDisplaySize(w, GAME_HEIGHT - FLOOR_TOP); this.vignette.setDisplaySize(w, GAME_HEIGHT); this.fog.setDisplaySize(w, 120);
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

  private bakeVignette() {
    const w = 240, h = 135;
    const { t, g } = this.canvas('vignette', w, h);
    const gr = g.createRadialGradient(w / 2, h * 0.55, h * 0.45, w / 2, h * 0.55, w * 0.62);
    gr.addColorStop(0, 'rgba(2,3,10,0)'); gr.addColorStop(0.6, 'rgba(2,3,10,0.28)'); gr.addColorStop(1, 'rgba(2,3,10,0.62)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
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
    // Near-camera props painted like the 16-bit backgrounds: banded shading
    // (dark core, mid tone, coloured rim light on the side facing the neon),
    // a 1px top highlight and some grit, instead of flat black cut-outs.
    let seed = 99;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const hex = (c: string, k: number) => {
      const n = parseInt(c.slice(1), 16);
      const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
      return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
    };
    const rim = { centro: '#ff6ad0', industrial: '#ff9a4a', metro: '#7cc4ff', entretenimento: '#ff4ad0', complexo: '#ff4a40' }[theme];
    /** Vertical solid lit from the right: 4 bands + rim + grit. */
    const solid = (x: number, y: number, w: number, h: number, base: string) => {
      const bands = [0.55, 0.8, 1, 0.85];
      const bw = w / bands.length;
      bands.forEach((k, i) => { g.fillStyle = hex(base, k); g.fillRect(Math.round(x + i * bw), y, Math.ceil(bw), h); });
      g.fillStyle = rim; g.globalAlpha = 0.85; g.fillRect(x + w - 2, y, 2, h);
      g.globalAlpha = 0.35; g.fillRect(x + w - 4, y, 2, h);
      g.globalAlpha = 1; g.fillStyle = hex(base, 1.5); g.fillRect(x, y, w, 1);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      for (let i = 0; i < (w * h) / 60; i++) g.fillRect(Math.round(x + rnd() * w), Math.round(y + rnd() * h), 1, 1);
      g.fillStyle = '#05030a'; g.fillRect(x - 1, y, 1, h);
    };
    const disc = (cx: number, cy: number, rx: number, ry: number, base: string) => {
      for (const [k, dx, s] of [[0.6, 0, 1], [0.85, rx * 0.12, 0.8], [1.05, rx * 0.25, 0.45]] as const) {
        g.fillStyle = hex(base, k); g.beginPath(); g.ellipse(cx + dx, cy, rx * s, ry * s, 0, 0, Math.PI * 2); g.fill();
      }
      g.strokeStyle = rim; g.globalAlpha = 0.8; g.lineWidth = 2;
      g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, -Math.PI * 0.45, Math.PI * 0.35); g.stroke(); g.globalAlpha = 1;
    };
    if (theme === 'centro') {
      // lamp pole with base and band, parking meter, low railing
      solid(244, 0, 18, H, '#2a2236'); solid(234, 196, 38, 34, '#2a2236'); solid(240, 80, 26, 8, '#3a3048');
      solid(822, 140, 8, 90, '#2a2a34'); disc(826, 122, 14, 20, '#3a3a46');
      g.fillStyle = '#5ae6ff'; g.globalAlpha = 0.7; g.fillRect(822, 112, 8, 6); g.globalAlpha = 1;
      for (let x = 1260; x < 1640; x += 46) solid(x, 156, 8, 74, '#30283c');
      solid(1250, 150, 400, 7, '#3a3046'); solid(1250, 192, 400, 6, '#3a3046');
    } else if (theme === 'industrial') {
      solid(190, 0, 26, H, '#3a2a20');
      for (const y of [40, 150]) solid(182, y, 42, 10, '#4a3626');
      g.strokeStyle = '#2a2420'; g.lineWidth = 2; g.globalAlpha = 0.85;
      for (let x = 760; x < 1240; x += 18) { g.beginPath(); g.moveTo(x, 90); g.lineTo(x + 40, H); g.stroke(); g.beginPath(); g.moveTo(x + 40, 90); g.lineTo(x, H); g.stroke(); }
      g.globalAlpha = 1;
      solid(750, 82, 8, H, '#3a3430'); solid(1242, 82, 8, H, '#3a3430'); solid(750, 82, 500, 5, '#4a4440');
      // cable spool
      solid(1500, 150, 120, 80, '#4a3020'); disc(1560, 148, 70, 18, '#5a3a24');
      g.fillStyle = '#1a1210'; g.beginPath(); g.ellipse(1560, 148, 16, 5, 0, 0, Math.PI * 2); g.fill();
    } else if (theme === 'metro') {
      // tiled pillars like the ones along the platform, closer and in shadow
      for (const x of [300, 1200]) {
        solid(x, 0, 62, H, '#8a94a4');
        g.fillStyle = 'rgba(20,24,40,0.45)';
        for (let y = 8, r = 0; y < H; y += 12, r++) {
          g.fillRect(x, y, 60, 1);
          for (let gx = x + (r % 2 ? 10 : 0); gx < x + 60; gx += 20) g.fillRect(gx, y - 11, 1, 11);
        }
        solid(x, 120, 62, 9, '#2a64c8'); solid(x, 150, 62, 5, '#2a64c8');
        solid(x - 6, 210, 74, 20, '#3a404c');
      }
    } else if (theme === 'entretenimento') {
      // velvet-rope stanchions and a club sign pole
      for (const x of [200, 330]) { solid(x, 124, 10, 100, '#8a6a2a'); disc(x + 5, 122, 8, 8, '#b08a3a'); solid(x - 8, 222, 26, 8, '#6a5020'); }
      g.strokeStyle = '#7a1050'; g.lineWidth = 7; g.beginPath(); g.moveTo(206, 136); g.quadraticCurveTo(270, 176, 336, 136); g.stroke();
      g.strokeStyle = '#c03080'; g.lineWidth = 2; g.beginPath(); g.moveTo(206, 134); g.quadraticCurveTo(270, 172, 336, 134); g.stroke();
      solid(982, 20, 14, H, '#2e2236');
    } else {
      // complexo: striped concrete barrier and a razor-wire post
      solid(260, 140, 360, 50, '#5a5a5e');
      g.fillStyle = '#b02a20';
      for (let x = 270; x < 610; x += 60) { g.beginPath(); g.moveTo(x, 141); g.lineTo(x + 30, 141); g.lineTo(x + 10, 189); g.lineTo(x - 20, 189); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(260, 176, 360, 14);
      solid(290, 190, 20, 40, '#3a3a3e'); solid(570, 190, 20, 40, '#3a3a3e');
      solid(1302, 0, 16, H, '#3a3036'); g.strokeStyle = '#8a8a90'; g.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(1310, 40 + i * 12, 30, 0, Math.PI * 2); g.stroke(); }
    }
    t.setFilter(Phaser.Textures.FilterMode.NEAREST);
    t.refresh();
  }
}
