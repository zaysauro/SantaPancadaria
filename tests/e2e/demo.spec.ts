import { test } from '@playwright/test';
import { startStage, debugCall, hold, fightNearestEnemy, setPlayer, snapshot, waitForScene } from './helpers';

/** Short recorded runs (webm) used as delivery videos. */
test.use({ video: { mode: 'on', size: { width: 960, height: 540 } }, viewport: { width: 960, height: 540 } });
test.describe('Vídeos de demonstração', () => {

  test('video_bruno_andando_e_lutando', async ({ page }) => {
    await startStage(page, 1, 'bruno');
    await hold(page, 'KeyD', 800); await hold(page, 'KeyS', 300); await hold(page, 'KeyD', 1000);
    await page.waitForTimeout(1500);
    await debugCall(page, 'debugGod', true);
    await fightNearestEnemy(page, 80);
    await page.waitForTimeout(1500);
  });

  test('video_miyuki_andando_e_lutando', async ({ page }) => {
    await startStage(page, 4, 'miyuki');
    await hold(page, 'KeyD', 900); await hold(page, 'KeyW', 300); await hold(page, 'KeyD', 1000);
    await page.waitForTimeout(1500);
    await debugCall(page, 'debugGod', true);
    await setPlayer(page, { energy: 100 });
    await page.keyboard.press('KeyK'); await page.waitForTimeout(900);
    await fightNearestEnemy(page, 80);
    await page.waitForTimeout(1500);
  });

  test('video_objetos_destruidos_e_armas', async ({ page }) => {
    await startStage(page, 2, 'bruno');
    await debugCall(page, 'debugGod', true);
    await debugCall(page, 'debugTeleport', 360, 430); await page.waitForTimeout(500);
    for (let i = 0; i < 6; i++) { await page.keyboard.press('KeyJ'); await page.waitForTimeout(330); }
    await hold(page, 'KeyS', 400); await hold(page, 'KeyD', 200);
    for (let i = 0; i < 6; i++) { await page.keyboard.press('KeyJ'); await page.waitForTimeout(330); }
    await page.waitForTimeout(800);
    const w = await page.evaluate(() => { const g = (window as unknown as { santaGame: Phaser.Game }).santaGame; const c = g.scene.getScene('Stage') as unknown as { weapons: { list: { x: number; z: number }[] } }; const l = c.weapons.list[0]; return l ? { x: l.x, z: l.z } : null; });
    if (w) { await debugCall(page, 'debugTeleport', w.x - 6, w.z); await page.waitForTimeout(500); await page.keyboard.press('KeyJ'); await page.waitForTimeout(500); await hold(page, 'KeyD', 1200); await page.waitForTimeout(1500); await fightNearestEnemy(page, 40); }
    await page.waitForTimeout(1200);
  });

  test('video_luta_contra_chefe', async ({ page }) => {
    await startStage(page, 3, 'miyuki');
    await debugCall(page, 'debugGod', true);
    await debugCall(page, 'debugStartBoss');
    await page.waitForTimeout(3500);
    for (let i = 0; i < 40; i++) {
      const s = await snapshot(page);
      const b = await page.evaluate(() => { const g = (window as unknown as { santaGame: Phaser.Game }).santaGame; const c = g.scene.getScene('Stage') as unknown as { boss: { x: number; z: number } }; return { x: c.boss.x, z: c.boss.z }; });
      const dx = b.x - s.x, dz = b.z - s.z;
      if (Math.abs(dz) > 14) await hold(page, dz > 0 ? 'KeyS' : 'KeyW', 200);
      else if (Math.abs(dx) > 70) await hold(page, dx > 0 ? 'KeyD' : 'KeyA', 250);
      else { await page.keyboard.press('KeyJ'); await page.waitForTimeout(150); await page.keyboard.press('KeyJ'); await page.waitForTimeout(150); await page.keyboard.press('KeyJ'); await page.waitForTimeout(500); }
      if (i % 8 === 7) await debugCall(page, 'debugDamageBoss', 60);
    }
    for (let i = 0; i < 8; i++) { await debugCall(page, 'debugDamageBoss', 60); await page.waitForTimeout(150); }
    await page.waitForTimeout(4500);
  });

  test('video_transicao_entre_fases', async ({ page }) => {
    await startStage(page, 1, 'bruno');
    await debugCall(page, 'debugGod', true);
    await debugCall(page, 'debugStartBoss');
    await page.waitForTimeout(2500);
    for (let i = 0; i < 14; i++) { await debugCall(page, 'debugDamageBoss', 40); await page.waitForTimeout(120); }
    await waitForScene(page, 'StageClear', 15000);
    await page.waitForTimeout(2500);
    await page.keyboard.press('Enter');
    await waitForScene(page, 'Stage');
    await page.waitForTimeout(2500);
    await hold(page, 'KeyD', 1500);
    await page.waitForTimeout(1500);
  });
});
