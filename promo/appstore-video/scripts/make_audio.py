# FABRİKATÖR önizleme sesi: özgün müzik (numpy sentezi) + olay zamanlarına yerleşen efektler. Harici örnek, kütüphane veya ücretli servis yok.
# Kullanım: python3 make_audio.py out/events.json out/audio.wav     (12 sn, 48 kHz stereo; ses vuruşları events.json'daki anlara tam oturur)
import sys, json, numpy as np
from scipy.signal import butter, sosfilt
SR = 48000; L = 12.0; N = int(L * SR); BPM = 125; BEAT = 60 / BPM
EV = {e['name']: e['t'] for e in json.load(open(sys.argv[1]))}
rng = np.random.default_rng(7)
def lp(x, f): return sosfilt(butter(2, f / (SR / 2), 'low', output='sos'), x)
def hp(x, f): return sosfilt(butter(2, f / (SR / 2), 'high', output='sos'), x)
def bp(x, lo, hi): return sosfilt(butter(2, [lo / (SR / 2), hi / (SR / 2)], 'band', output='sos'), x)
def tt(n): return np.arange(n) / SR
def env(n, a, d): t = tt(n); return np.minimum(t / max(a, 1e-4), 1) * np.exp(-t / d)
def sweep(f0, f1, n): return np.sin(2 * np.pi * np.cumsum(np.geomspace(f0, f1, n)) / SR)
mixM = np.zeros((N + SR, 2)); mixS = np.zeros((N + SR, 2))
def put(m, x, t, peak=None, pan=0.0, db=0.0):   # peak: örnek içinde zirvenin saniyesi; zirve t anına oturur
    x = x * 10 ** (db / 20); st = int(round((t - (peak or 0)) * SR)); a, b = max(st, 0), min(st + len(x), len(m))
    if b <= a: return
    g = np.array([np.sqrt((1 - pan) / 2), np.sqrt((1 + pan) / 2)]) * 1.41; m[a:b] += x[a - st:b - st, None] * g
# ---- müzik: A minör, 125 BPM -------------------------------------------------------------------------------------------------------
def kick():
    n = int(0.32 * SR); return (sweep(150, 46, n) * env(n, 0.001, 0.09) * 1.0 + 0.4 * lp(rng.standard_normal(n), 900) * env(n, 0.0005, 0.006))
def clap():
    n = int(0.22 * SR); x = bp(rng.standard_normal(n), 1200, 7000); e = sum(env(n, 0.0008, 0.05) * (np.arange(n) > int(d * SR)) for d in (0, 0.012, 0.024)) ; return x * np.clip(e, 0, 1.2) * 0.8
def hat(o=False):
    n = int((0.16 if o else 0.05) * SR); return hp(rng.standard_normal(n), 7000) * env(n, 0.0005, 0.09 if o else 0.012) * 0.45
def pluck(f, d=0.16):
    n = int(0.3 * SR); t = tt(n); x = (np.sign(np.sin(2 * np.pi * f * t)) * 0.4 + np.sin(2 * np.pi * f * 2 * t) * 0.3); return lp(x, 3200) * env(n, 0.002, d)
def bass(f, d=0.2):
    n = int(0.42 * SR); t = tt(n); x = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2 * t); return lp(x, 400) * env(n, 0.004, d)
