# Apartment F (building 1, typical floor, 1 bedroom + 2 bathrooms) - "Hotel Suite".
# python3 unit_F.py <out.png> <width> <samples> [photo|plan|<room id>] [save.blend]
import sys, os
OUT, W, SAMPLES = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
VIEW = sys.argv[4] if len(sys.argv) > 4 else 'photo'
SAVE = sys.argv[5] if len(sys.argv) > 5 else None
PLAN = '/home/claude/apartment3d/tools/trace/raw/plan_1R_typ.json'
UNIT = 'F'
CX, CY = 17.7, 4.9
BOX = (13.6, -0.2, 22.0, 10.1)
LIGHT = (1.0, 0.89, 0.76)
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kit.py')).read())
random.seed(6)

# ---------------------------------------------------------------- palette: navy, dark marble, brass, smoked oak, cream, cognac
walls = plaster('greige paint', (0.70, 0.675, 0.635), (0.75, 0.725, 0.685))
navy = plaster('navy paint', (0.045, 0.075, 0.14), (0.055, 0.088, 0.155))
smoked_floor = planks('smoked oak floor', (0.33, 0.255, 0.19), (0.45, 0.36, 0.275), width=0.12, length=0.6, chevron=True)
walnut = wood('dark walnut', (0.14, 0.08, 0.05), (0.24, 0.15, 0.09), 0.35, 14, 'X')
walnut_v = wood('dark walnut upright', (0.14, 0.08, 0.05), (0.24, 0.15, 0.09), 0.35, 14, 'Z')
navy_lacq = mat('navy lacquer', (0.03, 0.05, 0.1), 0.25)
nero = stone('nero marble', (0.025, 0.025, 0.028), (0.05, 0.05, 0.055), (0.72, 0.7, 0.66), 0.12, 0.965)
nero_tile = tiles('nero marble tile', (0.025, 0.025, 0.028), (0.06, 0.06, 0.065), (0.12, 0.12, 0.12), 0.6, 1.2, 0.0015, 0.12, veins=True, wall=True)
navy_velvet = velvet('navy velvet', (0.02, 0.04, 0.1))
cream_boucle = fabric('cream boucle', (0.82, 0.78, 0.7), boucle=True)
cognac = mat('cognac leather', (0.36, 0.15, 0.05), 0.45)
duvet = fabric('white duvet', (0.88, 0.87, 0.84))
throw = fabric('navy throw', (0.04, 0.06, 0.12))
velvet_curtain = sheer_mat('navy velvet curtain', (0.03, 0.05, 0.1), 0.98)
sheer = sheer_mat('sheer white', (0.95, 0.94, 0.92), 0.45)
clear = glass_thin('shower glass', (0.98, 0.995, 0.988), 0.045)
door_m = mat('interior door', (0.70, 0.675, 0.635), 0.4)
towel_m = fabric('towel', (0.82, 0.79, 0.74), scale=120)
pale_tile = tiles('pale stone tile', (0.60, 0.58, 0.545), (0.68, 0.66, 0.625), (0.48, 0.465, 0.44), 0.6, 0.6, rough=0.3, veins=False)
pale_wall = tiles('pale stone wall', (0.70, 0.68, 0.645), (0.77, 0.75, 0.715), (0.56, 0.54, 0.51), 0.6, 0.6, rough=0.28, veins=False, wall=True)
micro = plaster('warm microcement', (0.74, 0.715, 0.675), (0.80, 0.775, 0.735))

