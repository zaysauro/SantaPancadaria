import Phaser from 'phaser';
import { FLOOR_BOTTOM, FLOOR_TOP, GAME_HEIGHT, type HeroId } from '../GameConfig';
import { STAGES, type StageDef } from '../world/StageDefs';
import { StageBuilder } from '../world/StageBuilder';
import { ArenaDirector } from '../world/ArenaDirector';
import { Player } from '../entities/Player';
import { Enemy } from '../entities/Enemy';
import { Boss } from '../entities/Boss';
import { ProjectileManager } from '../entities/Projectile';
import { PickupManager } from '../entities/Pickups';
import { WeaponManager } from '../entities/Weapons';
import type { Destructible } from '../entities/Destructible';
import type { Hittable } from '../combat/Hitbox';
import { InputManager } from '../controls/InputManager';
import { Effects } from '../fx/Effects';
import { DamageSystem } from '../combat/DamageSystem';
import { AudioManager } from '../audio/AudioManager';
import type { EnemyKind } from '../config/EnemyConfig';

export interface RunData { stage: number; hero: HeroId; lives: number; score: number; continues: number; startTime: number; stageStartScore?: number }
export interface Arena { xMin: number; xMax: number; zMin: number; zMax: number }

/** Generic beat 'em up stage: street progression, arenas, boss and stage clear. */
export class StageScene extends Phaser.Scene {
  def!: StageDef;
  run!: RunData;
  player!: Player;
  input_!: InputManager;
  effects!: Effects;
  damage!: DamageSystem;
  audio = AudioManager.get();
  projectiles!: ProjectileManager;
  pickups!: PickupManager;
  weapons!: WeaponManager;
  builder!: StageBuilder;
  director!: ArenaDirector;
  enemies: Enemy[] = [];
  destructibles: Destructible[] = [];
  boss!: Boss;
  arena: Arena = { xMin: 0, xMax: 960, zMin: FLOOR_TOP + 12, zMax: FLOOR_BOTTOM - 8 };
  bossStarted = false;
  bossDone = false;
  finished = false;
  dead = false;
  paused = false;
  kills = 0;
  private scrollX = 0;
  private lookAhead = 0;
  private lockMin = 0;
  private lockMax = 0;
  private stageStart = 0;
  private gates: Phaser.GameObjects.Image[] = [];

  constructor() { super('Stage'); }

  get levelLength() { return this.def.length; }
  get elapsedMs() { return this.time.now - this.stageStart; }
  get lives() { return this.run.lives; }

  init(data: Partial<RunData>) {
    const stage = Phaser.Math.Clamp(data.stage ?? 1, 1, STAGES.length);
    this.def = STAGES[stage - 1];
    this.run = { stage, hero: data.hero ?? 'bruno', lives: data.lives ?? 3, score: data.score ?? 0, continues: data.continues ?? 0, startTime: data.startTime ?? Date.now(), stageStartScore: data.score ?? 0 };
    this.enemies = []; this.destructibles = []; this.bossStarted = false; this.bossDone = false; this.finished = false; this.dead = false; this.paused = false; this.kills = 0; this.gates = [];
    this.scrollX = 0; this.lockMin = 0; this.lockMax = this.def.length;
  }

  create() {
    const L = this.def;
    this.stageStart = this.time.now;
    this.effects = new Effects(this);
    this.damage = new DamageSystem(this);
    this.input_ = new InputManager(this);
    this.projectiles = new ProjectileManager(this);
    this.pickups = new PickupManager(this);
    this.weapons = new WeaponManager(this);
    this.arena = { xMin: 0, xMax: this.scale.width, zMin: FLOOR_TOP + 12, zMax: FLOOR_BOTTOM - 8 };
    this.player = new Player(this, 140, 430, this.run.hero, this.input_);
    this.player.score = this.run.score;
    this.builder = new StageBuilder(this, L);
    this.builder.build();
    this.director = new ArenaDirector(this);
    this.boss = new Boss(this, L.length - 160, 430, L.boss.id);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, L.length, GAME_HEIGHT);
    cam.setScroll(0, 0);
    cam.fadeIn(400, 0, 0, 0);
    cam.setRoundPixels(true);

