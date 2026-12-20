# Block 3 patcher: reads the baseline project, writes a NEW working copy. Baseline is never modified.
import json, sys
src, dst = sys.argv[1], sys.argv[2]
d = json.load(open(src))
ev = d['layouts'][0]['events']

def patch_once(old, new, label):
    hits = [i for i, e in enumerate(ev) if old in e.get('inlineCode', '')]
    assert len(hits) == 1 and ev[hits[0]]['inlineCode'].count(old) == 1, f'{label}: expected exactly 1 match, got {len(hits)}'
    ev[hits[0]]['inlineCode'] = ev[hits[0]]['inlineCode'].replace(old, new)
    print('patched:', label)

# 1) release flag
patch_once('UNLOCK_ALL: true,        // true = every level is playable (for testing). Set false for release.',
           'UNLOCK_ALL: false,       // RELEASE: levels unlock in order. Set true only for testing.', 'UNLOCK_ALL off')
# 2) save format version constant
patch_once('SAVE_KEY: "factoryflow.save.v2",',
           'SAVE_KEY: "factoryflow.save.v2",   // key kept so existing saves still load\n  SAVE_VERSION: 3,', 'SAVE_VERSION')

# 3) versioned + checksummed save with backup and validation
old_start = 'function loadSave() {'
old_end = 'ff.writeSave = () => { try { if (typeof localStorage !== "undefined") localStorage.setItem(cfg.SAVE_KEY, JSON.stringify(rt.save)); } catch (e) { /* storage not available */ } };'
code = [e['inlineCode'] for e in ev if old_start in e.get('inlineCode', '')][0]
a = code.index(old_start); b = code.index(old_end) + len(old_end)
old_block = code[a:b]
new_block = '''// Save data: versioned, checksummed, with one backup copy.
// NOTE: the checksum catches corruption and casual edits only. It is NOT anti-cheat (the server will do that later).
function saveSum(s) {
  const ks = Object.keys(s.stars).map(Number).sort((x, y) => x - y);
  const txt = "v" + s.v + "|c" + s.coins + "|" + ks.map((k) => k + ":" + s.stars[k]).join(",");
  let h = 0x811c9dc5;
  for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(16);
}
function cleanSave(s) {
  const out = { v: cfg.SAVE_VERSION, coins: cfg.START_COINS, stars: {} };
  if (s && typeof s === "object") {
    if (typeof s.coins === "number" && isFinite(s.coins) && s.coins >= 0) out.coins = Math.floor(s.coins);
    if (s.stars && typeof s.stars === "object") {
      for (const k of Object.keys(s.stars)) {
        const n = Number(k), v = s.stars[k];
        if (Number.isInteger(n) && n >= 1 && n <= cfg.TOTAL_LEVELS && Number.isInteger(v) && v >= 1 && v <= 3) out.stars[n] = v;
      }
    }
  }
  return out;
}
function readSlot(key) {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(key); if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || typeof s !== "object") return null;
    if (s.sum !== undefined) {                       // new-format save: must pass its checksum
      const c = cleanSave(s); c.v = s.v;
      return saveSum(c) === s.sum ? s : null;
    }
    return s;                                        // old save (before Block 3): accepted once, then upgraded on next write
  } catch (e) { return null; }
}
function loadSave() {
  const s = readSlot(cfg.SAVE_KEY) || readSlot(cfg.SAVE_KEY + ".bak");
  return cleanSave(s);
}
ff.writeSave = () => {
  try {
    if (typeof localStorage === "undefined") return;
    const prev = localStorage.getItem(cfg.SAVE_KEY);
    if (prev && readSlot(cfg.SAVE_KEY)) localStorage.setItem(cfg.SAVE_KEY + ".bak", prev);   // keep last good copy
    const s = cleanSave(rt.save); s.sum = saveSum(s);
    rt.save.v = s.v; rt.save.sum = s.sum;
    localStorage.setItem(cfg.SAVE_KEY, JSON.stringify(rt.save));
  } catch (e) { /* storage not available */ }
};'''
patch_once(old_block, new_block, 'versioned/checksummed save')

# 4) package name (placeholder is rejected by both stores)
assert d['properties']['packageName'] == 'com.example.gamename'
d['properties']['packageName'] = 'com.gdizzy.factoryflow'
print('patched: packageName')
open(dst, 'w', encoding='utf8').write(json.dumps(d, indent=2, ensure_ascii=False))