# ---------------------------------------------------------------- shell
extra = [
    dict(x0=15.67, y0=5.54, x1=15.8, y1=5.71),      # headboard wall extended to the bed's width
    dict(x0=16.21, y0=7.66, x1=16.62, y1=7.8),      # close the gap between bedroom and bathroom 1
    dict(x0=16.13, y0=7.8, x1=16.23, y1=9.17),      # wall between the two bathrooms
]
# The plan has three small blocks on the balcony right behind the bedroom window. At full height they wall it up,
# so they are built as knee-high boxes here (to be confirmed with the developer).
plan['walls'] = [w_ for w_ in plan['walls'] if not (w_['y0'] < 0.3 and w_['y1'] < 0.36 and w_['x0'] > 14.1 and w_['x1'] < 17.0 and w_['y0'] > 0.25)]     # the outline of the balcony's own window
low_blocks = []
for w_ in list(plan['walls']) + list(plan.get('solids', [])):
    if 14.13 < w_['x1'] < 15.1 and 1.35 < w_['y0'] < 1.6 and w_['y1'] < 1.85:
        low_blocks.append(dict(w_)); w_['x1'] = min(w_['x1'], 14.13) if w_['x0'] < 14.0 else w_['x0'] + 0.0
plan['walls'] = [w_ for w_ in plan['walls'] if w_['x1'] - w_['x0'] > 0.001]
plan['solids'] = [w_ for w_ in plan.get('solids', []) if w_['x1'] - w_['x0'] > 0.001]
build_shell(walls, smoked_floor, extra)
for w_ in low_blocks:
    box('low balcony block', max(w_['x0'], 14.13), w_['y0'], w_['x1'], w_['y1'], 0, 0.4, walls, c=C_ARCH)
# the way out to the balcony: a glazed door, slid open, in the same frame as the window
CUR[0] = C_ARCH
box('balcony door sill', 15.43, 1.81, 16.32, 2.02, 0, 0.03, frame_m)
box('balcony door head', 15.43, 1.81, 16.32, 2.02, 2.55, H, walls)
for (a_, b_, y_) in ((15.43, 15.9, 1.9), (15.87, 16.32, 1.95)):
    for xx in (a_, b_ - 0.05):
        box('balcony door frame', xx, y_ - 0.025, xx + 0.05, y_ + 0.025, 0.03, 2.55, frame_m)
    box('balcony door rail', a_, y_ - 0.025, b_, y_ + 0.025, 2.49, 2.55, frame_m); box('balcony door rail', a_, y_ - 0.025, b_, y_ + 0.025, 0.03, 0.09, frame_m)
    box('balcony door glass', a_ + 0.05, y_ - 0.004, b_ - 0.05, y_ + 0.004, 0.09, 2.49, glass_m)
box('balcony door handle', 15.83, 1.86, 15.845, 1.875, 0.95, 1.25, brass)
trim_slabs([(BOX[0], 2.0, BOX[2], BOX[3]), (13.95, 0.0, 17.0, 2.0)], smoked_floor)
box('behind the entrance door', 20.1, 9.8, 21.4, 9.86, 0, H - 0.004, walls, c=C_ARCH)
box('wall over the door', 20.15, 9.62, 21.3, 9.8, 2.15, H - 0.004, walls, c=C_ARCH)
floor_area('bath 2 floor', 14.06, 7.83, 16.13, 9.61, pale_tile)
floor_area('bath 1 floor', 16.23, 7.83, 19.26, 9.61, pale_tile)


def brass_frame(name, wall, a0, a1, w_at, z0, z1, t=0.012):
    """Thin brass moulding rectangle on a wall (hotel wall panelling)."""
    CUR[0] = C_KIT
    s = {'W': 1, 'E': -1, 'N': 1, 'S': -1}[wall]
    d0, d1 = sorted((w_at, w_at + s * 0.012))
    if wall in ('W', 'E'):
        for (b0, b1, c0, c1) in ((a0, a1, z0, z0 + t), (a0, a1, z1 - t, z1), (a0, a0 + t, z0, z1), (a1 - t, a1, z0, z1)):
            box(name, d0, b0, d1, b1, c0, c1, brass)
    else:
        for (b0, b1, c0, c1) in ((a0, a1, z0, z0 + t), (a0, a1, z1 - t, z1), (a0, a0 + t, z0, z1), (a1 - t, a1, z0, z1)):
            box(name, b0, d0, b1, d1, c0, c1, brass)


