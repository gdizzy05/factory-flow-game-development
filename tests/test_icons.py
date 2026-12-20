# Block 3B test: icons match the game's sprite shapes, are transparent PNGs, and are light enough for mobile.
import json, os, sys
from PIL import Image
proj = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'project/Factory_Flow_Claude_v8_block8.json'))
inst = {i['name']: (i['width'], i['height']) for i in proj['layouts'][0]['instances']}   # sizes the game reads at start-up
bad, checks = [], 0
def ok(c, m):
    global checks; checks += 1
    if not c: bad.append(m)
for n in ('conveyor', 'junction', 'destination', 'package'):
    p = f'art/new_icons/ff_{n}.png'; ok(os.path.exists(p), p + ' missing')
    im = Image.open(p); w, h = im.size; tw, th = inst[n]
    ok(im.mode == 'RGBA', n + ' not RGBA')
    ok(abs(w / h - tw / th) / (tw / th) < 0.01, f'{n} aspect {w/h:.3f} vs game {tw/th:.3f}')
    ok(w >= tw * 3 and w <= tw * 6, f'{n} width {w}px not 3-6x the in-game base width {tw:.0f}')
    a = im.getchannel('A'); ok(a.getpixel((0, 0)) == 0 and a.getpixel((w - 1, h - 1)) == 0, n + ' corners not transparent')
    ok(a.getextrema()[1] == 255, n + ' has no opaque pixels')
    ok(os.path.getsize(p) < 150_000, n + ' file too large')
    bb = a.getbbox(); ok(bb and bb[0] <= w * .06 and bb[1] <= h * .08 and bb[2] >= w * .94 and bb[3] >= h * .9, f'{n} art does not fill its frame {bb}')
print(('FAIL ' + str(len(bad)) + ' problem(s)\n' + '\n'.join(bad)) if bad else f'PASS  {checks} checks | 4 icons: aspect ratio, RGBA, transparent corners, size, frame fill')
sys.exit(1 if bad else 0)
