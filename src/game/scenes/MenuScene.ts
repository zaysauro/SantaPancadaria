import Phaser from 'phaser';
import { type HeroId } from '../GameConfig';
import { HEROES } from '../config/CharacterStats';
import { AudioManager } from '../audio/AudioManager';

export class MenuScene extends Phaser.Scene {
  private hero: HeroId = 'bruno';
  private cards: Record<HeroId, Phaser.GameObjects.Container> = {} as never;
  private far!: Phaser.GameObjects.TileSprite;
  private mid!: Phaser.GameObjects.TileSprite;
  private preview!: Phaser.GameObjects.Sprite;
  private starting = false;

  constructor() { super('Menu'); }

  create() {
    const W = this.scale.width, H = this.scale.height;
    this.starting = false;
    this.add.image(0, 0, 'sky').setOrigin(0).setDisplaySize(W, H);
    this.far = this.add.tileSprite(0, 0, W, 540, 'far').setOrigin(0);
    this.game.events.on('relayout', this.onRelayout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off('relayout', this.onRelayout, this));
    this.mid = this.add.tileSprite(0, 0, W, 540, 'mid').setOrigin(0);
    this.add.tileSprite(0, 480, W, 64, 'ground').setOrigin(0);
    this.add.rectangle(0, 0, W, H, 0x060a1c, 0.45).setOrigin(0);
    this.add.particles(0, 0, 'items', { frame: 'rain', x: { min: -100, max: W + 100 }, y: -20, lifespan: 1100, speedY: { min: 500, max: 680 }, speedX: { min: 80, max: 130 }, scale: { min: 0.7, max: 1.2 }, alpha: { start: 0.45, end: 0.05 }, quantity: 2, frequency: 30, rotate: -12 });

    const title = this.add.text(W / 2, 92, 'SANTA PANCADARIA', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '74px', color: '#ff3fa4', stroke: '#140a2a', strokeThickness: 10 }).setOrigin(0.5);
    const glowT = this.add.text(W / 2, 92, 'SANTA PANCADARIA', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '74px', color: '#2ee6ff' }).setOrigin(0.5).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: glowT, alpha: 0.7, scaleX: 1.02, duration: 1100, yoyo: true, repeat: -1 });
    this.add.text(W / 2, 150, 'FASE 1 — CIDADE NEON', { fontFamily: '"Arial Black", Impact, sans-serif', fontSize: '22px', color: '#ffd84a', stroke: '#140a2a', strokeThickness: 5 }).setOrigin(0.5);
    void title;

    this.add.text(W / 2, 196, 'ESCOLHA SEU LUTADOR', { fontFamily: 'monospace', fontSize: '16px', color: '#8be9ff' }).setOrigin(0.5);
    (['bruno', 'miyuki'] as HeroId[]).forEach((h, i) => {
      const x = W / 2 + (i === 0 ? -170 : 170), y = 300;
      const c = this.add.container(x, y);
      const bg = this.add.rectangle(0, 0, 250, 170, 0x0b1230, 0.85).setStrokeStyle(3, HEROES[h].color);
      const portrait = this.add.image(-80, -10, `portrait_${h}`).setDisplaySize(92, 92);
      const frame = this.add.rectangle(-80, -10, 96, 96).setStrokeStyle(3, HEROES[h].color);
      const name = this.add.text(-20, -62, HEROES[h].name, { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '30px', color: i === 0 ? '#2ee6ff' : '#ff3fa4' }).setOrigin(0, 0.5);
      const desc = this.add.text(-20, -36, HEROES[h].description, { fontFamily: 'sans-serif', fontSize: '12px', color: '#dfe8ff', wordWrap: { width: 135 } }).setOrigin(0, 0);
      const statsTxt = this.add.text(-110, 48, h === 'bruno' ? 'FORÇA ●●●●○  VELOC ●●●○○' : 'FORÇA ●●●○○  VELOC ●●●●●', { fontFamily: 'monospace', fontSize: '12px', color: '#ffd84a' }).setOrigin(0, 0.5);
      c.add([bg, portrait, frame, name, desc, statsTxt]);
      c.setSize(250, 170).setInteractive({ useHandCursor: true });
      c.on('pointerdown', () => { this.select(h); AudioManager.get().play('ui'); });
      this.cards[h] = c;
    });
    this.select('bruno');

    const start = this.add.text(W / 2, 432, 'TOQUE AQUI OU PRESSIONE ENTER PARA COMEÇAR', { fontFamily: '"Arial Black", Impact, sans-serif', fontSize: '20px', color: '#ffffff', stroke: '#140a2a', strokeThickness: 5 }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: start, alpha: 0.4, duration: 600, yoyo: true, repeat: -1 });
    start.on('pointerdown', () => this.start());
    this.add.text(W / 2, 478, 'A/D ou ← → mover · ESPAÇO pular · SHIFT dash · J soco/combo · K especial · T trocar · R reiniciar · M som', { fontFamily: 'monospace', fontSize: '13px', color: '#9fb3d9' }).setOrigin(0.5);
    this.add.text(W / 2, 512, 'Celular: use os controles na tela em modo paisagem', { fontFamily: 'monospace', fontSize: '12px', color: '#6f85b3' }).setOrigin(0.5);

    const kb = this.input.keyboard!;
    kb.on('keydown-ENTER', () => this.start());
    kb.on('keydown-SPACE', () => this.start());
    kb.on('keydown-LEFT', () => this.select('bruno'));
    kb.on('keydown-RIGHT', () => this.select('miyuki'));
    kb.on('keydown-A', () => this.select('bruno'));
    kb.on('keydown-D', () => this.select('miyuki'));
    kb.on('keydown-M', () => AudioManager.get().toggleMute());
    AudioManager.get().playMusic('city');
  }

  private onRelayout() { if (!this.starting) this.scene.restart(); }

  private select(h: HeroId) {
    this.hero = h;
    for (const k of ['bruno', 'miyuki'] as HeroId[]) {
      const c = this.cards[k];
      this.tweens.add({ targets: c, scaleX: k === h ? 1.06 : 0.96, scaleY: k === h ? 1.06 : 0.96, duration: 140 });
      (c.list[0] as Phaser.GameObjects.Rectangle).setStrokeStyle(k === h ? 4 : 2, HEROES[k].color, k === h ? 1 : 0.5);
    }
    this.preview?.destroy();
    this.preview = this.add.sprite(this.scale.width / 2, 392, h, `${h}/idle/0`).setScale(0.72).play(`${h}-idle`);
  }

  private start() {
    if (this.starting) return;
    this.starting = true;
    AudioManager.get().unlock();
    AudioManager.get().play('ui');
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.time.delayedCall(360, () => {
      this.scene.start('City', { hero: this.hero, checkpoint: -1, score: 0, coins: 0, startTime: Date.now() });
    });
  }

  update(_t: number, delta: number) {
    this.far.tilePositionX += delta * 0.01;
    this.mid.tilePositionX += delta * 0.03;
  }
}
