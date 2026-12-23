# Apartment E (building 1, typical floor, 1 bedroom) - "Warm Minimal": soft white, light oak, black lines.
# python3 unit_E.py <out.png> <width> <samples> [photo|plan|<room id>] [save.blend]
# (replaces style_unitE.py: same rooms, now built with the shared kit)
import sys, os
OUT, W, SAMPLES = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
VIEW = sys.argv[4] if len(sys.argv) > 4 else 'photo'
SAVE = sys.argv[5] if len(sys.argv) > 5 else None
PLAN = '/home/claude/apartment3d/tools/trace/raw/plan_1R_typ.json'
UNIT = 'E'
CX, CY = 26.0, 5.8
BOX = (21.0, 1.3, 30.6, 10.1)
LIGHT = (1.0, 0.91, 0.80)
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kit.py')).read())
random.seed(7)

# ---------------------------------------------------------------- palette
walls = plaster('soft white paint', (0.80, 0.785, 0.755), (0.85, 0.835, 0.805))
floor_tile = tiles('light stone tile', (0.60, 0.585, 0.555), (0.68, 0.665, 0.635), (0.46, 0.45, 0.43), rough=0.16, veins=False)
oak_floor = planks('light oak floor', (0.46, 0.355, 0.26), (0.60, 0.485, 0.37))
oak = wood('light oak', (0.44, 0.32, 0.21), (0.58, 0.45, 0.32), 0.45, 14, 'X')
oak_v = wood('light oak upright', (0.44, 0.32, 0.21), (0.58, 0.45, 0.32), 0.45, 14, 'Z')
cement = plaster('warm microcement', (0.60, 0.57, 0.52), (0.67, 0.64, 0.59))
front = mat('soft white lacquer', (0.79, 0.775, 0.74), 0.4)
top = stone('white quartz', (0.82, 0.81, 0.79), (0.88, 0.87, 0.85), (0.7, 0.69, 0.67), 0.2, 0.96)
sofa_f = fabric('sand boucle', (0.70, 0.655, 0.585), boucle=True)
chair_f = fabric('olive boucle', (0.27, 0.29, 0.20), boucle=True)
seat_f = fabric('oat linen', (0.74, 0.69, 0.61))
duvet = fabric('white duvet', (0.87, 0.86, 0.83))
throw = fabric('olive throw', (0.33, 0.35, 0.25))
clay = fabric('clay linen', (0.55, 0.36, 0.26))
char = mat('charcoal', (0.05, 0.05, 0.052), 0.45)
sheer = sheer_mat('sheer white', (0.95, 0.94, 0.92), 0.5)
drape_c = sheer_mat('linen curtain', (0.80, 0.765, 0.70), 0.88)
clear = glass_thin('shower glass', (0.98, 0.995, 0.988), 0.045)
bath_tile = tiles('bath wall tile', (0.72, 0.70, 0.665), (0.79, 0.77, 0.735), (0.58, 0.56, 0.53), 0.6, 0.6, rough=0.25, veins=False, wall=True)
bath_floor = tiles('bath floor tile', (0.58, 0.565, 0.535), (0.65, 0.635, 0.605), (0.46, 0.45, 0.43), 0.6, 0.6, rough=0.45, veins=False)
towel_m = fabric('towel', (0.82, 0.79, 0.74), scale=120)
door_m = mat('door soft white', (0.80, 0.785, 0.755), 0.4)
rattan_m = rattan('cane')

# ---------------------------------------------------------------- shell
extra = [dict(x0=23.97, y0=6.05, x1=24.15, y1=6.25), dict(x0=22.0, y0=9.72, x1=23.6, y1=9.95)]   # a slit by the bathroom, a back to the entrance door
build_shell(walls, floor_tile, extra)
trim_slabs([(BOX[0], 1.66, 28.86, BOX[3]), (28.86, 1.9, 30.42, 9.6)], floor_tile)
floor_area('bedroom floor', 25.59, 2.02, 28.6, 5.47, oak_floor)
floor_area('bathroom floor', 21.58, 5.51, 23.98, 7.97, bath_floor)
box('wall over the door', 22.3, 9.6, 23.3, 9.72, 2.15, H, walls, c=C_ARCH)

