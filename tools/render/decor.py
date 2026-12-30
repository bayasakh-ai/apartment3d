# Lived-in details, on top of kit.py: cloth throws, patterned cushions and rugs, laid tables, trays, picture walls.
# Everything is modelled here; the pictures and patterns come from textiles.py.
def picture_mat(name, file, coords='UV', rough=0.95, bump_=0.25):
    m, n, L, b = nodes_mat(name)
    t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(PAINTINGS, file + '.jpg'), check_existing=True); t.extension = 'REPEAT'
    if coords != 'UV':
        tc = n.new('ShaderNodeTexCoord'); L.new(tc.outputs[coords], t.inputs['Vector'])
    L.new(t.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough
    if bump_: bump(n, L, b, noise(n, 320, 3), bump_, 0.002)
    return m


def add_uv(o, turn=False):
    """flat UVs from the shape seen from above, set before the cloth falls"""
    me = o.data; xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys); uv = me.uv_layers.new(name='UVMap')
    for l in me.loops:
        c = me.vertices[l.vertex_index].co; a, b = (c.x - x0) / (x1 - x0), (c.y - y0) / (y1 - y0); uv.data[l.index].uv = (b, a) if turn else (a, b)


def throw_over(name, x0, y0, x1, y1, z, m, over, turn=False, **kw):
    """a woven throw that falls over furniture; the pattern follows the cloth"""
    CUR[0] = C_DECOR
    global _uv_turn
    _uv_turn = turn
    fl = box('cloth floor', x0 - .5, y0 - .5, x1 + .5, y1 + .5, -0.05, 0.0, m)
    k = dict(thick=0.007, cell=0.022, stiff=1.2, puff=0.0, frames=60); k.update(kw)
    o = drape(name, x0, y0, x1, y1, z, m, list(over) + [fl], **k)
    bpy.data.objects.remove(fl)
    return o


def cushion_on(x, y, z, w, m, face, lean=20, seed=0, h=0.17, twist=0):
    """a filled square cushion leaning on a sofa or chair back. face = the way it looks (x+, x-, y+, y-)"""
    CUR[0] = C_DECOR
    o = soft_pillow(x, y, z, w, w, h, m, 0, 0, seed)
    turn = {'y+': 180, 'y-': 0, 'x+': 90, 'x-': -90}[face]       # plan directions: y+ is south
    turn = {'x+': 90, 'x-': -90, 'y+': 0, 'y-': 180}[face]
    o.rotation_mode = 'XYZ'
    o.rotation_euler = (math.radians(90 - lean), 0, math.radians(turn + twist))
    o.location.z = z + w / 2 * math.cos(math.radians(lean)) + 0.02
    return o


