# Block 5.1 patcher: v5 -> NEW v6. D7 hybrid stars + professional names. Each patch must match exactly (count asserted).
import json, sys
src, dst = sys.argv[1], sys.argv[2]
d = json.load(open(src)); ev = d['layouts'][0]['events']
def rep(old, new, label, count=1):
    n = sum(e['inlineCode'].count(old) for e in ev); assert n == count, f'{label}: expected {count} match(es), found {n}'
    for e in ev: e['inlineCode'] = e['inlineCode'].replace(old, new)
    print('patched:', label, f'(x{count})')
# --- loader (event 0)
rep('  if (rec.a !== undefined) L.attempts = rec.a;\n', '  if (rec.a !== undefined) L.attempts = rec.a;\n  if (rec.q !== undefined) L.par = rec.q;   // 3-star threshold when it differs from the best taps\n', 'decode par')
rep('if (cfg.USE_TRUE_BEST && ff.BEST_FIX[n]) L.minTaps = ff.BEST_FIX[n];',
    'if (cfg.USE_TRUE_BEST && ff.BEST_FIX[n]) { L.par = L.minTaps; L.minTaps = ff.BEST_FIX[n]; }   // hybrid: 3 stars at the intended route, "best" shows the true minimum', 'getLevel hybrid')
rep('  if (L.tapLimit !== null && !(L.tapLimit >= L.minTaps)) return "tap limit below best taps";\n',
    '  if (L.tapLimit !== null && !(L.tapLimit >= L.minTaps)) return "tap limit below best taps";\n  if (L.par !== undefined && !(L.par >= L.minTaps)) return "3-star par below best taps";\n  if (L.par !== undefined && L.tapLimit !== null && !(L.tapLimit >= L.par)) return "tap limit below 3-star par";\n', 'checkLevel par')
ev0 = [i for i, e in enumerate(ev) if 'ff.getLevel = function' in e['inlineCode']]; assert len(ev0) == 1
ev[ev0[0]]['inlineCode'] = ev[ev0[0]]['inlineCode'].rstrip('\n') + '''

// Stars. par = taps needed for 3 stars (the intended route); minTaps = the true best shown on screen. They differ only on shortcut levels.
ff.parOf = function (L) { return L.par !== undefined ? L.par : L.minTaps; };
ff.starsFor = function (L, taps) { const par = ff.parOf(L); return taps <= par ? 3 : taps <= par + 2 ? 2 : 1; };
'''
print('patched: parOf/starsFor added')
# --- game (event 3): stars and the win panel text
rep('P.taps <= L.minTaps ? 3 : P.taps <= L.minTaps + 2 ? 2 : 1;', 'ff.starsFor(L, P.taps);', 'win stars', 1)
rep('P.taps <= P.L.minTaps ? 3 : P.taps <= P.L.minTaps + 2 ? 2 : 1;', 'ff.starsFor(P.L, P.taps);', 'live star preview', 1)
rep('"Taps used: " + P.taps + "   (best: " + P.L.minTaps + ")"',
    '"Taps used: " + P.taps + "   (best: " + P.L.minTaps + (ff.parOf(P.L) !== P.L.minTaps ? ", 3-star par: " + ff.parOf(P.L) : "") + ")"', 'win panel text')
# --- names
p = d['properties']
assert p['name'] == 'Factory_Flow_Claude' and p['packageName'] == 'com.gdizzy.factoryflow' and p.get('author', '') == ''
p['name'] = 'Factory Flow'; p['author'] = 'Factory Flow Games'; p['packageName'] = 'com.factoryflowgames.factoryflow'
print('patched: name / author / packageName')
open(dst, 'w', encoding='utf8').write(json.dumps(d, indent=2, ensure_ascii=False))
