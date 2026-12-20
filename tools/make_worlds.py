# Block 7: 45 new world themes (worlds 11-55). Deterministic; every palette is checked for readability before it is written.
import colorsys, json, math, sys
from PIL import Image, ImageDraw
OLD = [([120,200,255],[255,236,170],[44,92,168],[255,200,40]),([255,150,200],[255,226,240],[170,60,140],[255,230,90]),([40,150,220],[150,240,235],[18,80,140],[255,170,60]),([120,30,40],[255,140,60],[70,30,34],[255,210,60]),([150,200,255],[240,250,255],[70,110,190],[120,240,255]),([40,140,80],[190,240,120],[26,90,60],[255,210,70]),([30,20,90],[120,50,190],[24,16,70],[80,255,220]),([255,170,90],[255,232,170],[150,90,40],[90,200,255]),([90,150,255],[220,235,255],[50,80,170],[255,150,200]),([200,140,30],[255,240,150],[110,70,20],[255,255,255])]
NAMES = ["Copper Canyon","Mint Assembly","Harbor Lights","Ember Yard","Glacier Line","Bamboo Works","Midnight Depot","Saffron Docks","Cloud Terminal","Brass Foundry",
 "Coral Cannery","Violet Mill","Pine Station","Sunset Siding","Aurora Bay","Rust Valley","Jade Junction","Pearl Quay","Cobalt Works","Marigold Mill",
 "Storm Depot","Lilac Line","Tundra Hub","Mango Works","Onyx Plant","Seafoam Yard","Peach Pier","Granite Gate","Lantern Lane","Indigo Silos",
 "Citrus Cannery","Moonlit Mill","Opal Outpost","Cinder Station","Meadow Mill","Plum Plant","Steel Sunrise","Turquoise Terminal","Amber Annex","Frost Foundry",
 "Rose Refinery","Olive Depot","Crimson Cargo","Zephyr Works","Grand Factory"]
assert len(NAMES) == 45 and len(set(NAMES)) == 45
def lum(c):
    f = lambda v: (v/255/12.92) if v/255 <= 0.03928 else ((v/255+0.055)/1.055)**2.4
    return 0.2126*f(c[0]) + 0.7152*f(c[1]) + 0.0722*f(c[2])
def contrast(a, b):
    la, lb = lum(a), lum(b); hi, lo = max(la, lb), min(la, lb); return (hi+0.05)/(lo+0.05)
def hls(h, l, s): r, g, b = colorsys.hls_to_rgb((h % 360)/360, l, s); return [round(r*255), round(g*255), round(b*255)]
def dist(a, b): return math.sqrt(sum((x-y)**2 for x, y in zip(a, b)))
MOODS = ["day", "dusk", "night", "pastel", "vivid"]
def make(i, hs=0):
    h = (i*137.508 + 20 + hs) % 360; mood = MOODS[i % 5]
    bl = 0.25 + 0.03*(i % 3); board = hls(h, bl, 0.55 + 0.05*(i % 2))
    while (contrast([255,255,255], board) < 5.4 or lum(board) > 0.19) and bl > 0.08: bl -= 0.01; board = hls(h, bl, 0.55 + 0.05*(i % 2))
    if mood == "day":    top, bot = hls(h+8, 0.62, 0.75), hls(h+40, 0.88, 0.80)
    elif mood == "dusk": top, bot = hls(h-20, 0.28, 0.55), hls(h+30, 0.62, 0.85)
    elif mood == "night":top, bot = hls(h, 0.12, 0.55), hls(h+25, 0.35, 0.55)
    elif mood == "pastel":top, bot = hls(h+10, 0.80, 0.70), hls(h+50, 0.93, 0.70)
    else:                top, bot = hls(h, 0.45, 0.85), hls(h+35, 0.72, 0.90)
    al = 0.62; accent = hls(h+170+(i % 4)*12, al, 0.95)
    while contrast(accent, board) < 3.4 and al < 0.9: al += 0.02; accent = hls(h+170+(i % 4)*12, al, 0.95)
    return {"name": NAMES[i], "hue": h, "top": top, "bot": bot, "board": board, "accent": accent, "mood": mood}
def look(w): return list(w["top"]) + list(w["bot"]) + list(w["accent"])
W = []
for i in range(45):                       # nudge the hue in 9-degree steps until the look is distinct from every earlier world
    for step in range(40):
        w = make(i, step*9)
        if all(dist(look(w), look(x)) >= 70 for x in W) and all(dist(look(w), list(o[0])+list(o[1])+list(o[3])) >= 70 for o in OLD): break
    else: raise SystemExit("could not find a distinct look for world %d" % (11+i))
    W.append(w)

