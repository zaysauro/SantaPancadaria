"""Generates the illustrated city layers, tiles, props and item sprites for
FASE 1 — CIDADE NEON. Output: public/assets/backgrounds, tiles, props, items.
Deterministic (seeded) so re-running yields identical assets."""
from __future__ import annotations
import json, random, math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from pngopt import save_png

ROOT = Path(__file__).resolve().parents[1]
A = ROOT / 'public' / 'assets'
BG = A / 'backgrounds'; TILES = A / 'tiles'; PROPS = A / 'props'; ITEMS = A / 'items'
for d in (BG, TILES, PROPS, ITEMS):
    d.mkdir(parents=True, exist_ok=True)
rng = random.Random(1337)

FONTS = ['/System/Library/Fonts/Supplemental/Impact.ttf', '/System/Library/Fonts/Supplemental/Arial Black.ttf', '/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf']
def font(size, i=0):
    try:
        return ImageFont.truetype(FONTS[i], size)
    except Exception:
        return ImageFont.load_default()

NEON = [(255, 63, 164), (46, 230, 255), (255, 216, 74), (255, 70, 90), (120, 255, 150), (190, 110, 255)]

def vgrad(w, h, stops):
    """stops: list of (t, (r,g,b[,a]))"""
    im = Image.new('RGBA', (w, h))
    px = np.zeros((h, w, 4), np.float32)
    ts = [s[0] for s in stops]; cs = [tuple(list(s[1]) + ([255] if len(s[1]) == 3 else [])) for s in stops]
    for y in range(h):
        t = y / max(1, h - 1)
        for i in range(len(ts) - 1):
            if ts[i] <= t <= ts[i + 1]:
                k = (t - ts[i]) / max(1e-6, ts[i + 1] - ts[i])
                px[y, :] = [cs[i][c] * (1 - k) + cs[i + 1][c] * k for c in range(4)]
                break
    return Image.fromarray(px.astype(np.uint8), 'RGBA')

def glow(im: Image.Image, radius=8, strength=1.0):
    g = im.filter(ImageFilter.GaussianBlur(radius))
    if strength != 1.0:
        a = g.getchannel('A').point(lambda v: min(255, int(v * strength)))
        g.putalpha(a)
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    out.alpha_composite(g); out.alpha_composite(im)
    return out

def noise_layer(w, h, amount=10, seed=1):
    r = np.random.RandomState(seed)
    n = r.randint(-amount, amount + 1, (h, w, 1)).astype(np.int16)
    return n

def add_noise(im, amount=8, seed=1):
    arr = np.array(im).astype(np.int16)
    n = noise_layer(im.width, im.height, amount, seed)
    arr[..., :3] = np.clip(arr[..., :3] + n, 0, 255)
    return Image.fromarray(arr.astype(np.uint8), im.mode)

def outlined_rect(d, box, fill, outline=(10, 12, 24), w=2):
    d.rectangle(box, fill=fill, outline=outline, width=w)

# ----------------------------------------------------------------- SKY
def build_sky():
    W, H = 960, 540
    sky = vgrad(W, H, [(0, (5, 8, 26)), (0.45, (22, 20, 70)), (0.8, (70, 24, 96)), (1, (120, 40, 110))])
    d = ImageDraw.Draw(sky)
    for _ in range(160):
        x, y = rng.randrange(W), rng.randrange(int(H * 0.7))
        b = rng.choice([150, 200, 255]); s = rng.choice([1, 1, 1, 2])
        d.ellipse([x, y, x + s, y + s], fill=(b, b, min(255, b + 20), 255))
    # moon with glow
    moon = Image.new('RGBA', (W, H), (0, 0, 0, 0)); md = ImageDraw.Draw(moon)
    mx, my, r = 760, 110, 46
    md.ellipse([mx - r, my - r, mx + r, my + r], fill=(255, 238, 200, 255))
    md.ellipse([mx - 18, my - 8, mx + 2, my + 12], fill=(232, 212, 175, 255))
    md.ellipse([mx + 12, my - 26, mx + 26, my - 12], fill=(236, 216, 178, 255))
    md.ellipse([mx + 6, my + 14, mx + 30, my + 34], fill=(230, 208, 170, 255))
    sky.alpha_composite(glow(moon, 26, 0.9))
    # thin clouds
    cl = Image.new('RGBA', (W, H), (0, 0, 0, 0)); cd = ImageDraw.Draw(cl)
    for _ in range(9):
        x, y = rng.randrange(-100, W), rng.randrange(60, 300); w = rng.randrange(160, 420); h = rng.randrange(14, 30)
        cd.ellipse([x, y, x + w, y + h], fill=(120, 90, 160, 70))
    sky.alpha_composite(cl.filter(ImageFilter.GaussianBlur(14)))
    save_png(sky, BG / 'sky.png')