# ================================================================ LIVING: TV on the south wall, sofa opposite, the armchair turned to the table
box('wall skin', 24.14, 5.76, 24.162, 8.13, 0, H - 0.004, walls, c=C_ARCH)
CUR[0] = C_KIT
PY = 9.565
for q in range(6):
    a = 25.1 + q * 0.585
    box('wall panel', a + 0.003, PY, min(a + 0.582, 28.59), 9.61, 0, H, cement)
box('panel gaps', 25.1, PY + 0.012, 28.59, 9.612, 0, H, gap_m)
box('TV console', 25.5, 9.2, 28.0, PY, 0.22, 0.5, oak, bevel=0.004)
box('console LED', 25.55, 9.5, 27.95, 9.51, 0.212, 0.22, led_soft)
box('TV', 26.1, PY - 0.035, 27.45, PY - 0.005, 0.95, 1.72, black_glass, bevel=0.003)
# open oak shelves at the hall end
box('shelf back', 24.17, 9.585, 25.08, 9.6, 0, 2.5, cement)
for xx in (24.17, 25.06):
    box('shelf side', xx, 9.3, xx + 0.022, 9.6, 0, 2.5, oak_v)
for z in (0.02, 0.45, 0.88, 1.31, 1.74, 2.17, 2.48):
    box('shelf', 24.17, 9.3, 25.08, 9.6, z, z + 0.022, oak)
for z in (1.31, 1.74, 2.17):
    box('shelf LED', 24.21, 9.33, 25.04, 9.34, z - 0.008, z - 0.002, led_soft)
CUR[0] = C_DECOR
books_row(24.22, 9.57, 0.902, 8, along='x', depth_dir=-1)
vase(24.9, 9.45, 0.902, 0.24, 0.08, ceramic['sand'])
book_stack(24.38, 9.45, 1.332, 3); vase(24.8, 9.45, 1.332, 0.16, 0.07, ceramic['white'])
books_row(24.55, 9.57, 1.762, 6, along='x', depth_dir=-1); vase(24.35, 9.45, 1.762, 0.2, 0.06, ceramic['dark'])
vase(24.6, 9.45, 2.192, 0.14, 0.07, ceramic['terracotta'])
for xx in (24.24, 24.66):
    box('basket', xx, 9.33, xx + 0.36, 9.58, 0.472, 0.72, rattan_m, bevel=0.01)
book_stack(25.75, 9.38, 0.5, 3)
vase(27.7, 9.38, 0.5, 0.3, 0.085, ceramic['white']); branches(27.7, 9.38, 0.76, 5, 0.6)
sofa(25.45, 5.78, 27.55, 6.65, 'y+', sofa_f, black_m)
cushion(25.85, 6.1, 0.46, 0.44, clay, 0); cushion(27.15, 6.1, 0.46, 0.44, chair_f, 0)
CUR[0] = C_FURN
cyl('coffee table', 26.35, 7.45, 0.31, 0.035, 0.34, oak, verts=96); cyl('coffee table foot', 26.35, 7.45, 0, 0.31, 0.1, char)
CUR[0] = C_DECOR
book_stack(26.27, 7.4, 0.345, 2); vase(26.5, 7.55, 0.345, 0.12, 0.05, ceramic['dark'])
lounge_chair(27.8, 7.35, 180, chair_f, 0.76)               # faces the coffee table
rug('living rug', 25.2, 6.35, 27.9, 8.45, (0.62, 0.59, 0.54), (0.71, 0.68, 0.63))
painting('sofa art', 'hills', 'N', 25.95, 27.05, 5.755, 1.25, 2.0, frame=oak)
picture_light('N', 26.25, 26.75, 5.755, 2.12, black_m)
curtain_rod(5.95, 9.4, 28.5, 'y')
curtain('living curtain N', 5.95, 6.5, 28.5, drape_c, z1=H - 0.13); curtain('living curtain S', 8.95, 9.4, 28.5, drape_c, z1=H - 0.13)
curtain('living sheer N', 6.5, 6.85, 28.52, sheer, z1=H - 0.13, folds_per_m=14); curtain('living sheer S', 8.6, 8.95, 28.52, sheer, z1=H - 0.13, folds_per_m=14)
downlights([(25.2, 6.5), (26.5, 6.3), (27.8, 6.5), (25.2, 8.3), (26.5, 8.9), (27.8, 8.5), (24.4, 7.4)], 50)

