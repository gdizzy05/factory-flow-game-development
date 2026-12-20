// Blocks 6+7 test: generator v2 packs ff_pack_0000..0007 (levels 1001-1800). Everything is re-checked with code that did NOT generate the levels.
const fs = require("fs"), assert = require("assert");
const { loadGenerator } = require("../tools/levelLoader");
const { buildPack, crc32 } = require("../tools/pack_tool");
const { solve, compile, walkFull, winsFull } = require("../tools/solver");
const G = require("../tools/gen_v2");
const project = process.argv[2] || "project/Factory_Flow_Claude_v8_block8.json";
const ff = loadGenerator(project);
let bad = [], checks = 0; const ok = (c, m) => { checks++; if (!c) bad.push(m); };
const manifest = JSON.parse(fs.readFileSync("packs/manifest.json", "utf8")).packs, { sha256 } = require("../tools/pack_tool");
const files = fs.readdirSync("packs").filter((f) => /^ff_pack_\d{4}\.json$/.test(f)).sort(), packs = files.map((f) => JSON.parse(fs.readFileSync("packs/" + f, "utf8")));
const rep = JSON.parse(fs.readFileSync("tests/gen_v2_range_report.json", "utf8")).levels; const NLEV = packs.length * 100; ok(packs.length === 8, "expected 8 packs, found " + packs.length);
const clone = (x) => JSON.parse(JSON.stringify(x));
// 1) the game's own loader accepts the pack
packs.forEach((p, i) => { const why = ff.verifyPack(clone(p), 1001 + 100 * i); ok(why === "", "game loader refuses " + files[i] + ": " + why);
  const mf = manifest.find((m) => m.file === files[i]); ok(mf && mf.crc32 === p.crc32 && mf.first === p.first && mf.sha256 === sha256(fs.readFileSync("packs/" + files[i])), files[i] + " does not match the manifest"); });
const levels = [].concat(...packs.map((p) => p.levels.map((r) => ff.decodeLevel(r)))); ok(levels.length === NLEV, "expected " + NLEV + " levels");
// 2) reproducible: regenerating from the same seeds gives the identical pack (same checksum)
const taken = new Set(); for (let n = 1; n <= 1000; n++) taken.add(G.symKey(ff.makeLevel(n)));
for (let p = 0; p < packs.length; p++) { const regen = []; for (let n = 1001 + 100 * p; n < 1101 + 100 * p; n++) { const r = G.generateLevel(n, taken); taken.add(r.key); regen.push(r.L); }
  ok(buildPack(regen, 1001 + 100 * p).crc32 === packs[p].crc32, "regenerating pack " + p + " gave a different result (not reproducible)"); }
// 3) duplicate detection sees through rotation / mirror / colour swap
let symBad = 0; for (let n = 1; n <= 1000; n += 37) { const L = ff.makeLevel(n); const base = G.symKey(L);
  for (let t = 0; t < 8; t++) { const T = G.transform(L, t); const g = []; for (let r = 0; r < T.rows; r++) g.push(new Array(T.cols).fill(null)); T.items.forEach((i) => { g[i.r][i.c] = i.cell; });
    const perm = [3, 5, 0, 1, 2, 4]; const L2 = { cols: T.cols, rows: T.rows, grid: g.map((row) => row.map((c) => (c && c.colour !== undefined ? Object.assign({}, c, { colour: perm[c.colour] }) : c))), packages: T.pk.map((p) => ({ c: p.c, r: p.r, colour: perm[p.colour] })) };
    if (G.symKey(L2) !== base) symBad++; } }
