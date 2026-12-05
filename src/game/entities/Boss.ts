import Phaser from 'phaser';
import { Fighter } from './Fighter';
import { BOSSES, type BossDef, type BossMove, type BossPhase } from '../config/BossConfig';
import type { AttackDef } from '../config/CharacterStats';
import type { HitInfo } from '../combat/DamageSystem';
import type { StageScene } from '../scenes/StageScene';
import { DEPTH, DEPTH_SPEED_RATIO } from '../GameConfig';

/** Catchphrases of the Ordem dos Iluminados (fictional satire of abusive leaders, not of believers). */
const VILLAIN_LINES = ['A PAZ DO SENHOR, VARÃO!', 'TÁ AMARRADO!', 'CADÊ OS OBREIROS?!', 'RECEBA ESSA REVELAÇÃO!', 'DESCE O MANTO!', 'FOI PROVAÇÃO!'];

type BState = 'waiting' | 'intro' | 'taunt' | 'idle' | 'approach' | 'attack' | 'recover' | 'hurt' | 'knockdown' | 'lying' | 'getup' | 'transform' | 'defeated';

/**
 * Data-driven boss brain. Each boss has one or more stages (health bars), each
 * with phases that change speed, cooldown and the weighted move table by
 * distance band. Every attack is followed by a recovery window; heavy hits or
 * accumulated damage stagger the boss.
 */
export class Boss extends Fighter {
  readonly side = 'enemy' as const;
  readonly def: BossDef;
  declare state: BState;
  stageIndex = 0;
  private attackDef: AttackDef | null = null;
  private attackStart = 0;
  private hitSet = new Set<import('../combat/Hitbox').Hittable>();
  private nextActionAt = 0;
  private staggerDamage = 0;
  private aura: Phaser.GameObjects.Sprite;
  private firedExtra = false;
  private pendingMove: BossMove | null = null;
  private lastPhase: BossPhase | null = null;
  active = false;

