// Block 3 test: release flags + the REAL save/unlock code extracted from the project file (not a copy).
const fs = require("fs");
const { loadGenerator } = require("../tools/levelLoader");
const project = process.argv[2] || "project/Factory_Flow_Claude_v8_block8.json";
const d = JSON.parse(fs.readFileSync(project, "utf8"));
const ff = loadGenerator(project), cfg = ff.cfg;
let bad = [], checks = 0;
const ok = (c, m) => { checks++; if (!c) bad.push(m); };

// ---- release flags
ok(cfg.UNLOCK_ALL === false, "UNLOCK_ALL must be false for release");
ok(cfg.SAVE_VERSION === 3, "SAVE_VERSION should be 3");
ok(!/^com\.example\./.test(d.properties.packageName) && /^[a-z][a-z0-9]*(\.[a-z][a-z0-9_]*)+$/.test(d.properties.packageName), "packageName is a placeholder or invalid: " + d.properties.packageName);

ok(d.properties.name === "Factory Flow" && d.properties.author === "Factory Flow Games" && d.properties.packageName === "com.factoryflowgames.factoryflow", "game name / author / package name not the approved professional names");

// ---- pull the real save code out of the project
const code = d.layouts[0].events.map((e) => e.inlineCode || "").find((c) => c.includes("function saveSum(s)"));
const a = code.indexOf("// Save data: versioned"), endMark = "ff.unlocked = (n) => cfg.UNLOCK_ALL || n === 1 || ff.starsOf(n - 1) > 0;";
const b = code.indexOf(endMark) + endMark.length;
ok(a > 0 && b > a, "could not find save code");
const snippet = code.slice(a, b).replace("rt.save = loadSave();", "rt.save = loadSave();");
function boot(store) {                       // fresh "app launch" over a given storage object
  const localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
  const rt = {}, f = { cfg, sanitizeSettings: ff.sanitizeSettings, defaultSettings: ff.defaultSettings };
  new Function("cfg", "rt", "ff", "localStorage", snippet + "\nff.__api = { loadSave };")(cfg, rt, f, localStorage);
  return { rt, ff: f };
}
const KEY = cfg.SAVE_KEY;

// 1 fresh install
let s = {}, g = boot(s);
ok(g.rt.save.coins === cfg.START_COINS && Object.keys(g.rt.save.stars).length === 0 && g.rt.save.v === 3, "fresh install defaults wrong");
// 2 unlock rules (UNLOCK_ALL=false)
ok(g.ff.unlocked(1) && !g.ff.unlocked(2) && !g.ff.unlocked(500), "fresh: only level 1 should be unlocked");
ok(g.ff.highest() === 1, "fresh: highest should be 1");
g.rt.save.stars[1] = 2; g.ff.writeSave();
ok(g.ff.unlocked(2) && !g.ff.unlocked(3) && g.ff.highest() === 2, "after level 1: level 2 unlocks, 3 stays locked");
// 3 round trip + checksum present
g.rt.save.stars[2] = 3; g.rt.save.coins = 777; g.ff.writeSave();
let r = boot(s);
ok(r.rt.save.coins === 777 && r.rt.save.stars[1] === 2 && r.rt.save.stars[2] === 3, "round trip lost data");
ok(JSON.parse(s[KEY]).sum && JSON.parse(s[KEY]).v === 3, "stored save missing version/checksum");
ok(KEY + ".bak" in s, "backup copy not written");
// 4 casual tamper: edit coins in storage -> primary rejected, backup (previous good save) used
const stored = JSON.parse(s[KEY]); stored.coins = 99999999; s[KEY] = JSON.stringify(stored);
r = boot(s);
ok(r.rt.save.coins !== 99999999, "tampered coins were accepted");
ok(r.rt.save.coins === 50 || r.rt.save.coins === 777, "after tamper: unexpected coins " + r.rt.save.coins);
// 5 tamper with NO backup -> fresh start (documented consequence)
s = {}; g = boot(s); g.rt.save.coins = 500; g.ff.writeSave();
const one = JSON.parse(s[KEY]); one.coins = 9e9; s[KEY] = JSON.stringify(one); delete s[KEY + ".bak"];
r = boot(s); ok(r.rt.save.coins === cfg.START_COINS, "tamper with no backup should reset to defaults");
// 6 legacy v2 save (no sum) still loads, then upgrades
s = { [KEY]: JSON.stringify({ stars: { 1: 3, 2: 2, 3: 1 }, coins: 120 }) };
g = boot(s);
ok(g.rt.save.coins === 120 && g.ff.starsOf(3) === 1 && g.ff.highest() === 4, "legacy save not preserved");
g.ff.writeSave(); ok(JSON.parse(s[KEY]).sum, "legacy save not upgraded on write");
// 7 garbage / hostile values
s = { [KEY]: "{{{not json" }; g = boot(s); ok(g.rt.save.coins === 50, "garbage JSON should reset to defaults");
s = { [KEY]: JSON.stringify({ coins: -5, stars: { 5000: 3, x: 2, 3: 9, 4: 2, 0: 3 } }) }; g = boot(s);
ok(g.rt.save.coins === 50 && JSON.stringify(g.rt.save.stars) === '{"4":2}', "hostile values not sanitised: " + JSON.stringify(g.rt.save));
s = { [KEY]: JSON.stringify({ coins: "999", stars: [1, 2, 3] }) }; g = boot(s); ok(g.rt.save.coins === 50, "string coins accepted");
// 8 no storage at all (private mode / blocked) must not crash
let threw = false; try { const rt = {}, f = { cfg, sanitizeSettings: ff.sanitizeSettings, defaultSettings: ff.defaultSettings }; new Function("cfg", "rt", "ff", snippet)(cfg, rt, f); rt.save.stars[1] = 1; f.writeSave(); } catch (e) { threw = true; }
ok(!threw, "crashes when localStorage is unavailable");

console.log(bad.length ? "FAIL  " + bad.length + " problem(s) of " + checks + " checks\n" + bad.join("\n") : "PASS  " + checks + " checks | release flags OK | save: fresh, round-trip, tamper, backup, legacy, garbage, no-storage");
process.exit(bad.length ? 1 : 0);
