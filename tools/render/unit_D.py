# Apartment D (building 1, typical floor, 1 bedroom) - "Mid-century Modern".
# python3 unit_D.py <out.png> <width> <samples> [photo|plan|<room id>] [save.blend]
import sys, os
OUT, W, SAMPLES = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
VIEW = sys.argv[4] if len(sys.argv) > 4 else 'photo'
SAVE = sys.argv[5] if len(sys.argv) > 5 else None
PLAN = '/home/claude/apartment3d/tools/trace/raw/plan_1R_typ.json'
UNIT = 'D'
CX, CY = 25.4, 13.6
BOX = (21.0, 9.4, 30.5, 18.2)
LIGHT = (1.0, 0.91, 0.80)
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kit.py')).read())
random.seed(4)

# ---------------------------------------------------------------- palette: teak, cream, teal, mustard, rust
walls = plaster('cream paint', (0.81, 0.79, 0.75), (0.86, 0.84, 0.80))
teal_paint = plaster('teal paint', (0.11, 0.28, 0.28), (0.13, 0.31, 0.31))
honey_floor = planks('honey oak floor', (0.42, 0.305, 0.205), (0.55, 0.42, 0.295), width=0.12, length=0.6, chevron=True)
teak = wood('teak', (0.32, 0.17, 0.08), (0.46, 0.26, 0.13), 0.4, 16, 'X')
teak_v = wood('teak vertical', (0.32, 0.17, 0.08), (0.46, 0.26, 0.13), 0.42, 12, 'Z')
cream = mat('cream lacquer', (0.80, 0.75, 0.64), 0.3)
terr = terrazzo('terrazzo', (0.80, 0.77, 0.71), [(0.45, 0.44, 0.42), (0.6, 0.3, 0.17), (0.12, 0.3, 0.3), (0.2, 0.19, 0.18), (0.72, 0.6, 0.42)])
teal_tile = tiles('teal tile', (0.06, 0.25, 0.25), (0.09, 0.3, 0.29), (0.7, 0.7, 0.66), 0.075, 0.3, 0.0025, 0.06, veins=False, wall=True)
white_tile = tiles('white bath tile', (0.85, 0.84, 0.8), (0.88, 0.87, 0.84), (0.65, 0.64, 0.6), 0.1, 0.1, 0.002, 0.1, veins=False, wall=True)
teal_velvet = velvet('teal velvet', (0.03, 0.2, 0.2))
mustard = velvet('mustard velvet', (0.58, 0.38, 0.05))
rust = fabric('rust linen', (0.5, 0.21, 0.1))
mustard_f = fabric('mustard wool', (0.6, 0.42, 0.1))
duvet = fabric('cream duvet', (0.84, 0.8, 0.72))
linen_c = sheer_mat('cream curtain', (0.85, 0.78, 0.62), 0.85)
sheer = sheer_mat('sheer white', (0.95, 0.94, 0.92), 0.45)
opal = emit('opal glass', (1.0, 0.86, 0.7), 4)
chrome = mat('chrome', (0.9, 0.9, 0.9), 0.08, 1.0)
clear = glass_thin('shower glass', (0.98, 0.995, 0.988), 0.045)
door_m = mat('interior door', (0.81, 0.79, 0.75), 0.4)
towel_m = fabric('towel', (0.82, 0.79, 0.74), scale=120)


# ---------------------------------------------------------------- shell
extra = [dict(x0=21.58, y0=14.12, x1=23.09, y1=14.2)]          # bathroom / kitchen niche wall
build_shell(walls, honey_floor, extra)
trim_slabs([(BOX[0], BOX[1], 28.86, 18.05), (28.86, 14.2, 30.42, 17.6)], honey_floor)
box('wall skin', 23.38, 12.15, 23.62, 12.385, 0, H - 0.004, walls, c=C_ARCH)
box('behind the entrance door', 23.2, 10.9, 23.36, 12.0, 0, H - 0.004, walls, c=C_ARCH)
box('wall over the door', 23.36, 10.95, 23.58, 11.95, 2.15, H - 0.004, walls, c=C_ARCH)
floor_area('bath floor', 21.58, 12.38, 23.95, 14.12, terr)
floor_area('laundry floor', 23.3, 14.12, 23.95, 14.57, terr)
floor_area('kitchen floor', 21.58, 14.2, 23.2, 17.62, terr)


