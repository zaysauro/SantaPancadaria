"""Themed stage art for the beat 'em up: five distinct backdrops (sky, far,
facades, floor band), extra props, food/weapon/debris items. Builds on the
helpers of build_world_art.py. Output: public/assets/stages/<theme>/*.png,
public/assets/props/props.{png,json}, public/assets/items/items.{png,json}."""
from __future__ import annotations
import math, random
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from PIL import Image, ImageDraw, ImageFilter
import build_world_art as W
from build_world_art import vgrad, glow, add_noise, neon_text, prop_canvas, font, pack, NEON
from pngopt import save_png

A = W.A
STAGES = A / 'stages'
rng = random.Random(777)
BASE_Y = 330      # back edge of the walkable floor (facades stand here)
FLOOR_H = 220     # floor band height (330..540 + margin)

THEMES = {
  'centro': dict(sky=[(0,(5,8,26)),(0.45,(22,20,70)),(0.8,(70,24,96)),(1,(120,40,110))], far=(20,26,62), haze=(120,40,110),
                 bodies=[(44,40,82),(56,44,70),(38,48,86),(62,38,66)], shops=[(70,40,90),(40,60,100),(90,50,60)],
                 signs=['BAR DO ZÉ','LANCHES','24H','FARMÁCIA','HOTEL NEON','PASTEL','AÇAÍ','PIZZA','ARCADE','METRÔ','LAN HOUSE','BARBEARIA','CAFÉ','ESPETINHO'],
                 floor='asphalt', moon=True),
  'industrial': dict(sky=[(0,(10,8,14)),(0.5,(40,22,24)),(0.85,(110,50,30)),(1,(150,80,40))], far=(30,24,26), haze=(120,60,30),
                 bodies=[(60,52,50),(70,58,48),(52,50,58),(66,60,54)], shops=[(60,56,50),(80,60,40),(50,56,66)],
                 signs=['GALPÃO 7','PERIGO','SAÍDA','ALTA TENSÃO','CARGA','DOCA 3','AÇO & CIA','FERRUGEM'],
                 floor='concrete', moon=False, industrial=True),
  'metro': dict(sky=[(0,(8,10,14)),(1,(16,18,26))], far=None, haze=(30,40,60),
                 bodies=[(60,70,80)], shops=[(70,80,90)], signs=['ESTAÇÃO CENTRAL','SAÍDA','LINHA AZUL','BILHETES','PLATAFORMA 2','NÃO ULTRAPASSE'],
                 floor='tiles', moon=False, subway=True),
  'entretenimento': dict(sky=[(0,(14,6,36)),(0.5,(60,16,90)),(0.85,(150,40,120)),(1,(200,80,140))], far=(40,20,70), haze=(200,60,160),
                 bodies=[(70,30,90),(90,30,70),(50,30,100),(80,40,110)], shops=[(120,30,90),(60,30,120),(130,50,60)],
                 signs=['CLUBE NEON','KARAOKÊ','BAR DA LUA','SUSHI','LIVE','DISCO','CERVEJA','OPEN BAR','SHOW','CHURRASCO','DANÇA'],
                 floor='paving', moon=True, party=True),
  'complexo': dict(sky=[(0,(4,4,10)),(0.6,(20,10,30)),(1,(70,20,40))], far=(18,16,30), haze=(90,20,40),
                 bodies=[(40,44,58),(48,50,60),(36,40,52)], shops=[(50,54,66),(60,50,56)], signs=['SETOR 9','RESTRITO','VIGILÂNCIA','CAOS','BLOCO C','ACESSO'],
                 floor='metal', moon=False, fortress=True),
}

# --------------------------------------------------------------------- skies
def build_sky(theme, cfg):
    sky = vgrad(960, 540, cfg['sky'])
    d = ImageDraw.Draw(sky)
    if not cfg.get('subway'):
        for _ in range(140):
            x, y = rng.randrange(960), rng.randrange(360)
            b = rng.choice([140, 190, 240]); d.point((x, y), fill=(b, b, min(255, b + 20), 255))
    if cfg.get('moon'):
        moon = Image.new('RGBA', (960, 540), (0, 0, 0, 0)); md = ImageDraw.Draw(moon)
        mx, my, r = (760, 110, 46) if theme == 'centro' else (180, 90, 36)
        md.ellipse([mx - r, my - r, mx + r, my + r], fill=(255, 238, 200, 255))
        md.ellipse([mx - 18, my - 8, mx + 2, my + 12], fill=(232, 212, 175, 255))
        sky.alpha_composite(glow(moon, 26, 0.9))
    if cfg.get('industrial'):
        # smoke plumes
        sm = Image.new('RGBA', (960, 540), (0, 0, 0, 0)); sd = ImageDraw.Draw(sm)
        for i in range(5):
            x = 120 + i * 190
            for k in range(9):
                sd.ellipse([x - 30 - k * 8, 230 - k * 26, x + 30 + k * 10, 290 - k * 26], fill=(90, 70, 70, 60))
        sky.alpha_composite(sm.filter(ImageFilter.GaussianBlur(10)))
    if cfg.get('fortress'):
        # searchlights
        sl = Image.new('RGBA', (960, 540), (0, 0, 0, 0)); sd = ImageDraw.Draw(sl)
        for x0, x1 in [(120, 420), (560, 300), (820, 640)]:
            sd.polygon([(x0, 540), (x1 - 60, 0), (x1 + 60, 0)], fill=(255, 220, 200, 28))
        sky.alpha_composite(sl.filter(ImageFilter.GaussianBlur(6)))
    if cfg.get('subway'):
        d.rectangle([0, 0, 960, 540], fill=(14, 16, 24, 255))
    save_png(sky, STAGES / theme / 'sky.png')

