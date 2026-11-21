"""Derive enemy sprite atlases from the hero atlases by palette swapping
(classic arcade technique). Each enemy keeps full idle/walk/run/attack/hit/
knockdown animations and the same pivots as its source atlas."""
from __future__ import annotations
import json, sys, colorsys
from pathlib import Path
import numpy as np
from PIL import Image
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from pngopt import save_png

ROOT = Path(__file__).resolve().parents[1]
CHAR = ROOT / 'public' / 'assets' / 'characters'
OUT = ROOT / 'public' / 'assets' / 'enemies'

def to_hsv(rgb):
    r, g, b = rgb[..., 0] / 255.0, rgb[..., 1] / 255.0, rgb[..., 2] / 255.0
    mx = np.max(rgb, axis=-1) / 255.0; mn = np.min(rgb, axis=-1) / 255.0
    d = mx - mn
    h = np.zeros_like(mx)
    m = d > 1e-6
    rc = np.where(m, (mx - r) / np.where(m, d, 1), 0); gc = np.where(m, (mx - g) / np.where(m, d, 1), 0); bc = np.where(m, (mx - b) / np.where(m, d, 1), 0)
    h = np.where(r == mx, bc - gc, np.where(g == mx, 2.0 + rc - bc, 4.0 + gc - rc))
    h = (h / 6.0) % 1.0
    h = np.where(m, h, 0)
    s = np.where(mx > 1e-6, d / np.where(mx > 1e-6, mx, 1), 0)
    return h * 360.0, s, mx

def from_hsv(h, s, v):
    h = (h % 360.0) / 60.0
    i = np.floor(h).astype(int) % 6
    f = h - np.floor(h)
    p = v * (1 - s); q = v * (1 - s * f); t = v * (1 - s * (1 - f))
    r = np.choose(i, [v, q, p, p, t, v]); g = np.choose(i, [t, v, v, q, p, p]); b = np.choose(i, [p, p, t, v, v, q])
    return np.clip(np.stack([r, g, b], -1) * 255, 0, 255).astype(np.uint8)

def hue_in(h, lo, hi):
    return (h >= lo) & (h <= hi) if lo <= hi else (h >= lo) | (h <= hi)

def recolor(img: Image.Image, rules, region_rows=None):
    """rules: list of dicts {sel:(hlo,hhi,smin,vmin,vmax), hue, smul, vmul, tint:(r,g,b,amount), top:frac}
    region_rows: number of rows of this image a 'top' rule may touch (None = all)."""
    arr = np.array(img.convert('RGBA'))
    rgb = arr[..., :3].astype(np.float32); a = arr[..., 3]
    h, s, v = to_hsv(rgb)
    out = rgb.copy()
    for r in rules:
        hlo, hhi, smin, vmin, vmax = r['sel']
        m = hue_in(h, hlo, hhi) & (s >= smin) & (v >= vmin) & (v <= vmax) & (a > 0)
        if r.get('smax') is not None:
            m &= s <= r['smax']
        if r.get('top') is not None:
            lim = int(arr.shape[0] * r['top'])
            m[lim:] = False
        nh = np.where(m, r.get('hue', h) if isinstance(r.get('hue'), (int, float)) else h, h)
        ns = np.clip(s * r.get('smul', 1.0), 0, 1)
        nv = np.clip(v * r.get('vmul', 1.0), 0, 1)
        if r.get('sabs') is not None:
            ns = np.full_like(s, r['sabs'])
        conv = from_hsv(nh, ns, nv).astype(np.float32)
        if r.get('tint'):
            tr, tg, tb, amt = r['tint']
            conv = conv * (1 - amt) + np.array([tr, tg, tb], np.float32) * amt
        out = np.where(m[..., None], conv, out)
    res = np.dstack([out.astype(np.uint8), a])
    return Image.fromarray(res, 'RGBA')

# selectors on Bruno: hoodie red (h 335..18, s>.3), skin (h 10..40, s .25..1, v>.45) — skin overlaps; use order: skin first (higher v), then hoodie
HOODIE = (338, 16, 0.32, 0.10, 1.0)
SKIN = (12, 42, 0.22, 0.45, 1.0)
JEANS = (195, 255, 0.18, 0.08, 0.75)
CAP = (0, 360, 0.0, 0.0, 0.24)   # very dark pixels inside the head region (cap)