def sconce(x, y, z, wall):
    CUR[0] = C_DECOR
    off = {'W': (0.08, 0), 'E': (-0.08, 0), 'N': (0, 0.08), 'S': (0, -0.08)}[wall]
    tube('sconce arm', [(x, y, z), (x + off[0], y + off[1], z)], 0.008, brass)
    cyl('sconce shade', x + off[0], y + off[1], z - 0.06, 0.14, 0.055, sheer_mat('sconce shade', (0.96, 0.9, 0.8), 0.85))
    CUR[0] = C_LIGHT
    bpy.ops.object.light_add(type='POINT', location=(*P(x + off[0], y + off[1]), z))
    l = bpy.context.object; link(l); l.data.energy = 10; l.data.color = WARM; l.data.shadow_soft_size = 0.04


# ================================================================ LIVING: navy TV wall with brass mouldings, cream sofa, marble table
CUR[0] = C_KIT
TVX = 16.9
box('navy wall', TVX, 2.09, TVX + 0.012, 6.67, 0.0, H, navy)
for (a0, a1) in ((2.3, 3.05), (3.2, 4.6), (4.75, 5.5)):
    brass_frame('wall moulding', 'W', a0, a1, TVX + 0.012, 0.95, 2.55)
box('media console', TVX + 0.01, 2.6, TVX + 0.46, 5.2, 0.16, 0.56, walnut, bevel=0.005)
fronts('console doors', TVX + 0.01, 2.62, TVX + 0.46, 5.18, 0.19, 0.53, 'y', walnut, width=0.64, face='x+', carcass=walnut)
box('console top', TVX + 0.01, 2.58, TVX + 0.48, 5.22, 0.56, 0.59, nero, bevel=0.003)
box('console LED', TVX + 0.03, 2.65, TVX + 0.04, 5.15, 0.155, 0.16, led_soft)
box('TV', TVX + 0.015, 3.3, TVX + 0.05, 4.5, 1.05, 1.73, black_glass, bevel=0.003)
CUR[0] = C_DECOR
book_stack(TVX + 0.25, 2.9, 0.59, 3)
vase(TVX + 0.25, 4.95, 0.59, 0.34, 0.08, ceramic['white'])
branches(TVX + 0.25, 4.95, 0.9, 7, 0.75)
sconce(TVX + 0.012, 2.68, 1.85, 'W')
sconce(TVX + 0.012, 5.12, 1.85, 'W')
for o in sofa(18.95, 2.45, 19.9, 4.8, 'x-', cream_boucle, brass):
    pass
cushion(19.42, 2.78, 0.45, 0.42, navy_velvet, 180)
cushion(19.42, 4.47, 0.45, 0.42, cognac, 180)
CUR[0] = C_FURN
cyl('coffee table', 18.12, 3.6, 0.34, 0.04, 0.34, nero, verts=64)
cyl('coffee table base', 18.1, 3.6, 0.0, 0.34, 0.2, brass, verts=48)
CUR[0] = C_DECOR
book_stack(18.0, 3.5, 0.38, 3)
cyl('candle tray', 18.3, 3.75, 0.38, 0.01, 0.12, brass)
for k in range(3):
    cyl('candle', 18.25 + 0.05 * k, 3.75, 0.39, 0.06 + 0.03 * k, 0.025, mat('candle', (0.92, 0.9, 0.85), 0.6))