# ================================================================ KITCHEN and dining
CUR[0] = C_KIT
KX, KY = 21.58, 2.02
fronts('pantry', KX, 4.2, KX + 0.62, 4.82, 0.08, 2.42, 'y', front, width=0.62, face='x+', carcass=front)
fronts('oven low', KX, 4.82, KX + 0.62, 5.44, 0.08, 0.44, 'y', front, face='x+')
box('oven column', KX, 4.82, KX + 0.6, 5.44, 0.44, 1.7, front)
oven(KX, 4.83, KX + 0.62, 5.43, 0.46, 'x+'); oven(KX, 4.83, KX + 0.62, 5.43, 1.08, 'x+', h=0.45, microwave=True)
fronts('oven top', KX, 4.82, KX + 0.62, 5.44, 1.56, 2.42, 'y', front, face='x+')
box('tall plinth', KX, 4.2, KX + 0.57, 5.44, 0, 0.08, char)
box('pantry handle', KX + 0.62, 4.28, KX + 0.645, 4.292, 0.9, 1.6, black_m)
box('tall top', KX, 4.2, KX + 0.62, 5.46, 2.42, H, ceiling_m, c=C_CEIL)
box('plinth W', KX, KY, KX + 0.55, 4.2, 0, 0.1, char)
fronts('base W', KX, 2.64, KX + 0.6, 4.2, 0.1, 0.87, 'y', oak_v, width=0.52, face='x+', carcass=oak_v)
box('plinth N', KX, KY, 23.5, KY + 0.55, 0, 0.1, char)
fronts('base N', KX + 0.6, KY, 23.5, KY + 0.6, 0.1, 0.87, 'x', oak_v, width=0.44, face='y+', carcass=oak_v)
box('worktop W', KX, KY, KX + 0.63, 4.2, 0.87, 0.9, top); box('worktop N', KX + 0.63, KY, 23.52, KY + 0.63, 0.87, 0.9, top)
hob(KX + 0.07, 3.05, KX + 0.55, 3.75, 0.9)
sink(22.55, KY + 0.12, 23.05, KY + 0.5, 0.9, 'N', tap_m=black_m)
box('splashback W', KX, KY, KX + 0.012, 4.2, 0.9, 1.5, top); box('splashback N', KX, KY, 23.5, KY + 0.012, 0.9, 1.5, top)
fronts('wall cab W', KX, 2.4, KX + 0.36, 4.2, 1.5, 2.42, 'y', front, width=0.45, face='x+', carcass=front)
fronts('wall cab N', KX, KY, 23.45, KY + 0.36, 1.5, 2.42, 'x', front, width=0.47, face='y+', carcass=front)
box('under-cab LED W', KX + 0.3, 2.42, KX + 0.32, 4.18, 1.494, 1.5, led_soft); box('under-cab LED N', KX + 0.4, KY + 0.3, 23.4, KY + 0.32, 1.494, 1.5, led_soft)
box('cab top W', KX, KY, KX + 0.37, 4.2, 2.42, H, ceiling_m, c=C_CEIL); box('cab top N', KX, KY, 23.46, KY + 0.37, 2.42, H, ceiling_m, c=C_CEIL)
CUR[0] = C_DECOR
cyl('kettle', KX + 0.3, 2.35, 0.9, 0.2, 0.08, black_m)
box('board', KX + 0.02, 3.88, KX + 0.04, 4.15, 0.9, 1.28, oak_v, bevel=0.004)
vase(23.3, KY + 0.2, 0.9, 0.2, 0.06, ceramic['sand'])
CUR[0] = C_FURN
TX0, TY0, TX1, TY1 = 23.72, 2.95, 24.5, 4.35
box('dining top', TX0, TY0, TX1, TY1, 0.72, 0.755, oak, bevel=0.006)
for (lx, ly) in ((TX0 + 0.09, TY0 + 0.09), (TX1 - 0.09, TY0 + 0.09), (TX0 + 0.09, TY1 - 0.09), (TX1 - 0.09, TY1 - 0.09)):
    box('table leg', lx - 0.025, ly - 0.025, lx + 0.025, ly + 0.025, 0, 0.72, black_m)
