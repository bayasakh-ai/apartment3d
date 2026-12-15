import cv2, numpy as np, sys
from scipy import ndimage as ndi
src=sys.argv[1]; tag=sys.argv[2]; TH=int(sys.argv[3]) if len(sys.argv)>3 else 185
g=cv2.imread(src,0)
lines=(g<TH).astype(np.uint8)
mask=np.zeros_like(lines)
for horiz in (True,False):
    kc=np.ones((17,1) if horiz else (1,17),np.uint8)   # bridge across the two edge lines
    ko=np.ones((1,35) if horiz else (35,1),np.uint8)   # keep only long runs along the wall
    c=cv2.morphologyEx(lines,cv2.MORPH_CLOSE,kc)
    o=cv2.morphologyEx(c,cv2.MORPH_OPEN,ko)
    # require thickness: at least 5 px across
    o=cv2.morphologyEx(o,cv2.MORPH_OPEN,np.ones((5,1) if horiz else (1,5),np.uint8))
    mask|=o
lab,n=ndi.label(mask)
sizes=ndi.sum(mask,lab,range(1,n+1))
mask=np.isin(lab,np.where(sizes>600)[0]+1).astype(np.uint8)
cv2.imwrite(f'work/{tag}_walls.png',mask*255)
vis=cv2.cvtColor(g,cv2.COLOR_GRAY2BGR); vis[mask>0]=(0.4*vis[mask>0]+0.6*np.array([30,60,230])).astype(np.uint8)
cv2.imwrite(f'work/{tag}_wallvis.png',cv2.resize(vis,None,fx=0.5,fy=0.5,interpolation=cv2.INTER_AREA))
