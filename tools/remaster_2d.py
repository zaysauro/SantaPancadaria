"""Remaster of the original 2D sprites (the art cut from art/reference).

Reads the untouched v0.2 hero atlases kept in art/sprites_2d_src/ and writes cleaner
versions the game loads (public/assets/characters/<id>/, public/assets/enemies/):

  * removes leftovers of the checkerboard background and loose debris pixels,
  * repairs frames cut wrong from the sheets: Miyuki's punch/hit frames drawn
    with baggy jeans get her own shorts-and-sneakers legs from the guard stance,
    and Bruno's walk frame with Miyuki's bare legs is dropped,
  * cleans compression noise without blurring details, adds a little contrast
    and colour,
  * resamples once to the exact on-screen size (Lanczos + sharpening), so the
    game draws the sprites 1:1 instead of shrinking them blurry at runtime,
  * adds a thin dark outline so every fighter reads on the busy streets,
  * rebuilds the enemies as clean palette swaps of the heroes (as the original
    game did), with smoothed colour regions instead of speckled hue swaps,
  * maps the old animation names onto the move set used by the game today
    (jab, cross, sweep, grab, knee...) by pointing frames at the same pixels.

Usage: python3 tools/remaster_2d.py [id ...]
"""
from __future__ import annotations
import json, sys
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pngopt import save_png

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'art' / 'sprites_2d_src'
HEROES = {'bruno', 'miyuki'}
BASE = {'bruno': 'bruno', 'miyuki': 'miyuki', 'capanga': 'bruno', 'armado': 'bruno', 'ligeira': 'miyuki',
        'brutamontes': 'bruno', 'atirador': 'bruno', 'elite': 'bruno', 'domneon': 'bruno', 'ferrugem': 'bruno',
        'faisca': 'miyuki', 'mcblitz': 'bruno', 'comandante': 'miyuki'}
# on-screen size of each roster member (what the game used to apply at runtime)
SCALE = {'bruno': 0.68, 'miyuki': 0.68, 'capanga': 0.68, 'armado': 0.68, 'ligeira': 0.68, 'brutamontes': 0.86,
         'atirador': 0.68, 'elite': 0.92, 'domneon': 1.02, 'ferrugem': 1.18, 'faisca': 0.98, 'mcblitz': 1.0,
         'comandante': 1.1}
OUTLINE = np.array([18, 10, 26], np.float32)
ATLAS_W = 2048

# game animation -> frames of the original sheets (anim, index)
def seq(a, *ix): return [(a, i) for i in ix]
MAP = {
    'bruno': {
        'idle': seq('idle', 0, 1, 2, 3), 'walk': seq('walk', 0, 1, 2, 3), 'run': seq('run', 0, 1, 2, 3, 4, 5),
        'crouch': seq('crouch', 0, 1, 2), 'jump_start': seq('jump_start', 0), 'jump': seq('jump', 0, 1), 'fall': seq('fall', 0),
        'jab': seq('punch', 0, 1), 'cross': seq('punch', 3, 2), 'heavy': seq('heavy', 0, 1), 'kick': seq('heavy', 0, 1),
        'special': seq('special', 0, 1, 2, 3, 4), 'charge': seq('special', 1, 2), 'sweep': seq('special', 0, 1),
        'swing': seq('heavy', 0, 1), 'throw': seq('heavy', 0, 1), 'airpunch': seq('punch', 2), 'airkick': seq('jump', 1),
        'grab': seq('punch', 0), 'knee': seq('heavy', 1), 'held': seq('hit', 0), 'hit': seq('hit', 0), 'hit2': seq('crouch', 2),
        'knockdown': seq('knockdown', 0), 'lying': seq('lying', 0), 'getup': seq('crouch', 0, 1, 2),
        'dash': seq('run', 2, 3, 4), 'victory': seq('victory', 0, 1), 'taunt': seq('victory', 0),
    },
    'miyuki': {
        'idle': seq('idle', 0, 1, 2, 3), 'walk': seq('walk', 0, 1, 2, 3, 4, 5), 'run': seq('walk', 0, 1, 2, 3, 4, 5),
        'crouch': seq('idle', 2), 'jump_start': seq('jump_start', 0), 'jump': seq('jump', 0), 'fall': seq('fall', 0),
        'jab': seq('punch', 0, 1), 'cross': seq('punch', 0, 2), 'heavy': seq('kick', 3, 2), 'kick': seq('kick', 0, 1, 2, 3, 4),
        'special': seq('special', 0, 1, 2), 'charge': seq('kick', 0, 1), 'sweep': seq('kick', 0, 1),
        'swing': seq('punch', 0, 2), 'throw': seq('punch', 0, 2), 'airpunch': seq('jump', 0), 'airkick': seq('kick', 2),
        'grab': seq('punch', 0), 'knee': seq('kick', 3), 'held': seq('hit', 1), 'hit': seq('hit', 1), 'hit2': seq('hit', 1),
        'knockdown': seq('hit', 1), 'lying': seq('lying', 1), 'getup': seq('getup', 0), 'dash': seq('walk', 1, 2, 3),
        'victory': seq('victory', 0, 1), 'taunt': seq('victory', 1), 'fx_slash': seq('fx_slash', 0, 1), 'fx_dust': seq('fx_dust', 0),
    },
}
# The sheets were drawn at different sizes: Bruno's standing idle is ~16% bigger
# than his walk/fight drawings and some of Miyuki's poses are too. Measured on the
# head (cap / face) and on standing height, these bring every drawing to the
# walk cycle's scale so the fighter keeps one size while changing animation.
DRAW_SCALE = {
    'bruno': {'idle': 0.86, 'victory/1': 0.86},
    'miyuki': {'victory': 0.9, 'jump_start': 0.95, 'special': 0.88},
}
# Miyuki frames drawn with jeans: legs come from this guard frame
LEG_FIX = {'punch/0': 'idle/0', 'punch/1': 'idle/0', 'punch/2': 'idle/2', 'hit/0': 'idle/2'}


