"""Sound for MILE NINE (60 s): synthesised with numpy/scipy (license-free, $0) and mixed under the narration.

  node <skill>/scripts/es.mjs sound <project>      ->  data/mix.wav (48 kHz stereo; loudness is set at assembly)

Cues come from the narration timings (data/narration.sentences.json, data/words.json) and data/shots.json:
engine + gravel as he drives in, stop + engine off | night wind, crickets, an owl, the campfire |
everything drops out at "the forest went quiet" | branch snap | flashlight clicks on / off | a low hit on
"Two eyes" | heartbeat | sub drop on "stayed lit" | the thing breathing, close | grey dawn: thin wind only |
reverse swell into the final hit on the cut to black | the title in silence.
Soft sounds only: everything is rolled off above ~6 kHz (no ticks or hiss on phone speakers).
"""
import json, os, sys, wave
import numpy as np
from scipy import signal

P = os.path.dirname(os.path.abspath(__file__))
SR = 48000
DUR = float(json.load(open(os.path.join(P, "script.json"), encoding="utf-8")).get("length", 60.0))   # the story length (s)
n = int(SR * DUR)
rng = np.random.default_rng(23)
t = np.arange(n) / SR
SEN = json.load(open(os.path.join(P, "data", "narration.sentences.json"), encoding="utf-8"))["sentences"]
WORDS = json.load(open(os.path.join(P, "data", "words.json"), encoding="utf-8"))
SH = json.load(open(os.path.join(P, "data", "shots.json"), encoding="utf-8"))
FPS = SH["fps"]
shot = lambda k: (SH["shots"][k] - 1) / FPS
END = SH["end"] / FPS                               # the cut to black
s = lambda i: SEN[i]["start"]
e = lambda i: SEN[i]["end"]


def w(i, word):
    for x in WORDS:
        if s(i) - 0.4 <= x["s"] <= e(i) + 0.2 and x["w"].strip(".,!?").lower().replace("'", "") == word:
            return x["s"]
    raise KeyError((i, word))


def env(points, length=n):
    xs, ys = zip(*points)
    return np.interp(np.arange(length) / SR, xs, ys)


def lp(x, f, order=2):
    b, a = signal.butter(order, f / (SR / 2), "low"); return signal.lfilter(b, a, x)


def hp(x, f, order=2):
    b, a = signal.butter(order, f / (SR / 2), "high"); return signal.lfilter(b, a, x)


def bp(x, lo, hi, order=2):
    b, a = signal.butter(order, [lo / (SR / 2), hi / (SR / 2)], "band"); return signal.lfilter(b, a, x)


def pink(m):
    wn = rng.standard_normal(m)
    f = np.fft.rfft(wn); k = np.arange(len(f)); k[0] = 1
    return np.fft.irfft(f / np.sqrt(k), m)


def norm(x, peak=1.0):
    return x / (np.max(np.abs(x)) + 1e-9) * peak


def ir(sec=2.8, damp=2.9):
    m = int(SR * sec)
    d = np.exp(-damp * np.arange(m) / SR)
    l, r = lp(rng.standard_normal(m) * d, 4500), lp(rng.standard_normal(m) * d, 4500)
    return l / np.sqrt((l ** 2).sum()), r / np.sqrt((r ** 2).sum())


IRL, IRR = ir()


def place(buf, x, at, gain=1.0, pan=0.0, verb=0.0):
    i = int(at * SR)
    if i >= n or i + len(x) <= 0:
        return
    if i < 0:
        x, i = x[-i:], 0
    x = x[: n - i]
    gl, gr = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[0, i:i + len(x)] += x * gain * gl
    buf[1, i:i + len(x)] += x * gain * gr
    if verb > 0:
        wl = signal.fftconvolve(x, IRL)[: n - i]; wr = signal.fftconvolve(x, IRR)[: n - i]
        buf[0, i:i + len(wl)] += wl * gain * verb * 0.5
        buf[1, i:i + len(wr)] += wr * gain * verb * 0.5


fx = np.zeros((2, n))      # sound effects + ambience
mus = np.zeros((2, n))     # score (ducked under the voice)
T_STOP = SH.get("stop_t", s(3) + 0.1)
T_CAMP, T_MID, T_QUIET = shot("A5"), shot("A6"), w(7, "quiet")
T_SNAP = w(9, "snapped") + 0.12
T_ON, T_OFF = shot("A9") + 0.15, w(13, "off") + 0.1
T_EYES = shot("A10")
T_LIT = w(14, "lit")
T_NEAR = shot("A15")
T_DAWN = shot("A16")
T_OPEN = 57.45

