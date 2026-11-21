import Phaser from 'phaser';
import { AudioManager } from '../audio/AudioManager';
import type { RunData } from './StageScene';
import type { StageDef } from '../world/StageDefs';
import { STAGES } from '../world/StageDefs';
import { unlockStage } from './MenuScene';

interface Data { run: RunData; stage: StageDef; time: number; coins: number; kills: number }

/** Between stages: tally, bonuses and the transition to the next stage (or the ending). */
export class StageClearScene extends Phaser.Scene {
  constructor() { super('StageClear'); }

  create(d: Data) {
    const W = this.scale.width, H = this.scale.height;
    const t = d.stage.theme;
    this.add.image(0, 0, `${t}_sky`).setOrigin(0).setDisplaySize(W, H);
    const mid = this.add.tileSprite(0, 0, W, 540, `${t}_mid`).setOrigin(0);
    this.add.tileSprite(0, 340, W, 220, `${t}_floor`).setOrigin(0);
    this.add.rectangle(0, 0, W, H, 0x05070f, 0.62).setOrigin(0);
    this.cameras.main.fadeIn(400, 0, 0, 0);
    const next = d.stage.id + 1;
    unlockStage(next);
    const title = this.add.text(W / 2, 70, `FASE ${d.stage.id} CONCLUÍDA!`, { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '56px', color: '#ffd84a', stroke: '#140a2a', strokeThickness: 10 }).setOrigin(0.5).setScale(0.5);
    this.tweens.add({ targets: title, scale: 1, duration: 500, ease: 'Back.Out' });
    this.add.text(W / 2, 116, d.stage.name, { fontFamily: '"Arial Black", Impact, sans-serif', fontSize: '18px', color: '#2ee6ff' }).setOrigin(0.5);
    const hero = this.add.sprite(W / 2 - 260, 440, d.run.hero, `${d.run.hero}/idle/0`).setScale(1.05); hero.play(`${d.run.hero}-victory`);
    const other = d.run.hero === 'bruno' ? 'miyuki' : 'bruno';
    this.add.sprite(W / 2 + 260, 440, other, `${other}/idle/0`).setScale(0.95).setFlipX(true).play(`${other}-idle`);

    const secs = Math.floor(d.time / 1000);
    const timeBonus = Math.max(0, 240 - secs) * 10;
    const lifeBonus = d.run.lives * 500;
    const total = d.run.score + timeBonus + lifeBonus;
    const rows: [string, string][] = [['PONTUAÇÃO', String(d.run.score)], ['INIMIGOS', String(d.kills)], ['MOEDAS', String(d.coins)], ['TEMPO', `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}  (+${timeBonus})`], ['VIDAS', `×${d.run.lives}  (+${lifeBonus})`], ['TOTAL', String(total)]];
    rows.forEach(([k, v], i) => {
      const y = 160 + i * 34;
      const a = this.add.text(W / 2 - 150, y, k, { fontFamily: 'monospace', fontSize: '19px', color: i === 5 ? '#ffd84a' : '#9fb3d9' }).setOrigin(0, 0.5).setAlpha(0);
      const b = this.add.text(W / 2 + 150, y, v, { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: i === 5 ? '30px' : '22px', color: '#ffffff' }).setOrigin(1, 0.5).setAlpha(0);
      this.tweens.add({ targets: [a, b], alpha: 1, delay: 300 + i * 200, duration: 300 });
      this.time.delayedCall(300 + i * 200, () => AudioManager.get().play('coin'));
    });
    const run: RunData = { ...d.run, score: total, stage: next, startTime: d.run.startTime };
    const go = () => { if (next > STAGES.length) this.scene.start('Ending', { run }); else this.scene.start('Stage', run); };
    const label = next > STAGES.length ? 'VER O FINAL  [ENTER]' : `PRÓXIMA: FASE ${next} — ${STAGES[next - 1].name}  [ENTER]`;
    this.button(W / 2, 400, label, 0x2ee6ff, go);
    this.button(W / 2, 452, 'MENU', 0xff3fa4, () => this.scene.start('Menu'));
    this.input.keyboard!.on('keydown-ENTER', go);
    this.input.keyboard!.on('keydown-SPACE', go);
    this.events.on('update', () => { mid.tilePositionX += 0.3; });
    AudioManager.get().play('stage_clear');
    AudioManager.get().playMusic('victory');
  }

  private button(x: number, y: number, label: string, color: number, cb: () => void) {
    const bg = this.add.rectangle(x, y, 520, 42, 0x0b1230, 0.9).setStrokeStyle(2, color).setInteractive({ useHandCursor: true });
    this.add.text(x, y, label, { fontFamily: '"Arial Black", Impact, sans-serif', fontSize: '15px', color: '#ffffff' }).setOrigin(0.5);
    bg.on('pointerover', () => bg.setFillStyle(color, 0.25)); bg.on('pointerout', () => bg.setFillStyle(0x0b1230, 0.9));
    bg.on('pointerdown', () => { AudioManager.get().play('ui'); cb(); });
  }
}