def load(cid):
    js = json.loads((SRC / f'{cid}.json').read_text())
    sheet = Image.open(SRC / f'{cid}.png').convert('RGBA')
    out = {}
    for k, v in js['frames'].items():
        f = v['frame']
        im = sheet.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))
        out[k.split('/', 1)[1]] = (np.asarray(im).astype(np.float32), v['pivot']['x'] * f['w'])
    return out


# ---------------------------------------------------------------- repairs
def _rows(mask, frac=0.4):
    h = mask.shape[0]
    cnt = mask.sum(1)
    for y in range(int(h * frac), h):
        if cnt[y] >= 6: return y
    return None


def leg_geometry(hero):
    """Measures the waist line of the jeans frames and of the guard legs on the
    hero atlas; recoloured enemies reuse the same geometry (identical frames)."""
    geo = {}
    for tgt, src in LEG_FIX.items():
        t, s = hero[tgt][0], hero[src][0]
        tr, tg, tb = t[..., 0], t[..., 1], t[..., 2]
        jeans = (t[..., 3] > 128) & (tb > tr + 6) & ((tr + tg + tb) / 3 < 115)
        sr, sg, sb = s[..., 0], s[..., 1], s[..., 2]
        shorts = (s[..., 3] > 128) & (sb > sr + 25) & (sb > 95)
        ty, sy = _rows(jeans), _rows(shorts)
        tx = np.nonzero(jeans[ty:ty + 6].any(0))[0].mean()
        sx = np.nonzero(shorts[sy:sy + 6].any(0))[0].mean()
        geo[tgt] = (src, int(ty), int(sy), float(tx - sx))
    return geo


def fix_legs(frames, geo):
    for tgt, (src, ty, sy, dx) in geo.items():
        t, px = frames[tgt]; s, spx = frames[src]
        ov = min(6, sy, ty)                                               # legs start a little higher, under the shirt
        lower = s[sy - ov:]
        H = ty - ov + lower.shape[0]
        x0 = int(round(dx))
        left = min(0, x0); right = max(t.shape[1], x0 + s.shape[1])
        W = right - left
        out = np.zeros((H, W, 4), np.float32)
        ox = -left
        out[ty - ov:, ox + x0:ox + x0 + s.shape[1]] = lower                  # guard legs (shorts + sneakers)
        up = t[:ty + 3].copy()                                            # body, with the shirt hem over the shorts
        jeans = (up[..., 2] > up[..., 0] + 6) & (up[..., :3].mean(-1) < 115)   # no denim may show above the shorts
        up[ty - 6:][jeans[ty - 6:], 3] = 0
        a = up[..., 3:4] / 255.0
        region = out[:ty + 3, ox:ox + t.shape[1]]
        region[..., :3] = up[..., :3] * a + region[..., :3] * (1 - a)
        region[..., 3] = np.maximum(region[..., 3], up[..., 3])
        frames[tgt] = (out, spx + ox + x0)                                # stand where the guard legs stand


# ---------------------------------------------------------------- cleanup
def _shift(a, dy, dx):
    return np.roll(np.roll(a, dy, 0), dx, 1)


# frames whose effect (slash / shock wave) was cut with the checkerboard inside it:
# (fraction of the width, from the left, that holds the fighter and stays protected)
FX_FRAMES = {'miyuki': {'special/0': 0.5, 'special/1': 0.45, 'special/2': 0.4, 'fx_slash/0': 0.0, 'fx_slash/1': 0.0, 'kick/0': 0.55, 'kick/1': 0.6},
             'bruno': {'special/0': 0.55, 'special/2': 0.5}}


