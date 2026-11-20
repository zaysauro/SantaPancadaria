/** Global tuning constants for Santa Pancadaria. */
export const GAME_WIDTH = 960;
export const GAME_HEIGHT = 540;
export const GRAVITY = 1700;
/** Atlas frames were exported with a standing height of 180px; in-game heroes are ~122px tall. */
export const CHAR_SCALE = 0.68;
export const GROUND_Y = 480; // top of the sidewalk in world coordinates

export const DEPTH = {
  sky: -40, far: -30, mid: -20, wall: -15, decor: -10, ground: 0, platform: 5,
  pickup: 12, enemy: 20, player: 25, projectile: 28, fx: 30, foreground: 40, rain: 45,
} as const;

export const COLORS = {
  bruno: 0x2ee6ff, miyuki: 0xff3fa4, gold: 0xffd84a, red: 0xff465a, dark: 0x0b1230, white: 0xffffff,
} as const;

export type HeroId = 'bruno' | 'miyuki';
