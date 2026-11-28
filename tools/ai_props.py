"""Repaints the game's procedural props in the painted style with img2img:
each atlas frame is placed on a canvas, run through the SDXL checkpoint at
moderate denoise (shape preserved, shading/texture added) and cut back out
with the ORIGINAL alpha mask, so no chroma-keying is needed.
Output: art/work/ai/props/<frame>.png, then ai_props_atlas.py merges them."""
from __future__ import annotations
import json, sys, time, uuid, io
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).resolve().parent))
import ai_backdrops as B

ROOT = Path(__file__).resolve().parents[1]
PROPS = ROOT / 'public' / 'assets' / 'props'
OUT = ROOT / 'art' / 'work' / 'ai' / 'props'
STYLE = 'hand-painted 2D arcade beat em up game prop, Streets of Rage 4 style, rich painterly shading, worn surfaces, night lighting with subtle neon rim light, crisp silhouette, flat dark grey background'
DESC = {
  'lamp_post': 'a tall street lamp post with a warm lamp', 'trash_can': 'a green metal trash can', 'dumpster': 'a large green metal dumpster', 'car_a': 'a parked red hatchback car, side view', 'car_b': 'a parked blue hatchback car, side view',
  'barrel': 'a blue steel barrel with a hazard label', 'crate': 'a wooden crate', 'crate_big': 'a large wooden crate', 'hydrant': 'a red fire hydrant', 'cone': 'an orange traffic cone', 'fence': 'a chain-link fence panel', 'bus_stop': 'a glass bus stop shelter',
  'phone_booth': 'a blue phone booth', 'arrow_sign': 'a yellow arrow sign', 'puddle': 'a puddle of water', 'flag_off': 'a grey flag on a pole', 'flag_on': 'a cyan flag on a pole', 'gate': 'a red neon barrier post',
  'container_a': 'a red shipping container, side view', 'container_b': 'a blue shipping container, side view', 'pipes': 'a stack of rusty metal pipes', 'forklift': 'a yellow forklift, side view', 'machine': 'an industrial generator machine with indicator lights', 'drum': 'a red oil drum with a warning label',
  'vending': 'a red soda vending machine', 'bench': 'a wooden station bench', 'pillar': 'a concrete station pillar', 'turnstile': 'a metal subway turnstile', 'sign_exit': 'a blue hanging subway sign board', 'table': 'a round bar table with drinks', 'chair': 'a bar chair', 'moto': 'a red sport motorcycle, side view',
  'speaker': 'a stack of two black loudspeakers', 'planter': 'a planter with a neon-lit plant', 'camera': 'a security camera', 'barrier': 'a yellow and black striped road barrier', 'server': 'a server rack with blinking lights', 'banner': 'a red banner with a golden triangle symbol on a pole', 'lamp_round': 'a pink round street lamp', 'train': 'a blue subway train car, side view',
  'steam': 'a puff of white steam', 'crate_big': 'a large wooden crate', 'trash_bag': 'a black trash bag', 'newsbox': 'a blue newspaper vending box', 'graffiti_a': 'neon graffiti lettering', 'graffiti_b': 'neon graffiti lettering', 'graffiti_c': 'neon graffiti lettering',
}
SKIP = {'puddle', 'steam', 'graffiti_a', 'graffiti_b', 'graffiti_c', 'debris_0', 'debris_1', 'debris_2', 'debris_3', 'flag_off', 'flag_on', 'gate', 'arrow_sign'}

def img2img(canvas: Image.Image, prompt: str, seed: int, denoise=0.55, steps=16, cfg=5.0) -> Image.Image:
    B.ensure_comfy()
    name = f"prop_{uuid.uuid4().hex[:8]}.png"; canvas.convert('RGB').save(B.COMFY_IN / name)
    g = B.base_graph(prompt, seed, steps=steps, cfg=cfg)
    g['3']['inputs']['text'] = 'blurry, text, letters, watermark, people, person, extra objects, duplicate, cropped, frame, border'
    g['8'] = {"class_type": "LoadImage", "inputs": {"image": name}}
    g['4'] = {"class_type": "VAEEncode", "inputs": {"pixels": ["8", 0], "vae": ["1", 2]}}
    g['5']['inputs']['denoise'] = denoise
    r = B.api('/prompt', {"prompt": g, "client_id": str(uuid.uuid4())})
    outs = B.wait(r['prompt_id'])
    return Image.open(io.BytesIO(B.fetch(outs['7']['images'][0]))).convert('RGB')

def repaint(name: str, sprite: Image.Image, seed=5):
    OUT.mkdir(parents=True, exist_ok=True)
    out = OUT / f'{name}.png'
    if out.exists(): return
    # canvas: sprite scaled up (≥3x, max 640 on the long side) centred on dark grey
    w, h = sprite.size; scale = min(440 / max(w, h), 3.0); scale = max(scale, 1.0)
    big = sprite.resize((int(w * scale), int(h * scale)), Image.LANCZOS)
    S = 512
    canvas = Image.new('RGBA', (S, S), (70, 70, 74, 255)); ox, oy = (S - big.width) // 2, (S - big.height) // 2
    canvas.alpha_composite(big, (ox, oy))
    prompt = DESC.get(name, name.replace('_', ' ')) + ', ' + STYLE
    t0 = time.time()
    painted = img2img(canvas, prompt, seed + sum(map(ord, name)))
    # cut with the original alpha (dilated 2px, feathered) and put back at the original size
    a = np.array(big.getchannel('A')) > 10
    a = ndi.binary_dilation(a, iterations=2)
    alpha = ndi.gaussian_filter(a.astype(np.float32), 1.0)
    crop = np.array(painted.crop((ox, oy, ox + big.width, oy + big.height)))
    rgba = np.dstack([crop, (np.clip(alpha, 0, 1) * 255).astype(np.uint8)])
    res = Image.fromarray(rgba, 'RGBA').resize((w, h), Image.LANCZOS)
    res.save(out)
    print('painted', name, round(time.time() - t0), 's', flush=True)

def main(names=None):
    atlas = Image.open(PROPS / 'props.png').convert('RGBA')
    data = json.loads((PROPS / 'props.json').read_text())['frames']
    for k, v in data.items():
        if k in SKIP or (names and k not in names): continue
        f = v['frame']; sp = atlas.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))
        try: repaint(k, sp)
        except Exception as e: print('fail', k, e, flush=True)

if __name__ == '__main__':
    main(sys.argv[1:] or None)
