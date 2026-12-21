# Type E living room, "warm minimal" style kit, built from the real floor plan.
# python3 style_living.py <out.png> <width> <samples> [photo|pano] [save.blend]
# Room on the plan: x 24.1..28.56, y 5.75..9.6 (north wall y 5.75, TV/south wall y 9.6, window wall x 28.6)
import bpy, bmesh, json, math, random, sys, mathutils

OUT, W, SAMPLES = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
VIEW = sys.argv[4] if len(sys.argv) > 4 else 'photo'
SAVE = sys.argv[5] if len(sys.argv) > 5 else None
PLAN = '/home/claude/apartment3d/src/data/real/plan_1R_typ.json'
FURN = '/home/claude/furn'
CX, CY = 26.35, 7.7
BOX = (15.5, -0.5, 31.5, 13.0)
H = 2.8
FLOOR_Z = 24.0
RX0, RY0, RX1, RY1 = 24.1, 5.75, 28.56, 9.6   # living room inner faces
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
P = lambda x, y: (x - CX, -(y - CY))


def col(name):
    c = bpy.data.collections.new(name)
    sc.collection.children.link(c)
    return c


C_ARCH = col('Architecture')
C_KIT = col('Style kit (built-ins)')
C_DECOR = col('Decor')
C_FURN = col('Furniture - replace with BlenderKit')
C_LIGHT = col('Lights')
CUR = [C_ARCH]


def link(o):
    for c in o.users_collection:
        c.objects.unlink(o)
    CUR[0].objects.link(o)
    return o


def nodes_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes['Principled BSDF']


def mat(name, color, rough=0.5, metal=0.0, **kw):
    m, n, L, b = nodes_mat(name)
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    for k, v in kw.items():
        b.inputs[k].default_value = v
    return m


def emit(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    n.remove(n['Principled BSDF'])
    e = n.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = (*color, 1)
    e.inputs['Strength'].default_value = strength
    m.node_tree.links.new(e.outputs[0], n['Material Output'].inputs[0])
    return m


def box(name, x0, y0, x1, y1, z0, z1, m, bevel=0.0):
    a, b = P(x0, y0), P(x1, y1)
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.name = name
    o.scale = (abs(b[0] - a[0]), abs(b[1] - a[1]), z1 - z0)
    o.location = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (z0 + z1) / 2)
    o.data.materials.append(m)
    if bevel:
        bpy.ops.object.transform_apply(scale=True)
        bv = o.modifiers.new('bevel', 'BEVEL')
        bv.width = bevel
        bv.segments = 3
        bpy.ops.object.shade_smooth() if hasattr(bpy.ops.object, 'shade_smooth') else None
    return link(o)


def cyl(name, x, y, z0, h, r, m, verts=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=(*P(x, y), z0 + h / 2))
    o = bpy.context.object
    o.name = name
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    return link(o)


def inside(r):
    return r['x1'] > BOX[0] and r['x0'] < BOX[2] and r['y1'] > BOX[1] and r['y0'] < BOX[3]


def pos_xy(n, L):
    g = n.new('ShaderNodeNewGeometry')
    s = n.new('ShaderNodeSeparateXYZ')
    L.new(g.outputs['Position'], s.inputs[0])
    return s


def math_(n, L, op, a, b=None):
    m = n.new('ShaderNodeMath')
    m.operation = op
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            m.inputs[i].default_value = v
        else:
            L.new(v, m.inputs[i])
    return m.outputs[0]


