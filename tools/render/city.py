# Bayasakh3D exterior: the хотхон from site.json (exported from the viewer) in an Ulaanbaatar-like
# neighbourhood: fenced yards with coloured-roof houses and gers, panel blocks, trees, bare hills to
# the north and the forested Bogd Khan ridge to the south. The neighbourhood is invented, not surveyed.
#   python3 city.py <site.json> <site-ground.jpg> <out.blend>
import bpy, sys, os, json, base64, math, random
import numpy as np
from mathutils import Matrix, Vector

SITE, GROUND, OUT = sys.argv[1:4]
random.seed(7)
rng = np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
HAZE_L = 5200.0
FACADE = '#ad6b49'


def col(name):
    c = bpy.data.collections.new(name)
    sc.collection.children.link(c)
    return c


C_SITE, C_CITY, C_TREES, C_LAND = col('Хотхон'), col('City'), col('Trees'), col('Land')


def lin(h):
    h = h.lstrip('#')
    v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v) + (1,)


# ------------------------------------------------------------------ materials
def haze_group():
    """Air between the camera and things far away: light blue-gold, without a slow volume."""
    g = bpy.data.node_groups.new('Air', 'ShaderNodeTree')
    g.interface.new_socket('Shader', in_out='INPUT', socket_type='NodeSocketShader')
    g.interface.new_socket('Shader', in_out='OUTPUT', socket_type='NodeSocketShader')
    n, l = g.nodes, g.links
    i, o = n.new('NodeGroupInput'), n.new('NodeGroupOutput')
    cam, lp = n.new('ShaderNodeCameraData'), n.new('ShaderNodeLightPath')
    d = n.new('ShaderNodeMath'); d.operation = 'DIVIDE'; d.inputs[1].default_value = -HAZE_L
    e = n.new('ShaderNodeMath'); e.operation = 'EXPONENT'
    s = n.new('ShaderNodeMath'); s.operation = 'SUBTRACT'; s.inputs[0].default_value = 1
    m = n.new('ShaderNodeMath'); m.operation = 'MULTIPLY'
    k = n.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = 0.93
    em = n.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (0.60, 0.68, 0.80, 1)
    em.inputs['Strength'].default_value = 0.7
    em.name = 'air colour'
    mix = n.new('ShaderNodeMixShader')
    l.new(cam.outputs['View Distance'], d.inputs[0]); l.new(d.outputs[0], e.inputs[0])
    l.new(e.outputs[0], s.inputs[1]); l.new(s.outputs[0], m.inputs[0])
    l.new(lp.outputs['Is Camera Ray'], m.inputs[1]); l.new(m.outputs[0], k.inputs[0])
    l.new(k.outputs[0], mix.inputs[0]); l.new(i.outputs[0], mix.inputs[1])
    l.new(em.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], o.inputs[0])
    return g


AIR = haze_group()


