# Apartment A (building 1, typical floor) - "Graphite & Oak".
# python3 unit_A.py <out.png> <width> <samples> [photo|plan|<room id>] [save.blend]
import sys, os
OUT, W, SAMPLES = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
VIEW = sys.argv[4] if len(sys.argv) > 4 else 'photo'
SAVE = sys.argv[5] if len(sys.argv) > 5 else None
PLAN = '/home/claude/apartment3d/src/data/real/plan_1R_typ.json'
UNIT = 'A'
CX, CY = 7.1, 13.6
BOX = (-0.5, 8.8, 16.2, 18.4)
LIGHT = (1.0, 0.90, 0.78)      # soft white, not yellow
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kit.py')).read())

# ---------------------------------------------------------------- palette
floor_tile = tiles('grey stone tile', (0.58, 0.58, 0.57), (0.68, 0.68, 0.67), (0.42, 0.42, 0.41), rough=0.08, veins=False)
walls = plaster('wall paint', (0.80, 0.80, 0.785), (0.85, 0.85, 0.835))
cab = mat('cabinet light grey', (0.66, 0.66, 0.65), 0.38)
cab_dark = mat('cabinet frame black', (0.03, 0.03, 0.03), 0.4, 0.3)
grey_marble = stone('grey marble', (0.48, 0.48, 0.48), (0.62, 0.62, 0.61), (0.82, 0.82, 0.8), 0.12, 0.9)
white_marble = stone('white marble', (0.82, 0.82, 0.81), (0.9, 0.9, 0.89), (0.55, 0.55, 0.55), 0.1, 0.93)
shelf_back = emit('shelf backlight', (1.0, 0.72, 0.6), 1.2)
oak = wood('oak', (0.42, 0.29, 0.18), (0.56, 0.41, 0.27), 0.45, 14, 'X')
oak_slat = wood('oak slat', (0.42, 0.29, 0.18), (0.56, 0.41, 0.27), 0.5, 10, 'Z')
white_unit = mat('white matte', (0.82, 0.82, 0.81), 0.45)
green_velvet = velvet('green velvet', (0.07, 0.15, 0.10))
mustard = velvet('mustard velvet', (0.55, 0.38, 0.08))
knit = fabric('knit throw', (0.75, 0.72, 0.66))
curtain_grey = sheer_mat('grey curtain', (0.31, 0.29, 0.265), 0.97)
sheer = sheer_mat('sheer white', (0.95, 0.94, 0.92), 0.5)
oak_floor = planks('oak floor', (0.40, 0.28, 0.18), (0.54, 0.40, 0.27))
sage = velvet('sage velvet', (0.25, 0.33, 0.23))
boucle_orange = fabric('orange boucle', (0.72, 0.33, 0.14), boucle=True)
duvet_white = fabric('duvet white', (0.88, 0.87, 0.84))
duvet_grey = fabric('duvet grey', (0.55, 0.55, 0.54))
rattan_m = rattan('cane')
seat_fab = fabric('seat fabric', (0.78, 0.74, 0.66))
bath_wall = plaster('bathroom paint', (0.76, 0.755, 0.74), (0.82, 0.815, 0.80))
bath_tile = tiles('shower wall tile', (0.60, 0.62, 0.61), (0.68, 0.70, 0.69), (0.46, 0.47, 0.46), 0.6, 0.3, rough=0.25, veins=False, wall=True)
towel_m = fabric('towel', (0.80, 0.78, 0.73), scale=120)
rad_m = mat('radiator black', (0.03, 0.03, 0.03), 0.35, 0.2)
door_m = mat('door white', (0.80, 0.80, 0.785), 0.4)
bath_floor = tiles('light stone tile', (0.68, 0.67, 0.65), (0.76, 0.75, 0.73), (0.5, 0.49, 0.47), 0.6, 0.6, rough=0.45, veins=False)
light_stone = stone('vanity stone', (0.74, 0.73, 0.70), (0.80, 0.79, 0.76), (0.82, 0.8, 0.78), 0.4, 0.95)
clear = glass_thin('shower glass', (0.93, 0.975, 0.96), 0.045)

