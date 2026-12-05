import type { Page } from '@playwright/test';

export async function waitForScene(page: Page, key: string, timeout = 30000) {
  await page.waitForFunction((k) => {
    const g = (window as unknown as { santaGame?: { scene: { isActive: (s: string) => boolean } } }).santaGame;
    return !!g && g.scene.isActive(k);
  }, key, { timeout });
}

export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => { errors.push(e.message + '\n' + (e.stack ?? '')); console.log('PAGEERROR', e.message, e.stack); });
  page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('CONSOLE', m.text()); } });
  return errors;
}

/** Starts directly in a stage (the preload scene honours ?stage=&hero=). */
export async function startStage(page: Page, stage = 1, hero: 'bruno' | 'miyuki' = 'bruno') {
  trackErrors(page);
  await page.goto(`/?stage=${stage}&hero=${hero}`);
  await waitForScene(page, 'Stage');
  await page.waitForTimeout(900);
}

export async function startFromMenu(page: Page, hero: 'bruno' | 'miyuki' = 'bruno') {
  trackErrors(page);
  await page.goto('/');
  await waitForScene(page, 'Menu');
  await page.waitForTimeout(400);
  await page.keyboard.press(hero === 'bruno' ? 'ArrowLeft' : 'ArrowRight');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'Stage');
  await page.waitForTimeout(900);
}

export interface Snapshot {
  x: number; z: number; h: number; vx: number; vz: number; state: string; anim: string; hp: number; energy: number; hero: string; coins: number; score: number; lives: number; weapon: string | null;
  enemies: number; destructibles: number; weaponsOnFloor: number; bossActive: boolean; bossHp: number; bossMaxHp: number; bossStage: number; bossDone: boolean; finished: boolean; dead: boolean; locked: boolean; scrollX: number; spriteBottom: number; frameH: number;
}

export async function snapshot(page: Page): Promise<Snapshot> {
  return page.evaluate(() => {
    const g = (window as unknown as { santaGame: Phaser.Game }).santaGame;
    const c = g.scene.getScene('Stage') as unknown as {
      player: { x: number; z: number; h: number; vx: number; vz: number; state: string; sprite: { anims: { currentAnim: { key: string } | null }; getBounds: () => { bottom: number; height: number } }; hp: number; currentEnergy: number; hero: string; coins: number; score: number; weapon: { kind: string } | null };
      enemies: { alive: boolean }[]; destructibles: { alive: boolean }[]; weapons: { list: unknown[] }; boss: { active: boolean; hp: number; maxHp: number; stageIndex: number }; bossDone: boolean; finished: boolean; dead: boolean; lives: number; director: { locked: boolean }; cameras: { main: { scrollX: number } };
    };
    const p = c.player; const b = p.sprite.getBounds();
    return { x: p.x, z: p.z, h: p.h, vx: p.vx, vz: p.vz, state: p.state, anim: p.sprite.anims.currentAnim?.key ?? '', hp: p.hp, energy: p.currentEnergy, hero: p.hero, coins: p.coins, score: p.score, lives: c.lives, weapon: p.weapon?.kind ?? null,
      enemies: c.enemies.filter(e => e.alive).length, destructibles: c.destructibles.filter(d => d.alive).length, weaponsOnFloor: c.weapons.list.length, bossActive: c.boss.active, bossHp: c.boss.hp, bossMaxHp: c.boss.maxHp, bossStage: c.boss.stageIndex, bossDone: c.bossDone, finished: c.finished, dead: c.dead, locked: c.director.locked, scrollX: c.cameras.main.scrollX, spriteBottom: b.bottom, frameH: b.height };
  });
}

export async function debugCall(page: Page, fn: string, ...args: unknown[]) {
  return page.evaluate(([f, a]) => {
    const g = (window as unknown as { santaGame: Phaser.Game }).santaGame;
    const c = g.scene.getScene('Stage') as unknown as Record<string, (...x: unknown[]) => unknown>;
    return c[f](...(a as unknown[]));
  }, [fn, args] as const);
}

export async function setPlayer(page: Page, patch: Record<string, unknown>) {
  await page.evaluate((pt) => { const g = (window as unknown as { santaGame: Phaser.Game }).santaGame; const c = g.scene.getScene('Stage') as unknown as { player: Record<string, unknown> & { energy: Record<string, number> } }; for (const [k, v] of Object.entries(pt)) { if (k === 'energy') { c.player.energy.bruno = v as number; c.player.energy.miyuki = v as number; } else c.player[k] = v; } }, patch);
}

export async function hold(page: Page, key: string, ms: number) {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
}

/** Holds a direction until the player passes x (game time, not wall time, decides how far a walk goes). */
export async function walkTo(page: Page, x: number, key = 'KeyD', maxMs = 5000) {
  await page.keyboard.down(key);
  await page.waitForFunction((tx) => (((window as unknown as { santaGame: Phaser.Game }).santaGame.scene.getScene('Stage') as unknown as { player: { x: number } }).player.x >= tx), x, { timeout: maxMs }).catch(() => undefined);
  await page.keyboard.up(key);
}

/** Walks the player next to the nearest live enemy on its lane and punches until it dies (or gives up). */
export async function fightNearestEnemy(page: Page, maxIters = 60) {
  for (let i = 0; i < maxIters; i++) {
    const s = await snapshot(page);
    if (s.enemies === 0) return true;
    const e = await page.evaluate(() => { const g = (window as unknown as { santaGame: Phaser.Game }).santaGame; const c = g.scene.getScene('Stage') as unknown as { enemies: { alive: boolean; x: number; z: number; hp: number }[] }; const a = c.enemies.filter(e => e.alive)[0]; return a ? { x: a.x, z: a.z, hp: a.hp } : null; });
    if (!e) return true;
    const dx = e.x - s.x, dz = e.z - s.z;
    if (Math.abs(dz) > 14) { await hold(page, dz > 0 ? 'KeyS' : 'KeyW', Math.min(260, Math.abs(dz) * 6)); continue; }
    if (Math.abs(dx) > 60) { await hold(page, dx > 0 ? 'KeyD' : 'KeyA', Math.min(300, Math.abs(dx) * 3)); continue; }
    await page.keyboard.press(dx > 0 ? 'KeyD' : 'KeyA');
    await page.keyboard.press('KeyJ'); await page.waitForTimeout(140); await page.keyboard.press('KeyJ'); await page.waitForTimeout(140); await page.keyboard.press('KeyJ'); await page.waitForTimeout(520);
  }
  return (await snapshot(page)).enemies === 0;
}
