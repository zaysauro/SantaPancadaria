"""Merges the repainted props (art/work/ai/props/<frame>.png, same size as the
procedural frame) into public/assets/props/props.{png,json}. Frames without a
repaint keep the procedural version. Pass --only name1,name2 to limit."""
from __future__ import annotations
import json, sys
from pathlib import Path
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_world_art import pack

ROOT = Path(__file__).resolve().parents[1]
PAINTED = ROOT / 'art' / 'work' / 'ai' / 'props'
PROPS = ROOT / 'public' / 'assets' / 'props'

def main(only=None):
    atlas = Image.open(PROPS / 'props.png').convert('RGBA')
    data = json.loads((PROPS / 'props.json').read_text())['frames']
    sprites = {}
    n = 0
    for k, v in data.items():
        f = v['frame']; sprites[k] = atlas.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))
        p = PAINTED / f'{k}.png'
        if p.exists() and (not only or k in only):
            sprites[k] = Image.open(p).convert('RGBA'); n += 1
    pack(sprites, PROPS, 'props')
    print('merged', n, 'painted props')

if __name__ == '__main__':
    only = set(sys.argv[2].split(',')) if len(sys.argv) > 2 and sys.argv[1] == '--only' else None
    main(only)
