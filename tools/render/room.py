# Builds one room of the real floor plan in Blender and renders a 360° panorama.
# python3 room.py <out.png> <width> <samples> [view]
import bpy, json, math, sys, mathutils

OUT, W, SAMPLES = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
VIEW = sys.argv[4] if len(sys.argv) > 4 else 'pano'
PLAN = '/home/claude/apartment3d/src/data/real/plan_1R_typ.json'
FURN = '/home/claude/furn'
CX, CY = 26.35, 7.7          # room centre on the plan (metres) = scene origin
BOX = (15.5, -0.5, 31.5, 13.0)  # plan area that is built
H = 2.8                       # floor to ceiling
FLOOR_Z = 24.0                # 8th floor: ground is this far below

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
P = lambda x, y: (x - CX, -(y - CY))  # plan -> scene (plan y grows south)


def mat(name, color, rough=0.5, metal=0.0, **kw):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    for k, v in kw.items():
        b.inputs[k].default_value = v
    return m


def box(name, x0, y0, x1, y1, z0, z1, m):
    a, b = P(x0, y0), P(x1, y1)
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.name = name
    o.scale = (abs(b[0] - a[0]), abs(b[1] - a[1]), z1 - z0)
    o.location = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (z0 + z1) / 2)
    o.data.materials.append(m)
    return o


def inside(r):
    return r['x1'] > BOX[0] and r['x0'] < BOX[2] and r['y1'] > BOX[1] and r['y0'] < BOX[3]


# ---------- materials ----------
wall_m = mat('wall', (0.86, 0.84, 0.80), 0.85)
ceil_m = mat('ceiling', (0.92, 0.92, 0.90), 0.9)
frame_m = mat('frame', (0.12, 0.12, 0.13), 0.4, 0.6)
glass_m = bpy.data.materials.new('glass')
glass_m.use_nodes = True
gn = glass_m.node_tree.nodes
gn.remove(gn['Principled BSDF'])
gl = gn.new('ShaderNodeBsdfGlass')
gl.inputs['Roughness'].default_value = 0.0
gl.inputs['IOR'].default_value = 1.45
# thin window glass: light passes straight through, the glass only adds a reflection
tr = gn.new('ShaderNodeBsdfTransparent')
mix = gn.new('ShaderNodeMixShader')
fr = gn.new('ShaderNodeFresnel')
fr.inputs['IOR'].default_value = 1.45
glass_m.node_tree.links.new(fr.outputs[0], mix.inputs[0])
glass_m.node_tree.links.new(tr.outputs[0], mix.inputs[1])
glass_m.node_tree.links.new(gl.outputs[0], mix.inputs[2])
glass_m.node_tree.links.new(mix.outputs[0], gn['Material Output'].inputs[0])