rug('living rug', 17.45, 2.35, 19.5, 4.95, (0.50, 0.49, 0.47), (0.59, 0.58, 0.555))
curtain_rod(16.95, 19.35, 2.17, 'x', brass)
curtain('curtain W', 16.95, 17.45, 2.17, velvet_curtain, axis='x', z1=H - 0.13)
curtain('sheer', 17.45, 17.75, 2.2, sheer, axis='x', z1=H - 0.13, folds_per_m=14)
curtain('sheer E', 18.5, 18.75, 2.2, sheer, axis='x', z1=H - 0.13, folds_per_m=14)
curtain('curtain E', 18.75, 19.35, 2.17, velvet_curtain, axis='x', z1=H - 0.13)
# bar cart and art on the south wall
CUR[0] = C_FURN
for z in (0.2, 0.62):
    box('bar cart shelf', 17.0, 7.2, 17.75, 7.62, z, z + 0.015, glass_thin('cart glass', (0.9, 0.92, 0.9), 0.15))
for (lx, ly) in ((17.0, 7.2), (17.75, 7.2), (17.0, 7.62), (17.75, 7.62)):
    box('bar cart post', lx - 0.01, ly - 0.01, lx + 0.01, ly + 0.01, 0.0, 0.85, brass)
CUR[0] = C_DECOR
bottles(17.15, 7.4, 0.635, 3, 0.15)
glass_items(17.15, 7.32, 0.215, 4, 0.13)
painting('living art', 'strokes_navy', 'S', 16.95, 17.8, 7.66, 1.15, 1.8, frame=brass, mount=0.06)
picture_light('S', 17.15, 17.6, 7.66, 1.95)
downlights([(17.8, 2.9), (17.8, 3.9), (17.8, 4.9), (19.2, 2.9), (19.2, 4.1), (18.4, 6.9), (17.4, 6.3)], 62)

# ================================================================ KITCHEN (east wall): navy fronts, nero marble, brass
CUR[0] = C_KIT
EX = 21.34
box('tall plinth', EX - 0.6, 3.6, EX, 4.85, 0, 0.08, black_m)
fronts('fridge column', EX - 0.62, 3.6, EX, 4.2, 0.08, 2.4, 'y', navy_lacq, width=0.6, face='x-', carcass=navy_lacq)
box('fridge split', EX - 0.625, 3.6, EX - 0.62, 4.2, 0.85, 0.855, gap_m)
fronts('oven column', EX - 0.62, 4.22, EX, 4.85, 0.08, 0.6, 'y', navy_lacq, width=0.63, face='x-', carcass=navy_lacq)
box('oven column body', EX - 0.6, 4.22, EX, 4.85, 0.6, 1.88, navy_lacq)
oven(EX - 0.64, 4.25, EX, 4.82, 0.62, 'x-')
oven(EX - 0.64, 4.25, EX, 4.82, 1.24, 'x-', h=0.45, microwave=True)
fronts('oven column top', EX - 0.62, 4.22, EX, 4.85, 1.88, 2.4, 'y', navy_lacq, width=0.63, face='x-', carcass=navy_lacq)
for yy, z0, z1 in ((4.15, 1.0, 1.8), (4.15, 0.3, 0.75)):
    box('brass handle', EX - 0.66, yy - 0.005, EX - 0.63, yy + 0.005, z0, z1, brass)
box('tall top', EX - 0.62, 3.6, EX, 4.85, 2.4, H, ceiling_m, c=C_CEIL)
box('base plinth', EX - 0.56, 4.85, EX, 6.95, 0, 0.1, black_m)
fronts('base', EX - 0.6, 4.85, EX, 6.95, 0.1, 0.87, 'y', navy_lacq, width=0.53, face='x-')
dishwasher_front(EX - 0.6, 6.35, EX, 6.93, 'x-', navy_lacq)
for yy in (5.1, 5.65, 6.15):
    box('brass knob', EX - 0.63, yy - 0.06, EX - 0.6, yy + 0.06, 0.8, 0.815, brass)