# ---------------------------------------------------------------- shell
extra = [
    dict(x0=7.15, y0=15.77, x1=7.6, y1=15.87), dict(x0=8.5, y0=15.77, x1=9.2, y1=15.87),     # main bathroom front, door 7.6-8.5
    dict(x0=4.96, y0=15.09, x1=5.13, y1=16.1),                                                # ensuite wall, door 16.1-16.93
]
build_shell(walls, floor_tile, extra)
for o in [o for o in bpy.data.objects if o.name in ('floor', 'ceiling')]:       # no slab sticking out below bedroom 1's window
    bpy.data.objects.remove(o)
for (xa, ya, xb, yb) in ((BOX[0], BOX[1], BOX[2], 13.35), (1.72, 13.35, BOX[2], BOX[3])):
    box('floor', xa, ya, xb, yb, -0.2, 0, floor_tile)
    box('ceiling', xa, ya, xb, yb, H, H + 0.25, ceiling_m, c=C_CEIL)
for (ya, yb) in ((13.6, 14.35), (16.57, 17.74)):
    box('wall by the window', 1.72, ya, 2.021, yb, 0, H - 0.006, walls)  # closes a drawing gap that showed as a dark line
floor_area('bedroom 2 floor', 2.02, 9.85, 6.88, 13.38, oak_floor)
floor_area('bedroom 1 floor', 2.02, 13.61, 4.96, 17.72, oak_floor)
floor_area('bath 1 floor', 7.15, 15.87, 9.92, 17.65, bath_floor)
floor_area('bath 2 floor', 5.13, 15.26, 6.88, 17.72, bath_floor)

# ================================================================ KITCHEN (east)
CUR[0] = C_KIT
TX = 13.07                      # face of the structural block
TD = 0.62                       # tall unit depth
# tall wall: fridge | ovens | pantry, black frame, light grey fronts above the fridge
box('tall back', TX - TD + 0.05, 11.27, TX, 13.84, 0, 2.5, cab_dark)
box('tall trim N', TX - TD - 0.02, 11.27, TX, 11.32, 0, 2.5, cab_dark)
box('tall trim S', TX - TD - 0.02, 13.81, TX, 13.84, 0, 2.5, cab_dark)
box('tall trim top', TX - TD - 0.02, 11.27, TX, 13.84, 2.46, 2.5, cab_dark)
box('tall trim mid', TX - TD - 0.02, 12.245, TX, 12.265, 0, 2.46, cab_dark)
box('tall trim mid 2', TX - TD - 0.02, 12.875, TX, 12.895, 0, 2.46, cab_dark)
fridge_sbs(TX - TD, 11.32, TX - 0.03, 12.24, 'x-')
fronts('over-fridge', TX - TD, 11.32, TX - 0.02, 12.24, 1.84, 2.46, 'y', cab, width=0.46, face='x-')
fronts('oven tower', TX - TD, 12.27, TX - 0.02, 12.87, 0.06, 0.42, 'y', cab, face='x-')
oven(TX - TD, 12.27, TX - 0.02, 12.87, 0.44, 'x-')
oven(TX - TD, 12.27, TX - 0.02, 12.87, 1.05, 'x-')
fronts('over-oven', TX - TD, 12.27, TX - 0.02, 12.87, 1.66, 2.46, 'y', cab, face='x-')
fronts('pantry', TX - TD, 12.9, TX - 0.02, 13.81, 0.06, 2.46, 'y', cab, width=0.45, face='x-', carcass=cab)
box('tall bulkhead', TX - TD - 0.02, 11.27, TX, 13.84, 2.5, H, ceiling_m, c=C_CEIL)
# L-run: east wall (sink) and north wall
EX = 13.79
box('plinth E', EX - 0.57, 9.86, EX, 10.96, 0, 0.1, cab_dark)
fronts('base E', EX - 0.6, 10.47, EX, 10.96, 0.1, 0.87, 'y', cab, width=0.5, face='x-')
box('plinth N', 12.21, 9.86, EX, 10.42, 0, 0.1, cab_dark)
fronts('base N', 12.21, 9.86, EX - 0.6, 10.46, 0.1, 0.87, 'x', cab, width=0.5, face='y+')
dishwasher_front(EX - 0.6, 9.88, EX, 10.46, 'x-', graphite)
box('worktop E', EX - 0.63, 9.86, EX, 10.97, 0.87, 0.9, grey_marble)
box('worktop N', 12.21, 9.86, EX - 0.63, 10.49, 0.87, 0.9, grey_marble)
sink(EX - 0.5, 10.5, EX - 0.12, 10.9, 0.9, 'E')
box('splashback E', EX - 0.012, 9.86, EX, 10.97, 0.9, 1.45, grey_marble)
box('splashback N', 12.21, 9.86, EX, 9.872, 0.9, 1.45, grey_marble)
# open black shelves with warm backlight (east wall) and closed uppers (north wall)
box('open shelf back', EX - 0.02, 9.9, EX - 0.005, 10.95, 1.48, 2.45, shelf_back)
for z in (1.48, 1.8, 2.12, 2.44):
    box('open shelf', EX - 0.34, 9.88, EX - 0.02, 10.96, z, z + 0.022, cab_dark)
