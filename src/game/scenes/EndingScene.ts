import Phaser from 'phaser';
import { AudioManager } from '../audio/AudioManager';
import type { RunData } from './StageScene';

/** Ending after the fifth boss: credits roll and final score. */
export class EndingScene extends Phaser.Scene {
  constructor() { super('Ending'); }
  create(d: { run: RunData }) {
    const W = this.scale.width, H = this.scale.height;
    this.add.image(0, 0, 'centro_sky').setOrigin(0).setDisplaySize(W, H);
    const mid = this.add.tileSprite(0, 0, W, 540, 'entretenimento_mid').setOrigin(0);
    this.add.tileSprite(0, 340, W, 220, 'entretenimento_floor').setOrigin(0);
    this.add.rectangle(0, 0, W, H, 0x05070f, 0.55).setOrigin(0);
    this.cameras.main.fadeIn(800, 0, 0, 0);
    this.add.sprite(W / 2 - 110, 470, 'bruno', 'bruno/idle/0').setScale(0.9).play('bruno-victory');
    this.add.sprite(W / 2 + 110, 470, 'miyuki', 'miyuki/idle/0').setScale(0.9).setFlipX(true).play('miyuki-victory');
    const lines = ['A CIDADE ESTÁ LIVRE', '', 'O Complexo do Caos caiu. Dom Neon, Ferrugem, Faísca, MC Blitz e o Comandante', 'não mandam mais em bairro nenhum.', '', 'Bruno e Miyuki voltam para casa a pé, pela avenida iluminada,', 'parando só para um pastel.', '', `PONTUAÇÃO FINAL: ${d.run.score}`, `CONTINUES: ${d.run.continues}`, '', 'SANTA PANCADARIA', 'Phaser 3 · TypeScript · arte procedural e sprites autorais', '', 'OBRIGADO POR JOGAR!', '', 'ENTER / toque: voltar ao menu'];
    const txt = this.add.text(W / 2, H + 20, lines.join('\n'), { fontFamily: '"Arial Black", Impact, sans-serif', fontSize: '20px', color: '#ffffff', stroke: '#140a2a', strokeThickness: 5, align: 'center', lineSpacing: 6 }).setOrigin(0.5, 0);
    this.tweens.add({ targets: txt, y: 40, duration: 9000, ease: 'Linear' });
    this.add.particles(0, 0, 'items', { frame: ['spark_0', 'spark_1'], x: { min: 0, max: W }, y: -10, lifespan: 3200, speedY: { min: 50, max: 140 }, scale: { start: 0.5, end: 0 }, tint: [0xffd84a, 0xff3fa4, 0x2ee6ff], quantity: 1, frequency: 80, blendMode: Phaser.BlendModes.ADD });
    const back = () => this.scene.start('Menu');
    this.input.keyboard!.on('keydown-ENTER', back);
    this.input.on('pointerdown', back);
    this.events.on('update', () => { mid.tilePositionX += 0.4; });
    AudioManager.get().playMusic('victory');
    AudioManager.get().play('victory');
  }
}