box('worktop', EX - 0.64, 4.85, EX, 6.95, 0.87, 0.91, nero, bevel=0.003)
box('marble backsplash', EX - 0.045, 4.85, EX, 6.95, 0.91, 2.4, nero)
box('marble ledge', EX - 0.15, 4.85, EX - 0.015, 6.95, 1.5, 1.52, nero)
box('ledge LED', EX - 0.15, 4.88, EX - 0.13, 6.92, 1.494, 1.5, led_soft)
hob(EX - 0.55, 5.05, EX - 0.1, 5.7, 0.91)
sink(EX - 0.52, 6.0, EX - 0.12, 6.35 + 0.0, 0.91, 'E', tap_m=brass)
box('slim hood', EX - 0.5, 5.05, EX - 0.15, 5.7, 2.05, 2.4, navy_lacq, bevel=0.004)
box('hood LED', EX - 0.4, 5.15, EX - 0.25, 5.6, 2.048, 2.05, led)
box('hood top', EX - 0.5, 5.05, EX - 0.15, 5.7, 2.4, H, ceiling_m, c=C_CEIL)
CUR[0] = C_DECOR
bottles(EX - 0.08, 5.9, 1.52, 2, 0.12, 'y')
vase(EX - 0.08, 6.6, 1.52, 0.16, 0.05, ceramic['white'])
box('cutting board', EX - 0.04, 6.35, EX - 0.02, 6.8, 0.91, 1.3, walnut, bevel=0.004)
cyl('fruit bowl', EX - 0.3, 4.98, 0.91, 0.06, 0.13, brass)
downlights([(20.4, 3.2), (20.4, 4.3), (20.4, 5.6), (20.4, 6.9)], 60)

# ================================================================ DINING: round marble pedestal table, navy velvet chairs, brass ring chandelier
CUR[0] = C_FURN
DTX, DTY = 19.5, 6.0
cyl('dining top', DTX, DTY, 0.72, 0.035, 0.5, nero, verts=96)
cyl('dining pedestal', DTX, DTY, 0.03, 0.69, 0.12, brass)
cyl('dining foot', DTX, DTY, 0.0, 0.03, 0.3, brass)
for (x, y, r) in ((DTX, DTY - 0.68, 90), (DTX, DTY + 0.68, -90), (DTX - 0.68, DTY, 0), (DTX + 0.66, DTY, 180)):
    dining_chair(x, y, r, walnut, cream_boucle, cream_boucle)
CUR[0] = C_DECOR
vase(DTX, DTY, 0.755, 0.2, 0.07, ceramic['white'])
branches(DTX, DTY, 0.93, 5, 0.4)
CUR[0] = C_CEIL
bpy.ops.mesh.primitive_torus_add(major_radius=0.42, minor_radius=0.018, location=(*P(DTX, DTY), 1.75))
o = bpy.context.object; o.name = 'ring chandelier'; o.data.materials.append(brass); bpy.ops.object.shade_smooth(); link(o, C_CEIL)
bpy.ops.mesh.primitive_torus_add(major_radius=0.42, minor_radius=0.008, location=(*P(DTX, DTY), 1.732))
o = bpy.context.object; o.name = 'ring LED'; o.data.materials.append(emit('ring LED', WARM, 40)); link(o, C_CEIL)
for k in range(3):
    a = 2 * math.pi * k / 3
    tube('chandelier wire', [(DTX + 0.42 * math.cos(a), DTY + 0.42 * math.sin(a), 1.75), (DTX, DTY, H)], 0.002, brass)
CUR[0] = C_LIGHT
bpy.ops.object.light_add(type='POINT', location=(*P(DTX, DTY), 1.7))
l = bpy.context.object; link(l); l.data.energy = 60; l.data.color = WARM; l.data.shadow_soft_size = 0.4

