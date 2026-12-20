# Block 8 patcher: v7 -> NEW v8. Audio + haptics for the whole game. Each patch must match exactly (count asserted).
import json, sys
src, dst = sys.argv[1], sys.argv[2]
d = json.load(open(src)); ev = d['layouts'][0]['events']
def rep(old, new, label, count=1):
    n = sum(e.get('inlineCode', '').count(old) for e in ev); assert n == count, f'{label}: expected {count} match(es), found {n}'
    for e in ev:
        if 'inlineCode' in e: e['inlineCode'] = e['inlineCode'].replace(old, new)
    print('patched:', label)
# ---- event 0: the audio engine
i0 = [i for i, e in enumerate(ev) if 'ff.getLevel = function' in e['inlineCode']]; assert len(i0) == 1
assert 'ff.AUDIO' not in ev[i0[0]]['inlineCode']
ev[i0[0]]['inlineCode'] = ev[i0[0]]['inlineCode'].rstrip('\n') + '\n' + open('tools/audio_block.js').read(); print('patched: audio engine appended')
# ---- event 2: save settings, screens, buttons
rep('  const out = { v: cfg.SAVE_VERSION, coins: cfg.START_COINS, stars: {} };\n',
    '  const out = { v: cfg.SAVE_VERSION, coins: cfg.START_COINS, stars: {}, settings: ff.sanitizeSettings(s && typeof s === "object" ? s.settings : null) };\n', 'save: settings')
rep('enabled: true, level: n, stars: st, open: open,', 'enabled: true, level: n, stars: st, open: open, sfx: open ? "tap" : null,', 'level tile sound')
rep('onTap: () => { if (open) ff.go("play", n); else ff.toast("Finish level " + (n - 1) + " first!"); },',
    'onTap: () => { if (open) ff.go("play", n); else { ff.toast("Finish level " + (n - 1) + " first!"); ff.audio.cue("denied"); } },', 'locked level sound')
rep('// ================= HOME SCREEN =================\nfunction buildHome() {\n',
    '''// ================= HOME SCREEN =================
function drawGearIcon(d, cx, cy, r) {
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.circle(d, cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92, r * 0.3, [255, 255, 255], 255); }
  g.circle(d, cx, cy, r * 0.8, [255, 255, 255], 255); g.circle(d, cx, cy, r * 0.36, [90, 100, 150], 255);
}
function buildHome() {
''', 'gear icon helper')
rep('  ff.addButton(rt.btns, "screen", { x: 170, y: H * 0.56 + 235, w: 380, h: 100, color: [60, 140, 250], label: "LEVELS", size: 50, onTap: () => ff.go("select") });\n',
    '  ff.addButton(rt.btns, "screen", { x: 170, y: H * 0.56 + 235, w: 380, h: 100, color: [60, 140, 250], label: "LEVELS", size: 50, onTap: () => ff.go("select") });\n'
    '  ff.addButton(rt.btns, "screen", { x: 25, y: 28, w: 110, h: 90, color: [90, 100, 150], sfx: "tap", onTap: () => ff.go("settings"),\n'
    '    draw: (d, b, p) => { g.button(d, b.x, b.y, b.w, b.h, b.color, p, true); drawGearIcon(d, b.x + b.w / 2, b.y + b.h / 2 + (p ? 3 : 0), 25); } });\n', 'home: settings gear button')
