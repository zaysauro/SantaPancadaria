import Phaser from 'phaser';
import type { AttackDef } from '../config/CharacterStats';
import type { Fighter } from '../entities/Fighter';
import { worldHitbox, bodyRect } from './Hitbox';

export interface HitInfo {
  damage: number;
  knockback: number;
  launch: number;
  heavy: boolean;
  dir: number;          // +1 pushes target to the right
  hitstop: number;
  source: Fighter | null;
  sfx: string;
  point: { x: number; y: number };
}

export interface CombatHost {
  effects: import('../fx/Effects').Effects;
  audio: import('../audio/AudioManager').AudioManager;
}

/**
 * Resolves active attack windows against hurtboxes. Each target can only be hit
 * once per attack instance (tracked by the caller's `hitSet`).
 */
export class DamageSystem {
  constructor(private host: CombatHost) {}

  resolve(attacker: Fighter, def: AttackDef, targets: Iterable<Fighter>, hitSet: Set<Fighter>, dmgMul = 1): number {
    const rect = worldHitbox(attacker.feetX, attacker.feetY, attacker.facing, def.box);
    let hits = 0;
    for (const t of targets) {
      if (t === attacker || hitSet.has(t) || !t.alive || t.invulnerable) continue;
      const br = bodyRect(t.body);
      if (!Phaser.Geom.Intersects.RectangleToRectangle(rect, br)) continue;
      hitSet.add(t);
      const inter = Phaser.Geom.Rectangle.Intersection(rect, br);
      const point = { x: inter.centerX, y: inter.centerY };
      const info: HitInfo = {
        damage: Math.round(def.damage * dmgMul), knockback: def.knockback, launch: def.launch, heavy: !!def.heavy,
        dir: attacker.facing, hitstop: def.hitstop ?? 0, source: attacker, sfx: def.sfx, point,
      };
      const landed = t.takeHit(info);
      if (!landed) continue;
      hits++;
      attacker.onHitLanded(def, t);
      this.host.effects.spark(point.x, point.y, attacker.side === 'player' ? attacker.color : 0xffb060, def.heavy ? 1.4 : 1);
      this.host.audio.play('hit');
      if (def.heavy) { this.host.effects.shake(0.006, 140); }
      if (info.hitstop > 0) this.host.effects.hitstop(info.hitstop);
    }
    return hits;
  }

  /** Direct hit from a projectile or environmental source. */
  applyDirect(target: Fighter, info: HitInfo) {
    if (!target.alive || target.invulnerable) return false;
    const ok = target.takeHit(info);
    if (ok) { this.host.effects.spark(info.point.x, info.point.y, 0xffb060, 1); this.host.audio.play('hit'); }
    return ok;
  }
}
