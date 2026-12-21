# ======================= other rooms of apartment E =======================
# (inserted into style_unitE.py after the living room furniture)
C_CEIL = col('Ceiling (hidden in the plan view)')
for o in list(bpy.data.objects):
    if o.name.startswith(('ceiling', 'cove LED', 'downlight')):
        for c in list(o.users_collection):
            c.objects.unlink(o)
        C_CEIL.objects.link(o)

white_lacq = mat('cabinet fronts', (0.74, 0.71, 0.66), 0.35)
stone_top = mat('stone worktop', (0.80, 0.78, 0.74), 0.18)
steel = mat('steel', (0.75, 0.74, 0.72), 0.25, 1.0)
black_m = mat('matte black', (0.03, 0.03, 0.03), 0.5)
linen = mat('linen', (0.86, 0.84, 0.80), 0.95)
throw = mat('wool throw', (0.48, 0.42, 0.36), 1.0)
fabric_g = mat('upholstery', (0.58, 0.54, 0.49), 0.95)
porcelain = mat('porcelain', (0.92, 0.92, 0.9), 0.12)
mirror_m = mat('mirror', (0.95, 0.95, 0.95), 0.0, 1.0)
door_m = mat('entrance door', (0.22, 0.17, 0.13), 0.5)
glow_soft = emit('LED soft', WARM, 20)

# wall tiles for the bathroom: 600 x 1200 warm beige, glossy
btile, n, L, b = nodes_mat('bath wall tile')
s_ = pos_xy(n, L)
gz = n.new('ShaderNodeNewGeometry'); sz = n.new('ShaderNodeSeparateXYZ'); L.new(gz.outputs['Position'], sz.inputs[0])
hh = math_(n, L, 'ADD', s_.outputs['X'], s_.outputs['Y'])
fu2 = math_(n, L, 'FRACT', math_(n, L, 'DIVIDE', hh, 0.6))
fv2 = math_(n, L, 'FRACT', math_(n, L, 'DIVIDE', sz.outputs['Z'], 1.2))
g1 = math_(n, L, 'LESS_THAN', math_(n, L, 'MINIMUM', fu2, math_(n, L, 'SUBTRACT', 1.0, fu2)), 0.004)
g2 = math_(n, L, 'LESS_THAN', math_(n, L, 'MINIMUM', fv2, math_(n, L, 'SUBTRACT', 1.0, fv2)), 0.002)
gg = math_(n, L, 'MAXIMUM', g1, g2)
nzb = n.new('ShaderNodeTexNoise'); nzb.inputs['Scale'].default_value = 2.5; nzb.inputs['Detail'].default_value = 10
cb = n.new('ShaderNodeValToRGB')
cb.color_ramp.elements[0].color = (0.66, 0.61, 0.55, 1); cb.color_ramp.elements[1].color = (0.74, 0.70, 0.64, 1)
L.new(nzb.outputs['Fac'], cb.inputs[0])
mg = n.new('ShaderNodeMix'); mg.data_type = 'RGBA'
L.new(gg, mg.inputs['Factor']); L.new(cb.outputs[0], mg.inputs['A']); mg.inputs['B'].default_value = (0.4, 0.37, 0.33, 1)
L.new(mg.outputs['Result'], b.inputs['Base Color'])
b.inputs['Roughness'].default_value = 0.12