ENEMIES = {
  # Street thug: olive jacket, brown pants, pale cap
  'capanga': dict(src='bruno', rules=[
      dict(sel=SKIN, hue=28, smul=0.95, vmul=0.92),
      dict(sel=HOODIE, hue=88, smul=0.75, vmul=0.78),
      dict(sel=JEANS, hue=30, smul=0.55, vmul=0.85),
      dict(sel=CAP, top=0.2, tint=(70, 60, 50, 0.45)),
  ]),
  # Heavy bruiser: dark navy denim overall look, orange cap, darker skin (scaled up in-game)
  'brutamontes': dict(src='bruno', rules=[
      dict(sel=SKIN, hue=22, smul=1.15, vmul=0.78),
      dict(sel=HOODIE, hue=222, smul=0.7, vmul=0.85),
      dict(sel=JEANS, hue=215, smul=1.1, vmul=1.25),
      dict(sel=CAP, top=0.2, tint=(255, 120, 20, 0.5)),
  ]),
  # Ranged thrower: mustard jacket, grey pants, red cap
  'atirador': dict(src='bruno', rules=[
      dict(sel=SKIN, hue=30, smul=0.8, vmul=1.05),
      dict(sel=HOODIE, hue=46, smul=0.95, vmul=1.1),
      dict(sel=JEANS, hue=210, smul=0.25, vmul=0.9),
      dict(sel=CAP, top=0.2, tint=(200, 30, 50, 0.5)),
  ]),
  # Boss: black/gold outfit, white trousers, gold cap, pale skin
  'domneon': dict(src='bruno', rules=[
      dict(sel=SKIN, hue=25, smul=0.7, vmul=1.1),
      dict(sel=HOODIE, hue=275, smul=0.85, vmul=0.55),
      dict(sel=JEANS, hue=0, smul=0.0, vmul=1.9),
      dict(sel=CAP, top=0.2, tint=(255, 200, 60, 0.55)),
  ]),
}
# Fast female fighter from Miyuki: violet top, black shorts, copper hair
MIY_SHIRT = (0, 360, 0.0, 0.62, 1.0)      # bright low-sat (white tee, sneakers)
MIY_SHORTS = (200, 250, 0.25, 0.08, 0.7)
MIY_HAIR = (0, 360, 0.0, 0.0, 0.30)
# Armed thug: teal jacket, dark pants, grey cap (carries a pipe in-game)
ENEMIES['armado'] = dict(src='bruno', rules=[
    dict(sel=SKIN, hue=26, smul=0.9, vmul=0.85),
    dict(sel=HOODIE, hue=182, smul=0.7, vmul=0.7),
    dict(sel=JEANS, hue=0, smul=0.0, vmul=0.6),
    dict(sel=CAP, top=0.2, tint=(140, 140, 150, 0.5)),
])
# Elite bruiser (mini-boss): purple/black, gold cap
ENEMIES['elite'] = dict(src='bruno', rules=[
    dict(sel=SKIN, hue=20, smul=1.2, vmul=0.7),
    dict(sel=HOODIE, hue=290, smul=0.9, vmul=0.6),
    dict(sel=JEANS, hue=0, smul=0.0, vmul=0.45),
    dict(sel=CAP, top=0.2, tint=(255, 200, 60, 0.55)),
])
# Stage 2 boss FERRUGEM: rust orange, grey pants, black cap
ENEMIES['ferrugem'] = dict(src='bruno', rules=[
    dict(sel=SKIN, hue=24, smul=1.1, vmul=0.8),
    dict(sel=HOODIE, hue=22, smul=1.1, vmul=0.95),
    dict(sel=JEANS, hue=0, smul=0.0, vmul=1.3),
    dict(sel=CAP, top=0.2, tint=(20, 20, 20, 0.5)),
])
# Stage 4 boss MC BLITZ: white/gold jacket, purple pants, white cap
ENEMIES['mcblitz'] = dict(src='bruno', rules=[
    dict(sel=SKIN, hue=28, smul=0.85, vmul=1.0),
    dict(sel=HOODIE, hue=48, smul=0.55, vmul=1.5),
    dict(sel=JEANS, hue=280, smul=1.2, vmul=1.3),
    dict(sel=CAP, top=0.2, tint=(250, 250, 255, 0.6)),
])
# Stage 5 boss COMANDANTE: black/red armour look, red cap
ENEMIES['comandante'] = dict(src='bruno', rules=[
    dict(sel=SKIN, hue=22, smul=0.6, vmul=1.05),
    dict(sel=HOODIE, hue=0, smul=0.3, vmul=0.35),
    dict(sel=JEANS, hue=0, smul=1.6, vmul=0.9),
    dict(sel=CAP, top=0.2, tint=(220, 30, 40, 0.6)),
])
ENEMIES['ligeira'] = dict(src='miyuki', rules=[
    dict(sel=MIY_SHIRT, smax=0.16, hue=282, sabs=0.55, vmul=0.8),
    dict(sel=MIY_SHORTS, hue=0, smul=0.0, vmul=0.55),
    dict(sel=MIY_HAIR, smax=0.55, top=0.42, tint=(200, 80, 30, 0.62)),
])

