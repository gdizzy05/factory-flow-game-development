// Cross-checks the independent solver against (a) brute force and (b) the game's own simulator.
const { loadGenerator } = require("../tools/levelLoader");
const { compile, walkFull, winsFull, solve } = require("../tools/solver");
const project = process.argv[2] || "project/Factory_Flow_Claude_v8_block8.json";
const ff = loadGenerator(project);
let bad = [], checks = 0, brute = 0, diff = 0;
const ok = (c, m) => { checks++; if (!c) bad.push(m); };
function rnd(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
for (let n = 1; n <= 1000; n++) {
  const L = ff.makeLevel(n), S = solve(L), C = S.C;
  ok(!S.aborted, "level " + n + " solver hit node cap");
  // (b) differential test vs ff.simulate on random full configurations
  const rng = rnd(n * 31 + 7);
  for (let k = 0; k < 60; k++) {
    const dirs = C.jInit.map(() => Math.floor(rng() * 4));
    C.jPos.forEach(([c, r], j) => { L.grid[r][c].dir = dirs[j]; });
    const sim = ff.simulate(L);
    const mine = C.pk.map((p) => walkFull(C, p, dirs));
    diff++;
    ok(JSON.stringify(sim.ends) === JSON.stringify(mine), "level " + n + " simulator disagrees with solver on config " + dirs.join(""));
  }
  // (a) brute force on small levels
  if (C.J <= 8 && !S.aborted) {
    let bmin = Infinity, bcount = 0;
    const dirs = new Array(C.J).fill(0);
    for (let m = 0; m < Math.pow(4, C.J); m++) {
      let x = m, cost = 0;
      for (let j = 0; j < C.J; j++) { dirs[j] = x & 3; x >>= 2; cost += (dirs[j] - C.jInit[j] + 4) % 4; }
      if (winsFull(C, dirs)) { bcount++; if (cost < bmin) bmin = cost; }
    }
    brute++;
    ok(bmin === S.trueMin, "level " + n + " brute-force min " + bmin + " != solver " + S.trueMin);
    ok(bcount === S.winningConfigs, "level " + n + " brute-force count " + bcount + " != solver " + S.winningConfigs);
  }
}
console.log((bad.length ? "FAIL  " + bad.length + " problems" : "PASS") + "  " + checks + " checks | " + brute + " levels brute-forced | " + diff + " random configs compared with ff.simulate");
if (bad.length) console.log(bad.slice(0, 10).join("\n"));
process.exit(bad.length ? 1 : 0);
