"""Turns the raw painted backdrops (art/work/ai/<theme>/) into game layers in
public/assets/stages/<theme>/: sky.png (far skyline, opaque, scroll 0.25),
mid.png (facades with the sky cut out → RGBA, scroll 1.0, base at FLOOR_TOP)
and floor.png (ground band). Also writes preview composites."""
from __future__ import annotations
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).resolve().parent))
from pngopt import save_png

ROOT = Path(__file__).resolve().parents[1]
AI = ROOT / 'art' / 'work' / 'ai'
STAGES = ROOT / 'public' / 'assets' / 'stages'
FLOOR_TOP = 340
MID_H = 332          # facade band height in game px (base at 340 + 12 px overlap under the floor)
FLOOR_H = 220

def sky_mask(im: Image.Image, thr=9.0, win=12) -> np.ndarray:
    """Roofline detection: sky (even with soft clouds) has little high-frequency
    energy; buildings have edges and windows. Per column, the sky is everything
    above the first 'busy' row; the roofline is median-filtered."""
    rgb = np.array(im.convert('RGB')).astype(np.float32)
    rgb = ndi.uniform_filter(rgb, (1, 17, 1))          # kill vertical rain streaks before measuring detail
    blur = ndi.gaussian_filter(rgb, (5, 5, 0))
    hf = np.abs(rgb - blur).sum(2)
    hf = ndi.uniform_filter(hf, (win, 9))
    # the painted sky is also dark: treat bright rows as buildings regardless of detail
    lum = rgb.mean(2); hf = np.where(ndi.uniform_filter(lum, (win, 9)) > 70, hf + thr, hf)
    H, W = hf.shape
    busy = hf > thr
    roof = np.full(W, H)
    for x in range(W):
        nz = np.where(busy[:, x])[0]
        roof[x] = nz[0] if nz.size else H
    roof = ndi.median_filter(roof, size=15)
    out = np.zeros((H, W), bool)
    for x in range(W): out[:max(0, roof[x] - win // 2), x] = True
    return out

def make_seamless(im: Image.Image, band_frac=0.14) -> Image.Image:
    """Horizontal loop: the right edge is crossfaded over the left edge, then the
    blended band is dropped from the right so the tile wraps without a seam."""
    im = im.convert('RGBA'); w, h = im.size; band = int(w * band_frac)
    a = np.array(im).astype(np.float32)
    left = a[:, :band].copy(); right = a[:, w - band:].copy()
    t = np.linspace(0, 1, band)[None, :, None]
    a[:, :band] = right * (1 - t) + left * t
    out = Image.fromarray(a[:, :w - band].astype(np.uint8), 'RGBA')
    return out

# Painted sign boards (x, y, w, h) in final mid-layer pixels, per theme, and the words that replace the AI gibberish.
SIGNS = {
    'industrial': ([(440, 114, 68, 24)], ['PERIGO']),
    'complexo': ([(0, 28, 70, 30), (622, 80, 78, 32)], ['SETOR 9', 'RESTRITO']),
    'entretenimento': ([(0, 176, 132, 32), (150, 182, 134, 28), (298, 200, 264, 28), (584, 206, 124, 24), (720, 176, 96, 32), (612, 172, 82, 28)], ['BAR DA LUA', 'KARAOKÊ', 'SUSHI & CERVEJA', 'CLUBE NEON', 'SHOW', 'LIVE']),
    'centro': ([(0, 200, 112, 46), (150, 205, 130, 38), (298, 214, 112, 36), (440, 214, 130, 34), (596, 200, 166, 50), (788, 200, 28, 46)], ['PASTEL', 'LANCHES', 'BAR DO ZÉ', 'AÇAÍ', 'FARMÁCIA', '']),
}

def cover_signs(mid: Image.Image, theme: str) -> Image.Image:
    """Replaces the model's invented lettering with readable Portuguese neon signs, keeping each board's colour."""
    if theme not in SIGNS: return mid
    from build_world_art import neon_text
    from PIL import ImageDraw
    mid = mid.convert('RGBA'); arr = np.array(mid)
    boxes, words = SIGNS[theme]
    for (x, y, w, h), word in zip(boxes, words):
        region = arr[y:y + h, x:x + w, :3].reshape(-1, 3).astype(int)
        sat = region.max(1) - region.min(1)
        vivid = region[sat > 80] if (sat > 80).any() else region
        col = tuple(int(v) for v in np.median(vivid, axis=0))
        mx = max(col) or 1; col = tuple(min(255, int(c * 255 / mx)) for c in col)   # brighten to neon
        board = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(board)
        d.rounded_rectangle([0, 0, w - 1, h - 1], 4, fill=(12, 10, 28, 235), outline=col + (255,), width=2)
        if word:
            t = neon_text(word, max(10, int(h * 0.62)), col, 4)
            if t.width > w - 8: t = t.resize((w - 8, max(6, int(t.height * (w - 8) / t.width))))
            board.alpha_composite(t, ((w - t.width) // 2, (h - t.height) // 2))
        mid.alpha_composite(board, (x, y))
    return mid
def cut_sky(im: Image.Image) -> Image.Image:
    m = sky_mask(im)
    alpha = (~m).astype(np.float32)
    alpha = ndi.gaussian_filter(alpha, 1.0)
    rgba = np.dstack([np.array(im.convert('RGB')), (np.clip(alpha, 0, 1) * 255).astype(np.uint8)])
    return Image.fromarray(rgba, 'RGBA')

def assemble(theme: str, kerb_crop=0.08, indoor=False, horizon_frac=0.42):
    src = AI / theme; dst = STAGES / theme; dst.mkdir(parents=True, exist_ok=True)
    far = make_seamless(Image.open(src / 'far.png')).convert('RGB')
    # keep the horizon band visible above the facades: scale taller and pan so the horizon lands at y≈200
    fh = 700; far = far.resize((int(far.width * fh / far.height), fh), Image.LANCZOS)
    y_off = int(max(0, min(fh - 540, horizon_frac * fh - 150)))
    far = far.crop((0, y_off, far.width, y_off + 540))
    save_png(far, dst / 'sky.png')
    near = make_seamless(Image.open(src / 'near.png')).convert('RGB')
    near = near.crop((0, 0, near.width, int(near.height * (1 - kerb_crop))))
    mid = near if indoor else cut_sky(near)
    if theme in MID_GRADE:
        r, g, b, lvl, con = MID_GRADE[theme]
        a = np.array(mid.convert('RGBA')).astype(np.float32); rgb = a[..., :3]
        mean = rgb.mean(axis=(0, 1), keepdims=True); rgb = mean + (rgb - mean) * con
        rgb[..., 0] *= r * lvl; rgb[..., 1] *= g * lvl; rgb[..., 2] *= b * lvl
        a[..., :3] = np.clip(rgb, 0, 255); mid = Image.fromarray(a.astype(np.uint8), 'RGBA')
    mh = 352 if indoor else MID_H          # indoor walls reach the top of the screen
    mid = mid.resize((int(mid.width * mh / mid.height), mh), Image.LANCZOS)
    mid = cover_signs(mid, theme)
    save_png(mid.convert('RGBA'), dst / 'mid.png')
    if (src / 'floor.png').exists():
        fl = make_seamless(Image.open(src / 'floor.png')).convert('RGB')
        fl = fl.resize((int(fl.width * FLOOR_H / fl.height), FLOOR_H), Image.LANCZOS)
        fl = floor_with_kerb(grade(fl, theme), theme)
        save_png(fl, dst / 'floor.png')
    else:
        fl = Image.open(dst / 'floor.png').convert('RGB')
    # preview composite (two screens wide to check the tiling seam)
    W = 1920
    comp = Image.new('RGBA', (W, 540), (0, 0, 0, 255))
    x = 0
    while x < W: comp.alpha_composite(far.convert('RGBA'), (x, 0)); x += far.width
    x = 0
    while x < W: comp.alpha_composite(mid.convert('RGBA'), (x, FLOOR_TOP - MID_H + 12)); x += mid.width
    x = 0
    while x < W: comp.alpha_composite(fl.convert('RGBA'), (x, FLOOR_TOP)); x += fl.width
    comp.convert('RGB').save(ROOT / 'art' / 'work' / f'ai_stage_{theme}.png')
    print(theme, 'sky', far.size, 'mid', mid.size, 'floor', fl.size)

MID_GRADE = {'metro': (0.8, 0.88, 1.1, 0.62, 1.1), 'industrial': (1.0, 0.95, 0.9, 0.9, 1.0)}
FLOOR_GRADE = {'centro': (0.9, 0.88, 1.05, 0.8), 'industrial': (0.75, 0.6, 0.5, 0.55), 'metro': (0.75, 0.82, 1.0, 0.55), 'entretenimento': (1.0, 0.85, 1.05, 0.8), 'complexo': (0.7, 0.6, 0.7, 0.55)}
def grade(fl: Image.Image, theme: str) -> Image.Image:
    """Colour-grades a photographic floor texture into the stage palette (r, g, b multipliers, overall level)."""
    r, g, b, lvl = FLOOR_GRADE.get(theme, (1, 1, 1, 1))
    fl = fl.convert('RGB').filter(ImageFilter.GaussianBlur(1.2))      # soften photographic grain
    a = np.array(fl).astype(np.float32)
    mean = a.mean(axis=(0, 1), keepdims=True)
    a = mean + (a - mean) * 0.7                                        # lower contrast so fighters read on top
    a[..., 0] *= r * lvl; a[..., 1] *= g * lvl; a[..., 2] *= b * lvl
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGB')

def floor_with_kerb(fl: Image.Image, theme: str) -> Image.Image:
    """Adds the street-front detail the texture lacks: a kerb at the top (sidewalk edge) and a faint lane line at the bottom."""
    from PIL import ImageDraw
    fl = fl.convert('RGBA'); d = ImageDraw.Draw(fl); w, h = fl.size
    kerb = {'centro': (120, 116, 140), 'industrial': (150, 130, 60), 'metro': (230, 200, 60), 'entretenimento': (140, 100, 150), 'complexo': (200, 170, 40)}.get(theme, (120, 120, 130))
    d.rectangle([0, 0, w, 5], fill=kerb + (255,)); d.rectangle([0, 6, w, 9], fill=(20, 18, 30, 200))
    if theme in ('centro', 'entretenimento'):
        d.rectangle([0, h - 18, w, h - 13], fill=(200, 190, 90, 200))
    if theme in ('industrial', 'complexo'):
        for x in range(0, w, 28): d.polygon([(x, h - 10), (x + 14, h - 20), (x + 28, h - 10)], fill=(20, 20, 20, 220))
        d.rectangle([0, h - 20, w, h - 10], fill=(230, 190, 40, 120))
    return fl

KERB = {'centro': 0.16, 'industrial': 0.14, 'metro': 0.14, 'entretenimento': 0.16, 'complexo': 0.12}
if __name__ == '__main__':
    for t in sys.argv[1:]:
        assemble(t, kerb_crop=KERB.get(t, 0.12), indoor=(t == 'metro'))
