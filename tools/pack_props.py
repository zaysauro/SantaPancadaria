"""Merges the 3D props rendered by `node tools/baker/bake.mjs props` into the
props atlas, replacing frames of the same name and keeping the others
(graffiti, puddles, steam, debris, train, gate, banners, flags)."""
from __future__ import annotations
import json, sys
from pathlib import Path
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parent))
from pngopt import save_png
from pack_baked import downsample

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'art' / 'work' / 'baked_props'
ATL = ROOT / 'public' / 'assets' / 'props'
W = 2048
# big background props are drawn smaller than life to match the painted facades
SCALE = {'car_a': 0.56, 'car_b': 0.56, 'bus_stop': 0.72, 'container_a': 0.78, 'container_b': 0.78, 'forklift': 0.74, 'dumpster': 0.8, 'moto': 0.82, 'phone_booth': 0.85}

def main():
    old = json.loads((ATL / 'props.json').read_text())
    sheet = Image.open(ATL / 'props.png').convert('RGBA')
    frames = {}
    for name, f in old['frames'].items():
        r = f['frame']; frames[name] = sheet.crop((r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h']))
    meta = json.loads((SRC / 'meta.json').read_text())
    for name in meta:
        im = downsample(Image.open(SRC / f'{name}.png'), 2)
        im = im.crop(im.getbbox())
        k = SCALE.get(name, 1)
        if k != 1: im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        frames[name] = im
    names = sorted(frames, key=lambda n: -frames[n].height)
    x = y = shelf = 0; pos = {}
    for n in names:
        w, h = frames[n].size
        if x + w + 2 > W: x, y, shelf = 0, y + shelf + 2, 0
        pos[n] = (x, y); x += w + 2; shelf = max(shelf, h)
    H = (y + shelf + 2 + 3) // 4 * 4
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0)); js = {}
    for n in names:
        im = frames[n]; px, py = pos[n]; out.alpha_composite(im, (px, py))
        js[n] = {'frame': {'x': px, 'y': py, 'w': im.width, 'h': im.height}, 'rotated': False, 'trimmed': False,
                 'spriteSourceSize': {'x': 0, 'y': 0, 'w': im.width, 'h': im.height}, 'sourceSize': {'w': im.width, 'h': im.height}}
    save_png(out, ATL / 'props.png')
    (ATL / 'props.json').write_text(json.dumps({'frames': js, 'meta': {'image': 'props.png', 'size': {'w': W, 'h': H}, 'scale': '1'}}, separators=(',', ':')))
    print(f'props atlas: {len(js)} frames, {W}x{H}')

if __name__ == '__main__':
    main()
