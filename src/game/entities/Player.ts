import Phaser from 'phaser';
import { Fighter } from './Fighter';
import { HEROES, type AttackDef, type HeroStats } from '../config/CharacterStats';
import { CHAR_SCALE, type HeroId } from '../GameConfig';
import type { HitInfo } from '../combat/DamageSystem';
import type { CityScene } from '../scenes/CityScene';
import type { InputManager } from '../controls/InputManager';

type PState = 'idle' | 'move' | 'air' | 'land' | 'dash' | 'attack' | 'special' | 'hurt' | 'knockdown' | 'lying' | 'getup' | 'dead' | 'victory' | 'cutscene';

export class Player extends Fighter {
  readonly side = 'player' as const;
  hero: HeroId;
  stats: HeroStats;
  energy: Record<HeroId, number> = { bruno: 30, miyuki: 30 };
  declare state: PState;
  private attackDef: AttackDef | null = null;
  private attackStart = 0;
  private hitSet = new Set<Fighter>();
  private comboIndex = 0;
  private comboBuffered = false;
  private lastAttackEnd = 0;
  private dashUntil = 0;
  private dashReadyAt = 0;
  private airDashUsed = false;
  private dashHitSet = new Set<Fighter>();
  private coyoteUntil = 0;
  private switchReadyAt = 0;
  private specialFired = false;
  private wasGrounded = false;
  private stepTimer = 0;
  private trailEvent: Phaser.Time.TimerEvent | null = null;
  lives = 0; // unused: checkpoint based respawn
  score = 0;
  coins = 0;

  constructor(scene: CityScene, x: number, y: number, hero: HeroId, private input: InputManager) {
    super(scene, x, y, hero, hero, hero, CHAR_SCALE, HEROES[hero].body.w, HEROES[hero].body.h, HEROES[hero].maxHp);
    this.hero = hero;
    this.stats = HEROES[hero];
    this.color = this.stats.color;
    this.body.setCollideWorldBounds(true);
    this.body.setDragX(this.stats.groundDrag);
    this.sprite.setDepth(25);
    this.play('idle');
  }

  get currentEnergy() { return this.energy[this.hero]; }
  addEnergy(v: number) { this.energy[this.hero] = Phaser.Math.Clamp(this.energy[this.hero] + v, 0, this.stats.maxEnergy); }
  heal(v: number) { this.hp = Math.min(this.maxHp, this.hp + v); }

  get busy() { return ['attack', 'special', 'hurt', 'knockdown', 'lying', 'getup', 'dead', 'cutscene', 'victory'].includes(this.state); }
  get controllable() { return !['hurt', 'knockdown', 'lying', 'getup', 'dead', 'cutscene', 'victory'].includes(this.state); }

  // ------------------------------------------------------------------ switching
  switchHero(): boolean {
    if (this.now < this.switchReadyAt || !this.controllable || this.state === 'dash') return false;
    const next: HeroId = this.hero === 'bruno' ? 'miyuki' : 'bruno';
    const feetX = this.feetX, feetY = this.feetY;
    this.hero = next; this.stats = HEROES[next]; this.color = this.stats.color; this.animKey = next;
    this.sprite.setTexture(next, `${next}/idle/0`);
    this.body.setSize(this.stats.body.w, this.stats.body.h, true);
    this.obj.setPosition(feetX, feetY - this.stats.body.h / 2);
    this.body.reset(feetX, feetY - this.stats.body.h / 2);
    this.attackDef = null; this.comboIndex = 0;
    this.setState('idle'); this.play('idle');
    this.switchReadyAt = this.now + 450;
    this.invulnerableUntil = Math.max(this.invulnerableUntil, this.now + 350);
    this.scene.effects.ring(feetX, feetY - 50, next === 'bruno' ? 'cyan' : 'magenta', 2.2);
    this.scene.effects.burst(feetX, feetY - 60, this.color, 16, 260);
    this.scene.audio.play('switch');
    this.scene.events.emit('hero-switched', next);
    return true;
  }

