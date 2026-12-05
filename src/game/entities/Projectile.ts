import Phaser from 'phaser';
import { DEPTH, GRAVITY } from '../GameConfig';
import type { StageScene } from '../scenes/StageScene';
import type { Side } from './Fighter';
import type { Hittable } from '../combat/Hitbox';
import type { WeaponKind } from '../config/Weapons';

export interface ProjectileSpec {
  x: number; z: number; h: number; vx: number; vh: number; texture: string; frame?: string; side: Side; damage: number;
  gravity: boolean; lifetime: number; scale: number; pierce: boolean; flipX: boolean; tint: number;
  knockback: number; launch: number; heavy: boolean; spin: number; groundHug?: boolean; dropWeapon?: WeaponKind; shatter?: boolean; vz?: number;
}

interface P { s: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image; spec: ProjectileSpec; x: number; z: number; h: number; vx: number; vz: number; vh: number; born: number; hits: Set<Hittable> }

/** Thrown bottles, weapons, energy balls, crescents and ground shockwaves in (x, z, h) space. */
export class ProjectileManager {
  private list: P[] = [];
  constructor(private scene: StageScene) {}

  spawn(spec: ProjectileSpec) {
    const s = this.scene.add.image(spec.x, spec.z - spec.h, spec.texture, spec.frame).setScale(spec.scale).setFlipX(spec.flipX).setTint(spec.tint);
    if ((spec.texture === 'items' && spec.frame?.startsWith('ball')) || spec.texture.startsWith('fx_')) s.setBlendMode(Phaser.BlendModes.ADD);
    const shadow = this.scene.add.image(spec.x, spec.z, 'items', 'shadow').setScale(0.5, 0.5).setAlpha(0.35);
    const p: P = { s, shadow, spec, x: spec.x, z: spec.z, h: spec.h, vx: spec.vx, vz: spec.vz ?? 0, vh: spec.vh, born: this.scene.time.now, hits: new Set() };
    this.list.push(p);
    return p;
  }

  update(dt: number) {
    const now = this.scene.time.now;
    const player = this.scene.player;
    for (const p of [...this.list]) {
      const spec = p.spec;
      p.x += p.vx * dt; p.z += p.vz * dt;
      if (spec.gravity) { p.vh -= GRAVITY * dt; p.h += p.vh * dt; }
      if (spec.spin) p.s.angle += spec.spin;
      else if (spec.gravity) p.s.setRotation(Math.atan2(-p.vh, p.vx) * 0.5);
      const a = this.scene.arena;
      const offWorld = p.x < a.xMin - 120 || p.x > a.xMax + 120;
      const landed = spec.gravity && p.h <= 0;
      if (now - p.born > spec.lifetime || offWorld || landed) { this.kill(p, landed); continue; }
      const targets: Hittable[] = spec.side === 'player' ? this.scene.hostiles() : [player];
      for (const t of targets) {
        if (!t.alive || p.hits.has(t) || t.invulnerable) continue;
        if (Math.abs(t.z - p.z) > 30) continue;
        if (Math.abs(t.x - p.x) > t.bodyW / 2 + 14) continue;
        if (p.h > t.h + t.bodyH + 10 || p.h + 12 < t.h) continue;
        const ok = this.scene.damage.applyDirect(t, { damage: spec.damage, knockback: spec.knockback, launch: spec.launch, heavy: spec.heavy, dir: Math.sign(p.vx) || 1, hitstop: 0, source: null, sfx: 'hit', point: { x: p.x, y: p.z - p.h } });
        p.hits.add(t);
        if (ok && spec.side === 'player') { player.score += 5; player.addEnergy(2); }
        if (!spec.pierce) { this.kill(p, false); break; }
      }
      if (!this.list.includes(p)) continue;
      p.s.setPosition(p.x, p.z - p.h).setDepth(p.z + 0.7);
      p.shadow.setPosition(p.x, p.z + 2).setDepth(p.z - 0.8).setAlpha(Phaser.Math.Clamp(0.4 - p.h / 600, 0.05, 0.4));
    }
  }

  private kill(p: P, landed: boolean) {
    this.list = this.list.filter(q => q !== p);
    const spec = p.spec;
    if (spec.dropWeapon && landed) this.scene.weapons.drop(spec.dropWeapon, p.x, p.z, false);
    else if (spec.shatter || (!spec.gravity && !spec.groundHug)) this.scene.effects.spark(p.x, p.z - Math.max(0, p.h), 0xffffff, 0.7);
    if (spec.shatter) { this.scene.effects.shards(p.x, p.z - Math.max(0, p.h)); this.scene.audio.play('break'); }
    p.s.destroy(); p.shadow.destroy();
  }

  clear() { for (const p of this.list) { p.s.destroy(); p.shadow.destroy(); } this.list = []; }
  get count() { return this.list.length; }
}
