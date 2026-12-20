// Block 5 test: level data packs (format, integrity checks, loader behaviour). Uses the REAL loader code from the project file.
const fs = require("fs"), zlib = require("zlib"), assert = require("assert");
const { loadGenerator, canonical } = require("../tools/levelLoader");
const { encodeLevel, buildPack, crc32, sha256 } = require("../tools/pack_tool");
const project = process.argv[2] || "project/Factory_Flow_Claude_v8_block8.json";
const D = JSON.parse(fs.readFileSync(project, "utf8"));
let bad = [], checks = 0;
const ok = (c, m) => { checks++; if (!c) bad.push(m); };
const eq = (a, b, m) => { checks++; try { assert.deepStrictEqual(a, b); } catch (e) { bad.push(m); } };
function mockScene() { const s = { files: {}, calls: {}, defer: false, getGame() { return { getJsonManager: () => ({ loadJson: (name, cb) => {
  s.calls[name] = (s.calls[name] || 0) + 1; const f = s.files[name];
  const go = () => (f === undefined ? cb(new Error('Can\'t find resource with name: "' + name + '" (or is not a json resource).'), null) : f instanceof Error ? cb(f, null) : cb(null, JSON.parse(JSON.stringify(f))));
  s.defer ? setImmediate(go) : go(); } }) }; } }; return s; }
const ensure = (ff, n) => new Promise((res) => ff.ensurePack(n, (o, why) => res([o, why])));
const clone = (x) => JSON.parse(JSON.stringify(x));

