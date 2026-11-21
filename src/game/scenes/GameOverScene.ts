import Phaser from 'phaser';
import type { StageScene, RunData } from './StageScene';
import { AudioManager } from '../audio/AudioManager';

/** Overlay shown when all lives are gone: continue (restart the stage) or go to the menu. */
export class GameOverScene extends Phaser.Scene {
  constructor() { super('GameOver'); }

  create(data: { run: RunData }) {
    const W = this.scale.width, H = this.scale.height;
    this.add.rectangle(0, 0, W, H, 0x05070f, 0.75).setOrigin(0);
    const t = this.add.text(W / 2, H / 2 - 120, 'GAME OVER', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '68px', color: '#ff465a', stroke: '#140a2a', strokeThickness: 10 }).setOrigin(0.5).setScale(0.6);
    this.tweens.add({ targets: t, scale: 1, duration: 400, ease: 'Back.Out' });
    this.add.text(W / 2, H / 2 - 58, `Fase ${data.run.stage} · Pontuação ${data.run.score} · Continues usados: ${data.run.continues}`, { fontFamily: 'monospace', fontSize: '15px', color: '#9fb3d9' }).setOrigin(0.5);
    const count = this.add.text(W / 2, H / 2 - 20, 'CONTINUE? 9', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '30px', color: '#ffd84a' }).setOrigin(0.5);
    let n = 9;
    const timer = this.time.addEvent({ delay: 1000, repeat: 9, callback: () => { n--; count.setText(`CONTINUE? ${Math.max(0, n)}`); if (n <= 0) { this.close(); this.scene.stop('Stage'); AudioManager.get().stopMusic(); this.scene.start('Menu'); } } });
    const stage = this.scene.get('Stage') as StageScene;
    this.button(W / 2, H / 2 + 36, 'CONTINUAR  [R / ENTER]', 0x2ee6ff, () => { timer.remove(); this.close(); stage.restartStage(true); });
    this.button(W / 2, H / 2 + 100, 'MENU', 0xffd84a, () => { timer.remove(); this.close(); this.scene.stop('Stage'); AudioManager.get().stopMusic(); this.scene.start('Menu'); });
    this.input.keyboard!.on('keydown-R', () => { timer.remove(); this.close(); stage.restartStage(true); });
    this.input.keyboard!.on('keydown-ENTER', () => { timer.remove(); this.close(); stage.restartStage(true); });
    AudioManager.get().play('death');
  }

  private button(x: number, y: number, label: string, color: number, cb: () => void) {
    const bg = this.add.rectangle(x, y, 400, 46, 0x0b1230, 0.9).setStrokeStyle(2, color).setInteractive({ useHandCursor: true });
    this.add.text(x, y, label, { fontFamily: '"Arial Black", Impact, sans-serif', fontSize: '17px', color: '#ffffff' }).setOrigin(0.5);
    bg.on('pointerover', () => bg.setFillStyle(color, 0.25)); bg.on('pointerout', () => bg.setFillStyle(0x0b1230, 0.9));
    bg.on('pointerdown', () => { AudioManager.get().play('ui'); cb(); });
  }
  private close() { this.scene.stop('UI'); this.scene.stop(); }
}
