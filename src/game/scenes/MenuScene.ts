import Phaser from 'phaser';
import { type HeroId } from '../GameConfig';
import { HEROES } from '../config/CharacterStats';
import { AudioManager } from '../audio/AudioManager';
import { STAGES } from '../world/StageDefs';

export function unlockedStages(): number { try { return Math.max(1, Math.min(5, Number(localStorage.getItem('sp_unlocked') ?? '1'))); } catch { return 1; } }
export function unlockStage(n: number) { try { if (n > unlockedStages()) localStorage.setItem('sp_unlocked', String(Math.min(5, n))); } catch { /* ignore */ } }

export class MenuScene extends Phaser.Scene {
  private hero: HeroId = 'bruno';
  private stage = 1;
  private cards: Record<HeroId, Phaser.GameObjects.Container> = {} as never;
  private far!: Phaser.GameObjects.TileSprite;
  private mid!: Phaser.GameObjects.TileSprite;
  private preview!: Phaser.GameObjects.Sprite;
  private starting = false;
  private stageBtns: Phaser.GameObjects.Text[] = [];

  constructor() { super('Menu'); }

  create() {
    const W = this.scale.width, H = this.scale.height;
    this.starting = false;
    this.add.image(0, 0, 'centro_sky').setOrigin(0).setDisplaySize(W, H);
    this.far = this.add.tileSprite(0, 0, W, 540, 'centro_far').setOrigin(0);
    this.mid = this.add.tileSprite(0, 0, W, 540, 'centro_mid').setOrigin(0);
    this.add.tileSprite(0, 340, W, 220, 'centro_floor').setOrigin(0);
    this.add.rectangle(0, 0, W, H, 0x060a1c, 0.5).setOrigin(0);
    this.add.particles(0, 0, 'items', { frame: 'rain', x: { min: -100, max: W + 100 }, y: -20, lifespan: 1100, speedY: { min: 500, max: 680 }, speedX: { min: 80, max: 130 }, scale: { min: 0.7, max: 1.2 }, alpha: { start: 0.45, end: 0.05 }, quantity: 2, frequency: 30, rotate: -12 });
    this.game.events.on('relayout', this.onRelayout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off('relayout', this.onRelayout, this));

    this.add.text(W / 2, 80, 'SANTA PANCADARIA', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '74px', color: '#ff3fa4', stroke: '#140a2a', strokeThickness: 10 }).setOrigin(0.5);
    const glowT = this.add.text(W / 2, 80, 'SANTA PANCADARIA', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '74px', color: '#2ee6ff' }).setOrigin(0.5).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: glowT, alpha: 0.7, scaleX: 1.02, duration: 1100, yoyo: true, repeat: -1 });
    this.add.text(W / 2, 134, 'BEAT ’EM UP ARCADE — 5 FASES', { fontFamily: '"Arial Black", Impact, sans-serif', fontSize: '20px', color: '#ffd84a', stroke: '#140a2a', strokeThickness: 5 }).setOrigin(0.5);

    this.add.text(W / 2, 172, 'ESCOLHA SEU LUTADOR', { fontFamily: 'monospace', fontSize: '15px', color: '#8be9ff' }).setOrigin(0.5);
    (['bruno', 'miyuki'] as HeroId[]).forEach((h, i) => {
      const x = W / 2 + (i === 0 ? -180 : 180), y = 268;
      const c = this.add.container(x, y);
      const bg = this.add.rectangle(0, 0, 250, 160, 0x0b1230, 0.85).setStrokeStyle(3, HEROES[h].color);
      const portrait = this.add.image(-80, -8, `portrait_${h}`).setDisplaySize(88, 88);
      const frame = this.add.rectangle(-80, -8, 92, 92).setStrokeStyle(3, HEROES[h].color);
      const name = this.add.text(-20, -58, HEROES[h].name, { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '30px', color: i === 0 ? '#2ee6ff' : '#ff3fa4' }).setOrigin(0, 0.5);
      const desc = this.add.text(-20, -34, HEROES[h].description, { fontFamily: 'sans-serif', fontSize: '12px', color: '#dfe8ff', wordWrap: { width: 135 } }).setOrigin(0, 0);
      const statsTxt = this.add.text(-110, 48, h === 'bruno' ? 'FORÇA ●●●●○  VELOC ●●●○○' : 'FORÇA ●●●○○  VELOC ●●●●●', { fontFamily: 'monospace', fontSize: '12px', color: '#ffd84a' }).setOrigin(0, 0.5);
      c.add([bg, portrait, frame, name, desc, statsTxt]);
      c.setSize(250, 160).setInteractive({ useHandCursor: true });
      c.on('pointerdown', () => { this.select(h); AudioManager.get().play('ui'); });
      this.cards[h] = c;
    });
    this.select('bruno');

    // stage select (unlocked stages only)
    const unlocked = unlockedStages();
    this.add.text(W / 2, 372, 'FASE', { fontFamily: 'monospace', fontSize: '13px', color: '#8be9ff' }).setOrigin(0.5);
    STAGES.forEach((st, i) => {
      const n = i + 1;
      const t = this.add.text(W / 2 + (n - 3) * 64, 398, String(n), { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '26px', color: n <= unlocked ? '#ffffff' : '#44506a', backgroundColor: '#0b1230' }).setOrigin(0.5).setPadding(14, 4, 14, 4);
      if (n <= unlocked) { t.setInteractive({ useHandCursor: true }); t.on('pointerdown', () => { this.stage = n; this.refreshStages(); AudioManager.get().play('ui'); }); }
      t.setData('n', n);
      this.stageBtns.push(t);
      void st;
    });
    this.refreshStages();

    const start = this.add.text(W / 2, 448, 'TOQUE AQUI OU PRESSIONE ENTER PARA COMEÇAR', { fontFamily: '"Arial Black", Impact, sans-serif', fontSize: '19px', color: '#ffffff', stroke: '#140a2a', strokeThickness: 5 }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: start, alpha: 0.4, duration: 600, yoyo: true, repeat: -1 });
    start.on('pointerdown', () => this.start());
    this.add.text(W / 2, 488, 'A/D ← → andar · W/S ↑ ↓ profundidade · ESPAÇO pular · SHIFT esquiva · J golpe/combo · K especial/arremesso · T trocar · P pausa', { fontFamily: 'monospace', fontSize: '12px', color: '#9fb3d9' }).setOrigin(0.5);
    this.add.text(W / 2, 514, 'Celular: joystick virtual e botões em modo paisagem', { fontFamily: 'monospace', fontSize: '12px', color: '#6f85b3' }).setOrigin(0.5);

    const kb = this.input.keyboard!;
    kb.on('keydown-ENTER', () => this.start());
    kb.on('keydown-SPACE', () => this.start());
    kb.on('keydown-LEFT', () => this.select('bruno'));
    kb.on('keydown-RIGHT', () => this.select('miyuki'));
    kb.on('keydown-A', () => this.select('bruno'));
    kb.on('keydown-D', () => this.select('miyuki'));
    kb.on('keydown-M', () => AudioManager.get().toggleMute());
    for (let n = 1; n <= 5; n++) kb.on(`keydown-${['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'][n - 1]}`, () => { if (n <= unlockedStages()) { this.stage = n; this.refreshStages(); } });
    AudioManager.get().playMusic('city');
  }

  private onRelayout() { if (!this.starting) this.scene.restart(); }

  private refreshStages() {
    for (const t of this.stageBtns) {
      const n = t.getData('n') as number;
      t.setStyle({ backgroundColor: n === this.stage ? '#ff3fa4' : '#0b1230' });
    }
  }

  private select(h: HeroId) {
    this.hero = h;
    for (const k of ['bruno', 'miyuki'] as HeroId[]) {
      const c = this.cards[k];
      this.tweens.add({ targets: c, scaleX: k === h ? 1.06 : 0.96, scaleY: k === h ? 1.06 : 0.96, duration: 140 });
      (c.list[0] as Phaser.GameObjects.Rectangle).setStrokeStyle(k === h ? 4 : 2, HEROES[k].color, k === h ? 1 : 0.5);
    }
    this.preview?.destroy();
    this.preview = this.add.sprite(this.scale.width / 2, 336, h, `${h}/idle/0`).setScale(0.72).play(`${h}-idle`);
  }

  private start() {
    if (this.starting) return;
    this.starting = true;
    AudioManager.get().unlock();
    AudioManager.get().play('ui');
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.time.delayedCall(360, () => this.scene.start('Stage', { stage: this.stage, hero: this.hero, lives: 3, score: 0, continues: 0, startTime: Date.now() }));
  }

  update(_t: number, delta: number) {
    this.far.tilePositionX += delta * 0.01;
    this.mid.tilePositionX += delta * 0.03;
  }
}