# oak plank floor for the bedroom (world-space so the boards keep their real size)
planks, n, L, b = nodes_mat('oak planks')
s_ = pos_xy(n, L)
pw = math_(n, L, 'DIVIDE', s_.outputs['X'], 0.2)
row_ = math_(n, L, 'FLOOR', pw)
ys = math_(n, L, 'ADD', s_.outputs['Y'], math_(n, L, 'MULTIPLY', row_, 0.73))
col_ = math_(n, L, 'FLOOR', math_(n, L, 'DIVIDE', ys, 1.8))
wnp = n.new('ShaderNodeTexWhiteNoise'); wnp.noise_dimensions = '1D'
L.new(math_(n, L, 'ADD', row_, math_(n, L, 'MULTIPLY', col_, 13.0)), wnp.inputs['W'])
gr = n.new('ShaderNodeTexWave'); gr.wave_type = 'BANDS'; gr.bands_direction = 'Y'
gr.inputs['Scale'].default_value = 2.5; gr.inputs['Distortion'].default_value = 3; gr.inputs['Detail'].default_value = 3
mxp = n.new('ShaderNodeMix'); mxp.data_type = 'FLOAT'; mxp.inputs['Factor'].default_value = 0.5
L.new(gr.outputs['Fac'], mxp.inputs['A']); L.new(wnp.outputs['Value'], mxp.inputs['B'])
rp = n.new('ShaderNodeValToRGB')
rp.color_ramp.elements[0].color = (0.36, 0.25, 0.16, 1); rp.color_ramp.elements[1].color = (0.50, 0.37, 0.25, 1)
L.new(mxp.outputs['Result'], rp.inputs[0]); L.new(rp.outputs[0], b.inputs['Base Color'])
seam_ = math_(n, L, 'LESS_THAN', math_(n, L, 'FRACT', pw), 0.015)
bpk = n.new('ShaderNodeBump'); bpk.inputs['Strength'].default_value = 0.3
L.new(math_(n, L, 'SUBTRACT', 1.0, seam_), bpk.inputs['Height']); L.new(bpk.outputs[0], b.inputs['Normal'])
b.inputs['Roughness'].default_value = 0.35


def downlights(points, energy=70, zc=H):
    CUR[0] = C_CEIL
    for (x, y) in points:
        cyl('downlight', x, y, zc - 0.002, 0.003, 0.035, dl_m)
    CUR[0] = C_LIGHT
    for (x, y) in points:
        bpy.ops.object.light_add(type='SPOT', location=(*P(x, y), zc - 0.01))
        l = bpy.context.object
        link(l)
        l.data.energy = energy
        l.data.color = WARM
        l.data.spot_size = math.radians(75)
        l.data.spot_blend = 0.6
        l.data.shadow_soft_size = 0.02


def fronts(name, x0, y0, x1, y1, z0, z1, along, m, width=0.6, face='y-'):
    """A row of cabinet doors with 3 mm shadow gaps; `face` is the side people see."""
    box(name + ' carcass', x0, y0, x1, y1, z0, z1, gap_m)
    n_ = max(1, round(((x1 - x0) if along == 'x' else (y1 - y0)) / width))
    for k in range(n_):
        if along == 'x':
            a = x0 + (x1 - x0) * k / n_ + 0.0015; b_ = x0 + (x1 - x0) * (k + 1) / n_ - 0.0015
            yy = (y0, y0 + 0.02) if face == 'y-' else (y1 - 0.02, y1)
            box(name + ' door', a, yy[0] - 0.002, b_, yy[1], z0 + 0.0015, z1 - 0.0015, m)
        else:
            a = y0 + (y1 - y0) * k / n_ + 0.0015; b_ = y0 + (y1 - y0) * (k + 1) / n_ - 0.0015
            xx = (x1 - 0.02, x1) if face == 'x+' else (x0, x0 + 0.02)
            box(name + ' door', xx[0], a, xx[1] + 0.002, b_, z0 + 0.0015, z1 - 0.0015, m)


