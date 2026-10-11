"""Validate candidate sprite crops before conversion to CPS-1 tiles.

This does not patch the ROM. Transparent PNGs with no visible pixels are rejected.
"""
from pathlib import Path
from PIL import Image
import sys,json
root=Path(sys.argv[1] if len(sys.argv)>1 else "sprites")
rows=[]
for f in sorted(root.glob("*.png")):
    im=Image.open(f).convert("RGBA")
    bbox=im.getchannel("A").getbbox()
    rows.append({"file":f.name,"size":list(im.size),"bbox":list(bbox) if bbox else None,"usable":bool(bbox)})
print(json.dumps(rows,ensure_ascii=False,indent=2))
if not rows or not all(r["usable"] for r in rows):
    sys.exit("FAIL: blank sprite crop(s); do not generate ROM patch.")
