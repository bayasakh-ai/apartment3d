# Apartment B (building 1, typical floor) - "Warm Japandi": cream, walnut, terracotta, oak chevron floor.
# python3 unit_B.py <out.png> <width> <samples> [photo|plan|<room id>] [save.blend]
import sys, os
OUT, W, SAMPLES = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
VIEW = sys.argv[4] if len(sys.argv) > 4 else 'photo'
SAVE = sys.argv[5] if len(sys.argv) > 5 else None
PLAN = '/home/claude/apartment3d/tools/trace/raw/plan_1R_typ.json'
UNIT = 'B'
CX, CY = 7.1, 21.7
BOX = (-0.5, 16.9, 15.0, 26.6)
LIGHT = (1.0, 0.92, 0.82)      # soft white, not yellow
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kit.py')).read())

# ---------------------------------------------------------------- palette
floor_oak = planks('oak chevron', (0.45, 0.345, 0.25), (0.59, 0.475, 0.36), 0.12, chevron=True, rough=0.38)
walls = plaster('warm white paint', (0.81, 0.795, 0.765), (0.86, 0.845, 0.815))
cream = mat('off-white lacquer', (0.80, 0.78, 0.74), 0.45)
walnut = wood('walnut', (0.17, 0.10, 0.06), (0.30, 0.19, 0.11), 0.42, 16, 'Z')
walnut_h = wood('walnut horizontal', (0.17, 0.10, 0.06), (0.30, 0.19, 0.11), 0.42, 16, 'X')
quartz = stone('warm quartz', (0.81, 0.79, 0.75), (0.87, 0.85, 0.81), (0.9, 0.88, 0.85), 0.2, 0.96)
splash = zellige('cream zellige', (0.80, 0.78, 0.73), (0.88, 0.86, 0.81))
boucle = fabric('cream boucle', (0.80, 0.775, 0.73), boucle=True)
terracotta = velvet('terracotta velvet', (0.52, 0.22, 0.11))
rust = fabric('rust linen', (0.48, 0.21, 0.11))
travertine = stone('travertine', (0.66, 0.58, 0.46), (0.76, 0.68, 0.56), (0.62, 0.54, 0.43), 0.55, 0.9, 3.0)
linen_curtain = sheer_mat('linen curtain', (0.86, 0.81, 0.72), 0.78)
rattan_m = rattan('rattan', (0.66, 0.50, 0.31))
seat_linen = fabric('oat linen', (0.74, 0.68, 0.58))
duvet_oat = fabric('oat duvet', (0.86, 0.84, 0.80))
throw_rust = fabric('rust throw', (0.5, 0.23, 0.12))
micro = plaster('beige microcement', (0.77, 0.755, 0.72), (0.83, 0.815, 0.78))
trav_tile = tiles('travertine tile', (0.72, 0.70, 0.66), (0.79, 0.77, 0.73), (0.58, 0.55, 0.5), 0.6, 0.3, rough=0.4, veins=False, wall=True)
trav_floor = tiles('travertine floor', (0.65, 0.63, 0.59), (0.72, 0.70, 0.66), (0.55, 0.5, 0.42), 0.6, 0.6, rough=0.45, veins=False)
fluted = glass_thin('fluted glass', (0.93, 0.92, 0.88), 0.22)
clear = glass_thin('shower glass', (0.98, 0.995, 0.988), 0.045)
towel_m = fabric('towel', (0.82, 0.79, 0.74), scale=120)
sage = mat('sage leaves', (0.17, 0.25, 0.15), 0.6)
door_m = mat('door off-white', (0.80, 0.785, 0.755), 0.4)

# ---------------------------------------------------------------- shell
extra = [
    dict(x0=11.97, y0=17.82, x1=12.35, y1=17.95), dict(x0=13.35, y0=17.82, x1=13.82, y1=17.95),   # entrance wall, door 12.35-13.35
    dict(x0=5.505, y0=20.4, x1=5.72, y1=20.66), dict(x0=5.505, y0=21.52, x1=5.72, y1=21.75),       # bedroom 1 door frame onto the corridor
]
build_shell(walls, floor_oak, extra)
trim_slabs([(0.0, BOX[1], BOX[2], 25.77)], floor_oak)
CUR[0] = C_ARCH
# thin skins over joints that showed as black lines, and a back to the entrance door
for r_ in ((6.868, 21.94, 6.885, 25.43), (13.81, 17.96, 13.83, 25.47), (5.5, 19.63, 5.545, 20.42), (2.015, 24.86, 2.025, 25.47), (2.015, 21.94, 2.025, 22.53), (2.015, 20.95, 2.025, 21.08)):
    box('wall skin', r_[0], r_[1], r_[2], r_[3], 0, H - 0.004, walls)