# ---------------------------------------------------------------- the drive in: engine + tyres on gravel
m = int(T_STOP * SR) + SR
tt = np.arange(m) / SR
rpm = 1 + 0.15 * np.sin(2 * np.pi * 0.23 * tt)
eng = np.zeros(m)
for h, a in ((1, 1.0), (2, 0.55), (3, 0.3), (4, 0.15)):
    eng += a * np.sin(2 * np.pi * 31.0 * h * np.cumsum(rpm) / SR)
eng = lp(eng * (1 + 0.3 * lp(rng.standard_normal(m), 12)), 600)
grav = bp(rng.standard_normal(m), 300, 2600) * (0.5 + 0.5 * np.abs(lp(rng.standard_normal(m), 30)) * 6)
grav = lp(grav, 3200)
speed = np.clip(1 - np.clip((tt - (T_STOP - 2.5)) / 2.5, 0, 1) ** 1.6, 0, 1)
near = np.clip(tt / T_STOP, 0, 1)
drive = norm(eng, 1) * (0.35 + 0.65 * near) * 0.5 * (0.4 + 0.6 * speed) + norm(grav, 1) * speed * (0.2 + 0.8 * near) * 0.4
drive *= np.clip(tt / 1.2, 0, 1)
place(fx, drive, 0.0, 0.42, -0.1, verb=0.15)
# idle after the stop, then the engine dies (a low settle, no click)
idle_d = 1.3
mi = int(idle_d * SR); ti = np.arange(mi) / SR
idle = lp(np.sin(2 * np.pi * 27 * ti) + 0.4 * np.sin(2 * np.pi * 54 * ti), 300) * np.clip(1 - ti / idle_d, 0, 1) ** 2
place(fx, idle, T_STOP + 0.3, 0.16, -0.1)
# door shut, muffled, as camp begins
thud = lp(rng.standard_normal(int(0.4 * SR)), 220) * np.exp(-np.arange(int(0.4 * SR)) / SR * 14)
place(fx, norm(thud, 1), T_STOP + 2.2, 0.18, -0.3, verb=0.6)

# ---------------------------------------------------------------- night: wind in the pines, crickets, an owl
bed = np.zeros((2, n))
for ch in (0, 1):
    wv = pink(n)
    gust = 0.55 + 0.45 * np.sin(2 * np.pi * (0.05 + 0.012 * ch) * t + ch * 1.7) * np.sin(2 * np.pi * 0.019 * t + 0.4)
    bed[ch] += norm(lp(bp(wv, 160, 1300) * gust, 2000), 0.2)
# crickets: soft, low-passed chirps (only before the quiet)
cr = np.zeros(n)
for k, (f0, rate, ph) in enumerate(((3900, 2.6, 0.0), (4300, 3.1, 1.3), (3600, 2.2, 2.1))):
    car = np.sin(2 * np.pi * f0 * t) * (0.5 + 0.5 * np.sin(2 * np.pi * 34 * t)) ** 4
    gate = (np.sin(2 * np.pi * rate * t + ph) > 0.55).astype(float)
    cr += lp(car * lp(gate, 60), 5200) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.07 * t + k))
cr = norm(cr, 0.05)
# everything holds its breath at "the forest went quiet"; a thin grey wind at dawn
bed *= env([(0, 0.0), (1.0, 0.75), (T_STOP, 0.8), (T_CAMP, 1.0), (T_QUIET - 0.5, 1.0), (T_QUIET + 0.9, 0.06),
            (T_DAWN - 0.05, 0.05), (T_DAWN + 0.4, 0.45), (END - 0.05, 0.5), (END, 0.0), (DUR, 0.0)])
crick_env = env([(0, 0), (T_STOP, 0), (T_CAMP - 0.5, 1.0), (T_QUIET - 0.8, 1.0), (T_QUIET + 0.2, 0.0), (DUR, 0)])
bed[0] += cr * 0.9 * crick_env; bed[1] += np.roll(cr, 900) * crick_env
fx += bed


def hoot(d=0.42, f=360):
    mm = int(SR * d); tt_ = np.arange(mm) / SR
    fr = f * (1 + 0.04 * np.sin(np.pi * tt_ / d)) * (1 - 0.06 * tt_ / d)
    x = np.sin(2 * np.pi * np.cumsum(fr) / SR) + 0.15 * np.sin(4 * np.pi * np.cumsum(fr) / SR)
    return x * np.sin(np.pi * tt_ / d) ** 1.5


for at, d in ((T_CAMP + 0.9, 0.5), (T_CAMP + 1.65, 0.28), (T_CAMP + 2.0, 0.45)):
    place(fx, hoot(d), at, 0.03, -0.7, verb=1.2)

