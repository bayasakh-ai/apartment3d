import cv2, numpy as np, sys, json
from scipy import ndimage as ndi
src=sys.argv[1]; tag=sys.argv[2]; TH=int(sys.argv[3]) if len(sys.argv)>3 else 150
g=cv2.imread(src,0)
dark=(g<TH).astype(np.uint8)
def strokes(D, horiz):
    k=np.ones((1,16) if horiz else (16,1),np.uint8)
    o=cv2.morphologyEx(D,cv2.MORPH_OPEN,k)
    lab,n=ndi.label(o)
    out=[]
    for sl in ndi.find_objects(lab):
        ys,xs=sl
        if horiz:
            t=ys.stop-ys.start
            if t>6: continue
            out.append(((ys.start+ys.stop)/2, xs.start, xs.stop))
        else:
            t=xs.stop-xs.start
            if t>6: continue
            out.append(((xs.start+xs.stop)/2, ys.start, ys.stop))
    return out
def pair(S, horiz):
    S=sorted(S); rects=[]
    for i,(c,a,b) in enumerate(S):
        best=None
        for j in range(i+1,len(S)):
            c2,a2,b2=S[j]
            d=c2-c
            if d<4: continue
            if d>26: break
            ov=min(b,b2)-max(a,a2)
            if ov<14: continue
            # nearest partner wins
            best=(c2,max(a,a2),min(b,b2)); break
        if best:
            c2,lo,hi=best
            if horiz: rects.append(dict(x0=int(lo),x1=int(hi),y0=int(c-1),y1=int(c2+2),o='h'))
            else: rects.append(dict(x0=int(c-1),x1=int(c2+2),y0=int(lo),y1=int(hi),o='v'))
    return rects
R=pair(strokes(dark,True),True)+pair(strokes(dark,False),False)
mask=np.zeros_like(g)
for r in R: mask[r['y0']:r['y1'],r['x0']:r['x1']]=255
cv2.imwrite(f'work/{tag}_pairmask.png',mask)
vis=cv2.cvtColor(g,cv2.COLOR_GRAY2BGR); vis[mask>0]=(0.35*vis[mask>0]+0.65*np.array([30,60,230])).astype(np.uint8)
cv2.imwrite(f'work/{tag}_pairvis.png',cv2.resize(vis,None,fx=0.5,fy=0.5,interpolation=cv2.INTER_AREA))
print(len(R))
