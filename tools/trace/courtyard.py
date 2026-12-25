# Outlines of the courtyard from the cleaned site plan (public/img/site-ground.jpg) -> src/data/real/courtyard.json
# drive, its island, planted beds, the ribbon walkway, small lawns. Site metres.   python3 courtyard.py
import cv2, json, numpy as np, os
H = os.path.dirname(os.path.abspath(__file__)); R = H + '/../..'
G = json.load(open(R + '/src/data/real/site_ground.json')); im = cv2.imread(R + '/public/img/site-ground.jpg')
S = im.shape[1] / (G['x1'] - G['x0']); b, g, r = [cv2.GaussianBlur(im, (5, 5), 0)[..., i].astype(int) for i in range(3)]
masks = dict(drive=(r < 115) & (g < 110) & (abs(r - g) < 14), bed=(g > r + 14) & (g < 132) & (r < 118), lawn=(g > r + 30) & (g >= 132), ribbon=(r > 200) & (r - b > 22))
def polys(m, amin, eps=.05, grow=0, hole=False):
    m = m.astype(np.uint8) * 255; m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((7, 7))); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((7, 7)))
    if grow: m = cv2.dilate(m, cv2.getStructuringElement(2, (2 * grow + 1,) * 2))
    cs, h = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); out = []
    for c, k in zip(cs, h[0]):
        if (k[3] >= 0) != hole or cv2.contourArea(c) / S / S < amin: continue
        # smooth the pixel steps along the outline, then thin it
        p = c[:, 0].astype(float); n = 5; q = np.stack([np.convolve(np.r_[p[-n:, i], p[:, i], p[:n, i]], np.ones(2 * n + 1) / (2 * n + 1), 'valid') for i in (0, 1)], 1)
        q = cv2.approxPolyDP(q.astype(np.float32)[:, None], eps * S, True)[:, 0]
        out.append([[round(float(x / S + G['x0']), 2), round(float(y / S + G['y0']), 2)] for x, y in q])
    return sorted(out, key=lambda p: -abs(sum(a[0] * c[1] - c[0] * a[1] for a, c in zip(p, p[1:] + p[:1]))))
D = dict(drive=polys(masks['drive'], 100)[:1], island=polys(masks['drive'], 100, hole=True)[:1], bed=polys(masks['bed'], 8), ribbon=polys(masks['ribbon'], 15), lawn=polys(masks['lawn'], 3))
isl = np.array(D['island'][0], np.float32)
D['lawn'] = [p for p in D['lawn'] if cv2.pointPolygonTest(isl, tuple(map(float, np.mean(p, 0))), False) < 0]
json.dump(D, open(R + '/src/data/real/courtyard.json', 'w'), separators=(',', ':'))
v = np.full((900, 1500, 3), 235, np.uint8); T = lambda p: ((np.array(p) - [30, 25]) * 19).astype(np.int32)
for k, c in dict(drive=(90, 90, 90), island=(200, 215, 225), lawn=(90, 170, 90), ribbon=(150, 190, 220), bed=(60, 130, 80)).items():
    for i, p in enumerate(D[k]):
        cv2.fillPoly(v, [T(p)], c); m = T([np.mean(p, 0)])[0]; cv2.putText(v, f'{k}{i}', tuple(int(a) for a in m), 0, .5, (0, 0, 255), 1)
        a = np.array(p); print(k, i, len(p), 'x', a[:, 0].min(), a[:, 0].max(), 'y', a[:, 1].min(), a[:, 1].max())
for x in range(30, 110, 10): cv2.line(v, ((x - 30) * 19, 0), ((x - 30) * 19, 900), (170, 170, 255), 1); cv2.putText(v, str(x), ((x - 30) * 19, 12), 0, .4, (0, 0, 0), 1)
for y in range(25, 70, 5): cv2.line(v, (0, (y - 25) * 19), (1500, (y - 25) * 19), (170, 170, 255), 1); cv2.putText(v, str(y), (0, (y - 25) * 19 + 12), 0, .4, (0, 0, 0), 1)
cv2.imwrite('/tmp/t/cy.png', v)
