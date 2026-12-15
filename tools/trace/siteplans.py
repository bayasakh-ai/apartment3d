import json
PXM=20.447
M=lambda v: round(v/PXM,3)
def widthOf(ps): return max(r['x1'] for p in ps for r in p['walls']+p['windows'])
def heightOf(ps): return max(r['y1'] for p in ps for r in p['walls']+p['windows'])
R='/home/claude/apartment3d/src/data/real/'
typ1,f34,f2=[json.load(open(R+f'plan_1R_{n}.json')) for n in ('typ','f34','f2')]
w1=widthOf([typ1,f34,f2]); wt,ht=widthOf([typ1]),heightOf([typ1])
pos={
 '1':(M(1556),M(997)),
 '2':(round(M(918)-w1,3),M(996)),
 '3':(round(M(916)-wt,3),round(M(740)-ht,3)),
 '4':(M(1559),M(176)),
}
# ---------- low-rise plans, built from the grid read off the site plan (site px -> metres) ----------
def plan_from(x0,y0,x1,y1, walls_in, windows, columns, rooms, units, ow=0.38, iw=0.14):
    ox,oy=M(x0),M(y0)
    L=lambda x,y: (round(M(x)-ox,3),round(M(y)-oy,3))
    W=lambda a,b: dict(x0=a[0],y0=a[1],x1=b[0],y1=b[1])
    walls=[]; t=ow/2
    X1,Y1=L(x1,y1)
    # outer walls on the axes, broken where windows/doors are
    walls+= [W((-t,-t),(X1+t,t)),W((-t,Y1-t),(X1+t,Y1+t)),W((-t,-t),(t,Y1+t)),W((X1-t,-t),(X1+t,Y1+t))]
    for (ax,a,b,c) in walls_in:   # interior partitions: axis 'h' at y=a from x=b..c, 'v' at x=a from y=b..c
        if ax=='h': p,q=L(b,a),L(c,a); walls.append(W((p[0],p[1]-iw/2),(q[0],q[1]+iw/2)))
        else: p,q=L(a,b),L(a,c); walls.append(W((p[0]-iw/2,p[1]),(q[0]+iw/2,q[1])))
    wins=[]
    for (ax,a,b,c) in windows:   # windows on the outer walls
        if ax=='h': p,q=L(b,a),L(c,a); wins.append(dict(W((p[0],p[1]-t),(q[0],q[1]+t)),axis='h'))
        else: p,q=L(a,b),L(a,c); wins.append(dict(W((p[0]-t,p[1]),(q[0]+t,q[1])),axis='v'))
    # cut the outer walls where windows are (split each outer wall around windows)
    def cut(wl, ws):
        out=[]
        for w in wl:
            pieces=[w]
            for o in ws:
                nxt=[]
                for p in pieces:
                    if o['x1']<=p['x0'] or o['x0']>=p['x1'] or o['y1']<=p['y0'] or o['y0']>=p['y1']: nxt.append(p); continue
                    if p['x1']-p['x0']>=p['y1']-p['y0']:
                        if o['x0']>p['x0']: nxt.append(dict(p,x1=o['x0']))
                        if o['x1']<p['x1']: nxt.append(dict(p,x0=o['x1']))
                    else:
                        if o['y0']>p['y0']: nxt.append(dict(p,y1=o['y0']))
                        if o['y1']<p['y1']: nxt.append(dict(p,y0=o['y1']))
                pieces=nxt
            out+=pieces
        return out
    walls=cut(walls[:4],wins)+walls[4:]
    sol=[]
    for (cx,cy) in columns:
        p=L(cx,cy); sol.append(W((p[0]-0.22,p[1]-0.22),(p[0]+0.22,p[1]+0.22)))
    rr=[]
    for (rid,name,kind,unit,area,rects) in rooms:
        rs=[]
        for (a,b,c,d) in rects:
            p,q=L(a,b),L(c,d); rs.append(W((p[0]+iw/2,p[1]+iw/2),(q[0]-iw/2,q[1]-iw/2)))
        cx=sum((r['x0']+r['x1'])/2*(r['x1']-r['x0'])*(r['y1']-r['y0']) for r in rs)/sum((r['x1']-r['x0'])*(r['y1']-r['y0']) for r in rs)
        cy=sum((r['y0']+r['y1'])/2*(r['x1']-r['x0'])*(r['y1']-r['y0']) for r in rs)/sum((r['x1']-r['x0'])*(r['y1']-r['y0']) for r in rs)
        rr.append(dict(id=rid,name=name,kind=kind,rects=rs,area=area if area else round(sum((r['x1']-r['x0'])*(r['y1']-r['y0']) for r in rs),2),cx=round(cx,3),cy=round(cy,3),unit=unit))
    return dict(walls=walls,windows=wins,solids=sol,rooms=rr,units=units,furniture=[]),(ox,oy)

