# Block 3B: draws the four tile icons. Sizes = the game's own sprite aspect ratios x12 (transparent PNG).
# Game facts used: conveyor art points EAST at 0 degrees (game rotates it 90*dir); junction art is NOT rotated by the game
# (white arrow is drawn on top by code); destination coloured pad + colour badge are drawn by code; package halo/badge too.
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import math
SS = 3
def hexc(h, a=255): h = h.lstrip('#'); return (int(h[0:2],16), int(h[2:4],16), int(h[4:6],16), a)
def canvas(w, h): return Image.new('RGBA', (w*SS, h*SS), (0,0,0,0))
def rr_mask(size, box, r):
    m = Image.new('L', size, 0); ImageDraw.Draw(m).rounded_rectangle(box, r, fill=255); return m
def grad(size, box, c1, c2):
    x0,y0,x1,y1 = [int(v) for v in box]; g = Image.new('RGBA', size, (0,0,0,0)); d = ImageDraw.Draw(g)
    for y in range(y0, y1+1):
        t = (y-y0)/max(1,(y1-y0)); d.line([(x0,y),(x1,y)], fill=tuple(int(c1[i]+(c2[i]-c1[i])*t) for i in range(4)))
    return g
def fill_rr(img, box, r, c1, c2=None):
    c2 = c2 or c1; g = grad(img.size, box, c1, c2); m = rr_mask(img.size, box, r)
    img.alpha_composite(Image.composite(g, Image.new('RGBA', img.size, (0,0,0,0)), m))
def shadow(img, box, r, dy, blur, alpha):
    s = Image.new('RGBA', img.size, (0,0,0,0)); x0,y0,x1,y1 = box
    ImageDraw.Draw(s).rounded_rectangle((x0,y0+dy,x1,y1+dy), r, fill=(10,12,30,alpha)); img.alpha_composite(s.filter(ImageFilter.GaussianBlur(blur)))
def circle(img, cx, cy, rad, c1, c2=None):
    c2 = c2 or c1; box = (cx-rad, cy-rad, cx+rad, cy+rad); g = grad(img.size, box, c1, c2)
    m = Image.new('L', img.size, 0); ImageDraw.Draw(m).ellipse(box, fill=255)
    img.alpha_composite(Image.composite(g, Image.new('RGBA', img.size, (0,0,0,0)), m))
def finish(img, w, h): return img.resize((w, h), Image.LANCZOS)

def conveyor(w=476, h=204):
    im = canvas(w, h); W, H = im.size; m = int(H*0.03); sh = int(H*0.06)
    body = (m, m, W-m, H-m-sh)
    shadow(im, body, int(H*0.2), sh, H*0.02, 120)
    fill_rr(im, body, int(H*0.2), hexc('#dfe5ef'), hexc('#8b95a9'))                       # steel frame
    bt, bb = body[1]+H*0.16, body[3]-H*0.16; bx0, bx1 = body[0]+W*0.085, body[2]-W*0.085
    belt = (bx0, bt, bx1, bb)
    fill_rr(im, belt, int(H*0.07), hexc('#4b5069'), hexc('#2a2e42'))                      # rubber belt
    tr = Image.new('RGBA', im.size, (0,0,0,0)); d = ImageDraw.Draw(tr); step = H*0.26
    x = bx0 + step*0.5
    while x < bx1: d.rounded_rectangle((x, bt+H*0.035, x+H*0.04, bb-H*0.035), H*0.02, fill=hexc('#5d6385', 170)); x += step
    im.alpha_composite(Image.composite(tr, Image.new('RGBA', im.size, (0,0,0,0)), rr_mask(im.size, belt, int(H*0.07))))
    d = ImageDraw.Draw(im)
    d.line([(bx0+H*0.05, bt+2), (bx1-H*0.05, bt+2)], fill=hexc('#000000', 90), width=int(H*0.02))   # inner shadow top
    for rail_y in (body[1]+H*0.055, body[3]-H*0.055):                                                  # rivets
        x = body[0]+W*0.14
        while x < body[2]-W*0.12: circle(im, x, rail_y, H*0.022, hexc('#f4f7fb'), hexc('#7d879b')); x += W*0.082
    d = ImageDraw.Draw(im)
    d.line([(body[0]+H*0.2, body[1]+H*0.02), (body[2]-H*0.2, body[1]+H*0.02)], fill=hexc('#ffffff', 170), width=int(H*0.022))  # gloss
    for rx in (body[0]+W*0.015, body[2]-W*0.015-W*0.07):                                               # end rollers
        fill_rr(im, (rx, body[1]+H*0.03, rx+W*0.07, body[3]-H*0.03), int(W*0.033), hexc('#cdd5e3'), hexc('#6d778c'))
        ImageDraw.Draw(im).rounded_rectangle((rx+W*0.012, body[1]+H*0.07, rx+W*0.03, body[3]-H*0.07), int(W*0.009), fill=hexc('#ffffff', 120))
    return finish(im, w, h)

