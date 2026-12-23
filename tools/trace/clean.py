# Cleans the traced plans: lines up wall edges, closes hairline gaps, drops stray marks, fills holes in the floors
# and finds the doorways.   python3 clean.py   (raw/plan_*.json -> ../../src/data/real/plan_*.json)
import json, os, sys
import numpy as np
from scipy import ndimage as nd
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'raw'); OUT = os.path.join(D, '../../../src/data/real')
# Walls that the tracing missed, read off the sheets by hand (metres on the traced plan)
EAST = [(28.6, 17.65, 30.55, 18.1), (28.6, 9.6, 30.55, 10.05), (13.82, 25.4, 14.2, 27.4), (18.82, 25.4, 19.2, 27.4),     # balcony side walls: D, E, C
        (21.58, 14.12, 23.09, 14.2), (23.97, 6.05, 24.15, 6.25)]
MISSING = {
    '1R_typ': EAST + [(0, 9.44, 2.0, 9.85), (0, 25.47, 1.8, 25.9), (16.97, 0.08, 17.4, 2.1), (7.15, 15.77, 7.6, 15.87), (8.5, 15.77, 10.05, 15.87), (4.96, 15.09, 5.13, 16.1),
                      (11.97, 17.82, 12.35, 17.95), (13.35, 17.82, 13.82, 17.95), (7.15, 21.9, 7.7, 22.3), (16.3, 7.83, 16.62, 9.61)],
    '4R_typ': [(13.65, 0.07, 14.1, 1.9), (28.6, 13.1, 30.35, 13.65), (13.2, 7.55, 13.75, 9.6), (5.1, 7.7, 5.6, 9.6), (6.5, 14.5, 8.5, 15.1), (8.75, 12.1, 9.15, 14.0),
               (21.4, 12.65, 24.0, 13.25), (23.8, 12.65, 24.0, 14.1), (21.4, 21.3, 23.9, 21.85), (16.05, 17.76, 16.7, 19.7), (28.6, 25.4, 30.35, 25.8),
               (12.96, 11.85, 13.7, 12.07), (9.95, 9.55, 10.4, 9.8)],
}
NB = [(13.65, 0.07, 14.06, 2.0), (16.95, 0.07, 17.4, 2.0), (1.6, 7.75, 2.0, 9.85), (6.3, 7.75, 6.7, 9.6), (1.6, 25.5, 2.0, 27.4), (6.3, 25.5, 6.7, 27.4),
      (28.6, 1.6, 30.55, 2.0), (28.6, 13.75, 30.55, 14.2), (1.72, 9.47, 2.3, 9.85)]
MISSING['1R_f34'] = MISSING['1R_f2'] = EAST + NB
MISSING['4R_f2'] = MISSING['4R_typ'] + [(8.6, 17.9, 9.1, 19.5), (16.7, 25.6, 17.2, 27.3), (0.07, 17.48, 1.3, 17.95)]
MISSING['4R_typ'] = MISSING['4R_typ'] + [(18.8, 17.5, 19.4, 17.73)]
# Lettering and dimension lines that were traced as walls: anything inside is erased
_n = [(28.5, -3, 29.3, 1.55), (-3, 9, 1.6, 30), (12.05, 15.7, 12.75, 16.5), (22.8, 10.95, 23.65, 12.05)]
STRAY = {'1R_f2': _n, '1R_f34': _n + [(19.95, 13.0, 20.93, 15.0)], '4R_typ': [(8.83, 11.1, 9.5, 11.75)],
         '4R_f2': [(8.83, 11.1, 9.5, 11.75), (15.1, 9.9, 15.6, 10.5), (19.9, 12.1, 20.85, 13.95), (28.3, 25.9, 29.5, 32)]}
S = 100            # 1 cm cells; the plans use whole centimetres

def snapper(edges, tol):
    """edges: [(position, length)] -> function that moves a position to the strongest nearby wall line"""
    acc = {}
    for p, l in edges: acc[round(p, 2)] = acc.get(round(p, 2), 0) + l
    ps = np.array(sorted(acc)); ws = np.array([acc[p] for p in ps]); lines = []
    free = np.ones(len(ps), bool)
    while free.any():
        i = np.argmax(np.where(free, ws, -1)); near = free & (np.abs(ps - ps[i]) <= tol)
        lines.append(ps[i]); free &= ~near
    lines = np.array(sorted(lines))
    def f(v):
        i = np.argmin(np.abs(lines - v)); return float(lines[i]) if abs(lines[i] - v) <= tol else v
    return f

