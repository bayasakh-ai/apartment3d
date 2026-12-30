# Rebuilds the cut walls of a baked apartment (web_model.py's output) so that they look like a drawn dollhouse plan:
# one joined white top instead of hundreds of strips, outer walls and shafts trimmed to a thin even wall, white sides
# without slits, and nothing left of the neighbours' walls. The furnished rooms themselves are not touched.
#   python3 clean_walls.py <in.glb> <out.glb> <slot> <origin x> <origin y> [preview.png]
import json, os, subprocess, sys, tempfile
import numpy as np
import shapely, shapely.prepared, shapely.geometry.polygon
from shapely.geometry import Polygon, box, LineString
from shapely.ops import unary_union
SRC, OUT, SLOT, OX, OY = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), float(sys.argv[5])
THIN = .13        # what stays of a wall that has no room of this apartment behind it
SLIT = .11        # openings up to twice this are cracks, not doors
TOP, PIT = 2.815, 2.45
REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')
CLI = '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli'
tmp = tempfile.mkdtemp()
IMPORTS = """import fs from 'fs'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dequantize, prune, weld, meshopt } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
await MeshoptDecoder.ready; await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const [src, dir, out] = process.argv.slice(2)
const doc = await io.read(src)
"""
def node(name, code, *args):
    f = f'{CLI}/{name}.mjs'; open(f, 'w').write(IMPORTS + code); subprocess.run(['node', f, *map(os.path.abspath, args)], check=True)

# ---- read the model
node('walls_read', """await doc.transform(dequantize())
const list = []
for (const n of doc.getRoot().listNodes()) {
  const m = n.getMesh(); if (!m || !/^(apartment|cap|glass\\d+$)/.test(n.getName())) continue
  const p = m.listPrimitives()[0], a = p.getAttribute('POSITION'), M = n.getWorldMatrix(), P = new Float32Array(a.getCount() * 3), v = []
  for (let k = 0; k < a.getCount(); k++) { a.getElement(k, v); for (let c = 0; c < 3; c++) P[k * 3 + c] = M[c] * v[0] + M[4 + c] * v[1] + M[8 + c] * v[2] + M[12 + c] }
  const U = p.getAttribute('TEXCOORD_0'); if (U && n.getName().startsWith('apartment')) { const w = new Float32Array(U.getCount() * 2), e = []; for (let k = 0; k < U.getCount(); k++) { U.getElement(k, e); w[k * 2] = e[0]; w[k * 2 + 1] = e[1] } fs.writeFileSync(`${dir}/uv.f32`, Buffer.from(w.buffer)) }
  fs.writeFileSync(`${dir}/${list.length}.pos`, Buffer.from(P.buffer)); fs.writeFileSync(`${dir}/${list.length}.idx`, Buffer.from(Uint32Array.from(p.getIndices().getArray()).buffer)); list.push(n.getName())
}
fs.writeFileSync(`${dir}/list.json`, JSON.stringify(list))
""", SRC, tmp)
tris, glass = {}, []
for i, n in enumerate(json.load(open(f'{tmp}/list.json'))):
    P = np.fromfile(f'{tmp}/{i}.pos', np.float32).reshape(-1, 3); T = np.fromfile(f'{tmp}/{i}.idx', np.uint32).reshape(-1, 3)
    if n.startswith('glass'):
        if P[:, 1].max() > 2.3 and P[:, 1].min() < .3 and np.ptp(P[:, [0, 2]], axis=0).max() > 1.2: glass.append(box(P[:, 0].min(), P[:, 2].min(), P[:, 0].max(), P[:, 2].max()))
    else:
        tris['cap' if n.startswith('cap') else 'apartment'] = P[T]
        if n.startswith('apartment'): UV = np.fromfile(f'{tmp}/uv.f32', np.float32).reshape(-1, 2)[T]

