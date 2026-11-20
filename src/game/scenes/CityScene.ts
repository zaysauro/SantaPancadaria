import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, GRAVITY, type HeroId } from '../GameConfig';
import { STAGE_ONE, type LevelDef } from '../world/LevelData';
import { CityBuilder } from '../world/CityBuilder';
import { Checkpoints } from '../world/Checkpoints';
import { Player } from '../entities/Player';
import { Enemy } from '../entities/Enemy';
import { Boss } from '../entities/Boss';
import { ProjectileManager } from '../entities/Projectile';
import { PickupManager } from '../entities/Pickups';
import type { Fighter } from '../entities/Fighter';
import { InputManager } from '../controls/InputManager';
import { Effects } from '../fx/Effects';
import { DamageSystem } from '../combat/DamageSystem';
import { AudioManager } from '../audio/AudioManager';

export interface RunData { hero: HeroId; checkpoint: number; score: number; coins: number; startTime: number }

/** FASE 1 — CIDADE NEON gameplay scene. */
export class CityScene extends Phaser.Scene {
  level: LevelDef = STAGE_ONE;
  player!: Player;
  input_!: InputManager;
  effects!: Effects;
  damage!: DamageSystem;
  audio = AudioManager.get();
  solids!: Phaser.Physics.Arcade.StaticGroup;
  projectiles!: ProjectileManager;
  pickups!: PickupManager;
  city!: CityBuilder;
  checkpoints!: Checkpoints;
  enemies: Enemy[] = [];
  boss!: Boss;
  run!: RunData;
  bossStarted = false;
  bossDone = false;
  finished = false;
  dead = false;
  currentSegment = -1;
  private gates: Phaser.GameObjects.Image[] = [];
  private gateBodies: Phaser.GameObjects.Rectangle[] = [];
  private elapsedBase = 0;
  private lookX = 0;
  kills = 0;

  constructor() { super('City'); }

  get levelLength() { return this.level.length; }
  get elapsedMs() { return Date.now() - this.run.startTime; }

  init(data: Partial<RunData>) {
    this.run = { hero: data.hero ?? 'bruno', checkpoint: data.checkpoint ?? -1, score: data.score ?? 0, coins: data.coins ?? 0, startTime: data.startTime ?? Date.now() };
    this.enemies = []; this.bossStarted = false; this.bossDone = false; this.finished = false; this.dead = false; this.currentSegment = -1; this.kills = 0;
    this.gates = []; this.gateBodies = [];
  }

