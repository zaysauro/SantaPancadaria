import Phaser from 'phaser';
import { type HeroId } from '../GameConfig';
import { HEROES } from '../config/CharacterStats';
import type { StageScene } from './StageScene';
import { TouchController } from '../ui/TouchController';
import { AudioManager } from '../audio/AudioManager';
import { WEAPONS } from '../config/Weapons';
import type { StageDef } from '../world/StageDefs';

/** Arcade HUD above the gameplay camera, plus the touch controls. */
export class UIScene extends Phaser.Scene {
  private stage!: StageScene;
  private portrait!: Phaser.GameObjects.Image;
  private portraitFrame!: Phaser.GameObjects.Rectangle;
  private nameTxt!: Phaser.GameObjects.Text;
  private hpBar!: Phaser.GameObjects.Graphics;
  private enBar!: Phaser.GameObjects.Graphics;
  private livesTxt!: Phaser.GameObjects.Text;
  private weaponTxt!: Phaser.GameObjects.Text;
  private coinTxt!: Phaser.GameObjects.Text;
  private scoreTxt!: Phaser.GameObjects.Text;
  private timeTxt!: Phaser.GameObjects.Text;
  private stageTxt!: Phaser.GameObjects.Text;
  private bossBar!: Phaser.GameObjects.Graphics;
  private bossName!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private bannerSub!: Phaser.GameObjects.Text;
  private goArrow!: Phaser.GameObjects.Image;
  private muteBtn!: Phaser.GameObjects.Text;
  private touch: TouchController | null = null;
  private shownHp = 100;
  private shownBoss = 1;
  private lastHero: HeroId | null = null;
  private lowEnergyUntil = 0;

  constructor() { super('UI'); }

