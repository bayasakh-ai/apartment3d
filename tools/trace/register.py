import cv2, numpy as np, json, sys
CROPS = {
 'A':(1450,0,2576,800),'B':(1450,0,2576,860),'C':(1450,0,2576,1060),'D':(1450,0,2576,1000),'E':(1450,0,2576,920),'F':(1450,0,2576,1000),
 'G':(1350,0,2576,1000),'H':(1450,0,2576,920),'I':(1450,0,2576,1000),'J':(1350,0,2576,990),'K':(1450,0,2576,980),'L':(1450,0,2576,950),
 'M':(1450,0,2576,980),'N':(1450,0,2576,990),'O':(1500,0,2576,1050),'P':(1450,620,2576,1717),'Q':(1500,830,2576,1717)}
def load(n):
    im=cv2.imread(f'/home/claude/plans/{n}.png', cv2.IMREAD_GRAYSCALE)
    x0,y0,x1,y1=CROPS[n]; return im[y0:y1,x0:x1]
def register(ref, names, scale=2.0):
    R=load(ref); R=cv2.resize(R,None,fx=scale,fy=scale,interpolation=cv2.INTER_CUBIC)
    sift=cv2.SIFT_create(8000)
    kr,dr=sift.detectAndCompute(R,None)
    out={ref:(R, np.ones_like(R)*255)}
    for n in names:
        if n==ref: continue
        I=load(n); ki,di=sift.detectAndCompute(I,None)
        m=cv2.BFMatcher().knnMatch(di,dr,k=2)
        good=[a for a,b in m if a.distance<0.75*b.distance]
        src=np.float32([ki[g.queryIdx].pt for g in good]); dst=np.float32([kr[g.trainIdx].pt for g in good])
        M,inl=cv2.estimateAffinePartial2D(src,dst,method=cv2.RANSAC,ransacReprojThreshold=3,maxIters=20000)
        s=np.hypot(M[0,0],M[1,0])
        print(n,'matches',len(good),'inliers',int(inl.sum()),'scale %.3f rot %.3f°'%(s,np.degrees(np.arctan2(M[1,0],M[0,0]))))
        W=cv2.warpAffine(I,M,(R.shape[1],R.shape[0]),flags=cv2.INTER_CUBIC,borderValue=255)
        V=cv2.warpAffine(np.ones_like(I)*255,M,(R.shape[1],R.shape[0]),flags=cv2.INTER_NEAREST,borderValue=0)
        out[n]=(W,V)
    return out
if __name__=='__main__':
    ref=sys.argv[1]; names=sys.argv[2].split(','); tag=sys.argv[3]
    out=register(ref,names)
    for n,(W,V) in out.items(): cv2.imwrite(f'/home/claude/plans/work/{tag}_{n}.png',W); cv2.imwrite(f'/home/claude/plans/work/{tag}_{n}_valid.png',V)