def junction(w=288, h=231):
    im = canvas(w, h); W, H = im.size; m = int(H*0.03); sh = int(H*0.05)
    plate = (m, m, W-m, H-m-sh)
    shadow(im, plate, int(H*0.2), sh, H*0.02, 130)
    fill_rr(im, plate, int(H*0.2), hexc('#a85a08'), hexc('#7a3f04'))                                    # dark rim
    inner = (plate[0]+H*0.035, plate[1]+H*0.035, plate[2]-H*0.035, plate[3]-H*0.035)
    fill_rr(im, inner, int(H*0.17), hexc('#ffc15a'), hexc('#ec8a10'))                                   # orange plate
    gl = Image.new('RGBA', im.size, (0,0,0,0)); ImageDraw.Draw(gl).rounded_rectangle((inner[0]+H*0.05, inner[1]+H*0.03, inner[2]-H*0.05, inner[1]+(inner[3]-inner[1])*0.42), int(H*0.12), fill=(255,255,255,55))
    im.alpha_composite(gl)
    cx, cy = W/2, (plate[1]+plate[3])/2
    for bx, by in ((0.12,0.16),(0.88,0.16),(0.12,0.74),(0.88,0.74)):                                     # corner bolts
        circle(im, W*bx, H*by, H*0.052, hexc('#fbfcfe'), hexc('#7d879b')); circle(im, W*bx, H*by, H*0.022, hexc('#4b556b'))
    circle(im, cx, cy+H*0.015, H*0.335, hexc('#6a3a05', 160))                                           # turntable
    circle(im, cx, cy, H*0.33, hexc('#f1f4fa'), hexc('#8b95a9'))                                        # steel ring
    circle(im, cx, cy, H*0.285, hexc('#262a44'), hexc('#3b4268'))                                       # dark centre
    ImageDraw.Draw(im).ellipse((cx-H*0.285, cy-H*0.285, cx+H*0.285, cy+H*0.285), outline=hexc('#ffffff', 40), width=int(H*0.012))
    return finish(im, w, h)

