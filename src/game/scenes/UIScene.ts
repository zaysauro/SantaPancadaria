import Phaser from 'phaser';
import { type HeroId } from '../GameConfig';
import { HEROES } from '../config/CharacterStats';
import type { CityScene } from './CityScene';
import { TouchController } from '../ui/TouchController';
import { AudioManager } from '../audio/AudioManager';

/** Arcade HUD rendered above the gameplay camera, plus touch controls. */
export class UIScene extends Phaser.Scene {
  private city!: CityScene;
  private portrait!: Phaser.GameObjects.Image;
  private portraitFrame!: Phaser.GameObjects.Rectangle;
  private nameTxt!: Phaser.GameObjects.Text;
  private hpBar!: Phaser.GameObjects.Graphics;
  private enBar!: Phaser.GameObjects.Graphics;
  private coinTxt!: Phaser.GameObjects.Text;
  private scoreTxt!: Phaser.GameObjects.Text;
  private timeTxt!: Phaser.GameObjects.Text;
  private bossBar!: Phaser.GameObjects.Graphics;
  private bossName!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private segment!: Phaser.GameObjects.Text;
  private muteBtn!: Phaser.GameObjects.Text;
  private touch: TouchController | null = null;
  private shownHp = 100;
  private shownBoss = 1;
  private lastHero: HeroId | null = null;
  private swapHint!: Phaser.GameObjects.Text;
  private lowEnergyUntil = 0;

  constructor() { super('UI'); }

