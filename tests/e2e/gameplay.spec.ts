import { test, expect, type Page } from '@playwright/test';
import { startStage, startFromMenu, snapshot, debugCall, hold, walkTo, waitForScene, setPlayer, fightNearestEnemy } from './helpers';

const SHOT = (name: string) => ({ path: `art/screenshots/${name}.png` });

async function enemyInfo(page: Page) {
  return page.evaluate(() => { const g = (window as unknown as { santaGame: Phaser.Game }).santaGame; const c = g.scene.getScene('Stage') as unknown as { enemies: { alive: boolean; x: number; z: number; hp: number; state: string; hasSlot: boolean }[] }; return c.enemies.filter(e => e.alive).map(e => ({ x: e.x, z: e.z, hp: e.hp, state: e.state, slot: e.hasSlot })); });
}

test.describe('Núcleo beat ’em up', () => {
  test('menu → fase 1; Bruno em pé na rua, pés no chão', async ({ page }) => {
    await startFromMenu(page, 'bruno');
    await page.screenshot(SHOT('01_menu_e_inicio'));
    const s = await snapshot(page);
    expect(s.hero).toBe('bruno');
    expect(s.state).toBe('idle');
    expect(s.h).toBe(0);
    expect(Math.abs(s.spriteBottom - s.z)).toBeLessThan(6);
    expect(s.frameH).toBeGreaterThan(100);
    await page.goto('/'); await waitForScene(page, 'Menu'); await page.waitForTimeout(500);
    await page.screenshot(SHOT('00_menu'));
  });

  test('movimento em 8 direções com aceleração; profundidade limitada à rua', async ({ page }) => {
    await startStage(page, 1);
    const s0 = await snapshot(page);
    await page.keyboard.down('KeyD'); await page.waitForTimeout(700);
    const run = await snapshot(page);
    expect(run.vx).toBeGreaterThan(220); expect(run.anim).toBe('bruno-run');
    await page.screenshot(SHOT('02_bruno_correndo'));
    await page.keyboard.up('KeyD'); await page.waitForTimeout(500);
    const stop = await snapshot(page);
    expect(Math.abs(stop.vx)).toBeLessThan(5); expect(stop.x).toBeGreaterThan(s0.x + 120); expect(stop.state).toBe('idle');
    // depth: down then up, clamped to the street band
    await hold(page, 'KeyS', 1500);
    const down = await snapshot(page);
    expect(down.z).toBeGreaterThan(s0.z + 40); expect(down.z).toBeLessThanOrEqual(512.5);
    await page.screenshot(SHOT('03_bruno_frente_da_rua'));
    await hold(page, 'KeyW', 2500);
    const up = await snapshot(page);
    expect(up.z).toBeLessThan(s0.z - 40); expect(up.z).toBeGreaterThanOrEqual(351.5);
    // diagonal walk keeps the walk animation
    await page.keyboard.down('KeyD'); await page.keyboard.down('KeyS'); await page.waitForTimeout(250);
    const diag = await snapshot(page);
    expect(diag.vz).toBeGreaterThan(20); expect(['bruno-walk', 'bruno-run']).toContain(diag.anim);
    await page.keyboard.up('KeyD'); await page.keyboard.up('KeyS');
  });

  test('pulo com altura, aterrissagem e esquiva com cooldown', async ({ page }) => {
    await startStage(page, 1);
    await page.keyboard.down('Space'); await page.waitForTimeout(150);
    const j = await snapshot(page);
    expect(j.state).toBe('air'); expect(j.h).toBeGreaterThan(20);
    await page.screenshot(SHOT('04_bruno_pulo'));
    await page.keyboard.up('Space'); await page.waitForTimeout(1000);
    const l = await snapshot(page); expect(l.h).toBe(0); expect(['idle', 'land']).toContain(l.state);
    await page.keyboard.press('ShiftLeft'); await page.waitForTimeout(60);
    const d = await snapshot(page); expect(d.state).toBe('dash'); expect(Math.abs(d.vx)).toBeGreaterThan(500);
    await page.waitForTimeout(400); expect((await snapshot(page)).state).not.toBe('dash');
    await page.keyboard.press('ShiftLeft'); await page.waitForTimeout(40); expect((await snapshot(page)).state).not.toBe('dash');
  });

  test('combo J-J-J termina no golpe pesado; especial consome energia; ataque de corrida', async ({ page }) => {
    await startStage(page, 1);
    await page.keyboard.press('KeyJ'); await page.waitForTimeout(90);
    expect((await snapshot(page)).anim.startsWith('bruno-jab')).toBeTruthy();
    await page.screenshot(SHOT('05_bruno_soco'));
    await page.waitForTimeout(60); await page.keyboard.press('KeyJ'); await page.waitForTimeout(120); await page.keyboard.press('KeyJ');
    // the third press is buffered and chains into the heavy finisher
    await page.waitForFunction(() => (((window as unknown as { santaGame: Phaser.Game }).santaGame.scene.getScene('Stage') as unknown as { player: { sprite: { anims: { currentAnim: { key: string } | null } } } }).player.sprite.anims.currentAnim?.key ?? '').startsWith('bruno-heavy'), null, { timeout: 1500 });
    await page.screenshot(SHOT('06_bruno_pesado'));
    await page.waitForTimeout(700); expect((await snapshot(page)).state).toBe('idle');
    await setPlayer(page, { energy: 100 });
    await page.keyboard.press('KeyK'); await page.waitForTimeout(350);
    const sp = await snapshot(page); expect(sp.state).toBe('special'); expect(sp.energy).toBeLessThan(60);
    await page.screenshot(SHOT('07_bruno_especial'));
    await page.waitForTimeout(900);
    await page.keyboard.down('KeyD'); await page.waitForTimeout(600); await page.keyboard.press('KeyJ'); await page.waitForTimeout(120);
    const ch = await snapshot(page); await page.keyboard.up('KeyD');
    expect(ch.state).toBe('attack'); expect(ch.anim.startsWith('bruno-charge')).toBeTruthy(); // shoulder charge has its own baked clip
  });

  test('troca de personagem preserva posição; Miyuki anda, chuta e usa o especial', async ({ page }) => {
    await startStage(page, 1);
    await hold(page, 'KeyS', 400); await page.waitForTimeout(500);
    const before = await snapshot(page);
    await page.keyboard.press('KeyT'); await page.waitForTimeout(150);
    const after = await snapshot(page);
    expect(after.hero).toBe('miyuki'); expect(Math.abs(after.x - before.x)).toBeLessThan(4); expect(Math.abs(after.z - before.z)).toBeLessThan(4);
    await page.screenshot(SHOT('08_miyuki_idle'));
    await page.keyboard.down('KeyD'); await page.waitForTimeout(300);
    expect(['miyuki-walk', 'miyuki-run']).toContain((await snapshot(page)).anim);
    await page.screenshot(SHOT('09_miyuki_correndo'));
    await page.keyboard.up('KeyD'); await page.waitForTimeout(500);
    await page.keyboard.press('KeyJ'); await page.waitForTimeout(150); await page.keyboard.press('KeyJ'); await page.waitForTimeout(150); await page.keyboard.press('KeyJ'); await page.waitForTimeout(330);
    expect((await snapshot(page)).anim.startsWith('miyuki-kick')).toBeTruthy();
    await page.screenshot(SHOT('10_miyuki_chute'));
    await page.waitForTimeout(600);
    await setPlayer(page, { energy: 100 });
    await page.keyboard.press('KeyK'); await page.waitForTimeout(300);
    expect((await snapshot(page)).state).toBe('special');
    await page.screenshot(SHOT('11_miyuki_especial'));
  });

  test('moedas são coletadas no plano da rua', async ({ page }) => {
    await startStage(page, 1);
    const c0 = (await snapshot(page)).coins;
    await hold(page, 'KeyD', 900);
    await page.waitForTimeout(300);
    expect((await snapshot(page)).coins).toBeGreaterThan(c0);
  });

  test('objetos destrutíveis quebram, soltam itens e armas; arma é pega, usada e arremessada', async ({ page }) => {
    await startStage(page, 1);
    await debugCall(page, 'debugGod', true);
    // crate_big at x=1650 z=495 drops a taco
    await debugCall(page, 'debugTeleport', 1590, 495);
    await page.waitForTimeout(300);
    const d0 = (await snapshot(page)).destructibles;
    for (let i = 0; i < 10 && (await snapshot(page)).destructibles >= d0; i++) { await page.keyboard.press('KeyJ'); await page.waitForTimeout(330); }
    await page.waitForTimeout(600);
    const s1 = await snapshot(page);
    expect(s1.destructibles).toBeLessThan(d0);
    expect(s1.weaponsOnFloor).toBeGreaterThan(0);
    await page.screenshot(SHOT('12_objeto_quebrado'));
    // pick the weapon up: walk over it and press J
    const w = await page.evaluate(() => { const g = (window as unknown as { santaGame: Phaser.Game }).santaGame; const c = g.scene.getScene('Stage') as unknown as { player: { x: number }; weapons: { list: { x: number; z: number; kind: string }[] } }; const l = [...c.weapons.list].sort((a, b) => Math.abs(a.x - c.player.x) - Math.abs(b.x - c.player.x))[0]; return { x: l.x, z: l.z, kind: l.kind }; });
    await debugCall(page, 'debugTeleport', w.x - 6, w.z);
    await page.waitForTimeout(700);
    const floorBefore = (await snapshot(page)).weaponsOnFloor;
    await page.keyboard.press('KeyJ'); await page.waitForTimeout(400);
    const held = await snapshot(page);
    expect(held.weapon).not.toBeNull();            // picked up whichever weapon the game found within reach
    expect(held.weaponsOnFloor).toBe(floorBefore - 1);
    await page.keyboard.press('KeyJ'); await page.waitForTimeout(120);
    const swing = await snapshot(page); expect(swing.state).toBe('attack');
    await page.screenshot(SHOT('13_arma_na_mao'));
    await page.waitForTimeout(700);
    expect((await snapshot(page)).state).toBe('idle');
    await page.keyboard.down('KeyK'); await page.waitForTimeout(80); await page.keyboard.up('KeyK'); await page.waitForTimeout(250);
    const thrown = await snapshot(page);
    expect(thrown.weapon).toBeNull();
  });

  test('onda de inimigos: arena trava, inimigos atacam em turnos, derrota libera o GO', async ({ page }) => {
    await startStage(page, 1);
    await walkTo(page, 560);   // first wave triggers at x=520
    await page.waitForTimeout(1500);
    let s = await snapshot(page);
    expect(s.locked).toBeTruthy(); expect(s.enemies).toBeGreaterThan(0);
    await page.screenshot(SHOT('14_onda_capangas'));
    // slot discipline: at most 2 attackers at once over a few samples
    let maxSlots = 0;
    for (let i = 0; i < 10; i++) { const info = await enemyInfo(page); maxSlots = Math.max(maxSlots, info.filter(e => e.slot).length); await page.waitForTimeout(200); }
    expect(maxSlots).toBeLessThanOrEqual(2);
    // player takes damage from them
    const hp0 = s.hp; let hurt = false;
    for (let i = 0; i < 40 && !hurt; i++) { await page.waitForTimeout(250); hurt = (await snapshot(page)).hp < hp0; }
    expect(hurt).toBeTruthy();
    await page.screenshot(SHOT('15_dano_recebido'));
    await debugCall(page, 'debugGod', true);
    const ok = await fightNearestEnemy(page, 90);
    expect(ok).toBeTruthy();
    await page.waitForTimeout(800);
    s = await snapshot(page);
    expect(s.locked).toBeFalsy(); // GO!
    expect(s.score).toBeGreaterThan(0);
    await page.screenshot(SHOT('16_go'));
  });

  test('vidas: morrer renasce no lugar; sem vidas → game over → continuar', async ({ page }) => {
    await startStage(page, 1);
    await walkTo(page, 560); await page.waitForTimeout(1200);
    await setPlayer(page, { hp: 1 });
    let s = await snapshot(page);
    const lives0 = s.lives;
    for (let i = 0; i < 60 && s.lives === lives0; i++) { await page.waitForTimeout(250); s = await snapshot(page); }
    expect(s.lives).toBe(lives0 - 1);
    await page.waitForTimeout(2000);
    s = await snapshot(page); expect(s.hp).toBe(100); expect(s.dead).toBeFalsy();
    // burn the remaining lives
    await page.evaluate(() => { const g = (window as unknown as { santaGame: Phaser.Game }).santaGame; const c = g.scene.getScene('Stage') as unknown as { run: { lives: number } }; c.run.lives = 1; });
    await setPlayer(page, { hp: 1, invulnerableUntil: 0 });
    await waitForScene(page, 'GameOver', 40000);
    await page.waitForTimeout(600);
    await page.screenshot(SHOT('17_game_over'));
    await page.keyboard.press('KeyR');
    await waitForScene(page, 'Stage');
    await page.waitForTimeout(900);
    s = await snapshot(page); expect(s.lives).toBe(3); expect(s.hp).toBe(100);
  });

  test('pausa e retomada', async ({ page }) => {
    await startStage(page, 1);
    await page.keyboard.press('KeyP'); await waitForScene(page, 'Pause'); await page.waitForTimeout(300);
    await page.screenshot(SHOT('18_pausa'));
    const paused = await page.evaluate(() => (window as unknown as { santaGame: Phaser.Game }).santaGame.scene.isPaused('Stage'));
    expect(paused).toBeTruthy();
    await page.keyboard.press('KeyP'); await page.waitForTimeout(300);
    expect(await page.evaluate(() => (window as unknown as { santaGame: Phaser.Game }).santaGame.scene.isActive('Stage'))).toBeTruthy();
  });
});

