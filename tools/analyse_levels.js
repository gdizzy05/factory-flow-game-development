const fs = require("fs");
const { loadGenerator } = require("./levelLoader");
const { solve } = require("./solver");
const ff = loadGenerator(process.argv[2] || "project/Factory_Flow_Claude_v8_block8.json");
const rows = [];
for (let n = 1; n <= 1000; n++) {
  const L = ff.makeLevel(n), S = solve(L);
  rows.push({ n, grid: L.cols + "x" + L.rows, packages: L.packages.length, junctions: S.J, usedJunctions: S.usedJunctions,
    claimedMin: L.minTaps, trueMin: S.trueMin, tapLimit: L.tapLimit, solvable: S.solvable, aborted: S.aborted,
    winningConfigs: S.winningConfigs, winFraction: S.winFraction, nodes: S.nodes });
}
fs.writeFileSync("tests/solver_report.json", JSON.stringify(rows));
const f = (x, d = 1) => x.toFixed(d);
const bad = {
  unsolvable: rows.filter((r) => !r.solvable), aborted: rows.filter((r) => r.aborted),
  claimedTooHigh: rows.filter((r) => r.trueMin < r.claimedMin), claimedTooLow: rows.filter((r) => r.trueMin > r.claimedMin),
  overLimit: rows.filter((r) => r.tapLimit !== null && r.trueMin > r.tapLimit),
};
console.log("unsolvable", bad.unsolvable.length, "| aborted", bad.aborted.length, "| claimed min HIGHER than true min", bad.claimedTooHigh.length, "| claimed LOWER", bad.claimedTooLow.length, "| true min over tap limit", bad.overLimit.length);
console.log("claimed-too-high examples:", bad.claimedTooHigh.slice(0, 8).map((r) => r.n + ":" + r.claimedMin + "->" + r.trueMin).join("  "));
const gaps = bad.claimedTooHigh.map((r) => r.claimedMin - r.trueMin);
if (gaps.length) console.log("gap size avg", f(gaps.reduce((a, b) => a + b) / gaps.length), "max", Math.max(...gaps));
console.log("\nlevels       avgJ  avgUsedJ avgTrueMin  avg%winRandom  medianWin%   trivial(>=25%win)  mult-solution");
for (let b = 0; b < 10; b++) {
  const s = rows.slice(b * 100, b * 100 + 100);
  const avg = (k) => s.reduce((a, r) => a + r[k], 0) / s.length;
  const wf = s.map((r) => r.winFraction).sort((a, b) => a - b);
  console.log(String(b * 100 + 1).padStart(4) + "-" + String(b * 100 + 100).padEnd(5) + " " + f(avg("junctions")).padStart(5) + f(avg("usedJunctions")).padStart(9) + f(avg("trueMin")).padStart(11) + f(avg("winFraction") * 100, 3).padStart(14) + f(wf[50] * 100, 3).padStart(13) + String(s.filter((r) => r.winFraction >= 0.25).length).padStart(14) + String(s.filter((r) => r.winningConfigs > Math.pow(4, r.junctions - r.usedJunctions)).length).padStart(16));
}
const one = rows.filter((r) => r.n > 50 && r.trueMin <= 2);
console.log("\nlevels >50 solvable in <=2 taps:", one.length, one.slice(0, 12).map((r) => r.n).join(","));
const unusedJ = rows.filter((r) => r.junctions - r.usedJunctions >= 3);
console.log("levels with >=3 junctions that never matter (decoration):", unusedJ.length);
const easy = rows.filter((r) => r.n > 100 && r.winFraction >= 0.1);
console.log("levels >100 where a random setup wins >=10% of the time:", easy.length, easy.slice(0, 12).map((r) => r.n + "(" + f(r.winFraction * 100, 0) + "%)").join(","));
const hard = rows.slice().sort((a, b) => a.winFraction - b.winFraction).slice(0, 5);
console.log("hardest by random-win odds:", hard.map((r) => r.n + " 1 in " + Math.round(1 / r.winFraction)).join(", "));
console.log("max nodes", Math.max(...rows.map((r) => r.nodes)), "total nodes", rows.reduce((a, r) => a + r.nodes, 0));
// tap-limit headroom
const lim = rows.filter((r) => r.tapLimit !== null);
console.log("tap-limited levels", lim.length, "| slack over TRUE min: min", Math.min(...lim.map((r) => r.tapLimit - r.trueMin)), "avg", f(lim.reduce((a, r) => a + r.tapLimit - r.trueMin, 0) / lim.length));
