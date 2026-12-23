# The view outside an apartment's windows, as a 360 picture (middle = north), from our neighbourhood scene.
#   python3 view_pano.py <city.blend> <out.jpg> <x east> <y north> <z> <width> <samples>
import bpy, math, sys, random, time
src, out, x, y, z, w, s = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:6]), int(sys.argv[6]), int(sys.argv[7])
bpy.ops.wm.open_mainfile(filepath=src)
sc = bpy.context.scene; r = sc.render
sc.cycles.device = 'CPU'; sc.cycles.samples = s
cols = {c.name: c for c in bpy.data.collections}
if 'Хотхон' in cols:
    for o in cols['Хотхон'].objects:
        o.hide_render = o.name != 'courtyard'
d = bpy.data.cameras.new('view'); o = bpy.data.objects.new('view', d); sc.collection.objects.link(o); sc.camera = o
d.type = 'PANO'; d.clip_end = 40000
try: d.panorama_type = 'EQUIRECTANGULAR'
except Exception: d.cycles.panorama_type = 'EQUIRECTANGULAR'
o.location = (x, y, z); o.rotation_euler = (math.pi / 2, 0, 0)
r.resolution_x, r.resolution_y = w, w // 2
r.image_settings.file_format = 'JPEG'; r.image_settings.quality = 93
from PIL import Image
full = Image.new('RGB', (w, w // 2)); t = time.time()       # in tiles: the whole picture at once needs too much memory
r.use_persistent_data = False; r.use_border = r.use_crop_to_border = True
NX, NY = 4, 2
for j in range(NY):
    for i in range(NX):
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = i / NX, (i + 1) / NX, j / NY, (j + 1) / NY
        r.filepath = f'/tmp/view_{i}_{j}.jpg'; bpy.ops.render.render(write_still=True)
        full.paste(Image.open(r.filepath), (i * w // NX, (NY - 1 - j) * (w // 2) // NY))
        print('tile', i, j, round(time.time() - t), flush=True)
full.save(out, quality=92)
print('TIME', round(time.time() - t))
