"""Diagnostic CPS-1 4bpp tile atlas; requires Pillow. Never writes to the ROM."""
import argparse,zipfile
from PIL import Image
CHIPS=[["cc-5m.3a","cc-7m.5a","cc-1m.4a","cc-3m.6a"],["cc-6m.7a","cc-8m.9a","cc-2m.8a","cc-4m.10a"]]
def render(rom,out,bank,start,count):
 with zipfile.ZipFile(rom) as z: chips=[z.read(n) for n in CHIPS[bank]]
 data=bytearray()
 for j in range(0,len(chips[0]),2):
  for chip in chips:data.extend(chip[j:j+2])
 palette=[(v,v,v) for v in range(0,256,16)]
 atlas=Image.new("RGB",(512,((count+31)//32)*16),(0,0,0))
 for i in range(count):
  off=(start+i)*32
  if off+32>len(data):break
  tile=Image.new("RGB",(8,8))
  for y in range(8):
   for x in range(8):
    b=data[off+y*4+x//2]
    tile.putpixel((x,y),palette[(b>>4) if x%2==0 else b&15])
  atlas.paste(tile.resize((16,16),Image.Resampling.NEAREST),((i%32)*16,(i//32)*16))
 atlas.save(out)
if __name__=="__main__":
 p=argparse.ArgumentParser()
 p.add_argument("rom");p.add_argument("output")
 p.add_argument("--bank",type=int,choices=(0,1),default=0)
 p.add_argument("--start",type=int,default=0)
 p.add_argument("--count",type=int,default=2048)
 a=p.parse_args();render(a.rom,a.output,a.bank,a.start,a.count)
