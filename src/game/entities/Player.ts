import Phaser from 'phaser';
import { Fighter } from './Fighter';
import { HEROES, type AttackDef, type HeroStats } from '../config/CharacterStats';
import { CHAR_SCALE, DEPTH_SPEED_RATIO, type HeroId } from '../GameConfig';
import type { HitInfo } from '../combat/DamageSystem';
import type { Hittable } from '../combat/Hitbox';
import type { StageScene } from '../scenes/StageScene';
import type { InputManager } from '../controls/InputManager';
import { WEAPONS, type WeaponKind } from '../config/Weapons';

type PState = 'idle' | 'move' | 'air' | 'land' | 'dash' | 'attack' | 'special' | 'pickup' | 'hurt' | 'knockdown' | 'lying' | 'getup' | 'dead' | 'victory' | 'cutscene';

export class Player extends Fighter {
  readonly side = 'player' as const;
  hero: HeroId;
  stats: HeroStats;
  energy: Record<HeroId, number> = { bruno: 30, miyuki: 30 };
  declare state: PState;
  private attackDef: AttackDef | null = null;
  private attackStart = 0;
  private hitSet = new Set<Hittable>();
  private comboIndex = 0;
  private comboBuffered = false;
  private lastAttackEnd = 0;
  private attackLanded = false;
  private dashUntil = 0;
  private dashReadyAt = 0;
  private dashHitSet = new Set<Hittable>();
  private switchReadyAt = 0;
  private specialFired = false;
  private stepTimer = 0;
  private trailEvent: Phaser.Time.TimerEvent | null = null;
  private weaponSprite: Phaser.GameObjects.Image;
  weapon: { kind: WeaponKind; uses: number } | null = null;
  score = 0;
  coins = 0;

  constructor(scene: StageScene, x: number, z: number, hero: HeroId, private input: InputManager) {
    super(scene, x, z, hero, hero, hero, CHAR_SCALE, HEROES[hero].body.w, HEROES[hero].body.h, HEROES[hero].maxHp);
    this.hero = hero;
    this.stats = HEROES[hero];
    this.color = this.stats.color;
    this.weaponSprite = scene.add.image(x, z, 'items', 'weapon_cano').setVisible(false).setOrigin(0.15, 0.5);
    this.play('idle');
  }

  get currentEnergy() { return this.energy[this.hero]; }
  addEnergy(v: number) { this.energy[this.hero] = Phaser.Math.Clamp(this.energy[this.hero] + v, 0, this.stats.maxEnergy); }
  heal(v: number) { this.hp = Math.min(this.maxHp, this.hp + v); }

  get busy() { return ['attack', 'special', 'pickup', 'hurt', 'knockdown', 'lying', 'getup', 'dead', 'cutscene', 'victory'].includes(this.state); }
  get controllable() { return !['pickup', 'hurt', 'knockdown', 'lying', 'getup', 'dead', 'cutscene', 'victory'].includes(this.state); }
  get attacking() { return this.state === 'attack' || this.state === 'special'; }

  // ------------------------------------------------------------------ switching
  switchHero(): boolean {
    if (this.now < this.switchReadyAt || !this.controllable || this.state === 'dash' || this.attacking) return false;
    const next: HeroId = this.hero === 'bruno' ? 'miyuki' : 'bruno';
    this.hero = next; this.stats = HEROES[next]; this.color = this.stats.color; this.animKey = next;
    this.sprite.setTexture(next, `${next}/idle/0`);
    this.bodyW = this.stats.body.w; this.bodyH = this.stats.body.h;
    this.attackDef = null; this.comboIndex = 0;
    this.setState('idle'); this.play('idle');
    this.switchReadyAt = this.now + 450;
    this.invulnerableUntil = Math.max(this.invulnerableUntil, this.now + 350);
    this.scene.effects.ring(this.x, this.z - 50, next === 'bruno' ? 'cyan' : 'magenta', 2.2);
    this.scene.effects.burst(this.x, this.z - 60, this.color, 16, 260);
    this.scene.audio.play('switch');
    this.scene.events.emit('hero-switched', next);
    return true;
  }

