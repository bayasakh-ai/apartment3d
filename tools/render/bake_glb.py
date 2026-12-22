# Bayasakh3D: bake this apartment's light into one texture and export it for the website (real 3D view).
# Press Run Script (or in the Python Console:  exec(bpy.data.texts['BAKE_FOR_WEB'].as_string())  ).
# It writes a folder 'web' next to this .blend file: apartment.glb, light.exr, albedo.png and preview.png.
# Zip the 'web' folder and send it.
# It changes the scene while it works (it joins everything into one object), so afterwards
# CLOSE BLENDER WITHOUT SAVING (or open the .blend again) before rendering anything else.
import bpy, os, time, math

SIZE = 8192        # texture size; 4096 if the graphics card runs out of memory, 2048 for a quick try
SAMPLES = 64       # light quality; the noise is cleaned afterwards on our side
MARGIN = 2.5 / SIZE  # space between pieces on the texture: 2.5 pixels
ANGLE = 66         # faces bent less than this stay together on the texture

T0 = time.time()
sc = bpy.context.scene
OUT = bpy.path.abspath('//web/') if bpy.data.filepath else os.path.join(os.getcwd(), 'web/')
os.makedirs(OUT, exist_ok=True)
CEIL = bpy.data.collections.get('Ceiling (hidden in the plan view)')
ceil_objs = set(CEIL.all_objects) if CEIL else set()


def log(*a):
    print('[bake %4ds]' % (time.time() - T0), *a, flush=True)


def is_clear(m):
    """Glass, sheer curtains, leaves with cut-out alpha: exported as they are, not baked."""
    if m is None or not m.use_nodes:
        return False
    for n in m.node_tree.nodes:
        if n.type in ('BSDF_GLASS', 'BSDF_TRANSPARENT', 'BSDF_REFRACTION'):
            return True
        if n.type == 'BSDF_PRINCIPLED':
            tw = n.inputs.get('Transmission Weight') or n.inputs.get('Transmission')
            if tw is not None and not tw.is_linked and tw.default_value > 0.3:
                return True
            al = n.inputs.get('Alpha')
            if al is not None and (al.is_linked or al.default_value < 0.99):
                return True
    return False


# ---------------------------------------------------------------- 1. what gets baked
if bpy.context.object and bpy.context.object.mode != 'OBJECT':
    bpy.ops.object.mode_set(mode='OBJECT')
for o in sc.objects:
    o.select_set(False)
cand = [o for o in sc.objects if o.type in ('MESH', 'CURVE', 'FONT', 'SURFACE', 'META')
        and not o.hide_render and o.visible_get() and o not in ceil_objs]
# real meshes, modifiers applied, every mesh its own (shared meshes would overlap on the texture)
for o in cand:
    o.select_set(True)
bpy.context.view_layer.objects.active = cand[0]
bpy.ops.object.make_single_user(object=True, obdata=True)
bpy.ops.object.convert(target='MESH')
objs = [o for o in bpy.context.selected_objects if o.type == 'MESH' and len(o.data.polygons)]

# pieces that mix glass with solid parts are split by material
for o in list(objs):
    ms = [s.material for s in o.material_slots]
    if len(ms) > 1 and any(is_clear(m) for m in ms) and not all(is_clear(m) for m in ms):
        for x in sc.objects:
            x.select_set(False)
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.separate(type='MATERIAL')
        bpy.ops.object.mode_set(mode='OBJECT')
        objs.remove(o)
        objs += [x for x in bpy.context.selected_objects if len(x.data.polygons)]


def obj_clear(o):
    ms = [s.material for s in o.material_slots]
    return bool(ms) and all(is_clear(m) for m in ms)


def z_range(o):
    zs = [(o.matrix_world @ v.co).z for v in o.data.vertices]
    return min(zs), max(zs)


# the courtyard far below and anything above the ceiling light the rooms but are not part of the apartment
outside = [o for o in objs if z_range(o)[1] < -0.3 or z_range(o)[0] > 3.3]
objs = [o for o in objs if o not in outside]
clear = [o for o in objs if obj_clear(o)]
solid = [o for o in objs if not obj_clear(o)]
log(len(solid), 'solid pieces to bake,', len(clear), 'glass/leaf pieces kept as they are')

