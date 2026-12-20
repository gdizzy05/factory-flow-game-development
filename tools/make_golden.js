// Run ONCE (or only when the owner explicitly approves a level change) to record the golden fingerprints.
const fs = require("fs");
const { loadGenerator, canonical, sha } = require("./levelLoader");
const project = process.argv[2] || "project/Factory_Flow_Claude_v3_new_art.json";
const ff = loadGenerator(project);
const hashes = {};
for (let n = 1; n <= 1000; n++) hashes[n] = sha(canonical(ff.makeLevel(n))).slice(0, 32);
const overall = sha(Object.keys(hashes).map((k) => k + ":" + hashes[k]).join("\n"));
fs.writeFileSync("tests/levels_golden.json", JSON.stringify({
  note: "SHA-256 (first 32 hex chars) of each level's canonical form. Levels 1-1000 are FROZEN.",
  createdFrom: project, totalLevels: 1000, overall, levels: hashes }, null, 1));
console.log("golden written, overall", overall);
