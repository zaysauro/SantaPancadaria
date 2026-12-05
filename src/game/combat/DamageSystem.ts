import type { AttackDef } from '../config/CharacterStats';
import type { Fighter } from '../entities/Fighter';
import { strikeVolume, volumeHits, type Hittable } from './Hitbox';

export interface HitInfo {
  damage: number;
  knockback: number;
  launch: number;       // upward impulse in the h axis (positive = up)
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
 * Resolves active attack windows against hurt volumes in the (x, depth, height)
 * space of the street. Each target is hit once per attack instance.
 */
export class DamageSystem {
  constructor(private host: CombatHost) {}

  resolve(attacker: Fighter, def: AttackDef, targets: Iterable<Hittable>, hitSet: Set<Hittable>, dmgMul = 1, reachBonus = 0): number {
    const box = reachBonus ? { ...def.box, w: def.box.w + reachBonus } : def.box;
    const vol = strikeVolume(attacker.x, attacker.z, attacker.h, attacker.facing, box);
    let hits = 0;
    for (const t of targets) {
      if ((t as unknown) === attacker || hitSet.has(t) || !t.alive || t.invulnerable) continue;
      if (!volumeHits(vol, t)) continue;
      hitSet.add(t);
      const px = attacker.facing > 0 ? Math.min(vol.x1, t.x + t.bodyW / 2) - 10 : Math.max(vol.x0, t.x - t.bodyW / 2) + 10;
      const point = { x: px, y: t.z - (t.h + Math.min(t.bodyH * 0.7, (vol.hLo + vol.hHi) / 2 - t.h)) };
      const info: HitInfo = {
        damage: Math.round(def.damage * dmgMul), knockback: def.knockback, launch: def.launch, heavy: !!def.heavy,
        dir: attacker.facing, hitstop: def.hitstop ?? (attacker.side === 'player' ? 42 : 55), source: attacker, sfx: def.sfx, point,
      };
      if (!t.takeHit(info)) continue;
      hits++;
      attacker.onHitLanded(def, t);
      this.host.effects.spark(point.x, point.y, attacker.side === 'player' ? attacker.color : 0xffb060, def.heavy ? 1.4 : 1);
      this.host.audio.play('hit');
      if (def.heavy) this.host.effects.shake(0.005, 120);
      if ((def.heavy || !t.alive) && (t as unknown as { side?: string }).side !== undefined) this.host.effects.splat(t.x, t.z, attacker.facing, !t.alive);
      if (info.hitstop > 0) this.host.effects.hitstop(info.hitstop);
      // impact read: target jitters through the freeze, attacker gets a tiny recoil squash
      const tf = t as unknown as { shakeUntil?: number; squash?: number };
      if (tf.shakeUntil !== undefined) tf.shakeUntil = performance.now() + info.hitstop + 70;
      attacker.squash = def.heavy ? 0.08 : 0.04;
    }
    return hits;
  }

  applyDirect(target: Hittable, info: HitInfo) {
    if (!target.alive || target.invulnerable) return false;
    const ok = target.takeHit(info);
    if (ok) { this.host.effects.spark(info.point.x, info.point.y, 0xffb060, 1); this.host.audio.play('hit'); }
    return ok;
  }
}
