// Block 6: LEVEL GENERATOR v2 (build side, runs in Node, never inside the game).
// Same tile conventions as v1 (conveyor / junction / destination / obstacle, owner, decoy, sol, incoming) so the game, the solver and the packs all accept its levels.
// Differences from v1: difficulty-targeted search, 6 layout archetypes, true best taps from the solver, symmetry-proof duplicate detection, reproducible seeds.
const crypto = require("crypto");
const { solve } = require("./solver");
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];

// ---------- reproducible randomness ----------
const seedOf = (text) => crypto.createHash("sha256").update(text).digest().readUInt32BE(0);
function makeRng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.int = (n) => Math.floor(f() * n); f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.weighted = (items, weights) => { let s = 0; weights.forEach((w) => { s += w; }); let x = f() * s; for (let i = 0; i < items.length; i++) { x -= weights[i]; if (x < 0) return items[i]; } return items[items.length - 1]; };
  return f;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- difficulty targets (spec section 6) ----------
const MULT = [0.85, 0.90, 0.95, 1.00, 1.00, 1.05, 1.10, 1.00, 1.15, 1.25];   // position 1..10 in each block of 10; 10 = gate
function baseDI(n) { return n <= 3000 ? 17 + 7 * (n - 1001) / 1999 : n <= 6000 ? 24 + 6 * (n - 3001) / 2999 : 30 + 4 * (n - 6001) / 3999; }
const mechanicLoad = (n) => 0;                    // new mechanics (spec section 7) are not built yet, so every level is mechanic-free for now
const BITS_CAP = 25;                              // search bits cannot honestly go much higher on a 7x9 board
function slotFor(n) {
  const pos = (n - 1) % 10, base = baseDI(n), M = mechanicLoad(n);
  const target = base * MULT[pos] - 3 * M, w = Math.min(1.5, (6 - 0.15 * base) / 2);   // window shrinks so no level is >6 harder than the previous one
  return { pos: pos + 1, base, target, w, gate: pos === 9, M };
}

// ---------- layout archetypes ----------
const ARCHETYPES = ["open", "highway", "zigzag", "crossfire", "fortress", "funnel"];
const ARCH_WEIGHTS = [0.25, 0.15, 0.15, 0.15, 0.15, 0.15];
function archetypeFor(n) { const r = makeRng(seedOf("FFv2arch|" + n)); return r.weighted(ARCHETYPES, ARCH_WEIGHTS); }
const SIZES = [[7, 9], [7, 9], [7, 9], [7, 8], [6, 9]];

