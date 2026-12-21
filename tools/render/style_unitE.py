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
gl = gn.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = 0.0  # reflection only: thin glass, no refraction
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
def near_window(w):
    vert = w['x1'] - w['x0'] < w['y1'] - w['y0']
    for v in plan['windows']:
        if vert and v['axis'] == 'v' and abs((w['x0'] + w['x1']) / 2 - (v['x0'] + v['x1']) / 2) < 0.35 and min(w['y1'], v['y1']) - max(w['y0'], v['y0']) > 0.3:
            return True
        if not vert and v['axis'] == 'h' and abs((w['y0'] + w['y1']) / 2 - (v['y0'] + v['y1']) / 2) < 0.35 and min(w['x1'], v['x1']) - max(w['x0'], v['x0']) > 0.3:
            return True
    return False


for i, w in enumerate(plan['walls']):
    if not inside(w):
        continue
    th = min(w['x1'] - w['x0'], w['y1'] - w['y0'])
    if th < 0.05:
        # thin lines: facade outlines next to glass are skipped, the rest are light partitions
        if near_window(w):
            continue
        w = dict(w)
        if w['x1'] - w['x0'] < w['y1'] - w['y0']:
            c = (w['x0'] + w['x1']) / 2; w['x0'], w['x1'] = c - 0.05, c + 0.05
        else:
            c = (w['y0'] + w['y1']) / 2; w['y0'], w['y1'] = c - 0.05, c + 0.05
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

# ======================= other rooms of apartment E =======================
# (inserted into style_unitE.py after the living room furniture)
C_CEIL = col('Ceiling (hidden in the plan view)')
for o in list(bpy.data.objects):
    if o.name.startswith(('ceiling', 'cove LED', 'downlight')):
        for c in list(o.users_collection):
            c.objects.unlink(o)
        C_CEIL.objects.link(o)

white_lacq = mat('cabinet fronts', (0.74, 0.71, 0.66), 0.35)
stone_top = mat('stone worktop', (0.80, 0.78, 0.74), 0.18)
steel = mat('steel', (0.75, 0.74, 0.72), 0.25, 1.0)
black_m = mat('matte black', (0.03, 0.03, 0.03), 0.5)
linen = mat('linen', (0.86, 0.84, 0.80), 0.95)
throw = mat('wool throw', (0.48, 0.42, 0.36), 1.0)
fabric_g = mat('upholstery', (0.58, 0.54, 0.49), 0.95)
porcelain = mat('porcelain', (0.92, 0.92, 0.9), 0.12)
mirror_m = mat('mirror', (0.95, 0.95, 0.95), 0.0, 1.0)
door_m = mat('entrance door', (0.22, 0.17, 0.13), 0.5)
glow_soft = emit('LED soft', WARM, 20)

# wall tiles for the bathroom: 600 x 1200 warm beige, glossy
btile, n, L, b = nodes_mat('bath wall tile')
s_ = pos_xy(n, L)
gz = n.new('ShaderNodeNewGeometry'); sz = n.new('ShaderNodeSeparateXYZ'); L.new(gz.outputs['Position'], sz.inputs[0])
hh = math_(n, L, 'ADD', s_.outputs['X'], s_.outputs['Y'])
fu2 = math_(n, L, 'FRACT', math_(n, L, 'DIVIDE', hh, 0.6))
fv2 = math_(n, L, 'FRACT', math_(n, L, 'DIVIDE', sz.outputs['Z'], 1.2))
g1 = math_(n, L, 'LESS_THAN', math_(n, L, 'MINIMUM', fu2, math_(n, L, 'SUBTRACT', 1.0, fu2)), 0.004)
g2 = math_(n, L, 'LESS_THAN', math_(n, L, 'MINIMUM', fv2, math_(n, L, 'SUBTRACT', 1.0, fv2)), 0.002)
gg = math_(n, L, 'MAXIMUM', g1, g2)
nzb = n.new('ShaderNodeTexNoise'); nzb.inputs['Scale'].default_value = 2.5; nzb.inputs['Detail'].default_value = 10
cb = n.new('ShaderNodeValToRGB')
cb.color_ramp.elements[0].color = (0.66, 0.61, 0.55, 1); cb.color_ramp.elements[1].color = (0.74, 0.70, 0.64, 1)
L.new(nzb.outputs['Fac'], cb.inputs[0])
mg = n.new('ShaderNodeMix'); mg.data_type = 'RGBA'
L.new(gg, mg.inputs['Factor']); L.new(cb.outputs[0], mg.inputs['A']); mg.inputs['B'].default_value = (0.4, 0.37, 0.33, 1)
L.new(mg.outputs['Result'], b.inputs['Base Color'])
b.inputs['Roughness'].default_value = 0.12