# oak planks: wave texture grain + per-plank tint
floor_m = bpy.data.materials.new('oak')
floor_m.use_nodes = True
nt = floor_m.node_tree
n, L = nt.nodes, nt.links
bs = n['Principled BSDF']
tc = n.new('ShaderNodeNewGeometry')  # world position: planks keep their real size
mp = n.new('ShaderNodeMapping')
mp.inputs['Scale'].default_value = (1, 1, 1)
L.new(tc.outputs['Position'], mp.inputs[0])
sep = n.new('ShaderNodeSeparateXYZ')
L.new(mp.outputs[0], sep.inputs[0])
# plank index: 0.19 m wide boards along x, staggered 1.2 m lengths
plank_w = n.new('ShaderNodeMath'); plank_w.operation = 'DIVIDE'; plank_w.inputs[1].default_value = 0.19
L.new(sep.outputs['Y'], plank_w.inputs[0])
row = n.new('ShaderNodeMath'); row.operation = 'FLOOR'
L.new(plank_w.outputs[0], row.inputs[0])
off = n.new('ShaderNodeMath'); off.operation = 'MULTIPLY'; off.inputs[1].default_value = 0.37
L.new(row.outputs[0], off.inputs[0])
xs = n.new('ShaderNodeMath'); xs.operation = 'ADD'
L.new(sep.outputs['X'], xs.inputs[0]); L.new(off.outputs[0], xs.inputs[1])
xl = n.new('ShaderNodeMath'); xl.operation = 'DIVIDE'; xl.inputs[1].default_value = 1.2
L.new(xs.outputs[0], xl.inputs[0])
col = n.new('ShaderNodeMath'); col.operation = 'FLOOR'
L.new(xl.outputs[0], col.inputs[0])
idx = n.new('ShaderNodeMath'); idx.operation = 'ADD'
L.new(row.outputs[0], idx.inputs[0]); L.new(col.outputs[0], idx.inputs[1])
idx2 = n.new('ShaderNodeMath'); idx2.operation = 'MULTIPLY'; idx2.inputs[1].default_value = 7.13
L.new(idx.outputs[0], idx2.inputs[0])
wn = n.new('ShaderNodeTexWhiteNoise'); wn.noise_dimensions = '1D'
L.new(idx2.outputs[0], wn.inputs['W'])
wave = n.new('ShaderNodeTexWave'); wave.wave_type = 'BANDS'; wave.bands_direction = 'Y'
wave.inputs['Scale'].default_value = 2.2; wave.inputs['Distortion'].default_value = 3; wave.inputs['Detail'].default_value = 2
L.new(mp.outputs[0], wave.inputs['Vector'])
ramp = n.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].color = (0.40, 0.27, 0.16, 1)
ramp.color_ramp.elements[1].color = (0.56, 0.40, 0.25, 1)
mixv = n.new('ShaderNodeMix'); mixv.data_type = 'FLOAT'; mixv.inputs['Factor'].default_value = 0.6
L.new(wave.outputs['Fac'], mixv.inputs['A']); L.new(wn.outputs['Value'], mixv.inputs['B'])
L.new(mixv.outputs['Result'], ramp.inputs[0])
L.new(ramp.outputs[0], bs.inputs['Base Color'])
bs.inputs['Roughness'].default_value = 0.38
# board seams
sx = n.new('ShaderNodeMath'); sx.operation = 'FRACT'; L.new(plank_w.outputs[0], sx.inputs[0])
seam = n.new('ShaderNodeMath'); seam.operation = 'LESS_THAN'; seam.inputs[1].default_value = 0.025
L.new(sx.outputs[0], seam.inputs[0])
bump = n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.25
inv = n.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1
L.new(seam.outputs[0], inv.inputs[1]); L.new(inv.outputs[0], bump.inputs['Height'])
L.new(bump.outputs[0], bs.inputs['Normal'])

# ---------- structure from the plan ----------
plan = json.load(open(PLAN))
x0, y0, x1, y1 = BOX
fl = box('floor', x0, y0, x1, y1, -0.2, 0, floor_m)
box('ceiling', x0, y0, x1, y1, H, H + 0.25, ceil_m)
for i, w in enumerate(plan['walls']):
    # hairlines on the drawing (facade outline behind balcony glass) are not walls
    if inside(w) and min(w['x1'] - w['x0'], w['y1'] - w['y0']) >= 0.05:
        box(f'wall{i}', w['x0'], w['y0'], w['x1'], w['y1'], 0, H, wall_m)
for i, s in enumerate(plan.get('solids', [])):
    if inside(s):
        box(f'solid{i}', s['x0'], s['y0'], s['x1'], s['y1'], 0, H, wall_m)
portals = []
for i, w in enumerate(plan['windows']):
    if not inside(w):
        continue
    sill, head = 0.0, 2.55  # floor-to-ceiling glazing as in the plan's living rooms
    box(f'sill{i}', w['x0'], w['y0'], w['x1'], w['y1'], 0, 0.04, frame_m)
    box(f'head{i}', w['x0'], w['y0'], w['x1'], w['y1'], head, H, wall_m)
    t = 0.06
    if w['axis'] == 'v':
        xm = (w['x0'] + w['x1']) / 2
        box(f'glass{i}', xm - 0.006, w['y0'], xm + 0.006, w['y1'], 0.04, head, glass_m)
        n_m = max(1, round((w['y1'] - w['y0']) / 1.0))
        for k in range(n_m + 1):
            yy = w['y0'] + (w['y1'] - w['y0']) * k / n_m
            box(f'mul{i}_{k}', xm - t / 2, yy - t / 2, xm + t / 2, yy + t / 2, 0.04, head, frame_m)
        box(f'tr{i}', xm - t / 2, w['y0'], xm + t / 2, w['y1'], head - t, head, frame_m)
        box(f'br{i}', xm - t / 2, w['y0'], xm + t / 2, w['y1'], 0.04, 0.04 + t, frame_m)
    else:
        ym = (w['y0'] + w['y1']) / 2
        box(f'glass{i}', w['x0'], ym - 0.006, w['x1'], ym + 0.006, 0.04, head, glass_m)
        n_m = max(1, round((w['x1'] - w['x0']) / 1.0))
        for k in range(n_m + 1):
            xx = w['x0'] + (w['x1'] - w['x0']) * k / n_m
            box(f'mul{i}_{k}', xx - t / 2, ym - t / 2, xx + t / 2, ym + t / 2, 0.04, head, frame_m)
        box(f'tr{i}', w['x0'], ym - t / 2, w['x1'], ym + t / 2, head - t, head, frame_m)
    portals.append(w)