def remove_checker(a, fx_keep=None):
    rgb, al = a[..., :3], a[..., 3]
    mx, mn = rgb.max(-1), rgb.min(-1)
    lum = rgb.mean(-1)
    mean = sum(_shift(lum, dy, dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1)) / 9
    var = sum((_shift(lum, dy, dx) - mean) ** 2 for dy in (-1, 0, 1) for dx in (-1, 0, 1)) / 9
    # checker squares are flat; denim highlights and folds of the same grey are textured
    near = al < 40
    for _ in range(2): near = near | _shift(near, 1, 0) | _shift(near, -1, 0) | _shift(near, 0, 1) | _shift(near, 0, -1)
    flat = (var < 45) | near
    cand = (al > 0) & flat & (((mx - mn < 16) & (var < 90)) | (mx - mn < 11)) & (lum > 60) & (lum < 228)
    # the dark squares of the checkerboard (~48,42,42): neutral, never bluish (denim) or brown (hair)
    b_r = rgb[..., 2] - rgb[..., 0]
    band = al < 40
    for _ in range(9): band = band | _shift(band, 1, 0) | _shift(band, -1, 0) | _shift(band, 0, 1) | _shift(band, 0, -1)
    cand |= (al > 0) & band & (var < 160) & (mx - mn < 12) & (b_r < 5) & (lum >= 34) & (lum <= 78)
    soles = (np.arange(a.shape[0])[:, None] > a.shape[0] * 0.9) & (lum > 140)
    cand &= ~soles
    gone = al < 40
    passable = cand
    if fx_keep is not None:
        # inside effects the squares pick up the glow colour: accept any dull pixel,
        # and let the flood cross the bright effect itself, away from the fighter
        cols = np.arange(a.shape[1])[None, :] >= int(a.shape[1] * fx_keep)
        dull = (al > 0) & (mx - mn < 34) & (lum > 30) & (lum < 215)
        fx = (al > 0) & (mx - mn > 60)
        cand = cand | (dull & cols)
        passable = cand | (fx & cols)
    reach = gone.copy()
    for _ in range(200):     # flood from the transparent outside
        grow = passable & ~reach & (_shift(reach, 1, 0) | _shift(reach, -1, 0) | _shift(reach, 0, 1) | _shift(reach, 0, -1))
        if not grow.any(): break
        reach |= grow
    a[reach & cand, 3] = 0
    return a


def harden(a):
    """Hard alpha: the half-transparent fringe of the original cut is grey background."""
    a[..., 3] = np.where(a[..., 3] < 110, 0, 255)
    return a


def open_mask(a):
    """Cuts 1px spurs and hairlines left by the cut (morphological opening)."""
    m = a[..., 3] > 0
    er = m & _shift(m, 1, 0) & _shift(m, -1, 0) & _shift(m, 0, 1) & _shift(m, 0, -1)
    di = er | _shift(er, 1, 0) | _shift(er, -1, 0) | _shift(er, 0, 1) | _shift(er, 0, -1)
    a[m & ~di, 3] = 0
    return a


def fill_holes(a):
    """Holes punched through light areas (white tee, sneakers) by the original cut:
    transparent pockets mostly bordered by bright cloth are painted back in from
    their neighbours. Real gaps (between arm and body) are bordered by skin/hair."""
    m = a[..., 3] > 0
    h, w = m.shape
    lum = a[..., :3].mean(-1)
    # closing (radius 3) marks pockets the body almost encloses
    cl = m.copy()
    for _ in range(3): cl = cl | _shift(cl, 1, 0) | _shift(cl, -1, 0) | _shift(cl, 0, 1) | _shift(cl, 0, -1)
    for _ in range(3): cl = cl & _shift(cl, 1, 0) & _shift(cl, -1, 0) & _shift(cl, 0, 1) & _shift(cl, 0, -1)
    # plus fully enclosed holes: transparent pixels the outside flood cannot reach
    out = np.zeros_like(m); out[0, :] = out[-1, :] = True; out[:, 0] = out[:, -1] = True; out &= ~m
    for _ in range(400):
        g = ~m & ~out & (_shift(out, 1, 0) | _shift(out, -1, 0) | _shift(out, 0, 1) | _shift(out, 0, -1))
        if not g.any(): break
        out |= g
    cand = (cl | ~out) & ~m
    lab = np.zeros((h, w), np.int32); n = 0
    for y0, x0 in zip(*np.nonzero(cand)):
        if lab[y0, x0]: continue
        n += 1; q = deque([(y0, x0)]); lab[y0, x0] = n; pix = []
        while q:
            y, x = q.popleft(); pix.append((y, x))
            for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= yy < h and 0 <= xx < w and cand[yy, xx] and not lab[yy, xx]:
                    lab[yy, xx] = n; q.append((yy, xx))
        ys = np.array([p[0] for p in pix]); xs = np.array([p[1] for p in pix])
        ring = np.zeros((h, w), bool)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ring[np.clip(ys + dy, 0, h - 1), np.clip(xs + dx, 0, w - 1)] = True
        ring &= m
        if not ring.any() or len(pix) > 400: continue
        bright = (lum[ring] > 150).mean()
        enclosed = not out[ys, xs].any()
        if bright > 0.55 or (enclosed and len(pix) < 120):
            hole = lab == n
            for _ in range(40):      # grow colour in from the border
                if not hole.any(): break
                acc = np.zeros((h, w, 3), np.float32); cnt = np.zeros((h, w), np.float32)
                have = a[..., 3] > 0
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nh = _shift(have, dy, dx); acc += _shift(a[..., :3], dy, dx) * nh[..., None]; cnt += nh
                grow = hole & (cnt > 0)
                a[grow, :3] = acc[grow] / cnt[grow][:, None]; a[grow, 3] = 255
                hole &= ~grow
    return a