# oak plank floor for the bedroom (world-space so the boards keep their real size)
planks, n, L, b = nodes_mat('oak planks')
s_ = pos_xy(n, L)
pw = math_(n, L, 'DIVIDE', s_.outputs['X'], 0.2)
row_ = math_(n, L, 'FLOOR', pw)
ys = math_(n, L, 'ADD', s_.outputs['Y'], math_(n, L, 'MULTIPLY', row_, 0.73))
col_ = math_(n, L, 'FLOOR', math_(n, L, 'DIVIDE', ys, 1.8))
wnp = n.new('ShaderNodeTexWhiteNoise'); wnp.noise_dimensions = '1D'
L.new(math_(n, L, 'ADD', row_, math_(n, L, 'MULTIPLY', col_, 13.0)), wnp.inputs['W'])
gr = n.new('ShaderNodeTexWave'); gr.wave_type = 'BANDS'; gr.bands_direction = 'Y'
gr.inputs['Scale'].default_value = 2.5; gr.inputs['Distortion'].default_value = 3; gr.inputs['Detail'].default_value = 3
mxp = n.new('ShaderNodeMix'); mxp.data_type = 'FLOAT'; mxp.inputs['Factor'].default_value = 0.5
L.new(gr.outputs['Fac'], mxp.inputs['A']); L.new(wnp.outputs['Value'], mxp.inputs['B'])
rp = n.new('ShaderNodeValToRGB')
rp.color_ramp.elements[0].color = (0.36, 0.25, 0.16, 1); rp.color_ramp.elements[1].color = (0.50, 0.37, 0.25, 1)
L.new(mxp.outputs['Result'], rp.inputs[0]); L.new(rp.outputs[0], b.inputs['Base Color'])
seam_ = math_(n, L, 'LESS_THAN', math_(n, L, 'FRACT', pw), 0.015)
bpk = n.new('ShaderNodeBump'); bpk.inputs['Strength'].default_value = 0.3
L.new(math_(n, L, 'SUBTRACT', 1.0, seam_), bpk.inputs['Height']); L.new(bpk.outputs[0], b.inputs['Normal'])
b.inputs['Roughness'].default_value = 0.35


def downlights(points, energy=70, zc=H):
    CUR[0] = C_CEIL
    for (x, y) in points:
        cyl('downlight', x, y, zc - 0.002, 0.003, 0.035, dl_m)
    CUR[0] = C_LIGHT
    for (x, y) in points:
        bpy.ops.object.light_add(type='SPOT', location=(*P(x, y), zc - 0.01))
        l = bpy.context.object
        link(l)
        l.data.energy = energy
        l.data.color = WARM
        l.data.spot_size = math.radians(75)
        l.data.spot_blend = 0.6
        l.data.shadow_soft_size = 0.02


def fronts(name, x0, y0, x1, y1, z0, z1, along, m, width=0.6, face='y-'):
    """A row of cabinet doors with 3 mm shadow gaps; `face` is the side people see."""
    box(name + ' carcass', x0, y0, x1, y1, z0, z1, gap_m)
    n_ = max(1, round(((x1 - x0) if along == 'x' else (y1 - y0)) / width))
    for k in range(n_):
        if along == 'x':
            a = x0 + (x1 - x0) * k / n_ + 0.0015; b_ = x0 + (x1 - x0) * (k + 1) / n_ - 0.0015
            yy = (y0 - 0.002, y0 + 0.02) if face == 'y-' else (y1 - 0.02, y1 + 0.002)
            box(name + ' door', a, yy[0], b_, yy[1], z0 + 0.0015, z1 - 0.0015, m)
        else:
            a = y0 + (y1 - y0) * k / n_ + 0.0015; b_ = y0 + (y1 - y0) * (k + 1) / n_ - 0.0015
            xx = (x1 - 0.02, x1 + 0.002) if face == 'x+' else (x0 - 0.002, x0 + 0.02)
            box(name + ' door', xx[0], a, xx[1], b_, z0 + 0.0015, z1 - 0.0015, m)


