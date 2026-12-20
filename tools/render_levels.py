# Review sheet for chosen levels: python3 tools/render_levels.py OUT.png 1100 1200 ...   (reads packs/ff_pack_NNNN.json and tests/gen_v2_range_report.json)
import json, math, sys
from PIL import Image, ImageDraw
out, ns = sys.argv[1], [int(x) for x in sys.argv[2:]]
rep = {m['n']: m for m in json.load(open('tests/gen_v2_range_report.json'))['levels']}
PAL = [(52,132,250),(236,64,80),(255,196,36),(52,196,96),(168,92,236),(255,136,40)]
T = 36; PER = 4; cw, ch = 7*T+30, 9*T+60; rows = math.ceil(len(ns)/PER)
img = Image.new('RGB', (PER*cw+20, rows*ch+44), (30,38,70)); d = ImageDraw.Draw(img)
d.text((10, 8), "Review sheet - arrows = starting direction, orange = junction, circle = destination (small = decoy), brown box = package", fill=(255,255,255))
def arrow(x, y, dr, col, s=0.34):
    a = [(0.9,0),(-0.2,-0.7),(-0.2,-0.28),(-0.9,-0.28),(-0.9,0.28),(-0.2,0.28),(-0.2,0.7)]; ang = math.radians(dr*90); c, sn = math.cos(ang), math.sin(ang)
    d.polygon([(x+(px*c-py*sn)*T*s, y+(px*sn+py*c)*T*s) for px,py in a], fill=col)
for idx, n in enumerate(ns):
    pk = json.load(open('packs/ff_pack_%04d.json' % ((n-1001)//100))); rec = pk['levels'][(n-1001) % 100]; m = rep[n]
    ox, oy = 16 + (idx % PER)*cw, 44 + (idx // PER)*ch + 20
    d.text((ox, oy-18), "L%d  %s  %.0f bits (target %.1f)  J%d  best %d" % (n, m['arch'], m['bits'], m['target'], m['J'], m['trueMin']), fill=(220,230,255))
    d.rectangle((ox-2, oy-2, ox+rec['c']*T+2, oy+rec['r']*T+2), fill=(44,70,130))
    for c in range(rec['c']):
        for r in range(rec['r']):
            if (c+r)%2==0: d.rectangle((ox+c*T, oy+r*T, ox+c*T+T-1, oy+r*T+T-1), fill=(52,80,142))
    for k in rec['k']:
        c, r, t = k[0], k[1], k[2]; x0, y0 = ox+c*T, oy+r*T; cx, cy = x0+T/2, y0+T/2
        if t == 'c': decoy = k[5] & 2; d.rounded_rectangle((x0+2,y0+2,x0+T-3,y0+T-3), 6, fill=(96,102,128) if decoy else (70,76,100)); arrow(cx, cy, k[3], (170,176,200) if decoy else (235,238,250))
        elif t == 'j': d.rounded_rectangle((x0+2,y0+2,x0+T-3,y0+T-3), 8, fill=(240,150,30)); arrow(cx, cy, k[3], (255,255,255))
        elif t == 'd': rad = T*0.30 if k[4] else T*0.42; d.ellipse((cx-rad, cy-rad, cx+rad, cy+rad), fill=PAL[k[3]], outline=(255,255,255) if not k[4] else (60,60,60), width=2)
        elif t == 'o': d.rectangle((x0+3,y0+3,x0+T-4,y0+T-4), fill=(24,28,46))
    for p in rec['p']:
        x0, y0 = ox+p[0]*T, oy+p[1]*T; d.rounded_rectangle((x0+8,y0+8,x0+T-9,y0+T-9), 4, fill=(190,130,70), outline=PAL[p[2]], width=3)
img.save(out); print(out, img.size)
