# Apartment B (building 1, typical floor) - "Warm Japandi": cream, walnut, terracotta, oak chevron floor.
# python3 unit_B.py <out.png> <width> <samples> [photo|plan|<room id>] [save.blend]
import sys, os
OUT, W, SAMPLES = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
VIEW = sys.argv[4] if len(sys.argv) > 4 else 'photo'
SAVE = sys.argv[5] if len(sys.argv) > 5 else None
PLAN = '/home/claude/apartment3d/src/data/real/plan_1R_typ.json'
UNIT = 'B'
CX, CY = 7.1, 21.7
BOX = (-0.5, 16.9, 15.0, 26.6)
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kit.py')).read())

# ---------------------------------------------------------------- palette
floor_oak = planks('oak chevron', (0.48, 0.33, 0.21), (0.62, 0.46, 0.31), 0.12, chevron=True, rough=0.38)
walls = plaster('warm cream paint', (0.74, 0.70, 0.63), (0.79, 0.75, 0.68))
cream = mat('cream lacquer', (0.76, 0.71, 0.62), 0.45)
walnut = wood('walnut', (0.17, 0.10, 0.06), (0.30, 0.19, 0.11), 0.42, 16, 'Z')
walnut_h = wood('walnut horizontal', (0.17, 0.10, 0.06), (0.30, 0.19, 0.11), 0.42, 16, 'X')
quartz = stone('warm quartz', (0.80, 0.76, 0.69), (0.86, 0.82, 0.76), (0.9, 0.87, 0.82), 0.2, 0.96)
splash = zellige('cream zellige', (0.80, 0.75, 0.66), (0.88, 0.84, 0.76))
boucle = fabric('cream boucle', (0.82, 0.78, 0.70), boucle=True)
terracotta = velvet('terracotta velvet', (0.52, 0.22, 0.11))
rust = fabric('rust linen', (0.48, 0.21, 0.11))
travertine = stone('travertine', (0.66, 0.58, 0.46), (0.76, 0.68, 0.56), (0.62, 0.54, 0.43), 0.55, 0.9, 3.0)
linen_curtain = sheer_mat('linen curtain', (0.86, 0.81, 0.72), 0.78)
rattan_m = rattan('rattan', (0.66, 0.50, 0.31))
seat_linen = fabric('oat linen', (0.74, 0.68, 0.58))
duvet_oat = fabric('oat duvet', (0.80, 0.75, 0.66))
throw_rust = fabric('rust throw', (0.5, 0.23, 0.12))
micro = plaster('beige microcement', (0.66, 0.60, 0.52), (0.72, 0.66, 0.58))
trav_tile = tiles('travertine tile', (0.70, 0.63, 0.52), (0.78, 0.71, 0.60), (0.6, 0.54, 0.45), 0.6, 0.3, rough=0.4, veins=False, wall=True)
trav_floor = tiles('travertine floor', (0.66, 0.59, 0.49), (0.74, 0.67, 0.56), (0.55, 0.5, 0.42), 0.6, 0.6, rough=0.45, veins=False)
fluted = glass_thin('fluted glass', (0.93, 0.92, 0.88), 0.22)

# ---------------------------------------------------------------- shell
extra = [
    dict(x0=11.97, y0=17.82, x1=12.35, y1=17.95), dict(x0=13.35, y0=17.82, x1=13.82, y1=17.95),   # entrance wall, door 12.35-13.35
    dict(x0=5.54, y0=20.46, x1=5.64, y1=20.66), dict(x0=5.54, y0=21.55, x1=5.64, y1=21.69),       # bedroom 1 door frame onto the corridor
]
build_shell(walls, floor_oak, extra)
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
cyl('dining top', TX_, TY_, 0.72, 0.04, 0.58, walnut_h, verts=96)
cyl('dining pedestal', TX_, TY_, 0.0, 0.72, 0.1, walnut, verts=48)
cyl('dining foot', TX_, TY_, 0.0, 0.04, 0.32, walnut_h, verts=64)
for k in range(4):
    a = math.radians(45 + 90 * k)
    cx_, cy_ = TX_ + 0.82 * math.cos(a), TY_ + 0.82 * math.sin(a)
    dining_chair(cx_, cy_, math.degrees(a) + 180, walnut, seat_linen, rattan_m)
CUR[0] = C_DECOR
vase(TX_, TY_, 0.76, 0.3, 0.1, ceramic['terracotta'])
branches(TX_, TY_, 1.03, 7, 0.7)
CUR[0] = C_CEIL
cyl('paper pendant', TX_, TY_, 1.45, 0.38, 0.27, sheer_mat('pendant paper', (0.97, 0.93, 0.85), 0.92), verts=64)
box('pendant cord', TX_ - 0.002, TY_ - 0.002, TX_ + 0.002, TY_ + 0.002, 1.83, H, black_m)
CUR[0] = C_LIGHT
bpy.ops.object.light_add(type='POINT', location=(*P(TX_, TY_), 1.65))
l = bpy.context.object; link(l); l.data.energy = 45; l.data.color = WARM; l.data.shadow_soft_size = 0.2
downlights([(7.9, 23.0), (7.9, 24.8)], 45)

