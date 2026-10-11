"""Lossless CPS-1 graphics ROM word interleaver and diagnostic 16x16 tile viewer.
This does not patch ROMs or establish game palette/sprite animation addresses.
"""
import argparse,hashlib,json,zipfile
from pathlib import Path
BANKS=[('cc-5m.3a','cc-7m.5a','cc-1m.4a','cc-3m.6a'),('cc-6m.7a','cc-8m.9a','cc-2m.8a','cc-4m.10a')]
def interleave(chips):
 if len(chips)!=4 or len({len(x) for x in chips})!=1 or len(chips[0])%2:raise ValueError('Expected 4 equal-size even-length chips')
 out=bytearray(len(chips[0])*4)
 for i,c in enumerate(chips):
  for j in range(0,len(c),2):out[(j//2)*8+i*2:(j//2)*8+i*2+2]=c[j:j+2]
 return bytes(out)
def deinterleave(data):
 if len(data)%8:raise ValueError('Bank must be multiple of 8 bytes')
 return tuple(b''.join(data[j+i*2:j+i*2+2] for j in range(0,len(data),8)) for i in range(4))
def main():
 p=argparse.ArgumentParser();p.add_argument('rom_zip');p.add_argument('out_dir');p.add_argument('--tiles',type=int,default=128);p.add_argument('--offset',type=int,default=0);a=p.parse_args()
 from PIL import Image
 out=Path(a.out_dir);out.mkdir(parents=True,exist_ok=True)
 report={'banks':[],'warning':'Diagnostic 16x16 nibble interpretation; palette and animation mapping unverified'}
 colors=['#12131a','#333949','#4b556d','#68748c','#8493ab','#acbdd0','#c8d7e2','#e6f2f8','#333c6a','#4457a3','#5574c3','#7899e1','#c87c84','#e3a39b','#f2c3b1','#fff4dc']
 rgb=[tuple(bytes.fromhex(c[1:])) for c in colors]
 with zipfile.ZipFile(a.rom_zip) as z:
  for k,names in enumerate(BANKS):
   chips=[z.read(n) for n in names];data=interleave(chips)
   if deinterleave(data)!=tuple(chips):raise AssertionError('roundtrip mismatch')
   report['banks'].append({'bank':k,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'roundtrip':'PASS'})
   n=max(0,min(a.tiles,(len(data)-a.offset)//128));canvas=Image.new('RGB',(1024,((n+15)//16)*64))
   for t in range(n):
    block=data[a.offset+t*128:a.offset+(t+1)*128];tile=Image.new('RGB',(16,16))
    for y in range(16):
     for x in range(16):
      b=block[y*8+x//2];tile.putpixel((x,y),rgb[b>>4 if x%2==0 else b&15])
    canvas.paste(tile.resize((64,64),Image.Resampling.NEAREST),((t%16)*64,(t//16)*64))
   canvas.save(out/f'bank{k}_diagnostic_16x16.png')
 (out/'verification.json').write_text(json.dumps(report,indent=2))
 print(json.dumps(report,indent=2))
if __name__=='__main__':main()
