"""True-perspective city renderer for parallax backdrops.

Buildings are 3D boxes placed on a ground plane behind the street; a pinhole
camera projects them, faces are shaded by their normal, windows are drawn in
perspective on each face, and distance fog blends towards the sky colour.
Separate depth bands are rendered to separate PNG layers so the game can scroll
them at different speeds (real parallax from a consistent 3D scene).
"""
from __future__ import annotations
import math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 1920, 540           # layer size (tileable horizontally by wrapping x)
HORIZON = 262              # screen y of the vanishing horizon (eye level)
FOCAL = 520                # focal length in px
CAM_H = 9.0                # camera height above the street plane (metres)
STREET_Z = 60.0            # depth of the back edge of the floor: base projects to y = HORIZON + CAM_H*FOCAL/STREET_Z = 340

class Cam:
    def __init__(self, fx=FOCAL, cy=HORIZON):
        self.f = fx; self.cy = cy
    def proj(self, x, y, z):
        """world: x right, y up (0 = street level), z forward (depth). returns screen px."""
        s = self.f / z
        return (W / 2 + x * s, self.cy - (y - CAM_H) * s)

def shade(rgb, k):
    return tuple(int(max(0, min(255, c * k))) for c in rgb)

def fog(rgb, t, fog_rgb):
    return tuple(int(rgb[i] * (1 - t) + fog_rgb[i] * t) for i in range(3))

def poly_quad(d, pts, fill, outline=None):
    d.polygon([(int(p[0]), int(p[1])) for p in pts], fill=fill, outline=outline)