box('behind the entrance door', 12.2, 17.78, 13.83, 17.84, 0, H - 0.004, walls)
box('wall over the door', 12.3, 17.84, 13.4, 17.95, 2.15, H - 0.004, walls)
floor_area('bath 1 floor', 9.54, 17.89, 11.29, 20.22, trav_floor)
floor_area('bath 2 floor', 7.15, 17.89, 8.82, 20.18, trav_floor)

# ================================================================ KITCHEN (west wall of the living room)
CUR[0] = C_KIT
KX = 7.15
KD = 0.62
# tall column: integrated fridge (cabinet fronts) + oven & microwave column
fronts('fridge column', KX, 22.36, KX + KD, 23.0, 0.08, 2.4, 'y', cream, width=0.64, face='x+', carcass=cream)
CUR[0] = C_KIT
box('fridge split', KX + KD, 22.37, KX + KD + 0.004, 22.99, 1.52, 1.525, gap_m)
vbar('fridge pull', 'x+', KX, 22.36, KX + KD, 23.0, 0.1, 0.9, 1.45, walnut_h, 0.03)
vbar('freezer pull', 'x+', KX, 22.36, KX + KD, 23.0, 0.1, 1.6, 2.1, walnut_h, 0.03)
fronts('oven column low', KX, 23.0, KX + KD, 23.62, 0.08, 0.42, 'y', cream, face='x+')
oven(KX, 23.0, KX + KD - 0.02, 23.62, 0.45, 'x+')
oven(KX, 23.0, KX + KD - 0.02, 23.62, 1.07, 'x+', h=0.45, microwave=True)
fronts('oven column top', KX, 23.0, KX + KD, 23.62, 1.54, 2.4, 'y', cream, face='x+')
box('tall plinth', KX, 22.36, KX + KD - 0.04, 23.62, 0, 0.08, walnut_h)
box('tall bulkhead', KX, 22.34, KX + KD, 23.62, 2.4, H, ceiling_m, c=C_CEIL)
# base run with sink, induction hob, integrated dishwasher; quartz top, zellige splashback
box('base plinth', KX, 23.62, KX + 0.56, 25.46, 0, 0.1, walnut_h)
fronts('base run', KX, 23.62, KX + 0.6, 25.46, 0.1, 0.87, 'y', cream, width=0.46, face='x+')
for k in range(4):
    yk = 23.62 + (25.46 - 23.62) * (k + 0.5) / 4
    box('drawer pull', KX + 0.6, yk - 0.12, KX + 0.62, yk + 0.12, 0.78, 0.8, walnut_h)
box('worktop', KX, 23.62, KX + 0.64, 25.46, 0.87, 0.9, quartz)
sink(KX + 0.12, 23.85, KX + 0.5, 24.35, 0.9, 'W', tap_m=brass)
hob(KX + 0.08, 24.6, KX + 0.56, 25.3, 0.9)
box('splashback', KX, 23.62, KX + 0.012, 25.46, 0.9, 1.5, splash)
box('slim hood', KX, 24.55, KX + 0.5, 25.35, 1.5, 1.6, cream)
box('hood light', KX + 0.1, 24.65, KX + 0.4, 25.25, 1.497, 1.5, led_soft)
# fluted-glass wall cabinets in walnut frames, LED underneath
for (a, b_) in ((23.65, 24.5), (25.4 - 0.0, 25.46)):
    pass
fronts('wall cab', KX, 23.64, KX + 0.36, 24.5, 1.5, 2.4, 'y', fluted, width=0.43, face='x+', carcass=walnut_h)
box('wall cab frame', KX, 23.62, KX + 0.37, 24.52, 2.4, 2.43, walnut_h)
box('wall cab frame low', KX, 23.62, KX + 0.37, 24.52, 1.47, 1.5, walnut_h)
box('under-cab LED', KX + 0.3, 23.66, KX + 0.32, 24.48, 1.466, 1.47, led_soft)
CUR[0] = C_DECOR
for z in (1.55, 1.98):
    glass_items(KX + 0.18, 23.75, z, 6, 0.12, 'y')