  // ------------------------------------------------------------------ attacks
  private startAttack(def: AttackDef, state: PState = 'attack') {
    this.attackDef = def; this.attackStart = this.now; this.hitSet.clear(); this.specialFired = false;
    this.setState(state);
    this.playTimed(def.anim, def.frames, def.duration, 'punch');
    this.body.setVelocityX(this.facing * def.lunge * (this.grounded ? 1 : 0.5));
    this.comboBuffered = false;
    this.scene.audio.play(def.sfx === 'special' ? 'special' : def.sfx === 'heavy' ? 'heavy' : 'dash');
    if (state === 'special') {
      this.scene.effects.flash(this.color, 60);
      this.trailEvent = this.scene.effects.trail(this.sprite, this.color, def.duration * 0.7);
    }
  }

  private tryAttack() {
    const now = this.now;
    if (!this.grounded) { this.startAttack(this.stats.air); return; }
    // continue combo if the previous attack ended recently
    const chain = this.attackDef && now - this.lastAttackEnd < (this.attackDef.comboNext ?? 0) && this.comboIndex < this.stats.combo.length;
    const idx = chain ? this.comboIndex : 0;
    this.comboIndex = idx + 1;
    this.startAttack(this.stats.combo[idx]);
  }

  private trySpecial() {
    const sp = this.stats.special;
    if (this.currentEnergy >= sp.cost) {
      this.addEnergy(-sp.cost);
      this.startAttack(sp, 'special');
      this.scene.events.emit('special-used', this.hero);
    } else {
      this.scene.audio.play('ui');
      this.scene.events.emit('energy-low');
      this.comboIndex = this.stats.combo.length; // the alt move is the finisher
      this.startAttack(this.stats.alt);
    }
  }

  onHitLanded(def: AttackDef, target: Fighter) {
    this.addEnergy(def.energyGain);
    this.score += 10;
    if (def.heavy) this.scene.effects.ring(target.feetX, target.feetY - 50, this.hero === 'bruno' ? 'cyan' : 'magenta', 1.2);
  }

  // ------------------------------------------------------------------ damage
  takeHit(info: HitInfo): boolean {
    if (!this.alive || this.invulnerable || this.state === 'dead') return false;
    if (this.state === 'dash') return false; // dash has i-frames
    this.hp = Math.max(0, this.hp - info.damage);
    this.attackDef = null; this.trailEvent?.remove();
    this.body.setVelocity(info.dir * info.knockback, info.launch);
    this.face(-info.dir);
    this.scene.audio.play('hurt');
    this.scene.effects.shake(0.004, 100);
    this.scene.events.emit('player-hurt', this.hp);
    if (this.hp <= 0) {
      this.alive = false;
      this.setState('dead');
      this.body.setVelocity(info.dir * 260, -420);
      this.play('knockdown', false, 'hit', 'crouch');
      this.scene.audio.play('death');
      return true;
    }
    if (info.heavy) {
      this.setState('knockdown');
      this.play('knockdown', false, 'hit', 'crouch');
      this.invulnerableUntil = this.now + 1800;
    } else {
      this.setState('hurt');
      this.hitstunUntil = this.now + 320;
      this.play('hit', false, 'crouch');
      this.invulnerableUntil = this.now + 900;
      this.blink(900);
    }
    this.flash(0xff6688, 2);
    return true;
  }

  /** Called by the scene when the player falls into a pit. */
  killByPit() {
    if (!this.alive) return;
    this.hp = 0; this.alive = false; this.setState('dead');
    this.scene.audio.play('death');
  }