def rects(mask, ox, oy):
    """cover a mask with few rectangles, taking the largest runs first"""
    out = []; m = mask.copy()
    for lab, sl in enumerate(nd.find_objects(nd.label(m)[0]), 1): pass
    H, W = m.shape
    ys = np.flatnonzero(np.any(m[1:] != m[:-1], axis=1)) + 1; xs = np.flatnonzero(np.any(m[:, 1:] != m[:, :-1], axis=0)) + 1
    ys = np.r_[0, ys, H]; xs = np.r_[0, xs, W]
    g = m[ys[:-1]][:, xs[:-1]].copy(); dy = np.diff(ys); dx = np.diff(xs)
    while g.any():
        best = (0, None)
        run = np.zeros(g.shape[1], int)
        for j in range(g.shape[0]):
            run = np.where(g[j], run + 1, 0)
            i = 0
            while i < len(run):
                if not run[i]: i += 1; continue
                h = run[i]; k = i
                seen = set()
                while k < len(run) and run[k]:
                    h = min(h, run[k]); a = dx[i:k + 1].sum() * dy[j - h + 1:j + 1].sum()
                    if a > best[0]: best = (a, (j - h + 1, j + 1, i, k + 1))
                    k += 1
                i += 1
        _, (a, b, c, d) = best; g[a:b, c:d] = False
        out.append(dict(x0=round(xs[c] / S + ox, 2), y0=round(ys[a] / S + oy, 2), x1=round(xs[d] / S + ox, 2), y1=round(ys[b] / S + oy, 2)))
    return out

