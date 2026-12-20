# Block 8: synthesises every sound in Factory Flow (no samples, nothing copied from anywhere). Deterministic: same code = same files.
# Output: audio/*.wav  (16-bit mono, 32 kHz).   python3 tools/make_audio.py
import numpy as np, wave, os, json
from scipy import signal
SR = 32000
def rng(seed): return np.random.default_rng(seed)
def T(d): return np.arange(int(round(d * SR))) / SR
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def sine(f, d, ph=0.0):
    t = T(d); f = np.full(t.shape, f, float) if np.isscalar(f) else np.interp(t, np.linspace(0, d, len(f)), f)
    return np.sin(2 * np.pi * np.cumsum(f) / SR + ph)
def sweep(f0, f1, d): t = T(d); f = f0 * (f1 / f0) ** (t / d); return np.sin(2 * np.pi * np.cumsum(f) / SR)
def saw(f, d):
    t = T(d); f = np.full(t.shape, f, float) if np.isscalar(f) else np.interp(t, np.linspace(0, d, len(f)), f)
    return 2 * ((np.cumsum(f) / SR) % 1.0) - 1
def noise(d, seed): return rng(seed).standard_normal(len(T(d)))
def lp(x, fc, o=2): return signal.lfilter(*signal.butter(o, min(fc, SR / 2 - 100) / (SR / 2), "low"), x)
def hp(x, fc, o=2): return signal.lfilter(*signal.butter(o, fc / (SR / 2), "high"), x)
def bp(x, a, b, o=2): return signal.lfilter(*signal.butter(o, [a / (SR / 2), min(b, SR / 2 - 100) / (SR / 2)], "band"), x)
def env(n, atk=0.002, dec=0.08):
    t = np.arange(n) / SR; return (1 - np.exp(-t / max(atk, 1e-4))) * np.exp(-t / dec)
