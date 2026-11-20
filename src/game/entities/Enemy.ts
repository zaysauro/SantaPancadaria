import Phaser from 'phaser';
import { Fighter } from './Fighter';
import { ENEMIES, type EnemyKind, type EnemyStats } from '../config/EnemyConfig';
import type { AttackDef } from '../config/CharacterStats';
import type { HitInfo } from '../combat/DamageSystem';
import type { CityScene } from '../scenes/CityScene';
import { DEPTH } from '../GameConfig';

type EState = 'idle' | 'patrol' | 'chase' | 'retreat' | 'attack' | 'throw' | 'hurt' | 'knockdown' | 'lying' | 'getup' | 'dead';

/**
 * Street enemies with a small state machine: patrol → chase → attack, plus
 * hurt / knockdown / getup reactions. The ranged variant keeps its distance and
 * throws bottles. Behaviour parameters come from EnemyConfig.
 */
export class Enemy extends Fighter {
  readonly side = 'enemy' as const;
  readonly stats: EnemyStats;
  declare state: EState;
  private attackDef: AttackDef | null = null;
  private attackStart = 0;
  private hitSet = new Set<Fighter>();
  private nextAttackAt = 0;
  private nextThrowAt = 0;
  private thrown = false;
  private aggro = false;
  private patrolDir = 1;
  private idleUntil = 0;
  private hitsTaken = 0;
  private dying = false;

  constructor(scene: CityScene, x: number, y: number, kind: EnemyKind, private patrolMin: number, private patrolMax: number) {
    const st = ENEMIES[kind];
    super(scene, x, y, st.atlas, st.prefix, st.prefix, st.scale, st.body.w, st.body.h, st.hp);
    this.stats = st;
    this.color = 0xffb060;
    this.sprite.setDepth(DEPTH.enemy);
    this.body.setCollideWorldBounds(true);
    this.body.setDragX(900);
    this.facing = -1;
    this.setState('patrol');
    this.play('walk');
    this.nextThrowAt = scene.time.now + 800;
  }

  get target() { return this.scene.player; }

  takeHit(info: HitInfo): boolean {
    if (!this.alive || this.state === 'dead') return false;
    this.hp -= info.damage;
    this.hitsTaken++;
    this.scene.events.emit('enemy-hit', this);
    const heavyEnough = info.heavy || this.hp <= 0 || (!this.stats.armor && this.hitsTaken % 4 === 0);
    this.face(-info.dir);
    if (this.hp <= 0) {
      this.attackDef = null;
      this.alive = false; this.setState('dead'); this.dying = false;
      this.body.setVelocity(info.dir * Math.max(240, info.knockback), Math.min(-300, info.launch));
      this.play('knockdown', false, 'hit', 'crouch');
      this.scene.audio.play('enemy_down');
      this.scene.onEnemyKilled(this);
      return true;
    }
    if (heavyEnough) {
      this.attackDef = null;
      this.setState('knockdown');
      this.body.setVelocity(info.dir * info.knockback, Math.min(-200, info.launch));
      this.play('knockdown', false, 'hit', 'crouch');
    } else if (this.stats.armor) {
      // armored: flash only, tiny push, keeps acting
      this.body.setVelocityX(info.dir * info.knockback * 0.2);
      if (this.state !== 'attack') { this.setState('hurt'); this.hitstunUntil = this.now + 120; this.play('hit', false, 'crouch'); }
    } else {
      this.attackDef = null;
      this.setState('hurt');
      this.hitstunUntil = this.now + 300;
      this.body.setVelocity(info.dir * info.knockback, info.launch * 0.5);
      this.play('hit', false, 'crouch');
    }
    this.flash(0xffffff, 1);
    return true;
  }

  private startAttack(def: AttackDef) {
    this.attackDef = def; this.attackStart = this.now; this.hitSet.clear();
    this.setState('attack');
    this.playTimed(def.anim, def.frames, def.duration, 'punch');
    this.body.setVelocityX(this.facing * def.lunge);
    this.nextAttackAt = this.now + def.duration + this.stats.attackCooldown;
  }

  private startThrow() {
    this.setState('throw'); this.thrown = false; this.attackStart = this.now;
    this.playTimed('punch', [1, 3], 520, 'punch');
    this.body.setVelocityX(0);
    this.nextThrowAt = this.now + this.stats.ranged!.interval + Phaser.Math.Between(-200, 300);
  }

  private groundAhead(dir: number) {
    return this.scene.hasGroundAt(this.feetX + dir * (this.body.width / 2 + 14), this.feetY + 6);
  }