for yy in (3.3, 4.0):
    dining_chair(TX0 - 0.1, yy, 0, black_m, seat_f, rattan_m); dining_chair(TX1 + 0.1, yy, 180, black_m, seat_f, rattan_m)
CUR[0] = C_DECOR
vase(24.1, 3.75, 0.755, 0.22, 0.07, ceramic['white']); branches(24.1, 3.75, 0.95, 5, 0.45)
cyl('fruit bowl', 24.1, 3.3, 0.755, 0.06, 0.14, ceramic['dark'])
CUR[0] = C_CEIL
box('pendant', 24.08, 3.05, 24.14, 4.25, 1.62, 1.66, black_m, bevel=0.004); box('pendant diffuser', 24.085, 3.06, 24.135, 4.24, 1.617, 1.621, emit('pendant light', WARM, 14))
for yy in (3.15, 4.15):
    box('pendant wire', 24.108, yy - 0.002, 24.112, yy + 0.002, 1.66, H, black_m)
CUR[0] = C_LIGHT
bpy.ops.object.light_add(type='AREA', location=(*P(24.11, 3.65), 1.61))
pl = bpy.context.object; link(pl); pl.data.shape = 'RECTANGLE'; pl.data.size = 0.06; pl.data.size_y = 1.15; pl.data.energy = 60; pl.data.color = WARM
downlights([(22.6, 2.95), (22.6, 3.95), (22.9, 4.9), (24.9, 2.6), (24.9, 4.9), (24.7, 5.8)], 52)

# ================================================================ BEDROOM
CUR[0] = C_KIT
fronts('wardrobe', 25.61, 2.04, 27.95, 2.62, 0, 2.5, 'x', front, width=0.58, face='y+', carcass=front)
for hx in (26.15, 26.19, 27.32, 27.36):
    box('wardrobe handle', hx, 2.62, hx + 0.012, 2.645, 0.9, 1.5, black_m)
box('wardrobe top', 25.61, 2.04, 27.95, 2.62, 2.5, H, ceiling_m, c=C_CEIL)
slat_wall('oak bed wall', 25.75, 5.43, 28.5, 5.47, oak_v, along='x', slat=0.04, gap=0.014, z1=1.25, wall_side='+')
box('bed wall cap', 25.73, 5.41, 28.52, 5.47, 1.25, 1.275, oak)
bed(26.3, 3.42, 27.9, 5.4, 'S', oak, duvet, throw, [chair_f, linen])
CUR[0] = C_FURN
for nx in (26.0, 28.2):
    box('nightstand', nx - 0.18, 5.05, nx + 0.18, 5.41, 0.22, 0.48, oak, bevel=0.006); table_lamp(nx, 5.23, 0.48, ceramic['sand'])
rug('bedroom rug', 25.85, 3.0, 28.35, 4.85, (0.62, 0.59, 0.54), (0.71, 0.68, 0.63))
painting('bed art', 'strokes', 'S', 26.65, 27.55, 5.47, 1.55, 2.2, frame=oak, mount=0.06)
picture_light('S', 26.9, 27.3, 5.47, 2.32, black_m)
curtain_rod(2.7, 5.2, 28.5, 'y')
curtain('bedroom curtain N', 2.7, 3.1, 28.5, drape_c, z1=H - 0.13); curtain('bedroom curtain S', 4.45, 4.95, 28.5, drape_c, z1=H - 0.13)
downlights([(26.1, 3.1), (27.4, 3.05), (26.1, 4.6), (28.15, 3.9)], 58)