def tapered_legs(x0, y0, x1, y1, h, m, inset=0.06, r0=0.022, r1=0.012):
    for (lx, ly) in ((x0 + inset, y0 + inset), (x1 - inset, y0 + inset), (x0 + inset, y1 - inset), (x1 - inset, y1 - inset)):
        bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=r1, radius2=r0, depth=h, location=(*P(lx, ly), h / 2))
        o = bpy.context.object; o.name = 'tapered leg'; o.data.materials.append(m); bpy.ops.object.shade_smooth(); link(o, C_FURN)


# ================================================================ KITCHEN: retro fridge + oven tower in the niche, teak L-run, terrazzo top, teal tiles
CUR[0] = C_APPL
box('retro fridge', 21.8, 14.22, 22.4, 14.8, 0.05, 1.78, cream, bevel=0.06)
box('fridge door split', 21.82, 14.8, 22.38, 14.805, 1.22, 1.23, gap_m)
for z0, z1 in ((1.3, 1.6), (0.75, 1.15)):
    box('fridge chrome handle', 22.3, 14.8, 22.33, 14.84, z0, z1, chrome, bevel=0.008)
box('fridge badge', 21.95, 14.8, 22.1, 14.803, 1.5, 1.53, chrome)
CUR[0] = C_KIT
fronts('oven tower', 22.42, 14.22, 23.07, 14.82, 0.05, 0.72, 'x', teak, width=0.65, face='y+', carcass=teak)
box('oven tower body', 22.42, 14.22, 23.07, 14.82, 0.72, 1.34, teak)
oven(22.47, 14.22, 23.02, 14.835, 0.74, 'y+')
fronts('oven tower top', 22.42, 14.22, 23.07, 14.82, 1.34, 2.3, 'x', teak, width=0.65, face='y+', carcass=teak)
box('niche top', 21.75, 14.2, 23.09, 14.85, 2.3, H, ceiling_m, c=C_CEIL)
# west run
WX = 21.58
box('plinth W', WX, 14.88, WX + 0.55, 17.62, 0, 0.1, black_m)
fronts('drawers', WX, 14.88, WX + 0.6, 15.45, 0.1, 0.87, 'y', teak, width=0.57, face='x+')
for z in (0.36, 0.62):
    box('drawer split', WX + 0.6, 14.9, WX + 0.605, 15.43, z, z + 0.004, gap_m)
dishwasher_front(WX, 15.45, WX + 0.6, 16.05, 'x+', teak)
fronts('sink base', WX, 16.05, WX + 0.6, 16.95, 0.1, 0.87, 'y', teak, width=0.45, face='x+')
fronts('corner base', WX, 16.95, WX + 0.6, 17.62, 0.1, 0.87, 'y', teak, width=0.67, face='x+')
box('plinth S', 22.18, 17.07, 23.15, 17.62, 0, 0.1, black_m)
fronts('base S', 22.18, 17.02, 23.15, 17.62, 0.1, 0.87, 'x', teak, width=0.48, face='y-')
for yy in (15.15, 16.5, 17.3):
    box('brass pull', WX + 0.6, yy - 0.07, WX + 0.62, yy + 0.07, 0.8, 0.815, brass)
box('worktop W', WX, 14.86, WX + 0.63, 17.62, 0.87, 0.9, terr, bevel=0.003)
box('worktop S', WX + 0.6, 16.99, 23.17, 17.62, 0.87, 0.9, terr, bevel=0.003)
hob(WX + 0.08, 14.93, WX + 0.52, 15.42, 0.9)
sink(WX + 0.12, 16.2, WX + 0.5, 16.75, 0.9, 'W', tap_m=brass)
box('backsplash W', WX, 14.86, WX + 0.012, 17.62, 0.9, 1.55, teal_tile)
box('backsplash S', WX, 17.608, 23.17, 17.62, 0.9, 1.55, teal_tile)
# hood above the hob, open teak shelves
box('hood', WX, 14.9, WX + 0.5, 15.45, 1.6, 1.75, cream, bevel=0.01)
box('hood flue', WX, 15.05, WX + 0.25, 15.3, 1.75, H, cream)
box('hood light', WX + 0.2, 15.1, WX + 0.4, 15.25, 1.598, 1.6, led)
for z in (1.65, 2.0):
    box('teak shelf', WX, 15.7, WX + 0.28, 17.55, z, z + 0.03, teak, bevel=0.003)
