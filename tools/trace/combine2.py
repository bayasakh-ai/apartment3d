import cv2, numpy as np, sys
tag=sys.argv[1]; names=sys.argv[2].split(','); out=sys.argv[3]
ims=[]; vs=[]
for n in names:
    i=cv2.imread(f'work/{tag}_{n}.png',0).astype(np.float32); v=cv2.imread(f'work/{tag}_{n}_valid.png',0)>0
    bg=cv2.morphologyEx(i,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(31,31)))
    bg=cv2.GaussianBlur(bg,(31,31),0)
    f=np.clip(i/np.maximum(bg,1)*255,0,255)
    ims.append(f); vs.append(v)
stack=np.stack([np.where(v,i,-1) for i,v in zip(ims,vs)])
mx=stack.max(0); mx[mx<0]=255
cv2.imwrite(out, mx.astype(np.uint8))
