import Phaser from 'phaser';
import { Fighter } from './Fighter';
import { ENEMIES, type EnemyKind, type EnemyStats } from '../config/EnemyConfig';
import type { AttackDef } from '../config/CharacterStats';
import type { HitInfo } from '../combat/DamageSystem';
import type { StageScene } from '../scenes/StageScene';
import { DEPTH_SPEED_RATIO } from '../GameConfig';
import { WEAPONS } from '../config/Weapons';

type EState = 'approach' | 'circle' | 'retreat' | 'attack' | 'throw' | 'hurt' | 'knockdown' | 'lying' | 'getup' | 'dead' | 'wait' | 'held';

/**
 * Street enemies. Depth-aware AI: align with the player's lane, close in,
 * attack when the arena director grants an attack slot, otherwise circle,
 * flank to the other side or hang back. Ranged variants keep their distance.
 */
export class Enemy extends Fighter {
  readonly side = 'enemy' as const;
  readonly stats: EnemyStats;
  declare state: EState;
  private attackDef: AttackDef | null = null;
  private attackStart = 0;
  private hitSet = new Set<import('../combat/Hitbox').Hittable>();
  private nextAttackAt = 0;
  private nextThrowAt = 0;
  private nextDecisionAt = 0;
  private thrown = false;
  private hitsTaken = 0;
  private dying = false;
  private circleDir = Math.random() < 0.5 ? -1 : 1;
  private targetZOffset = 0;
  private preferredSide = 0;
  private waitUntil = 0;
  hasSlot = false;
  private weaponSprite: Phaser.GameObjects.Image | null = null;
  hasWeapon: boolean;
  private healthBar: Phaser.GameObjects.Graphics | null = null;

  constructor(scene: StageScene, x: number, z: number, kind: EnemyKind) {
    const st = ENEMIES[kind];
    super(scene, x, z, st.atlas, st.atlas, st.atlas, st.scale, st.body.w, st.body.h, st.hp);
    this.stats = st;
    this.color = 0xffb060;
    this.weight = st.weight;
    this.facing = -1;
    this.hasWeapon = !!st.weapon;
    if (st.weapon) this.weaponSprite = scene.add.image(x, z, 'items', WEAPONS[st.weapon].frame).setOrigin(0.15, 0.5);
    if (st.miniBoss) this.healthBar = scene.add.graphics();
    this.setState('approach');
    this.play('walk');
    this.nextThrowAt = scene.time.now + 900;
    this.nextDecisionAt = scene.time.now + 300;
    this.preferredSide = Math.random() < 0.5 ? -1 : 1;
  }

  get target() { return this.scene.player; }

  /** Thugs can be grabbed when idle-ish or staggered; armoured and mini-bosses cannot. */
  get grabbable() {
    return this.alive && this.grounded && !this.stats.armor && !this.stats.miniBoss && ['approach', 'circle', 'wait', 'hurt', 'retreat'].includes(this.state);
  }
  private holder: Fighter | null = null;
  private thrower: Fighter | null = null;
  private tossHits = new Set<Enemy>();

  setHeld(by: Fighter) {
    this.attackDef = null; this.releaseSlot();
    this.holder = by; this.setState('held'); this.vx = 0; this.vz = 0;
    this.face(-by.facing);
    this.play('held', false, 'hit', 'idle');
  }
  releaseHeld(pushDir: number) {
    if (this.state !== 'held') return;
    this.holder = null;
    this.setState('wait'); this.waitUntil = this.now + 300;
    if (pushDir) this.vx = pushDir * 220;
  }
  /** Thrown by the player: flies as a projectile and bowls over other thugs. */
  thrownBy(by: Fighter, dir: number) {
    this.holder = null; this.thrower = by; this.tossHits.clear();
    this.setState('held');
    this.takeHit({ damage: 14, knockback: 520, launch: 380, heavy: true, dir, hitstop: 0, source: by, sfx: 'heavy', point: { x: this.x, y: this.z - 60 } });
    this.scene.audio.play('heavy');
  }