def chair(x, y, rot):
    """A simple modern dining chair: oak frame, upholstered seat and back. rot: direction it faces in degrees (0 = east)."""
    root = bpy.data.objects.new('dining chair', None)
    CUR[0].objects.link(root)
    parts = []
    for (dx, dy) in [(-0.2, -0.2), (0.2, -0.2), (-0.2, 0.2), (0.2, 0.2)]:
        parts.append(box('chair leg', 26 + dx - 0.015, 7 + dy - 0.015, 26 + dx + 0.015, 7 + dy + 0.015, 0, 0.45, oak))
    parts.append(box('chair seat', 25.78, 6.78, 26.22, 7.22, 0.43, 0.49, fabric_g, bevel=0.01))
    parts.append(box('chair back', 25.76, 6.78, 25.8, 7.22, 0.45, 0.85, oak, bevel=0.005))
    parts.append(box('chair back pad', 25.8, 6.8, 25.83, 7.2, 0.58, 0.82, fabric_g, bevel=0.008))
    cx_, cy_ = P(26, 7)
    for o in parts:
        o.location.x -= cx_
        o.location.y -= cy_
        o.parent = root
    root.location = (*P(x, y), 0)
    root.rotation_euler = (0, 0, math.radians(-rot))


# ---------------- kitchen & dining (x 21.58..25.35, y 2.0..5.47) ----------------
CUR[0] = C_KIT
KX0, KY0, KX1, KY1 = 21.58, 2.02, 25.35, 5.44
# west run: base cabinets, worktop, hob; tall fridge/oven column at the south end
fronts('kitchen base W', KX0, KY0 + 0.62, KX0 + 0.6, 4.55, 0.1, 0.88, 'y', white_lacq, face='x+')
box('plinth W', KX0, KY0 + 0.62, KX0 + 0.55, 4.55, 0, 0.1, gap_m)
box('worktop W', KX0, KY0, KX0 + 0.64, 4.55, 0.88, 0.92, stone_top)
fronts('kitchen tall', KX0, 4.55, KX0 + 0.62, KY1, 0.0, 2.45, 'y', white_lacq, face='x+')
box('hob', KX0 + 0.08, 3.2, KX0 + 0.56, 3.8, 0.92, 0.925, black_glass)
# north run under / beside the window: base cabinets + sink
fronts('kitchen base N', KX0, KY0, 23.55, KY0 + 0.6, 0.1, 0.88, 'x', white_lacq, face='y+')
box('plinth N', KX0, KY0, 23.55, KY0 + 0.55, 0, 0.1, gap_m)
box('worktop N', KX0, KY0, 23.55, KY0 + 0.64, 0.88, 0.92, stone_top)
box('sink', 22.55, KY0 + 0.12, 23.15, KY0 + 0.5, 0.75, 0.921, steel)
cyl('tap', 22.85, KY0 + 0.08, 0.92, 0.32, 0.012, steel)
box('tap spout', 22.84, KY0 + 0.08, 22.86, KY0 + 0.28, 1.21, 1.235, steel)
# stone splashback and wall cabinets with LED underneath
box('splashback W', KX0, KY0 + 0.6, KX0 + 0.015, 4.55, 0.92, 1.5, stone_top)
box('splashback N', KX0, KY0, 23.55, KY0 + 0.015, 0.92, 1.5, stone_top)
fronts('wall cab W', KX0, KY0 + 0.38, KX0 + 0.36, 4.55, 1.5, 2.45, 'y', white_lacq, face='x+')
fronts('wall cab N', KX0, KY0, 23.3, KY0 + 0.36, 1.5, 2.45, 'x', white_lacq, face='y+')
box('under-cab LED W', KX0 + 0.3, KY0 + 0.4, KX0 + 0.32, 4.5, 1.495, 1.5, glow_soft)
box('under-cab LED N', KX0 + 0.4, KY0 + 0.3, 23.25, KY0 + 0.32, 1.495, 1.5, glow_soft)
box('bulkhead W', KX0, KY0, KX0 + 0.62, KY1, 2.45, H, ceiling)
box('bulkhead N', KX0, KY0, 23.55, KY0 + 0.62, 2.45, H, ceiling)
# dining table (long side north-south) with six chairs
TX0, TY0, TX1, TY1 = 23.65, 2.85, 24.6, 4.75
box('dining top', TX0, TY0, TX1, TY1, 0.72, 0.76, oak, bevel=0.006)
for (lx, ly) in [(TX0 + 0.12, TY0 + 0.12), (TX1 - 0.12, TY0 + 0.12), (TX0 + 0.12, TY1 - 0.12), (TX1 - 0.12, TY1 - 0.12)]:
    box('table leg', lx - 0.03, ly - 0.03, lx + 0.03, ly + 0.03, 0, 0.72, oak)
