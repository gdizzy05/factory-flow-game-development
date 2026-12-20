# Block 7 device test: levels 1001-1800 on a real phone
Nothing in Blocks 5-7 has run inside GDevelop or on a phone yet. This test is the proof. About 20 minutes.

1. Unzip Factory_Flow_Block7_Packs_2026-12-17.zip INTO your GDevelop project folder (the one holding assets/).
   You should now have assets/packs/ff_pack_0000.json ... ff_pack_0007.json and ff_pack_selftest.json (10 files).
2. Open Factory_Flow_Claude_v7_block7.json in GDevelop. Project Manager > Resources should list 9 JSON resources (ff_pack_0000-0007 and ff_pack_selftest), no red warnings.
3. In the scene "game", open the FIRST JavaScript event. Near the top, in the settings block, change:
       DEBUG_PACKS: false,  ->  DEBUG_PACKS: true,
       UNLOCK_ALL: false,   ->  UNLOCK_ALL: true,        (testing only: lets you jump straight to level 1001)
4. Preview on your PC. Main menu should show a yellow line:  PACKS OK: 10 levels loaded and verified in N ms
5. Tap PLAY/levels, go to page 51 (levels 1001-1020). The header should read the first new world's name (expected: Coral Cannery).
   Tap level 1001: you should see "Loading level 1001..." for a moment, then the level. Win it; the next level should start.
6. Use the WORLD >> / << WORLD buttons: they should land exactly on pages starting at 1001, 1201, 1401, 1601 (worlds: Coral Cannery, Amber Annex, Bamboo Works, Turquoise Terminal).
7. Real phone (the test that counts): export an Android debug APK, install it, repeat steps 4-6 in the installed app.
   "Preview over WiFi" is not enough: it loads files differently from an installed app.
8. Send me: the yellow line (screenshot), phone model, Android version, and anything that looked wrong (colours hard to read, a level that felt unfair or impossible).
9. Set DEBUG_PACKS and UNLOCK_ALL back to false before building anything you will publish.
If a level says "Could not load level N": the pack file is missing or damaged; the yellow line explains why.
