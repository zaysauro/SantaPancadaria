import Phaser from 'phaser';
import { GAME_HEIGHT } from '../GameConfig';
import { registerAtlasAnimations } from '../animations/AnimationRegistry';
import { makeFxTextures } from '../fx/FxTextures';

export const ENEMY_ATLASES = ['capanga', 'ligeira', 'brutamontes', 'atirador', 'armado', 'elite', 'domneon', 'ferrugem', 'faisca', 'mcblitz', 'comandante'];
export const THEMES = ['centro', 'industrial', 'metro', 'entretenimento', 'complexo'];

export class PreloadScene extends Phaser.Scene {
  constructor() { super('Preload'); }

  preload() {
    const cx = this.scale.width / 2, cy = GAME_HEIGHT / 2;
    this.add.rectangle(0, 0, this.scale.width, GAME_HEIGHT, 0x090d1c).setOrigin(0);
    this.add.text(cx, cy - 60, 'SANTA PANCADARIA', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '48px', color: '#ff3fa4', stroke: '#2ee6ff', strokeThickness: 2 }).setOrigin(0.5);
    const label = this.add.text(cx, cy + 40, 'CARREGANDO 0%', { fontFamily: 'monospace', fontSize: '18px', color: '#8be9ff' }).setOrigin(0.5);
    this.add.rectangle(cx, cy, 420, 18, 0x101a3a).setStrokeStyle(2, 0x2ee6ff);
    const bar = this.add.rectangle(cx - 208, cy, 2, 12, 0xff3fa4).setOrigin(0, 0.5);
    this.load.on('progress', (v: number) => { bar.width = 416 * v; label.setText(`CARREGANDO ${Math.round(v * 100)}%`); });
    this.load.on('loaderror', (f: Phaser.Loader.File) => console.error('Falha ao carregar', f.key, f.src));

    this.load.setPath('assets');
    this.load.atlas('bruno', 'characters/bruno/bruno.png', 'characters/bruno/bruno.json');
    this.load.atlas('miyuki', 'characters/miyuki/miyuki.png', 'characters/miyuki/miyuki.json');
    for (const e of ENEMY_ATLASES) this.load.atlas(e, `enemies/${e}.png`, `enemies/${e}.json`);
    this.load.atlas('props', 'props/props.png', 'props/props.json');
    this.load.atlas('items', 'items/items.png', 'items/items.json');
    for (const t of THEMES) {
      for (const layer of ['sky', 'mid', 'floor']) this.load.image(`${t}_${layer}`, `stages/${t}/${layer}.png`);
    }
    this.load.image('metro_front', 'stages/metro/front.png');
    this.load.image('portrait_bruno', 'ui/portrait_bruno.png');
    this.load.image('portrait_miyuki', 'ui/portrait_miyuki.png');
  }

  create() {
    makeFxTextures(this);
    // 16-bit reskin: fighters, props and painted layers are pixel art drawn 1:1;
    // nearest filtering keeps their pixels crisp under depth scale and squash.
    const crisp = ['bruno', 'miyuki', 'props', ...ENEMY_ATLASES];
    for (const key of this.textures.getTextureKeys()) {
      if (crisp.includes(key) || /_(sky|far|mid|floor|front)$/.test(key)) this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    registerAtlasAnimations(this, 'bruno', 'bruno');
    registerAtlasAnimations(this, 'miyuki', 'miyuki');
    for (const e of ENEMY_ATLASES) registerAtlasAnimations(this, e, e);
    const params = new URLSearchParams(window.location.search);
    const stage = Number(params.get('stage'));
    if (stage >= 1 && stage <= 5) { this.scene.start('Stage', { stage, hero: params.get('hero') === 'miyuki' ? 'miyuki' : 'bruno', lives: 3, score: 0, continues: 0, startTime: Date.now() }); return; }
    this.scene.start('Menu');
  }
}
