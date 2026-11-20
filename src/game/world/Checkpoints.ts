import Phaser from 'phaser';
import { DEPTH } from '../GameConfig';
import type { CityScene } from '../scenes/CityScene';

/** Checkpoint flags: reached once, restore the player here after a death. */
export class Checkpoints {
  private flags: Phaser.GameObjects.Image[] = [];
  reached = -1;

  constructor(private scene: CityScene, private xs: number[], groundY: number, startIndex: number) {
    xs.forEach((x, i) => {
      const f = scene.add.image(x, groundY + 2, 'props', i <= startIndex ? 'flag_on' : 'flag_off').setOrigin(0.5, 1).setDepth(DEPTH.decor + 1);
      this.flags.push(f);
    });
    this.reached = startIndex;
  }

  update(playerX: number) {
    for (let i = this.reached + 1; i < this.xs.length; i++) {
      if (playerX >= this.xs[i]) {
        this.reached = i;
        this.flags[i].setTexture('props', 'flag_on');
        this.scene.tweens.add({ targets: this.flags[i], scaleX: 1.15, scaleY: 1.15, duration: 160, yoyo: true });
        this.scene.effects.burst(this.xs[i], this.flags[i].y - 100, 0x2ee6ff, 14, 200);
        this.scene.audio.play('checkpoint');
        this.scene.onCheckpoint(i);
      }
    }
  }

  spawnX(index: number) { return index < 0 ? 120 : this.xs[index] + 40; }
}
