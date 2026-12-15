import json,glob,os
def rnd(o):
    if isinstance(o,float): return round(o,2)
    if isinstance(o,list): return [rnd(x) for x in o]
    if isinstance(o,dict): return {k:rnd(v) for k,v in o.items()}
    return o
def touch(a,b,eps=0.04):
    return not (a['x1']<b['x0']-eps or b['x1']<a['x0']-eps or a['y1']<b['y0']-eps or b['y1']<a['y0']-eps)
for f in sorted(glob.glob('/home/claude/plans/work/plan_*.json')):
    p=rnd(json.load(open(f)))
    p['walls']=[w for w in p['walls'] if (w['x1']-w['x0'])*(w['y1']-w['y0'])>=0.02]
    W=p['walls']; anchors=p['windows']+p['solids']
    n=len(W); parent=list(range(n))
    def find(i):
        while parent[i]!=i: parent[i]=parent[parent[i]]; i=parent[i]
        return i
    for i in range(n):
        for j in range(i+1,n):
            if touch(W[i],W[j]): parent[find(i)]=find(j)
    cl={}
    for i in range(n): cl.setdefault(find(i),[]).append(i)
    drop=set()
    for ids in cl.values():
        a=sum((W[i]['x1']-W[i]['x0'])*(W[i]['y1']-W[i]['y0']) for i in ids)
        anchored=any(touch(W[i],x) for i in ids for x in anchors)
        if a<0.25 and not anchored: drop|=set(ids)
    p['walls']=[w for i,w in enumerate(W) if i not in drop]
    # the sheets call room 4 of N and O a bedroom at 4.3 m²; the renders show a bathroom
    for u in ('N','O'):
        rs=[r for r in p['rooms'] if r['unit']==u]
        for r in rs:
            if r['kind']=='bedroom' and r['area']<6: r['kind']='bath'
        baths=sorted([r for r in rs if r['kind']=='bath'],key=lambda r:r['id'])
        for i,r in enumerate(baths): r['name']=f'Bathroom {i+1}' if len(baths)>1 else 'Bathroom'
        beds=[r for r in rs if r['kind']=='bedroom']
        if len(beds)==1: beds[0]['name']='Bedroom'
    out='/home/claude/apartment3d/src/data/real/'+os.path.basename(f)
    json.dump(p,open(out,'w'),separators=(',',':'))
    print(os.path.basename(f),'walls',len(p['walls']),'dropped',len(drop))
