import { test, expect, type Page } from '@playwright/test';
import { startGame, snapshot, debugCall, hold, waitForScene } from './helpers';

const SHOT = (name: string) => ({ path: `art/screenshots/${name}.png` });
const GROUND = 480;

async function setEnergy(page: Page, v: number) {
  await page.evaluate((val) => { const g = (window as unknown as { santaGame: Phaser.Game }).santaGame; const c = g.scene.getScene('City') as unknown as { player: { energy: Record<string, number> } }; c.player.energy.bruno = val; c.player.energy.miyuki = val; }, v);
}
async function setHp(page: Page, v: number) {
  await page.evaluate((val) => { const g = (window as unknown as { santaGame: Phaser.Game }).santaGame; const c = g.scene.getScene('City') as unknown as { player: { hp: number } }; c.player.hp = val; }, v);
}

test.describe('Santa Pancadaria — Fase 1', () => {
  test('menu carrega e inicia a fase com Bruno em pé no chão', async ({ page }) => {
    await page.goto('/');
    await waitForScene(page, 'Menu');
    await page.waitForTimeout(600);
    await page.screenshot(SHOT('01_menu'));
    await page.keyboard.press('Enter');
    await waitForScene(page, 'City');
    await page.waitForTimeout(1200);
    const s = await snapshot(page);
    expect(s.hero).toBe('bruno');
    expect(s.state).toBe('idle');
    expect(s.anim).toBe('bruno-idle');
    expect(Math.abs(s.y - GROUND)).toBeLessThan(3);
    expect(Math.abs(s.spriteBottom - GROUND)).toBeLessThan(6); // feet visible, on the floor
    expect(s.frameH).toBeGreaterThan(100);
    await page.screenshot(SHOT('02_bruno_idle'));
  });

  test('movimentação: andar, correr, parar e pular', async ({ page }) => {
    await startGame(page, 'bruno');
    const s0 = await snapshot(page);
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(180);
    const sWalk = await snapshot(page);
    expect(sWalk.vx).toBeGreaterThan(40);
    expect(['bruno-walk', 'bruno-run']).toContain(sWalk.anim);
    await page.screenshot(SHOT('03_bruno_walk'));
    await page.waitForTimeout(700);
    const sRun = await snapshot(page);
    expect(sRun.vx).toBeGreaterThan(250);
    expect(sRun.anim).toBe('bruno-run');
    expect(Math.abs(sRun.spriteBottom - GROUND)).toBeLessThan(8);
    await page.screenshot(SHOT('04_bruno_run'));
    await page.keyboard.up('KeyD');
    await page.waitForTimeout(600);
    const sStop = await snapshot(page);
    expect(Math.abs(sStop.vx)).toBeLessThan(5);
    expect(sStop.x).toBeGreaterThan(s0.x + 150);
    expect(sStop.state).toBe('idle');
    // jump
    await page.keyboard.down('Space');
    await page.waitForTimeout(120);
    const sJump = await snapshot(page);
    expect(sJump.vy).toBeLessThan(-200);
    expect(sJump.state).toBe('air');
    expect(['bruno-jump', 'bruno-jump_start']).toContain(sJump.anim);
    await page.screenshot(SHOT('05_bruno_jump'));
    await page.keyboard.up('Space');
    await page.waitForTimeout(900);
    const sLand = await snapshot(page);
    expect(Math.abs(sLand.y - GROUND)).toBeLessThan(3);
    expect(['idle', 'land']).toContain(sLand.state);
  });

  test('dash tem velocidade alta, duração limitada e cooldown', async ({ page }) => {
    await startGame(page, 'bruno');
    await page.keyboard.press('ShiftLeft');
    await page.waitForTimeout(60);
    const sDash = await snapshot(page);
    expect(sDash.state).toBe('dash');
    expect(sDash.vx).toBeGreaterThan(500);
    await page.screenshot(SHOT('06_bruno_dash'));
    await page.waitForTimeout(400);
    const after = await snapshot(page);
    expect(after.state).not.toBe('dash');
    await page.keyboard.press('ShiftLeft');
    await page.waitForTimeout(40);
    expect((await snapshot(page)).state).not.toBe('dash'); // still cooling down
  });

  test('combo de socos e golpe pesado', async ({ page }) => {
    await startGame(page, 'bruno');
    await page.keyboard.press('KeyJ');
    await page.waitForTimeout(90);
    const s1 = await snapshot(page);
    expect(s1.state).toBe('attack');
    expect(s1.anim.startsWith('bruno-punch')).toBeTruthy();
    await page.screenshot(SHOT('07_bruno_punch'));
    await page.waitForTimeout(150);
    await page.keyboard.press('KeyJ');
    await page.waitForTimeout(260);
    await page.keyboard.press('KeyJ');
    await page.waitForTimeout(300);
    const s3 = await snapshot(page);
    expect(s3.anim.startsWith('bruno-heavy')).toBeTruthy();
    await page.screenshot(SHOT('08_bruno_heavy'));
    await page.waitForTimeout(700);
    expect((await snapshot(page)).state).toBe('idle'); // never stuck in the attack pose
  });

  test('especial consome energia; sem energia usa o golpe alternativo', async ({ page }) => {
    await startGame(page, 'bruno');
    await setEnergy(page, 100);
    await page.keyboard.press('KeyK');
    await page.waitForTimeout(350);
    const s = await snapshot(page);
    expect(s.state).toBe('special');
    expect(s.energy).toBeLessThan(60);
    await page.screenshot(SHOT('09_bruno_special'));
    await page.waitForTimeout(900);
    await setEnergy(page, 0);
    await page.keyboard.press('KeyK');
    await page.waitForTimeout(120);
    const s2 = await snapshot(page);
    expect(s2.state).toBe('attack');
    expect(s2.anim.startsWith('bruno-heavy')).toBeTruthy();
  });

  test('troca de personagem preserva posição e troca sprites/atributos', async ({ page }) => {
    await startGame(page, 'bruno');
    await hold(page, 'KeyD', 400);
    await page.waitForTimeout(400);
    const before = await snapshot(page);
    await page.keyboard.press('KeyT');
    await page.waitForTimeout(150);
    const after = await snapshot(page);
    expect(after.hero).toBe('miyuki');
    expect(Math.abs(after.x - before.x)).toBeLessThan(4);
    expect(Math.abs(after.y - GROUND)).toBeLessThan(3);
    expect(after.anim).toBe('miyuki-idle');
    await page.screenshot(SHOT('10_miyuki_idle'));
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(250);
    const w = await snapshot(page);
    expect(['miyuki-walk', 'miyuki-run']).toContain(w.anim);
    await page.screenshot(SHOT('11_miyuki_walk'));
    await page.waitForTimeout(500);
    const r = await snapshot(page);
    expect(r.vx).toBeGreaterThan(300); // Miyuki is faster
    await page.keyboard.up('KeyD');
    await page.waitForTimeout(500);
    await page.keyboard.press('KeyJ');
    await page.waitForTimeout(80);
    expect((await snapshot(page)).anim.startsWith('miyuki-punch')).toBeTruthy();
    await page.screenshot(SHOT('12_miyuki_punch'));
    await page.waitForTimeout(600);
    await page.waitForTimeout(100);
    await page.keyboard.press('KeyJ'); await page.waitForTimeout(150); await page.keyboard.press('KeyJ'); await page.waitForTimeout(150); await page.keyboard.press('KeyJ'); await page.waitForTimeout(330);
    expect((await snapshot(page)).anim.startsWith('miyuki-kick')).toBeTruthy();
    await page.screenshot(SHOT('13_miyuki_kick'));
    await page.waitForTimeout(600);
    await page.keyboard.down('Space'); await page.waitForTimeout(140);
    expect((await snapshot(page)).state).toBe('air');
    await page.screenshot(SHOT('14_miyuki_jump'));
    await page.keyboard.up('Space');
    await setEnergy(page, 100);
    await page.waitForTimeout(800);
    await page.keyboard.press('KeyK');
    await page.waitForTimeout(300);
    expect((await snapshot(page)).state).toBe('special');
    await page.screenshot(SHOT('15_miyuki_special'));
  });

  test('moedas são coletadas e contabilizadas', async ({ page }) => {
    await startGame(page, 'bruno');
    const c0 = (await snapshot(page)).coins;
    await hold(page, 'KeyD', 1300);
    await page.waitForTimeout(400);
    const s = await snapshot(page);
    expect(s.coins).toBeGreaterThan(c0);
    expect(s.score).toBeGreaterThan(0);
  });

  test('inimigos reagem a dano e são derrotados; jogador recebe dano', async ({ page }) => {
    await startGame(page, 'bruno');
    await debugCall(page, 'debugGod', true);
    await debugCall(page, 'debugTeleport', 700);
    await page.waitForTimeout(700);
    const n0 = (await snapshot(page)).enemies;
    let killed = false;
    for (let i = 0; i < 40 && !killed; i++) {
      // face the enemy and attack
      const s = await snapshot(page);
      const ex = await page.evaluate(() => { const g = (window as unknown as { santaGame: Phaser.Game }).santaGame; const c = g.scene.getScene('City') as unknown as { enemies: { alive: boolean; feetX: number }[] }; const e = c.enemies.filter(e => e.alive)[0]; return e ? e.feetX : null; });
      if (ex === null) { killed = true; break; }
      const dir = ex > s.x ? 'KeyD' : 'KeyA';
      if (Math.abs(ex - s.x) > 70) await hold(page, dir, 120); else { await page.keyboard.press(dir); await page.keyboard.press('KeyJ'); await page.waitForTimeout(320); }
      if (i === 6) await page.screenshot(SHOT('16_combate'));
      if ((await snapshot(page)).enemies < n0) killed = true;
    }
    expect(killed).toBeTruthy();
    // now take damage
    await debugCall(page, 'debugGod', false);
    await debugCall(page, 'debugTeleport', 1150);
    const hp0 = (await snapshot(page)).hp;
    let hurt = false;
    for (let i = 0; i < 30 && !hurt; i++) { await page.waitForTimeout(300); hurt = (await snapshot(page)).hp < hp0; }
    expect(hurt).toBeTruthy();
    await page.screenshot(SHOT('17_dano'));
  });

  test('checkpoint, morte, game over e continuar do checkpoint', async ({ page }) => {
    await startGame(page, 'bruno');
    await debugCall(page, 'debugTeleport', 1990);
    await page.waitForTimeout(600);
    const cp = await page.evaluate(() => { const g = (window as unknown as { santaGame: Phaser.Game }).santaGame; return (g.scene.getScene('City') as unknown as { run: { checkpoint: number } }).run.checkpoint; });
    expect(cp).toBe(0);
    await setHp(page, 1);
    await debugCall(page, 'debugTeleport', 2190);
    let dead = false;
    for (let i = 0; i < 40 && !dead; i++) { await page.waitForTimeout(300); dead = (await snapshot(page)).dead; }
    expect(dead).toBeTruthy();
    await waitForScene(page, 'GameOver');
    await page.waitForTimeout(500);
    await page.screenshot(SHOT('18_game_over'));
    await page.keyboard.press('KeyR');
    await waitForScene(page, 'City');
    await page.waitForTimeout(900);
    const s = await snapshot(page);
    expect(s.hp).toBe(100);
    expect(s.x).toBeGreaterThan(1900); // respawned at checkpoint 1
    expect(s.x).toBeLessThan(2100);
  });

  test('chefe: entrada, barra de vida, derrota, saída e tela de vitória', async ({ page }) => {
    await startGame(page, 'miyuki');
    await debugCall(page, 'debugGod', true);
    await debugCall(page, 'debugKillEnemies');
    await debugCall(page, 'debugTeleport', 6100);
    await page.waitForTimeout(2500);
    let s = await snapshot(page);
    expect(s.bossActive).toBeTruthy();
    await page.screenshot(SHOT('19_chefe_entrada'));
    // fight a bit for real
    for (let i = 0; i < 12; i++) { await page.keyboard.press('KeyJ'); await page.waitForTimeout(260); }
    await page.waitForTimeout(1500);
    await page.screenshot(SHOT('20_chefe_luta'));
    for (let i = 0; i < 16; i++) { await debugCall(page, 'debugDamageBoss', 40); await page.waitForTimeout(200); }
    await page.waitForTimeout(1200);
    s = await snapshot(page);
    expect(s.bossDone).toBeTruthy();
    await page.screenshot(SHOT('21_chefe_derrotado'));
    await page.waitForTimeout(3500);
    await debugCall(page, 'debugTeleport', 7600);
    await hold(page, 'KeyD', 2500);
    await waitForScene(page, 'Victory');
    await page.waitForTimeout(1800);
    await page.screenshot(SHOT('22_vitoria'));
    await page.keyboard.press('KeyR');
    await waitForScene(page, 'City');
  });

  test('fase inteira é percorrível a pé até a arena do chefe (sem buracos intransponíveis)', async ({ page }) => {
    await startGame(page, 'bruno');
    await debugCall(page, 'debugGod', true);
    await debugCall(page, 'debugKillEnemies');
    // walk + jump through the level; jump when a pit is close
    const pits = [2840, 4770];
    let last = 0, stuck = 0;
    const shots: Record<string, number> = { '23_avenida': 2300, '24_becos': 4350, '28_becos_plataformas': 5000 };
    for (let i = 0; i < 220; i++) {
      const s = await snapshot(page);
      if (s.x > 6000) break;
      for (const [name, atX] of Object.entries(shots)) if (s.x > atX) { delete shots[name]; await page.keyboard.up('KeyD'); await page.waitForTimeout(350); await page.screenshot(SHOT(name)); }
      const nearPit = pits.some(p => s.x > p - 90 && s.x < p - 10);
      await page.keyboard.down('KeyD');
      if (nearPit && Math.abs(s.y - GROUND) < 3) { await page.keyboard.down('Space'); await page.waitForTimeout(520); await page.keyboard.up('Space'); }
      await page.waitForTimeout(200);
      if (s.x - last < 5) stuck++; else stuck = 0;
      if (stuck > 6) { await page.keyboard.down('Space'); await page.waitForTimeout(250); await page.keyboard.up('Space'); stuck = 0; }
      last = s.x;
    }
    await page.keyboard.up('KeyD');
    const s = await snapshot(page);
    expect(s.x).toBeGreaterThan(6000);
    expect(s.dead).toBeFalsy();
  });
});

