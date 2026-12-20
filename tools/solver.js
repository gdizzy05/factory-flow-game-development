// Block 2: INDEPENDENT solver for Factory Flow levels.
// Written from the game rules, NOT from ff.simulate, so the two can check each other.
// Rules: a junction tap turns it 90 degrees clockwise (dir+1 mod 4). Each package follows its own
// belt route independently (the game has no package-vs-package collisions). A level is won when
// every package ends on a destination of its own colour. Taps cost (target-init) mod 4 per junction.
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
const T = { empty: 0, conveyor: 1, junction: 2, destination: 3, obstacle: 4, reserved: 5 };

function compile(L) {
  const n = L.cols * L.rows;
  const type = new Uint8Array(n), fixedDir = new Int8Array(n), colour = new Int8Array(n).fill(-1), jIndex = new Int16Array(n).fill(-1);
  const jInit = [], jPos = [];
  for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) {
    const cell = L.grid[r][c], i = r * L.cols + c;
    if (!cell) continue;
    type[i] = T[cell.t];
    if (cell.t === "conveyor") fixedDir[i] = cell.dir;
    if (cell.t === "destination") colour[i] = cell.colour;
    if (cell.t === "junction") { jIndex[i] = jInit.length; jInit.push(cell.dir); jPos.push([c, r]); }
  }
  const pk = L.packages.map((p) => ({ start: p.r * L.cols + p.c, colour: p.colour }));
  return { cols: L.cols, rows: L.rows, type, fixedDir, colour, jIndex, jInit, jPos, pk, J: jInit.length };
}

// Walk one package with a FULL assignment (dirs for every junction). Returns end label.
function walkFull(C, p, dirs) {
  const seen = new Uint8Array(C.cols * C.rows);
  let c = p.start % C.cols, r = Math.floor(p.start / C.cols);
  seen[p.start] = 1;
  for (;;) {
    const i = r * C.cols + c, t = C.type[i];
    if (t === T.empty || t === T.obstacle || t === T.reserved) return "dead";
    if (t === T.destination) return C.colour[i] === p.colour ? "dest" : "wrong";
    const d = t === T.conveyor ? C.fixedDir[i] : dirs[C.jIndex[i]];
    const nc = c + DX[d], nr = r + DY[d];
    if (nc < 0 || nc >= C.cols || nr < 0 || nr >= C.rows) return "edge";
    const ni = nr * C.cols + nc;
    if (C.type[ni] === T.obstacle) return "blocked";
    c = nc; r = nr;
    if (seen[ni]) return "loop";
    seen[ni] = 1;
  }
}
const winsFull = (C, dirs) => C.pk.every((p) => walkFull(C, p, dirs) === "dest");

// Exhaustive-by-path search: finds the true minimum taps and counts every winning configuration.
function solve(L, nodeCap = 3e7) {
  const C = compile(L), P = C.pk.length, J = C.J, cells = C.cols * C.rows;
  const assign = new Int8Array(J).fill(-1), vis = C.pk.map(() => new Uint8Array(cells));
  let best = Infinity, bestAssign = null, nodes = 0, aborted = false, assigned = 0, winners = 0, partials = 0;
  const pow4 = (k) => Math.pow(4, k);

  function go(i, c, r, cost) {
    if (aborted) return;
    if (++nodes > nodeCap) { aborted = true; return; }
    const idx = r * C.cols + c, t = C.type[idx];
    if (t === T.empty || t === T.obstacle || t === T.reserved) return;
    if (t === T.destination) {
      if (C.colour[idx] === C.pk[i].colour) nextPkg(i + 1, cost);
      return;
    }
    if (t === T.conveyor) return move(i, c, r, C.fixedDir[idx], cost);
    const j = C.jIndex[idx];
    if (assign[j] !== -1) return move(i, c, r, assign[j], cost);
    for (let d = 0; d < 4; d++) {
      assign[j] = d; assigned++;
      move(i, c, r, d, cost + ((d - C.jInit[j] + 4) % 4));
      assign[j] = -1; assigned--;
    }
  }
  function move(i, c, r, d, cost) {
    const nc = c + DX[d], nr = r + DY[d];
    if (nc < 0 || nc >= C.cols || nr < 0 || nr >= C.rows) return;
    const ni = nr * C.cols + nc;
    if (C.type[ni] === T.obstacle || vis[i][ni]) return;
    vis[i][ni] = 1; go(i, nc, nr, cost); vis[i][ni] = 0;
  }
  function nextPkg(i, cost) {
    if (i === P) {
      partials++; winners += pow4(J - assigned);
      if (cost < best) { best = cost; bestAssign = Array.from(assign); }
      return;
    }
    const s = C.pk[i].start, sc = s % C.cols, sr = Math.floor(s / C.cols);
    vis[i][s] = 1; go(i, sc, sr, cost); vis[i][s] = 0;
  }
  nextPkg(0, 0);
  const relevant = new Set(); // junctions whose direction matters in at least one winning configuration
  return {
    solvable: best !== Infinity, trueMin: best, bestAssign, aborted, nodes, J, packages: P,
    winningConfigs: winners, totalConfigs: pow4(J), winFraction: winners / pow4(J), partialSolutions: partials,
    // junctions fixed in the cheapest solution
    usedJunctions: bestAssign ? bestAssign.filter((x) => x !== -1).length : 0,
    C,
  };
}
module.exports = { compile, walkFull, winsFull, solve, T };