CUR[0] = C_KIT
box('open shelf', KX, 24.55, KX + 0.28, 25.44, 1.95, 1.985, walnut_h)
CUR[0] = C_DECOR
for k, yy in enumerate((24.7, 24.95, 25.2)):
    vase(KX + 0.14, yy, 1.985, 0.12 + 0.05 * (k % 2), 0.05, [ceramic['white'], ceramic['terracotta'], ceramic['sand']][k])
plant('small', KX + 0.15, 25.32, 1.985, 0, 0.9)
cyl('kettle', KX + 0.3, 23.75, 0.9, 0.2, 0.08, brass)
box('bread board', KX + 0.02, 25.0, KX + 0.04, 25.4, 0.9, 1.3, walnut, bevel=0.004)
book_stack(KX + 0.3, 25.2, 0.9, 2)

# dining: round walnut pedestal table, rattan chairs
CUR[0] = C_FURN
TX_, TY_ = 9.45, 23.55
cyl('dining top', TX_, TY_, 0.72, 0.035, 0.52, walnut_h, verts=96)
cyl('dining pedestal', TX_, TY_, 0.0, 0.72, 0.1, walnut, verts=48)
cyl('dining foot', TX_, TY_, 0.0, 0.04, 0.32, walnut_h, verts=64)
for k in range(4):
    a = math.radians(45 + 90 * k)
    cx_, cy_ = TX_ + 0.67 * math.cos(a), TY_ + 0.67 * math.sin(a)
    dining_chair(cx_, cy_, math.degrees(a) + 180, walnut, seat_linen, rattan_m)
CUR[0] = C_DECOR
lathe('table vase', TX_, TY_, 0.755, [(0, 0), (.05, 0), (.075, .06), (.07, .12), (.03, .17), (.034, .19), (.028, .19), (.024, .17), (0, .16)], ceramic['terracotta'])
leafy(TX_, TY_, 0.93, 0.34, 6, sage, 0.55, 4, 0.05)
for k in range(4):
    a_ = 45 + 90 * k
    setting(TX_ + 0.345 * math.cos(math.radians(a_)), TY_ + 0.345 * math.sin(math.radians(a_)), 0.755, a_, ceramic['white'], ceramic['sand'] if k % 2 else ceramic['terracotta'])
CUR[0] = C_CEIL
cyl('paper pendant', TX_, TY_, 1.62, 0.28, 0.24, sheer_mat('pendant paper', (0.97, 0.93, 0.85), 0.92), verts=64)
box('pendant cord', TX_ - 0.002, TY_ - 0.002, TX_ + 0.002, TY_ + 0.002, 1.9, H, black_m)
CUR[0] = C_LIGHT
bpy.ops.object.light_add(type='POINT', location=(*P(TX_, TY_), 1.76))
l = bpy.context.object; link(l); l.data.energy = 45; l.data.color = WARM; l.data.shadow_soft_size = 0.2
downlights([(8.2, 22.9), (8.2, 23.9), (8.2, 24.9), (7.4, 21.0), (8.9, 21.0), (9.9, 21.6)], 45)