  // ------------------------------------------------------------------ update
  update(time: number, delta: number) {
    const inp = this.input, st = this.stats, body = this.body;
    const grounded = this.grounded;
    const dt = delta / 1000;
    if (grounded) { this.coyoteUntil = time + 110; this.airDashUsed = false; }

    // landing
    if (grounded && !this.wasGrounded && this.state === 'air') {
      this.setState('land');
      this.play('crouch', false, 'jump_start', 'idle');
      this.scene.effects.dust(this.feetX, this.feetY, this.facing, 0.9);
      this.scene.audio.play('land');
    }
    this.wasGrounded = grounded;
    this.addEnergy(1.5 * dt);

    switch (this.state) {
      case 'dead': this.updateDead(); break;
      case 'knockdown': this.updateKnockdown(); break;
      case 'lying': if (this.stateTime > 650) { this.setState('getup'); this.play('crouch', false, 'getup', 'idle'); this.body.setVelocityX(0); } break;
      case 'getup': if (this.stateTime > 320) { this.setState('idle'); this.blink(900); } break;
      case 'hurt': if (time >= this.hitstunUntil) { this.setState(grounded ? 'idle' : 'air'); } break;
      case 'cutscene': case 'victory': body.setAccelerationX(0); break;
      default: this.updateControl(time, dt, grounded);
    }

    // bookkeeping for the active attack window
    if ((this.state === 'attack' || this.state === 'special') && this.attackDef) {
      const t = time - this.attackStart, def = this.attackDef;
      if (t >= def.activeFrom && t <= def.activeTo) {
        this.scene.damage.resolve(this, def, this.scene.hostiles(), this.hitSet);
        if (this.state === 'special' && !this.specialFired) { this.specialFired = true; this.fireSpecial(def); }
      }
      if (inp.justPressed('attack')) this.comboBuffered = true; // mashing during any part of the swing chains the combo
      if (t >= def.duration) {
        this.lastAttackEnd = time;
        this.setState(grounded ? 'idle' : 'air');
        this.trailEvent?.remove();
        if (this.comboBuffered && grounded && this.state !== 'special') { this.tryAttack(); }
      }
    }
    if (this.state === 'dash') {
      this.scene.damage.resolve(this, { id: 'dash', anim: 'run', duration: 1, activeFrom: 0, activeTo: 1, box: { dx: 0, dy: -90, w: 50, h: 80 }, damage: st.dashDamage, knockback: 160, launch: -60, lunge: 0, energyGain: 3, sfx: 'punch' }, this.scene.hostiles(), this.dashHitSet);
    }
    this.syncSprite();
  }

  private fireSpecial(def: AttackDef) {
    const sp = this.stats.special;
    if (sp.projectile === 'crescent') {
      this.scene.projectiles.spawn({ x: this.feetX + this.facing * 40, y: this.feetY - 70, vx: this.facing * 520, vy: 0, frame: 'miyuki/fx_slash/1', texture: 'miyuki', side: 'player', damage: 14, gravity: false, lifetime: 900, scale: 0.75, pierce: true, flipX: this.facing < 0, tint: 0xffffff, knockback: 300, launch: -200, heavy: true, spin: 0 });
      this.scene.effects.ring(this.feetX, this.feetY - 60, 'magenta', 2.4);
    } else {
      this.scene.effects.ring(this.feetX + this.facing * 60, this.feetY - 60, 'cyan', 3);
      this.scene.effects.burst(this.feetX + this.facing * 70, this.feetY - 70, 0x2ee6ff, 24, 320);
      this.scene.projectiles.spawn({ x: this.feetX + this.facing * 30, y: this.feetY - 24, vx: this.facing * 420, vy: 0, frame: 'ball_cyan', texture: 'items', side: 'player', damage: 10, gravity: false, lifetime: 700, scale: 1.1, pierce: true, flipX: false, tint: 0xffffff, knockback: 240, launch: -160, heavy: false, spin: 0 });
      this.scene.effects.shake(0.008, 200);
    }
    void def;
  }

  private updateDead() {
    const body = this.body;
    if (this.grounded && this.stateTime > 400) { body.setVelocityX(0); this.play('lying', true, 'knockdown', 'crouch'); }
    if (this.stateTime > 1500 && !this.obj.getData('reported')) { this.obj.setData('reported', true); this.scene.onPlayerDied(); }
  }

  private updateKnockdown() {
    if (this.grounded && this.stateTime > 250) {
      this.setState('lying'); this.body.setVelocityX(0);
      this.play('lying', false, 'knockdown', 'crouch');
      this.scene.effects.dust(this.feetX, this.feetY, -this.facing, 1.1);
    }
  }

