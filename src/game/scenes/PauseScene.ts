import Phaser from 'phaser';
import { AudioManager } from '../audio/AudioManager';
import type { StageScene } from './StageScene';
import type { StageDef } from '../world/StageDefs';

export class PauseScene extends Phaser.Scene {
  constructor() { super('Pause'); }
  create(data: { stage: StageDef }) {
    const W = this.scale.width, H = this.scale.height;
    this.add.rectangle(0, 0, W, H, 0x05070f, 0.7).setOrigin(0);
    this.add.text(W / 2, H / 2 - 120, 'PAUSA', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '60px', color: '#ffd84a', stroke: '#140a2a', strokeThickness: 10 }).setOrigin(0.5);
    this.add.text(W / 2, H / 2 - 68, `FASE ${data.stage.id} — ${data.stage.name}`, { fontFamily: 'monospace', fontSize: '16px', color: '#9fb3d9' }).setOrigin(0.5);
    const stage = this.scene.get('Stage') as StageScene;
    const resume = () => { AudioManager.get().play('ui'); stage.paused = false; this.scene.stop(); this.scene.resume('Stage'); };
    this.button(W / 2, H / 2 - 10, 'CONTINUAR  [P / ESC]', 0x2ee6ff, resume);
    this.button(W / 2, H / 2 + 48, `SOM: ${AudioManager.get().muted ? 'DESLIGADO' : 'LIGADO'}  [M]`, 0xffd84a, (t) => { const m = AudioManager.get().toggleMute(); t.setText(`SOM: ${m ? 'DESLIGADO' : 'LIGADO'}  [M]`); });
    this.button(W / 2, H / 2 + 106, 'REINICIAR A FASE', 0xff3fa4, () => { this.scene.stop(); this.scene.stop('UI'); stage.restartStage(false); });
    this.button(W / 2, H / 2 + 164, 'MENU', 0xff465a, () => { this.scene.stop(); this.scene.stop('UI'); this.scene.stop('Stage'); AudioManager.get().stopMusic(); this.scene.start('Menu'); });
    const kb = this.input.keyboard!;
    kb.on('keydown-P', resume); kb.on('keydown-ESC', resume); kb.on('keydown-ENTER', resume);
    kb.on('keydown-M', () => AudioManager.get().toggleMute());
  }
  private button(x: number, y: number, label: string, color: number, cb: (t: Phaser.GameObjects.Text) => void) {
    const bg = this.add.rectangle(x, y, 400, 46, 0x0b1230, 0.9).setStrokeStyle(2, color).setInteractive({ useHandCursor: true });
    const t = this.add.text(x, y, label, { fontFamily: '"Arial Black", Impact, sans-serif', fontSize: '17px', color: '#ffffff' }).setOrigin(0.5);
    bg.on('pointerover', () => bg.setFillStyle(color, 0.25)); bg.on('pointerout', () => bg.setFillStyle(0x0b1230, 0.9));
    bg.on('pointerdown', () => cb(t));
  }
}