# ================================================================ LIVING (east): walnut fluted TV wall, boucle sofa
CUR[0] = C_KIT
EX = 13.82
slat_wall('walnut fluted wall', EX - 0.05, 21.3, EX, 24.7, walnut, along='y', slat=0.04, gap=0.012, wall_side='+')
box('TV console', EX - 0.48, 21.8, EX - 0.05, 24.2, 0.2, 0.5, walnut_h, bevel=0.004)
box('console LED', EX - 0.44, 21.85, EX - 0.43, 24.15, 0.195, 0.2, led_soft)
box('TV', EX - 0.09, 22.4, EX - 0.06, 23.6, 0.95, 1.63, black_glass, bevel=0.003)
CUR[0] = C_DECOR
# the console: books, a leaning family picture, a plant, a tall vase with branches
zb = book_stack(EX - 0.25, 21.98, 0.5, 3)
candle(EX - 0.25, 21.98, zb, 0.07, 0.028, ceramic['dark'])
photo_frame(EX - 0.2, 22.22, 0.5, 0.2, 0.26, 'steppe_morning', 190, walnut)
plant('small', EX - 0.28, 22.45, 0.5, 0, 0.9)
lathe('tall vase', EX - 0.25, 23.92, 0.5, [(0, 0), (.06, 0), (.1, .1), (.105, .2), (.06, .32), (.035, .36), (.045, .4), (.038, .4), (.028, .36), (0, .33)], ceramic['sand'])
branches(EX - 0.25, 23.92, 0.88, 7, 0.75)
lathe('small vase', EX - 0.33, 23.68, 0.5, [(0, 0), (.045, 0), (.062, .05), (.05, .1), (.022, .13), (.026, .15), (.02, .15), (0, .12)], ceramic['terracotta'])
bowl(EX - 0.3, 22.72, 0.5, 0.07, 0.045, ceramic['dark'])
sofa_ = sofa(10.75, 22.1, 11.63, 24.4, 'x+', boucle, walnut)
for cx_, cy_, w_, m_, ln, tw, sd in ((11.28, 22.5, .47, terracotta, 16, 5, 1), (11.40, 22.72, .42, picture_mat('felt cushion', 'felt_cream', 'Generated'), 24, -7, 2),
                                     (11.28, 23.98, .47, fabric('oat cushion', (0.62, 0.56, 0.47)), 16, -5, 3), (11.41, 23.76, .40, picture_mat('felt cushion rust', 'felt_rust', 'Generated'), 25, 8, 4)):
    cushion_on(cx_, cy_, 0.44, w_, m_, 'x+', ln, sd, twist=tw)
laid_throw('camel throw', [(10.74, 0.34), (10.74, 0.80), (10.97, 0.81), (11.05, 0.86), (11.14, 0.84), (11.15, 0.455), (11.645, 0.455), (11.645, 0.17)], 23.02, 23.52, picture_mat('camel wool', 'throw_camel'), seed=5)
CUR[0] = C_FURN
cyl('coffee table', 12.45, 23.2, 0.3, 0.05, 0.36, travertine, verts=96)
cyl('coffee table foot', 12.45, 23.2, 0.0, 0.3, 0.2, travertine, verts=64)
CUR[0] = C_DECOR
zt = tray(12.32, 23.32, 0.35, 0.15, walnut_h)
cup(12.29, 23.38, zt, ceramic['white'], 20)
candle(12.38, 23.25, zt, 0.075, 0.03, ceramic['terracotta'])
zb = book_stack(12.60, 23.02, 0.35, 2)
open_book(12.63, 23.34, 0.35, 62)
lathe('bud vase', 12.42, 22.98, 0.35, [(0, 0), (.04, 0), (.052, .04), (.045, .08), (.016, .12), (.018, .15), (.013, .15), (0, .1)], ceramic['dark'])
leafy(12.42, 22.98, 0.48, 0.24, 4, sage, 0.6, 9, 0.04)
lounge_chair(12.85, 24.72, -135, terracotta, 0.76)
o_ = cushion_on(12.93, 24.80, 0.42, 0.38, picture_mat('stripe cushion', 'stripe_oat', 'Generated'), 'y-', 22, 6)
o_.rotation_euler.z = math.radians(45 + 180)
slim_lamp(13.58, 25.02, 1.55, brass)
basket(13.42, 24.32, 0.17, 0.3, wicker, [(-.05, .02, .36, .062, fabric('blanket cream', (0.80, 0.75, 0.66)), 1), (.06, -.03, .33, .058, rust, 2)])
toy_blocks(12.95, 22.35, 0.018)
CUR[0] = C_FURN
cyl('side table top', 11.2, 21.84, 0.5, 0.022, 0.2, walnut_h, verts=64); cyl('side table leg', 11.2, 21.84, 0.02, 0.48, 0.018, walnut, verts=24); cyl('side table foot', 11.2, 21.84, 0.0, 0.02, 0.13, walnut_h, verts=48)
table_lamp(11.2, 21.84, 0.522, ceramic['terracotta'])
pattern_rug('living rug', 10.4, 21.62, 13.62, 24.98, 'rug_oat')
CUR[0] = C_DECOR
curtain_rod(9.15, 13.3, 25.36, 'x', brass)
curtain('linen W', 9.15, 9.95, 25.36, linen_curtain, axis='x', z1=H - 0.13)
curtain('linen E', 12.5, 13.3, 25.36, linen_curtain, axis='x', z1=H - 0.13)
painting('living art', 'steppe_dusk', 'N', 10.4, 12.0, 20.46, 1.12, 2.1, frame=walnut_h)
picture_light('N', 10.95, 11.45, 20.46, 2.14)
# a family picture wall between the hall and the television
for nm, fl, a, b, z0_, z1_ in (('gallery 1', 'steppe_morning', 20.02, 20.50, 1.32, 1.96), ('gallery 2', 'rainbow_earth', 20.56, 20.94, 1.52, 2.03), ('gallery 3', 'leaves', 20.56, 20.94, 0.97, 1.47)):
    painting(nm, fl, 'E', a, b, 13.81, z0_, z1_, frame=walnut, mount=0.045)
