"""Export step of the sprite pipeline: maps segmented frames to animations,
normalises scale/pivot, packs Phaser JSON-hash atlases and writes previews."""
from __future__ import annotations
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
import sys; sys.path.insert(0, str(Path(__file__).resolve().parent))
import sprite_pipeline as sp
from pngopt import save_png

TARGET_STANDING_H = 180   # atlas pixels for a standing (walk) frame, both heroes
PAD = 2

# (name, [points in sheet coordinates], options)
MAP = {
 'bruno': dict(ref=('walk', 0), anims=[
   ('idle',       [(300,159),(464,159),(628,159),(795,162)], {}),
   ('walk',       [(119,437),(302,428),(454,433),(618,430),(814,436)], {}),
   ('run',        [(121,700),(300,684),(459,684),(620,684),(836,684),(1056,671)], {}),
   ('crouch',     [(115,961),(355,953),(819,972)], {}),
   ('jump_start', [(1075,912)], {}),
   ('jump',       [(1263,830),(1458,862)], {}),
   ('fall',       [(1623,921)], {}),
   ('punch',      [(94,1211),(332,1214),(538,1211),(748,1211)], {}),
   ('heavy',      [(874,1487),(1070,1483)], {}),
   ('special',    [(164,1508),(436,1508),(651,1495),(874,1487),(1070,1483)], {}),
   ('hit',        [(355,953)], {}),
   ('knockdown',  [(1263,830)], {'rotate': 70}),
   ('lying',      [(1263,830)], {'rotate': 95}),
   ('victory',    [(1070,1483),(795,162)], {}),
 ]),
 'miyuki': dict(ref=('walk', 0), anims=[
   ('idle',       [(186,127),(292,128),(401,127),(503,130)], {}),
   ('walk',       [(74,283),(188,282),(289,283),(396,284),(512,283),(641,286),(767,273)], {}),
   ('run',        [(77,448),(218,450),(355,449)], {}),
   ('jump_start', [(1198,278)], {}),
   ('jump',       [(1318,262)], {}),
   ('fall',       [(1440,294)], {}),
   ('punch',      [(61,610),(201,603),(328,607)], {}),
   ('kick',       [(583,612),(713,608),(849,602),(965,602),(1089,612)], {}),
   ('special',    [(246,772),(461,762),(656,773)], {}),
   ('hit',        [(59,787),(138,950),(254,950)], {}),
   ('knockdown',  [(1299,597),(492,970)], {}),
   ('lying',      [(1434,640),(1000,808)], {}),
   ('getup',      [(625,980)], {}),
   ('victory',    [(1299,768),(1421,778)], {}),
   ('fx_dust',    [(803,947)], {'pivot': 'center'}),
   ('fx_slash',   [(927,942),(1042,940)], {'pivot': 'center'}),
 ]),
}

def frame_for_point(frames, pt):
    x, y = pt
    for f in frames:
        if f['x0'] <= x <= f['x1'] and f['y0'] <= y <= f['y1']:
            return f
    raise SystemExit(f'no frame at {pt}')

def crop_at(fg, rgb, frames, pt, used_points):
    f = frame_for_point(frames, pt)
    x0, x1, y0, y1 = f['x0'], f['x1'], f['y0'], f['y1']
    # split a merged frame between neighbouring mapped points at the emptiest column
    others = sorted(p[0] for p in used_points if frame_for_point(frames, p) is f and p != pt)
    sub = fg[y0:y1, x0:x1]
    occ = sub.sum(0)
    left = [o for o in others if o < pt[0]]
    right = [o for o in others if o > pt[0]]
    lx, rx = 0, x1 - x0
    if left:
        a, b = left[-1] - x0, pt[0] - x0
        lx = a + int(np.argmin(occ[a:b]))
    if right:
        a, b = pt[0] - x0, right[0] - x0
        rx = a + int(np.argmin(occ[a:b]))
    sub = sub[:, lx:rx]
    ys, xs = np.where(sub)
    bx0, bx1, by0, by1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    ax0, ay0 = x0 + lx + bx0, y0 + by0
    m = sub[by0:by1, bx0:bx1]
    col = rgb[ay0:ay0 + m.shape[0], ax0:ax0 + m.shape[1]].astype(np.uint8)
    alpha = (m * 255).astype(np.uint8)
    rgba = np.dstack([col, alpha])
    return Image.fromarray(rgba, 'RGBA')

def feet_pivot(im: Image.Image):
    a = np.array(im.getchannel('A')) > 90
    h = a.shape[0]
    band = a[int(h * 0.88):]
    ys, xs = np.where(band)
    if xs.size == 0:
        return 0.5, 1.0
    return float(np.median(xs) + 0.5) / a.shape[1], 1.0

