"""Shared pixel-art reduction for baked 3D renders (characters and props).

The baker renders a toon-shaded colour pass plus a depth pass at SS x the art
resolution. This turns them into 16-bit style sprites:
  * box-filter down so 1 art pixel = 1 game pixel, hard alpha (no soft edges),
  * one shared palette per character (no dithering) so every frame matches,
  * inner lines where a nearer shape overlaps a farther one (depth jump),
  * a 1px dark, hue-tinted outline around the silhouette.
"""
from __future__ import annotations
import numpy as np
from PIL import Image

OUTLINE = np.array([20, 11, 30], np.float32)
LINE_CM = 9.0  # depth jump (cm) that earns an inner line


def reduce(color: Image.Image, depth: Image.Image | None, ss: int, drange: float):
    a = np.asarray(color.convert('RGBA')).astype(np.float32) / 255.0
    H, W = a.shape[0] // ss, a.shape[1] // ss
    a = a[:H * ss, :W * ss]
    blk = a.reshape(H, ss, W, ss, 4)
    al = blk[..., 3]
    alpha = al.mean(axis=(1, 3))
    rgb = (blk[..., :3] * al[..., None]).sum(axis=(1, 3)) / np.maximum(al.sum(axis=(1, 3)), 1e-6)[..., None]
    mask = alpha >= 0.5
    dep = np.full((H, W), np.inf, np.float32)
    if depth is not None:
        d = np.asarray(depth.convert('RGBA')).astype(np.float32)[:H * ss, :W * ss]
        dv = (d[..., 0] * 256 + d[..., 1]) / 65535.0 * drange
        dv[d[..., 3] < 128] = np.inf
        dep = dv.reshape(H, ss, W, ss).min(axis=(1, 3))
    return (rgb * 255).astype(np.float32), mask, dep


def palette_from(samples: list[np.ndarray], colors: int) -> Image.Image:
    px = np.concatenate([s.reshape(-1, 3) for s in samples if s.size]).astype(np.uint8)
    if len(px) > 400000:
        px = px[np.random.default_rng(1).choice(len(px), 400000, replace=False)]
    side = int(np.ceil(np.sqrt(len(px))))
    buf = np.zeros((side * side, 3), np.uint8); buf[:len(px)] = px; buf[len(px):] = px[0]
    img = Image.fromarray(buf.reshape(side, side, 3), 'RGB')
    return img.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)


def finish(rgb: np.ndarray, mask: np.ndarray, dep: np.ndarray, pal: Image.Image | None) -> Image.Image:
    H, W = mask.shape
    col = np.clip(rgb, 0, 255).astype(np.uint8)
    if pal is not None:
        q = Image.fromarray(col, 'RGB').quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB')
        col = np.asarray(q).copy()
    out = np.zeros((H + 2, W + 2, 4), np.float32)          # 1px margin for the outline
    m = np.zeros((H + 2, W + 2), bool); m[1:-1, 1:-1] = mask
    c = np.zeros((H + 2, W + 2, 3), np.float32); c[1:-1, 1:-1] = col
    d = np.full((H + 2, W + 2), np.inf, np.float32); d[1:-1, 1:-1] = np.where(mask, dep, np.inf)
    out[..., :3] = c; out[..., 3] = m * 255
    # inner lines: a pixel whose neighbour is clearly nearer sits behind an edge
    line = np.zeros_like(m)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        nd = np.roll(np.roll(d, dy, 0), dx, 1); nm = np.roll(np.roll(m, dy, 0), dx, 1)
        line |= m & nm & np.isfinite(d) & (nd < d - LINE_CM)
    out[line, :3] = c[line] * 0.38 + OUTLINE * 0.55
    # outer outline (4-connected) tinted by the colour it wraps
    ring = np.zeros_like(m); acc = np.zeros_like(c); n = np.zeros(m.shape, np.float32)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        nm = np.roll(np.roll(m, dy, 0), dx, 1); nc = np.roll(np.roll(c, dy, 0), dx, 1)
        ring |= nm & ~m; acc += nc * nm[..., None]; n += nm
    tint = acc / np.maximum(n, 1)[..., None]
    out[ring, :3] = tint[ring] * 0.22 + OUTLINE * 0.8
    out[ring, 3] = 255
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')
