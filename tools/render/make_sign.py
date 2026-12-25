# Writes the outlines of the roof sign to src/data/real/sign.json, after the developer's advert: the tall name with
# APARTMENT across the K and H, and the slogan under it. One unit is the height of the name's capitals, y 0 the bottom.
# Typefaces (both SIL OFL, close to the advert): Playfair Display 500 and Montserrat 600. Replace the outlines with the
# developer's artwork once we get the original logo file.
#   python3 make_sign.py <folder with the @fontsource packages playfair-display and montserrat>
import json, sys
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from shapely import affinity
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
R = sys.argv[1]
class Face:
    def __init__(s, *parts):
        s.f = [TTFont(f'{R}/{p[0]}/package/files/{p[0]}-{p[1]}-{p[2]}-normal.woff2') for p in parts]
    def glyph(s, ch):
        """outline of one letter (capital height 1) and its width"""
        for f in s.f:
            g = f.getBestCmap().get(ord(ch))
            if not g: continue
            gs, cap = f.getGlyphSet(), f['OS/2'].sCapHeight; pen = DecomposingRecordingPen(gs); gs[g].draw(pen); loops = []
            for op, a in pen.value:
                if op == 'moveTo': cur = [a[0]]; loops.append(cur)
                elif op == 'lineTo': cur.append(a[0])
                elif op == 'qCurveTo':
                    ctrl, end = a[:-1], a[-1]
                    for i, c in enumerate(ctrl):
                        e = end if i == len(ctrl) - 1 else ((c[0] + ctrl[i + 1][0]) / 2, (c[1] + ctrl[i + 1][1]) / 2); q = cur[-1]
                        for k in range(1, 7):
                            t = k / 6; cur.append(tuple((1 - t) ** 2 * q[j] + 2 * t * (1 - t) * c[j] + t * t * e[j] for j in (0, 1)))
                elif op == 'curveTo':
                    q = cur[-1]; b, c, e = a
                    for k in range(1, 9):
                        t = k / 8; u = 1 - t; cur.append(tuple(u ** 3 * q[j] + 3 * u * u * t * b[j] + 3 * u * t * t * c[j] + t ** 3 * e[j] for j in (0, 1)))
            area = lambda l: sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(l, l[1:] + l[:1]))
            solid = unary_union([Polygon(l).buffer(0) for l in loops if area(l) < 0]); holes = [Polygon(l).buffer(0) for l in loops if area(l) > 0]
            return affinity.scale(solid.difference(unary_union(holes)) if holes else solid, 1 / cap, 1 / cap, origin=(0, 0)), gs[g].width / cap
        raise SystemExit('no letter ' + ch)
def line(face, text, track, own={}):
    x, out = 0, []
    for ch in text:
        if ch == ' ': x += .42; continue
        g, w = own[ch] if ch in own else face.glyph(ch)
        out.append(affinity.translate(g, x)); x += w + track
    return out
name = [affinity.scale(g, .8, 1, origin=(0, 0)) for g in line(Face(('playfair-display', 'latin', 500)), 'DELGEREKH', .045)]
x0, x1 = name[0].bounds[0], name[-1].bounds[2]; W = x1 - x0
# APARTMENT in a gap across the K and the H
k0 = name[-2].bounds[0]; small = Face(('montserrat', 'latin', 700)); ap = unary_union(line(small, 'APARTMENT', .1)); a = ap.bounds
z = (x1 - k0 + .02) / (a[2] - a[0]); h = z * (a[3] - a[1]); ap = affinity.translate(affinity.scale(ap, z, z, origin=(a[0], a[1])), k0 - .01 - a[0], .47 - h / 2 - a[1])
gap = box(k0 - .1, .47 - h / 2 - .055, x1 + .1, .47 + h / 2 + .055)
name = unary_union(name[:-2] + [g.difference(gap) for g in name[-2:]])
# the slogan, with the open triangles of the advert for D and L
def tri(foot):
    t = .19; o = Polygon([(0, 0), (.4, 1), (.6, 1), (1, 0)])
    cut = Polygon([(.29, .17), (.5, .74), (.71, .17)]) if foot else Polygon([(.21, 0), (.5, .74), (.79, 0)])
    return affinity.translate(affinity.scale(o.difference(cut), .98, 1, origin=(0, 0)), .03), 1.04
mon = Face(('montserrat', 'cyrillic', 600), ('montserrat', 'cyrillic-ext', 600), ('montserrat', 'latin', 600))
sl = unary_union(line(mon, 'ДЭВЖИН ДЭЭШЛЭХИЙН ҮНДЭС', .09, {'Д': tri(True), 'Л': tri(False)})); b = sl.bounds; z = W * .9 / (b[2] - b[0])
sl = affinity.translate(affinity.scale(sl, z, z, origin=(b[0], 0)), x0 + W * .05 - b[0], 0)
up = z + .24
allp = [affinity.translate(name, 0, up), affinity.translate(ap, 0, up), sl]
grow = lambda ds, tol: [p for g, d in zip(allp, ds) for p in (lambda m: getattr(m, 'geoms', [m]))(g.buffer(d, join_style=2, mitre_limit=2).simplify(tol))]
r = lambda ring: [[round(x - (x0 + x1) / 2, 4), round(y, 4)] for x, y in list(ring.coords)[:-1]]
pack = lambda ps: [[r(p.exterior)] + [r(i) for i in p.interiors] for p in ps if p.area > 2e-4]
out = {'width': round(W, 4), 'height': round(up + 1, 4), 'rail': round(z + .1, 4), 'face': pack(grow((.013, .004, .002), .0012)), 'body': pack(grow((.034, .014, .016), .002))}
json.dump(out, open('src/data/real/sign.json', 'w'), separators=(',', ':'))
print('width', W, 'height', up + 1, 'slogan', z, 'apartment', h)
from PIL import Image, ImageDraw
S = 220; im = Image.new('RGB', (int(W * S) + 80, int((up + 1) * S) + 80), '#d8cfc0'); d = ImageDraw.Draw(im)
for layer, col in (('body', '#3a2106'), ('face', '#ffcc12')):
    for p in out[layer]:
        m = Image.new('L', im.size); q = ImageDraw.Draw(m)
        for i, l in enumerate(p): q.polygon([(x * S + im.width / 2, im.height - 40 - y * S) for x, y in l], fill=0 if i else 255)
        im.paste(col, mask=m)
im.save('/tmp/sign.png')
