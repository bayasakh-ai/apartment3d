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
    bpy.data.images.remove(im)
    return px.reshape(h, w, 4)[:, :, :3].copy(), w, h


light, w, h = load(os.path.join(WEB, 'light.exr'))
albedo, _, _ = load(os.path.join(WEB, 'albedo.png'))
albedo = np.ascontiguousarray(albedo)

# which texels belong to real surfaces, and the tops of tall furniture that touch the ceiling (baked black)
import cv2
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.abspath(os.path.join(WEB, 'apartment.glb')))
ob = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('apartment')][0]
me = ob.data
me.calc_loop_triangles()
T = len(me.loop_triangles)
li = np.empty(T * 3, np.int64); me.loop_triangles.foreach_get('loops', li)
vi = np.empty(T * 3, np.int64); me.loop_triangles.foreach_get('vertices', vi)
co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co)
uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv)
mw = np.array(ob.matrix_world)
tri = (co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3])[vi].reshape(T, 3, 3)
px = uv.reshape(-1, 2)[li].reshape(T, 3, 2) * [w, h] - 0.5         # texel centres, bottom row first like the arrays
nrm = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
nz = nrm[:, 2] / np.maximum(np.linalg.norm(nrm, axis=1), 1e-9)
fix = lambda t: np.round(t * 16).astype(np.int32)
# every texel gets the number of its texture piece: pieces lie so close that their outlines touch
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
_, spot = np.unique(np.round(px.reshape(-1, 2) * 8).astype(np.int64) @ np.array([1 << 20, 1]), return_inverse=True)
spot = spot.reshape(T, 3)
ed = np.concatenate([spot[:, [0, 1]], spot[:, [1, 2]]])
n, lab = connected_components(coo_matrix((np.ones(len(ed), np.int8), (ed[:, 0], ed[:, 1])), shape=(spot.max() + 1,) * 2), directed=False)
isle = lab[spot[:, 0]] + 1
which = np.zeros((h, w), np.int32)                      # triangle number + 1
for k, t in enumerate(fix(px)):
    cv2.fillConvexPoly(which, t, k + 1, cv2.LINE_8, 4)
piece = np.concatenate([[0], isle]).astype(np.int32)[which]
del spot, ed, lab
print('texture pieces:', n)
tops = np.zeros((h, w), np.uint8)
for t in fix(px[(nz > 0.9) & (tri[:, :, 2].min(1) > 1.9)]):
    cv2.fillConvexPoly(tops, t, 255, cv2.LINE_8, 4)
lum = lambda x: x @ np.array([0.2126, 0.7152, 0.0722], np.float32)
dark = (tops > 0) & (lum(light) < 0.18 * np.maximum(lum(albedo), 0.05))
light[dark] = np.maximum(albedo[dark], 0.04) * 0.7
print('dark tops relit:', int(dark.sum()), 'texels')


def spread(img, inside):
    """fill everything between the pieces with the nearest real colour, so no black leaks over the edges"""
    _, lab = cv2.distanceTransformWithLabels((~inside).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(inside)
    flat = np.zeros(lab.max() + 1, np.int32)
    flat[lab[ys, xs]] = (ys * img.shape[1] + xs).astype(np.int32)
    del ys, xs
    k = flat[lab]
    del lab
    return np.ascontiguousarray(np.stack([img[:, :, c].ravel()[k] for c in range(3)], -1))


# the outermost texels of a piece are only half covered and often dark: rebuild them from inside too
inner = piece > 0
for ax in (0, 1):
    for d in (1, -1):
        inner &= np.roll(piece, d, ax) == piece
# but a small or thin piece keeps all its texels: what lies nearest to it may be another piece
size = np.bincount(piece.ravel(), minlength=n + 1)
core = np.bincount(piece[inner], minlength=n + 1)
real = inner | ((piece > 0) & (core < 0.6 * size)[piece])
del inner

# Small pieces (cushions, handles, table legs) are too small for the picture denoiser. Their light is
# averaged over the real surface instead: texels within a few centimetres that face the same way.
width = 2 * size / np.maximum(size - core, 1)            # roughly the short side, in texels
sel = np.nonzero((real & (width < 60)[piece]).ravel())[0]
tk = which.ravel()[sel] - 1
e1, e2 = px[:, 1] - px[:, 0], px[:, 2] - px[:, 0]
det = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]
det = np.where(np.abs(det) < 1e-9, 1e-9, det)
qx, qy = (sel % w) - px[tk, 0, 0], (sel // w) - px[tk, 0, 1]
s1 = np.clip((qx * e2[tk, 1] - qy * e2[tk, 0]) / det[tk], -0.2, 1.2)[:, None]
s2 = np.clip((qy * e1[tk, 0] - qx * e1[tk, 1]) / det[tk], -0.2, 1.2)[:, None]
where = (tri[tk, 0] + s1 * (tri[tk, 1] - tri[tk, 0]) + s2 * (tri[tk, 2] - tri[tk, 0])).astype(np.float32)
face = (nrm / np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-12))[tk].astype(np.float32)
del qx, qy, s1, s2, tk
base = np.maximum(albedo.reshape(-1, 3)[sel], 0.015)
glow = np.minimum(light.reshape(-1, 3)[sel] / base, 60)          # light without the material's colour
rng = np.random.default_rng(1)
for size_m in (0.03, 0.06):
    acc = np.zeros_like(glow)
    N = 6
    for _ in range(N):
        cell = np.floor(where / size_m + rng.random(3)).astype(np.int64)
        turn = np.floor(face * 1.5 + rng.random(3)).astype(np.int64)
        key = ((cell - cell.min(0)) @ np.array([1, 4096, 4096 * 4096])) * 125 + (turn + 2) @ np.array([1, 5, 25])
        _, inv = np.unique(key, return_inverse=True)
        cnt = np.bincount(inv)
        for c in range(3):
            acc[:, c] += (np.bincount(inv, glow[:, c]) / cnt)[inv] / N
    glow = acc
