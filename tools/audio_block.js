
// =====================================================================================
// AUDIO + HAPTICS (Block 8)
// Every sound and vibration in the game goes through ff.audio. Settings live in the save file (rt.save.settings).
// Sounds are lazy: nothing here can stop the game from starting (every call is wrapped; a missing file just means silence).
// =====================================================================================
(function () {
  ff.AUDIO = {
    // id: resource name, volume 0-100, minimum seconds between plays, haptic pattern in ms (null = none), ios = also vibrates on iPhone
    sfx: {
      tap:         { res: "ff_sfx_tap",         vol: 70, gap: 0.04, haptic: [10] },
      confirm:     { res: "ff_sfx_confirm",     vol: 80, gap: 0.08, haptic: [14] },
      back:        { res: "ff_sfx_back",        vol: 70, gap: 0.06, haptic: [10] },
      page:        { res: "ff_sfx_page",        vol: 60, gap: 0.06, haptic: [8] },
      denied:      { res: "ff_sfx_denied",      vol: 80, gap: 0.20, haptic: [18, 40, 18] },
      junction:    { res: "ff_sfx_junction",    vol: 85, gap: 0.03, haptic: [16] },
      reset:       { res: "ff_sfx_reset",       vol: 70, gap: 0.15, haptic: [14] },
      hint:        { res: "ff_sfx_hint",        vol: 75, gap: 0.30, haptic: [14] },
      go:          { res: "ff_sfx_go",          vol: 85, gap: 0.30, haptic: [28] },
      coin:        { res: "ff_sfx_coin",        vol: 70, gap: 0.05, haptic: [8] },
      deliver:     { res: "ff_sfx_deliver",     vol: 85, gap: 0.10, haptic: [22] },
      wrong:       { res: "ff_sfx_wrong",       vol: 90, gap: 0.30, haptic: [70] },
      win_burst:   { res: "ff_sfx_win_burst",   vol: 85, gap: 0.50, haptic: [30, 40, 30, 40, 80], ios: true },
      win_jingle:  { res: "ff_sfx_win_jingle",  vol: 90, gap: 0.50, haptic: null },
      star:        { res: "ff_sfx_star",        vol: 80, gap: 0.10, haptic: [18] },
      reward:      { res: "ff_sfx_reward",      vol: 80, gap: 0.50, haptic: [12, 30, 12] },
      lose:        { res: "ff_sfx_lose",        vol: 90, gap: 0.50, haptic: [90, 60, 140], ios: true },
      level_start: { res: "ff_sfx_level_start", vol: 60, gap: 0.30, haptic: null },
    },
    music: { menu: { res: "ff_music_menu", vol: 70 }, play: { res: "ff_music_play", vol: 60 } },
    loops: { belt: { res: "ff_loop_belt", vol: 45 } },
  };

  // ---------- settings (stored inside the save file) ----------
  ff.defaultSettings = function () { return { sound: true, music: true, haptics: true, sfxVol: 80, musicVol: 60 }; };
  ff.sanitizeSettings = function (s) {
    const d = ff.defaultSettings();
    if (!s || typeof s !== "object") return d;
    const bool = function (v, dv) { return typeof v === "boolean" ? v : dv; };
    const vol = function (v, dv) { return (typeof v === "number" && isFinite(v)) ? Math.max(0, Math.min(100, Math.round(v / 10) * 10)) : dv; };
    return { sound: bool(s.sound, d.sound), music: bool(s.music, d.music), haptics: bool(s.haptics, d.haptics), sfxVol: vol(s.sfxVol, d.sfxVol), musicVol: vol(s.musicVol, d.musicVol) };
  };
  ff.settings = function () { const r = ff.rt; return (r && r.save && r.save.settings) ? r.save.settings : ff.defaultSettings(); };

  const A = ff.audio = { _last: {}, _recent: [], _ch: 0, _playing: null, _desired: null, _duck: 1, _duckToken: 0, _belt: false, _hapticEnd: 0, _gestured: false, _loaded: false, _inited: false };
  A.now = function () { return Date.now() / 1000; };
  A.after = function (ms, fn) { try { setTimeout(fn, ms); } catch (e) { /* no timers */ } };
  A.nav = function () { return typeof navigator !== "undefined" ? navigator : null; };
  A.sm = function () { try { return runtimeScene.getGame().getSoundManager(); } catch (e) { return null; } };
  A.platform = function () {
    try { const n = A.nav(), ua = (n && n.userAgent) || ""; if (/iPhone|iPad|iPod/i.test(ua) || (typeof cordova !== "undefined" && cordova.platformId === "ios")) return "ios"; } catch (e) { /* unknown */ }
    return "other";
  };

  // ---------- sound effects ----------
  A.play = function (id, o) {
    o = o || {}; const def = ff.AUDIO.sfx[id]; if (!def) return false;
    const st = ff.settings(); if (!st.sound || st.sfxVol <= 0) return false;
    const t = A.now(); if (t - (A._last[id] || 0) < def.gap) return false;                       // same sound too soon
    A._recent = A._recent.filter(function (x) { return t - x < 0.15; }); if (A._recent.length >= 8) return false;   // never more than 8 sounds per 150 ms
    const sm = A.sm(); if (!sm) return false;
    const gain = o.gain === undefined ? 1 : o.gain, vol = Math.max(0, Math.min(100, def.vol * (st.sfxVol / 100) * gain));
    try { sm.playSound(def.res, false, vol, o.pitch || 1); } catch (e) { return false; }
    A._last[id] = t; A._recent.push(t); return true;
  };

  // ---------- haptics ----------
  A.haptic = function (id, force) {
    const def = ff.AUDIO.sfx[id]; if (!def || !def.haptic) return false;
    if (!ff.settings().haptics && !force) return false;
    if (A.platform() === "ios" && !def.ios) return false;            // iPhone vibration is one fixed 400 ms buzz: only for level results
    const t = A.now(); if (!def.ios && t < A._hapticEnd) return false;
    const n = A.nav(); if (!n || typeof n.vibrate !== "function") return false;
    try { n.vibrate(def.haptic); } catch (e) { return false; }
    A._hapticEnd = t + def.haptic.reduce(function (s, v) { return s + v; }, 0) / 1000 + 0.02; return true;
  };
  A.cue = function (id, o) { if (!id) return; A.play(id, o); A.haptic(id); };
  A.cueForButton = function (b) {                                       // one rule for every button in the game; b.sfx overrides (null = silent)
    if (b.sfx !== undefined) return b.sfx;
    const l = String(b.label === undefined || b.label === null ? "" : b.label);
    if (l === "<" || l.indexOf("<<") === 0) return "back";
    if (l === ">" || l.indexOf(">>") >= 0) return "page";
    if (l === "PLAY" || l === "NEXT" || l === "TRY AGAIN" || l === "GO!") return "confirm";
    return "tap";
  };

  // ---------- belt loop (plays while packages are moving) ----------
  A.beltStart = function () {
    if (A._belt) return; const st = ff.settings(), sm = A.sm(); if (!sm || !st.sound || st.sfxVol <= 0) return;
    try { sm.playSoundOnChannel(ff.AUDIO.loops.belt.res, 2, true, ff.AUDIO.loops.belt.vol * st.sfxVol / 100, 1); A._belt = true; } catch (e) { /* silence */ }
  };
  A.beltStop = function () {
    if (!A._belt) return; A._belt = false; const sm = A.sm(); if (!sm) return;
    try { const s = sm.getSoundOnChannel(2); if (s) s.stop(); } catch (e) { /* ignore */ }
  };

  // ---------- music ----------
  A._curMusic = function () { const sm = A.sm(); if (!sm) return null; try { return sm.getMusicOnChannel(A._ch); } catch (e) { return null; } };
  A._target = function (def) { return (def.vol / 100) * (ff.settings().musicVol / 100) * A._duck; };
  A._stopCurrentMusic = function () {
    const m = A._curMusic(), ch = A._ch, sm = A.sm(); if (!m || !sm) return;
    try { m.fade(m.getVolume(), 0, 450); } catch (e) { /* ignore */ }
    A.after(500, function () { try { if (sm.getMusicOnChannel(ch) === m) m.stop(); } catch (e) { /* ignore */ } });
  };
  A._fadeCurrent = function (sec) {
    const m = A._curMusic(); if (!m || !A._playing) return; const def = ff.AUDIO.music[A._playing]; if (!def) return;
    try { m.fade(m.getVolume(), A._target(def), sec * 1000); } catch (e) { /* ignore */ }
  };
  A.musicTo = function (id) {
    A._desired = id; const st = ff.settings(), sm = A.sm(); if (!sm) return;
    if (id && A._playing === id) { A._fadeCurrent(0.3); return; }
    if (A._playing) A._stopCurrentMusic();
    A._playing = null;
    if (!id || !st.music || st.musicVol <= 0) return;
    const def = ff.AUDIO.music[id]; if (!def) return;
    A._ch = 1 - A._ch;
    try { sm.playMusicOnChannel(def.res, A._ch, true, 0, 1); const m = sm.getMusicOnChannel(A._ch); if (m) m.fade(0, A._target(def), 700); A._playing = id; } catch (e) { /* silence */ }
  };
  A.duck = function (level, seconds) {                                  // lower the music for a moment (win/lose jingles)
    A._duck = level; A._fadeCurrent(0.15); const token = ++A._duckToken;
    A.after(seconds * 1000, function () { if (token !== A._duckToken) return; A._duck = 1; A._fadeCurrent(0.7); });
  };

  // ---------- settings changes, first touch, app focus ----------
  A.preload = function () {
    const sm = A.sm(), st = ff.settings(); if (!sm || !st.sound) return; A._loaded = true;
    Object.keys(ff.AUDIO.sfx).forEach(function (id) { try { sm.loadAudio(ff.AUDIO.sfx[id].res, false); } catch (e) { /* ignore */ } });
    try { sm.loadAudio(ff.AUDIO.loops.belt.res, false); } catch (e) { /* ignore */ }
  };
  A.applySettings = function () {
    const st = ff.settings();
    if (!st.sound || st.sfxVol <= 0) A.beltStop(); else if (!A._loaded) A.preload();
    if (!st.music || st.musicVol <= 0) { if (A._playing) A._stopCurrentMusic(); A._playing = null; }
    else if (A._desired && A._playing !== A._desired) A.musicTo(A._desired);
    else A._fadeCurrent(0.2);
  };
  A.setFlag = function (key, value) { ff.settings()[key] = !!value; if (ff.writeSave) ff.writeSave(); A.applySettings(); };
  A.stepVolume = function (key, delta) {
    const st = ff.settings(); st[key] = Math.max(0, Math.min(100, Math.round((st[key] + delta) / 10) * 10));
    if (ff.writeSave) ff.writeSave(); A.applySettings(); return st[key];
  };
  A.onGesture = function () {                                           // browsers refuse to start sound until the first touch
    if (A._gestured) return; A._gestured = true; if (!A._loaded) A.preload();
    let playing = false; try { const m = A._curMusic(); playing = !!(m && m.playing()); } catch (e) { playing = false; }
    if (A._desired && !playing) { A._playing = null; A.musicTo(A._desired); }
  };
  A.setHidden = function (hidden) {                                     // also pause when a browser tab / web view loses focus (Cordova pauses by itself)
    const sm = A.sm(); if (!sm) return;
    try { if (hidden) sm.pauseAllActiveSounds(); else sm.resumeAllActiveSounds(); } catch (e) { /* ignore */ }
  };
  A.init = function () {
    if (A._inited) return; A._inited = true;
    try { if (typeof document !== "undefined" && document.addEventListener) document.addEventListener("visibilitychange", function () { A.setHidden(!!document.hidden); }); } catch (e) { /* ignore */ }
  };
})();
