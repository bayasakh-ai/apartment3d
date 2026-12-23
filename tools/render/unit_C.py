# Apartment C (building 1, typical floor, studio) - "Cozy Scandi".
# python3 unit_C.py <out.png> <width> <samples> [photo|plan|<room id>] [save.blend]
import sys, os
OUT, W, SAMPLES = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
VIEW = sys.argv[4] if len(sys.argv) > 4 else 'photo'
SAVE = sys.argv[5] if len(sys.argv) > 5 else None
PLAN = '/home/claude/apartment3d/tools/trace/raw/plan_1R_typ.json'
UNIT = 'C'
CX, CY = 16.5, 22.4
BOX = (13.6, 17.4, 19.4, 27.4)
LIGHT = (1.0, 0.91, 0.80)
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kit.py')).read())
random.seed(3)

# ---------------------------------------------------------------- palette: warm white, pale oak, oatmeal, sage, dusty blue
walls = plaster('warm white paint', (0.81, 0.80, 0.775), (0.86, 0.85, 0.825))
pale_oak_floor = planks('pale oak floor', (0.56, 0.44, 0.32), (0.68, 0.56, 0.43), width=0.18, length=2.0)
oak = wood('pale oak', (0.56, 0.42, 0.28), (0.68, 0.54, 0.38), 0.45, 14, 'X')
oak_v = wood('pale oak slat', (0.56, 0.42, 0.28), (0.68, 0.54, 0.38), 0.5, 10, 'Z')
white_front = mat('white matte front', (0.84, 0.83, 0.80), 0.4)
worktop = mat('oak worktop', (0.55, 0.41, 0.27), 0.35)
white_tile = tiles('white wall tile', (0.86, 0.86, 0.84), (0.9, 0.9, 0.88), (0.7, 0.7, 0.68), 0.1, 0.1, 0.002, 0.08, veins=False, wall=True)
sage_tile = zellige('sage zellige', (0.42, 0.50, 0.42), (0.5, 0.58, 0.5), 0.1)
bath_floor = tiles('grey floor tile', (0.62, 0.62, 0.6), (0.68, 0.68, 0.66), (0.5, 0.5, 0.48), 0.6, 0.6, rough=0.45, veins=False)
oatmeal = fabric('oatmeal fabric', (0.70, 0.64, 0.55))
boucle = fabric('cream boucle', (0.84, 0.81, 0.75), boucle=True)
knit = fabric('chunky knit', (0.86, 0.84, 0.79), scale=60)
sage_f = fabric('sage linen', (0.43, 0.50, 0.42))
dusty_blue = fabric('dusty blue linen', (0.45, 0.53, 0.60))
sheep = fabric('sheepskin', (0.9, 0.88, 0.83), scale=120, boucle=True)
linen_curtain = sheer_mat('linen curtain', (0.88, 0.85, 0.78), 0.8)
sheer = sheer_mat('sheer white', (0.95, 0.94, 0.92), 0.45)
duvet = fabric('duvet oat', (0.80, 0.76, 0.69))
steel_tap = steel
clear = glass_thin('shower glass', (0.98, 0.995, 0.988), 0.045)
door_m = mat('interior door', (0.82, 0.81, 0.785), 0.4)
towel_m = fabric('towel', (0.82, 0.79, 0.74), scale=120)


# ---------------------------------------------------------------- shell
build_shell(walls, pale_oak_floor, [dict(x0=14.09, y0=19.91, x1=15.84, y1=20.02)])      # the bathroom's south wall
trim_slabs([(BOX[0], BOX[1], BOX[2], 25.73), (13.95, 25.73, 18.8, 27.3)], pale_oak_floor)
box('wall skin', 15.55, 17.6, 15.75, 17.885, 0, H - 0.004, walls, c=C_ARCH)
box('behind the entrance door', 17.3, 17.6, 18.9, 17.74, 0, H - 0.004, walls, c=C_ARCH)
box('wall over the door', 17.45, 17.74, 18.5, 17.86, 2.15, H - 0.004, walls, c=C_ARCH)
floor_area('bath floor', 14.09, 17.89, 16.73, 19.91, bath_floor)

