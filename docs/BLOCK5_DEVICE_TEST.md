# Block 5 device test: do level packs load on a real phone?
Why: GDevelop's source (v5.6.288) shows JSON resources are supported and loadable on demand, but nothing here has run on a phone.
This test is the proof. It takes about 15 minutes.

1. Unzip Factory_Flow_Block5_Packs_2026-12-17.zip INTO your GDevelop project folder (the one that holds assets/).
   Result: assets/packs/ff_pack_selftest.json  (exactly this path).
2. Open Factory_Flow_Claude_v5_block5.json in GDevelop. Project Manager > Resources should list ff_pack_selftest (kind JSON) with no red warning.
3. In scene "game", open the FIRST JavaScript event. Near the top find the "Settings you can tweak" block and change
       DEBUG_PACKS: false,   ->   DEBUG_PACKS: true,
4. Press Preview on your PC. The main menu should show a yellow line:  PACKS OK: 10 levels loaded and verified in N ms
5. Real phone (this is the test that counts): export an Android debug APK (Build > Android, or local build), install it, open it.
   "Preview over WiFi" is NOT enough: it loads files differently from an installed app.
6. Send me: the yellow line (screenshot), phone model, Android version. If it says PACKS FAIL, the words after it tell me why.
7. Set DEBUG_PACKS back to false before building anything you will publish.
iOS needs a Mac and an Apple developer account; leave it until later.