box('under-shelf LED', WX + 0.22, 15.75, WX + 0.24, 17.5, 1.645, 1.65, led_soft)
CUR[0] = C_DECOR
for k, yy in enumerate((15.85, 16.0, 16.15)):
    cyl('jar', WX + 0.14, yy, 1.68, 0.12 + 0.03 * k, 0.05, glass_thin('jar glass', (0.95, 0.95, 0.9), 0.15))
vase(WX + 0.14, 16.5, 1.68, 0.22, 0.07, ceramic['terracotta'])
glass_items(WX + 0.14, 16.8, 1.68, 4, 0.1, 'y')
books_row(WX + 0.02, 15.8, 2.03, 10, along='y', depth_dir=1)
plant('small', WX + 0.14, 17.3, 2.03, 0, 0.9)
cyl('kettle', WX + 0.35, 17.35, 0.9, 0.2, 0.08, mat('kettle teal', (0.08, 0.28, 0.27), 0.3))
box('cutting board', WX + 0.02, 15.6, WX + 0.04, 16.0, 0.9, 1.3, teak, bevel=0.004)
cyl('fruit bowl', 22.6, 17.32, 0.9, 0.07, 0.15, ceramic['white'])
for fx, fy in ((22.56, 17.3), (22.64, 17.34), (22.6, 17.27)):
    ball('orange', fx, fy, 0.99, 0.04, 0.04, 0.038, mat('orange', (0.8, 0.35, 0.05), 0.5))

# ================================================================ DINING: white tulip table, teak chairs with mustard seats, globe pendant
CUR[0] = C_FURN
DTX, DTY = 23.65, 16.15
cyl('tulip top', DTX, DTY, 0.72, 0.03, 0.5, mat('tulip white', (0.86, 0.85, 0.82), 0.2), verts=96)
bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=0.28, radius2=0.05, depth=0.72, location=(*P(DTX, DTY), 0.36))
o = bpy.context.object; o.data.materials.append(mat('tulip white', (0.86, 0.85, 0.82), 0.2)); bpy.ops.object.shade_smooth(); link(o, C_FURN)
for (x, y, r) in ((DTX, DTY - 0.66, 90), (DTX, DTY + 0.66, -90), (DTX - 0.66, DTY, 0), (DTX + 0.66, DTY, 180)):
    dining_chair(x, y, r, teak, mustard_f, teak)
CUR[0] = C_DECOR
vase(DTX, DTY, 0.75, 0.22, 0.08, ceramic['white'])
branches(DTX, DTY, 0.95, 6, 0.55)
CUR[0] = C_CEIL
ball('globe pendant', DTX, DTY, 1.6, 0.18, 0.18, 0.18, opal)
box('pendant rod', DTX - 0.005, DTY - 0.005, DTX + 0.005, DTY + 0.005, 1.78, H, brass)
CUR[0] = C_LIGHT
bpy.ops.object.light_add(type='POINT', location=(*P(DTX, DTY), 1.6))
l = bpy.context.object; link(l); l.data.energy = 60; l.data.color = WARM; l.data.shadow_soft_size = 0.18
painting('dining art', 'midcentury', 'N', 23.25, 23.85, 14.85, 1.2, 2.0, frame=teak, mount=0.05)

# ================================================================ LIVING: teak sideboard + TV, teal velvet sofa, mustard lounge chair
CUR[0] = C_FURN
SB = (25.6, 13.72, 27.9, 14.17)
box('sideboard', SB[0], SB[1], SB[2], SB[3], 0.2, 0.68, teak, bevel=0.006)
fronts('sideboard doors', SB[0] + 0.02, SB[1], SB[2] - 0.02, SB[3], 0.23, 0.65, 'x', teak_v, width=0.57, face='y+', carcass=teak)
for k in range(4):
    xx = SB[0] + 0.02 + (SB[2] - SB[0] - 0.04) * (k + 0.5) / 4
    box('sideboard pull', xx - 0.05, SB[3] + 0.02, xx + 0.05, SB[3] + 0.04, 0.6, 0.615, brass)