# ---------------------------------------------------------------- campfire: soft crackle + low roar (camp to dawn)
m = int((T_DAWN - T_CAMP) * SR)
tt = np.arange(m) / SR
roar = lp(pink(m), 380) * (0.8 + 0.2 * lp(rng.standard_normal(m), 3) * 8)
pops = np.zeros(m)
for _ in range(int((T_DAWN - T_CAMP) * 7)):
    i = rng.integers(0, m - 3000); L = rng.integers(200, 1400)
    pops[i:i + L] += rng.standard_normal(L) * np.exp(-np.arange(L) / (L / 5)) * rng.uniform(0.2, 1.0)
pops = lp(bp(pops, 500, 4000), 4200)
fire = norm(roar, 1) * 0.6 + norm(pops, 1) * 0.5
fire *= np.interp(tt + T_CAMP, [T_CAMP, T_CAMP + 0.4, T_MID - 0.1, T_MID + 0.2, T_DAWN - 0.05, T_DAWN], [0, 1, 1, 0.35, 0.3, 0])
place(fx, fire, T_CAMP, 0.16, 0.3)

# ---------------------------------------------------------------- the snap, the flashlight, the eyes
def snap():
    mm = int(SR * 0.3); x = np.zeros(mm)
    for d, g in ((0.0, 1.0), (0.013, 0.6), (0.034, 0.5), (0.061, 0.3), (0.09, 0.15)):
        i = int(d * SR); L = int(SR * 0.025)
        x[i:i + L] += rng.standard_normal(L) * np.exp(-np.arange(L) / (SR * 0.004)) * g
    return lp(hp(bp(x, 700, 5000), 400), 5000)


place(fx, norm(snap(), 1), T_SNAP, 0.55, -0.35, verb=1.6)


def thock(f=180, d=0.12):
    mm = int(SR * d); tt_ = np.arange(mm) / SR
    x = np.sin(2 * np.pi * f * tt_) * np.exp(-tt_ * 45) + lp(rng.standard_normal(mm), 1800) * np.exp(-tt_ * 90) * 0.5
    return x


place(fx, norm(thock(), 1), T_ON, 0.22, 0.25, verb=0.3)
place(fx, norm(thock(160), 1), T_OFF, 0.24, 0.25, verb=0.3)
# the beam: a faint hum while it is on
hm = int((T_OFF - T_ON) * SR)
hum = lp(bp(rng.standard_normal(hm), 90, 400), 500) * np.clip(np.arange(hm) / SR / 0.3, 0, 1)
place(fx, norm(hum, 1), T_ON, 0.025, 0.2)


def boom(d=3.2, f0=62, f1=28):
    mm = int(SR * d); tt_ = np.arange(mm) / SR
    fr = f1 + (f0 - f1) * np.exp(-tt_ * 3)
    x = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-tt_ * 1.4)
    x += lp(rng.standard_normal(mm), 180) * np.exp(-tt_ * 9) * 0.8
    return x


place(fx, norm(boom(), 1), T_EYES + 0.05, 0.5, 0.0, verb=0.8)
place(fx, norm(boom(2.6, 48, 22), 1), T_LIT + 0.05, 0.42, 0.0, verb=0.9)

# heartbeat from "Animal eyes" to the reveal, speeding up
at, bpm = s(12) + 0.2, 64


def beat():
    mm = int(SR * 0.35); tt_ = np.arange(mm) / SR
    return lp(np.sin(2 * np.pi * (50 + 25 * np.exp(-tt_ * 30)) * tt_) * np.exp(-tt_ * 14), 160)


while at < T_NEAR - 0.2:
    g = min(1.0, (at - s(12)) / 3 + 0.3)
    place(fx, beat(), at, 0.5 * g); place(fx, beat(), at + 0.24, 0.34 * g)
    bpm = min(112, bpm + 3.0); at += 60 / bpm

# ---------------------------------------------------------------- close enough to hear it breathe
def breath(d=2.0, inhale=True):
    mm = int(SR * d); tt_ = np.arange(mm) / SR
    src = rng.standard_normal(mm)
    rough = 0.75 + 0.25 * np.sign(np.sin(2 * np.pi * 21 * tt_))
    x = bp(src, 90, 420) * 1.0 + bp(src, 500, 1100) * 0.35 + bp(src, 1300, 2400) * 0.08
    x += 0.35 * np.sin(2 * np.pi * (38 + 4 * np.sin(2 * np.pi * 0.6 * tt_)) * tt_) * rough
    shape = np.sin(np.pi * np.clip(tt_ / d, 0, 1)) ** (1.2 if inhale else 0.8)
    return lp(x * rough * shape, 2600)