  create() {
    this.stage = this.scene.get('Stage') as StageScene;
    const W = this.scale.width;
    this.game.events.on('relayout', this.onRelayout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.game.events.off('relayout', this.onRelayout, this); this.touch?.destroy(); this.touch = null; });
    // left panel
    this.add.rectangle(14, 12, 320, 84, 0x070b19, 0.6).setOrigin(0).setStrokeStyle(2, 0x2ee6ff, 0.5);
    this.portraitFrame = this.add.rectangle(52, 54, 64, 64).setStrokeStyle(3, 0x2ee6ff);
    this.portrait = this.add.image(52, 54, 'portrait_bruno').setDisplaySize(60, 60);
    this.nameTxt = this.add.text(94, 18, 'BRUNO', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '22px', color: '#2ee6ff', stroke: '#061024', strokeThickness: 4 });
    this.livesTxt = this.add.text(176, 24, '×3', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '18px', color: '#ffd84a', stroke: '#061024', strokeThickness: 3 });
    this.weaponTxt = this.add.text(224, 24, '', { fontFamily: 'monospace', fontSize: '11px', color: '#ffd84a' });
    this.hpBar = this.add.graphics();
    this.enBar = this.add.graphics();
    this.add.text(94, 44, 'VIDA', { fontFamily: 'monospace', fontSize: '10px', color: '#9fb3d9' });
    this.add.text(94, 68, 'ESPECIAL', { fontFamily: 'monospace', fontSize: '10px', color: '#9fb3d9' });
    // right panel
    this.add.rectangle(W - 14, 12, 250, 84, 0x070b19, 0.6).setOrigin(1, 0).setStrokeStyle(2, 0xff3fa4, 0.5);
    this.add.image(W - 242, 36, 'items', 'coin_0').setScale(0.9);
    this.coinTxt = this.add.text(W - 224, 36, '0', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '22px', color: '#ffd84a', stroke: '#061024', strokeThickness: 4 }).setOrigin(0, 0.5);
    this.scoreTxt = this.add.text(W - 26, 36, '000000', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '24px', color: '#ffffff', stroke: '#061024', strokeThickness: 4 }).setOrigin(1, 0.5);
    this.timeTxt = this.add.text(W - 26, 72, '00:00', { fontFamily: 'monospace', fontSize: '14px', color: '#9fb3d9' }).setOrigin(1, 0.5);
    this.stageTxt = this.add.text(W - 242, 72, `FASE ${this.stage.def.id}/5`, { fontFamily: 'monospace', fontSize: '12px', color: '#ff3fa4' }).setOrigin(0, 0.5);
    this.muteBtn = this.add.text(W - 14, 104, AudioManager.get().muted ? '🔇' : '🔊', { fontSize: '20px' }).setOrigin(1, 0).setInteractive({ useHandCursor: true });
    this.muteBtn.on('pointerdown', () => { const m = AudioManager.get().toggleMute(); this.muteBtn.setText(m ? '🔇' : '🔊'); });
    // boss bar
    this.bossName = this.add.text(W / 2, 22, '', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '22px', color: '#ff465a', stroke: '#061024', strokeThickness: 5 }).setOrigin(0.5).setVisible(false);
    this.bossBar = this.add.graphics().setVisible(false);
    // banners / toasts / GO
    this.banner = this.add.text(W / 2, 150, '', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '44px', color: '#ffffff', stroke: '#ff3fa4', strokeThickness: 7 }).setOrigin(0.5).setAlpha(0);
    this.bannerSub = this.add.text(W / 2, 192, '', { fontFamily: '"Arial Black", Impact, sans-serif', fontSize: '18px', color: '#ffd84a', stroke: '#061024', strokeThickness: 5 }).setOrigin(0.5).setAlpha(0);
    this.toast = this.add.text(W / 2, 230, '', { fontFamily: '"Arial Black", Impact, sans-serif', fontSize: '22px', color: '#ffd84a', stroke: '#061024', strokeThickness: 6 }).setOrigin(0.5).setAlpha(0);
    this.goArrow = this.add.image(W - 70, 290, 'items', 'go_arrow').setVisible(false).setScale(1.2);
    this.tweens.add({ targets: this.goArrow, x: W - 50, duration: 420, yoyo: true, repeat: -1 });

    const st = this.stage;
    const comic = this.buildComicIntro(st.def);
    st.events.on('stage-intro', () => this.playComicIntro(comic));
    st.events.on('toast', (t: string) => this.showToast(t));
    st.events.on('energy-low', () => { this.lowEnergyUntil = this.time.now + 500; });
    st.events.on('boss-start', () => { this.bossName.setText(st.boss.displayName).setVisible(true); this.bossBar.setVisible(true); this.shownBoss = 0; this.showBanner(st.boss.def.name, st.boss.def.title); this.goArrow.setVisible(false); });
    st.events.on('boss-stage', () => { this.bossName.setText(st.boss.displayName); this.shownBoss = 0; this.showBanner(st.boss.displayName, 'SEGUNDA ETAPA'); });
    st.events.on('wave-start', () => this.goArrow.setVisible(false));
    st.events.on('wave-clear', () => { this.goArrow.setVisible(true); this.showToast('GO! →'); });
    st.events.on('weapon', (k: string | null) => this.weaponTxt.setText(k ? `[${WEAPONS[k as keyof typeof WEAPONS].name.toUpperCase()}]` : ''));
    st.events.on('lives', (n: number) => { this.livesTxt.setText(`×${n}`); this.tweens.add({ targets: this.livesTxt, scale: 1.4, duration: 150, yoyo: true }); });

    const isTouch = (this.sys.game.device.input.touch && !this.sys.game.device.os.desktop) || this.sys.game.device.os.iOS || this.sys.game.device.os.android;
    if (isTouch) this.touch = new TouchController(this, this.stage.input_);
  }

  private onRelayout() { this.scene.restart(); }
  private showBanner(t: string, sub: string) {
    this.banner.setText(t).setAlpha(0).setScale(1.3); this.bannerSub.setText(sub).setAlpha(0);
    this.tweens.add({ targets: this.banner, alpha: 1, scale: 1, duration: 260, yoyo: true, hold: 1600, ease: 'Back.Out' });
    this.tweens.add({ targets: this.bannerSub, alpha: 1, duration: 300, delay: 200, yoyo: true, hold: 1400 });
  }
  /**
   * Stage opening told like a graphic novel: three tilted panels (two crops of
   * the stage in cold noir tones and the hero's close-up) with cream caption
   * boxes. Each panel is painted once into its own canvas texture, so showing
   * it costs one image draw (separate texts and crops cost several frames'
   * worth of draw calls in software rendering).
   */
  private buildComicIntro(d: StageDef) {
    const W = this.scale.width, theme = d.theme, hero = this.stage.run.hero;
    const src = (k: string) => this.textures.get(k).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const sky = src(`${theme}_sky`), mid = src(`${theme}_mid`), face = src(`portrait_${hero}`);
    const paint = (key: string, w: number, h: number, art: (g: CanvasRenderingContext2D) => void, cap: string, capBelow: boolean) => {
      if (this.textures.exists(key)) this.textures.remove(key);
      const P = 6, t = this.textures.createCanvas(key, w + P * 2, h + P * 2 + 14)!, g = t.getContext();
      g.imageSmoothingEnabled = false;
      g.fillStyle = '#000'; g.fillRect(P - 4, P + 10, w + 8, h + 8);
      g.fillStyle = '#f4f0e6'; g.fillRect(P - 1, P + 13, w + 2, h + 2);
      g.save(); g.beginPath(); g.rect(P, P + 14, w, h); g.clip(); g.translate(P, P + 14); art(g);
      g.globalCompositeOperation = 'multiply'; g.fillStyle = '#aab8d0'; g.fillRect(0, 0, w, h); g.restore();
      // caption box
      g.font = 'italic bold 14px Georgia, "Times New Roman", serif';
      const words = cap.split(' '), lines: string[] = []; let line = '';
      for (const wd of words) { const tst = line ? `${line} ${wd}` : wd; if (g.measureText(tst).width > w - 40 && line) { lines.push(line); line = wd; } else line = tst; }
      lines.push(line);
      const bw = Math.max(...lines.map(l => g.measureText(l).width)) + 16, bh = lines.length * 17 + 9;
      const bx = P + (capBelow ? 10 : -4), by = capBelow ? P + 14 + h - bh - 8 : P;
      g.fillStyle = '#0a0806'; g.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      g.fillStyle = '#f1e4b8'; g.fillRect(bx, by, bw, bh);
      g.fillStyle = '#1a1410'; g.textBaseline = 'top';
      lines.forEach((l, i) => g.fillText(l, bx + 8, by + 5 + i * 17));
      t.refresh();
      return key;
    };
    const view = (ox: number, zoom: number) => (g: CanvasRenderingContext2D, w: number, h: number) => {
      const sk = h / 540; g.drawImage(sky, ox, 0, w / sk, 540, 0, 0, w, h);
      const sc = (h / mid.height) * zoom; g.drawImage(mid, ox, mid.height - h / sc, w / sc, h / sc, 0, 0, w, h);
    };
    const x0 = W / 2 - 400;
    const defs: [number, number, number, number, number, (g: CanvasRenderingContext2D) => void, string, boolean][] = [
      [x0, 106, 300, 150, -2, g => view(60, 1)(g, 300, 150), `FASE ${d.id} — ${d.name}`, false],
      [x0 + 318, 116, 170, 150, 1.5, g => { g.fillStyle = '#0c1020'; g.fillRect(0, 0, 170, 150); g.imageSmoothingEnabled = true; g.drawImage(face, 10, 0, 150, 150); }, hero === 'bruno' ? 'Bruno.' : 'Miyuki.', false],
      [x0 + 506, 102, 294, 160, -1, g => view(430, 1.6)(g, 294, 160), d.subtitle + '.', true],
    ];
    return defs.map(([x, y, w, h, rot, art, cap, below], i) =>
      this.add.image(x - 6, y - 6, paint(`comic_${i}`, w, h, art, cap, below)).setOrigin(0).setAngle(rot).setAlpha(0).setScale(0.86));
  }
  /** Built hidden in create() (text and crops cost a frame); only tweened here. */
  private playComicIntro(panels: Phaser.GameObjects.Image[]) {
    panels.forEach((p, i) => {
      this.tweens.add({ targets: p, alpha: 1, scale: 1, duration: 220, delay: i * 260, ease: 'Back.Out' });
      this.time.delayedCall(i * 260, () => AudioManager.get().play('ui'));
      this.tweens.add({ targets: p, alpha: 0, y: p.y - 30, duration: 320, delay: 2900 + i * 90, ease: 'Quad.In', onComplete: () => p.destroy() });
    });
  }
  private showToast(t: string) { this.toast.setText(t).setAlpha(0).setY(240); this.tweens.add({ targets: this.toast, alpha: 1, y: 226, duration: 220, yoyo: true, hold: 1300 }); }

  update() {
    const p = this.stage.player;
    if (!p) return;
    const stats = HEROES[p.hero];
    if (p.hero !== this.lastHero) {
      this.lastHero = p.hero;
      this.portrait.setTexture(`portrait_${p.hero}`).setDisplaySize(60, 60);
      this.portraitFrame.setStrokeStyle(3, stats.color);
      this.nameTxt.setText(stats.name).setColor(p.hero === 'bruno' ? '#2ee6ff' : '#ff3fa4');
      this.tweens.add({ targets: [this.portrait, this.portraitFrame], scaleX: 1.15, scaleY: 1.15, duration: 120, yoyo: true });
    }
    this.shownHp = Phaser.Math.Linear(this.shownHp, p.hp, 0.15);
    const g = this.hpBar; g.clear();
    g.fillStyle(0x10162e, 1); g.fillRoundedRect(94, 54, 220, 10, 3);
    const hpw = 220 * Phaser.Math.Clamp(this.shownHp / p.maxHp, 0, 1);
    g.fillStyle(p.hp < 30 ? 0xff465a : 0xffd84a, 1); g.fillRoundedRect(94, 54, Math.max(0, hpw), 10, 3);
    g.fillStyle(0xffffff, 0.35); g.fillRect(96, 55, Math.max(0, hpw - 4), 3);
    for (let i = 1; i < 11; i++) { g.fillStyle(0x070b19, 0.7); g.fillRect(94 + i * 20, 54, 1, 10); }
    const e = this.enBar; e.clear();
    e.fillStyle(0x10162e, 1); e.fillRoundedRect(94, 78, 220, 7, 3);
    const enw = 220 * Phaser.Math.Clamp(p.currentEnergy / stats.maxEnergy, 0, 1);
    const ready = p.currentEnergy >= stats.special.cost;
    const low = this.time.now < this.lowEnergyUntil;
    e.fillStyle(low ? 0xff465a : ready ? stats.color : 0x5a7ab0, 1); e.fillRoundedRect(94, 78, Math.max(0, enw), 7, 3);
    const costX = 94 + 220 * (stats.special.cost / stats.maxEnergy);
    e.fillStyle(0xffffff, 0.8); e.fillRect(costX, 76, 2, 11);
    if (ready) { e.lineStyle(1, stats.color, 0.5 + 0.5 * Math.sin(this.time.now / 120)); e.strokeRoundedRect(93, 77, 222, 9, 3); }
    this.coinTxt.setText(String(p.coins));
    this.scoreTxt.setText(String(p.score).padStart(6, '0'));
    const s = Math.floor(this.stage.elapsedMs / 1000);
    this.timeTxt.setText(`${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`);
    this.livesTxt.setText(`×${this.stage.lives}`);
    if (this.bossBar.visible) {
      const b = this.stage.boss;
      const target = b.alive ? b.hp / b.maxHp : 0;
      this.shownBoss = Phaser.Math.Linear(this.shownBoss, target, 0.08);
      const bg = this.bossBar; bg.clear();
      const w = 440, x = this.scale.width / 2 - w / 2, y = 40;
      bg.fillStyle(0x070b19, 0.8); bg.fillRoundedRect(x - 3, y - 3, w + 6, 18, 4);
      bg.fillStyle(0x3a0d1a, 1); bg.fillRoundedRect(x, y, w, 12, 3);
      const col = b.stageIndex > 0 ? 0xff2a2a : b.phaseIndex >= 2 ? 0xff4a4a : b.phaseIndex === 1 ? 0xff5a8a : 0xff3fa4;
      bg.fillStyle(col, 1); bg.fillRoundedRect(x, y, Math.max(0, w * this.shownBoss), 12, 3);
      bg.fillStyle(0xffffff, 0.3); bg.fillRect(x + 2, y + 1, Math.max(0, w * this.shownBoss - 4), 3);
      for (const t of [1 / 3, 2 / 3]) { bg.fillStyle(0x070b19, 0.9); bg.fillRect(x + w * t, y, 2, 12); }
      if (this.stage.bossDone && this.shownBoss < 0.01) { this.bossBar.setVisible(false); this.bossName.setVisible(false); }
    }
  }
}
