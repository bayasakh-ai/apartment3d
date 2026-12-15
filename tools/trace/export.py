import cv2, numpy as np, json, sys
cfg=json.load(open(sys.argv[1])); tag=cfg['tag']; out=sys.argv[2]
ppm=json.load(open(cfg.get('scaleFrom', f'work/{tag}_scale.json')))['ppm']
lab=np.load(f'work/{tag}_lab.npy'); Wm=np.load(f'work/{tag}_W.npy')
names=json.load(open(f'work/{tag}_names.json')); T=json.load(open('tables.json'))
STEP=2
def rects(mask, minarea=6):
    """mask -> rectangles (run stacking on a STEP px grid)"""
    m=mask[::STEP,::STEP].astype(np.uint8)
    open_=[]; out=[]
    for y in range(m.shape[0]):
        d=np.diff(np.concatenate([[0],m[y],[0]])); s=np.where(d==1)[0]; e=np.where(d==-1)[0]
        runs=list(zip(s,e)); nxt=[]; used=set()
        for r in open_:
            k=next((i for i,(a,b) in enumerate(runs) if i not in used and a==r[0] and b==r[1]),None)
            if k is None: out.append(r)
            else: used.add(k); nxt.append((r[0],r[1],r[2],y+1))
        for i,(a,b) in enumerate(runs):
            if i not in used: nxt.append((a,b,y,y+1))
        open_=nxt
    out+=open_
    return [(a*STEP,y0*STEP,b*STEP,y1*STEP) for a,b,y0,y1 in out if (b-a)*(y1-y0)>=minarea]
fp=np.load(f'work/{tag}_fp.npy'); near=cv2.dilate(fp.astype(np.uint8),np.ones((25,25),np.uint8))>0
Wm=Wm&near
# origin: top-left of everything drawn
solid_all=Wm.copy()
for x0,y0,x1,y1 in cfg['windows']+cfg['solids']: solid_all[y0:y1,x0:x1]=True
ys,xs=np.where(solid_all|(lab>0)); OX,OY=int(xs.min()),int(ys.min())
if 'originFrom' in cfg: OX,OY=json.load(open(cfg['originFrom']))
else: json.dump([OX,OY],open(f'work/{tag}_origin.json','w'))
M=lambda v: round(float(v)/ppm,3)
R=lambda x0,y0,x1,y1: dict(x0=M(x0-OX),y0=M(y0-OY),x1=M(x1-OX),y1=M(y1-OY))
KIND={'Үүдний өрөө':('hall','Entrance hall'),'Ариун цэврийн өрөө':('bath','Bathroom'),'Зочны өрөө, гал тогоо':('living','Living + kitchen'),
      'Зочны өрөө':('living','Living room'),'Гал тогоо':('kitchen','Kitchen'),'Унтлагын өрөө':('bedroom','Bedroom'),'Хувцасны өрөө':('other','Dressing room'),'Тагт':('balcony','Balcony')}
plan=dict(walls=[R(*r) for r in rects(Wm)],
          windows=[dict(R(*w),axis='h' if (w[2]-w[0])>(w[3]-w[1]) else 'v') for w in cfg['windows']],
          solids=[R(*s) for s in cfg['solids']], rooms=[], units=[], furniture=[])
seen=set()
for i,(u,no) in enumerate(names):
    m=lab==i+1
    if not m.any(): continue
    rr=[R(*r) for r in rects(m,minarea=12)]
    yy,xx=np.where(m)
    if u=='_':
        name,kind,area,unit='Corridor','corridor',round(m.sum()/ppm**2,2),None
    else:
        mn,a=T[u][no]; kind,name=KIND[mn]; area=a if kind!='balcony' else round(a/2,2); unit=u
        same=[n for (uu,n) in names if uu==u and T[u][n][0]==mn]
        if len(same)>1: name+=f' {sorted(same).index(no)+1}'
    plan['rooms'].append(dict(id=f'{u}{no}' if u!='_' else no,name=name,kind=kind,rects=rr,area=area,cx=M(xx.mean()-OX),cy=M(yy.mean()-OY),unit=unit))
    if u!='_' and u not in seen: seen.add(u); plan['units'].append(dict(slot=u,name=f'Type {u}'))
json.dump(plan,open(out,'w'))
b=[max(r['x1'] for r in plan['walls']),max(r['y1'] for r in plan['walls'])]
print('walls',len(plan['walls']),'windows',len(plan['windows']),'rooms',len(plan['rooms']),'units',[u['slot'] for u in plan['units']],'size m %.1f x %.1f'%tuple(b))
