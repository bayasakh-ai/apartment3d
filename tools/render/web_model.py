# Turn a baked 'web' folder (from BAKE_FOR_WEB) into site files:
#   <out>/apartment.glb  geometry only, compressed
#   <out>/light.jpg      denoised light texture with the renders' look (AgX), 4096
#   <out>/light-2k.jpg   the same for phones
# LD_LIBRARY_PATH=/usr/local/lib python3 web_model.py <web dir> <out dir> [exposure]
import sys, os, subprocess
import numpy as np
import bpy, oidn

WEB, OUT = sys.argv[1], sys.argv[2]
EXPOSURE = float(sys.argv[3]) if len(sys.argv) > 3 else -0.2
os.makedirs(OUT, exist_ok=True)


def load(path):
    im = bpy.data.images.load(path)
    w, h = im.size
    px = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(px)
    return px.reshape(h, w, 4)[:, :, :3].copy(), w, h


light, w, h = load(os.path.join(WEB, 'light.exr'))
albedo, _, _ = load(os.path.join(WEB, 'albedo.png'))
albedo = np.ascontiguousarray(albedo)
filled = light.sum(axis=2) > 0

dev = oidn.NewDevice()
oidn.CommitDevice(dev)
f = oidn.NewFilter(dev, 'RT')
out = np.zeros_like(light)
# this binding has no HDR switch: squeeze into 0..1 (x / (1 + x)), denoise, and open it back up
squeezed = np.ascontiguousarray(light / (1.0 + light), dtype=np.float32)
oidn.SetSharedFilterImage(f, 'color', squeezed, oidn.FORMAT_FLOAT3, w, h)
oidn.SetSharedFilterImage(f, 'albedo', albedo, oidn.FORMAT_FLOAT3, w, h)
oidn.SetSharedFilterImage(f, 'output', out, oidn.FORMAT_FLOAT3, w, h)
oidn.CommitFilter(f)
oidn.ExecuteFilter(f)
out = np.clip(out, 0.0, 0.999)
out = out / (1.0 - out)
out[~filled] = light[~filled]
print('denoised', w, h)

sc = bpy.context.scene
sc.view_settings.view_transform = 'AgX'
try:
    sc.view_settings.look = 'AgX - Base Contrast'
except Exception:
    pass
sc.view_settings.exposure = EXPOSURE
ims = sc.render.image_settings
ims.file_format = 'JPEG'
ims.quality = 86
img = bpy.data.images.new('light', w, h, float_buffer=True)
rgba = np.ones((h, w, 4), np.float32)
rgba[:, :, :3] = out
img.pixels.foreach_set(rgba.ravel())
img.save_render(os.path.join(OUT, 'light.jpg'), scene=sc)
if w > 2048:
    img.scale(2048, 2048)
    img.save_render(os.path.join(OUT, 'light-2k.jpg'), scene=sc)

# geometry: drop the embedded preview texture, weld and compress
js = r'''
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { weld, meshopt, prune, dedup, textureCompress } from '@gltf-transform/functions'
import sharp from 'sharp'
import { MeshoptEncoder } from 'meshoptimizer'
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const doc = await io.read(process.argv[2])
for (const m of doc.getRoot().listMaterials()) if (m.getName() === 'baked') m.setBaseColorTexture(null)
await doc.transform(dedup(), weld(), prune({ keepAttributes: true }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512] }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
await io.write(process.argv[3], doc)
'''
# the script sits inside the gltf-transform install so its imports resolve (npm i -g @gltf-transform/cli)
pack = '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/glb_pack.mjs'
open(pack, 'w').write(js)
subprocess.run(['node', pack, os.path.abspath(os.path.join(WEB, 'apartment.glb')),
                os.path.abspath(os.path.join(OUT, 'apartment.glb'))], check=True)
print('done', OUT)