  takeHit(info: HitInfo): boolean {
    if (!this.alive || this.state === 'dead') return false;
    this.hp -= info.damage;
    this.hitsTaken++;
    this.scene.events.emit('enemy-hit', this);
    this.face(-info.dir);
    if (this.state === 'held' && !info.heavy && this.hp > 0) {
      this.flash(0xffffff, 1); this.squash = 0.12; this.shakeUntil = performance.now() + 90;
      this.play('hit2', false, 'hit');
      return true;
    }
    const heavyEnough = info.heavy || this.hp <= 0 || (!this.stats.armor && this.hitsTaken % 4 === 0);
    if (this.hp <= 0) {
      this.attackDef = null; this.releaseSlot();
      this.alive = false; this.setState('dead'); this.dying = false;
      this.vx = info.dir * Math.max(240, info.knockback) / this.weight; this.vh = Math.max(300, info.launch); this.vz = 0;
      this.play('knockdown', false, 'hit', 'crouch');
      this.scene.audio.play('enemy_down');
      if (this.hasWeapon && this.stats.weapon) { this.scene.weapons.drop(this.stats.weapon, this.x, this.z); this.hasWeapon = false; this.weaponSprite?.setVisible(false); }
      this.scene.onEnemyKilled(this);
      return true;
    }
    if (heavyEnough) {
      this.attackDef = null; this.releaseSlot();
      this.setState('knockdown');
      this.vx = info.dir * info.knockback / this.weight; this.vh = Math.max(220, info.launch); this.vz = 0;
      this.play('knockdown', false, 'hit', 'crouch');
    } else if (this.stats.armor) {
      this.vx = info.dir * info.knockback * 0.15;
      if (this.state !== 'attack') { this.setState('hurt'); this.hitstunUntil = this.now + 120; this.play('hit', false, 'crouch'); }
    } else {
      this.attackDef = null; this.releaseSlot();
      this.setState('hurt');
      this.hitstunUntil = this.now + 300;
      this.vx = info.dir * info.knockback / this.weight; this.vz = 0;
      this.play(Math.random() < 0.5 ? 'hit' : 'hit2', false, 'hit', 'crouch');
    }
    this.flash(0xffffff, 1);
    this.squash = info.heavy ? -0.1 : 0.1;
    return true;
  }

  private releaseSlot() { if (this.hasSlot) { this.scene.director.releaseSlot(this); this.hasSlot = false; } }

  private startAttack(def: AttackDef) {
    this.attackDef = def; this.attackStart = this.now; this.hitSet.clear();
    this.setState('attack');
    this.playTimed(def.anim, def.frames, def.duration, 'punch');
    this.vx = this.facing * def.lunge; this.vz = 0;
    this.nextAttackAt = this.now + def.duration + this.stats.attackCooldown;
  }

  private startThrow() {
    this.setState('throw'); this.thrown = false; this.attackStart = this.now;
    this.playTimed('throw', undefined, 520, 'punch');
    this.vx = 0; this.vz = 0;
    this.nextThrowAt = this.now + this.stats.ranged!.interval + Phaser.Math.Between(-200, 300);
  }

  protected onLand(_hard: boolean) {
    this.thrower = null;
    if (this.state === 'knockdown') { this.squash = 0.2; this.scene.effects.shake(0.003, 80); this.setState('lying'); this.vx = 0; this.play('lying', false, 'knockdown', 'crouch'); this.scene.effects.dust(this.x, this.z, -this.facing, 1); }
    if (this.state === 'dead' && !this.dying) {
      this.dying = true; this.vx = 0;
      this.play('lying', false, 'knockdown', 'crouch');
      this.scene.effects.dust(this.x, this.z, -this.facing, 1);
      this.scene.tweens.add({ targets: [this.sprite, this.shadow], alpha: 0, delay: 600, duration: 500, onComplete: () => this.destroy() });
      this.scene.time.delayedCall(1100, () => this.scene.removeEnemy(this));
    }
  }