cove_z = cove_island(10.3, 21.3, 13.4, 24.9)
downlights([(10.7, 21.7), (13.0, 21.7), (10.7, 24.5), (13.0, 24.5), (11.85, 23.1)], 48, zc=cove_z)

# ================================================================ HALL
CUR[0] = C_KIT
fronts('hall wardrobe', 11.47, 18.0, 12.07, 20.2, 0, 2.45, 'y', walnut, width=0.45, face='x+', carcass=walnut_h)
box('hall wardrobe top', 11.47, 18.0, 12.07, 20.2, 2.45, H, ceiling_m, c=C_CEIL)
box('entrance door', 12.36, 17.86, 13.34, 17.91, 0.0, 2.15, walnut, bevel=0.004)
box('door handle', 13.15, 17.91, 13.17, 17.95, 0.95, 1.2, brass)
round_mirror(13.8, 19.0, 1.55, 0.35, 'E')
box('hall bench', 13.4, 18.6, 13.82, 19.6, 0.0, 0.45, walnut_h, bevel=0.006)
plant('small', 13.6, 19.45, 0.45, 0, 0.9)
laid_throw('scarf', [(13.39, 0.13), (13.39, 0.455), (13.78, 0.455)], 18.72, 18.95, picture_mat('scarf', 'throw_camel'), seed=3, slant=0.015)
lathe('key bowl', 13.62, 19.18, 0.45, [(0, 0), (.04, 0), (.085, .035), (.08, .037), (.036, .008), (0, .008)], ceramic['terracotta'])
pattern_rug('hall mat', 12.45, 18.05, 13.25, 18.6, 'rug_grey')
downlights([(12.9, 18.4), (12.9, 19.3), (12.9, 20.3), (11.6, 20.9), (10.2, 20.9)], 45)

# ================================================================ BEDROOM 1 (B5): rust headboard on the north wall
CUR[0] = C_KIT
box('rust headboard', 3.2, 17.89, 5.4, 18.0, 0.0, 1.3, rust, bevel=0.04)
bed(3.5, 18.0, 5.1, 20.05, 'N', walnut_h, duvet_oat, throw_rust, [rust, linen])
for nx in (3.0, 5.35):
    CUR[0] = C_FURN
    box('nightstand', nx - 0.22, 17.92, nx + 0.22, 18.32, 0.0, 0.5, walnut_h, bevel=0.006)
    table_lamp(nx, 18.12, 0.5, ceramic['terracotta'])
fronts('wardrobe B5', 2.04, 21.08, 5.5, 21.68, 0, 2.45, 'x', cream, width=0.5, face='y-', carcass=cream)
box('wardrobe B5 top', 2.04, 21.08, 5.5, 21.68, 2.45, H, ceiling_m, c=C_CEIL)
art('bedroom 1 art', 3.95, 17.89, 4.65, 17.92, 1.5, 2.2, [(0.87, 0.84, 0.78), (0.58, 0.32, 0.21), (0.34, 0.28, 0.22)], frame=walnut_h, seed=4)
rug('bedroom 1 rug', 2.9, 18.6, 5.7, 20.75, (0.72, 0.66, 0.56), (0.8, 0.74, 0.64))
curtain_rod(18.5, 20.85, 2.07, 'y', brass)
curtain('bedroom 1 linen N', 18.5, 19.05, 2.07, linen_curtain, z1=H - 0.13)
curtain('bedroom 1 linen S', 20.3, 20.85, 2.07, linen_curtain, z1=H - 0.13)
art('bedroom 1 art', 6.85, 18.9, 6.88, 19.0, 1.0, 1.0, [(0, 0, 0)] * 3) if False else None
for hx in (2.985, 3.005, 3.975, 3.995, 4.965, 4.985):
    box('wardrobe handle', hx, 21.055, hx + 0.01, 21.08, 0.9, 1.5, brass, c=C_KIT)