tapered_legs(*SB, 0.2, teak)
box('TV', 26.15, 13.72, 27.35, 13.76, 1.0, 1.68, black_glass, bevel=0.003)
CUR[0] = C_DECOR
box('record player', 25.75, 13.8, 26.17, 14.12, 0.68, 0.76, teak, bevel=0.006)
cyl('record', 25.93, 13.96, 0.76, 0.006, 0.15, black_m)
cyl('record label', 25.93, 13.96, 0.766, 0.002, 0.04, mat('label', (0.7, 0.2, 0.1), 0.5))
books_row(27.45, 13.78, 0.68, 6, along='x', depth_dir=1)
vase(27.75, 13.95, 0.68, 0.3, 0.07, ceramic['terracotta'])
plant('small', 26.6, 13.95, 0.68, 0, 0.9)
for o in sofa(25.0, 16.6, 27.3, 17.55, 'y-', teal_velvet, teak):
    pass
cushion(25.45, 17.2, 0.45, 0.42, mustard, 180)
cushion(26.85, 17.2, 0.45, 0.42, rust, 180)
CUR[0] = C_FURN
box('coffee table', 25.7, 15.2, 26.6, 15.7, 0.36, 0.4, teak, bevel=0.03)
tapered_legs(25.7, 15.2, 26.6, 15.7, 0.36, teak, 0.1)
CUR[0] = C_DECOR
book_stack(25.95, 15.45, 0.4, 3)
vase(26.4, 15.4, 0.4, 0.18, 0.06, ceramic['dark'])
rug('living rug', 25.0, 14.65, 27.55, 16.95, (0.66, 0.60, 0.50), (0.75, 0.70, 0.60))
lounge_chair(27.85, 14.8, 145, mustard, 0.74)
# brass arc floor lamp
CUR[0] = C_DECOR
cyl('arc lamp base', 28.3, 16.2, 0.0, 0.04, 0.16, mat('marble base', (0.85, 0.84, 0.8), 0.2))
tube('arc lamp', [(28.3, 16.2, 0.04)] + [(28.3 - 1.0 * math.sin(a), 16.2 - 0.3 * math.sin(a), 0.04 + 1.95 * math.sin(a * 0.5 + 0.0) + 0.1 * a) for a in [k * math.pi / 2 / 10 for k in range(1, 11)]], 0.012, brass)
ball('arc lamp shade', 27.3, 15.9, 1.78, 0.17, 0.17, 0.12, brass)
CUR[0] = C_LIGHT
bpy.ops.object.light_add(type='SPOT', location=(*P(27.3, 15.9), 1.7))
l = bpy.context.object; link(l); l.data.energy = 40; l.data.color = WARM; l.data.spot_size = math.radians(100); l.data.shadow_soft_size = 0.05
painting('sofa art', 'midcentury2', 'S', 25.5, 26.85, 17.62, 1.1, 2.1, frame=teak)
curtain_rod(14.35, 17.1, 28.47, 'y')
curtain('balcony curtain N', 14.35, 14.95, 28.47, linen_c, z1=H - 0.13)
curtain('balcony sheer N', 14.95, 15.2, 28.5, sheer, z1=H - 0.13, folds_per_m=14)
curtain('balcony sheer S', 16.3, 16.5, 28.5, sheer, z1=H - 0.13, folds_per_m=14)
curtain('balcony curtain S', 16.5, 17.1, 28.47, linen_c, z1=H - 0.13)
downlights([(25.0, 14.7), (26.5, 14.7), (28.0, 14.7), (25.0, 16.4), (26.5, 16.4), (28.0, 16.4), (24.8, 13.3), (23.7, 15.2), (22.6, 15.4), (22.6, 16.6)], 50)