for y in (3.25, 3.8, 4.35):
    chair(TX0 - 0.28, y, 0)      # west side, facing east
    chair(TX1 + 0.28, y, 180)    # east side, facing west
# table styling: bowl, vase with branches, books
cyl('fruit bowl', 24.1, 3.4, 0.76, 0.07, 0.15, ceramic_s)
vase(24.1, 4.2, 0.76, 0.28, 0.07, ceramic_w)
branches(24.1, 4.2, 0.98, 6, 0.75)
# linear pendant over the table
CUR[0] = C_CEIL
box('pendant body', 24.07, 3.05, 24.18, 4.55, 1.55, 1.59, black_m, bevel=0.004)
box('pendant diffuser', 24.08, 3.06, 24.17, 4.54, 1.548, 1.552, emit('pendant light', WARM, 25))
for yy in (3.15, 4.45):
    box('pendant wire', 24.123, yy - 0.002, 24.127, yy + 0.002, 1.59, H, black_m)
CUR[0] = C_LIGHT
bpy.ops.object.light_add(type='AREA', location=(*P(24.125, 3.8), 1.54))
pl = bpy.context.object; link(pl)
pl.data.shape = 'RECTANGLE'; pl.data.size = 0.09; pl.data.size_y = 1.45
pl.data.energy = 120; pl.data.color = WARM
pl.rotation_euler = (math.radians(180), 0, 0)
downlights([(22.9, 3.0), (22.9, 4.4), (24.9, 2.6), (24.9, 5.0)], 55)

# ---------------- bedroom (x 25.59..28.56, y 2.05..5.47), bed against the south wall ----------------
CUR[0] = C_KIT
BX0, BY0, BX1, BY1 = 25.59, 2.05, 28.56, 5.47
CUR[0] = C_ARCH
box('bedroom floor', BX0, BY0, BX1, BY1, 0.0, 0.002, planks)
CUR[0] = C_KIT
# wardrobe along the north wall, full height, with brass pulls
fronts('wardrobe', BX0, BY0, 27.95, BY0 + 0.6, 0.0, 2.55, 'x', panel_m, width=0.5, face='y+')
box('wardrobe top', BX0, BY0, 27.95, BY0 + 0.62, 2.55, H, ceiling)
for k in range(5):
    xk = BX0 + 0.5 * k + 0.47 if k % 2 == 0 else BX0 + 0.5 * k + 0.03
    box('pull', xk, BY0 + 0.62, xk + 0.012, BY0 + 0.64, 0.9, 1.5, brass)
# upholstered headboard wall and the bed
box('headboard', 26.15, BY1 - 0.09, 27.95, BY1, 0.0, 1.25, fabric_g, bevel=0.02)
BED = (26.25, 3.45, 27.85, BY1 - 0.09)
box('bed base', BED[0], BED[1], BED[2], BED[3], 0.06, 0.32, fabric_g, bevel=0.015)
box('mattress', BED[0] + 0.02, BED[1] + 0.02, BED[2] - 0.02, BED[3], 0.32, 0.5, linen, bevel=0.03)
box('duvet', BED[0] - 0.02, BED[1] + 0.0, BED[2] + 0.02, BED[3] - 0.45, 0.46, 0.56, linen, bevel=0.05)
box('throw', BED[0] - 0.04, BED[1] + 0.12, BED[2] + 0.04, BED[1] + 0.62, 0.55, 0.585, throw, bevel=0.02)
for px in (26.62, 27.48):
    box('pillow', px - 0.34, BY1 - 0.5, px + 0.34, BY1 - 0.13, 0.5, 0.66, linen, bevel=0.06)
