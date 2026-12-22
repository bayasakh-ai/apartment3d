# Bayasakh3D: render the rotating view of the хотхон for the website.
# Press Run Script. The pictures go into a folder 'spin' next to this .blend file.
# Safe to stop and run again: finished pictures are skipped. Zip the 'spin' folder and send it.
import bpy, os, math, time, json
from mathutils import Vector

FRAMES = 72        # 72 = smooth turning (every 5 degrees); 36 is half the time
WIDTH = 2560       # picture width; 1920 is faster
SAMPLES = 128

sc = bpy.context.scene
cam = bpy.data.objects['orbit']
cam.animation_data_clear()
sc.camera = cam
o = json.loads(sc['orbit'])
out = bpy.path.abspath('//spin/')
os.makedirs(out, exist_ok=True)
sc.render.resolution_x, sc.render.resolution_y = WIDTH, WIDTH * 9 // 16
sc.render.resolution_percentage = 100
sc.cycles.samples = SAMPLES
sc.cycles.device = 'GPU'
sc.render.use_persistent_data = True
sc.render.image_settings.file_format = 'JPEG'
sc.render.image_settings.quality = 93
for i in range(FRAMES):
    p = os.path.join(out, 'spin_%03d.jpg' % i)
    if os.path.exists(p):
        continue
    a = math.radians(o['start'] + 360 * i / FRAMES)
    cam.location = (o['radius'] * math.cos(a), o['radius'] * math.sin(a), o['camZ'])
    cam.rotation_euler = (Vector((0, 0, o['targetZ'])) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = p
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print('picture %d of %d done in %d s' % (i + 1, FRAMES, time.time() - t), flush=True)
print('ALL DONE: zip the folder', out)
