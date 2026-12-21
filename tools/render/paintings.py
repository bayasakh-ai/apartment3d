# Original paintings for the apartment renders (our own work, free to use anywhere).
# python3 paintings.py  ->  writes paintings/*.jpg
import math, os, random
import numpy as np
import cairocffi as cairo
import cv2

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'paintings')
os.makedirs(OUT, exist_ok=True)


def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def canvas(w, h, bg):
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, w, h)
    c = cairo.Context(s)
    c.set_source_rgb(*rgb(bg)); c.paint()
    return s, c


def to_np(s):
    w, h = s.get_width(), s.get_height()
    a = np.frombuffer(s.get_data(), np.uint8).reshape(h, s.get_stride() // 4, 4)[:, :w, :3]
    return a[:, :, ::-1].copy()            # BGRA -> RGB order for cv2 (BGR) after flip below


def paper(img, rng, amount=10, canvas_weave=False):
    """Paint texture: low-frequency mottling + fine grain (+ optional canvas weave)."""
    h, w = img.shape[:2]
    low = cv2.resize(rng.normal(0, 1, (h // 40 + 2, w // 40 + 2)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
    fine = rng.normal(0, 1, (h, w)).astype(np.float32)
    t = low * amount * 0.6 + fine * amount * 0.35
    if canvas_weave:
        yy, xx = np.mgrid[0:h, 0:w]
        t += (np.sin(xx * 1.3) * np.sin(yy * 1.3)) * 3
    out = np.clip(img.astype(np.float32) + t[:, :, None], 0, 255).astype(np.uint8)
    return out


def save(name, s, rng, amount=10, weave=False, blur=0):
    a = to_np(s)
    if blur:
        a = cv2.GaussianBlur(a, (0, 0), blur)
    a = paper(a, rng, amount, weave)
    cv2.imwrite(os.path.join(OUT, name + '.jpg'), a[:, :, ::-1], [cv2.IMWRITE_JPEG_QUALITY, 90])


def wobble_path(c, pts, rng, jitter=3):
    c.move_to(*pts[0])
    for p in pts[1:]:
        c.line_to(p[0] + rng.uniform(-jitter, jitter), p[1] + rng.uniform(-jitter, jitter))


def brushy_fill(c, path_fn, color, rng, layers=6, alpha=0.22, spread=4):
    """Fill a shape several times with small offsets and low alpha, like layered gouache."""
    for k in range(layers):
        c.save()
        c.translate(rng.uniform(-spread, spread), rng.uniform(-spread, spread))
        path_fn()
        c.set_source_rgba(*color, alpha + (0.6 if k == 0 else 0))
        c.fill()
        c.restore()


# ---------------------------------------------------------------- 1. Nordic hills (landscape)
def hills(seed=1):
    rng = np.random.default_rng(seed); R = random.Random(seed)
    W, H = 1600, 1200
    s, c = canvas(W, H, '#efe7da')
    # sky gradient
    g = cairo.LinearGradient(0, 0, 0, H * 0.6)
    g.add_color_stop_rgb(0, *rgb('#dfe3df')); g.add_color_stop_rgb(1, *rgb('#f1e6d4'))
    c.set_source(g); c.rectangle(0, 0, W, H); c.fill()
    # pale sun
    brushy_fill(c, lambda: c.arc(W * 0.68, H * 0.3, 95, 0, 2 * math.pi), rgb('#e9c9a0'), R, 5, 0.25, 3)
    bands = ['#a9b9b6', '#8fa39b', '#c7b49a', '#6f8578', '#b98e6e', '#4f6259']
    for i, col in enumerate(bands):
        base = H * (0.42 + i * 0.1)
        amp = 60 + i * 12
        ph = R.uniform(0, 6)
        def shape(base=base, amp=amp, ph=ph, i=i):
            c.move_to(0, H)
            for x in range(0, W + 41, 40):
                y = base - amp * math.sin(x / (300 + i * 50) + ph) - 0.4 * amp * math.sin(x / 130 + ph * 2)
                c.line_to(x, y)
            c.line_to(W, H); c.close_path()
        brushy_fill(c, shape, rgb(col), R, 6, 0.2, 5)
    # tiny trees on the dark front hill
    for k in range(14):
        x = R.uniform(60, W - 60); y = H * 0.9 - 40 * math.sin(x / 550) + R.uniform(-8, 20)
        hgt = R.uniform(40, 85)
        c.move_to(x, y - hgt); c.line_to(x - hgt * 0.22, y); c.line_to(x + hgt * 0.22, y); c.close_path()
        c.set_source_rgba(*rgb('#33433c'), 0.85); c.fill()
    save('hills', s, rng, 9, True, 1.2)


# ---------------------------------------------------------------- 2. Arches (soft abstract shapes)
def arches(seed=2, pal=('#eee5d8', '#c9714d', '#e2b66b', '#8a9a88', '#2f2a26'), name='arches'):
    rng = np.random.default_rng(seed); R = random.Random(seed)
    W, H = 1200, 1600
    s, c = canvas(W, H, pal[0])
    def arch(x, y, w, h):
        c.move_to(x, y + h); c.line_to(x, y + w / 2)
        c.arc(x + w / 2, y + w / 2, w / 2, math.pi, 2 * math.pi)
        c.line_to(x + w, y + h); c.close_path()
    brushy_fill(c, lambda: arch(180, 520, 520, 820), rgb(pal[1]), R, 6, 0.22, 4)
    brushy_fill(c, lambda: c.arc(820, 420, 170, 0, 2 * math.pi), rgb(pal[2]), R, 6, 0.22, 4)
    brushy_fill(c, lambda: c.rectangle(560, 980, 460, 380), rgb(pal[3]), R, 6, 0.22, 4)
    # thin line accent
    c.set_line_width(7); c.set_source_rgba(*rgb(pal[4]), 0.9)
    wobble_path(c, [(150, 1430), (1050, 1430)], R, 1.5); c.stroke()
    c.arc(440, 930, 120, math.pi, 2 * math.pi); c.stroke()
    save(name, s, rng, 10, True, 1.0)


# ---------------------------------------------------------------- 3. Botanical line drawing
def leaves(seed=3, ink='#262420', bg='#f3eee4', name='leaves'):
    rng = np.random.default_rng(seed); R = random.Random(seed)
    W, H = 1200, 1600
    s, c = canvas(W, H, bg)
    c.set_line_cap(cairo.LINE_CAP_ROUND)
    c.set_line_width(5); c.set_source_rgba(*rgb(ink), 0.92)
    # stem
    stem = [(600 + 60 * math.sin(t / 3), 1450 - t * 75) for t in range(0, 15)]
    c.move_to(*stem[0])
    for p in stem[1:]:
        c.line_to(*p)
    c.stroke()
    for i, (x, y) in enumerate(stem[1:-1]):
        side = 1 if i % 2 else -1
        L = 260 - i * 12
        ang = math.radians(-35 if side > 0 else -145) + R.uniform(-0.2, 0.2)
        tx, ty = x + L * math.cos(ang), y + L * math.sin(ang)
        nx, ny = -(ty - y) / L, (tx - x) / L
        wdt = L * 0.28
        c.move_to(x, y)
        c.curve_to(x + (tx - x) * 0.3 + nx * wdt, y + (ty - y) * 0.3 + ny * wdt, tx + nx * wdt * 0.3, ty + ny * wdt * 0.3, tx, ty)
        c.curve_to(tx - nx * wdt * 0.3, ty - ny * wdt * 0.3, x + (tx - x) * 0.3 - nx * wdt, y + (ty - y) * 0.3 - ny * wdt, x, y)
        c.stroke()
        c.set_line_width(3)
        c.move_to(x, y); c.line_to(x + (tx - x) * 0.85, y + (ty - y) * 0.85); c.stroke()
        c.set_line_width(5)
    # a soft colour wash behind
    s2, c2 = canvas(W, H, bg)
    a = to_np(s)
    wash = np.zeros_like(a)
    cv2.circle(wash, (720, 600), 330, (0, 0, 0), -1)
    save(name, s, rng, 6, False, 0.6)


# ---------------------------------------------------------------- 4. Blue brush strokes
def strokes(seed=4, cols=('#7f97a8', '#c9d3d6', '#2f3e4a', '#d8b58c'), bg='#f1ede6', name='strokes'):
    rng = np.random.default_rng(seed); R = random.Random(seed)
    W, H = 1600, 1200
    s, c = canvas(W, H, bg)
    c.set_line_cap(cairo.LINE_CAP_ROUND)
    for k in range(9):
        col = cols[k % len(cols)]
        y = 250 + k * 85 + R.uniform(-30, 30)
        x0 = R.uniform(150, 500); x1 = R.uniform(900, 1450)
        width = R.uniform(40, 110)
        for b in range(14):         # dry-brush bristles
            c.set_line_width(width / 10 * R.uniform(0.6, 1.4))
            c.set_source_rgba(*rgb(col), R.uniform(0.35, 0.8))
            off = (b - 7) * width / 14
            c.move_to(x0 + R.uniform(0, 40), y + off)
            c.curve_to((x0 + x1) / 2, y + off - 40 + R.uniform(-10, 10), (x0 + x1) / 2 + 100, y + off + 30, x1 - R.uniform(0, 120), y + off + R.uniform(-15, 15))
            c.stroke()
    save(name, s, rng, 8, True, 0.8)


# ---------------------------------------------------------------- 5. Mid-century shapes (for D)
def midcentury(seed=5):
    rng = np.random.default_rng(seed); R = random.Random(seed)
    W, H = 1200, 1600
    s, c = canvas(W, H, '#efe4cf')
    teal, mustard, rust, olive, ink = rgb('#1f6f6b'), rgb('#d89b2b'), rgb('#b4532a'), rgb('#7d7d3a'), rgb('#232020')
    brushy_fill(c, lambda: (c.move_to(150, 1400), c.arc(600, 1400, 450, math.pi, 2 * math.pi), c.close_path()), teal, R, 5, 0.25, 3)
    brushy_fill(c, lambda: c.arc(760, 480, 210, 0, 2 * math.pi), mustard, R, 5, 0.25, 3)
    brushy_fill(c, lambda: (c.move_to(220, 300), c.line_to(520, 300), c.line_to(220, 860), c.close_path()), rust, R, 5, 0.25, 3)
    brushy_fill(c, lambda: c.rectangle(640, 820, 330, 120), olive, R, 5, 0.25, 3)
    c.set_line_width(6); c.set_source_rgba(*ink, 0.9)
    for k in range(6):
        c.move_to(250 + k * 140, 1080); c.line_to(250 + k * 140, 1160); c.stroke()
    c.arc(760, 480, 270, math.radians(200), math.radians(320)); c.stroke()
    save('midcentury', s, rng, 9, True, 0.8)


def midcentury2(seed=6):
    rng = np.random.default_rng(seed); R = random.Random(seed)
    W, H = 1600, 1200
    s, c = canvas(W, H, '#f0e6d2')
    cols = [rgb(h) for h in ('#1f6f6b', '#d89b2b', '#b4532a', '#e9d8b8', '#232020')]
    for k in range(7):
        x = 160 + k * 200
        hgt = R.uniform(350, 800)
        col = cols[k % 4]
        brushy_fill(c, lambda x=x, hgt=hgt: (c.rectangle(x, 1000 - hgt + 80, 120, hgt - 80), c.new_sub_path(), c.arc(x + 60, 1000 - hgt + 80, 60, math.pi, 2 * math.pi)), col, R, 4, 0.25, 3)
    c.set_line_width(8); c.set_source_rgba(*cols[4], 0.9)
    c.move_to(110, 1000); c.line_to(1490, 1000); c.stroke()
    brushy_fill(c, lambda: c.arc(1300, 230, 90, 0, 2 * math.pi), cols[1], R, 4, 0.25, 3)
    save('midcentury2', s, rng, 9, True, 0.8)


# ---------------------------------------------------------------- 6. Hotel: dark sea + gold horizon, dark abstract with gold line
def nightsea(seed=7):
    rng = np.random.default_rng(seed); R = random.Random(seed)
    W, H = 1600, 1100
    s, c = canvas(W, H, '#1a2233')
    g = cairo.LinearGradient(0, 0, 0, H)
    g.add_color_stop_rgb(0, *rgb('#141b29')); g.add_color_stop_rgb(0.52, *rgb('#3b4659')); g.add_color_stop_rgb(0.56, *rgb('#c9a46a'))
    g.add_color_stop_rgb(0.6, *rgb('#24314a')); g.add_color_stop_rgb(1, *rgb('#0f1520'))
    c.set_source(g); c.rectangle(0, 0, W, H); c.fill()
    c.set_line_cap(cairo.LINE_CAP_ROUND)
    for k in range(260):                       # wave strokes
        y = H * 0.6 + (k / 260) ** 1.6 * H * 0.4
        x = R.uniform(-100, W)
        L = R.uniform(60, 260) * (1 + y / H)
        c.set_line_width(R.uniform(2, 6) * (0.5 + y / H))
        lum = R.uniform(0.15, 0.45)
        c.set_source_rgba(0.55 * lum + 0.2, 0.6 * lum + 0.2, 0.75 * lum + 0.25, R.uniform(0.15, 0.4))
        c.move_to(x, y); c.line_to(x + L, y + R.uniform(-3, 3)); c.stroke()
    for k in range(40):                        # gold glints near the horizon
        y = H * R.uniform(0.565, 0.68); x = W * 0.5 + R.gauss(0, 220)
        c.set_line_width(R.uniform(2, 4)); c.set_source_rgba(*rgb('#e2c088'), R.uniform(0.3, 0.8))
        c.move_to(x, y); c.line_to(x + R.uniform(20, 70), y); c.stroke()
    save('nightsea', s, rng, 7, True, 1.0)


def goldline(seed=8):
    rng = np.random.default_rng(seed); R = random.Random(seed)
    W, H = 1200, 1600
    s, c = canvas(W, H, '#20283a')
    brushy_fill(c, lambda: c.arc(560, 720, 380, 0, 2 * math.pi), rgb('#2e3a52'), R, 6, 0.2, 6)
    brushy_fill(c, lambda: c.rectangle(0, 1080, W, 520), rgb('#151b28'), R, 6, 0.2, 6)
    brushy_fill(c, lambda: (c.move_to(560, 340), c.arc(560, 720, 380, -math.pi / 2, math.pi / 2), c.close_path()), rgb('#3d4b66'), R, 6, 0.2, 6)
    c.set_line_width(7); c.set_source_rgba(*rgb('#cfa962'), 0.95)
    c.move_to(140, 1080); c.line_to(1060, 1080); c.stroke()
    c.set_line_width(4); c.arc(560, 720, 440, math.radians(195), math.radians(345)); c.stroke()
    save('goldline', s, rng, 7, True, 0.8)


if __name__ == '__main__':
    hills(); arches(); leaves(); strokes(); midcentury(); midcentury2(); nightsea(); goldline()
    arches(12, ('#f2ece2', '#9fb3c0', '#d9c2a4', '#c98a6a', '#2f2a26'), 'arches_blue')
    arches(22, ('#efe4cf', '#1f6f6b', '#d89b2b', '#b4532a', '#232020'), 'arches_mc')
    strokes(9, ('#b8945a', '#3b4a66', '#1a2233', '#8a95a8'), '#ebe6dc', 'strokes_navy')
    print('written to', OUT)
