"""Generates painted stage backdrops with the local ComfyUI (SDXL checkpoint):
for each theme a far skyline (with sky), a frontal facade band and a floor band.
Each image is made horizontally seamless by rolling it half a width and
inpainting the seam. Outputs raw PNGs to art/work/ai/<theme>/."""
from __future__ import annotations
import json, sys, time, urllib.request, urllib.parse, uuid
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

HOST = 'http://127.0.0.1:8188'
CKPT = 'RealVisXL_V5.0.safetensors'
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'art' / 'work' / 'ai'
COMFY_IN = Path('/Users/bruno/ComfyUI-Shared/input')
INPAINT_SEAM = False   # the seam is crossfaded in ai_assemble.py instead (ComfyUI is shared and slow)
NEG = 'blurry, watermark, people, person, character, figure, silhouette of a person, text, letters, words, writing, low quality, deformed, daytime, perspective street, vanishing point, diagonal road, 3d render, photo frame, border'

STYLE = 'detailed hand-painted 2D arcade beat em up background art, Streets of Rage 4 style, Capcom concept art, crisp brush strokes, rich color, cinematic lighting'

THEMES = {
  'centro': dict(
    far='wide night skyline of a Brazilian metropolis seen from street level, apartment towers and office buildings with lit windows, deep blue and purple sky with clouds, magenta and cyan neon glow on the horizon, light rain haze, atmospheric perspective, volumetric fog, horizon in the lower third, ' + STYLE,
    near='straight-on elevation of a row of 3 and 4 story Brazilian commercial buildings seen directly from across the street, facades perfectly parallel to the picture plane, orthographic side view, roofline with water tanks and antennas and night sky above, ground floor shops with colorful awnings and glowing blank neon sign boards, lit apartment windows, balconies, wires between lamp posts, rain, magenta and cyan neon reflections, sidewalk kerb at the very bottom, ' + STYLE,
    floor='top-down photograph of dark wet asphalt at night, seamless texture, fine aggregate grain, thin cracks, small puddles with faint magenta and cyan reflections, even lighting, no objects, no lines, 4k photo'),
  'industrial': dict(
    far='wide night skyline of an abandoned industrial district, chimneys with smoke, cranes, gas tanks, warehouses, orange sodium lights and rust haze, dark red brown sky, atmospheric perspective, horizon in the lower third, ' + STYLE,
    near='night time, straight-on flat elevation of a row of abandoned industrial warehouses seen directly from the front, corrugated rusty metal walls, big metal shutter doors with yellow hazard stripes, pipes and catwalks, grimy windows glowing sickly green and amber, roofline with vents and smoke stacks against a dark red night sky, orange sodium lamps, graffiti, facades parallel to the picture plane, orthographic, no perspective, ' + STYLE,
    floor='top-down photograph of old cracked concrete factory floor, oil stains, dust, seamless texture, even warm lighting, no objects, 4k photo'),
  'metro': dict(
    far='dark subway tunnel wall seen from the platform, arched concrete, cables, dim blue fluorescent lights far away, grime, ' + STYLE,
    near='straight-on elevation of a subway station platform wall seen directly from the opposite side, white and blue ceramic tiles, concrete pillars, blank advertising light boxes, blue signage boards without text, fluorescent ceiling lights, vending machine shapes, benches, facades parallel to the picture plane, orthographic side view, ' + STYLE,
    floor='top-down photograph of a subway platform floor, light grey ceramic tiles in a regular grid, slight grime, seamless texture, even lighting, no objects, 4k photo'),
  'entretenimento': dict(
    far='wide night skyline of a nightlife district, tall hotels and towers covered in colorful neon and giant LED billboards without text, searchlights, purple and pink sky, light rain, atmospheric perspective, horizon in the lower third, ' + STYLE,
    near='straight-on elevation of a row of nightclubs bars and karaoke buildings seen directly from across the street, facades parallel to the picture plane, orthographic side view, dense colorful neon tubes, blank glowing marquee signs, LED screens with abstract color patterns, velvet entrances, bouncers absent, string lights, roofline and night sky above, rain reflections, ' + STYLE,
    floor='top-down photograph of wet cobblestone paving at night, faint pink and cyan light reflections, seamless texture, even lighting, no objects, 4k photo'),
  'complexo': dict(
    far='wide night view of a fortified compound, concrete walls with watchtowers, searchlights sweeping, red warning lights, antenna masts, dark storm sky with crimson glow, atmospheric perspective, horizon in the lower third, ' + STYLE,
    near='straight-on elevation of a fortified high-tech bunker wall seen directly from across the yard, dark steel armor panels with rivets, blast doors with yellow hazard stripes, red warning lamps, security cameras, red glowing symbols, cables, roofline with floodlights and dark sky above, facades parallel to the picture plane, orthographic side view, ' + STYLE,
    floor='top-down photograph of dark steel plate floor with rivets and scratches, faint red light reflections, seamless texture, even lighting, no objects, 4k photo'),
}
SIZES = {'far': (1344, 576), 'near': (1536, 640), 'floor': (1024, 320)}

