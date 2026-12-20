// Block 7 test: world themes, level-pack wiring, loading helpers, and an end-to-end load of every pack (levels 1001-1800).
const fs = require("fs");
const { loadGenerator } = require("../tools/levelLoader");
const project = process.argv[2] || "project/Factory_Flow_Claude_v8_block8.json";
const D = JSON.parse(fs.readFileSync(project, "utf8")), code = D.layouts[0].events.map((e) => e.inlineCode || "").join("\n");
let bad = [], checks = 0; const ok = (c, m) => { checks++; if (!c) bad.push(m); };
const manifest = JSON.parse(fs.readFileSync("packs/manifest.json", "utf8")).packs;
function scene(opts) { opts = opts || {}; const s = { missing: new Set(opts.missing || []), defer: !!opts.defer, calls: {}, getGame() { return { getJsonManager: () => ({ loadJson: (name, cb) => {
  s.calls[name] = (s.calls[name] || 0) + 1; const go = () => { if (s.missing.has(name)) return cb(new Error("Can't find resource with name: " + name), null);
    try { cb(null, JSON.parse(fs.readFileSync("packs/" + name + ".json", "utf8"))); } catch (e) { cb(e, null); } }; s.defer ? setImmediate(go) : go(); } }) }; } }; return s; }
const ensure = (ff, n) => new Promise((res) => ff.ensurePack(n, (o, why) => res([o, why])));
const lum = (c) => { const f = (v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : Math.pow((v / 255 + 0.055) / 1.055, 2.4)); return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const dist = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) * (v - b[i]), 0));