def chair(x, y, rot):
    """A simple modern dining chair: oak frame, upholstered seat and back. rot: direction it faces in degrees (0 = east)."""
    root = bpy.data.objects.new('dining chair', None)
    CUR[0].objects.link(root)
    parts = []
    for (dx, dy) in [(-0.2, -0.2), (0.2, -0.2), (-0.2, 0.2), (0.2, 0.2)]:
        parts.append(box('chair leg', 26 + dx - 0.015, 7 + dy - 0.015, 26 + dx + 0.015, 7 + dy + 0.015, 0, 0.45, oak))
    parts.append(box('chair seat', 25.78, 6.78, 26.22, 7.22, 0.43, 0.49, fabric_g, bevel=0.01))
    parts.append(box('chair back', 25.76, 6.78, 25.8, 7.22, 0.45, 0.85, oak, bevel=0.005))
    parts.append(box('chair back pad', 25.8, 6.8, 25.83, 7.2, 0.58, 0.82, fabric_g, bevel=0.008))
    cx_, cy_ = P(26, 7)
    for o in parts:
        o.location.x -= cx_
        o.location.y -= cy_
        o.parent = root
    root.location = (*P(x, y), 0)
    root.rotation_euler = (0, 0, math.radians(-rot))


# ---------------- kitchen & dining (x 21.58..25.35, y 2.0..5.47) ----------------
CUR[0] = C_KIT
KX0, KY0, KX1, KY1 = 21.58, 2.02, 25.35, 5.44
# west run: base cabinets, worktop, hob; tall fridge/oven column at the south end
fronts('kitchen base W', KX0, KY0 + 0.62, KX0 + 0.6, 4.55, 0.1, 0.88, 'y', white_lacq, face='x+')
box('plinth W', KX0, KY0 + 0.62, KX0 + 0.55, 4.55, 0, 0.1, gap_m)
box('worktop W', KX0, KY0, KX0 + 0.64, 4.55, 0.88, 0.92, stone_top)
fronts('kitchen tall', KX0, 4.55, KX0 + 0.62, KY1, 0.0, 2.45, 'y', white_lacq, face='x+')
box('hob', KX0 + 0.08, 3.2, KX0 + 0.56, 3.8, 0.92, 0.925, black_glass)
# north run under / beside the window: base cabinets + sink
fronts('kitchen base N', KX0, KY0, 23.55, KY0 + 0.6, 0.1, 0.88, 'x', white_lacq, face='y+')
box('plinth N', KX0, KY0, 23.55, KY0 + 0.55, 0, 0.1, gap_m)
box('worktop N', KX0, KY0, 23.55, KY0 + 0.64, 0.88, 0.92, stone_top)
box('sink', 22.55, KY0 + 0.12, 23.15, KY0 + 0.5, 0.75, 0.921, steel)
cyl('tap', 22.85, KY0 + 0.08, 0.92, 0.32, 0.012, steel)
box('tap spout', 22.84, KY0 + 0.08, 22.86, KY0 + 0.28, 1.21, 1.235, steel)
# stone splashback and wall cabinets with LED underneath
box('splashback W', KX0, KY0 + 0.6, KX0 + 0.015, 4.55, 0.92, 1.5, stone_top)
box('splashback N', KX0, KY0, 23.55, KY0 + 0.015, 0.92, 1.5, stone_top)
fronts('wall cab W', KX0, KY0 + 0.38, KX0 + 0.36, 4.55, 1.5, 2.45, 'y', white_lacq, face='x+')
fronts('wall cab N', KX0, KY0, 23.3, KY0 + 0.36, 1.5, 2.45, 'x', white_lacq, face='y+')
box('under-cab LED W', KX0 + 0.3, KY0 + 0.4, KX0 + 0.32, 4.5, 1.495, 1.5, glow_soft)
box('under-cab LED N', KX0 + 0.4, KY0 + 0.3, 23.25, KY0 + 0.32, 1.495, 1.5, glow_soft)
box('bulkhead W', KX0, KY0, KX0 + 0.62, KY1, 2.45, H, ceiling)
box('bulkhead N', KX0, KY0, 23.55, KY0 + 0.62, 2.45, H, ceiling)
# dining table (long side north-south) with six chairs
TX0, TY0, TX1, TY1 = 23.65, 2.85, 24.6, 4.75
box('dining top', TX0, TY0, TX1, TY1, 0.72, 0.76, oak, bevel=0.006)
for (lx, ly) in [(TX0 + 0.12, TY0 + 0.12), (TX1 - 0.12, TY0 + 0.12), (TX0 + 0.12, TY1 - 0.12), (TX1 - 0.12, TY1 - 0.12)]:
    box('table leg', lx - 0.03, ly - 0.03, lx + 0.03, ly + 0.03, 0, 0.72, oak)
