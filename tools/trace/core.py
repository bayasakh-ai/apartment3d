# Puts the stairs and lifts where the developer's sheets draw them.
# The first tracing marked them as three solid blocks about 0.8 m too far west on the 1R plans, one of them inside
# apartment A's kitchen. Measured from the type A sheet (113 px per metre at 4x) and checked on the site plan.
#   python3 core.py      rewrites raw/plan_1R_*.json and raw/plan_4R_*.json and adds "core" to each
import json, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'raw')
R = lambda x0, y0, x1, y1: dict(x0=round(x0, 2), y0=round(y0, 2), x1=round(x1, 2), y1=round(y1, 2))
# building 1's core, plan metres
W = [(13.79, 9.8, 14.06, 15.4), (16.62, 9.8, 16.86, 14.88), (16.62, 14.88, 16.86, 15.56), (16.86, 11.82, 19.09, 12.07), (16.86, 14.05, 19.09, 14.23),
     (18.86, 9.85, 19.09, 10.37), (18.86, 11.33, 19.09, 12.56), (18.86, 13.52, 19.09, 14.88),
     (13.79, 15.32, 15.47, 15.56), (16.43, 15.32, 16.86, 15.56)]
SHAFT = (16.86, 14.23, 18.86, 14.88)
CORE = dict(stairs=(14.06, 9.85, 16.62, 15.32), treads=(11.05, 13.61), spine=(15.18, 15.5), landing='s',
            door=(15.47, 15.32, 16.43, 15.56), lifts=[((16.86, 9.85, 18.86, 11.82), (10.37, 11.33)), ((16.86, 12.07, 18.86, 14.05), (12.56, 13.52))])
FLIP, DX = 27.39, -0.15           # the 4R core is the same one, upside down
def flip(r): return (r[0] + DX, FLIP - r[3], r[2] + DX, FLIP - r[1])
def hit(r, q, e=0.02): return r['x1'] > q[0] + e and r['x0'] < q[2] - e and r['y1'] > q[1] + e and r['y0'] < q[3] - e
for f in sorted(os.listdir(D)):
    if f[5:7] not in ('1R', '4R'): continue
    up = f[5:7] == '4R'
    t = flip if up else (lambda r: r)
    p = json.load(open(f'{D}/{f}'))
    area = t((13.79, 9.85, 19.09, 15.56))
    keep = []
    for w in p['walls']:
        inner = (w['x0'] + w['x1']) / 2, (w['y0'] + w['y1']) / 2
        if area[0] - .02 < inner[0] < area[2] + .05 and area[1] - .02 < inner[1] < area[3] + .02: continue      # redrawn below
        keep.append(w)
    p['walls'] = keep + [R(*t(w)) for w in W]
    p['solids'] = [R(*t(SHAFT))]
    ty = CORE['treads']
    p['core'] = dict(stairs=R(*t(CORE['stairs'])), treads=[round(v, 2) for v in ((FLIP - ty[1], FLIP - ty[0]) if up else ty)],
                     spine=[round(v + (DX if up else 0), 2) for v in CORE['spine']], landing='n' if up else 's', door=R(*t(CORE['door'])),
                     lifts=[dict(shaft=R(*t(s)), door=[round(v, 2) for v in ((FLIP - d[1], FLIP - d[0]) if up else d)]) for s, d in CORE['lifts']])
    if up:                          # the south wall is a few centimetres lower there
        p['core']['stairs']['y1'] = p['core']['lifts'][0]['shaft']['y1'] = 17.63
    if not up:                      # give apartment A (N on floors 3-4) its kitchen corner back
        for r in p['rooms']:
            if r['id'] in ('A3', 'N3'):
                for q in r['rects']:
                    if 13.0 < q['x1'] < 13.1 and q['y0'] > 11.2 and q['y1'] < 13.9: q['x1'] = 13.79
    json.dump(p, open(f'{D}/{f}', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f, len(p['walls']), p['core']['stairs'])