  update(time: number) {
    const body = this.body;
    const p = this.target;
    const dx = p.feetX - this.feetX, dist = Math.abs(dx), dy = p.feetY - this.feetY;
    const grounded = this.grounded;
    const st = this.stats;

    switch (this.state) {
      case 'dead': {
        if (grounded && this.stateTime > 220 && !this.dying) {
          this.dying = true; body.setVelocityX(0);
          this.play('lying', false, 'knockdown', 'crouch');
          this.scene.tweens.add({ targets: this.sprite, alpha: 0, delay: 500, duration: 500, onComplete: () => this.destroy() });
          this.scene.time.delayedCall(1000, () => this.scene.removeEnemy(this));
          body.enable = false;
        }
        break;
      }
      case 'knockdown':
        if (grounded && this.stateTime > 200) { this.setState('lying'); body.setVelocityX(0); this.play('lying', false, 'knockdown', 'crouch'); this.scene.effects.dust(this.feetX, this.feetY, -this.facing, 1); }
        break;
      case 'lying':
        if (this.stateTime > 700) { this.setState('getup'); this.play('crouch', false, 'idle'); this.invulnerableUntil = time + 600; }
        break;
      case 'getup':
        if (this.stateTime > 350) { this.setState('idle'); this.idleUntil = time + 200; }
        break;
      case 'hurt':
        if (time >= this.hitstunUntil) this.setState('idle');
        break;
      case 'attack': {
        const def = this.attackDef!;
        const t = time - this.attackStart;
        if (t >= def.activeFrom && t <= def.activeTo) this.scene.damage.resolve(this, def, [p], this.hitSet);
        if (t > def.activeFrom + 40) body.setVelocityX(body.velocity.x * 0.9);
        if (t >= def.duration) { this.setState('idle'); this.idleUntil = time + 150; }
        break;
      }
      case 'throw': {
        const t = time - this.attackStart;
        if (t > 260 && !this.thrown) {
          this.thrown = true;
          const r = st.ranged!;
          const vx = Math.sign(dx || 1) * r.speed;
          const vy = -Math.abs(dx) * 0.55 - 120 + Math.min(0, dy);
          this.scene.projectiles.spawn({ x: this.feetX + this.facing * 20, y: this.feetY - 80, vx, vy: Phaser.Math.Clamp(vy, -520, -80), texture: 'items', frame: 'bottle', side: 'enemy', damage: r.damage, gravity: true, lifetime: 2600, scale: 1.1, pierce: false, flipX: vx < 0, tint: 0xffffff, knockback: 180, launch: -120, heavy: false, spin: 9 });
          this.scene.audio.play('throw');
        }
        if (t >= 520) { this.setState('idle'); this.idleUntil = time + 120; }
        break;
      }
      default: {
        // perception
        if (!this.aggro && dist < st.aggroRange && Math.abs(dy) < 180 && p.alive) { this.aggro = true; this.scene.events.emit('enemy-aggro', this); }
        if (!p.alive) this.aggro = false;
        if (this.aggro) {
          this.face(Math.sign(dx) || this.facing);
          if (st.ranged) this.updateRanged(time, dx, dist, dy, grounded);
          else this.updateMelee(time, dx, dist, dy, grounded);
        } else {
          this.updatePatrol(time, grounded);
        }
      }
    }
    this.syncSprite();
  }

  private updatePatrol(time: number, grounded: boolean) {
    const body = this.body;
    if (time < this.idleUntil) { body.setVelocityX(0); this.play('idle', true); this.setState('idle'); return; }
    this.setState('patrol');
    const dir = this.patrolDir;
    const atEdge = (dir > 0 && this.feetX > this.patrolMax) || (dir < 0 && this.feetX < this.patrolMin) || body.blocked.left || body.blocked.right || (grounded && !this.groundAhead(dir));
    if (atEdge) { this.patrolDir *= -1; this.idleUntil = time + Phaser.Math.Between(500, 1400); body.setVelocityX(0); return; }
    this.face(dir);
    body.setVelocityX(dir * this.stats.speed * 0.8);
    this.play('walk', true, 'run');
  }

  private updateMelee(time: number, dx: number, dist: number, dy: number, grounded: boolean) {
    const body = this.body, st = this.stats;
    const dir = Math.sign(dx) || 1;
    if (dist <= st.attackRange && Math.abs(dy) < 60) {
      body.setVelocityX(0);
      if (time >= this.nextAttackAt) { this.startAttack(st.attack); return; }
      this.setState('idle'); this.play('idle', true);
      return;
    }
    if (time < this.idleUntil) { body.setVelocityX(0); this.play('idle', true); return; }
    if (grounded && !this.groundAhead(dir)) { body.setVelocityX(0); this.play('idle', true); this.setState('idle'); return; }
    const far = dist > 170;
    body.setVelocityX(dir * (far ? st.runSpeed : st.speed));
    this.setState('chase');
    this.play(far ? 'run' : 'walk', true, 'walk');
  }

  private updateRanged(time: number, dx: number, dist: number, dy: number, grounded: boolean) {
    const body = this.body, st = this.stats, r = st.ranged!;
    const dir = Math.sign(dx) || 1;
    if (dist <= st.attackRange && Math.abs(dy) < 60 && time >= this.nextAttackAt) { body.setVelocityX(0); this.startAttack(st.attack); return; }
    let move = 0;
    if (dist < r.minDist) move = -dir; else if (dist > r.maxDist) move = dir;
    if (move !== 0 && grounded && !this.groundAhead(move)) move = 0;
    if (move === 0) {
      body.setVelocityX(0);
      if (time >= this.nextThrowAt && Math.abs(dy) < 220) { this.startThrow(); return; }
      this.setState('idle'); this.play('idle', true);
    } else {
      body.setVelocityX(move * st.speed);
      this.face(dir); // keep facing the player while backing off
      this.setState(move === dir ? 'chase' : 'retreat');
      this.play('walk', true);
    }
  }
}