ok(symBad === 0, "symmetry key changed under rotate/mirror/colour-swap " + symBad + " times");
const keys = new Map(); let dupEra1 = 0; for (let n = 1; n <= 1000; n++) { const k = G.symKey(ff.makeLevel(n)); if (keys.has(k)) dupEra1++; keys.set(k, n); }
let dupNew = 0; levels.forEach((L) => { const k = G.symKey(L); if (keys.has(k)) dupNew++; keys.set(k, L.n); });
ok(dupNew === 0, dupNew + " new levels duplicate an existing level (counting rotations/mirrors)");
const a = ff.makeLevel(500), b = ff.makeLevel(501); ok(G.symKey(a) !== G.symKey(b), "different levels share a key");
// 4) every level, re-measured by the independent solver
let brute = 0, diffs = 0, shortcuts = 0, trueBits = [];
function rnd(seed) { let x = seed >>> 0; return () => { x = (x + 0x6D2B79F5) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
levels.forEach((L, i) => {
  const m = rep[i], S = solve(L), C = S.C, slot = G.slotFor(L.n);
  ok(L.n === 1001 + i, "numbering"); ok(ff.checkLevel(L) === "", "level " + L.n + " fails the game's sanity check");
  ok(!S.aborted && S.solvable, "level " + L.n + " not solvable"); ok(L.minTaps === S.trueMin, "level " + L.n + ": best taps " + L.minTaps + " != solver " + S.trueMin);
  const natural = L.junctions.reduce((s, j) => s + ((j.cell.sol - j.cell.dir + 4) % 4), 0);
  ok(L.tapLimit === natural + 2, "level " + L.n + ": tap limit should be intended route + 2");
  ok((L.par === undefined) === (natural === S.trueMin) && (L.par === undefined || L.par === natural), "level " + L.n + ": par wrong"); if (L.par !== undefined) shortcuts++;
  const bits = -Math.log2(S.winFraction); trueBits.push(bits); ok(Math.abs(bits - slot.target) <= slot.w + 1e-9, "level " + L.n + ": difficulty " + bits.toFixed(1) + " outside window " + slot.target.toFixed(1) + "+/-" + slot.w.toFixed(1));
  ok(Math.abs(bits - m.bits) < 0.01, "level " + L.n + ": report disagrees with re-measurement");
  ok(S.J - S.usedJunctions <= 1, "level " + L.n + ": more than 1 junction never matters"); ok(L.cols <= 7 && L.rows <= 9 && L.packages.length <= 6, "level " + L.n + " board/package limits");
  ok(L.world === Math.floor((L.n - 1001) / 200) + 10, "level " + L.n + " world index");
  const rng = rnd(L.n * 13 + 5); for (let q = 0; q < 40; q++) { const dirs = C.jInit.map(() => Math.floor(rng() * 4)); C.jPos.forEach(([c, r], j) => { L.grid[r][c].dir = dirs[j]; });
    const sim = ff.simulate(L), mine = C.pk.map((p) => walkFull(C, p, dirs)); diffs++; ok(JSON.stringify(sim.ends) === JSON.stringify(mine), "level " + L.n + ": game simulator disagrees with solver"); }
  if (C.J <= 8) { let bmin = 1e9, bc = 0; const dirs = new Array(C.J).fill(0); for (let mm = 0; mm < Math.pow(4, C.J); mm++) { let x = mm, cost = 0; for (let j = 0; j < C.J; j++) { dirs[j] = x & 3; x >>= 2; cost += (dirs[j] - C.jInit[j] + 4) % 4; } if (winsFull(C, dirs)) { bc++; if (cost < bmin) bmin = cost; } }
    brute++; ok(bmin === S.trueMin && bc === S.winningConfigs, "level " + L.n + ": brute force disagrees with solver"); }
});
// 5) difficulty shape and variety
let maxRise = -99, worstDrop = 0; for (let i = 1; i < trueBits.length; i++) { const d = trueBits[i] - trueBits[i - 1]; maxRise = Math.max(maxRise, d); if (levels[i - 1].n % 10 !== 0) worstDrop = Math.max(worstDrop, -d); }
ok(maxRise <= 6, "a level is " + maxRise.toFixed(1) + " bits harder than the one before (limit 6)"); ok(worstDrop <= 6, "a drop of " + worstDrop.toFixed(1) + " bits that does not follow a gate");
const avg = (arr) => arr.reduce((s, x) => s + x, 0) / arr.length, gate = levels.map((L, i) => (L.n % 10 === 0 ? trueBits[i] : null)).filter((x) => x !== null), first = levels.map((L, i) => (L.n % 10 === 1 ? trueBits[i] : null)).filter((x) => x !== null);
ok(avg(gate) - avg(first) >= 3, "gate levels are not clearly harder than recovery levels (" + (avg(gate) - avg(first)).toFixed(1) + " bits)");
const share = {}; rep.forEach((m) => { share[m.arch] = (share[m.arch] || 0) + 1; }); let worstShare = 0;
for (let w = 0; w < NLEV / 200; w++) { const s = {}; rep.slice(w * 200, w * 200 + 200).forEach((m) => { s[m.arch] = (s[m.arch] || 0) + 1; }); const top = Math.max(...Object.values(s)) / 2; worstShare = Math.max(worstShare, top); ok(Object.keys(s).length >= 5 && top <= 40, "world " + (11 + w) + " layout variety: " + JSON.stringify(s)); }
ok(new Set(rep.map((m) => m.grid)).size >= 2, "board sizes do not vary");
// 6) guards
let threw = ""; try { G.generateLevel(2500, new Set()); } catch (e) { threw = e.message; } ok(/new mechanic/.test(threw), "generator should refuse slots a mechanic-free board cannot reach");
const tampered = clone(packs[0]); tampered.levels[10].k[2][3] = (tampered.levels[10].k[2][3] + 1) % 4; ok(ff.verifyPack(tampered, 1001) !== "", "tampered sample pack accepted");
console.log(bad.length ? "FAIL  " + bad.length + " problem(s) of " + checks + " checks\n" + bad.slice(0, 15).join("\n") : "PASS  " + checks + " checks");
console.log("  " + NLEV + " levels re-verified by the independent solver | " + brute + " brute-forced | " + diffs + " random setups compared with the game simulator | reproducible (all " + packs.length + " pack checksums match)");
console.log("  archetypes " + JSON.stringify(share) + " | biggest single-layout share in any world " + worstShare.toFixed(0) + "% | " + shortcuts + " shortcut levels | biggest rise " + maxRise.toFixed(1) + " bits | biggest non-gate drop " + worstDrop.toFixed(1) + " | Era-1 internal duplicates (info): " + dupEra1);
process.exit(bad.length ? 1 : 0);