  constructor(scene: StageScene, x: number, z: number, id: string) {
    const def = BOSSES[id];
    super(scene, x, z, def.atlas, def.atlas, def.atlas, def.scale, def.body.w, def.body.h, def.stages[0].hp);
    this.def = def;
    this.color = 0xffd84a;
    this.weight = def.weight;
    this.facing = -1;
    this.setState('waiting');
    this.play('idle');
    this.aura = scene.add.sprite(x, z, 'items', 'ring_magenta').setScale(2.4, 0.9).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD);
    this.sprite.setVisible(false); this.aura.setVisible(false); this.shadow.setVisible(false);
  }

  get stage() { return this.def.stages[this.stageIndex]; }
  get phase(): BossPhase { const r = this.hp / this.maxHp; return this.stage.phases.find(p => r > p.hpAbove) ?? this.stage.phases[this.stage.phases.length - 1]; }
  get phaseIndex() { return this.stage.phases.indexOf(this.phase); }
  get displayName() { return this.stage.name ?? this.def.name; }

  enter() {
    this.sprite.setVisible(true); this.aura.setVisible(true); this.shadow.setVisible(true);
    this.active = true;
    this.setState('intro');
    this.facing = -1;
    this.play('walk');
  }

  takeHit(info: HitInfo): boolean {
    if (!this.alive || !this.active || ['waiting', 'intro', 'defeated', 'transform'].includes(this.state)) return false;
    if (this.invulnerable) return false;
    this.hp = Math.max(0, this.hp - info.damage);
    this.staggerDamage += info.damage;
    this.scene.events.emit('boss-hp', this.hp, this.maxHp);
    this.flash(0xffffff, 1);
    if (this.hp <= 0) {
      if (this.stageIndex < this.def.stages.length - 1) { this.nextStage(info); return true; }
      this.alive = false; this.attackDef = null;
      this.setState('defeated');
      this.vx = info.dir * 320 / this.weight; this.vh = 520; this.vz = 0;
      this.play('knockdown', false, 'hit');
      this.scene.audio.play('boss_roar');
      this.scene.onBossDefeated(this);
      return true;
    }
    const inActive = this.state === 'attack' && this.attackDef && (this.now - this.attackStart) * this.phase.speedMul >= this.attackDef.activeFrom && (this.now - this.attackStart) * this.phase.speedMul <= this.attackDef.activeTo;
    if ((info.heavy || this.staggerDamage >= 55) && !inActive) {
      this.staggerDamage = 0; this.attackDef = null;
      const kd = info.heavy && this.phaseIndex < this.stage.phases.length - 1;
      this.setState(kd ? 'knockdown' : 'hurt');
      this.hitstunUntil = this.now + 420;
      this.vx = info.dir * info.knockback * 0.7 / this.weight; this.vh = kd ? 260 : 0; this.vz = 0;
      this.play(kd ? 'knockdown' : 'hit', false, 'crouch');
      this.face(-info.dir);
    } else {
      this.vx += info.dir * 40 / this.weight;
    }
    return true;
  }

  private nextStage(info: HitInfo) {
    this.stageIndex++;
    this.attackDef = null;
    this.setState('transform');
    this.vx = info.dir * 200; this.vh = 300;
    this.play('knockdown', false, 'hit');
    this.scene.audio.play('boss_roar');
    this.scene.events.emit('boss-stage', this.stageIndex);
    this.scene.time.delayedCall(1400, () => {
      if (!this.active) return;
      this.maxHp = this.stage.hp; this.hp = this.maxHp;
      this.scene.events.emit('boss-hp', this.hp, this.maxHp);
      this.scene.effects.ring(this.x, this.z - 70, 'magenta', 3.5);
      this.scene.effects.burst(this.x, this.z - 80, 0xff4040, 30, 360);
      this.scene.effects.shake(0.01, 400);
      this.scene.effects.flash(0xff2020, 120);
      this.play('victory', false, 'idle');
      this.lastPhase = null;
      this.scene.time.delayedCall(900, () => { if (this.active) { this.setState('idle'); this.nextActionAt = this.now + 300; this.invulnerableUntil = 0; } });
    });
    this.invulnerableUntil = this.now + 3000;
  }

  private startAttack(def: AttackDef) {
    this.attackDef = def; this.attackStart = this.now; this.hitSet.clear(); this.firedExtra = false;
    this.setState('attack');
    const sp = this.phase.speedMul;
    this.playTimed(def.anim, def.frames, def.duration / sp, 'punch');
    this.vx = this.facing * def.lunge * sp; this.vz = 0;
    this.scene.audio.play(def.sfx === 'heavy' ? 'heavy' : def.sfx === 'special' ? 'dash' : 'punch');
    if (def === this.def.dash) this.scene.effects.trail(this.sprite, 0xff3fa4, def.duration * 0.7);
  }

  private throwSpread(count: number) {
    const p = this.scene.player;
    const dir = Math.sign(p.x - this.x) || this.facing;
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2);
      this.scene.projectiles.spawn({ x: this.x + dir * 40, z: this.z, h: 100, vx: dir * (360 + Math.abs(spread) * 40), vz: spread * 60, vh: 0, texture: 'items', frame: this.def.projectileFrame, side: 'enemy', damage: 10, gravity: false, lifetime: 2200, scale: this.def.projectileFrame === 'ball_red' ? 1.1 : 1, pierce: false, flipX: dir < 0, tint: 0xffffff, knockback: 260, launch: 0, heavy: false, spin: this.def.projectileFrame.startsWith('ball') ? 0 : 10 });
    }
    this.scene.audio.play('throw');
  }

  private throwHeavy() {
    const p = this.scene.player;
    const dir = Math.sign(p.x - this.x) || this.facing;
    const dist = Math.abs(p.x - this.x);
    this.scene.projectiles.spawn({ x: this.x + dir * 30, z: this.z, h: 110, vx: dir * Math.min(520, 240 + dist * 0.6), vz: (p.z - this.z) * 0.8, vh: 180, texture: this.def.projectileFrame === 'drum' ? 'props' : 'items', frame: this.def.projectileFrame, side: 'enemy', damage: 16, gravity: true, lifetime: 2600, scale: 1, pierce: false, flipX: dir < 0, tint: 0xffffff, knockback: 360, launch: 260, heavy: true, spin: 6, shatter: this.def.projectileFrame === 'weapon_placa' });
    this.scene.audio.play('throw');
  }

  private shockwaves() {
    for (const dir of [-1, 1]) {
      this.scene.projectiles.spawn({ x: this.x + dir * 50, z: this.z, h: 4, vx: dir * 320, vh: 0, texture: 'items', frame: 'ball_red', side: 'enemy', damage: 14, gravity: false, lifetime: 2400, scale: 1.3, pierce: true, flipX: false, tint: 0xffffff, knockback: 360, launch: 300, heavy: true, spin: 0, groundHug: true });
    }
    this.scene.effects.shake(0.012, 300);
    this.scene.audio.play('slam');
    this.scene.effects.dust(this.x - 40, this.z, -1, 1.6); this.scene.effects.dust(this.x + 40, this.z, 1, 1.6);
  }

  private summon() {
    const kind = this.def.summonKind ?? 'capanga';
    this.scene.director.summon(kind, 2);
    this.scene.audio.play('alarm');
    this.scene.effects.floatText(this.x, this.z - 170, 'VEM, GALERA!', '#ffd84a', 18);
  }

  private pickMove(dist: number): BossMove {
    const ph = this.phase;
    const table = dist > 360 ? ph.far : dist > 150 ? ph.mid : ph.near;
    const entries = Object.entries(table) as [BossMove, number][];
    const total = entries.reduce((s, [, w]) => s + w, 0);
    let r = Math.random() * total;
    for (const [m, w] of entries) { r -= w; if (r <= 0) return m; }
    return entries[0][0];
  }

  private doMove(m: BossMove, time: number) {
    switch (m) {
      case 'punch': this.startAttack(this.def.punch); break;
      case 'smash': this.startAttack(this.def.smash); break;
      case 'dash': this.startAttack(this.def.dash); break;
      case 'shockwave': this.pendingMove = 'shockwave'; this.startAttack(this.def.smash); break;
      case 'projectile': case 'spread': case 'sign': case 'summon': {
        this.pendingMove = m; this.setState('attack'); this.attackDef = { ...this.def.punch, duration: 620, activeFrom: 9999, activeTo: 9999, lunge: 0 }; this.attackStart = time; this.hitSet.clear(); this.firedExtra = false;
        this.playTimed(m === 'summon' ? 'taunt' : 'throw', undefined, 620, 'cross'); this.vx = 0; this.vz = 0;
        break;
      }
      case 'taunt': this.setState('taunt'); this.play('victory', false, 'idle'); this.nextActionAt = time + 900; this.say(); break;
    }
  }

  /** Villain catchphrase in a speech bubble (lines from the original concept, docs/MOD_ARCADE.md). */
  say(line = Phaser.Utils.Array.GetRandom(VILLAIN_LINES) as string) {
    const y = this.z - this.def.body.h - 40;
    const t = this.scene.add.text(this.x, y, line, { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '18px', color: '#1a0c24', backgroundColor: '#fff4d8', padding: { x: 8, y: 4 } })
      .setOrigin(0.5, 1).setDepth(DEPTH.fx + 5).setScale(0.6);
    this.scene.tweens.add({ targets: t, scale: 1, duration: 160, ease: 'Back.Out' });
    this.scene.tweens.add({ targets: t, alpha: 0, y: y - 16, delay: 1300, duration: 300, onComplete: () => t.destroy() });
  }

  update(time: number, delta: number) {
    const dt = delta / 1000;
    if (!this.active) { this.syncSprite(); return; }
    const p = this.scene.player;
    const dx = p.x - this.x, dist = Math.abs(dx), dz = p.z - this.z;
    const ph = this.phase;
    this.aura.setPosition(this.x, this.z + 2).setAlpha(0.25 + 0.1 * Math.sin(time / 120)).setDepth(this.z - 0.85);
    if (ph !== this.lastPhase) {
      this.lastPhase = ph;
      if (ph.tint) { this.sprite.setTint(ph.tint); this.aura.setTint(ph.tint); this.scene.audio.play('boss_roar'); this.scene.events.emit('boss-enraged'); } else { this.sprite.clearTint(); this.aura.clearTint(); }
    }

    switch (this.state) {
      case 'intro': {
        this.vx = -this.def.speed; this.vz = 0;
        if (this.x <= this.scene.arena.xMax - 320) { this.vx = 0; this.setState('taunt'); this.play('victory', false, 'idle'); this.nextActionAt = time + 1500; this.scene.audio.play('boss_roar'); this.say(); }
        break;
      }
      case 'taunt': this.vx = 0; this.vz = 0; if (time >= this.nextActionAt) { this.setState('idle'); this.nextActionAt = time + 300; } break;
      case 'transform': break;
      case 'defeated': break;
      case 'knockdown': break;
      case 'lying': this.vx = 0; if (this.stateTime > 650) { this.setState('getup'); this.playTimed('getup', undefined, 380, 'crouch'); this.invulnerableUntil = time + 500; } break;
      case 'getup': if (this.stateTime > 380) { this.setState('idle'); this.nextActionAt = time + 300; } break;
      case 'hurt': if (time >= this.hitstunUntil) { this.setState('idle'); this.nextActionAt = time + 200; } break;
      case 'attack': {
        const def = this.attackDef!;
        const t = (time - this.attackStart) * ph.speedMul;
        if (t >= def.activeFrom && t <= def.activeTo) {
          this.scene.damage.resolve(this, def, [p], this.hitSet);
          if (this.pendingMove === 'shockwave' && !this.firedExtra) { this.firedExtra = true; this.shockwaves(); }
          else if (def === this.def.smash && !this.firedExtra) { this.firedExtra = true; this.scene.effects.shake(0.006, 160); this.scene.audio.play('slam'); }
        }
        if (t > 260 && !this.firedExtra && (this.pendingMove === 'projectile' || this.pendingMove === 'spread' || this.pendingMove === 'sign' || this.pendingMove === 'summon')) {
          this.firedExtra = true;
          if (this.pendingMove === 'projectile') this.throwSpread(1);
          else if (this.pendingMove === 'spread') this.throwSpread(3);
          else if (this.pendingMove === 'sign') this.throwHeavy();
          else this.summon();
        }
        if (def === this.def.dash && t > def.activeTo) this.vx *= 0.85;
        if (def !== this.def.dash && t > def.activeFrom) this.vx *= 0.9;
        if (t >= def.duration) { this.pendingMove = null; this.setState('recover'); this.vx = 0; this.play('idle', false); this.nextActionAt = time + ph.cooldown; }
        break;
      }
      case 'recover': if (time >= this.nextActionAt) this.setState('idle'); break;
      case 'idle':
      case 'approach': {
        this.face(Math.sign(dx) || this.facing);
        if (time < this.nextActionAt) { this.vx = 0; this.vz = 0; this.play('idle', true); break; }
        const aligned = Math.abs(dz) < 20;
        if (!aligned && dist < 420) {
          // get on the player's lane first (bosses are relentless about alignment)
          this.setState('approach');
          this.vz = Math.sign(dz) * this.def.speed * DEPTH_SPEED_RATIO * ph.speedMul; this.vx = Math.sign(dx) * this.def.speed * 0.5 * ph.speedMul;
          this.play('walk', true);
          break;
        }
        const move = this.pickMove(dist);
        if (move === 'punch' && dist > 150) { this.setState('approach'); this.vx = Math.sign(dx) * this.def.runSpeed * ph.speedMul; this.vz = Math.sign(dz) * 40; this.play('run', true, 'walk'); if (dist < 140) this.setState('idle'); break; }
        if (move === 'smash' && dist > 220) { this.setState('approach'); this.vx = Math.sign(dx) * this.def.runSpeed * ph.speedMul; this.vz = 0; this.play('run', true, 'walk'); break; }
        this.vz = 0;
        this.doMove(move, time);
        break;
      }
    }
    if (this.state === 'approach') {
      const a = this.scene.arena;
      if (this.x < a.xMin + 40 || this.x > a.xMax - 40) this.vx = 0;
    }
    this.integrate(dt, this.state === 'approach' ? 0 : 700);
    this.syncSprite(dt);
  }

  destroy() { this.aura.destroy(); super.destroy(); }
}