for y in (3.25, 3.8, 4.35):
    chair(TX0 - 0.28, y, 0)      # west side, facing east
    chair(TX1 + 0.28, y, 180)    # east side, facing west
# table styling: bowl, vase with branches, books
cyl('fruit bowl', 24.1, 3.4, 0.76, 0.07, 0.15, ceramic_s)
vase(24.1, 4.2, 0.76, 0.28, 0.07, ceramic_w)
branches(24.1, 4.2, 0.98, 6, 0.75)
# linear pendant over the table
CUR[0] = C_CEIL
box('pendant body', 24.07, 3.05, 24.18, 4.55, 1.55, 1.59, black_m, bevel=0.004)
box('pendant diffuser', 24.08, 3.06, 24.17, 4.54, 1.548, 1.552, emit('pendant light', WARM, 25))
for yy in (3.15, 4.45):
    box('pendant wire', 24.123, yy - 0.002, 24.127, yy + 0.002, 1.59, H, black_m)
CUR[0] = C_LIGHT
bpy.ops.object.light_add(type='AREA', location=(*P(24.125, 3.8), 1.54))
pl = bpy.context.object; link(pl)
pl.data.shape = 'RECTANGLE'; pl.data.size = 0.09; pl.data.size_y = 1.45
pl.data.energy = 120; pl.data.color = WARM
pl.rotation_euler = (math.radians(180), 0, 0)
downlights([(22.9, 3.0), (22.9, 4.4), (24.9, 2.6), (24.9, 5.0)], 55)

# ---------------- bedroom (x 25.59..28.56, y 2.05..5.47), bed against the south wall ----------------
CUR[0] = C_KIT
BX0, BY0, BX1, BY1 = 25.59, 2.05, 28.56, 5.47
CUR[0] = C_ARCH
box('bedroom floor', BX0, BY0, BX1, BY1, 0.0, 0.002, planks)
CUR[0] = C_KIT
# wardrobe along the north wall, full height, with brass pulls
fronts('wardrobe', BX0, BY0, 27.95, BY0 + 0.6, 0.0, 2.55, 'x', panel_m, width=0.5, face='y+')
box('wardrobe top', BX0, BY0, 27.95, BY0 + 0.62, 2.55, H, ceiling)
for k in range(5):
    xk = BX0 + 0.5 * k + 0.47 if k % 2 == 0 else BX0 + 0.5 * k + 0.03
    box('pull', xk, BY0 + 0.62, xk + 0.012, BY0 + 0.64, 0.9, 1.5, brass)
# upholstered headboard wall and the bed
box('headboard', 26.15, BY1 - 0.09, 27.95, BY1, 0.0, 1.25, fabric_g, bevel=0.02)
BED = (26.25, 3.45, 27.85, BY1 - 0.09)
box('bed base', BED[0], BED[1], BED[2], BED[3], 0.06, 0.32, fabric_g, bevel=0.015)
box('mattress', BED[0] + 0.02, BED[1] + 0.02, BED[2] - 0.02, BED[3], 0.32, 0.5, linen, bevel=0.03)
box('duvet', BED[0] - 0.02, BED[1] + 0.0, BED[2] + 0.02, BED[3] - 0.45, 0.46, 0.56, linen, bevel=0.05)
box('throw', BED[0] - 0.04, BED[1] + 0.12, BED[2] + 0.04, BED[1] + 0.62, 0.55, 0.585, throw, bevel=0.02)
for px in (26.62, 27.48):
    box('pillow', px - 0.34, BY1 - 0.5, px + 0.34, BY1 - 0.13, 0.5, 0.66, linen, bevel=0.06)
