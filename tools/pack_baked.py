"""Packs the frames rendered by tools/baker/bake.mjs into Phaser atlases.

For every character in art/work/baked/<id>/:
  * downsamples the supersampled renders (premultiplied, Lanczos),
  * adds a thin dark contour so the 3D figure reads on busy painted streets,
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

ROOT = Path(__file__).resolve().parents[1]
BAKED = ROOT / 'art' / 'work' / 'baked'
HEROES = {'bruno', 'miyuki'}
ATLAS_W = 2048
OUTLINE = (14, 10, 24)


def downsample(im: Image.Image, ss: int) -> Image.Image:
    a = np.asarray(im.convert('RGBA')).astype(np.float32) / 255.0
    a[..., :3] *= a[..., 3:4]
    pre = Image.fromarray((a * 255).astype(np.uint8), 'RGBA')
    small = pre.resize((im.width // ss, im.height // ss), Image.LANCZOS)
    b = np.asarray(small).astype(np.float32) / 255.0
    al = b[..., 3:4]
    b[..., :3] = np.where(al > 1e-4, b[..., :3] / np.maximum(al, 1e-4), 0)
    return Image.fromarray((np.clip(b, 0, 1) * 255).astype(np.uint8), 'RGBA')


def contour(im: Image.Image) -> Image.Image:
    """Thin, slightly transparent dark outline behind the figure."""
    arr = np.asarray(im).astype(np.float32)
    alpha = arr[..., 3] / 255.0
    mask = Image.fromarray((alpha > 0.3).astype(np.uint8) * 255, 'L')
    grown = np.asarray(mask.filter(ImageFilter.MaxFilter(3))).astype(np.float32) / 255.0
    soft = np.asarray(Image.fromarray((grown * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))).astype(np.float32) / 255.0
    ol = np.zeros_like(arr)
    ol[..., 0], ol[..., 1], ol[..., 2] = OUTLINE
    ol[..., 3] = soft * 220
    base = Image.fromarray(ol.astype(np.uint8), 'RGBA')
    sharp = im.filter(ImageFilter.UnsharpMask(radius=0.9, percent=55, threshold=1))
    base.alpha_composite(sharp)
    return base


def pack_one(cid: str):
    src = BAKED / cid
    meta = json.loads((src / 'meta.json').read_text())
    ss = meta['ss']
    W, H = meta['size'][0] // ss, meta['size'][1] // ss
    px, py = meta['pivot'][0] / ss, meta['pivot'][1] / ss
    H = int(np.ceil(py)) + 1          # nothing is drawn below the feet: crop the source there so bounds end at the ground
    frames = []
    for anim, n in meta['anims'].items():
        for i in range(n):
            im = contour(downsample(Image.open(src / f'{anim}_{i}.png'), ss))
            im = im.crop((0, 0, W, H))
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
    (dest / f'{cid}.json').write_text(json.dumps({'frames': out, 'meta': {'image': f'{cid}.png', 'size': {'w': ATLAS_W, 'h': total_h}, 'scale': '1', 'standingPx': round(meta['height'] * 0.9)}}, separators=(',', ':')))
    if cid in HEROES:
        (dest / 'anims.json').write_text(json.dumps(meta['anims']))
    print(f'{cid}: {len(frames)} frames -> {ATLAS_W}x{total_h}')


if __name__ == '__main__':
    ids = sys.argv[1:] or sorted(p.name for p in BAKED.iterdir() if (p / 'meta.json').exists())
    for cid in ids:
        pack_one(cid)
