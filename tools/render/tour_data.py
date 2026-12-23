# Prints the scenes block of a rendered tour for src/content/tours.ts:
#   python3 tour_data.py render-a
# Arrows (hotspots) between rooms are computed from the 360 camera positions and the doorway points;
# plan dots from the top-down camera bounds. All 360 cameras face east: in the image u = 0.5 is east
# and u grows clockwise (south is u = 0.75).
import math, sys

CAM_Z, ARROW_Z = 1.4, 0.95

TOURS = {
    'render-e': {
        'plan': (21.15, 1.05, 30.55, 10.45),
        'rooms': {  # id: (Mongolian, English, camera x, y, look-at x, y)
            'living': ('Зочны өрөө', 'Living room', 26.95, 8.45, 26.5, 6.2),
            'kitchen': ('Гал тогоо, хоолны хэсэг', 'Kitchen & dining', 22.95, 4.7, 24.1, 3.8),
            'bedroom': ('Унтлагын өрөө', 'Bedroom', 25.95, 2.98, 27.1, 4.9),
            'bath': ('Ариун цэврийн өрөө', 'Bathroom', 22.95, 7.2, 23.97, 6.9),
            'hall': ('Үүдний өрөө', 'Entrance hall', 22.95, 8.9, 26.0, 8.8),
        },
        # (room a, room b, point seen from a, point seen from b); None = the other camera (open plan)
        'links': [('living', 'hall', (23.95, 8.85), (23.95, 8.85)), ('living', 'kitchen', (24.75, 5.6), (24.75, 5.6)),
                  ('kitchen', 'bedroom', (25.45, 4.4), (25.45, 4.4)), ('hall', 'bath', (22.9, 8.0), (22.9, 8.0))],
    },
    'render-a': {
        'plan': (-0.1, 9.35, 14.25, 17.95),
        'rooms': {
            'living': ('Зочны өрөө', 'Living room', 8.0, 13.35, 8.6, 10.5),
            'kitchen': ('Гал тогоо, хоолны хэсэг', 'Kitchen & dining', 11.0, 14.6, 10.9, 11.6),
            'bedroom2': ('Том унтлагын өрөө', 'Main bedroom', 3.75, 11.55, 6.4, 11.45),
            'bedroom1': ('Унтлагын өрөө', 'Bedroom', 3.8, 14.95, 3.4, 17.0),
            'bath1': ('Ариун цэврийн өрөө', 'Bathroom', 8.1, 16.65, 8.0, 17.6),
            'bath2': ('Ариун цэврийн өрөө 2', 'Ensuite bathroom', 5.75, 16.35, 6.2, 15.3),
        },
        'links': [('living', 'kitchen', None, None), ('living', 'bedroom2', (6.4, 13.55), (6.4, 13.45)),
                  ('living', 'bedroom1', (5.05, 14.47), (5.05, 14.47)), ('living', 'bath1', (8.05, 15.82), (8.05, 15.82)),
                  ('kitchen', 'bath1', (8.05, 15.82), (8.05, 15.82)), ('bedroom1', 'bath2', (5.05, 16.5), (5.05, 16.5))],
    },
    'render-b': {
        'plan': (-0.1, 17.6, 14.25, 26.0),
        'rooms': {
            'living': ('Зочны өрөө', 'Living room', 12.35, 21.55, 12.9, 24.6),
            'kitchen': ('Гал тогоо, хоолны хэсэг', 'Kitchen & dining', 9.35, 21.95, 7.5, 23.9),
            'bedroom1': ('Том унтлагын өрөө', 'Main bedroom', 4.3, 20.55, 4.3, 18.0),
            'bedroom2': ('Унтлагын өрөө', 'Bedroom', 4.4, 22.75, 4.5, 25.4),
            'bath1': ('Ариун цэврийн өрөө', 'Bathroom', 10.35, 19.5, 11.29, 19.45),
            'bath2': ('Ариун цэврийн өрөө 2', 'Ensuite bathroom', 7.75, 19.3, 7.75, 20.18),
            'hall': ('Үүдний өрөө', 'Entrance hall', 12.95, 19.2, 12.9, 22.0),
        },
        'links': [('living', 'kitchen', None, None), ('living', 'hall', (12.9, 20.4), (12.9, 20.4)),
                  ('kitchen', 'bath1', (10.0, 20.35), (10.0, 20.35)), ('kitchen', 'bedroom1', (5.6, 20.6), (5.6, 21.1)),
                  ('kitchen', 'bedroom2', (6.4, 21.62), (6.4, 21.85)), ('bedroom1', 'bath2', (7.0, 18.86), (7.0, 18.86))],
    },
    'render-c': {
        'plan': (13.75, 17.55, 19.3, 27.25),
        'rooms': {
            'living': ('Зочны өрөө, унтлагын хэсэг', 'Living & sleeping area', 15.9, 23.3, 14.1, 24.0),
            'kitchen': ('Гал тогоо, хоолны хэсэг', 'Kitchen & dining', 16.85, 21.4, 14.1, 21.8),
            'bath': ('Ариун цэврийн өрөө', 'Bathroom', 15.75, 19.3, 16.18, 17.9),
            'hall': ('Үүдний өрөө', 'Entrance hall', 17.95, 19.35, 18.1, 21.0),
        },
        'links': [('living', 'kitchen', None, None), ('kitchen', 'bath', (16.2, 20.05), (16.2, 20.05)),
                  ('kitchen', 'hall', (18.15, 20.1), (18.15, 20.1))],
    },
    'render-d': {
        'plan': (21.15, 9.5, 30.35, 18.1),
        'rooms': {
            'living': ('Зочны өрөө', 'Living room', 26.9, 14.6, 26.6, 13.8),
            'kitchen': ('Гал тогоо, хоолны хэсэг', 'Kitchen & dining', 22.85, 15.55, 21.6, 16.2),
            'bedroom': ('Унтлагын өрөө', 'Bedroom', 26.95, 12.45, 27.1, 10.0),
            'bath': ('Ариун цэврийн өрөө', 'Bathroom', 23.35, 13.3, 23.07, 12.4),
            'hall': ('Үүдний өрөө', 'Entrance hall', 24.3, 11.0, 24.3, 12.8),
        },
        'links': [('living', 'kitchen', None, None), ('living', 'hall', (24.85, 12.9), (24.9, 13.3)),
                  ('hall', 'bedroom', (25.55, 12.25), (25.5, 12.4)), ('hall', 'bath', (24.05, 12.8), (24.05, 12.95))],
    },
    'render-f': {
        'plan': (13.75, 0.15, 21.7, 9.9),
        'rooms': {
            'living': ('Зочны өрөө', 'Living room', 18.35, 4.7, 16.9, 3.9),
            'kitchen': ('Гал тогоо, хоолны хэсэг', 'Kitchen & dining', 20.2, 5.15, 21.34, 5.6),
            'bedroom': ('Унтлагын өрөө, хувцасны хэсэг', 'Bedroom & dressing area', 16.15, 3.55, 14.9, 4.3),
            'bath2': ('Ариун цэврийн өрөө 2', 'Ensuite bathroom', 15.25, 8.2, 15.55, 9.6),
            'bath1': ('Ариун цэврийн өрөө', 'Bathroom', 18.2, 8.35, 17.75, 9.6),
            'hall': ('Үүдний өрөө', 'Entrance hall', 20.45, 8.75, 21.34, 8.6),
        },
        'links': [('living', 'kitchen', None, None), ('living', 'bedroom', (16.76, 7.05), (16.76, 7.05)),
                  ('living', 'bath1', (18.18, 7.75), (18.18, 7.75)), ('kitchen', 'hall', (20.4, 7.75), (20.4, 7.75)),
                  ('bedroom', 'bath2', (15.29, 7.7), (15.29, 7.7))],
    },
}