class M:
    """small helper around a principled material"""
    def __init__(self, name, color='#888888', rough=0.8, metal=0.0, **kw):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.n, self.l = self.t.nodes, self.t.links
        self.b = next(x for x in self.n if x.type == 'BSDF_PRINCIPLED')
        out = next(x for x in self.n if x.type == 'OUTPUT_MATERIAL')
        a = self.n.new('ShaderNodeGroup'); a.node_tree = AIR
        self.l.new(self.b.outputs[0], a.inputs[0]); self.l.new(a.outputs[0], out.inputs[0])
        self.b.inputs['Base Color'].default_value = lin(color)
        self.b.inputs['Roughness'].default_value = rough
        self.b.inputs['Metallic'].default_value = metal
        self.air = a

    def node(self, t, **kw):
        x = self.n.new(t)
        for k, v in kw.items():
            if k.startswith('i_'):
                x.inputs[k[2:].replace('_', ' ')].default_value = v
            else:
                setattr(x, k, v)
        return x

    def link(self, a, b):
        self.l.new(a, b)

    def noise_color(self, c1, c2, scale, detail=4, coord='Object', rnd=0.0, c3=None):
        tc = self.node('ShaderNodeNewGeometry') if coord == 'World' else self.node('ShaderNodeTexCoord')
        nz = self.node('ShaderNodeTexNoise', i_Scale=scale, i_Detail=detail)
        self.link(tc.outputs['Position' if coord == 'World' else coord], nz.inputs['Vector'])
        r = self.node('ShaderNodeValToRGB')
        r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = 0.35, 0.65
        r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = lin(c1), lin(c2)
        if c3:
            e = r.color_ramp.elements.new(0.8); e.color = lin(c3)
        self.link(nz.outputs[0], r.inputs[0])
        src = r.outputs[0]
        if rnd:
            oi = self.node('ShaderNodeObjectInfo')
            h = self.node('ShaderNodeHueSaturation')
            mr = self.node('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = 1 - rnd; mr.inputs['To Max'].default_value = 1 + rnd
            mh = self.node('ShaderNodeMapRange'); mh.inputs['To Min'].default_value = 0.5 - rnd * 0.1; mh.inputs['To Max'].default_value = 0.5 + rnd * 0.06
            self.link(oi.outputs['Random'], mr.inputs[0]); self.link(mr.outputs[0], h.inputs['Value'])
            self.link(oi.outputs['Random'], mh.inputs[0]); self.link(mh.outputs[0], h.inputs['Hue'])
            self.link(src, h.inputs['Color']); src = h.outputs[0]
        self.link(src, self.b.inputs['Base Color'])
        return src


def stripes(mat, scale, strength=0.35, axis='U'):
    """corrugated sheet: a bump along the uv"""
    uv = mat.node('ShaderNodeUVMap')
    sep = mat.node('ShaderNodeSeparateXYZ')
    mul = mat.node('ShaderNodeMath', operation='MULTIPLY'); mul.inputs[1].default_value = scale * 2 * math.pi
    s = mat.node('ShaderNodeMath', operation='SINE')
    bp = mat.node('ShaderNodeBump', i_Strength=strength, i_Distance=0.05)
    mat.link(uv.outputs[0], sep.inputs[0]); mat.link(sep.outputs[0 if axis == 'U' else 1], mul.inputs[0])
    mat.link(mul.outputs[0], s.inputs[0]); mat.link(s.outputs[0], bp.inputs['Height'])
    mat.link(bp.outputs[0], mat.b.inputs['Normal'])


ROOFS = []
for nme, c in [('blue', '#2f5f9e'), ('green', '#2f7a55'), ('red', '#96382c'), ('teal', '#2f8a8c'), ('brown', '#6d4433'),
               ('orange', '#b8603a'), ('grey', '#8a8f92'), ('sky', '#6f9fc0'), ('rust', '#7a4b36'), ('wine', '#6a2a30')]:
    m = M('roof ' + nme, c, 0.45, 0.15); stripes(m, 2.2); ROOFS.append(m.m)
WALLS = [M('wall ' + str(i), c, 0.9).m for i, c in enumerate(['#d9cdb6', '#c9b89a', '#e4dfd3', '#a9785a', '#b98f6a', '#c7c4bc', '#8c5a44', '#d8b98a'])]
wood = M('fence wood', '#7a6450', 0.95); wood.noise_color('#6d5743', '#93806a', 1.2, coord='World'); stripes(wood, 5, 0.5)
FENCES = [wood.m]
for nme, c in [('grey', '#8d9294'), ('green', '#3c6350'), ('blue', '#48698c'), ('brown', '#75513f')]:
    m = M('fence ' + nme, c, 0.55, 0.1); stripes(m, 3, 0.5); FENCES.append(m.m)
m_win = M('window dark', '#20282e', 0.08, 0.0).m
m_frame = M('window frame', '#e8e6e0', 0.6).m
m_door = M('door', '#5a3526', 0.7).m
m_gerdoor = M('ger door', '#b5492c', 0.6).m
m_felt = M('ger felt', '#ddd8cb', 0.95).m
m_rope = M('ger rope', '#8f7a58', 0.95).m
m_crown = M('ger crown', '#9b5a34', 0.8).m
m_pipe = M('stove pipe', '#54524e', 0.6, 0.6).m
m_brick = M('chimney', '#8d5b48', 0.95).m
m_conc = M('concrete', '#a9a59c', 0.95); m_conc.noise_color('#96938b', '#b4b0a6', 0.4, coord='World'); m_conc = m_conc.m
dirt = M('yard dirt', '#8a7a62', 1.0); dirt.noise_color('#7a6a52', '#9a8a70', 0.35, 6, coord='World', c3='#6f7a4a'); m_dirt = dirt.m
asph = M('asphalt', '#54544f', 0.92); asph.noise_color('#48484a', '#5c5b58', 0.12, 8, coord='World'); m_asph = asph.m
m_line = M('road paint', '#d8d6cc', 0.8).m
m_walk = M('pavers', '#b5aa9c', 0.9); m_walk.noise_color('#a89d8f', '#beb4a6', 0.6, coord='World'); m_walk = m_walk.m
m_trunk = M('trunk', '#5b4a3a', 0.95).m
m_white = M('birch trunk', '#cfcac0', 0.9).m
CARS = [M('car ' + str(i), c, 0.25, 0.3).m for i, c in enumerate(['#e9e9e6', '#e9e9e6', '#1c1d20', '#8c9095', '#5a5f66', '#23364f', '#7d1f1c', '#c9c4b6'])]
m_tyre = M('tyre', '#1b1b1c', 0.9).m


def leaf_mat(name, c1, c2):
    m = M(name, c1, 0.6)
    m.noise_color(c1, c2, 0.8, 3, rnd=0.35)
    tr = m.node('ShaderNodeBsdfTranslucent')
    src = m.b.inputs['Base Color'].links[0].from_socket
    m.link(src, tr.inputs[0])
    mix = m.node('ShaderNodeMixShader'); mix.inputs[0].default_value = 0.35
    m.link(m.b.outputs[0], mix.inputs[1]); m.link(tr.outputs[0], mix.inputs[2])
    m.link(mix.outputs[0], m.air.inputs[0])
    return m.m


LEAF = [leaf_mat('leaves poplar', '#4d6a2a', '#7f9440'), leaf_mat('leaves elm', '#3f5f28', '#6b8437'),
        leaf_mat('leaves birch', '#7d8d35', '#b09a3a'), leaf_mat('larch', '#4c5f30', '#7c7f38'), leaf_mat('pine', '#2b4229', '#41592f')]


# ------------------------------------------------------------------ mesh builder
class Mesh:
    def __init__(self):
        self.v, self.f, self.m, self.uv, self.mats = [], [], [], [], []

    def mi(self, m):
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def quad(self, pts, m, uv=None):
        i = len(self.v)
        self.v += pts
        self.f.append(tuple(range(i, i + len(pts))))
        self.m.append(self.mi(m))
        if uv is None:
            a = Vector(pts[0]); b = Vector(pts[1]); d = Vector(pts[-1])
            u, w = (b - a).length, (d - a).length
            uv = [(0, 0), (u, 0), (u, w), (0, w)] if len(pts) == 4 else [((Vector(p) - a).length, 0) for p in pts]
        self.uv += uv

    def box(self, x0, y0, z0, x1, y1, z1, m, top=None, bottom=False):
        t = top or m
        self.quad([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], m)
        self.quad([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], m)
        self.quad([(x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)], m)
        self.quad([(x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)], m)
        self.quad([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], t)
        if bottom:
            self.quad([(x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0)], m)

    def tube(self, x, y, z0, z1, r0, r1, m, n=20, cap=True):
        c = [(math.cos(2 * math.pi * k / n), math.sin(2 * math.pi * k / n)) for k in range(n)]
        for k in range(n):
            a, b = c[k], c[(k + 1) % n]
            self.quad([(x + a[0] * r0, y + a[1] * r0, z0), (x + b[0] * r0, y + b[1] * r0, z0),
                       (x + b[0] * r1, y + b[1] * r1, z1), (x + a[0] * r1, y + a[1] * r1, z1)], m)
        if cap:
            self.quad([(x + a[0] * r1, y + a[1] * r1, z1) for a in c], m)

    def place(self, other, x, y, rot=0, z=0):
        if getattr(other, 'meta', None): self.kids = getattr(self, 'kids', []) + [(other.meta, x, y, rot)]
        c, s = math.cos(rot), math.sin(rot)
        i = len(self.v)
        self.v += [(x + c * p[0] - s * p[1], y + s * p[0] + c * p[1], z + p[2]) for p in other.v]
        self.f += [tuple(i + k for k in f) for f in other.f]
        self.m += [self.mi(other.mats[k]) for k in other.m]
        self.uv += other.uv

    def make(self, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        for m in self.mats:
            me.materials.append(m)
        me.polygons.foreach_set('material_index', self.m)
        u = me.uv_layers.new(name='UVMap')
        u.data.foreach_set('uv', np.array(self.uv, np.float32).ravel())
        me.update()
        return me


def put(me, c, x=0, y=0, z=0, rot=0, s=1.0, sz=None):
    o = bpy.data.objects.new(me.name, me)
    o.location = (x, y, z)
    o.rotation_euler = (0, 0, rot)
    o.scale = (s, s, sz or s)
    c.objects.link(o)
    return o


# ------------------------------------------------------------------ the land
def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


_ph = rng.uniform(0, 6.28, (7, 9, 2))
def ridges(x, y, wl, octs=6):
    """ridged sum of rotated sines: cheap mountains with valleys"""
    h = 0; amp = 1.0; tot = 0
    for o in range(octs):
        f = 2 * math.pi / wl * 2 ** o
        s = 0
        for k in range(3):
            a = 0.7 * k + 1.3 * o + _ph[o, k, 0]
            s = s + np.sin((x * math.cos(a) + y * math.sin(a)) * f + _ph[o, k, 1] + 1.5 * np.sin((x * math.sin(a) - y * math.cos(a)) * f * 0.5 + _ph[o, k + 3, 0]))
        h = h + amp * (1 - np.abs(s / 3) * 1.6); tot += amp; amp *= 0.5
    return h / tot


def height(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    flat = smooth(260, 700, np.hypot(x, y))
    n = ridges(x, y, 1500)
    north = smooth(450, 3200, y + 0.25 * np.abs(x)) * (150 + 260 * np.clip(n, 0, 1))
    r = ridges(x + 900, y, 4200)
    south = smooth(2600, 6200, -y - 0.05 * np.abs(x)) * (420 + 520 * np.clip(r, 0, 1))
    side = smooth(2500, 7500, np.abs(x)) * (120 + 260 * np.clip(r, 0, 1))
    return flat * (north + south + side) + flat * 3.0 * np.sin(x / 170) * np.cos(y / 210)


def H(x, y):
    return float(height(x, y))


def land():
    r = np.concatenate([np.linspace(0, 1, 90) ** 1.0 * 1500, np.geomspace(1540, 16000, 130)])
    r[0] = 0.01
    na = 360
    a = np.linspace(0, 2 * math.pi, na, endpoint=False)
    R, A = np.meshgrid(r, a, indexing='ij')
    X, Y = R * np.cos(A), R * np.sin(A)
    Z = height(X, Y) - 0.06
    v = np.stack([X, Y, Z], -1).reshape(-1, 3)
    i = np.arange(len(r) - 1)[:, None] * na
    j = np.arange(na)[None]
    q = np.stack([i + j, i + na + j, i + na + (j + 1) % na, i + (j + 1) % na], -1).reshape(-1, 4)
    me = bpy.data.meshes.new('land')
    me.from_pydata(v.tolist(), [], q.tolist())
    me.polygons.foreach_set('use_smooth', [True] * len(q))
    m = M('hills', '#7f7d55', 1.0)
    m.noise_color('#857a58', '#7a8252', 0.02, 10, coord='World', c3='#9a8c68')
    f1 = m.node('ShaderNodeTexNoise', i_Scale=.11, i_Detail=9, i_Roughness=.68); g0 = m.node('ShaderNodeNewGeometry'); m.link(g0.outputs['Position'], f1.inputs['Vector'])
    f2 = m.node('ShaderNodeValToRGB'); f2.color_ramp.elements[0].color = lin('#4f5f31'); f2.color_ramp.elements[1].color = lin('#a08f6c'); f2.color_ramp.elements[0].position = .40; f2.color_ramp.elements[1].position = .66
    m.link(f1.outputs[0], f2.inputs[0])
    fm = m.node('ShaderNodeMix', data_type='RGBA'); fi = [s for s in fm.inputs if s.type == 'RGBA']; fm.inputs[0].default_value = .6
    m.link(m.b.inputs['Base Color'].links[0].from_socket, fi[0]); m.link(f2.outputs[0], fi[1]); m.link([s for s in fm.outputs if s.type == 'RGBA'][0], m.b.inputs['Base Color'])
    # forest on the shady slopes far south
    g = m.node('ShaderNodeNewGeometry'); sep = m.node('ShaderNodeSeparateXYZ'); m.link(g.outputs['Position'], sep.inputs[0])
    nz = m.node('ShaderNodeTexNoise', i_Scale=0.0016, i_Detail=9, i_Roughness=0.7); m.link(g.outputs['Position'], nz.inputs['Vector'])
    ra = m.node('ShaderNodeMapRange'); ra.inputs['From Min'].default_value = -2600; ra.inputs['From Max'].default_value = -5200
    m.link(sep.outputs[1], ra.inputs[0])
    th = m.node('ShaderNodeMapRange'); th.inputs['From Min'].default_value = 0.42; th.inputs['From Max'].default_value = 0.52
    m.link(nz.outputs[0], th.inputs[0])
    mu = m.node('ShaderNodeMath', operation='MULTIPLY'); m.link(ra.outputs[0], mu.inputs[0]); m.link(th.outputs[0], mu.inputs[1])
    mx = m.node('ShaderNodeMix', data_type='RGBA')
    src = m.b.inputs['Base Color'].links[0].from_socket
    ins = [s for s in mx.inputs if s.type == 'RGBA']
    m.link(mu.outputs[0], mx.inputs[0]); m.link(src, ins[0]); ins[1].default_value = lin('#2c3d28')
    m.link([s for s in mx.outputs if s.type == 'RGBA'][0], m.b.inputs['Base Color'])
    me.materials.append(m.m)
    put(me, C_LAND)


# ------------------------------------------------------------------ trees
def tree(name, h, rw, trunk_h, leaf, n, size, shape, trunk=None):
    """leaf cards spread through a lumpy crown; real leaves would be far below one pixel from here"""
    B = Mesh()
    B.tube(0, 0, 0, trunk_h + h * 0.35, 0.16 * h / 10, 0.05, trunk or m_trunk, 7, False)
    r = np.random.default_rng(abs(hash(name)) % 1000 if False else sum(map(ord, name)))
    blobs = []
    for _ in range(16):
        t = r.uniform(0, 1)
        z = trunk_h + (h - trunk_h) * t
        w = {'round': math.sqrt(max(0.0, 1 - (2 * t - 0.85) ** 2 * 0.75)), 'tall': (0.55 + 0.45 * math.sin(math.pi * min(1, t * 1.1))) * (1 - 0.45 * t), 'cone': 1.05 - t}[shape]
        a = r.uniform(0, 6.28)
        q = rw * w * r.uniform(0.15, 0.62)
        blobs.append((q * math.cos(a), q * math.sin(a), z, max(0.35, rw * w * r.uniform(0.38, 0.6))))
    pts = []
    for k in range(n):
        b = blobs[k % len(blobs)]
        d = r.normal(size=3); d /= np.linalg.norm(d)
        rad = b[3] * r.uniform(0.72, 1.0)
        pts.append((np.array([b[0], b[1], b[2]]) + d * rad * np.array([1, 1, 0.8]), d))
    li = B.mi(leaf)
    for p, d in pts:
        nrm = d + r.normal(size=3) * 0.55; nrm /= np.linalg.norm(nrm)
        t1 = np.cross(nrm, r.normal(size=3)); t1 /= np.linalg.norm(t1)
        t2 = np.cross(nrm, t1)
        s1, s2 = size * r.uniform(0.6, 1.2), size * r.uniform(0.5, 1.0)
        i = len(B.v)
        B.v += [tuple(p + t1 * s1), tuple(p + t2 * s2), tuple(p - t1 * s1), tuple(p - t2 * s2)]
        B.f.append((i, i + 1, i + 2, i + 3)); B.m.append(li); B.uv += [(0, 0)] * 4
    return B.make(name)


TREES = [tree('poplar a', 13, 2.6, 2.2, LEAF[0], 2600, 0.26, 'tall'), tree('poplar b', 11, 2.9, 2, LEAF[0], 2400, 0.26, 'tall'),
         tree('elm a', 7.5, 3.4, 1.7, LEAF[1], 2600, 0.27, 'round'), tree('elm b', 6.2, 2.9, 1.4, LEAF[1], 2200, 0.26, 'round'),
         tree('birch', 8.5, 2.2, 2.0, LEAF[2], 1900, 0.2, 'tall', m_white), tree('larch', 11, 2.4, 1.6, LEAF[3], 2200, 0.24, 'cone')]
PINE = tree('pine', 9, 2.0, 1.0, LEAF[4], 2200, 0.24, 'cone')
SHRUB = tree('shrub', 1.6, 1.1, 0.2, LEAF[1], 700, 0.14, 'round')


def plant(x, y, kind=None, s=None, z=None):
    me = kind or random.choices(TREES, [4, 4, 5, 5, 2, 2])[0]
    s = s or random.uniform(0.7, 1.15)
    put(me, C_TREES, x, y, H(x, y) if z is None else z, random.uniform(0, 6.28), s, s * random.uniform(0.9, 1.15))


# ------------------------------------------------------------------ houses, gers, yards
def window(B, x, y, z, w, h, side):
    e = 0.05
    if side in 'SN':
        d = -1 if side == 'S' else 1
        B.box(x - w / 2 - 0.08, min(y, y + d * e), z - 0.08, x + w / 2 + 0.08, max(y, y + d * e), z + h + 0.08, m_frame)
        B.box(x - w / 2, min(y, y + d * e * 1.6), z, x + w / 2, max(y, y + d * e * 1.6), z + h, m_win)
    else:
        d = -1 if side == 'W' else 1
        B.box(min(x, x + d * e), y - w / 2 - 0.08, z - 0.08, max(x, x + d * e), y + w / 2 + 0.08, z + h + 0.08, m_frame)
        B.box(min(x, x + d * e * 1.6), y - w / 2, z, max(x, x + d * e * 1.6), y + w / 2, z + h, m_win)


def house(w, d, floors, roof, wall, style):
    B = Mesh()
    h = 2.8 * floors
    B.box(-w / 2 - 0.1, -d / 2 - 0.1, 0, w / 2 + 0.1, d / 2 + 0.1, 0.35, m_conc)
    B.box(-w / 2, -d / 2, 0.35, w / 2, d / 2, h, wall)
    o = 0.45
    rh = d * random.uniform(0.28, 0.42)
    X, Y = w / 2 + o, d / 2 + o
    zb = h - o * rh / (d / 2)
    if style == 'gable':
        for s in (-1, 1):
            q = [(-X * s, -Y * s, zb), (X * s, -Y * s, zb), (X * s, 0, h + rh), (-X * s, 0, h + rh)]
            B.quad(q, roof)
            B.quad([(p[0], p[1], p[2] - 0.12) for p in q[::-1]], m_frame)
            B.quad([(w / 2 * s, -d / 2 * s, h), (w / 2 * s, d / 2 * s, h), (w / 2 * s, 0, h + rh * 0.97)], wall)
    elif style == 'hip':
        k = w / 2 - d / 2 * 0.8
        for s in (-1, 1):
            B.quad([(-X * s, -Y * s, zb), (X * s, -Y * s, zb), (k * s, 0, h + rh), (-k * s, 0, h + rh)], roof)
            i = [(X * s, -Y * s, zb), (X * s, Y * s, zb), (k * s, 0, h + rh)]
            B.quad(i, roof, [(0, 0), (2 * Y, 0), (Y, rh)])
        B.quad([(-X, Y, zb), (X, Y, zb), (X, -Y, zb), (-X, -Y, zb)], m_frame)
    else:                                       # one slope
        B.quad([(-X, -Y, h + 0.1), (X, -Y, h + 0.1), (X, Y, h + rh * 0.7), (-X, Y, h + rh * 0.7)], roof)
        B.quad([(-w / 2, d / 2, h), (-w / 2, d / 2, h + rh * 0.62), (w / 2, d / 2, h + rh * 0.62), (w / 2, d / 2, h)], wall)
        for s in (-1, 1):
            B.quad([(s * w / 2, -d / 2, h), (s * w / 2, d / 2, h), (s * w / 2, d / 2, h + rh * 0.62)], wall)
    for f in range(floors):
        z = 1.0 + 2.8 * f
        n = max(2, int(w / 2.6))
        for k in range(n):
            x = -w / 2 + w * (k + 0.5) / n
            if f == 0 and k == n // 2:
                B.box(x - 0.5, -d / 2 - 0.07, 0.35, x + 0.5, -d / 2, 2.45, m_door)
            else:
                window(B, x, -d / 2, z, 1.2, 1.25, 'S')
        window(B, -w / 2, 0, z, 1.1, 1.2, 'W'); window(B, w / 2, d * 0.1, z, 1.1, 1.2, 'E')
        window(B, w * 0.2, d / 2, z, 1.0, 1.1, 'N')
    B.box(w * 0.2, d * 0.08, h, w * 0.2 + 0.55, d * 0.08 + 0.55, h + rh + 0.7, m_brick)
    B.meta = ('h', w, d, h, rh, style, roof.name, wall.name)
    return B


def ger(r=3.1):
    B = Mesh()
    B.tube(0, 0, 0, 1.6, r, r * 1.01, m_felt, 28, False)
    B.tube(0, 0, 1.6, 2.65, r * 1.05, 0.65, m_felt, 28, False)
    B.tube(0, 0, 2.65, 2.75, 0.7, 0.6, m_crown, 16)
    for z in (0.5, 1.05):
        B.tube(0, 0, z, z + 0.07, r * 1.015, r * 1.015, m_rope, 28, False)
    B.tube(0.25, 0, 2.6, 4.0, 0.09, 0.09, m_pipe, 8)
    B.box(-0.55, -r - 0.12, 0, 0.55, -r + 0.35, 1.6, m_gerdoor)
    B.meta = ('g', r)
    return B


def car(m):
    B = Mesh()
    prof = [(-2.2, .35), (-2.25, .8), (-1.9, .98), (-1.55, 1.05), (-1.0, 1.5), (0.55, 1.52), (1.2, 1.05), (2.05, .9), (2.25, .65), (2.2, .35)]
    w = .88
    for i in range(len(prof) - 1):
        a, b = prof[i], prof[i + 1]
        gl = i in (3, 5)
        wa, wb = (w if a[1] < 1.2 else .7), (w if b[1] < 1.2 else .7)
        B.quad([(a[0], wa, a[1]), (b[0], wb, b[1]), (b[0], -wb, b[1]), (a[0], -wa, a[1])], m_win if gl else m)
    for s in (-1, 1):
        low = [(p[0], s * w, p[1]) for p in prof if p[1] < 1.2]
        B.quad(low if s < 0 else low[::-1], m)
        g = [(-1.55, s * w, 1.05), (1.2, s * w, 1.05), (.55, s * .7, 1.5), (-1.0, s * .7, 1.5)]
        B.quad(g if s < 0 else g[::-1], m_win)
        for x in (-1.4, 1.4):
            n = 12
            ring = [(x + .33 * math.cos(6.283 * k / n), s * (w + .02), .33 + .33 * math.sin(6.283 * k / n)) for k in range(n)]
            B.quad(ring, m_tyre)
    return B


CAR_ME = [car(m).make('car %d' % i) for i, m in enumerate(CARS)]
CAR_B = [car(m) for m in CARS]
KIDS = {}
PW, PD = 21.0, 31.0                              # one fenced yard


def fence(B, w, d, m):
    t, h = 0.06, random.uniform(1.8, 2.15)
    x, y = w / 2, d / 2
    B.kids = getattr(B, 'kids', []) + [(('f', w, d, h, FENCES.index(m)), 0, 0, 0)]
    B.box(-x, y - t, 0, x, y, h, m)
    B.box(-x, -y, 0, -x + t, y, h, m); B.box(x - t, -y, 0, x, y, h, m)
    B.box(-x, -y, 0, -2.2, -y + t, h, m); B.box(2.2, -y, 0, x, -y + t, h, m)
    gm = random.choice(FENCES[1:])
    B.box(-2.2, -y + 0.05, 0, 2.2, -y + 0.12, h + 0.25, gm)


def yard(i):
    B = Mesh()
    w, d = PW - 0.3, PD - 0.3
    B.quad([(-w / 2, -d / 2, 0.02), (w / 2, -d / 2, 0.02), (w / 2, d / 2, 0.02), (-w / 2, d / 2, 0.02)], m_dirt)
    fence(B, w, d, random.choices(FENCES, [5, 3, 1.5, 1.5, 1.5])[0])
    kind = random.random()
    hw, hd = random.uniform(7, 11), random.uniform(6, 8)
    rot = random.choice([0, 0, 0, math.pi / 2])
    hs = house(hw, hd, 1 if random.random() < .68 else 2, ROOFS[i % len(ROOFS)], random.choice(WALLS), random.choices(['gable', 'hip', 'shed'], [6, 3, 1])[0])
    trees = []
    if kind < .8:
        B.place(hs, random.uniform(-4, 4), random.uniform(3.5, 9), rot)
    if kind > .62:
        B.place(ger(random.choice([2.9, 3.2])), -6 + random.uniform(-.5, .5), -6 + random.uniform(-2, 2), 0)
    if kind > .8:
        B.place(ger(3.2), 4.5, 7, 0)
    sw = random.uniform(3, 5)
    sh = house(sw, 3, 1, random.choice(ROOFS), random.choice(WALLS), 'shed')
    if random.random() < .7:
        B.place(sh, w / 2 - sw / 2 - .8, -9, random.choice([0, math.pi / 2]))
    B.box(-w / 2 + .6, d / 2 - 2, 0, -w / 2 + 1.8, d / 2 - .8, 2.2, wood.m, random.choice(ROOFS))
    if random.random() < .5:
        B.place(random.choice(CAR_B), 2, -10, math.pi / 2 + .1)
    for _ in range(random.randint(0, 3)):       # firewood, coal, tanks
        x, y = random.uniform(-8, 8), random.uniform(-3, 1)
        B.box(x, y, 0, x + random.uniform(.8, 2.4), y + .9, random.uniform(.5, 1.2), random.choice([wood.m, m_conc, FENCES[2]]))
    me = B.make('yard %d' % i)
    KIDS[me.name] = getattr(B, 'kids', [])
    return me


YARDS = [yard(i) for i in range(34)]
assert all(m.name in KIDS for m in YARDS)


# ------------------------------------------------------------------ panel blocks and towers
def facade_img(name, base, bays, kind):
    """one floor × `bays` bays of a real-looking panel block, painted: 64 px per metre"""
    from PIL import Image, ImageDraw
    ppm = 40
    W, Hh = int(bays * 3.2 * ppm), int(2.8 * 4 * ppm)
    im = Image.new('RGB', (W, Hh), base)
    rough = Image.new('L', (W, Hh), 225)
    g, r = ImageDraw.Draw(im), ImageDraw.Draw(rough)
    rr = random.Random(name)
    def sh(c, k): return tuple(max(0, min(255, int(v * k))) for v in c)
    b = tuple(int(base[i:i + 2], 16) for i in (1, 3, 5))
    for f in range(4):
        y0 = f * 2.8 * ppm
        for k in range(bays):
            x0 = k * 3.2 * ppm
            g.rectangle([x0, y0, x0 + 3.2 * ppm, y0 + 2.8 * ppm], fill=sh(b, rr.uniform(.93, 1.05)))
            bal = kind == 'panel' and k % 4 in (1, 2) or kind == 'tower' and k % 3 == 1
            if bal:                             # closed-in balcony, each one glazed by its owner
                c = rr.choice([(226, 224, 218), (200, 205, 206), (176, 150, 122), (214, 206, 190), (150, 168, 180)]) if kind == 'panel' else sh(b, .7)
                g.rectangle([x0 + 4, y0 + 1.55 * ppm, x0 + 3.2 * ppm - 4, y0 + 2.62 * ppm], fill=c)
                g.rectangle([x0 + 4, y0 + .35 * ppm, x0 + 3.2 * ppm - 4, y0 + 1.55 * ppm], fill=(232, 232, 228))
                for j in range(3):
                    a = x0 + 8 + j * (3.2 * ppm - 12) / 3
                    q = [a, y0 + .42 * ppm, a + (3.2 * ppm - 12) / 3 - 5, y0 + 1.5 * ppm]
                    g.rectangle(q, fill=sh((58, 70, 80), rr.uniform(.6, 1.5))); r.rectangle(q, fill=20)
            else:
                ww = 1.7
                a = x0 + (3.2 - ww) / 2 * ppm
                g.rectangle([a - 4, y0 + .6 * ppm - 4, a + ww * ppm + 4, y0 + 2.05 * ppm + 4], fill=(230, 229, 224))
                q = [a, y0 + .6 * ppm, a + ww * ppm, y0 + 2.05 * ppm]
                g.rectangle(q, fill=sh((48, 58, 66), rr.uniform(.6, 1.7))); r.rectangle(q, fill=18)
                g.line([a + ww * ppm * .4, q[1], a + ww * ppm * .4, q[3]], fill=(230, 229, 224), width=3)
            g.line([x0, y0, x0, y0 + 2.8 * ppm], fill=sh(b, .62), width=2)
        g.line([0, y0, W, y0], fill=sh(b, .62), width=2)
    out = []
    for n, i in ((name, im), (name + ' rough', rough)):
        p = f'/tmp/{n}.png'; i.save(p)
        x = bpy.data.images.load(p); x.name = n; x.pack(); out.append(x)
    out[1].colorspace_settings.name = 'Non-Color'
    m = M(name, base)
    uv = m.node('ShaderNodeUVMap'); mp = m.node('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / (bays * 3.2), 1 / 11.2, 1)
    m.link(uv.outputs[0], mp.inputs[0])
    for x, s in ((out[0], 'Base Color'), (out[1], 'Roughness')):
        t = m.node('ShaderNodeTexImage'); t.image = x; m.link(mp.outputs[0], t.inputs[0]); m.link(t.outputs[0], m.b.inputs[s])
    return m.m


FAC = [facade_img('panel grey', '#c9c5bb', 8, 'panel'), facade_img('panel cream', '#d6c8a8', 8, 'panel'),
       facade_img('tower white', '#dcd9d2', 9, 'tower'), facade_img('tower brick', '#a5674c', 9, 'tower'), facade_img('tower sand', '#c8ab82', 9, 'tower')]
m_roofing = M('bitumen roof', '#77736c', .95); m_roofing.noise_color('#6b6862', '#85817a', .25, coord='World'); m_roofing = m_roofing.m


def block(w, d, floors, fac):
    B = Mesh()
    h = floors * 2.8
    B.box(-w / 2, -d / 2, -6, w / 2, d / 2, .8, m_conc)
    B.v = [(x, y, z) for x, y, z in B.v]
    B.box(-w / 2, -d / 2, .8, w / 2, d / 2, .8 + h, fac, m_roofing)
    for a in ((-w / 2, -d / 2, w / 2, -d / 2 + .3), (-w / 2, d / 2 - .3, w / 2, d / 2), (-w / 2, -d / 2, -w / 2 + .3, d / 2), (w / 2 - .3, -d / 2, w / 2, d / 2)):
        B.box(a[0], a[1], .8 + h, a[2], a[3], .8 + h + .9, m_conc)
    n = max(1, int(w / 20))
    for k in range(n):
        x = -w / 2 + w * (k + .5) / n
        B.box(x - 2.2, -1.8, .8 + h, x + 2.2, 2.6, .8 + h + 2.8, m_conc, m_roofing)
        B.box(x - 1.6, -d / 2 - 1.6, 0, x + 1.6, -d / 2, 3, m_conc)
        for q in (-4, 5):
            B.box(x + q, 1, .8 + h, x + q + .6, 1.6, .8 + h + 1.5, m_brick)
    B.meta = ('b', w, d, h + 1.7)
    return B


BLOCKS = {
    'p5': [block(64, 12.8, 5, FAC[0]).make('panel 5'), block(51.2, 12.8, 5, FAC[1]).make('panel 5b')],
    'p9': [block(76.8, 12.8, 9, FAC[0]).make('panel 9'), block(51.2, 12.8, 9, FAC[1]).make('panel 9b')],
    't': [block(28.8, 22.4, 14, FAC[2]).make('tower 14'), block(28.8, 22.4, 16, FAC[3]).make('tower 16'), block(38.4, 19.2, 12, FAC[4]).make('tower 12')],
}

# ------------------------------------------------------------------ our buildings
sx = json.load(open(SITE))


def arr(s, t):
    return np.frombuffer(base64.b64decode(s), t)


wall = M('facade panels', FACADE, .42, .25)
uvn = wall.node('ShaderNodeUVMap'); sp = wall.node('ShaderNodeSeparateXYZ'); wall.link(uvn.outputs[0], sp.inputs[0])
def joint(sock, period, width):
    d = wall.node('ShaderNodeMath', operation='DIVIDE'); d.inputs[1].default_value = period
    f = wall.node('ShaderNodeMath', operation='FRACT'); c = wall.node('ShaderNodeMath', operation='LESS_THAN'); c.inputs[1].default_value = width / period
    wall.link(sock, d.inputs[0]); wall.link(d.outputs[0], f.inputs[0]); wall.link(f.outputs[0], c.inputs[0]); return c.outputs[0]
def fl(sock, period):
    d = wall.node('ShaderNodeMath', operation='DIVIDE'); d.inputs[1].default_value = period
    f = wall.node('ShaderNodeMath', operation='FLOOR'); wall.link(sock, d.inputs[0]); wall.link(d.outputs[0], f.inputs[0]); return f.outputs[0]
mxj = wall.node('ShaderNodeMath', operation='MAXIMUM'); wall.link(joint(sp.outputs[0], 1.2, .025), mxj.inputs[0]); wall.link(joint(sp.outputs[1], 3.0, .03), mxj.inputs[1])
cmb = wall.node('ShaderNodeCombineXYZ'); wall.link(fl(sp.outputs[0], 1.2), cmb.inputs[0])
oi = wall.node('ShaderNodeNewGeometry'); sz = wall.node('ShaderNodeSeparateXYZ'); wall.link(oi.outputs['Position'], sz.inputs[0]); wall.link(fl(sz.outputs[2], 3.0), cmb.inputs[1])
wn = wall.node('ShaderNodeTexWhiteNoise'); wall.link(cmb.outputs[0], wn.inputs[0])
mr = wall.node('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = .86; mr.inputs['To Max'].default_value = 1.1; wall.link(wn.outputs[0], mr.inputs[0])
hs = wall.node('ShaderNodeHueSaturation'); hs.inputs['Color'].default_value = lin(FACADE); wall.link(mr.outputs[0], hs.inputs['Value'])
mj = wall.node('ShaderNodeMix', data_type='RGBA'); ii = [s for s in mj.inputs if s.type == 'RGBA']
wall.link(mxj.outputs[0], mj.inputs[0]); wall.link(hs.outputs[0], ii[0]); ii[1].default_value = lin('#4a2216')
wall.link([s for s in mj.outputs if s.type == 'RGBA'][0], wall.b.inputs['Base Color'])

glass = M('flat windows', '#26323a', .05)
gp = glass.node('ShaderNodeNewGeometry'); vm = glass.node('ShaderNodeVectorMath', operation='SNAP'); vm.inputs[1].default_value = (3.3, 3.3, 3)
gw = glass.node('ShaderNodeTexWhiteNoise'); glass.link(gp.outputs['Position'], vm.inputs[0]); glass.link(vm.outputs[0], gw.inputs[0])
gr = glass.node('ShaderNodeValToRGB'); e = gr.color_ramp.elements
e[0].color, e[1].color = lin('#1d272e'), lin('#8b8272'); e[0].position, e[1].position = .45, 1
glass.link(gw.outputs[0], gr.inputs[0]); glass.link(gr.outputs[0], glass.b.inputs['Base Color'])
rail = M('balcony glass', '#c8dbe2', .04); rail.b.inputs['Alpha'].default_value = .3
MATS = {'wall': wall.m, 'glass': glass.m, 'slab': M('facade bands', '#5d3a28', .6, .2).m, 'frame': M('facade frames', '#ddd9d0', .5, .1).m,
        'rail': M('balcony rails', '#ddd9d0', .5, .1).m, 'railglass': rail.m, 'balcony': m_conc, 'roof': m_roofing,
        'lobbywall': M('shop glass', '#3a4c55', .08, .1).m, 'lobbyslab': M('shop band', '#3b3f42', .5, .3).m}
YUP = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
for i, g in enumerate(sx):
    if g['type'] != 'BufferGeometry':
        continue
    pos = arr(g['pos'], np.float32).reshape(-1, 3)
    idx = arr(g['idx'], np.uint32).reshape(-1, 3) if g['idx'] else np.arange(len(pos)).reshape(-1, 3)
    me = bpy.data.meshes.new(f"{g['role']} {i}")
    p = np.stack([pos[:, 0], -pos[:, 2], pos[:, 1]], 1)
    me.from_pydata(p.tolist(), [], idx.tolist())
    if g['uvs']:
        u = me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', arr(g['uvs'], np.float32).reshape(-1, 2)[idx.ravel()].ravel())
    k = 'lobby' + g['role'] if g['lobby'] and 'lobby' + g['role'] in MATS else g['role']
    me.materials.append(MATS[k])
    W = np.array(g['world']).reshape(4, 4).T
    for t in g['inst']:
        T = W @ np.array(t).reshape(4, 4).T
        o = bpy.data.objects.new(me.name, me)
        o.matrix_world = YUP @ Matrix(T.tolist()) @ YUP.inverted()
        C_SITE.objects.link(o)
bpy.context.view_layer.update()
B0 = []
for o in C_SITE.objects:
    for c in o.bound_box:
        B0.append(o.matrix_world @ Vector(c))
lo = np.min([tuple(v) for v in B0], 0); hi = np.max([tuple(v) for v in B0], 0)
print('site bounds', lo, hi)

# the courtyard picture, sized by site_ground.json
G = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/data/real/site_ground.json')))
gw_, gh_ = G['x1'] - G['x0'], G['y1'] - G['y0']
CENTER = json.loads(os.environ.get('GROUND_AT', '[0,0]'))
gm = M('courtyard', '#888888', .95)
tx = gm.node('ShaderNodeTexImage'); tx.image = bpy.data.images.load(os.path.abspath(GROUND)); tx.image.pack()
hsv = gm.node('ShaderNodeHueSaturation'); hsv.inputs['Saturation'].default_value = .8; hsv.inputs['Value'].default_value = .8
nz = gm.node('ShaderNodeTexNoise', i_Scale=.5, i_Detail=8); pg = gm.node('ShaderNodeNewGeometry'); gm.link(pg.outputs['Position'], nz.inputs['Vector'])
mm = gm.node('ShaderNodeMapRange'); mm.inputs['To Min'].default_value = .62; mm.inputs['To Max'].default_value = .98; gm.link(nz.outputs[0], mm.inputs[0]); gm.link(mm.outputs[0], hsv.inputs['Value'])
gm.link(tx.outputs[0], hsv.inputs['Color']); gm.link(hsv.outputs[0], gm.b.inputs['Base Color'])
gx0, gy0 = CENTER[0] - gw_ / 2, -CENTER[1] - gh_ / 2
B = Mesh()
B.quad([(gx0, gy0, .06), (gx0 + gw_, gy0, .06), (gx0 + gw_, gy0 + gh_, .06), (gx0, gy0 + gh_, .06)], gm.m, [(0, 0), (1, 0), (1, 1), (0, 1)])
put(B.make('courtyard'), C_SITE)
print('ground', gx0, gy0, gw_, gh_)

# ------------------------------------------------------------------ streets around the site
land()
S = 66                                            # half width of our block; streets start here
RW = 11.0
B = Mesh()
def road(x0, y0, x1, y1, m=m_asph, z=.05):
    """a strip that follows the ground"""
    n = max(1, int(max(abs(x1 - x0), abs(y1 - y0)) / 18))
    hor = abs(x1 - x0) > abs(y1 - y0)
    for k in range(n):
        if hor:
            a, b = x0 + (x1 - x0) * k / n, x0 + (x1 - x0) * (k + 1) / n
            q = [(a, y0), (b, y0), (b, y1), (a, y1)]
        else:
            a, b = y0 + (y1 - y0) * k / n, y0 + (y1 - y0) * (k + 1) / n
            q = [(x0, a), (x1, a), (x1, b), (x0, b)]
        B.quad([(p[0], p[1], H(*p) + z) for p in q], m)
def dashes(x0, y0, x1, y1):
    n = int(max(abs(x1 - x0), abs(y1 - y0)) / 9)
    hor = abs(x1 - x0) > abs(y1 - y0)
    for k in range(n):
        t = (k + .3) / n
        x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
        z = H(x, y) + .09
        a, b = (1.5, .07) if hor else (.07, 1.5)
        B.quad([(x - a, y - b, z), (x + a, y - b, z), (x + a, y + b, z), (x - a, y + b, z)], m_line)
SY = 54
B.quad([(-S, -SY, .03), (S, -SY, .03), (S, SY, .03), (-S, SY, .03)], m_walk)
R = 620
for y in (-SY - RW, SY):
    road(-R, y, R, y + RW); dashes(-R, y + RW / 2, R, y + RW / 2)
    for q in (y - 2.6, y + RW):
        road(-R, q, R, q + 2.6, m_walk, .1)
for x in (-S - RW, S):
    road(x, -R, x + RW, R, z=.055); dashes(x + RW / 2, -R, x + RW / 2, R)
put(B.make('streets'), C_CITY)

# the drive into the courtyard comes in from the west
B = Mesh(); road(-S, -7.5, gx0 + 2, -1.5, m_asph, .07); put(B.make('drive'), C_CITY)

m_grass = M('lawn', '#4c6b31', 1.0); m_grass.noise_color('#44602c', '#6d8440', .7, 6, coord='World'); m_grass = m_grass.m
m_rub = [M('playground blue', '#2f7fa8', .9).m, M('playground red', '#b8543c', .9).m, M('play yellow', '#d9a52c', .6).m]
m_lamp = M('lamp post', '#3a3d40', .5, .6).m; m_lampw = M('lamp head', '#efe9da', .4).m
B = Mesh()
def bed(x0, y0, x1, y1, trees=True):
    B.box(x0 - .2, y0 - .2, 0, x1 + .2, y1 + .2, .2, m_conc); B.box(x0, y0, .05, x1, y1, .26, m_grass)
    if trees:
        for _ in range(max(2, int((x1 - x0) * (y1 - y0) / 26))):
            sh_ = random.random() < .4
            plant(random.uniform(x0 + .6, x1 - .6), random.uniform(y0 + .6, y1 - .6), SHRUB if sh_ else random.choice(TREES), random.uniform(.8, 1.3) if sh_ else random.uniform(.5, .85), .2)
for s_ in (-1, 1):                                  # north and south: beds between the parking and the towers
    for k in range(8):
        x0 = -62 + k * 15.8
        bed(x0, min(s_ * 38, s_ * 44), x0 + 12.5, max(s_ * 38, s_ * 44))
    for y0, y1 in ((-34, -20), (-17, -11), (8, 20), (23, 34)):
        bed(min(s_ * 50.5, s_ * 60), y0, max(s_ * 50.5, s_ * 60), y1)
    road(-S + 3, min(s_ * 46, s_ * 53), S - 3, max(s_ * 46, s_ * 53), m_asph, .07)
B.quad([(50.5, -9.5, .09), (60, -9.5, .09), (60, 6.5, .09), (50.5, 6.5, .09)], m_rub[0])
B.tube(55, 1, .09, .12, 3, 3, m_rub[1], 24)
for k in range(4):
    a = k * 1.57; B.tube(54 + 1.2 * math.cos(a), -5 + 1.2 * math.sin(a), 0, 2.6, .07, .07, m_rub[2], 8)
B.box(52.8, -6.2, 1.3, 55.2, -3.8, 1.4, m_rub[1]); B.quad([(52.4, -7, 3.4), (55.6, -7, 3.4), (55.6, -3, 2.5), (52.4, -3, 2.5)], m_rub[1]); B.quad([(55.2, -5.6, 1.35), (58.4, -5.6, .15), (58.4, -4.6, .15), (55.2, -4.6, 1.35)], m_rub[2])
def lamp(x, y, h=7):
    z = H(x, y); B.tube(x, y, z, z + h, .09, .06, m_lamp, 6); B.box(x - .9, y - .12, z + h, x + .9, y + .12, z + h + .1, m_lampw)
for k in range(-6, 7):
    for s_ in (-1, 1):
        lamp(k * 10, s_ * 45.3, 5)
for k in range(-18, 19):
    for y in (-SY - RW - 1.2, SY + RW + 1.2):
        if abs(abs(k * 32) - S - RW / 2) > RW: lamp(k * 32, y, 9)
put(B.make('forecourt'), C_CITY)

# parking along the outside of the plot, trees on the lawns and street edges
def carput(x, y, r):
    put(random.choice(CAR_ME), C_CITY, x, y, H(x, y) + .1, r)
for s in (-1, 1):
    for k in range(38):
        if random.random() < .72:
            carput(-60 + k * 3.2, s * (SY - 3.2), math.pi / 2 + random.uniform(-.04, .04) + (math.pi if random.random() < .4 else 0))
for k in range(64):
    y = random.choice([-SY - RW, SY]) + random.choice([2.8, RW - 2.8]); carput(random.uniform(-R, R), y, 0 if random.random() < .5 else math.pi)
    x = random.choice([-S - RW, S]) + random.choice([2.8, RW - 2.8]); carput(x, random.uniform(-300, 300), math.pi / 2)
from PIL import Image
gi = np.asarray(Image.open(GROUND).convert('RGB')).astype(int)
green = (gi[:, :, 1] > gi[:, :, 0] + 22)
ph, pw = green.shape
placed = []
for _ in range(4000):
    u, v = random.random(), random.random()
    r = 13
    px, py = int(u * pw), int(v * ph)
    if not green[max(0, py - r):py + r, max(0, px - r):px + r].all():
        continue
    x, y = gx0 + u * gw_, gy0 + (1 - v) * gh_
    if any((x - a) ** 2 + (y - b) ** 2 < 9 for a, b in placed):
        continue
    placed.append((x, y))
    if len(placed) > 90:
        break
for i, (x, y) in enumerate(placed):
    if i % 3 == 2: plant(x, y, SHRUB, random.uniform(.8, 1.3), .06)
    else: plant(x, y, random.choice([TREES[2], TREES[3], TREES[4], PINE]), random.uniform(.5, .8), .06)
print('courtyard trees', len(placed))
for x in range(-640, 641, 7):
    for y in (-SY - RW - 4.4, -SY + 1.2 if abs(x) < S else None, SY - 1.2 if abs(x) < S else None, SY + RW + 4.4):
        if y is not None and random.random() < .7 and min(abs(x - S - RW / 2), abs(x + S + RW / 2)) > RW * .8:
            plant(x + random.uniform(-1.5, 1.5), y, s=random.uniform(.7, 1.05))

# ------------------------------------------------------------------ the neighbourhood
used = []
def free(x, y, r):
    return all((x - a) ** 2 + (y - b) ** 2 > (r + c) ** 2 for a, b, c in used)
STREETS_X = [(-S - RW - 4, -S + 1), (S - 1, S + RW + 4)]
STREETS_Y = [(-SY - RW - 5, -SY + 1), (SY - 1, SY + RW + 5)]
def on_street(x, y, hw, hd):
    if abs(x) > R + 10 and abs(y) > R + 10: return False
    return any(a < x + hw and b > x - hw for a, b in STREETS_X) or any(a < y + hd and b > y - hd for a, b in STREETS_Y)
def ours(x, y, hw, hd):
    return abs(x) < S + hw and abs(y) < SY + hd

# blocks of flats: a microdistrict to the west and south-west, a few new towers further out
def flats(x, y, kind, rot):
    me = random.choice(BLOCKS[kind])
    d = me.vertices
    hw, hd = max(abs(v.co.x) for v in d), max(abs(v.co.y) for v in d)
    if abs(math.sin(rot)) > .5: hw, hd = hd, hw
    if on_street(x, y, hw + 3, hd + 3) or ours(x, y, hw, hd): return
    if any(abs(x - a) < hw + c + 12 and abs(y - b) < hd + e + 12 for a, b, c, e in FL): return
    FL.append((x, y, hw, hd))
    put(me, C_CITY, x, y, H(x, y) - .3, rot)
    for _ in range(9):
        s = random.choice([-1, 1])
        tx_, ty_ = x + random.uniform(-hw - 5, hw + 5), y + s * (hd + random.uniform(4, 8))
        if not on_street(tx_, ty_, 1, 1): plant(tx_, ty_)
    for k in range(int(hw * 2 / 3.4)):
        if random.random() < .4 and not on_street(x - hw + k * 3.4, y - hd - 11, 2, 2): carput(x - hw + k * 3.4, y - hd - 11, math.pi / 2)
FL = []
for _ in range(900):
    x, y = random.uniform(-1500, -110), random.uniform(-1500, 40)
    k = random.choices(['p5', 'p9', 't'], [4, 4, 2])[0]
    flats(x, y, k, random.choice([0, 0, math.pi / 2]))
for _ in range(500):
    x, y = random.uniform(-200, 2200), random.uniform(-2300, -430)
    flats(x, y, random.choices(['p5', 'p9', 't'], [2, 4, 4])[0], random.choice([0, math.pi / 2]))
for _ in range(700):
    x, y = random.uniform(-2600, 2600), random.uniform(-2700, -900)
    flats(x, y, random.choice(['p9', 't']), random.choice([0, math.pi / 2]))
print('blocks', len(FL))

for y in range(-620, 621, 7):
    for x in (-S - RW - 4.4, S + RW + 4.4, -S + 1.3 if abs(y) < SY - 6 else None, S - 1.3 if abs(y) < SY - 6 else None):
        if x is not None and random.random() < .75 and min(abs(y - SY - RW / 2), abs(y + SY + RW / 2)) > RW * .8 and not (x == -S + 1.3 and -9 < y < 0):
            plant(x, y + random.uniform(-1.5, 1.5), s=random.uniform(.7, 1.05))
# yards in double rows with dirt lanes between, on the flat and up the northern slopes
n = 0
YC = {}
row_h = PD * 2 + 8
D = Mesh()
for r_ in range(-22, 40):
    yb = SY + RW + 5 + r_ * row_h
    for side in (0, 1):
        y = yb + PD * (side + .5)
        off = random.uniform(-6, 6)
        for k in range(-75, 76):
            if k % 9 == 0: continue                 # cross lanes
            x = k * PW + off
            dist = math.hypot(x, y)
            if dist > 1650 or (dist > 1000 and random.random() < (dist - 1000) / 900): continue
            if y < -700 and random.random() < .5: continue
            if ours(x, y, PW / 2 + RW, PD / 2 + RW) or on_street(x, y, PW / 2, PD / 2): continue
            if any(abs(x - a) < c + PW / 2 + 4 and abs(y - b) < e + PD / 2 + 4 for a, b, c, e in FL): continue
            zc = H(x, y)
            slope = max(abs(H(x + 10, y) - H(x - 10, y)), abs(H(x, y + 14) - H(x, y - 14)))
            if slope > 9: continue
            o = put(YARDS[random.randrange(len(YARDS))], C_CITY, x, y, zc, 0 if side == 0 else math.pi)
            if slope > .3:                          # lean with the hill
                o.rotation_euler = (math.atan2(H(x, y + 14) - H(x, y - 14), 28) * (1 if side == 0 else -1),
                                    -math.atan2(H(x + 10, y) - H(x - 10, y), 20) * (1 if side == 0 else -1), 0 if side == 0 else math.pi)
            n += 1
            for i_ in (-1, 0, 1):
                for j_ in (-1, 0, 1):
                    YC.setdefault((int(x // 40) + i_, int(y // 40) + j_), []).append((x, y))
            for _ in range(random.choices([1, 2, 3, 5, 7], [2, 3, 4, 3, 2])[0]):
                plant(x + random.uniform(-9.5, 9.5), y + random.choice([-1, 1]) * random.uniform(9, 14.5), s=random.uniform(.65, 1.15))
k_ = 0
for _ in range(9000):                               # trees on whatever is left empty near the streets
    x, y = random.uniform(-700, 700), random.uniform(-700, 700)
    if ours(x, y, RW + 6, RW + 6) or on_street(x, y, 2, 2) or not (min(abs(abs(x) - S - RW), abs(abs(y) - SY - RW)) < 34 or random.random() < .25): continue
    if any(abs(x - a) < c + 3 and abs(y - b) < e + 3 for a, b, c, e in FL): continue
    if any(abs(x - o[0]) < PW / 2 + 1 and abs(y - o[1]) < PD / 2 + 1 for o in YC.get((int(x // 40), int(y // 40)), [])): continue
    plant(x, y, SHRUB if random.random() < .3 else None, random.uniform(.7, 1.15)); k_ += 1
print('extra trees', k_)
print('yards', n, 'trees', len(C_TREES.objects))

# ------------------------------------------------------------------ the same things as a list, for the site
L_OUT = os.environ.get('CITY_JSON')
if L_OUT:
    MATC = {m.name: next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value[:3] for m in ROOFS + WALLS + FENCES + CARS}
    def hx(n): return '%02x%02x%02x' % tuple(round(255 * (12.92 * c if c <= .0031308 else 1.055 * c ** (1 / 2.4) - .055)) for c in MATC[n])
    roofs, walls = [m.name for m in ROOFS], [m.name for m in WALLS]
    D_ = {'roofs': [hx(n) for n in roofs], 'walls': [hx(n) for n in walls], 'fences': [hx(m.name) for m in FENCES], 'cars': [hx(m.name) for m in CARS], 'yard': [], 'car': [], 'house': [], 'ger': [], 'block': [], 'tree': []}
    BM = {m.name: m for v in BLOCKS.values() for m in v}
    dims = {'panel 5': (64, 12.8, 15.7, 0), 'panel 5b': (51.2, 12.8, 15.7, 1), 'panel 9': (76.8, 12.8, 26.9, 0), 'panel 9b': (51.2, 12.8, 26.9, 1),
            'tower 14': (28.8, 22.4, 40.9, 2), 'tower 16': (28.8, 22.4, 46.5, 3), 'tower 12': (38.4, 19.2, 35.3, 4)}
    q = lambda v: round(v, 1)
    for o in C_CITY.objects:
        x, y, rz = o.location.x, o.location.y, o.rotation_euler.z
        n_ = o.data.name
        if n_ in KIDS:
            c, s_ = math.cos(rz), math.sin(rz)
            for m, a, b, k in KIDS[n_]:
                X, Y = x + c * a - s_ * b, y + s_ * a + c * b
                if m[0] == 'f': D_['yard'].append([q(X), q(-Y), round(rz, 2), m[1], m[2], q(m[3]), m[4]])
                elif m[0] == 'g': D_['ger'].append([q(X), q(-Y), m[1]])
                elif m[0] == 'h': D_['house'].append([q(X), q(-Y), round(rz + k, 2), q(m[1]), q(m[2]), q(m[3]), q(m[4]), ('gable', 'hip', 'shed').index(m[5]), roofs.index(m[6]), walls.index(m[7])])
        elif n_.startswith('car '): D_['car'].append([q(x), q(-y), round(rz, 2), int(n_.split()[1].split('.')[0])])
        elif n_ in dims:
            D_['block'].append([q(x), q(-y), round(rz, 2), *dims[n_]])
    kinds = [t.name for t in TREES] + [PINE.name, SHRUB.name]
    for o in C_TREES.objects:
        D_['tree'].append([q(o.location.x), q(-o.location.y), kinds.index(o.data.name), round(o.scale.x, 2)])
    json.dump(D_, open(L_OUT, 'w'), separators=(',', ':'))
    print('list', {k: len(v) for k, v in D_.items()})
    sys.exit()

# ------------------------------------------------------------------ sky and sun
world = bpy.data.worlds.new('sky'); sc.world = world; world.use_nodes = True
w = world.node_tree
s = w.nodes.new('ShaderNodeTexSky')
for t in ('MULTIPLE_SCATTERING', 'NISHITA'):
    try: s.sky_type = t; break
    except TypeError: pass
s.sun_disc = False
s.sun_elevation = math.radians(24); s.sun_rotation = math.radians(235)
s.altitude = 1350
bg = next(x for x in w.nodes if x.type == 'BACKGROUND')
w.links.new(s.outputs[0], bg.inputs[0]); bg.inputs['Strength'].default_value = .17
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 8.5; sun.angle = math.radians(.8); sun.color = (1, .78, .54)
so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so)
# late afternoon: the sun stands in the south-west
az, el = math.radians(236), math.radians(24)
dirv = Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))
so.rotation_euler = dirv.to_track_quat('Z', 'Y').to_euler()
s.sun_rotation = az

# ------------------------------------------------------------------ orbit camera
N = 24
cd = bpy.data.cameras.new('orbit'); cam = bpy.data.objects.new('orbit', cd); sc.collection.objects.link(cam); sc.camera = cam
cd.sensor_width = 36; cd.lens = 31; cd.clip_end = 40000
RAD, CZ, TZ = 232.0, 92.0, 32.0
sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
sc.frame_start, sc.frame_end = 1, N
for f in range(1, N + 1):
    a = math.radians(-90 + 25 + 360 * (f - 1) / N)        # frame 1 looks from the south-south-east
    cam.location = (RAD * math.cos(a), RAD * math.sin(a), CZ)
    cam.rotation_euler = (Vector((0, 0, TZ)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_euler', frame=f)
sc['orbit'] = json.dumps({'n': N, 'radius': RAD, 'camZ': CZ, 'targetZ': TZ, 'start': -65, 'lens': 31, 'sensor': 36})

sc.render.engine = 'CYCLES'
c = sc.cycles
c.samples = 96; c.use_adaptive_sampling = True; c.adaptive_threshold = .03
c.use_denoising = True
try: c.denoiser = 'OPENIMAGEDENOISE'
except Exception: pass
c.max_bounces = 5; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transparent_max_bounces = 6
c.caustics_reflective = c.caustics_refractive = False
sc.render.use_persistent_data = True
sc.view_settings.view_transform = 'AgX'
try: sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception: pass
sc.view_settings.exposure = 0.4
os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT), compress=True)
print('saved', OUT)