# ================================================================ BATHROOM: walk-in shower, oak vanity
CUR[0] = C_KIT
box('shaft', 21.4, 5.5, 22.1, 6.05, 0, H - 0.004, walls)
cladding('bath tiles', 21.58, 5.51, 23.98, 7.97, bath_tile, 0, 1.2, gaps=[('S', 22.54, 23.26), ('N', 21.58, 22.1), ('W', 5.51, 6.05)])
box('bath tiles shaft', 22.1, 5.51, 22.11, 6.05, 0, 1.2, bath_tile)
box('shower tiles W', 21.58, 6.05, 21.592, 7.05, 0, H - 0.004, bath_tile); box('shower tiles N', 21.58, 6.05, 22.1, 6.062, 0, H - 0.004, bath_tile)
shower_screen(22.5, 6.06, 22.52, 7.0, clear, black_m, open_end='high')
rain_shower(22.0, 6.5, 21.59, 6.5, black_m)
box('shower shelf', 21.59, 6.7, 21.69, 6.98, 1.05, 1.065, black_m)
cyl('shampoo', 21.64, 6.77, 1.065, 0.19, 0.028, mat('shampoo white', (0.84, 0.83, 0.8), 0.3)); cyl('body wash', 21.64, 6.87, 1.065, 0.16, 0.028, mat('body wash olive', (0.3, 0.33, 0.22), 0.3))
toilet(21.59, 7.5, 0)
box('vanity', 23.5, 6.35, 23.97, 7.5, 0.45, 0.8, oak, bevel=0.004); box('vanity gap', 23.495, 6.92, 23.5, 6.925, 0.45, 0.8, gap_m)
box('vanity top', 23.48, 6.33, 23.97, 7.52, 0.8, 0.83, top)
cyl('basin', 23.74, 6.8, 0.83, 0.12, 0.19, porcelain, verts=64); cyl('basin inside', 23.74, 6.8, 0.87, 0.081, 0.17, mat('basin inside', (0.75, 0.75, 0.73), 0.2), verts=64)
basin_tap(23.94, 6.8, 0.83, black_m, 'E', 0.14, 0.28)
box('mirror', 23.955, 6.35, 23.97, 7.5, 1.05, 2.0, mirror_m); box('mirror LED', 23.93, 6.37, 23.965, 7.48, 2.0, 2.012, led)
toiletries(23.75, 7.25, 0.83, 'y')
towel_radiator(22.75, 5.52, 23.3, 5.7, 'y+', black_m, towel_m)
downlights([(22.9, 6.1), (22.9, 7.4), (23.6, 6.9)], 95); downlights([(21.95, 6.95)], 80)
interior_door(22.54, 23.26, 7.965, 8.145, 'x', door_m)

# ================================================================ HALL
CUR[0] = C_KIT
fronts('hall wardrobe', 21.6, 8.16, 22.2, 9.59, 0, 2.5, 'y', front, width=0.48, face='x+', carcass=front)
for yy in (8.6, 9.08):
    box('wardrobe handle', 22.2, yy, 22.225, yy + 0.012, 0.9, 1.5, black_m)
box('hall wardrobe top', 21.6, 8.16, 22.2, 9.59, 2.5, H, ceiling_m, c=C_CEIL)
box('entrance door', 22.36, 9.63, 23.24, 9.68, 0, 2.14, char, bevel=0.004); box('door handle', 23.08, 9.58, 23.1, 9.63, 0.95, 1.25, steel)
box('hall mirror', 23.4, 8.14, 23.95, 8.16, 0.3, 2.05, mirror_m, bevel=0.003)
downlights([(22.9, 8.55), (22.9, 9.25), (23.9, 8.7)], 48)

# ================================================================ BALCONY
for yy in (3.3, 4.6):
    lounge_chair(29.5, yy, 0, seat_f, 0.72)
CUR[0] = C_FURN
cyl('balcony table', 29.5, 3.95, 0.0, 0.42, 0.2, char)
plant('tall', 29.5, 8.7, 0.0, 200, 1.2); plant('trailing', 29.6, 2.5, 0.0, 0, 1.1)

# ================================================================ light, cameras, finish
daylight(sun_from=118, sun_elev=26, sun_power=3.0, sky_power=0.6, view='view_east.jpg')      # morning sun on the balcony side
portals()
PANOS = {'living': (26.95, 8.45), 'kitchen': (22.95, 4.7), 'bedroom': (25.95, 2.98), 'bath': (22.95, 7.2), 'hall': (22.95, 8.9)}
for rid, (x, y) in PANOS.items():
    pano_camera(rid, x, y)
plan_camera((21.15, 1.05, 30.55, 10.45))
photo = photo_camera(28.1, 8.6, 25.2, 6.4, 1.25, 17)
finish(OUT, W, SAMPLES, VIEW, SAVE, photo, exposure=0.08, warmth=6700)
