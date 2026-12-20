// Block 1 regression test: levels 1-1000 must be byte-for-byte the same forever.
// Usage: node tests/test_levels.js [path-to-project.json]
const fs = require("fs");
const { loadGenerator, canonical, sha } = require("../tools/levelLoader");
const project = process.argv[2] || "project/Factory_Flow_Claude_v8_block8.json";
const golden = JSON.parse(fs.readFileSync(__dirname + "/levels_golden.json", "utf8"));
const ff = loadGenerator(project);
let bad = [], checks = 0;
const ok = (c, msg) => { checks++; if (!c) { bad.push(msg); } };

// 1) every level matches its frozen fingerprint
const got = {};
for (let n = 1; n <= golden.totalLevels; n++) {
  got[n] = sha(canonical(ff.makeLevel(n))).slice(0, 32);
  ok(got[n] === golden.levels[n], "level " + n + " CHANGED");
}
// 2) overall fingerprint
const overall = sha(Object.keys(got).map((k) => k + ":" + got[k]).join("\n"));
ok(overall === golden.overall, "overall fingerprint differs");
// 3) order independence: generating in reverse / random order gives identical levels
for (let n = golden.totalLevels; n >= 1; n -= 7) ok(sha(canonical(ff.makeLevel(n))).slice(0, 32) === golden.levels[n], "level " + n + " differs when generated out of order");
// 4) repeat calls are stable
for (const n of [1, 2, 57, 333, 757, 1000]) ok(canonical(ff.makeLevel(n)) === canonical(ff.makeLevel(n)), "level " + n + " unstable between calls");
// 5) validity still holds: starts unsolved, intended solution wins (level 1 included separately)
for (let n = 1; n <= golden.totalLevels; n++) {
  const L = ff.makeLevel(n);
  ok(!ff.simulate(L).win, "level " + n + " already solved at start");
  const saved = L.junctions.map((j) => j.cell.dir);
  L.junctions.forEach((j) => { j.cell.dir = j.cell.sol; });
  ok(ff.simulate(L).win, "level " + n + " intended solution fails");
  L.junctions.forEach((j, i) => { j.cell.dir = saved[i]; });
  ok(L.tapLimit === null || L.tapLimit >= L.minTaps, "level " + n + " tap limit below minimum taps");
}
console.log(bad.length === 0 ? "PASS  " + checks + " checks, levels 1-" + golden.totalLevels + " identical to frozen set"
  : "FAIL  " + bad.length + " problem(s) out of " + checks + " checks\n" + bad.slice(0, 15).join("\n") + (bad.length > 15 ? "\n...and " + (bad.length - 15) + " more" : ""));
process.exit(bad.length ? 1 : 0);