class Scene:
    def __init__(self, seed, palette):
        self.rng = random.Random(seed)
        self.pal = palette
        self.cam = Cam()

    def building(self, img, d, x0, x1, z0, z1, h, color, win_color, fog_t, windows=True, roof_props=True, sign=None):
        """Box from (x0..x1) wide, depth z0 (front face) to z1 (back), height h. Front face at z0 faces camera."""
        c = self.cam
        front = color
        side = shade(color, 0.72)
        top = shade(color, 1.15)
        # front face
        fl = c.proj(x0, 0, z0); fr = c.proj(x1, 0, z0); tl = c.proj(x0, h, z0); tr = c.proj(x1, h, z0)
        # side face visible when the building is off-centre (perspective shows the inner side)
        if x1 < 0:   # building left of centre → right side visible
            sb0 = c.proj(x1, 0, z0); sb1 = c.proj(x1, 0, z1); st1 = c.proj(x1, h, z1); st0 = c.proj(x1, h, z0)
            poly_quad(d, [sb0, sb1, st1, st0], fog(side, fog_t, self.pal['fog']))
            self.windows_side(d, x1, z0, z1, h, win_color, fog_t)
        elif x0 > 0:
            sb0 = c.proj(x0, 0, z0); sb1 = c.proj(x0, 0, z1); st1 = c.proj(x0, h, z1); st0 = c.proj(x0, h, z0)
            poly_quad(d, [sb0, sb1, st1, st0], fog(side, fog_t, self.pal['fog']))
            self.windows_side(d, x0, z0, z1, h, win_color, fog_t)
        # roof (visible when the top is below eye level)
        if h < CAM_H:
            rt0 = c.proj(x0, h, z1); rt1 = c.proj(x1, h, z1)
            poly_quad(d, [tl, tr, rt1, rt0], fog(top, fog_t, self.pal['fog']))
        poly_quad(d, [fl, fr, tr, tl], fog(front, fog_t, self.pal['fog']), fog(shade(color, 0.5), fog_t, self.pal['fog']))
        # subtle vertical gradient: darker near the street (ambient occlusion), lighter up top
        if fog_t < 0.5:
            steps = 6
            for i in range(steps):
                ya = h * i / steps; yb = h * (i + 1) / steps
                a = c.proj(x0, ya, z0); b = c.proj(x1, yb, z0)
                k = 0.72 + 0.28 * (i / (steps - 1))
                poly_quad(d, [c.proj(x0, ya, z0), c.proj(x1, ya, z0), c.proj(x1, yb, z0), c.proj(x0, yb, z0)], fog(shade(front, k), fog_t, self.pal['fog']))
                void = (a, b)
        if windows: self.windows_front(d, x0, x1, z0, h, win_color, fog_t)
        # floor ledges every 3 units give the facade structure
        if fog_t < 0.45:
            y = 3.0
            while y < h - 1:
                a = c.proj(x0, y, z0); b = c.proj(x1, y + 0.18, z0)
                d.rectangle([a[0], b[1], b[0], a[1]], fill=fog(shade(color, 0.55), fog_t, self.pal['fog']))
                y += 3.0
        # parapet
        pa = c.proj(x0, h, z0); pb = c.proj(x1, h + 0.5, z0)
        d.rectangle([pa[0], pb[1], pb[0], pa[1]], fill=fog(shade(color, 1.25), fog_t, self.pal['fog']))
        if sign:
            self.neon_sign(d, img, x0, x1, z0, h, sign, fog_t)
        if self.pal.get('storefront') and fog_t < 0.2:
            self.storefront(d, img, x0, x1, z0, fog_t)
        if roof_props and self.rng.random() < 0.5:
            # water tank / antenna in perspective
            ax = (x0 + x1) / 2 + self.rng.uniform(-0.3, 0.3) * (x1 - x0)
            p0 = c.proj(ax, h, z0 + (z1 - z0) * 0.4); p1 = c.proj(ax, h + self.rng.uniform(2, 5), z0 + (z1 - z0) * 0.4)
            d.line([p0, p1], fill=fog(shade(color, 0.6), fog_t, self.pal['fog']), width=max(1, int(3 * FOCAL / z0 / 60)))
            if self.rng.random() < 0.5: d.ellipse([p1[0] - 2, p1[1] - 2, p1[0] + 2, p1[1] + 2], fill=fog((255, 70, 80), fog_t * 0.6, self.pal['fog']))

    def storefront(self, d, img, x0, x1, z, fog_t):
        c = self.cam
        # ground floor: dark glass band + awning + door, in perspective
        a = c.proj(x0 + 0.3, 0.2, z); b = c.proj(x1 - 0.3, 2.6, z)
        d.rectangle([a[0], b[1], b[0], a[1]], fill=fog((40, 90, 140), fog_t, self.pal['fog']))
        d.rectangle([a[0], b[1], b[0], b[1] + 3], fill=fog((120, 190, 230), fog_t, self.pal['fog']))
        ac = self.rng.choice([(200, 40, 70), (40, 140, 200), (220, 180, 40), (120, 60, 180), (240, 90, 160)])
        aw0 = c.proj(x0 + 0.1, 2.6, z); aw1 = c.proj(x1 - 0.1, 3.3, z)
        n = max(2, int((aw1[0] - aw0[0]) / 12))
        for i in range(n):
            xa = aw0[0] + (aw1[0] - aw0[0]) * i / n; xb = aw0[0] + (aw1[0] - aw0[0]) * (i + 1) / n
            d.rectangle([xa, aw1[1], xb, aw0[1]], fill=fog(ac if i % 2 else shade(ac, 0.6), fog_t, self.pal['fog']))
        dm = (x0 + x1) / 2
        da = c.proj(dm - 0.6, 0.1, z); db = c.proj(dm + 0.6, 2.3, z)
        d.rectangle([da[0], db[1], db[0], da[1]], fill=fog((26, 22, 44), fog_t, self.pal['fog']))
        # warm light pool spilling from the door
        g = Image.new('RGBA', img.size, (0, 0, 0, 0)); gd = ImageDraw.Draw(g)
        gd.ellipse([da[0] - 18, da[1] - 10, db[0] + 18, da[1] + 8], fill=(255, 220, 160, 70))
        img.alpha_composite(g.filter(ImageFilter.GaussianBlur(6)))

    def neon_sign(self, d, img, x0, x1, z, h, text, fog_t):
        from build_world_art import neon_text  # noqa
        c = self.cam
        col = self.rng.choice([(255, 63, 164), (46, 230, 255), (255, 216, 74), (255, 70, 90), (120, 255, 150)])
        y = min(h - 1.5, 4.2)
        a = c.proj(x0 + 0.5, y, z); b = c.proj(x1 - 0.5, y + 1.6, z)
        wpx = int(b[0] - a[0]); hpx = int(a[1] - b[1])
        if wpx < 24 or hpx < 8: return
        t = neon_text(text, max(10, int(hpx * 0.9)), col, 6)
        if t.width > wpx: t = t.resize((wpx, max(1, int(t.height * wpx / t.width))))
        d.rectangle([a[0] - 2, b[1] - 2, a[0] + t.width + 2, b[1] + t.height + 2], fill=(12, 14, 30), outline=col, width=2)
        img.alpha_composite(t, (int(a[0]), int(b[1])))

    def windows_front(self, d, x0, x1, z, h, win_color, fog_t):
        c = self.cam
        style = self.rng.choice(['grid', 'wide', 'strip'])
        pitch = {'grid': 2.2, 'wide': 3.4, 'strip': 1.3}[style]
        ww = {'grid': 1.1, 'wide': 2.2, 'strip': 0.9}[style]
        cols = max(1, int((x1 - x0) / pitch)); rows = max(1, int(h / 3.0))
        start = 3.2 if self.pal.get('storefront') and fog_t < 0.2 else 1.2
        for r in range(rows):
            y0 = start + r * 3.0; y1 = y0 + (1.5 if style != 'strip' else 1.2)
            if y1 > h - 0.6: break
            floor_dark = self.rng.random() < 0.18
            for k in range(cols):
                wx0 = x0 + 0.6 + k * pitch; wx1 = wx0 + ww
                if wx1 > x1 - 0.4: break
                lit = not floor_dark and self.rng.random() < self.pal['lit']
                if lit:
                    col = self.rng.choice(win_color)
                    if self.rng.random() < 0.35: col = shade(col, 0.6)   # dim / curtains
                else:
                    col = shade(self.pal['dark_win'], self.rng.uniform(0.8, 1.4))
                a = c.proj(wx0, y0, z); b = c.proj(wx1, y1, z)
                if b[0] - a[0] < 1.2: continue
                d.rectangle([a[0], b[1], b[0], a[1]], fill=fog(col, fog_t, self.pal['fog']))
                if lit and b[0] - a[0] > 6:  # window frame / mullion
                    mx = (a[0] + b[0]) / 2
                    d.line([mx, b[1], mx, a[1]], fill=fog(shade(col, 0.5), fog_t, self.pal['fog']), width=1)

    def windows_side(self, d, x, z0, z1, h, win_color, fog_t):
        c = self.cam
        rows = max(1, int(h / 3.0)); depth = z1 - z0; cols = max(1, int(depth / 2.4))
        for r in range(rows):
            y0 = 1.2 + r * 3.0; y1 = y0 + 1.6
            if y1 > h - 0.4: break
            for k in range(cols):
                zz0 = z0 + 0.5 + k * 2.4; zz1 = zz0 + 1.2
                if zz1 > z1 - 0.3: break
                lit = self.rng.random() < self.pal['lit'] * 0.8
                col = self.rng.choice(win_color) if lit else self.pal['dark_win']
                p = [c.proj(x, y0, zz0), c.proj(x, y0, zz1), c.proj(x, y1, zz1), c.proj(x, y1, zz0)]
                if abs(p[1][0] - p[0][0]) < 1: continue
                poly_quad(d, p, fog(shade(col, 0.8), fog_t, self.pal['fog']))

    def render_band(self, z_near, z_far, count, h_range, w_range, fog_lo, fog_hi, seed_offset=0, x_span=None):
        """Renders buildings whose front faces lie in [z_near, z_far] into a transparent layer, back to front."""
        img = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
        rng = random.Random(seed_offset + 11)
        span = x_span or (self.cam_x_extent(z_near) * 1.1)
        items = []
        # place buildings along x in a row at random depth within the band, avoiding big overlaps
        x = -span
        while x < span:
            w = rng.uniform(*w_range); h = rng.uniform(*h_range)
            z = rng.uniform(z_near, z_far)
            items.append((x, x + w, z, z + w * rng.uniform(0.6, 1.4), h))
            x += w + rng.uniform(0.2, 1.6)
        items.sort(key=lambda it: -it[2])   # far first
        for (x0, x1, z0, z1, h) in items:
            t = fog_lo + (fog_hi - fog_lo) * (z0 - z_near) / max(1e-6, z_far - z_near)
            color = rng.choice(self.pal['bodies'])
            sign = rng.choice(self.pal['signs']) if self.pal.get('signs') and t < 0.2 and rng.random() < 0.7 else None
            self.building(img, d, x0, x1, z0, z1, h, color, self.pal['wins'], t, sign=sign)
        return img

    def cam_x_extent(self, z):
        return (W / 2) * z / self.cam.f