# ================================================================ LIVING (east): walnut fluted TV wall, boucle sofa
CUR[0] = C_KIT
EX = 13.82
slat_wall('walnut fluted wall', EX - 0.05, 21.3, EX, 24.7, walnut, along='y', slat=0.04, gap=0.012, wall_side='+')
box('TV console', EX - 0.48, 21.8, EX - 0.05, 24.2, 0.2, 0.5, walnut_h, bevel=0.004)
box('console LED', EX - 0.44, 21.85, EX - 0.43, 24.15, 0.195, 0.2, led_soft)
box('TV', EX - 0.09, 22.4, EX - 0.06, 23.6, 0.95, 1.63, black_glass, bevel=0.003)
CUR[0] = C_DECOR
book_stack(EX - 0.25, 21.95, 0.5, 3)
vase(EX - 0.25, 24.0, 0.5, 0.22, 0.07, ceramic['sand'])
plant('small', EX - 0.25, 22.15, 0.6, 0, 1.0)
sofa(10.75, 22.0, 11.72, 24.6, 'x+', boucle, walnut)
cushion(10.95, 22.35, 0.45, 0.44, terracotta, -90)
cushion(10.95, 24.25, 0.45, 0.44, mat('oat cushion', (0.7, 0.63, 0.52), 0.9), -90)
CUR[0] = C_FURN
box('coffee table', 12.05, 22.85, 12.95, 23.75, 0.0, 0.36, travertine, bevel=0.03)
CUR[0] = C_DECOR
book_stack(12.3, 23.1, 0.36, 2)
cyl('tray', 12.65, 23.5, 0.36, 0.02, 0.15, walnut_h)
vase(12.65, 23.5, 0.38, 0.14, 0.06, ceramic['dark'])
lounge_chair(12.95, 24.85, -145, terracotta, 0.82)
rug('living rug', 10.4, 21.7, 13.55, 24.95, (0.74, 0.69, 0.6), (0.82, 0.78, 0.7))
paper_floor_lamp(11.15, 25.15, 1.55)
plant('tall', 9.75, 25.1, 0.0, 60, 1.6)
CUR[0] = C_DECOR
curtain_rod(9.15, 13.3, 25.32, 'x', brass)
curtain('linen W', 9.15, 10.05, 25.32, linen_curtain, axis='x', z1=H - 0.13)
curtain('linen E', 12.4, 13.3, 25.32, linen_curtain, axis='x', z1=H - 0.13)
art('living art', 10.5, 20.46, 11.9, 20.49, 1.2, 2.2, [(0.86, 0.80, 0.70), (0.52, 0.24, 0.13), (0.30, 0.22, 0.16)], frame=walnut_h, seed=3)
cove_z = cove_island(10.3, 21.3, 13.4, 24.9)
downlights([(10.7, 21.7), (13.0, 21.7), (10.7, 24.5), (13.0, 24.5)], 45, zc=cove_z)

# ================================================================ HALL
CUR[0] = C_KIT
fronts('hall wardrobe', 11.47, 18.0, 12.07, 20.2, 0, 2.45, 'y', walnut, width=0.45, face='x+', carcass=walnut_h)
box('hall wardrobe top', 11.47, 18.0, 12.07, 20.2, 2.45, H, ceiling_m, c=C_CEIL)
box('entrance door', 12.36, 17.86, 13.34, 17.91, 0.0, 2.15, walnut_h, bevel=0.004)
box('door handle', 13.15, 17.91, 13.17, 17.95, 0.95, 1.2, brass)
round_mirror(13.8, 19.0, 1.55, 0.35, 'E')
box('hall bench', 13.4, 18.6, 13.82, 19.6, 0.0, 0.45, walnut_h, bevel=0.006)
plant('small', 13.6, 19.45, 0.45, 0, 0.9)
downlights([(12.9, 18.6), (12.9, 19.8)], 45)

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
lounge_chair(2.7, 18.45, 30, boucle, 0.8)
rug('bedroom 1 rug', 2.9, 18.6, 5.7, 20.75, (0.72, 0.66, 0.56), (0.8, 0.74, 0.64))
curtain_rod(18.5, 20.85, 2.12, 'y', brass)
curtain('bedroom 1 linen N', 18.5, 19.1, 2.12, linen_curtain, z1=H - 0.13)
curtain('bedroom 1 linen S', 20.25, 20.85, 2.12, linen_curtain, z1=H - 0.13)
art('bedroom 1 art', 6.85, 18.9, 6.88, 19.0, 1.0, 1.0, [(0, 0, 0)] * 3) if False else None
plant('tall', 6.55, 20.8, 0.0, 10, 1.3)
downlights([(4.3, 20.5), (2.9, 19.6)], 40)