# ================================================================ BEDROOM: navy velvet headboard wall, art with picture light
CUR[0] = C_KIT
box('navy headboard wall', 14.06, 5.53, 15.8, 5.54, 0.0, H, navy)
fluted_panel('velvet headboard', 14.08, 5.4, 15.78, 5.53, navy_velvet, along='x', flute=0.11, z0=0.0, z1=1.4)
box('headboard brass cap', 14.07, 5.39, 15.79, 5.54, 1.4, 1.42, brass)
bed(14.12, 3.4, 15.56, 5.4, 'S', walnut, duvet, fabric('cognac throw', (0.42, 0.21, 0.10)), [navy_velvet, linen])
painting('bed art', 'nightsea', 'S', 14.4, 15.55, 5.53, 1.58, 2.36, frame=brass)
picture_light('S', 14.65, 15.3, 5.53, 2.5)
sconce(14.2, 5.39, 1.55, 'S')
sconce(15.7, 5.39, 1.55, 'S')
CUR[0] = C_FURN
box('floating nightstand', 15.63, 5.05, 15.92, 5.39, 0.4, 0.52, walnut, bevel=0.005)
CUR[0] = C_DECOR
book_stack(15.77, 5.22, 0.52, 2)
rug('bedroom rug', 14.1, 2.75, 16.1, 4.9, (0.6, 0.57, 0.52), (0.66, 0.63, 0.58))
curtain_rod(14.1, 16.6, 2.17, 'x', brass)
curtain('bedroom curtain W', 14.1, 14.35, 2.17, velvet_curtain, axis='x', z1=H - 0.13)
curtain('bedroom curtain E', 16.33, 16.6, 2.17, velvet_curtain, axis='x', z1=H - 0.13)
downlights([(14.8, 2.8), (16.1, 2.8), (16.2, 3.9), (16.2, 5.1), (14.9, 4.2)], 72)
# dressing area: open walnut wardrobe with lit rails, full-length mirror
CUR[0] = C_KIT
box('wardrobe back', 14.06, 5.75, 14.08, 7.62, 0.0, 2.4, walnut)
for yy in (5.75, 6.68, 7.6):
    box('wardrobe side', 14.06, yy, 14.66, yy + 0.02, 0.0, 2.4, walnut)
box('wardrobe top', 14.06, 5.75, 14.66, 7.62, 2.38, H, ceiling_m, c=C_CEIL)
box('wardrobe shelf', 14.06, 5.75, 14.66, 7.62, 1.95, 1.97, walnut)
box('wardrobe drawers', 14.08, 5.77, 14.64, 7.6, 0.0, 0.42, walnut)
box('wardrobe LED', 14.5, 5.78, 14.52, 7.59, 1.945, 1.95, led)
tube('hanging rail', [(14.36, 5.77, 1.8), (14.36, 7.6, 1.8)], 0.01, brass)
CUR[0] = C_DECOR
cloth = [fabric(f'clothes {i}', c) for i, c in enumerate(((0.12, 0.12, 0.13), (0.75, 0.73, 0.7), (0.35, 0.25, 0.18), (0.08, 0.1, 0.18), (0.6, 0.55, 0.48)))]
yy = 5.85
while yy < 7.5:
    w_ = random.uniform(0.04, 0.07)
    box('garment', 14.18, yy, 14.56, yy + w_, random.uniform(0.75, 1.15), 1.78, random.choice(cloth), bevel=0.01)
    yy += w_ + 0.025
for k in range(5):
    box('folded', 14.15, 5.85 + k * 0.33, 14.55, 6.1 + k * 0.33, 1.97, 2.05, random.choice(cloth), bevel=0.008)
box('dressing mirror', 16.6, 5.85, 16.62, 6.55, 0.1, 2.1, mirror_m)
brass_frame('mirror frame', 'E', 5.83, 6.57, 16.62, 0.08, 2.12)
CUR[0] = C_FURN
cyl('dressing pouf', 16.35, 7.35, 0.0, 0.4, 0.17, navy_velvet)
downlights([(15.5, 6.1), (15.5, 7.1)], 62)

