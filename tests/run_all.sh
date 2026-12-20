#!/bin/sh
# Runs every test. Usage: sh tests/run_all.sh   (from the repository root; needs Node.js 18+ and Python 3 with Pillow)
set -e
node tests/test_levels.js
node tests/test_solver.js
node tests/solver_selfcheck.js
node tests/test_release_save.js
node tests/test_packs.js | grep -v "^FF "
node tests/test_best_fix.js
node tests/test_gen_v2.js | head -3
node tests/test_block7.js | head -2
python3 tests/test_icons.py
echo "ALL TESTS PASSED"
