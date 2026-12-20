# Mock of how the icons sit on the game board (lane + coloured pad + code-drawn arrow/halo/badge), at the game's real sprite scales.
from PIL import Image, ImageDraw
import math
ICON = 'art/new_icons/'
TPL = {'conveyor': (119, 51), 'junction': (72, 57.78), 'destination': (72.28, 58), 'package': (65.12, 60)}
cell = 230
def load(n):
    w, h = TPL[n]; im = Image.open(ICON + 'ff_' + n + '.png').convert('RGBA')
    return im.resize((int(w/120*cell), int(h/120*cell)), Image.LANCZOS)
spr = {n: load(n) for n in TPL}
W, H = 5*cell + 80, 3*cell + 80 + 330
img = Image.new('RGBA', (W, H), (40, 52, 96, 255)); d = ImageDraw.Draw(img, 'RGBA')
ox, oy = 40, 360
for r in range(3):
    for c in range(5):
        d.rounded_rectangle((ox+c*cell+3, oy+r*cell+3, ox+(c+1)*cell-3, oy+(r+1)*cell-3), int(cell*0.14), fill=(70, 86, 140) if (r+c) % 2 == 0 else (60, 75, 125))
def center(c, r): return ox+(c+.5)*cell, oy+(r+.5)*cell
def lane(c, r):
    x, y = center(c, r); d.rounded_rectangle((x-cell*.46, y-cell*.46, x+cell*.46, y+cell*.46), int(cell*.16), fill=(20, 24, 44, 120))
def put(n, c, r, ang=0):
    x, y = center(c, r); s = spr[n].rotate(-ang, expand=True, resample=Image.BICUBIC); img.alpha_composite(s, (int(x-s.width/2), int(y-s.height/2)))
def chevron(x, y, ang):
    a = math.radians(ang); pts = [(-.07,-.13),(.07,0),(-.07,.13),(-.13,.13),(.01,0),(-.13,-.13)]
    d.polygon([(x+(px*math.cos(a)-py*math.sin(a))*cell, y+(px*math.sin(a)+py*math.cos(a))*cell) for px, py in pts], fill=(255,255,255,200))
def arrow(x, y, ang, col):
    a = math.radians(ang); pts = [(.2,0),(0,-.17),(0,-.07),(-.2,-.07),(-.2,.07),(0,.07),(0,.17)]
    d.polygon([(x+(px*math.cos(a)-py*math.sin(a))*cell*.9, y+(px*math.sin(a)+py*math.cos(a))*cell*.9) for px, py in pts], fill=col)
PAL = [(52,132,250),(236,64,80),(255,196,36),(52,196,96)]
# row 0: belt east -> junction -> belt east -> destination(blue)... row 1: belt south, junction, etc.
lane(0,0); put('conveyor',0,0,0); chevron(*center(0,0),0)
lane(1,0); put('junction',1,0); arrow(*center(1,0),0,(255,255,255,255))
lane(2,0); put('conveyor',2,0,0); chevron(*center(2,0),0)
x, y = center(3,0); d.ellipse((x-cell*.44,y-cell*.44,x+cell*.44,y+cell*.44), fill=PAL[1]); d.ellipse((x-cell*.36,y-cell*.36,x+cell*.36,y+cell*.36), fill=tuple(int(v*1.0) for v in PAL[1])); put('destination',3,0)
d.ellipse((x+cell*.26-cell*.14, y-cell*.28-cell*.14, x+cell*.26+cell*.14, y-cell*.28+cell*.14), fill=(255,255,255))
lane(0,1); put('conveyor',0,1,90); chevron(*center(0,1),90)
lane(1,1); put('junction',1,1); arrow(*center(1,1),90,(255,255,255,255))
lane(2,1); put('conveyor',2,1,180); chevron(*center(2,1),180)
x, y = center(3,1); d.ellipse((x-cell*.44,y-cell*.44,x+cell*.44,y+cell*.44), fill=PAL[0]); put('destination',3,1)
d.ellipse((x+cell*.26-cell*.14, y-cell*.28-cell*.14, x+cell*.26+cell*.14, y-cell*.28+cell*.14), fill=(255,255,255))
for i, (c, r, col) in enumerate(((0,2,PAL[1]),(1,2,PAL[0]),(2,2,PAL[2]),(3,2,PAL[3]))):
    x, y = center(c, r); d.ellipse((x-cell*.3, y-cell*.3+cell*.04, x+cell*.3, y+cell*.3+cell*.04), fill=col+(150,), outline=col+(230,), width=4)
    put('package', c, r); d.ellipse((x+cell*.22-cell*.13, y-cell*.24-cell*.13, x+cell*.22+cell*.13, y-cell*.24+cell*.13), fill=(255,255,255))
# raw icons strip on dark checker so transparency/edges are visible
raw = [('conveyor',spr['conveyor']),('junction',spr['junction']),('destination',spr['destination']),('package',spr['package'])]
x = 40
for n, s in raw:
    img.alpha_composite(s, (x, 60)); d.text((x, 20), n, fill=(255,255,255,255)); x += s.width + 40
img.convert('RGB').save('art/icons_preview.png'); print(img.size)
