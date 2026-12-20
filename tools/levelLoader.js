// Loads the REAL level generator straight out of the GDevelop project file,
// so the test always checks the code that actually ships (no separate copy to drift).
const fs = require("fs");
const crypto = require("crypto");

function loadGenerator(projectPath, sceneMock) {
  const d = JSON.parse(fs.readFileSync(projectPath, "utf8"));
  const events = d.layouts[0].events;
  const ev = events.find((e) => (e.inlineCode || "").includes("ff.makeLevel = function"));
  if (!ev) throw new Error("Level generator event not found in project file");
  const scene = sceneMock || {};
  new Function("runtimeScene", ev.inlineCode)(scene);
  return scene.ff;
}

// Canonical text form of a level: everything that affects what the player sees or can do.
function canonical(L) {
  const grid = L.grid.map((row) => row.map((c) => {
    if (!c) return null;
    const o = {};
    Object.keys(c).sort().forEach((k) => { o[k] = c[k]; });
    return o;
  }));
  return JSON.stringify({
    n: L.n, cols: L.cols, rows: L.rows, world: L.world, grid,
    packages: L.packages, junctions: L.junctions.map((j) => [j.c, j.r]),
    minTaps: L.minTaps, tapLimit: L.tapLimit, hint: L.hint || "",
  });
}
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
module.exports = { loadGenerator, canonical, sha };