box('cushion', 26.85, BY1 - 0.6, 27.25, BY1 - 0.48, 0.52, 0.8, throw, bevel=0.05)
# nightstands with lamps
for nx in (25.75, 27.97):
    box('nightstand', nx, BY1 - 0.45, nx + 0.42, BY1 - 0.02, 0.0, 0.5, oak, bevel=0.006)
    cyl('lamp base', nx + 0.21, BY1 - 0.22, 0.5, 0.25, 0.05, ceramic_s)
    cyl('lamp shade', nx + 0.21, BY1 - 0.22, 0.72, 0.2, 0.13, sheer)
    CUR[0] = C_LIGHT
    bpy.ops.object.light_add(type='POINT', location=(*P(nx + 0.21, BY1 - 0.22), 0.8))
    lp = bpy.context.object; link(lp); lp.data.energy = 12; lp.data.color = WARM; lp.data.shadow_soft_size = 0.06
    CUR[0] = C_KIT
box('bedroom rug', 25.95, 3.0, 28.15, 5.0, 0.002, 0.014, rug_m, bevel=0.004)
CUR[0] = C_DECOR
books(28.02, BY1 - 0.05, 0.5, 0) if False else None
stack(25.82, BY1 - 0.05, 0.5, 2)
curtain('bedroom curtain left', 2.55, 3.4, BX1 - 0.16)
curtain('bedroom curtain right', 4.0, 4.8, BX1 - 0.16)
# bedroom ceiling island with cove
CUR[0] = C_CEIL
box('ceiling island bedroom', BX0 + 0.75, BY0 + 0.95, BX1 - 0.35, BY1 - 0.35, H - DROP - 0.06, H - DROP + 0.04, ceiling)
bix0, biy0, bix1, biy1 = BX0 + 0.75, BY0 + 0.95, BX1 - 0.35, BY1 - 0.35
for a in [(bix0, biy0 - 0.02, bix1, biy0), (bix0, biy1, bix1, biy1 + 0.02), (bix0 - 0.02, biy0, bix0, biy1), (bix1, biy0, bix1 + 0.02, biy1)]:
    box('cove LED bedroom', *a, H - DROP + 0.03, H - DROP + 0.05, cove_m)
downlights([(26.6, 3.3), (27.8, 3.3)], 40, zc=H - DROP - 0.06)

# ---------------- bathroom (x 21.58..23.98, y 5.54..7.97) ----------------
CUR[0] = C_KIT
WX0, WY0, WX1, WY1 = 21.58, 5.54, 23.98, 7.97
box('shaft', WX0, WY0, 22.08, 6.05, 0, H, plaster)
# tile cladding on every wall (door gap left open)
for (a, nm_) in [((WX0, WY0, WX0 + 0.01, WY1), 'W'), ((WX1 - 0.01, WY0, WX1, WY1), 'E'), ((22.08, WY0, WX1, WY0 + 0.01), 'N'),
                 ((WX0, WY1 - 0.01, 22.54, WY1), 'S1'), ((23.26, WY1 - 0.01, WX1, WY1), 'S2'), ((22.07, WY0, 22.08 + 0.01, 6.05), 'shaft E'), ((WX0, 6.04, 22.09, 6.05 + 0.01), 'shaft S')]:
    box(f'bath tiles {nm_}', *a, 0, H, btile)