test.describe('Áudio', () => {
  test('motor de áudio procedural inicializa, toca efeitos e música sem erros', async ({ page }) => {
    await startGame(page, 'bruno');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const r = await page.evaluate(async () => {
      const g = (window as unknown as { santaGame: Phaser.Game }).santaGame;
      const c = g.scene.getScene('City') as unknown as { audio: { unlock: () => void; ready: boolean; play: (s: string) => void; playMusic: (t: string) => void; toggleMute: () => boolean; ctx: AudioContext | null } };
      c.audio.unlock();
      for (const s of ['punch', 'kick', 'heavy', 'hit', 'jump', 'coin', 'hurt', 'special', 'enemy_down', 'boss_roar', 'victory', 'dash']) c.audio.play(s);
      c.audio.playMusic('boss');
      await new Promise(r => setTimeout(r, 600));
      const muted = c.audio.toggleMute(); c.audio.toggleMute();
      return { hasCtx: !!c.audio.ctx, state: c.audio.ctx?.state, muted };
    });
    expect(r.hasCtx).toBeTruthy();
    expect(errors).toEqual([]);
  });
});

test.describe('Mobile e resoluções', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });

  test('iPhone paisagem: controles touch aparecem e movem o jogador', async ({ page }) => {
    await page.goto('/');
    await waitForScene(page, 'Menu');
    await page.waitForTimeout(500);
    await page.screenshot(SHOT('25_iphone_menu'));
    const mbox = (await page.locator('canvas').boundingBox())!;
    const lw = await page.evaluate(() => (window as unknown as { santaGame: Phaser.Game }).santaGame.scale.width);
    const ms = mbox.width / lw;
    await page.touchscreen.tap(mbox.x + (lw / 2) * ms, mbox.y + 432 * ms); // "toque aqui" text
    await waitForScene(page, 'City');
    await page.waitForTimeout(1200);
    const buttons = await page.evaluate(() => { const g = (window as unknown as { santaGame: Phaser.Game }).santaGame; const ui = g.scene.getScene('UI') as unknown as { touch: { container: { list: unknown[] } } | null }; return ui.touch ? ui.touch.container.list.length : 0; });
    expect(buttons).toBeGreaterThan(10);
    await page.screenshot(SHOT('26_iphone_jogo'));
    // canvas should fill the width without overflow
    const box = await page.locator('canvas').boundingBox();
    expect(box!.width).toBeLessThanOrEqual(845);
    expect(box!.width).toBeGreaterThan(600);
    // press the "right" pad via the game's own input (touch zone)
    const s0 = await snapshot(page);
    const scale = box!.width / lw;
    const rx = box!.x + (16 + 44 + 84) * scale, ry = box!.y + (540 - 78) * scale;
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rx, y: ry, id: 1 }] });
    await page.waitForTimeout(700);
    const s1 = await snapshot(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    expect(s1.x).toBeGreaterThan(s0.x + 60);
    await page.waitForTimeout(400);
    const s2 = await snapshot(page);
    expect(Math.abs(s2.vx)).toBeLessThan(5); // button released cleanly, no stuck input
    // jump button
    const jx = box!.x + (lw - 16 - 100) * scale, jy = box!.y + (540 - 146) * scale;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: jx, y: jy, id: 2 }] });
    await page.waitForTimeout(120);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    expect((await snapshot(page)).state).toBe('air');
  });
});

test.describe('Desktop resoluções', () => {
  for (const vp of [{ w: 1920, h: 1080 }, { w: 1366, h: 768 }, { w: 667, h: 375 }]) {
    test(`canvas se ajusta em ${vp.w}x${vp.h}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.w, height: vp.h });
      await startGame(page, 'bruno');
      const box = await page.locator('canvas').boundingBox();
      expect(box!.width).toBeLessThanOrEqual(vp.w + 1);
      expect(box!.height).toBeLessThanOrEqual(vp.h + 1);
      expect(Math.abs(box!.width / box!.height - 16 / 9)).toBeLessThan(0.02);
      await page.screenshot(SHOT(`27_res_${vp.w}x${vp.h}`));
    });
  }
});
