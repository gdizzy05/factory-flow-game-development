// Block 2 test: independent solver must agree the 1000 levels are sound. Known issues are a fixed baseline.
const fs = require("fs");
const { loadGenerator } = require("../tools/levelLoader");
const { solve } = require("../tools/solver");
const project = process.argv[2] || "project/Factory_Flow_Claude_v8_block8.json";
const known = new Set(JSON.parse(fs.readFileSync(__dirname + "/known_issues.json")).claimedMinTooHigh);
const ff = loadGenerator(project);
let bad = [], checks = 0;
const ok = (c, m) => { checks++; if (!c) bad.push(m); };
for (let n = 1; n <= 1000; n++) {
  const L = ff.makeLevel(n), S = solve(L);
  ok(!S.aborted, "level " + n + ": solver gave up");
  ok(S.solvable, "level " + n + ": NO SOLUTION EXISTS");
  ok(S.trueMin <= L.minTaps, "level " + n + ": intended solution is cheaper than solver minimum? (solver bug)");
  ok(L.tapLimit === null || S.trueMin <= L.tapLimit, "level " + n + ": true minimum exceeds tap limit");
  ok(S.trueMin >= 1, "level " + n + ": already solved at start");
  const mismatch = S.trueMin < L.minTaps;
  ok(mismatch === known.has(n), "level " + n + ": known-issue list changed (" + (mismatch ? "new" : "fixed") + " advertised-best mismatch)");
}
console.log(bad.length ? "FAIL  " + bad.length + " problem(s) of " + checks + " checks\n" + bad.slice(0, 15).join("\n") : "PASS  " + checks + " checks | all 1000 levels solvable | " + known.size + " known advertised-best mismatches unchanged");
process.exit(bad.length ? 1 : 0);