# drawings whose white tee / sneakers were punched through when the white
# checker squares were cut away: every pocket the body surrounds gets painted back
PATCH_FRAMES = {'miyuki': {'hit/1', 'hit/2', 'victory/1'}}


# boxes (x0, y0, x1, y1, source-sheet pixels) of a white part the cut erased so
# much that only its outline is left: painted back in white cloth
# (target box, source box) in sheet pixels: the right sneaker of the victory pose
# was erased down to its outline, so the left one is copied into its place
MANUAL_FILL = {'miyuki': {'victory/1': [((74, 162), (19, 161, 44, 187))]}}


def patch_white(a, boxes=()):
    for (tx, ty), (x0, y0, x1, y1) in boxes:
        src = a[y0:y1, x0:x1].copy()
        h_, w_ = src.shape[:2]
        h_ = min(h_, a.shape[0] - ty); w_ = min(w_, a.shape[1] - tx)
        dst = a[ty:ty + h_, tx:tx + w_]; sm = src[:h_, :w_, 3] > 0
        dst[sm] = src[:h_, :w_][sm]
    m = a[..., 3] > 0
    h = m.shape[0]
    left = np.maximum.accumulate(m, 1); right = np.maximum.accumulate(m[:, ::-1], 1)[:, ::-1]
    up = np.maximum.accumulate(m, 0); down = np.maximum.accumulate(m[::-1], 0)[::-1]
    rows = np.arange(h)[:, None]
    torso = (rows > h * 0.22) & (rows < h * 0.6)                 # tee only: the gap between the legs stays open
    hole = ~m & left & right & up & down & torso
    # short vertical breaks between tee and shorts (open at the sides)
    near_up = np.zeros_like(m); near_dn = np.zeros_like(m)
    for d in range(1, 9):
        near_up |= _shift(m, d, 0); near_dn |= _shift(m, -d, 0)
    hole |= ~m & near_up & near_dn & torso & left & right
    # sneakers: white checker cut out of the shoe leaves a pocket ringed by the dark
    # shoe outline (the gap between the feet is ringed by skin instead)
    feet = ~m & (left | right) & up & (rows > h * 0.84)
    hsv_h, sat, val = _hsv(a[..., :3])
    skin = m & _hue(hsv_h, 5, 45) & (sat > 0.25) & (val > 0.35)
    W = m.shape[1]; lab = np.zeros(m.shape, np.int32); n = 0
    for y0, x0 in zip(*np.nonzero(feet)):
        if lab[y0, x0]: continue
        n += 1; q = deque([(y0, x0)]); lab[y0, x0] = n; pix = []
        while q:
            y, x = q.popleft(); pix.append((y, x))
            for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= yy < h and 0 <= xx < W and feet[yy, xx] and not lab[yy, xx]:
                    lab[yy, xx] = n; q.append((yy, xx))
        comp = lab == n
        ring = m & (_shift(comp, 1, 0) | _shift(comp, -1, 0) | _shift(comp, 0, 1) | _shift(comp, 0, -1))
        if ring.any() and skin[ring].mean() < 0.25 and len(pix) < 220:
            hole |= comp
    for _ in range(60):
        if not hole.any(): break
        have = a[..., 3] > 0
        acc = np.zeros(a.shape[:2] + (3,), np.float32); cnt = np.zeros(a.shape[:2], np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nh = _shift(have, dy, dx)
            nl = (_shift(a[..., :3].mean(-1), dy, dx) > 120) * 4.0  # grow from the cloth, not the dark edges
            w_ = nh * (0.25 + nl)
            acc += _shift(a[..., :3], dy, dx) * w_[..., None]; cnt += w_
        grow = hole & (cnt > 0)
        a[grow, :3] = acc[grow] / cnt[grow][:, None]; a[grow, 3] = 255
        hole &= ~grow
    return a


def remove_debris(a):
    m = a[..., 3] > 40
    h, w = m.shape
    lab = np.zeros((h, w), np.int32); sizes = [0]
    for y0, x0 in zip(*np.nonzero(m)):
        if lab[y0, x0]: continue
        n = len(sizes); q = deque([(y0, x0)]); lab[y0, x0] = n; c = 0
        while q:
            y, x = q.popleft(); c += 1
            for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1), (y + 1, x + 1), (y - 1, x - 1), (y + 1, x - 1), (y - 1, x + 1)):
                if 0 <= yy < h and 0 <= xx < w and m[yy, xx] and not lab[yy, xx]:
                    lab[yy, xx] = n; q.append((yy, xx))
        sizes.append(c)
    sizes = np.array(sizes)
    keep = sizes >= max(30, sizes.max() * 0.02); keep[0] = False
    a[~keep[lab], 3] = 0
    return a


def enhance(a):
    rgb = a[..., :3]
    med = np.asarray(Image.fromarray(rgb.astype(np.uint8)).filter(ImageFilter.MedianFilter(3))).astype(np.float32)
    calm = np.abs(rgb - med).max(-1, keepdims=True) < 20      # only flatten low-amplitude compression noise
    rgb = np.where(calm, med * 0.7 + rgb * 0.3, rgb)
    x = rgb / 255.0
    x = x + (x - x * x) * (x - 0.5) * 0.5                       # gentle S-curve
    g = x.mean(-1, keepdims=True)
    x = g + (x - g) * 1.12                                      # a touch more colour
    a[..., :3] = np.clip(x, 0, 1) * 255
    return a


