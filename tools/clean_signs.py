"""Removes the text sign boards that tools/ai_assemble.py pasted over the
painted facades and rebuilds the wall underneath, so the stages show only the
painting (no generic shop names).

Each board is filled from its surroundings: colours are interpolated from the
left/right and top/bottom borders (a facade band continues sideways), and the
fine texture is borrowed from the wall just above (mirrored), so the patch is
not a flat smear. Works on art/stages_hd/<theme>/mid.png in place; run
tools/pixelize_stages.py afterwards. Running it twice changes nothing more:
the boards are already gone and the fill reproduces itself.
"""
from __future__ import annotations
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pngopt import save_png  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
HD = ROOT / 'art' / 'stages_hd'
PAD = 3
# boxes the boards were pasted into by tools/ai_assemble.py (mid-layer pixels)
SIGNS = {
    'industrial': [(440, 114, 68, 24)],
    'complexo': [(0, 28, 70, 30), (622, 80, 78, 32)],
    'entretenimento': [(0, 176, 132, 32), (150, 182, 134, 28), (298, 200, 264, 28), (584, 206, 124, 24), (720, 176, 96, 32), (612, 172, 82, 28)],
    'centro': [(0, 200, 112, 46), (150, 205, 130, 38), (298, 214, 112, 36), (440, 214, 130, 34), (596, 200, 166, 50), (788, 200, 28, 46)],
}


def fill(a: np.ndarray, x: int, y: int, w: int, h: int) -> None:
    H, W = a.shape[:2]
    x0, y0 = x - PAD, max(0, y - PAD)
    x1, y1 = x + w + PAD, min(H, y + h + PAD)
    cols = np.arange(x0, x1) % W                          # facades tile horizontally
    rows = np.arange(y0, y1)
    hh, ww = len(rows), len(cols)
    left = a[rows, (x0 - 1) % W]; right = a[rows, x1 % W]
    top = a[max(0, y0 - 1), cols]; bot = a[min(H - 1, y1), cols]
    tx = np.linspace(0, 1, ww)[None, :, None]; ty = np.linspace(0, 1, hh)[:, None, None]
    horiz = left[:, None] * (1 - tx) + right[:, None] * tx
    vert = top[None] * (1 - ty) + bot[None] * ty
    base = horiz * 0.65 + vert * 0.35
    # texture: high-pass of the wall above, mirrored into the hole
    src_rows = np.clip(np.arange(y0 - 1, y0 - 1 - hh, -1), 0, H - 1)
    above = a[src_rows][:, cols]
    blur = np.asarray(Image.fromarray(np.clip(above, 0, 255).astype(np.uint8), 'RGBA').filter(ImageFilter.GaussianBlur(3))).astype(np.float32)
    detail = (above - blur)[..., :3]
    out = base.copy()
    out[..., :3] = np.clip(base[..., :3] + detail * 0.9, 0, 255)
    # feather the old border pixels into the patch
    m = np.ones((hh, ww), np.float32)
    for i in range(PAD):
        k = (i + 1) / (PAD + 1)
        m[i, :] = np.minimum(m[i, :], k); m[-1 - i, :] = np.minimum(m[-1 - i, :], k)
        m[:, i] = np.minimum(m[:, i], k); m[:, -1 - i] = np.minimum(m[:, -1 - i], k)
    cur = a[np.ix_(rows, cols)]
    a[np.ix_(rows, cols)] = cur * (1 - m[..., None]) + out * m[..., None]


def main():
    for theme, boxes in SIGNS.items():
        p = HD / theme / 'mid.png'
        a = np.asarray(Image.open(p).convert('RGBA')).astype(np.float32)
        for box in sorted(boxes, key=lambda b: b[1]):   # top first: lower boards borrow already-clean wall
            fill(a, *box)
        save_png(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA'), p)
        print(theme, len(boxes), 'boards removed')


if __name__ == '__main__':
    main()
