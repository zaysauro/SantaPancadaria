"""CPS1 4bpp bitplane diagnostic decoder based on MAME cps1_gfx_decode.
Diagnostic palette only; does not patch the game.
"""
import argparse,zipfile,json
from pathlib import Path
from PIL import Image
BANKS=[('cc-5m.3a','cc-7m.5a','cc-1m.4a','cc-3m.6a'),('cc-6m.7a','cc-8m.9a','cc-2m.8a','cc-4m.10a')]
def combine(chips):
 if len(chips)!=4 or len(set(map(len,chips)))!=1:raise ValueError('Invalid chips')
 out=bytearray(len(chips[0])*4)
 for k,c in enumerate(chips):
  for j in range(0,len(c),2):out[(j//2)*8+k*2:(j//2)*8+k*2+2]=c[j:j+2]
 return out
def decode_group(g):
 src=int.from_bytes(g,'little')
 return [sum((1<<k) for k in range(4) if ((0x80808080>>j)&src)&(0xff<<(8*k))) for j in range(8)]
def decode_tile(bank,code):
 start=code*128
 if start<0 or start+128>len(bank):raise ValueError('Out of range')
 raw=bank[start:start+128]
 return [decode_group(raw[y*8:y*8+4])+decode_group(raw[y*8+4:y*8+8]) for y in range(16)]
def render(rom,out,bank_id,start,count):
 from PIL import ImageColor
 with zipfile.ZipFile(rom) as z:bank=combine([z.read(n) for n in BANKS[bank_id]])
 n=min(count,max(0,len(bank)//128-start));cols=16;scale=3
 im=Image.new('RGB',(cols*16*scale,((n+cols-1)//cols)*16*scale),'#202027')
 pal=[ImageColor.getrgb(c) for c in ['#11121a','#3e334b','#3f5778','#4b83a2','#60a5b2','#8ecac1','#c8ded2','#f6e7ca','#432e44','#6d3f60','#a75e76','#d9938c','#e7bd92','#866b65','#b9a49d','#ffffff']]
 for i in range(n):
  rows=decode_tile(bank,start+i)
  for y in range(16):
   for x in range(16):
    xx=(i%cols)*16*scale+x*scale;yy=(i//cols)*16*scale+y*scale
    im.paste(pal[rows[y][x]],(xx,yy,xx+scale,yy+scale))
 Path(out).parent.mkdir(parents=True,exist_ok=True);im.save(out)
 return {'bank':bank_id,'start':start,'count':n,'method':'CPS1 4-plane bit transpose','note':'diagnostic palette, mappings unverified'}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('rom');p.add_argument('output');p.add_argument('--bank',type=int,choices=(0,1),default=0);p.add_argument('--start',type=int,default=0);p.add_argument('--count',type=int,default=512);a=p.parse_args()
 print(json.dumps(render(a.rom,a.output,a.bank,a.start,a.count),indent=2))