# ---------------------------------------------------------------- 2. join everything into one object
# Cycles bakes one object at a time, so hundreds of pieces would take hours. Joining moves the pieces'
# own coordinates, which the wood grain and fabric patterns read, so those are kept as attributes first.
import numpy as np
PROC = {'TEX_NOISE', 'TEX_VORONOI', 'TEX_WAVE', 'TEX_MAGIC', 'TEX_GRADIENT', 'TEX_BRICK', 'TEX_CHECKER',
        'TEX_WHITE_NOISE', 'TEX_MUSGRAVE', 'TEX_GABOR'}
for o in solid:
    me = o.data
    n = len(me.vertices)
    co = np.empty(n * 3, np.float32)
    me.vertices.foreach_get('co', co)
    co = co.reshape(n, 3)
    lo, hi = co.min(0), co.max(0)
    span = np.where(hi - lo > 1e-6, hi - lo, 1.0)
    for name, val in (('bk_obj', co), ('bk_gen', (co - lo) / span)):
        at = me.attributes.get(name) or me.attributes.new(name, 'FLOAT_VECTOR', 'POINT')
        at.data.foreach_set('vector', val.ravel())
    if len(me.uv_layers):
        me.uv_layers[[u.active_render for u in me.uv_layers].index(True)].name = 'UVMap'
mats = {m for o in solid for m in (s.material for s in o.material_slots) if m}
for m in mats:
    if not m.use_nodes:
        continue
    nt = m.node_tree
    att = {}
    def attr(kind):
        if kind not in att:
            a = nt.nodes.new('ShaderNodeAttribute')
            a.attribute_name = kind
            a.location = (-1400, -400 if kind == 'bk_gen' else -200)
            att[kind] = a
        return att[kind].outputs['Vector']
    for node in list(nt.nodes):
        if node.type == 'TEX_COORD':
            for out, kind in (('Object', 'bk_obj'), ('Generated', 'bk_gen')):
                for l in list(node.outputs[out].links):
                    nt.links.new(attr(kind), l.to_socket)
        elif node.type in PROC:
            v = node.inputs.get('Vector')
            if v is not None and not v.is_linked and v.enabled:
                nt.links.new(attr('bk_gen'), v)
for o in sc.objects:
    o.select_set(False)
for o in solid:
    o.select_set(True)
bpy.context.view_layer.objects.active = solid[0]
bpy.ops.object.join()
room = bpy.context.view_layer.objects.active
room.name = 'apartment'
solid = [room]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)   # metres from here on
log('joined into one object:', len(room.data.polygons), 'faces')

# the tops of the walls sit under the ceiling and would bake black: they become a plain cap instead
import bmesh
bm = bmesh.new()
bm.from_mesh(room.data)
levels = {}
for f in bm.faces:                         # the wall top: the height with the most upward-facing area
    z = round(min(v.co.z for v in f.verts), 2)
    if f.normal.z > 0.95 and 2.0 < z < 3.3:
        levels[z] = levels.get(z, 0) + f.calc_area()
top = max(levels, key=levels.get) if levels else 99
for f in bm.faces:
    f.select = f.normal.z > 0.95 and abs(min(v.co.z for v in f.verts) - top) < 0.03
cap_n = sum(f.select for f in bm.faces)
bm.to_mesh(room.data)
bm.free()
cap = None
if cap_n:
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.separate(type='SELECTED')
    bpy.ops.object.mode_set(mode='OBJECT')
    cap = [o for o in bpy.context.selected_objects if o != room][0]
    cap.name = 'cap'
    cm = bpy.data.materials.new('cap')
    cm.diffuse_color = (0.9, 0.9, 0.88, 1)
    cap.data.materials.clear()
    cap.data.materials.append(cm)
    for x in sc.objects:
        x.select_set(False)
    room.select_set(True)
    bpy.context.view_layer.objects.active = room
    log(cap_n, 'wall tops made plain')

# ---------------------------------------------------------------- 3. texture layout
me = room.data
uv = me.uv_layers.new(name='bake')
uv.active = True
if me.uv_layers.get('UVMap'):
    me.uv_layers['UVMap'].active_render = True
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(ANGLE), island_margin=0.0, area_weight=0.0,
                         correct_aspect=True, scale_to_bounds=False)