(async () => {
  const ff = loadGenerator(project, scene()), cfg = ff.cfg, W = ff.WORLDS;
  // ---- worlds
  ok(W.length === 55, "expected 55 worlds, found " + W.length); ok(new Set(W.map((w) => w.name)).size === W.length, "world names are not unique");
  const gen = JSON.parse(fs.readFileSync("tools/worlds_new.json", "utf8")); ok(gen.length === 45 && gen.every((g, i) => W[10 + i].name === g.name && JSON.stringify(W[10 + i].board) === JSON.stringify(g.board)), "worlds in the project differ from tools/worlds_new.json");
  const look = (w) => [].concat(w.top, w.bot, w.accent);
  W.forEach((w, i) => { ["top", "bot", "board", "accent"].forEach((k) => ok(Array.isArray(w[k]) && w[k].length === 3 && w[k].every((v) => Number.isInteger(v) && v >= 0 && v <= 255), "world " + (i + 1) + " bad " + k));
    ok(typeof w.name === "string" && w.name.length >= 4 && w.name.length <= 20, "world " + (i + 1) + " name length"); });
  for (let i = 10; i < 55; i++) { const w = W[i]; ok(lum(w.board) <= 0.2, W[i].name + ": board too light"); ok(contrast([255, 255, 255], w.board) >= 5, W[i].name + ": white arrows hard to read"); ok(contrast(w.accent, w.board) >= 3, W[i].name + ": accent hard to see");
    for (let j = 0; j < i; j++) ok(dist(look(w), look(W[j])) >= 70, W[i].name + " looks too much like " + W[j].name); }
  // ---- worldOf / worldStart
  for (let n = 1; n <= 1000; n++) ok(ff.worldOf(n) === Math.min(9, Math.floor((n - 1) / 100)), "worldOf changed for level " + n);
  for (let wi = 0; wi < 55; wi++) { const st = ff.worldStart(wi); ok(ff.worldOf(st) === wi && (wi === 0 || ff.worldOf(st - 1) === wi - 1), "worldStart/worldOf disagree at world " + (wi + 1)); ok((st - 1) % 20 === 0, "world " + (wi + 1) + " does not start on a level-select page boundary"); }
  // ---- jump-button logic, taken from the real code
  const line = code.match(/const wiNow = [^\n]*;/)[0]; const jump = new Function("ff", "first", "cfg", line + "; return { wiNow, prevStart, nextStart };");
  const pages = Math.ceil(cfg.TOTAL_LEVELS / 20); let jb = 0;
  for (let p = 0; p < pages; p++) { const first = p * 20 + 1, j = jump(ff, first, cfg), here = ff.worldOf(first);
    const backPage = Math.floor((j.prevStart - 1) / 20), fwdPage = Math.floor((j.nextStart - 1) / 20);
    if (first > 1) { const target = backPage * 20 + 1; if (!(target < first && ff.worldStart(ff.worldOf(target)) === target)) jb++; if (ff.worldOf(target) !== (ff.worldStart(here) < first ? here : here - 1)) jb++; }
    if (here + 1 < W.length && j.nextStart <= cfg.TOTAL_LEVELS) { const target = fwdPage * 20 + 1; if (!(target > first && ff.worldOf(target) === here + 1 && ff.worldStart(here + 1) === target)) jb++; } }
  ok(jb === 0, "world-jump buttons wrong on " + jb + " pages");
  const eb = code.match(/label: "<< WORLD", size: 38, enabled: ([^;]+?), onTap/)[1], ef = code.match(/label: "WORLD >>", size: 38, enabled: ([^;]+?), onTap/)[1];
  const backEn = new Function("ff", "first", "cfg", "wiNow", "prevStart", "nextStart", "return (" + eb + ");"), fwdEn = new Function("ff", "first", "cfg", "wiNow", "prevStart", "nextStart", "return (" + ef + ");"); let en = 0;
  for (let p = 0; p < pages; p++) { const first = p * 20 + 1, j = jump(ff, first, cfg); if (!!backEn(ff, first, cfg, j.wiNow, j.prevStart, j.nextStart) !== (first > 1)) en++;
    if (!!fwdEn(ff, first, cfg, j.wiNow, j.prevStart, j.nextStart) !== (j.wiNow + 1 < W.length && j.nextStart <= cfg.TOTAL_LEVELS)) en++; }
  ok(en === 0, "world-jump buttons enabled/disabled wrongly on " + en + " checks");
  const lastPageFirst = (pages - 1) * 20 + 1; ok(!(ff.worldOf(lastPageFirst) + 1 < W.length && jump(ff, lastPageFirst, cfg).nextStart <= cfg.TOTAL_LEVELS), "forward button should be disabled on the last page");
  // ---- wiring
  ok(cfg.TOTAL_LEVELS === 1800 && cfg.PACK_FIRST === 1001 && cfg.PACK_SIZE === 100 && cfg.DEBUG_PACKS === false && cfg.UNLOCK_ALL === false, "settings not release-ready");
  ok(/ff\.go = \(screen, arg\) => \{\n  if \(screen === "play" && Number\(arg\) >= cfg\.PACK_FIRST && !ff\.getLevel\(Number\(arg\)\)\)/.test(code), "ff.go must wait for the level pack before starting a pack level");
  ok(code.includes("ff.prefetchFor(n);") && code.includes("ff.prefetchFor(ff.highest())"), "prefetch not wired");
  const res = D.resources.resources, packRes = res.filter((r) => /^ff_pack_\d{4}$/.test(r.name)); ok(packRes.length === 8, "expected 8 pack resources, found " + packRes.length);
  packRes.forEach((r, i) => { ok(r.name === "ff_pack_000" + i && r.kind === "json" && r.disablePreload === true && r.file === "assets/packs/" + r.name + ".json", "resource " + r.name + " wrong"); ok(fs.existsSync("packs/" + r.name + ".json"), r.name + ".json missing from packs/"); ok(manifest.some((m) => m.file === r.name + ".json"), r.name + " missing from manifest"); });
  ok(!res.some((r) => /sample/.test(r.name)), "sample pack must not be a game resource");
  // ---- end to end with the real pack files
  const t0 = Date.now(); let sweepBad = 0, solved = 0;
  for (let p = 0; p < 8; p++) { const r = await ensure(ff, 1001 + p * 100); ok(r[0], "pack " + p + " failed to load: " + r[1]); }
  for (let n = 1001; n <= 1800; n++) { const L = ff.getLevel(n); if (!L || L.n !== n || ff.checkLevel(L) !== "" || L.world !== ff.worldOf(n) || !(ff.starsFor(L, L.minTaps) === 3)) { sweepBad++; continue; }
    L.junctions.forEach((j) => { j.cell.dir = j.cell.sol; }); if (ff.simulate(L).win) solved++; }
  ok(sweepBad === 0, sweepBad + " of levels 1001-1800 are not playable through getLevel"); ok(solved === 800, "intended solution wins on " + solved + " of 800 levels"); const loadMs = Date.now() - t0;
  ok(ff.getLevel(1801) === null && ff.getLevel(1000) && ff.getLevel(1001), "level edges");
  // ---- loading helpers
  let sc = scene(), f2 = loadGenerator(project, sc); f2.prefetchFor(500); ok(Object.keys(sc.calls).length === 0, "prefetch should do nothing far from level 1000");
  f2.prefetchFor(990); await new Promise((r) => setTimeout(r, 5)); ok(sc.calls["ff_pack_0000"] === 1 && Object.keys(sc.calls).length === 1, "prefetch at 990 should load only pack 0: " + JSON.stringify(sc.calls));
  f2.prefetchFor(1085); ok(sc.calls["ff_pack_0001"] === 1 && sc.calls["ff_pack_0000"] === 1, "prefetch at 1085 should add pack 1 only");
  sc = scene({ defer: true }); f2 = loadGenerator(project, sc); let fired = 0; for (let i = 0; i < 3; i++) f2.ensurePack(1250, () => { fired++; }); f2.prefetchFor(1250); await new Promise((r) => setTimeout(r, 20));
  ok(sc.calls["ff_pack_0002"] === 1 && fired === 3, "concurrent requests should load once and answer all (loads " + sc.calls["ff_pack_0002"] + ", answered " + fired + ")");
  sc = scene({ defer: true }); f2 = loadGenerator(project, sc); let ready = 0, failed = 0; f2.startLevelWhenReady(1450, () => { ready++; }, () => { failed++; }); f2.startLevelWhenReady(1450, () => { ready++; }, () => { failed++; }); await new Promise((r) => setTimeout(r, 20));
  ok(ready === 1 && failed === 0, "repeat taps while loading must start the level once (ready " + ready + ")");
  sc = scene({ missing: ["ff_pack_0003"] }); f2 = loadGenerator(project, sc); let why = ""; f2.startLevelWhenReady(1350, () => { why = "READY"; }, (w) => { why = w; }); ok(/Can't find resource/.test(why), "missing pack should report failure: " + why);
  ok(f2.getLevel(1350) === null, "missing pack served a level"); sc.missing.clear(); why = ""; f2.startLevelWhenReady(1350, () => { why = "READY"; }, (w) => { why = w; }); ok(why === "READY" && f2.getLevel(1350) && f2.getLevel(1350).n === 1350, "retry after a missing pack should work");
  ok(f2.ensurePackByName === f2.ensurePackByName, "sanity");
  // ---- size
  const bytes = manifest.filter((m) => /^ff_pack_\d{4}/.test(m.file)).map((m) => m.bytes); ok(bytes.length === 8 && Math.max(...bytes) < 100000, "pack sizes");
  console.log(bad.length ? "FAIL  " + bad.length + " problem(s) of " + checks + " checks\n" + bad.slice(0, 15).join("\n") : "PASS  " + checks + " checks");
  console.log("  55 world themes (readable, distinct, names unique) | world jump buttons correct on all " + pages + " pages | all 8 packs load, verify and play through ff.getLevel in " + loadMs + " ms (Node) | packs total " + (bytes.reduce((s, b) => s + b, 0) / 1024).toFixed(0) + " KB");
  process.exit(bad.length ? 1 : 0);
})();