# ================================================================ KITCHEN (west wall, north end)
CUR[0] = C_KIT
KX = 14.09
# integrated fridge-freezer column (white, oak bar handles)
fronts('fridge column', KX, 20.55, KX + 0.62, 21.15, 0.08, 2.4, 'y', white_front, width=0.6, face='x+', carcass=white_front)
box('fridge column split', KX + 0.62, 20.55, KX + 0.625, 21.15, 0.82, 0.825, gap_m)
for z0, z1 in ((0.95, 1.65), (0.35, 0.75)):
    box('fridge handle', KX + 0.62, 21.05, KX + 0.65, 21.08, z0, z1, oak, bevel=0.004)
box('column plinth', KX, 20.55, KX + 0.58, 21.15, 0, 0.08, mat('plinth', (0.6, 0.58, 0.55), 0.6))
box('column top', KX, 20.55, KX + 0.62, 21.15, 2.4, H, ceiling_m, c=C_CEIL)
# base run: sink, then oven under a 2-zone hob
box('base plinth', KX, 21.15, KX + 0.56, 22.65, 0, 0.08, mat('plinth', (0.6, 0.58, 0.55), 0.6))
fronts('base sink', KX, 21.15, KX + 0.6, 21.9, 0.08, 0.87, 'y', white_front, width=0.37, face='x+')
fronts('base end', KX, 22.5, KX + 0.6, 22.65, 0.08, 0.87, 'y', white_front, width=0.15, face='x+')
box('oven housing', KX, 21.9, KX + 0.6, 22.5, 0.08, 0.87, white_front)
oven(KX, 21.9, KX + 0.6, 22.5, 0.2, 'x+')
for yy in (21.4, 21.65):
    box('oak knob', KX + 0.62, yy - 0.012, KX + 0.65, yy + 0.012, 0.75, 0.78, oak, bevel=0.006)
box('worktop', KX, 21.15, KX + 0.63, 22.65, 0.87, 0.9, worktop, bevel=0.003)
sink(KX + 0.15, 21.3, KX + 0.5, 21.75, 0.9, 'W', tap_m=steel)
hob(KX + 0.12, 21.95, KX + 0.5, 22.45, 0.9, zones=2)
box('splashback', KX, 21.15, KX + 0.012, 22.65, 0.9, 1.5, white_tile)
box('hood', KX, 21.9, KX + 0.45, 22.5, 1.5, 1.6, white_front, bevel=0.004)
box('hood light', KX + 0.2, 22.1, KX + 0.4, 22.3, 1.498, 1.5, led)
# open oak shelves
for z in (1.62, 1.98):
    box('oak shelf', KX, 21.15, KX + 0.26, 22.65, z, z + 0.03, oak, bevel=0.003)
box('under-shelf LED', KX + 0.2, 21.2, KX + 0.22, 21.85, 1.615, 1.62, led_soft)
CUR[0] = C_DECOR
for k, yy in enumerate((21.25, 21.37, 21.49)):
    cyl('stacked bowl', KX + 0.13, yy + 0.0, 1.65, 0.05 + 0.02 * k, 0.06, ceramic['white'])
glass_items(KX + 0.12, 21.75, 1.65, 4, 0.1, 'y')
vase(KX + 0.13, 22.4, 1.65, 0.16, 0.06, ceramic['sand'])
books_row(KX + 0.02, 21.25, 2.01, 9, along='y', depth_dir=1)
plant('small', KX + 0.13, 22.35, 2.01, 0, 0.9)
box('cutting board', KX + 0.02, 22.0, KX + 0.04, 22.4, 0.9, 1.25, oak, bevel=0.004)
cyl('kettle', KX + 0.35, 22.58, 0.9, 0.2, 0.07, mat('kettle white', (0.85, 0.84, 0.8), 0.3))