# ======================= materials =======================
WARM = (1.0, 0.78, 0.55)      # ~2900 K LED
# plaster walls: warm off-white with a faint trowel texture
plaster, n, L, b = nodes_mat('plaster')
nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3.0; nz.inputs['Detail'].default_value = 8
cr = n.new('ShaderNodeValToRGB')
cr.color_ramp.elements[0].color = (0.66, 0.62, 0.57, 1); cr.color_ramp.elements[1].color = (0.71, 0.67, 0.62, 1)
L.new(nz.outputs['Fac'], cr.inputs[0]); L.new(cr.outputs[0], b.inputs['Base Color'])
bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.04
nz2 = n.new('ShaderNodeTexNoise'); nz2.inputs['Scale'].default_value = 40
L.new(nz2.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
b.inputs['Roughness'].default_value = 0.85

ceiling = mat('ceiling', (0.74, 0.72, 0.69), 0.9)

# feature wall: warm cream micro-cement panels
panel_m, n, L, b = nodes_mat('microcement')
nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.6; nz.inputs['Detail'].default_value = 10; nz.inputs['Roughness'].default_value = 0.65
cr = n.new('ShaderNodeValToRGB')
cr.color_ramp.elements[0].color = (0.55, 0.50, 0.44, 1); cr.color_ramp.elements[1].color = (0.63, 0.58, 0.52, 1)
L.new(nz.outputs['Fac'], cr.inputs[0]); L.new(cr.outputs[0], b.inputs['Base Color'])
b.inputs['Roughness'].default_value = 0.7
gap_m = mat('panel gap', (0.25, 0.22, 0.19), 0.8)

# porcelain floor tiles 1200 x 600, soft stone pattern, gentle gloss
tile, n, L, b = nodes_mat('porcelain tile')
s = pos_xy(n, L)
u = math_(n, L, 'DIVIDE', s.outputs['X'], 1.2)
v = math_(n, L, 'DIVIDE', s.outputs['Y'], 0.6)
row = math_(n, L, 'FLOOR', v)
half = math_(n, L, 'MULTIPLY', math_(n, L, 'MODULO', row, 2.0), 0.5)
us = math_(n, L, 'ADD', u, half)
fu, fv = math_(n, L, 'FRACT', us), math_(n, L, 'FRACT', v)
gu = math_(n, L, 'MINIMUM', fu, math_(n, L, 'SUBTRACT', 1.0, fu))
gv = math_(n, L, 'MINIMUM', fv, math_(n, L, 'SUBTRACT', 1.0, fv))
grout = math_(n, L, 'MAXIMUM', math_(n, L, 'LESS_THAN', math_(n, L, 'MULTIPLY', gu, 1.2), 0.0024), math_(n, L, 'LESS_THAN', math_(n, L, 'MULTIPLY', gv, 0.6), 0.0024))
tid = math_(n, L, 'ADD', math_(n, L, 'FLOOR', us), math_(n, L, 'MULTIPLY', row, 17.0))
wn = n.new('ShaderNodeTexWhiteNoise'); wn.noise_dimensions = '1D'
L.new(tid, wn.inputs['W'])
stone = n.new('ShaderNodeTexNoise'); stone.inputs['Scale'].default_value = 1.4; stone.inputs['Detail'].default_value = 12; stone.inputs['Distortion'].default_value = 0.6
vein = n.new('ShaderNodeTexWave'); vein.wave_type = 'BANDS'; vein.inputs['Scale'].default_value = 0.7; vein.inputs['Distortion'].default_value = 9; vein.inputs['Detail'].default_value = 6
mixs = n.new('ShaderNodeMix'); mixs.data_type = 'FLOAT'; mixs.inputs['Factor'].default_value = 0.45
L.new(stone.outputs['Fac'], mixs.inputs['A']); L.new(wn.outputs['Value'], mixs.inputs['B'])
vr = n.new('ShaderNodeValToRGB')
vr.color_ramp.elements[0].position = 0.3
vr.color_ramp.elements[0].color = (0.56, 0.52, 0.47, 1); vr.color_ramp.elements[1].color = (0.64, 0.60, 0.55, 1)
L.new(mixs.outputs['Result'], vr.inputs[0])
vmask = n.new('ShaderNodeValToRGB')
vmask.color_ramp.elements[0].position = 0.9; vmask.color_ramp.elements[1].position = 0.97
vmask.color_ramp.elements[0].color = (0, 0, 0, 1); vmask.color_ramp.elements[1].color = (1, 1, 1, 1)
L.new(vein.outputs['Fac'], vmask.inputs[0])
vm = n.new('ShaderNodeMix'); vm.data_type = 'RGBA'
L.new(vmask.outputs[0], vm.inputs['Factor']); L.new(vr.outputs[0], vm.inputs['A'])
vm.inputs['B'].default_value = (0.72, 0.70, 0.66, 1)
gm = n.new('ShaderNodeMix'); gm.data_type = 'RGBA'
L.new(grout, gm.inputs['Factor']); L.new(vm.outputs['Result'], gm.inputs['A'])
gm.inputs['B'].default_value = (0.36, 0.33, 0.30, 1)
L.new(gm.outputs['Result'], b.inputs['Base Color'])
rr = n.new('ShaderNodeMapRange')
L.new(grout, rr.inputs['Value']); rr.inputs['To Min'].default_value = 0.09; rr.inputs['To Max'].default_value = 0.6
L.new(rr.outputs['Result'], b.inputs['Roughness'])
bpm = n.new('ShaderNodeBump'); bpm.inputs['Strength'].default_value = 0.3; bpm.inputs['Distance'].default_value = 0.002
inv = math_(n, L, 'SUBTRACT', 1.0, grout)
L.new(inv, bpm.inputs['Height']); L.new(bpm.outputs[0], b.inputs['Normal'])

# light oak veneer for shelves and the console
oak, n, L, b = nodes_mat('light oak')
tc = n.new('ShaderNodeTexCoord')
wv = n.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.bands_direction = 'X'
wv.inputs['Scale'].default_value = 14; wv.inputs['Distortion'].default_value = 3; wv.inputs['Detail'].default_value = 3; wv.inputs['Detail Scale'].default_value = 1.5
L.new(tc.outputs['Object'], wv.inputs['Vector'])
orr = n.new('ShaderNodeValToRGB')
orr.color_ramp.elements[0].color = (0.40, 0.28, 0.18, 1); orr.color_ramp.elements[1].color = (0.50, 0.37, 0.25, 1)
L.new(wv.outputs['Fac'], orr.inputs[0]); L.new(orr.outputs[0], b.inputs['Base Color'])
b.inputs['Roughness'].default_value = 0.45
frame_m = mat('frame', (0.12, 0.12, 0.13), 0.4, 0.6)
black_glass = mat('tv screen', (0.005, 0.005, 0.006), 0.05, 0.0, **{'Coat Weight': 1.0})
ceramic_w = mat('ceramic white', (0.85, 0.83, 0.79), 0.35)
ceramic_s = mat('ceramic sand', (0.60, 0.50, 0.40), 0.6)
ceramic_d = mat('ceramic dark', (0.12, 0.11, 0.10), 0.5)
brass = mat('brushed brass', (0.78, 0.60, 0.35), 0.35, 1.0)
twig = mat('dried branch', (0.33, 0.25, 0.17), 0.8)
glow_strip = emit('LED strip', WARM, 45)
cove_m = emit('cove LED', WARM, 220)

# glass: thin, light goes straight through, reflection only
glass_m = bpy.data.materials.new('glass')
glass_m.use_nodes = True
gn = glass_m.node_tree.nodes
gn.remove(gn['Principled BSDF'])
gl = gn.new('ShaderNodeBsdfGlass'); gl.inputs['Roughness'].default_value = 0.0
tr = gn.new('ShaderNodeBsdfTransparent')
mx = gn.new('ShaderNodeMixShader')
fr = gn.new('ShaderNodeFresnel'); fr.inputs['IOR'].default_value = 1.45
glass_m.node_tree.links.new(fr.outputs[0], mx.inputs[0])
glass_m.node_tree.links.new(tr.outputs[0], mx.inputs[1])
glass_m.node_tree.links.new(gl.outputs[0], mx.inputs[2])
glass_m.node_tree.links.new(mx.outputs[0], gn['Material Output'].inputs[0])

# sheer curtain: lets light through, glows softly
sheer = bpy.data.materials.new('sheer curtain')
sheer.use_nodes = True
sn = sheer.node_tree.nodes
sn.remove(sn['Principled BSDF'])
t1 = sn.new('ShaderNodeBsdfTranslucent'); t1.inputs['Color'].default_value = (0.95, 0.93, 0.89, 1)
d1 = sn.new('ShaderNodeBsdfDiffuse'); d1.inputs['Color'].default_value = (0.93, 0.91, 0.87, 1)
tp = sn.new('ShaderNodeBsdfTransparent')
m1 = sn.new('ShaderNodeMixShader'); m1.inputs[0].default_value = 0.4
sheer.node_tree.links.new(d1.outputs[0], m1.inputs[1]); sheer.node_tree.links.new(t1.outputs[0], m1.inputs[2])
m2 = sn.new('ShaderNodeMixShader'); m2.inputs[0].default_value = 0.5
sheer.node_tree.links.new(m1.outputs[0], m2.inputs[1]); sheer.node_tree.links.new(tp.outputs[0], m2.inputs[2])
sheer.node_tree.links.new(m2.outputs[0], sn['Material Output'].inputs[0])

# ======================= shell from the plan =======================
plan = json.load(open(PLAN))
x0, y0, x1, y1 = BOX
box('floor', x0, y0, x1, y1, -0.2, 0, tile)
box('ceiling', x0, y0, x1, y1, H, H + 0.25, ceiling)
for i, w in enumerate(plan['walls']):
    if inside(w) and min(w['x1'] - w['x0'], w['y1'] - w['y0']) >= 0.05:
        box(f'wall{i}', w['x0'], w['y0'], w['x1'], w['y1'], 0, H, plaster)
for i, s_ in enumerate(plan.get('solids', [])):
    if inside(s_):
        box(f'solid{i}', s_['x0'], s_['y0'], s_['x1'], s_['y1'], 0, H, plaster)
portals = []
for i, w in enumerate(plan['windows']):
    if not inside(w):
        continue
    head, t = 2.55, 0.06
    box(f'sill{i}', w['x0'], w['y0'], w['x1'], w['y1'], 0, 0.04, frame_m)
    box(f'head{i}', w['x0'], w['y0'], w['x1'], w['y1'], head, H, plaster)
    if w['axis'] == 'v':
        xm = (w['x0'] + w['x1']) / 2
        box(f'glass{i}', xm - 0.006, w['y0'], xm + 0.006, w['y1'], 0.04, head, glass_m)
        nm = max(1, round((w['y1'] - w['y0']) / 1.0))
        for k in range(nm + 1):
            yy = w['y0'] + (w['y1'] - w['y0']) * k / nm
            box(f'mul{i}_{k}', xm - t / 2, yy - t / 2, xm + t / 2, yy + t / 2, 0.04, head, frame_m)
        box(f'tr{i}', xm - t / 2, w['y0'], xm + t / 2, w['y1'], head - t, head, frame_m)
    else:
        ym = (w['y0'] + w['y1']) / 2
        box(f'glass{i}', w['x0'], ym - 0.006, w['x1'], ym + 0.006, 0.04, head, glass_m)
        nm = max(1, round((w['x1'] - w['x0']) / 1.0))
        for k in range(nm + 1):
            xx = w['x0'] + (w['x1'] - w['x0']) * k / nm
            box(f'mul{i}_{k}', xx - t / 2, ym - t / 2, xx + t / 2, ym + t / 2, 0.04, head, frame_m)
        box(f'tr{i}', w['x0'], ym - t / 2, w['x1'], ym + t / 2, head - t, head, frame_m)
    portals.append(w)
ground_m = mat('ground', (0.36, 0.38, 0.33), 0.95)
box('ground', -40 + CX, -40 + CY, 80 + CX, 80 + CY, -FLOOR_Z - 0.1, -FLOOR_Z, ground_m)
box('balcony_slab', 28.6, 1.9, 30.4, 10.2, -0.25, 0, mat('balcony', (0.62, 0.6, 0.57), 0.8))

# ======================= style kit =======================
CUR[0] = C_KIT
# 1. dropped ceiling island with a hidden LED cove all round
IX0, IY0, IX1, IY1 = RX0 + 0.38, RY0 + 0.38, RX1 - 0.38, RY1 - 0.38
DROP = 0.14
box('ceiling island', IX0, IY0, IX1, IY1, H - DROP - 0.06, H - DROP + 0.04, ceiling)
for nm_, a in [('n', (IX0, IY0 - 0.02, IX1, IY0)), ('s', (IX0, IY1, IX1, IY1 + 0.02)), ('w', (IX0 - 0.02, IY0, IX0, IY1)), ('e', (IX1, IY0, IX1 + 0.02, IY1))]:
    box(f'cove LED {nm_}', *a, H - DROP + 0.03, H - DROP + 0.05, cove_m)
# skirting
skirt = mat('skirting', (0.80, 0.76, 0.71), 0.5)
for a in [(25.3, RY0, RX1, RY0 + 0.012), (RX0, 8.0, RX0 + 0.012, 8.0)]:
    pass

# 2. TV feature wall on the south wall: micro-cement panels with shadow gaps
PD = 0.04                      # panel depth
PY = RY1 - PD                  # panel face
xs = [25.05 + k * 0.6 for k in range(0, 9)]
for k in range(len(xs) - 1):
    a, b_ = xs[k] + 0.004, min(xs[k + 1] - 0.004, RX1)
    if a >= RX1:
        break
    box(f'wall panel {k}', a, PY, b_, RY1, 0, H, panel_m)
box('panel gaps', 25.05, PY + 0.01, RX1, RY1, 0, H, gap_m)

# 3. lit shelf niche between the wall's west end and the panels
NX0, NX1, ND = RX0 + 0.02, 25.03, 0.34
NY = RY1 - ND
box('niche back', NX0, RY1 - 0.02, NX1, RY1, 0, H, panel_m)
box('niche side', NX1 - 0.03, NY, NX1, RY1, 0, H, panel_m)
box('niche base', NX0, NY, NX1, RY1, 0, 0.42, panel_m)
shelves = [0.42, 0.88, 1.32, 1.76, 2.2]
for k, z in enumerate(shelves[1:]):
    box(f'shelf {k}', NX0, NY, NX1 - 0.03, RY1 - 0.02, z, z + 0.035, oak)
for k, z in enumerate(shelves):
    # LED strip hidden under the front of each shelf, lighting the shelf below
    zz = z - 0.004 if k else 2.62
    if k:
        box(f'shelf LED {k}', NX0 + 0.01, NY + 0.02, NX1 - 0.04, NY + 0.03, zz - 0.006, zz, glow_strip)
box('niche top LED', NX0 + 0.01, NY + 0.02, NX1 - 0.04, NY + 0.03, 2.6, 2.606, glow_strip)
box('niche top', NX0, NY, NX1, RY1, 2.606, H - DROP + 0.04, panel_m)

# 4. floating oak console with an LED glow underneath, TV above
CX0, CX1 = 25.45, 27.95
box('console', CX0, PY - 0.38, CX1, PY, 0.24, 0.52, oak, bevel=0.004)
box('console LED', CX0 + 0.05, PY - 0.1, CX1 - 0.05, PY - 0.09, 0.235, 0.24, glow_strip)
TVX = (CX0 + CX1) / 2
box('tv', TVX - 0.72, PY - 0.035, TVX + 0.72, PY - 0.005, 1.0, 1.82, black_glass, bevel=0.003)

# ======================= decor =======================
CUR[0] = C_DECOR
book_cols = [(0.82, 0.79, 0.72), (0.55, 0.47, 0.38), (0.25, 0.24, 0.23), (0.70, 0.64, 0.55), (0.9, 0.88, 0.84), (0.42, 0.38, 0.33)]
bmats = [mat(f'book {i}', c, 0.7) for i, c in enumerate(book_cols)]


def books(x, y, z, n_, lean=False):
    xx = x
    for k in range(n_):
        w_ = random.uniform(0.022, 0.04)
        h_ = random.uniform(0.19, 0.25)
        d_ = random.uniform(0.15, 0.19)
        box(f'book', xx, y - d_, xx + w_, y, z, z + h_, random.choice(bmats), bevel=0.002)
        xx += w_ + 0.002
    return xx


def stack(x, y, z, n_):
    zz = z
    for k in range(n_):
        t_ = random.uniform(0.025, 0.04)
        w_ = random.uniform(0.17, 0.22)
        box('book flat', x, y - 0.16, x + w_, y, zz, zz + t_, random.choice(bmats), bevel=0.002)
        zz += t_
    return zz


def vase(x, y, z, h, r, m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=(*P(x, y), z + h / 2))
    o = bpy.context.object
    o.scale = (1, 1, h / (2 * r))
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    o.name = 'vase'
    return link(o)


def branches(x, y, z, n_=7, height=0.9):
    for k in range(n_):
        cu = bpy.data.curves.new('branch', 'CURVE')
        cu.dimensions = '3D'
        cu.bevel_depth = 0.003
        sp = cu.splines.new('BEZIER')
        pts = 4
        sp.bezier_points.add(pts - 1)
        ang = random.uniform(0, 2 * math.pi)
        tilt = random.uniform(0.15, 0.45)
        hh = height * random.uniform(0.7, 1.1)
        bx, by = P(x, y)
        for j, bpt in enumerate(sp.bezier_points):
            f = j / (pts - 1)
            r_ = tilt * hh * f * f
            co = (bx + math.cos(ang) * r_ + random.uniform(-0.02, 0.02), by + math.sin(ang) * r_ + random.uniform(-0.02, 0.02), z + hh * f)
            bpt.co = co
            bpt.handle_left_type = bpt.handle_right_type = 'AUTO'
        o = bpy.data.objects.new('dried branch', cu)
        o.data.materials.append(twig)
        CUR[0].objects.link(o)
        # little side twigs
        for j in range(3):
            f = random.uniform(0.45, 0.9)
            cu2 = bpy.data.curves.new('twig', 'CURVE'); cu2.dimensions = '3D'; cu2.bevel_depth = 0.0018
            sp2 = cu2.splines.new('POLY'); sp2.points.add(1)
            r_ = tilt * hh * f * f
            sx, sy, sz = bx + math.cos(ang) * r_, by + math.sin(ang) * r_, z + hh * f
            a2 = ang + random.uniform(-1.2, 1.2)
            ln = random.uniform(0.08, 0.18)
            sp2.points[0].co = (sx, sy, sz, 1)
            sp2.points[1].co = (sx + math.cos(a2) * ln, sy + math.sin(a2) * ln, sz + ln * 0.8, 1)
            o2 = bpy.data.objects.new('twig', cu2); o2.data.materials.append(twig); CUR[0].objects.link(o2)


# shelf styling
sy_ = RY1 - 0.03
books(NX0 + 0.05, sy_, 0.42 + 0.035 + 0.0, 0) if False else None
books(NX0 + 0.06, sy_, 0.88 + 0.035, 9)
vase(NX1 - 0.2, sy_ - 0.12, 0.88 + 0.035, 0.24, 0.07, ceramic_w)
stack(NX0 + 0.08, sy_, 1.32 + 0.035, 4)
vase(NX0 + 0.42, sy_ - 0.1, 1.32 + 0.035, 0.16, 0.08, ceramic_s)
books(NX0 + 0.25, sy_, 1.76 + 0.035, 6)
vase(NX0 + 0.12, sy_ - 0.1, 1.76 + 0.035, 0.2, 0.05, ceramic_d)
top = stack(NX0 + 0.3, sy_, 2.2 + 0.035, 3)
vase(NX0 + 0.4, sy_ - 0.09, top, 0.1, 0.05, ceramic_w)
books(NX0 + 0.06, sy_, 0.42, 0)
vase(NX0 + 0.25, sy_ - 0.14, 0.42, 0.3, 0.11, ceramic_s)
# console styling: books, a bowl and a vase of dried branches at the window end
stack(CX0 + 0.12, PY - 0.05, 0.52, 3)
cyl('bowl', CX0 + 0.55, PY - 0.2, 0.52, 0.05, 0.11, ceramic_d)
vase(CX1 - 0.25, PY - 0.2, 0.52, 0.34, 0.09, ceramic_w)
branches(CX1 - 0.25, PY - 0.2, 0.8, 8, 0.95)
# a tall floor vase with branches in the corner by the window
vase(RX1 - 0.35, RY1 - 0.35, 0.0, 0.62, 0.15, ceramic_s)
branches(RX1 - 0.35, RY1 - 0.35, 0.55, 9, 1.35)

# a large abstract art print on the west wall (earthy shapes on canvas)
art, n, L, b = nodes_mat('art print')
tcx = n.new('ShaderNodeTexCoord')
vor = n.new('ShaderNodeTexVoronoi'); vor.inputs['Scale'].default_value = 2.2
L.new(tcx.outputs['Generated'], vor.inputs['Vector'])
ar = n.new('ShaderNodeValToRGB')
ar.color_ramp.interpolation = 'CONSTANT'
ar.color_ramp.elements[0].color = (0.62, 0.52, 0.42, 1)
ar.color_ramp.elements[1].position = 0.55; ar.color_ramp.elements[1].color = (0.80, 0.74, 0.65, 1)
e3 = ar.color_ramp.elements.new(0.8); e3.color = (0.30, 0.22, 0.17, 1)
L.new(vor.outputs['Distance'], ar.inputs[0]); L.new(ar.outputs[0], b.inputs['Base Color'])
b.inputs['Roughness'].default_value = 0.9
box('art frame', RX0 + 0.02, 6.6, RX0 + 0.05, 7.6, 1.0, 2.25, frame_m)
box('art canvas', RX0 + 0.05, 6.64, RX0 + 0.055, 7.56, 1.04, 2.21, art)
# rug
rug_m, n, L, b = nodes_mat('wool rug')
nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 220
rr2 = n.new('ShaderNodeValToRGB')
rr2.color_ramp.elements[0].color = (0.40, 0.37, 0.33, 1); rr2.color_ramp.elements[1].color = (0.50, 0.47, 0.42, 1)
L.new(nz.outputs['Fac'], rr2.inputs[0]); L.new(rr2.outputs[0], b.inputs['Base Color'])
bb = n.new('ShaderNodeBump'); bb.inputs['Strength'].default_value = 0.5
L.new(nz.outputs['Fac'], bb.inputs['Height']); L.new(bb.outputs[0], b.inputs['Normal'])
b.inputs['Roughness'].default_value = 1.0
box('rug', 25.0, 6.55, 27.5, 8.55, 0, 0.012, rug_m, bevel=0.004)

# sheer curtains along the balcony glazing, gathered in soft folds
def curtain(name, ya, yb, xw, folds_per_m=8, amp=0.035):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    nx = int((yb - ya) * folds_per_m * 8)
    nz_ = 2
    verts = []
    for i in range(nx + 1):
        f = i / nx
        yy = ya + (yb - ya) * f
        xx = xw + amp * math.sin(f * (yb - ya) * folds_per_m * 2 * math.pi)
        col_ = []
        for j in range(nz_ + 1):
            zz = 0.015 + (H - 0.03) * j / nz_
            col_.append(bm.verts.new((*P(xx, yy), zz)))
        verts.append(col_)
    for i in range(nx):
        for j in range(nz_):
            bm.faces.new((verts[i][j], verts[i + 1][j], verts[i + 1][j + 1], verts[i][j + 1]))
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.data.materials.append(sheer)
    for p in o.data.polygons:
        p.use_smooth = True
    CUR[0].objects.link(o)


curtain('curtain left', 6.3, 7.25, RX1 - 0.16)
curtain('curtain right', 8.45, 9.45, RX1 - 0.16)

# ======================= furniture (placeholders) =======================
CUR[0] = C_FURN


def place(name, x, y, rot_deg, z=0.0):
    before = set(bpy.data.objects)
    files = {'sofa_01': 'Sofa_01_4k.gltf', 'armchair_01': 'ArmChair_01_4k.gltf', 'coffee_table_round_01': 'coffee_table_round_01_4k.gltf',
             'modern_wooden_cabinet': 'modern_wooden_cabinet_4k.gltf', 'modern_ceiling_lamp_01': 'modern_ceiling_lamp_01_4k.gltf'}
    bpy.ops.import_scene.gltf(filepath=f'{FURN}/m_{name}/{files[name]}')
    new = [o for o in bpy.data.objects if o not in before]
    root = bpy.data.objects.new(name, None)
    C_FURN.objects.link(root)
    for o in new:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        C_FURN.objects.link(o)
        if o.parent is None:
            o.parent = root
    root.location = (*P(x, y), z)
    root.rotation_euler = (0, 0, math.radians(rot_deg))
    return root


place('sofa_01', 26.2, 6.15, 0)
place('coffee_table_round_01', 26.2, 7.55, 0)
place('armchair_01', 24.85, 7.45, -75)

# ======================= lights =======================
CUR[0] = C_LIGHT
world = bpy.data.worlds.new('sky')
sc.world = world
world.use_nodes = True
wn_ = world.node_tree.nodes
sky = wn_.new('ShaderNodeTexSky')
for t_ in ('MULTIPLE_SCATTERING', 'NISHITA', 'SINGLE_SCATTERING'):
    try:
        sky.sky_type = t_
        break
    except TypeError:
        pass
sky.sun_elevation = math.radians(22)
sky.sun_rotation = math.radians(115)   # late-morning sun from the east, just grazing the glazing
try:
    sky.altitude = 1350
except Exception:
    pass
bgn = wn_['Background']
bgn.inputs['Strength'].default_value = 0.45
world.node_tree.links.new(sky.outputs[0], bgn.inputs[0])

# recessed downlights in the island, washing the TV wall and the sofa wall
dl_m = emit('downlight', WARM, 15)
for (x, y) in [(25.6, IY1 - 0.15), (26.9, IY1 - 0.15), (25.6, IY0 + 0.15), (26.9, IY0 + 0.15)]:
    cyl('downlight', x, y, H - DROP - 0.062, 0.003, 0.035, dl_m)
    bpy.ops.object.light_add(type='SPOT', location=(*P(x, y), H - DROP - 0.07))
    l = bpy.context.object
    link(l)
    l.data.energy = 90
    l.data.color = WARM
    l.data.spot_size = math.radians(70)
    l.data.spot_blend = 0.6
    l.data.shadow_soft_size = 0.02
    l.rotation_euler = (0, 0, 0)
for i, w in enumerate(portals):
    xm, ym = (w['x0'] + w['x1']) / 2, (w['y0'] + w['y1']) / 2
    bpy.ops.object.light_add(type='AREA', location=(*P(xm, ym), 1.3))
    a = bpy.context.object
    link(a)
    a.data.shape = 'RECTANGLE'
    try:
        a.data.cycles.is_portal = True
    except Exception:
        a.data.is_portal = True
    if w['axis'] == 'v':
        a.data.size, a.data.size_y = (w['y1'] - w['y0']), 2.5
        a.rotation_euler = (math.radians(90), 0, math.radians(-90 if xm > CX else 90))
    else:
        a.data.size, a.data.size_y = (w['x1'] - w['x0']), 2.5
        a.rotation_euler = (math.radians(90), 0, 0 if ym > CY else math.radians(180))

# ======================= cameras =======================
def camera(name, loc, target=None, lens=20, pano=False):
    cd = bpy.data.cameras.new(name)
    co = bpy.data.objects.new(name, cd)
    sc.collection.objects.link(co)
    co.location = loc
    if pano:
        cd.type = 'PANO'
        try:
            cd.panorama_type = 'EQUIRECTANGULAR'
        except Exception:
            cd.cycles.panorama_type = 'EQUIRECTANGULAR'
        co.rotation_euler = (math.radians(90), 0, math.radians(-90))
    else:
        cd.lens = lens
        # level camera (straight verticals) + lens shift, like an architectural photo
        d = mathutils.Vector(target) - mathutils.Vector(loc)
        yaw = math.atan2(d.y, d.x) - math.pi / 2
        co.rotation_euler = (math.radians(90), 0, yaw)
        cd.shift_y = -0.05
    return co


cam_photo = camera('Camera photo', (*P(28.15, 6.15), 1.25), (*P(24.9, 9.2), 1.25), lens=17)
cam_pano = camera('Camera 360', (*P(26.1, 8.0), 1.4), pano=True)
sc.camera = cam_pano if VIEW == 'pano' else cam_photo
if VIEW == 'pano':
    sc.render.resolution_x, sc.render.resolution_y = W, W // 2
else:
    sc.render.resolution_x, sc.render.resolution_y = W, W * 2 // 3

# ======================= render settings =======================
sc.render.engine = 'CYCLES'
sc.cycles.device = 'GPU'   # the Mac's M1 graphics; falls back to CPU here
sc.cycles.samples = SAMPLES
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = 0.02
sc.cycles.use_denoising = True
try:
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
except Exception:
    pass
sc.cycles.max_bounces = 10
sc.cycles.diffuse_bounces = 5
sc.cycles.glossy_bounces = 4
sc.cycles.transparent_max_bounces = 12
sc.cycles.caustics_reflective = False
sc.cycles.caustics_refractive = False
sc.cycles.blur_glossy = 1.0
sc.cycles.sample_clamp_indirect = 8
sc.view_settings.view_transform = 'AgX'
try:
    sc.view_settings.look = 'AgX - Base Contrast'
except Exception:
    pass
sc.view_settings.exposure = -0.2
sc.render.image_settings.file_format = 'PNG'
sc.render.filepath = OUT
if SAVE:
    sc.cycles.samples = 256
    sc.render.resolution_x, sc.render.resolution_y = (1800, 1200) if VIEW != 'pano' else (4096, 2048)
    sc.render.filepath = '//render_'
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=SAVE, compress=True)
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.render.filepath = OUT
if VIEW == 'pano':
    sc.render.resolution_x, sc.render.resolution_y = W, W // 2
else:
    sc.render.resolution_x, sc.render.resolution_y = W, W * 2 // 3
bpy.ops.render.render(write_still=True)
print('DONE', OUT)