for yy in (9.88, 10.42, 10.94):
    box('shelf upright', EX - 0.34, yy, EX - 0.02, yy + 0.022, 1.48, 2.462, cab_dark)
glass_items(EX - 0.2, 9.98, 1.502, 4, 0.1, 'y')
bottles(EX - 0.2, 10.55, 1.502, 2, 0.12, 'y')
book_stack(EX - 0.18, 10.15, 1.822, 2)
vase(EX - 0.18, 10.7, 1.822, 0.18, 0.06, ceramic['dark'])
glass_items(EX - 0.2, 10.5, 2.142, 4, 0.1, 'y')
plant('small', EX - 0.18, 10.15, 2.142, 0, 1.0)
fronts('upper N', 12.21, 9.86, EX - 0.36, 10.2, 1.48, 2.45, 'x', cab, width=0.42, face='y+')
box('upper N frame', 12.19, 9.86, EX - 0.34, 10.22, 1.46, 1.48, cab_dark)
box('under-shelf LED', EX - 0.33, 9.9, EX - 0.31, 10.94, 1.474, 1.48, led_soft)
box('bulkhead E', EX - 0.36, 9.86, EX, 10.97, 2.46, H, ceiling_m, c=C_CEIL)
box('bulkhead N', 12.21, 9.86, EX - 0.34, 10.22, 2.45, H, ceiling_m, c=C_CEIL)
# worktop styling: utensil pot, kettle, cutting board
cyl('utensil pot', 12.5, 10.12, 0.9, 0.16, 0.06, ceramic['white'])
CUR[0] = C_DECOR
for k in range(4):
    tube('utensil', [(12.5 + 0.01 * k, 10.12, 0.95), (12.47 + 0.02 * k, 10.1 + 0.01 * k, 1.2)], 0.006, oak if k % 2 else black_m)
cyl('kettle', 12.9, 10.12, 0.9, 0.2, 0.08, steel)
box('cutting board', 13.3, 9.88, 13.6, 9.9, 0.9, 1.25, oak, bevel=0.004)
# island: cabinets + white marble top with an electric hob, two stools at the south end
CUR[0] = C_KIT
IX0, IX1, IY0, IY1 = 10.72, 11.52, 11.45, 13.35
box('island plinth', IX0 + 0.05, IY0 + 0.05, IX1 - 0.05, IY1 - 0.35, 0, 0.1, cab_dark)
fronts('island E', IX0 + 0.05, IY0, IX1, IY1 - 0.3, 0.1, 0.87, 'y', cab, width=0.48, face='x+')
box('island W panel', IX0, IY0, IX0 + 0.05, IY1 - 0.3, 0.0, 0.87, cab)
box('island top', IX0 - 0.02, IY0 - 0.02, IX1 + 0.02, IY1, 0.87, 0.91, white_marble, bevel=0.004)
box('island leg panel', IX0 + 0.1, IY1 - 0.06, IX1 - 0.1, IY1, 0.0, 0.87, white_marble)
hob(IX0 + 0.1, 11.85, IX1 - 0.1, 12.6, 0.91)
island_hood((IX0 + IX1) / 2, 12.22, 0.85, 0.48, 2.0)
for sx in (10.86, 11.36):
    group('bar stool', bar_stool(sx, 13.68, mat('stool leather', (0.12, 0.1, 0.09), 0.5), black_m), sx, 13.68)
