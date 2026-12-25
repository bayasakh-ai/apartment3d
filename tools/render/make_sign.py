# Draws the roof sign: public/img/brand/delgerekh-board.webp. The letters are Libre Bodoni Bold (SIL OFL), close to the
# developer's lettering; swap in the real artwork once we get the original logo file.
#   python3 make_sign.py LibreBodoni-Bold.ttf
import sys
from PIL import Image, ImageDraw, ImageFont
W, H = 2048, 480
im = Image.new('RGB', (W, H), '#062a17'); d = ImageDraw.Draw(im)
d.rectangle((14, 14, W - 15, H - 15), outline='#ffc94a', width=8)
d.rounded_rectangle((44, 44, 554, H - 44), 26, fill='#fffaf0')
m = Image.open('public/img/brand/delgerekh-mark.webp').convert('RGBA')
k = 330 / m.height; m = m.resize((round(m.width * k), 330), Image.LANCZOS) if m.width * k < 470 else m.resize((470, round(m.height * 470 / m.width)), Image.LANCZOS)
im.paste(m, (299 - m.width // 2, H // 2 - m.height // 2), m)
word, x0, x1 = 'DELGEREKH', 610, W - 56
size = 100
while True:
    f = ImageFont.truetype(sys.argv[1], size); gap = size * .035
    w = sum(f.getlength(c) for c in word) + gap * (len(word) - 1)
    if w > x1 - x0: break
    size += 2
b = f.getbbox('H'); x = x0
for c in word:
    d.text((x, H / 2 - (b[1] + b[3]) / 2), c, font=f, fill='#fff3cf', stroke_width=3, stroke_fill='#fff3cf'); x += f.getlength(c) + gap
im.save('public/img/brand/delgerekh-board.webp', quality=88); im.save('/home/claude/ext/board.png')