  update(time: number, delta: number) {
    const dt = delta / 1000;
    const p = this.target;
    const dx = p.x - this.x, dist = Math.abs(dx), dz = p.z - this.z;
    const st = this.stats;
    const drag = this.grounded ? 900 : 200;

    switch (this.state) {
      case 'dead': break;
      case 'knockdown': break;
      case 'held': this.vx = 0; this.vz = 0; break;
      case 'lying': if (this.stateTime > 650) { this.setState('getup'); this.playTimed('getup', undefined, 420, 'crouch'); this.invulnerableUntil = time + 600; } break;
      case 'getup': if (this.stateTime > 420) { this.setState('wait'); this.waitUntil = time + 200; } break;
      case 'hurt': if (time >= this.hitstunUntil) this.setState('wait'); break;
      case 'attack': {
        const def = this.attackDef!;
        const t = time - this.attackStart;
        if (t >= def.activeFrom && t <= def.activeTo) this.scene.damage.resolve(this, def, [p], this.hitSet, 1, this.hasWeapon && st.weapon ? WEAPONS[st.weapon].reach * 0.5 : 0);
        if (t > def.activeFrom + 40) this.vx *= 0.9;
        if (t >= def.duration) { this.releaseSlot(); this.setState('wait'); this.waitUntil = time + 250 + Math.random() * 300; }
        break;
      }
      case 'throw': {
        const t = time - this.attackStart;
        if (t > 260 && !this.thrown) {
          this.thrown = true;
          const r = st.ranged!;
          const dir = Math.sign(dx || 1);
          this.scene.projectiles.spawn({ x: this.x + this.facing * 20, z: this.z, h: 80, vx: dir * r.speed, vz: dz * 0.9, vh: Math.max(40, dist * 0.55 - 60), texture: 'items', frame: 'bottle', side: 'enemy', damage: r.damage, gravity: true, lifetime: 2600, scale: 1.1, pierce: false, flipX: dir < 0, tint: 0xffffff, knockback: 180, launch: 0, heavy: false, spin: 9, shatter: true });
          this.scene.audio.play('throw');
        }
        if (t >= 520) { this.setState('wait'); this.waitUntil = time + 200; }
        break;
      }
      default: {
        if (!p.alive) { this.vx = 0; this.vz = 0; this.play('idle', true); break; }
        this.face(Math.sign(dx) || this.facing);
        if (st.ranged) this.updateRanged(time, dx, dist, dz);
        else this.updateMelee(time, dx, dist, dz);
      }
    }
    if (this.thrower && !this.grounded) this.bowl();
    if (this.state !== 'held') this.separate();
    if (this.state === 'held' && this.holder) { this.syncSprite(dt); return; }
    this.integrate(dt, (this.state === 'approach' || this.state === 'circle' || this.state === 'retreat') ? 0 : drag);
    this.syncSprite(dt);
    if (this.weaponSprite) {
      const swinging = this.state === 'attack';
      const t = swinging ? Phaser.Math.Clamp((time - this.attackStart) / (this.attackDef?.duration ?? 1), 0, 1) : 0;
      const angle = swinging ? Phaser.Math.Linear(-110, 30, t) : -70;
      this.weaponSprite.setPosition(this.x + this.facing * 16, this.z - this.h - 62).setAngle(this.facing * angle).setFlipX(this.facing < 0).setDepth(this.z + 0.1).setVisible(this.hasWeapon && this.alive);
    }
    if (this.healthBar) {
      const g = this.healthBar; g.clear();
      if (this.alive) { g.fillStyle(0x070b19, 0.7).fillRect(this.x - 30, this.z - this.h - 150, 60, 7); g.fillStyle(0xff5a3c, 1).fillRect(this.x - 29, this.z - this.h - 149, 58 * Math.max(0, this.hp / this.maxHp), 5); g.setDepth(this.z + 0.2); }
    }
  }

  /** A thrown body knocks down the thugs it flies into. */
  private bowl() {
    for (const o of this.scene.enemies) {
      if (o === this || !o.alive || this.tossHits.has(o) || o.state === 'held') continue;
      if (Math.abs(o.x - this.x) < 44 && Math.abs(o.z - this.z) < 22 && this.h < 110) {
        this.tossHits.add(o);
        this.scene.damage.applyDirect(o, { damage: 14, knockback: 380, launch: 280, heavy: true, dir: Math.sign(this.vx) || 1, hitstop: 0, source: this.thrower, sfx: 'heavy', point: { x: o.x, y: o.z - 60 } });
        this.scene.effects.hitstop(60);
      }
    }
  }

  /** Keep enemies from stacking on the same spot. */
  private separate() {
    for (const o of this.scene.enemies) {
      if (o === this || !o.alive) continue;
      const ddx = this.x - o.x, ddz = this.z - o.z;
      if (Math.abs(ddx) < 36 && Math.abs(ddz) < 14) { this.x += Math.sign(ddx || (Math.random() - 0.5)) * 0.8; this.z += Math.sign(ddz || (Math.random() - 0.5)) * 0.6; }
    }
  }

