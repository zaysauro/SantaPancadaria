import Phaser from 'phaser';
import { type HeroId } from '../GameConfig';
import { AudioManager } from '../audio/AudioManager';

interface VictoryData { score: number; coins: number; totalCoins: number; time: number; hero: HeroId; kills: number }

/** Stage clear summary: score, coins, time, with replay / menu buttons. */
export class VictoryScene extends Phaser.Scene {
  constructor() { super('Victory'); }

  create(d: VictoryData) {
    const W = this.scale.width, H = this.scale.height;
    this.add.image(0, 0, 'sky').setOrigin(0).setDisplaySize(W, H);
    const mid = this.add.tileSprite(0, 0, W, 540, 'mid').setOrigin(0);
    this.add.tileSprite(0, 480, W, 64, 'ground').setOrigin(0);
    this.add.rectangle(0, 0, W, H, 0x05070f, 0.6).setOrigin(0);
    this.cameras.main.fadeIn(500, 0, 0, 0);
    const title = this.add.text(W / 2, 70, 'FASE 1 CONCLUÍDA!', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '58px', color: '#ffd84a', stroke: '#140a2a', strokeThickness: 10 }).setOrigin(0.5).setScale(0.5);
    this.tweens.add({ targets: title, scale: 1, duration: 500, ease: 'Back.Out' });
    this.add.text(W / 2, 118, 'CIDADE NEON LIBERTADA — DOM NEON DERROTADO', { fontFamily: '"Arial Black", Impact, sans-serif', fontSize: '16px', color: '#2ee6ff' }).setOrigin(0.5);

    const hero = this.add.sprite(W / 2 - 250, 440, d.hero, `${d.hero}/idle/0`).setScale(1.1);
    hero.play(`${d.hero}-victory`);
    const other: HeroId = d.hero === 'bruno' ? 'miyuki' : 'bruno';
    this.add.sprite(W / 2 + 250, 440, other, `${other}/idle/0`).setScale(1.0).setFlipX(true).play(`${other}-idle`);

    const secs = Math.floor(d.time / 1000);
    const timeStr = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
    const timeBonus = Math.max(0, 300 - secs) * 10;
    const coinBonus = d.coins * 15;
    const rows: [string, string][] = [['PONTUAÇÃO', String(d.score)], ['MOEDAS', `${d.coins} / ${d.totalCoins}  (+${coinBonus})`], ['INIMIGOS', String(d.kills)], ['TEMPO', `${timeStr}  (+${timeBonus})`], ['TOTAL', String(d.score + coinBonus + timeBonus)]];
    rows.forEach(([k, v], i) => {
      const y = 170 + i * 36;
      const txt = this.add.text(W / 2 - 150, y, k, { fontFamily: 'monospace', fontSize: '20px', color: i === 4 ? '#ffd84a' : '#9fb3d9' }).setOrigin(0, 0.5).setAlpha(0);
      const val = this.add.text(W / 2 + 150, y, v, { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: i === 4 ? '30px' : '24px', color: '#ffffff' }).setOrigin(1, 0.5).setAlpha(0);
      this.tweens.add({ targets: [txt, val], alpha: 1, x: '+=0', delay: 300 + i * 220, duration: 300 });
      this.time.delayedCall(300 + i * 220, () => AudioManager.get().play('coin'));
    });

    this.button(W / 2, 390, 'JOGAR DE NOVO  [R / ENTER]', 0x2ee6ff, () => this.scene.start('City', { hero: d.hero, checkpoint: -1, score: 0, coins: 0, startTime: Date.now() }));
    this.button(W / 2, 446, 'MENU', 0xff3fa4, () => this.scene.start('Menu'));
    this.input.keyboard!.on('keydown-R', () => this.scene.start('City', { hero: d.hero, checkpoint: -1, score: 0, coins: 0, startTime: Date.now() }));
    this.input.keyboard!.on('keydown-ENTER', () => this.scene.start('City', { hero: d.hero, checkpoint: -1, score: 0, coins: 0, startTime: Date.now() }));
    this.add.particles(0, 0, 'items', { frame: ['spark_0', 'spark_1'], x: { min: 0, max: W }, y: -10, lifespan: 3000, speedY: { min: 60, max: 160 }, scale: { start: 0.5, end: 0 }, tint: [0xffd84a, 0xff3fa4, 0x2ee6ff], quantity: 1, frequency: 90, blendMode: Phaser.BlendModes.ADD });
    this.events.on('update', () => { mid.tilePositionX += 0.3; });
    AudioManager.get().playMusic('victory');
  }

  private button(x: number, y: number, label: string, color: number, cb: () => void) {
    const bg = this.add.rectangle(x, y, 380, 44, 0x0b1230, 0.9).setStrokeStyle(2, color).setInteractive({ useHandCursor: true });
    this.add.text(x, y, label, { fontFamily: '"Arial Black", Impact, sans-serif', fontSize: '16px', color: '#ffffff' }).setOrigin(0.5);
    bg.on('pointerover', () => bg.setFillStyle(color, 0.25));
    bg.on('pointerout', () => bg.setFillStyle(0x0b1230, 0.9));
    bg.on('pointerdown', () => { AudioManager.get().play('ui'); cb(); });
  }
}