# ================================================================ BEDROOM 2 (B6): walnut slat wall behind the bed, desk
slat_wall('walnut bed wall', 2.6, 25.43, 6.4, 25.48, walnut, along='x', slat=0.05, gap=0.015, wall_side='+')
CUR[0] = C_KIT
bed(3.7, 23.45, 5.3, 25.43, 'S', walnut_h, fabric('sand duvet', (0.74, 0.68, 0.58)), mat('cream throw', (0.85, 0.8, 0.72), 0.95))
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
curtain_rod(22.45, 25.0, 2.12, 'y', brass)
curtain('bedroom 2 linen N', 22.45, 23.05, 2.12, linen_curtain, z1=H - 0.13)
curtain('bedroom 2 linen S', 24.4, 25.0, 2.12, linen_curtain, z1=H - 0.13)
downlights([(4.5, 22.9), (4.5, 24.2)], 40)

# ================================================================ BATHROOMS: travertine tiles + microcement, brass, fluted glass, round mirrors
# bath 1 (B2): x 9.54..11.29, y 17.89..20.22, door at the bottom-left
CUR[0] = C_KIT
cladding('bath 1 tiles', 9.54, 17.89, 11.29, 20.22, trav_tile, 0, 1.2, gaps=[('S', 9.65, 10.37)])
cladding('bath 1 paint', 9.54, 17.89, 11.29, 20.22, micro, 1.2, H, gaps=[('S', 9.65, 10.37)])
box('bath 1 shower wall', 9.55, 17.9, 11.28, 17.92, 0, 2.3, trav_tile)
shower_screen(10.2, 18.78, 11.28, 18.79, fluted, brass)
rain_shower(10.7, 18.3, 10.7, 17.9, brass)
box('shower niche', 9.56, 18.05, 9.58, 18.6, 1.0, 1.4, niche_glow)
toilet(9.55, 19.45, 0, flush_m=brass)
box('vanity 1', 11.0, 18.95, 11.28, 19.95, 0.45, 0.82, walnut, bevel=0.004)
box('vanity 1 top', 10.82, 18.93, 11.28, 19.97, 0.82, 0.85, travertine)
ball('basin 1', 11.0, 19.45, 0.92, 0.2, 0.2, 0.08, porcelain)
basin_tap(11.24, 19.45, 0.85, brass, 'E', 0.17, 0.3)
round_mirror(11.27, 19.45, 1.6, 0.32, 'E')
box('mirror 1 glow', 11.27, 19.1, 11.28, 19.8, 1.95, 1.96, led_soft)
towel_rail(9.56, 18.95, 19.25, 9.57, brass) if False else None
downlights([(10.4, 19.6), (10.7, 18.3)], 60)

# bath 2 (B4, ensuite): x 7.15..8.82, y 17.89..20.18, door from bedroom 1 on the west wall
cladding('bath 2 tiles', 7.15, 17.89, 8.82, 20.18, trav_tile, 0, 1.2, gaps=[('W', 18.51, 19.22)])
cladding('bath 2 paint', 7.15, 17.89, 8.82, 20.18, micro, 1.2, H, gaps=[('W', 18.51, 19.22)])
shower_screen(7.75, 18.7, 8.81, 18.71, fluted, brass)
rain_shower(8.3, 18.25, 8.3, 17.9, brass)
toilet(8.81, 19.55, 180, flush_m=brass)
box('vanity 2', 7.2, 19.7, 8.3, 20.17, 0.45, 0.8, walnut, bevel=0.004)
box('vanity 2 top', 7.18, 19.68, 8.32, 20.17, 0.8, 0.83, travertine)
ball('basin 2', 7.75, 19.93, 0.9, 0.19, 0.19, 0.075, porcelain)
basin_tap(7.75, 20.13, 0.83, brass, 'S', 0.16, 0.3)
round_mirror(7.75, 20.16, 1.6, 0.3, 'S')
downlights([(7.8, 19.2), (7.6, 19.9), (8.3, 18.25)], 80)

# ================================================================ BALCONY (B7): rattan lounge chairs, plants
for yy in (19.6, 23.8):
    lounge_chair(0.9, yy, 0, rattan_m, 0.78)
CUR[0] = C_FURN
cyl('balcony table', 0.9, 21.7, 0.0, 0.45, 0.25, walnut_h)
plant('trailing', 0.7, 18.4, 0.0, 0, 1.2)
plant('tall', 1.2, 25.0, 0.0, 300, 1.3)

# ================================================================ light, cameras, finish
sky(30, 160, 0.5)              # south window: midday sun coming in
portals()
PANOS = {'living': (12.35, 21.55), 'kitchen': (9.35, 21.95), 'bedroom1': (4.3, 20.55), 'bedroom2': (4.4, 22.75),
         'bath1': (10.35, 19.5), 'bath2': (7.75, 19.3), 'hall': (12.95, 19.2)}
for rid, (x, y) in PANOS.items():
    pano_camera(rid, x, y)
plan_camera((-0.1, 17.6, 14.25, 26.0))
photo = photo_camera(8.3, 21.4, 12.9, 24.8, 1.25, 17)
finish(OUT, W, SAMPLES, VIEW, SAVE, photo, exposure=-0.5)