// ---------- one candidate ----------
function candidate(n, k, arch, shift) {
  const rng = makeRng(seedOf("FFv2|" + n + "|" + k));
  const size = rng.pick(SIZES), cols = size[0], rows = size[1], cells = cols * rows;
  const np = clamp(Math.round(4.7 + 0.9 * shift + (rng() - 0.5) * 1.4), 3, 6);
  const rescue = k >= 300;   // rescue mode (only after 300 failed attempts): shorter routes when the level is too hard, so easy slots stay reachable
  const avg = rescue ? clamp(cells * clamp(0.5 + 0.08 * Math.min(shift, 0), 0.22, 0.5) / np, 3, 9) : clamp(cells * 0.5 / np, 4, 9), Lmin = Math.max(3, Math.floor(avg * 0.7)), Lmax = Math.min(14, Math.ceil(avg * 1.3));
  const p = { cols, rows, np, Lmin, Lmax,
    pThrough: clamp(0.25 + 0.15 * shift + (rng() - 0.5) * 0.3, 0.05, 0.6), pBranch: 0.5 + rng() * 0.45,
    decoys: 2 + rng.int(7), obstacles: 3 + rng.int(7), coins: 1 + (n % 3), keepSolved: 0.05 + rng() * 0.2 };
  const grid = []; for (let r = 0; r < rows; r++) grid.push(new Array(cols).fill(null));
  const inb = (c, r) => c >= 0 && c < cols && r >= 0 && r < rows;
  const palette = [0, 1, 2, 3, 4, 5]; for (let i = 5; i > 0; i--) { const j = rng.int(i + 1); const t = palette[i]; palette[i] = palette[j]; palette[j] = t; }
  const world = Math.floor((n - 1001) / 200) + 10;
  const L = { n, cols, rows, world, grid, packages: [], junctions: [], coins: [] };
  const straightW = { open: 2, highway: 6, zigzag: 0.35, crossfire: 2, fortress: 2, funnel: 2.5 }[arch];
  const paths = [];
  for (let kk = 0; kk < p.np; kk++) {
    let best = null;
    const tries = (arch === "highway" || arch === "funnel") ? 4 : 1;
    for (let attempt = 0; attempt < 70 && !best; attempt++) {
      let bestScore = -1e9, bestPath = null;
      for (let tcount = 0; tcount < tries; tcount++) {
        const free = [], wts = [];
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (!grid[r][c]) {
          const edge = c === 0 || r === 0 || c === cols - 1 || r === rows - 1; let w = edge ? 3 : 1;
          if (arch === "highway") w = (c === 0 || r === 0) ? 6 : 0.3;
          else if (arch === "crossfire") w = (kk % 2 === 0 ? c === 0 : c === cols - 1) ? 6 : 0.3;
          else if (arch === "funnel") w = r === 0 ? 7 : 0.2;
          free.push([c, r]); wts.push(w);
        }
        if (!free.length) break;
        const s = rng.weighted(free, wts), want = p.Lmin + rng.int(p.Lmax - p.Lmin + 1);
        const cand = [{ c: s[0], r: s[1] }], seen = {}; seen[s[1] * cols + s[0]] = 1; let last = -1;
        while (cand.length < want) {
          const cur = cand[cand.length - 1], opts = [], ow = [];
          for (let d = 0; d < 4; d++) { const nc = cur.c + DX[d], nr = cur.r + DY[d]; if (!inb(nc, nr) || grid[nr][nc] || seen[nr * cols + nc]) continue; opts.push(d); ow.push(d === last ? straightW : 1); }
          if (!opts.length) break;
          const d = rng.weighted(opts, ow); last = d; const nc = cur.c + DX[d], nr = cur.r + DY[d]; cand.push({ c: nc, r: nr }); seen[nr * cols + nc] = 1;
        }
        if (cand.length < Math.max(3, p.Lmin)) continue;
        const a = cand[0], b = cand[cand.length - 1];
        const score = arch === "highway" ? Math.abs(a.c - b.c) + Math.abs(a.r - b.r) : arch === "funnel" ? b.r : 0;
        if (score > bestScore) { bestScore = score; bestPath = cand; }
      }
      best = bestPath;
    }
    if (!best) return null;
    paths.push(best); for (const q of best) grid[q.r][q.c] = { t: "reserved" };
  }
  const colourOf = []; for (let i = 0; i < p.np; i++) colourOf.push(palette[i % 6]);
  paths.forEach((path, kk) => {
    const dirs = []; for (let i = 0; i < path.length - 1; i++) { const dc = path[i + 1].c - path[i].c, dr = path[i + 1].r - path[i].r; dirs.push(dc === 1 ? 0 : dr === 1 ? 1 : dc === -1 ? 2 : 3); }
    L.packages.push({ c: path[0].c, r: path[0].r, colour: colourOf[kk] });
    for (let i = 0; i < path.length; i++) {
      const q = path[i];
      if (i === path.length - 1) { grid[q.r][q.c] = { t: "destination", colour: colourOf[kk] }; continue; }
      const turn = i > 0 && dirs[i] !== dirs[i - 1], through = i > 0 && !turn && rng() < p.pThrough;
      if (turn || through) { const cell = { t: "junction", sol: dirs[i], dir: dirs[i], incoming: dirs[i - 1], owner: kk }; grid[q.r][q.c] = cell; L.junctions.push({ c: q.c, r: q.r, cell }); }
      else grid[q.r][q.c] = { t: "conveyor", dir: dirs[i], owner: kk };
    }
  });
  let decoysLeft = p.decoys;
  for (const jn of L.junctions.slice()) for (let d = 0; d < 4; d++) {
    if (d === jn.cell.sol || rng() > p.pBranch) continue;
    const nc = jn.c + DX[d], nr = jn.r + DY[d]; if (!inb(nc, nr) || grid[nr][nc]) continue;
    const len = 1 + rng.int(3), made = []; let c = nc, r = nr;
    while (made.length < len && inb(c, r) && !grid[r][c]) { made.push([c, r]); c += DX[d]; r += DY[d]; }
    if (!made.length) continue;
    const makeDecoy = decoysLeft > 0 && rng() < 0.55;
    made.forEach((q, i) => {
      if (i === made.length - 1 && makeDecoy) { let col = rng.pick(palette); if (col === colourOf[jn.cell.owner]) col = (col + 1) % 6; grid[q[1]][q[0]] = { t: "destination", colour: col, decoy: true }; decoysLeft--; }
      else grid[q[1]][q[0]] = { t: "conveyor", dir: d, owner: -1, decoy: true };
    });
  }
  // obstacles: scattered, or clustered into short walls for "fortress"
  const free = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (!grid[r][c]) free.push([c, r]);
  const nObs = Math.min(arch === "fortress" ? p.obstacles + 4 : p.obstacles, Math.floor(free.length * 0.4));
  if (arch === "fortress") {
    let placed = 0;
    for (let tries2 = 0; tries2 < 80 && placed < nObs; tries2++) {
      const s = rng.pick(free), horiz = rng() < 0.5, len = 2 + rng.int(2), seg = [];
      for (let i = 0; i < len; i++) { const c = s[0] + (horiz ? i : 0), r = s[1] + (horiz ? 0 : i); if (inb(c, r) && !grid[r][c]) seg.push([c, r]); else break; }
      if (seg.length >= 2) seg.forEach((q) => { if (placed < nObs) { grid[q[1]][q[0]] = { t: "obstacle", kind: rng.int(3) }; placed++; } });
    }
  } else for (let i = 0; i < nObs; i++) { const kx = rng.int(free.length), q = free.splice(kx, 1)[0]; grid[q[1]][q[0]] = { t: "obstacle", kind: rng.int(3) }; }
  const spots = []; paths.forEach((path) => path.forEach((q, i) => { const g = grid[q.r][q.c]; if (i > 0 && g.t === "conveyor") spots.push(g); }));
  for (let i = 0; i < p.coins && spots.length; i++) { const kx = rng.int(spots.length); spots.splice(kx, 1)[0].coin = true; }
  let natural = 0;
  for (const jn of L.junctions) { const sol = jn.cell.sol; let init = rng.int(4); if (init === sol && !(rng() < p.keepSolved)) init = (sol + 1 + rng.int(3)) % 4; jn.cell.dir = init; natural += (sol - init + 4) % 4; }
  if (natural < 1 || L.junctions.length < 2) return null;
  L.hint = ""; L.tapLimit = natural + 2; L.minTaps = natural;   // minTaps/par are finalised by the solver
  return { L, natural, arch };
}