  // ------------------------------------------------------------------ attacks
  private startAttack(def: AttackDef, state: PState = 'attack') {
    this.attackDef = def; this.attackStart = this.now; this.hitSet.clear(); this.specialFired = false; this.attackLanded = false;
    this.setState(state);
    this.playTimed(def.anim, def.frames, def.duration, 'punch');
    this.vx = this.facing * def.lunge * (this.grounded ? 1 : 0.5);
    this.vz = 0;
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
    if (this.weapon) { this.startAttack(this.stats.weaponSwing); return; }
    const chain = !!this.attackDef && now - this.lastAttackEnd < (this.attackDef.comboNext ?? 0) && this.comboIndex < this.stats.combo.length;
    if (!chain) this.comboIndex = 0;
    // weapon pick-up: attack button near a weapon on the floor (not mid-combo)
    const w = this.scene.weapons.nearest(this.x, this.z, 34, 22);
    if (w && !chain) { this.pickUp(w.kind); this.scene.weapons.remove(w); return; }
    if (Math.abs(this.vx) > this.stats.walkSpeed + 40 && this.state === 'move') { this.comboIndex = 0; this.startAttack(this.stats.charge); return; }
    const idx = chain ? this.comboIndex : 0;
    this.comboIndex = idx + 1;
    this.startAttack(this.stats.combo[idx]);
  }

  private trySpecial() {
    if (this.weapon) { this.throwWeapon(); return; }
    const sp = this.stats.special;
    if (this.currentEnergy >= sp.cost) {
      this.addEnergy(-sp.cost);
      this.startAttack(sp, 'special');
      this.scene.events.emit('special-used', this.hero);
    } else {
      this.scene.audio.play('ui');
      this.scene.events.emit('energy-low');
      this.comboIndex = this.stats.combo.length;
      this.startAttack(this.stats.alt);
    }
  }

  private pickUp(kind: WeaponKind) {
    this.weapon = { kind, uses: WEAPONS[kind].durability };
    this.setState('pickup'); this.vx = 0; this.vz = 0;
    this.playTimed('crouch', [0, 0], 260, 'idle');
    this.weaponSprite.setTexture('items', WEAPONS[kind].frame).setVisible(true);
    this.scene.audio.play('pickup');
    this.scene.effects.floatText(this.x, this.z - 130, WEAPONS[kind].name.toUpperCase(), '#ffd84a', 16);
    this.scene.events.emit('weapon', kind);
  }

  private throwWeapon() {
    if (!this.weapon) return;
    const w = WEAPONS[this.weapon.kind];
    this.scene.projectiles.spawn({ x: this.x + this.facing * 30, z: this.z, h: 70, vx: this.facing * 560, vh: 60, texture: 'items', frame: w.frame, side: 'player', damage: w.throwDamage, gravity: true, lifetime: 1600, scale: 1, pierce: false, flipX: this.facing < 0, tint: 0xffffff, knockback: 320, launch: 200, heavy: true, spin: 18, dropWeapon: w.breaksOnThrow ? undefined : this.weapon.kind, shatter: w.breaksOnThrow });
    this.weapon = null; this.weaponSprite.setVisible(false);
    this.startAttack({ ...this.stats.combo[0], id: 'throw', damage: 0, duration: 260, activeFrom: 999, activeTo: 999, lunge: 0 });
    this.scene.audio.play('throw');
    this.scene.events.emit('weapon', null);
  }

  private consumeWeapon() {
    if (!this.weapon) return;
    this.weapon.uses--;
    if (this.weapon.uses <= 0) {
      this.scene.effects.burst(this.x + this.facing * 40, this.z - 80, 0xcccccc, 10, 160);
      this.scene.audio.play('break');
      this.weapon = null; this.weaponSprite.setVisible(false);
      this.scene.events.emit('weapon', null);
    }
  }

  onHitLanded(def: AttackDef, target: Hittable) {
    this.addEnergy(def.energyGain);
    this.score += 10;
    this.attackLanded = true;
    if (def.heavy) this.scene.effects.ring(target.x, target.z - 50, this.hero === 'bruno' ? 'cyan' : 'magenta', 1.2);
    if (def.id === 'swing') this.consumeWeapon();
  }

