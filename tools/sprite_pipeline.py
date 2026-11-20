"""Santa Pancadaria — definitive sprite pipeline.

Reads the approved reference sheets (art/reference/*.webp), removes the drawn
checkerboard background (it is NOT real transparency), segments the frames,
normalises scale and pivots (feet), and packs Phaser JSON-hash atlases into
public/assets/characters/<name>/.

Usage:
  python3 tools/sprite_pipeline.py debug     # writes art/work/debug_*.png with frame ids
  python3 tools/sprite_pipeline.py export    # writes atlases + previews
"""
from __future__ import annotations
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parents[1]
REF = ROOT / 'art' / 'reference'
WORK = ROOT / 'art' / 'work'
OUT = ROOT / 'public' / 'assets' / 'characters'

SHEETS = {
    'bruno': dict(file='02_bruno_sprite_sheet.webp', chroma=34, tol=11, dark_protect=70, lo_margin=30,
                  exclude=[(0, 0, 200, 286),                       # left-top portrait
                           (215, 1016, 530, 1050), (1070, 1016, 1370, 1050),  # row labels
                           (890, 1308, 1025, 1346)]),
    'miyuki': dict(file='03_miyuki_sprite_sheet.webp', chroma=30, tol=9, dark_protect=70, lo_margin=8,
                   exclude=[(0, 0, 1526, 57), (0, 55, 125, 135),   # header bar + portrait
                            (552, 160, 720, 192), (1222, 160, 1400, 192),
                            (688, 324, 862, 356), (1222, 324, 1435, 356),
                            (418, 470, 590, 502), (1222, 488, 1365, 520),
                            (122, 658, 308, 690), (692, 658, 858, 690), (1232, 658, 1415, 690),
                            (252, 824, 452, 852), (936, 824, 1120, 852),
                            (66, 848, 284, 876), (436, 848, 580, 876), (766, 848, 955, 876),
                            (1160, 848, 1315, 876), (1160, 890, 1526, 1016)]),  # UI mock
}

def achromatic_peaks(rgb: np.ndarray, chroma_thr: int, n=2, min_sep=14):
    chroma = rgb.max(2) - rgb.min(2)
    lum = rgb.mean(2)
    vals = lum[chroma <= chroma_thr]
    if vals.size < 200:
        return []
    h, e = np.histogram(vals, bins=np.arange(0, 257, 2))
    centers = e[:-1] + 1
    peaks = []
    order = np.argsort(h)[::-1]
    for i in order:
        if h[i] < vals.size * 0.01:
            break
        c = centers[i]
        if all(abs(c - p) >= min_sep for p in peaks):
            peaks.append(float(c))
        if len(peaks) >= n:
            break
    return peaks

def bg_mask(rgb, peaks, chroma_thr, tol):
    """Background = achromatic pixels whose luminance lies anywhere between the
    darkest and the brightest checker level (cell-boundary pixels are blends)."""
    chroma = rgb.max(2) - rgb.min(2)
    lum = rgb.mean(2)
    lo, hi = min(peaks) - tol * 0.6, max(peaks) + tol
    return (lum >= lo) & (lum <= hi) & (chroma <= chroma_thr)

def clean(fg: np.ndarray, min_fg=25, max_hole=120):
    lab, n = ndi.label(fg)
    if n:
        sizes = ndi.sum(fg, lab, range(1, n + 1))
        keep = np.zeros(n + 1, bool); keep[1:] = sizes >= min_fg
        fg = keep[lab]
    holes = ~fg
    lab, n = ndi.label(holes)
    if n:
        sizes = ndi.sum(holes, lab, range(1, n + 1))
        fill = np.zeros(n + 1, bool); fill[1:] = sizes <= max_hole
        fg = fg | fill[lab]
    return fg