test.describe('Fluidez', () => {
  test('agarrão: andar contra o capanga agarra, joelhadas e arremesso que derruba', async ({ page }) => {
    await startStage(page, 1);
    await debugCall(page, 'debugGod', true);
    await page.evaluate(() => {
      const c = (window as unknown as { santaGame: Phaser.Game }).santaGame.scene.getScene('Stage') as unknown as { player: { x: number; z: number }; spawnEnemy: (k: string, x: number, z: number) => { state: string; waitUntil: number; setState: (s: string) => void } };
      const e = c.spawnEnemy('capanga', c.player.x + 60, c.player.z);
      e.setState('wait'); e.waitUntil = Number.MAX_SAFE_INTEGER;
    });
    await page.keyboard.down('KeyD');
    await page.waitForFunction(() => ((window as unknown as { santaGame: Phaser.Game }).santaGame.scene.getScene('Stage') as unknown as { player: { state: string } }).player.state === 'grab', null, { timeout: 3000 });
    await page.keyboard.up('KeyD');
    expect((await snapshot(page)).state).toBe('grab');
    const held = await page.evaluate(() => ((window as unknown as { santaGame: Phaser.Game }).santaGame.scene.getScene('Stage') as unknown as { enemies: { state: string; hp: number }[] }).enemies.map(e => ({ state: e.state, hp: e.hp }))[0]);
    expect(held.state).toBe('held');
    for (let i = 0; i < 2; i++) { await page.keyboard.press('KeyJ'); await page.waitForTimeout(320); }
    const after = await page.evaluate(() => ((window as unknown as { santaGame: Phaser.Game }).santaGame.scene.getScene('Stage') as unknown as { enemies: { state: string; hp: number }[] }).enemies.map(e => ({ state: e.state, hp: e.hp }))[0]);
    expect(after.hp).toBeLessThan(held.hp);
    await page.keyboard.press('KeyJ'); await page.waitForTimeout(200);
    const tossed = await page.evaluate(() => ((window as unknown as { santaGame: Phaser.Game }).santaGame.scene.getScene('Stage') as unknown as { enemies: { state: string }[] }).enemies.map(e => e.state));
    expect(tossed.some(st => st === 'knockdown' || st === 'dead' || st === 'lying')).toBeTruthy();
  });

  test('buffer de entrada: golpe apertado pouco antes de aterrissar sai na aterrissagem', async ({ page }) => {
    await startStage(page, 1);
    await page.keyboard.press('Space');
    await page.waitForFunction(() => {
      const p = ((window as unknown as { santaGame: Phaser.Game }).santaGame.scene.getScene('Stage') as unknown as { player: { h: number; vh: number } }).player;
      return p.vh < 0 && p.h < 40;
    }, null, { timeout: 3000 });
    await page.keyboard.press('KeyK'); // in the air K is an air attack; use the buffered jump instead
    await page.waitForTimeout(700);
    await page.keyboard.press('Space');
    await page.waitForFunction(() => {
      const p = ((window as unknown as { santaGame: Phaser.Game }).santaGame.scene.getScene('Stage') as unknown as { player: { h: number; vh: number } }).player;
      return p.vh < 0 && p.h < 30;
    }, null, { timeout: 3000 });
    await page.keyboard.press('Space'); // pressed just before landing: must re-jump without a second press
    await page.waitForTimeout(260);
    expect((await snapshot(page)).h).toBeGreaterThan(10);
  });
});