bpy.ops.uv.average_islands_scale()
bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=MARGIN)
bpy.ops.object.mode_set(mode='OBJECT')
log('texture layout done')

# ---------------------------------------------------------------- 4. bake
light = bpy.data.images.new('bake light', SIZE, SIZE, float_buffer=True)
albedo = bpy.data.images.new('bake albedo', SIZE, SIZE)
mats = {m for m in (s.material for s in room.material_slots) if m}
for o in solid:                            # a piece with no material still needs a target
    if not o.material_slots or any(s.material is None for s in o.material_slots):
        m0 = bpy.data.materials.get('bake plain') or bpy.data.materials.new('bake plain')
        m0.use_nodes = True
        if not o.material_slots:
            o.data.materials.append(m0)
        for s in o.material_slots:
            if s.material is None:
                s.material = m0
        mats.add(m0)
targets = {}
for m in mats:
    m.use_nodes = True
    n = m.node_tree.nodes.new('ShaderNodeTexImage')
    n.name = n.label = 'BAKE TARGET'
    n.location = (-900, 900)
    m.node_tree.nodes.active = n
    targets[m] = n

sc.render.engine = 'CYCLES'
try:
    sc.cycles.device = 'GPU'
except Exception:
    pass
bk = sc.render.bake
bk.margin = max(4, SIZE // 512)
bk.margin_type = 'EXTEND'
bk.use_clear = True
for o in sc.objects:
    o.select_set(False)
for o in solid:
    o.select_set(True)
bpy.context.view_layer.objects.active = solid[0]

for n in targets.values():
    n.image = albedo
sc.cycles.samples = 8
bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, margin=bk.margin, use_clear=True)
log('colours baked')

for n in targets.values():
    n.image = light
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = False
bpy.ops.object.bake(type='COMBINED', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'TRANSMISSION', 'EMIT'},
                    margin=bk.margin, use_clear=True)
log('light baked')

# ---------------------------------------------------------------- 5. save the textures
ims = sc.render.image_settings
ims.file_format = 'OPEN_EXR'
ims.color_depth = '16'
ims.exr_codec = 'ZIP'
light.save_render(OUT + 'light.exr', scene=sc)
ims.file_format = 'PNG'
ims.color_depth = '8'
ims.color_mode = 'RGB'
albedo.save_render(OUT + 'albedo.png', scene=sc)
light.save_render(OUT + 'preview.png', scene=sc)          # with the scene's look (AgX), noisy
preview = bpy.data.images.load(OUT + 'preview.png')
log('textures saved')

# ---------------------------------------------------------------- 6. export for the website
baked = bpy.data.materials.new('baked')
baked.use_nodes = True
nt = baked.node_tree
for x in list(nt.nodes):
    nt.nodes.remove(x)
outn = nt.nodes.new('ShaderNodeOutputMaterial')
bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
tex = nt.nodes.new('ShaderNodeTexImage')
tex.image = preview
uvn = nt.nodes.new('ShaderNodeUVMap')
uvn.uv_map = 'bake'
nt.links.new(uvn.outputs['UV'], tex.inputs['Vector'])
nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value = 1.0
nt.links.new(bsdf.outputs['BSDF'], outn.inputs['Surface'])
me = room.data
for u in [u for u in me.uv_layers if u.name != 'bake']:
    me.uv_layers.remove(u)
for at in ('bk_obj', 'bk_gen'):
    if me.attributes.get(at):
        me.attributes.remove(me.attributes[at])
me.materials.clear()
me.materials.append(baked)
for o in sc.objects:
    o.select_set(False)
room.select_set(True)
for o in clear + ([cap] if cap else []):
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT + 'apartment.glb', export_format='GLB', use_selection=True,
                          export_apply=True, export_yup=True, export_texcoords=True, export_normals=True,
                          export_materials='EXPORT', export_image_format='AUTO', export_lights=False,
                          export_cameras=False)
log('ALL DONE: zip the folder', OUT, 'and send it. Close Blender without saving.')