COMFY_DIR = Path('/Users/bruno/ComfyUI-Installs/ComfyUI/ComfyUI')
COMFY_CMD = [str(COMFY_DIR / '.venv/bin/python'), 'main.py', '--listen', '127.0.0.1', '--port', '8188', '--extra-model-paths-config', '/Users/bruno/MinhaIA/external/comfyui/extra_model_paths.yaml', '--output-directory', '/Users/bruno/ComfyUI-Shared/output', '--input-directory', '/Users/bruno/ComfyUI-Shared/input', '--disable-auto-launch', '--dont-print-server', '--preview-method', 'none']

def comfy_up():
    try: urllib.request.urlopen(HOST + '/system_stats', timeout=3); return True
    except Exception: return False

def ensure_comfy():
    """The Mac's ComfyUI is normally managed by another app's supervisor, which stops it when
    that app is idle. If it is down, start our own instance (the supervisor leaves external ones alone)."""
    if comfy_up(): return
    import subprocess
    log = open(ROOT / 'art' / 'work' / 'ai' / 'logs' / 'comfyui.log', 'ab')
    subprocess.Popen(COMFY_CMD, cwd=COMFY_DIR, stdout=log, stderr=log, start_new_session=True)
    for _ in range(60):
        time.sleep(5)
        if comfy_up(): return
    raise RuntimeError('ComfyUI did not come up')

def api(path, data=None):
    req = urllib.request.Request(HOST + path, data=json.dumps(data).encode() if data else None, headers={'Content-Type': 'application/json'})
    return json.load(urllib.request.urlopen(req))

def wait(pid, timeout=1500):
    t0 = time.time()
    while time.time() - t0 < timeout:
        time.sleep(3)
        if not comfy_up(): raise RuntimeError('comfy down')
        h = api('/history/' + pid)
        if pid in h:
            st = h[pid].get('status', {})
            if st.get('status_str') == 'error': raise RuntimeError(json.dumps(st)[:800])
            return h[pid]['outputs']
    raise TimeoutError(pid)

def fetch(img):
    return urllib.request.urlopen(HOST + f"/view?filename={urllib.parse.quote(img['filename'])}&subfolder={img.get('subfolder', '')}&type={img['type']}").read()

def base_graph(prompt, seed, steps=24, cfg=5.5):
    return {
      "1": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": CKPT}},
      "2": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["1", 1]}},
      "3": {"class_type": "CLIPTextEncode", "inputs": {"text": NEG, "clip": ["1", 1]}},
      "5": {"class_type": "KSampler", "inputs": {"seed": seed, "steps": steps, "cfg": cfg, "sampler_name": "dpmpp_2m", "scheduler": "karras", "denoise": 1.0, "model": ["1", 0], "positive": ["2", 0], "negative": ["3", 0], "latent_image": ["4", 0]}},
      "6": {"class_type": "VAEDecode", "inputs": {"samples": ["5", 0], "vae": ["1", 2]}},
      "7": {"class_type": "SaveImage", "inputs": {"filename_prefix": "santa_bd", "images": ["6", 0]}},
    }

def txt2img(prompt, w, h, seed, out: Path):
    ensure_comfy()
    g = base_graph(prompt, seed)
    g["4"] = {"class_type": "EmptyLatentImage", "inputs": {"width": w, "height": h, "batch_size": 1}}
    r = api('/prompt', {"prompt": g, "client_id": str(uuid.uuid4())})
    outs = wait(r['prompt_id'])
    out.write_bytes(fetch(outs['7']['images'][0]))

GUIDES = ROOT / 'art' / 'work' / 'ai' / 'guides'

