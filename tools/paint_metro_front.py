"""Paints the metro foreground strip (art/stages_hd/metro/front.png, 512x70,
tiles horizontally): the platform lip, the track pit with ballast gravel,
concrete sleepers with rail clips, two steel running rails with a lit head,
the covered third rail, and cables along the pit wall. Pixel art, drawn
directly at game resolution; tools/pixelize_stages.py then quantizes it with
the rest of the stage.
"""
from __future__ import annotations
import sys
from pathlib import Path
import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pngopt import save_png  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
W, H = 512, 70


def main():
    rng = np.random.default_rng(7)
    a = np.zeros((H, W, 3), np.float32)
    ys = np.arange(H)[:, None]; xs = np.arange(W)[None, :]
    # pit floor: ballast gravel, darker towards the camera (bottom) and under the platform lip
    base = np.array([58, 54, 62], np.float32)
    grav = rng.random((H, W))
    stones = (rng.random((H // 2 + 1, W // 2 + 1)) * 0.5 + 0.5).repeat(2, 0).repeat(2, 1)[:H, :W]
    a[:] = base * (0.55 + 0.45 * stones[..., None]) * (0.85 + 0.3 * grav[..., None])
    shade = np.clip(1.0 - (ys - 10) / 90.0, 0.55, 1.0)
    a *= shade[..., None]
    # sleepers every 32px, trapezoids (wider near the camera)
    for x0 in range(0, W, 32):
        for y in range(16, 66):
            t = (y - 16) / 50
            half = 9 + t * 3
            c = x0 + 16 + (t - 0.5) * 2
            l, r = int(round(c - half)), int(round(c + half))
            k = 0.75 + 0.25 * (1 - t)
            col = np.array([108, 104, 102], np.float32) * k
            for x in range(l, r + 1):
                a[y, x % W] = col * (0.9 + 0.12 * rng.random())
            a[y, l % W] = col * 1.25; a[y, r % W] = col * 0.55     # lit left edge, shadowed right edge
        for y in (16, 17): a[y, (x0 + 7) % W:(x0 + 26) % W or W] = (150, 146, 140)
    # cracks / oil on sleepers and gravel
    for _ in range(60):
        x, y = rng.integers(0, W), rng.integers(18, 66)
        a[y, x] *= 0.6
    # running rails: base plate, web, head with a cold highlight
    for ry in (28, 52):
        a[ry + 3:ry + 6, :] = (30, 30, 36)                                  # shadow under the rail
        a[ry + 2, :] = (70, 72, 82)                                         # base
        a[ry, :] = (110, 112, 124); a[ry + 1, :] = (86, 88, 98)            # web
        a[ry - 2, :] = (226, 232, 244); a[ry - 1, :] = (168, 172, 186)     # polished head
        for x0 in range(0, W, 32):                                          # clips on each sleeper
            for dx in (9, 22):
                a[ry + 1:ry + 3, (x0 + dx) % W] = (196, 160, 60)
    # third rail with its yellow guard board, near the platform
    a[20:22, :] = (90, 92, 100)
    a[18:20, :] = (210, 170, 40); a[17, :] = (240, 210, 90)
    for x0 in range(0, W, 64): a[21:24, x0 + 30:x0 + 34] = (40, 40, 46)     # insulator posts
    # platform lip (concrete face) and its shadow on the pit
    a[0:6, :] = np.array([96, 100, 116], np.float32) * (0.95 + 0.1 * rng.random((6, W, 1)))
    a[0, :] = (150, 156, 176); a[5, :] = (40, 40, 50)
    a[6:10, :] *= np.linspace(0.45, 0.85, 4)[:, None, None]
    # cables pinned under the lip, sagging between clamps
    for i, (col, off) in enumerate((((26, 26, 30), 0), ((70, 30, 30), 1))):
        for x in range(W):
            y = 8 + off * 2 + int(round(2.2 * np.sin(np.pi * (x % 128) / 128)))
            a[y, x] = col
        for x0 in range(0, W, 128): a[7:12, x0] = (150, 150, 160)
    # damp patches catching the station light
    for _ in range(5):
        cx, cy = rng.integers(0, W), rng.integers(34, 64)
        for y in range(cy - 2, cy + 3):
            for x in range(cx - 14, cx + 15):
                if (x - cx) ** 2 / 196 + (y - cy) ** 2 / 6 <= 1: a[y % H, x % W] = a[y % H, x % W] * 0.7 + np.array([90, 140, 200]) * 0.3
    out = np.dstack([np.clip(a, 0, 255), np.full((H, W), 255)]).astype(np.uint8)
    save_png(Image.fromarray(out, 'RGBA'), ROOT / 'art' / 'stages_hd' / 'metro' / 'front.png')
    print('metro front painted')


if __name__ == '__main__':
    main()