def resample(a, s):
    h, w = a.shape[:2]
    size = (max(1, round(w * s)), max(1, round(h * s)))
    pre = a.copy(); pre[..., :3] *= pre[..., 3:4] / 255.0
    im = Image.fromarray(np.clip(pre, 0, 255).astype(np.uint8), 'RGBA').resize(size, Image.LANCZOS)
    im = im.filter(ImageFilter.UnsharpMask(radius=0.8, percent=70, threshold=2))
    b = np.asarray(im).astype(np.float32)
    al = b[..., 3:4] / 255.0
    b[..., :3] = np.where(al > 0.01, b[..., :3] / np.maximum(al, 0.01), 0)
    b[..., 3] = np.where(b[..., 3] < 50, 0, np.where(b[..., 3] > 205, 255, b[..., 3]))
    return np.clip(b, 0, 255)


def outline(a):
    h, w = a.shape[:2]
    out = np.zeros((h + 2, w + 2, 4), np.float32); out[1:-1, 1:-1] = a
    m = out[..., 3] > 128
    ring = ~m & (_shift(m, 1, 0) | _shift(m, -1, 0) | _shift(m, 0, 1) | _shift(m, 0, -1))
    ol = np.zeros_like(out); ol[ring, :3] = OUTLINE; ol[ring, 3] = 215
    al = out[..., 3:4] / 255.0
    res = ol.copy()
    res[..., :3] = out[..., :3] * al + ol[..., :3] * (1 - al)
    res[..., 3] = np.maximum(out[..., 3], ol[..., 3])
    return res


# ---------------------------------------------------------------- 16-bit finish
# Pixel-art conventions applied after resampling (see the v0.8 notes in the README):
#  * edge-preserving smoothing: removes the JPEG mush of the source sheets, keeps edges;
#  * hue-shifted shading: shadows lean to cool violet, highlights to warm cream,
#    instead of only getting darker/lighter;
#  * one palette per fighter (no dithering): every frame shares the same colours;
#  * rim light: a cool edge light on the top/back edges facing the street neon;
#  * selective outline: the outline is a dark shade of the colour it wraps.
SHADOW_TINT = np.array([46, 30, 92], np.float32)
LIGHT_TINT = np.array([255, 238, 205], np.float32)
RIM = np.array([168, 226, 255], np.float32)


def denoise(a):
    """3x3 bilateral filter on the opaque pixels."""
    rgb = a[..., :3]; m = a[..., 3] > 0
    acc = np.zeros_like(rgb); wsum = np.zeros(rgb.shape[:2], np.float32)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            n = _shift(rgb, dy, dx); nm = _shift(m, dy, dx)
            d2 = ((n - rgb) ** 2).sum(-1)
            w = np.exp(-d2 / (2 * 22.0 ** 2)) * nm * (1.0 if dy == dx == 0 else 0.7)
            acc += n * w[..., None]; wsum += w
    out = a.copy()
    out[..., :3] = np.where(m[..., None], acc / np.maximum(wsum, 1e-6)[..., None], rgb)
    return out


def hue_shift(a):
    rgb = a[..., :3]
    L = (rgb @ np.array([0.3, 0.55, 0.15], np.float32)) / 255.0
    sh = np.clip((0.42 - L) / 0.42, 0, 1)[..., None] * 0.22        # deep shadows take up to 22% violet
    hi = np.clip((L - 0.72) / 0.28, 0, 1)[..., None] * 0.18        # highlights warm up
    mx, mn = rgb.max(-1), rgb.min(-1)
    fx = ((mx - mn) > 90) & (rgb[..., 2] > rgb[..., 1] + 40)        # magenta/cyan effects keep their colour
    sh[fx] = 0; hi = np.where(fx[..., None], 0, hi)
    dark = rgb * (1 - sh) + SHADOW_TINT * (rgb.mean(-1, keepdims=True) / 128.0) * sh
    a[..., :3] = np.clip(dark * (1 - hi) + LIGHT_TINT * hi, 0, 255)
    return a


def rim_light(a):
    """Cool light on silhouette pixels whose top or back (left: fighters face right) is open."""
    m = a[..., 3] > 128
    open_up = m & ~_shift(m, 1, 0)
    open_back = m & ~_shift(m, 0, 1)
    open_up2 = m & ~_shift(m, 2, 0) & ~open_up
    k = open_up * 0.42 + open_back * 0.32 + open_up2 * 0.16
    k = np.clip(k, 0, 0.5)[..., None]
    rgb = a[..., :3]
    lum = rgb.mean(-1, keepdims=True) / 255.0
    a[..., :3] = np.clip(rgb * (1 - k) + RIM * (0.55 + lum * 0.45) * k, 0, 255)
    return a


