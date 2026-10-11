"""Extract seven provisional character frames from the USER-APPROVED reference.

Run locally:
  pip install pillow opencv-python numpy
  python tools/extract_approved_sprites.py approved.jpeg

Writes public/assets/bruno_sheet.png and miyuki_sheet.png.
This is an AUTOMATED FIRST PASS: manual silhouette cleanup is still required.
"""
from pathlib import Path
import sys
import cv2
import numpy as np
from PIL import Image
BOXES={
 'bruno':[(26,475,91,607),(109,476,188,606),(210,474,290,608),(304,467,387,605),(407,481,486,607),(510,485,610,607),(628,478,742,608)],
 'miyuki':[(792,487,863,606),(891,486,972,606),(997,486,1074,606),(1094,482,1170,605),(1199,490,1278,607),(1299,481,1391,606),(1408,475,1520,607)]
}
def main(path):
 src=Image.open(path).convert('RGB')
 if src.size!=(1536,1024):raise ValueError('Expected approved 1536x1024 character reference')
 arr=np.array(src);out=Path('public/assets');out.mkdir(parents=True,exist_ok=True)
 for who,boxes in BOXES.items():
  sheet=Image.new('RGBA',(448,72))
  for i,(x1,y1,x2,y2) in enumerate(boxes):
   rgb=arr[y1:y2,x1:x2];h,w=rgb.shape[:2]
   mask=np.full((h,w),cv2.GC_PR_FGD,np.uint8)
   mask[:2,:]=mask[-2:,:]=cv2.GC_BGD
   mask[:,:2]=mask[:,-2:]=cv2.GC_BGD
   r,g,b=rgb[:,:,0].astype(int),rgb[:,:,1].astype(int),rgb[:,:,2].astype(int)
   mask[(b>r*1.2)&(b>g*1.08)]=cv2.GC_PR_BGD
   mask[(r>g*1.2)&(r>b*1.15)&(r>75)]=cv2.GC_FGD
   bg=np.zeros((1,65),np.float64);fg=np.zeros((1,65),np.float64)
   cv2.grabCut(cv2.cvtColor(rgb,cv2.COLOR_RGB2BGR),mask,None,bg,fg,5,cv2.GC_INIT_WITH_MASK)
   alpha=np.where((mask==2)|(mask==0),0,255).astype('uint8')
   n,labels,stats,_=cv2.connectedComponentsWithStats(alpha)
   alpha=np.where(np.isin(labels,[k for k in range(1,n) if stats[k,cv2.CC_STAT_AREA]>30]),255,0).astype('uint8')
   frame=Image.fromarray(np.dstack((rgb,alpha)),'RGBA')
   frame.thumbnail((58,64),Image.Resampling.LANCZOS)
   sheet.alpha_composite(frame,(64*i+(64-frame.width)//2,72-frame.height-2))
  sheet.save(out/(who+'_sheet.png'),optimize=True)
  print(out/(who+'_sheet.png'))
if __name__=='__main__':main(sys.argv[1])