def guided_near(theme, prompt, seed, out: Path, denoise=0.78):
    """Text alone keeps producing perspective shots; the procedural facade wall (flat, frontal,
    buildings parallel to the camera) is used as an img2img guide so the painting stays side-on."""
    ensure_comfy()
    g = Image.open(GUIDES / f'{theme}.png').convert('RGB')
    W, H = SIZES['near']
    crop = g.crop((0, 0, W, 540))
    canvas = Image.new('RGB', (W, H), crop.getpixel((5, 5)))
    canvas.paste(crop, (0, H - 540))
    canvas = canvas.filter(ImageFilter.GaussianBlur(2.0))
    name = f"guide_{uuid.uuid4().hex[:8]}.png"; canvas.save(COMFY_IN / name)
    gr = base_graph(prompt, seed, steps=26, cfg=5.5)
    gr["8"] = {"class_type": "LoadImage", "inputs": {"image": name}}
    gr["4"] = {"class_type": "VAEEncode", "inputs": {"pixels": ["8", 0], "vae": ["1", 2]}}
    gr["5"]["inputs"]["denoise"] = denoise
    r = api('/prompt', {"prompt": gr, "client_id": str(uuid.uuid4())})
    outs = wait(r['prompt_id'])
    out.write_bytes(fetch(outs['7']['images'][0]))

def seamless(src: Path, prompt, seed, out: Path, band=220):
    """Roll half a width, inpaint the centre seam, roll back."""
    im = Image.open(src).convert('RGB')
    w, h = im.size
    rolled = Image.new('RGB', (w, h)); rolled.paste(im.crop((w // 2, 0, w, h)), (0, 0)); rolled.paste(im.crop((0, 0, w // 2, h)), (w // 2, 0))
    rgba = rolled.convert('RGBA')
    alpha = Image.new('L', (w, h), 255); d = ImageDraw.Draw(alpha)
    d.rectangle([w // 2 - band // 2, 0, w // 2 + band // 2, h], fill=0)
    rgba.putalpha(alpha)
    name = f"seam_{uuid.uuid4().hex[:8]}.png"; rgba.save(COMFY_IN / name)
    g = base_graph(prompt, seed, steps=28, cfg=5.0)
    g["8"] = {"class_type": "LoadImage", "inputs": {"image": name}}
    g["4"] = {"class_type": "VAEEncodeForInpaint", "inputs": {"pixels": ["8", 0], "vae": ["1", 2], "mask": ["8", 1], "grow_mask_by": 24}}
    g["9"] = {"class_type": "ImageCompositeMasked", "inputs": {"destination": ["8", 0], "source": ["6", 0], "x": 0, "y": 0, "resize_source": False, "mask": ["8", 1]}}
    g["7"]["inputs"]["images"] = ["9", 0]
    r = api('/prompt', {"prompt": g, "client_id": str(uuid.uuid4())})
    outs = wait(r['prompt_id'])
    fixed = Image.open(__import__('io').BytesIO(fetch(outs['7']['images'][0]))).convert('RGB')
    back = Image.new('RGB', (w, h)); back.paste(fixed.crop((w // 2, 0, w, h)), (0, 0)); back.paste(fixed.crop((0, 0, w // 2, h)), (w // 2, 0))
    back.save(out)

def run(themes, seed=11, kinds=('far', 'near', 'floor')):
    for t in themes:
        d = OUT / t; d.mkdir(parents=True, exist_ok=True)
        cfg = THEMES[t]
        for kind in kinds:
            raw = d / f'{kind}_raw.png'; fin = d / f'{kind}.png'
            if fin.exists(): print('skip', t, kind); continue
            t0 = time.time()
            for attempt in range(3):
                try:
                    if not raw.exists():
                        if kind == 'near' and (GUIDES / f'{t}.png').exists(): guided_near(t, cfg[kind], seed + 3, raw)
                        else: txt2img(cfg[kind], *SIZES[kind], seed + (sum(map(ord, t + kind)) % 1000), raw)
                    break
                except Exception as e:
                    print('retry', t, kind, e, flush=True); time.sleep(10)
            if INPAINT_SEAM: seamless(raw, cfg[kind], seed + 7, fin)
            else: Image.open(raw).save(fin)
            print('done', t, kind, round(time.time() - t0), 's', flush=True)

if __name__ == '__main__':
    args = sys.argv[1:]; kinds = ('far', 'near', 'floor')
    if args and args[0] == '--kinds': kinds = tuple(args[1].split(',')); args = args[2:]
    run(args or list(THEMES), kinds=kinds)