# ================================================================ DINING: round oak table, two spindle chairs, white dome pendant
CUR[0] = C_FURN
TX_, TY_ = 15.95, 21.75
cyl('table top', TX_, TY_, 0.72, 0.035, 0.42, oak, verts=64)
cyl('table pedestal', TX_, TY_, 0.06, 0.66, 0.06, oak)
cyl('table foot', TX_, TY_, 0.0, 0.06, 0.25, oak, verts=48)
dining_chair(TX_, TY_ + 0.58, -90, oak, sage_f, oak)
dining_chair(TX_ + 0.58, TY_, 180, oak, sage_f, oak)
CUR[0] = C_DECOR
vase(TX_ - 0.08, TY_ - 0.05, 0.755, 0.2, 0.07, ceramic['white'])
branches(TX_ - 0.08, TY_ - 0.05, 0.93, 5, 0.5)
cyl('candle', TX_ + 0.12, TY_ + 0.08, 0.755, 0.12, 0.02, mat('candle', (0.92, 0.9, 0.85), 0.6))
CUR[0] = C_CEIL
ball('dome pendant', TX_, TY_, 1.62, 0.22, 0.22, 0.13, mat('pendant white', (0.88, 0.87, 0.84), 0.5))
box('pendant cord', TX_ - 0.003, TY_ - 0.003, TX_ + 0.003, TY_ + 0.003, 1.72, H, black_m)
CUR[0] = C_LIGHT
bpy.ops.object.light_add(type='SPOT', location=(*P(TX_, TY_), 1.55))
l = bpy.context.object; link(l); l.data.energy = 45; l.data.color = WARM; l.data.spot_size = math.radians(110); l.data.shadow_soft_size = 0.08

# ================================================================ OAK SLAT SCREEN between living and the bed corner
CUR[0] = C_KIT
SY = 22.85
for k in range(int((18.85 - 16.7) / 0.08)):
    a = 16.7 + k * 0.08
    box('slat', a, SY - 0.03, a + 0.04, SY + 0.03, 0.0, 2.4, oak_v)
box('screen top rail', 16.68, SY - 0.035, 18.85, SY + 0.035, 2.4, 2.45, oak)
box('screen bottom rail', 16.68, SY - 0.035, 18.85, SY + 0.035, 0.0, 0.05, oak)

# ================================================================ BED CORNER (headboard on the east wall)
CUR[0] = C_KIT
box('headboard', 18.75, 23.2, 18.85, 25.1, 0.0, 1.2, oatmeal, bevel=0.03)
bed(16.75, 23.35, 18.75, 24.95, 'E', oak, duvet, knit, [dusty_blue, linen])
CUR[0] = C_FURN
cyl('nightstand', 18.5, 25.2, 0.0, 0.5, 0.2, oak)
table_lamp(18.5, 25.2, 0.5, ceramic['white'])
CUR[0] = C_DECOR
book_stack(18.45, 25.15, 0.5, 2)
box('wall shelf', 18.55, 23.0, 18.85, 23.2, 0.62, 0.65, oak)
vase(18.7, 23.1, 0.65, 0.12, 0.05, ceramic['sand'])
painting('bed art', 'arches', 'E', 23.6, 24.6, 18.75, 1.35, 2.1, frame=oak, mount=0.06)
rug('bed rug', 16.62, 23.1, 17.3, 25.2, (0.85, 0.83, 0.78), (0.9, 0.88, 0.84))

# ================================================================ LIVING (sofa on the west wall under the gallery wall)
for o in sofa(14.09, 23.1, 15.0, 24.95, 'x+', boucle, oak):
    pass
