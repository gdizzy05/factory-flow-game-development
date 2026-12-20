# Generator v2 (Block 6) - build-side tool, never runs inside the game
Files: tools/gen_v2.js (generator) | tools/gen_v2_build.js (writes a pack + report) | tools/render_sheet.py (contact sheet)
Build a pack:  node tools/gen_v2_build.js 1001 100 packs/sample_gen_v2_0000.json tests/gen_v2_sample_report.json
Rules (all tested): solvable (independent solver) | unsolved at start | difficulty inside the slot's window | at most 1 junction that never matters |
board <= 7x9, <= 6 packages | no duplicate of any level 1-1000 or earlier new level, even rotated / mirrored / colour-swapped |
true best taps from the solver; par (3 stars) = intended route when it is longer | tap limit = intended route + 2 | same seeds = identical pack.
Layout archetypes: open 25%, highway/zigzag/crossfire/fortress/funnel 15% each.
Packs must be built IN ORDER from the first level of a range: the duplicate check remembers earlier levels.
MECHANIC-FREE LIMIT (measured): slots are reachable up to about level 1,800 (gate levels fail from 1,801; almost all gates fail from 2,001;
ordinary levels thin out from 2,401). Beyond that a new mechanic (spec section 7) must lower the search-bits target (DI = bits + 3 x mechanic load).
Not done yet: world themes for worlds 11-55 (the game only has 10 palettes; levels from pack 0 carry world index 10 and up).
The sample pack is NOT a release pack: it is named sample_* and must not be copied into the game's assets.

## Block 7 additions
Packs ff_pack_0000 .. ff_pack_0007 (levels 1001-1800) built with: node tools/gen_v2_build_range.js 1001 1800  (always rebuild from 1001, in order)
Result: 800/800 levels inside their difficulty window, avg 24.9 attempts, 14 needed rescue mode, 0 needed the plain-layout fallback; 94 shortcut levels (par > best);
biggest single layout share in any 200-level world 33%; no level more than 5.0 bits harder than the one before.
Rescue mode: only after 300 failed attempts (so levels that already generated fine are unchanged), shorter routes when a level is too hard; after 800, plain layout.
World themes 11-55: tools/make_worlds.py (readability and distinctness checked); worlds are 200 levels each, world 11 starts at level 1001.
Human review still needed: milestone levels (every 100th) - see art/milestones_1100_1800.png.
Game wiring: TOTAL_LEVELS 1800, ff.go waits for the pack ("Loading level N..."), packs prefetched 20 levels ahead, world-jump buttons follow world boundaries.