def shelf_pack(items, width=2048):
    items = sorted(items, key=lambda it: -it[1].height)
    x = y = shelf_h = PAD
    placed = []
    for key, im in items:
        w, h = im.width + PAD, im.height + PAD
        if x + w > width:
            x = PAD; y += shelf_h; shelf_h = 0
        placed.append((key, im, x, y))
        x += w; shelf_h = max(shelf_h, h)
    height = y + shelf_h + PAD
    height = 1 << (height - 1).bit_length()
    return placed, width, height

def export_character(name):
    img, rgb, fg, bands = sp.build_mask(name)
    frames = sp.segment(fg)
    cfg = MAP[name]
    all_points = [p for (_, pts, _) in cfg['anims'] for p in pts]
    crops = {}
    for anim, pts, opt in cfg['anims']:
        for i, p in enumerate(pts):
            im = crop_at(fg, rgb, frames, p, all_points)
            if opt.get('rotate'):
                im = im.rotate(opt['rotate'], resample=Image.BICUBIC, expand=True)
            crops[(anim, i)] = (im, opt)
    ref_anim, ref_i = cfg['ref']
    scale = TARGET_STANDING_H / crops[(ref_anim, ref_i)][0].height
    out_frames = {}
    items = []
    for (anim, i), (im, opt) in crops.items():
        w = max(1, round(im.width * scale)); h = max(1, round(im.height * scale))
        im2 = im.resize((w, h), Image.LANCZOS)
        # slight alpha clean-up: kill near-zero alpha noise
        a = np.array(im2.getchannel('A')); a[a < 18] = 0
        im2.putalpha(Image.fromarray(a))
        if opt.get('pivot') == 'center' or opt.get('rotate'):
            pv = (0.5, 0.5 if opt.get('pivot') == 'center' else 0.92)
        else:
            pv = feet_pivot(im2)
        key = f'{name}/{anim}/{i}'
        items.append((key, im2))
        out_frames[key] = dict(pivot=pv, anim=anim, index=i)
    placed, W, H = shelf_pack(items)
    atlas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    data = {'frames': {}, 'meta': {'app': 'santa-pancadaria sprite_pipeline', 'image': f'{name}.png', 'size': {'w': W, 'h': H}, 'scale': '1'}}
    for key, im, x, y in placed:
        atlas.paste(im, (x, y))
        pv = out_frames[key]['pivot']
        data['frames'][key] = {
            'frame': {'x': x, 'y': y, 'w': im.width, 'h': im.height},
            'rotated': False, 'trimmed': False,
            'spriteSourceSize': {'x': 0, 'y': 0, 'w': im.width, 'h': im.height},
            'sourceSize': {'w': im.width, 'h': im.height},
            'pivot': {'x': round(pv[0], 4), 'y': round(pv[1], 4)},
        }
    outdir = sp.OUT / name
    outdir.mkdir(parents=True, exist_ok=True)
    save_png(atlas, outdir / f'{name}.png')
    (outdir / f'{name}.json').write_text(json.dumps(data, indent=0))
    # animation manifest (frame counts) for the game
    anims = {}
    for anim, pts, _ in cfg['anims']:
        anims[anim] = len(pts)
    (outdir / 'anims.json').write_text(json.dumps(anims))
    # preview: one row per animation, baseline at pivot
    rows = [(anim, [items[[k for k, _ in items].index(f'{name}/{anim}/{i}')][1] for i in range(len(pts))]) for anim, pts, _ in cfg['anims']]
    cell = TARGET_STANDING_H + 40
    pw = max(len(r[1]) for r in rows) * (cell + 10) + 120
    prev = Image.new('RGB', (pw, len(rows) * cell), (18, 22, 40))
    d = ImageDraw.Draw(prev)
    for r, (anim, ims) in enumerate(rows):
        base = r * cell + cell - 14
        d.text((6, r * cell + 6), anim, fill=(255, 220, 120))
        d.line([(0, base), (pw, base)], fill=(60, 70, 110))
        for c, im in enumerate(ims):
            pv = out_frames[f'{name}/{anim}/{c}']['pivot']
            px = 120 + c * (cell + 10) + cell // 2
            x = int(px - pv[0] * im.width); y = int(base - pv[1] * im.height)
            prev.paste(im, (x, y), im)
            d.line([(px, base - 6), (px, base + 6)], fill=(255, 80, 80))
    prev.save(sp.WORK / f'preview_{name}.png')
    print(name, 'atlas', W, H, 'frames', len(items), 'scale', round(scale, 3))

def export_portraits():
    a = Image.open(sp.REF / '01_character_select_sheet.webp').convert('RGB')
    ui = sp.ROOT / 'public' / 'assets' / 'ui'
    ui.mkdir(parents=True, exist_ok=True)
    a.crop((22, 50, 292, 320)).resize((192, 192), Image.LANCZOS).save(ui / 'portrait_bruno.png', optimize=True)
    a.crop((1752, 92, 1998, 338)).resize((192, 192), Image.LANCZOS).save(ui / 'portrait_miyuki.png', optimize=True)

def export_all():
    for n in MAP:
        export_character(n)
    export_portraits()

if __name__ == '__main__':
    export_all()