# ================================================================ ENSUITE (bath 2): nero marble walk-in shower with two rain heads, backlit mirror
CUR[0] = C_KIT
cladding('ensuite walls', 14.06, 7.83, 16.13, 9.61, micro, gaps=[('N', 14.91, 15.67)])
box('shower tile W', 14.07, 7.84, 14.082, 9.6, 0.0, 2.4, pale_wall)
box('shower tile S', 14.07, 9.588, 14.9, 9.6, 0.0, 2.4, pale_wall)
box('shower tile N', 14.07, 7.84, 14.9, 7.852, 0.0, 2.4, pale_wall)
shower_screen(14.89, 8.45, 14.91, 9.6, clear, brass, 2.05)
rain_shower(14.48, 9.1, 14.08, 9.1, brass)
box('shower shelf', 14.082, 8.5, 14.19, 8.78, 1.05, 1.065, brass)
cyl('shampoo', 14.14, 8.57, 1.065, 0.19, 0.028, mat('shampoo white', (0.84, 0.83, 0.8), 0.3))
cyl('body wash', 14.14, 8.67, 1.065, 0.16, 0.028, mat('body wash cognac', (0.4, 0.2, 0.1), 0.3))
box('vanity', 15.0, 9.12, 16.1, 9.6, 0.45, 0.82, walnut, bevel=0.004)
box('vanity top', 14.98, 9.1, 16.12, 9.6, 0.82, 0.86, nero, bevel=0.003)
cyl('vessel basin', 15.55, 9.33, 0.86, 0.12, 0.2, porcelain, verts=64)
cyl('basin inside', 15.55, 9.33, 0.9, 0.081, 0.18, mat('basin inside', (0.75, 0.75, 0.73), 0.2), verts=64)
basin_tap(15.55, 9.57, 0.86, brass, 'S', 0.16, 0.3)
box('mirror', 15.1, 9.575, 16.0, 9.59, 1.0, 2.0, mirror_m)
box('mirror backlight', 15.08, 9.59, 16.02, 9.6, 0.98, 2.02, emit('mirror halo', WARM, 25))
toilet(16.13, 8.4, 180, flush_m=brass)
towel_rail(15.2, 7.86, 7.88, 1.0, brass, along='x') if False else None
CUR[0] = C_DECOR
towel_radiator(15.9, 8.68, 16.12, 9.02, 'x-', brass, towel_m)
toiletries(15.18, 9.35, 0.86)
downlights([(15.4, 8.3), (15.4, 9.0), (15.9, 8.6)], 105)
downlights([(14.5, 8.6)], 90)
interior_door(14.91, 15.67, 7.65, 7.862, 'x', door_m)

# ================================================================ BATHROOM 1 (from the living room): marble-clad tub, double vanity
CUR[0] = C_KIT
cladding('bath 1 walls', 16.23, 7.83, 19.26, 9.61, micro, gaps=[('N', 17.82, 18.54)])
box('tub wall marble', 16.9, 9.588, 18.65, 9.6, 0.0, 2.4, nero)
CUR[0] = C_APPL
box('bathtub', 16.92, 8.86, 18.65, 9.59, 0.0, 0.56, porcelain, bevel=0.02)
box('tub inside', 17.0, 8.94, 18.57, 9.51, 0.4, 0.561, porcelain)
tube('tub spout', [(17.75, 9.59, 0.8), (17.75, 9.45, 0.8), (17.75, 9.45, 0.74)], 0.012, brass)
shower_screen(17.6, 8.86, 18.65, 8.88, clear, brass, 2.05, handle=False)
rain_shower(18.15, 9.25, 18.15, 9.6, brass)
CUR[0] = C_KIT
box('vanity 1', 18.75, 7.9, 19.26, 9.0, 0.45, 0.82, walnut, bevel=0.004)
box('vanity 1 top', 18.73, 7.88, 19.26, 9.02, 0.82, 0.86, nero, bevel=0.003)
for yy in (8.2, 8.7):
    cyl('vessel basin', 19.0, yy, 0.86, 0.12, 0.18, porcelain, verts=64)
    cyl('basin inside', 19.0, yy, 0.9, 0.081, 0.16, mat('basin inside', (0.75, 0.75, 0.73), 0.2), verts=64)
    basin_tap(19.23, yy, 0.86, brass, 'E', 0.16, 0.3)