    this.scene.launch('UI');
    this.audio.playMusic(L.track);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.scene.stop('UI'); });
    this.time.delayedCall(300, () => this.events.emit('stage-intro', L));
  }

  // ----------------------------------------------------------------- helpers used by entities
  hostiles(): Hittable[] {
    const list: Hittable[] = this.enemies.filter(e => e.alive);
    if (this.boss.active && this.boss.alive) list.push(this.boss);
    for (const d of this.destructibles) if (d.alive) list.push(d);
    return list;
  }
  spawnEnemy(kind: EnemyKind, x: number, z: number) {
    const e = new Enemy(this, x, z, kind);
    this.enemies.push(e);
    return e;
  }
  removeEnemy(e: Enemy) { this.enemies = this.enemies.filter(x => x !== e); }
  removeDestructible(d: Destructible) { this.destructibles = this.destructibles.filter(x => x !== d); }
  addLife() { this.run.lives++; this.events.emit('lives', this.run.lives); }

  onEnemyKilled(e: Enemy) {
    this.kills++;
    this.player.score += e.stats.score;
    this.effects.floatText(e.x, e.z - 130, `+${e.stats.score}`, '#ffffff', 20);
    const n = Phaser.Math.Between(e.stats.coinDrop[0], e.stats.coinDrop[1]);
    const r = Math.random();
    const extra = r < 0.08 ? 'heart' : r < 0.2 ? 'energy' : r < 0.32 ? Phaser.Math.RND.pick(['food_pastel', 'food_coxinha', 'food_refri'] as const) : undefined;
    this.pickups.burst(e.x, e.z, n, extra);
    this.effects.burst(e.x, e.z - 60, 0xffb060, 10, 200);
  }

  onPlayerDied() {
    if (this.dead) return;
    this.dead = true;
    this.run.lives--;
    this.events.emit('lives', this.run.lives);
    if (this.run.lives > 0) {
      this.events.emit('toast', `VIDAS: ${this.run.lives}`);
      this.time.delayedCall(1400, () => { this.player.revive(); this.dead = false; });
      return;
    }
    this.audio.stopMusic();
    this.time.delayedCall(600, () => {
      this.scene.pause();
      this.scene.launch('GameOver', { run: this.run });
    });
  }

  onBossDefeated(boss: Boss) {
    this.bossDone = true;
    this.director.bossRunning = false;
    this.player.score += boss.def.score;
    this.audio.playMusic('victory');
    this.effects.shake(0.01, 400);
    this.cameras.main.zoomTo(1.15, 600, 'Sine.easeOut');
    this.time.timeScale = 0.35; this.anims.globalTimeScale = 0.4;
    this.time.delayedCall(260, () => { this.time.timeScale = 1; this.anims.globalTimeScale = 1; });
    this.cinematicBars(2900);
    this.cameras.main.flash(260, 200, 220, 255, true);
    this.time.addEvent({ delay: 180, repeat: 10, callback: () => this.effects.burst(boss.x + Phaser.Math.Between(-50, 50), boss.z - Phaser.Math.Between(20, 140), Phaser.Math.RND.pick([0xff3fa4, 0x2ee6ff, 0xffd84a]), 18, 260) });
    for (const e of [...this.enemies]) if (e.alive) e.takeHit({ damage: 999, knockback: 300, launch: 300, heavy: true, dir: 1, hitstop: 0, source: null, sfx: 'hit', point: { x: e.x, y: e.z - 50 } });
    this.events.emit('toast', `${boss.displayName} DERROTADO!`);
    this.player.setCutscene(true);
    this.time.delayedCall(900, () => { this.player.startVictory(); this.audio.play('victory'); });
    this.time.delayedCall(2500, () => { this.tweens.add({ targets: boss.sprite, alpha: 0, duration: 1200 }); });
    this.time.delayedCall(3600, () => this.finish());
  }

  /** Film letterbox for the final blow: black bars slide in, hold, slide out. */
  private cinematicBars(hold: number) {
    const W = this.scale.width, bh = 46;
    const bars = [0, GAME_HEIGHT].map((y, i) => this.add.rectangle(0, y, W, bh, 0x000000).setOrigin(0, i).setScrollFactor(0).setDepth(900).setScale(1, 0));
    this.tweens.add({ targets: bars, scaleY: 1, duration: 260, ease: 'Quad.Out', yoyo: true, hold, onComplete: () => bars.forEach(b => b.destroy()) });
  }

  lockArena() {
    const cam = this.cameras.main;
    this.lockMin = cam.scrollX; this.lockMax = cam.scrollX + this.scale.width;
    this.arena.xMin = this.lockMin; this.arena.xMax = this.lockMax;
  }
  unlockArena() {
    this.lockMin = this.cameras.main.scrollX; this.lockMax = this.def.length;
    this.arena.xMax = this.def.length;
  }

  private startBoss() {
    this.bossStarted = true;
    this.director.bossRunning = true;
    const cam = this.cameras.main;
    const w = this.scale.width;
    this.lockMin = this.def.length - w; this.lockMax = this.def.length;
    this.arena.xMin = this.lockMin; this.arena.xMax = this.lockMax;
    this.tweens.add({ targets: this, scrollX: this.lockMin, duration: 800, ease: 'Sine.InOut' });
    void cam;
    // gates close the arena
    for (const gx of [this.lockMin + 10, this.lockMax - 10]) {
      const g = this.add.image(gx, FLOOR_TOP - 400, 'props', 'gate').setOrigin(0.5, 0).setDepth(FLOOR_TOP + 1).setAlpha(1);
      this.tweens.add({ targets: g, y: FLOOR_TOP - 150, duration: 500, ease: 'Bounce.Out' });
      this.gates.push(g);
    }
    this.audio.play('slam');
    this.audio.playMusic('boss');
    this.boss.x = this.lockMax - 120; this.boss.z = 430;
    this.boss.enter();
    this.events.emit('boss-start', this.boss);
  }

  private finish() {
    if (this.finished) return;
    this.finished = true;
    this.player.setCutscene(true);
    this.cameras.main.fadeOut(600, 0, 0, 0);
    this.time.delayedCall(650, () => {
      this.scene.stop('UI');
      this.scene.start('StageClear', { run: { ...this.run, score: this.player.score }, stage: this.def, time: this.elapsedMs, coins: this.player.coins, kills: this.kills });
    });
  }

  restartStage(freshLives = false) { this.scene.start('Stage', { ...this.run, hero: this.player.hero, lives: freshLives ? 3 : this.run.lives, score: freshLives ? (this.run.stageStartScore ?? 0) : this.run.score, continues: this.run.continues + (freshLives ? 1 : 0) }); }

  togglePause() {
    if (this.finished || this.dead) return;
    this.paused = true;
    this.scene.pause();
    this.scene.launch('Pause', { stage: this.def });
  }

  /** Test hooks (Playwright). */
  debugTeleport(x: number, z?: number) { this.player.x = x; this.player.z = z ?? 430; this.scrollX = Phaser.Math.Clamp(x - this.scale.width * 0.4, 0, this.def.length - this.scale.width); this.lockMin = Math.min(this.lockMin, this.scrollX); this.cameras.main.setScroll(this.scrollX, 0); if (!this.director.locked) this.arena.xMin = this.scrollX; }
  debugGod(on: boolean) { this.player.invulnerableUntil = on ? Number.MAX_SAFE_INTEGER : 0; }
  debugKillEnemies() { for (const e of [...this.enemies]) { if (e.alive) e.takeHit({ damage: 9999, knockback: 200, launch: 200, heavy: true, dir: 1, hitstop: 0, source: null, sfx: 'hit', point: { x: e.x, y: e.z } }); } }
  debugSkipWave() { this.debugKillEnemies(); this.director.skipWave(); }
  debugDamageBoss(v: number) { if (this.boss.active) { this.boss.invulnerableUntil = 0; this.boss.takeHit({ damage: v, knockback: 100, launch: 0, heavy: false, dir: -1, hitstop: 0, source: null, sfx: 'hit', point: { x: this.boss.x, y: this.boss.z - 60 } }); } }
  debugStartBoss() { if (!this.bossStarted) { this.debugTeleport(this.def.length - this.scale.width + 120); this.startBoss(); } }

  // ----------------------------------------------------------------- loop
  update(time: number, delta: number) {
    this.input_.update(time);
    if (this.input_.justPressed('mute')) this.audio.toggleMute();
    if (this.input_.justPressed('pause')) { this.togglePause(); return; }
    if (this.effects.frozen) {
      // hitstop: the world freezes but struck fighters shiver in place
      const now = performance.now();
      for (const f of [this.player, ...this.enemies, this.boss]) if (now < f.shakeUntil) f.sprite.x = f.x + (Math.random() - 0.5) * 7;
      return;
    }
    const dt = Math.min(delta, 50);

    this.player.update(time, dt);
    for (const e of this.enemies) e.update(time, dt);
    this.boss.update(time, dt);
    this.projectiles.update(dt / 1000);
    this.pickups.update(dt / 1000);
    this.weapons.update(dt / 1000);
    this.director.update(time);
    this.builder.update();

    // camera: follows progress to the right, never scrolls back, respects arena locks
    const w = this.scale.width;
    const p = this.player;
    if (!this.bossStarted) {
      // look ahead in the facing direction; exponential smoothing independent of the frame rate
      this.lookAhead = Phaser.Math.Linear(this.lookAhead, p.facing * 70 + p.vx * 0.12, 1 - Math.exp(-dt / 1000 * 3));
      const want = Phaser.Math.Clamp(p.x - w * 0.45 + this.lookAhead, this.lockMin, Math.min(this.lockMax - w, this.def.length - w));
      if (want > this.scrollX) this.scrollX += (want - this.scrollX) * (1 - Math.exp(-dt / 1000 * 5.5));
      // never let the hero leave the screen
      this.scrollX = Math.max(this.scrollX, Math.min(p.x - w + 90, this.def.length - w));
      if (this.director.locked) this.scrollX = Phaser.Math.Clamp(this.scrollX, this.lockMin, Math.max(this.lockMin, this.lockMax - w));
      if (!this.director.locked) { this.arena.xMin = this.scrollX; this.arena.xMax = this.def.length; }
    }
    this.cameras.main.setScroll(this.scrollX, 0);
    if (!this.director.locked && !this.bossStarted) this.arena.xMin = this.scrollX;

    // boss trigger
    if (!this.bossStarted && !this.director.running && p.x > this.def.boss.triggerX && p.alive) this.startBoss();
  }
}
