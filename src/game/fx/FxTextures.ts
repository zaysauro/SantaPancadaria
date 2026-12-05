import Phaser from 'phaser';

/** Procedural glow textures for specials (crescent slash, shock wave, soft light). */
export function makeFxTextures(scene: Phaser.Scene) {
  const make = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, w, h)!;
    draw(tex.getContext());
    tex.refresh();
  };
  const crescent = (g: CanvasRenderingContext2D, core: string, glow: string) => {
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.ellipse(70, 90, 54 - i * 2, 80 - i * 4, 0, -Math.PI * 0.46, Math.PI * 0.46);
      g.ellipse(52, 90, 40 - i * 2, 66 - i * 3, 0, Math.PI * 0.46, -Math.PI * 0.46, true);
      g.closePath();
      g.fillStyle = i < 2 ? glow : core;
      g.globalAlpha = i < 2 ? 0.18 : 0.22;
      g.shadowColor = glow; g.shadowBlur = 18;
      g.fill();
    }
  };
  make('fx_crescent', 140, 180, g => crescent(g, '#ffd0f0', '#ff3fa4'));
  make('fx_wave', 140, 180, g => crescent(g, '#d8fbff', '#2ee6ff'));
  make('fx_glow', 128, 128, g => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  });
}