downlights([(2.9, 18.9), (2.9, 20.4), (4.3, 20.5), (5.3, 19.3), (6.3, 18.9)], 68)

# ================================================================ BEDROOM 2 (B6): walnut slat wall behind the bed, desk
slat_wall('walnut bed wall', 2.6, 25.43, 6.4, 25.48, walnut, along='x', slat=0.05, gap=0.015, wall_side='+')
CUR[0] = C_KIT
bed(3.7, 23.45, 5.3, 25.43, 'S', walnut_h, duvet_oat, fabric('clay throw', (0.56, 0.38, 0.28)), [fabric('clay pillow', (0.56, 0.38, 0.28)), linen])
for nx in (3.3, 5.7):
    CUR[0] = C_FURN
    cyl('round nightstand', nx, 25.2, 0.0, 0.48, 0.2, walnut_h)
    table_lamp(nx, 25.2, 0.48, ceramic['white'])
CUR[0] = C_FURN
box('desk', 6.3, 22.25, 6.86, 23.55, 0.73, 0.76, walnut_h, bevel=0.004)
box('desk drawer', 6.32, 22.3, 6.86, 22.9, 0.55, 0.73, walnut_h, bevel=0.004)
for yy in (23.5,):
    box('desk leg', 6.32, yy - 0.02, 6.84, yy + 0.02, 0.0, 0.73, walnut_h)
dining_chair(5.95, 22.9, 0, walnut, seat_linen, rattan_m)
CUR[0] = C_DECOR
table_lamp(6.6, 22.45, 0.76, ceramic['sand'])
book_stack(6.6, 23.25, 0.76, 3)
art('bedroom 2 art', 6.85, 22.2, 6.88, 23.6, 1.3, 2.2, [(0.84, 0.78, 0.68), (0.62, 0.36, 0.22), (0.25, 0.2, 0.16)], frame=walnut_h, seed=6) if False else None
fronts('wardrobe B6', 2.04, 21.94, 3.9, 22.52, 0, 2.45, 'x', cream, width=0.46, face='y+', carcass=cream)
box('wardrobe B6 top', 2.04, 21.94, 3.9, 22.52, 2.45, H, ceiling_m, c=C_CEIL)
rug('bedroom 2 rug', 3.0, 22.9, 6.0, 25.0, (0.62, 0.52, 0.42), (0.7, 0.6, 0.5))
for hx in (2.95, 2.97):
    box('wardrobe handle', hx, 22.52, hx + 0.01, 22.545, 0.9, 1.5, brass, c=C_KIT)
art('bedroom 2 print', 4.3, 21.93, 5.3, 21.96, 1.15, 2.05, [(0.87, 0.84, 0.78), (0.40, 0.44, 0.36), (0.58, 0.40, 0.29)], frame=walnut_h, seed=6)
curtain_rod(22.45, 25.0, 2.07, 'y', brass)
curtain('bedroom 2 linen N', 22.55, 23.05, 2.07, linen_curtain, z1=H - 0.13)
curtain('bedroom 2 linen S', 24.45, 25.0, 2.07, linen_curtain, z1=H - 0.13)
downlights([(2.9, 23.2), (2.9, 24.6), (4.7, 22.7), (6.2, 22.6), (6.2, 24.4)], 68)