# ================================================================ BEDROOM: teal wall, teak headboard, mustard throw
CUR[0] = C_KIT
box('teal wall', 25.62, 9.85, 28.56, 9.862, 0.0, H, teal_paint)
box('teak headboard', 25.9, 9.86, 28.3, 9.93, 0.0, 1.05, teak_v, bevel=0.004)
bed(26.3, 9.93, 27.9, 12.0, 'N', teak, duvet, mustard_f, [rust, fabric('teal pillow', (0.1, 0.3, 0.3))])
for nx in (26.01, 28.19):
    CUR[0] = C_FURN
    box('nightstand', nx - 0.2, 9.95, nx + 0.2, 10.38, 0.18, 0.52, teak, bevel=0.006)
    tapered_legs(nx - 0.2, 9.95, nx + 0.2, 10.38, 0.18, teak, 0.04)
    CUR[0] = C_DECOR
    cyl('lamp base', nx, 10.15, 0.52, 0.25, 0.06, ceramic['terracotta'])
    cyl('lamp shade', nx, 10.15, 0.75, 0.18, 0.14, sheer_mat('lamp shade', (0.95, 0.88, 0.75), 0.85))
    CUR[0] = C_LIGHT
    bpy.ops.object.light_add(type='POINT', location=(*P(nx, 10.15), 0.86))
    l = bpy.context.object; link(l); l.data.energy = 12; l.data.color = WARM; l.data.shadow_soft_size = 0.06
painting('bed art', 'arches_mc', 'N', 26.8, 27.4, 9.93, 1.3, 2.1, frame=teak)
fronts('wardrobe', 26.3, 12.84, 28.52, 13.44, 0, 2.4, 'x', teak_v, width=0.55, face='y-', carcass=teak)
for k in range(4):
    xx = 26.3 + 2.22 * (k + 0.5) / 4
    box('wardrobe pull', xx - 0.005, 12.81, xx + 0.005, 12.84, 0.9, 1.3, brass)
box('wardrobe top', 26.3, 12.84, 28.52, 13.44, 2.4, H, ceiling_m, c=C_CEIL)
rug('bedroom rug', 25.85, 10.9, 28.35, 12.6, (0.8, 0.76, 0.68), (0.86, 0.82, 0.75))
curtain_rod(10.4, 12.85, 28.47, 'y')
curtain('bedroom curtain N', 10.4, 10.95, 28.47, linen_c, z1=H - 0.13)
curtain('bedroom curtain S', 12.35, 12.8, 28.47, linen_c, z1=H - 0.13)
downlights([(26.0, 11.0), (28.1, 11.0), (26.2, 12.4), (27.9, 12.4), (27.1, 11.6)], 62)

# ================================================================ BATHROOM: terrazzo floor, white tiles, teal tub front, teak vanity, brass
CUR[0] = C_KIT
cladding('bath tiles', 21.58, 12.38, 23.95, 14.12, white_tile, z1=2.1, gaps=[('E', 12.59, 13.31), ('S', 23.3, 23.95)])
CUR[0] = C_APPL
box('bathtub', 21.6, 12.4, 22.33, 14.1, 0.0, 0.56, porcelain, bevel=0.02)
box('tub front tiles', 22.33, 12.4, 22.342, 14.1, 0.0, 0.55, teal_tile)
box('tub inside', 21.68, 12.48, 22.25, 14.02, 0.42, 0.561, mat('tub inside', (0.78, 0.78, 0.76), 0.15))
shower_screen(22.31, 12.4, 22.33, 13.2, clear, brass, 2.0, handle=False)
rain_shower(21.95, 12.85, 21.59, 12.85, brass)
tube('tub spout', [(21.59, 13.3, 0.75), (21.72, 13.3, 0.75), (21.72, 13.3, 0.7)], 0.012, brass)
CUR[0] = C_KIT
box('vanity', 22.55, 12.38, 23.6, 12.86, 0.42, 0.8, teak, bevel=0.004)
tapered_legs(22.55, 12.38, 23.6, 12.86, 0.42, teak, 0.05)
box('vanity top', 22.53, 12.38, 23.62, 12.88, 0.8, 0.83, terr, bevel=0.003)
cyl('vessel basin', 23.07, 12.64, 0.83, 0.13, 0.2, porcelain, verts=64)
cyl('basin inside', 23.07, 12.64, 0.87, 0.091, 0.18, mat('basin inside', (0.75, 0.75, 0.73), 0.2), verts=64)
basin_tap(23.07, 12.41, 0.83, brass, 'N', 0.17, 0.3)
round_mirror(23.07, 12.395, 1.55, 0.33, 'N', frame=brass)
for sx in (22.62, 23.52):
    ball('globe sconce', sx, 12.48, 1.75, 0.07, 0.07, 0.07, opal)