rep('// ================= SCREEN SWITCHING =================\n', '''// ================= SETTINGS SCREEN =================
function buildSettings() {
  const st = ff.settings(), A = ff.audio, refresh = () => ff.go("settings");
  ff.mkText("screen", "SETTINGS", W / 2, 150, 66, "255;255;255", { w: 700, thick: 10 });
  ff.addButton(rt.btns, "screen", { x: 25, y: 28, w: 110, h: 90, color: [240, 110, 70], label: "<", size: 64, onTap: () => ff.go("home") });
  const section = (i, title, key, volKey) => {
    const y0 = 270 + i * 270, on = st[key];
    ff.mkText("screen", title, W / 2, y0, 46, "255;255;255", { w: 640, thick: 8 });
    ff.addButton(rt.btns, "screen", { x: 60, y: y0 + 50, w: 240, h: 110, color: on ? [60, 190, 90] : [120, 128, 150], label: on ? "ON" : "OFF", size: 56,
      onTap: () => { A.setFlag(key, !st[key]); if (st[key]) A.cue("confirm"); refresh(); } });
    if (volKey) {
      const v = st[volKey];
      ff.addButton(rt.btns, "screen", { x: 330, y: y0 + 50, w: 100, h: 110, color: [60, 140, 250], label: "-", size: 64, enabled: on && v > 0, sfx: null, onTap: () => { A.stepVolume(volKey, -10); A.cue("tap"); refresh(); } });
      ff.mkText("screen", v + "%", 490, y0 + 105, 44, on ? "255;255;255" : "190;196;215", { w: 120, thick: 7 });
      ff.addButton(rt.btns, "screen", { x: 550, y: y0 + 50, w: 100, h: 110, color: [60, 140, 250], label: "+", size: 64, enabled: on && v < 100, sfx: null, onTap: () => { A.stepVolume(volKey, 10); A.cue("tap"); refresh(); } });
    }
  };
  section(0, "SOUND EFFECTS", "sound", "sfxVol"); section(1, "MUSIC", "music", "musicVol"); section(2, "VIBRATION", "haptics", null);
  ff.addButton(rt.btns, "screen", { x: 330, y: 270 + 2 * 270 + 50, w: 320, h: 110, color: [255, 170, 40], label: "TEST", size: 50, enabled: st.haptics, sfx: null, onTap: () => A.cue("star") });
  ff.mkText("screen", "Changes are saved automatically.", W / 2, 1110, 28, "255;255;255", { w: 640, thick: 5 });
  if (A.platform() === "ios") ff.mkText("screen", "On iPhone, vibration is limited to level results.", W / 2, 1160, 26, "255;230;150", { w: 660, thick: 5 });
}
function drawSettings() { rt.gfx.over.clear(); }

// ================= SCREEN SWITCHING =================
''', 'settings screen')
rep('  if (screen !== "play") ff.prefetchFor(ff.highest());\n',
    '  if (screen !== "play") ff.prefetchFor(ff.highest());\n  if (screen === "home" || screen === "select" || screen === "settings") ff.audio.musicTo("menu");\n', 'music follows the screen')
rep('  } else if (screen === "play") { ff.buildPlay(arg); }\n};\n', '  } else if (screen === "settings") { rt.bgKey = ""; buildSettings(); }\n  else if (screen === "play") { ff.buildPlay(arg); }\n};\n', 'ff.go: settings')
rep('  else if (rt.screen === "select") { ff.drawBackground(ff.worldOf(rt.page * PER_PAGE + 1)); drawSelect(); }\n',
    '  else if (rt.screen === "select") { ff.drawBackground(ff.worldOf(rt.page * PER_PAGE + 1)); drawSelect(); }\n  else if (rt.screen === "settings") { ff.drawBackground(ff.worldOf(Math.min(cfg.TOTAL_LEVELS, ff.highest()))); drawSettings(); }\n', 'drawScreen: settings')
rep('\nff.go("home");\n', '\nff.audio.init();\nff.go("home");\n', 'start-up: audio init')
# ---- event 3: gameplay
rep('ff.leavePlay = function () {\n  const P = rt.play; if (!P) return;\n', 'ff.leavePlay = function () {\n  ff.audio.beltStop();\n  const P = rt.play; if (!P) return;\n', 'leavePlay stops the belt')
rep('ff.toast("No taps left! Press RESET."); ff.shakeScreen(6); return; }', 'ff.toast("No taps left! Press RESET."); ff.shakeScreen(6); ff.audio.cue("denied"); return; }', 'no taps left')
rep('tile.angT += 90; P.taps++;\n', 'tile.angT += 90; P.taps++;\n  ff.audio.cue("junction", { pitch: [1, 1.125, 1.25, 1.5][tile.cell.dir % 4] });   // each of the 4 positions has its own pitch\n', 'junction turn')
rep('  P.taps = 0; P.hintT = 0;\n};\n', '  P.taps = 0; P.hintT = 0;\n  ff.audio.beltStop(); ff.audio.cue("reset");\n};\n', 'reset')
rep('if (!wrong) { ff.toast("Everything looks right. Press GO!"); return; }', 'if (!wrong) { ff.toast("Everything looks right. Press GO!"); ff.audio.cue("tap"); return; }', 'hint: nothing wrong')
rep('ff.toast("Not enough coins for a hint."); return; }', 'ff.toast("Not enough coins for a hint."); ff.audio.cue("denied"); return; }', 'hint: no coins')
rep('  P.hintTile = wrong; P.hintT = 3.2;\n', '  P.hintTile = wrong; P.hintT = 3.2;\n  ff.audio.cue("hint");\n', 'hint')
rep('  P.collected = 0;\n};\nff.startRun = function () {', '  P.collected = 0;\n  ff.audio.beltStop();\n};\nff.startRun = function () {', 'abortRun stops the belt')
rep('  P.phase = "run"; P.hintT = 0;\n};\n', '  P.phase = "run"; P.hintT = 0;\n  P.coinCombo = 0; P.deliverN = 0; ff.audio.cue("go"); ff.audio.beltStart();\n};\n', 'run start')
rep('  P.phase = win ? "win" : "fail"; P.delay = win ? 1.1 : 0.9; P.reason = why; P.panelWin = win;\n', '  P.phase = win ? "win" : "fail"; P.delay = win ? 1.1 : 0.9; P.reason = why; P.panelWin = win;\n  ff.audio.beltStop();\n', 'finish stops the belt')
rep('    const old = ff.starsOf(P.n);\n', '    const old = ff.starsOf(P.n);\n    ff.audio.cue("win_burst");\n', 'win burst')
rep('  const P = rt.play, win = P.panelWin; P.panelT = 0;\n', '  const P = rt.play, win = P.panelWin; P.panelT = 0;\n  P.starSfx = [false, false, false]; P.rewardSfx = false;\n  ff.audio.cue(win ? "win_jingle" : "lose"); ff.audio.duck(0.35, win ? 2.6 : 1.8);\n', 'result jingle + music duck')
rep('if (rt.modal) P.panelT += dt;', '''if (rt.modal) {
      P.panelT += dt;
      if (P.panelWin && P.starSfx) {   // star pops and the coin reward are timed to the panel animation
        for (let s = 0; s < P.stars; s++) if (!P.starSfx[s] && P.panelT >= 0.4 + s * 0.28) { P.starSfx[s] = true; ff.audio.cue("star", { pitch: 1 + 0.12 * s }); }
        if (!P.rewardSfx && P.reward > 0 && P.panelT >= 1.45) { P.rewardSfx = true; ff.audio.cue("reward"); }
      }
    }''', 'star + reward timing')
