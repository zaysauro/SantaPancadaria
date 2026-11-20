import Phaser from 'phaser';
import { Fighter } from './Fighter';
import { BOSS } from '../config/EnemyConfig';
import type { AttackDef } from '../config/CharacterStats';
import type { HitInfo } from '../combat/DamageSystem';
import type { CityScene } from '../scenes/CityScene';
import { DEPTH } from '../GameConfig';

type BState = 'waiting' | 'intro' | 'idle' | 'approach' | 'attack' | 'recover' | 'hurt' | 'knockdown' | 'lying' | 'getup' | 'taunt' | 'defeated';

/**
 * DOM NEON — stage boss. Three phases by health: (1) punches, slams and single
 * projectiles; (2) adds neon dashes and triple spreads; (3) enraged: faster,
 * slams send ground shockwaves in both directions. Every attack is followed by
 * a recovery window the player must exploit, and heavy hits stagger him.
 */
export class Boss extends Fighter {
  readonly side = 'enemy' as const;
  declare state: BState;
  private attackDef: AttackDef | null = null;
  private attackStart = 0;
  private hitSet = new Set<Fighter>();
  private nextActionAt = 0;
  private arenaMin = 0;
  private arenaMax = 0;
  private staggerDamage = 0;
  private aura: Phaser.GameObjects.Sprite;
  private enragedTween: Phaser.Tweens.Tween | null = null;
  private firedSpread = false;
  active = false;