  // ------------------------------------------------------------------ damage
  takeHit(info: HitInfo): boolean {
    if (!this.alive || this.invulnerable || this.state === 'dead' || this.state === 'dash') return false;
    this.hp = Math.max(0, this.hp - info.damage);
    this.attackDef = null; this.trailEvent?.remove();
    this.vx = info.dir * info.knockback * 0.8; this.vz = 0; this.vh = info.heavy ? Math.max(info.launch, 260) : (this.h > 0 ? 120 : 0);
    this.face(-info.dir);
    this.scene.audio.play('hurt');
    this.scene.effects.shake(0.004, 100);
    this.scene.events.emit('player-hurt', this.hp);
    if (this.weapon && Math.random() < 0.5) { this.scene.weapons.drop(this.weapon.kind, this.x - info.dir * 20, this.z); this.weapon = null; this.weaponSprite.setVisible(false); this.scene.events.emit('weapon', null); }
    if (this.hp <= 0) {
      this.alive = false; this.setState('dead');
      this.vx = info.dir * 260; this.vh = 380;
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
      this.invulnerableUntil = this.now + 800;
      this.blink(800);
    }
    this.flash(0xff6688, 2);
    return true;
  }

  /** Respawn after losing a life (same spot, full health, brief invulnerability). */
  revive() {
    this.hp = this.maxHp; this.alive = true; this.setState('getup'); this.h = 0; this.vh = 0; this.vx = 0; this.vz = 0;
    this.sprite.setData('reported', false);
    this.sprite.setAlpha(1).clearTint();
    this.play('crouch', false, 'idle');
    this.invulnerableUntil = this.now + 2500; this.blink(2500);
    this.weapon = null; this.weaponSprite.setVisible(false);
  }

  protected onLand(hard: boolean) {
    if (this.state === 'air' || this.state === 'attack') {
      if (this.state === 'attack') this.endAttack();
      this.setState('land');
      this.play('crouch', false, 'jump_start', 'idle');
      this.scene.effects.dust(this.x, this.z, this.facing, hard ? 1.1 : 0.8);
      this.scene.audio.play('land');
    }
    if (this.state === 'knockdown' || this.state === 'dead') {
      this.vx *= 0.3;
      this.scene.effects.dust(this.x, this.z, -this.facing, 1.1);
      if (this.state === 'knockdown') { this.setState('lying'); this.play('lying', false, 'knockdown', 'crouch'); }
      else this.play('lying', false, 'knockdown', 'crouch');
    }
  }

  private endAttack() {
    this.lastAttackEnd = this.now;
    this.trailEvent?.remove();
    this.setState(this.grounded ? 'idle' : 'air');
  }