# skirting boards along the living room walls
skirt_m = mat('skirting', (0.93, 0.92, 0.9), 0.5)
for (a0, b0, a1, b1) in [(24.1, 5.75, 28.56, 5.78), (24.1, 9.57, 28.56, 9.6), (24.13, 6.2, 24.16, 8.0)]:
    box('skirt', a0, b0 - 0.012, a1, b1 + 0.012, 0, 0.08, skirt_m)

# wool rug under the table: soft noise texture
rug_m = mat('rug', (0.62, 0.58, 0.52), 0.95)
rn = rug_m.node_tree.nodes
noise = rn.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 180
rr = rn.new('ShaderNodeValToRGB')
rr.color_ramp.elements[0].color = (0.30, 0.28, 0.25, 1); rr.color_ramp.elements[1].color = (0.45, 0.42, 0.37, 1)
rug_m.node_tree.links.new(noise.outputs['Fac'], rr.inputs[0])
rug_m.node_tree.links.new(rr.outputs[0], rn['Principled BSDF'].inputs['Base Color'])
rb = rn.new('ShaderNodeBump'); rb.inputs['Strength'].default_value = 0.4
rug_m.node_tree.links.new(noise.outputs['Fac'], rb.inputs['Height'])
rug_m.node_tree.links.new(rb.outputs[0], rn['Principled BSDF'].inputs['Normal'])
box('rug', 25.1, 6.85, 27.1, 8.25, 0, 0.012, rug_m)

# TV on the cabinet
tv_m = mat('tv', (0.01, 0.01, 0.012), 0.08, 0.0, **{'Coat Weight': 1.0})
box('tv', 25.55, 9.47, 26.65, 9.5, 0.75, 1.37, tv_m)
box('tvstand', 26.0, 9.36, 26.2, 9.5, 0.68, 0.70, frame_m)
box('tvneck', 26.07, 9.47, 26.13, 9.49, 0.68, 0.8, frame_m)

# outside: the courtyard far below and the balcony slab
ground_m = mat('ground', (0.36, 0.38, 0.33), 0.95)
box('ground', -40 + CX, -40 + CY, 80 + CX, 80 + CY, -FLOOR_Z - 0.1, -FLOOR_Z, ground_m)
box('balcony_slab', 28.6, 5.0, 30.4, 10.2, -0.25, 0, mat('balc', (0.7, 0.7, 0.68), 0.8))

# ---------- furniture ----------
def place(name, x, y, rot_deg, z=0.0):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f'{FURN}/m_{name}/' + {
        'sofa_01': 'Sofa_01_4k.gltf', 'armchair_01': 'ArmChair_01_4k.gltf', 'coffee_table_round_01': 'coffee_table_round_01_4k.gltf',
        'modern_wooden_cabinet': 'modern_wooden_cabinet_4k.gltf', 'modern_ceiling_lamp_01': 'modern_ceiling_lamp_01_4k.gltf'}[name])
    new = [o for o in bpy.data.objects if o not in before]
    root = bpy.data.objects.new(name, None)
    sc.collection.objects.link(root)
    for o in new:
        if o.parent is None:
            o.parent = root
    sx, sy = P(x, y)
    root.location = (sx, sy, z)
    root.rotation_euler = (0, 0, math.radians(rot_deg))
    return root

