import json, sys, numpy as np
tag=sys.argv[1]
T=json.load(open('tables.json')); A=json.load(open(f'work/{tag}_areas.json'))
# balcony areas in the tables are 50%: already doubled above. Fit px per m² on non-balcony rooms
px=[];m2=[]
for k,v in A.items():
    u,no=k[0],k[1:]
    if u in T and no in T[u] and T[u][no][0]!='Тагт': px.append(v); m2.append(T[u][no][1])
ppm2=sum(px)/sum(m2); ppm=ppm2**0.5
print('px per m: %.2f'%ppm)
for u in sorted(set(k[0] for k in A if k[0] in T)):
    tot_px=sum(v for k,v in A.items() if k[0]==u and T[u].get(k[1:],['',0])[0]!='Тагт')/ppm2
    tot=sum(r[1] for r in T[u].values() if r[0]!='Тагт')
    rows=' '.join('%s:%.1f/%.1f'%(no, A.get(u+no,0)/ppm2, T[u][no][1]) for no in sorted(T[u]))
    print(f'{u} total {tot_px:.1f}/{tot:.1f}  | {rows}')
json.dump({'ppm':ppm},open(f'work/{tag}_scale.json','w'))
