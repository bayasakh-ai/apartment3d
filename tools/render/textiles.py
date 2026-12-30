# Pictures and textile patterns for the lived-in details (our own drawings, no licence needed).
# python3 textiles.py  ->  writes into paintings/
import math
import numpy as np
import os, cv2
import cairocffi as cairo
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'paintings')
rgb = lambda h: tuple(int(h.lstrip('#')[i:i + 2], 16) / 255 for i in (0, 2, 4))
def canvas(w, h, bg):
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, w, h); c = cairo.Context(s); c.set_source_rgb(*rgb(bg)); c.paint(); return s, c
def save(name, s, seed=1, weave=0, mottle=7, blur=0):
    w, h = s.get_width(), s.get_height(); a = np.frombuffer(s.get_data(), np.uint8).reshape(h, s.get_stride() // 4, 4)[:, :w, :3].astype(np.float32)
    rng = np.random.default_rng(seed)
    if blur: a = cv2.GaussianBlur(a, (0, 0), blur)
    low = cv2.resize(rng.normal(0, 1, (h // 45 + 2, w // 45 + 2)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
    t = low * mottle * .6 + rng.normal(0, 1, (h, w)).astype(np.float32) * mottle * .5
    if weave: y, x = np.mgrid[0:h, 0:w]; t += np.sin(x * 2 * np.pi / weave) * np.sin(y * 2 * np.pi / weave) * 9
    cv2.imwrite(f'{OUT}/{name}.jpg', np.clip(a + t[:, :, None], 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90])

def ridge(rng, w, base, amp, rough=1.0):
    x = np.arange(0, w + 8, 8.); y = np.zeros_like(x)
    for k in range(1, 7): y += np.sin(x / w * 2 * math.pi * k * rng.uniform(.5, 1.1) + rng.uniform(0, 6.3)) * amp / k ** (1.3 / rough)
    return x, base + y
def layer(c, x, y, h, top, bot):
    g = cairo.LinearGradient(0, float(y.min()), 0, h); g.add_color_stop_rgb(0, *rgb(top)); g.add_color_stop_rgb(.7, *rgb(bot))
    c.move_to(0, h)
    for a, b in zip(x, y): c.line_to(float(a), float(b))
    c.line_to(float(x[-1]), h); c.close_path(); c.set_source(g); c.fill()
def ger(c, x, y, r, wall='#f3ece0', roof='#e4d8c5', door='#b5502f'):
    c.set_source_rgba(0, 0, 0, .16); c.save(); c.translate(x + r * .5, y); c.scale(1.7, .16); c.arc(0, 0, r, 0, 7); c.restore(); c.fill()
    c.set_source_rgb(*rgb(wall)); c.rectangle(x - r, y - r * .62, 2 * r, r * .62); c.fill()
    c.set_source_rgb(*rgb(roof)); c.move_to(x - r * 1.05, y - r * .6); c.curve_to(x - r * .7, y - r * 1.0, x - r * .3, y - r * 1.16, x, y - r * 1.18); c.curve_to(x + r * .3, y - r * 1.16, x + r * .7, y - r * 1.0, x + r * 1.05, y - r * .6); c.close_path(); c.fill()
    c.set_source_rgb(*rgb(door)); c.rectangle(x - r * .17, y - r * .5, r * .34, r * .5); c.fill()
    c.set_source_rgb(*rgb('#8a7355')); c.set_line_width(r * .045)
    for k in (.28, .46): c.move_to(x - r, y - r * k); c.line_to(x - r * .19, y - r * k); c.move_to(x + r * .19, y - r * k); c.line_to(x + r, y - r * k)
    c.stroke()
def steppe(name, w, h, sky, sun, hills, seed, gers, sunpos):
    rng = np.random.default_rng(seed); s, c = canvas(w, h, sky[0]); g = cairo.LinearGradient(0, 0, 0, h * .62)
    for i, q in enumerate(sky): g.add_color_stop_rgb(i / (len(sky) - 1), *rgb(q))
    c.set_source(g); c.paint(); c.set_source_rgb(*rgb(sun)); c.arc(w * sunpos[0], h * sunpos[1], h * .075, 0, 7); c.fill()
    n = len(hills)
    for i, (a, b) in enumerate(hills):
        x, y = ridge(rng, w, h * (.44 + .115 * i), h * (.05 - .005 * i), 1.5 if i < 2 else .7); layer(c, x, y, h, a, b)
        for gx, gi, r in gers:
            if gi == i: ger(c, w * gx, float(np.interp(w * gx, x, y)) + r * h * .55, r * h)
    save(name, s, seed, mottle=8, blur=.8)
steppe('steppe_dusk', 1800, 1100, ['#e9d6bd', '#efc9a0', '#e8ab7c'], '#f7e3bf', [('#b98d78', '#c99c80'), ('#a56a4d', '#b97f58'), ('#c08a55', '#cf9f68'), ('#8f5b39', '#a56d44'), ('#5f4330', '#6d4d36')], 11, [(.24, 3, .052), (.33, 3, .042), (.71, 2, .026)], (.7, .25))
steppe('steppe_morning', 1200, 1600, ['#dfe6e4', '#e9e6da', '#f0dfc6'], '#f2c98d', [('#9fb1b1', '#b3c0ba'), ('#7f9a92', '#97ab9c'), ('#a9ad86', '#bcbd96'), ('#83906a', '#97a37a'), ('#5d6b4c', '#6b7a57')], 5, [(.62, 3, .036), (.47, 3, .029)], (.3, .2))
# simple line drawings and shapes for a family picture wall
def lines(name, bg, draw, seed=2):
    s, c = canvas(1200, 1600, bg); c.set_line_cap(1); c.set_line_join(1); draw(c); save(name, s, seed, mottle=5, blur=.6)
def horse(c):
    # one continuous brush line: neck, back and legs of a grazing horse
    c.set_source_rgb(*rgb('#3b2c22')); c.set_line_width(15)
    c.move_to(330, 1000); c.curve_to(300, 900, 350, 800, 450, 730); c.curve_to(560, 660, 760, 700, 860, 690); c.curve_to(930, 690, 960, 760, 950, 830); c.curve_to(945, 900, 930, 960, 940, 1120); c.stroke()
    for a, b, d in ((560, 800, 1120), (610, 810, 1125), (880, 850, 1115)): c.move_to(a, b); c.curve_to(a + 12, b + 110, a - 16, b + 190, a + 4, d); c.stroke()
    c.move_to(560, 810); c.curve_to(680, 860, 780, 850, 880, 850); c.stroke(); c.move_to(330, 1000); c.curve_to(345, 1040, 390, 1040, 405, 1000); c.curve_to(430, 930, 470, 860, 560, 810); c.stroke()
    c.move_to(950, 740); c.curve_to(1010, 790, 1000, 900, 975, 960); c.stroke(); c.set_line_width(7)
    for k in range(7): c.move_to(385 + k * 22, 775 - k * 14); c.line_to(368 + k * 22, 838 - k * 12)
    c.stroke(); c.set_source_rgb(*rgb('#c9764a')); c.arc(860, 420, 120, 0, 7); c.fill(); c.set_source_rgb(*rgb('#3b2c22')); c.set_line_width(6); c.move_to(220, 1128); c.line_to(1000, 1128); c.stroke()
lines('line_horse', '#f3ece0', horse)
def waves(c):
    for i, col in enumerate(('#c9764a', '#d99e6a', '#8f9a7c', '#e6c79c', '#5f4a3a')):
        c.set_source_rgb(*rgb(col)); c.set_line_width(92); c.arc(600, 1240, 180 + i * 150, math.pi, 2 * math.pi); c.stroke()
lines('rainbow_earth', '#f5efe4', waves, 3)

# ---- textiles with Mongolian ornament
def horn(c, x, y, r, flip=1, vert=1):
    """a ram's-horn scroll (эвэр угалз)"""
    c.save(); c.translate(x, y); c.scale(flip, vert); c.move_to(0, r * 1.25); c.curve_to(0, r * .3, r * .1, -r * .8, r * .85, -r * .8)
    for k in range(1, 46):
        a = -math.pi / 2 + k / 45 * math.pi * 2.55; q = r * .62 * (1 - k / 45 * .74); c.line_to(r * .85 + math.cos(a) * q, -r * .18 + math.sin(a) * q)
    c.restore(); c.stroke()
def felt(name, bg, fg, line):
    s, c = canvas(1200, 1200, bg); c.set_line_cap(1)
    for col, w in ((line, 62), (fg, 44)):
        c.set_source_rgb(*rgb(col)); c.set_line_width(w)
        for f in (1, -1):
            for v in (1, -1): horn(c, 600, 600 + v * -190, 210, f, v)
        c.move_to(330, 600); c.line_to(870, 600); c.stroke()
    c.set_source_rgb(*rgb(fg)); c.set_line_width(16); c.rectangle(95, 95, 1010, 1010); c.stroke()
    save(name, s, 4, weave=9, mottle=10, blur=1)
felt('felt_rust', '#a8532f', '#efe2cc', '#7d3a1f'); felt('felt_cream', '#e9dfcd', '#8a5a3c', '#cdbb9f'); felt('felt_green', '#4f6350', '#e8dcc3', '#3a4a3b'); felt('felt_navy', '#2f3f57', '#d9c39a', '#222e41')
def key_rug(name, field, border, line, soft):
    """a wool rug with the hammer border (алхан хээ)"""
    W, H_ = 1800, 1860; s, c = canvas(W, H_, field); b = 170
    c.set_source_rgb(*rgb(border)); c.set_line_width(b); c.rectangle(b * .9, b * .9, W - 1.8 * b, H_ - 1.8 * b); c.stroke()
    c.set_source_rgb(*rgb(line)); c.set_line_width(15); c.set_line_cap(2); c.set_line_join(0)
    def run(n, L):
        u = L / n; k = b * .3
        for i in range(n):
            x = i * u; c.move_to(x, k); c.line_to(x + u * .5, k); c.line_to(x + u * .5, -k); c.line_to(x + u * .12, -k); c.line_to(x + u * .12, 0); c.line_to(x + u * .3, 0)
            c.move_to(x + u * .5, -k); c.line_to(x + u * .99, -k); c.line_to(x + u * .99, k); c.line_to(x + u * .66, k); c.line_to(x + u * .66, 0); c.line_to(x + u * .82, 0)
        c.stroke()
    for (x, y, a, L, n) in ((b * 1.7, b * .9, 0, W - 3.4 * b, 9), (W - b * 1.7, H_ - b * .9, math.pi, W - 3.4 * b, 9), (W - b * .9, b * 1.7, math.pi / 2, H_ - 3.4 * b, 9), (b * .9, H_ - b * 1.7, -math.pi / 2, H_ - 3.4 * b, 9)):
        c.save(); c.translate(x, y); c.rotate(a); run(n, L); c.restore()
    c.set_line_width(9)
    for q in (.28, 1.52): c.rectangle(b * q, b * q, W - 2 * b * q, H_ - 2 * b * q); c.stroke()
    c.set_source_rgb(*rgb(soft)); c.set_line_width(26); c.set_line_cap(1)
    for f in (1, -1):
        for v in (1, -1): horn(c, W / 2, H_ / 2 - v * 150, 170, f, v)
    save(name, s, 6, weave=7, mottle=11, blur=1.3)
key_rug('rug_oat', '#d9cfbd', '#d0c4af', '#ae977f', '#cfc2ac'); key_rug('rug_grey', '#c9c6c0', '#a9a59d', '#5a5751', '#b7b3ab')
def stripes(name, bg, bands):
    s, c = canvas(1200, 1200, bg)
    for a, w, col in bands: c.set_source_rgb(*rgb(col)); c.rectangle(0, a * 1200, 1200, w * 1200); c.fill()
    save(name, s, 7, weave=10, mottle=9, blur=1)
stripes('throw_camel', '#c39a6b', [(.05, .012, '#efe3cf'), (.08, .03, '#7a4a2c'), (.125, .012, '#efe3cf'), (.86, .012, '#efe3cf'), (.89, .03, '#7a4a2c'), (.935, .012, '#efe3cf')])
stripes('stripe_oat', '#e8dfcf', [(k * .125 + .03, .022, '#a9805c') for k in range(8)])