# ---- give each palette the name that fits its colour (name -> target hue in degrees, or a mood preference)
TARGET = {"Copper Canyon":25,"Mint Assembly":150,"Harbor Lights":215,"Ember Yard":12,"Glacier Line":195,"Bamboo Works":105,"Midnight Depot":"night","Saffron Docks":40,"Cloud Terminal":"pastel","Brass Foundry":45,
 "Coral Cannery":8,"Violet Mill":275,"Pine Station":140,"Sunset Siding":20,"Aurora Bay":160,"Rust Valley":15,"Jade Junction":155,"Pearl Quay":"pastel","Cobalt Works":225,"Marigold Mill":48,
 "Storm Depot":"night","Lilac Line":285,"Tundra Hub":185,"Mango Works":38,"Onyx Plant":"night","Seafoam Yard":170,"Peach Pier":22,"Granite Gate":"dusk","Lantern Lane":35,"Indigo Silos":245,
 "Citrus Cannery":65,"Moonlit Mill":"night","Opal Outpost":"pastel","Cinder Station":5,"Meadow Mill":100,"Plum Plant":310,"Steel Sunrise":210,"Turquoise Terminal":175,"Amber Annex":40,"Frost Foundry":200,
 "Rose Refinery":340,"Olive Depot":70,"Crimson Cargo":350,"Zephyr Works":"pastel","Grand Factory":"vivid"}
def cost(w, name):
    t = TARGET[name]
    if isinstance(t, str): return 0 if w["mood"] == t else (25 if w["mood"] in ("night", "dusk") and t in ("night", "dusk") else 90)
    dh = abs((w["hue"] - t + 180) % 360 - 180); return dh
try:
    from scipy.optimize import linear_sum_assignment
    import numpy as np
    C = np.array([[cost(w, n) for n in NAMES] for w in W]); r, c = linear_sum_assignment(C)
    for wi, ni in zip(r, c): W[wi]["name"] = NAMES[ni]
except ImportError:
    left = list(NAMES)
    for w in W:
        best = min(left, key=lambda n: cost(w, n)); w["name"] = best; left.remove(best)
W.sort(key=lambda w: (w["hue"]))      # tidy order: by hue, so neighbouring worlds are not alike
W = [W[(i*7) % 45] for i in range(45)]   # spread: 7 is coprime with 45, so every world appears once and neighbours differ in hue
assert len({w["name"] for w in W}) == 45

# readability rules (the game draws white arrows/text on the board and accents on the board)
bad = []
for i, w in enumerate(W):
    if lum(w["board"]) > 0.20: bad.append((w["name"], "board too light", round(lum(w["board"]), 2)))
    if contrast(w["accent"], w["board"]) < 3.0: bad.append((w["name"], "accent/board contrast", round(contrast(w["accent"], w["board"]), 2)))
    if contrast([255,255,255], w["board"]) < 5.0: bad.append((w["name"], "white on board contrast", round(contrast([255,255,255], w["board"]), 2)))
    if dist(w["top"], w["bot"]) < 40: bad.append((w["name"], "background too flat", round(dist(w["top"], w["bot"]))))
    sig = lambda t, b2, ac: list(t) + list(b2) + list(ac)
    mine = sig(w["top"], w["bot"], w["accent"])
    for j in range(i):
        if dist(mine, sig(W[j]["top"], W[j]["bot"], W[j]["accent"])) < 70: bad.append((w["name"], "look too close to " + W[j]["name"], round(dist(mine, sig(W[j]["top"], W[j]["bot"], W[j]["accent"])))))
    for ot, ob2, oboard, oa in OLD:
        if dist(mine, sig(ot, ob2, oa)) < 70: bad.append((w["name"], "look too close to an existing world", round(dist(mine, sig(ot, ob2, oa)))))
if bad:
    print("READABILITY PROBLEMS:"); [print(" ", b) for b in bad]; sys.exit(1)
js = ",\n".join('  { name: "%s", top:%s, bot:%s, board:%s, accent:%s }' % (w["name"], json.dumps(w["top"]).replace(" ", ""), json.dumps(w["bot"]).replace(" ", ""), json.dumps(w["board"]).replace(" ", ""), json.dumps(w["accent"]).replace(" ", "")) for w in W)
open("tools/worlds_new.js", "w").write(js + ",\n")
json.dump(W, open("tools/worlds_new.json", "w"))
print("45 worlds written; min white-on-board contrast %.1f, min accent contrast %.1f, all looks distinct (>=70 apart)" % (min(contrast([255,255,255], w["board"]) for w in W), min(contrast(w["accent"], w["board"]) for w in W)))
# preview sheet
cols, cw, chh = 5, 250, 150
img = Image.new("RGB", (cols*cw, 9*chh+10), (20, 24, 40)); d = ImageDraw.Draw(img)
for i, w in enumerate(W):
    x0, y0 = (i % cols)*cw, (i // cols)*chh
    for yy in range(chh-8):
        t = yy/(chh-9); c = tuple(int(w["top"][k]+(w["bot"][k]-w["top"][k])*t) for k in range(3)); d.line([(x0+4, y0+yy+4), (x0+cw-5, y0+yy+4)], fill=c)
    d.rounded_rectangle((x0+14, y0+44, x0+cw-14, y0+chh-16), 10, fill=tuple(w["board"]))
    for k in range(3): d.ellipse((x0+30+k*44, y0+70, x0+60+k*44, y0+100), fill=tuple(w["accent"]))
    d.polygon([(x0+176, y0+85), (x0+200, y0+72), (x0+200, y0+98)], fill=(255,255,255))
    d.text((x0+14, y0+12), "%d  %s" % (11+i, w["name"]), fill=(255,255,255) if lum(w["top"]) < 0.35 else (20,20,30))
img.save("art/worlds_preview.png"); print(img.size)
