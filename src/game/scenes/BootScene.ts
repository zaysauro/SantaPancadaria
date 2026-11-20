import Phaser from 'phaser';
import { AudioManager } from '../audio/AudioManager';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  create() {
    this.input.addPointer(3);
    // unlock audio on the first real gesture anywhere
    const unlock = () => AudioManager.get().unlock();
    this.input.on('pointerdown', unlock);
    this.input.keyboard?.on('keydown', unlock);
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    window.addEventListener('touchend', unlock, { passive: true });
    this.scene.start('Preload');
  }
}