box('cushion', 26.85, BY1 - 0.6, 27.25, BY1 - 0.48, 0.52, 0.8, throw, bevel=0.05)
# nightstands with lamps
for nx in (25.75, 27.97):
    box('nightstand', nx, BY1 - 0.45, nx + 0.42, BY1 - 0.02, 0.0, 0.5, oak, bevel=0.006)
    cyl('lamp base', nx + 0.21, BY1 - 0.22, 0.5, 0.25, 0.05, ceramic_s)
    cyl('lamp shade', nx + 0.21, BY1 - 0.22, 0.72, 0.2, 0.13, sheer)
    CUR[0] = C_LIGHT
    bpy.ops.object.light_add(type='POINT', location=(*P(nx + 0.21, BY1 - 0.22), 0.8))
    lp = bpy.context.object; link(lp); lp.data.energy = 12; lp.data.color = WARM; lp.data.shadow_soft_size = 0.06
    CUR[0] = C_KIT
box('bedroom rug', 25.95, 3.0, 28.15, 5.0, 0.002, 0.014, rug_m, bevel=0.004)
CUR[0] = C_DECOR
books(28.02, BY1 - 0.05, 0.5, 0) if False else None
stack(25.82, BY1 - 0.05, 0.5, 2)
curtain('bedroom curtain left', 2.55, 3.4, BX1 - 0.16)
curtain('bedroom curtain right', 4.0, 4.8, BX1 - 0.16)
# bedroom ceiling island with cove
CUR[0] = C_CEIL
box('ceiling island bedroom', BX0 + 0.75, BY0 + 0.95, BX1 - 0.35, BY1 - 0.35, H - DROP - 0.06, H - DROP + 0.04, ceiling)
bix0, biy0, bix1, biy1 = BX0 + 0.75, BY0 + 0.95, BX1 - 0.35, BY1 - 0.35
for a in [(bix0, biy0 - 0.02, bix1, biy0), (bix0, biy1, bix1, biy1 + 0.02), (bix0 - 0.02, biy0, bix0, biy1), (bix1, biy0, bix1 + 0.02, biy1)]:
    box('cove LED bedroom', *a, H - DROP + 0.03, H - DROP + 0.05, cove_m)
downlights([(26.6, 3.3), (27.8, 3.3)], 40, zc=H - DROP - 0.06)

# ---------------- bathroom (x 21.58..23.98, y 5.54..7.97) ----------------
CUR[0] = C_KIT
WX0, WY0, WX1, WY1 = 21.58, 5.54, 23.98, 7.97
box('shaft', WX0, WY0, 22.08, 6.05, 0, H, plaster)
# tile cladding on every wall (door gap left open)
for (a, nm_) in [((WX0, WY0, WX0 + 0.01, WY1), 'W'), ((WX1 - 0.01, WY0, WX1, WY1), 'E'), ((22.08, WY0, WX1, WY0 + 0.01), 'N'),
                 ((WX0, WY1 - 0.01, 22.54, WY1), 'S1'), ((23.26, WY1 - 0.01, WX1, WY1), 'S2'), ((22.07, WY0, 22.08 + 0.01, 6.05), 'shaft E'), ((WX0, 6.04, 22.09, 6.05 + 0.01), 'shaft S')]:
    box(f'bath tiles {nm_}', *a, 0, H, btile)
