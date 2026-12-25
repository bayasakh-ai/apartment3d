# Puts the current facade (export_site.mjs) into the finished neighbourhood scene and renders the rotating view.
#   python3 site_swap.py out_folder width samples [frame ...]
import bpy, json, base64, sys, os, math, time
import numpy as np
from mathutils import Matrix, Vector
E = '/home/claude/ext'
OUT, WIDTH, SAMPLES = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); FR = [int(a) for a in sys.argv[4:]] or list(range(12))
bpy.ops.wm.open_mainfile(filepath=E + '/city.blend')
sc = bpy.context.scene; C = bpy.data.collections['Хотхон']
for o in list(C.objects):
    if o.name != 'courtyard': bpy.data.objects.remove(o)
AIR = bpy.data.materials['facade panels'].node_tree.nodes
AIR = next(n for n in AIR if n.type == 'GROUP').node_tree
def lin(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[x / 12.92 if x < .04045 else ((x + .055) / 1.055) ** 2.4 for x in v], 1)
def mat(name, color, rough, metal=0, img=None, alpha=False, vcol=False):
    m = bpy.data.materials.new('new ' + name); m.use_nodes = True; t = m.node_tree
    b = next(x for x in t.nodes if x.type == 'BSDF_PRINCIPLED'); o = next(x for x in t.nodes if x.type == 'OUTPUT_MATERIAL')
    a = t.nodes.new('ShaderNodeGroup'); a.node_tree = AIR; t.links.new(b.outputs[0], a.inputs[0]); t.links.new(a.outputs[0], o.inputs[0])
    b.inputs['Base Color'].default_value = lin(color); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if img:
        i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(img); i.image.pack(); t.links.new(i.outputs[0], b.inputs['Base Color'])
        if alpha: t.links.new(i.outputs[1], b.inputs['Alpha'])
    if vcol:
        c = t.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'Col'; t.links.new(c.outputs[0], b.inputs['Base Color'])
    return m
M = {'wall': mat('wall', '#ffffff', .5, .1, E + '/panel0.png'), 'dark': mat('dark', '#4d443e', .6, .1), 'slab': mat('slab', '#cdc3b7', .7),
     'frame': mat('frame', '#38322e', .4, .4), 'railGlass': mat('rail', '#38322e', .5, 0, E + '/bars.png', True), 'led': mat('led', '#efe2cf', .5),
     'glass': bpy.data.materials['flat windows'], 'roof': mat('roof', '#9c968c', .9), 'kids': mat('kids', '#ffffff', .6, 0, None, False, True)}
M['pane'] = mat('pane', '#93a8b2', .04, .3); next(x for x in M['pane'].node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Alpha'].default_value = .28
M['signBody'] = mat('sign body', '#3a2106', .5, .3); M['sign'] = mat('sign', '#000000', .6)   # letters lit from inside
_b = next(x for x in M['sign'].node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); _b.inputs['Emission Color'].default_value = lin('#ffcc00'); _b.inputs['Emission Strength'].default_value = 1.9
SIGNS = []   # like on the site, the letters turn to the side they are seen from
arr = lambda s, t: np.frombuffer(base64.b64decode(s), t)
YUP = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
for i, g in enumerate(json.load(open(E + '/site.json'))):
    if g['role'] == 'glow': continue
    pos = arr(g['pos'], np.float32).reshape(-1, 3); idx = (arr(g['idx'], np.uint32) if g['idx'] else np.arange(len(pos))).reshape(-1, 3)
    if not len(idx): continue
    p = np.stack([pos[:, 0], -pos[:, 2], pos[:, 1]], 1); W = np.array(g['world']).reshape(4, 4).T
    wall = g['role'] == 'wall'; shared = None
    for t in g['inst']:
        T = W @ np.array(t).reshape(4, 4).T
        if shared is None or wall:                       # wall panels run over the floors, so each floor has its own UVs
            me = bpy.data.meshes.new(f"{g['role']} {i}"); me.from_pydata(p.tolist(), [], idx.tolist())
            uv = arr(g['uvs'], np.float32).reshape(-1, 2) if g['uvs'] else None
            if g['role'] == 'railGlass' and uv is not None: uv = uv / [.44, 1]
            if wall:
                w = (np.c_[pos, np.ones(len(pos))] @ T.T)[:, :3]; f = w[idx]; n = np.abs(np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0])); k = n.argmax(1)
                u = np.where((k == 0)[:, None], f[..., 2], f[..., 0]); v = np.where((k == 1)[:, None], f[..., 2], f[..., 1])
                me.uv_layers.new(name='UVMap').data.foreach_set('uv', (np.stack([u, v], -1) / 12).astype(np.float32).ravel())
            elif uv is not None: me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv[idx.ravel()].astype(np.float32).ravel())
            if g.get('col'):
                c = arr(g['col'], np.float32).reshape(-1, 3)[idx.ravel()]; me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', np.c_[c, np.ones(len(c))].astype(np.float32).ravel())
            me.materials.append(M['kids' if g.get('col') else g['role']]); shared = me
        o = bpy.data.objects.new(shared.name, shared); o.matrix_world = YUP @ Matrix(T.tolist()) @ YUP.inverted(); C.objects.link(o)
        if g['role'] in ('sign', 'signBody'): SIGNS.append((o, o.matrix_world.copy()))

