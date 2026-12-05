"""Packs the frames rendered by tools/baker/bake.mjs into Phaser atlases.

For every character in art/work/baked/<id>/:
  * reduces the toon renders to 16-bit pixel art (tools/pixelart.py): shared
    palette, hard alpha, inner lines from the depth pass, 1px dark outline,
  * trims each frame and records the feet pivot (Phaser honours `pivot`),
  * shelf-packs everything into one PNG + JSON hash.

Usage: python3 tools/pack_baked.py [id ...]
Heroes go to public/assets/characters/<id>/, the rest to public/assets/enemies/.
"""
from __future__ import annotations
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pngopt import save_png
import pixelart

ROOT = Path(__file__).resolve().parents[1]
BAKED = ROOT / 'art' / 'work' / 'baked'
HEROES = {'bruno', 'miyuki'}
ATLAS_W = 2048
OUTLINE = (14, 10, 24)


PALETTE = 44


def pack_one(cid: str):
    src = BAKED / cid
    meta = json.loads((src / 'meta.json').read_text())
    ss = meta['ss']
    W, H = meta['size'][0] // ss, meta['size'][1] // ss
    px, py = meta['pivot'][0] / ss, meta['pivot'][1] / ss
    H = int(np.ceil(py)) + 1          # nothing is drawn below the feet: crop the source there so bounds end at the ground
    raw = []
    for anim, n in meta['anims'].items():
        for i in range(n):
            dp = src / f'{anim}_{i}_d.png'
            raw.append((anim, i, *pixelart.reduce(Image.open(src / f'{anim}_{i}.png'), Image.open(dp) if dp.exists() else None, ss, meta.get('depthRange', 600))))
    pal = pixelart.palette_from([r[2][r[3]] for r in raw], PALETTE)
    frames = []
    for anim, i, rgb, mask, dep in raw:
            im = pixelart.finish(rgb, mask, dep, pal).crop((1, 1, W + 1, H + 1))   # drop the margin: same frame as the render
            bbox = im.getbbox() or (0, 0, 1, 1)
            frames.append((f'{cid}/{anim}/{i}', im.crop(bbox), bbox))
    # shelf packing, tallest first
    order = sorted(range(len(frames)), key=lambda j: -frames[j][1].height)
    x = y = shelf = 0
    pos = {}
    for j in order:
        w, h = frames[j][1].size
        if x + w + 2 > ATLAS_W:
            x, y, shelf = 0, y + shelf + 2, 0
        pos[j] = (x, y)
        x += w + 2
        shelf = max(shelf, h)
    total_h = y + shelf + 2
    total_h = (total_h + 3) // 4 * 4
    atlas = Image.new('RGBA', (ATLAS_W, total_h), (0, 0, 0, 0))
    out = {}
    for j, (name, im, bbox) in enumerate(frames):
        ax, ay = pos[j]
        atlas.alpha_composite(im, (ax, ay))
        out[name] = {
            'frame': {'x': ax, 'y': ay, 'w': im.width, 'h': im.height},
            'rotated': False, 'trimmed': True,
            'spriteSourceSize': {'x': bbox[0], 'y': bbox[1], 'w': im.width, 'h': im.height},
            'sourceSize': {'w': W, 'h': H},
            'pivot': {'x': round(px / W, 5), 'y': round(py / H, 5)},
        }
    dest = ROOT / 'public' / 'assets' / ('characters/' + cid if cid in HEROES else 'enemies')
    dest.mkdir(parents=True, exist_ok=True)
    save_png(atlas, dest / f'{cid}.png')
    (dest / f'{cid}.json').write_text(json.dumps({'frames': out, 'meta': {'image': f'{cid}.png', 'size': {'w': ATLAS_W, 'h': total_h}, 'scale': '1', 'standingPx': round(meta['height'] * 0.72)}}, separators=(',', ':')))
    if cid in HEROES:
        (dest / 'anims.json').write_text(json.dumps(meta['anims']))
    print(f'{cid}: {len(frames)} frames -> {ATLAS_W}x{total_h}')


if __name__ == '__main__':
    ids = sys.argv[1:] or sorted(p.name for p in BAKED.iterdir() if (p / 'meta.json').exists())
    for cid in ids:
        pack_one(cid)