def palette_for(images, colors=96):
    px = np.concatenate([im[im[..., 3] > 128][:, :3] for im in images]).astype(np.uint8)
    if len(px) > 300000: px = px[np.random.default_rng(3).choice(len(px), 300000, replace=False)]
    side = int(np.ceil(np.sqrt(len(px))))
    buf = np.zeros((side * side, 3), np.uint8); buf[:len(px)] = px; buf[len(px):] = px[0]
    return Image.fromarray(buf.reshape(side, side, 3), 'RGB').quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)


def quantize(a, pal):
    q = Image.fromarray(np.clip(a[..., :3], 0, 255).astype(np.uint8), 'RGB').quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB')
    out = a.copy(); out[..., :3] = np.asarray(q).astype(np.float32)
    out[..., 3] = np.where(a[..., 3] > 128, 255, 0)
    return out


def selout(a):
    """1px outline, coloured as a dark shade of the neighbouring sprite colour."""
    h, w = a.shape[:2]
    out = np.zeros((h + 2, w + 2, 4), np.float32); out[1:-1, 1:-1] = a
    m = out[..., 3] > 128
    acc = np.zeros(out.shape[:2] + (3,), np.float32); n = np.zeros(out.shape[:2], np.float32)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        nm = _shift(m, dy, dx); acc += _shift(out[..., :3], dy, dx) * nm[..., None]; n += nm
    ring = ~m & (n > 0)
    tint = acc / np.maximum(n, 1)[..., None]
    out[ring, :3] = tint[ring] * 0.28 + OUTLINE * 0.75
    out[ring, 3] = 255
    return out


# ---------------------------------------------------------------- palette swaps
# Enemies are palette swaps of the heroes, as in the original game. Regions are
# found on the clean hero frame, smoothed (no speckles), then repainted with a
# target colour that keeps the original shading.
def _hsv(rgb):
    mx = rgb.max(-1); mn = rgb.min(-1); d = mx - mn
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    safe = np.where(d > 1e-6, d, 1)
    h = np.where(mx == r, (g - b) / safe, np.where(mx == g, 2 + (b - r) / safe, 4 + (r - g) / safe))
    h = np.where(d > 1e-6, (h / 6 % 1) * 360, 0)
    sat = np.where(mx > 1e-6, d / np.maximum(mx, 1e-6), 0)
    return h, sat, mx / 255


def _hue(h, lo, hi): return (h >= lo) & (h <= hi) if lo <= hi else (h >= lo) | (h <= hi)


def regions(a, base):
    h, sat, v = _hsv(a[..., :3]); al = a[..., 3] > 40
    H = a.shape[0]; top = np.arange(H)[:, None]
    lab = np.zeros(al.shape, np.int8)
    if base == 'bruno':
        lab[_hue(h, 338, 16) & (sat > 0.3) & (v > 0.1)] = 1                         # hoodie
        lab[_hue(h, 195, 255) & (sat > 0.16) & (v < 0.8)] = 2                       # jeans
        lab[_hue(h, 12, 42) & (sat > 0.22) & (v > 0.45)] = 3                        # skin
        lab[_hue(h, 345, 12) & (sat > 0.2) & (sat < 0.56) & (v > 0.5)] = 3          # reddish skin (not the saturated hoodie)
        lab[(v < 0.26) & (top < H * 0.2) & (lab != 3)] = 4                          # cap
        lab[(top > H * 0.9) & (sat < 0.22) & (v > 0.5)] = 6                         # sneakers
        lab[(lab == 0) & (top > H * 0.45) & (top < H * 0.93) & ~(_hue(h, 12, 42) & (sat > 0.22) & (v > 0.45))] = 2   # shadowed / torn denim
    else:
        lab[(sat < 0.18) & (v > 0.6)] = 1                                           # tee (and sneakers)
        lab[_hue(h, 200, 250) & (sat > 0.25) & (v < 0.75)] = 2                      # shorts
        lab[(v < 0.32) & (sat < 0.6) & (top < H * 0.45)] = 5                        # hair
        lab[(top > H * 0.82) & (lab == 1)] = 6                                      # sneakers stay white
    lab[(_hue(h, 285, 345) & (sat > 0.25)) | (_hue(h, 180, 215) & (sat > 0.45) & (v > 0.6))] = 0   # slash / shock effects keep their colour
    lab[~al] = 0
    for _ in range(2):                                                              # majority filter
        best = np.zeros(lab.shape, np.int8); bestc = np.zeros(lab.shape, np.int8)
        for l in range(0, 7):
            c = sum((_shift(lab, dy, dx) == l).astype(np.int8) for dy in (-1, 0, 1) for dx in (-1, 0, 1))
            upd = c > bestc; best[upd] = l; bestc[upd] = c[upd]
        lab = np.where(al & (bestc >= 5), best, lab)
    return lab


def _rgb(hexs): return np.array([int(hexs[i:i + 2], 16) for i in (1, 3, 5)], np.float32)


