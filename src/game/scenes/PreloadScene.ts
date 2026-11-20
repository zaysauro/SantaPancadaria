import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../GameConfig';
import { registerAtlasAnimations } from '../animations/AnimationRegistry';

export class PreloadScene extends Phaser.Scene {
  constructor() { super('Preload'); }

  preload() {
    const cx = GAME_WIDTH / 2, cy = GAME_HEIGHT / 2;
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x090d1c).setOrigin(0);
    this.add.text(cx, cy - 60, 'SANTA PANCADARIA', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '48px', color: '#ff3fa4', stroke: '#2ee6ff', strokeThickness: 2 }).setOrigin(0.5);
    const label = this.add.text(cx, cy + 40, 'CARREGANDO 0%', { fontFamily: 'monospace', fontSize: '18px', color: '#8be9ff' }).setOrigin(0.5);
    const barBg = this.add.rectangle(cx, cy, 420, 18, 0x101a3a).setStrokeStyle(2, 0x2ee6ff);
    const bar = this.add.rectangle(cx - 208, cy, 2, 12, 0xff3fa4).setOrigin(0, 0.5);
    void barBg;
    this.load.on('progress', (v: number) => { bar.width = 416 * v; label.setText(`CARREGANDO ${Math.round(v * 100)}%`); });
    this.load.on('loaderror', (f: Phaser.Loader.File) => console.error('Falha ao carregar', f.key, f.src));

    this.load.setPath('assets');
    this.load.atlas('bruno', 'characters/bruno/bruno.png', 'characters/bruno/bruno.json');
    this.load.atlas('miyuki', 'characters/miyuki/miyuki.png', 'characters/miyuki/miyuki.json');
    for (const e of ['capanga', 'ligeira', 'brutamontes', 'atirador', 'domneon']) this.load.atlas(e, `enemies/${e}.png`, `enemies/${e}.json`);
    this.load.atlas('props', 'props/props.png', 'props/props.json');
    this.load.atlas('items', 'items/items.png', 'items/items.json');
    this.load.image('sky', 'backgrounds/sky.png');
    this.load.image('far', 'backgrounds/far.png');
    this.load.image('mid', 'backgrounds/mid.png');
    for (const t of ['ground', 'fill', 'plat_mid', 'plat_left', 'plat_right', 'ledge', 'brick']) this.load.image(t, `tiles/${t}.png`);
    this.load.image('portrait_bruno', 'ui/portrait_bruno.png');
    this.load.image('portrait_miyuki', 'ui/portrait_miyuki.png');
  }

  create() {
    registerAtlasAnimations(this, 'bruno', 'bruno');
    registerAtlasAnimations(this, 'miyuki', 'miyuki');
    for (const e of ['capanga', 'ligeira', 'brutamontes', 'atirador', 'domneon']) registerAtlasAnimations(this, e, e);
    this.scene.start('Menu');
  }
}
