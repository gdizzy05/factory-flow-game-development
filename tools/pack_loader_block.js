
// =====================================================================================
// LEVEL PACKS + BEST-TAPS FIX (Block 5)
// Levels 1..1000 still come from ff.makeLevel (frozen). Levels from cfg.PACK_FIRST up come from data packs
// (JSON resources named ff_pack_0000, ff_pack_0001, ...). Nothing here changes gameplay while TOTAL_LEVELS is 1000.
// =====================================================================================
ff.BEST_FIX = __BEST_FIX__;   // level -> TRUE minimum taps (D7). Only used when cfg.USE_TRUE_BEST is true.

ff.crc32 = (function () {
  const table = [];
  for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); table[i] = c >>> 0; }
  return function (str) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < str.length; i++) crc = table[(crc ^ str.charCodeAt(i)) & 0xFF] ^ (crc >>> 8);
    crc = (crc ^ 0xFFFFFFFF) >>> 0;
    return ("00000000" + crc.toString(16)).slice(-8);
  };
})();

// Compact pack record -> the same level object ff.makeLevel returns.
ff.decodeLevel = function (rec) {
  const L = { n: rec.n, cols: rec.c, rows: rec.r, world: rec.w, grid: [], packages: [], junctions: [], coins: [], minTaps: rec.m, tapLimit: rec.t, hint: rec.h };
  if (rec.a !== undefined) L.attempts = rec.a;
  for (let r = 0; r < L.rows; r++) { const row = []; for (let c = 0; c < L.cols; c++) row.push(null); L.grid.push(row); }
  for (let i = 0; i < rec.k.length; i++) {
    const a = rec.k[i], c = a[0], r = a[1], t = a[2]; let cell;
    if (t === "c") { cell = { t: "conveyor", dir: a[3] }; if (a[4] !== null) cell.owner = a[4]; if (a[5] & 1) cell.coin = true; if (a[5] & 2) cell.decoy = true; }
    else if (t === "j") { cell = { t: "junction", dir: a[3], sol: a[4] }; if (a[5] !== null) cell.incoming = a[5]; if (a[6] !== null) cell.owner = a[6]; }
    else if (t === "d") { cell = { t: "destination", colour: a[3] }; if (a[4]) cell.decoy = true; }
    else if (t === "o") { cell = { t: "obstacle", kind: a[3] }; }
    else throw new Error("unknown cell type");
    if (!(c >= 0 && c < L.cols && r >= 0 && r < L.rows)) throw new Error("cell outside board");
    L.grid[r][c] = cell;
  }
  for (let i = 0; i < rec.p.length; i++) L.packages.push({ c: rec.p[i][0], r: rec.p[i][1], colour: rec.p[i][2] });
  for (let i = 0; i < rec.j.length; i++) {
    const cell = L.grid[rec.j[i][1]] && L.grid[rec.j[i][1]][rec.j[i][0]];
    if (!cell || cell.t !== "junction") throw new Error("junction list does not match board");
    L.junctions.push({ c: rec.j[i][0], r: rec.j[i][1], cell: cell });
  }
  return L;
};

// Short text fingerprint of everything the player sees or can do in a level.
ff.levelSig = function (L) {
  return JSON.stringify([L.n, L.cols, L.rows, L.world, L.minTaps, L.tapLimit, L.hint || "",
    L.grid.map(function (row) { return row.map(function (c) { return c ? [c.t, c.dir, c.sol, c.colour, c.owner, c.coin ? 1 : 0, c.decoy ? 1 : 0, c.kind, c.incoming] : 0; }); }),
    L.packages.map(function (p) { return [p.c, p.r, p.colour]; }), L.junctions.map(function (j) { return [j.c, j.r]; })]);
};

// Sanity check any level that comes from outside the code: sensible shape, unsolved at start, solvable.
ff.checkLevel = function (L) {
  if (!(L.cols >= 3 && L.cols <= 10 && L.rows >= 3 && L.rows <= 12)) return "bad board size";
  if (!(L.packages.length >= 1 && L.packages.length <= 8)) return "bad package count";
  if (!(L.minTaps >= 1)) return "bad best-taps number";
  if (L.tapLimit !== null && !(L.tapLimit >= L.minTaps)) return "tap limit below best taps";
  if (ff.simulate(L).win) return "already solved at start";
  const saved = L.junctions.map(function (j) { return j.cell.dir; });
  L.junctions.forEach(function (j) { j.cell.dir = j.cell.sol; });
  const ok = ff.simulate(L).win;
  L.junctions.forEach(function (j, i) { j.cell.dir = saved[i]; });
  return ok ? "" : "intended solution fails";
};

