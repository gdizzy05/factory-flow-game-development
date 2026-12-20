// Usage: node tools/gen_v2_build_range.js FIRST LAST   -> packs/ff_pack_NNNN.json (100 levels each) + packs/manifest.json + tests/gen_v2_range_report.json
// Always builds IN ORDER from FIRST: the duplicate check remembers every earlier level (levels 1-1000 included).
const fs = require("fs");
const { loadGenerator } = require("./levelLoader");
const { buildPack, sha256 } = require("./pack_tool");
const { generateLevel, symKey } = require("./gen_v2");
const first = Number(process.argv[2] || 1001), last = Number(process.argv[3] || 1800);
if ((first - 1001) % 100 !== 0 || (last - first + 1) % 100 !== 0) throw new Error("range must be whole packs of 100 starting at 1001, 1101, ...");
const ff = loadGenerator("project/Factory_Flow_Claude_v8_block8.json");
const taken = new Set(); for (let n = 1; n <= 1000; n++) taken.add(symKey(ff.makeLevel(n)));
const t0 = Date.now(), meta = [], packs = [];
for (let p0 = first; p0 <= last; p0 += 100) {
  const levels = []; for (let n = p0; n < p0 + 100; n++) { const r = generateLevel(n, taken); taken.add(r.key); levels.push(r.L); meta.push(r.meta); }
  const pack = buildPack(levels, p0), text = JSON.stringify(pack), name = "ff_pack_" + ("0000" + Math.floor((p0 - 1001) / 100)).slice(-4);
  fs.writeFileSync("packs/" + name + ".json", text); packs.push({ file: name + ".json", first: p0, count: 100, crc32: pack.crc32, bytes: Buffer.byteLength(text), sha256: sha256(text) });
}
const selftest = JSON.parse(fs.readFileSync("packs/manifest.json", "utf8")).packs.find((p) => p.file === "ff_pack_selftest.json");
fs.writeFileSync("packs/manifest.json", JSON.stringify({ note: "Build-time checksums. SHA-256 is for humans/tools; the game checks CRC-32 inside each pack. Packs must be rebuilt in order from level 1001.", packs: [selftest].concat(packs) }, null, 1));
fs.writeFileSync("tests/gen_v2_range_report.json", JSON.stringify({ first, last, seconds: (Date.now() - t0) / 1000, levels: meta }));
console.log("built levels", first, "-", last, "in", ((Date.now() - t0) / 1000).toFixed(1), "s;", packs.length, "packs,", packs.reduce((s, p) => s + p.bytes, 0), "bytes total");
