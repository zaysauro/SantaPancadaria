"""Paints detail into the street/floor tiles (art/stages_hd/<theme>/floor.png):
aggregate grain, repaired patches, cracks, oil stains, a wet sheen tinted by
the stage's neon, and per-theme fixtures (manholes, drains, faded lane
markings, hazard paint, platform tactile strip, concrete slabs).

The tile is 605x220 and scrolls 1:1 with the camera, so everything wraps
horizontally (noise is built in the Fourier domain, which is periodic; shapes
that cross the right edge are folded back to the left). The untouched tile is
kept once as floor_base.png and every run starts from it, so the script can be
re-run safely. Run tools/pixelize_stages.py afterwards.
"""
from __future__ import annotations
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pngopt import save_png  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
HD = ROOT / 'art' / 'stages_hd'
TOP, BOT = 12, 198          # rows of walkable street (curb above, platform/kerb lines below)

THEMES = {
    #               neon tint        lift  sheen  fixtures
    'centro':        ((255, 90, 200), 1.15, 0.55, ['manhole', 'drain', 'lane', 'patch', 'oil', 'crack']),
    'industrial':    ((255, 140, 60), 1.25, 0.30, ['hazard', 'manhole', 'oil', 'oil', 'patch', 'drain']),
    'metro':         ((124, 196, 255), 1.0, 0.45, ['tactile', 'scuff', 'gum']),
    'entretenimento': ((255, 74, 208), 1.0, 0.55, ['drain', 'gum', 'scuff']),
    'complexo':      ((255, 74, 64), 1.9, 0.30, ['slabs', 'grate', 'manhole', 'oil', 'crack']),
}


def noise(h: int, w: int, beta: float, rng: np.random.Generator, sx: float = 1.0) -> np.ndarray:
    """Periodic 1/f^beta noise in [-1, 1]; sx > 1 stretches it horizontally."""
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.rfftfreq(w)[None, :] * sx
    f = np.sqrt(fx ** 2 + fy ** 2); f[0, 0] = 1
    spec = (rng.normal(size=f.shape) + 1j * rng.normal(size=f.shape)) / f ** beta
    spec[0, 0] = 0
    n = np.fft.irfft2(spec, s=(h, w))
    return n / (np.abs(n).max() + 1e-9)


class Wrap:
    """RGBA overlay twice as wide as the tile, folded back so shapes wrap."""
    def __init__(self, w: int, h: int):
        self.w = w; self.im = Image.new('RGBA', (w * 2, h), (0, 0, 0, 0)); self.d = ImageDraw.Draw(self.im)

    def fold(self) -> Image.Image:
        a = self.im.crop((0, 0, self.w, self.im.height)); b = self.im.crop((self.w, 0, self.w * 2, self.im.height))
        a.alpha_composite(b); return a


def crack(d: ImageDraw.ImageDraw, x: float, y: float, rng, n=14, col=(8, 6, 10, 200)):
    a = rng.uniform(-0.4, 0.4)
    for _ in range(n):
        a += rng.normal(0, 0.45); l = rng.uniform(5, 12)
        nx, ny = x + np.cos(a) * l, y + np.sin(a) * l * 0.5
        d.line([(x, y), (nx, ny)], fill=col, width=1)
        if rng.random() < 0.2: crack(d, nx, ny, rng, n=3, col=col)
        x, y = nx, ny
        if not TOP + 4 < y < BOT - 4: break


def manhole(d, x, y, base):
    r, ry = 30, 11
    d.ellipse([x - r - 2, y - ry - 2, x + r + 2, y + ry + 2], fill=(10, 8, 14, 255))
    d.ellipse([x - r, y - ry, x + r, y + ry], fill=tuple(int(c * 0.9) for c in base) + (255,))
    for i in range(-3, 4):
        d.line([(x + i * 7 - 4, y - ry + 3), (x + i * 7 + 4, y + ry - 3)], fill=(20, 18, 24, 255))
    d.arc([x - r, y - ry, x + r, y + ry], 200, 330, fill=tuple(min(255, int(c * 1.6) + 20) for c in base) + (255,))


def grate(d, x, y, w=54, h=12):
    d.rectangle([x - 1, y - 1, x + w + 1, y + h + 1], fill=(12, 10, 14, 255))
    d.rectangle([x, y, x + w, y + h], fill=(52, 50, 58, 255))
    for i in range(3, w, 5): d.rectangle([x + i, y + 2, x + i + 2, y + h - 2], fill=(6, 5, 8, 255))
    d.line([(x, y), (x + w, y)], fill=(110, 108, 120, 255))