  constructor(scene: CityScene, x: number, y: number) {
    super(scene, x, y, BOSS.atlas, BOSS.prefix, BOSS.prefix, BOSS.scale, BOSS.body.w, BOSS.body.h, BOSS.hp);
    this.color = 0xffd84a;
    this.sprite.setDepth(DEPTH.enemy + 1);
    this.body.setCollideWorldBounds(true);
    this.body.setDragX(800);
    this.facing = -1;
    this.setState('waiting');
    this.play('idle');
    this.aura = scene.add.sprite(x, y, 'items', 'ring_magenta').setDepth(DEPTH.enemy).setScale(2.4, 0.9).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD);
    this.sprite.setVisible(false); this.aura.setVisible(false);
  }

  get phase(): 1 | 2 | 3 { const r = this.hp / this.maxHp; return r > 0.66 ? 1 : r > 0.33 ? 2 : 3; }
  get speedMul() { return this.phase === 3 ? 1.35 : this.phase === 2 ? 1.12 : 1; }

  /** Starts the entrance: the boss walks in from the right side of the arena. */
  enter(arenaMin: number, arenaMax: number) {
    this.arenaMin = arenaMin; this.arenaMax = arenaMax;
    this.sprite.setVisible(true); this.aura.setVisible(true);
    this.active = true;
    this.setState('intro');
    this.facing = -1;
    this.play('walk');
  }

  takeHit(info: HitInfo): boolean {
    if (!this.alive || !this.active || this.state === 'waiting' || this.state === 'intro' || this.state === 'defeated') return false;
    if (this.invulnerable) return false;
    this.hp = Math.max(0, this.hp - info.damage);
    this.staggerDamage += info.damage;
    this.scene.events.emit('boss-hp', this.hp, this.maxHp);
    this.flash(0xffffff, 1);
    if (this.hp <= 0) {
      this.alive = false; this.attackDef = null;
      this.setState('defeated');
      this.body.setVelocity(info.dir * 320, -520);
      this.play('knockdown', false, 'hit');
      this.scene.audio.play('boss_roar');
      this.scene.onBossDefeated(this);
      return true;
    }
    // stagger only on heavy hits or accumulated damage, never during a slam's active window
    const inActive = this.state === 'attack' && this.attackDef && (this.now - this.attackStart) >= this.attackDef.activeFrom && (this.now - this.attackStart) <= this.attackDef.activeTo;
    if ((info.heavy || this.staggerDamage >= 55) && !inActive) {
      this.staggerDamage = 0;
      this.attackDef = null;
      this.setState(info.heavy && this.phase !== 3 ? 'knockdown' : 'hurt');
      this.hitstunUntil = this.now + 420;
      this.body.setVelocity(info.dir * info.knockback * 0.7, this.state === 'knockdown' ? -260 : 0);
      this.play(this.state === 'knockdown' ? 'knockdown' : 'hit', false, 'crouch');
      this.face(-info.dir);
    } else {
      this.body.setVelocityX(this.body.velocity.x + info.dir * 40);
    }
    return true;
  }

  private startAttack(def: AttackDef) {
    this.attackDef = def; this.attackStart = this.now; this.hitSet.clear(); this.firedSpread = false;
    this.setState('attack');
    this.playTimed(def.anim, def.frames, def.duration / this.speedMul, 'punch');
    this.body.setVelocityX(this.facing * def.lunge * this.speedMul);
    this.scene.audio.play(def.sfx === 'heavy' ? 'heavy' : def.sfx === 'special' ? 'dash' : 'punch');
    if (def === BOSS.dash) this.scene.effects.trail(this.sprite, 0xff3fa4, def.duration * 0.7);
  }

  private throwSpread(count: number) {
    const p = this.scene.player;
    const dir = Math.sign(p.feetX - this.feetX) || this.facing;
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * 90;
      this.scene.projectiles.spawn({ x: this.feetX + dir * 40, y: this.feetY - 110, vx: dir * (380 + Math.abs(spread) * 0.3), vy: -40 + spread, texture: 'items', frame: 'ball_magenta', side: 'enemy', damage: 10, gravity: false, lifetime: 2200, scale: 1, pierce: false, flipX: false, tint: 0xffffff, knockback: 260, launch: -180, heavy: false, spin: 0 });
    }
    this.scene.audio.play('throw');
  }

  private shockwaves() {
    for (const dir of [-1, 1]) {
      this.scene.projectiles.spawn({ x: this.feetX + dir * 50, y: this.feetY - 16, vx: dir * 300, vy: 0, texture: 'items', frame: 'ball_red', side: 'enemy', damage: 14, gravity: false, lifetime: 2600, scale: 1.3, pierce: true, flipX: false, tint: 0xffffff, knockback: 360, launch: -300, heavy: true, spin: 0, groundHug: true });
    }
    this.scene.effects.shake(0.012, 300);
    this.scene.audio.play('slam');
    this.scene.effects.dust(this.feetX - 40, this.feetY, -1, 1.6); this.scene.effects.dust(this.feetX + 40, this.feetY, 1, 1.6);
  }

  update(time: number) {
    if (!this.active) { this.syncSprite(); return; }
    const body = this.body, p = this.scene.player;
    const dx = p.feetX - this.feetX, dist = Math.abs(dx);
    const grounded = this.grounded;
    this.aura.setPosition(this.feetX, this.feetY - 4).setAlpha(0.25 + 0.1 * Math.sin(time / 120));
    if (this.phase === 3 && !this.enragedTween && this.alive) {
      this.enragedTween = this.scene.tweens.addCounter({ from: 0, to: 1, duration: 260, yoyo: true, repeat: -1, onUpdate: (tw) => { if (this.state !== 'defeated') this.sprite.setTint(Phaser.Display.Color.GetColor(255, 255 - 120 * (tw.getValue() ?? 0), 255 - 160 * (tw.getValue() ?? 0))); } });
      this.aura.setTexture('items', 'ring_cyan').setTint(0xff4040);
      this.scene.audio.play('boss_roar');
      this.scene.events.emit('boss-enraged');
    }

    switch (this.state) {
      case 'intro':
        body.setVelocityX(-BOSS.speed);
        if (this.feetX <= this.arenaMax - 360) { body.setVelocityX(0); this.setState('taunt'); this.play('victory', false, 'idle'); this.nextActionAt = time + 1500; this.scene.audio.play('boss_roar'); }
        break;
      case 'taunt':
        if (time >= this.nextActionAt) { this.setState('idle'); this.nextActionAt = time + 400; }
        break;
      case 'defeated':
        if (grounded && this.stateTime > 300) { body.setVelocityX(0); this.play('lying', true, 'knockdown'); }
        break;
      case 'knockdown':
        if (grounded && this.stateTime > 220) { this.setState('lying'); body.setVelocityX(0); this.play('lying', false, 'knockdown'); }
        break;
      case 'lying':
        if (this.stateTime > 650) { this.setState('getup'); this.play('crouch', false, 'idle'); this.invulnerableUntil = time + 500; }
        break;
      case 'getup':
        if (this.stateTime > 380) { this.setState('idle'); this.nextActionAt = time + 300; }
        break;
      case 'hurt':
        if (time >= this.hitstunUntil) { this.setState('idle'); this.nextActionAt = time + 200; }
        break;
      case 'attack': {
        const def = this.attackDef!;
        const t = (time - this.attackStart) * this.speedMul;
        if (t >= def.activeFrom && t <= def.activeTo) {
          this.scene.damage.resolve(this, def, [p], this.hitSet);
          if (def === BOSS.smash && !this.firedSpread) { this.firedSpread = true; if (this.phase === 3) this.shockwaves(); else { this.scene.effects.shake(0.006, 160); this.scene.audio.play('slam'); } }
        }
        if (def === BOSS.dash && t > def.activeTo) body.setVelocityX(body.velocity.x * 0.85);
        if (def !== BOSS.dash && t > def.activeFrom) body.setVelocityX(body.velocity.x * 0.9);
        if (t >= def.duration) { this.setState('recover'); body.setVelocityX(0); this.play('idle', false); this.nextActionAt = time + (this.phase === 3 ? 450 : 800); }
        break;
      }
      case 'recover':
        if (time >= this.nextActionAt) this.setState('idle');
        break;
      case 'idle':
      case 'approach': {
        this.face(Math.sign(dx) || this.facing);
        if (time < this.nextActionAt) { body.setVelocityX(0); this.play('idle', true); break; }
        // choose an action by distance and phase
        const r = Math.random();
        if (dist > 360) {
          if (this.phase >= 2 && r < 0.35) this.startAttack(BOSS.dash);
          else if (r < (this.phase >= 2 ? 0.6 : 0.45)) { this.setState('attack'); this.attackDef = BOSS.punch; this.attackStart = time; this.hitSet.clear(); this.firedSpread = true; this.playTimed('punch', [1, 3], 600, 'punch'); body.setVelocityX(0); this.scene.time.delayedCall(260, () => this.alive && this.throwSpread(this.phase >= 2 ? 3 : 1)); }
          else { this.setState('approach'); }
        } else if (dist > 150) {
          if (r < 0.5) this.startAttack(BOSS.smash);
          else if (this.phase >= 2 && r < 0.75) this.startAttack(BOSS.dash);
          else this.setState('approach');
        } else {
          if (r < 0.65) this.startAttack(BOSS.punch); else this.startAttack(BOSS.smash);
        }
        if (this.state === 'approach') {
          body.setVelocityX(Math.sign(dx) * BOSS.runSpeed * this.speedMul);
          this.play('run', true, 'walk');
          if (dist < 140) { this.setState('idle'); this.nextActionAt = time; }
          if (this.feetX < this.arenaMin + 40 || this.feetX > this.arenaMax - 40) body.setVelocityX(0);
        }
        break;
      }
    }
    this.syncSprite();
  }

  destroy() { this.aura.destroy(); this.enragedTween?.stop(); super.destroy(); }
}
