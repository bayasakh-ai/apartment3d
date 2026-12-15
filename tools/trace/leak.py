import cv2,numpy as np,json,sys
from scipy import ndimage as ndi
cfg=json.load(open(sys.argv[1])); tag=cfg['tag']
W=np.load(f'work/{tag}_W.npy'); win=np.load(f'work/{tag}_win.npy')
sol=np.zeros_like(W)
for x0,y0,x1,y1 in cfg['solids']: sol[y0:y1,x0:x1]=True
s=(W|win|sol).astype(np.uint8)
cl=cv2.morphologyEx(s,cv2.MORPH_CLOSE,np.ones((41,41),np.uint8))
out,n=ndi.label(cl==0); outside=out==out[0,0]
g=cv2.imread(cfg['src'])
vis=g.copy(); vis[outside]=(0.5*vis[outside]+0.5*np.array([255,200,150])).astype(np.uint8); vis[s>0]=(0,0,200)
for X in range(0,vis.shape[1],100): cv2.putText(vis,str(X),(X,40),cv2.FONT_HERSHEY_SIMPLEX,0.8,(0,120,0),2)
for Y in range(0,vis.shape[0],100): cv2.putText(vis,str(Y),(5,Y),cv2.FONT_HERSHEY_SIMPLEX,0.8,(0,120,0),2)
cv2.imwrite(f'work/{tag}_leak.png',cv2.resize(vis,None,fx=0.5,fy=0.5))