# ----------------------------------------------------------------- FAR SKYLINE
def build_far():
    W, H = 1920, 540
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    base_y = 470
    x = 0
    while x < W:
        w = rng.randrange(50, 130); h = rng.randrange(90, 300)
        if x + w > W: w = W - x
        c = rng.choice([(20, 26, 62), (24, 22, 58), (28, 30, 70), (18, 20, 50)])
        d.rectangle([x, base_y - h, x + w, base_y + 40], fill=c)
        # roof details
        if rng.random() < 0.4:
            d.rectangle([x + w // 3, base_y - h - 14, x + w // 3 + w // 4, base_y - h], fill=c)
        if rng.random() < 0.35:
            d.line([x + w // 2, base_y - h - 30, x + w // 2, base_y - h], fill=(40, 44, 90), width=2)
            d.ellipse([x + w // 2 - 2, base_y - h - 32, x + w // 2 + 2, base_y - h - 28], fill=(255, 60, 80))
        # windows
        for wy in range(base_y - h + 8, base_y - 6, 9):
            for wx in range(x + 5, x + w - 5, 8):
                if rng.random() < 0.32:
                    col = rng.choice([(255, 220, 140), (120, 220, 255), (255, 180, 200), (200, 240, 255)])
                    d.rectangle([wx, wy, wx + 3, wy + 4], fill=col)
        x += w + rng.randrange(0, 14)
    # landmark tower
    tx = 1300
    d.rectangle([tx - 6, 150, tx + 6, base_y], fill=(26, 28, 66))
    d.ellipse([tx - 40, 170, tx + 40, 215], fill=(30, 34, 80)); d.rectangle([tx - 40, 192, tx + 40, 215], fill=(30, 34, 80))
    d.line([tx, 110, tx, 150], fill=(40, 44, 90), width=3); d.ellipse([tx - 3, 106, tx + 3, 112], fill=(255, 60, 80))
    for i in range(6):
        d.rectangle([tx - 34 + i * 12, 198, tx - 28 + i * 12, 206], fill=(46, 230, 255))
    # haze
    haze = vgrad(W, H, [(0, (120, 40, 110, 0)), (0.55, (120, 40, 110, 0)), (0.9, (110, 40, 120, 120)), (1, (90, 30, 110, 190))])
    im.alpha_composite(haze)
    save_png(im, BG / 'far.png')

# ----------------------------------------------------------------- MID FACADES
SIGN_WORDS = ['BAR DO ZÉ', 'LANCHES', '24H', 'FARMÁCIA', 'HOTEL NEON', 'KARAOKÊ', 'PASTEL', 'AÇAÍ', 'PIZZA', 'ARCADE', 'METRÔ', 'LAN HOUSE', 'SORVETES', 'BARBEARIA', 'CAFÉ', 'ESPETINHO']

def neon_text(text, size, color, pad=10):
    f = font(size)
    bbox = f.getbbox(text)
    w, h = bbox[2] - bbox[0] + pad * 2, bbox[3] - bbox[1] + pad * 2
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.text((pad - bbox[0], pad - bbox[1]), text, font=f, fill=color + (255,))
    core = Image.new('RGBA', (w, h), (0, 0, 0, 0)); cd = ImageDraw.Draw(core)
    cd.text((pad - bbox[0], pad - bbox[1]), text, font=f, fill=(255, 255, 255, 220))
    out = glow(im, size * 0.35, 1.2)
    out.alpha_composite(core.filter(ImageFilter.GaussianBlur(0.6)))
    return out

def building(d, im, x, w, h, base_y, style):
    body = style['body']; dark = tuple(max(0, c - 18) for c in body)
    d.rectangle([x, base_y - h, x + w, base_y], fill=body, outline=(8, 10, 22), width=2)
    # vertical shading strip
    d.rectangle([x + w - 10, base_y - h, x + w, base_y], fill=dark)
    # floors
    floor_h = 54
    y = base_y - h + 18
    ground_top = base_y - 70
    while y < ground_top - 20:
        for wx in range(x + 12, x + w - 24, 26):
            lit = rng.random() < 0.55
            col = rng.choice([(255, 214, 120), (255, 196, 90), (140, 220, 255), (255, 170, 210)]) if lit else (14, 16, 36)
            d.rectangle([wx, y, wx + 14, y + 20], fill=col, outline=(10, 12, 24), width=1)
            if lit:
                d.rectangle([wx + 2, y + 2, wx + 6, y + 8], fill=tuple(min(255, c + 40) for c in col))
            if rng.random() < 0.12:
                d.rectangle([wx - 2, y + 22, wx + 16, y + 26], fill=(40, 44, 70))  # AC/ledge
        y += floor_h
    # ground floor: shop front
    sf_y = ground_top
    shop_col = style['shop']
    d.rectangle([x + 2, sf_y, x + w - 2, base_y], fill=shop_col)
    d.rectangle([x + 2, sf_y, x + w - 2, sf_y + 8], fill=(10, 12, 24))
    # awning
    if rng.random() < 0.7:
        ac = rng.choice([(200, 40, 70), (40, 140, 200), (220, 180, 40), (120, 60, 180)])
        for i, sx in enumerate(range(x + 6, x + w - 8, 14)):
            d.rectangle([sx, sf_y + 10, sx + 14, sf_y + 26], fill=ac if i % 2 else tuple(max(0, c - 60) for c in ac))
        d.line([x + 6, sf_y + 26, x + w - 8, sf_y + 26], fill=(10, 12, 24), width=2)
    # windows / door
    d.rectangle([x + 10, sf_y + 32, x + w // 2 - 4, base_y - 4], fill=(60, 120, 170), outline=(10, 12, 24), width=2)
    d.rectangle([x + w // 2 + 6, sf_y + 32, x + w // 2 + 30, base_y - 2], fill=(30, 26, 50), outline=(10, 12, 24), width=2)
    d.rectangle([x + w // 2 + 24, sf_y + 60, x + w // 2 + 27, sf_y + 64], fill=(240, 220, 120))
    # sign
    word = rng.choice(SIGN_WORDS); col = rng.choice(NEON)
    t = neon_text(word, 22, col)
    if t.width < w - 10:
        sb = (x + (w - t.width) // 2, sf_y - 34)
        d.rectangle([sb[0] - 4, sb[1] + 4, sb[0] + t.width + 4, sb[1] + t.height - 4], fill=(12, 14, 30), outline=col, width=2)
        im.alpha_composite(t, sb)
    # rooftop props
    top = base_y - h
    if rng.random() < 0.5:
        d.rectangle([x + 10, top - 22, x + 30, top], fill=(40, 42, 70), outline=(8, 10, 22), width=2)  # water tank
        d.ellipse([x + 10, top - 28, x + 30, top - 16], fill=(52, 54, 86), outline=(8, 10, 22), width=2)
    if rng.random() < 0.5:
        ax = x + w - 30
        d.line([ax, top - 46, ax, top], fill=(60, 64, 96), width=3)
        d.line([ax - 10, top - 36, ax + 10, top - 36], fill=(60, 64, 96), width=2)
        d.ellipse([ax - 3, top - 50, ax + 3, top - 44], fill=(255, 60, 80))
    if rng.random() < 0.3:
        # billboard
        bb = Image.new('RGBA', (w - 20, 40), (0, 0, 0, 0)); bd = ImageDraw.Draw(bb)
        bd.rectangle([0, 0, w - 21, 39], fill=(16, 20, 40), outline=(90, 100, 140), width=2)
        im.alpha_composite(bb, (x + 10, top - 70))
        t2 = neon_text(rng.choice(['NEON', 'CURITIBA', 'SANTA', 'PANCADA', 'LIVE', 'OPEN']), 18, rng.choice(NEON))
        if t2.width < w - 24:
            im.alpha_composite(t2, (x + 10 + (w - 20 - t2.width) // 2, top - 68))
        d.line([x + w // 2, top - 30, x + w // 2, top], fill=(60, 64, 96), width=3)

def build_mid():
    W, H = 2880, 540
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    base_y = 480
    styles = [dict(body=(44, 40, 82), shop=(70, 40, 90)), dict(body=(56, 44, 70), shop=(40, 60, 100)),
              dict(body=(38, 48, 86), shop=(90, 50, 60)), dict(body=(62, 38, 66), shop=(40, 70, 80)),
              dict(body=(48, 52, 92), shop=(96, 60, 40))]
    x = 0
    while x < W - 60:
        w = rng.randrange(150, 260); h = rng.randrange(230, 420)
        if x + w > W: w = W - x
        building(d, im, x, w, h, base_y, rng.choice(styles))
        x += w + rng.randrange(0, 10)
    # sidewalk strip under facades
    d.rectangle([0, base_y, W, H], fill=(34, 30, 56))
    d.rectangle([0, base_y, W, base_y + 3], fill=(90, 90, 130))
    # wires
    for i in range(0, W, 420):
        d.arc([i - 40, 120, i + 460, 260], 0, 180, fill=(14, 16, 30), width=2)
    save_png(im, BG / 'mid.png')

# ----------------------------------------------------------------- TILES
def build_tiles():
    # ground 64x64: sidewalk pavement + curb + asphalt
    g = Image.new('RGBA', (64, 64), (0, 0, 0, 0)); d = ImageDraw.Draw(g)
    d.rectangle([0, 0, 63, 63], fill=(38, 36, 60))
    d.rectangle([0, 0, 63, 17], fill=(96, 92, 122))
    for i in range(0, 64, 16):
        d.rectangle([i, 0, i + 15, 17], outline=(72, 68, 98), width=1)
        d.rectangle([i + 4, 4, i + 11, 11], fill=(110, 106, 136))
    d.rectangle([0, 18, 63, 23], fill=(130, 126, 150))
    d.rectangle([0, 24, 63, 27], fill=(20, 18, 36))
    d.rectangle([0, 28, 63, 63], fill=(30, 28, 50))
    d.line([0, 44, 63, 44], fill=(44, 42, 66), width=1)
    g = add_noise(g, 9, 3)
    g.save(TILES / 'ground.png', optimize=True)
    # underground fill 64x64
    u = Image.new('RGBA', (64, 64), (24, 22, 42, 255)); u = add_noise(u, 6, 4); u.save(TILES / 'fill.png', optimize=True)
    # platform 64x24 neon metal walkway (mid tile + ends)
    for name, kind in [('plat_mid', 'mid'), ('plat_left', 'left'), ('plat_right', 'right')]:
        p = Image.new('RGBA', (64, 24), (0, 0, 0, 0)); d = ImageDraw.Draw(p)
        d.rectangle([0, 4, 63, 23], fill=(46, 52, 84), outline=(10, 12, 24), width=2)
        d.rectangle([0, 4, 63, 8], fill=(80, 90, 130))
        for i in range(4, 64, 12):
            d.line([i, 10, i + 6, 20], fill=(30, 34, 58), width=2)
        d.rectangle([0, 2, 63, 4], fill=(46, 230, 255))
        d.rectangle([0, 0, 63, 2], fill=(140, 245, 255))
        if kind == 'left':
            d.rectangle([0, 0, 3, 23], fill=(255, 63, 164))
        if kind == 'right':
            d.rectangle([60, 0, 63, 23], fill=(255, 63, 164))
        p.save(TILES / f'{name}.png', optimize=True)
    # rooftop/concrete ledge 64x24
    r = Image.new('RGBA', (64, 24), (0, 0, 0, 0)); d = ImageDraw.Draw(r)
    d.rectangle([0, 0, 63, 23], fill=(70, 66, 96), outline=(10, 12, 24), width=2)
    d.rectangle([0, 0, 63, 5], fill=(120, 116, 150))
    for i in range(0, 64, 21):
        d.line([i, 6, i, 23], fill=(50, 46, 76), width=1)
    r = add_noise(r, 6, 5)
    r.save(TILES / 'ledge.png', optimize=True)
    # wall block (for alley walls) 64x64 brick
    b = Image.new('RGBA', (64, 64), (0, 0, 0, 0)); d = ImageDraw.Draw(b)
    d.rectangle([0, 0, 63, 63], fill=(70, 44, 60))
    for row in range(0, 64, 16):
        off = 0 if (row // 16) % 2 == 0 else 16
        for col in range(-16, 64, 32):
            d.rectangle([col + off, row, col + off + 30, row + 14], fill=rng.choice([(92, 56, 72), (84, 50, 66), (98, 62, 78)]), outline=(40, 24, 36))
    b = add_noise(b, 7, 6); b.save(TILES / 'brick.png', optimize=True)

# ----------------------------------------------------------------- PROPS (atlas)
def prop_canvas(w, h):
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); return im, ImageDraw.Draw(im)

def make_props():
    sprites = {}
    # lamp post 40x220
    im, d = prop_canvas(60, 230)
    d.rectangle([24, 30, 32, 229], fill=(60, 66, 92), outline=(10, 12, 24), width=2)
    d.rectangle([18, 214, 38, 229], fill=(50, 54, 80), outline=(10, 12, 24), width=2)
    d.rectangle([24, 30, 56, 36], fill=(60, 66, 92), outline=(10, 12, 24), width=2)
    d.ellipse([44, 30, 60, 46], fill=(255, 226, 150), outline=(10, 12, 24), width=2)
    sprites['lamp_post'] = glow(im, 6, 0.6)
    # trash can 36x50
    im, d = prop_canvas(40, 54)
    d.rectangle([4, 10, 35, 52], fill=(60, 90, 70), outline=(10, 12, 24), width=2)
    d.rectangle([2, 4, 37, 12], fill=(80, 110, 90), outline=(10, 12, 24), width=2)
    for i in range(8, 34, 7): d.line([i, 14, i, 48], fill=(44, 70, 54), width=2)
    sprites['trash_can'] = im
    # dumpster 110x70
    im, d = prop_canvas(116, 74)
    d.rectangle([4, 20, 112, 70], fill=(40, 96, 70), outline=(10, 12, 24), width=2)
    d.rectangle([2, 10, 114, 24], fill=(52, 120, 86), outline=(10, 12, 24), width=2)
    d.rectangle([14, 32, 100, 58], fill=(32, 78, 56))
    d.rectangle([10, 66, 22, 73], fill=(20, 20, 30)); d.rectangle([94, 66, 106, 73], fill=(20, 20, 30))
    t = neon_text('LIXO', 14, (255, 216, 74), 4); im.alpha_composite(t, (40, 32))
    sprites['dumpster'] = im
    # cars 150x64 (two colours)
    for n, col in [('car_a', (160, 40, 70)), ('car_b', (40, 110, 170))]:
        im, d = prop_canvas(160, 68)
        d.rounded_rectangle([4, 26, 156, 56], 8, fill=col, outline=(10, 12, 24), width=2)
        d.rounded_rectangle([34, 8, 122, 32], 10, fill=tuple(max(0, c - 30) for c in col), outline=(10, 12, 24), width=2)
        d.rectangle([40, 12, 74, 28], fill=(120, 190, 220)); d.rectangle([82, 12, 116, 28], fill=(120, 190, 220))
        d.ellipse([22, 44, 50, 68], fill=(18, 18, 26), outline=(10, 12, 24), width=2); d.ellipse([30, 52, 42, 62], fill=(120, 124, 140))
        d.ellipse([110, 44, 138, 68], fill=(18, 18, 26), outline=(10, 12, 24), width=2); d.ellipse([118, 52, 130, 62], fill=(120, 124, 140))
        d.rectangle([148, 32, 156, 40], fill=(255, 230, 160)); d.rectangle([4, 32, 12, 40], fill=(255, 60, 70))
        sprites[n] = im
    # barrel 40x52
    im, d = prop_canvas(44, 56)
    d.rounded_rectangle([4, 4, 40, 54], 5, fill=(60, 72, 120), outline=(10, 12, 24), width=2)
    for y in (12, 30, 46): d.line([5, y, 39, y], fill=(40, 48, 88), width=3)
    d.ellipse([12, 20, 30, 38], fill=(255, 216, 74)); d.polygon([(21, 23), (16, 35), (26, 35)], fill=(60, 72, 120))
    sprites['barrel'] = im
    # crate 48x48
    im, d = prop_canvas(50, 50)
    d.rectangle([2, 2, 48, 48], fill=(150, 104, 56), outline=(10, 12, 24), width=2)
    d.line([2, 2, 48, 48], fill=(120, 80, 40), width=4); d.line([48, 2, 2, 48], fill=(120, 80, 40), width=4)
    d.rectangle([2, 2, 48, 8], fill=(170, 124, 70)); sprites['crate'] = im
    # hydrant 28x46
    im, d = prop_canvas(30, 48)
    d.rounded_rectangle([8, 8, 22, 46], 5, fill=(220, 50, 60), outline=(10, 12, 24), width=2)
    d.ellipse([9, 2, 21, 12], fill=(240, 80, 90), outline=(10, 12, 24), width=2)
    d.rectangle([2, 20, 28, 26], fill=(200, 40, 50), outline=(10, 12, 24), width=2); sprites['hydrant'] = im
    # cone 24x30
    im, d = prop_canvas(26, 32)
    d.polygon([(13, 2), (22, 28), (4, 28)], fill=(255, 120, 30), outline=(10, 12, 24))
    d.rectangle([0, 26, 25, 31], fill=(230, 100, 20), outline=(10, 12, 24)); d.line([8, 16, 18, 16], fill=(255, 255, 255), width=3)
    sprites['cone'] = im
    # fence 128x96 chain-link
    im, d = prop_canvas(128, 100)
    d.rectangle([0, 0, 5, 99], fill=(80, 86, 110)); d.rectangle([122, 0, 127, 99], fill=(80, 86, 110))
    d.rectangle([0, 0, 127, 4], fill=(80, 86, 110)); d.rectangle([0, 94, 127, 99], fill=(80, 86, 110))
    for i in range(-100, 128, 12):
        d.line([i, 0, i + 100, 100], fill=(110, 116, 140, 160), width=1); d.line([i + 100, 0, i, 100], fill=(110, 116, 140, 160), width=1)
    sprites['fence'] = im
    # bus stop 120x150
    im, d = prop_canvas(130, 160)
    d.rectangle([6, 0, 124, 10], fill=(60, 66, 92), outline=(10, 12, 24), width=2)
    d.rectangle([10, 10, 16, 158], fill=(60, 66, 92)); d.rectangle([114, 10, 120, 158], fill=(60, 66, 92))
    d.rectangle([18, 14, 112, 100], fill=(50, 100, 150, 120), outline=(90, 110, 150), width=2)
    t = neon_text('PONTO', 16, (46, 230, 255), 4); im.alpha_composite(t, (36, 30))
    d.rectangle([20, 110, 110, 118], fill=(90, 70, 50), outline=(10, 12, 24), width=2)
    sprites['bus_stop'] = im
    # graffiti decals
    for n, word, col in [('graffiti_a', 'SANTA', (255, 63, 164)), ('graffiti_b', 'PANCADA', (46, 230, 255)), ('graffiti_c', 'NEON', (255, 216, 74))]:
        t = neon_text(word, 30, col, 8)
        im = Image.new('RGBA', (t.width + 10, t.height + 10), (0, 0, 0, 0))
        im.alpha_composite(t, (5, 5)); sprites[n] = im
    # phone booth 50x120
    im, d = prop_canvas(54, 124)
    d.rectangle([4, 4, 50, 122], fill=(40, 90, 150), outline=(10, 12, 24), width=2)
    d.rectangle([10, 14, 44, 70], fill=(150, 220, 240, 160)); d.rectangle([4, 4, 50, 12], fill=(255, 216, 74))
    sprites['phone_booth'] = im
    # neon arrows / signs (hazard markers)
    im, d = prop_canvas(70, 40)
    d.polygon([(4, 20), (40, 4), (40, 14), (66, 14), (66, 26), (40, 26), (40, 36)], fill=(255, 216, 74), outline=(10, 12, 24))
    sprites['arrow_sign'] = glow(im, 5, 0.7)
    # puddle 120x18 ellipse
    im, d = prop_canvas(130, 22)
    d.ellipse([2, 2, 128, 20], fill=(80, 60, 140, 110)); d.ellipse([20, 6, 90, 14], fill=(140, 110, 220, 90))
    sprites['puddle'] = im.filter(ImageFilter.GaussianBlur(1))
    # checkpoint flag pole 40x120
    im, d = prop_canvas(60, 130)
    d.rectangle([6, 4, 12, 128], fill=(120, 126, 150), outline=(10, 12, 24), width=1)
    d.polygon([(12, 8), (54, 22), (12, 40)], fill=(80, 84, 110), outline=(10, 12, 24))
    sprites['flag_off'] = im
    im, d = prop_canvas(60, 130)
    d.rectangle([6, 4, 12, 128], fill=(120, 126, 150), outline=(10, 12, 24), width=1)
    d.polygon([(12, 8), (54, 22), (12, 40)], fill=(46, 230, 255), outline=(10, 12, 24))
    sprites['flag_on'] = glow(im, 6, 0.8)
    # boss gate (neon barrier) 40x160
    im, d = prop_canvas(44, 170)
    d.rectangle([18, 0, 26, 169], fill=(255, 70, 90)); d.rectangle([6, 0, 38, 10], fill=(60, 66, 92)); d.rectangle([6, 160, 38, 169], fill=(60, 66, 92))
    sprites['gate'] = glow(im, 8, 1.0)
    return sprites

# ----------------------------------------------------------------- ITEMS (atlas)
def make_items():
    s = {}
    # coin: 6 frames of a spinning gold disc, 28x28
    widths = [26, 20, 10, 3, 10, 20]
    for i, w in enumerate(widths):
        im, d = prop_canvas(30, 30)
        x0 = 15 - w // 2; x1 = 15 + w // 2
        d.ellipse([x0, 2, x1, 28], fill=(255, 196, 40), outline=(120, 70, 10), width=2)
        if w > 8:
            d.ellipse([x0 + 3, 5, x1 - 3, 25], outline=(255, 232, 120), width=2)
            d.text((12, 8), '$', fill=(170, 100, 20), font=font(13, 1))
        d.ellipse([x0 + 2, 5, x0 + 5, 8], fill=(255, 250, 200))
        s[f'coin_{i}'] = im
    # heart 26x24
    im, d = prop_canvas(28, 26)
    d.ellipse([2, 2, 14, 14], fill=(255, 60, 90)); d.ellipse([13, 2, 25, 14], fill=(255, 60, 90))
    d.polygon([(2, 9), (26, 9), (14, 25)], fill=(255, 60, 90))
    d.ellipse([6, 5, 10, 9], fill=(255, 170, 190))
    s['heart'] = glow(im, 3, 0.6)
    # energy cell 20x28 cyan battery
    im, d = prop_canvas(24, 30)
    d.rounded_rectangle([4, 4, 20, 28], 3, fill=(20, 40, 60), outline=(46, 230, 255), width=2)
    d.rectangle([9, 0, 15, 4], fill=(46, 230, 255)); d.rectangle([7, 14, 17, 25], fill=(46, 230, 255))
    d.polygon([(13, 7), (9, 17), (12, 17), (11, 23), (16, 13), (13, 13)], fill=(255, 255, 255))
    s['energy'] = glow(im, 3, 0.6)
    # bottle projectile 24x12
    im, d = prop_canvas(26, 14)
    d.rounded_rectangle([0, 3, 18, 11], 3, fill=(90, 150, 90), outline=(10, 12, 24)); d.rectangle([18, 5, 25, 9], fill=(120, 170, 120))
    s['bottle'] = im
    # energy balls: magenta (boss), cyan (bruno shock)
    for n, col in [('ball_magenta', (255, 63, 164)), ('ball_cyan', (46, 230, 255)), ('ball_red', (255, 70, 90))]:
        im, d = prop_canvas(40, 40)
        d.ellipse([8, 8, 32, 32], fill=col + (255,)); d.ellipse([13, 13, 24, 24], fill=(255, 255, 255, 230))
        s[n] = glow(im, 6, 1.0)
    # hit spark 3 frames
    for i, r in enumerate([8, 16, 24]):
        im, d = prop_canvas(60, 60)
        pts = []
        for k in range(10):
            ang = k * math.pi / 5; rr = r if k % 2 == 0 else r * 0.45
            pts.append((30 + math.cos(ang) * rr, 30 + math.sin(ang) * rr))
        d.polygon(pts, fill=(255, 250, 200, 255 - i * 60), outline=(255, 160, 60))
        s[f'spark_{i}'] = im
    # dust puff 3 frames
    for i, r in enumerate([6, 10, 14]):
        im, d = prop_canvas(40, 30)
        for cx in (10, 20, 30):
            d.ellipse([cx - r, 24 - r, cx + r, 24 + r * 0.7], fill=(200, 200, 220, 160 - i * 45))
        s[f'dust_{i}'] = im
    # shock ring
    im, d = prop_canvas(80, 80); d.ellipse([4, 4, 76, 76], outline=(46, 230, 255, 220), width=5); s['ring_cyan'] = glow(im, 4, 0.8)
    im, d = prop_canvas(80, 80); d.ellipse([4, 4, 76, 76], outline=(255, 63, 164, 220), width=5); s['ring_magenta'] = glow(im, 4, 0.8)
    # touch control glyphs are drawn in-game.
    # rain streak
    im, d = prop_canvas(4, 18); d.line([2, 0, 0, 17], fill=(170, 200, 255, 150), width=1); s['rain'] = im
    return s

def pack(sprites, outdir, name):
    items = sorted(sprites.items(), key=lambda kv: -kv[1].height)
    W = 1024; x = y = 2; shelf = 0; placed = []
    for k, im in items:
        if x + im.width + 2 > W:
            x = 2; y += shelf + 2; shelf = 0
        placed.append((k, im, x, y)); x += im.width + 2; shelf = max(shelf, im.height)
    H = 1 << (y + shelf + 2 - 1).bit_length()
    atlas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    frames = {}
    for k, im, px, py in placed:
        atlas.paste(im, (px, py))
        frames[k] = {'frame': {'x': px, 'y': py, 'w': im.width, 'h': im.height}, 'rotated': False, 'trimmed': False,
                     'spriteSourceSize': {'x': 0, 'y': 0, 'w': im.width, 'h': im.height}, 'sourceSize': {'w': im.width, 'h': im.height}}
    save_png(atlas, outdir / f'{name}.png')
    (outdir / f'{name}.json').write_text(json.dumps({'frames': frames, 'meta': {'image': f'{name}.png', 'size': {'w': W, 'h': H}, 'scale': '1'}}))
    print(name, W, H, len(frames))

def preview():
    work = ROOT / 'art' / 'work'
    sky = Image.open(BG / 'sky.png').convert('RGBA')
    far = Image.open(BG / 'far.png').convert('RGBA'); mid = Image.open(BG / 'mid.png').convert('RGBA')
    comp = sky.copy(); comp.alpha_composite(far.crop((0, 0, 960, 540))); comp.alpha_composite(mid.crop((300, 0, 1260, 540)))
    g = Image.open(TILES / 'ground.png').convert('RGBA')
    for x in range(0, 960, 64):
        comp.alpha_composite(g, (x, 480))
    pr = Image.open(PROPS / 'props.png').convert('RGBA'); pj = json.loads((PROPS / 'props.json').read_text())['frames']
    def put(k, x, y):
        f = pj[k]['frame']; im = pr.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h'])); comp.alpha_composite(im, (x, y - f['h']))
    put('lamp_post', 80, 482); put('car_a', 200, 486); put('trash_can', 420, 482); put('dumpster', 520, 482); put('bus_stop', 700, 482); put('hydrant', 900, 482)
    comp.convert('RGB').save(work / 'preview_world.png')
    it = Image.open(ITEMS / 'items.png').convert('RGBA'); bg = Image.new('RGBA', it.size, (20, 24, 44, 255)); bg.alpha_composite(it); bg.convert('RGB').save(work / 'preview_items.png')

if __name__ == '__main__':
    build_sky(); build_far(); build_mid(); build_tiles()
    pack(make_props(), PROPS, 'props'); pack(make_items(), ITEMS, 'items')
    preview()
