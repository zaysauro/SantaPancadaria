import Phaser from 'phaser';

interface AnimSpec { rate: number; repeat: number; yoyo?: boolean }

/** Frame rate / looping per animation name. Frame counts come from each atlas. */
const SPECS: Record<string, AnimSpec> = {
  idle: { rate: 8, repeat: -1 },
  walk: { rate: 12, repeat: -1 },
  run: { rate: 15, repeat: -1 },
  crouch: { rate: 8, repeat: 0 },
  jump_start: { rate: 12, repeat: 0 },
  jump: { rate: 8, repeat: -1 },
  fall: { rate: 8, repeat: 0 },
  punch: { rate: 14, repeat: 0 },
  jab: { rate: 16, repeat: 0 },
  cross: { rate: 16, repeat: 0 },
  sweep: { rate: 12, repeat: 0 },
  swing: { rate: 14, repeat: 0 },
  throw: { rate: 12, repeat: 0 },
  charge: { rate: 12, repeat: 0 },
  airkick: { rate: 10, repeat: 0 },
  airpunch: { rate: 10, repeat: 0 },
  grab: { rate: 4, repeat: -1, yoyo: true },
  knee: { rate: 14, repeat: 0 },
  held: { rate: 4, repeat: -1, yoyo: true },
  hit2: { rate: 12, repeat: 0 },
  dash: { rate: 14, repeat: -1 },
  taunt: { rate: 6, repeat: 0 },
  heavy: { rate: 8, repeat: 0 },
  kick: { rate: 14, repeat: 0 },
  special: { rate: 9, repeat: 0 },
  hit: { rate: 12, repeat: 0 },
  knockdown: { rate: 12, repeat: 0 },
  lying: { rate: 4, repeat: 0 },
  getup: { rate: 12, repeat: 0 },
  victory: { rate: 6, repeat: -1, yoyo: true },
  fx_dust: { rate: 10, repeat: 0 },
  fx_slash: { rate: 10, repeat: 0 },
};

/** Counts frames named `<prefix>/<anim>/<i>` present in an atlas texture. */
export function countFrames(scene: Phaser.Scene, texture: string, prefix: string, anim: string): number {
  const tex = scene.textures.get(texture);
  let n = 0;
  while (tex.has(`${prefix}/${anim}/${n}`)) n++;
  return n;
}

/** Registers `<key>-<anim>` animations for every animation found in the atlas. */
export function registerAtlasAnimations(scene: Phaser.Scene, texture: string, prefix: string, key = prefix): string[] {
  const made: string[] = [];
  for (const anim of Object.keys(SPECS)) {
    const n = countFrames(scene, texture, prefix, anim);
    if (!n) continue;
    const animKey = `${key}-${anim}`;
    if (scene.anims.exists(animKey)) { made.push(anim); continue; }
    const spec = SPECS[anim];
    scene.anims.create({
      key: animKey,
      frames: Array.from({ length: n }, (_, i) => ({ key: texture, frame: `${prefix}/${anim}/${i}` })),
      frameRate: spec.rate,
      repeat: spec.repeat,
      yoyo: spec.yoyo ?? false,
    });
    made.push(anim);
  }
  // aliases so older call sites ('punch') keep working with the baked 3D atlases
  const alias: Record<string, string> = { punch: 'cross', getup: 'crouch' };
  for (const [name, src] of Object.entries(alias)) {
    if (made.includes(name) || !made.includes(src) || scene.anims.exists(`${key}-${name}`)) continue;
    const base = scene.anims.get(`${key}-${src}`);
    scene.anims.create({ key: `${key}-${name}`, frames: base.frames.map(f => ({ key: f.textureKey, frame: f.textureFrame })), frameRate: SPECS[name].rate, repeat: 0 });
    made.push(name);
  }
  return made;
}

export function hasAnim(scene: Phaser.Scene, key: string, anim: string): boolean {
  return scene.anims.exists(`${key}-${anim}`);
}