def build_mask(name):
    cfg = SHEETS[name]
    img = Image.open(REF / cfg['file']).convert('RGB')
    rgb = np.array(img).astype(np.int32)
    H, W, _ = rgb.shape
    lum = rgb.mean(2); chroma = rgb.max(2) - rgb.min(2)
    peaks = achromatic_peaks(rgb, cfg['chroma'], n=4)
    lo = min(peaks) - cfg['lo_margin']
    # B: wide background candidates (any neutral gray between the darkest checker
    # level and near-white). Residue cells with odd levels are included.
    cand = (chroma <= cfg['chroma']) & (lum >= lo) & (lum <= 215)
    if cfg['dark_protect']:
        cand &= ~((lum < cfg['dark_protect']) & (chroma >= 5))
    bright_rows = ((lum > 150) & (chroma <= 6)).mean(1) > 0.6
    sep = np.zeros_like(cand); sep[bright_rows] = True
    cand |= sep & (lum > 150) & (chroma <= 8)
    for (x0, y0, x1, y1) in cfg['exclude']:
        cand[y0:y1, x0:x1] = True
    # outside = candidates connected to the image border
    lab, n = ndi.label(cand)
    border = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    border = border[border > 0]
    outside = np.isin(lab, border)
    # enclosed pure-gray pockets (checker seen through an arm loop) are background too
    strict = bg_mask(rgb, peaks, 2, cfg['tol'])
    enc = strict & ~outside
    lab2, n2 = ndi.label(enc)
    if n2:
        sizes = ndi.sum(enc, lab2, range(1, n2 + 1))
        big = np.zeros(n2 + 1, bool); big[1:] = sizes >= 150
        outside |= big[lab2]
    # remove 1-2 px tunnels into hair/outlines, then speck/hole cleanup
    outside = ndi.binary_opening(outside, structure=np.ones((3, 3)))
    fg = clean(~outside)
    # drop achromatic components (labels, stray gray residue, UI mock bars)
    lab3, n3 = ndi.label(fg)
    if n3:
        idx = range(1, n3 + 1)
        mean_chroma = ndi.mean(chroma, lab3, idx)
        sizes = ndi.sum(fg, lab3, idx)
        keep = np.ones(n3 + 1, bool)
        for i, (mc, sz) in enumerate(zip(mean_chroma, sizes), start=1):
            if mc < 9 and sz < 20000:
                keep[i] = False
        fg = keep[lab3] & fg
    # bands from row occupancy
    occ = fg.sum(1) > 2
    bands = []
    y = 0
    while y < H:
        if occ[y]:
            y0 = y
            while y < H and (occ[y] or occ[y:y + 6].any()):
                y += 1
            bands.append((y0, y))
        y += 1
    return img, rgb, fg, bands

def segment(fg, bands=None, gap=12, voverlap=0.25):
    """2D grouping: components close horizontally and overlapping vertically form a frame."""
    lab, n = ndi.label(fg)
    if not n:
        return []
    objs = ndi.find_objects(lab)
    comps = []
    for i, sl in enumerate(objs):
        ys, xs = sl
        area = int((lab[sl] == i + 1).sum())
        if area < 60:
            continue
        comps.append([xs.start, xs.stop, ys.start, ys.stop, area])
    merged = True
    while merged:
        merged = False
        comps.sort()
        out = []
        for c in comps:
            hit = None
            for g in out:
                hgap = max(c[0] - g[1], g[0] - c[1])
                ov = min(c[3], g[3]) - max(c[2], g[2])
                minh = min(c[3] - c[2], g[3] - g[2])
                if hgap <= gap and ov >= voverlap * minh:
                    hit = g; break
            if hit:
                hit[0] = min(hit[0], c[0]); hit[1] = max(hit[1], c[1])
                hit[2] = min(hit[2], c[2]); hit[3] = max(hit[3], c[3]); hit[4] += c[4]
                merged = True
            else:
                out.append(list(c))
        comps = out
    frames = []
    comps.sort(key=lambda c: (round(c[3] / 60), c[0]))
    for i, g in enumerate(comps):
        if g[4] < 400:
            continue
        frames.append(dict(id=len(frames), x0=g[0], x1=g[1], y0=g[2], y1=g[3], area=g[4], kind='frame'))
    return frames

def debug(name):
    img, rgb, fg, bands = build_mask(name)
    frames = segment(fg, bands)
    WORK.mkdir(parents=True, exist_ok=True)
    # overlay: dim background to magenta so leftovers are visible
    arr = np.array(img).copy()
    arr[~fg] = (arr[~fg] * 0.25 + np.array([255, 0, 255]) * 0.75).astype(np.uint8)
    ov = Image.fromarray(arr)
    d = ImageDraw.Draw(ov)
    for (y0, y1) in bands:
        d.line([(0, y0), (ov.width, y0)], fill=(0, 255, 0), width=1)
        d.line([(0, y1), (ov.width, y1)], fill=(0, 128, 0), width=1)
    for f in frames:
        d.rectangle([f['x0'], f['y0'], f['x1'], f['y1']], outline=(255, 255, 0), width=2)
        d.text((f['x0'] + 3, f['y0'] + 3), str(f['id']), fill=(255, 255, 0))
    ov.save(WORK / f'debug_{name}.png')
    (WORK / f'frames_{name}.json').write_text(json.dumps(frames, indent=1))
    print(name, 'bands', bands)
    for f in frames:
        print(' ', f['id'], (f['x0'], f['y0'], f['x1'], f['y1']), 'c', ((f['x0'] + f['x1']) // 2, (f['y0'] + f['y1']) // 2), 'h', f['y1'] - f['y0'])

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'debug'
    if cmd == 'debug':
        for n in SHEETS:
            debug(n)
    elif cmd == 'export':
        from sprite_export import export_all  # noqa
        export_all()