CUR[0] = C_DECOR
cyl('island bowl', 11.12, 11.65, 0.91, 0.07, 0.14, ceramic['white'])
for k, (fx, fy) in enumerate(((11.1, 11.62), (11.16, 11.68), (11.07, 11.69))):
    ball('lemon', fx, fy, 0.99, 0.035, 0.035, 0.032, mat('lemon', (0.85, 0.65, 0.1), 0.5))
downlights([(12.0, 10.6), (12.0, 11.9), (12.0, 13.2), (13.2, 14.4), (11.6, 14.6), (13.1, 10.7)], 55)

# ================================================================ LIVING (west part, TV on the west wall)
LX = 7.15
slat_wall('oak slats', LX, 10.25, LX + 0.04, 13.0, oak_slat, along='y', wall_side='-')
CUR[0] = C_KIT
box('TV unit', LX + 0.04, 10.55, LX + 0.36, 12.7, 0.22, 0.52, white_unit, bevel=0.004)
box('TV unit LED', LX + 0.06, 10.6, LX + 0.07, 12.65, 0.215, 0.22, led_soft)
box('TV', LX + 0.06, 11.05, LX + 0.09, 12.25, 0.95, 1.63, black_glass, bevel=0.003)
CUR[0] = C_DECOR
book_stack(LX + 0.2, 10.85, 0.52, 3)
vase(LX + 0.2, 12.45, 0.52, 0.26, 0.07, ceramic['grey'])
branches(LX + 0.2, 12.45, 0.74, 5, 0.55)
# sofa facing the TV, round oak coffee table, rug, throw pillows
for o in sofa(8.95, 10.65, 9.83, 12.75, 'x-', green_velvet, black_m):
    pass
cushion(9.6, 10.95, 0.45, 0.42, mustard, 90)
cushion(9.6, 12.45, 0.45, 0.42, knit, 90)
CUR[0] = C_FURN
cyl('coffee table top', 8.23, 11.7, 0.36, 0.035, 0.31, oak, verts=64)
cyl('coffee table base', 8.23, 11.7, 0.0, 0.36, 0.09, oak, verts=48)
CUR[0] = C_DECOR
book_stack(8.17, 11.62, 0.395, 2)
vase(8.33, 11.85, 0.395, 0.12, 0.05, ceramic['white'])
rug('living rug', 7.65, 10.4, 9.7, 12.95, (0.72, 0.68, 0.62), (0.82, 0.79, 0.74))
# curtains on a black rod across the north window: grey side panels, sheer middle
curtain_rod(8.15, 12.25, 10.0, 'x')
curtain('curtain W', 8.15, 8.95, 10.0, curtain_grey, axis='x', z1=H - 0.13)
curtain('sheer W', 8.95, 9.35, 10.02, sheer, axis='x', z1=H - 0.13, folds_per_m=14)      # drawn aside, so the hills show
curtain('sheer E', 11.05, 11.45, 10.02, sheer, axis='x', z1=H - 0.13, folds_per_m=14)
curtain('curtain E', 11.45, 12.25, 10.0, curtain_grey, axis='x', z1=H - 0.13)
# art on the bedroom wall above the dining area
art('art 1', LX, 13.75, LX + 0.03, 14.45, 1.35, 2.25, [(0.85, 0.82, 0.74), (0.12, 0.18, 0.32), (0.86, 0.66, 0.25)], frame=oak, seed=2)
art('art 2', LX, 14.6, LX + 0.03, 15.3, 1.35, 2.25, [(0.88, 0.86, 0.82), (0.16, 0.3, 0.42), (0.7, 0.3, 0.22)], frame=oak, seed=5)
downlights([(8.2, 10.6), (8.2, 11.7), (8.2, 12.9), (10.1, 10.6), (10.1, 11.7), (10.1, 12.9)], 50)