cushion(14.45, 23.45, 0.45, 0.42, sage_f, 0)
cushion(14.45, 24.6, 0.45, 0.42, dusty_blue, 0)
cushion(14.5, 24.2, 0.45, 0.36, knit, 0)
CUR[0] = C_DECOR
box('knit throw', 14.25, 24.55, 15.05, 24.95, 0.44, 0.47, knit, bevel=0.015)
# gallery wall: 4 paintings, mixed sizes, oak and black frames
GW = 14.09
painting('gallery hills', 'hills', 'W', 23.5, 24.5, GW, 1.15, 1.9, frame=oak)
painting('gallery leaves', 'leaves', 'W', 24.65, 25.1, GW, 1.3, 1.9, frame=black_m, mount=0.05)
painting('gallery arches', 'arches_blue', 'W', 22.95, 23.36, GW, 1.47, 2.0, frame=black_m, mount=0.04)
painting('gallery strokes', 'strokes', 'W', 22.95, 23.36, GW, 1.03, 1.34, frame=oak)
# coffee table, rug, pouf, floor lamp, plants
CUR[0] = C_FURN
cyl('coffee table', 15.6, 24.05, 0.36, 0.035, 0.3, oak, verts=64)
for k in range(3):
    a = 2 * math.pi * k / 3
    box('coffee table leg', 15.6 + 0.19 * math.cos(a) - 0.02, 24.05 + 0.19 * math.sin(a) - 0.02, 15.6 + 0.19 * math.cos(a) + 0.02, 24.05 + 0.19 * math.sin(a) + 0.02, 0, 0.36, oak)
CUR[0] = C_DECOR
book_stack(15.52, 24.02, 0.395, 2)
cyl('mug', 15.72, 24.18, 0.395, 0.09, 0.04, ceramic['sand'])
rug('wool rug', 15.0, 23.1, 16.55, 25.15, (0.78, 0.75, 0.69), (0.86, 0.84, 0.79))
# curtains at the balcony window
curtain_rod(15.4, 17.75, 25.33, 'x')
curtain('curtain W', 15.4, 15.95, 25.33, linen_curtain, axis='x', z1=H - 0.13)
curtain('sheer', 15.95, 16.15, 25.36, sheer, axis='x', z1=H - 0.13, folds_per_m=14)
curtain('sheer E', 17.0, 17.2, 25.36, sheer, axis='x', z1=H - 0.13, folds_per_m=14)
curtain('curtain E', 17.2, 17.75, 25.33, linen_curtain, axis='x', z1=H - 0.13)
downlights([(15.0, 21.0), (15.0, 22.2), (16.3, 20.9), (17.9, 20.9), (17.6, 22.2), (15.0, 23.4), (15.0, 24.7), (16.4, 23.3), (16.4, 24.8), (17.8, 24.1)], 50)

# ================================================================ HALL: wardrobe, bench, mirror
CUR[0] = C_KIT
fronts('hall wardrobe', 16.86, 18.1, 17.46, 19.85, 0, 2.4, 'y', white_front, width=0.44, face='x+', carcass=white_front)
box('hall wardrobe top', 16.86, 18.1, 17.46, 19.85, 2.4, H, ceiling_m, c=C_CEIL)
for yy in (18.53, 19.4):
    box('wardrobe handle', 17.46, yy, 17.49, yy + 0.02, 0.9, 1.35, oak)
box('entrance door', 17.5, 17.78, 18.43, 17.82, 0.0, 2.15, mat('door oak', (0.56, 0.43, 0.3), 0.45), bevel=0.004)
box('door handle', 18.25, 17.82, 18.37, 17.85, 1.0, 1.02, black_m)
CUR[0] = C_FURN
box('hall bench', 18.45, 18.15, 18.83, 18.75, 0.42, 0.46, oak, bevel=0.004)
for yy in (18.2, 18.7):
    box('bench leg', 18.47, yy - 0.02, 18.81, yy + 0.02, 0, 0.42, oak)
CUR[0] = C_DECOR
for k in range(3):
    cyl('coat hook', 18.84, 18.25 + k * 0.2, 1.6, 0.03, 0.012, oak) if False else box('coat hook', 18.78, 18.25 + k * 0.2, 18.85, 18.27 + k * 0.2, 1.62, 1.64, oak)
box('hanging coat', 18.72, 18.43, 18.8, 18.7, 0.9, 1.6, fabric('coat camel', (0.55, 0.42, 0.28)), bevel=0.03)
rug('hall rug', 17.6, 18.0, 18.4, 19.7, (0.7, 0.68, 0.64), (0.8, 0.78, 0.74))
round_mirror(17.47, 19.0, 1.55, 0.3, 'W', frame=oak)
downlights([(17.95, 18.4), (17.95, 19.4)], 48)