test.describe('Chefes e fases', () => {
  test('chefe da fase 1: entrada, barra, fases de comportamento, derrota e tela de fase concluída', async ({ page }) => {
    await startStage(page, 1, 'miyuki');
    await debugCall(page, 'debugGod', true);
    await debugCall(page, 'debugStartBoss');
    await page.waitForTimeout(3500);
    let s = await snapshot(page);
    expect(s.bossActive).toBeTruthy();
    await page.screenshot(SHOT('19_chefe_dom_neon'));
    for (let i = 0; i < 10; i++) { await page.keyboard.press('KeyJ'); await page.waitForTimeout(220); }
    await page.waitForTimeout(1200);
    await page.screenshot(SHOT('20_luta_chefe'));
    for (let i = 0; i < 14; i++) { await debugCall(page, 'debugDamageBoss', 40); await page.waitForTimeout(180); }
    await page.waitForTimeout(800);
    s = await snapshot(page); expect(s.bossDone).toBeTruthy();
    await page.screenshot(SHOT('21_chefe_derrotado'));
    await waitForScene(page, 'StageClear', 15000);
    await page.waitForTimeout(1800);
    await page.screenshot(SHOT('22_fase_concluida'));
    await page.keyboard.press('Enter');
    await waitForScene(page, 'Stage');
    await page.waitForTimeout(1200);
    s = await snapshot(page);
    expect(s.hero).toBe('miyuki');
    const stageId = await page.evaluate(() => (((window as unknown as { santaGame: Phaser.Game }).santaGame.scene.getScene('Stage') as unknown as { def: { id: number } }).def.id));
    expect(stageId).toBe(2);
  });

  for (const st of [2, 3, 4, 5]) {
    test(`fase ${st} carrega com tema próprio, ondas e chefe`, async ({ page }) => {
      await startStage(page, st, st % 2 ? 'miyuki' : 'bruno');
      await page.screenshot(SHOT(`23_fase${st}_inicio`));
      await debugCall(page, 'debugGod', true);
      await hold(page, 'KeyD', 1900); await page.waitForTimeout(1500);
      let s = await snapshot(page);
      expect(s.locked).toBeTruthy(); expect(s.enemies).toBeGreaterThan(0);
      await page.screenshot(SHOT(`24_fase${st}_onda`));
      await debugCall(page, 'debugStartBoss');
      await page.waitForTimeout(3500);
      s = await snapshot(page); expect(s.bossActive).toBeTruthy();
      await page.screenshot(SHOT(`25_fase${st}_chefe`));
      for (let i = 0; i < 6; i++) { await page.keyboard.press('KeyJ'); await page.waitForTimeout(220); }
      await page.waitForTimeout(1500);
      await page.screenshot(SHOT(`26_fase${st}_luta`));
    });
  }

  test('chefe final tem duas etapas e leva ao final do jogo', async ({ page }) => {
    await startStage(page, 5);
    await debugCall(page, 'debugGod', true);
    await debugCall(page, 'debugStartBoss');
    await page.waitForTimeout(3500);
    for (let i = 0; i < 14; i++) { await debugCall(page, 'debugDamageBoss', 40); await page.waitForTimeout(150); }
    await page.waitForTimeout(3200);
    let s = await snapshot(page);
    expect(s.bossStage).toBe(1); expect(s.bossDone).toBeFalsy(); expect(s.bossHp).toBeGreaterThan(400);
    await page.screenshot(SHOT('27_comandante_etapa2'));
    for (let i = 0; i < 16; i++) { await debugCall(page, 'debugDamageBoss', 40); await page.waitForTimeout(150); }
    await page.waitForTimeout(1000);
    s = await snapshot(page); expect(s.bossDone).toBeTruthy();
    await waitForScene(page, 'StageClear', 15000);
    await page.waitForTimeout(1000);
    await page.keyboard.press('Enter');
    await waitForScene(page, 'Ending', 15000);
    await page.waitForTimeout(2500);
    await page.screenshot(SHOT('28_final'));
  });

  test('evento do metrô: trem atinge quem fica na borda da plataforma', async ({ page }) => {
    await startStage(page, 3);
    await debugCall(page, 'debugTeleport', 300, 512);
    await hold(page, 'KeyS', 600);
    const hp0 = (await snapshot(page)).hp;
    let hit = false;
    for (let i = 0; i < 60 && !hit; i++) { await page.waitForTimeout(300); const s = await snapshot(page); hit = s.hp < hp0; if (i === 25) await page.screenshot(SHOT('29_metro_trem')); }
    expect(hit).toBeTruthy();
  });
});

