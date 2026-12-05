/** Global tuning constants for Santa Pancadaria (beat 'em up edition). */
export const GAME_WIDTH = 960;
export const GAME_HEIGHT = 540;
/** Gravity for jump height (pixels/s²) in the vertical "h" axis. */
export const GRAVITY = 1500;
/** Remastered 2D sprites are pre-resampled to their on-screen size (tools/remaster_2d.py): drawn 1:1. */
export const CHAR_SCALE = 1;
/** Walkable floor band (screen y of the feet). Facades stand on FLOOR_TOP. */
export const FLOOR_TOP = 340;
export const FLOOR_BOTTOM = 520;
/** Depth tolerance for a hit to connect (classic lane slack). */
export const LANE_TOLERANCE = 26;
/** Vertical (depth) movement is slower than horizontal, as in the classics. */
export const DEPTH_SPEED_RATIO = 0.62;

export const DEPTH = {
  sky: -40, far: -30, mid: -20, wallDecor: -15, floor: -10, floorDecor: -5,
  // entities use their z (340..520) as depth so they sort by depth
  fx: 600, front: 700, rain: 750,
} as const;

export const COLORS = {
  bruno: 0x2ee6ff, miyuki: 0xff3fa4, gold: 0xffd84a, red: 0xff465a, dark: 0x0b1230, white: 0xffffff,
} as const;

export type HeroId = 'bruno' | 'miyuki';
