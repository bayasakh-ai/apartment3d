# Prints the tours.ts entry for a rendered apartment: arrows (hotspots) between rooms are computed from the
# 360 camera positions and the doorways, the plan dots from the top-down camera bounds.
# All 360 cameras face east; in the image u = 0.5 is east and u grows clockwise (south is u = 0.75).
import math, json

CAM_Z, ARROW_Z = 1.4, 0.95
PLAN = (21.15, 1.05, 30.55, 10.45)
ROOMS = {  # id: (Mongolian, English, camera x, y, look-at x, y)
    'living': ('Зочны өрөө', 'Living room', 27.4, 8.6, 24.5, 7.6),
    'kitchen': ('Гал тогоо, хоолны хэсэг', 'Kitchen & dining', 22.95, 4.85, 24.1, 3.8),
    'bedroom': ('Унтлагын өрөө', 'Bedroom', 26.35, 3.05, 27.05, 4.5),
    'bath': ('Ариун цэврийн өрөө', 'Bathroom', 23.0, 7.35, 23.97, 6.9),
    'hall': ('Үүдний өрөө', 'Entrance hall', 22.95, 8.9, 26.0, 8.8),
}
DOORS = [('living', 'hall', 23.95, 8.85), ('living', 'kitchen', 24.75, 5.6), ('kitchen', 'bedroom', 25.45, 4.4), ('hall', 'bath', 22.9, 8.0)]


def uv(cx, cy, tx, ty, tz=ARROW_Z):
    dx, dy = tx - cx, ty - cy
    u = (0.5 + math.atan2(dy, dx) / (2 * math.pi)) % 1
    v = 0.5 + math.atan2(CAM_Z - tz, math.hypot(dx, dy)) / math.pi
    return round(u, 4), round(v, 4)


def scenes():
    out = []
    for rid, (mn, en, x, y, lx, ly) in ROOMS.items():
        hs = []
        for a, b, dx, dy in DOORS:
            if rid in (a, b):
                to = b if rid == a else a
                u, v = uv(x, y, dx, dy)
                hs.append(f"{{ to: '{to}', u: {u}, v: {v} }}")
        su = uv(x, y, lx, ly, CAM_Z)[0]
        px, py = (x - PLAN[0]) / (PLAN[2] - PLAN[0]), (y - PLAN[1]) / (PLAN[3] - PLAN[1])
        out.append(f"""    {{
      id: '{rid}',
      name: t('{mn}', '{en}'),
      image: '/tours/render-e/{rid}.jpg',
      startU: {su},
      plan: {{ x: {px:.3f}, y: {py:.3f} }},
      hotspots: [{', '.join(hs)}],
    }},""")
    return '\n'.join(out)


if __name__ == '__main__':
    print(scenes())