def uv(cx, cy, tx, ty, tz=ARROW_Z):
    dx, dy = tx - cx, ty - cy
    u = (0.5 + math.atan2(dy, dx) / (2 * math.pi)) % 1
    v = 0.5 + math.atan2(CAM_Z - tz, math.hypot(dx, dy)) / math.pi
    return round(u, 4), round(v, 4)


def scenes(tour_id):
    T = TOURS[tour_id]
    b = T['plan']
    out = []
    for rid, (mn, en, x, y, lx, ly) in T['rooms'].items():
        hs = []
        for a, bb, pa, pb in T['links']:
            if rid not in (a, bb):
                continue
            to = bb if rid == a else a
            pt = pa if rid == a else pb
            if pt is None:
                tx, ty = T['rooms'][to][2], T['rooms'][to][3]
            else:
                tx, ty = pt
            u, v = uv(x, y, tx, ty)
            hs.append(f"{{ to: '{to}', u: {u}, v: {v} }}")
        su = uv(x, y, lx, ly, CAM_Z)[0]
        px, py = (x - b[0]) / (b[2] - b[0]), (y - b[1]) / (b[3] - b[1])
        out.append(f"""    {{
      id: '{rid}',
      name: t('{mn}', '{en}'),
      image: '/tours/{tour_id}/{rid}.jpg',
      startU: {su},
      plan: {{ x: {px:.3f}, y: {py:.3f} }},
      hotspots: [{', '.join(hs)}],
    }},""")
    return '\n'.join(out)


if __name__ == '__main__':
    print(scenes(sys.argv[1] if len(sys.argv) > 1 else 'render-e'))
