# Block 7 patcher: v6 -> NEW v7. Levels 1001-1800 from data packs, 45 new world themes, loading UX, world-jump buttons.
import json, sys
src, dst = sys.argv[1], sys.argv[2]
d = json.load(open(src)); ev = d['layouts'][0]['events']
def rep(old, new, label, count=1):
    n = sum(e['inlineCode'].count(old) for e in ev); assert n == count, f'{label}: expected {count} match(es), found {n}'
    for e in ev: e['inlineCode'] = e['inlineCode'].replace(old, new)
    print('patched:', label)
# --- settings + worlds (event 0)
rep('  TOTAL_LEVELS: 1000,\n', '  TOTAL_LEVELS: 1800,      // 1-1000 frozen generator, 1001-1800 from data packs ff_pack_0000 .. ff_pack_0007\n', 'TOTAL_LEVELS 1800')
rep('  { name: "Golden Factory", top:[200,140,30],  bot:[255,240,150], board:[110,70,20],  accent:[255,255,255] },\n',
    '  { name: "Golden Factory", top:[200,140,30],  bot:[255,240,150], board:[110,70,20],  accent:[255,255,255] },\n  // ---- worlds 11-55 (Block 7), 200 levels each, from tools/make_worlds.py\n' + open('tools/worlds_new.js').read(), '45 new worlds')
rep('ff.worldOf = (n) => Math.min(ff.WORLDS.length - 1, Math.floor((n - 1) / 100));\n',
    'ff.worldOf = (n) => (n <= 1000 ? Math.min(9, Math.floor((n - 1) / 100)) : Math.min(ff.WORLDS.length - 1, 10 + Math.floor((n - 1001) / 200)));   // worlds 1-10: 100 levels each, worlds 11+: 200 each\n'
    'ff.worldStart = (wi) => (wi < 10 ? wi * 100 + 1 : 1001 + (wi - 10) * 200);   // first level of a world (0-based index)\n', 'worldOf / worldStart')
rep('  if (!(L.cols >= 3 && L.cols <= 10 && L.rows >= 3 && L.rows <= 12)) return "bad board size";\n',
    '  if (!(L.world >= 0 && L.world < ff.WORLDS.length)) return "unknown world theme";\n  if (!(L.cols >= 3 && L.cols <= 10 && L.rows >= 3 && L.rows <= 12)) return "bad board size";\n', 'checkLevel: world exists')
i0 = [i for i, e in enumerate(ev) if 'ff.getLevel = function' in e['inlineCode']]; assert len(i0) == 1
ev[i0[0]]['inlineCode'] = ev[i0[0]]['inlineCode'].rstrip('\n') + '''

// Start a level whose data pack may not be loaded yet. onReady() when it can be played, onFail(reason) if not. Ignores repeat taps while loading.
ff._loading = {};
ff.startLevelWhenReady = function (n, onReady, onFail) {
  if (ff._loading[n]) return;
  ff._loading[n] = true;
  ff.ensurePack(n, function (ok, why) { ff._loading[n] = false; if (ok) onReady(); else onFail(why); });
};
// Quietly load the pack the player is about to need (this pack and the one 20 levels ahead) so the next level starts instantly.
ff.prefetchFor = function (n) {
  if (n < cfg.PACK_FIRST - 20) return;
  [n, Math.min(cfg.TOTAL_LEVELS, n + 20)].forEach(function (m) { if (m >= cfg.PACK_FIRST && m <= cfg.TOTAL_LEVELS) ff.ensurePack(m, function () { /* best effort */ }); });
};
'''
print('patched: loading helpers appended')
# --- loader: when two callers ask for the same pack at once, load it once and answer both (event 0)
c0 = [e for e in ev if 'ff.ensurePackByName = function' in e['inlineCode']][0]['inlineCode']
a = c0.index('ff.ensurePackByName = function'); b = c0.index('ff.ensurePack = function (n, cb)')
old_fn = c0[a:b]
new_fn = old_fn.replace('  const have = ff._packs[name];\n  if (have) { cb(true, ""); return; }\n',
  '  const have = ff._packs[name];\n  if (have) { cb(true, ""); return; }\n  if (ff._waiting[name]) { ff._waiting[name].push(cb); return; }   // already loading: just wait for it\n  ff._waiting[name] = [cb];\n  cb = function (ok, why) { const list = ff._waiting[name]; if (!list) return; delete ff._waiting[name]; list.forEach(function (f) { f(ok, why); }); };   // answers everyone once\n')
