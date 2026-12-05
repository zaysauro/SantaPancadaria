"""Draws pixel-art neon signs with no lettering (star, cocktail, music note,
heart, arrow, lips, bolt, crown) for the facades: glass tube with a hot core,
a soft halo baked into the alpha, tiny mounting clips and the tube's dark
off-colour where it bends behind the wall. Output: art/work/neon/<name>.png;
tools/pack_props.py merges them into the props atlas.
"""
from __future__ import annotations
import math
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pngopt import save_png  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'art' / 'work' / 'neon'
S = 4   # drawn at 4x, reduced with a box filter


def star(c, r1, r2, n=5, rot=-90):
    return [(c[0] + math.cos(math.radians(rot + i * 180 / n)) * (r1 if i % 2 == 0 else r2),
             c[1] + math.sin(math.radians(rot + i * 180 / n)) * (r1 if i % 2 == 0 else r2)) for i in range(2 * n + 1)]


def heart(c, r):
    pts = []
    for i in range(0, 361, 8):
        t = math.radians(i)
        x = 16 * math.sin(t) ** 3
        y = -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))
        pts.append((c[0] + x * r / 17, c[1] + y * r / 17))
    return pts


def arc(c, r, a0, a1, n=24):
    return [(c[0] + math.cos(math.radians(a0 + (a1 - a0) * i / n)) * r, c[1] + math.sin(math.radians(a0 + (a1 - a0) * i / n)) * r) for i in range(n + 1)]


# name: (size, [(polyline, colour)], [dots])
SIGNS = {
    'neon_star': ((56, 56), [(star((28, 29), 24, 10), '#ffe14a')], []),
    'neon_heart': ((56, 52), [(heart((28, 27), 22), '#ff3f8e'), (heart((28, 27), 14), '#ff8ac0')], []),
    'neon_cocktail': ((48, 64), [([(6, 8), (42, 8), (24, 30), (6, 8)], '#3ff0ff'), ([(24, 30), (24, 52)], '#3ff0ff'), ([(12, 56), (36, 56)], '#3ff0ff'),
                                  ([(30, 2), (20, 18)], '#ffe14a')], [((19, 19), 4, '#6aff6a')]),
    'neon_note': ((52, 60), [([(16, 46), (16, 8), (42, 4), (42, 40)], '#ff4ad8'), ([(16, 16), (42, 12)], '#ff4ad8')],
                  [((11, 47), 6, '#ff4ad8'), ((37, 41), 6, '#ff4ad8')]),
    'neon_arrow': ((84, 40), [([(4, 20), (66, 20)], '#ffb03a'), ([(54, 6), (72, 20), (54, 34)], '#ffb03a')],
                   [((8 + i * 12, 30), 2, '#fff0a0') for i in range(5)]),
    'neon_lips': ((64, 40), [(arc((32, 14), 28, 20, 160) + [(4, 20)], '#ff2a4a'), ([(4, 20), (18, 10), (32, 16), (46, 10), (60, 20)], '#ff2a4a'),
                             ([(10, 20), (54, 20)], '#ff7a8a')], []),
    'neon_bolt': ((40, 64), [([(26, 2), (8, 34), (22, 34), (14, 62), (34, 24), (20, 24), (26, 2)], '#7ae8ff')], []),
    'neon_crown': ((64, 48), [([(6, 40), (10, 10), (22, 28), (32, 6), (42, 28), (54, 10), (58, 40), (6, 40)], '#ffd23a')],
                   [((10, 10), 3, '#ff4ad8'), ((32, 6), 3, '#3ff0ff'), ((54, 10), 3, '#ff4ad8')]),
}


def hexrgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def draw(name, size, lines, dots):
    W, H = size[0] + 16, size[1] + 16
    off = 8
    tube = Image.new('RGBA', (W * S, H * S)); core = Image.new('RGBA', (W * S, H * S)); clip = Image.new('RGBA', (W * S, H * S))
    dt, dc, dk = ImageDraw.Draw(tube), ImageDraw.Draw(core), ImageDraw.Draw(clip)
    sc = lambda pts: [((x + off) * S, (y + off) * S) for x, y in pts]
    for pts, col in lines:
        c = hexrgb(col)
        dt.line(sc(pts), fill=c + (255,), width=int(3.2 * S), joint='curve')
        dc.line(sc(pts), fill=(255, 255, 255, 255), width=int(1.1 * S), joint='curve')
        for i, (x, y) in enumerate(sc(pts)[::4]):
            dk.rectangle([x - S, y - S * 0.5, x + S, y + S * 0.5], fill=(40, 40, 46, 255))
    for (x, y), r, col in dots:
        c = hexrgb(col); (x, y) = ((x + off) * S, (y + off) * S)
        dt.ellipse([x - r * S, y - r * S, x + r * S, y + r * S], fill=c + (255,))
        dc.ellipse([x - r * S * 0.4, y - r * S * 0.4, x + r * S * 0.4, y + r * S * 0.4], fill=(255, 255, 255, 255))
    small = lambda im: im.resize((W, H), Image.BOX)
    t, k, cl = small(tube), small(core), small(clip)
    ta = np.asarray(t).astype(np.float32); ka = np.asarray(k).astype(np.float32)
    # halo: tube colour blurred into the alpha
    halo = np.asarray(t.filter(ImageFilter.GaussianBlur(4))).astype(np.float32)
    out = np.zeros((H, W, 4), np.float32)
    hc = halo[..., :3] / np.maximum(halo[..., 3:4] / 255, 1e-3)
    out[..., :3] = hc; out[..., 3] = np.clip(halo[..., 3] * 0.55, 0, 255)
    clipa = np.asarray(cl).astype(np.float32)
    m = clipa[..., 3] > 100
    out[m] = [40, 40, 46, 255]
    tm = ta[..., 3] > 110
    tube_rgb = ta[..., :3] / np.maximum(ta[..., 3:4] / 255, 1e-3)
    out[tm, :3] = np.clip(tube_rgb[tm] * 1.05 + 20, 0, 255); out[tm, 3] = 255
    km = ka[..., 3] > 90
    out[km, :3] = np.clip(tube_rgb[km] * 0.35 + 190, 0, 255); out[km, 3] = 255
    return Image.fromarray(out.astype(np.uint8), 'RGBA')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (size, lines, dots) in SIGNS.items():
        save_png(draw(name, size, lines, dots), OUT / f'{name}.png')
    print(len(SIGNS), 'neon signs')


if __name__ == '__main__':
    main()
