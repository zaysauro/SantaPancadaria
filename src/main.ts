import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, GRAVITY } from './game/GameConfig';
import { BootScene } from './game/scenes/BootScene';
import { PreloadScene } from './game/scenes/PreloadScene';
import { MenuScene } from './game/scenes/MenuScene';
import { CityScene } from './game/scenes/CityScene';
import { UIScene } from './game/scenes/UIScene';
import { GameOverScene } from './game/scenes/GameOverScene';
import { VictoryScene } from './game/scenes/VictoryScene';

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
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: GRAVITY }, debug: false, tileBias: 24, fixedStep: false } },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: logicalWidth(), height: GAME_HEIGHT },
  input: { activePointers: 4 },
  fps: { target: 60, min: 20, smoothStep: true },
  scene: [BootScene, PreloadScene, MenuScene, CityScene, UIScene, GameOverScene, VictoryScene],
});

let resizeTimer = 0;
window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    const w = logicalWidth();
    if (w !== game.scale.width) { game.scale.resize(w, GAME_HEIGHT); game.events.emit('relayout', w); }
  }, 150);
});

// expose for automated tests
(window as unknown as { santaGame: Phaser.Game }).santaGame = game;