# ---- the shape of the walls seen from above
plan = json.load(open(f'{REPO}/src/data/real/plan_1R_typ.json'))
rooms = unary_union([box(r['x0'] - OX, r['y0'] - OY, r['x1'] - OX, r['y1'] - OY) for q in plan['rooms'] if q.get('unit') == SLOT for r in q['rects']]).buffer(.02, join_style=2)
wide = lambda g, d: g.buffer(d, join_style=2, mitre_limit=3)
zone = wide(rooms, THIN)
# everything is square to the plan, so the shapes are worked out on a 5 mm grid
import cv2
R = .005; bx, by = zone.bounds[0] - .5, zone.bounds[1] - .5
SHAPE = (int((zone.bounds[3] - by + .5) / R), int((zone.bounds[2] - bx + .5) / R))
def grid(g):
    m = np.zeros(SHAPE, np.uint8)
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type != 'Polygon' or p.is_empty: continue
        q = lambda r: np.round((np.array(r.coords)[:, :2] - [bx, by]) / R).astype(np.int32)
        cv2.fillPoly(m, [q(p.exterior)] + [q(h) for h in p.interiors], 1)
    return m
sq = lambda d: np.ones((int(round(d / R)) | 1,) * 2, np.uint8)
close = lambda m, d: cv2.morphologyEx(m, cv2.MORPH_CLOSE, sq(d), borderValue=0)
opened = lambda m, d: cv2.morphologyEx(m, cv2.MORPH_OPEN, sq(d), borderValue=0)
def shapes(m, hole):
    c, h = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE); out = []
    pt = lambda q: q[:, 0] * R + [bx, by]
    for k, q in enumerate(c):
        if h[0][k][3] != -1 or len(q) < 4: continue
        g = Polygon(pt(q)).buffer(0); n = h[0][k][2]
        while n != -1:
            if len(c[n]) > 3 and Polygon(pt(c[n])).area > hole: g = g.difference(Polygon(pt(c[n])).buffer(0))
            n = h[0][n][0]
        out += [x for x in getattr(g, 'geoms', [g]) if x.area > .004]
    return unary_union([wide(x, R / 2) for x in out]) if out else Polygon()
rect = lambda r, d=0: box(r['x0'] - OX - d, r['y0'] - OY - d, r['x1'] - OX + d, r['y1'] - OY + d)
inroom, allowed = grid(rooms), grid(zone)
allowed = close(allowed, .2)      # a narrow hollow between two of our walls is filled, not left open
cap = grid(unary_union([Polygon(t[:, [0, 2]]).buffer(.002, join_style=2) for t in tris['cap']]))
drawn = grid(unary_union([rect(r) for r in plan['walls'] + plan['windows']])) & allowed & (1 - inroom)
drawn = opened(drawn, .06)
# wardrobes and cabinets that reach the ceiling are furniture, not wall
built = opened(cap & cv2.erode(inroom, sq(.08)), .14)
built = cv2.dilate(built, sq(.1)) & cap & inroom
cap &= 1 - built
m = cap | drawn
m = close(m, 2 * SLIT) | (close(m, .36) & (1 - inroom))      # cracks everywhere, hollows only where nobody walks
m = opened(m & allowed & (1 - built), .025)
walls, built = shapes(m, .03), shapes(built, .001)

# ---- square corners: a small piece missing where two walls meet is filled, a small bump is taken off
_t = tris['apartment']; _n = np.cross(_t[:, 1] - _t[:, 0], _t[:, 2] - _t[:, 0]); _l = np.linalg.norm(_n, axis=1); _m = _t.mean(1)
things = _m[(np.abs(_n[:, 1]) > .5 * _l) & (_m[:, 1] > .12) & (_m[:, 1] < 2.6)][:, [0, 2]]       # tops of furniture
free = lambda g: not shapely.contains_xy(g.buffer(-.02), things[:, 0], things[:, 1]).any()
shaved, filled, skip = [], [], set()
def corners(g):
    for p in getattr(g, 'geoms', [g]):
        p = shapely.geometry.polygon.orient(p.simplify(.004), 1)
        for ring in (p.exterior, *p.interiors):
            q = np.array(ring.coords)[:-1]; n = len(q)
            if n < 4: continue
            e = np.roll(q, -1, 0) - q; L = np.linalg.norm(e, axis=1); turn = np.roll(e, 1, 0)[:, 0] * e[:, 1] - np.roll(e, 1, 0)[:, 1] * e[:, 0]
            for i in range(n):
                a, b = L[i - 1], L[i]
                if turn[i] < 0 and (min(a, b) < .27 and max(a, b) < .46 or min(a, b) < .075 and max(a, b) < 1.7): yield 1, box(*np.minimum(q[i - 1], q[(i + 1) % n]), *np.maximum(q[i - 1], q[(i + 1) % n]))
                if turn[i] > 0 and turn[(i + 1) % n] > 0 and b < .5:
                    d = min(L[i - 1], L[(i + 1) % n])
                    if d < .085:
                        o = -e[i - 1] / L[i - 1] * d; c = np.array([q[i], q[(i + 1) % n], q[i] + o, q[(i + 1) % n] + o]); yield -1, box(*c.min(0), *c.max(0))