box('mirror 1', 19.245, 7.95, 19.26, 8.95, 1.0, 2.0, mirror_m)
box('mirror 1 backlight', 19.255, 7.93, 19.26, 8.97, 0.98, 2.02, emit('mirror halo', WARM, 25))
toilet(16.23, 8.3, 0, flush_m=brass)
towel_radiator(16.24, 8.72, 16.4, 9.15, 'x+', brass, towel_m)
CUR[0] = C_DECOR
toiletries(19.02, 8.46, 0.86, 'y')
downlights([(17.0, 8.3), (17.9, 8.35), (18.75, 8.45)], 105)
downlights([(17.3, 9.2)], 90)
interior_door(17.82, 18.54, 7.65, 7.862, 'x', door_m)

# ================================================================ HALL: navy wardrobe, console with art
CUR[0] = C_KIT
fronts('hall wardrobe', 19.43, 7.9, 20.03, 9.55, 0, 2.4, 'y', navy_lacq, width=0.55, face='x+', carcass=navy_lacq)
for yy in (8.4, 8.98):
    box('wardrobe handle', 20.03, yy, 20.06, yy + 0.01, 0.85, 1.4, brass)
box('hall wardrobe top', 19.43, 7.9, 20.03, 9.55, 2.4, H, ceiling_m, c=C_CEIL)
box('entrance door', 20.22, 9.66, 21.14, 9.7, 0.0, 2.15, walnut_v, bevel=0.004)
box('door handle', 20.32, 9.62, 20.45, 9.66, 1.0, 1.02, brass)
CUR[0] = C_FURN
box('hall console', 20.95, 8.0, 21.34, 9.2, 0.78, 0.82, nero, bevel=0.003)
for yy in (8.05, 9.15):
    box('console leg', 20.97, yy - 0.01, 21.3, yy + 0.01, 0.0, 0.78, brass)
painting('hall art', 'goldline', 'E', 8.2, 9.0, 21.34, 1.1, 2.17, frame=brass, mount=0.06)
picture_light('E', 8.35, 8.85, 21.34, 2.3)
CUR[0] = C_DECOR
vase(21.12, 8.3, 0.82, 0.25, 0.07, ceramic['white'])
cyl('key tray', 21.12, 8.85, 0.82, 0.01, 0.1, brass)
rug('hall rug', 20.15, 7.95, 20.85, 9.45, (0.50, 0.49, 0.47), (0.59, 0.58, 0.555))
downlights([(20.5, 8.1), (20.5, 9.1), (19.9, 7.2)], 60)

# ================================================================ BALCONY
CUR[0] = C_FURN
cyl('balcony table', 15.6, 1.05, 0.0, 0.45, 0.25, brass)
for xx, r in ((14.95, 0), (16.25, 180)):
    lounge_chair(xx, 1.05, r, cream_boucle, 0.7)
downlights([(15.0, 1.0), (16.0, 1.0)], 70)

# ================================================================ light, cameras, finish
daylight(sun_from=236, sun_elev=25, sun_power=3.0, sky_power=0.7)
portals()
PANOS = {'living': (18.35, 4.7), 'kitchen': (20.2, 5.15), 'bedroom': (16.15, 3.55), 'bath2': (15.25, 8.2), 'bath1': (18.2, 8.35), 'hall': (20.45, 8.75)}
for rid, (x, y) in PANOS.items():
    pano_camera(rid, x, y)
plan_camera((13.75, 0.15, 21.7, 9.9))
photo = photo_camera(20.4, 6.9, 17.3, 3.2, 1.25, 17)
finish(OUT, W, SAMPLES, VIEW, SAVE, photo, exposure=0.25, warmth=6700)