// ---------- duplicate detection that sees through rotation, mirroring and colour swaps ----------
function transform(L, t) {
  const mirror = t >> 2, rot = t & 3; let cols = L.cols, rows = L.rows;
  let items = []; L.grid.forEach((row, r) => row.forEach((cell, c) => { if (cell) items.push({ c, r, cell: Object.assign({}, cell) }); }));
  let pk = L.packages.map((p) => ({ c: p.c, r: p.r, colour: p.colour }));
  const flipD = (d) => (d === 0 ? 2 : d === 2 ? 0 : d);
  const dirKeys = ["dir", "sol", "incoming"];
  if (mirror) { items.forEach((i) => { i.c = cols - 1 - i.c; dirKeys.forEach((k) => { if (i.cell[k] !== undefined) i.cell[k] = flipD(i.cell[k]); }); }); pk.forEach((p) => { p.c = cols - 1 - p.c; }); }
  for (let q = 0; q < rot; q++) {
    items.forEach((i) => { const c = rows - 1 - i.r, r = i.c; i.c = c; i.r = r; dirKeys.forEach((k) => { if (i.cell[k] !== undefined) i.cell[k] = (i.cell[k] + 1) % 4; }); });
    pk.forEach((p) => { const c = rows - 1 - p.r, r = p.c; p.c = c; p.r = r; }); const t2 = cols; cols = rows; rows = t2;
  }
  return { cols, rows, items, pk };
}
function symKey(L) {
  let best = null;
  for (let t = 0; t < 8; t++) {
    const T = transform(L, t), order = T.pk.slice().sort((a, b) => a.r - b.r || a.c - b.c), cmap = {};
    order.forEach((p, i) => { cmap[p.colour] = i; });
    const m = new Array(T.cols * T.rows).fill(".");
    T.items.forEach((i) => { const c = i.cell; m[i.r * T.cols + i.c] = c.t === "conveyor" ? "c" + c.dir : c.t === "junction" ? "j" + c.dir + c.sol : c.t === "destination" ? "d" + (cmap[c.colour] === undefined ? "z" : cmap[c.colour]) : "o"; });
    T.pk.forEach((p) => { m[p.r * T.cols + p.c] += "@" + cmap[p.colour]; });
    const key = T.cols + "x" + T.rows + ":" + m.join(","); if (best === null || key < best) best = key;
  }
  return crypto.createHash("sha256").update(best).digest("hex").slice(0, 24);
}

