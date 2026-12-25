# Writes the outlines of the roof letters to src/data/real/sign.json (cap height 1). The typeface is Libre Bodoni Bold
# (SIL OFL), close to the developer's lettering; replace with their artwork once we get the original logo file.
#   python3 make_sign.py LibreBodoni-Bold.ttf
import json, sys
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
f = TTFont(sys.argv[1]); gs = f.getGlyphSet(); cm = f.getBestCmap(); cap = f['OS/2'].sCapHeight
x, out = 0, []
for ch in 'DELGEREKH':
    g = cm[ord(ch)]; pen = DecomposingRecordingPen(gs); gs[g].draw(pen); cur = None
    P = lambda p: (p[0] + x, p[1])
    for op, a in pen.value:
        if op == 'moveTo': cur = [P(a[0])]; out.append(cur)
        elif op == 'lineTo': cur.append(P(a[0]))
        elif op == 'qCurveTo':
            pts = [P(p) for p in a]; ctrl, end = pts[:-1], pts[-1]
            for i, c in enumerate(ctrl):
                e = end if i == len(ctrl) - 1 else ((c[0] + ctrl[i + 1][0]) / 2, (c[1] + ctrl[i + 1][1]) / 2); s = cur[-1]
                for k in range(1, 6):
                    t = k / 5; cur.append(((1 - t) ** 2 * s[0] + 2 * t * (1 - t) * c[0] + t * t * e[0], (1 - t) ** 2 * s[1] + 2 * t * (1 - t) * c[1] + t * t * e[1]))
        elif op == 'curveTo':
            s = cur[-1]; b, c, e = map(P, a)
            for k in range(1, 9):
                t = k / 8; u = 1 - t; cur.append(tuple(u ** 3 * s[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t ** 3 * e[i] for i in (0, 1)))
    x += gs[g].width + cap * .09
clean = []
for c in out:
    d = [c[0]]
    for p in c[1:]:
        if abs(p[0] - d[-1][0]) + abs(p[1] - d[-1][1]) > 1: d.append(p)
    if abs(d[0][0] - d[-1][0]) + abs(d[0][1] - d[-1][1]) <= 1: d.pop()
    clean.append(d)
x0, x1 = min(p[0] for c in clean for p in c), max(p[0] for c in clean for p in c)
json.dump({'width': round((x1 - x0) / cap, 4), 'loops': [[[round((p[0] - (x0 + x1) / 2) / cap, 4), round(p[1] / cap, 4)] for p in c] for c in clean]}, open('src/data/real/sign.json', 'w'), separators=(',', ':'))
print('width', (x1 - x0) / cap, len(clean), sum(map(len, clean)))