assert new_fn != old_fn
rep(old_fn, 'ff._waiting = {};\n' + new_fn, 'ensurePack de-duplicates concurrent loads')
# --- game UI (event 2): loading on level start, prefetch, world-jump buttons
rep('ff.go = (screen, arg) => {\n',
    'ff.go = (screen, arg) => {\n'
    '  if (screen === "play" && Number(arg) >= cfg.PACK_FIRST && !ff.getLevel(Number(arg))) {   // this level lives in a data pack that is not loaded yet\n'
    '    const want = Number(arg); ff.toast("Loading level " + want + "...");\n'
    '    ff.startLevelWhenReady(want, function () { ff.go("play", want); }, function () { ff.toast("Could not load level " + want + ". Please try again."); });\n'
    '    return;\n'
    '  }\n'
    '  if (screen !== "play") ff.prefetchFor(ff.highest());\n', 'ff.go: loading + prefetch')
c2 = [e for e in ev if '"<< WORLD"' in e['inlineCode']][0]['inlineCode']
def stmt(label):
    j = c2.index(label); a = c2.rfind('ff.addButton', 0, j); b = c2.index('\n', j); return c2[a:b]
old_prev, old_next = stmt('"<< WORLD"'), stmt('"WORLD >>"')
rep(old_prev, 'const wiNow = ff.worldOf(first), prevStart = ff.worldStart(wiNow) < first ? ff.worldStart(wiNow) : (wiNow > 0 ? ff.worldStart(wiNow - 1) : 1), nextStart = ff.worldStart(wiNow + 1);\n'
    '  ff.addButton(rt.btns, "screen", { x: 40, y: ny + 125, w: 300, h: 90, color: [150, 100, 240], label: "<< WORLD", size: 38, enabled: first > 1, onTap: () => { rt.page = Math.floor((prevStart - 1) / PER_PAGE); ff.go("select"); } });', 'world jump: back')
rep(old_next, 'ff.addButton(rt.btns, "screen", { x: W - 340, y: ny + 125, w: 300, h: 90, color: [150, 100, 240], label: "WORLD >>", size: 38, enabled: wiNow + 1 < ff.WORLDS.length && nextStart <= cfg.TOTAL_LEVELS, onTap: () => { rt.page = Math.floor((nextStart - 1) / PER_PAGE); ff.go("select"); } });', 'world jump: forward')
# --- game (event 3)
rep('  n = clamp(Math.floor(n), 1, cfg.TOTAL_LEVELS);\n  const L = ff.getLevel(n);\n', '  n = clamp(Math.floor(n), 1, cfg.TOTAL_LEVELS);\n  ff.prefetchFor(n);\n  const L = ff.getLevel(n);\n', 'buildPlay prefetch')
rep('   // level data pack not loaded yet (unused while TOTAL_LEVELS is 1000)\n', '   // backup path: ff.go normally waits for the pack first\n', 'comment')
# --- resources: the 8 level packs (never preloaded, so a missing file cannot stop the game starting)
res = d['resources']['resources']
for k in range(8):
    nm = 'ff_pack_%04d' % k; assert not any(r['name'] == nm for r in res)
    res.append({"disablePreload": True, "file": "assets/packs/%s.json" % nm, "kind": "json", "metadata": "{\"extension\":\".json\"}", "name": nm, "userAdded": True})
print('patched: 8 pack resources')
open(dst, 'w', encoding='utf8').write(json.dumps(d, indent=2, ensure_ascii=False))