# --------------------------------------------------------------------- far layers
def build_far(theme, cfg):
    W_, H = 1920, 540
    im = Image.new('RGBA', (W_, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    if cfg.get('subway'):
        # tunnel wall with arches far behind the station wall
        d.rectangle([0, 0, W_, H], fill=(22, 24, 34))
        for x in range(0, W_, 240):
            d.rectangle([x + 20, 60, x + 200, 320], fill=(30, 32, 44), outline=(12, 12, 18), width=3)
            d.ellipse([x + 20, 20, x + 200, 120], fill=(30, 32, 44), outline=(12, 12, 18), width=3)
        for x in range(0, W_, 480):
            d.rectangle([x + 90, 130, x + 130, 140], fill=(200, 230, 255)); d.rectangle([x + 100, 140, x + 120, 300], fill=(26, 28, 40))
        save_png(im, STAGES / theme / 'far.png'); return
    base_y = BASE_Y + 30
    base = cfg['far']
    x = 0
    while x < W_:
        w = rng.randrange(50, 140); h = rng.randrange(80, 280)
        if x + w > W_: w = W_ - x
        c = tuple(max(0, v + rng.randrange(-6, 7)) for v in base)
        if cfg.get('industrial') and rng.random() < 0.35:
            # chimney / tank silhouettes
            d.rectangle([x + w // 3, base_y - h - 60, x + w // 3 + 18, base_y], fill=c)
            d.ellipse([x, base_y - 90, x + w, base_y - 30], fill=c); d.rectangle([x, base_y - 60, x + w, base_y], fill=c)
            d.ellipse([x + w // 3 - 4, base_y - h - 66, x + w // 3 + 22, base_y - h - 56], fill=(255, 60, 60))
        else:
            d.rectangle([x, base_y - h, x + w, base_y], fill=c)
            if cfg.get('fortress'):
                d.rectangle([x, base_y - h - 10, x + w, base_y - h], fill=c)
                for t in range(x, x + w - 8, 16): d.rectangle([t, base_y - h - 18, t + 8, base_y - h - 10], fill=c)
            for wy in range(base_y - h + 8, base_y - 6, 10):
                for wx in range(x + 5, x + w - 5, 9):
                    if rng.random() < (0.12 if cfg.get('industrial') or cfg.get('fortress') else 0.3):
                        col = rng.choice([(255, 220, 140), (120, 220, 255), (255, 180, 200)]) if not cfg.get('fortress') else (255, 80, 80)
                        d.rectangle([wx, wy, wx + 3, wy + 4], fill=col)
        x += w + rng.randrange(0, 14)
    hz = cfg['haze']
    haze = vgrad(W_, H, [(0, hz + (0,)), (0.5, hz + (0,)), (0.86, hz + (110,)), (1, hz + (170,))])
    im.alpha_composite(haze)
    save_png(im, STAGES / theme / 'far.png')

# --------------------------------------------------------------------- facade layers (mid)
def facade_city(d, im, x, w, h, cfg):
    body = rng.choice(cfg['bodies']); shop = rng.choice(cfg['shops'])
    dark = tuple(max(0, c - 18) for c in body)
    d.rectangle([x, BASE_Y - h, x + w, BASE_Y], fill=body, outline=(8, 10, 22), width=2)
    d.rectangle([x + w - 10, BASE_Y - h, x + w, BASE_Y], fill=dark)
    y = BASE_Y - h + 18
    ground_top = BASE_Y - 96
    while y < ground_top - 22:
        for wx in range(x + 12, x + w - 24, 26):
            lit = rng.random() < 0.55
            col = rng.choice([(255, 214, 120), (255, 196, 90), (140, 220, 255), (255, 170, 210)]) if lit else (14, 16, 36)
            d.rectangle([wx, y, wx + 14, y + 20], fill=col, outline=(10, 12, 24), width=1)
            if lit: d.rectangle([wx + 2, y + 2, wx + 6, y + 8], fill=tuple(min(255, c + 40) for c in col))
        y += 50
    # shop front
    d.rectangle([x + 2, ground_top, x + w - 2, BASE_Y], fill=shop)
    d.rectangle([x + 2, ground_top, x + w - 2, ground_top + 8], fill=(10, 12, 24))
    ac = rng.choice([(200, 40, 70), (40, 140, 200), (220, 180, 40), (120, 60, 180), (240, 90, 160)])
    if rng.random() < 0.75:
        for i, sx in enumerate(range(x + 6, x + w - 8, 14)):
            d.rectangle([sx, ground_top + 10, sx + 14, ground_top + 28], fill=ac if i % 2 else tuple(max(0, c - 60) for c in ac))
        d.line([x + 6, ground_top + 28, x + w - 8, ground_top + 28], fill=(10, 12, 24), width=2)
    d.rectangle([x + 10, ground_top + 34, x + w // 2 - 4, BASE_Y - 6], fill=(60, 120, 170), outline=(10, 12, 24), width=2)
    d.rectangle([x + 10, ground_top + 34, x + w // 2 - 4, ground_top + 40], fill=(120, 190, 230))
    d.rectangle([x + w // 2 + 6, ground_top + 36, x + w // 2 + 34, BASE_Y - 2], fill=(30, 26, 50), outline=(10, 12, 24), width=2)
    d.rectangle([x + w // 2 + 28, ground_top + 70, x + w // 2 + 31, ground_top + 74], fill=(240, 220, 120))
    # door-step light pool
    word = rng.choice(cfg['signs']); col = rng.choice(NEON)
    t = neon_text(word, 22, col)
    if t.width < w - 10:
        sb = (x + (w - t.width) // 2, ground_top - 36)
        d.rectangle([sb[0] - 4, sb[1] + 4, sb[0] + t.width + 4, sb[1] + t.height - 4], fill=(12, 14, 30), outline=col, width=2)
        im.alpha_composite(t, sb)
    top = BASE_Y - h
    if rng.random() < 0.5:
        d.rectangle([x + 10, top - 22, x + 30, top], fill=(40, 42, 70), outline=(8, 10, 22), width=2)
        d.ellipse([x + 10, top - 28, x + 30, top - 16], fill=(52, 54, 86), outline=(8, 10, 22), width=2)
    if rng.random() < 0.5:
        ax = x + w - 30
        d.line([ax, top - 46, ax, top], fill=(60, 64, 96), width=3); d.ellipse([ax - 3, top - 50, ax + 3, top - 44], fill=(255, 60, 80))
    if cfg.get('party') and rng.random() < 0.6:
        # big screen / marquee
        sc = Image.new('RGBA', (w - 30, 46), (0, 0, 0, 0)); sd = ImageDraw.Draw(sc)
        sd.rectangle([0, 0, w - 31, 45], fill=(10, 10, 20), outline=(255, 63, 164), width=3)
        for i in range(0, w - 34, 6): sd.line([i, 2, i, 43], fill=rng.choice([(255, 63, 164), (46, 230, 255), (255, 216, 74), (40, 40, 80)]), width=3)
        im.alpha_composite(sc, (x + 15, top - 60 if top - 60 > 30 else top + 20))

def facade_industrial(d, im, x, w, h, cfg):
    body = rng.choice(cfg['bodies'])
    d.rectangle([x, BASE_Y - h, x + w, BASE_Y], fill=body, outline=(10, 10, 14), width=2)
    for sx in range(x + 4, x + w - 4, 12):  # corrugated metal
        d.line([sx, BASE_Y - h + 4, sx, BASE_Y - 4], fill=tuple(max(0, c - 14) for c in body), width=3)
    d.polygon([(x, BASE_Y - h), (x + w // 2, BASE_Y - h - 40), (x + w, BASE_Y - h)], fill=tuple(max(0, c - 10) for c in body), outline=(10, 10, 14))
    # big door
    dw = min(w - 30, 120); dx = x + (w - dw) // 2
    d.rectangle([dx, BASE_Y - 110, dx + dw, BASE_Y], fill=(50, 56, 64), outline=(10, 10, 14), width=2)
    for yy in range(BASE_Y - 104, BASE_Y, 14): d.line([dx + 2, yy, dx + dw - 2, yy], fill=(36, 40, 48), width=2)
    d.rectangle([dx, BASE_Y - 118, dx + dw, BASE_Y - 110], fill=(230, 190, 40)); 
    for s in range(dx, dx + dw - 12, 24): d.polygon([(s, BASE_Y - 110), (s + 12, BASE_Y - 118), (s + 24, BASE_Y - 110)], fill=(20, 20, 20))
    # pipes
    py = BASE_Y - h + 60
    d.line([x, py, x + w, py], fill=(120, 110, 100), width=8); d.line([x, py, x + w, py], fill=(160, 150, 140), width=3)
    for px in range(x + 20, x + w - 10, 70): d.rectangle([px, py - 7, px + 10, py + 7], fill=(90, 80, 70))
    # windows (grimy)
    for wx in range(x + 14, x + w - 30, 34):
        d.rectangle([wx, BASE_Y - h + 90, wx + 22, BASE_Y - h + 120], fill=rng.choice([(120, 140, 110), (60, 70, 70), (200, 170, 90)]), outline=(10, 10, 14))
    # lamp
    lx = x + w - 20
    d.rectangle([lx - 6, BASE_Y - 150, lx + 6, BASE_Y - 142], fill=(60, 60, 60)); d.ellipse([lx - 8, BASE_Y - 144, lx + 8, BASE_Y - 128], fill=(255, 200, 120))
    cone = Image.new('RGBA', (160, 160), (0, 0, 0, 0)); cd = ImageDraw.Draw(cone); cd.polygon([(80, 10), (10, 158), (150, 158)], fill=(255, 190, 100, 40))
    im.alpha_composite(cone.filter(ImageFilter.GaussianBlur(6)), (lx - 80, BASE_Y - 150))
    word = rng.choice(cfg['signs'])
    t = neon_text(word, 18, rng.choice([(255, 216, 74), (255, 90, 60), (200, 230, 255)]))
    if t.width < w - 10: im.alpha_composite(t, (x + (w - t.width) // 2, BASE_Y - h + 14))

def facade_subway(d, im, x, w, h, cfg):
    # station wall: tiled, with pillars, posters, signage
    d.rectangle([x, BASE_Y - 230, x + w, BASE_Y], fill=(170, 176, 180))
    for ty in range(BASE_Y - 230, BASE_Y, 20):
        for tx in range(x, x + w, 40):
            d.rectangle([tx, ty, tx + 39, ty + 19], fill=rng.choice([(176, 182, 186), (166, 172, 176), (182, 188, 192)]), outline=(130, 136, 140))
    d.rectangle([x, BASE_Y - 230, x + w, BASE_Y - 222], fill=(40, 90, 160))
    d.rectangle([x, BASE_Y - 60, x + w, BASE_Y - 52], fill=(40, 90, 160))
    d.rectangle([x, BASE_Y - 330, x + w, BASE_Y - 230], fill=(60, 64, 74))  # ceiling/dark
    for lx in range(x + 40, x + w, 160):  # fluorescent lights
        d.rectangle([lx, BASE_Y - 300, lx + 90, BASE_Y - 292], fill=(230, 245, 255))
        gl = Image.new('RGBA', (140, 60), (0, 0, 0, 0)); gd = ImageDraw.Draw(gl); gd.ellipse([0, 0, 139, 59], fill=(220, 240, 255, 60)); im.alpha_composite(gl.filter(ImageFilter.GaussianBlur(8)), (lx - 25, BASE_Y - 320))
    # pillar
    d.rectangle([x + 6, BASE_Y - 330, x + 30, BASE_Y], fill=(90, 96, 110), outline=(30, 32, 40), width=2)
    # poster / signage
    word = rng.choice(cfg['signs'])
    t = neon_text(word, 20, (255, 255, 255), 6)
    if t.width < w - 60:
        d.rectangle([x + (w - t.width) // 2 - 6, BASE_Y - 200, x + (w + t.width) // 2 + 6, BASE_Y - 160], fill=(30, 60, 140), outline=(255, 255, 255), width=2)
        im.alpha_composite(t, (x + (w - t.width) // 2, BASE_Y - 196))
    if rng.random() < 0.7:
        px = x + 50 + rng.randrange(0, max(1, w - 130))
        d.rectangle([px, BASE_Y - 150, px + 60, BASE_Y - 70], fill=rng.choice([(220, 80, 90), (80, 160, 220), (240, 200, 60)]), outline=(30, 30, 40), width=2)
        d.rectangle([px + 8, BASE_Y - 140, px + 52, BASE_Y - 110], fill=(255, 255, 255, 200))

def facade_fortress(d, im, x, w, h, cfg):
    body = rng.choice(cfg['bodies'])
    d.rectangle([x, BASE_Y - h, x + w, BASE_Y], fill=body, outline=(6, 6, 10), width=2)
    for py in range(BASE_Y - h + 10, BASE_Y - 10, 46):  # metal panels
        for px in range(x + 6, x + w - 40, 60):
            d.rectangle([px, py, px + 52, py + 38], fill=tuple(min(255, c + 8) for c in body), outline=(20, 22, 30))
            d.ellipse([px + 3, py + 3, px + 7, py + 7], fill=(120, 124, 140)); d.ellipse([px + 45, py + 31, px + 49, py + 35], fill=(120, 124, 140))
    # red warning lights + camera
    for lx in range(x + 30, x + w - 20, 110):
        d.rectangle([lx - 4, BASE_Y - h + 2, lx + 4, BASE_Y - h + 10], fill=(255, 50, 50))
        gl = Image.new('RGBA', (60, 60), (0, 0, 0, 0)); gd = ImageDraw.Draw(gl); gd.ellipse([0, 0, 59, 59], fill=(255, 40, 40, 70)); im.alpha_composite(gl.filter(ImageFilter.GaussianBlur(8)), (lx - 30, BASE_Y - h - 26))
    # blast door
    dw = min(w - 40, 100); dx = x + (w - dw) // 2
    d.rectangle([dx, BASE_Y - 120, dx + dw, BASE_Y], fill=(70, 74, 90), outline=(6, 6, 10), width=3)
    d.line([dx + dw // 2, BASE_Y - 118, dx + dw // 2, BASE_Y - 2], fill=(20, 22, 30), width=3)
    d.rectangle([dx + dw // 2 - 18, BASE_Y - 70, dx + dw // 2 + 18, BASE_Y - 62], fill=(255, 216, 74))
    # organisation symbol banner
    if rng.random() < 0.6:
        bx = x + w // 2 - 24
        d.rectangle([bx, BASE_Y - h + 30, bx + 48, BASE_Y - h + 110], fill=(120, 20, 30), outline=(6, 6, 10), width=2)
        d.polygon([(bx + 24, BASE_Y - h + 44), (bx + 40, BASE_Y - h + 90), (bx + 8, BASE_Y - h + 90)], fill=(255, 216, 74))
        d.ellipse([bx + 18, BASE_Y - h + 66, bx + 30, BASE_Y - h + 78], fill=(120, 20, 30))
    word = rng.choice(cfg['signs'])
    t = neon_text(word, 16, (255, 70, 70), 4)
    if t.width < w - 10: im.alpha_composite(t, (x + (w - t.width) // 2, BASE_Y - 150))

def build_mid(theme, cfg):
    W_, H = 2880, 540
    im = Image.new('RGBA', (W_, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    fn = facade_subway if cfg.get('subway') else facade_industrial if cfg.get('industrial') else facade_fortress if cfg.get('fortress') else facade_city
    x = 0
    while x < W_ - 60:
        w = rng.randrange(170, 300) if not cfg.get('subway') else 360; h = rng.randrange(230, 330)
        if x + w > W_: w = W_ - x
        fn(d, im, x, w, h, cfg)
        x += w + (rng.randrange(0, 10) if not cfg.get('subway') else 0)
    # sidewalk kerb strip at the back edge of the floor
    d.rectangle([0, BASE_Y, W_, BASE_Y + 10], fill=(110, 108, 130) if not cfg.get('subway') else (230, 200, 60))
    d.rectangle([0, BASE_Y + 10, W_, BASE_Y + 14], fill=(30, 28, 44))
    if not cfg.get('subway'):
        for i in range(0, W_, 420): d.arc([i - 40, 100, i + 460, 240], 0, 180, fill=(14, 16, 30), width=2)
    save_png(im, STAGES / theme / 'mid.png')

# --------------------------------------------------------------------- floor bands
def build_floor(theme, cfg):
    W_, H = 512, FLOOR_H
    im = Image.new('RGBA', (W_, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    kind = cfg['floor']
    if kind == 'asphalt':
        im = vgrad(W_, H, [(0, (52, 48, 72)), (1, (34, 32, 52))]); d = ImageDraw.Draw(im)
        for y in range(0, H, 40):
            for x in range(0, W_, 64):
                if rng.random() < 0.08: d.ellipse([x, y, x + 30, y + 12], fill=(40, 36, 60))
        d.rectangle([0, H - 40, W_, H - 34], fill=(200, 190, 90))  # road paint line at the front
        for x in range(0, W_, 96): d.rectangle([x, H - 20, x + 48, H - 14], fill=(200, 200, 210))
        im = add_noise(im, 7, 11)
    elif kind == 'concrete':
        im = vgrad(W_, H, [(0, (92, 86, 80)), (1, (66, 62, 60))]); d = ImageDraw.Draw(im)
        for x in range(0, W_, 128): d.line([x, 0, x, H], fill=(56, 52, 50), width=2)
        d.line([0, 100, W_, 100], fill=(56, 52, 50), width=2)
        for _ in range(14):
            x, y = rng.randrange(W_), rng.randrange(H); d.ellipse([x, y, x + rng.randrange(20, 60), y + rng.randrange(8, 20)], fill=(50, 46, 48))
        d.rectangle([0, H - 30, W_, H - 22], fill=(230, 190, 40))
        for s in range(0, W_, 28): d.polygon([(s, H - 22), (s + 14, H - 30), (s + 28, H - 22)], fill=(20, 20, 20))
        im = add_noise(im, 9, 12)
    elif kind == 'tiles':
        im = Image.new('RGBA', (W_, H), (150, 150, 140, 255)); d = ImageDraw.Draw(im)
        for y in range(0, H, 32):
            for x in range(0, W_, 32):
                d.rectangle([x, y, x + 31, y + 31], fill=rng.choice([(156, 156, 146), (146, 146, 136), (162, 160, 150)]), outline=(120, 120, 112))
        # yellow safety line + tactile strip near the front (track side)
        d.rectangle([0, H - 48, W_, H - 40], fill=(230, 200, 60))
        for x in range(0, W_, 16):
            for y in range(H - 38, H - 26, 6): d.ellipse([x + 4, y, x + 8, y + 4], fill=(120, 120, 112))
        d.rectangle([0, H - 22, W_, H], fill=(40, 40, 48))  # platform edge
        im = add_noise(im, 5, 13)
    elif kind == 'paving':
        im = vgrad(W_, H, [(0, (70, 40, 80)), (1, (46, 28, 60))]); d = ImageDraw.Draw(im)
        for y in range(0, H, 24):
            off = 0 if (y // 24) % 2 == 0 else 24
            for x in range(-24, W_, 48):
                d.rectangle([x + off, y, x + off + 46, y + 22], fill=rng.choice([(78, 44, 92), (64, 38, 80), (88, 50, 96)]), outline=(40, 24, 50))
        # neon reflections
        ref = Image.new('RGBA', (W_, H), (0, 0, 0, 0)); rd = ImageDraw.Draw(ref)
        for x in range(30, W_, 120): rd.ellipse([x, 20, x + 80, 60], fill=rng.choice([(255, 63, 164, 60), (46, 230, 255, 60), (255, 216, 74, 50)]))
        im.alpha_composite(ref.filter(ImageFilter.GaussianBlur(10)))
        im = add_noise(im, 6, 14)
    else:  # metal
        im = vgrad(W_, H, [(0, (64, 68, 84)), (1, (44, 46, 60))]); d = ImageDraw.Draw(im)
        for y in range(0, H, 16):
            for x in range(0, W_, 32):
                d.rectangle([x + 2, y + 2, x + 30, y + 14], outline=(36, 38, 50))
                d.line([x + 4, y + 8, x + 28, y + 8], fill=(80, 84, 100))
        for x in range(0, W_, 128): d.rectangle([x, 0, x + 6, H], fill=(90, 94, 110))
        d.rectangle([0, H - 26, W_, H - 18], fill=(230, 190, 40)); 
        for s in range(0, W_, 28): d.polygon([(s, H - 18), (s + 14, H - 26), (s + 28, H - 18)], fill=(20, 20, 20))
        im = add_noise(im, 6, 15)
    save_png(im, STAGES / theme / 'floor.png')
    # front edge decoration (tracks for metro, railing for fortress) 512x60 foreground band
    if cfg.get('subway'):
        fr = Image.new('RGBA', (W_, 70), (0, 0, 0, 0)); fd = ImageDraw.Draw(fr)
        fd.rectangle([0, 0, W_, 70], fill=(28, 26, 30))
        for x in range(0, W_, 40): fd.rectangle([x + 4, 10, x + 30, 60], fill=(70, 50, 36))
        fd.rectangle([0, 18, W_, 26], fill=(150, 150, 160)); fd.rectangle([0, 46, W_, 54], fill=(150, 150, 160))
        save_png(fr, STAGES / theme / 'front.png')

# --------------------------------------------------------------------- props (all themes)
def make_more_props():
    s = {}
    # container 200x110
    for n, col in [('container_a', (170, 60, 50)), ('container_b', (40, 110, 150))]:
        im, d = prop_canvas(204, 114)
        d.rectangle([2, 2, 202, 112], fill=col, outline=(10, 10, 14), width=3)
        for x in range(10, 200, 16): d.line([x, 6, x, 108], fill=tuple(max(0, c - 30) for c in col), width=4)
        d.rectangle([140, 20, 196, 100], fill=tuple(max(0, c - 20) for c in col), outline=(10, 10, 14), width=2)
        d.rectangle([150, 50, 186, 58], fill=(220, 220, 220)); s[n] = im
    # pipe stack 120x70
    im, d = prop_canvas(124, 74)
    for i, (x, y) in enumerate([(2, 42), (42, 42), (82, 42), (22, 10), (62, 10)]):
        d.ellipse([x, y, x + 40, y + 30], fill=(120, 110, 104), outline=(10, 10, 14), width=2); d.ellipse([x + 8, y + 6, x + 32, y + 24], fill=(40, 36, 36))
    s['pipes'] = im
    # forklift 150x110
    im, d = prop_canvas(156, 116)
    d.rectangle([40, 50, 130, 96], fill=(230, 170, 30), outline=(10, 10, 14), width=3)
    d.rectangle([60, 14, 120, 54], fill=(60, 60, 70), outline=(10, 10, 14), width=3); d.rectangle([66, 20, 114, 46], fill=(120, 190, 220))
    d.rectangle([4, 10, 12, 100], fill=(60, 60, 70)); d.rectangle([12, 90, 44, 96], fill=(80, 80, 90))
    d.ellipse([44, 84, 76, 116], fill=(20, 20, 24), outline=(10, 10, 14), width=2); d.ellipse([100, 84, 132, 116], fill=(20, 20, 24), outline=(10, 10, 14), width=2)
    s['forklift'] = im
    # machine / generator 110x100
    im, d = prop_canvas(114, 104)
    d.rectangle([2, 20, 112, 102], fill=(80, 90, 100), outline=(10, 10, 14), width=3)
    d.rectangle([12, 30, 60, 70], fill=(40, 44, 50), outline=(10, 10, 14), width=2)
    for i in range(4): d.ellipse([70 + (i % 2) * 18, 32 + (i // 2) * 18, 82 + (i % 2) * 18, 44 + (i // 2) * 18], fill=rng.choice([(255, 60, 60), (60, 255, 90), (255, 216, 74)]))
    d.rectangle([20, 2, 40, 20], fill=(60, 60, 70)); s['machine'] = im
    # oil drum 44x60 (industrial red)
    im, d = prop_canvas(48, 62)
    d.rounded_rectangle([4, 4, 44, 60], 5, fill=(150, 40, 40), outline=(10, 12, 24), width=2)
    for y in (14, 32, 50): d.line([5, y, 43, y], fill=(110, 30, 30), width=3)
    d.polygon([(24, 20), (14, 40), (34, 40)], fill=(255, 216, 74)); d.text((21, 25), '!', fill=(20, 20, 20), font=font(12)); s['drum'] = im
    # vending machine 70x130
    im, d = prop_canvas(74, 134)
    d.rectangle([2, 2, 72, 132], fill=(200, 50, 60), outline=(10, 10, 14), width=3)
    d.rectangle([10, 14, 50, 100], fill=(40, 60, 90), outline=(10, 10, 14), width=2)
    for r in range(3):
        for c in range(3): d.rectangle([14 + c * 12, 20 + r * 24, 22 + c * 12, 36 + r * 24], fill=rng.choice([(255, 216, 74), (46, 230, 255), (255, 255, 255), (255, 120, 60)]))
    d.rectangle([56, 20, 66, 60], fill=(30, 30, 40)); d.rectangle([12, 108, 60, 124], fill=(30, 30, 40))
    t = neon_text('REFRI', 12, (255, 255, 255), 2); im.alpha_composite(t, (14, 2)); s['vending'] = im
    # bench 110x50
    im, d = prop_canvas(114, 54)
    d.rectangle([4, 20, 110, 32], fill=(150, 100, 60), outline=(10, 10, 14), width=2); d.rectangle([4, 4, 110, 14], fill=(150, 100, 60), outline=(10, 10, 14), width=2)
    d.rectangle([14, 32, 22, 52], fill=(60, 60, 70)); d.rectangle([92, 32, 100, 52], fill=(60, 60, 70)); d.rectangle([14, 14, 22, 20], fill=(60, 60, 70)); d.rectangle([92, 14, 100, 20], fill=(60, 60, 70))
    s['bench'] = im
    # pillar (subway) 50x330
    im, d = prop_canvas(54, 334)
    d.rectangle([6, 0, 48, 333], fill=(96, 102, 116), outline=(30, 32, 40), width=2); d.rectangle([0, 0, 54, 14], fill=(80, 86, 100)); d.rectangle([0, 320, 54, 333], fill=(80, 86, 100))
    d.rectangle([12, 120, 42, 150], fill=(40, 90, 160)); s['pillar'] = im
    # turnstile 60x80
    im, d = prop_canvas(64, 84)
    d.rectangle([6, 20, 58, 82], fill=(120, 126, 140), outline=(10, 10, 14), width=2); d.rectangle([0, 10, 64, 20], fill=(90, 96, 110))
    for a in range(3): d.line([32, 40, 32 + int(26 * math.cos(a * 2.1)), 40 + int(10 * math.sin(a * 2.1))], fill=(200, 200, 210), width=5)
    s['turnstile'] = im
    # subway sign hanging 160x50
    im, d = prop_canvas(164, 54)
    d.rectangle([2, 10, 162, 52], fill=(30, 60, 140), outline=(255, 255, 255), width=3); d.rectangle([78, 0, 86, 10], fill=(90, 96, 110))
    t = neon_text('← SAÍDA', 18, (255, 255, 255), 4); im.alpha_composite(t, (30, 14)); s['sign_exit'] = im
    # table 90x60 + chair 40x60 (bar district)
    im, d = prop_canvas(94, 64)
    d.ellipse([2, 10, 92, 40], fill=(200, 60, 90), outline=(10, 10, 14), width=2); d.rectangle([44, 40, 50, 60], fill=(60, 60, 70)); d.ellipse([30, 54, 64, 63], fill=(60, 60, 70))
    d.ellipse([30, 14, 44, 22], fill=(255, 216, 74)); d.rectangle([56, 8, 64, 24], fill=(120, 200, 120)); s['table'] = im
    im, d = prop_canvas(44, 64)
    d.rectangle([6, 4, 38, 30], fill=(60, 60, 70), outline=(10, 10, 14), width=2); d.rectangle([4, 30, 40, 40], fill=(220, 80, 100), outline=(10, 10, 14), width=2)
    d.rectangle([6, 40, 10, 62], fill=(60, 60, 70)); d.rectangle([34, 40, 38, 62], fill=(60, 60, 70)); s['chair'] = im
    # moto 150x80
    im, d = prop_canvas(154, 84)
    d.ellipse([4, 44, 44, 84], fill=(20, 20, 24), outline=(10, 10, 14), width=2); d.ellipse([110, 44, 150, 84], fill=(20, 20, 24), outline=(10, 10, 14), width=2)
    d.ellipse([16, 56, 32, 72], fill=(140, 140, 150)); d.ellipse([122, 56, 138, 72], fill=(140, 140, 150))
    d.polygon([(30, 60), (60, 30), (110, 26), (130, 60), (100, 68), (50, 68)], fill=(230, 50, 90), outline=(10, 10, 14))
    d.rectangle([60, 18, 100, 32], fill=(30, 30, 40)); d.line([108, 30, 130, 14], fill=(140, 140, 150), width=4); d.rectangle([128, 8, 140, 16], fill=(140, 140, 150))
    d.ellipse([136, 30, 150, 44], fill=(255, 240, 180)); s['moto'] = im
    # speaker stack 70x120
    im, d = prop_canvas(74, 124)
    for y in (2, 62): 
        d.rectangle([2, y, 72, y + 60], fill=(30, 30, 36), outline=(10, 10, 14), width=3); d.ellipse([18, y + 12, 56, y + 50], fill=(60, 60, 70), outline=(120, 120, 130), width=2); d.ellipse([30, y + 24, 44, y + 38], fill=(255, 63, 164))
    s['speaker'] = im
    # planter with neon plant 60x70
    im, d = prop_canvas(64, 74)
    d.rectangle([8, 40, 56, 72], fill=(110, 70, 50), outline=(10, 10, 14), width=2)
    for i in range(6): d.line([32, 44, 10 + i * 9, 10 + (i % 2) * 10], fill=(60, 200, 120), width=4)
    s['planter'] = im
    # camera 40x40 (fortress)
    im, d = prop_canvas(44, 44)
    d.rectangle([2, 2, 10, 20], fill=(60, 64, 80)); d.rectangle([8, 10, 36, 30], fill=(80, 84, 100), outline=(10, 10, 14), width=2); d.ellipse([30, 14, 42, 26], fill=(255, 50, 50)); s['camera'] = im
    # barrier 120x60 (metal)
    im, d = prop_canvas(124, 64)
    d.rectangle([2, 10, 122, 50], fill=(80, 84, 100), outline=(10, 10, 14), width=3)
    for s_ in range(4, 120, 28): d.polygon([(s_, 50), (s_ + 14, 10), (s_ + 28, 10), (s_ + 14, 50)], fill=(230, 190, 40))
    d.rectangle([10, 50, 20, 62], fill=(40, 40, 50)); d.rectangle([104, 50, 114, 62], fill=(40, 40, 50)); s['barrier'] = im
    # server rack / console 90x130
    im, d = prop_canvas(94, 134)
    d.rectangle([2, 2, 92, 132], fill=(40, 44, 60), outline=(10, 10, 14), width=3)
    for y in range(10, 120, 16):
        d.rectangle([8, y, 86, y + 10], fill=(60, 64, 84))
        for i in range(6): d.ellipse([12 + i * 12, y + 3, 16 + i * 12, y + 7], fill=rng.choice([(60, 255, 90), (255, 60, 60), (46, 230, 255)]))
    s['server'] = im
    # banner of the organisation 80x160
    im, d = prop_canvas(84, 164)
    d.rectangle([30, 0, 54, 10], fill=(90, 94, 110)); d.rectangle([12, 10, 72, 150], fill=(120, 20, 30), outline=(10, 10, 14), width=2)
    d.polygon([(42, 40), (66, 120), (18, 120)], fill=(255, 216, 74)); d.ellipse([34, 84, 50, 100], fill=(120, 20, 30)); d.polygon([(12, 150), (42, 163), (72, 150)], fill=(120, 20, 30))
    s['banner'] = im
    # street light (round) for party district 50x200
    im, d = prop_canvas(60, 210)
    d.rectangle([26, 20, 34, 209], fill=(90, 70, 120), outline=(10, 12, 24), width=2); d.ellipse([14, 4, 46, 36], fill=(255, 120, 200), outline=(10, 12, 24), width=2)
    s['lamp_round'] = glow(im, 8, 0.7)
    # train (background) 600x140
    im, d = prop_canvas(620, 150)
    d.rounded_rectangle([4, 20, 616, 136], 18, fill=(60, 110, 170), outline=(10, 10, 14), width=3)
    d.rectangle([4, 70, 616, 80], fill=(230, 200, 60))
    for x in range(30, 600, 70): d.rectangle([x, 34, x + 50, 64], fill=(200, 230, 255), outline=(10, 10, 14), width=2)
    for x in range(300, 320): pass
    d.rectangle([280, 36, 340, 134], fill=(40, 80, 130), outline=(10, 10, 14), width=2)
    d.ellipse([10, 90, 30, 110], fill=(255, 240, 180)); d.ellipse([590, 90, 610, 110], fill=(255, 60, 60)); s['train'] = im
    # steam puff
    im, d = prop_canvas(80, 80)
    for cx, cy, r in [(40, 50, 26), (22, 56, 18), (60, 58, 18), (40, 30, 20)]: d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(220, 225, 235, 120))
    s['steam'] = im.filter(ImageFilter.GaussianBlur(2))
    # wooden crate large (destructible) 64x64 + broken debris pieces
    im, d = prop_canvas(70, 70)
    d.rectangle([2, 2, 68, 68], fill=(150, 104, 56), outline=(10, 12, 24), width=3)
    d.line([2, 2, 68, 68], fill=(120, 80, 40), width=5); d.line([68, 2, 2, 68], fill=(120, 80, 40), width=5); d.rectangle([2, 2, 68, 10], fill=(170, 124, 70)); s['crate_big'] = im
    for i, col in enumerate([(150, 104, 56), (120, 80, 40), (90, 94, 110), (150, 40, 40)]):
        im, d = prop_canvas(22, 14); d.polygon([(0, 4), (20, 0), (22, 10), (4, 14)], fill=col, outline=(10, 12, 24)); s[f'debris_{i}'] = im
    # trash bag 50x44
    im, d = prop_canvas(54, 48)
    d.ellipse([4, 12, 50, 46], fill=(30, 30, 40), outline=(10, 12, 24), width=2); d.ellipse([20, 2, 34, 16], fill=(40, 40, 50), outline=(10, 12, 24), width=2); s['trash_bag'] = im
    # payphone kiosk / newspaper box 40x60
    im, d = prop_canvas(44, 64)
    d.rectangle([4, 4, 40, 62], fill=(40, 100, 180), outline=(10, 12, 24), width=2); d.rectangle([10, 10, 34, 34], fill=(200, 220, 240)); s['newsbox'] = im
    return s

def make_more_items():
    s = {}
    # food
    im, d = prop_canvas(34, 26); d.polygon([(2, 20), (16, 2), (32, 20)], fill=(240, 190, 90), outline=(120, 70, 20)); d.polygon([(8, 19), (16, 8), (24, 19)], fill=(250, 220, 140)); s['food_pastel'] = im
    im, d = prop_canvas(28, 30); d.polygon([(14, 2), (26, 24), (2, 24)], fill=(220, 150, 60), outline=(120, 70, 20)); d.ellipse([6, 14, 22, 28], fill=(220, 150, 60), outline=(120, 70, 20)); s['food_coxinha'] = im
    im, d = prop_canvas(28, 34); d.polygon([(4, 6), (24, 6), (18, 32), (10, 32)], fill=(240, 240, 250), outline=(60, 60, 80)); d.ellipse([4, 0, 24, 14], fill=(120, 40, 120)); d.ellipse([9, 2, 15, 7], fill=(255, 230, 120)); s['food_acai'] = im
    im, d = prop_canvas(36, 30); d.pieslice([2, 2, 34, 34], 200, 340, fill=(240, 200, 80), outline=(120, 70, 20)); d.ellipse([12, 10, 18, 16], fill=(200, 40, 40)); d.ellipse([20, 8, 26, 14], fill=(200, 40, 40)); s['food_pizza'] = im
    im, d = prop_canvas(20, 32); d.rounded_rectangle([2, 4, 18, 30], 4, fill=(220, 40, 60), outline=(80, 10, 20)); d.rectangle([2, 10, 18, 14], fill=(255, 255, 255)); d.rectangle([6, 0, 14, 4], fill=(180, 180, 190)); s['food_refri'] = im
    # weapons
    im, d = prop_canvas(70, 14); d.rounded_rectangle([0, 3, 68, 11], 3, fill=(130, 136, 150), outline=(30, 30, 40)); d.rectangle([0, 1, 6, 13], fill=(90, 94, 110)); d.rectangle([62, 1, 68, 13], fill=(90, 94, 110)); s['weapon_cano'] = im
    im, d = prop_canvas(80, 16); d.polygon([(0, 8), (10, 2), (78, 5), (78, 11), (10, 14)], fill=(170, 120, 60), outline=(70, 40, 20)); d.rectangle([0, 5, 14, 11], fill=(60, 40, 30)); s['weapon_taco'] = im
    im, d = prop_canvas(34, 14); d.rounded_rectangle([0, 3, 22, 11], 3, fill=(90, 150, 90), outline=(10, 12, 24)); d.rectangle([22, 5, 33, 9], fill=(120, 170, 120)); s['weapon_garrafa'] = im
    im, d = prop_canvas(40, 16); d.rounded_rectangle([0, 2, 38, 14], 3, fill=(255, 63, 164), outline=(60, 10, 40)); d.text((6, 0), 'PLACA', fill=(255, 255, 255), font=font(9, 1)); s['weapon_placa'] = im
    # 1UP token and special can
    im, d = prop_canvas(30, 30); d.ellipse([2, 2, 28, 28], fill=(60, 220, 120), outline=(10, 60, 30), width=2); d.text((5, 8), '1UP', fill=(10, 60, 30), font=font(10, 1)); s['oneup'] = glow(im, 3, 0.6)
    # go arrow
    im, d = prop_canvas(70, 44); d.polygon([(4, 14), (40, 14), (40, 2), (68, 22), (40, 42), (40, 30), (4, 30)], fill=(255, 216, 74), outline=(120, 70, 10)); s['go_arrow'] = glow(im, 5, 0.9)
    # shadow blob
    im, d = prop_canvas(64, 24); d.ellipse([2, 2, 62, 22], fill=(0, 0, 0, 150)); s['shadow'] = im.filter(ImageFilter.GaussianBlur(2))
    # glass shards
    for i, col in enumerate([(120, 200, 120), (200, 230, 255)]):
        im, d = prop_canvas(12, 12); d.polygon([(0, 4), (8, 0), (12, 8), (4, 12)], fill=col + (220,)); s[f'shard_{i}'] = im
    return s

def build_all():
    for theme, cfg in THEMES.items():
        (STAGES / theme).mkdir(parents=True, exist_ok=True)
        build_sky(theme, cfg); build_far(theme, cfg); build_mid(theme, cfg); build_floor(theme, cfg)
        print('stage art', theme)
    props = W.make_props(); props.update(make_more_props())
    pack(props, W.PROPS, 'props')
    items = W.make_items(); items.update(make_more_items())
    pack(items, W.ITEMS, 'items')

def preview():
    work = W.ROOT / 'art' / 'work'
    rows = []
    for theme in THEMES:
        sky = Image.open(STAGES / theme / 'sky.png').convert('RGBA')
        far = Image.open(STAGES / theme / 'far.png').convert('RGBA'); mid = Image.open(STAGES / theme / 'mid.png').convert('RGBA'); fl = Image.open(STAGES / theme / 'floor.png').convert('RGBA')
        comp = sky.copy(); comp.alpha_composite(far.crop((0, 0, 960, 540))); comp.alpha_composite(mid.crop((200, 0, 1160, 540)))
        for x in range(0, 960, 512): comp.alpha_composite(fl, (x, BASE_Y + 10))
        if (STAGES / theme / 'front.png').exists():
            fr = Image.open(STAGES / theme / 'front.png').convert('RGBA')
            for x in range(0, 960, 512): comp.alpha_composite(fr, (x, 540 - 70))
        rows.append(comp.resize((640, 360)))
    out = Image.new('RGB', (640, 360 * len(rows)), (0, 0, 0))
    for i, r in enumerate(rows): out.paste(r, (0, i * 360))
    out.save(work / 'preview_stages.png')

if __name__ == '__main__':
    build_all(); preview()
