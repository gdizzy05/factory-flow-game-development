// Build side of the level packs (Block 5). Format v1: see docs/PACK_FORMAT.md
const fs = require("fs"), crypto = require("crypto");
const table = (() => { const t = []; for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[i] = c >>> 0; } return t; })();
function crc32(str) { let crc = 0xFFFFFFFF; for (let i = 0; i < str.length; i++) crc = table[(crc ^ str.charCodeAt(i)) & 0xFF] ^ (crc >>> 8); return ("00000000" + ((crc ^ 0xFFFFFFFF) >>> 0).toString(16)).slice(-8); }
const nul = (v) => (v === undefined ? null : v);
function encodeLevel(L) {
  const k = [];
  L.grid.forEach((row, r) => row.forEach((c, col) => {
    if (!c) return;
    if (c.t === "conveyor") k.push([col, r, "c", c.dir, nul(c.owner), (c.coin ? 1 : 0) | (c.decoy ? 2 : 0)]);
    else if (c.t === "junction") k.push([col, r, "j", c.dir, c.sol, nul(c.incoming), nul(c.owner)]);
    else if (c.t === "destination") k.push([col, r, "d", c.colour, c.decoy ? 1 : 0]);
    else if (c.t === "obstacle") k.push([col, r, "o", c.kind]);
    else throw new Error("cannot encode cell type " + c.t);
  }));
  if (L.coins && L.coins.length) throw new Error("level " + L.n + " has a non-empty coins list; format v1 cannot store it");
  const rec = { n: L.n, c: L.cols, r: L.rows, w: L.world, m: L.minTaps, t: L.tapLimit, h: L.hint || "" };
  if (Object.prototype.hasOwnProperty.call(L, "attempts") && L.attempts !== undefined) rec.a = L.attempts;
  if (L.par !== undefined && L.par !== L.minTaps) rec.q = L.par;
  rec.k = k; rec.p = L.packages.map((p) => [p.c, p.r, p.colour]); rec.j = L.junctions.map((j) => [j.c, j.r]);
  return rec;
}
function buildPack(levels, first) {
  const recs = levels.map(encodeLevel);
  recs.forEach((r, i) => { if (r.n !== first + i) throw new Error("levels must be consecutive from " + first); });
  const text = JSON.stringify(recs);
  if (/[^\x00-\x7f]/.test(text)) throw new Error("pack contains non-ASCII text");
  return { format: 1, first, count: recs.length, crc32: crc32(text), levels: recs };
}
const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
module.exports = { encodeLevel, buildPack, crc32, sha256 };
if (require.main === module) {
  const { loadGenerator } = require("./levelLoader");
  const ff = loadGenerator(process.argv[3] || "project/Factory_Flow_Claude_v8_block8.json");
  if (process.argv[2] === "selftest") {
    const levels = []; for (let n = 1; n <= 10; n++) levels.push(ff.makeLevel(n));
    const text = JSON.stringify(buildPack(levels, 1)); fs.mkdirSync("packs", { recursive: true });
    fs.writeFileSync("packs/ff_pack_selftest.json", text);
    fs.writeFileSync("packs/manifest.json", JSON.stringify({ note: "Build-time checksums. SHA-256 is for humans/tools; the game checks CRC-32 inside each pack.", packs: [{ file: "ff_pack_selftest.json", first: 1, count: 10, bytes: Buffer.byteLength(text), sha256: sha256(text) }] }, null, 1));
    console.log("wrote packs/ff_pack_selftest.json", Buffer.byteLength(text), "bytes");
  }
}