PALETTES = {
    'centro': dict(fog=(70, 40, 110), bodies=[(40, 38, 78), (52, 42, 70), (34, 46, 84), (60, 36, 66), (46, 50, 90), (70, 56, 60)], wins=[(255, 214, 120), (255, 196, 90), (255, 230, 170), (140, 220, 255), (255, 170, 210)], dark_win=(14, 16, 36), lit=0.42, storefront=True,
                   signs=['BAR DO ZÉ', 'LANCHES', '24H', 'FARMÁCIA', 'HOTEL NEON', 'PASTEL', 'AÇAÍ', 'PIZZA', 'ARCADE', 'LAN HOUSE', 'BARBEARIA', 'CAFÉ'],
                   sky=[(0, (5, 8, 26)), (0.5, (22, 20, 70)), (0.85, (90, 30, 110)), (1, (130, 50, 120))]),
    'industrial': dict(fog=(110, 60, 40), bodies=[(60, 52, 50), (70, 58, 48), (52, 50, 58)], wins=[(255, 200, 120), (200, 170, 90), (120, 140, 110)], dark_win=(20, 18, 18), lit=0.25,
                   sky=[(0, (10, 8, 14)), (0.5, (40, 22, 24)), (0.85, (110, 50, 30)), (1, (150, 80, 40))]),
    'entretenimento': dict(fog=(160, 50, 140), bodies=[(70, 30, 90), (90, 30, 70), (50, 30, 100), (80, 40, 110)], wins=[(255, 63, 164), (46, 230, 255), (255, 216, 74), (255, 255, 255)], dark_win=(20, 10, 30), lit=0.6, storefront=True,
                   signs=['CLUBE NEON', 'KARAOKÊ', 'BAR DA LUA', 'SUSHI', 'LIVE', 'DISCO', 'OPEN BAR', 'SHOW', 'DANÇA'],
                   sky=[(0, (14, 6, 36)), (0.5, (60, 16, 90)), (0.85, (150, 40, 120)), (1, (200, 80, 140))]),
    'complexo': dict(fog=(70, 20, 40), bodies=[(40, 44, 58), (48, 50, 60), (36, 40, 52)], wins=[(255, 80, 80), (255, 60, 60), (200, 200, 220)], dark_win=(16, 18, 26), lit=0.2,
                   sky=[(0, (4, 4, 10)), (0.6, (20, 10, 30)), (1, (70, 20, 40))]),
}