# ================================================================ BATHROOM: white tiles, sage shower wall, oak vanity in the alcove
CUR[0] = C_KIT
cladding('bath tiles', 14.09, 18.13, 16.73, 19.91, white_tile, z1=2.2, gaps=[('S', 15.84, 16.56), ('N', 15.63, 16.73)])
box('shower back', 14.1, 18.13, 14.112, 19.91, 0.0, 2.2, sage_tile)
box('shower side', 14.09, 18.14, 15.05, 18.152, 0.0, 2.2, sage_tile)
box('shower floor', 14.1, 18.15, 15.05, 19.9, 0.0, 0.01, bath_floor)
shower_screen(15.04, 18.14, 15.06, 19.25, clear, steel, 2.0, open_end='high')
rain_shower(14.55, 19.0, 14.1, 19.0, steel)
box('shower shelf', 14.115, 18.55, 14.22, 18.83, 1.05, 1.065, oak)
cyl('shampoo', 14.17, 18.62, 1.065, 0.19, 0.028, mat('shampoo white', (0.84, 0.83, 0.8), 0.3))
cyl('body wash', 14.17, 18.72, 1.065, 0.16, 0.028, mat('body wash blue', (0.35, 0.45, 0.52), 0.3))
# vanity in the north alcove
box('vanity', 15.66, 17.9, 16.71, 18.38, 0.45, 0.75, oak, bevel=0.004)
box('vanity top', 15.65, 17.9, 16.72, 18.4, 0.75, 0.78, mat('white solid surface', (0.88, 0.87, 0.85), 0.3), bevel=0.004)
ball('basin', 16.18, 18.15, 0.83, 0.21, 0.17, 0.06, porcelain)
basin_tap(16.18, 17.93, 0.78, steel, 'N', 0.13)
box('alcove tiles back', 15.63, 17.89, 16.73, 17.9, 0.78, 2.2, white_tile)
box('mirror', 15.75, 17.9, 16.61, 17.912, 1.0, 1.9, mirror_m)
box('mirror light', 15.85, 17.9, 16.51, 17.96, 1.92, 1.95, led)
toilet(16.72, 19.0, 180, flush_m=steel)
towel_radiator(16.55, 18.42, 16.725, 18.78, 'x-', steel, fabric('towel sage', (0.5, 0.57, 0.48), scale=120))
CUR[0] = C_DECOR
toiletries(15.85, 18.22, 0.78)
downlights([(15.7, 18.7), (15.9, 19.4), (16.3, 18.35)], 100)
downlights([(14.75, 18.5)], 90)
interior_door(15.84, 16.56, 19.90, 20.03, 'x', door_m)

# ================================================================ BALCONY: bistro set and plants
CUR[0] = C_FURN
cyl('balcony table', 16.6, 26.4, 0.0, 0.72, 0.3, oak)
for xx, r in ((16.0, 0), (17.2, 180)):
    dining_chair(xx, 26.4, r, oak, sage_f, oak)
plant('trailing', 15.4, 26.6, 0.0, 0, 1.2)
plant('tall', 18.3, 26.6, 0.0, 200, 1.1)

# ================================================================ light, cameras, finish
daylight(sun_from=205, sun_elev=27, sun_power=3.0, sky_power=0.6)      # south window
portals()
PANOS = {'living': (15.9, 23.3), 'kitchen': (16.85, 21.4), 'bath': (15.75, 19.3), 'hall': (17.95, 19.35)}
for rid, (x, y) in PANOS.items():
    pano_camera(rid, x, y)
plan_camera((13.75, 17.55, 19.3, 27.25))
photo = photo_camera(17.6, 21.3, 14.6, 24.3, 1.25, 17)
finish(OUT, W, SAMPLES, VIEW, SAVE, photo, exposure=-0.05, warmth=6700)