box('bath floor', WX0, WY0, WX1, WY1, 0, 0.003, btile)
# walk-in shower: glass screen, rain head, linear drain
shower_glass = bpy.data.materials.new('shower glass')
shower_glass.use_nodes = True
sg = shower_glass.node_tree.nodes
sg.remove(sg['Principled BSDF'])
sgt = sg.new('ShaderNodeBsdfTransparent'); sgt.inputs['Color'].default_value = (0.96, 0.98, 0.97, 1)
sgg = sg.new('ShaderNodeBsdfGlossy'); sgg.inputs['Roughness'].default_value = 0.02
sgm = sg.new('ShaderNodeMixShader'); sgm.inputs[0].default_value = 0.06
shower_glass.node_tree.links.new(sgt.outputs[0], sgm.inputs[1]); shower_glass.node_tree.links.new(sgg.outputs[0], sgm.inputs[2])
shower_glass.node_tree.links.new(sgm.outputs[0], sg['Material Output'].inputs[0])
box('shower glass', 22.62, 6.05, 22.63, 6.95, 0.0, 2.1, shower_glass)
box('shower glass frame', 22.61, 6.05, 22.64, 6.95, 2.1, 2.12, black_m)
cyl('rain head', 22.1, 6.55, 2.2, 0.01, 0.15, black_m)
box('rain arm', 21.6, 6.54, 22.1, 6.56, 2.25, 2.27, black_m)
box('shower drain', WX0 + 0.05, 6.1, WX0 + 0.12, 6.95, 0.003, 0.004, steel)
box('shower niche', WX0, 6.3, WX0 + 0.02, 6.9, 1.0, 1.3, gap_m)
# wall-hung toilet
box('toilet bowl', WX0 + 0.01, 7.25, WX0 + 0.56, 7.62, 0.3, 0.42, porcelain, bevel=0.06)
box('toilet seat', WX0 + 0.02, 7.24, WX0 + 0.56, 7.63, 0.42, 0.44, porcelain, bevel=0.015)
box('flush plate', WX0 + 0.01, 7.36, WX0 + 0.015, 7.52, 1.0, 1.15, black_m)
# floating oak vanity with stone top, vessel basin, backlit mirror
box('vanity', 23.45, 6.3, WX1 - 0.01, 7.5, 0.45, 0.82, oak, bevel=0.005)
box('vanity top', 23.43, 6.28, WX1 - 0.01, 7.52, 0.82, 0.85, stone_top)
cyl('basin', 23.72, 6.9, 0.85, 0.14, 0.2, porcelain, verts=64)
cyl('basin tap', WX1 - 0.06, 6.9, 0.85, 0.3, 0.012, black_m)
box('basin spout', 23.78, 6.895, WX1 - 0.06, 6.905, 1.12, 1.135, black_m)
box('mirror', WX1 - 0.04, 6.45, WX1 - 0.02, 7.35, 1.1, 1.95, mirror_m, bevel=0.003)
box('mirror LED', WX1 - 0.05, 6.47, WX1 - 0.045, 7.33, 1.08, 1.085, glow_strip)
box('towel rail', WX0 + 0.8, WY1 - 0.06, WX0 + 0.82, WY1 - 0.04, 0.6, 1.5, black_m)
box('towel', WX0 + 0.72, WY1 - 0.1, WX0 + 0.92, WY1 - 0.05, 0.75, 1.35, linen, bevel=0.01)
downlights([(22.1, 6.6), (23.0, 6.5), (23.0, 7.5)], 80)

# ---------------- entrance hall (x 21.58..23.9, y 8.13..9.6) ----------------
HX0, HY0, HX1, HY1 = 21.58, 8.13, 23.9, 9.6
fronts('hall wardrobe', HX0, HY0 + 0.02, HX0 + 0.6, HY1, 0.0, 2.55, 'y', panel_m, width=0.48, face='x+')
box('hall wardrobe top', HX0, HY0, HX0 + 0.62, HY1, 2.55, H, ceiling)
box('entrance door', 22.36, HY1 - 0.02, 23.24, HY1 + 0.03, 0.0, 2.15, door_m, bevel=0.004)
box('door handle', 23.1, HY1 - 0.06, 23.12, HY1 - 0.02, 0.95, 1.15, brass)
box('hall mirror', 23.25, HY0, 23.85, HY0 + 0.02, 0.35, 2.0, mirror_m, bevel=0.003)
downlights([(22.6, 8.55), (22.6, 9.25)], 45)

# ---------------- balcony: two lounge chairs and a side table ----------------
CUR[0] = C_KIT
for (y, r) in [(3.2, 90), (4.4, 90)]:
    box('lounge seat', 29.0, y - 0.3, 29.65, y + 0.3, 0.2, 0.4, fabric_g, bevel=0.04)
    box('lounge back', 29.0, y - 0.3, 29.15, y + 0.3, 0.4, 0.78, fabric_g, bevel=0.04)
    box('lounge frame', 28.98, y - 0.32, 29.67, y + 0.32, 0.0, 0.2, oak, bevel=0.01)