for _ in range(150):
    for sign, r in corners(walls):
        key = (sign, *np.round(r.bounds, 3))
        if key in skip or r.area < 1e-5: continue
        skip.add(key)
        if sign > 0 and (not free(r) or r.intersection(built).area > 1e-4): continue
        walls = wide(wide(walls.union(r) if sign > 0 else walls.difference(r), .001), -.001).simplify(.004); (filled if sign > 0 else shaved).append(r); break
    else: break
walls = unary_union([Polygon(p.exterior, [h for h in p.interiors if wide(Polygon(h), -.05).area > .01]) for p in getattr(walls, 'geoms', [walls])])
print('   corners filled', len(filled), 'bumps taken off', len(shaved))
# closed hollows between the walls (shafts) get a floor a little below the top
hull = unary_union([Polygon(p.exterior) for p in getattr(walls, 'geoms', [walls])])
rest = hull.difference(walls)
pits = [q for q in getattr(rest, 'geoms', [rest]) if not q.is_empty and q.intersection(rooms).area < .3 * q.area and q.area > .02]
print(SLOT, 'top pieces', len(tris['cap']), '->', len(getattr(walls, 'geoms', [walls])), 'shafts', [round(q.area, 2) for q in pits], 'built-in', round(built.area, 2))

# ---- triangles
V, C = [], []
def add(t, c): V.extend(t); C.extend([c] * 3)
def flat(g, y, c):
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type != 'Polygon' or p.area < 1e-5: continue
        for t in shapely.constrained_delaunay_triangles(p).geoms:
            q = np.array(t.exterior.coords)[:3]; s = (q[1] - q[0])[0] * (q[2] - q[0])[1] - (q[1] - q[0])[1] * (q[2] - q[0])[0]
            if s > 0: q = q[::-1]
            add([(x, y, z) for x, z in q], c)