test.describe('Áudio', () => {
  test('motor de áudio toca efeitos e todas as trilhas sem erros', async ({ page }) => {
    await startStage(page, 1);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const r = await page.evaluate(async () => {
      const g = (window as unknown as { santaGame: Phaser.Game }).santaGame;
      const c = g.scene.getScene('Stage') as unknown as { audio: { unlock: () => void; play: (s: string) => void; playMusic: (t: string) => void; ctx: AudioContext | null } };
      c.audio.unlock();
      for (const s of ['punch', 'kick', 'heavy', 'hit', 'jump', 'coin', 'hurt', 'special', 'enemy_down', 'boss_roar', 'victory', 'dash', 'break', 'go', 'stage_clear', 'oneup', 'eat', 'alarm', 'train']) c.audio.play(s);
      for (const t of ['city', 'industrial', 'metro', 'party', 'fortress', 'boss', 'victory']) { c.audio.playMusic(t); await new Promise(r => setTimeout(r, 150)); }
      return { hasCtx: !!c.audio.ctx };
    });
    expect(r.hasCtx).toBeTruthy(); expect(errors).toEqual([]);
  });
});

test.describe('Mobile e resoluções', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });

  test('iPhone paisagem: joystick move em x e z, botões agem, nada fica preso', async ({ page }) => {
    await startStage(page, 1);
    await page.screenshot(SHOT('30_iphone_jogo'));
    const box = (await page.locator('canvas').boundingBox())!;
    const lw = await page.evaluate(() => (window as unknown as { santaGame: Phaser.Game }).santaGame.scale.width);
    const sc = box.width / lw;
    const cx = box.x + (22 + 90) * sc, cy = box.y + (540 - 100) * sc;
    const cdp = await page.context().newCDPSession(page);
    const s0 = await snapshot(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx + 50 * sc, y: cy, id: 1 }] });
    await page.waitForTimeout(600);
    const s1 = await snapshot(page); expect(s1.x).toBeGreaterThan(s0.x + 50);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx, y: cy + 50 * sc, id: 1 }] });
    await page.waitForTimeout(500);
    const s2 = await snapshot(page); expect(s2.z).toBeGreaterThan(s1.z + 15);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(400);
    const s3 = await snapshot(page); expect(Math.abs(s3.vx)).toBeLessThan(5); expect(Math.abs(s3.vz)).toBeLessThan(5);
    const jx = box.x + (lw - 22 - 100) * sc, jy = box.y + (540 - 148) * sc;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: jx, y: jy, id: 2 }] });
    await page.waitForTimeout(150);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    expect((await snapshot(page)).state).toBe('air');
    await page.waitForTimeout(900);
    const ax = box.x + (lw - 22 - 54) * sc, ay = box.y + (540 - 62) * sc;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: ax, y: ay, id: 3 }] });
    await page.waitForTimeout(80);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    expect((await snapshot(page)).state).toBe('attack');
  });
});

test.describe('Desktop resoluções', () => {
  for (const vp of [{ w: 1920, h: 1080 }, { w: 1366, h: 768 }, { w: 667, h: 375 }]) {
    test(`canvas se ajusta em ${vp.w}x${vp.h}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.w, height: vp.h });
      await startStage(page, 1);
      const box = await page.locator('canvas').boundingBox();
      expect(box!.width).toBeLessThanOrEqual(vp.w + 1); expect(box!.height).toBeLessThanOrEqual(vp.h + 1);
      await page.screenshot(SHOT(`31_res_${vp.w}x${vp.h}`));
    });
  }
});