# Stage 3 boss FAÍSCA: electric blue hair, yellow top, black shorts
ENEMIES['faisca'] = dict(src='miyuki', rules=[
    dict(sel=MIY_SHIRT, smax=0.16, hue=52, sabs=0.8, vmul=1.0),
    dict(sel=MIY_SHORTS, hue=0, smul=0.0, vmul=0.4),
    dict(sel=MIY_HAIR, smax=0.55, top=0.42, tint=(40, 160, 255, 0.7)),
])

KEEP = ['idle', 'walk', 'run', 'punch', 'heavy', 'kick', 'hit', 'knockdown', 'lying', 'crouch', 'jump', 'fall', 'special', 'victory', 'getup']

def build(name):
    cfg = ENEMIES[name]
    src = cfg['src']
    atlas = Image.open(CHAR / src / f'{src}.png').convert('RGBA')
    data = json.loads((CHAR / src / f'{src}.json').read_text())
    out = atlas.copy()
    for k, v in data['frames'].items():
        anim = k.split('/')[1]
        b = v['frame']
        box = (b['x'], b['y'], b['x'] + b['w'], b['y'] + b['h'])
        rules = [r for r in cfg['rules'] if not (r.get('top') and anim in ('knockdown', 'lying'))]
        out.paste(recolor(atlas.crop(box), rules), box[:2])
    frames = {}
    for k, v in data['frames'].items():
        anim = k.split('/')[1]
        if anim in KEEP:
            frames[k.replace(src + '/', name + '/')] = v
    # erase unused frames from the image to shrink it a bit
    keep_boxes = [v['frame'] for v in frames.values()]
    mask = Image.new('L', out.size, 0)
    from PIL import ImageDraw
    d = ImageDraw.Draw(mask)
    for b in keep_boxes:
        d.rectangle([b['x'], b['y'], b['x'] + b['w'] - 1, b['y'] + b['h'] - 1], fill=255)
    blank = Image.new('RGBA', out.size, (0, 0, 0, 0))
    out = Image.composite(out, blank, mask)
    OUT.mkdir(parents=True, exist_ok=True)
    save_png(out, OUT / f'{name}.png')
    meta = dict(data['meta']); meta['image'] = f'{name}.png'
    (OUT / f'{name}.json').write_text(json.dumps({'frames': frames, 'meta': meta}, indent=0))
    print(name, len(frames), 'frames')

def preview():
    from PIL import ImageDraw
    names = list(ENEMIES)
    im = Image.new('RGB', (len(names) * 150 + 150, 300), (20, 24, 44))
    d = ImageDraw.Draw(im)
    srcs = {}
    for i, n in enumerate(['bruno'] + names):
        if n == 'bruno':
            a = Image.open(CHAR / 'bruno' / 'bruno.png').convert('RGBA'); data = json.loads((CHAR / 'bruno' / 'bruno.json').read_text()); key = 'bruno/idle/0'
        else:
            a = Image.open(OUT / f'{n}.png').convert('RGBA'); data = json.loads((OUT / f'{n}.json').read_text())
            key = f'{n}/idle/0'
        f = data['frames'][key]['frame']
        crop = a.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))
        im.paste(crop, (10 + i * 150, 60), crop)
        d.text((10 + i * 150, 30), n, fill=(255, 220, 120))
    im.save(ROOT / 'art' / 'work' / 'preview_enemies.png')

if __name__ == '__main__':
    for n in ENEMIES:
        build(n)
    preview()