  create() {
    this.city = this.scene.get('City') as CityScene;
    const W = this.scale.width;
    this.game.events.on('relayout', this.onRelayout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off('relayout', this.onRelayout, this));
    // left panel
    this.add.rectangle(14, 12, 300, 78, 0x070b19, 0.6).setOrigin(0).setStrokeStyle(2, 0x2ee6ff, 0.5);
    this.portraitFrame = this.add.rectangle(52, 51, 64, 64).setStrokeStyle(3, 0x2ee6ff);
    this.portrait = this.add.image(52, 51, 'portrait_bruno').setDisplaySize(60, 60);
    this.nameTxt = this.add.text(94, 20, 'BRUNO', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '22px', color: '#2ee6ff', stroke: '#061024', strokeThickness: 4 });
    this.hpBar = this.add.graphics();
    this.enBar = this.add.graphics();
    this.add.text(94, 44, 'VIDA', { fontFamily: 'monospace', fontSize: '10px', color: '#9fb3d9' });
    this.add.text(94, 66, 'ENERGIA', { fontFamily: 'monospace', fontSize: '10px', color: '#9fb3d9' });
    this.swapHint = this.add.text(176, 20, '[T] TROCAR', { fontFamily: 'monospace', fontSize: '11px', color: '#7f93c9' });
    // right panel
    this.add.rectangle(W - 14, 12, 230, 78, 0x070b19, 0.6).setOrigin(1, 0).setStrokeStyle(2, 0xff3fa4, 0.5);
    this.add.image(W - 222, 36, 'items', 'coin_0').setScale(0.9);
    this.coinTxt = this.add.text(W - 204, 36, '0', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '22px', color: '#ffd84a', stroke: '#061024', strokeThickness: 4 }).setOrigin(0, 0.5);
    this.scoreTxt = this.add.text(W - 26, 36, '000000', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '24px', color: '#ffffff', stroke: '#061024', strokeThickness: 4 }).setOrigin(1, 0.5);
    this.timeTxt = this.add.text(W - 26, 68, '00:00', { fontFamily: 'monospace', fontSize: '14px', color: '#9fb3d9' }).setOrigin(1, 0.5);
    this.add.text(W - 222, 68, 'FASE 1', { fontFamily: 'monospace', fontSize: '12px', color: '#ff3fa4' }).setOrigin(0, 0.5);
    // mute
    this.muteBtn = this.add.text(W - 14, 100, AudioManager.get().muted ? '🔇' : '🔊', { fontSize: '20px' }).setOrigin(1, 0).setInteractive({ useHandCursor: true });
    this.muteBtn.on('pointerdown', () => { const m = AudioManager.get().toggleMute(); this.muteBtn.setText(m ? '🔇' : '🔊'); });
    // boss bar (hidden)
    this.bossName = this.add.text(W / 2, 22, 'DOM NEON', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '22px', color: '#ff465a', stroke: '#061024', strokeThickness: 5 }).setOrigin(0.5).setVisible(false);
    this.bossBar = this.add.graphics().setVisible(false);
    // toasts
    this.segment = this.add.text(W / 2, 120, '', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '40px', color: '#ffffff', stroke: '#ff3fa4', strokeThickness: 6 }).setOrigin(0.5).setAlpha(0);
    this.toast = this.add.text(W / 2, 180, '', { fontFamily: '"Arial Black", Impact, sans-serif', fontSize: '24px', color: '#ffd84a', stroke: '#061024', strokeThickness: 6 }).setOrigin(0.5).setAlpha(0);

    this.city.events.on('segment', (name: string) => this.showSegment(name));
    this.city.events.on('toast', (t: string) => this.showToast(t));
    this.city.events.on('energy-low', () => { this.lowEnergyUntil = this.time.now + 500; });
    this.city.events.on('boss-start', () => { this.bossName.setVisible(true); this.bossBar.setVisible(true); this.shownBoss = 0; });

    const isTouch = this.sys.game.device.input.touch && !this.sys.game.device.os.desktop || this.sys.game.device.os.iOS || this.sys.game.device.os.android;
    if (isTouch) {
      this.touch = new TouchController(this, this.city.input_);
      this.swapHint.setVisible(false);
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.touch?.destroy(); this.touch = null; });
    this.showSegment(this.city.level.segments[0].name);
    this.time.delayedCall(1800, () => this.showToast('FASE 1 — CIDADE NEON'));
  }

  private onRelayout() { this.scene.restart(); }

  private showSegment(name: string) {
    this.segment.setText(name).setAlpha(0).setScale(1.3);
    this.tweens.add({ targets: this.segment, alpha: 1, scale: 1, duration: 260, yoyo: true, hold: 1400, ease: 'Back.Out' });
  }
  private showToast(t: string) {
    this.toast.setText(t).setAlpha(0).setY(190);
    this.tweens.add({ targets: this.toast, alpha: 1, y: 176, duration: 220, yoyo: true, hold: 1300 });
  }

  update() {
    const p = this.city.player;
    if (!p) return;
    const stats = HEROES[p.hero];
    if (p.hero !== this.lastHero) {
      this.lastHero = p.hero;
      this.portrait.setTexture(`portrait_${p.hero}`).setDisplaySize(60, 60);
      this.portraitFrame.setStrokeStyle(3, stats.color);
      this.nameTxt.setText(stats.name).setColor(p.hero === 'bruno' ? '#2ee6ff' : '#ff3fa4');
      this.tweens.add({ targets: [this.portrait, this.portraitFrame], scaleX: 1.15, scaleY: 1.15, duration: 120, yoyo: true });
    }
    // HP (smoothed) + energy
    this.shownHp = Phaser.Math.Linear(this.shownHp, p.hp, 0.15);
    const g = this.hpBar; g.clear();
    g.fillStyle(0x10162e, 1); g.fillRoundedRect(94, 54, 200, 10, 3);
    const hpw = 200 * Phaser.Math.Clamp(this.shownHp / p.maxHp, 0, 1);
    g.fillStyle(p.hp < 30 ? 0xff465a : 0xffd84a, 1); g.fillRoundedRect(94, 54, Math.max(0, hpw), 10, 3);
    g.fillStyle(0xffffff, 0.35); g.fillRect(96, 55, Math.max(0, hpw - 4), 3);
    for (let i = 1; i < 10; i++) { g.fillStyle(0x070b19, 0.7); g.fillRect(94 + i * 20, 54, 1, 10); }
    const e = this.enBar; e.clear();
    e.fillStyle(0x10162e, 1); e.fillRoundedRect(94, 76, 200, 7, 3);
    const enw = 200 * Phaser.Math.Clamp(p.currentEnergy / stats.maxEnergy, 0, 1);
    const ready = p.currentEnergy >= stats.special.cost;
    const low = this.time.now < this.lowEnergyUntil;
    e.fillStyle(low ? 0xff465a : ready ? stats.color : 0x5a7ab0, 1); e.fillRoundedRect(94, 76, Math.max(0, enw), 7, 3);
    const costX = 94 + 200 * (stats.special.cost / stats.maxEnergy);
    e.fillStyle(0xffffff, 0.8); e.fillRect(costX, 74, 2, 11);
    if (ready) { e.lineStyle(1, stats.color, 0.5 + 0.5 * Math.sin(this.time.now / 120)); e.strokeRoundedRect(93, 75, 202, 9, 3); }
    // counters
    this.coinTxt.setText(String(p.coins));
    this.scoreTxt.setText(String(p.score).padStart(6, '0'));
    const s = Math.floor(this.city.elapsedMs / 1000);
    this.timeTxt.setText(`${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`);
    // boss bar
    if (this.bossBar.visible) {
      const b = this.city.boss;
      const target = b.alive ? b.hp / b.maxHp : 0;
      this.shownBoss = Phaser.Math.Linear(this.shownBoss, target, 0.08);
      const bg = this.bossBar; bg.clear();
      const w = 420, x = this.scale.width / 2 - w / 2, y = 40;
      bg.fillStyle(0x070b19, 0.8); bg.fillRoundedRect(x - 3, y - 3, w + 6, 18, 4);
      bg.fillStyle(0x3a0d1a, 1); bg.fillRoundedRect(x, y, w, 12, 3);
      const col = b.phase === 3 ? 0xff2a2a : b.phase === 2 ? 0xff5a8a : 0xff3fa4;
      bg.fillStyle(col, 1); bg.fillRoundedRect(x, y, Math.max(0, w * this.shownBoss), 12, 3);
      bg.fillStyle(0xffffff, 0.3); bg.fillRect(x + 2, y + 1, Math.max(0, w * this.shownBoss - 4), 3);
      for (const t of [1 / 3, 2 / 3]) { bg.fillStyle(0x070b19, 0.9); bg.fillRect(x + w * t, y, 2, 12); }
      if (this.city.bossDone && this.shownBoss < 0.01) { this.bossBar.setVisible(false); this.bossName.setVisible(false); }
    }
  }
}