# room spans plan x 24.1..28.6, y 5.75..9.6; north wall at y 5.75, window wall at x 28.6
place('sofa_01', 26.1, 6.15, 0)              # against the north wall, facing south
place('coffee_table_round_01', 26.1, 7.55, 0)
place('armchair_01', 27.75, 7.7, 90)          # by the window, facing west
place('modern_wooden_cabinet', 26.1, 9.33, 0)  # low TV cabinet on the south wall
place('modern_ceiling_lamp_01', 26.1, 7.55, 0, z=H - 1.17)

# ---------- light ----------
world = bpy.data.worlds.new('sky')
sc.world = world
world.use_nodes = True
wn_ = world.node_tree.nodes
sky = wn_.new('ShaderNodeTexSky')
for t in ('MULTIPLE_SCATTERING', 'NISHITA', 'SINGLE_SCATTERING'):
    try:
        sky.sky_type = t
        break
    except TypeError:
        pass
# Ulaanbaatar, early afternoon: sun from the south-west, the window faces east -> soft sky light
sky.sun_elevation = math.radians(28)
sky.sun_rotation = math.radians(200)
try:
    sky.altitude = 1350
except Exception:
    pass
bg = wn_['Background']
bg.inputs['Strength'].default_value = 1.0
world.node_tree.links.new(sky.outputs[0], bg.inputs[0])

# warm light from the pendant
bpy.ops.object.light_add(type='POINT', location=(*P(26.1, 7.55), H - 0.75))
lamp = bpy.context.object
lamp.data.energy = 60
lamp.data.color = (1.0, 0.85, 0.68)
lamp.data.shadow_soft_size = 0.15

# light portals in the window openings help the sky light come in without noise
for i, w in enumerate(portals):
    xm, ym = (w['x0'] + w['x1']) / 2, (w['y0'] + w['y1']) / 2
    bpy.ops.object.light_add(type='AREA', location=(*P(xm, ym), 1.3))
    a = bpy.context.object
    a.data.shape = 'RECTANGLE'
    try:
        a.data.cycles.is_portal = True
    except Exception:
        a.data.is_portal = True
    if w['axis'] == 'v':
        a.data.size, a.data.size_y = (w['y1'] - w['y0']), 2.5
        a.rotation_euler = (0, math.radians(90) * (1 if xm > CX else -1), 0)
        a.rotation_euler = (math.radians(90), 0, math.radians(-90 if xm > CX else 90))
    else:
        a.data.size, a.data.size_y = (w['x1'] - w['x0']), 2.5
        a.rotation_euler = (math.radians(90), 0, 0 if ym > CY else math.radians(180))

# ---------- camera ----------
cam_d = bpy.data.cameras.new('cam')
cam = bpy.data.objects.new('cam', cam_d)
sc.collection.objects.link(cam)
sc.camera = cam
if VIEW == 'pano':
    cam_d.type = 'PANO'
    try:
        cam_d.panorama_type = 'EQUIRECTANGULAR'
    except Exception:
        cam_d.cycles.panorama_type = 'EQUIRECTANGULAR'
    cam.location = (*P(25.3, 8.65), 1.45)
    cam.rotation_euler = (math.radians(90), 0, math.radians(-90))  # centre of the image looks east (window)
    sc.render.resolution_x, sc.render.resolution_y = W, W // 2
else:  # a normal photo, from the entrance corner
    cam_d.lens = 18
    cam.location = (*P(24.35, 9.35), 1.5)
    d = mathutils.Vector((*P(27.6, 6.3), 1.0)) - cam.location
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    sc.render.resolution_x, sc.render.resolution_y = W, W * 2 // 3

# ---------- render ----------
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = 0.03
sc.cycles.use_denoising = True
try:
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
except Exception:
    pass
sc.cycles.max_bounces = 8
sc.cycles.diffuse_bounces = 4
sc.cycles.glossy_bounces = 3
sc.cycles.transparent_max_bounces = 8
sc.cycles.caustics_reflective = False
sc.cycles.caustics_refractive = False
sc.cycles.blur_glossy = 1.0
sc.render.film_transparent = False
sc.view_settings.view_transform = 'AgX'
try:
    sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception:
    pass
sc.view_settings.exposure = 0.3
sc.render.image_settings.file_format = 'PNG'
sc.render.filepath = OUT
bpy.ops.wm.save_as_mainfile(filepath=OUT.rsplit('.', 1)[0] + '.blend')
bpy.ops.render.render(write_still=True)
print('DONE', OUT)