def lathe(name, x, y, z, prof, m, seg=40, c=None):
    """a turned object from its outline [(radius, height), ...]"""
    bm = bmesh.new(); rings = []
    for r, h in prof:
        rings.append([bm.verts.new((r * math.cos(2 * math.pi * k / seg), r * math.sin(2 * math.pi * k / seg), h)) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    if prof[0][0] > 1e-4: bm.faces.new(rings[0][::-1])
    if prof[-1][0] > 1e-4: bm.faces.new(rings[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    try: me.set_sharp_from_angle(angle=math.radians(50))
    except Exception: pass
    o = bpy.data.objects.new(name, me); o.location = (*P(x, y), z); (c or CUR[0]).objects.link(o)
    return o


def plate(x, y, z, r, m): return lathe('plate', x, y, z, [(0, .004), (r * .62, .004), (r * .72, .008), (r, .02), (r, .024), (r * .7, .013), (r * .6, .009), (0, .009)], m)
def bowl(x, y, z, r, h, m, nm='bowl'): return lathe(nm, x, y, z, [(0, 0), (r * .45, 0), (r * .5, h * .06), (r * .85, h * .5), (r, h), (r * .95, h), (r * .8, h * .52), (r * .45, h * .14), (0, h * .1)], m)


def cup(x, y, z, m, rot=0, drink=True, saucer=True):
    if saucer: lathe('saucer', x, y, z, [(0, .002), (.035, .002), (.068, .012), (.068, .015), (.034, .006), (0, .006)], m); z += .006
    lathe('cup', x, y, z, [(0, 0), (.024, 0), (.032, .02), (.038, .062), (.035, .062), (.029, .022), (.02, .006), (0, .006)], m)
    a = math.radians(rot); tube('cup handle', [(x + math.cos(a) * d, y + math.sin(a) * d, z + h) for d, h in ((.034, .05), (.052, .048), (.056, .034), (.047, .022), (.031, .02))], .0035, m)
    if drink: cyl('coffee', x, y, z + .05, .002, .033, coffee_m, verts=32)


coffee_m = mat('coffee', (0.07, 0.03, 0.015), 0.08)
wax = mat('candle wax', (0.92, 0.87, 0.77), 0.5)
flame = emit('candle flame', (1.0, 0.55, 0.18), 22)
paper_m = mat('paper', (0.9, 0.88, 0.83), 0.85)
linen_napkin = fabric('linen napkin', (0.62, 0.38, 0.26))
steel_cut = mat('cutlery', (0.75, 0.73, 0.69), 0.22, 1.0)
wicker = rattan('wicker', (0.58, 0.42, 0.25))
FRUIT = [mat('orange', (0.86, 0.36, 0.06), 0.45), mat('apple', (0.55, 0.07, 0.05), 0.3), mat('pear', (0.60, 0.58, 0.16), 0.42), mat('lemon', (0.88, 0.68, 0.10), 0.42)]


def candle(x, y, z, h=.09, r=.03, m=None, lit=True):
    if m: lathe('candle dish', x, y, z, [(0, 0), (r * 1.6, 0), (r * 1.75, .014), (r * 1.6, .014), (r * 1.5, .005), (0, .005)], m); z += .005
    cyl('candle', x, y, z, h, r, wax, verts=32); cyl('wick', x, y, z + h, .008, .001, black_m, verts=8)
    if lit: ball('flame', x, y, z + h + .017, .0045, .0045, .012, flame)


def fruit_bowl(x, y, z, r, m):
    bowl(x, y, z, r, r * .55, m, 'fruit bowl'); rnd = random.Random(3)
    spots = [(math.cos(a) * r * .5, math.sin(a) * r * .5, r * .34) for a in (0.3, 1.6, 2.9, 4.1, 5.3)] + [(0, 0, r * .34), (r * .22, .02, r * .72), (-r * .24, -.02, r * .7)]
    for k, (a, b, h) in enumerate(spots):
        q = .036 + rnd.uniform(-.003, .004); f = FRUIT[k % 4]
        ball('fruit', x + a, y + b, z + h + q * .4, q, q, q * (1.18 if k % 4 == 2 else .94), f)
        tube('stalk', [(x + a, y + b, z + h + q * 1.2), (x + a + .003, y + b, z + h + q * 1.2 + .016)], .0013, twig)


def setting(x, y, z, a, plate_m, bowl_m):
    """plate, bowl, napkin, cutlery and a glass; a = direction (degrees) from the table's middle to the guest"""
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); at = lambda out, side: (x + c * out - s * side, y + s * out + c * side)
    plate(x, y, z, .128, plate_m); bowl(x, y, z + .009, .07, .045, bowl_m)
    nap = []
    for side, w, l_, nm in ((.165, .012, .19, 'knife'), (-.165, .014, .19, 'fork')):
        px, py = at(0, side); o = box(nm, px - l_ / 2, py - w / 2, px + l_ / 2, py + w / 2, z + (.006 if nm == 'fork' else 0), z + (.009 if nm == 'fork' else .003), steel_cut, bevel=.001); o.rotation_euler.z = -math.radians(a)
    px, py = at(0, -.165); o = box('napkin', px - .1, py - .035, px + .1, py + .035, z, z + .006, linen_napkin, bevel=.002); o.rotation_euler.z = -math.radians(a)
    gx, gy = at(-.13, .15); lathe('water glass', gx, gy, z, [(0, 0), (.028, 0), (.034, .1), (.0325, .1), (.027, .008), (0, .008)], glass_thin('glassware', (0.95, 0.97, 0.96), 0.12))


def open_book(x, y, z, rot=0):
    """an open book lying flat, pages slightly curved"""
    bm = bmesh.new(); g = []
    for i in range(21):
        u = -1 + i / 10; h = .002 + .02 * math.sin(min(1, abs(u) * 1.15) * math.pi) * (1 - abs(u) * .3) + .008 * (1 - abs(u))
        g.append([bm.verts.new((u * .15, v, h)) for v in (-.11, .11)])
    for a, b in zip(g, g[1:]): bm.faces.new((a[0], b[0], b[1], a[1]))
    me = bpy.data.meshes.new('open book'); bm.to_mesh(me); bm.free(); me.materials.append(paper_m)
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new('open book', me); o.location = (*P(x, y), z + .004); o.rotation_euler.z = math.radians(rot); CUR[0].objects.link(o)
    cv = box('book cover', x - .156, y - .114, x + .156, y + .114, z, z + .004, BOOK_MATS[1]); cv.rotation_euler.z = math.radians(rot)


def tray(x, y, z, r, m):
    lathe('tray', x, y, z, [(0, 0), (r, 0), (r, .028), (r - .008, .028), (r - .008, .008), (0, .008)], m, 64); return z + .008


def basket(x, y, r, h, m, rolls=()):
    """a woven floor basket with rolled blankets standing in it"""
    CUR[0] = C_DECOR
    lathe('basket', x, y, 0, [(0, .004), (r * .82, .004), (r * .97, h * .35), (r, h * .7), (r * .93, h), (r * .89, h), (r * .95, h * .68), (r * .9, h * .3), (r * .75, .02), (0, .02)], m, 56)
    for a in (0, math.pi): tube('basket handle', [(x + math.cos(a) * r * .93, y + d, h + e) for d, e in ((-.05, -.02), (-.045, .045), (0, .065), (.045, .045), (.05, -.02))], .008, m)
    for (dx, dy, top, q, mm, sd) in rolls:
        lathe('rolled blanket', x + dx, y + dy, .05, [(0, 0), (q, 0), (q * 1.03, top * .5), (q, top - .03), (q * .8, top), (q * .72, top - .012), (q * .6, top - .002), (q * .5, top - .014), (q * .38, top - .002), (q * .25, top - .014), (0, top - .006)], mm, 36)


def photo_frame(x, y, z, w, h, file, rot, frame_m, lean=10):
    """a small framed picture standing on furniture, looking towards rot degrees (0 = east, 90 = south on the plan)"""
    objs = []
    root = bpy.data.objects.new('photo frame', None); CUR[0].objects.link(root); root.location = (*P(x, y), z)
    def part(nm, a, b, c, m):
        bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = nm; o.scale = a; o.location = b; o.data.materials.append(m); link(o); o.parent = root; return o
    part('photo frame edge', (.014, w, h), (0, 0, h / 2), None, frame_m)
    part('photo mount', (.002, w - .02, h - .02), (.0075, 0, h / 2), None, paper_m)
    me = bpy.data.meshes.new('photo'); a, b = w / 2 - .03, h / 2 - .03; me.from_pydata([(.0092, -a, h / 2 - b), (.0092, a, h / 2 - b), (.0092, a, h / 2 + b), (.0092, -a, h / 2 + b)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for i, co in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[i].uv = co
    me.materials.append(picture_mat('photo ' + file, file, bump_=0)); o = bpy.data.objects.new('photo', me); CUR[0].objects.link(o); o.parent = root
    root.rotation_euler = (0, -math.radians(lean), -math.radians(rot))


def pattern_rug(name, x0, y0, x1, y1, file):
    CUR[0] = C_DECOR
    m = picture_mat(name, file, 'Generated', 1.0, 0.6)
    return box(name, x0, y0, x1, y1, 0.003, 0.018, m, bevel=0.005)


def leafy(x, y, z, h, n_, m, spread=.5, seed=1, leaf=.05):
    """a few leafy stems (eucalyptus-like) for a vase"""
    rnd = random.Random(seed); bx, by = P(x, y); bm = bmesh.new()
    for k in range(n_):
        a = rnd.uniform(0, 6.283); t = rnd.uniform(.35, 1) * spread; H_ = h * rnd.uniform(.75, 1.1); pts = []
        for j in range(9):
            f = j / 8; pts.append(mathutils.Vector((bx + math.cos(a) * t * H_ * f ** 1.7, by + math.sin(a) * t * H_ * f ** 1.7, z + H_ * f * (1 - .12 * f))))
        cu = bpy.data.curves.new('stem', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .0016; sp = cu.splines.new('POLY'); sp.points.add(8)
        for q, v in zip(sp.points, pts): q.co = (*v, 1)
        o = bpy.data.objects.new('stem', cu); cu.materials.append(twig); CUR[0].objects.link(o)
        for j in range(2, 9):
            for side in (1, -1):
                d = (pts[j] - pts[j - 1]).normalized(); w = d.cross(mathutils.Vector((0, 0, 1))); w = (w.normalized() if w.length > .1 else mathutils.Vector((1, 0, 0))); w.rotate(mathutils.Quaternion(d, rnd.uniform(-.9, .9) + j * 1.3)); w *= side
                L_ = leaf * rnd.uniform(.75, 1.15) * (1.15 - .4 * j / 8); u = (w * .85 + d * .5).normalized(); nrm = u.cross(d).normalized(); s_ = nrm.cross(u); p0 = pts[j]
                ring = [p0, p0 + u * L_ * .35 + s_ * L_ * .3, p0 + u * L_ * .75 + s_ * L_ * .27 - nrm * L_ * .06, p0 + u * L_ - nrm * L_ * .12, p0 + u * L_ * .75 - s_ * L_ * .27 - nrm * L_ * .06, p0 + u * L_ * .35 - s_ * L_ * .3]
                bm.faces.new([bm.verts.new(v) for v in ring])
    me = bpy.data.meshes.new('leaves'); bm.to_mesh(me); bm.free(); me.materials.append(m); o = bpy.data.objects.new('leaves', me); CUR[0].objects.link(o)


def slim_lamp(x, y, h, m, shade_r=.19, energy=26):
    """a floor lamp with a linen shade"""
    CUR[0] = C_DECOR
    cyl('floor lamp foot', x, y, 0, .018, .14, m, verts=64); cyl('floor lamp pole', x, y, .018, h - .3, .009, m, verts=20)
    lathe('floor lamp shade', x, y, h - .3, [(shade_r, 0), (shade_r * .8, .27), (shade_r * .79, .27), (shade_r * .99, 0)], sheer_mat('linen shade', (0.95, 0.89, 0.78), 0.88), 64)
    CUR[0] = C_LIGHT
    bpy.ops.object.light_add(type='POINT', location=(*P(x, y), h - .16)); l = bpy.context.object; link(l); l.data.energy = energy; l.data.color = WARM; l.data.shadow_soft_size = .07


def toy_blocks(x, y, z, seed=2):
    """wooden building blocks left by a child"""
    CUR[0] = C_DECOR; rnd = random.Random(seed); cs = [mat(f'block {i}', c, .55) for i, c in enumerate(((.72, .30, .18), (.85, .62, .28), (.36, .46, .38), (.80, .70, .55), (.30, .40, .52)))]
    for k, (dx, dy, dz) in enumerate(((0, 0, 0), (.055, .004, 0), (.028, 0, .046), (.15, .07, 0), (-.09, .09, 0), (.08, -.11, 0), (.19, -.02, 0))):
        o = box('toy block', x + dx - .022, y + dy - .022, x + dx + .022, y + dy + .022, z + dz, z + dz + .044, cs[k % 5], bevel=.003); o.rotation_euler.z = rnd.uniform(-.7, .7) if k > 2 else rnd.uniform(-.12, .12)


def laid_throw(name, path, a0, a1, m, axis='x', seed=1, wave=.006, fringe=True, slant=.03):
    """a throw laid over furniture along a side view. path = [(x or y, height), ...]; a0..a1 = its width on the other axis.
    The cloth keeps to the shape below it, with soft folds and tassels, so it can never slide off."""
    CUR[0] = C_DECOR
    V = mathutils.Vector; pts = [V((p[0], p[1])) for p in path]
    for _ in range(3):                                             # round the corners
        q = [pts[0]]
        for a, b in zip(pts, pts[1:]): q += [a.lerp(b, .2), a.lerp(b, .8)]
        pts = q + [pts[-1]]
    L_ = [0]
    for a, b in zip(pts, pts[1:]): L_.append(L_[-1] + (b - a).length)
    T = L_[-1]; n_ = max(24, int(T / .015)); w_ = max(12, int(abs(a1 - a0) / .015)); rnd = random.Random(seed); ph = [rnd.uniform(0, 6.28) for _ in range(6)]
    def at(s):
        k = next((i for i in range(1, len(L_)) if L_[i] >= s), len(L_) - 1); f = (s - L_[k - 1]) / max(1e-6, L_[k] - L_[k - 1]); return pts[k - 1].lerp(pts[k], f)
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); g = []; ends = {0: [], n_: []}
    for i in range(n_ + 1):
        s = T * i / n_; p = at(s); d = (at(min(T, s + .01)) - at(max(0, s - .01))).normalized(); nr = V((-d.y, d.x)); row = []
        for j in range(w_ + 1):
            v = j / w_; hang = abs(d.y)
            off = .006 + wave * (1 + math.sin(v * 21 + ph[0] + s * 2.2)) * (.35 + .9 * hang) + .003 * (1 + math.sin(v * 47 + ph[1] - s * 5))
            side = a0 + (a1 - a0) * v + slant * math.sin(s * 1.9 + ph[2]) + .006 * math.sin(s * 13 + ph[3] + v * 3)
            q = p + nr * off; co = (*P(q.x, side), q.y) if axis == 'x' else (*P(side, q.x), q.y); row.append(bm.verts.new(co))
            if i in ends: ends[i].append((co, -d if i == 0 else d))
        g.append(row)
    for i in range(n_):
        for j in range(w_):
            f = bm.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1])); f.smooth = True
            for l, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): l[uvl].uv = (b / w_ * abs(a1 - a0) / .9, a / n_ * T / .9)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m); o = bpy.data.objects.new(name, me); CUR[0].objects.link(o)
    s = o.modifiers.new('Thickness', 'SOLIDIFY'); s.thickness = .006; s.offset = 0
    if fringe:
        for lst in ends.values():
            for co, d in lst[::2]:
                cu = bpy.data.curves.new('tassel', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .0022; sp = cu.splines.new('POLY'); sp.points.add(2); sw = rnd.uniform(-.008, .008)
                dx = (d.x, 0) if axis == 'x' else (0, -d.x)
                for q, t in zip(sp.points, (0, .5, 1)): q.co = (co[0] + dx[0] * .05 * t + sw * t, co[1] + dx[1] * .05 * t + sw * t, co[2] + d.y * .05 * t, 1)
                cu.materials.append(m); f = bpy.data.objects.new('tassel', cu); CUR[0].objects.link(f)
    return o
