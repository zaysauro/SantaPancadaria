# Santa Pancadaria — Universal Modder agent workflow

Project: Phaser 3 + TypeScript side-scrolling urban platformer. Existing production: https://santa-pancadaria.vercel.app.
Upstream skill framework: https://github.com/rehan-remade/universal-modder (MIT). Use the upstream **skills**; do not vendor the entire repository, publish copyrighted game ROMs, or replace Phaser with a fake demo.

## Required workflow
1. Inspect existing repository, assets, Phaser scene, Vercel build configuration and existing sprite extraction code before changing anything.
2. Install the Universal Modder plugin in the agent's own environment using the upstream documented commands. For Codex: `codex plugin marketplace add rehan-remade/universal-modder` followed by `codex plugin add universal-modder@universal-modder`. For Claude Code: `/plugin marketplace add rehan-remade/universal-modder` followed by `/plugin install universal-modder@universal-modder`. Or install skills using `npx skills add https://github.com/rehan-remade/universal-modder`. Do not claim installation until confirmed.
3. Use `asset-pipeline` and `um sprite` (cutout, fit, sheet, slice, frames, preview) on the approved character reference. Existing extraction is provisional and imperfect; verify each frame for silhouette completeness, transparent background, no neighbors/labels, and consistent feet pivot.
4. Approved designs: Bruno = black cap, burgundy hoodie, dark trousers, crossbody bag, blue energy; Miyuki = long black hair, glasses, white T-shirt, navy shorts, crossbody bag, pink energy. Do not use the incorrect alternative outfits from other arcade concept sheets.
5. Generate a verified atlas with per-frame metadata (name, x/y/w/h, origin, duration, action, hitbox). Load it via Phaser atlas or spritesheet and define actual idle/run/jump/attack/special animations; ensure images are shipped to the public/assets path used by the Vite build. Avoid sprite files in Git LFS unless configured and tested.
6. Test `npm install`, `npm run build`, and gameplay in an actual browser: player selection, movement, jump, dash, collisions, combat, boss, game over, keyboard and mobile where supported. Capture screenshots from real browser execution, not generated mockups.
7. Deploy only after successful build and check Vercel production deployment status and actual public URL. Record errors and fixes. Keep a truthful status report.
8. Work in small commits; never touch unrelated Kumo/CRM/MeuCaixa repos. Do not upload private assets or secrets. Use locally owned/reference images with permission.
9. Universal Modder `mashup-mods` is optional, not a mandate to combine copyrighted commercial games. Our immediate goal is an original Phaser game with the approved original protagonists.

## Acceptance
Playable Phaser browser build; approved characters visibly recognizable and correctly animated; clean sprite atlas; no placeholder SVG character textures in gameplay; reproducible Vite build; verified live deployment and screenshot.
