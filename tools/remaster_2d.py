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
        'faisca': 'miyuki', 'mcblitz': 'bruno', 'comandante': 'bruno'}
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
        'grab': seq('punch', 0), 'knee': seq('kick', 3), 'held': seq('hit', 1), 'hit': seq('hit', 1, 2), 'hit2': seq('hit', 1),
        'knockdown': seq('hit', 2), 'lying': seq('lying', 1), 'getup': seq('getup', 0), 'dash': seq('walk', 1, 2, 3),
        'victory': seq('victory', 0, 1), 'taunt': seq('victory', 1), 'fx_slash': seq('fx_slash', 0, 1), 'fx_dust': seq('fx_dust', 0),
    },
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
        lower = s[sy:]
        H = ty + lower.shape[0]
        x0 = int(round(dx))
        left = min(0, x0); right = max(t.shape[1], x0 + s.shape[1])
        W = right - left
        out = np.zeros((H, W, 4), np.float32)
        ox = -left
        out[ty:, ox + x0:ox + x0 + s.shape[1]] = lower                  # guard legs (shorts + sneakers)
        up = t[:ty + 4].copy()                                            # body, with the shirt hem over the shorts
        hem = up[ty:ty + 4]; hem[..., 3] = np.where(hem[..., 3] > 0, hem[..., 3] * np.linspace(1, 0, hem.shape[0])[:, None], 0)
        a = up[..., 3:4] / 255.0
        region = out[:ty + 4, ox:ox + t.shape[1]]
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
    cand = (al > 0) & (((mx - mn < 16) & (var < 90)) | (mx - mn < 11)) & (lum > 60) & (lum < 228)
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
        lab[(v < 0.26) & (top < H * 0.2) & (lab != 3)] = 4                          # cap
        lab[(lab == 0) & (top > H * 0.45) & (top < H * 0.93) & (v < 0.5) & (sat < 0.5)] = 2   # shadowed denim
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


SWAPS = {   # region -> target colour (1 top, 2 legs, 3 skin, 4 cap, 5 hair)
    'capanga': {1: '#5e7a2e', 2: '#5a4630', 3: '#b07850', 4: '#4a4038'},
    'armado': {1: '#1f7a7a', 2: '#38383e', 3: '#b07a58', 4: '#8c8c96'},
    'brutamontes': {1: '#2a3458', 2: '#3c5a9a', 3: '#8a5434', 4: '#e07a20'},
    'atirador': {1: '#c8a030', 2: '#6a6e74', 3: '#d0a070', 4: '#b02434'},
    'elite': {1: '#5a2470', 2: '#222226', 3: '#8a5030', 4: '#e0b040'},
    'domneon': {1: '#3a2350', 2: '#dcdce4', 3: '#e0b090', 4: '#e0b040'},
    'ferrugem': {1: '#c0581c', 2: '#9a9aa0', 3: '#a06a44', 4: '#202022'},
    'mcblitz': {1: '#efd98a', 2: '#6a2aa0', 3: '#c08a60', 4: '#f4f4f8'},
    'comandante': {1: '#2e2628', 2: '#a01c24', 3: '#d0a888', 4: '#c02030'},
    'ligeira': {1: '#8a3cc0', 2: '#2a2a2e', 5: '#c0502a'},
    'faisca': {1: '#f0d020', 2: '#1c1c22', 5: '#2aa0ff'},
}


def swap(a, lab, cid):
    out = a.copy()
    lum = a[..., :3] @ np.array([0.3, 0.55, 0.15], np.float32)
    for reg, col in SWAPS[cid].items():
        m = lab == reg
        if not m.any(): continue
        ref = np.median(lum[m]) + 1
        k = (lum[m] / ref)[:, None]
        tgt = _rgb(col)
        rgb = tgt * np.minimum(k, 1) + (255 - tgt) * np.clip(k - 1, 0, 1) * 0.6   # shade down, highlight toward white
        out[m, :3] = np.clip(rgb * 0.88 + a[m, :3] * 0.12 * (tgt.mean() / 128), 0, 255)
    return out


# ---------------------------------------------------------------- packing
CLEAN = {}


def clean_hero(base, geo):
    """Hero frames with the sheet defects fixed (shared by its palette swaps)."""
    if base not in CLEAN:
        frames = load(base)
        if base == 'miyuki': fix_legs(frames, geo)
        CLEAN[base] = {k: (remove_debris(remove_checker(a.copy(), FX_FRAMES[base].get(k))), px) for k, (a, px) in frames.items()}
    return CLEAN[base]


def remaster(cid, geo):
    base = BASE[cid]
    frames = clean_hero(base, geo)
    s = SCALE[cid]
    done = {}
    for key, (a, px) in frames.items():
        if cid != base: a = swap(a, regions(a, base), cid)
        a = outline(resample(enhance(a.copy()), s))
        done[key] = (Image.fromarray(a.astype(np.uint8), 'RGBA'), px * s + 1)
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
