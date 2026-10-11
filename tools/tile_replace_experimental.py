"""Experimental 16x16 diagnostic tile replacement, NOT a playable sprite patch.
Requires Pillow and tools/cps1_rom_writer.py from the technical toolkit.
No original ROM bytes are published.
"""
import argparse,zipfile,json,hashlib
from pathlib import Path
from PIL import Image
from cps1_rom_writer import BANKS,combine,split,ips,apply_ips

def run(rom,png,out,bank,tile):
 im=Image.open(png).convert('RGBA')
 if im.size!=(16,16) or not im.getchannel('A').getbbox():raise ValueError('Need nonempty 16x16 PNG')
 opaque=Image.new('RGB',im.size);opaque.paste(im,mask=im.getchannel('A'))
 q=opaque.quantize(colors=15,dither=Image.Dither.NONE)
 pixels=[(v+1 if a>=128 else 0) for v,a in zip(q.getdata(),im.getchannel('A').getdata())]
 tiledata=bytes((pixels[i]<<4)|pixels[i+1] for i in range(0,256,2))
 with zipfile.ZipFile(rom) as z:chips=[z.read(n) for n in BANKS[bank]]
 data=combine(chips);start=tile*128
 if start<0 or start+128>len(data):raise ValueError('Tile index outside bank')
 changed=bytearray(data);changed[start:start+128]=tiledata
 newchips=split(changed)
 assert combine(newchips)==bytes(changed)
 out=Path(out);out.mkdir(parents=True,exist_ok=True)
 manifest={'status':'NON-PLAYABLE EXPERIMENT','bank':bank,'tile':tile,'changed_bytes':sum(x!=y for x,y in zip(data,changed)),'warning':'Tile index is not linked to a verified character frame; hardware pixel order unconfirmed','patches':[]}
 for name,old,new in zip(BANKS[bank],chips,newchips):
  delta=ips(old,new)
  assert apply_ips(old,delta)==new
  (out/(name+'.ips')).write_bytes(delta)
  manifest['patches'].append({'name':name,'original_sha256':hashlib.sha256(old).hexdigest()})
 (out/'manifest.json').write_text(json.dumps(manifest,indent=2))
 print(json.dumps(manifest,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('rom');p.add_argument('png');p.add_argument('output');p.add_argument('--bank',type=int,default=0,choices=(0,1));p.add_argument('--tile',type=int,default=64);a=p.parse_args();run(a.rom,a.png,a.output,a.bank,a.tile)
