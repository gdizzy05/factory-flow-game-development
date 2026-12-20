# Block 5 patcher: v4 -> NEW v5 file. Every patch must match exactly once or the script stops.
import json, sys
src, dst = sys.argv[1], sys.argv[2]
d = json.load(open(src)); ev = d['layouts'][0]['events']
def once(old, new, label, only_event=None):
    hits = [i for i, e in enumerate(ev) if old in e.get('inlineCode', '') and (only_event is None or i == only_event)]
    assert len(hits) == 1 and ev[hits[0]]['inlineCode'].count(old) == 1, f'{label}: expected exactly 1 match, got {len(hits)}'
    ev[hits[0]]['inlineCode'] = ev[hits[0]]['inlineCode'].replace(old, new); print('patched:', label, '(event %d)' % hits[0]); return hits[0]

# 1) settings (next to the other release switches)
once('  SAVE_VERSION: 3,\n};',
     '  SAVE_VERSION: 3,\n'
     '  USE_TRUE_BEST: true,     // D7: show the true best tap count on the 150 shortcut levels. false = old numbers.\n'
     '  DEBUG_PACKS: false,      // TESTING ONLY: true = main menu shows the level-pack self-test result\n'
     '  PACK_FIRST: 1001,        // first level that comes from a data pack\n'
     '  PACK_SIZE: 100,          // levels per pack\n'
     '  PACK_PREFIX: "ff_pack_", // pack resource names: ff_pack_0000, ff_pack_0001 ...\n};', 'settings')
# 2) loader block appended to the first JavaScript event
block = open('tools/pack_loader_block.js').read().replace('__BEST_FIX__', open('tools/best_fix.json').read().strip())
i0 = [i for i, e in enumerate(ev) if 'ff.makeLevel = function' in e['inlineCode']]; assert len(i0) == 1
assert 'ff.getLevel' not in ev[i0[0]]['inlineCode']
ev[i0[0]]['inlineCode'] = ev[i0[0]]['inlineCode'].rstrip('\n') + '\n' + block; print('patched: loader block appended (event %d)' % i0[0])
# 3) the one place the game builds a level
once('  const L = ff.makeLevel(n);\n  const availW',
     '  const L = ff.getLevel(n);\n'
     '  if (!L) { ff.ensurePack(n, function (ok) { if (ok) ff.buildPlay(n); }); return; }   // level data pack not loaded yet (unused while TOTAL_LEVELS is 1000)\n'
     '  const availW', 'buildPlay uses getLevel')
# 4) debug line on the main menu (only when cfg.DEBUG_PACKS is true)
once('  ff.mkText("screen", cfg.TOTAL_LEVELS + " levels", W / 2, H - 50, 26, "255;255;255", { w: 500, thick: 4 });\n}',
     '  ff.mkText("screen", cfg.TOTAL_LEVELS + " levels", W / 2, H - 50, 26, "255;255;255", { w: 500, thick: 4 });\n'
     '  if (cfg.DEBUG_PACKS) {\n'
     '    rt.packText = ff.mkText("screen", ff.packStatus || "PACKS: testing...", W / 2, H - 110, 24, "255;230;120", { w: 680, thick: 4 });\n'
     '    if (!ff._selfTestStarted) { ff._selfTestStarted = true; ff.packSelfTest(function () { try { if (rt.packText && rt.screen === "home") rt.packText.setText(ff.packStatus); } catch (e) { /* screen changed */ } }); }\n'
     '  }\n}', 'debug status line')
# 5) the self-test pack as a JSON resource that is NOT preloaded (a missing file can never stop the game starting)
res = d['resources']['resources']; assert not any(r['name'] == 'ff_pack_selftest' for r in res)
res.append({"disablePreload": True, "file": "assets/packs/ff_pack_selftest.json", "kind": "json", "metadata": "{\"extension\":\".json\"}", "name": "ff_pack_selftest", "userAdded": True})
print('patched: resource ff_pack_selftest')
open(dst, 'w', encoding='utf8').write(json.dumps(d, indent=2, ensure_ascii=False))
