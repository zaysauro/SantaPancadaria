import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './game/GameConfig';
import { BootScene } from './game/scenes/BootScene';
import { PreloadScene } from './game/scenes/PreloadScene';
import { MenuScene } from './game/scenes/MenuScene';
import { StageScene } from './game/scenes/StageScene';
import { UIScene } from './game/scenes/UIScene';
import { GameOverScene } from './game/scenes/GameOverScene';
import { PauseScene } from './game/scenes/PauseScene';
import { StageClearScene } from './game/scenes/StageClearScene';
import { EndingScene } from './game/scenes/EndingScene';

/** Landscape phones are wider than 16:9; widen the logical viewport so the picture fills the screen. */
function logicalWidth() {
  const w = window.innerWidth, h = window.innerHeight;
  if (!w || !h) return GAME_WIDTH;
  return Math.round(Phaser.Math.Clamp(GAME_HEIGHT * (w / h), GAME_WIDTH, 1280));
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: logicalWidth(),
  height: GAME_HEIGHT,
  backgroundColor: '#070b19',
  pixelArt: false,
  antialias: true,
  roundPixels: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: logicalWidth(), height: GAME_HEIGHT },
  input: { activePointers: 4 },
  fps: { target: 60, min: 20, smoothStep: true },
  scene: [BootScene, PreloadScene, MenuScene, StageScene, UIScene, PauseScene, GameOverScene, StageClearScene, EndingScene],
});

let resizeTimer = 0;
window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    const w = logicalWidth();
    if (w !== game.scale.width) { game.scale.resize(w, GAME_HEIGHT); game.events.emit('relayout', w); }
  }, 150);
});

(window as unknown as { santaGame: Phaser.Game }).santaGame = game;
