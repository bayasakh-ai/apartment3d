# Shared render kit for Bayasakh3D apartment tours (Blender 4.2+/5.x, Cycles).
# A unit script sets UNIT, CX, CY, BOX, PLAN, then runs:  exec(open(KIT).read())
# Coordinates are plan metres: x to the east, y to the south (as in the floor-plan JSON); z up from the floor.
import bpy, bmesh, json, math, random, sys, os, mathutils

H = 2.8               # floor to ceiling
FLOOR_Z = 24.0        # the courtyard is this far below (8th floor)
WARM = globals().get('LIGHT', (1.0, 0.78, 0.55))   # colour of every lamp; a unit script can set LIGHT before loading the kit
FURN = '/home/claude/furn'
random.seed(11)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
P = lambda x, y: (x - CX, -(y - CY))


def col(name):
    c = bpy.data.collections.new(name)
    sc.collection.children.link(c)
    return c


C_ARCH = col('Architecture')
C_KIT = col('Built-ins')
C_APPL = col('Appliances & fixtures')
C_DECOR = col('Decor')
C_FURN = col('Furniture (replace with BlenderKit if you like)')
C_LIGHT = col('Lights')
C_CEIL = col('Ceiling (hidden in the plan view)')
CUR = [C_ARCH]


def link(o, c=None):
    for cc in list(o.users_collection):
        cc.objects.unlink(o)
    (c or CUR[0]).objects.link(o)
    return o


# ----------------------------------------------------------------- materials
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


def pos_xyz(n, L):
    g = n.new('ShaderNodeNewGeometry')
    s = n.new('ShaderNodeSeparateXYZ')
    L.new(g.outputs['Position'], s.inputs[0])
    return s


def M(n, L, op, a, b=None):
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


def ramp(n, L, fac, c0, c1, p0=0.0, p1=1.0):
    r = n.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].position = p0
    r.color_ramp.elements[1].position = p1
    r.color_ramp.elements[0].color = (*c0, 1)
    r.color_ramp.elements[1].color = (*c1, 1)
    L.new(fac, r.inputs[0])
    return r.outputs[0]


def mix_rgb(n, L, fac, a, b):
    m = n.new('ShaderNodeMix')
    m.data_type = 'RGBA'
    for slot, v in (('Factor', fac), ('A', a), ('B', b)):
        if isinstance(v, tuple):
            m.inputs[slot].default_value = (*v, 1) if len(v) == 3 else v
        elif isinstance(v, (int, float)):
            m.inputs[slot].default_value = v
        else:
            L.new(v, m.inputs[slot])
    return m.outputs['Result']


def noise(n, scale, detail=6, rough=0.5, dist=0.0, coord=None, L=None):
    t = n.new('ShaderNodeTexNoise')
    t.inputs['Scale'].default_value = scale
    t.inputs['Detail'].default_value = detail
    t.inputs['Roughness'].default_value = rough
    t.inputs['Distortion'].default_value = dist
    if coord is not None:
        L.new(coord, t.inputs['Vector'])
    return t.outputs['Fac']


def bump(n, L, b, height, strength, dist=0.01):
    bp = n.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = strength
    bp.inputs['Distance'].default_value = dist
    L.new(height, bp.inputs['Height'])
    L.new(bp.outputs[0], b.inputs['Normal'])


def plaster(name, c0, c1):
    m, n, L, b = nodes_mat(name)
    L.new(ramp(n, L, noise(n, 3.0, 8), c0, c1), b.inputs['Base Color'])
    bump(n, L, b, noise(n, 40), 0.04)
    b.inputs['Roughness'].default_value = 0.85
    return m