  // ------------------------------------------------------------------ update
  update(time: number, delta: number) {
    const dt = delta / 1000;
    const st = this.stats;
    this.addEnergy(1.5 * dt);
    const drag = this.grounded ? (this.attacking ? st.groundDrag * 1.4 : st.groundDrag) : st.airDrag;

    switch (this.state) {
      case 'dead': if (this.grounded && this.stateTime > 1400 && !this.sprite.getData('reported')) { this.sprite.setData('reported', true); this.scene.onPlayerDied(); } break;
      case 'knockdown': break;
      case 'lying': if (this.stateTime > 650) { this.setState('getup'); this.play('crouch', false, 'getup', 'idle'); this.vx = 0; } break;
      case 'getup': if (this.stateTime > 320) { this.setState('idle'); this.blink(900); } break;
      case 'pickup': if (this.stateTime > 260) this.setState('idle'); break;
      case 'hurt': if (time >= this.hitstunUntil) this.setState(this.grounded ? 'idle' : 'air'); break;
      case 'cutscene': case 'victory': break;
      default: this.updateControl(time, dt);
    }

    if (this.attacking && this.attackDef) {
      const t = time - this.attackStart, def = this.attackDef;
      if (t >= def.activeFrom && t <= def.activeTo) {
        const reach = this.weapon && def.id === 'swing' ? WEAPONS[this.weapon.kind].reach : 0;
        const mul = this.weapon && def.id === 'swing' ? WEAPONS[this.weapon.kind].damage / def.damage : 1;
        this.scene.damage.resolve(this, def, this.scene.hostiles(), this.hitSet, mul, reach);
        if (this.state === 'special' && !this.specialFired) { this.specialFired = true; this.fireSpecial(); }
      }
      if (this.input.justPressed('attack')) this.comboBuffered = true;
      // on hit, the recovery can be cancelled into the next combo step a bit earlier
      const cancelAt = this.attackLanded ? def.activeTo + 60 : def.duration;
      if (t >= def.duration || (this.comboBuffered && t >= cancelAt && this.state === 'attack' && this.grounded)) {
        const chainNow = this.comboBuffered && this.grounded && this.state !== 'special';
        this.endAttack();
        if (chainNow) this.tryAttack();
      }
    }
    if (this.state === 'dash') {
      this.scene.damage.resolve(this, { id: 'dash', anim: 'run', duration: 1, activeFrom: 0, activeTo: 1, box: { dx: 0, dy: -90, w: 50, h: 80 }, damage: st.dashDamage, knockback: 160, launch: 60, lunge: 0, energyGain: 3, sfx: 'punch' }, this.scene.hostiles(), this.dashHitSet);
    }
    this.integrate(dt, this.state === 'move' || this.state === 'dash' ? 0 : drag);
    this.syncSprite();
    this.syncWeapon();
  }

  private syncWeapon() {
    if (!this.weapon) return;
    const swinging = this.attacking && this.attackDef?.id === 'swing';
    const t = swinging ? Phaser.Math.Clamp((this.now - this.attackStart) / (this.attackDef!.duration), 0, 1) : 0;
    const angle = swinging ? Phaser.Math.Linear(-100, 40, Phaser.Math.Easing.Cubic.Out(t)) : -70;
    this.weaponSprite.setPosition(this.x + this.facing * 18, this.z - this.h - 62).setAngle(this.facing * angle).setFlipX(this.facing < 0).setDepth(this.z + 0.6).setVisible(true);
  }

  private fireSpecial() {
    const sp = this.stats.special;
    if (sp.projectile === 'crescent') {
      this.scene.projectiles.spawn({ x: this.x + this.facing * 40, z: this.z, h: 60, vx: this.facing * 520, vh: 0, frame: 'miyuki/fx_slash/1', texture: 'miyuki', side: 'player', damage: 14, gravity: false, lifetime: 900, scale: 0.75, pierce: true, flipX: this.facing < 0, tint: 0xffffff, knockback: 300, launch: 200, heavy: true, spin: 0 });
      this.scene.effects.ring(this.x, this.z - 60, 'magenta', 2.4);
    } else {
      this.scene.effects.ring(this.x + this.facing * 60, this.z - 60, 'cyan', 3);
      this.scene.effects.burst(this.x + this.facing * 70, this.z - 70, 0x2ee6ff, 24, 320);
      this.scene.projectiles.spawn({ x: this.x + this.facing * 30, z: this.z, h: 20, vx: this.facing * 420, vh: 0, frame: 'ball_cyan', texture: 'items', side: 'player', damage: 10, gravity: false, lifetime: 700, scale: 1.1, pierce: true, flipX: false, tint: 0xffffff, knockback: 240, launch: 160, heavy: false, spin: 0 });
      this.scene.effects.shake(0.008, 200);
    }
  }

