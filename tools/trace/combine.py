import cv2, numpy as np, sys
tag=sys.argv[1]; names=sys.argv[2].split(','); out=sys.argv[3]
ims=[cv2.imread(f'work/{tag}_{n}.png',0).astype(np.int16) for n in names]
vs=[cv2.imread(f'work/{tag}_{n}_valid.png',0)>0 for n in names]
# per pixel: brightest among sheets that cover it (removes each sheet's grey highlight)
stack=np.stack([np.where(v,i,-1) for i,v in zip(ims,vs)])
mx=stack.max(0); mx[mx<0]=255
cv2.imwrite(out, mx.astype(np.uint8))
# highlight masks: where a sheet is much darker than the brightest sheet, over a large area
for n,i,v in zip(names,ims,vs):
    d=((mx-i)>35)&v
    d=cv2.morphologyEx(d.astype(np.uint8)*255,cv2.MORPH_OPEN,np.ones((9,9),np.uint8))
    cv2.imwrite(f'work/{tag}_{n}_unit.png',d)