light.reshape(-1, 3)[sel] = glow * base
print('small pieces smoothed over the surface:', len(sel), 'texels')
smooth_px = sel
smooth_val = light.reshape(-1, 3)[sel].copy()
del where, face, glow, base, which


def melt(img, inside):
    """a soft local average between the pieces: streaks there would pass for detail and keep the noise"""
    m = inside.astype(np.float32)
    levels = [(img * m[:, :, None], m)]
    while min(levels[-1][1].shape) > 4:
        a_, b_ = levels[-1]
        levels.append((cv2.resize(a_, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA), cv2.resize(b_, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)))
    a_, b_ = levels.pop()
    fill = a_ / np.maximum(b_, 1e-6)[:, :, None]
    while levels:
        a_, b_ = levels.pop()
        up = cv2.resize(fill, (b_.shape[1], b_.shape[0]), interpolation=cv2.INTER_LINEAR)
        k = np.minimum(b_, 1)[:, :, None]
        fill = a_ + up * (1 - k)
    return np.ascontiguousarray(fill, dtype=np.float32)


light = melt(light, real)
albedo = melt(albedo, real)

dev = oidn.NewDevice()
oidn.CommitDevice(dev)
out = np.zeros_like(light)
STEP, PAD = 1024, 64                  # in overlapping squares: the whole picture at once needs over 4 GB
for y in range(0, h, STEP):
    for x in range(0, w, STEP):
        y0, y1, x0, x1 = max(0, y - PAD), min(h, y + STEP + PAD), max(0, x - PAD), min(w, x + STEP + PAD)
        c = light[y0:y1, x0:x1]
        # this binding has no HDR switch: squeeze into 0..1 (x / (1 + x)), denoise, and open it back up
        c = np.ascontiguousarray(c / (1.0 + c), dtype=np.float32)
        a = np.ascontiguousarray(albedo[y0:y1, x0:x1], dtype=np.float32)
        r = np.zeros_like(c)
        th, tw = c.shape[:2]
        f = oidn.NewFilter(dev, 'RT')
        oidn.SetSharedFilterImage(f, 'color', c, oidn.FORMAT_FLOAT3, tw, th)
        oidn.SetSharedFilterImage(f, 'albedo', a, oidn.FORMAT_FLOAT3, tw, th)
        oidn.SetSharedFilterImage(f, 'output', r, oidn.FORMAT_FLOAT3, tw, th)
        oidn.CommitFilter(f)
        oidn.ExecuteFilter(f)
        oidn.ReleaseFilter(f)
        r = np.clip(r, 0.0, 0.999)
        out[y:y + STEP, x:x + STEP] = (r / (1.0 - r))[y - y0:y - y0 + STEP, x - x0:x - x0 + STEP]
del light, albedo
out.reshape(-1, 3)[smooth_px] = smooth_val             # these are already clean
out = spread(out, real)                                # and nothing dark leaks over the edges
print('denoised', w, h)

bpy.ops.wm.read_factory_settings(use_empty=True)      # the model is not needed any more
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