  private moveToward(tx: number, tz: number, speed: number, dt = 1) {
    void dt;
    const ddx = tx - this.x, ddz = tz - this.z;
    const d = Math.hypot(ddx, ddz);
    if (d < 4) { this.vx = 0; this.vz = 0; return true; }
    this.vx = (ddx / d) * speed; this.vz = (ddz / d) * speed * DEPTH_SPEED_RATIO;
    return false;
  }

  private updateMelee(time: number, dx: number, dist: number, dz: number) {
    const st = this.stats, p = this.target;
    const aligned = Math.abs(dz) < 18;
    const inRange = dist <= st.attackRange + (this.hasWeapon ? 20 : 0) && aligned;
    if (this.state === 'wait') { this.vx = 0; this.vz = 0; this.play('idle', true); if (time >= this.waitUntil) this.setState('approach'); return; }
    if (inRange && this.hasSlot) {
      this.vx = 0; this.vz = 0;
      if (time >= this.nextAttackAt && p.state !== 'lying' && p.state !== 'getup') {
        const def = st.attack2 && Math.random() < 0.4 ? st.attack2 : st.attack;
        this.startAttack(def); return;
      }
      this.play('idle', true); return;
    }
    if (time >= this.nextDecisionAt) {
      this.nextDecisionAt = time + 450 + Math.random() * 400;
      if (!this.hasSlot && dist < 260 && Math.random() < st.aggression) this.hasSlot = this.scene.director.requestSlot(this);
      if (!this.hasSlot && Math.random() < 0.25) this.circleDir *= -1;
      if (!this.hasSlot && Math.random() < 0.2) this.preferredSide *= -1;
      this.targetZOffset = Phaser.Math.Between(-30, 30);
    }
    if (this.hasSlot) {
      // close in on the player's lane from the current side
      const side = Math.sign(this.x - p.x) || this.preferredSide;
      const goalX = p.x + side * (st.attackRange - 14);
      const far = dist > 220;
      this.setState('approach');
      this.moveToward(goalX, p.z, far ? st.runSpeed : st.speed);
      this.play(far ? 'run' : 'walk', true, 'walk');
    } else {
      // hold a position around the player: other side (flank) or same side at distance
      const side = this.preferredSide;
      const goalX = p.x + side * 150;
      const goalZ = Phaser.Math.Clamp(p.z + this.targetZOffset + this.circleDir * 26, this.scene.arena.zMin, this.scene.arena.zMax);
      this.setState('circle');
      const arrived = this.moveToward(goalX, goalZ, st.speed * 0.9);
      this.play(arrived ? 'idle' : 'walk', true);
    }
  }

  private updateRanged(time: number, dx: number, dist: number, dz: number) {
    const st = this.stats, r = st.ranged!, p = this.target;
    if (this.state === 'wait') { this.vx = 0; this.vz = 0; this.play('idle', true); if (time >= this.waitUntil) this.setState('approach'); return; }
    if (dist <= st.attackRange && Math.abs(dz) < 18 && time >= this.nextAttackAt) { this.startAttack(st.attack); return; }
    const dir = Math.sign(dx) || 1;
    let goalX = this.x;
    if (dist < r.minDist) goalX = p.x - dir * (r.minDist + 40);
    else if (dist > r.maxDist) goalX = p.x - dir * (r.maxDist - 40);
    const goalZ = Phaser.Math.Clamp(p.z + Math.sign(this.z - p.z || 1) * 40, this.scene.arena.zMin, this.scene.arena.zMax);
    if (goalX !== this.x) {
      this.setState(dist < r.minDist ? 'retreat' : 'approach');
      this.moveToward(goalX, goalZ, st.speed);
      this.face(dir);
      this.play('walk', true);
    } else {
      this.vx = 0; this.vz = 0;
      if (time >= this.nextThrowAt && Math.abs(dz) < 140) { this.startThrow(); return; }
      this.setState('wait'); this.waitUntil = time + 100; this.play('idle', true);
    }
  }

  destroy() { this.weaponSprite?.destroy(); this.healthBar?.destroy(); super.destroy(); }
}
