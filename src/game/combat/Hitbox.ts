import type { HitboxDef } from '../config/CharacterStats';

/** Anything that can be struck: fighters, destructible props. */
export interface Hittable {
  x: number; z: number; h: number;
  bodyW: number; bodyH: number;
  alive: boolean;
  readonly invulnerable: boolean;
  takeHit(info: import('./DamageSystem').HitInfo): boolean;
}

export interface StrikeVolume { x0: number; x1: number; hLo: number; hHi: number; z: number; dz: number }

/** Converts a facing-relative hitbox definition (dx forward, dy up from the feet, w, h) to a world strike volume. */
export function strikeVolume(ax: number, az: number, ah: number, facing: number, box: HitboxDef): StrikeVolume {
  const x0 = facing > 0 ? ax + box.dx : ax - box.dx - box.w;
  const top = -box.dy;              // dy is negative (screen-up) → height above the feet
  return { x0, x1: x0 + box.w, hLo: ah + top - box.h, hHi: ah + top, z: az, dz: box.depth ?? 26 };
}

export function volumeHits(v: StrikeVolume, t: Hittable, slack = 10): boolean {
  if (Math.abs(t.z - v.z) > v.dz) return false;
  if (t.x + t.bodyW / 2 < v.x0 || t.x - t.bodyW / 2 > v.x1) return false;
  const tLo = t.h, tHi = t.h + t.bodyH;
  return !(v.hHi < tLo - slack || v.hLo > tHi + slack);
}