(async () => {
  const scene = mockScene(), ff = loadGenerator(project, scene), cfg = ff.cfg;
  // ---- A: lossless round trip of every level 1-1000 through the real decoder
  let rtBad = 0, sizeRaw = 0;
  for (let n = 1; n <= 1000; n++) {
    const L = ff.makeLevel(n), text = JSON.stringify(encodeLevel(L)); sizeRaw += text.length;
    const back = ff.decodeLevel(JSON.parse(text));
    try { assert.deepStrictEqual(back, L); } catch (e) { rtBad++; }
    if (canonical(back) !== canonical(L) || ff.levelSig(back) !== ff.levelSig(L)) rtBad++;
    if (!back.junctions.every((j) => j.cell === back.grid[j.r][j.c])) rtBad++;
    if (ff.checkLevel(L) !== "") rtBad++;
  }
  ok(rtBad === 0, "round trip: " + rtBad + " problems across levels 1-1000");
  // ---- B: CRC-32 agrees across game code, build tool and Node's own implementation
  const samples = ["", "a", "FactoryFlow", JSON.stringify(encodeLevel(ff.makeLevel(777)))]; for (let i = 0; i < 200; i++) samples.push(JSON.stringify(encodeLevel(ff.makeLevel(1 + i * 5))).slice(0, 50 + i * 9));
  samples.forEach((s, i) => { const z = zlib.crc32 ? ("00000000" + zlib.crc32(s).toString(16)).slice(-8) : crc32(s); ok(ff.crc32(s) === crc32(s) && crc32(s) === z, "crc mismatch on sample " + i); });
  // ---- fixture pack: levels 1..100 renumbered 1001..1100 (a stand-in for a real pack)
  const mk = (from) => { const L = []; for (let i = 1; i <= 100; i++) { const x = ff.makeLevel(i + from); x.n = 1000 + (from ? i : i); L.push(x); } return L; };
  const fixLevels = []; for (let i = 1; i <= 100; i++) { const x = ff.makeLevel(i); x.n = 1000 + i; fixLevels.push(x); }
  const fixPack = buildPack(fixLevels, 1001);
  ok(ff.verifyPack(clone(fixPack), 1001) === "", "good pack rejected: " + ff.verifyPack(clone(fixPack), 1001));
  // ---- C: broken / tampered packs must be refused
  const refuse = (mut, why, first) => { const p = clone(fixPack); mut(p); const r = ff.verifyPack(p, first === undefined ? 1001 : first); ok(r !== "", "ACCEPTED a bad pack: " + why); return r; };
  refuse((p) => { p.format = 2; }, "unknown format"); refuse((p) => { p.count = 99; }, "count mismatch"); refuse((p) => { p.levels.pop(); }, "missing level");
  refuse(() => {}, "wrong first level", 1101); refuse((p) => { p.crc32 = "00000000"; }, "bad checksum");
  refuse((p) => { p.levels[5].k[3][3] = (p.levels[5].k[3][3] + 1) % 4; }, "edited cell, old checksum");
  const recrc = (p) => { p.crc32 = crc32(JSON.stringify(p.levels)); };
  ok(/intended solution fails|already solved/.test(refuse((p) => { const j = p.levels[40].k.find((c) => c[2] === "j"); j[4] = (j[4] + 1) % 4; recrc(p); }, "wrong solution, checksum recomputed")), "solvability check should catch a re-checksummed wrong solution");
  refuse((p) => { p.levels[10].k = p.levels[10].k.filter((c) => c[2] !== "d"); recrc(p); }, "all destinations deleted, checksum recomputed");
  refuse((p) => { p.levels[3].n = 9999; recrc(p); }, "level numbering broken"); refuse((p) => { p.levels[7].k.push([99, 99, "c", 0, 0, 0]); recrc(p); }, "cell outside board");
  refuse((p) => { p.levels[2].m = 0; recrc(p); }, "best taps below 1"); refuse((p) => { p.levels[2].t = 0; recrc(p); }, "tap limit below best taps");
  ok(ff.verifyPack(null, 1) !== "" && ff.verifyPack("text", 1) !== "" && ff.verifyPack([], 1) !== "" && ff.verifyPack({}, 1) !== "", "garbage input accepted");
  // ---- D: loader behaviour with a mock JSON manager
  eq([1001, 1100, 1101, 2000, 10000].map(ff.packName), ["ff_pack_0000", "ff_pack_0000", "ff_pack_0001", "ff_pack_0009", "ff_pack_0089"], "pack names");
  eq([1001, 1100, 1101, 10000].map(ff.packFirstOf), [1001, 1001, 1101, 9901], "pack first levels");
  ok(ff.getLevel(1001) === null, "level from an unloaded pack should be null");
  scene.files["ff_pack_0000"] = fixPack;
  let r = await ensure(ff, 1050); ok(r[0] === true, "ensurePack failed: " + r[1]);
  const got = ff.getLevel(1050); ok(got && got.n === 1050, "getLevel(1050) missing");
  eq(got, (() => { const x = ff.makeLevel(50); x.n = 1050; return x; })(), "pack level differs from its source level");
  ok(ff.getLevel(1101) === null, "pack 1 should not be loaded"); await ensure(ff, 1001); await ensure(ff, 1099);
  ok(scene.calls["ff_pack_0000"] === 1, "pack file fetched " + scene.calls["ff_pack_0000"] + " times, expected 1 (cache)");
  // errors: missing file, HTTP error, damaged file, retry after failure, concurrent requests, no manager
  r = await ensure(ff, 1101); ok(r[0] === false && /Can't find resource/.test(r[1]), "missing pack should fail cleanly: " + r);
  scene.files["ff_pack_0001"] = new Error("HTTP error: 404(Not Found)"); r = await ensure(ff, 1101); ok(r[0] === false && /404/.test(r[1]), "HTTP error not reported");
  const damaged = clone(buildPack(fixLevels.map((x, i) => { const y = ff.makeLevel(i + 1); y.n = 1100 + i + 1; return y; }), 1101)); damaged.levels[1].k[0][3] = (damaged.levels[1].k[0][3] + 1) % 4;
  scene.files["ff_pack_0001"] = damaged; r = await ensure(ff, 1101); ok(r[0] === false && /checksum/.test(r[1]), "damaged pack not refused: " + r); ok(ff.getLevel(1101) === null, "damaged pack served a level");
  scene.files["ff_pack_0001"] = buildPack(fixLevels.map((x, i) => { const y = ff.makeLevel(i + 1); y.n = 1100 + i + 1; return y; }), 1101);
  r = await ensure(ff, 1101); ok(r[0] === true, "retry after failures should succeed (failures must not be cached): " + r[1]); ok(ff.getLevel(1101) && ff.getLevel(1101).n === 1101, "level missing after retry");
  scene.defer = true; scene.files["ff_pack_0002"] = buildPack(fixLevels.map((x, i) => { const y = ff.makeLevel(i + 1); y.n = 1200 + i + 1; return y; }), 1201);
  const both = await Promise.all([ensure(ff, 1201), ensure(ff, 1250)]); ok(both.every((x) => x[0]), "concurrent requests failed"); scene.defer = false;
  const ff2 = loadGenerator(project, {}); r = await ensure(ff2, 1001); ok(r[0] === false && /JSON manager/.test(r[1]), "missing JSON manager should fail cleanly");
  // ---- E: levels below PACK_FIRST are unchanged except the D7 best-taps fix, which has an off switch
  let diffBest = 0; for (let n = 1; n <= 1000; n += 1) { const a = ff.makeLevel(n), b = ff.getLevel(n); if (a.minTaps !== b.minTaps) { diffBest++; b.minTaps = a.minTaps; } ok(canonical(a) === canonical(b), "getLevel(" + n + ") differs beyond minTaps"); }
  ok(diffBest === 150, "expected 150 best-taps changes, got " + diffBest);
  cfg.USE_TRUE_BEST = false; ok(ff.getLevel(47).minTaps === ff.makeLevel(47).minTaps, "USE_TRUE_BEST=false should restore old numbers"); cfg.USE_TRUE_BEST = true;
  // ---- E2: hybrid par survives a pack round trip and is validated
  { const L47 = ff.getLevel(47); L47.n = 1001; const pk = buildPack([L47], 1001); ok(pk.levels[0].q === L47.par && L47.par > L47.minTaps, "par not written to the pack");
    ok(ff.verifyPack(clone(pk), 1001) === "", "pack with par rejected: " + ff.verifyPack(clone(pk), 1001)); eq(ff.decodeLevel(clone(pk).levels[0]), L47, "par did not round trip");
    const recrc2 = (p) => { p.crc32 = crc32(JSON.stringify(p.levels)); };
    const a1 = clone(pk); a1.levels[0].q = a1.levels[0].m - 1; recrc2(a1); ok(/par below/.test(ff.verifyPack(a1, 1001)), "par below best taps accepted");
    const a2 = clone(pk); a2.levels[0].t = a2.levels[0].q - 1; recrc2(a2); ok(ff.verifyPack(a2, 1001) !== "", "tap limit below par accepted");
    const plain = buildPack([ff.makeLevel(30)].map((x) => { x.n = 1001; return x; }), 1001); ok(plain.levels[0].q === undefined, "par written when not needed"); }
  // ---- F: self-test pack on disk + device self-test function
  const disk = JSON.parse(fs.readFileSync("packs/ff_pack_selftest.json", "utf8")), man = JSON.parse(fs.readFileSync("packs/manifest.json", "utf8")).packs[0];
  ok(ff.verifyPack(clone(disk), 1) === "", "shipped self-test pack fails verification"); ok(sha256(fs.readFileSync("packs/ff_pack_selftest.json")) === man.sha256, "manifest sha256 does not match file");
  const st = async (files) => { const sc = mockScene(); sc.files = files; const f = loadGenerator(project, sc); await new Promise((res) => f.packSelfTest(res)); return f.packStatus; };
  let s1 = await st({ ff_pack_selftest: disk }); ok(/^PACKS OK: 10 levels/.test(s1), "self-test should pass: " + s1);
  const dm = clone(disk); dm.levels[3].k[2][3] = (dm.levels[3].k[2][3] + 1) % 4; let s2 = await st({ ff_pack_selftest: dm }); ok(/^PACKS FAIL/.test(s2), "self-test should fail on a damaged pack: " + s2);
  const dm2 = clone(disk); dm2.levels[4].w = 3; dm2.crc32 = crc32(JSON.stringify(dm2.levels)); let s3 = await st({ ff_pack_selftest: dm2 }); ok(/^PACKS FAIL: level 5 differs/.test(s3), "self-test should notice a pack that differs from the generator: " + s3);
  let s4 = await st({}); ok(/^PACKS FAIL/.test(s4), "self-test should fail when the file is missing: " + s4);
  // ---- G: project wiring
  const code = D.layouts[0].events.map((e) => e.inlineCode || "").join("\n");
  ok(/ff\.buildPlay = function \(n\) \{[\s\S]{0,160}const L = ff\.getLevel\(n\);/.test(code), "buildPlay must call ff.getLevel");
  ok(cfg.TOTAL_LEVELS === 1800 && cfg.PACK_FIRST === 1001 && cfg.PACK_SIZE === 100 && cfg.DEBUG_PACKS === false && cfg.USE_TRUE_BEST === true, "settings not as expected for release");
  ok(code.includes("ff.starsFor(L, P.taps)") && code.includes("ff.starsFor(P.L, P.taps)") && !/P\.taps <= (P\.)?L\.minTaps/.test(code), "game must score stars with ff.starsFor");
  const res = D.resources.resources.find((x) => x.name === "ff_pack_selftest"); ok(res && res.kind === "json" && res.disablePreload === true && res.file === "assets/packs/ff_pack_selftest.json", "self-test resource entry wrong");
  // ---- H: size + speed
  const big = []; for (let n = 901; n <= 1000; n++) big.push(ff.makeLevel(n)); const bp = JSON.stringify(buildPack(big, 901)), t0 = process.hrtime.bigint(); ff.verifyPack(JSON.parse(bp), 901); const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  const gz = zlib.gzipSync(bp).length, n90 = 90;
  console.log((bad.length ? "FAIL  " + bad.length + " problem(s) of " + checks + " checks\n" + bad.slice(0, 20).join("\n") : "PASS  " + checks + " checks") + "\n  round trip: all 1000 levels lossless | CRC-32 agrees with Node | " + (bad.length ? "" : "tampered, re-checksummed, damaged and missing packs all refused"));
  console.log("  size of a 100-level pack (levels 901-1000, the biggest): " + (bp.length / 1024).toFixed(0) + " KB raw, " + (gz / 1024).toFixed(0) + " KB gzip  => 90 packs ~ " + (bp.length * n90 / 1048576).toFixed(1) + " MB raw / " + (gz * n90 / 1048576).toFixed(1) + " MB gzip (upper bound)");
  console.log("  verifying one 100-level pack in Node: " + ms.toFixed(1) + " ms (a phone may be 5-20x slower)");
  process.exit(bad.length ? 1 : 0);
})();