rep('        co.coinGot = true; P.collected++;\n', '        co.coinGot = true; P.collected++;\n        ff.audio.cue("coin", { pitch: 1 + 0.06 * Math.min((P.coinCombo = (P.coinCombo || 0) + 1) - 1, 8) });\n', 'coin')
rep('        pk.state = "deliver"; pk.t = 0;\n', '        pk.state = "deliver"; pk.t = 0;\n        ff.audio.cue("deliver", { pitch: 1 + 0.08 * Math.min((P.deliverN = (P.deliverN || 0) + 1) - 1, 6) });\n', 'package delivered')
rep('        pk.state = "failed";\n', '        pk.state = "failed";\n        ff.audio.cue("wrong");\n', 'wrong destination')
rep('label: "RESET", size: 34, onTap: () => ff.resetPlay() }', 'label: "RESET", size: 34, sfx: null, onTap: () => ff.resetPlay() }', 'RESET button sound')
rep('label: "GO!", size: 68, onTap: () => ff.startRun() }', 'label: "GO!", size: 68, sfx: null, onTap: () => ff.startRun() }', 'GO button sound')
rep('label: "HINT", size: 34, onTap: () => ff.useHint() }', 'label: "HINT", size: 34, sfx: null, onTap: () => ff.useHint() }', 'HINT button sound')
rep('  P.hintCost = ff.mkText(G, "-" + cfg.HINT_COST, 605, H - 98, 24, "255;255;255", { w: 160, thick: 4 });\n};\n',
    '  P.hintCost = ff.mkText(G, "-" + cfg.HINT_COST, 605, H - 98, 24, "255;255;255", { w: 160, thick: 4 });\n  ff.audio.cue("level_start"); ff.audio.musicTo("play");\n};\n', 'level start + play music')
# ---- event 4: every button tap + first touch
rep('if (input.hasAnyTouchOrMouseStarted(runtimeScene)) {\n', 'if (input.hasAnyTouchOrMouseStarted(runtimeScene)) {\n  ff.audio.onGesture();\n', 'first touch starts sound')
rep('if (b) { b.press = 1; b.onTap(); }', 'if (b) { b.press = 1; ff.audio.cue(ff.audio.cueForButton(b)); b.onTap(); }', 'every button tap')
# ---- resources: 21 audio files (loaded on demand by the audio engine, never at start-up)
res = d['resources']['resources']
for f in sorted(json.load(open('audio/manifest.json'))):
    assert not any(r['name'] == f for r in res)
    res.append({"file": "assets/audio/%s.wav" % f, "kind": "audio", "metadata": "", "name": f, "preloadAsMusic": False, "preloadAsSound": False, "preloadInCache": False, "userAdded": True})
print('patched: 21 audio resources')
# ---- a DISABLED event that uses the engine's "Vibrate" action, so GDevelop keeps the vibration plugin in Android/iOS builds (it never runs)
ev.append({"type": "BuiltinCommonInstructions::Standard", "disabled": True, "folded": False, "conditions": [],
           "actions": [{"type": {"inverted": False, "value": "DeviceVibration::StartVibration"}, "parameters": ["0"], "subInstructions": []}], "events": []})
print('patched: disabled vibration event (keeps the plugin in exports)')
open(dst, 'w', encoding='utf8').write(json.dumps(d, indent=2, ensure_ascii=False))