# The villains are the "Ordem dos Iluminados" of the original concept
# (docs/MOD_ARCADE.md): fictional manipulative leaders and their followers.
# region -> colour: 1 top, 2 legs/skirt, 3 skin, 4 cap (becomes hair), 5 hair, 6 shoes
# 'tie'/'shirt': a shirt collar and tie painted on the chest (suits)
SWAPS = {
    'capanga':     {1: '#23232a', 2: '#1e1e24', 3: '#b07850', 4: '#2a1a12', 6: '#16161a', 'tie': '#a01c24', 'shirt': '#ececec'},   # Obreiro
    'armado':      {1: '#eeeeea', 2: '#1c1c22', 3: '#e0b090', 4: '#c8a050', 6: '#16161a', 'tie': '#16161c'},                     # Missionário
    'brutamontes': {1: '#4a4f5a', 2: '#3a3e48', 3: '#8a5434', 4: '#8a5434', 6: '#16161a', 'tie': '#6a1430', 'shirt': '#e8e8e8'},   # Diácono
    'atirador':    {1: '#e8e4d8', 2: '#dcd8c8', 3: '#d0a070', 4: '#2a1a12', 6: '#5a3a20'},                                       # Fanático (túnica)
    'elite':       {1: '#4a1f6e', 2: '#1c1c20', 3: '#8a5030', 4: '#111114', 6: '#111114', 'tie': '#e0b040', 'shirt': '#141414'},   # Capitão da Ordem
    'domneon':     {1: '#e0258c', 2: '#f0f0f0', 3: '#e0b090', 4: '#111114', 6: '#f0f0f0', 'tie': '#ffd84a', 'shirt': '#141414'},   # Pastor Neon
    'ferrugem':    {1: '#d4a83a', 2: '#f4f0e4', 3: '#a06a44', 4: '#3a2a1a', 6: '#b89030', 'tie': '#5a1a8a', 'shirt': '#ffffff'},   # Bispo Ostentação
    'mcblitz':     {1: '#7a1a1a', 2: '#621616', 3: '#c08a60', 4: '#dcdcdc', 6: '#3a2a1a'},                                       # Profeta do Apocalipse (túnica)
    'ligeira':     {1: '#f4f2ec', 2: '#2a3050', 5: '#5a3a22'},                                                                   # Missionária
    'faisca':      {1: '#2a1a3a', 2: '#5a1a2a', 5: '#f0e6c0'},                                                                   # Apóstola do Caos
    'comandante':  {1: '#b0102a', 2: '#2a1040', 5: '#2a160e'},                                                                   # Pastora Naira
}