# ================================================================ DINING (lower band, west)
CUR[0] = C_FURN
TX0, TY0 = 9.3, 14.1            # clear of the bathroom door and of the way to the entrance
cyl('dining top', TX0, TY0, 0.72, 0.035, 0.52, oak, verts=96)
cyl('dining column', TX0, TY0, 0.03, 0.69, 0.07, black_m)
cyl('dining foot', TX0, TY0, 0.0, 0.03, 0.27, black_m, verts=64)
for a in (45, 135, 225, 315):
    ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
    dining_chair(TX0 + 0.66 * ca, TY0 + 0.66 * sa, a + 180, black_m, seat_fab, rattan_m)
CUR[0] = C_DECOR
vase(TX0, TY0, 0.755, 0.2, 0.07, ceramic['dark'])
branches(TX0, TY0, 0.93, 5, 0.45)
CUR[0] = C_CEIL
cyl('dining pendant', TX0, TY0, 1.72, 0.05, 0.26, black_m, verts=64)
cyl('dining pendant light', TX0, TY0, 1.717, 0.004, 0.23, emit('pendant diffuser', WARM, 12), verts=64)
box('pendant wire', TX0 - 0.002, TY0 - 0.002, TX0 + 0.002, TY0 + 0.002, 1.77, H, black_m)
CUR[0] = C_LIGHT
bpy.ops.object.light_add(type='AREA', location=(*P(TX0, TY0), 1.71))
pl = bpy.context.object; link(pl); pl.data.shape = 'DISK'; pl.data.size = 0.45
pl.data.energy = 45; pl.data.color = WARM
downlights([(6.0, 14.3), (7.7, 14.6), (9.3, 15.4)], 45)

# ================================================================ HALL + entrance
CUR[0] = C_KIT
fronts('hall wardrobe', 10.1, 17.05, 11.79, 17.65, 0, 2.5, 'x', cab, width=0.42, face='y-', carcass=cab)
box('hall wardrobe top', 10.1, 17.05, 11.79, 17.65, 2.5, H, ceiling_m, c=C_CEIL)
box('entrance door', 11.92, 15.6, 11.97, 16.58, 0.0, 2.15, mat('door graphite', (0.12, 0.12, 0.13), 0.45), bevel=0.004)
box('wall over the door', 11.9, 15.5, 11.985, 16.64, 2.15, H, walls)
box('corridor wall', 13.07, 15.12, 13.2, 15.42, 0, H, walls)             # closes slits that let blue light in
box('door side', 11.93, 15.5, 11.99, 15.62, 0, 2.2, walls)
box('door side', 11.93, 16.57, 11.99, 16.7, 0, 2.2, walls)
box('door handle', 11.88, 16.35, 11.92, 16.37, 0.9, 1.2, steel)
box('hall mirror', 10.1, 15.95, 10.12, 16.85, 0.3, 2.0, mirror_m, bevel=0.003)
downlights([(10.95, 15.9), (10.95, 16.8)], 45)

# ================================================================ BEDROOM 2 (A6, big, balcony side): sage fluted headboard wall
B2 = (2.02, 9.85, 6.88, 13.38)
fluted_panel('sage headboard wall', 6.74, 10.2, 6.88, 12.75, sage, along='y', z0=0.0, z1=2.1)
CUR[0] = C_KIT
box('headboard trim', 6.72, 10.18, 6.88, 12.77, 2.1, 2.14, oak)
bed(4.75, 10.67, 6.72, 12.28, 'E', oak, duvet_white, fabric('grey throw', (0.20, 0.21, 0.21)), [fabric('sage pillow', (0.36, 0.43, 0.34)), linen])
for ny in (10.2, 12.75):
    CUR[0] = C_FURN
    cyl('stone nightstand', 6.45, ny + 0.0, 0.0, 0.5, 0.22, white_marble)
    table_lamp(6.45, ny, 0.5, oak)
