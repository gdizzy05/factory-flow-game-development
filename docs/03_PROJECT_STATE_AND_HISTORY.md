# FACTORY FLOW: PROJECT STATE AND HISTORY (handoff from Claude, 20 Dec 2026)

Read this after 01_GEMINI_START_HERE_PROMPT.md. Everything here was measured or built in the repository in this bundle unless marked otherwise.
Confidence tags: [Certain] = measured/tested in this repo. [Likely] = strong inference. [Guessing] = starting value, needs real data.

## 1. One-paragraph summary
Factory Flow is a portrait conveyor-belt sorting puzzle (GDevelop 5.6.288, 720x1280). The whole project is ONE GDevelop JSON file. All game logic is JavaScript inside
JavaScript events in the scene "game" (no normal GDevelop events). Levels 1-1000 are NOT stored: they come from a seeded generator `ff.makeLevel(n)` and are FROZEN
(fingerprint-tested). Levels 1001-1800 are fixed data packs (JSON resources, loaded on demand). Everything was tested in Node.js, NEVER inside GDevelop or on a phone.

## 2. Where we are (the stage to begin from)
LAST FULLY VERIFIED BLOCK: Block 7 (git tag `block7-done`, file `project/Factory_Flow_Claude_v7_block7.json`).
IN PROGRESS: Block 8 "Audio and haptics for the whole game" (git tag `block8-wip`, file `project/Factory_Flow_Claude_v8_block8.json`). The owner approved Block 8.
Block 8 is BUILT BUT NOT FINISHED: no Block 8 tests exist, nothing was heard or seen in the engine, no completion report was given, not approved as done.
BEGIN AT: finish and verify Block 8 (checklist in section 7). Do NOT redo the audit (Part 18 of the master brief is complete) and do NOT start Block 9 until the owner approves Block 8.

## 3. Block history (one block at a time, owner approved each)
| Block | What | Git tag | Verified by |
|---|---|---|---|
| 0 | Version control + backup of the original file | block0-baseline | checksum, rollback drill |
| 1 | Froze levels 1-1000 with SHA-256 fingerprints | block1-done | 4,150 checks |
| 2 | Independent solver (true min taps, win odds "search bits"); found 150 levels with wrong "best taps" (all shortcuts) | block2-done | 6,000 + 62,468 checks (brute force, differential vs game simulator) |
| 3 | Release hygiene: UNLOCK_ALL off, save v3 with checksum + backup copy | block3-done | 21 checks |
| 3B | New tile icons (conveyor, junction, destination, package) | block3b-done | 32 checks (they replace art the owner has; he must back up his originals) |
| 4 | Difficulty/progression plan for levels 1001-10000 (document) | block4-done | n/a (plan) |
| 5 | Data-pack format + loader + integrity checks; D7 true best taps | block5-done | 1,254 + 8,302 checks |
| 5.1 | D7 hybrid stars (par vs best); names (Factory Flow / Factory Flow Games / com.factoryflowgames.factoryflow) | block5.1-done | tests |
| 6 | Generator v2 (difficulty-targeted, 6 layout archetypes, symmetry-proof dedup) | block6-done | 11,184 checks |
| 7 | Levels 1001-1800 (8 packs), 45 world themes, loading UX, world-jump fix | block7-done | 40,996 + 3,016 checks |
| 8 | Audio + haptics + settings screen | block8-wip (UNFINISHED) | earlier suites still pass on v8; no Block 8 tests yet |

Test totals on v8 right now: all earlier suites pass (`sh tests/run_all.sh` -> ALL TESTS PASSED). That proves no regression, NOT that Block 8 works.