def stone(name, c0, c1, vein=(0.9, 0.9, 0.88), rough=0.15, vein_amount=0.9, scale=1.2):
    """Marble / quartz: soft cloudy base with fine veins (object-independent: world position)."""
    m, n, L, b = nodes_mat(name)
    g = n.new('ShaderNodeNewGeometry')
    base = ramp(n, L, noise(n, scale, 10, 0.6, 0.4, g.outputs['Position'], L), c0, c1, 0.25, 0.8)
    wv = n.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'
    wv.inputs['Scale'].default_value = 0.8; wv.inputs['Distortion'].default_value = 12; wv.inputs['Detail'].default_value = 8
    L.new(g.outputs['Position'], wv.inputs['Vector'])
    vm = ramp(n, L, wv.outputs['Fac'], (0, 0, 0), (1, 1, 1), vein_amount, min(1.0, vein_amount + 0.05))
    L.new(mix_rgb(n, L, vm, base, vein), b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    return m


def tiles(name, c0, c1, grout_c, tw=1.2, th=0.6, joint=0.0024, rough=0.1, veins=True, wall=False):
    """Large-format porcelain tiles in world space, staggered by half a tile. wall=True tiles the vertical faces."""
    m, n, L, b = nodes_mat(name)
    s = pos_xyz(n, L)
    if wall:
        a_ = M(n, L, 'ADD', s.outputs['X'], s.outputs['Y'])
        bb = s.outputs['Z']
    else:
        a_, bb = s.outputs['X'], s.outputs['Y']
    u = M(n, L, 'DIVIDE', a_, tw)
    v = M(n, L, 'DIVIDE', bb, th)
    row = M(n, L, 'FLOOR', v)
    us = M(n, L, 'ADD', u, M(n, L, 'MULTIPLY', M(n, L, 'MODULO', row, 2.0), 0.5))
    fu, fv = M(n, L, 'FRACT', us), M(n, L, 'FRACT', v)
    gu = M(n, L, 'MINIMUM', fu, M(n, L, 'SUBTRACT', 1.0, fu))
    gv = M(n, L, 'MINIMUM', fv, M(n, L, 'SUBTRACT', 1.0, fv))
    grout = M(n, L, 'MAXIMUM', M(n, L, 'LESS_THAN', M(n, L, 'MULTIPLY', gu, tw), joint), M(n, L, 'LESS_THAN', M(n, L, 'MULTIPLY', gv, th), joint))
    tid = M(n, L, 'ADD', M(n, L, 'FLOOR', us), M(n, L, 'MULTIPLY', row, 17.0))
    wn = n.new('ShaderNodeTexWhiteNoise'); wn.noise_dimensions = '1D'
    L.new(tid, wn.inputs['W'])
    g = n.new('ShaderNodeNewGeometry')
    cloud = noise(n, 1.3, 12, 0.6, 0.6, g.outputs['Position'], L)
    mx = n.new('ShaderNodeMix'); mx.data_type = 'FLOAT'; mx.inputs['Factor'].default_value = 0.35
    L.new(cloud, mx.inputs['A']); L.new(wn.outputs['Value'], mx.inputs['B'])
    col_ = ramp(n, L, mx.outputs['Result'], c0, c1, 0.3, 0.75)
    if veins:
        wv = n.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'
        wv.inputs['Scale'].default_value = 0.7; wv.inputs['Distortion'].default_value = 9; wv.inputs['Detail'].default_value = 6
        L.new(g.outputs['Position'], wv.inputs['Vector'])
        wv.inputs['Scale'].default_value = 1.1; wv.inputs['Distortion'].default_value = 14; wv.inputs['Detail Scale'].default_value = 2.5
        vm = ramp(n, L, wv.outputs['Fac'], (0, 0, 0), (1, 1, 1), 0.955, 0.975)          # thin veins
        col_ = mix_rgb(n, L, vm, col_, tuple(min(1, c + 0.05) for c in c1))
    L.new(mix_rgb(n, L, grout, col_, grout_c), b.inputs['Base Color'])
    rr = n.new('ShaderNodeMapRange')
    L.new(grout, rr.inputs['Value']); rr.inputs['To Min'].default_value = rough; rr.inputs['To Max'].default_value = 0.6
    L.new(rr.outputs['Result'], b.inputs['Roughness'])
    bump(n, L, b, M(n, L, 'SUBTRACT', 1.0, grout), 0.3, 0.002)
    return m


def wood(name, c0, c1, rough=0.4, scale=14, direction='X'):
    """Wood veneer: long streaks of uneven figure plus fine pores, in real metres so no stretching.
    direction 'Z' = grain upright (doors, legs), 'X' = grain lying flat. Every piece gets its own figure."""
    m, n, L, b = nodes_mat(name)
    g = n.new('ShaderNodeNewGeometry')
    p = n.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'], p.inputs[0])
    q = n.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['True Normal'], q.inputs[0])
    top = M(n, L, 'GREATER_THAN', M(n, L, 'ABSOLUTE', q.outputs['Z']), 0.7)
    rnd = M(n, L, 'MULTIPLY', n.new('ShaderNodeObjectInfo').outputs['Random'], 37.0)
    def field(across, along, detail, dist):
        # upright faces first, then faces that look up or down (grain runs along x there)
        if direction == 'Z':
            side = (across, across, along)
        else:
            side = (along, along, across)
        flat = (along, across, across)
        c = n.new('ShaderNodeCombineXYZ')
        for k, ax in enumerate('XYZ'):
            f = M(n, L, 'ADD', M(n, L, 'MULTIPLY', top, flat[k] - side[k]), side[k])
            L.new(M(n, L, 'ADD', M(n, L, 'MULTIPLY', p.outputs[ax], f), rnd), c.inputs[k])
        return noise(n, 1.0, detail, 0.55, dist, c.outputs[0], L)
    figure = field(11.0, 0.55, 4, 0.5)
    pores = field(170.0, 5.0, 2, 0.0)
    col = ramp(n, L, figure, c0, c1, 0.3, 0.7)
    dark = tuple(v * 0.8 for v in c0)
    fine = ramp(n, L, pores, (0.55, 0.55, 0.55), (0, 0, 0), 0.34, 0.5)
    L.new(mix_rgb(n, L, fine, col, dark), b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    bump(n, L, b, pores, 0.06, 0.001)
    return m


def planks(name, c0, c1, width=0.2, length=1.8, rough=0.35, chevron=False):
    """Wood floor in world space: straight planks, or chevron (herringbone look) when chevron=True."""
    m, n, L, b = nodes_mat(name)
    s = pos_xyz(n, L)
    if chevron:
        S = 0.5                                   # strip width
        k = M(n, L, 'FLOOR', M(n, L, 'DIVIDE', s.outputs['X'], S))
        sign = M(n, L, 'SUBTRACT', M(n, L, 'MULTIPLY', M(n, L, 'MODULO', k, 2.0), 2.0), 1.0)
        xl = M(n, L, 'MULTIPLY', M(n, L, 'FRACT', M(n, L, 'DIVIDE', s.outputs['X'], S)), S)
        vv = M(n, L, 'ADD', s.outputs['Y'], M(n, L, 'MULTIPLY', sign, xl))
        pw = M(n, L, 'DIVIDE', vv, width * 1.414)
        row = M(n, L, 'FLOOR', pw)
        idx = M(n, L, 'ADD', row, M(n, L, 'MULTIPLY', k, 31.0))
        seam = M(n, L, 'MAXIMUM', M(n, L, 'LESS_THAN', M(n, L, 'FRACT', pw), 0.03),
                 M(n, L, 'LESS_THAN', M(n, L, 'FRACT', M(n, L, 'DIVIDE', s.outputs['X'], S)), 0.012))
        grain_coord = vv
    else:
        pw = M(n, L, 'DIVIDE', s.outputs['X'], width)
        row = M(n, L, 'FLOOR', pw)
        ys = M(n, L, 'ADD', s.outputs['Y'], M(n, L, 'MULTIPLY', row, 0.73))
        colm = M(n, L, 'FLOOR', M(n, L, 'DIVIDE', ys, length))
        idx = M(n, L, 'ADD', row, M(n, L, 'MULTIPLY', colm, 13.0))
        seam = M(n, L, 'LESS_THAN', M(n, L, 'FRACT', pw), 0.015)
        grain_coord = ys
    wn = n.new('ShaderNodeTexWhiteNoise'); wn.noise_dimensions = '1D'
    L.new(idx, wn.inputs['W'])
    gr = n.new('ShaderNodeTexWave'); gr.wave_type = 'BANDS'; gr.bands_direction = 'Y'
    gr.inputs['Scale'].default_value = 2.5; gr.inputs['Distortion'].default_value = 3; gr.inputs['Detail'].default_value = 3
    mx = n.new('ShaderNodeMix'); mx.data_type = 'FLOAT'; mx.inputs['Factor'].default_value = 0.5
    L.new(gr.outputs['Fac'], mx.inputs['A']); L.new(wn.outputs['Value'], mx.inputs['B'])
    L.new(mix_rgb(n, L, M(n, L, 'MULTIPLY', seam, 0.55), ramp(n, L, mx.outputs['Result'], c0, c1), tuple(c * 0.6 for c in c0)), b.inputs['Base Color'])
    bump(n, L, b, M(n, L, 'SUBTRACT', 1.0, seam), 0.3)
    b.inputs['Roughness'].default_value = rough
    return m


def fabric(name, color, scale=300, rough=1.0, boucle=False):
    m, n, L, b = nodes_mat(name)
    nz = noise(n, scale if not boucle else 120, 4, 0.7)
    L.new(ramp(n, L, nz, tuple(c * 0.85 for c in color), tuple(min(1, c * 1.08) for c in color)), b.inputs['Base Color'])
    if boucle:
        vo = n.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 260
        bump(n, L, b, vo.outputs['Distance'], 0.8, 0.003)
    else:
        bump(n, L, b, nz, 0.35, 0.002)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Sheen Weight'].default_value = 0.4 if not boucle else 0.2
    return m


def velvet(name, color):
    m = fabric(name, color, 400, 0.6)
    m.node_tree.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value = 0.9
    return m


def rattan(name, color=(0.62, 0.46, 0.28)):
    m, n, L, b = nodes_mat(name)
    tc = n.new('ShaderNodeTexCoord')
    ch = n.new('ShaderNodeTexChecker'); ch.inputs['Scale'].default_value = 120
    ch.inputs['Color1'].default_value = (*color, 1); ch.inputs['Color2'].default_value = (*(c * 0.55 for c in color), 1)
    L.new(tc.outputs['UV'], ch.inputs['Vector'])
    L.new(ch.outputs['Color'], b.inputs['Base Color'])
    bump(n, L, b, ch.outputs['Fac'], 0.5, 0.003)
    b.inputs['Roughness'].default_value = 0.7
    return m


def glass_thin(name='glass', tint=(1, 1, 1), refl=0.08):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    n.remove(n['Principled BSDF'])
    t = n.new('ShaderNodeBsdfTransparent'); t.inputs['Color'].default_value = (*tint, 1)
    g = n.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = 0.0
    fr = n.new('ShaderNodeLayerWeight'); fr.inputs['Blend'].default_value = 0.1
    mx = n.new('ShaderNodeMixShader')
    sc_ = n.new('ShaderNodeMath'); sc_.operation = 'MAXIMUM'; sc_.inputs[1].default_value = refl
    m.node_tree.links.new(fr.outputs['Fresnel'], sc_.inputs[0])
    # reflect on the outer face only: light bouncing between the two faces of a pane turned it black from the side
    geo = n.new('ShaderNodeNewGeometry'); fr1 = n.new('ShaderNodeMath'); fr1.operation = 'SUBTRACT'; fr1.inputs[0].default_value = 1.0
    out_ = n.new('ShaderNodeMath'); out_.operation = 'MULTIPLY'
    cap = n.new('ShaderNodeMath'); cap.operation = 'MINIMUM'; cap.inputs[1].default_value = 0.55
    m.node_tree.links.new(geo.outputs['Backfacing'], fr1.inputs[1]); m.node_tree.links.new(sc_.outputs[0], cap.inputs[0])
    m.node_tree.links.new(cap.outputs[0], out_.inputs[0]); m.node_tree.links.new(fr1.outputs[0], out_.inputs[1])
    m.node_tree.links.new(out_.outputs[0], mx.inputs[0])
    m.node_tree.links.new(t.outputs[0], mx.inputs[1]); m.node_tree.links.new(g.outputs[0], mx.inputs[2])
    m.node_tree.links.new(mx.outputs[0], n['Material Output'].inputs[0])
    return m


def frosted(name='fluted glass', tint=(0.92, 0.95, 0.94)):
    return mat(name, tint, 0.25, 0.0, **{'Transmission Weight': 1.0, 'IOR': 1.45})


def sheer_mat(name='sheer', color=(0.95, 0.93, 0.89), opacity=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    n.remove(n['Principled BSDF'])
    t1 = n.new('ShaderNodeBsdfTranslucent'); t1.inputs['Color'].default_value = (*color, 1)
    d1 = n.new('ShaderNodeBsdfDiffuse'); d1.inputs['Color'].default_value = (*color, 1)
    tp = n.new('ShaderNodeBsdfTransparent')
    m1 = n.new('ShaderNodeMixShader'); m1.inputs[0].default_value = 0.4
    m.node_tree.links.new(d1.outputs[0], m1.inputs[1]); m.node_tree.links.new(t1.outputs[0], m1.inputs[2])
    m2 = n.new('ShaderNodeMixShader'); m2.inputs[0].default_value = 1 - opacity
    m.node_tree.links.new(m1.outputs[0], m2.inputs[1]); m.node_tree.links.new(tp.outputs[0], m2.inputs[2])
    m.node_tree.links.new(m2.outputs[0], n['Material Output'].inputs[0])
    return m


# common materials
ceiling_m = mat('ceiling', (0.80, 0.79, 0.77), 0.9)
glass_m = glass_thin('window glass')
frame_m = mat('window frame', (0.12, 0.12, 0.13), 0.4, 0.6)
black_m = mat('matte black', (0.025, 0.025, 0.025), 0.45)
black_glass = mat('black glass', (0.006, 0.006, 0.007), 0.04, 0.0, **{'Coat Weight': 1.0})
steel = mat('brushed steel', (0.72, 0.72, 0.71), 0.28, 1.0)
graphite = mat('graphite steel', (0.30, 0.31, 0.32), 0.32, 1.0)
brass = mat('brushed brass', (0.78, 0.60, 0.35), 0.3, 1.0)
porcelain = mat('white porcelain', (0.92, 0.92, 0.9), 0.1)
mirror_m = mat('mirror', (0.95, 0.95, 0.95), 0.0, 1.0)
linen = fabric('linen white', (0.88, 0.86, 0.82))
led = emit('LED warm', WARM, 40)
led_soft = emit('LED soft', WARM, 18)
cove_m = emit('cove LED', WARM, 220)
dl_m = emit('downlight', WARM, 15)
display_m = emit('appliance display', (1.0, 0.55, 0.2), 6)
gap_m = mat('shadow gap', (0.06, 0.055, 0.05), 0.8)
ceramic = {k: mat(f'ceramic {k}', c, r) for k, (c, r) in {
    'white': ((0.86, 0.84, 0.80), 0.35), 'sand': ((0.62, 0.52, 0.42), 0.6), 'dark': ((0.10, 0.095, 0.09), 0.5),
    'terracotta': ((0.55, 0.28, 0.17), 0.7), 'grey': ((0.45, 0.45, 0.44), 0.5)}.items()}
twig = mat('dried branch', (0.33, 0.25, 0.17), 0.8)


# ----------------------------------------------------------------- geometry helpers
def box(name, x0, y0, x1, y1, z0, z1, m, bevel=0.0, c=None):
    a, b = P(x0, y0), P(x1, y1)
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.name = name
    o.scale = (abs(b[0] - a[0]), abs(b[1] - a[1]), z1 - z0)
    o.location = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (z0 + z1) / 2)
    o.data.materials.append(m)
    if bevel:
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        bv = o.modifiers.new('bevel', 'BEVEL')
        bv.width = bevel
        bv.segments = 4
        bv.limit_method = 'NONE'
        for p in o.data.polygons:
            p.use_smooth = True
        try:
            o.data.set_sharp_from_angle(angle=math.radians(40))
        except Exception:
            pass
    return link(o, c)


def cyl(name, x, y, z0, h, r, m, verts=48, c=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=(*P(x, y), z0 + h / 2))
    o = bpy.context.object
    o.name = name
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    return link(o, c)


def ball(name, x, y, z, rx, ry, rz, m, c=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1, location=(*P(x, y), z))
    o = bpy.context.object
    o.name = name
    o.scale = (rx, ry, rz)
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    return link(o, c)


def tube(name, pts, r, m, c=None):
    """A bent tube through plan points (x, y, z): faucets, rails, chair frames."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    cu.bevel_resolution = 4
    sp = cu.splines.new('POLY')
    sp.points.add(len(pts) - 1)
    for p_, (x, y, z) in zip(sp.points, pts):
        p_.co = (*P(x, y), z, 1)
    o = bpy.data.objects.new(name, cu)
    o.data.materials.append(m)
    (c or CUR[0]).objects.link(o)
    return o


def group(name, objs, x, y, rot=0.0, c=None):
    """Parent objects (built around plan point (x, y)) to an empty rotated by rot degrees (clockwise on the plan)."""
    root = bpy.data.objects.new(name, None)
    (c or CUR[0]).objects.link(root)
    cx, cy = P(x, y)
    root.location = (cx, cy, 0)
    for o in objs:
        o.parent = root
        o.location.x -= cx
        o.location.y -= cy
    root.rotation_euler = (0, 0, math.radians(-rot))
    return root


def import_model(name, file, x, y, rot=0.0, z=0.0, scale=1.0, c=None):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f'{FURN}/m_{name}/{file}')
    new = [o for o in bpy.data.objects if o not in before]
    root = bpy.data.objects.new(name, None)
    (c or C_FURN).objects.link(root)
    for o in new:
        for cc in list(o.users_collection):
            cc.objects.unlink(o)
        (c or C_FURN).objects.link(o)
        if o.parent is None:
            o.parent = root
    root.location = (*P(x, y), z)
    root.rotation_euler = (0, 0, math.radians(-rot))
    root.scale = (scale, scale, scale)
    return root


def plant(kind, x, y, z=0.0, rot=0.0, scale=1.0, c=None):
    files = {'tall': ('potted_plant_02', 'potted_plant_02_4k.gltf'), 'small': ('potted_plant_04', 'potted_plant_04_4k.gltf'),
             'trailing': ('periwinkle_plant', 'periwinkle_plant_4k.gltf')}
    nm, f = files[kind]
    return import_model(nm, f, x, y, rot, z, scale, c or C_DECOR)


# ----------------------------------------------------------------- shell from the plan
plan = json.load(open(PLAN))


def inside(r):
    return r['x1'] > BOX[0] and r['x0'] < BOX[2] and r['y1'] > BOX[1] and r['y0'] < BOX[3]


def near_window(w):
    vert = w['x1'] - w['x0'] < w['y1'] - w['y0']
    for v in plan['windows']:
        if vert and v['axis'] == 'v' and abs((w['x0'] + w['x1']) / 2 - (v['x0'] + v['x1']) / 2) < 0.35 and min(w['y1'], v['y1']) - max(w['y0'], v['y0']) > 0.3:
            return True
        if not vert and v['axis'] == 'h' and abs((w['y0'] + w['y1']) / 2 - (v['y0'] + v['y1']) / 2) < 0.35 and min(w['x1'], v['x1']) - max(w['x0'], v['x0']) > 0.3:
            return True
    return False


PORTALS = []


def traces_wall(w):
    """A thin line that runs along the face of a real (thick) wall is just its outline on the drawing."""
    vert = w['x1'] - w['x0'] < w['y1'] - w['y0']
    L_ = (w['y1'] - w['y0']) if vert else (w['x1'] - w['x0'])
    cov = 0.0
    for v in plan['walls']:
        if min(v['x1'] - v['x0'], v['y1'] - v['y0']) < 0.05:
            continue
        if vert:
            near = (w['x0'] - 0.12) < v['x1'] and (w['x1'] + 0.12) > v['x0']
            ov = min(w['y1'], v['y1']) - max(w['y0'], v['y0'])
        else:
            near = (w['y0'] - 0.12) < v['y1'] and (w['y1'] + 0.12) > v['y0']
            ov = min(w['x1'], v['x1']) - max(w['x0'], v['x0'])
        if near and ov > 0:
            cov += ov
    return cov > 0.6 * L_


def build_shell(wall_m, floor_m, extra_walls=()):
    CUR[0] = C_ARCH
    x0, y0, x1, y1 = BOX
    box('floor', x0, y0, x1, y1, -0.2, 0, floor_m)
    box('ceiling', x0, y0, x1, y1, H, H + 0.25, ceiling_m, c=C_CEIL)
    for i, w in enumerate(list(plan['walls']) + list(extra_walls)):
        if not inside(w):
            continue
        th = min(w['x1'] - w['x0'], w['y1'] - w['y0'])
        if th < 0.05:
            if near_window(w) or traces_wall(w):
                continue
            w = dict(w)
            if w['x1'] - w['x0'] < w['y1'] - w['y0']:
                c_ = (w['x0'] + w['x1']) / 2; w['x0'], w['x1'] = c_ - 0.05, c_ + 0.05
            else:
                c_ = (w['y0'] + w['y1']) / 2; w['y0'], w['y1'] = c_ - 0.05, c_ + 0.05
        box(f'wall{i}', w['x0'], w['y0'], w['x1'], w['y1'], 0, H, wall_m)
    for i, s_ in enumerate(plan.get('solids', [])):
        if inside(s_):
            box(f'solid{i}', s_['x0'], s_['y0'], s_['x1'], s_['y1'], 0, H, wall_m)
    for i, w in enumerate(plan['windows']):
        if not inside(w):
            continue
        head, t = 2.55, 0.06
        box(f'sill{i}', w['x0'], w['y0'], w['x1'], w['y1'], 0, 0.04, frame_m)
        box(f'head{i}', w['x0'], w['y0'], w['x1'], w['y1'], head, H, wall_m)
        if w['axis'] == 'v':
            xm = (w['x0'] + w['x1']) / 2
            box(f'glass{i}', xm - 0.006, w['y0'], xm + 0.006, w['y1'], 0.04, head, glass_m)
            nm = max(1, round((w['y1'] - w['y0']) / 1.0))
            for k in range(nm + 1):
                yy = w['y0'] + (w['y1'] - w['y0']) * k / nm
                box(f'mullion{i}', xm - t / 2, yy - t / 2, xm + t / 2, yy + t / 2, 0.04, head, frame_m)
            box(f'transom{i}', xm - t / 2, w['y0'], xm + t / 2, w['y1'], head - t, head, frame_m)
        else:
            ym = (w['y0'] + w['y1']) / 2
            box(f'glass{i}', w['x0'], ym - 0.006, w['x1'], ym + 0.006, 0.04, head, glass_m)
            nm = max(1, round((w['x1'] - w['x0']) / 1.0))
            for k in range(nm + 1):
                xx = w['x0'] + (w['x1'] - w['x0']) * k / nm
                box(f'mullion{i}', xx - t / 2, ym - t / 2, xx + t / 2, ym + t / 2, 0.04, head, frame_m)
            box(f'transom{i}', w['x0'], ym - t / 2, w['x1'], ym + t / 2, head - t, head, frame_m)
        PORTALS.append(w)
    box('courtyard', -40 + CX, -40 + CY, 80 + CX, 80 + CY, -FLOOR_Z - 0.1, -FLOOR_Z, mat('courtyard', (0.36, 0.38, 0.33), 0.95))


def floor_area(name, x0, y0, x1, y1, m):
    box(name, x0, y0, x1, y1, 0, 0.003, m, c=C_ARCH)


def cladding(name, x0, y0, x1, y1, m, z0=0.0, z1=H, gaps=()):
    """Tile/panel the inside faces of a rectangular room (gaps: list of (side, a, b) openings, side in N,S,W,E)."""
    t = 0.01
    sides = {'N': (x0, y0, x1, y0 + t, 'x'), 'S': (x0, y1 - t, x1, y1, 'x'), 'W': (x0, y0, x0 + t, y1, 'y'), 'E': (x1 - t, y0, x1, y1, 'y')}
    for sd, (a0, b0, a1, b1, along) in sides.items():
        cuts = sorted([(a, b) for (s_, a, b) in gaps if s_ == sd])
        lo = a0 if along == 'x' else b0
        hi = a1 if along == 'x' else b1
        segs, cur = [], lo
        for a, b in cuts:
            if a > cur:
                segs.append((cur, a))
            cur = max(cur, b)
        if cur < hi:
            segs.append((cur, hi))
        for (a, b) in segs:
            if along == 'x':
                box(f'{name} {sd}', a, b0, b, b1, z0, z1, m)
            else:
                box(f'{name} {sd}', a0, a, a1, b, z0, z1, m)


# ----------------------------------------------------------------- built-in helpers
def fronts(name, x0, y0, x1, y1, z0, z1, along, m, width=0.6, face='y-', carcass=None):
    """Cabinet doors with 3 mm shadow gaps on the side people see (face: y-, y+, x-, x+)."""
    box(name + ' carcass', x0, y0, x1, y1, z0, z1, carcass or gap_m)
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


def faceplane(face, x0, y0, x1, y1, d=0.0):
    """Coordinates of a thin slab d metres proud of the `face` of a box (for doors, displays, handles)."""
    return {'y-': (x0, y0 - d - 0.004, x1, y0 - d), 'y+': (x0, y1 + d, x1, y1 + d + 0.004),
            'x-': (x0 - d - 0.004, y0, x0 - d, y1), 'x+': (x1 + d, y0, x1 + d + 0.004, y1)}[face]


def span(face, x0, y0, x1, y1, a, b):
    """Sub-range [a, b] (0..1) along the face of a box."""
    if face in ('y-', 'y+'):
        return x0 + (x1 - x0) * a, y0, x0 + (x1 - x0) * b, y1
    return x0, y0 + (y1 - y0) * a, x1, y0 + (y1 - y0) * b


def vbar(name, face, x0, y0, x1, y1, at, z0, z1, m, proud=0.03):
    """A vertical bar handle at fraction `at` along the face."""
    a, b_, c_, d_ = span(face, x0, y0, x1, y1, at - 0.004, at + 0.004)
    q = faceplane(face, a, b_, c_, d_, proud)
    box(name, *q, z0, z1, m)
    for zz in (z0 + 0.02, z1 - 0.03):
        q2 = faceplane(face, a, b_, c_, d_, 0.0)
        qq = (min(q[0], q2[0]), min(q[1], q2[1]), max(q[2], q2[2]), max(q[3], q2[3]))
        box(name + ' post', *qq, zz, zz + 0.012, m)


# ----------------------------------------------------------------- appliances
def fridge_sbs(x0, y0, x1, y1, face, finish=None):
    """Side-by-side fridge with ice/water dispenser, graphite steel (x0..y1 is the footprint)."""
    CUR[0] = C_APPL
    fin = finish or graphite
    box('fridge body', x0, y0, x1, y1, 0.03, 1.8, fin, bevel=0.006)
    box('fridge plinth', x0 + 0.03, y0 + 0.03, x1 - 0.03, y1 - 0.03, 0, 0.03, black_m)
    for a, b in ((0.0, 0.495), (0.505, 1.0)):
        q = faceplane(face, *span(face, x0, y0, x1, y1, a + 0.003, b - 0.003), 0.0)
        box('fridge door', *q, 0.05, 1.79, fin, bevel=0.003)
    for at in (0.47, 0.53):
        vbar('fridge handle', face, x0, y0, x1, y1, at, 0.75, 1.55, fin, 0.035)
    q = faceplane(face, *span(face, x0, y0, x1, y1, 0.12, 0.36), 0.002)
    box('dispenser', *q, 1.0, 1.32, black_m)
    q = faceplane(face, *span(face, x0, y0, x1, y1, 0.16, 0.32), 0.003)
    box('dispenser display', *q, 1.25, 1.29, display_m)


def oven(x0, y0, x1, y1, z0, face, h=0.595, microwave=False):
    """Built-in oven (or microwave when microwave=True): black glass door, display, bar handle."""
    CUR[0] = C_APPL
    box('oven body', x0, y0, x1, y1, z0, z0 + h, black_m)
    q = faceplane(face, x0, y0, x1, y1, 0.0)
    box('oven glass', *q, z0 + 0.005, z0 + h - 0.005, black_glass)
    q = faceplane(face, *span(face, x0, y0, x1, y1, 0.3, 0.7), 0.002)
    box('oven display', *q, z0 + h - 0.075, z0 + h - 0.05, display_m)
    if microwave:
        q = faceplane(face, *span(face, x0, y0, x1, y1, 0.1, 0.62), 0.002)
        box('microwave window', *q, z0 + 0.06, z0 + h - 0.1, mat('microwave mesh', (0.05, 0.05, 0.05), 0.3, 0.6))
        vbar('microwave handle', face, x0, y0, x1, y1, 0.86, z0 + 0.06, z0 + h - 0.1, steel, 0.025)
    else:
        q = faceplane(face, *span(face, x0, y0, x1, y1, 0.12, 0.88), 0.03)
        box('oven handle', *q, z0 + h - 0.13, z0 + h - 0.115, steel)
        q = faceplane(face, *span(face, x0, y0, x1, y1, 0.12, 0.88), 0.002)
        box('oven window', *q, z0 + 0.08, z0 + h - 0.17, mat('oven window', (0.02, 0.02, 0.02), 0.08))


def hob(x0, y0, x1, y1, z, zones=4):
    """Electric / induction hob: black glass with ring markings."""
    CUR[0] = C_APPL
    box('hob', x0, y0, x1, y1, z, z + 0.006, black_glass)
    ring = mat('hob ring', (0.35, 0.35, 0.35), 0.3)
    w, d = x1 - x0, y1 - y0
    for (fx, fy, r) in ((0.27, 0.3, 0.09), (0.73, 0.3, 0.075), (0.27, 0.72, 0.075), (0.73, 0.72, 0.1))[:zones]:
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=0.0018, location=(*P(x0 + w * fx, y0 + d * fy), z + 0.0065))
        o = bpy.context.object; o.name = 'hob zone'; o.scale.z = 0.3; o.data.materials.append(ring); link(o)
    box('hob controls', x0 + w * 0.35, y1 - 0.05, x0 + w * 0.65, y1 - 0.035, z + 0.006, z + 0.0065, emit('hob touch', (1, 1, 1), 1.5))


def island_hood(x, y, w=0.9, d=0.5, zb=2.05):
    CUR[0] = C_APPL
    box('island hood', x - w / 2, y - d / 2, x + w / 2, y + d / 2, zb, zb + 0.12, graphite, bevel=0.01)
    box('hood filter', x - w / 2 + 0.03, y - d / 2 + 0.03, x + w / 2 - 0.03, y + d / 2 - 0.03, zb - 0.002, zb, black_m)
    for dx in (-0.25, 0, 0.25):
        cyl('hood light', x + dx, y, zb - 0.004, 0.003, 0.03, emit('hood LED', WARM, 30))
    box('hood duct', x - 0.13, y - 0.1, x + 0.13, y + 0.1, zb + 0.12, H, graphite)
    CUR[0] = C_LIGHT
    for dx in (-0.25, 0.25):
        bpy.ops.object.light_add(type='SPOT', location=(*P(x + dx, y), zb - 0.01))
        l = bpy.context.object; link(l); l.data.energy = 25; l.data.color = WARM; l.data.spot_size = math.radians(80); l.data.shadow_soft_size = 0.02


def sink(x0, y0, x1, y1, z, face_wall, finish=None, tap_m=None):
    """Undermount steel sink with a gooseneck tap on the wall side."""
    CUR[0] = C_APPL
    box('sink basin', x0, y0, x1, y1, z - 0.2, z + 0.001, finish or steel)
    box('sink inside', x0 + 0.015, y0 + 0.015, x1 - 0.015, y1 - 0.015, z - 0.19, z + 0.002, mat('sink shadow', (0.25, 0.25, 0.25), 0.4, 0.8))
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    off = {'N': (0, -1), 'S': (0, 1), 'W': (-1, 0), 'E': (1, 0)}[face_wall]
    bx, by = cx + off[0] * ((x1 - x0) / 2 + 0.06), cy + off[1] * ((y1 - y0) / 2 + 0.06)
    tm = tap_m or black_m
    cyl('tap base', bx, by, z, 0.03, 0.025, tm)
    pts = [(bx, by, z), (bx, by, z + 0.3)]
    for k in range(1, 7):
        a = math.pi * k / 6
        rr = 0.11
        pts.append((bx - off[0] * rr * (1 - math.cos(a)), by - off[1] * rr * (1 - math.cos(a)), z + 0.3 + rr * math.sin(a)))
    pts.append((pts[-1][0], pts[-1][1], z + 0.24))
    tube('tap', pts, 0.012, tm)


def dishwasher_front(x0, y0, x1, y1, face, finish):
    CUR[0] = C_APPL
    q = faceplane(face, x0, y0, x1, y1, 0.0)
    box('dishwasher', *q, 0.1, 0.86, finish)
    q = faceplane(face, *span(face, x0, y0, x1, y1, 0.1, 0.9), 0.0)
    box('dishwasher display', *q, 0.8, 0.82, display_m)
    q = faceplane(face, *span(face, x0, y0, x1, y1, 0.15, 0.85), 0.025)
    box('dishwasher handle', *q, 0.72, 0.735, steel)


def basin_tap(x, y, z, m, wall_dir='E', reach=0.14, height=0.22):
    """A tall single-lever basin tap (deck mounted) pointing away from wall_dir."""
    CUR[0] = C_APPL
    d = {'N': (0, 1), 'S': (0, -1), 'W': (1, 0), 'E': (-1, 0)}[wall_dir]
    cyl('basin tap', x, y, z, height, 0.014, m)
    tube('basin spout', [(x, y, z + height - 0.02), (x + d[0] * reach, y + d[1] * reach, z + height - 0.03)], 0.009, m)
    tube('tap lever', [(x, y, z + height), (x - d[0] * 0.07, y - d[1] * 0.07, z + height + 0.04)], 0.005, m)


def toilet(x, y, rot, m=None, flush_m=None, wall_plate=True):
    """Wall-hung square toilet; (x, y) is the wall point, rot = direction it faces (0 = east, 90 = south)."""
    CUR[0] = C_APPL
    objs = [box('toilet body', x, y - 0.18, x + 0.52, y + 0.18, 0.2, 0.4, m or porcelain, bevel=0.07),
            box('toilet seat', x + 0.03, y - 0.18, x + 0.54, y + 0.18, 0.4, 0.425, m or porcelain, bevel=0.015),
            box('toilet back', x, y - 0.18, x + 0.18, y + 0.18, 0.2, 0.43, m or porcelain, bevel=0.03)]
    if wall_plate:
        objs.append(box('flush plate', x, y - 0.11, x + 0.008, y + 0.11, 0.95, 1.1, flush_m or black_m))
    return group('toilet', objs, x, y, rot, C_APPL)


def rain_shower(x, y, wall_x, wall_y, m):
    CUR[0] = C_APPL
    cyl('rain head', x, y, 2.18, 0.012, 0.15, m)
    tube('rain arm', [(wall_x, wall_y, 2.25), (x, y, 2.25), (x, y, 2.19)], 0.01, m)
    cyl('shower valve', wall_x + (0.01 if wall_x < x else -0.01) * 0, wall_y, 1.0, 0.0, 0.0, m) if False else None


def towel_rail(x, y0, y1, xw, m, z0=0.5, z1=1.55, along='y'):
    CUR[0] = C_APPL
    n = 7
    for k in range(n):
        z = z0 + (z1 - z0) * k / (n - 1)
        if along == 'y':
            tube('towel rail bar', [(xw, y0, z), (xw, y1, z)], 0.008, m)
        else:
            tube('towel rail bar', [(y0, xw, z), (y1, xw, z)], 0.008, m)
    for yy in (y0, y1):
        if along == 'y':
            tube('towel rail post', [(xw, yy, z0 - 0.02), (xw, yy, z1 + 0.02)], 0.011, m)
        else:
            tube('towel rail post', [(yy, xw, z0 - 0.02), (yy, xw, z1 + 0.02)], 0.011, m)


def shower_screen(x0, y0, x1, y1, m_glass, m_frame, z1=2.0, handle=True, open_end='low'):
    """Glass with a frame on every side and a bar handle, so nobody takes it for a wall.
    open_end: the end (low or high coordinate) people walk in at; the handle sits there."""
    CUR[0] = C_APPL
    along_y = x1 - x0 < y1 - y0
    a0, a1, w = (y0, y1, (x0 + x1) / 2) if along_y else (x0, x1, (y0 + y1) / 2)
    def bar(nm, a, b, za, zb, t=0.012):
        if along_y:
            box(nm, w - t, a, w + t, b, za, zb, m_frame)
        else:
            box(nm, a, w - t, b, w + t, za, zb, m_frame)
    if along_y:
        box('shower glass', w - 0.004, y0, w + 0.004, y1, 0.02, z1, m_glass)
    else:
        box('shower glass', x0, w - 0.004, x1, w + 0.004, 0.02, z1, m_glass)
    bar('screen frame top', a0, a1, z1, z1 + 0.03)
    bar('screen frame foot', a0, a1, 0.0, 0.03)
    bar('screen frame side', a0, a0 + 0.025, 0, z1)
    bar('screen frame side', a1 - 0.025, a1, 0, z1)
    if handle:
        h = a0 + 0.1 if open_end == 'low' else a1 - 0.1
        bar('screen handle', h - 0.01, h + 0.01, 0.9, 1.3, 0.04)


def towel_radiator(x0, y0, x1, y1, face, m, towel_m, z0=0.65, z1=1.65):
    """A heated towel rail on the wall: flat posts, bars in groups, two folded towels hanging on it."""
    CUR[0] = C_APPL
    along_y = face in ('x+', 'x-')
    s_ = 1 if face in ('x+', 'y+') else -1
    w = {'x+': x0, 'x-': x1, 'y+': y0, 'y-': y1}[face]
    a0, a1 = (y0, y1) if along_y else (x0, x1)
    def b(nm, a, c, d0, d1, za, zb, mm, bev=0.004):
        lo, hi = sorted((w + s_ * d0, w + s_ * d1))
        return box(nm, lo, a, hi, c, za, zb, mm, bevel=bev) if along_y else box(nm, a, lo, c, hi, za, zb, mm, bevel=bev)
    for a in (a0, a1 - 0.03):
        b('radiator post', a, a + 0.03, 0.04, 0.075, z0, z1, m)
        for z in (z0 + 0.1, z1 - 0.12):
            b('radiator bracket', a + 0.005, a + 0.025, 0.0, 0.04, z, z + 0.02, m)
    rows = [0.0, 0.05, 0.1, 0.15, 0.36, 0.41, 0.46, 0.51, 0.74, 0.79, 0.84, 0.89]
    for r in rows:
        z = z0 + 0.03 + r * (z1 - z0 - 0.06)
        b('radiator bar', a0, a1, 0.075, 0.095, z, z + 0.022, m, 0.006)
    CUR[0] = C_DECOR
    for zt, drop in ((z0 + 0.89 * (z1 - z0) + 0.03, 0.34), (z0 + 0.51 * (z1 - z0) + 0.03, 0.3)):
        b('towel', a0 + 0.07, a1 - 0.07, 0.098, 0.12, zt - drop, zt + 0.012, towel_m, 0.009)
        b('towel top', a0 + 0.07, a1 - 0.07, 0.066, 0.12, zt, zt + 0.02, towel_m, 0.009)


def interior_door(a0, a1, w0, w1, along, m, handle_side='high', z1=2.1, trim_m=None):
    """A closed door in a wall opening a0..a1 (wall between w0 and w1), with frame and lever handles."""
    CUR[0] = C_KIT
    def b(nm, a, c, d, e, za, zb, mm, bev=0.0):
        return box(nm, a, d, c, e, za, zb, mm, bevel=bev) if along == 'x' else box(nm, d, a, e, c, za, zb, mm, bevel=bev)
    t = trim_m or m
    b('door frame', a0 - 0.05, a0 + 0.03, w0 - 0.012, w1 + 0.012, 0, z1 + 0.05, t, 0.003)
    b('door frame', a1 - 0.03, a1 + 0.05, w0 - 0.012, w1 + 0.012, 0, z1 + 0.05, t, 0.003)
    b('door frame', a0 + 0.03, a1 - 0.03, w0 - 0.012, w1 + 0.012, z1, z1 + 0.05, t, 0.003)
    c = (w0 + w1) / 2
    b('door leaf', a0 + 0.033, a1 - 0.033, c - 0.02, c + 0.02, 0.008, z1 - 0.003, m, 0.003)
    b('door head wall', a0 - 0.05, a1 + 0.05, w0, w1, z1 + 0.05, H, walls)
    h = a1 - 0.1 if handle_side == 'high' else a0 + 0.1
    k = -0.12 if handle_side == 'high' else 0.12
    for s_ in (-1, 1):
        f = c + s_ * 0.02
        lo, hi = sorted((f, f + s_ * 0.05))
        b('door rose', h - 0.012, h + 0.012, lo, hi, 0.988, 1.012, black_m)
        lo, hi = sorted((f + s_ * 0.04, f + s_ * 0.055))
        b('door lever', min(h - 0.01, h + k), max(h + 0.01, h + k), lo, hi, 0.99, 1.01, black_m, 0.004)


def toiletries(x, y, z, along='x'):
    """What people really keep by a basin: a tray with face wash, serum and cream, and a brush cup. No labels."""
    CUR[0] = C_DECOR
    q = (lambda d, e: (x + d, y + e)) if along == 'x' else (lambda d, e: (x + e, y + d))
    a, b = q(-0.15, -0.055), q(0.15, 0.055)
    box('tray', min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1]), z, z + 0.012, ceramic['grey'], bevel=0.004)
    z += 0.012
    white, amber = mat('bottle white', (0.86, 0.85, 0.82), 0.3), mat('bottle amber', (0.28, 0.12, 0.04), 0.12)
    sage_, lid = mat('bottle sage', (0.42, 0.5, 0.42), 0.35), mat('bottle cap', (0.05, 0.05, 0.05), 0.35)
    for d, e, h, r, m_, pump in ((-0.11, 0.0, 0.15, 0.03, white, True), (-0.035, 0.012, 0.13, 0.027, amber, True), (0.035, 0.0, 0.085, 0.017, sage_, False)):
        cyl('bottle', *q(d, e), z, h, r, m_)
        cyl('bottle neck', *q(d, e), z + h, 0.018, r * 0.45, lid)
        if pump:
            cyl('pump', *q(d, e), z + h + 0.018, 0.02, 0.005, lid)
            t0, t1 = q(d, e), q(d + 0.035, e)
            tube('pump spout', [(*t0, z + h + 0.04), (*t1, z + h + 0.036)], 0.005, lid)
    cyl('cream jar', *q(0.1, 0.0), z, 0.04, 0.032, white)
    cyl('cream lid', *q(0.1, 0.0), z + 0.04, 0.014, 0.033, lid)


# ----------------------------------------------------------------- furniture
def sofa(x0, y0, x1, y1, face, m, leg_m=None, arm=0.18, back=0.22, seat_h=0.42):
    """A modern sofa filling the footprint; `face` = side the seat opens to (y-, y+, x-, x+)."""
    CUR[0] = C_FURN
    objs = []
    lm = leg_m or black_m
    # base
    objs.append(box('sofa base', x0, y0, x1, y1, 0.08, 0.3, m, bevel=0.03))
    for (lx, ly) in ((x0 + 0.06, y0 + 0.06), (x1 - 0.06, y0 + 0.06), (x0 + 0.06, y1 - 0.06), (x1 - 0.06, y1 - 0.06)):
        objs.append(cyl('sofa leg', lx, ly, 0, 0.08, 0.018, lm))
    horiz = face in ('y-', 'y+')
    if horiz:
        by0, by1 = (y1 - back, y1) if face == 'y-' else (y0, y0 + back)
        objs.append(box('sofa back', x0 + 0.004, by0, x1 - 0.004, by1, 0.3, 0.8, m, bevel=0.05))
        for ax in ((x0, x0 + arm), (x1 - arm, x1)):
            objs.append(box('sofa arm', ax[0], y0 + (0.004 if face == 'y+' else 0), ax[1], y1 - (0.004 if face == 'y-' else 0), 0.3, 0.62, m, bevel=0.05))
        n_ = max(2, round((x1 - x0 - 2 * arm) / 0.75))
        sy0, sy1 = (y0, y1 - back) if face == 'y-' else (y0 + back, y1)
        for k in range(n_):
            a = x0 + arm + (x1 - x0 - 2 * arm) * k / n_ + 0.004
            b_ = x0 + arm + (x1 - x0 - 2 * arm) * (k + 1) / n_ - 0.004
            objs.append(box('seat cushion', a, sy0 + 0.01, b_, sy1, 0.3, seat_h + 0.02, m, bevel=0.05))
            objs.append(box('back cushion', a, (by0 - 0.16) if face == 'y-' else by1, b_, by0 if face == 'y-' else by1 + 0.16, seat_h, 0.85, m, bevel=0.07))
    else:
        bx0, bx1 = (x1 - back, x1) if face == 'x-' else (x0, x0 + back)
        objs.append(box('sofa back', bx0, y0 + 0.004, bx1, y1 - 0.004, 0.3, 0.8, m, bevel=0.05))
        for ay in ((y0, y0 + arm), (y1 - arm, y1)):
            objs.append(box('sofa arm', x0 + (0.004 if face == 'x+' else 0), ay[0], x1 - (0.004 if face == 'x-' else 0), ay[1], 0.3, 0.62, m, bevel=0.05))
        n_ = max(2, round((y1 - y0 - 2 * arm) / 0.75))
        sx0, sx1 = (x0, x1 - back) if face == 'x-' else (x0 + back, x1)
        for k in range(n_):
            a = y0 + arm + (y1 - y0 - 2 * arm) * k / n_ + 0.004
            b_ = y0 + arm + (y1 - y0 - 2 * arm) * (k + 1) / n_ - 0.004
            objs.append(box('seat cushion', sx0 + 0.01, a, sx1, b_, 0.3, seat_h + 0.02, m, bevel=0.05))
            objs.append(box('back cushion', (bx0 - 0.16) if face == 'x-' else bx1, a, bx0 if face == 'x-' else bx1 + 0.16, b_, seat_h, 0.85, m, bevel=0.07))
    return objs


def cushion(x, y, z, w, m, rot=0):
    CUR[0] = C_DECOR
    o = soft_pillow(x, y, z, w, w * 0.92, 0.17, m, -rot, math.radians(76), seed=x + y)
    o.location.z = z + w * 0.44
    return o


def lounge_chair(x, y, rot, m, size=0.8):
    """A soft rounded lounge chair (bouclé / velvet), facing rot degrees (0 = east)."""
    CUR[0] = C_FURN
    s = size / 2
    objs = [box('chair seat', x - s, y - s, x + s, y + s, 0.0, 0.42, m, bevel=0.12),
            box('chair back', x - s, y - s, x - s + 0.2, y + s, 0.3, 0.78, m, bevel=0.1),
            box('chair arm L', x - s, y - s, x + s * 0.7, y - s + 0.18, 0.3, 0.62, m, bevel=0.08),
            box('chair arm R', x - s, y + s - 0.18, x + s * 0.7, y + s, 0.3, 0.62, m, bevel=0.08)]
    return group('lounge chair', objs, x, y, rot, C_FURN)


def dining_chair(x, y, rot, frame_m, seat_m, back_m=None):
    """Mid-century chair: wood/black frame, cushioned seat, cane or upholstered back. Faces rot (0 = east)."""
    CUR[0] = C_FURN
    objs = []
    for (dx, dy) in [(-0.2, -0.2), (0.2, -0.2), (-0.2, 0.2), (0.2, 0.2)]:
        objs.append(box('chair leg', x + dx - 0.016, y + dy - 0.016, x + dx + 0.016, y + dy + 0.016, 0, 0.45 if dx > 0 else 0.84, frame_m, bevel=0.004))
    objs.append(box('chair seat', x - 0.22, y - 0.22, x + 0.22, y + 0.22, 0.42, 0.48, seat_m, bevel=0.012))
    objs.append(box('chair back', x - 0.23, y - 0.2, x - 0.2, y + 0.2, 0.55, 0.82, back_m or seat_m, bevel=0.006))
    objs.append(box('chair top rail', x - 0.235, y - 0.22, x - 0.195, y + 0.22, 0.8, 0.84, frame_m, bevel=0.005))
    return group('dining chair', objs, x, y, rot, C_FURN)


def bar_stool(x, y, m_seat, m_frame, h=0.75):
    CUR[0] = C_FURN
    objs = [cyl('stool seat', x, y, h - 0.05, 0.05, 0.19, m_seat)]
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        objs.append(tube('stool leg', [(x + 0.12 * math.cos(a), y + 0.12 * math.sin(a), h - 0.05), (x + 0.2 * math.cos(a), y + 0.2 * math.sin(a), 0)], 0.011, m_frame))
    pts = [(x + 0.165 * math.cos(2 * math.pi * k / 24), y + 0.165 * math.sin(2 * math.pi * k / 24), 0.28) for k in range(25)]
    objs.append(tube('stool foot ring', pts, 0.008, m_frame))
    return objs


def soft_pillow(x, y, z, w, d, h, m, rot=0.0, lean=0.0, seed=0):
    """A filled pillow: full in the middle, thin at the seams, slightly pinched corners. w runs along x."""
    from mathutils import noise as mn
    bm = bmesh.new()
    n = 28
    def put(u, v, side):
        f = max(0.0, (1 - abs(u) ** 2.6)) ** 0.5 * max(0.0, (1 - abs(v) ** 2.6)) ** 0.5
        k = mn.noise(mathutils.Vector((u * 2.2 + seed, v * 2.2, side * 3))) * 0.18 + 1
        return bm.verts.new((w / 2 * u * (1 - 0.07 * v * v), d / 2 * v * (1 - 0.07 * u * u), side * h / 2 * f * k))
    for side in (1, -1):
        g = [[put(-1 + 2 * a / n, -1 + 2 * b / n, side) for b in range(n + 1)] for a in range(n + 1)]
        for a in range(n):
            for b in range(n):
                q = (g[a][b], g[a + 1][b], g[a + 1][b + 1], g[a][b + 1])
                bm.faces.new(q if side > 0 else q[::-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    me = bpy.data.meshes.new('pillow'); bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new('pillow', me); me.materials.append(m)
    o.location = (*P(x, y), z + h / 2)
    o.rotation_euler = (lean, 0, math.radians(rot))
    CUR[0].objects.link(o)
    return o


def drape(name, x0, y0, x1, y1, z, m, over, thick=0.03, frames=45, cell=0.032, seed=1, stiff=4.0, puff=0.012):
    """Cloth dropped over the objects in `over` and left where it settles: folds and hanging edges are real."""
    a, b = P(x0, y1), P(x1, y0)
    nx, ny = max(8, int((b[0] - a[0]) / cell)), max(8, int((b[1] - a[1]) / cell))
    rnd = random.Random(seed)
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    def corner(px, py, q=0.2):                      # rounded corners: square ones settle into horns
        ex, ey = min(px - a[0], b[0] - px), min(py - a[1], b[1] - py)
        if ex < q and ey < q:
            dx, dy = q - ex, q - ey
            r_ = max(dx, dy) / math.hypot(dx, dy)
            px += (dx - dx * r_) * (1 if px - a[0] < b[0] - px else -1)
            py += (dy - dy * r_) * (1 if py - a[1] < b[1] - py else -1)
        return px, py
    vs = [[bm.verts.new((a[0] + (b[0] - a[0]) * i / nx + rnd.uniform(-.002, .002), a[1] + (b[1] - a[1]) * k / ny + rnd.uniform(-.002, .002),
                         z + 0.012 * math.sin(i * .55 + seed) * math.sin(k * .37))) for k in range(ny + 1)] for i in range(nx + 1)]
    for row in vs:
        for v in row:
            v.co.x, v.co.y = corner(v.co.x, v.co.y)
    for i in range(nx):
        for k in range(ny):
            bm.faces.new((vs[i][k], vs[i + 1][k], vs[i + 1][k + 1], vs[i][k + 1]))
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); CUR[0].objects.link(o); me.materials.append(m)
    add_uv(o, globals().get('_uv_turn', False))
    cols = []
    for t in over:
        c = t.modifiers.new('hit', 'COLLISION'); cols.append((t, c))
        t.collision.thickness_outer = 0.012; t.collision.cloth_friction = 25
    c = o.modifiers.new('cloth', 'CLOTH')
    c.settings.quality = 6; c.settings.mass = 0.35
    c.settings.bending_stiffness = stiff; c.settings.tension_stiffness = 25; c.settings.compression_stiffness = 25; c.settings.shear_stiffness = 8
    c.settings.air_damping = 3
    c.collision_settings.distance_min = 0.01
    c.point_cache.frame_start, c.point_cache.frame_end = 1, frames
    for f in range(1, frames + 1):
        sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    done = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); o.data = done
    for t, md in cols:
        t.modifiers.remove(md)
    sc.frame_set(1)
    for p in done.polygons:
        p.use_smooth = True
    sd = o.modifiers.new('thick', 'SOLIDIFY'); sd.thickness = thick; sd.offset = 1
    ss = o.modifiers.new('soft', 'SUBSURF'); ss.levels = 1; ss.render_levels = 1
    if puff:
        tx = bpy.data.textures.new(name + ' puff', 'CLOUDS'); tx.noise_scale = 0.28
        dp = o.modifiers.new('puff', 'DISPLACE'); dp.texture = tx; dp.strength = puff; dp.mid_level = 0.5; dp.texture_coords = 'GLOBAL'
    return o


def bed(x0, y0, x1, y1, head, frame_m, duvet_m, throw_m, pillow_ms=None):
    """Bed in footprint; head = side of the headboard (N, S, W, E). Bedding is draped cloth."""
    CUR[0] = C_FURN
    base = box('bed base', x0, y0, x1, y1, 0.06, 0.30, frame_m, bevel=0.015)
    mt = box('mattress', x0 + 0.03, y0 + 0.03, x1 - 0.03, y1 - 0.03, 0.30, 0.52, linen, bevel=0.06)
    fl = box('bed floor', x0 - 0.6, y0 - 0.6, x1 + 0.6, y1 + 0.6, -0.05, 0.0, linen)
    side, foot, clear = 0.2, 0.2, 0.52      # how far the duvet hangs over, and the bare part at the head
    tw = 0.62                               # throw depth
    if head in ('N', 'S'):
        dv = (x0 - side, y0 + clear, x1 + side, y1 + foot) if head == 'N' else (x0 - side, y0 - foot, x1 + side, y1 - clear)
        th = (x0 - 0.3, y1 - tw - 0.12, x1 + 0.3, y1 - 0.12) if head == 'N' else (x0 - 0.3, y0 + 0.12, x1 + 0.3, y0 + 0.12 + tw)
    else:
        dv = (x0 + clear, y0 - side, x1 + foot, y1 + side) if head == 'W' else (x0 - foot, y0 - side, x1 - clear, y1 + side)
        th = (x1 - tw - 0.12, y0 - 0.3, x1 - 0.12, y1 + 0.3) if head == 'W' else (x0 + 0.12, y0 - 0.3, x0 + 0.12 + tw, y1 + 0.3)
    d = drape('duvet', *dv, 0.60, duvet_m, [mt, base, fl], thick=0.05, seed=3, stiff=6, puff=0.03)
    if throw_m is not None:
        drape('throw', *th, 0.72, throw_m, [d, mt, base, fl], thick=0.008, seed=7, stiff=1.5, cell=0.028, puff=0.0)
    bpy.data.objects.remove(fl)
    ms = pillow_ms or [linen, linen]
    for k, f in enumerate((0.26, 0.74)):
        for row in (0, 1):
            in_, tip = (0.2, 0.5) if row == 0 else (0.42, 0.22)
            if head in ('N', 'S'):
                px, py = x0 + (x1 - x0) * f, (y0 + in_ if head == 'N' else y1 - in_)
                soft_pillow(px, py, 0.55 + 0.03 * row, 0.68, 0.46, 0.2, linen if row == 0 else ms[k % 2], 0, tip if head == 'N' else -tip, seed=k + row * 5)
            else:
                px, py = (x0 + in_ if head == 'W' else x1 - in_), y0 + (y1 - y0) * f
                soft_pillow(px, py, 0.55 + 0.03 * row, 0.68, 0.46, 0.2, linen if row == 0 else ms[k % 2], 90 if head == 'W' else -90, tip, seed=k + row * 5)


def table_lamp(x, y, z, base_m, shade_color=(0.95, 0.9, 0.82)):
    CUR[0] = C_DECOR
    cyl('lamp base', x, y, z, 0.22, 0.05, base_m)
    cyl('lamp shade', x, y, z + 0.2, 0.2, 0.13, sheer_mat('lamp shade', shade_color, 0.85))
    CUR[0] = C_LIGHT
    bpy.ops.object.light_add(type='POINT', location=(*P(x, y), z + 0.3))
    l = bpy.context.object; link(l); l.data.energy = 12; l.data.color = WARM; l.data.shadow_soft_size = 0.06


def paper_floor_lamp(x, y, h=1.5):
    CUR[0] = C_DECOR
    cyl('lamp stem', x, y, 0, h - 0.4, 0.012, black_m)
    cyl('paper lamp', x, y, h - 0.45, 0.5, 0.2, sheer_mat('rice paper', (0.97, 0.93, 0.85), 0.92), verts=64)
    CUR[0] = C_LIGHT
    bpy.ops.object.light_add(type='POINT', location=(*P(x, y), h - 0.2))
    l = bpy.context.object; link(l); l.data.energy = 30; l.data.color = WARM; l.data.shadow_soft_size = 0.15


def art(name, x0, y0, x1, y1, z0, z1, palette, frame=None, seed=1):
    """A framed abstract print on a wall (thin box x0..y1 lies against the wall)."""
    CUR[0] = C_DECOR
    m, n, L, b = nodes_mat(name)
    tc = n.new('ShaderNodeTexCoord')
    vo = n.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 1.6 + seed * 0.4
    try:
        vo.voronoi_dimensions = '4D'
        vo.inputs['W'].default_value = seed
    except Exception:
        pass
    L.new(tc.outputs['Generated'], vo.inputs['Vector'])
    r = n.new('ShaderNodeValToRGB')
    r.color_ramp.interpolation = 'CONSTANT'
    r.color_ramp.elements[0].color = (*palette[0], 1)
    r.color_ramp.elements[1].position = 0.5; r.color_ramp.elements[1].color = (*palette[1], 1)
    e = r.color_ramp.elements.new(0.78); e.color = (*palette[2], 1)
    L.new(vo.outputs['Distance'], r.inputs[0]); L.new(r.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.9
    box(name + ' frame', x0, y0, x1, y1, z0, z1, frame or black_m)
    thin_x = x1 - x0 < y1 - y0
    if thin_x:
        box(name, x0 - 0.002, y0 + 0.03, x1 + 0.002, y1 - 0.03, z0 + 0.03, z1 - 0.03, m)
    else:
        box(name, x0 + 0.03, y0 - 0.002, x1 - 0.03, y1 + 0.002, z0 + 0.03, z1 - 0.03, m)


def rug(name, x0, y0, x1, y1, c0, c1, checker=False, scale=None):
    CUR[0] = C_DECOR
    m, n, L, b = nodes_mat(name)
    if checker:
        tc = n.new('ShaderNodeTexCoord')
        ch = n.new('ShaderNodeTexChecker'); ch.inputs['Scale'].default_value = scale or 9
        ch.inputs['Color1'].default_value = (*c0, 1); ch.inputs['Color2'].default_value = (*c1, 1)
        L.new(tc.outputs['Generated'], ch.inputs['Vector'])
        L.new(ch.outputs['Color'], b.inputs['Base Color'])
    else:
        L.new(ramp(n, L, noise(n, 220, 4), c0, c1), b.inputs['Base Color'])
    bump(n, L, b, noise(n, 260, 3), 0.5, 0.003)
    b.inputs['Roughness'].default_value = 1.0
    return box(name, x0, y0, x1, y1, 0.003, 0.016, m, bevel=0.004)


def curtain(name, ya, yb, xw, m, folds_per_m=8, amp=0.035, z1=None, axis='y'):
    """Gathered curtain along a window: axis='y' hangs along y at x=xw; axis='x' along x at y=xw."""
    CUR[0] = C_DECOR
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    nx = int(abs(yb - ya) * folds_per_m * 8)
    top = z1 or (H - 0.02)
    verts = []
    for i in range(nx + 1):
        f = i / nx
        t = ya + (yb - ya) * f
        o = xw + amp * math.sin(f * abs(yb - ya) * folds_per_m * 2 * math.pi)
        x, y = (o, t) if axis == 'y' else (t, o)
        verts.append([bm.verts.new((*P(x, y), 0.015 + (top - 0.015) * j / 2)) for j in range(3)])
    for i in range(nx):
        for j in range(2):
            bm.faces.new((verts[i][j], verts[i + 1][j], verts[i + 1][j + 1], verts[i][j + 1]))
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.data.materials.append(m)
    for p in o.data.polygons:
        p.use_smooth = True
    CUR[0].objects.link(o)
    return o


def curtain_rod(a, b, w, along='y', m=None):
    CUR[0] = C_DECOR
    if along == 'y':
        tube('curtain rod', [(w, a, H - 0.12), (w, b, H - 0.12)], 0.012, m or black_m)
    else:
        tube('curtain rod', [(a, w, H - 0.12), (b, w, H - 0.12)], 0.012, m or black_m)


def vase(x, y, z, h, r, m):
    CUR[0] = C_DECOR
    return ball('vase', x, y, z + h / 2, r, r, h / 2, m)


def branches(x, y, z, n_=7, height=0.9):
    CUR[0] = C_DECOR
    for k in range(n_):
        cu = bpy.data.curves.new('branch', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.003
        sp = cu.splines.new('BEZIER'); sp.bezier_points.add(3)
        ang = random.uniform(0, 2 * math.pi); tilt = random.uniform(0.15, 0.45); hh = height * random.uniform(0.7, 1.1)
        bx, by = P(x, y)
        for j, bpt in enumerate(sp.bezier_points):
            f = j / 3; r_ = tilt * hh * f * f
            bpt.co = (bx + math.cos(ang) * r_, by + math.sin(ang) * r_, z + hh * f)
            bpt.handle_left_type = bpt.handle_right_type = 'AUTO'
        o = bpy.data.objects.new('dried branch', cu); o.data.materials.append(twig); CUR[0].objects.link(o)


BOOK_COLS = [(0.82, 0.79, 0.72), (0.55, 0.47, 0.38), (0.25, 0.24, 0.23), (0.70, 0.64, 0.55), (0.9, 0.88, 0.84), (0.42, 0.38, 0.33)]
BOOK_MATS = [mat(f'book {i}', c, 0.7) for i, c in enumerate(BOOK_COLS)]


def books_row(x, y, z, n_, along='x', depth_dir=-1):
    CUR[0] = C_DECOR
    p = x if along == 'x' else y
    for k in range(n_):
        w = random.uniform(0.022, 0.04); h = random.uniform(0.19, 0.25); d = random.uniform(0.15, 0.19)
        if along == 'x':
            box('book', p, y + min(0, depth_dir * d), p + w, y + max(0, depth_dir * d), z, z + h, random.choice(BOOK_MATS), bevel=0.002)
        else:
            box('book', x + min(0, depth_dir * d), p, x + max(0, depth_dir * d), p + w, z, z + h, random.choice(BOOK_MATS), bevel=0.002)
        p += w + 0.002


def book_stack(x, y, z, n_):
    CUR[0] = C_DECOR
    zz = z
    for k in range(n_):
        t = random.uniform(0.025, 0.04); w = random.uniform(0.17, 0.22)
        box('book flat', x - w / 2, y - 0.08, x + w / 2, y + 0.08, zz, zz + t, random.choice(BOOK_MATS), bevel=0.002)
        zz += t
    return zz


def glass_items(x, y, z, n_, step=0.09, along='x'):
    CUR[0] = C_DECOR
    gm = glass_thin('glassware', (0.95, 0.97, 0.96), 0.15)
    for k in range(n_):
        xx, yy = (x + k * step, y) if along == 'x' else (x, y + k * step)
        cyl('glass', xx, yy, z, 0.16 if k % 2 else 0.11, 0.035, gm)


def bottles(x, y, z, n_, step=0.1, along='x'):
    CUR[0] = C_DECOR
    bm_ = glass_thin('bottle glass', (0.25, 0.12, 0.08), 0.2)
    for k in range(n_):
        xx, yy = (x + k * step, y) if along == 'x' else (x, y + k * step)
        cyl('bottle', xx, yy, z, 0.22, 0.037, bm_)
        cyl('bottle neck', xx, yy, z + 0.22, 0.09, 0.013, bm_)


def downlights(points, energy=70, zc=H, spot=75):
    for (x, y) in points:
        cyl('downlight', x, y, zc - 0.002, 0.003, 0.035, dl_m, c=C_CEIL)
        bpy.ops.object.light_add(type='SPOT', location=(*P(x, y), zc - 0.01))
        l = bpy.context.object
        link(l, C_LIGHT)
        l.data.energy = energy
        l.data.color = WARM
        l.data.spot_size = math.radians(spot)
        l.data.spot_blend = 0.6
        l.data.shadow_soft_size = 0.02


def cove_island(x0, y0, x1, y1, drop=0.14):
    """Dropped ceiling island with a hidden LED cove on all sides."""
    box('ceiling island', x0, y0, x1, y1, H - drop - 0.06, H - drop + 0.04, ceiling_m, c=C_CEIL)
    for a in [(x0, y0 - 0.02, x1, y0), (x0, y1, x1, y1 + 0.02), (x0 - 0.02, y0, x0, y1), (x1, y0, x1 + 0.02, y1)]:
        box('cove LED', *a, H - drop + 0.03, H - drop + 0.05, cove_m, c=C_CEIL)
    return H - drop - 0.06


def slat_wall(name, x0, y0, x1, y1, m, along='x', slat=0.035, gap=0.015, z0=0.0, z1=H, wall_side='-'):
    """Vertical slat panelling in the zone x0..y1 against a wall; wall_side '-' = wall at x0 (or y0), '+' = at x1 (or y1)."""
    CUR[0] = C_KIT
    if along == 'y':        # panel runs along y, wall is at x0 or x1
        bx = (x0, x0 + 0.008) if wall_side == '-' else (x1 - 0.008, x1)
        box(name + ' backing', bx[0], y0, bx[1], y1, z0, z1, gap_m)
    else:
        by = (y0, y0 + 0.008) if wall_side == '-' else (y1 - 0.008, y1)
        box(name + ' backing', x0, by[0], x1, by[1], z0, z1, gap_m)
    L_ = (x1 - x0) if along == 'x' else (y1 - y0)
    n_ = int(L_ / (slat + gap))
    for k in range(n_):
        a = (x0 if along == 'x' else y0) + k * (slat + gap) + gap / 2
        if along == 'x':
            box(name, a, y0, a + slat, y1, z0, z1, m)
        else:
            box(name, x0, a, x1, a + slat, z0, z1, m)


def fluted_panel(name, x0, y0, x1, y1, m, along='x', flute=0.09, z0=0.0, z1=1.3):
    """Upholstered fluted (channel-tufted) panel: rounded vertical channels."""
    CUR[0] = C_KIT
    L_ = (x1 - x0) if along == 'x' else (y1 - y0)
    n_ = max(1, round(L_ / flute))
    w = L_ / n_
    for k in range(n_):
        a = (x0 if along == 'x' else y0) + k * w
        if along == 'x':
            box(name, a + 0.002, y0, a + w - 0.002, y1, z0, z1, m, bevel=min(0.03, (y1 - y0) * 0.45))
        else:
            box(name, x0, a + 0.002, x1, a + w - 0.002, z0, z1, m, bevel=min(0.03, (x1 - x0) * 0.45))


def portals():
    for i, w in enumerate(PORTALS):
        xm, ym = (w['x0'] + w['x1']) / 2, (w['y0'] + w['y1']) / 2
        bpy.ops.object.light_add(type='AREA', location=(*P(xm, ym), 1.3))
        a = bpy.context.object
        link(a, C_LIGHT)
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


def sky(sun_elev=24, sun_rot=200, strength=0.5):
    world = bpy.data.worlds.new('sky')
    sc.world = world
    world.use_nodes = True
    wn = world.node_tree.nodes
    s = wn.new('ShaderNodeTexSky')
    for t in ('MULTIPLE_SCATTERING', 'NISHITA', 'SINGLE_SCATTERING'):
        try:
            s.sky_type = t
            break
        except TypeError:
            pass
    s.sun_elevation = math.radians(sun_elev)
    s.sun_rotation = math.radians(sun_rot)
    try:
        s.altitude = 1350
    except Exception:
        pass
    wn['Background'].inputs['Strength'].default_value = strength
    world.node_tree.links.new(s.outputs[0], wn['Background'].inputs[0])


def daylight(sun_from=250, sun_elev=26, sun_power=4.0, sky_power=0.6, view_power=1.0, view='view_ulaanbaatar.jpg'):
    """Sun from a compass bearing (0 = north, 90 = east), sky light, and our Ulaanbaatar hills seen through the windows."""
    sky(sun_elev, 0, sky_power)
    wt = sc.world.node_tree
    wn, wl = wt.nodes, wt.links
    st = next(n for n in wn if n.type == 'TEX_SKY')
    st.sun_disc = False
    bg = wn['Background']
    co = wn.new('ShaderNodeTexCoord')
    mp = wn.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, math.radians(-90))   # the picture's middle is north
    im = wn.new('ShaderNodeTexEnvironment')
    im.image = bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), view))
    vb = wn.new('ShaderNodeBackground'); vb.inputs['Strength'].default_value = view_power
    lp = wn.new('ShaderNodeLightPath')
    mx = wn.new('ShaderNodeMixShader')
    wl.new(co.outputs['Generated'], mp.inputs[0]); wl.new(mp.outputs[0], im.inputs[0]); wl.new(im.outputs[0], vb.inputs[0])
    wl.new(lp.outputs['Is Diffuse Ray'], mx.inputs[0]); wl.new(vb.outputs[0], mx.inputs[1]); wl.new(bg.outputs[0], mx.inputs[2])
    hs = wn.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = 0.5
    wl.new(st.outputs[0], hs.inputs['Color']); wl.new(hs.outputs[0], bg.inputs[0])
    wl.new(mx.outputs[0], next(n for n in wn if n.type == 'OUTPUT_WORLD').inputs[0])
    g = bpy.data.objects.get('courtyard')
    if g:
        g.visible_camera = g.visible_glossy = g.visible_transmission = False
    bpy.ops.object.light_add(type='SUN', location=(0, 0, 30))
    l = bpy.context.object; link(l, C_LIGHT); l.name = 'Sun'
    l.data.energy = sun_power; l.data.angle = math.radians(1.0); l.data.color = (1.0, 0.93, 0.83)
    a, e = math.radians(sun_from), math.radians(sun_elev)
    to = mathutils.Vector((-math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), -math.sin(e)))
    l.rotation_euler = to.to_track_quat('-Z', 'Y').to_euler()


# ----------------------------------------------------------------- cameras + render
def pano_camera(rid, x, y, z=1.4):
    cd = bpy.data.cameras.new(f'Camera 360 {rid}')
    co = bpy.data.objects.new(f'Camera 360 {rid}', cd)
    sc.collection.objects.link(co)
    co.location = (*P(x, y), z)
    cd.type = 'PANO'
    try:
        cd.panorama_type = 'EQUIRECTANGULAR'
    except Exception:
        cd.cycles.panorama_type = 'EQUIRECTANGULAR'
    co.rotation_euler = (math.radians(90), 0, math.radians(-90))   # u = 0.5 looks east
    return co


def photo_camera(x, y, tx, ty, z=1.25, lens=17):
    cd = bpy.data.cameras.new('Camera photo')
    co = bpy.data.objects.new('Camera photo', cd)
    sc.collection.objects.link(co)
    co.location = (*P(x, y), z)
    d = mathutils.Vector((*P(tx, ty), z)) - co.location
    co.rotation_euler = (math.radians(90), 0, math.atan2(d.y, d.x) - math.pi / 2)
    cd.lens = lens
    cd.shift_y = -0.05
    return co


def plan_camera(bounds):
    pcd = bpy.data.cameras.new('Camera plan')
    pcd.type = 'ORTHO'
    pcd.ortho_scale = max(bounds[2] - bounds[0], bounds[3] - bounds[1])
    pcd.clip_end = 50
    pco = bpy.data.objects.new('Camera plan', pcd)
    sc.collection.objects.link(pco)
    pco.location = (*P((bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2), 12)
    pco['aspect'] = (bounds[3] - bounds[1]) / (bounds[2] - bounds[0])   # height / width of the plan image
    return pco


RENDER_ALL = """# Bayasakh3D: render the whole 360 tour of this apartment.
# Press Run Script. Every room renders one after another into the folder 'tour_FLAT' next to this .blend file.
# Blender looks frozen while it works; the console prints a line after each room and ALL DONE at the end.
# If it stops half way, just run it again: pictures that are finished are skipped.
import bpy, os, time
ONLY = []          # e.g. ['bedroom1'] to render just that room again
SIZE = 6144        # 360 image width (height is half); use 4096 if the graphics card runs out of memory
SAMPLES = 256
sc = bpy.context.scene
pr = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI'):
    try:
        pr.compute_device_type = kind
        pr.get_devices()
        found = [d for d in pr.devices if d.type == kind]
        if found:
            for d in pr.devices:
                d.use = d.type == kind
            sc.cycles.device = 'GPU'
            print('Graphics card:', ', '.join(d.name for d in found))
            break
    except Exception:
        pass
else:
    sc.cycles.device = 'CPU'
    print('No graphics card found, using the processor: this will be slow')
sc.cycles.samples = SAMPLES
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = 0.02
sc.render.image_settings.file_format = 'JPEG'
sc.render.image_settings.quality = 92
ceil = bpy.data.collections['Ceiling (hidden in the plan view)']
folder = bpy.path.abspath('//tour_FLAT/')
jobs = [o.name[len('Camera 360 '):] for o in bpy.data.objects if o.name.startswith('Camera 360 ')] + ['plan']
for rid in jobs:
    out = os.path.join(folder, rid + '.jpg')
    if (ONLY and rid not in ONLY) or (not ONLY and os.path.exists(out)):
        continue
    t = time.time()
    if rid == 'plan':
        sc.camera = bpy.data.objects['Camera plan']
        sc.render.resolution_x = 3072
        sc.render.resolution_y = int(3072 * sc.camera.get('aspect', 1.0))
        ceil.hide_render = True
    else:
        sc.camera = bpy.data.objects['Camera 360 ' + rid]
        sc.render.resolution_x, sc.render.resolution_y = SIZE, SIZE // 2
        ceil.hide_render = False
    sc.render.resolution_percentage = 100
    sc.render.filepath = os.path.join(folder, 'part_' + rid + '.jpg')
    bpy.ops.render.render(write_still=True)
    os.replace(sc.render.filepath, out)
    print('FLAT', rid, 'done in', round(time.time() - t), 's', flush=True)
ceil.hide_render = False
print('ALL DONE: apartment FLAT')
"""


def trim_slabs(rects, floor_m):
    """Replace the floor and ceiling by pieces that end at the facade, so none sticks out below a window."""
    for o in [o for o in bpy.data.objects if o.name in ('floor', 'ceiling')]:
        bpy.data.objects.remove(o)
    for r_ in rects:
        box('floor', *r_, -0.2, 0, floor_m, c=C_ARCH)
        box('ceiling', *r_, H, H + 0.25, ceiling_m, c=C_CEIL)


def plan_paper():
    """A white sheet under the apartment that only the top-down plan camera sees."""
    m = bpy.data.materials.new('plan paper'); m.use_nodes = True
    n, L = m.node_tree.nodes, m.node_tree.links
    n.remove(n['Principled BSDF'])
    g = n.new('ShaderNodeNewGeometry'); sp = n.new('ShaderNodeSeparateXYZ'); gt = n.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = 0.99999
    t = n.new('ShaderNodeBsdfTransparent'); e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = (0.86, 0.85, 0.83, 1); mx = n.new('ShaderNodeMixShader')
    L.new(g.outputs['Incoming'], sp.inputs[0]); L.new(sp.outputs['Z'], gt.inputs[0]); L.new(gt.outputs[0], mx.inputs[0])
    L.new(t.outputs[0], mx.inputs[1]); L.new(e.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], n['Material Output'].inputs[0])
    o = box('plan paper', BOX[0] - 5, BOX[1] - 5, BOX[2] + 5, BOX[3] + 5, -0.32, -0.3, m, c=C_ARCH)
    for a in ('visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter', 'visible_shadow'):
        setattr(o, a, False)


def finish(OUT, W, SAMPLES, VIEW, SAVE, photo, exposure=-0.2, warmth=6500):
    if warmth != 6500:
        try:
            sc.view_settings.use_white_balance = True
            sc.view_settings.white_balance_temperature = warmth
        except Exception:
            pass
    if any(i.name.startswith('view_') for i in bpy.data.images):
        plan_paper()
    txt = bpy.data.texts.new('RENDER_ALL_360')
    txt.from_string(RENDER_ALL.replace('FLAT', UNIT))
    bt = bpy.data.texts.new('BAKE_FOR_WEB')
    bt.from_string(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bake_glb.py')).read())
    sc.render.engine = 'CYCLES'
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
    sc.cycles.transmission_bounces = 8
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
    sc.view_settings.exposure = exposure
    if SAVE:
        sc.cycles.device = 'GPU'
        sc.cycles.samples = 256
        sc.camera = photo
        sc.render.resolution_x, sc.render.resolution_y = 1800, 1200
        sc.render.filepath = '//render_'
        bpy.ops.file.pack_all()
        bpy.ops.wm.save_as_mainfile(filepath=SAVE, compress=True)
    sc.cycles.device = 'CPU'
    sc.cycles.samples = SAMPLES
    sc.render.image_settings.file_format = 'PNG'
    sc.render.filepath = OUT
    C_CEIL.hide_render = False
    if VIEW.startswith('photo'):
        sc.camera = photo; sc.render.resolution_x, sc.render.resolution_y = W, W * 2 // 3
    elif VIEW == 'plan':
        sc.camera = bpy.data.objects['Camera plan']; C_CEIL.hide_render = True
        sc.render.resolution_x = W; sc.render.resolution_y = int(W * sc.camera.get('aspect', 1.0))
    else:
        sc.camera = bpy.data.objects[f'Camera 360 {VIEW}']; sc.render.resolution_x, sc.render.resolution_y = W, W // 2
    if W > 0:
        bpy.ops.render.render(write_still=True)
    print('DONE', OUT)


def round_mirror(x, y, zc, r, wall, m=None, frame=None):
    """A round mirror flat on a wall; wall = which wall it hangs on (N, S, W, E)."""
    CUR[0] = C_APPL
    rot = {'N': (math.radians(90), 0, 0), 'S': (math.radians(90), 0, 0), 'W': (0, math.radians(90), 0), 'E': (0, math.radians(90), 0)}[wall]
    out = []
    for (rr, d, mm, nm) in ((r + 0.02, 0.012, frame or brass, 'mirror frame'), (r, 0.016, m or mirror_m, 'round mirror')):
        bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=rr, depth=d, location=(*P(x, y), zc))
        o = bpy.context.object
        o.name = nm
        o.rotation_euler = rot
        o.data.materials.append(mm)
        out.append(link(o))
    return out


def zellige(name, c0, c1, size=0.1, rough=0.05):
    """Small glossy handmade-look wall tiles (kitchen splashback)."""
    m = tiles(name, c0, c1, tuple(c * 0.8 for c in c0), size, size, 0.0025, rough, veins=False, wall=True)
    n, L, b = m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes['Principled BSDF']
    bump(n, L, b, noise(n, 30, 3), 0.15, 0.002)
    return m

niche_glow = emit('niche glow', WARM, 2)


PAINTINGS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'paintings')


def painting(name, file, wall, a0, a1, w_at, z0, z1, frame=None, mount=0.0, depth=0.03):
    """A framed painting from paintings/<file>.jpg hung on a wall.
    wall = the wall it hangs on (N, S, W, E); w_at = that wall's face coordinate (x for W/E, y for N/S);
    a0..a1 = extent along the wall; mount = white passe-partout width."""
    CUR[0] = C_DECOR
    s = {'W': 1, 'E': -1, 'N': 1, 'S': -1}[wall]
    fr = frame or black_m
    if wall in ('W', 'E'):
        box(name + ' frame', min(w_at, w_at + s * depth), a0, max(w_at, w_at + s * depth), a1, z0, z1, fr, bevel=0.003)
    else:
        box(name + ' frame', a0, min(w_at, w_at + s * depth), a1, max(w_at, w_at + s * depth), z0, z1, fr, bevel=0.003)
    f = 0.025 + mount
    if mount:
        mm = mat('passe-partout', (0.9, 0.89, 0.86), 0.9)
        if wall in ('W', 'E'):
            box(name + ' mount', min(w_at, w_at + s * (depth + 0.001)), a0 + 0.025, max(w_at, w_at + s * (depth + 0.001)), a1 - 0.025, z0 + 0.025, z1 - 0.025, mm)
        else:
            box(name + ' mount', a0 + 0.025, min(w_at, w_at + s * (depth + 0.001)), a1 - 0.025, max(w_at, w_at + s * (depth + 0.001)), z0 + 0.025, z1 - 0.025, mm)
    img = bpy.data.images.load(os.path.join(PAINTINGS, file + '.jpg'), check_existing=True)
    m, n, L, b = nodes_mat(name + ' canvas')
    t = n.new('ShaderNodeTexImage'); t.image = img
    L.new(t.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.85
    d = w_at + s * (depth + 0.002)
    lo, hi = a0 + f, a1 - f
    z_lo, z_hi = z0 + f, z1 - f
    # corners in plan order; u = 0 on the viewer's left
    if wall == 'W':   # viewer looks west: left is south (large y)
        q = [(d, hi), (d, lo)]
    elif wall == 'E':
        q = [(d, lo), (d, hi)]
    elif wall == 'N':  # viewer looks north: left is west
        q = [(lo, d), (hi, d)]
    else:
        q = [(hi, d), (lo, d)]
    me = bpy.data.meshes.new(name)
    vs = [(*P(*q[0]), z_lo), (*P(*q[1]), z_lo), (*P(*q[1]), z_hi), (*P(*q[0]), z_hi)]
    me.from_pydata(vs, [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for i, co in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = co
    o = bpy.data.objects.new(name, me)
    o.data.materials.append(m)
    CUR[0].objects.link(o)
    return o


def picture_light(wall, a0, a1, w_at, z, m=None):
    """A slim brass picture light above a painting (wall as in painting())."""
    CUR[0] = C_DECOR
    s = {'W': 1, 'E': -1, 'N': 1, 'S': -1}[wall]
    am = (a0 + a1) / 2
    if wall in ('W', 'E'):
        tube('picture light arm', [(w_at, am, z), (w_at + s * 0.12, am, z + 0.05)], 0.008, m or brass)
        box('picture light', min(w_at + s * 0.1, w_at + s * 0.16), a0, max(w_at + s * 0.1, w_at + s * 0.16), a1, z + 0.03, z + 0.07, m or brass, bevel=0.01)
        loc = P(w_at + s * 0.13, am)
    else:
        tube('picture light arm', [(am, w_at, z), (am, w_at + s * 0.12, z + 0.05)], 0.008, m or brass)
        box('picture light', a0, min(w_at + s * 0.1, w_at + s * 0.16), a1, max(w_at + s * 0.1, w_at + s * 0.16), z + 0.03, z + 0.07, m or brass, bevel=0.01)
        loc = P(am, w_at + s * 0.13)
    CUR[0] = C_LIGHT
    bpy.ops.object.light_add(type='AREA', location=(*loc, z + 0.025))
    l = bpy.context.object; link(l); l.data.shape = 'RECTANGLE'; l.data.size = (a1 - a0); l.data.size_y = 0.03
    l.data.energy = 15; l.data.color = WARM
    if wall in ('W', 'E'):
        l.rotation_euler = (0, 0, math.radians(90))
    l.rotation_euler.x = math.radians(180)


def terrazzo(name, base, chips, scale=38.0, size=0.32, rough=0.25):
    """Terrazzo: a cream matrix with random coloured stone chips (world space, works on floors and walls)."""
    m, n, L, b = nodes_mat(name)
    g = n.new('ShaderNodeNewGeometry')
    vo = n.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = scale
    vo.inputs['Randomness'].default_value = 1.0
    L.new(g.outputs['Position'], vo.inputs['Vector'])
    warp = noise(n, scale * 1.7, 3, 0.5, 0.0, g.outputs['Position'], L)
    d = M(n, L, 'ADD', vo.outputs['Distance'], M(n, L, 'MULTIPLY', warp, 0.18))
    chip = M(n, L, 'LESS_THAN', d, size + 0.09)
    r = n.new('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT'
    k = len(chips)
    r.color_ramp.elements[0].color = (*chips[0], 1)
    r.color_ramp.elements[1].position = 1 / k; r.color_ramp.elements[1].color = (*chips[1 % k], 1)
    for i in range(2, k):
        e = r.color_ramp.elements.new(i / k); e.color = (*chips[i], 1)
    sep = n.new('ShaderNodeSeparateColor')
    L.new(vo.outputs['Color'], sep.inputs[0]); L.new(sep.outputs[0], r.inputs[0])
    keep = M(n, L, 'MULTIPLY', chip, M(n, L, 'LESS_THAN', sep.outputs[1], 0.55))   # only some cells become chips
    matrix = ramp(n, L, noise(n, 6, 6), base, tuple(min(1, c + 0.03) for c in base))
    L.new(mix_rgb(n, L, keep, matrix, r.outputs[0]), b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    return m


exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'decor.py')).read())