rug('checker rug', 3.95, 10.1, 6.6, 12.85, (0.9, 0.88, 0.84), (0.05, 0.05, 0.05), checker=True, scale=9)
fronts('wardrobe B2', 2.04, 12.78, 5.54, 13.38, 0, 2.5, 'x', white_unit, width=0.5, face='y-', carcass=white_unit)
for hx in (2.52, 2.56, 3.52, 3.56, 4.52, 4.56):
    box('wardrobe handle', hx, 12.755, hx + 0.012, 12.78, 0.9, 1.5, black_m)
box('wardrobe B2 top', 2.04, 12.78, 5.54, 13.38, 2.5, H, ceiling_m, c=C_CEIL)
lounge_chair(2.65, 10.55, 45, boucle_orange, 0.85)
CUR[0] = C_FURN
cyl('side table', 3.3, 10.4, 0.0, 0.5, 0.17, brass)
CUR[0] = C_DECOR
book_stack(3.3, 10.4, 0.5, 2)
art('bedroom art', 3.0, 9.85, 4.5, 9.88, 1.0, 2.2, [(0.92, 0.9, 0.86), (0.08, 0.08, 0.08), (0.75, 0.73, 0.68)], seed=8)
curtain_rod(10.2, 12.75, 2.07, 'y')
curtain('bedroom 2 curtain N', 10.2, 10.85, 2.07, curtain_grey, z1=H - 0.13)
curtain('bedroom 2 curtain S', 12.2, 12.75, 2.07, curtain_grey, z1=H - 0.13)
downlights([(2.9, 10.9), (2.9, 12.2), (4.3, 10.9), (4.3, 12.2), (5.9, 11.5)], 45)

# ================================================================ BEDROOM 1 (A5): bed on the south wall, desk at the window
B1 = (2.02, 13.61, 4.96, 17.72)
CUR[0] = C_KIT
box('headboard B1', 2.12, 17.62, 4.62, 17.72, 0.0, 1.15, fabric('headboard grey', (0.45, 0.44, 0.42)), bevel=0.02)
bed(2.6, 15.62, 4.2, 17.62, 'S', oak, duvet_white, fabric('rust throw', (0.55, 0.27, 0.15)), [fabric('rust pillow', (0.55, 0.27, 0.15)), linen])
CUR[0] = C_FURN
for nx in (2.32, 4.48):
    box('nightstand', nx - 0.17, 17.24, nx + 0.17, 17.6, 0.0, 0.48, oak, bevel=0.006)
table_lamp(4.48, 17.42, 0.48, ceramic['white'])
DK = 2.17                                                # the desk stands in front of the curtain, not in it
box('desk', DK, 13.72, DK + 0.55, 14.82, 0.73, 0.76, oak, bevel=0.004)
for yy in (13.77, 14.77):
    box('desk leg', DK + 0.03, yy - 0.02, DK + 0.52, yy + 0.02, 0.0, 0.73, black_m)
dining_chair(3.0, 14.5, 180, black_m, seat_fab, rattan_m)
CUR[0] = C_DECOR
box('laptop', DK + 0.12, 14.2, DK + 0.36, 14.54, 0.76, 0.775, steel, bevel=0.003)
table_lamp(DK + 0.2, 13.92, 0.76, black_m)
fronts('wardrobe B1', 3.25, 13.62, 4.95, 14.2, 0, 2.5, 'x', white_unit, width=0.42, face='y+', carcass=white_unit)
for hx in (3.65, 3.69, 4.5, 4.54):
    box('wardrobe handle', hx, 14.2, hx + 0.012, 14.225, 0.9, 1.5, black_m)
