import cv2, numpy as np, json
from scipy import ndimage as ndi
PXM=20.447
R='/home/claude/apartment3d/src/data/real/'
site=cv2.imread('/mnt/user-data/uploads/0ebc76a5-image.jpg')
g=cv2.cvtColor(site,cv2.COLOR_BGR2GRAY)
pos=json.load(open('work/site_positions.json'))
L=lambda n: json.load(open(R+n))
def rects(p): return [r for r in p['walls']+p['windows']+p['solids']]+[q for rr in p['rooms'] for q in rr['rects']]
def W(ps): return max(r['x1'] for p in ps for r in p['walls']+p['windows'])
def H(ps): return max(r['y1'] for p in ps for r in p['walls']+p['windows'])
t1,f34,f2=L('plan_1R_typ.json'),L('plan_1R_f34.json'),L('plan_1R_f2.json'); t4,f24=L('plan_4R_typ.json'),L('plan_4R_f2.json')
w1=W([t1,f34,f2]); wt,ht=W([t1]),H([t1])
foot=[]  # rectangles in site metres
def add(ps,ox,oy,mode,w=0,h=0):
    for p in ps:
        for r in rects(p):
            x0,x1,y0,y1=r['x0'],r['x1'],r['y0'],r['y1']
            if mode in ('mirror','rot'): x0,x1=w-x1,w-x0
            if mode=='rot': y0,y1=h-y1,h-y0
            foot.append((x0+ox,y0+oy,x1+ox,y1+oy))
add([t1,f34,f2],*pos['1'],'none'); add([t1,f34,f2],*pos['2'],'mirror',w1); add([t1],*pos['3'],'rot',wt,ht)
add([t4,f24],*pos['4'],'none'); add([L('plan_service.json')],*pos['5'],'none'); add([L('plan_daycare.json')],*pos['6'],'none')
X0=min(f[0] for f in foot)-6; Y0=min(f[1] for f in foot)-6; X1=max(f[2] for f in foot)+6; Y1=max(f[3] for f in foot)+6
px=lambda m: int(round(m*PXM))
c=g[px(Y0):px(Y1),px(X0):px(X1)]
Hh,Ww=c.shape
bmask=np.zeros((Hh,Ww),np.uint8)
for x0,y0,x1,y1 in foot: bmask[max(0,px(y0-Y0)):px(y1-Y0),max(0,px(x0-X0)):px(x1-X0)]=1
bmask=cv2.dilate(bmask,np.ones((25,25),np.uint8))>0   # ~1.2 m around buildings
lines=(c<170)
lines=cv2.dilate(lines.astype(np.uint8),np.ones((2,2),np.uint8))>0
free=~lines
lab,n=ndi.label(free)
# the garden seed: inside the big rounded rectangle, between its edge and the first islands
seed=(860-px(Y0), 800-px(X0))
garden=lab[seed]
print('crop',Ww,Hh,'components',n,'garden label',garden)
ROAD,LAWN,PATHS,PLAZA=1902,1997,(2120,2009),376
sizes=ndi.sum(free,lab,range(n+1))
cls=np.zeros(n+1,np.uint8)   # 0 outside paving, 1 road, 2 lawn, 3 garden path, 4 plaza, 5 bed (in lawn), 6 grass island (in plaza)
cls[ROAD]=1; cls[LAWN]=2; cls[list(PATHS)]=3; cls[PLAZA]=4
lawn_box=ndi.find_objects(lab)[LAWN-1]
for i_,sl in list(enumerate(ndi.find_objects(lab),1))*2:
    if sl is None or cls[i_]: continue
    a=sizes[i_]/PXM**2
    if a<1.5 or a>200: continue
    ys,xs=sl
    m=(lab[sl]==i_).astype(np.uint8)
    if (m&bmask[sl]).sum()>0.1*m.sum(): continue
    ring=cv2.dilate(m,np.ones((15,15),np.uint8))-m
    around=lab[sl][ring>0]; around=around[around>0]
    if not len(around): continue
    host=np.bincount(around).argmax()
    if host in (LAWN,)+PATHS or cls[host]==5: cls[i_]=5
    elif host==PLAZA: cls[i_]=6
C=cls[lab]
img=np.zeros((Hh,Ww,3),np.uint8)
rng=np.random.RandomState(1)
noise=cv2.GaussianBlur(rng.randint(-16,17,(Hh,Ww)).astype(np.float32),(0,0),1.5)
def fill(mask,bgr,amp=1.0):
    for k in range(3): img[...,k][mask]=np.clip(bgr[k]+noise[mask]*amp,0,255)
fill(C==0,(176,184,190),0.3)
fill(C==4,(196,204,210),0.35)     # plaza / sidewalks
fill(C==1,(84,86,90),0.5)         # driveway asphalt
fill(C==2,(82,150,104),1.4)       # lawn
fill(C==3,(186,205,214),0.35)     # garden paths (warm paving)
fill(C==5,(64,118,92),1.8)        # planted beds
fill(C==6,(82,150,104),1.4)       # grass islands
# lines: curbs grey, road markings none
inside=cv2.dilate(((C>0)).astype(np.uint8),np.ones((5,5),np.uint8))>0
img[lines&~inside]=(176,184,190)
img[lines&inside]=(150,156,160)
img[lines & (cv2.dilate((C==1).astype(np.uint8),np.ones((3,3),np.uint8))>0)]=(205,210,212)
img[bmask]=(176,184,190)
cv2.imwrite('/home/claude/apartment3d/public/img/site-ground.jpg',img,[cv2.IMWRITE_JPEG_QUALITY,82])
json.dump(dict(x0=round(X0,2),y0=round(Y0,2),x1=round(X0+Ww/PXM,2),y1=round(Y0+Hh/PXM,2)),open(R+'site_ground.json','w'))
cv2.imwrite('work/ground_prev.png',cv2.resize(img,None,fx=0.45,fy=0.45))
print('beds',int((cls==5).sum()),'islands',int((cls==6).sum()))