// Returns "" if the pack file is good, otherwise a short reason.
ff.verifyPack = function (json, expectFirst) {
  if (!json || typeof json !== "object") return "not a pack file";
  if (json.format !== 1) return "unknown pack format";
  if (!Array.isArray(json.levels) || json.levels.length !== json.count || json.count < 1) return "level count mismatch";
  if (expectFirst !== undefined && json.first !== expectFirst) return "wrong first level";
  if (ff.crc32(JSON.stringify(json.levels)) !== json.crc32) return "checksum mismatch (file damaged)";
  for (let i = 0; i < json.levels.length; i++) {
    const rec = json.levels[i];
    if (!rec || rec.n !== json.first + i) return "level numbering broken at position " + i;
    let L; try { L = ff.decodeLevel(rec); } catch (e) { return "level " + rec.n + " unreadable"; }
    const bad = ff.checkLevel(L); if (bad) return "level " + rec.n + ": " + bad;
  }
  return "";
};

ff._packs = {};
ff.packFirstOf = function (n) { return cfg.PACK_FIRST + Math.floor((n - cfg.PACK_FIRST) / cfg.PACK_SIZE) * cfg.PACK_SIZE; };
ff.packName = function (n) { return cfg.PACK_PREFIX + ("0000" + Math.floor((n - cfg.PACK_FIRST) / cfg.PACK_SIZE)).slice(-4); };

// Load + verify one pack by resource name. cb(true, "") on success, cb(false, reason) otherwise. Failures are not cached, so it can be retried.
ff.ensurePackByName = function (name, first, cb) {
  const have = ff._packs[name];
  if (have) { cb(true, ""); return; }
  let mgr = null;
  try { mgr = runtimeScene.getGame().getJsonManager(); } catch (e) { mgr = null; }
  if (!mgr) { cb(false, "no JSON manager"); return; }
  try {
    mgr.loadJson(name, function (err, json) {
      if (err || !json) { cb(false, String((err && err.message) || err || "empty file")); return; }
      let why = "";
      try { why = ff.verifyPack(json, first); } catch (e) { why = "verification crashed"; }
      if (why) { cb(false, why); return; }
      const byN = {}; json.levels.forEach(function (rec) { byN[rec.n] = rec; });
      ff._packs[name] = { byN: byN, first: json.first, count: json.count };
      cb(true, "");
    });
  } catch (e) { cb(false, String((e && e.message) || e)); }
};
ff.ensurePack = function (n, cb) { ff.ensurePackByName(ff.packName(n), ff.packFirstOf(n), cb); };

// The level the game should play. Levels 1..PACK_FIRST-1: frozen generator (+ true best taps if enabled). Higher: from a loaded pack, or null if not loaded yet.
ff.getLevel = function (n) {
  n = Math.floor(n);
  if (n < cfg.PACK_FIRST) {
    const L = ff.makeLevel(n);
    if (cfg.USE_TRUE_BEST && ff.BEST_FIX[n]) L.minTaps = ff.BEST_FIX[n];
    return L;
  }
  const p = ff._packs[ff.packName(n)];
  if (!p || !p.byN[n]) return null;
  return ff.decodeLevel(p.byN[n]);
};

// Device self-test: loads the small test pack shipped in assets/packs and compares every level with the generator.
ff.packStatus = "";
ff.packSelfTest = function (cb) {
  const t0 = Date.now(); ff.packStatus = "PACKS: testing...";
  ff.ensurePackByName("ff_pack_selftest", 1, function (ok, why) {
    let bad = ok ? "" : why;
    if (ok) {
      const p = ff._packs["ff_pack_selftest"];
      for (let n = p.first; n < p.first + p.count && !bad; n++) {
        let A, B; try { A = ff.decodeLevel(p.byN[n]); B = ff.makeLevel(n); } catch (e) { bad = "level " + n + " crashed"; break; }
        if (ff.levelSig(A) !== ff.levelSig(B)) bad = "level " + n + " differs from the generator";
      }
    }
    ff.packStatus = bad ? "PACKS FAIL: " + bad : "PACKS OK: " + ff._packs["ff_pack_selftest"].count + " levels loaded and verified in " + (Date.now() - t0) + " ms";
    try { console.log("FF " + ff.packStatus); } catch (e) { /* no console */ }
    if (cb) cb(!bad, ff.packStatus);
  });
};
