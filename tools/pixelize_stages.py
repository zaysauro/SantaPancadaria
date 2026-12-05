"""16-bit reskin of the painted stage layers.

Reads the high-detail paintings kept in art/stages_hd/<theme>/ and writes the
pixel-art versions the game loads (public/assets/stages/<theme>/):
  * light cel-style smoothing (flat colour areas, keeps edges),
  * limited palette per layer with a 4x4 ordered dither in gradients only,
  * dark, hue-tinted contour lines on strong edges, like the sprite outlines,
  * colours graded toward the sprite palette (purple shadows, warm lights).
Run again whenever art/stages_hd changes: it never reads its own output.
"""
from __future__ import annotations
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, str(Path(__file__).resolve().parent))
from pngopt import save_png

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'art' / 'stages_hd'
DST = ROOT / 'public' / 'assets' / 'stages'
BAYER = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], np.float32) + 0.5) / 16 - 0.5
COLORS = {'sky': 64, 'far': 48, 'mid': 96, 'floor': 40, 'front': 40}
LINE = np.array([22, 12, 34], np.float32)


def sh(a, dy, dx):
    """Shift with horizontal wrap (layers tile) and clamped vertical edges."""
    b = np.roll(a, dx, 1)
    if dy > 0: b = np.concatenate([b[:1].repeat(dy, 0), b[:-dy]], 0)
    elif dy < 0: b = np.concatenate([b[-dy:], b[-1:].repeat(-dy, 0)], 0)
    return b


def sobel(l):
    gx = (sh(l, -1, -1) + 2 * sh(l, 0, -1) + sh(l, 1, -1)) - (sh(l, -1, 1) + 2 * sh(l, 0, 1) + sh(l, 1, 1))
    gy = (sh(l, -1, -1) + 2 * sh(l, -1, 0) + sh(l, -1, 1)) - (sh(l, 1, -1) + 2 * sh(l, 1, 0) + sh(l, 1, 1))
    return np.hypot(gx, gy)


def minimum3(l):
    return np.min([sh(l, dy, dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1)], 0)


def box(l, r):
    acc = np.zeros_like(l)
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1): acc += sh(l, dy, dx)
    return acc / (2 * r + 1) ** 2


def grade(rgb: np.ndarray) -> np.ndarray:
    """Pushes shadows toward violet and highlights toward warm, like the sprites."""
    lum = rgb.mean(-1, keepdims=True) / 255
    shadow = np.array([0.94, 0.88, 1.10], np.float32); light = np.array([1.06, 1.0, 0.92], np.float32)
    k = shadow * (1 - lum) + light * lum
    out = rgb * k
    sat = out.mean(-1, keepdims=True)
    return np.clip(sat + (out - sat) * 1.18, 0, 255)


# Noir grade (v0.9): gritty pocket-noir look. Everything that is not a light
# source is pulled toward a cold, desaturated steel-blue with deep blacks, so
# the neon and lit windows become the only real colour on screen (selective
# colour). Strength per stage: the nightlife district keeps the most colour.
NOIR = {'centro': 0.5, 'industrial': 0.55, 'metro': 0.45, 'entretenimento': 0.32, 'complexo': 0.6}


def noir(rgb: np.ndarray, k: float) -> np.ndarray:
    x = rgb / 255.0
    mx, mn = x.max(-1, keepdims=True), x.min(-1, keepdims=True)
    sat = (mx - mn) / np.maximum(mx, 1e-6)
    light = np.clip((mx - 0.6) / 0.3, 0, 1) * np.clip((sat - 0.3) / 0.3, 0, 1) + np.clip((mx - 0.85) / 0.12, 0, 1)
    keep = np.clip(light, 0, 1)                                    # light sources keep their colour
    lum = (x * np.array([0.3, 0.59, 0.11], np.float32)).sum(-1, keepdims=True)
    cold = lum * np.array([0.86, 0.95, 1.12], np.float32)          # steel-blue monochrome
    y = x + (cold - x) * k * (1 - keep)
    # gentle S-curve around the scene's mid tone: shadows a touch deeper,
    # highlights a touch harder, overall brightness kept (fights must read)
    l2 = (y * np.array([0.3, 0.59, 0.11], np.float32)).sum(-1, keepdims=True)
    t = l2 + 0.6 * k * (l2 - 0.28) * (1 - l2) * np.clip(l2 * 4, 0, 1)
    y = y * (1 - keep) * (t / np.maximum(l2, 1e-4)) + y * keep
    return np.clip(y * 255, 0, 255)


def palette(px: np.ndarray, n: int) -> Image.Image:
    """Median-cut palette where neon (saturated, bright) pixels weigh more, so
    signs and lit windows keep their own colours instead of being averaged away."""
    px = px.reshape(-1, 3)
    mx, mn = px.max(1), px.min(1)
    w = 1 + ((mx - mn) / 255 * mx / 255 * 10).astype(int)
    rng = np.random.default_rng(3)
    idx = np.repeat(np.arange(len(px)), w)
    idx = idx[rng.choice(len(idx), min(len(idx), 300000), replace=False)]
    sel = px[idx].astype(np.uint8)
    side = int(np.ceil(np.sqrt(len(sel)))); buf = np.zeros((side * side, 3), np.uint8); buf[:len(sel)] = sel; buf[len(sel):] = sel[0]
    return Image.fromarray(buf.reshape(side, side, 3)).quantize(colors=n, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)


def pixelize(path: Path, layer: str, theme: str = '') -> Image.Image:
    im = Image.open(path).convert('RGBA')
    a = np.asarray(im).astype(np.float32)
    rgb, alpha = a[..., :3], a[..., 3]
    # flatten painterly noise into cel areas (edge-preserving)
    flat = grade(rgb)
    if theme in NOIR: flat = noir(flat, NOIR[theme] * (0.75 if layer == 'sky' else 1.0))
    # contour lines where luminance jumps hard (wraps horizontally: layers tile)
    lum = flat.mean(-1)
    edge = sobel(lum)
    thr = np.percentile(edge[alpha > 128], 93) if (alpha > 128).any() else 1e9
    darker = lum <= minimum3(lum) + 10     # draw on the dark side of the edge
    line = (edge > thr) & darker & (alpha > 128)
    # palette with ordered dither (only where the image is smooth, so details stay solid)
    h, w = lum.shape
    bay = np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w]
    smooth = box(edge, 2) < thr * 0.35
    dith = flat + (bay * 18 * smooth)[..., None]
    pal = palette(flat[alpha > 128], COLORS.get(layer, 40))
    q = np.asarray(Image.fromarray(np.clip(dith, 0, 255).astype(np.uint8)).quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB')).astype(np.float32)
    q[line] = q[line] * 0.45 + LINE * 0.5
    out = np.dstack([q, np.where(alpha > 127, 255, 0)]).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


from bake_glow import light  # noqa: E402


def main(themes: list[str]):
    for tdir in sorted(SRC.iterdir()):
        if themes and tdir.name not in themes:
            continue
        for p in sorted(q for q in tdir.glob('*.png') if not q.stem.endswith('_base')):
            out = pixelize(p, p.stem, tdir.name)
            if p.stem in ('sky', 'mid'): out = light(out, tdir.name, p.stem)   # baked neon glow
            save_png(out, DST / tdir.name / p.name)
            print(tdir.name, p.name, out.size)


if __name__ == '__main__':
    main(sys.argv[1:])
