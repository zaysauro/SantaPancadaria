// Drives the three.js sprite baker in headless Chromium and writes raw frames
// to art/work/baked/<id>/<anim>_<i>.png plus meta.json.
// Usage: node tools/baker/bake.mjs [id ...] [--only=idle,walk]
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(here, '../..');
const args = process.argv.slice(2);
const onlyArg = args.find(a => a.startsWith('--only='));
const only = onlyArg ? onlyArg.slice(7).split(',') : null;
let ids = args.filter(a => !a.startsWith('--'));

const server = await createServer({ root: here, logLevel: 'error', server: { port: 5199, host: '127.0.0.1' } });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', e => console.error('PAGEERROR', e.message));
page.on('console', m => { if (m.type() === 'error') console.error('CONSOLE', m.text()); });
if (process.env.NOSHADOW) await page.addInitScript(() => { window.NOSHADOW = true; });
await page.goto('http://127.0.0.1:5199/index.html');
await page.waitForFunction(() => window.bakerReady === true, null, { timeout: 60000 });
if (ids[0] === 'props') {
  const res = await page.evaluate((o) => window.bakeProps(o), only);
  const dir = resolve(ROOT, 'art/work/baked_props');
  mkdirSync(dir, { recursive: true });
  const meta = {};
  for (const [name, r] of Object.entries(res)) { writeFileSync(resolve(dir, `${name}.png`), Buffer.from(r.url.split(',')[1], 'base64')); writeFileSync(resolve(dir, `${name}_d.png`), Buffer.from(r.durl.split(',')[1], 'base64')); meta[name] = { pivot: r.pivot, drange: r.drange }; }
  let old = {}; try { old = JSON.parse((await import('node:fs')).readFileSync(resolve(dir, 'meta.json'), 'utf8')); } catch { /* first */ }
  writeFileSync(resolve(dir, 'meta.json'), JSON.stringify({ ...old, ...meta }, null, 1));
  console.log(`props: ${Object.keys(res).length}`);
  ids = [];
}
if (!ids.length && !args.includes('props')) ids = await page.evaluate(() => window.CHAR_IDS);

for (const id of ids) {
  const t0 = Date.now();
  const res = await page.evaluate(([i, o]) => window.bake(i, o), [id, only]);
  const dir = resolve(ROOT, 'art/work/baked', id);
  if (!only) rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  let n = 0;
  for (const [anim, frames] of Object.entries(res.frames)) {
    frames.forEach((url, i) => { writeFileSync(resolve(dir, `${anim}_${i}.png`), Buffer.from(url.split(',')[1], 'base64')); n++; });
    res.depth[anim].forEach((url, i) => writeFileSync(resolve(dir, `${anim}_${i}_d.png`), Buffer.from(url.split(',')[1], 'base64')));
  }
  const meta = { size: res.size, pivot: res.pivot, ss: res.ss, height: res.height, depthRange: res.depthRange, anims: Object.fromEntries(Object.entries(res.frames).map(([k, v]) => [k, v.length])) };
  if (only) {
    try { const old = JSON.parse((await import('node:fs')).readFileSync(resolve(dir, 'meta.json'), 'utf8')); meta.anims = { ...old.anims, ...meta.anims }; } catch { /* first bake */ }
  }
  writeFileSync(resolve(dir, 'meta.json'), JSON.stringify(meta, null, 1));
  console.log(`${id}: ${n} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
await browser.close();
await server.close();