  private updateControl(time: number, dt: number) {
    const inp = this.input, st = this.stats;
    const ax = inp.axis(), ay = inp.axisY();
    const grounded = this.grounded;

    if (inp.justPressed('switch')) this.switchHero();

    // --- dash / dodge
    if (this.state === 'dash') {
      if (time >= this.dashUntil) this.setState(grounded ? 'idle' : 'air');
      else { this.vx = this.facing * st.dashSpeed; this.vz = ay * st.dashSpeed * 0.3; }
    } else if (inp.justPressed('dash') && time >= this.dashReadyAt && !this.attacking && grounded) {
      if (ax !== 0) this.face(ax);
      this.setState('dash'); this.dashUntil = time + st.dashDuration; this.dashReadyAt = time + st.dashCooldown; this.dashHitSet.clear();
      this.vx = this.facing * st.dashSpeed;
      this.play('run', false, 'walk');
      this.scene.effects.dust(this.x, this.z, this.facing, 1.2);
      this.scene.effects.trail(this.sprite, this.color, st.dashDuration);
      this.scene.audio.play('dash');
    }

    // --- 8-way movement with acceleration (no sliding)
    if (this.state !== 'dash' && !this.attacking && this.state !== 'land') {
      const target = ax * st.runSpeed;
      const accel = (grounded ? st.accel : st.airAccel) * dt;
      if (ax !== 0) { this.vx = Phaser.Math.Linear(this.vx, target, Math.min(1, accel / st.runSpeed * 1.6)); this.face(ax); }
      else { const d = (grounded ? st.groundDrag : st.airDrag) * dt; this.vx = Math.abs(this.vx) <= d ? 0 : this.vx - Math.sign(this.vx) * d; }
      const tz = ay * st.runSpeed * DEPTH_SPEED_RATIO;
      this.vz = grounded ? Phaser.Math.Linear(this.vz, tz, 0.35) : this.vz * 0.98;
    } else if (this.attacking || this.state === 'land') {
      this.vz = 0;
    }

    // --- jump (buffered)
    if (!this.attacking && this.state !== 'dash' && grounded && inp.consumeBuffered('jump', time, 140)) {
      this.vh = -st.jumpVelocity;
      this.setState('air');
      this.play('jump_start', false, 'jump');
      this.scene.time.delayedCall(90, () => { if (this.state === 'air') this.play('jump', false, 'fall'); });
      this.scene.effects.dust(this.x, this.z, this.facing, 0.8);
      this.scene.audio.play('jump');
    }
    if (inp.justReleased('jump') && this.vh > 120) this.vh *= st.jumpCut;

    // --- attacks
    if (!this.attacking && this.state !== 'dash') {
      if (inp.justPressed('attack')) this.tryAttack();
      else if (inp.justPressed('special')) { if (grounded) this.trySpecial(); else this.startAttack(this.stats.air); }
    }
    if (this.attacking || this.state === 'dash') return;

    // --- state/animation from motion
    const speed = Math.hypot(this.vx, this.vz / DEPTH_SPEED_RATIO);
    if (!grounded) {
      this.setState('air');
      if (this.vh < -60) this.play('fall', true, 'jump');
    } else if (this.state === 'land') {
      if (this.stateTime > 100) this.setState('idle');
    } else if (speed > 18) {
      this.setState('move');
      if (Math.abs(this.vx) > st.walkSpeed + 30) { this.play('run', true, 'walk'); this.sprite.anims.timeScale = Phaser.Math.Clamp(speed / st.runSpeed, 0.7, 1.3); }
      else { this.play('walk', true, 'run'); this.sprite.anims.timeScale = Phaser.Math.Clamp(speed / st.walkSpeed, 0.6, 1.4); }
      this.stepTimer += dt * speed;
      if (this.stepTimer > 95) { this.stepTimer = 0; this.scene.audio.play('step'); if (Math.abs(this.vx) > st.walkSpeed) this.scene.effects.dust(this.x - this.facing * 10, this.z, this.facing, 0.5); }
    } else {
      this.setState('idle'); this.sprite.anims.timeScale = 1; this.play('idle', true);
    }
  }

  // ------------------------------------------------------------------ cutscenes
  startVictory() { this.setState('victory'); this.vx = 0; this.vz = 0; this.play('victory', false, 'idle'); }
  setCutscene(on: boolean) { if (on) { this.setState('cutscene'); this.vx = 0; this.vz = 0; this.play('idle'); } else if (this.state === 'cutscene') this.setState('idle'); }
  walkTo(dir: number) { this.face(dir); this.vx = dir * this.stats.walkSpeed; this.play('walk', true); }

  destroy() { this.weaponSprite.destroy(); super.destroy(); }
}