hexc = lambda h: [((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)]
flat(walls, TOP, hexc('#f1efea'))
flat(built, TOP - .008, hexc('#b8a78f'))
for q in pits: flat(q.buffer(.02), PIT, hexc('#c9c5bd'))
win = unary_union([wide(g, .3) for g in glass if g.distance(rooms) < .4] + [rect(r, .04) for r in plan['windows'] if rect(r).distance(rooms) < .1])
# the new sides take the colour of the baked wall beside them
from PIL import Image as _I
LIGHT = np.asarray(_I.open(os.path.join(os.environ['LIGHT'], 'light.jpg')).convert('RGB')) / 255.
_nn = _n / np.maximum(_l[:, None], 1e-12); up = (np.abs(_nn[:, 1]) < .05) & shapely.contains_xy(wide(rooms, .06), _m[:, 0], _m[:, 2]) & (_l > 2e-3)
FT, FN, FU = _t[up], _nn[up], UV[up]
def tone(x, z, y, nx, nz, half):
    """colour of the nearest baked wall that faces the same way, looked up beside this spot"""
    c = np.nonzero((FN[:, 0] * nx + FN[:, 2] * nz) > .97)[0]
    if not len(c): return None
    off = (FT[c, 0, 0] - x) * nx + (FT[c, 0, 2] - z) * nz; c = c[np.abs(off) < .32]
    if not len(c): return None
    s = (FT[c][:, :, 0] - x) * -nz + (FT[c][:, :, 2] - z) * nx; h = FT[c][:, :, 1]
    d = (s[:, 1] - s[:, 0]) * (h[:, 2] - h[:, 0]) - (s[:, 2] - s[:, 0]) * (h[:, 1] - h[:, 0]); d = np.where(np.abs(d) < 1e-9, 1e-9, d)
    hits = []
    for r in (0, half + .05, half + .12, half + .2, half + .3, half + .45):
        for k in ((r, -r) if r else (0,)):
            u = ((k - s[:, 0]) * (h[:, 2] - h[:, 0]) - (s[:, 2] - s[:, 0]) * (y - h[:, 0])) / d; v = ((s[:, 1] - s[:, 0]) * (y - h[:, 0]) - (k - s[:, 0]) * (h[:, 1] - h[:, 0])) / d
            for w in np.nonzero((u > .01) & (v > .01) & (u + v < .99))[0]:
                q = FU[c[w], 0] + u[w] * (FU[c[w], 1] - FU[c[w], 0]) + v[w] * (FU[c[w], 2] - FU[c[w], 0])
                px = LIGHT[int(np.clip(q[1], 0, .9999) * LIGHT.shape[0]), int(np.clip(q[0], 0, .9999) * LIGHT.shape[1])]
                if px.sum() > .25: hits.append(px); break
    if not hits: return None
    px = sorted(hits, key=lambda q: q.sum())[(len(hits) + 1) // 2 if len(hits) > 1 else 0]      # not the dark line of an old corner
    return [((a + .055) / 1.055) ** 2.4 if a > .04 else a / 12.92 for a in px]
changed = unary_union([wide(r, .035) for r in filled + shaved]) if filled + shaved else Polygon()
def side(ring, out=.012):
    c = list(ring.coords)
    for a, b in zip(c, c[1:]):
        l = LineString([a, b])
        if l.length < 1e-4: continue
        dx, dz = (b[0] - a[0]) / l.length, (b[1] - a[1]) / l.length; nx, nz = dz, -dx          # outwards (rings run with the wall on their left)
        shade = hexc('#dcd9d2' if abs(dx) < abs(dz) else '#cfccc4')
        inner = rooms.distance(shapely.Point((a[0] + b[0]) / 2 + nx * .1, (a[1] + b[1]) / 2 + nz * .1)) < .05
        for g, low, new_ in ((l.difference(win).difference(changed), .02, 0), (l.difference(win).intersection(changed), .02, 1), (l.intersection(win), 2.56, 0)):
            for s in getattr(g, 'geoms', [g]):
                if s.is_empty or s.length < 1e-4 or s.geom_type != 'LineString': continue
                m_ = max(1, int(np.ceil(s.length / .45))) if inner else 1; P = [s.interpolate(k / m_, normalized=True).coords[0] for k in range(m_ + 1)]
                ys = [low, .5, 1., 1.5, 2., 2.4, TOP] if inner and low < .1 else [low, TOP]
                for (x0, z0), (x1, z1) in zip(P, P[1:]):
                    mx, mz, half = (x0 + x1) / 2, (z0 + z1) / 2, np.hypot(x1 - x0, z1 - z0) / 2
                    # a squared corner is a real, visible face: it stands flush with the baked walls
                    k = out + .002 if new_ and inner else 0
                    e0, e1 = [out + .002 if k and min(np.hypot(X - a[0], Z - a[1]), np.hypot(X - b[0], Z - b[1])) < 1e-3 else 0 for X, Z in ((x0, z0), (x1, z1))]
                    ax, az, bx, bz = x0 + nx * k - dx * e0, z0 + nz * k - dz * e0, x1 + nx * k + dx * e1, z1 + nz * k + dz * e1
                    col = [tone(mx, mz, min(max(y, .12), 2.7), nx, nz, half) or shade for y in ys] if inner else [shade] * len(ys)
                    for q, y0 in enumerate(ys[:-1]):
                        y1 = ys[q + 1]; A, B, D, E = (ax, y0, az), (bx, y0, bz), (bx, y1, bz), (ax, y1, az); c0, c1 = col[q], col[q + 1]
                        V.extend((A, B, D, A, D, E)); C.extend((c0, c0, c1, c0, c1, c1))
core = wide(walls, -.012)                                               # just behind the baked faces: seen only through cracks
for p in getattr(core, 'geoms', [core]):
    p = shapely.geometry.polygon.orient(p, 1)
    for r in (p.exterior, *p.interiors): side(r)
np.array(V, np.float32).tofile(f'{tmp}/walls.pos'); np.array(C, np.float32).tofile(f'{tmp}/walls.col')

# ---- what stays of the baked mesh: everything in and around the rooms
t = tris['apartment']; mid = t.mean(1)
near = wide(rooms, THIN - .006); near = near.union(unary_union([wide(g, .14) for g in glass if g.distance(rooms) < .4]))
nv = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); nv /= np.maximum(np.linalg.norm(nv, axis=1, keepdims=True), 1e-12)
c_in = shapely.contains_xy(near, t[:, :, 0].ravel(), t[:, :, 2].ravel()).reshape(-1, 3)
keep = shapely.contains_xy(near, mid[:, 0], mid[:, 2]) & c_in.all(1)
if shaved: near = near.difference(unary_union([wide(r, .006) for r in shaved])); c_in = shapely.contains_xy(near, t[:, :, 0].ravel(), t[:, :, 2].ravel()).reshape(-1, 3); keep = shapely.contains_xy(near, mid[:, 0], mid[:, 2]) & c_in.all(1)
# faces buried inside a wall are never seen
deep = wide(walls, -.02)
if filled: deep = deep.union(unary_union([wide(r, .012) for r in filled]).intersection(wide(walls, -.004)))
bury = shapely.contains_xy(deep.buffer(1e-4), t[:, :, 0].ravel(), t[:, :, 2].ravel()).reshape(-1, 3).all(1) & shapely.contains_xy(deep, mid[:, 0], mid[:, 2])
keep &= ~bury
# pieces that cross the edge are cut there: each new corner is a mix of the three old ones (index, weights)
new = []
def cut(poly, f, lim, sgn):
    out = []
    for a, b in zip(poly, poly[1:] + poly[:1]):
        da, db = sgn * (f(a) - lim), sgn * (f(b) - lim)
        if da >= 0: out.append(a)
        if (da > 0) != (db > 0) and abs(da - db) > 1e-12: k = da / (da - db); out.append(a + (b - a) * k)
    return out
vis = near.difference(deep)
for k in np.nonzero(~keep & ~bury)[0]:
    q = t[k][:, [0, 2]]; W3 = [np.eye(3)[c] for c in range(3)]; found = []
    if q[:, 0].max() - q[:, 0].min() < .002 and q[:, 1].max() - q[:, 1].min() < .002: continue
    if abs(nv[k, 1]) < .05:                                             # an upright face: cut it to the stretch that lies inside
        d = max(((q[1] - q[0]), (q[2] - q[1]), (q[0] - q[2])), key=lambda v: v @ v); d = d / np.linalg.norm(d); at = q @ d
        a, b = q[at.argmin()], q[at.argmax()]; seg = LineString([a, b]).intersection(vis)
        for g in getattr(seg, 'geoms', [seg]):
            if g.is_empty or g.geom_type != 'LineString' or g.length < .004: continue
            lo, hi = sorted(np.array(g.coords)[[0, -1]] @ d); f = lambda w: w @ at
            r = cut(cut(W3, f, lo, 1), f, hi, -1)
            if len(r) > 2: found.append(r)
    elif abs(nv[k, 1]) > .5:                                            # a flat one
        P = Polygon(q); g0 = P.intersection(vis) if P.is_valid else Polygon(); M = np.linalg.inv(np.c_[q, np.ones(3)].T) if P.area > 1e-8 else None
        for g in getattr(g0, 'geoms', [g0]):
            if M is None or g.geom_type != 'Polygon' or g.area < 1e-5: continue
            for h in shapely.constrained_delaunay_triangles(g).geoms:
                c = np.array(h.exterior.coords)[:3]; r = [M @ [*v, 1] for v in c]
                if np.linalg.det(np.array(r)) < 0: r = r[::-1]
                found.append(r)
    elif shapely.contains_xy(near, *mid[k][[0, 2]]): found.append(W3)
    for r in found:
        for n in range(1, len(r) - 1): new.append((k, r[0], r[n], r[n + 1]))
np.nonzero(keep)[0].astype(np.uint32).tofile(f'{tmp}/keep.idx')
np.array([[k, *a, *b, *c] for k, a, b, c in new], np.float32).reshape(-1, 10).tofile(f'{tmp}/new.f32')
print('   baked triangles kept', int(keep.sum()), 'of', len(t), 'cut', len(new))
json.dump([[g.bounds, bool(g.distance(rooms) < .4)] for g in glass], open(f'{tmp}/glass.json', 'w'))
node('walls_write', """const root = doc.getRoot(), buf = root.listBuffers()[0], f32 = (n) => new Float32Array(fs.readFileSync(`${dir}/${n}`).buffer.slice(0))
await doc.transform(dequantize())
const rd = (n, T) => { const b = fs.readFileSync(`${dir}/${n}`); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }
const glass = JSON.parse(fs.readFileSync(`${dir}/glass.json`)); let scene = root.listScenes()[0]
for (const n of root.listNodes()) {
  const name = n.getName(), m = n.getMesh(); if (!m) continue
  if (name.startsWith('cap') || /^walls/.test(name)) { n.dispose(); continue }
  const p = m.listPrimitives()[0]
  if (name.startsWith('apartment')) {
    const old = p.getIndices().getArray(), k = rd('keep.idx', Uint32Array)
    let I = new Uint32Array(k.length * 3)
    k.forEach((t, i) => { for (let c = 0; c < 3; c++) I[i * 3 + c] = old[t * 3 + c] })
    const N = rd('new.f32', Float32Array), cnt = N.length / 10, base = p.getAttribute('POSITION').getCount(), all = new Uint32Array(I.length + cnt * 3)
    all.set(I); for (let i = 0; i < cnt * 3; i++) all[I.length + i] = base + i
    for (const sem of p.listSemantics()) {
      const a = p.getAttribute(sem), z = a.getElementSize(), arr = new Float32Array((base + cnt * 3) * z), v = [[], [], []], e = []
      for (let i = 0; i < base; i++) { a.getElement(i, e); for (let c = 0; c < z; c++) arr[i * z + c] = e[c] }
      for (let i = 0; i < cnt; i++) {
        for (let c = 0; c < 3; c++) a.getElement(old[N[i * 10] * 3 + c], v[c])
        for (let q = 0; q < 3; q++) for (let c = 0; c < z; c++) arr[(base + i * 3 + q) * z + c] = v[0][c] * N[i * 10 + 1 + q * 3] + v[1][c] * N[i * 10 + 2 + q * 3] + v[2][c] * N[i * 10 + 3 + q * 3]
      }
      p.setAttribute(sem, doc.createAccessor().setType(a.getType()).setArray(arr).setBuffer(buf))
    }
    I = all
    p.setIndices(doc.createAccessor().setType('SCALAR').setArray(I).setBuffer(buf))
  }
}
const P = rd('walls.pos', Float32Array), C = rd('walls.col', Float32Array), I = Uint32Array.from({ length: P.length / 3 }, (_, i) => i)
const prim = doc.createPrimitive().setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(P).setBuffer(buf)).setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(C).setBuffer(buf)).setIndices(doc.createAccessor().setType('SCALAR').setArray(I).setBuffer(buf)).setMaterial(doc.createMaterial('walls'))
scene.addChild(doc.createNode('walls').setMesh(doc.createMesh('walls').addPrimitive(prim)))
await doc.transform(weld(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
await io.write(out, doc)
""", SRC, tmp, OUT)
if len(sys.argv) > 6:
    from PIL import Image, ImageDraw
    b = zone.bounds; S = 90; im = Image.new('RGB', (int((b[2] - b[0]) * S) + 40, int((b[3] - b[1]) * S) + 40), '#334'); d = ImageDraw.Draw(im)
    X = lambda r: [((x - b[0]) * S + 20, (z - b[1]) * S + 20) for x, z in r.coords]
    for p in getattr(rooms, 'geoms', [rooms]): d.polygon(X(p.exterior), fill='#8a7a66')
    m = Image.new('L', im.size); q = ImageDraw.Draw(m)
    for p in getattr(walls, 'geoms', [walls]):
        q.polygon(X(p.exterior), fill=255)
        for h in p.interiors: q.polygon(X(h), fill=0)
    im.paste('#f1efea', mask=m)
    for p in pits: d.polygon(X(p.exterior), fill='#777')
    for p in getattr(built, 'geoms', [built]):
        if not p.is_empty: d.polygon(X(p.exterior), fill='#b8a78f')
    for g in glass: d.rectangle([*X(g.exterior)[3], *X(g.exterior)[1]] if 0 else [min(x for x, _ in X(g.exterior)), min(y for _, y in X(g.exterior)), max(x for x, _ in X(g.exterior)), max(y for _, y in X(g.exterior))], outline='#3af')
    im.save(sys.argv[6])