cyl('balcony table', 29.35, 3.8, 0.0, 0.45, 0.22, oak)
vase(RX1 + 0.55, 8.7, 0.0, 0.55, 0.16, ceramic_d)
branches(RX1 + 0.55, 8.7, 0.5, 9, 1.2)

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
# one 360 camera per room, all facing east so the tour arrows can be computed from the plan
PANOS = [('living', 'Living room', 27.4, 8.6), ('kitchen', 'Kitchen & dining', 22.95, 4.85), ('bedroom', 'Bedroom', 26.35, 3.05),
         ('bath', 'Bathroom', 23.0, 7.35), ('hall', 'Entrance hall', 22.95, 8.9)]
for rid, _, x, y in PANOS:
    camera(f'Camera 360 {rid}', (*P(x, y), 1.4), pano=True)
# straight-down plan view of the whole apartment (ceilings hidden) for the tour's mini plan
PLAN_BOUNDS = (21.15, 1.05, 30.55, 10.45)   # square, so dots map 1:1
pcd = bpy.data.cameras.new('Camera plan')
pcd.type = 'ORTHO'
pcd.ortho_scale = PLAN_BOUNDS[2] - PLAN_BOUNDS[0]
pco = bpy.data.objects.new('Camera plan', pcd)
sc.collection.objects.link(pco)
pco.location = (*P((PLAN_BOUNDS[0] + PLAN_BOUNDS[2]) / 2, (PLAN_BOUNDS[1] + PLAN_BOUNDS[3]) / 2), 12)
pco.rotation_euler = (0, 0, 0)
pcd.clip_end = 50

if VIEW == 'photo':
    sc.camera = cam_photo
    sc.render.resolution_x, sc.render.resolution_y = W, W * 2 // 3
elif VIEW == 'plan':
    sc.camera = pco
    C_CEIL.hide_render = True
    sc.render.resolution_x, sc.render.resolution_y = W, W
else:
    sc.camera = bpy.data.objects[f'Camera 360 {VIEW}']
    sc.render.resolution_x, sc.render.resolution_y = W, W // 2

# the script the Mac runs: renders every room and the plan into a "tour" folder next to the .blend
RENDER_ALL = """# Bayasakh3D: render the whole 360 tour of this apartment.
# Press Run Script (the play button). Every room renders one after another into the folder
# 'tour' next to this .blend file. Leave Blender alone until it prints ALL DONE.
import bpy, time
ONLY = []          # e.g. ['bedroom'] to render just that room again
SIZE = 4096        # 360 image width (height is half)
SAMPLES = 128
sc = bpy.context.scene
sc.cycles.device = 'GPU'
sc.cycles.samples = SAMPLES
sc.cycles.adaptive_threshold = 0.05
sc.render.image_settings.file_format = 'JPEG'
sc.render.image_settings.quality = 90
ceil = bpy.data.collections['Ceiling (hidden in the plan view)']
jobs = [o.name[len('Camera 360 '):] for o in bpy.data.objects if o.name.startswith('Camera 360 ')] + ['plan']
for rid in jobs:
    if ONLY and rid not in ONLY:
        continue
    t = time.time()
    if rid == 'plan':
        sc.camera = bpy.data.objects['Camera plan']
        sc.render.resolution_x = sc.render.resolution_y = 2048
        ceil.hide_render = True
    else:
        sc.camera = bpy.data.objects['Camera 360 ' + rid]
        sc.render.resolution_x, sc.render.resolution_y = SIZE, SIZE // 2
        ceil.hide_render = False
    sc.render.filepath = '//tour/' + rid + '.jpg'
    bpy.ops.render.render(write_still=True)
    print(rid, 'done in', round(time.time() - t), 's')
ceil.hide_render = False
print('ALL DONE')
"""
txt = bpy.data.texts.new('RENDER_ALL_360')
txt.from_string(RENDER_ALL)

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
    sc.camera = cam_photo
    C_CEIL.hide_render = False
    sc.render.resolution_x, sc.render.resolution_y = 1800, 1200
    sc.render.filepath = '//render_'
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=SAVE, compress=True)
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.render.filepath = OUT
if VIEW == 'photo':
    sc.camera = cam_photo; sc.render.resolution_x, sc.render.resolution_y = W, W * 2 // 3
elif VIEW == 'plan':
    sc.camera = pco; C_CEIL.hide_render = True; sc.render.resolution_x = sc.render.resolution_y = W
else:
    sc.camera = bpy.data.objects[f'Camera 360 {VIEW}']; sc.render.resolution_x, sc.render.resolution_y = W, W // 2
bpy.ops.render.render(write_still=True)
print('DONE', OUT)