box('wardrobe B1 top', 3.25, 13.62, 4.95, 14.2, 2.5, H, ceiling_m, c=C_CEIL)
rug('bedroom 1 rug', 2.3, 15.05, 4.5, 16.7, (0.55, 0.53, 0.5), (0.66, 0.64, 0.6))
curtain_rod(14.25, 16.8, 2.07, 'y')
curtain('bedroom 1 curtain', 16.1, 16.8, 2.07, curtain_grey, z1=H - 0.13)
curtain('bedroom 1 sheer', 14.25, 14.6, 2.07, sheer, z1=H - 0.13, folds_per_m=14)
downlights([(2.9, 14.9), (4.2, 14.9), (3.4, 16.2), (4.6, 16.5)], 42)

# ================================================================ BATHROOMS: taupe walls, oak panel with lit niches, black fittings
def bathroom(name, x0, y0, x1, y1, gaps):
    CUR[0] = C_KIT
    cladding(name + ' paint', x0, y0, x1, y1, bath_wall, gaps=gaps)


# main bathroom A2 (x 7.15..9.92, y 15.87..17.65), door at the top-left
bathroom('bath 1', 7.15, 15.87, 9.92, 17.65, [('N', 7.6, 8.5)])
CUR[0] = C_KIT
box('oak panel', 8.55, 15.88, 9.0, 15.9, 0.0, H, oak)                     # behind the toilet
box('niche', 8.58, 15.88, 8.98, 15.9, 1.2, 2.2, emit('niche light', WARM, 0.55))
for z in (1.2, 1.53, 1.86, 2.19):
    box('niche shelf', 8.58, 15.88, 8.98, 16.05, z, z + 0.02, oak)
CUR[0] = C_DECOR
for q, zz in enumerate((1.22, 1.275, 1.33)):
    box('folded towel', 8.62, 15.905, 8.94, 16.035, zz, zz + 0.05, towel_m, bevel=0.018)
vase(8.78, 15.97, 1.55, 0.15, 0.05, ceramic['grey'])
box('storage box', 8.63, 15.91, 8.93, 16.035, 1.88, 2.06, rattan_m, bevel=0.008)
CUR[0] = C_KIT
toilet(8.78, 15.89, 90)                                                      # on the north wall, facing south
CUR[0] = C_APPL
tube('bidet shower', [(9.1, 15.9, 0.25), (9.1, 15.92, 1.0)], 0.007, black_m)
# shower at the east end: clear glass in a black frame, stone tiles behind it so the glass reads as glass
box('shower tile E', 9.905, 16.0, 9.915, 17.64, 0.0, H, bath_tile)
box('shower tile S', 8.97, 17.635, 9.91, 17.645, 0.0, H, bath_tile)
box('shower floor', 8.97, 16.0, 9.905, 17.635, 0.002, 0.006, bath_tile)
shower_screen(8.95, 16.62, 8.97, 17.64, clear, black_m)
rain_shower(9.45, 17.1, 9.91, 17.1, black_m)
box('shower shelf', 9.8, 16.75, 9.905, 17.0, 1.05, 1.065, black_m)
cyl('shampoo', 9.85, 16.81, 1.065, 0.19, 0.028, mat('shampoo white', (0.84, 0.83, 0.8), 0.3))
cyl('body wash', 9.85, 16.89, 1.065, 0.16, 0.028, mat('body wash green', (0.3, 0.38, 0.3), 0.3))
# vanity on the south wall: floating oak drawers, stone top with integrated basin, wide mirror with LED
CUR[0] = C_KIT
box('vanity', 7.2, 17.15, 8.75, 17.65, 0.45, 0.72, oak, bevel=0.004)
box('vanity drawer gap', 7.95, 17.14, 7.96, 17.65, 0.45, 0.72, gap_m)
box('vanity top', 7.18, 17.12, 8.77, 17.65, 0.72, 0.86, light_stone, bevel=0.004)
box('basin hollow', 7.45, 17.2, 8.5, 17.5, 0.8, 0.861, mat('basin', (0.7, 0.69, 0.66), 0.35))
box('vanity LED', 7.22, 17.2, 8.73, 17.21, 0.445, 0.45, led_soft)
basin_tap(7.75, 17.58, 0.86, black_m, 'S')
basin_tap(8.25, 17.58, 0.86, black_m, 'S')
box('mirror', 7.2, 17.62, 8.75, 17.64, 0.95, 2.3, mirror_m)
box('mirror LED', 7.2, 17.55, 8.75, 17.62, 2.3, 2.31, led)
towel_radiator(7.16, 16.2, 7.3, 16.75, 'x+', rad_m, towel_m)
CUR[0] = C_DECOR
toiletries(8.62, 17.42, 0.86, 'y')
downlights([(7.6, 16.8), (8.4, 16.8), (9.45, 16.9), (8.8, 16.15)], 44)
interior_door(7.6, 8.5, 15.77, 15.88, 'x', door_m)

