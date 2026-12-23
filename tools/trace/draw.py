# python3 draw.py plan.json out.png [px per metre]
import json, sys, zlib
from PIL import Image, ImageDraw
p = json.load(open(sys.argv[1])); K = int(sys.argv[3]) if len(sys.argv) > 3 else 46
A = p['walls'] + p['windows']; W = int(max(r['x1'] for r in A) * K) + 10; H = int(max(r['y1'] for r in A) * K) + 10
im = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(im)
R = lambda r, c: r['x1'] - r['x0'] > .02 and r['y1'] - r['y0'] > .02 and d.rectangle([r['x0'] * K + 5, r['y0'] * K + 5, r['x1'] * K + 4, r['y1'] * K + 4], fill=c)
for m in p['rooms']:
    h = zlib.crc32(m['id'].encode()); c = (170 + h % 70, 170 + (h >> 8) % 70, 170 + (h >> 16) % 70) if m['unit'] else (150, 225, 150)
    for r in m['rects']: R(r, c)
for r in p['solids']: R(r, (120, 120, 120))
for r in p['walls']: R(r, (20, 20, 20))
for r in p['windows']: R(r, (60, 130, 255))
for r in p.get('doors', []): R(r, (255, 120, 30))
c = p.get('core')
if c:
    for l in c['lifts']: R(l['shaft'], (255, 180, 220))
    R(c['stairs'], (250, 240, 170))
im.save(sys.argv[2])