def main():
    for theme, (tint, lift, sheen, fx) in THEMES.items():
        p = HD / theme / 'floor.png'; base_p = HD / theme / 'floor_base.png'
        if not base_p.exists(): save_png(Image.open(p).convert('RGBA'), base_p)
        src = Image.open(base_p).convert('RGBA')
        a = np.asarray(src).astype(np.float32)
        H, W = a.shape[:2]
        rng = np.random.default_rng(sum(map(ord, theme)))
        rgb = a[..., :3]
        band = np.zeros((H, 1), np.float32); band[TOP:BOT] = 1
        # 1. lift very dark floors so detail can read, keep the curb lines as they are
        rgb[TOP:BOT] = rgb[TOP:BOT] * lift + 4
        # 2. aggregate grain + low-frequency tone variation (16-bit: posterized steps)
        grain = noise(H, W, 0.2, rng) * 10
        tone = np.round(noise(H, W, 1.6, rng) * 3) / 3 * 9
        rgb += (grain + tone)[..., None] * band[..., None]
        # 3. repaired patches: darker hard-edged blobs
        if 'patch' in fx:
            pm = noise(H, W, 1.9, rng, sx=0.6) > 0.45
            rgb[pm & (band > 0)] *= 0.82
        avg = tuple(int(v) for v in rgb[TOP:BOT].reshape(-1, 3).mean(0))
        ov = Wrap(W, H); d = ov.d
        xs = list(rng.permutation(np.arange(40, W - 40, 60))[:12])
        for f in fx:
            x = int(xs.pop()) if xs else int(rng.integers(40, W - 40))
            if f == 'manhole': manhole(d, x, int(rng.integers(90, 150)), avg)
            elif f == 'drain': grate(d, x, TOP + 3)
            elif f == 'grate': grate(d, x, int(rng.integers(100, 160)), 70, 16)
            elif f == 'oil':
                for _ in range(3):
                    cx, cy, r = x + rng.integers(-20, 20), int(rng.integers(70, 180)), int(rng.integers(8, 22))
                    d.ellipse([cx - r, cy - r * 0.4, cx + r, cy + r * 0.4], fill=(6, 4, 10, 110))
                d.arc([x - 14, 120, x + 14, 132], 190, 340, fill=tint + (120,))
            elif f == 'crack':
                for _ in range(3): crack(d, x + rng.integers(-30, 30), int(rng.integers(40, 180)), rng)
            elif f == 'lane':   # faded dashed centre line, scuffed
                for dx in range(0, W, 120):
                    d.polygon([(dx + 10, 104), (dx + 70, 104), (dx + 66, 110), (dx + 6, 110)], fill=(200, 190, 150, 70))
            elif f == 'hazard':  # painted walkway edge with worn stripes
                y = 168
                d.rectangle([0, y, W * 2, y + 8], fill=(200, 160, 30, 150))
                for sx in range(0, W * 2, 24): d.polygon([(sx, y + 8), (sx + 10, y + 8), (sx + 18, y), (sx + 8, y)], fill=(20, 16, 12, 170))
            elif f == 'tactile':  # platform-edge warning dots
                for yy in range(182, 196, 5):
                    for xx in range((yy // 5) % 2 * 3, W * 2, 6): d.point((xx, yy), fill=(240, 200, 40, 150))
            elif f == 'slabs':
                for yy in (64, 128): d.line([(0, yy), (W * 2, yy)], fill=(6, 5, 8, 200))
                for xx in range(0, W, 101): d.line([(xx, TOP), (xx + 6, BOT)], fill=(6, 5, 8, 170))
            elif f in ('scuff', 'gum'):
                for _ in range(26 if f == 'gum' else 8):
                    cx, cy = int(rng.integers(0, W)), int(rng.integers(TOP + 6, BOT - 6))
                    if f == 'gum': d.ellipse([cx, cy, cx + 2, cy + 1], fill=(20, 16, 22, 140))
                    else: d.line([(cx, cy), (cx + rng.integers(8, 26), cy + rng.integers(-2, 3))], fill=(255, 255, 255, 26))
        o = np.asarray(ov.fold()).astype(np.float32)
        al = o[..., 3:4] / 255.0
        rgb[:] = rgb * (1 - al) + o[..., :3] * al
        # 4. wet sheen: stretched highlights tinted by the neon (screen blend), strongest away from the camera
        wet = np.clip(noise(H, W, 1.3, rng, sx=0.25), 0, 1) ** 1.5
        streak = np.clip(noise(H, W, 0.9, rng, sx=0.08), 0, 1) ** 2
        fall = np.linspace(1.0, 0.45, H)[:, None]
        k = np.clip((wet * 0.7 + streak * 0.6) * sheen * fall * band, 0, 0.8)[..., None]
        t = np.array(tint, np.float32)
        rgb[:] = 255 - (255 - rgb) * (1 - k * t / 255.0 * 0.85)
        a[..., :3] = np.clip(rgb, 0, 255)
        save_png(Image.fromarray(a.astype(np.uint8), 'RGBA'), p)
        print(theme, 'floor detailed')


if __name__ == '__main__':
    main()