# ensuite A4 (x 5.13..6.88, y 15.26..17.72), door from bedroom 1 on the west wall
bathroom('bath 2', 5.13, 15.26, 6.88, 17.72, [('W', 16.1, 16.93)])
CUR[0] = C_KIT
box('vanity 2', 5.55, 15.27, 6.86, 15.75, 0.45, 0.72, oak, bevel=0.004)
box('vanity 2 top', 5.53, 15.27, 6.87, 15.78, 0.72, 0.85, light_stone, bevel=0.004)
box('basin 2 hollow', 5.8, 15.35, 6.6, 15.62, 0.8, 0.851, mat('basin', (0.7, 0.69, 0.66), 0.35))
basin_tap(6.2, 15.3, 0.85, black_m, 'N')
box('mirror 2', 5.55, 15.27, 6.86, 15.29, 0.95, 2.1, mirror_m)
box('mirror 2 LED', 5.55, 15.29, 6.86, 15.33, 2.1, 2.11, led)
box('vanity 2 LED', 5.57, 15.35, 6.84, 15.36, 0.445, 0.45, led_soft)
toilet(6.87, 16.45, 180)                                                     # on the east wall, facing west
box('oak panel 2', 6.85, 16.15, 6.87, 16.75, 0.0, H, oak)
box('shower tile E2', 6.865, 16.99, 6.875, 17.715, 0.0, H, bath_tile)
box('shower tile S2', 5.14, 17.705, 6.87, 17.715, 0.0, H, bath_tile)
shower_screen(5.7, 16.98, 6.87, 17.0, clear, black_m)
rain_shower(6.3, 17.35, 6.3, 17.71, black_m)
toiletries(5.75, 15.6, 0.85)
downlights([(5.6, 16.0), (6.4, 16.0), (5.7, 16.7), (6.3, 17.35)], 44)
interior_door(16.1, 16.93, 4.95, 5.14, 'y', door_m, 'low')

# ================================================================ BALCONY (A7): bistro set and plants
CUR[0] = C_FURN
cyl('balcony table', 0.9, 11.2, 0.0, 0.72, 0.3, black_m)
for yy in (10.65, 11.75):
    dining_chair(0.9, yy, 90 if yy < 11 else -90, black_m, seat_fab, rattan_m)
plant('trailing', 0.6, 12.6, 0.0, 0, 1.2)
plant('tall', 1.3, 10.2, 0.0, 200, 1.2)

# ================================================================ light, cameras, finish
daylight(sun_from=236, sun_elev=25, sun_power=4.0, sky_power=0.6, view_power=1.0)
portals()
PANOS = {'living': (8.0, 13.35), 'kitchen': (11.0, 14.6), 'bedroom2': (3.75, 11.55), 'bedroom1': (3.8, 14.95),
         'bath1': (8.1, 16.65), 'bath2': (5.75, 16.35)}
for rid, (x, y) in PANOS.items():
    pano_camera(rid, x, y)
plan_camera((-0.1, 9.35, 14.25, 17.95))
photo = photo_camera(10.2, 14.6, 12.8, 10.8, 1.25, 17)
finish(OUT, W, SAMPLES, VIEW, SAVE, photo, exposure=0.12, warmth=6900)
