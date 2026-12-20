// Usage: node tools/gen_v2_build.js FIRST COUNT OUT_PACK.json OUT_REPORT.json
const fs = require("fs");
const { loadGenerator } = require("./levelLoader");
const { buildPack } = require("./pack_tool");
const { generateLevel, symKey } = require("./gen_v2");
const [first, count, outPack, outReport] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4], process.argv[5]];
const ff = loadGenerator("project/Factory_Flow_Claude_v8_block8.json");
const taken = new Set(); for (let n = 1; n <= 1000; n++) taken.add(symKey(ff.makeLevel(n)));   // levels 1-1000 are off limits
const levels = [], meta = [], t0 = Date.now();
for (let n = first; n < first + count; n++) { const r = generateLevel(n, taken); taken.add(r.key); levels.push(r.L); meta.push(r.meta); }
const pack = buildPack(levels, first); fs.writeFileSync(outPack, JSON.stringify(pack));
fs.writeFileSync(outReport, JSON.stringify({ first, count, seconds: (Date.now() - t0) / 1000, packCrc32: pack.crc32, levels: meta }));
console.log("built", count, "levels from", first, "in", ((Date.now() - t0) / 1000).toFixed(1), "s ->", outPack);