place(fx, norm(breath(1.8, True), 1), T_NEAR + 0.15, 0.5, -0.05, verb=0.35)
place(fx, norm(breath(2.4, False), 1), T_NEAR + 2.05, 0.6, -0.05, verb=0.35)
place(fx, norm(breath(1.5, True), 1), w(17, "breathe") + 0.4, 0.42, -0.05, verb=0.35)

# ---------------------------------------------------------------- the end: eyes open, reverse swell, hit, cut to black
mm = int(SR * 1.4); tt_ = np.arange(mm) / SR
sw = lp(hp(rng.standard_normal(mm), 900), 5000) * (tt_ / tt_[-1]) ** 3
place(fx, norm(sw, 1), END - 1.4, 0.2, 0.0)
place(fx, norm(breath(1.2, True), 1), T_OPEN - 0.3, 0.28, -0.3, verb=0.6)
hit = boom(1.6, 90, 30) + 0.5 * lp(rng.standard_normal(int(SR * 1.6)), 2400) * np.exp(-np.arange(int(SR * 1.6)) / SR * 6)
place(fx, norm(hit, 1), END - 0.02, 1.0, 0.0, verb=1.3)

# ---------------------------------------------------------------- score: low D minor drone + high cluster, an intensity arc
dr = np.zeros(n)
for f, a in ((36.71, 1.0), (73.42, 0.6), (87.31, 0.35), (110.0, 0.25), (146.83, 0.12), (155.56, 0.07)):
    det = 1 + 0.002 * np.sin(2 * np.pi * 0.07 * t + f)
    dr += a * (np.sin(2 * np.pi * f * det * t) + 0.3 * signal.sawtooth(2 * np.pi * f * 1.003 * t))
dr = norm(lp(dr, 420), 1)
arc = env([(0, 0), (4, 0.08), (T_CAMP, 0.1), (T_QUIET, 0.13), (T_SNAP, 0.17), (T_EYES, 0.24), (T_LIT, 0.3),
           (T_NEAR, 0.36), (T_DAWN - 0.4, 0.34), (T_DAWN, 0.12), (END - 1.5, 0.22), (END - 0.02, 0.36), (END, 0), (DUR, 0)])
mus[0] += dr * arc; mus[1] += dr * arc * 0.97
rs = np.zeros(n)
for f in (587.3, 622.3, 880.0, 932.3):
    fr = f * (1 + 0.012 * np.clip((t - T_SNAP) / 20, 0, 1))
    rs += signal.sawtooth(2 * np.pi * np.cumsum(fr * (1 + 0.004 * np.sin(2 * np.pi * 5.1 * t + f))) / SR, 0.5)
rs = lp(bp(rs, 400, 3200), 4000) * env([(0, 0), (T_SNAP, 0), (T_EYES, 0.02), (T_LIT, 0.035), (T_NEAR, 0.06), (T_DAWN - 0.3, 0.07),
                                     (T_DAWN, 0.0), (END - 2.0, 0.0), (END - 0.05, 0.08), (END, 0), (DUR, 0)])
mus[0] += rs * 0.8; mus[1] += rs

# ---------------------------------------------------------------- voice + ducking
with wave.open(os.path.join(P, "data", "narration.wav")) as wf:
    vsr, vch = wf.getframerate(), wf.getnchannels()
    v = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(float) / 32768
v = v.reshape(-1, vch).T if vch > 1 else np.vstack([v, v])
if vsr != SR:
    v = np.vstack([signal.resample_poly(c, SR, vsr) for c in v])
voice = np.zeros((2, n)); voice[:, :min(n, v.shape[1])] = v[:, :n]
voice = norm(voice, 0.9)
lvl = lp(np.abs(voice[0]), 6)
duck = 1 - 0.45 * np.clip(lvl / (np.percentile(lvl[lvl > 1e-4], 70) + 1e-9), 0, 1)
duck = lp(duck, 4)
out = voice * 1.0 + (mus * duck) * 1.0 + fx * (0.55 + 0.45 * duck)
out = lp(out, 7500)
out = np.tanh(out * 1.05) / np.tanh(1.05)
out *= env([(0, 0), (0.2, 1), (DUR - 0.2, 1), (DUR, 0)])
out = norm(out, 0.89)
pcm = (out.T * 32767).astype(np.int16)
with wave.open(os.path.join(P, "data", "mix.wav"), "wb") as wf:
    wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(SR); wf.writeframes(pcm.tobytes())
# stems for checking
np.save(os.path.join(P, "data", "rms_check.npy"), np.array([20 * np.log10(np.sqrt((out[:, i * SR:(i + 1) * SR] ** 2).mean()) + 1e-9) for i in range(int(DUR))]))
print("wrote data/mix.wav", DUR, "s")
