# Contact sheet of generated levels (one row per layout archetype). Simplified drawing: arrows show the STARTING direction of each tile.
import json, math, sys
from PIL import Image, ImageDraw
pack = json.load(open('packs/ff_pack_0000.json')); rep = json.load(open('tests/gen_v2_range_report.json'))['levels']
PAL = [(52,132,250),(236,64,80),(255,196,36),(52,196,96),(168,92,236),(255,136,40)]
DX = [1,0,-1,0]; DY = [0,1,0,-1]; T = 32; PER = 5
ARCH = ['open','highway','zigzag','crossfire','fortress','funnel']
byA = {a: [i for i,m in enumerate(rep[:100]) if m['arch']==a][:PER] for a in ARCH}
cw, ch = 7*T+24, 9*T+44
img = Image.new('RGB', (PER*cw+130, len(ARCH)*ch+40), (30,38,70)); d = ImageDraw.Draw(img)
def arrow(x, y, dr, col, s=0.34):
    a = [(0.9,0),(-0.2,-0.7),(-0.2,-0.28),(-0.9,-0.28),(-0.9,0.28),(-0.2,0.28),(-0.2,0.7)]
    ang = math.radians(dr*90); c, sn = math.cos(ang), math.sin(ang)
    d.polygon([(x+(px*c-py*sn)*T*s, y+(px*sn+py*c)*T*s) for px,py in a], fill=col)
for row, a in enumerate(ARCH):
    d.text((10, row*ch+ch//2+30), a, fill=(255,255,255))
    for col, i in enumerate(byA[a]):
        rec = pack['levels'][i]; m = rep[i]; ox, oy = 120 + col*cw, row*ch + 54
        d.text((ox, oy-16), f"L{rec['n']}  {m['bits']} bits  J{m['J']}", fill=(220,230,255))
        d.rectangle((ox-2, oy-2, ox+rec['c']*T+2, oy+rec['r']*T+2), fill=(44,70,130))
        for c in range(rec['c']):
            for r in range(rec['r']):
                if (c+r)%2==0: d.rectangle((ox+c*T, oy+r*T, ox+c*T+T-1, oy+r*T+T-1), fill=(52,80,142))
        for k in rec['k']:
            c, r, t = k[0], k[1], k[2]; x0, y0 = ox+c*T, oy+r*T; cx, cy = x0+T/2, y0+T/2
            if t == 'c':
                decoy = k[5] & 2; d.rounded_rectangle((x0+2,y0+2,x0+T-3,y0+T-3), 6, fill=(96,102,128) if decoy else (70,76,100)); arrow(cx, cy, k[3], (170,176,200) if decoy else (235,238,250))
            elif t == 'j':
                d.rounded_rectangle((x0+2,y0+2,x0+T-3,y0+T-3), 8, fill=(240,150,30)); arrow(cx, cy, k[3], (255,255,255))
            elif t == 'd':
                col2 = PAL[k[3]]; rad = T*0.30 if k[4] else T*0.42
                d.ellipse((cx-rad, cy-rad, cx+rad, cy+rad), fill=col2, outline=(255,255,255) if not k[4] else (60,60,60), width=2)
            elif t == 'o': d.rectangle((x0+3,y0+3,x0+T-4,y0+T-4), fill=(24,28,46))
        for p in rec['p']:
            x0, y0 = ox+p[0]*T, oy+p[1]*T; d.rounded_rectangle((x0+7,y0+7,x0+T-8,y0+T-8), 4, fill=(190,130,70), outline=PAL[p[2]], width=3)
d.text((10, 6), "Generator v2 (levels 1001-1100, pack 0): arrows = starting direction, orange = junction, circle = destination (small = decoy), brown box = package", fill=(255,255,255))
img.save('art/gen_v2_sample_sheet.png'); print(img.size)
