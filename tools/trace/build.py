import cv2, numpy as np, json, sys
from scipy import ndimage as ndi
from skimage.segmentation import watershed
cfg=json.load(open(sys.argv[1])); tag=cfg['tag']
g=cv2.imread(cfg['src'],0); H,W=g.shape
def pairs(TH):
    import subprocess; subprocess.run(['python3','pairs.py',cfg['src'],f'{tag}_p{TH}',str(TH)],check=True,capture_output=True)
    return cv2.imread(f'work/{tag}_p{TH}_pairmask.png',0)>0
P=pairs(150)|pairs(200)
import subprocess; subprocess.run(['python3','walls.py',cfg['src'],tag],check=True,capture_output=True)
B=cv2.imread(f'work/{tag}_walls.png',0)>0
blobs=cv2.morphologyEx(B.astype(np.uint8),cv2.MORPH_OPEN,np.ones((30,30),np.uint8))>0
Wm=(P|B)&~blobs
# drop letters/symbols: components whose bounding box is small in both directions
lab,n=ndi.label(Wm)
for i,sl in enumerate(ndi.find_objects(lab)):
    h=sl[0].stop-sl[0].start; w=sl[1].stop-sl[1].start
    if max(h,w)<20: Wm[lab==i+1]=False
for x0,y0,x1,y1 in cfg.get('erase',[]): Wm[y0:y1,x0:x1]=False
for x0,y0,x1,y1 in cfg.get('addWalls',[]): Wm[y0:y1,x0:x1]=True
win=np.zeros_like(Wm)
for x0,y0,x1,y1 in cfg['windows']: win[y0:y1,x0:x1]=True
Wm&=~win
sol=np.zeros_like(Wm)
for x0,y0,x1,y1 in cfg['solids']: sol[y0:y1,x0:x1]=True
Wm&=~sol
bar=np.zeros_like(Wm)
for x0,y0,x1,y1 in cfg.get('barriers',[]): bar[y0:y1,x0:x1]=True
Wm=cv2.morphologyEx(Wm.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))>0
solid=Wm|win|sol
# footprint: everything enclosed by walls/windows
fp=ndi.binary_fill_holes(cv2.morphologyEx((solid|bar).astype(np.uint8),cv2.MORPH_CLOSE,np.ones((41,41),np.uint8)))
lab_fp,nfp=ndi.label(fp)
if nfp>1:
    sz=ndi.sum(fp,lab_fp,range(1,nfp+1)); fp=lab_fp==(int(np.argmax(sz))+1)
free=fp&~solid&~bar
markers=np.zeros((H,W),np.int32); names=[]
for unit,rooms in cfg['seeds'].items():
    for no,(x,y) in rooms.items():
        names.append((unit,no)); markers[y-3:y+4,x-3:x+4]=len(names)
        if not free[y,x]: print('SEED NOT FREE',unit,no,x,y)
dist=ndi.distance_transform_edt(free)
lab=watershed(-dist,markers,mask=free)
# leftover free pixels with no seed reachable
unl=free&(lab==0)
print('free px without room:',int(unl.sum()))
np.save(f'work/{tag}_fp.npy',fp); np.save(f'work/{tag}_lab.npy',lab); np.save(f'work/{tag}_W.npy',Wm); np.save(f'work/{tag}_win.npy',win)
json.dump(names,open(f'work/{tag}_names.json','w'))
# preview
rng=np.random.RandomState(3); cols=rng.randint(60,230,(len(names)+1,3)); cols[0]=255
vis=cols[lab].astype(np.uint8)
vis[Wm]=(40,40,40); vis[win]=(255,160,0); vis[sol]=(120,120,120); vis[unl]=(0,0,255)
for i,(u,no) in enumerate(names):
    ys,xs=np.where(lab==i+1)
    if len(xs): cv2.putText(vis,f'{u}{no}',(int(xs.mean())-14,int(ys.mean())+5),cv2.FONT_HERSHEY_SIMPLEX,0.7,(0,0,0),2)
cv2.imwrite(f'work/{tag}_rooms.png',cv2.resize(vis,None,fx=0.5,fy=0.5,interpolation=cv2.INTER_AREA))
areas={f'{u}{no}':int((lab==i+1).sum()) for i,(u,no) in enumerate(names)}
json.dump(areas,open(f'work/{tag}_areas.json','w'))
