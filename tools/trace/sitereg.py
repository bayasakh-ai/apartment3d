import cv2, numpy as np, json
site=cv2.imread('/mnt/user-data/uploads/0ebc76a5-image.jpg',0)
H,W=site.shape
sx=W/2268; sy=H/1630
sift=cv2.SIFT_create(20000)
def reg(planimg, ppm, origin, region, xform):
    P=cv2.imread(planimg,0)
    f=0.42
    P=cv2.resize(P,None,fx=f,fy=f,interpolation=cv2.INTER_AREA)
    h,w=P.shape
    # pre-transform of the plan image (mirror / 180°) with its matrix in plan px
    if xform=='mirror': P=cv2.flip(P,1); T=np.array([[-1,0,w],[0,1,0]],float)
    elif xform=='rot180': P=cv2.flip(P,-1); T=np.array([[-1,0,w],[0,-1,h]],float)
    else: T=np.array([[1,0,0],[0,1,0]],float)
    x0,y0,x1,y1=[int(v) for v in (region[0]*sx,region[1]*sy,region[2]*sx,region[3]*sy)]
    S=site[y0:y1,x0:x1]
    kp,dp=sift.detectAndCompute(P,None); ks,ds=sift.detectAndCompute(S,None)
    m=cv2.BFMatcher().knnMatch(dp,ds,k=2)
    good=[a for a,b in m if a.distance<0.78*b.distance]
    src=np.float32([kp[g.queryIdx].pt for g in good]); dst=np.float32([ks[g.trainIdx].pt for g in good])
    M,inl=cv2.estimateAffinePartial2D(src,dst,method=cv2.RANSAC,ransacReprojThreshold=4,maxIters=50000)
    s=np.hypot(M[0,0],M[1,0]); rot=np.degrees(np.arctan2(M[1,0],M[0,0]))
    # full chain: plan metres -> plan px (2x frame) -> scaled -> pre-transform -> site crop -> site px
    def to_site(xm,ym):
        px=np.array([(xm*ppm+origin[0])*f,(ym*ppm+origin[1])*f,1.0])
        q=T@px; q=np.array([q[0],q[1],1.0]); r=M@q
        return r[0]+x0, r[1]+y0
    return dict(inliers=int(inl.sum()),scale=s,rot=rot,to_site=to_site,site_px_per_m=s*ppm*f)
o1=json.load(open('work/t1_origin.json')); o4=json.load(open('work/t4_origin.json'))
res={}
for name,img,ppm,o,reg_,xf in [
  ('1','f2_1R.png',58.47,o1,(1350,840,2070,1470),'none'),
  ('2','f2_1R.png',58.47,o1,(130,840,840,1470),'mirror'),
  ('3','f2_1R.png',58.47,o1,(130,40,840,690),'rot180'),
  ('4','f2_4R.png',56.24,o4,(1320,40,2070,690),'none')]:
    r=reg(img,ppm,o,reg_,xf)
    a=r['to_site'](0,0)
    print(name,'inliers',r['inliers'],'rot %.2f'%r['rot'],'site px/m %.3f'%r['site_px_per_m'],'plan origin at site px (%.0f,%.0f)'%a)
    res[name]=dict(origin=a,pxm=r['site_px_per_m'],rot=r['rot'],inl=r['inliers'],ex=r['to_site'](10,0))
json.dump({k:{kk:(list(map(float,vv)) if isinstance(vv,tuple) else float(vv)) for kk,vv in v.items()} for k,v in res.items()},open('work/sitereg.json','w'),indent=1)