  private updateControl(time: number, dt: number, grounded: boolean) {
    const inp = this.input, st = this.stats, body = this.body;
    const axis = inp.axis();
    const attacking = this.state === 'attack' || this.state === 'special';

    // --- switching
    if (inp.justPressed('switch')) this.switchHero();

    // --- dash
    if (this.state === 'dash') {
      if (time >= this.dashUntil) { this.setState(grounded ? 'idle' : 'air'); body.setMaxVelocityX(st.runSpeed); }
      else { body.setVelocityX(this.facing * st.dashSpeed); if (grounded) body.setVelocityY(0); else body.setVelocityY(Math.min(body.velocity.y, 0)); }
    } else if (inp.justPressed('dash') && time >= this.dashReadyAt && !attacking && (grounded || !this.airDashUsed)) {
      if (axis !== 0) this.face(axis);
      this.setState('dash'); this.dashUntil = time + st.dashDuration; this.dashReadyAt = time + st.dashCooldown; this.dashHitSet.clear();
      if (!grounded) this.airDashUsed = true;
      body.setMaxVelocityX(st.dashSpeed); body.setVelocityX(this.facing * st.dashSpeed);
      this.play('run', false, 'walk');
      this.scene.effects.dust(this.feetX, this.feetY, this.facing, 1.2);
      this.scene.effects.trail(this.sprite, this.color, st.dashDuration);
      this.scene.audio.play('dash');
      this.scene.events.emit('dash');
    }

    // --- horizontal movement (acceleration + drag, no instant speed changes)
    if (this.state !== 'dash') {
      body.setMaxVelocityX(st.runSpeed);
      if (axis !== 0 && !attacking && this.state !== 'land') {
        body.setAccelerationX(axis * (grounded ? st.accel : st.airAccel));
        body.setDragX(grounded ? st.groundDrag * 0.35 : st.airDrag);
        this.face(axis);
      } else {
        body.setAccelerationX(0);
        body.setDragX(grounded ? (attacking ? st.groundDrag * 1.6 : st.groundDrag) : st.airDrag);
      }
    }

    // --- jump (buffered + coyote)
    if (!attacking && this.state !== 'dash' && inp.consumeBuffered('jump', time, 140) && (grounded || time < this.coyoteUntil)) {
      body.setVelocityY(st.jumpVelocity);
      this.coyoteUntil = 0;
      this.setState('air');
      this.play('jump_start', false, 'jump');
      this.scene.time.delayedCall(90, () => { if (this.state === 'air') this.play('jump', false, 'fall'); });
      this.scene.effects.dust(this.feetX, this.feetY, this.facing, 0.8);
      this.scene.audio.play('jump');
    }
    if (inp.justReleased('jump') && body.velocity.y < -120) body.setVelocityY(body.velocity.y * st.jumpCut);

    // --- attacks
    if (!attacking && this.state !== 'dash') {
      if (inp.justPressed('attack')) this.tryAttack();
      else if (inp.justPressed('special')) { if (grounded) this.trySpecial(); else this.startAttack(this.stats.air); }
    }

    // an attack or dash started this frame owns the animation from here on
    if (this.state === 'attack' || this.state === 'special' || this.state === 'dash') return;

    // --- state/animation from motion
    {
      const speed = Math.abs(body.velocity.x);
      if (!grounded) {
        this.setState('air');
        if (body.velocity.y > 60) this.play('fall', true, 'jump');
        else if (this.sprite.anims.currentAnim?.key.endsWith('jump_start') !== true || !this.sprite.anims.isPlaying) this.play('jump', true, 'fall');
      } else if (this.state === 'land') {
        if (this.stateTime > 110) this.setState('idle');
      } else if (speed > 18) {
        this.setState('move');
        if (speed > st.walkSpeed + 30) { this.play('run', true, 'walk'); this.sprite.anims.timeScale = Phaser.Math.Clamp(speed / st.runSpeed, 0.7, 1.3); }
        else { this.play('walk', true, 'run'); this.sprite.anims.timeScale = Phaser.Math.Clamp(speed / st.walkSpeed, 0.6, 1.4); }
        this.stepTimer += dt * speed;
        if (this.stepTimer > 95) { this.stepTimer = 0; this.scene.audio.play('step'); if (speed > st.walkSpeed) this.scene.effects.dust(this.feetX - this.facing * 10, this.feetY, this.facing, 0.5); }
      } else {
        this.setState('idle'); this.sprite.anims.timeScale = 1; this.play('idle', true);
      }
    }
  }

  // ------------------------------------------------------------------ cutscenes
  startVictory() {
    this.setState('victory'); this.body.setVelocity(0, 0); this.body.setAccelerationX(0);
    this.play('victory', false, 'idle');
  }
  setCutscene(on: boolean) { if (on) { this.setState('cutscene'); this.body.setAccelerationX(0); this.play('idle'); } else if (this.state === 'cutscene') this.setState('idle'); }
  walkTo(dir: number) { this.face(dir); this.body.setVelocityX(dir * this.stats.walkSpeed); this.play('walk', true); }
}
