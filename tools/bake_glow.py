"""Neon light of the painted layers. Bright, saturated pixels (neon tubes,
lit windows, street lamps) are blurred into a soft halo and added onto the
layer, so the neon glows without a per-frame bloom shader (Phaser's bloom FX
costs a full-screen blur every frame; even an additive overlay layer cost ~25%
of the frame rate in software rendering). tools/pixelize_stages.py calls
light() on the sky and mid layers right after quantizing them.

Blurs wrap horizontally, because the layers tile.
"""
from __future__ import annotations
import numpy as np
from PIL import Image

# how much light each stage throws (metro is lit by flat fluorescent tubes)
GAIN = {'centro': 1.0, 'industrial': 0.8, 'metro': 0.45, 'entretenimento': 1.1, 'complexo': 0.8}


def box(a: np.ndarray, r: int) -> np.ndarray:
    """Separable box blur, wrapping in x, clamped in y."""
    k = 2 * r + 1
    acc = sum(np.roll(a, d, 1) for d in range(-r, r + 1)) / k
    pad = np.concatenate([np.repeat(acc[:1], r, 0), acc, np.repeat(acc[-1:], r, 0)], 0)
    c = np.cumsum(np.concatenate([np.zeros_like(pad[:1]), pad], 0), 0)
    return (c[k:] - c[:-k]) / k


def blur(a, r):
    for _ in range(3): a = box(a, r)
    return a


def glow_arr(im: Image.Image, gain: float) -> np.ndarray:
    a = np.asarray(im.convert('RGBA')).astype(np.float32) / 255.0
    rgb, al = a[..., :3], a[..., 3:4]
    mx, mn = rgb.max(-1, keepdims=True), rgb.min(-1, keepdims=True)
    sat = (mx - mn) / np.maximum(mx, 1e-6)
    # neon: bright and saturated; lamps/windows: very bright
    w = np.clip((mx - 0.55) / 0.35, 0, 1) * np.clip((sat - 0.25) / 0.35, 0, 1) + np.clip((mx - 0.82) / 0.15, 0, 1) * 0.6
    src = rgb * w * al
    halo = blur(src, 3) * 1.4 + blur(src, 9) * 1.8
    halo = np.clip(halo * gain, 0, 1)
    alpha = np.clip(halo.max(-1, keepdims=True) * 1.4, 0, 1)
    col = halo / np.maximum(alpha, 1e-3)
    return np.concatenate([np.clip(col, 0, 1), alpha], -1)


def light(im: Image.Image, theme: str, layer: str) -> Image.Image:
    """The layer with its own glow added (halo spills over transparent sky)."""
    g = np.asarray(glow_arr(im, GAIN.get(theme, 1.0) * (0.7 if layer == 'sky' else 1.0)))
    a = np.asarray(im.convert('RGBA')).astype(np.float32) / 255.0
    ga = g[..., 3:4]
    rgb = 1 - (1 - a[..., :3]) * (1 - g[..., :3] * ga * 0.8)          # screen blend
    halo_only = a[..., 3:4] < 0.5
    rgb = np.where(halo_only, g[..., :3], rgb)
    alpha = np.maximum(a[..., 3:4], ga * 0.55)
    return Image.fromarray((np.clip(np.concatenate([rgb, alpha], -1), 0, 1) * 255).astype(np.uint8), 'RGBA')