# ---- the courtyard (yard.json): the same surfaces and equipment as on the site, planted with this scene's trees
Y = json.load(open(E + '/yard.json')); _d = Y['clear'][0]
_a = arr(next(g for g in Y['parts'] if g['role'] == 'asphalt')['pos'], np.float32).reshape(-1, 3)   # site metres to world: from the drive's corner
CX, CY = min(q[0] for q in _d) - float(_a[:, 0].min()), min(q[1] for q in _d) - float(_a[:, 2].min())
for i, g in enumerate(Y['parts']):
    pos = arr(g['pos'], np.float32).reshape(-1, 3); n = len(pos)
    me = bpy.data.meshes.new('yard ' + g['role']); me.from_pydata(np.stack([pos[:, 0], -pos[:, 2], pos[:, 1]], 1).tolist(), [], np.arange(n).reshape(-1, 3).tolist())
    img = None
    if g.get('map'):
        img = f"{E}/yard-{g['role']}.png"; open(img, 'wb').write(base64.b64decode(g['map']))
        me.uv_layers.new(name='UVMap').data.foreach_set('uv', (arr(g['uv'], np.float32) * g['repeat']).astype(np.float32))
    if g.get('col'): me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', np.c_[arr(g['col'], np.float32).reshape(-1, 3), np.ones(n)].astype(np.float32).ravel())
    me.materials.append(mat('yard ' + g['role'], '#f3efe4', .85, 0, img, False, bool(g.get('col')))); C.objects.link(bpy.data.objects.new(me.name, me))
def ins(x, y, P):
    on = False
    for (ax, ay), (bx, by) in zip(P, P[1:] + P[:1]):
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax: on = not on
    return on
T_ = bpy.data.collections['Trees']; kinds = [bpy.data.objects[k].data for k in ('poplar a', 'poplar b', 'elm a', 'elm b', 'birch', 'larch', 'pine', 'shrub')]; gone = 0
for o in list(T_.objects):
    x, y = o.location.x + CX, -o.location.y + CY
    if abs(o.location.x) < 60 and abs(o.location.y) < 60 and any(ins(x, y, P) for P in Y['clear']): bpy.data.objects.remove(o); gone += 1
for k, (x, y, kind, s) in enumerate(Y['plants']):
    o = bpy.data.objects.new('yard plant', kinds[kind]); o.location = (x - CX, -(y - CY), .15); o.scale = (s, s, s); o.rotation_euler.z = k * 2.4; T_.objects.link(o)
water = mat('yard water', '#2f7f8c', .08)
for r_, z in ((1.74, .58), (.73, 1.42)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=r_, depth=.01, location=(Y['fountain'][0] - CX, CY - Y['fountain'][1], z)); bpy.context.object.data.materials.append(water)
print('trees taken out', gone, 'planted', len(Y['plants']), flush=True)
bpy.context.view_layer.update()
print('objects', len(C.objects), flush=True)
os.makedirs(OUT, exist_ok=True)
cam = bpy.data.objects['orbit']; cam.animation_data_clear(); sc.camera = cam; q = json.loads(sc['orbit'])
r = sc.render; r.resolution_x, r.resolution_y, r.resolution_percentage = WIDTH, WIDTH * 9 // 16, 100
sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; r.use_persistent_data = True; r.image_settings.file_format = 'JPEG'; r.image_settings.quality = 94
for i in FR:
    a = math.radians(q['start'] + 30 * i); f = f'{OUT}/{i:02d}.jpg'
    if os.path.exists(f): continue
    cam.location = (q['radius'] * math.cos(a), q['radius'] * math.sin(a), q['camZ'])
    cam.rotation_euler = (Vector((0, 0, q['targetZ'])) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    for o, m in SIGNS:
        front = m.to_3x3() @ Vector((0, -1, 0))
        o.matrix_world = m if front.dot(cam.location - m.translation) > 0 else m @ Matrix.Rotation(math.pi, 4, 'Z')
    r.filepath = f; t = time.time(); bpy.ops.render.render(write_still=True); print('frame', i, round(time.time() - t), 's', flush=True)