// ---------- generate one level for slot n ----------
function generateLevel(n, taken, opts) {
  opts = opts || {}; const slot = slotFor(n), arch = archetypeFor(n), maxAttempts = opts.maxAttempts || 1500;
  if (slot.target + slot.w > BITS_CAP + 1.5 && !opts.allowOverCap) throw new Error("level " + n + " needs " + slot.target.toFixed(1) + " search bits, above what a mechanic-free board can give; this slot needs a new mechanic");
  let shift = 0, best = null;
  for (let k = 0; k < maxAttempts; k++) {
    const useArch = k >= 800 ? "open" : arch;   // last resort: the plain layout
    const c = candidate(n, k, useArch, shift); if (!c) continue;
    const L = c.L, S = solve(L);
    if (S.aborted || !S.solvable || S.trueMin < 1) continue;
    const bits = -Math.log2(S.winFraction), err = bits - slot.target;
    if (S.J - S.usedJunctions > 1) continue;                                   // at most 1 junction that never matters
    if (L.cols > 7 || L.rows > 9) continue;
    if (Math.abs(err) > slot.w) { shift = clamp(shift + (err < 0 ? 0.2 : -0.2), -2.5, 2.5); if (!best || Math.abs(err) < Math.abs(best.err)) best = { L, S, bits, err, k, natural: c.natural, closest: true }; continue; }
    const key = symKey(L); if (taken.has(key)) continue;
    L.minTaps = S.trueMin; if (c.natural > S.trueMin) L.par = c.natural;
    L.tapLimit = c.natural + 2;
    return { L, key, meta: { n, arch: useArch, rescued: k >= 300, attempts: k + 1, target: +slot.target.toFixed(2), window: slot.w, pos: slot.pos, gate: slot.gate, bits: +bits.toFixed(2), J: S.J, usedJ: S.usedJunctions, packages: L.packages.length, trueMin: S.trueMin, natural: c.natural, grid: L.cols + "x" + L.rows, inWindow: true } };
  }
  throw new Error("level " + n + ": no acceptable candidate in " + maxAttempts + " attempts (target " + slot.target.toFixed(1) + " +/- " + slot.w.toFixed(1) + ", closest was " + (best ? best.bits.toFixed(1) : "none") + ")");
}
module.exports = { generateLevel, slotFor, baseDI, archetypeFor, symKey, transform, candidate, ARCHETYPES, MULT, BITS_CAP, mechanicLoad };
