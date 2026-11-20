import type { Page } from '@playwright/test';

/** Access to the running Phaser game inside the page for state assertions. */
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

export async function startGame(page: Page, hero: 'bruno' | 'miyuki' = 'bruno') {
  trackErrors(page);
  await page.goto('/');
  await waitForScene(page, 'Menu');
  await page.waitForTimeout(400);
  await page.keyboard.press(hero === 'bruno' ? 'ArrowLeft' : 'ArrowRight');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'City');
  await page.waitForTimeout(900);
}

export interface Snapshot {
  x: number; y: number; vx: number; vy: number; state: string; anim: string; hp: number; energy: number; hero: string; coins: number; score: number;
  enemies: number; bossActive: boolean; bossHp: number; bossDone: boolean; finished: boolean; dead: boolean; frameH: number; spriteBottom: number;
}

export async function snapshot(page: Page): Promise<Snapshot> {
  return page.evaluate(() => {
    const g = (window as unknown as { santaGame: Phaser.Game }).santaGame;
    const c = g.scene.getScene('City') as unknown as {
      player: { feetX: number; feetY: number; body: { velocity: { x: number; y: number } }; state: string; sprite: { anims: { currentAnim: { key: string } | null }; getBounds: () => { bottom: number; height: number } }; hp: number; currentEnergy: number; hero: string; coins: number; score: number };
      enemies: { alive: boolean }[]; boss: { active: boolean; hp: number }; bossDone: boolean; finished: boolean; dead: boolean;
    };
    const p = c.player; const b = p.sprite.getBounds();
    return { x: p.feetX, y: p.feetY, vx: p.body.velocity.x, vy: p.body.velocity.y, state: p.state, anim: p.sprite.anims.currentAnim?.key ?? '', hp: p.hp, energy: p.currentEnergy, hero: p.hero, coins: p.coins, score: p.score,
      enemies: c.enemies.filter(e => e.alive).length, bossActive: c.boss.active, bossHp: c.boss.hp, bossDone: c.bossDone, finished: c.finished, dead: c.dead, frameH: b.height, spriteBottom: b.bottom };
  });
}

/** Debug helpers exposed by the game for automated runs (teleport, god mode). */
export async function debugCall(page: Page, fn: string, ...args: unknown[]) {
  return page.evaluate(([f, a]) => {
    const g = (window as unknown as { santaGame: Phaser.Game }).santaGame;
    const c = g.scene.getScene('City') as unknown as Record<string, (...x: unknown[]) => unknown>;
    return c[f](...(a as unknown[]));
  }, [fn, args] as const);
}

export async function hold(page: Page, key: string, ms: number) {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
}
