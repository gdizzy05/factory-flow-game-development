// Block 5 test (D7): true best-taps fix on the 150 shortcut levels. Only minTaps changes; tap limits and everything else stay.
const fs = require("fs");
const { loadGenerator, canonical, sha } = require("../tools/levelLoader");
const { solve } = require("../tools/solver");
const project = process.argv[2] || "project/Factory_Flow_Claude_v8_block8.json";
const ff = loadGenerator(project), cfg = ff.cfg;
let bad = [], checks = 0; const ok = (c, m) => { checks++; if (!c) bad.push(m); };
const known = new Set(JSON.parse(fs.readFileSync(__dirname + "/known_issues.json")).claimedMinTooHigh);
const served = JSON.parse(fs.readFileSync(__dirname + "/levels_served_golden.json"));
let changed = 0, intended = { 1: 0, 2: 0, 3: 0 }, shortcut = 0, gaps = [], parOk = 0;
for (let n = 1; n <= 1000; n++) {
  const raw = ff.makeLevel(n), s = ff.getLevel(n), S = solve(raw), shouldFix = S.trueMin < raw.minTaps;
  ok(shouldFix === known.has(n), "level " + n + ": known-issue list out of date");
  ok((s.minTaps !== raw.minTaps) === shouldFix, "level " + n + ": best taps " + (shouldFix ? "not fixed" : "changed unexpectedly"));
  ok(s.minTaps === S.trueMin || !shouldFix ? true : false, "level " + n + ": fixed value is not the solver minimum");
  if (shouldFix) { ok(s.minTaps === S.trueMin, "level " + n + ": fixed value " + s.minTaps + " != solver " + S.trueMin); changed++; gaps.push(raw.minTaps - s.minTaps);
    ok(s.par === raw.minTaps, "level " + n + ": par should be the intended route's taps"); if (s.par === raw.minTaps) parOk++;
    intended[ff.starsFor(s, raw.minTaps)]++; if (ff.starsFor(s, S.trueMin) === 3) shortcut++;
    ok(ff.starsFor(s, s.par + 2) === 2 && ff.starsFor(s, s.par + 3) === 1 && ff.starsFor(s, s.par) === 3, "level " + n + ": star thresholds wrong"); }
  else ok(s.par === undefined && ff.starsFor(s, s.minTaps) === 3 && ff.starsFor(s, s.minTaps + 2) === 2 && ff.starsFor(s, s.minTaps + 3) === 1, "level " + n + ": unchanged level got a different star rule");
  ok(s.tapLimit === raw.tapLimit, "level " + n + ": tap limit changed");
  ok(s.tapLimit === null || S.trueMin <= s.tapLimit, "level " + n + ": level could become unwinnable");
  const a = canonical(raw), b = canonical(Object.assign({}, s, { minTaps: raw.minTaps })); ok(a === b, "level " + n + ": something other than best taps changed");
  ok(sha(canonical(s)).slice(0, 32) === served.levels[n], "level " + n + ": differs from the served golden fingerprint");
}
ok(changed === 150, "expected 150 fixes, got " + changed);
ok(intended[3] === 150, "hybrid: intended route must earn 3 stars everywhere");
console.log((bad.length ? "FAIL  " + bad.length + " problem(s) of " + checks + " checks\n" + bad.slice(0, 12).join("\n") : "PASS  " + checks + " checks") + " | " + changed + " levels fixed | tap limits untouched | no level can become unwinnable");
console.log("  Hybrid stars on the " + changed + " fixed levels, for a player who follows the INTENDED route:");
console.log("    3 stars: " + intended[3] + " | 2 stars: " + intended[2] + " | 1 star: " + intended[1] + "   (hybrid rule: unchanged from before the fix)");
console.log("    A player who finds the shortcut earns 3 stars on " + shortcut + " of " + changed + ". Average shortcut saves " + (gaps.reduce((a, b) => a + b, 0) / gaps.length).toFixed(1) + " taps, max " + Math.max(...gaps) + ".");
process.exit(bad.length ? 1 : 0);