def clean(p):
    W = [dict(w) for w in p['walls']]; N = [dict(w) for w in p['windows']]
    fx = snapper([(w[k], w['y1'] - w['y0']) for w in W + p['add'] + N for k in ('x0', 'x1')], 0.07)
    fy = snapper([(w[k], w['x1'] - w['x0']) for w in W + p['add'] + N for k in ('y0', 'y1')], 0.07)
    allr = W + p['add'] + N + p['solids'] + [q for r in p['rooms'] for q in r['rects']]
    ox = min(q['x0'] for q in allr) - 2; oy = min(q['y0'] for q in allr) - 2; ox, oy = round(ox, 2), round(oy, 2)
    sh = (int((max(q['y1'] for q in allr) - oy + 2) * S), int((max(q['x1'] for q in allr) - ox + 2) * S))
    ix = lambda v: int(round((v - ox) * S)); iy = lambda v: int(round((v - oy) * S))
    def put(m, q, v=True, snap=True):
        x0, x1, y0, y1 = q['x0'], q['x1'], q['y0'], q['y1']
        if snap: x0, x1, y0, y1 = fx(x0), fx(x1), fy(y0), fy(y1)
        m[iy(y0):iy(y1), ix(x0):ix(x1)] = v
    wall = np.zeros(sh, bool); win = np.zeros(sh, bool)
    for q in W: put(wall, q)
    for a, b, c, d in p['cut']: wall[max(iy(b), 0):max(iy(d), 0), max(ix(a), 0):max(ix(c), 0)] = False
    for q in p['add']: put(wall, q)
    # windows: as thick as the wall they sit in
    wins = []
    for q in N:
        q = {**q, 'x0': round(fx(q['x0']), 2), 'x1': round(fx(q['x1']), 2), 'y0': round(fy(q['y0']), 2), 'y1': round(fy(q['y1']), 2)}
        if q['x1'] - q['x0'] < .03 or q['y1'] - q['y0'] < .03: continue
        wins.append(q); put(win, q, snap=False)
    solid = np.zeros(sh, bool)
    for q in p['solids']: put(solid, q)
    hard = wall | win | solid
    # close gaps up to 14 cm between pieces, along x and along y, then drop marks thinner than 5 cm
    pad = nd.binary_closing(hard, np.ones((1, 15))) | nd.binary_closing(hard, np.ones((15, 1)))
    wall2 = pad & ~win & ~solid
    thick = nd.binary_opening(wall2 | win | solid, np.ones((5, 5)))
    wall2 &= thick
    lab, n = nd.label(wall2 | win | solid)
    size = nd.sum_labels(np.ones(sh), lab, range(1, n + 1))
    for i, s in enumerate(size, 1):
        if s < 500: wall2[lab == i] = False                        # specks under 5 dm2
    hard = wall2 | win | solid
    # floors
    room = np.zeros(sh, np.int16)
    for i, r in enumerate(p['rooms'], 1):
        for q in r['rects']: put(room, q, i)
    core = p.get('core'); room[hard] = 0
    if core:                                                        # the stairs and the shafts have their own floors
        keep = [core['stairs']] + [l['shaft'] for l in core['lifts']]
        ck = np.zeros(sh, bool)
        for q in keep: put(ck, q, snap=False)
        room[ck] = 0
    else: ck = np.zeros(sh, bool)
    # drop the smallest crumbs of a room that sit apart from it
    for i, r in enumerate(p['rooms'], 1):
        l, n = nd.label(room == i)
        if n > 1:
            a = nd.sum_labels(np.ones(sh), l, range(1, n + 1))
            for k, s in enumerate(a, 1):
                if s < 1500 and s < a.max() / 4: room[l == k] = 0
    every = hard | (room > 0) | ck
    big = every
    for sz in ((1, 141), (141, 1)): big = big | nd.binary_closing(every, np.ones(sz))
    big = nd.binary_closing(every, np.ones((1, 141))) & nd.binary_closing(every, np.ones((141, 1))) | nd.binary_fill_holes(every)
    hole = big & ~every
    l, n = nd.label(hole)
    for i, sl in enumerate(nd.find_objects(l), 1):                  # each hole goes to the room it touches most
        a = slice(max(sl[0].start - 3, 0), sl[0].stop + 3), slice(max(sl[1].start - 3, 0), sl[1].stop + 3)
        c = l[a] == i; ring = nd.binary_dilation(c, iterations=2) & ~c
        t = np.bincount(room[a][ring], minlength=2); t[0] = 0
        if t.sum(): room[a][c] = t.argmax()
    # close leftover slits
    for i in range(1, len(p['rooms']) + 1):
        c = room == i
        if c.any():
            f = (nd.binary_closing(c, np.ones((1, 13))) | nd.binary_closing(c, np.ones((13, 1)))) & (room == 0) & ~hard & ~ck & big; room[f] = i
    # entrance doors: a gap in a wall line, 0.75-1.15 m wide, a common area on one side and an apartment on the other
    doors = []
    for ax in (0, 1):
        A = hard if ax == 0 else hard.T; Rm = room if ax == 0 else room.T
        gap = nd.binary_closing(A, np.ones((1, 137))) & ~A
        # only where the gap is no deeper than a wall
        lab = np.zeros(gap.shape, np.int32); cols = np.zeros(gap.shape, np.int32)
        c = np.zeros(gap.shape[1], int); up = np.zeros(gap.shape, np.int32)
        for j in range(gap.shape[0]): c = np.where(gap[j], c + 1, 0); up[j] = c
        c = np.zeros(gap.shape[1], int); dn = np.zeros(gap.shape, np.int32)
        for j in range(gap.shape[0] - 1, -1, -1): c = np.where(gap[j], c + 1, 0); dn[j] = c
        gap &= (up + dn - 1) <= 48
        l, n = nd.label(gap)
        for i, sl in enumerate(nd.find_objects(l), 1):
            y0, y1, x0, x1 = sl[0].start, sl[0].stop, sl[1].start, sl[1].stop
            if not (75 <= x1 - x0 <= 134 and 10 <= y1 - y0 <= 48) or (l[sl] == i).mean() < .7: continue
            g = lambda v: int(np.bincount(v.ravel()).argmax())
            ks = g(Rm[y0 - 25:y0 - 5, x0 + 10:x1 - 10]), g(Rm[y1 + 5:y1 + 25, x0 + 10:x1 - 10])
            if 0 in ks: continue
            us = [p['rooms'][k - 1]['unit'] for k in ks]
            if (us[0] is None) == (us[1] is None): continue
            r = (x0, y0, x1, y1) if ax == 0 else (y0, x0, y1, x1)
            doors.append(dict(x0=round(r[0] / S + ox, 2), y0=round(r[1] / S + oy, 2), x1=round(r[2] / S + ox, 2), y1=round(r[3] / S + oy, 2), axis='hv'[ax], unit=us[0] or us[1]))
    if core: doors.append({**core['door'], 'axis': 'h', 'unit': None})
    q = dict(p); q['walls'] = rects(wall2, ox, oy); q['windows'] = wins
    q['rooms'] = [{**r, 'rects': rects(room == i, ox, oy)} for i, r in enumerate(p['rooms'], 1)]
    q['doors'] = doors
    return q

if __name__ == '__main__':
    for f in sorted(os.listdir(D)):
        p = json.load(open(f'{D}/{f}')); k = f[5:-5]
        p['cut'] = STRAY.get(k, []); p['add'] = [dict(x0=a, y0=b, x1=c, y1=d) for a, b, c, d in MISSING.get(k, [])]
        q = clean(p) if 'R_' in f else p              # the two low buildings were drawn by hand and are clean
        for o in (p, q): o.pop('cut', 0); o.pop('add', 0)
        A = lambda P: round(sum((r['x1'] - r['x0']) * (r['y1'] - r['y0']) for r in P['walls']), 1)
        F = lambda P: round(sum((r['x1'] - r['x0']) * (r['y1'] - r['y0']) for m in P['rooms'] for r in m['rects']), 1)
        print(f, 'walls', len(p['walls']), '->', len(q['walls']), 'm2', A(p), A(q), '| floor rects', sum(len(r['rects']) for r in p['rooms']), '->', sum(len(r['rects']) for r in q['rooms']), 'm2', F(p), F(q), '| doors', [d['unit'] for d in q.get('doors', [])], flush=True)
        json.dump(q, open(f'{OUT}/{f}', 'w'), ensure_ascii=False, separators=(',', ':'))