  create() {
    const L = this.level;
    this.physics.world.setBounds(0, -400, L.length, GAME_HEIGHT + 600);
    this.physics.world.gravity.y = GRAVITY;
    this.effects = new Effects(this);
    this.damage = new DamageSystem(this);
    this.input_ = new InputManager(this);
    this.solids = this.physics.add.staticGroup();
    this.city = new CityBuilder(this, L);
    this.city.build();

    const spawnX = this.run.checkpoint < 0 ? 120 : L.checkpoints[this.run.checkpoint] + 40;
    this.player = new Player(this, spawnX, L.groundY, this.run.hero, this.input_);
    this.player.score = this.run.score; this.player.coins = this.run.coins;
    this.physics.add.collider(this.player.obj, this.solids);

    this.projectiles = new ProjectileManager(this);
    this.physics.add.collider(this.projectiles.group, this.solids, undefined, (p) => !((p as Phaser.GameObjects.Sprite).getData('spec')?.groundHug));
    this.pickups = new PickupManager(this);
    for (const p of L.pickups) if (p.x > spawnX + 60 || p.kind !== 'coin') this.pickups.place(p.x, p.y, p.kind ?? 'coin');

    for (const e of L.enemies) {
      if (e.x < spawnX - 150) continue;
      const en = new Enemy(this, e.x, e.y ?? L.groundY, e.kind, e.min ?? e.x - 150, e.max ?? e.x + 150);
      this.physics.add.collider(en.obj, this.solids);
      this.enemies.push(en);
    }
    this.boss = new Boss(this, L.boss.spawnX, L.groundY);
    this.physics.add.collider(this.boss.obj, this.solids);

    // boss gates (closed later)
    for (const gx of [L.boss.gateIn, L.boss.gateOut]) {
      const g = this.add.image(gx, L.groundY - 170, 'props', 'gate').setOrigin(0.5, 0).setDepth(DEPTH.foreground).setAlpha(0);
      g.y = L.groundY - 400;
      this.gates.push(g);
      const b = this.add.rectangle(gx, L.groundY - 85, 24, 170).setVisible(false);
      this.physics.add.existing(b, true);
      (b.body as Phaser.Physics.Arcade.StaticBody).enable = false;
      this.gateBodies.push(b);
    }
    this.physics.add.collider(this.player.obj, this.gateBodies);
    this.physics.add.collider(this.boss.obj, this.gateBodies);

    this.checkpoints = new Checkpoints(this, L.checkpoints, L.groundY, this.run.checkpoint);

    // camera
    const cam = this.cameras.main;
    cam.setBounds(0, 0, L.length, GAME_HEIGHT);
    cam.startFollow(this.player.obj, true, 0.09, 0.12);
    cam.setDeadzone(90, 60);
    cam.setFollowOffset(0, 30);
    cam.fadeIn(400, 0, 0, 0);
    cam.setRoundPixels(true);

    this.scene.launch('UI');
    this.audio.playMusic('city');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.scene.stop('UI'); });

    // exit sign
    this.add.text(L.exitX, L.groundY - 220, 'SAÍDA →', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '28px', color: '#ffd84a', stroke: '#140a2a', strokeThickness: 6 }).setOrigin(0.5).setDepth(DEPTH.decor + 2);
  }

  // ----------------------------------------------------------------- helpers used by entities
  hostiles(): Fighter[] {
    const list: Fighter[] = this.enemies.filter(e => e.alive);
    if (this.boss.active && this.boss.alive) list.push(this.boss);
    return list;
  }
  hasGroundAt(x: number, y: number) { return this.city.hasGroundAt(x, y); }
  groundTopAt(x: number) { return this.city.groundTopAt(x); }
  removeEnemy(e: Enemy) { this.enemies = this.enemies.filter(x => x !== e); }

  onEnemyKilled(e: Enemy) {
    this.kills++;
    this.player.score += e.stats.score;
    this.effects.floatText(e.feetX, e.feetY - 120, `+${e.stats.score}`, '#ffffff', 20);
    const n = Phaser.Math.Between(e.stats.coinDrop[0], e.stats.coinDrop[1]);
    const extra = Math.random() < 0.12 ? 'heart' : Math.random() < 0.18 ? 'energy' : undefined;
    this.pickups.burst(e.feetX, e.feetY, n, extra);
    this.effects.burst(e.feetX, e.feetY - 60, 0xffb060, 10, 200);
  }

  onCheckpoint(index: number) {
    this.run = { ...this.run, checkpoint: index, score: this.player.score, coins: this.player.coins };
    this.events.emit('toast', 'CHECKPOINT');
    this.player.heal(25);
  }

  onPlayerDied() {
    if (this.dead) return;
    this.dead = true;
    this.audio.stopMusic();
    this.time.delayedCall(500, () => {
      this.scene.pause();
      this.scene.launch('GameOver', { run: this.run, hero: this.player.hero });
    });
  }

  onBossDefeated(boss: Boss) {
    this.bossDone = true;
    this.player.score += 3000;
    this.audio.playMusic('victory');
    this.effects.shake(0.01, 400);
    this.cameras.main.zoomTo(1.18, 600, 'Sine.easeOut');
    this.time.timeScale = 0.35; this.physics.world.timeScale = 2.2; this.anims.globalTimeScale = 0.4;
    this.time.delayedCall(260, () => { this.time.timeScale = 1; this.physics.world.timeScale = 1; this.anims.globalTimeScale = 1; });
    const burst = this.time.addEvent({ delay: 180, repeat: 10, callback: () => this.effects.burst(boss.feetX + Phaser.Math.Between(-50, 50), boss.feetY - Phaser.Math.Between(20, 140), Phaser.Math.RND.pick([0xff3fa4, 0x2ee6ff, 0xffd84a]), 18, 260) });
    void burst;
    this.events.emit('toast', 'DOM NEON DERROTADO!');
    this.player.setCutscene(true);
    this.time.delayedCall(900, () => { this.player.startVictory(); this.audio.play('victory'); });
    this.time.delayedCall(3200, () => {
      this.cameras.main.zoomTo(1, 500);
      this.player.setState('idle');
      this.openGates();
      this.events.emit('toast', 'SIGA PARA A SAÍDA →');
      this.cameras.main.setBounds(0, 0, this.level.length, GAME_HEIGHT);
    });
    this.time.delayedCall(2500, () => { boss.sprite.setAlpha(0.9); this.tweens.add({ targets: boss.sprite, alpha: 0, duration: 1500 }); });
  }

  private closeGates() {
    this.gates.forEach((g, i) => {
      g.setAlpha(1);
      this.tweens.add({ targets: g, y: this.level.groundY - 170, duration: 450, ease: 'Bounce.Out', onComplete: () => { (this.gateBodies[i].body as Phaser.Physics.Arcade.StaticBody).enable = true; this.effects.dust(g.x, this.level.groundY, 1, 1.3); } });
    });
    this.audio.play('slam');
  }
  private openGates() {
    this.gates.forEach((g, i) => {
      (this.gateBodies[i].body as Phaser.Physics.Arcade.StaticBody).enable = false;
      this.tweens.add({ targets: g, y: this.level.groundY - 400, alpha: 0, duration: 700 });
    });
  }

  private startBoss() {
    this.bossStarted = true;
    const B = this.level.boss;
    this.closeGates();
    this.cameras.main.setBounds(B.gateIn - 40, 0, B.gateOut - B.gateIn + 80, GAME_HEIGHT);
    this.audio.playMusic('boss');
    this.boss.enter(B.gateIn + 30, B.gateOut - 30);
    this.events.emit('boss-start', this.boss);
    this.events.emit('toast', 'DOM NEON');
  }

  private finish() {
    if (this.finished) return;
    this.finished = true;
    this.player.setCutscene(true);
    this.cameras.main.fadeOut(600, 0, 0, 0);
    this.time.delayedCall(650, () => {
      this.scene.stop('UI');
      this.scene.start('Victory', { score: this.player.score, coins: this.player.coins, totalCoins: this.pickups.total + this.run.coins, time: this.elapsedMs, hero: this.player.hero, kills: this.kills });
    });
  }

  /** Test hooks (used by Playwright): move the player and toggle invulnerability. */
  debugTeleport(x: number, y?: number) { const fy = y ?? this.level.groundY; this.player.obj.setPosition(x, fy - this.player.body.height / 2); this.player.body.reset(x, fy - this.player.body.height / 2); this.cameras.main.centerOn(x, 300); }
  debugGod(on: boolean) { this.player.invulnerableUntil = on ? Number.MAX_SAFE_INTEGER : 0; }
  debugKillEnemies() { for (const e of [...this.enemies]) { e.hp = 0; e.alive = false; this.removeEnemy(e); e.destroy(); } }
  debugDamageBoss(v: number) { if (this.boss.active) { this.boss.invulnerableUntil = 0; this.boss.takeHit({ damage: v, knockback: 100, launch: -50, heavy: false, dir: -1, hitstop: 0, source: null, sfx: 'hit', point: { x: this.boss.feetX, y: this.boss.feetY - 60 } }); } }

  restartFromCheckpoint() { this.scene.start('City', { ...this.run, hero: this.player.hero }); }
  restartStage() { this.scene.start('City', { hero: this.player.hero, checkpoint: -1, score: 0, coins: 0, startTime: Date.now() }); }

  // ----------------------------------------------------------------- loop
  update(time: number, delta: number) {
    this.input_.update(time);
    if (this.input_.justPressed('mute')) this.audio.toggleMute();
    if (this.input_.justPressed('restart') && (this.dead || this.finished)) { this.restartFromCheckpoint(); return; }

    this.player.update(time, delta);
    for (const e of this.enemies) {
      // only simulate enemies near the camera to keep 60fps on phones
      if (Math.abs(e.feetX - this.player.feetX) < 1300 || !e.alive) e.update(time); else e.syncSprite();
    }
    this.boss.update(time);
    this.projectiles.update();
    this.city.update(delta);
    this.checkpoints.update(this.player.feetX);

    // camera look-ahead
    const vx = this.player.body.velocity.x;
    const target = Phaser.Math.Clamp(vx * 0.28, -140, 140) + this.player.facing * 30;
    this.lookX = Phaser.Math.Linear(this.lookX, target, 0.06);
    this.cameras.main.setFollowOffset(-this.lookX, 30);

    // segment banners
    const seg = this.level.segments.findIndex(s => this.player.feetX >= s.from && this.player.feetX < s.to);
    if (seg !== this.currentSegment && seg >= 0) { this.currentSegment = seg; this.events.emit('segment', this.level.segments[seg].name); }

    // boss trigger & exit
    if (!this.bossStarted && this.player.feetX > this.level.boss.triggerX && this.player.alive) this.startBoss();
    if (this.bossDone && !this.finished && this.player.feetX > this.level.exitX) this.finish();

    // pits
    if (this.player.alive && this.player.feetY > GAME_HEIGHT + 60) { this.player.killByPit(); this.onPlayerDied(); }
    for (const e of this.enemies) if (e.alive && e.feetY > GAME_HEIGHT + 80) { e.hp = 0; e.alive = false; this.removeEnemy(e); e.destroy(); }
    // keep the boss inside the arena
    if (this.boss.active && this.boss.alive) {
      const B = this.level.boss;
      if (this.boss.feetX < B.gateIn + 40) this.boss.obj.x = B.gateIn + 40;
      if (this.boss.feetX > B.gateOut - 40) this.boss.obj.x = B.gateOut - 40;
    }
  }
}