def vgrad(w, h, stops):
    arr = np.zeros((h, w, 3), np.float32)
    ys = np.linspace(0, 1, h)
    for i in range(len(stops) - 1):
        (t0, c0), (t1, c1) = stops[i], stops[i + 1]
        m = (ys >= t0) & (ys <= t1)
        k = ((ys[m] - t0) / max(1e-6, t1 - t0))[:, None]
        arr[m] = (np.array(c0) * (1 - k) + np.array(c1) * k)[:, None, :]
    return Image.fromarray(arr.astype(np.uint8), 'RGB').convert('RGBA')

def glow_layer(base: Image.Image, strength=0.35, radius=18):
    """Bloom from bright pixels (neon/windows)."""
    arr = np.array(base.convert('RGB')).astype(np.float32)
    lum = arr.mean(2)
    mask = np.clip((lum - 120) / 100, 0, 1)[..., None]
    bright = Image.fromarray((arr * mask).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius))
    out = np.clip(arr + np.array(bright).astype(np.float32) * strength, 0, 255).astype(np.uint8)
    o = Image.fromarray(out).convert('RGBA'); o.putalpha(base.getchannel('A')); return o

def build(theme, outdir: Path, seed=3):
    pal = PALETTES[theme]
    sc = Scene(seed, pal)
    outdir.mkdir(parents=True, exist_ok=True)
    # sky with stars and horizon glow
    sky = vgrad(W, H, pal['sky']); d = ImageDraw.Draw(sky)
    rng = random.Random(seed)
    for _ in range(220):
        x, y = rng.randrange(W), rng.randrange(int(HORIZON * 0.9)); b = rng.choice([120, 170, 230]); d.point((x, y), fill=(b, b, min(255, b + 20), 255))
    hz = Image.new('RGBA', (W, H), (0, 0, 0, 0)); hd = ImageDraw.Draw(hz)
    hd.ellipse([-200, HORIZON - 60, W + 200, HORIZON + 160], fill=pal['fog'] + (120,))
    sky.alpha_composite(hz.filter(ImageFilter.GaussianBlur(50)))
    sky.save(outdir / 'sky.png')
    # far band: very distant towers, heavy fog
    far = sc.render_band(z_near=600, z_far=1600, count=0, h_range=(60, 260), w_range=(20, 50), fog_lo=0.55, fog_hi=0.9, seed_offset=1)
    far = glow_layer(far, 0.25, 14)
    far.save(outdir / 'far.png')
    # mid band: blocks of buildings behind the street with visible side faces
    mid = sc.render_band(z_near=160, z_far=420, count=0, h_range=(24, 90), w_range=(14, 34), fog_lo=0.25, fog_hi=0.55, seed_offset=2)
    mid = glow_layer(mid, 0.35, 16)
    mid.save(outdir / 'mid.png')
    # near band: the block right behind the sidewalk (front faces near z=STREET_Z..70), lower fog
    near = sc.render_band(z_near=STREET_Z + 0.5, z_far=STREET_Z + 14, count=0, h_range=(12, 30), w_range=(9, 18), fog_lo=0.0, fog_hi=0.08, seed_offset=3)
    near = glow_layer(near, 0.4, 18)
    near.save(outdir / 'near.png')
    return sky, far, mid, near

def preview(theme, outdir: Path, work: Path):
    sky, far, mid, near = build(theme, outdir)
    comp = sky.copy()
    pal = PALETTES[theme]
    def haze(alpha, y0):
        hz = Image.new('RGBA', (W, H), (0, 0, 0, 0)); hd = ImageDraw.Draw(hz)
        for i in range(60):
            a = int(alpha * (i / 60))
            hd.rectangle([0, y0 - 60 + i, W, y0 - 60 + i + 1], fill=pal['fog'] + (a,))
        hd.rectangle([0, y0, W, H], fill=pal['fog'] + (alpha,))
        return hz
    comp.alpha_composite(far); comp.alpha_composite(haze(90, HORIZON + 10)); comp.alpha_composite(mid); comp.alpha_composite(haze(50, 330)); comp.alpha_composite(near)
    comp.convert('RGB').crop((300, 0, 1260, 540)).save(work / f'city3d_{theme}.png')
    return comp

if __name__ == '__main__':
    import sys
    root = Path(__file__).resolve().parents[1]
    themes = sys.argv[1:] or ['centro']
    for t in themes:
        preview(t, root / 'art' / 'work' / 'city3d' / t, root / 'art' / 'work')
        print('rendered', t)
