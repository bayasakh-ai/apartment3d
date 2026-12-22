# for the live viewer's 3D neighbourhood: tree sprites, a 3 km ground picture, and a skyline of only what is beyond 1.4 km
#   python3 city_far.py <city.blend> <out dir>
import bpy, math, sys, time
from PIL import Image
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); OUT = sys.argv[2]
sc = bpy.context.scene; r = sc.render; sc.cycles.device = 'CPU'; r.use_persistent_data = False
air = bpy.data.node_groups['Air']
airk = [n for n in air.nodes if n.type == 'MATH' and n.operation == 'MULTIPLY' and not n.inputs[1].is_linked]
def haze(on):
    for n in airk: n.inputs[1].default_value = .93 if on else 0
def go(name, w, h, s, nx, ny, mode='RGB'):
    ext = 'png' if mode == 'RGBA' else 'jpg'
    r.image_settings.file_format = 'PNG' if mode == 'RGBA' else 'JPEG'; r.image_settings.color_mode = mode
    r.resolution_x, r.resolution_y = w, h; sc.cycles.samples = s; r.use_border = r.use_crop_to_border = True
    full = Image.new(mode, (w, h)); t = time.time()
    for i in range(nx):
        for j in range(ny):
            r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = i / nx, (i + 1) / nx, j / ny, (j + 1) / ny
            r.filepath = f'/tmp/{name}_{i}_{j}.{ext}'; bpy.ops.render.render(write_still=True)
            full.paste(Image.open(r.filepath), (round(i * w / nx), h - round((j + 1) * h / ny)))
    full.save(f'{OUT}/{name}.{ext}', quality=94); print('TIME', name, round(time.time() - t), flush=True)
def camera(kind):
    d = bpy.data.cameras.new(kind); o = bpy.data.objects.new(kind, d); sc.collection.objects.link(o); sc.camera = o; d.type = kind; d.clip_end = 40000
    return o, d
cols = {c.name: c for c in bpy.data.collections}
for c in ('Хотхон',):
    for o in cols[c].objects: o.hide_render = o.name != 'courtyard'
haze(False)
# straight down, 3 km across
o, d = camera('ORTHO'); d.ortho_scale = 3000; o.location = (0, 0, 900)
go('ground-far', 2880, 2880, 10, 2, 2)
# the skyline: only what stands beyond the live 3D part
haze(True)
for c in ('City', 'Trees'):
    for x in cols[c].objects:
        if math.hypot(x.location.x, x.location.y) < 1400: x.hide_render = True
o, d = camera('PANO')
try: d.panorama_type = 'EQUIRECTANGULAR'
except Exception: d.cycles.panorama_type = 'EQUIRECTANGULAR'
o.location = (0, 0, 60); o.rotation_euler = (math.pi / 2, 0, 0)
go('skyline', 4096, 2048, 14, 4, 2)
# the trees, each on its own, seen from 25 degrees above
haze(False)
for c in cols.values():
    for x in c.objects: x.hide_render = True
r.film_transparent = True
names = ['poplar a', 'poplar b', 'elm a', 'elm b', 'birch', 'larch', 'pine', 'shrub']
size = {n: max(bpy.data.meshes[n].vertices, key=lambda v: v.co.z).co.z for n in names}
for i, n in enumerate(names):
    x = bpy.data.objects.new('sprite', bpy.data.meshes[n]); x.location = (i * 20, 0, 0); sc.collection.objects.link(x)
o, d = camera('ORTHO'); sheet = Image.new('RGBA', (1024, 512))
el = math.radians(25)
for i, n in enumerate(names):
    h = size[n] * 1.06; d.ortho_scale = h
    c = Vector((i * 20, 0, size[n] * .5)); o.location = c + Vector((0, -math.cos(el), math.sin(el))) * 100
    o.rotation_euler = (c - o.location).to_track_quat('-Z', 'Y').to_euler()
    go('tree%d' % i, 512, 512, 48, 1, 1, 'RGBA')
    sheet.paste(Image.open(f'{OUT}/tree{i}.png').resize((256, 256), Image.LANCZOS), ((i % 4) * 256, (i // 4) * 256))
sheet.save(f'{OUT}/trees.png'); print('sizes', [round(size[n] * 1.06, 2) for n in names])
