import Phaser from 'phaser';
import { type HeroId } from '../GameConfig';
import type { CityScene, RunData } from './CityScene';
import { AudioManager } from '../audio/AudioManager';

/** Overlay shown on death: continue from the last checkpoint or restart the stage. */
export class GameOverScene extends Phaser.Scene {
  constructor() { super('GameOver'); }

  create(data: { run: RunData; hero: HeroId }) {
    const W = this.scale.width, H = this.scale.height;
    this.add.rectangle(0, 0, W, H, 0x05070f, 0.72).setOrigin(0);
    const t = this.add.text(W / 2, H / 2 - 110, 'VOCÊ CAIU', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '64px', color: '#ff465a', stroke: '#140a2a', strokeThickness: 10 }).setOrigin(0.5).setScale(0.6);
    this.tweens.add({ targets: t, scale: 1, duration: 400, ease: 'Back.Out' });
    const cp = data.run.checkpoint;
    this.add.text(W / 2, H / 2 - 48, cp >= 0 ? `Último checkpoint: ${cp + 1} de 3` : 'Nenhum checkpoint alcançado', { fontFamily: 'monospace', fontSize: '16px', color: '#9fb3d9' }).setOrigin(0.5);
    const city = this.scene.get('City') as CityScene;
    const b1 = this.button(W / 2, H / 2 + 20, 'CONTINUAR DO CHECKPOINT  [R]', 0x2ee6ff, () => { this.close(); city.restartFromCheckpoint(); });
    const b2 = this.button(W / 2, H / 2 + 84, 'REINICIAR A FASE', 0xff3fa4, () => { this.close(); city.restartStage(); });
    const b3 = this.button(W / 2, H / 2 + 148, 'MENU', 0xffd84a, () => { this.close(); this.scene.stop('City'); this.scene.start('Menu'); });
    void b1; void b2; void b3;
    this.input.keyboard!.on('keydown-R', () => { this.close(); city.restartFromCheckpoint(); });
    this.input.keyboard!.on('keydown-ENTER', () => { this.close(); city.restartFromCheckpoint(); });
    AudioManager.get().play('death');
  }

  private button(x: number, y: number, label: string, color: number, cb: () => void) {
    const bg = this.add.rectangle(x, y, 400, 46, 0x0b1230, 0.9).setStrokeStyle(2, color).setInteractive({ useHandCursor: true });
    const t = this.add.text(x, y, label, { fontFamily: '"Arial Black", Impact, sans-serif', fontSize: '17px', color: '#ffffff' }).setOrigin(0.5);
    bg.on('pointerover', () => bg.setFillStyle(color, 0.25));
    bg.on('pointerout', () => bg.setFillStyle(0x0b1230, 0.9));
    bg.on('pointerdown', () => { AudioManager.get().play('ui'); cb(); });
    return [bg, t];
  }
  private close() { this.scene.stop('UI'); this.scene.stop(); }
}
