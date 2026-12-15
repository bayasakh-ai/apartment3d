import json, sys, cv2, numpy as np
S=25
tiles=[]
for f in sys.argv[1:]:
    p=json.load(open(f)); img=np.full((int(31*S),int(32*S),3),255,np.uint8)
    rng=np.random.RandomState(5); col={}
    for r in p['rooms']:
        c=col.setdefault(r['unit'],tuple(int(v) for v in rng.randint(120,240,3))) if r['unit'] else (225,225,225)
        if r['kind']=='balcony': c=(200,235,255)
        for q in r['rects']: cv2.rectangle(img,(int(q['x0']*S),int(q['y0']*S)),(int(q['x1']*S),int(q['y1']*S)),c,-1)
    for q in p['walls']: cv2.rectangle(img,(int(q['x0']*S),int(q['y0']*S)),(int(q['x1']*S),int(q['y1']*S)),(30,30,30),-1)
    for q in p['solids']: cv2.rectangle(img,(int(q['x0']*S),int(q['y0']*S)),(int(q['x1']*S),int(q['y1']*S)),(110,110,110),-1)
    for q in p['windows']: cv2.rectangle(img,(int(q['x0']*S),int(q['y0']*S)),(int(q['x1']*S),int(q['y1']*S)),(255,150,0),-1)
    for r in p['rooms']:
        if r['unit']: cv2.putText(img,r['id'],(int(r['cx']*S)-12,int(r['cy']*S)+5),cv2.FONT_HERSHEY_SIMPLEX,0.45,(0,0,0),1)
    cv2.putText(img,f.split('/')[-1],(10,25),cv2.FONT_HERSHEY_SIMPLEX,0.7,(0,0,200),2)
    tiles.append(img)
row=np.hstack(tiles); cv2.imwrite('work/plans_render.png',cv2.resize(row,None,fx=0.55,fy=0.55))