# ================================================================ BATHROOMS: travertine tiles + microcement, brass, fluted glass, round mirrors
# bath 1 (B2): x 9.54..11.29, y 17.89..20.22, door at the bottom-left
CUR[0] = C_KIT
cladding('bath 1 tiles', 9.54, 17.89, 11.29, 20.22, trav_tile, 0, 1.2, gaps=[('S', 9.65, 10.37)])
cladding('bath 1 paint', 9.54, 17.89, 11.29, 20.22, micro, 1.2, H, gaps=[('S', 9.65, 10.37)])
box('bath 1 shower wall', 9.55, 17.9, 11.28, 17.92, 0, 2.3, trav_tile)
shower_screen(10.2, 18.77, 11.28, 18.79, clear, brass)
rain_shower(10.7, 18.3, 10.7, 17.9, brass)
box('shower shelf', 9.56, 18.1, 9.67, 18.38, 1.05, 1.065, brass)
cyl('shampoo', 9.62, 18.17, 1.065, 0.19, 0.028, mat('shampoo white', (0.84, 0.83, 0.8), 0.3))
cyl('body wash', 9.62, 18.26, 1.065, 0.16, 0.028, mat('body wash clay', (0.5, 0.3, 0.2), 0.3))
toilet(9.55, 19.45, 0, flush_m=brass)
box('vanity 1', 11.0, 18.95, 11.28, 19.95, 0.45, 0.82, walnut, bevel=0.004)
box('vanity 1 top', 10.82, 18.93, 11.28, 19.97, 0.82, 0.85, travertine)
ball('basin 1', 11.0, 19.45, 0.92, 0.2, 0.2, 0.08, porcelain)
basin_tap(11.24, 19.45, 0.85, brass, 'E', 0.17, 0.3)
round_mirror(11.27, 19.45, 1.6, 0.32, 'E')
box('mirror 1 glow', 11.27, 19.1, 11.28, 19.8, 1.95, 1.96, led_soft)
towel_radiator(9.55, 19.76, 9.7, 20.14, 'x+', brass, towel_m)
toiletries(11.02, 19.8, 0.85, 'y')
downlights([(10.2, 19.2), (10.2, 19.95), (10.9, 19.45)], 105)
downlights([(9.95, 18.35)], 90)
interior_door(9.65, 10.37, 20.21, 20.47, 'x', door_m)

# bath 2 (B4, ensuite): x 7.15..8.82, y 17.89..20.18, door from bedroom 1 on the west wall
cladding('bath 2 tiles', 7.15, 17.89, 8.82, 20.18, trav_tile, 0, 1.2, gaps=[('W', 18.51, 19.22)])
cladding('bath 2 paint', 7.15, 17.89, 8.82, 20.18, micro, 1.2, H, gaps=[('W', 18.51, 19.22)])
shower_screen(7.75, 18.69, 8.81, 18.71, clear, brass)
box('shower tile 2', 7.16, 17.9, 8.81, 17.92, 1.2, H - 0.004, trav_tile)
rain_shower(8.3, 18.25, 8.3, 17.9, brass)
toilet(8.81, 19.55, 180, flush_m=brass)
box('vanity 2', 7.2, 19.7, 8.3, 20.17, 0.45, 0.8, walnut, bevel=0.004)
box('vanity 2 top', 7.18, 19.68, 8.32, 20.17, 0.8, 0.83, travertine)
ball('basin 2', 7.75, 19.93, 0.9, 0.19, 0.19, 0.075, porcelain)
basin_tap(7.75, 20.13, 0.83, brass, 'S', 0.16, 0.3)
round_mirror(7.75, 20.16, 1.6, 0.3, 'S')
towel_radiator(8.6, 18.82, 8.81, 19.22, 'x-', brass, towel_m)
toiletries(8.12, 19.98, 0.83)
downlights([(7.6, 19.0), (7.75, 19.75), (8.45, 19.3)], 105)
downlights([(7.55, 18.35)], 90)
interior_door(18.51, 19.22, 6.87, 7.16, 'y', door_m)

# ================================================================ BALCONY (B7): rattan lounge chairs, plants
for yy in (19.6, 23.8):
    lounge_chair(0.9, yy, 0, rattan_m, 0.78)
CUR[0] = C_FURN
cyl('balcony table', 0.9, 21.7, 0.0, 0.45, 0.25, walnut_h)
plant('trailing', 0.7, 18.4, 0.0, 0, 1.2)
plant('tall', 1.2, 25.0, 0.0, 300, 1.3)

# ================================================================ light, cameras, finish
daylight(sun_from=236, sun_elev=25, sun_power=3.0, sky_power=0.6)      # the south window gets the afternoon sun
portals()
PANOS = {'living': (12.35, 21.55), 'kitchen': (9.35, 21.95), 'bedroom1': (4.3, 20.55), 'bedroom2': (4.4, 22.75),
         'bath1': (10.35, 19.5), 'bath2': (7.75, 19.3), 'hall': (12.95, 19.2)}
for rid, (x, y) in PANOS.items():
    pano_camera(rid, x, y)
plan_camera((-0.1, 17.6, 14.25, 26.0))
photo = photo_camera(8.3, 21.4, 12.9, 24.8, 1.25, 17) if VIEW != 'photo2' else photo_camera(13.0, 20.7, 10.6, 24.6, 1.35, 15)
finish(OUT, W, SAMPLES, VIEW, SAVE, photo, exposure=-0.15, warmth=6700)