def destination(w=289, h=232):
    im = canvas(w, h); W, H = im.size; m = int(H*0.03); sh = int(H*0.05)
    box = (m, m, W-m, H-m-sh)
    shadow(im, box, int(H*0.22), sh, H*0.02, 130)
    fill_rr(im, box, int(H*0.22), hexc('#ffffff'), hexc('#b9c1d1'))                                     # white bay frame
    ring = (box[0]+H*0.035, box[1]+H*0.035, box[2]-H*0.035, box[3]-H*0.035)
    hz = Image.new('RGBA', im.size, (0,0,0,0)); d = ImageDraw.Draw(hz); sw = H*0.085; x = -H
    while x < W+H:
        d.polygon([(x,H),(x+sw,H),(x+sw+H,0),(x+H,0)], fill=hexc('#ffc933')); x += sw*2
    mask = ImageChops.subtract(rr_mask(im.size, ring, int(H*0.19)), rr_mask(im.size, (ring[0]+H*0.07, ring[1]+H*0.07, ring[2]-H*0.07, ring[3]-H*0.07), int(H*0.13)))
    d2 = Image.new('RGBA', im.size, hexc('#2b2e3a')); d2.alpha_composite(hz)
    im.alpha_composite(Image.composite(d2, Image.new('RGBA', im.size, (0,0,0,0)), mask))              # hazard ring
    chute = (ring[0]+H*0.11, ring[1]+H*0.11, ring[2]-H*0.11, ring[3]-H*0.11)
    fill_rr(im, chute, int(H*0.11), hexc('#0e1122'), hexc('#2b3150'))                                   # dark chute
    ImageDraw.Draw(im).rounded_rectangle(chute, int(H*0.11), outline=hexc('#000000', 120), width=int(H*0.015))
    cx, cy = W/2, (chute[1]+chute[3])/2
    for k, a in ((-0.075, 235), (0.04, 120)):                                                           # down chevrons
        y0 = cy + H*k; wv = H*0.17
        ImageDraw.Draw(im).polygon([(cx-wv, y0-H*0.07), (cx, y0+H*0.04), (cx+wv, y0-H*0.07), (cx+wv, y0-H*0.007), (cx, y0+H*0.11), (cx-wv, y0-H*0.007)], fill=(255,255,255,a))
    return finish(im, w, h)

def package(w=260, h=240):
    im = canvas(w, h); W, H = im.size; m = int(H*0.04); sh = int(H*0.05)
    box = (m+W*0.01, m+H*0.04, W-m-W*0.01, H-m-sh)
    shadow(im, box, int(H*0.09), sh, H*0.025, 140)
    fill_rr(im, box, int(H*0.09), hexc('#d9a468'), hexc('#a86f3a'))                                     # box body
    lid = (box[0]-W*0.012, box[1]-H*0.035, box[2]+W*0.012, box[1]+(box[3]-box[1])*0.30)
    shadow(im, lid, int(H*0.07), int(H*0.02), H*0.012, 90)
    fill_rr(im, lid, int(H*0.07), hexc('#f0c284'), hexc('#d59a58'))                                      # lid
    tw = W*0.15; tx0 = W/2 - tw/2
    fill_rr(im, (tx0, lid[1], tx0+tw, box[3]), 0, hexc('#fbe6b4'), hexc('#e8c780'))                       # tape
    ImageDraw.Draw(im).line([(tx0, lid[3]), (tx0+tw, lid[3])], fill=hexc('#000000', 40), width=int(H*0.012))
    lab = (box[0]+W*0.07, box[1]+(box[3]-box[1])*0.50, box[0]+W*0.34, box[1]+(box[3]-box[1])*0.86)      # shipping label (bottom-left)
    fill_rr(im, lab, int(H*0.02), hexc('#ffffff'), hexc('#e6e9f0'))
    d = ImageDraw.Draw(im)
    for i, ln in enumerate((0.9, 0.7)): d.rounded_rectangle((lab[0]+W*0.02, lab[1]+H*(0.03+i*0.035), lab[0]+W*0.02+(lab[2]-lab[0]-W*0.04)*ln, lab[1]+H*(0.043+i*0.035)), 3, fill=hexc('#6b7388'))
    bx = lab[0]+W*0.02
    for i in range(13): d.rectangle((bx+i*(W*0.0175), lab[1]+H*0.115, bx+i*(W*0.0175)+(W*0.007 if i%3 else W*0.011), lab[3]-H*0.02), fill=hexc('#2b2e3a'))
    d.line([(box[0]+H*0.05, box[1]+(box[3]-box[1])*0.34), (box[2]-H*0.05, box[1]+(box[3]-box[1])*0.34)], fill=hexc('#ffffff', 55), width=int(H*0.012))
    return finish(im, w, h)

if __name__ == '__main__':
    out = 'art/new_icons/'
    for name, fn in (('ff_conveyor', conveyor), ('ff_junction', junction), ('ff_destination', destination), ('ff_package', package)):
        im = fn(); im.save(out + name + '.png', optimize=True); print(name, im.size, round(im.size[0]/im.size[1], 3))
