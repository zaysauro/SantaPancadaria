import Phaser from 'phaser';
import type { StageScene } from '../scenes/StageScene';
import type { WaveDef, SpawnDef } from './StageDefs';
import type { Enemy } from '../entities/Enemy';
import type { EnemyKind } from '../config/EnemyConfig';

/**
 * Runs the encounters of a stage: triggers waves by player progress, locks the
 * camera to an arena, spawns reinforcements under an on-screen cap, hands out
 * attack slots (at most two enemies swing at once) and raises the GO arrow
 * when a fight is cleared.
 */
export class ArenaDirector {
  private waves: WaveDef[];
  private waveIndex = 0;
  private queue: SpawnDef[] = [];
  private spawnAt = 0;
  private maxActive = 4;
  private slots = new Set<Enemy>();
  readonly MAX_SLOTS = 2;
  running = false;
  bossRunning = false;

  constructor(private scene: StageScene) { this.waves = scene.def.waves; }

  get locked() { return this.running || this.bossRunning; }

  update(time: number) {
    const s = this.scene, p = s.player;
    if (!this.running && !this.bossRunning && this.waveIndex < this.waves.length && p.x >= this.waves[this.waveIndex].x) this.startWave(this.waves[this.waveIndex++]);
    if (this.running) {
      if (this.queue.length && time >= this.spawnAt && s.enemies.filter(e => e.alive).length < this.maxActive) {
        const sp = this.queue.shift()!;
        this.spawn(sp.kind, sp.side ?? (Math.random() < 0.5 ? 'left' : 'right'));
        this.spawnAt = time + Math.max(350, this.queue[0]?.delay ?? 500);
      }
      if (!this.queue.length && s.enemies.every(e => !e.alive)) this.clearWave();
    }
    for (const e of [...this.slots]) if (!e.alive || !s.enemies.includes(e)) this.slots.delete(e);
  }

  private startWave(w: WaveDef) {
    const s = this.scene;
    this.running = true;
    this.maxActive = w.maxActive ?? 4;
    this.queue = [...w.spawns];
    this.spawnAt = s.time.now + 300;
    s.lockArena();
    s.events.emit('wave-start', w);
    if (w.label) s.events.emit('toast', w.label.toUpperCase());
  }

  private clearWave() {
    this.running = false;
    this.scene.unlockArena();
    this.scene.events.emit('wave-clear');
    this.scene.audio.play('go');
  }

  spawn(kind: EnemyKind, side: 'left' | 'right') {
    const s = this.scene, a = s.arena;
    const x = side === 'right' ? a.xMax + 60 : a.xMin - 60;
    const z = Phaser.Math.Between(a.zMin + 10, a.zMax - 10);
    return s.spawnEnemy(kind, x, z);
  }

  summon(kind: EnemyKind, n: number) {
    if (this.scene.enemies.filter(e => e.alive).length >= 4) return;
    for (let i = 0; i < n; i++) this.spawn(kind, i % 2 ? 'left' : 'right');
  }

  requestSlot(e: Enemy) {
    if (this.slots.has(e)) return true;
    if (this.slots.size >= this.MAX_SLOTS) return false;
    this.slots.add(e); return true;
  }
  releaseSlot(e: Enemy) { this.slots.delete(e); }

  skipWave() { this.queue = []; }
  get remainingWaves() { return this.waves.length - this.waveIndex + (this.running ? 1 : 0); }
}
