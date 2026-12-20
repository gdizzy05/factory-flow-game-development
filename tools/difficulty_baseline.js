// Block 4 baseline: measured facts about levels 1-1000 that the difficulty plan is built on.
const fs = require("fs"), zlib = require("zlib");
const { loadGenerator, canonical } = require("./levelLoader");
const { solve, T } = require("./solver");
const ff = loadGenerator(process.argv[2] || "project/Factory_Flow_Claude_v8_block8.json");
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
const rows = [], texts = [];
let shortcutLevels = 0, mismatch = 0;
function visited(C, p, dirs) {          // cells a package passes through
  const out = []; let c = p.start % C.cols, r = Math.floor(p.start / C.cols); const seen = new Set([p.start]); out.push([c, r]);
  for (;;) {
    const i = r * C.cols + c, t = C.type[i];
    if (t === T.empty || t === T.obstacle || t === T.reserved || t === T.destination) return out;
    const d = t === T.conveyor ? C.fixedDir[i] : dirs[C.jIndex[i]];
    const nc = c + DX[d], nr = r + DY[d];
    if (nc < 0 || nc >= C.cols || nr < 0 || nr >= C.rows) return out;
    const ni = nr * C.cols + nc; if (C.type[ni] === T.obstacle || seen.has(ni)) return out;
    c = nc; r = nr; seen.add(ni); out.push([c, r]);
  }
}
for (let n = 1; n <= 1000; n++) {
  const L = ff.makeLevel(n), S = solve(L), C = S.C;
  const cnt = { obstacles: 0, decoyDest: 0, spurs: 0, coins: 0 };
  L.grid.forEach((row) => row.forEach((c) => { if (!c) return; if (c.t === "obstacle") cnt.obstacles++; if (c.t === "destination" && c.decoy) cnt.decoyDest++; if (c.t === "conveyor" && c.decoy) cnt.spurs++; if (c.coin) cnt.coins++; }));
  const cell = Math.max(64, Math.min(128, Math.min(680 / L.cols, 735 / L.rows)));
  let usesSpur = false;
  if (S.trueMin < L.minTaps) {
    mismatch++;
    const dirs = C.jInit.map((init, j) => (S.bestAssign[j] === -1 ? init : S.bestAssign[j]));
    usesSpur = C.pk.some((p) => visited(C, p, dirs).some(([c, r]) => L.grid[r][c] && L.grid[r][c].decoy && L.grid[r][c].t === "conveyor"));
    if (usesSpur) shortcutLevels++;
  }
  texts.push(canonical(L));
  rows.push({ n, cols: L.cols, rows: L.rows, cellPx: Math.round(cell), packages: L.packages.length, J: S.J, usedJ: S.usedJunctions, trueMin: S.trueMin, claimedMin: L.minTaps,
    bits: S.winningConfigs > 0 ? -Math.log2(S.winFraction) : null, ...cnt, usesSpurShortcut: usesSpur });
}
const avg = (a, k) => a.reduce((s, r) => s + r[k], 0) / a.length;
const bands = [];
for (let b = 0; b < 20; b++) {
  const s = rows.slice(b * 50, b * 50 + 50), bits = s.map((r) => r.bits).sort((a, b) => a - b);
  bands.push({ from: b * 50 + 1, to: b * 50 + 50, grid: s[49].cols + "x" + s[49].rows, cellPx: s[49].cellPx, packages: +avg(s, "packages").toFixed(1), J: +avg(s, "J").toFixed(1), trueMin: +avg(s, "trueMin").toFixed(1),
    bitsAvg: +avg(s, "bits").toFixed(1), bitsMin: +bits[0].toFixed(1), bitsMax: +bits[49].toFixed(1), obstacles: +avg(s, "obstacles").toFixed(1), decoyDest: +avg(s, "decoyDest").toFixed(1), spurs: +avg(s, "spurs").toFixed(1) });
}
const all = texts.join("\n"), raw = Buffer.byteLength(all), gz = zlib.gzipSync(all).length;
const out = { generatedFrom: "levels 1-1000", mismatchLevels: mismatch, mismatchUsingSpurShortcut: shortcutLevels,
  storage: { avgBytesPerLevelRaw: Math.round(raw / 1000), rawKBfor1000: Math.round(raw / 1024), gzipKBfor1000: Math.round(gz / 1024), est9000RawMB: +(raw * 9 / 1048576).toFixed(1), est9000GzipMB: +(gz * 9 / 1048576).toFixed(1) },
  maxBits: Math.max(...rows.map((r) => r.bits)), maxJ: Math.max(...rows.map((r) => r.J)), bands, levels: rows };
fs.writeFileSync("tests/difficulty_baseline.json", JSON.stringify(out));
console.log("band          grid  cellPx  pk    J  trueMin  bitsAvg(min-max)   obst decoyD spurs");
for (const b of bands) console.log(String(b.from).padStart(4) + "-" + String(b.to).padEnd(5) + " " + b.grid.padEnd(5) + String(b.cellPx).padStart(6) + String(b.packages).padStart(6) + String(b.J).padStart(6) + String(b.trueMin).padStart(8) + ("  " + b.bitsAvg + " (" + b.bitsMin + "-" + b.bitsMax + ")").padEnd(22) + String(b.obstacles).padStart(5) + String(b.decoyDest).padStart(6) + String(b.spurs).padStart(7));
console.log("\nmismatch levels", mismatch, "| of which cheapest solution rides a decoy spur:", shortcutLevels);
console.log("max bits", out.maxBits.toFixed(1), "| max junctions", out.maxJ);
console.log("storage", JSON.stringify(out.storage));