box('bath floor', WX0, WY0, WX1, WY1, 0, 0.003, btile)
# walk-in shower: glass screen, rain head, linear drain
box('shower glass', 22.62, 6.05, 22.63, 6.95, 0.0, 2.1, glass_m)
box('shower glass frame', 22.61, 6.05, 22.64, 6.95, 2.1, 2.12, black_m)
cyl('rain head', 22.1, 6.55, 2.2, 0.01, 0.15, black_m)
box('rain arm', 21.6, 6.54, 22.1, 6.56, 2.25, 2.27, black_m)
box('shower drain', WX0 + 0.05, 6.1, WX0 + 0.12, 6.95, 0.003, 0.004, steel)
box('shower niche', WX0, 6.3, WX0 + 0.02, 6.9, 1.0, 1.3, gap_m)
# wall-hung toilet
box('toilet bowl', WX0 + 0.01, 7.25, WX0 + 0.56, 7.62, 0.3, 0.42, porcelain, bevel=0.06)
box('toilet seat', WX0 + 0.02, 7.24, WX0 + 0.56, 7.63, 0.42, 0.44, porcelain, bevel=0.015)
box('flush plate', WX0 + 0.01, 7.36, WX0 + 0.015, 7.52, 1.0, 1.15, black_m)
# floating oak vanity with stone top, vessel basin, backlit mirror
box('vanity', 23.45, 6.3, WX1 - 0.01, 7.5, 0.45, 0.82, oak, bevel=0.005)
box('vanity top', 23.43, 6.28, WX1 - 0.01, 7.52, 0.82, 0.85, stone_top)
cyl('basin', 23.72, 6.9, 0.85, 0.14, 0.2, porcelain, verts=64)
cyl('basin tap', WX1 - 0.06, 6.9, 0.85, 0.3, 0.012, black_m)
box('basin spout', 23.78, 6.895, WX1 - 0.06, 6.905, 1.12, 1.135, black_m)
box('mirror', WX1 - 0.04, 6.45, WX1 - 0.02, 7.35, 1.1, 1.95, mirror_m, bevel=0.003)
box('mirror LED', WX1 - 0.05, 6.47, WX1 - 0.045, 7.33, 1.08, 1.085, glow_strip)
box('towel rail', WX0 + 0.8, WY1 - 0.06, WX0 + 0.82, WY1 - 0.04, 0.6, 1.5, black_m)
box('towel', WX0 + 0.72, WY1 - 0.1, WX0 + 0.92, WY1 - 0.05, 0.75, 1.35, linen, bevel=0.01)
downlights([(22.1, 6.6), (23.2, 7.2)], 45)

# ---------------- entrance hall (x 21.58..23.9, y 8.13..9.6) ----------------
HX0, HY0, HX1, HY1 = 21.58, 8.13, 23.9, 9.6
fronts('hall wardrobe', HX0, HY0 + 0.02, HX0 + 0.6, HY1, 0.0, 2.55, 'y', panel_m, width=0.48, face='x+')
box('hall wardrobe top', HX0, HY0, HX0 + 0.62, HY1, 2.55, H, ceiling)
box('entrance door', 22.36, HY1 - 0.02, 23.24, HY1 + 0.03, 0.0, 2.15, door_m, bevel=0.004)
box('door handle', 23.1, HY1 - 0.06, 23.12, HY1 - 0.02, 0.95, 1.15, brass)
box('hall mirror', 23.25, HY0, 23.85, HY0 + 0.02, 0.35, 2.0, mirror_m, bevel=0.003)
box('hall bench', 22.3, HY0 + 0.02, 23.1, HY0 + 0.38, 0.0, 0.42, oak, bevel=0.006)
downlights([(22.6, 8.55), (22.6, 9.25)], 45)

# ---------------- balcony: two lounge chairs and a side table ----------------
CUR[0] = C_KIT
for (y, r) in [(3.2, 90), (4.4, 90)]:
    box('lounge seat', 29.0, y - 0.3, 29.65, y + 0.3, 0.2, 0.4, fabric_g, bevel=0.04)
    box('lounge back', 29.0, y - 0.3, 29.15, y + 0.3, 0.4, 0.78, fabric_g, bevel=0.04)
    box('lounge frame', 28.98, y - 0.32, 29.67, y + 0.32, 0.0, 0.2, oak, bevel=0.01)
cyl('balcony table', 29.35, 3.8, 0.0, 0.45, 0.22, oak)
vase(RX1 + 0.55, 8.7, 0.0, 0.55, 0.16, ceramic_d)
branches(RX1 + 0.55, 8.7, 0.5, 9, 1.2)