A = 55.0; sc = [0, 3, 5, 7, 10, 12]; midi = lambda s: A * 2 ** (s / 12)
bars = int(L / (BEAT * 4)) + 1; sidech = np.ones(N + SR)
for b in range(bars * 4):
    t0 = b * BEAT
    if t0 >= L: break
    on = t0 >= 1.44 - 1e-6; lift = t0 >= 8.0 - 1e-6
    put(mixM, kick(), t0, db=-3 if t0 >= 0.0 else -3)
    s0 = int(t0 * SR); k = int(0.22 * SR); sidech[s0:s0 + k] *= np.linspace(0.35, 1, k)[:min(k, len(sidech) - s0)] if s0 + k <= len(sidech) else 1
    if b % 2 == 1 and t0 >= 0.9: put(mixM, clap(), t0, db=-9)
    for h in range(2):
        th = t0 + h * BEAT / 2; put(mixM, hat(h == 1), th, db=-14 + (3 if on else -4))
    if on:
        root = [0, 0, 5, 3][(b // 4) % 4] if True else 0
        for q4 in range(2): put(mixM, bass(midi(root) * (2 if q4 else 1)), t0 + BEAT / 2 + q4 * BEAT / 4 * 0, db=-7)
        for s16 in range(4):
            n_ = sc[(b * 3 + s16 * 2 + (1 if lift else 0)) % len(sc)]; put(mixM, pluck(midi(n_ + 24)), t0 + s16 * BEAT / 4, db=-17 if not lift else -14, pan=0.35 * (-1) ** s16)
mixM *= sidech[:len(mixM), None] * 0.0 + 1.0
pad = np.zeros(N + SR); t = tt(N + SR)
for f in (midi(24), midi(27), midi(31)): pad += np.sin(2 * np.pi * f * t) * 0.5 + 0.2 * np.sin(2 * np.pi * f * 2.003 * t)
padenv = np.clip((t - 1.2) / 2.0, 0, 1) * 0.5 + np.clip((t - 7.2) / 0.8, 0, 1) * 0.5
mixM[:, 0] += lp(pad, 1800) * padenv * 0.05; mixM[:, 1] += lp(pad, 1800) * padenv * 0.05
# riser: 6.9 -> 8.0 (sahne 6 logo vuruşuna biter)
rn = int(1.1 * SR); u = np.linspace(0, 1, rn); ris = (bp(rng.standard_normal(rn), 600, 9000) * 0.5 + sweep(180, 1400, rn) * 0.45) * u ** 2.4
put(mixM, ris, 8.0, peak=1.1, db=-13)
# ---- efektler: olay zamanlarına oturur ------------------------------------------------------------------------------------------------
def whoosh(d, lo, hi, seed):
    n = int(d * SR); x = np.random.default_rng(seed).standard_normal(n); out = np.zeros(n); seg = 512
    for i in range(0, n - seg * 2, seg):
        f = lo * (hi / lo) ** (i / n); out[i:i + seg * 2] += bp(x[i:i + seg * 2], f * 0.6, min(f * 1.5, 20000)) * np.hanning(seg * 2)
    return out * np.sin(np.pi * np.arange(n) / n) ** 1.5
def hit(f=70, d=0.28):
    n = int(0.7 * SR); return sweep(f * 2.4, f, n) * env(n, 0.001, d) + 0.35 * lp(rng.standard_normal(n), 1200) * env(n, 0.0005, 0.012)
def click(f, d=0.07):
    n = int(0.25 * SR); t_ = tt(n); return (np.sin(2 * np.pi * f * t_) + 0.4 * np.sin(2 * np.pi * f * 2.76 * t_)) * env(n, 0.0008, d) + 0.25 * hp(rng.standard_normal(n), 4000) * env(n, 0.0003, 0.004)
def ping(f, d=0.5):
    n = int(1.4 * SR); t_ = tt(n); return (np.sin(2 * np.pi * f * t_) + 0.3 * np.sin(2 * np.pi * f * 2.0 * t_)) * env(n, 0.002, d)
for i in range(1, 6):   # her geçiş: hareket için whoosh (zirvesi tam dolmadan hemen önce), tam dolunca yumuşak vuruş
    g, fu = EV[f'tr{i}.grow'], EV[f'tr{i}.full']; put(mixS, whoosh(0.62, 260, 4200, i), fu - 0.06, peak=0.62 * 0.62, db=-15, pan=0.2 * (-1) ** i); put(mixS, hit(70 + 4 * i), fu, db=-9 if i < 5 else -4)
put(mixS, np.flip(whoosh(0.36, 300, 3000, 9)), EV['logo.pop'], peak=0.36 * 0.9, db=-17); put(mixS, hit(62, 0.3), EV['logo.pop'], db=-9); put(mixS, ping(1320, 0.45), EV['logo.pop'] + 0.01, db=-24)
put(mixS, click(1100), EV['s2.explode'], db=-14, pan=-0.3); put(mixS, click(1480), EV['s2.explode'] + 0.06, db=-16, pan=0.3); put(mixS, whoosh(0.4, 400, 3500, 21), EV['s2.explode'] + 0.14, peak=0.18, db=-24)
put(mixS, click(1250), EV['s3.chips'], db=-14, pan=0.3); put(mixS, click(1000), EV['s3.chips'] + 0.07, db=-15, pan=-0.2); put(mixS, whoosh(0.4, 400, 3500, 22), EV['s3.chips'] + 0.1, peak=0.18, db=-24)
for j in range(4): put(mixS, click(660 * 2 ** (j * 2 / 12)), EV[f'tile{j}'], db=-13 - j * 0.5, pan=[-0.4, 0.4, -0.4, 0.4][j])
for j in range(7): put(mixS, click(700 * 2 ** (j * 2 / 12), 0.08), EV[f'day{j}'], db=-14, pan=(j - 3) / 8); put(mixS, ping(1400 * 2 ** (j * 2 / 12), 0.2), EV[f'day{j}'], db=-31)
put(mixS, hit(52, 0.5), 8.0, db=-1); put(mixS, ping(880, 1.2), 8.0 + 0.02, db=-18); put(mixS, ping(1760, 0.9), 8.0 + 0.02, db=-24)
put(mixS, whoosh(0.7, 200, 2500, 31), EV['move7'] + 0.15, peak=0.35, db=-20)
put(mixS, click(1500, 0.1), EV['btn'] + 0.05, db=-11); put(mixS, ping(1568, 0.5), EV['btn'] + 0.05, db=-21)
# ---- seslendirme (ElevenLabs, Miraç): satır başına bir kayıt, ekran yazısının çıktığı ana oturur; müzik ve efektler altında hafifçe kısılır -------------------
import subprocess, os
VO = [('1_fabrikani', 0.55), ('2_urunu', 1.68), ('3_parti', 3.42), ('4_sirketini', 4.98), ('5_hedefleri', 6.68), ('6_fabrikator', 8.28), ('7_appstore', 10.50)]
TEMPO = 1.28; vo = np.zeros((N + SR, 2)); mask = np.zeros(N + SR); vopath = os.path.join(os.path.dirname(os.path.abspath(sys.argv[0])), '..', 'assets', 'vo')
for name, t0 in VO:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(vopath, name + '.mp3'), '-af', f'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,highpass=f=90,atempo={TEMPO},loudnorm=I=-17:TP=-2:LRA=7', '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64); st = int(t0 * SR); n = min(len(x), len(vo) - st); vo[st:st + n] += x[:n]; mask[st:st + n] = 1; print(f'VO {name}: {t0:.2f} -> {t0 + len(x) / SR:.2f} sn')
k = np.hanning(int(0.25 * SR)); k /= k.sum(); duck = 1 - 0.45 * np.clip(np.convolve(mask, k, 'same'), 0, 1)
mixM *= duck[:len(mixM), None]; mixS *= (1 - 0.3 * np.clip(np.convolve(mask, k, 'same'), 0, 1))[:len(mixS), None]
# ---- toplam: müzik + efekt, son 0.5 sn ve ilk 0.01 sn yumuşak, tepe -1 dBFS ---------------------------------------------------------------
mix = (mixM * 10 ** (-2.0 / 20) + mixS + vo * 1.0)[:N]; fo = int(0.7 * SR); mix[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.5; mix[:int(0.01 * SR)] *= np.linspace(0, 1, int(0.01 * SR))[:, None]
pk = np.abs(mix).max(); mix *= 10 ** (-1.0 / 20) / pk
import wave; w = wave.open(sys.argv[2], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes()); w.close()
print('ses yazıldı', sys.argv[2], f'tepe {20 * np.log10(np.abs(mix).max()):.1f} dBFS, {N / SR:.1f} sn')