## 4. Architecture facts [Certain unless marked]
- Project file: GDevelop JSON, 1 scene `game`, JS events: event 0 = level generator v1 + data-pack loader + audio engine (pure logic, defines `ff.*`); event 1 = graphics toolkit; event 2 = UI screens, save/load, unlock, screen switching; event 3 = gameplay (buildPlay, junction taps, run step, finish, result panel); event 4 = per-frame loop + input. v8 adds a 6th event (disabled) that uses the "Vibrate" action so GDevelop keeps the vibration plugin in builds (source of GDevelop 5.6.288 shows disabled events are scanned for used extensions; the exact JSON shape of that event was written from source reading and has NOT been opened in the GDevelop editor).
- Tile rules: conveyor (fixed dir), junction (tap rotates 90 deg: dir+1 mod 4, 4 positions), destination (colour), obstacle. Packages follow their own precomputed routes; NO package-vs-package collisions. A level is won when every package ends on a destination of its colour. Stars: par -> 3, par+2 -> 2, else 1. Tap limit exists from level 40 (intended route taps + slack).
- Level object fields: n, cols, rows, world, grid (cells: t, dir, sol, incoming, owner, colour, coin, decoy, kind), packages [{c,r,colour}], junctions [{c,r,cell}], coins [], minTaps (true best shown on screen), par (optional 3-star threshold), tapLimit, hint.
- Levels 1-1000: `ff.makeLevel(n)` (frozen). 150 of them have a shortcut (true best < intended route). Block 5/5.1: `ff.BEST_FIX` shows the true best, `par` keeps the intended route for 3 stars (hybrid, owner's choice). `ff.getLevel(n)` is the ONLY way the game builds a level.
- Levels 1001-1800: packs `ff_pack_0000..0007` (100 levels each, ~80 KB each). Format v1 documented in docs/PACK_FORMAT.md. Loader refuses a pack unless format/count/numbering/CRC-32/shape/solvability checks pass. JSON resources use disablePreload=true so a missing file can never stop the game starting. `TOTAL_LEVELS` = 1800.
- Worlds: 10 original (100 levels each) + 45 new (200 levels each, worlds 11-55, generated by tools/make_worlds.py with readability checks; the OWNER HAS NOT REVIEWED THEM). `ff.worldOf(n)`, `ff.worldStart(wi)`.
- Save: localStorage key `factoryflow.save.v2`, format v3 with checksum (FNV-style) + one backup copy; sanitised on load; v8 adds `settings`. The checksum only catches corruption/casual edits; it is NOT anti-cheat.
- Release switches (first JS event, settings block): UNLOCK_ALL=false, DEBUG_PACKS=false, USE_TRUE_BEST=true, PACK_FIRST=1001, PACK_SIZE=100, TOTAL_LEVELS=1800.
- Economy today: start 50 coins, hint costs 10, level reward = 2 per coin collected + 5 per newly earned star.
- STILL MISSING from the master brief: lives, boosters, shop/IAP, ads, daily reward, prize wheel, achievements, streaks, accounts/cloud save, anti-cheat/backend, analytics, privacy docs, store builds. Only a local save exists.

## 5. Difficulty plan essentials (the Block 4 document; full copy is NOT in the bundle, formulas are in tools/gen_v2.js)
- Difficulty metric: "search bits" = -log2(share of all junction settings that win). Max bits ~ 2 x junctions; ceiling ~25 on a 7x9 board.
- Difficulty Index DI = bits + 3 x mechanic load (weight 3 is [Guessing]). Era targets [Guessing]: Era 2 levels 1001-3000 DI 17->24; Era 3 3001-6000 24->30; Era 4 6001-10000 30->34.
- 10-level wave multipliers (position 1..10): 0.85, 0.90, 0.95, 1.00, 1.00, 1.05, 1.10, 1.00, 1.15, 1.25 (10 = "gate", hardest; 1 = recovery). Window +/- min(1.5, (6-0.15*base)/2) so no level is >6 harder than the previous.
- Guardrails (owner's brief, Part 5.4): every level solvable without purchases and solver-proven; no hidden odds; a level never changes after starting; same level N for every player; purchases never decide winnability.
- Decisions D1-D7 all APPROVED by the owner: D1 fixed offline-built data packs; D2 max board 7x9; D3 10-level wave; D4 three new mechanics A teleporter pair (world 11), B paint booth (world 21), C collision/timing gate (world 36); D5 adaptive = optional visible help only; D6 launch with existing levels and add in tranches; D7 hybrid stars.
- MEASURED LIMIT: without a new mechanic, slots are reachable only up to about level 1,800 (gates fail from 1,801; nearly all gates fail from 2,001). Mechanic A (teleporter) must exist before levels beyond 1,800 can be generated. Not built.
- Generator v2 rules (all tested): solvable, unsolved at start, difficulty inside window, <=1 junction that never matters, board <=7x9, <=6 packages, no duplicate of any level incl. rotated/mirrored/colour-swapped, solver-true best taps, tap limit = intended route + 2, same seeds = identical packs, packs must be built IN ORDER from level 1001.

## 6. Block 8 design (what v8 contains)
Files: tools/make_audio.py (synthesises every sound, deterministic), audio/*.wav (21 files, 4.4 MB, 32 kHz mono 16-bit), tools/audio_block.js (engine, appended to event 0), tools/apply_block8.py (patcher v7 -> v8).
- 18 sound effects (cue ids): tap, confirm, back, page, denied, junction (pitch changes with the 4 junction positions), reset, hint, go, coin (pitch rises per combo), deliver (pitch rises per delivery), wrong, win_burst, win_jingle, star (pitch rises per star), reward, lose, level_start. Plus a 1-second seamless belt loop (plays while packages move) and 2 music loops (menu 30 s, play 32 s, rendered circularly so they loop without a gap).
- Engine API (`ff.audio`): cue(id, {pitch,gain}), play, haptic, cueForButton(b), musicTo("menu"|"play"), duck(level, seconds), beltStart/beltStop, onGesture (first touch starts blocked music), setFlag, stepVolume, applySettings, preload, setHidden, platform. Table `ff.AUDIO` holds resource names, volumes, per-sound minimum gap, haptic patterns.
- Protections: per-sound minimum gap, global limiter (max 8 sounds per 150 ms), every call wrapped in try/catch (missing file or sound manager = silence, never a crash), sounds loaded lazily (resources declared with all preload flags false).
- Settings (stored in the save, sanitised): sound, music, haptics (booleans), sfxVol, musicVol (0-100 in steps of 10). Settings screen: gear button top-left of the home screen; ON/OFF toggles, -/+ volume steppers, vibration TEST button.
- Haptics: `navigator.vibrate(pattern)`. On iPhone the plugin vibrates a fixed ~400 ms regardless of the pattern, so iOS only vibrates on win and lose (`ios: true` entries) and the settings screen says so.
- Central hook: event 4 plays the cue for EVERY button tap (label rules: "<" back, ">" page, PLAY/NEXT/TRY AGAIN/GO! confirm, else tap; `sfx` property on a button overrides, null = silent). GO/RESET/HINT/locked-level buttons set their own sound.
- Gameplay triggers: junction turn, no-taps-left, reset, hint (+denied, +nothing-wrong), GO (+belt loop), coin, deliver, wrong destination, win burst, result jingle (+music duck), star pops and coin reward timed to the panel animation, level start (+ play music), music follows the screen.

## 7. Block 8 remaining checklist (do these, then report)
1. tests/test_audio_assets.py: all 21 WAVs mono/16-bit/32 kHz; durations match audio/manifest.json; peak between -12 and -2.5 dBFS; no clipping; DC offset tiny; SFX start/end near silence; loops (belt, menu, play) have no jump at the loop point (measured today: boundary jump 0.03-0.15 of a normal sample step); no two files identical; total size <= 6 MB.
2. tests/test_audio_engine.js using `loadGenerator(project, mockScene)` (see tests/test_packs.js for the mock pattern; add `getSoundManager()` to the mock recording playSound/playMusicOnChannel/playSoundOnChannel/getMusicOnChannel/getSoundOnChannel/loadAudio/pauseAllActiveSounds, fake HowlerSound with fade/getVolume/setVolume/stop/playing). Override `ff.audio.now`, `after`, `nav`. Cover: settings sanitise (garbage, clamps, rounding to 10s); play respects sound off / volume scaling / minimum gap / 8-per-150ms limiter / pitch; music switching, fades, music off stops, turning on restarts desired track, duck + restore (token), belt start/stop, haptic on/off, throttling, iOS profile (only win_burst/lose), missing navigator/vibrate, throwing sound manager swallowed, cueForButton mapping for every label used in the game, onGesture restart only when not playing, stepVolume/setFlag persist through `ff.writeSave`.
3. Wiring tests (regex on the project JSON): every cue id used in game code exists in ff.AUDIO.sfx; every file in audio/ is a declared resource (21, all preload flags false, path assets/audio/NAME.wav) and is referenced by the table; buildSettings/drawSettings/gear button/`ff.go("settings")`/drawScreen branch present; cleanSave carries settings; old saves without settings load with defaults and stay valid (saveSum does not include settings); the disabled event exists with type `DeviceVibration::StartVibration`, disabled=true.
4. Save round trip test in tests/test_release_save.js including settings (the harness already passes `sanitizeSettings`).
5. Mutation tests (break a cue id, the gap limiter, the iOS profile, the settings sanitiser; confirm a test fails each time; beware equivalent mutants).
6. docs/BLOCK8_DEVICE_TEST.md for the owner: copy audio to assets/audio, open v8, open Settings from the home gear, listen to every sound via TEST/gameplay, check music loops, check vibration on a real Android phone, check the iPhone limitation, check the disabled event in the editor shows no red error.
7. Optional: an audition HTML page so the owner can hear every sound without GDevelop.
8. Commit, tag `block8-done`, update CHECKSUMS.txt, package, give a BLOCK COMPLETION REPORT, then STOP and wait for approval.
Be honest in the report: nobody has LISTENED to these sounds (they are synthesised; levels, clipping, loops and brightness were measured only), the Settings screen layout was never seen on a screen, and nothing ran in GDevelop.

## 8. Risks and unverified items (do not hide these from the owner)
- NOTHING from Blocks 5-8 has run inside GDevelop or on a phone. Pending owner device tests: docs/BLOCK5_DEVICE_TEST.md (pack self-test) and docs/BLOCK7_DEVICE_TEST.md (levels 1001+). The owner has not reported results.
- The pack files must be copied to the project's `assets/packs/` and the audio to `assets/audio/` (folders in assets_to_copy/). Missing packs = "Could not load level N" (safe failure).
- GDevelop JSON resources/audio resources were written from reading GDevelop source; the editor has not opened these files.
- The 45 world palettes/names are generated, bold, and unreviewed by the owner.
- Package name com.factoryflowgames.factoryflow is a placeholder until the first store upload (permanent after that; availability unknown).
- 94 of the 800 new levels have shortcuts; milestone levels (every 100th) need human eyes (art/milestones_1100_1800.png).
- Memory: all loaded packs stay cached; fine for now, untested on devices.
- Audio quality is synthetic; the owner may want replaced/recorded music later (budget AUD 500-1000).

## 9. Suggested order after Block 8 (owner decides; ask first)
1. Owner's phone tests of Blocks 5/7/8 (gate before anything is published).
2. Block 9: lives + regeneration + coins economy + boosters design (master brief Part 6; client-side only now, real anti-cheat needs the backend phase). Include economy simulations.
3. Daily reward + daily prize wheel (free spin, honest odds) and achievements/streaks.
4. Mechanic A (teleporter): engine + solver rule + art + sound + tutorial ladder, needed before generating levels past ~1,800.
5. Backend/accounts/cloud save/IAP verification/ads: research and cost estimates first; no spending without owner approval.

## 10. File map (repo root = `repo/factory-flow` inside the bundle)
- project/: v3 original (never edit), v4..v8 working files (one per block; each differs from the previous only by the patcher's changes). CHECKSUMS.txt has SHA-256 of all.
- tools/: gen_v1 is inside the project; gen_v2.js, gen_v2_build_range.js (build packs), pack_tool.js, solver.js, levelLoader.js (loads the REAL generator out of the project file for tests), make_worlds.py, make_icons.py, make_audio.py, audio_block.js, pack_loader_block.js (historical), apply_block3/5/5_1/7/8.py (patchers: they assert every replacement matches exactly once).
- tests/: run_all.sh and all suites; golden fingerprints levels_golden.json, levels_served_golden.json; known_issues.json; reports.
- packs/: ff_pack_0000..0007.json, ff_pack_selftest.json, manifest.json.  audio/: 21 WAVs + manifest.json.  art/: icons, previews, review sheets.  docs/: decisions, formats, device tests, handoff.
- Conventions: never edit an earlier project file; each block creates the next vN file via a patcher; keep JSON formatting indent=2 ensure_ascii=False; avoid `?.` and `??` in game JS (old web views); wrap anything optional in try/catch; every new behaviour needs a test that can FAIL (mutation-check it).