def edges(x, ms=3):
    n = min(int(SR * ms / 1000), len(x) // 2); x = x.copy()
    if n > 0: r = np.linspace(0, 1, n); x[:n] *= r; x[-n:] *= r[::-1]
    return x
def add(buf, x, at, gain=1.0):
    i = int(round(at * SR)); j = min(len(buf), i + len(x))
    if i < len(buf) and j > i: buf[i:j] += x[: j - i] * gain
    return buf
def bell(f, d, dec=0.12, partial=2.0, pg=0.35):
    t = T(d); n = len(t); return (np.sin(2 * np.pi * f * t) + pg * np.sin(2 * np.pi * f * partial * t)) * env(n, 0.001, dec)
def norm(x, peak_db=-4.0):
    m = np.max(np.abs(x)); return x * (10 ** (peak_db / 20) / m) if m > 0 else x

# ---------------- sound effects ----------------
def sfx_tap():
    x = sweep(1100, 760, 0.07) * env(len(T(0.07)), 0.001, 0.022) + 0.25 * hp(noise(0.07, 1), 3000) * env(len(T(0.07)), 0.0005, 0.004); return x
def sfx_confirm():
    b = np.zeros(len(T(0.26))); add(b, bell(659, 0.14, 0.07), 0.0); add(b, bell(988, 0.2, 0.09), 0.075); return b
def sfx_back():
    return sweep(720, 440, 0.14) * env(len(T(0.14)), 0.001, 0.045)
def sfx_page():
    n = noise(0.14, 2); c = bp(n, 700, 2600) * np.hanning(len(n)); tick = sine(1250, 0.14) * env(len(n), 0.0005, 0.012) * 0.4; return c * 0.9 + tick
def sfx_denied():
    b = np.zeros(len(T(0.3))); 
    for k, f in enumerate((150, 118)):
        s = lp(np.sign(sine(f, 0.11)) * 0.8 + sine(f * 2, 0.11) * 0.2, 900); add(b, s * env(len(s), 0.002, 0.05), k * 0.12)
    return b
def sfx_junction():
    n = len(T(0.1)); click = bp(noise(0.1, 3), 1400, 3600) * env(n, 0.0004, 0.012); thump = sweep(210, 95, 0.1) * env(n, 0.001, 0.03) * 0.9; ping = sine(640, 0.1) * env(n, 0.0005, 0.02) * 0.45
    return click * 0.8 + thump + ping
def sfx_reset():
    n = len(T(0.3)); w = bp(noise(0.3, 4), 300, 1800) * env(n, 0.01, 0.1) * 0.8; s = sweep(900, 260, 0.3) * env(n, 0.003, 0.09) * 0.55; return w + s
def sfx_hint():
    b = np.zeros(len(T(0.55)))
    for k, f in enumerate((1568, 1976, 2349)): add(b, bell(f, 0.3, 0.1, 2.0, 0.2), k * 0.085)
    add(b, hp(noise(0.3, 5), 5000) * env(len(T(0.3)), 0.01, 0.08) * 0.12, 0.0); return b
def sfx_go():
    n = len(T(0.38)); spin = lp(saw(np.linspace(110, 340, 200), 0.3), 1500) * env(len(T(0.3)), 0.01, 0.2) * 0.8
    b = np.zeros(n); add(b, spin, 0.0); add(b, bell(1320, 0.1, 0.05) * 0.8, 0.28); return b
def sfx_coin():
    b = np.zeros(len(T(0.2))); add(b, bell(1318, 0.16, 0.05, 2.0, 0.3), 0.0); add(b, bell(1760, 0.18, 0.07, 2.0, 0.3), 0.055); return b
def sfx_deliver():
    b = np.zeros(len(T(0.45)))
    for k, f in enumerate((1047, 1319, 1568)): add(b, bell(f, 0.3, 0.09, 3.0, 0.25), k * 0.07)
    add(b, hp(noise(0.25, 6), 6000) * env(len(T(0.25)), 0.005, 0.06) * 0.04, 0.1); return b
def sfx_wrong():
    n = len(T(0.55)); low = sweep(210, 85, 0.55) * env(n, 0.002, 0.18); buzz = lp(np.sign(sine(140, 0.55)) + np.sign(sine(147, 0.55)), 700) * env(n, 0.002, 0.16) * 0.25
    thud = lp(noise(0.55, 7), 300) * env(n, 0.001, 0.03) * 1.1; return low + buzz + thud
def sfx_win_burst():
    n = len(T(0.6)); pop = lp(noise(0.6, 8), 1800) * env(n, 0.0005, 0.03) * 1.2; sh = sweep(500, 2400, 0.6) * env(n, 0.05, 0.18) * 0.45
    spark = hp(noise(0.6, 9), 5500) * env(n, 0.01, 0.12) * 0.1; return pop + sh + spark
def _brass(f, d, dec):
    s = lp(saw(f, d), 3200) * 0.6 + sine(f, d) * 0.5; return s * env(len(s), 0.012, dec)
def sfx_win_jingle():
    b = np.zeros(len(T(1.8)))
    for k, m in enumerate((72, 76, 79, 84)): add(b, _brass(hz(m), 0.34, 0.14), k * 0.15)
    for m in (72, 76, 79, 84): add(b, _brass(hz(m), 1.2, 0.5) * 0.7, 0.62)
    add(b, bell(2093, 0.9, 0.35, 2.0, 0.1) * 0.28, 0.66); add(b, hp(noise(0.8, 10), 5000) * env(len(T(0.8)), 0.01, 0.2) * 0.04, 0.62); return b
def sfx_star():
    b = np.zeros(len(T(0.42))); add(b, bell(1319, 0.38, 0.14, 2.0, 0.35), 0.0); add(b, bell(2637, 0.3, 0.08, 1.5, 0.0) * 0.3, 0.0); add(b, hp(noise(0.2, 11), 6500) * env(len(T(0.2)), 0.002, 0.04) * 0.06, 0.0); return b
def sfx_reward():
    b = np.zeros(len(T(0.8))); r = rng(12)
    for k in range(7): add(b, bell(r.choice([1760, 2093, 2349, 2637]), 0.2, 0.07, 2.0, 0.3), k * 0.065, 0.9 - k * 0.06)
    add(b, bell(1175, 0.35, 0.14, 2.0, 0.3), 0.46); return b
def sfx_lose():
    b = np.zeros(len(T(1.15)))
    for k, m in enumerate((69, 65, 62)):
        f = hz(m); vib = f * (1 + 0.012 * np.sin(2 * np.pi * 5.5 * T(0.34))); s = lp(saw(vib, 0.34), 1600) * 0.7 + sine(vib, 0.34) * 0.4; add(b, s * env(len(s), 0.015, 0.16), k * 0.28)
    add(b, sweep(120, 55, 0.4) * env(len(T(0.4)), 0.002, 0.14) * 0.9, 0.82); return b
def sfx_level_start():
    n = len(T(0.34)); w = bp(noise(0.34, 13), 300, 2400) * np.sin(np.linspace(0, np.pi, n)) ** 1.5 * 0.8; w *= np.linspace(0.4, 1, n)
    b = w.copy(); add(b, bell(523, 0.14, 0.05, 2.0, 0.2) * 0.7, 0.2); return b
def loop_belt():
    n = SR; t = np.arange(n) / SR                                    # exactly 1.000 s, every component repeats a whole number of times => seamless
    x = 0.55 * np.sin(2 * np.pi * 62 * t) + 0.22 * np.sin(2 * np.pi * 124 * t + 0.6) + 0.1 * np.sin(2 * np.pi * 186 * t)
    spec = np.fft.rfft(rng(14).standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR); spec *= (f > 60) * (f < 380) * 1.0; r = np.fft.irfft(spec, n); r /= np.max(np.abs(r))
    x += 0.35 * r * (0.65 + 0.35 * np.sin(2 * np.pi * 6 * t))
    for k in range(4): j = int(k * 0.25 * SR); c = np.zeros(n); seg = hp(noise(0.02, 20 + k), 1500) * env(len(T(0.02)), 0.0003, 0.004); c[j:j + len(seg)] = seg; x += 0.25 * c
    return x

SFX = {"tap": (sfx_tap, -7), "confirm": (sfx_confirm, -6), "back": (sfx_back, -7), "page": (sfx_page, -8), "denied": (sfx_denied, -6), "junction": (sfx_junction, -5),
       "reset": (sfx_reset, -7), "hint": (sfx_hint, -7), "go": (sfx_go, -5), "coin": (sfx_coin, -6), "deliver": (sfx_deliver, -5), "wrong": (sfx_wrong, -4),
       "win_burst": (sfx_win_burst, -5), "win_jingle": (sfx_win_jingle, -4), "star": (sfx_star, -5), "reward": (sfx_reward, -6), "lose": (sfx_lose, -5), "level_start": (sfx_level_start, -8)}

# ---------------- music (loops are rendered circularly, so the end flows into the start with no gap) ----------------
def pluck(f, d, br=0.5):
    s = lp(saw(f, d), 600 + 3000 * br) * 0.6 + sine(f, d) * 0.5; return s * env(len(s), 0.004, d * 0.35)
def pad(f, d):
    t = T(d); s = sum(saw(f * 2 ** (c / 1200), d) for c in (-7, 0, 7)) / 3; s = lp(s, 1100); n = len(t)
    e = np.minimum(1, t / 0.6) * np.minimum(1, (d - t) / 0.7).clip(0, 1); return s * e
def kick(): n = len(T(0.22)); return sweep(135, 48, 0.22) * env(n, 0.001, 0.07) * 1.2
def snare(): n = len(T(0.2)); return (bp(noise(0.2, 30), 1500, 6000) * env(n, 0.001, 0.05) + 0.5 * sine(190, 0.2) * env(n, 0.001, 0.04))
def hat(op=False): n = len(T(0.12 if op else 0.05)); return hp(noise(0.12 if op else 0.05, 31), 7000) * env(n, 0.0005, 0.03 if op else 0.01)
def clank():
    t = T(0.35); s = sum(np.sin(2 * np.pi * f * t) * a for f, a in ((523, 1), (1217, .6), (1795, .45), (2531, .3), (3402, .2))); return s * np.exp(-t / 0.07) * 0.35
PRE = int(1.0 * SR)
def addm(buf, x, at, gain=1.0): return add(buf, x, at + 1.0, gain)      # music events are placed after a 1 s pre-roll
def render(bpm, bars, fn):
    beat = 60 / bpm; L = int(round(bars * 4 * beat * SR)); tail = 3 * SR; buf = np.zeros(PRE + L + tail); fn(buf, beat, 4 * beat)
    out = buf[PRE:PRE + L].copy(); out[:tail] += buf[PRE + L:PRE + L + tail]; out[L - PRE:] += buf[:PRE]; return out   # sounds that ring past the end (or start early) wrap around
def finish_music(x, peak=0.62):
    x = np.tanh(x * 1.1); x = x - np.mean(x); return x * (peak / np.max(np.abs(x)))
def menu_music():
    ch = [(48, (60, 64, 67)), (45, (57, 60, 64)), (41, (53, 57, 60)), (43, (55, 59, 62))]
    mel = [[(0, 76, 1.5), (1.5, 74, .5), (2, 72, 2)], [(0, 72, 1), (1, 76, 1), (2, 81, 2)], [(0, 77, 1.5), (1.5, 76, .5), (2, 72, 1), (3, 69, 1)], [(0, 74, 1), (1, 71, 1), (2, 67, 2)]]
    def fn(buf, beat, bar):
        for b in range(12):
            root, tri = ch[b % 4]; t0 = b * bar
            for m in tri: addm(buf, pad(hz(m), bar + 0.5), t0 - 0.05, 0.11)
            for k in (0, 2): addm(buf, pluck(hz(root - 12), beat * 2, 0.2), t0 + k * beat, 0.34)
            for i in range(8):
                nt = tri[[0, 1, 2, 1, 0, 1, 2, 1][i]] + 12
                addm(buf, bell(hz(nt), 0.5, 0.2, 2.0, 0.25), t0 + i * beat / 2, 0.075)
            for (bt, m, dd) in mel[b % 4]:
                lead = hz(m + (12 if (b // 4) == 2 else 0)); tt = T(dd * beat + 0.2); vib = lead * (1 + 0.006 * np.sin(2 * np.pi * 5 * tt)); s = (np.sin(2 * np.pi * np.cumsum(vib) / SR) + 0.25 * np.sin(4 * np.pi * np.cumsum(vib) / SR)) * env(len(tt), 0.03, dd * beat * 0.55)
                addm(buf, s, t0 + bt * beat, 0.11)
            if b % 2 == 0: addm(buf, kick() * 0.28, t0, 1.0)
    return finish_music(render(96, 12, fn))
def play_music():
    prog = [(45, (57, 60, 64)), (41, (53, 57, 60)), (48, (60, 64, 67)), (43, (55, 59, 62))]
    def fn(buf, beat, bar):
        for b in range(16):
            root, tri = prog[b % 4]; t0 = b * bar; sec = b // 4
            for m in tri: addm(buf, pad(hz(m), bar + 0.4), t0 - 0.03, 0.09)
            for i in range(8):
                addm(buf, pluck(hz(root + (12 if i % 4 == 3 else 0)), beat * 0.5, 0.35), t0 + i * beat / 2, 0.30)
            for k in range(4): addm(buf, kick(), t0 + k * beat, 0.55)
            for k in (1, 3): addm(buf, snare(), t0 + k * beat, 0.28)
            if sec >= 2:
                for i in range(8): addm(buf, hat(i % 4 == 3), t0 + i * beat / 2, 0.12 if i % 2 else 0.06)
                if b % 2 == 1: addm(buf, clank(), t0 + 3.5 * beat, 0.5)
            if sec >= 1:
                for i in range(16):
                    nt = tri[[0, 1, 2, 1][i % 4]] + (12 if (i // 4) % 2 else 24); addm(buf, pluck(hz(nt), beat * 0.4, 0.8), t0 + i * beat / 4, 0.085)
            if sec == 3:
                for j, (bt, m, dd) in enumerate([(0, 81, 1), (1, 84, .5), (1.5, 81, .5), (2, 79, 1), (3, 76, 1)]):
                    tt = T(dd * beat + 0.15); s = lp(saw(hz(m + (-3 if root == 41 else 0)), dd * beat + 0.15), 2400) * 0.5 + sine(hz(m + (-3 if root == 41 else 0)), dd * beat + 0.15) * 0.4
                    addm(buf, s * env(len(tt), 0.01, dd * beat * 0.6), t0 + bt * beat, 0.12)
    return finish_music(render(120, 16, fn))

def write(path, x):
    x = np.clip(x, -1, 1); w = wave.open(path, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes()); w.close()
if __name__ == "__main__":
    os.makedirs("audio", exist_ok=True); info = {}
    for name, (fn, pk) in SFX.items():
        x = edges(norm(lp(fn(), 9000, 1), pk), 2); write("audio/ff_sfx_%s.wav" % name, x); info["ff_sfx_" + name] = {"kind": "sfx", "seconds": round(len(x) / SR, 3)}
    x = norm(loop_belt(), -14); write("audio/ff_loop_belt.wav", x); info["ff_loop_belt"] = {"kind": "loop", "seconds": 1.0}
    for name, fn in (("menu", menu_music), ("play", play_music)):
        x = fn(); write("audio/ff_music_%s.wav" % name, x); info["ff_music_" + name] = {"kind": "music", "seconds": round(len(x) / SR, 3)}
    json.dump(info, open("audio/manifest.json", "w"), indent=1); print(len(info), "files,", round(sum(os.path.getsize("audio/" + f) for f in os.listdir("audio") if f.endswith(".wav")) / 1048576, 2), "MB")