def swap(a, lab, cid):
    out = a.copy()
    lum = a[..., :3] @ np.array([0.3, 0.55, 0.15], np.float32)
    # denim weave and compression noise turn into stains on light cloth: shade it from a smoothed luminance
    soft = np.asarray(Image.fromarray(np.clip(lum, 0, 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32)
    for reg, col in SWAPS[cid].items():
        if not isinstance(reg, int): continue
        m = lab == reg
        if not m.any(): continue
        tgt = _rgb(col)
        light = tgt.mean() > 170
        L = soft if light else lum
        ref = np.median(L[m]) + 1
        k = (L[m] / ref)[:, None]
        if light: k = 1 - (1 - k) * 0.5                     # light cloth: softer shadows
        rgb = tgt * np.minimum(k, 1) + (255 - tgt) * np.clip(k - 1, 0, 1) * 0.6   # shade down, highlight toward white
        out[m, :3] = np.clip(rgb * 0.88 + a[m, :3] * 0.12 * (tgt.mean() / 128), 0, 255)
    if 4 in SWAPS[cid]:
        uncap(out, lab, lum, _rgb(SWAPS[cid][3]))
    if 'tie' in SWAPS[cid]:
        paint_tie(out, lab, lum, _rgb(SWAPS[cid]['tie']), _rgb(SWAPS[cid].get('shirt', SWAPS[cid][1])))
    return out


def uncap(out, lab, lum, skin_col):
    """The heroes' cap becomes hair: the brim (the part reaching past the face)
    turns into forehead skin, so the dome reads as a haircut, not a cap."""
    H, W = lab.shape
    if W > H * 1.25: return
    face = lab == 3; face[int(H * 0.3):] = False
    cap = lab == 4
    if face.sum() < 30 or not cap.any(): return
    ys, xs = np.nonzero(face)
    fx = np.percentile(xs, 92)                        # front edge of the face (fighters face right)
    cy = np.nonzero(cap)[0]
    brim_top = np.percentile(cy, 45)
    sk = lum[face]; ref = np.median(sk) + 1
    fmax = np.percentile(xs, 99)
    for y, x in zip(*np.nonzero(cap)):
        if x > fmax + 1 and y > brim_top - 3:
            out[y, x, 3] = 0                                 # brim sticking out past the face: cut away
        elif x > fx - 6 and y > brim_top:
            k = min(1.2, lum[y, x] / ref + 0.55)        # brim shadow -> lit forehead
            out[y, x, :3] = np.clip(skin_col * min(k, 1) + (255 - skin_col) * max(0, k - 1) * 0.4, 0, 255)


def paint_tie(out, lab, lum, tie, shirt):
    """Shirt collar and necktie under the chin, on the jacket only, shaded
    with the jacket's own light so it follows the pose."""
    H, W = lab.shape
    if W > H * 0.72: return                                      # only upright poses show a clear chest
    skin = lab == 3
    head = skin.copy(); head[int(H * 0.32):] = False
    ys, xs = np.nonzero(head)
    if len(ys) < 30: return
    chin = int(np.percentile(ys, 97))
    low = ys > chin - 8
    cx = float(np.median(xs[low]))
    jacket = lab == 1
    L = int(H * 0.2)
    ref = np.median(lum[jacket]) + 1 if jacket.any() else 128
    for dy in range(0, L):
        y = chin + 1 + dy
        if y >= H: break
        if dy < 5:   # collar: a V of shirt opening downward
            half = 7 - dy
            cols, col = range(int(cx - half), int(cx + half) + 1), shirt
        else:        # tie: knot, then widening blade with a pointed tip
            t = (dy - 5) / max(1, L - 5)
            half = 1.5 + 2.6 * t if t < 0.85 else (1.5 + 2.6 * 0.85) * (1 - t) / 0.15
            cols, col = range(int(round(cx - half + t * 2)), int(round(cx + half + t * 2)) + 1), tie
        for x in cols:
            if 0 <= x < W and (jacket[y, x] or (dy < 5 and skin[y, x])):
                k = min(1.25, lum[y, x] / ref)
                out[y, x, :3] = np.clip(col * min(k, 1) + (255 - col) * max(0, k - 1) * 0.5, 0, 255)


# ---------------------------------------------------------------- packing
CLEAN = {}


def clean_hero(base, geo):
    """Hero frames with the sheet defects fixed (shared by its palette swaps)."""
    if base not in CLEAN:
        frames = load(base)
        if base == 'miyuki': fix_legs(frames, geo)
        CLEAN[base] = {}
        for k, (a, px) in frames.items():
            a = fill_holes(remove_debris(open_mask(remove_checker(harden(a.copy()), FX_FRAMES[base].get(k)))))
            if k in PATCH_FRAMES.get(base, ()): a = patch_white(a, MANUAL_FILL.get(base, {}).get(k, ()))
            CLEAN[base][k] = (a, px)
    return CLEAN[base]


def remaster(cid, geo):
    base = BASE[cid]
    frames = clean_hero(base, geo)
    done = {}; work = {}
    for key, (a, px) in frames.items():
        s = SCALE[cid] * DRAW_SCALE[base].get(key, DRAW_SCALE[base].get(key.split('/')[0], 1))
        if cid != base: a = swap(a, regions(a, base), cid)
        work[key] = (hue_shift(denoise(resample(enhance(a.copy()), s))), px * s + 1)
    pal = palette_for([w for w, _ in work.values()])
    for key, (a, px) in work.items():
        a = selout(rim_light(quantize(a, pal)))
        done[key] = (Image.fromarray(a.astype(np.uint8), 'RGBA'), px)
    # pack unique source frames
    used = sorted({f'{an}/{i}' for lst in MAP[base].values() for an, i in lst if f'{an}/{i}' in done},
                  key=lambda k: -done[k][0].height)
    x = y = shelf = 0; pos = {}
    for k in used:
        w, h = done[k][0].size
        if x + w + 2 > ATLAS_W: x, y, shelf = 0, y + shelf + 2, 0
        pos[k] = (x, y); x += w + 2; shelf = max(shelf, h)
    H = (y + shelf + 2 + 3) // 4 * 4
    atlas = Image.new('RGBA', (ATLAS_W, H))
    for k in used: atlas.alpha_composite(done[k][0], pos[k])
    js = {}
    for anim, lst in MAP[base].items():
        lst = [f'{an}/{i}' for an, i in lst if f'{an}/{i}' in done]
        for n, k in enumerate(lst):
            im, px = done[k]; ax, ay = pos[k]
            js[f'{cid}/{anim}/{n}'] = {'frame': {'x': ax, 'y': ay, 'w': im.width, 'h': im.height}, 'rotated': False, 'trimmed': False,
                                       'spriteSourceSize': {'x': 0, 'y': 0, 'w': im.width, 'h': im.height},
                                       'sourceSize': {'w': im.width, 'h': im.height},
                                       'pivot': {'x': round(px / im.width, 4), 'y': round((im.height - 1) / im.height, 4)}}
    dest = ROOT / 'public' / 'assets' / ('characters/' + cid if cid in HEROES else 'enemies')
    dest.mkdir(parents=True, exist_ok=True)
    save_png(atlas, dest / f'{cid}.png')
    (dest / f'{cid}.json').write_text(json.dumps({'frames': js, 'meta': {'app': 'santa-pancadaria remaster_2d', 'image': f'{cid}.png', 'size': {'w': ATLAS_W, 'h': H}, 'scale': '1'}}, separators=(',', ':')))
    if cid in HEROES:
        (dest / 'anims.json').write_text(json.dumps({a: len([1 for an, i in l if f'{an}/{i}' in done]) for a, l in MAP[base].items()}))
    print(f'{cid}: {len(used)} drawings, {len(js)} frames -> {ATLAS_W}x{H}')


if __name__ == '__main__':
    geo = leg_geometry(load('miyuki'))
    for cid in sys.argv[1:] or list(BASE):
        remaster(cid, geo)