# Daycare (G-block): axes x 988,1113,1235,1354,1479  y 294,419,541
gx=[988,1113,1235,1354,1479]; gy=[294,419,541]
day,dorg=plan_from(988,294,1479,541,
  walls_in=[('h',384,1113,1440),('h',419,988,1479),('v',1113,294,541),('v',1235,294,384),('v',1235,419,541),('v',1354,419,541),
            ('v',1180,294,384),('h',336,1180,1210),('v',1210,294,384),('v',1295,294,375),('h',375,1235,1440),('v',1440,294,419),('v',1080,294,419),
            ('h',448,1113,1170),('v',1170,448,541)],
  windows=[('h',294,1000,1070),('h',294,1125,1170),('h',294,1250,1285),('h',294,1305,1430),('h',541,1000,1100),('h',541,1245,1340),('h',541,1365,1465),
           ('v',988,310,405),('v',988,432,528),('v',1479,432,528)],
  columns=[(x,y) for x in gx for y in gy],
  rooms=[('G4','Teachers’ room','other',None,30.65,[(988,294,1080,419)]),
         ('G5','Medical room','other',None,11.38,[(1113,294,1180,384)]),
         ('G7','Toilet','bath',None,2.42,[(1180,294,1210,336)]),('G6','Toilet','bath',None,2.52,[(1180,336,1210,384)]),
         ('G8','Children’s toilets','bath',None,10.54,[(1235,294,1295,375)]),
         ('G10','Kitchen','kitchen',None,27.13,[(1295,294,1440,375)]),('G11','Storage','other',None,6.48,[(1440,294,1479,419)]),
         ('G3','Corridor','corridor',None,31.18,[(1080,384,1440,419)]),
         ('G2','Hall','corridor',None,31.14,[(1113,419,1235,541)]),
         ('G14','Group room 1','other',None,34.61,[(988,419,1113,541)]),('G15','Group room 2','other',None,34.61,[(1235,419,1354,541)]),('G16','Group room 3','other',None,35.15,[(1354,419,1479,541)])],
  units=[])
# Service block (F-block): axes x 918,999,1118,1238,1358,1479,1559 (+ end bays to 879 and 1597)  y 1195,1317,1479; shop row depth to y 1276
sx=[918,999,1118,1238,1358,1479,1559]; sy=[1195,1317,1479]
svc_units=[('4',46.91,[(879,1195,1118,1276)]),('5',23.83,[(1238,1195,1358,1276)]),('6',46.43,[(1358,1195,1597,1276)]),
           ('7',47.83,[(1479,1317,1597,1479)]),('8',48.63,[(1358,1317,1479,1479)]),('9',48.63,[(1238,1317,1358,1479)]),
           ('10',48.63,[(1118,1317,1238,1479)]),('11',48.63,[(999,1317,1118,1479)])]
svc,sorg=plan_from(879,1195,1597,1479,
  walls_in=[('h',1276,879,1118),('h',1276,1238,1597),('h',1317,879,1597),('v',1118,1195,1276),('v',1238,1195,1276),('v',1358,1195,1276),
            ('v',999,1317,1479),('v',1118,1317,1479),('v',1238,1317,1479),('v',1358,1317,1479),('v',1479,1317,1479),('h',1395,879,999),('h',1220,1118,1238)],
  windows=[('h',1195,890,1105),('h',1195,1250,1345),('h',1195,1370,1585),
           ('h',1479,1010,1105),('h',1479,1130,1225),('h',1479,1250,1345),('h',1479,1370,1465),('h',1479,1490,1585)],
  columns=[(x,y) for x in sx for y in sy],
  rooms=[(f'T{n}','Rental unit','other',f'T{n}',a,r) for n,a,r in svc_units]+[
         ('F1','Vestibule','corridor',None,11.19,[(1118,1195,1238,1220)]),('F2','Lobby','corridor',None,None,[(1118,1220,1238,1276)]),
         ('F12','Stair hall','corridor',None,15.66,[(879,1317,999,1395)]),('F3','Toilet','bath',None,5.57,[(879,1395,999,1479)]),
         ('Fc','Corridor','corridor',None,95.73,[(879,1276,1597,1317)])],
  units=[dict(slot=f'T{n}',name='Rental') for n,_,_ in svc_units])
json.dump(day,open(R+'plan_daycare.json','w'),separators=(',',':'))
json.dump(svc,open(R+'plan_service.json','w'),separators=(',',':'))
pos['6']=dorg; pos['5']=sorg
json.dump(pos,open('work/site_positions.json','w'),indent=1)
print(json.dumps(pos)); print('w1',w1,'wt',wt,'ht',ht)