toilet(22.85, 14.12, -90, flush_m=brass)
CUR[0] = C_APPL
box('washing machine', 23.33, 13.95, 23.93, 14.55, 0.0, 0.85, porcelain, bevel=0.01)
round_mirror(23.63, 13.945, 0.42, 0.17, 'N', m=black_glass, frame=steel)
box('washer panel', 23.35, 13.944, 23.91, 13.95, 0.72, 0.82, mat('washer panel', (0.7, 0.7, 0.7), 0.3))
CUR[0] = C_DECOR
towel_radiator(23.75, 13.42, 23.95, 13.85, 'x-', brass, fabric('towel mustard', (0.62, 0.46, 0.18), scale=120))
toiletries(22.72, 12.66, 0.83)
downlights([(22.8, 13.2), (23.5, 13.1), (22.75, 13.85)], 100)
downlights([(21.95, 13.6)], 90)
interior_door(12.59, 13.31, 23.94, 24.23, 'y', door_m)

# ================================================================ HALL: teak wardrobe, console + round mirror, runner
CUR[0] = C_KIT
fronts('hall wardrobe', 24.8, 9.9, 25.38, 11.95, 0, 2.4, 'y', teak_v, width=0.5, face='x-', carcass=teak)
for yy in (10.4, 11.4):
    box('wardrobe pull', 24.77, yy, 24.8, yy + 0.01, 0.9, 1.3, brass)
box('hall wardrobe top', 24.8, 9.9, 25.38, 11.95, 2.4, H, ceiling_m, c=C_CEIL)
box('entrance door', 23.46, 11.02, 23.5, 11.87, 0.0, 2.15, teak_v, bevel=0.004)
box('door handle', 23.5, 11.7, 23.53, 11.82, 1.0, 1.02, brass)
CUR[0] = C_FURN
box('console', 23.6, 10.0, 23.95, 10.9, 0.76, 0.8, teak, bevel=0.004)
tapered_legs(23.6, 10.0, 23.95, 10.9, 0.76, teak, 0.04)
round_mirror(23.605, 10.45, 1.5, 0.32, 'W', frame=brass)
CUR[0] = C_DECOR
vase(23.78, 10.2, 0.8, 0.2, 0.06, ceramic['terracotta'])
cyl('key bowl', 23.78, 10.65, 0.8, 0.04, 0.09, ceramic['dark'])
rug('hall runner', 23.75, 10.1, 24.65, 12.55, (0.55, 0.3, 0.15), (0.65, 0.42, 0.22))
downlights([(24.25, 10.4), (24.25, 11.5), (24.7, 12.4)], 80)

# ================================================================ BALCONY
CUR[0] = C_FURN
cyl('balcony table', 29.5, 15.75, 0.0, 0.5, 0.25, teak)
for yy, r in ((15.1, 90), (16.4, -90)):
    dining_chair(29.5, yy, r, teak, mustard_f, teak)
plant('trailing', 29.6, 17.1, 0.0, 0, 1.2)
plant('tall', 29.5, 14.7, 0.0, 200, 1.1)

# ================================================================ light, cameras, finish
daylight(sun_from=118, sun_elev=26, sun_power=3.0, sky_power=0.6, view='view_east.jpg')      # morning sun on the balcony side
portals()
PANOS = {'living': (26.9, 14.6), 'kitchen': (22.85, 15.55), 'bedroom': (26.95, 12.45), 'bath': (23.35, 13.3), 'hall': (24.3, 11.0)}
for rid, (x, y) in PANOS.items():
    pano_camera(rid, x, y)
plan_camera((21.15, 9.5, 30.35, 18.1))
photo = photo_camera(28.1, 16.3, 23.4, 14.6, 1.25, 17)
finish(OUT, W, SAMPLES, VIEW, SAVE, photo, exposure=-0.05, warmth=6700)
