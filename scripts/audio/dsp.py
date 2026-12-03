"""FABRİKATÖR ses sentezi: küçük DSP araç takımı (numpy + scipy).

Bu depodaki bütün müzik ve efektler bu araçlarla sıfırdan sentezlenir. Harici kayıt,
sample, ses kütüphanesi veya ücretli servis kullanılmaz.

Döngü kuralı: döngü tamponuna yazılan her ses `add(..., wrap=True)` ile sona taşarsa başa
sarılır; reverb dairesel (FFT) evrişimle uygulanır; bus işlemleri iki kopya üzerinden
kararlı duruma getirilir. Böylece dosyanın sonu başına örnek düzeyinde süreklidir.
"""
from __future__ import annotations

import numpy as np
from scipy import signal

SR = 44100
TAU = 2 * np.pi


# ---------------------------------------------------------------- yardımcılar
def secs(n: float) -> int:
    return int(round(n * SR))


AAC_FRAME = 1024


def loop_len(seconds: float) -> float:
    """Döngü süresi AAC çerçevesinin (1024 örnek) tam katına yuvarlanır: kodlayıcı sona
    dolgu sessizliği eklemez, döngü dikişinde boşluk oluşmaz."""
    return max(1, round(seconds * SR / AAC_FRAME)) * AAC_FRAME / SR


def t_axis(n: int) -> np.ndarray:
    return np.arange(n) / SR


def midi_hz(m: float) -> float:
    return 440.0 * 2 ** ((m - 69) / 12)


def db(x: float) -> float:
    return 10 ** (x / 20)


def rng(seed: int) -> np.random.Generator:
    return np.random.default_rng(seed)


def add(buf: np.ndarray, sig: np.ndarray, start: int, gain: float = 1.0, wrap: bool = False):
    """`sig` (mono veya stereo) tampona eklenir; `wrap` ile taşan kısım başa sarılır."""
    n = buf.shape[0]
    if sig.ndim == 1 and buf.ndim == 2:
        sig = np.stack([sig, sig], axis=1)
    m = sig.shape[0]
    if wrap:
        idx = (start + np.arange(m)) % n
        np.add.at(buf, idx, sig * gain)
    else:
        if start >= n:
            return
        end = min(n, start + m)
        if start < 0:
            sig = sig[-start:]
            start = 0
            end = min(n, sig.shape[0])
        buf[start:end] += sig[: end - start] * gain


def pan(sig: np.ndarray, p: float) -> np.ndarray:
    """Eşit güçlü pan: p=-1 sol, 0 orta, 1 sağ."""
    a = (p + 1) * np.pi / 4
    return np.stack([sig * np.cos(a), sig * np.sin(a)], axis=1)


# ---------------------------------------------------------------- zarflar
def adsr(n: int, a: float, d: float, s: float, r: float) -> np.ndarray:
    """Süre `n` örnek; release dahil. Eğriler üsteldir (doğal sönüm)."""
    A, D, R = secs(a), secs(d), secs(r)
    hold = max(0, n - A - D - R)
    parts = [
        np.linspace(0, 1, max(1, A), endpoint=False) ** 1.6,
        s + (1 - s) * np.exp(-5 * np.linspace(0, 1, max(1, D))),
        np.full(hold, s),
    ]
    env = np.concatenate(parts)
    rel = env[-1] * np.exp(-6 * np.linspace(0, 1, max(1, R)))
    env = np.concatenate([env, rel])
    if env.shape[0] < n:
        env = np.concatenate([env, np.zeros(n - env.shape[0])])
    return env[:n]


def perc(n: int, attack: float, decay: float, curve: float = 1.0) -> np.ndarray:
    """Vurmalı zarf: kısa atak + üstel sönüm (decay: -60 dB süresi)."""
    t = t_axis(n)
    A = max(1, secs(attack))
    env = np.exp(-6.9 * t / max(1e-4, decay)) ** curve
    env[:A] *= np.linspace(0, 1, A) ** 0.7
    return env


def fade_edges(x: np.ndarray, fin: float = 0.002, fout: float = 0.02) -> np.ndarray:
    y = x.copy()
    a, b = secs(fin), secs(fout)
    if a:
        y[:a] *= np.linspace(0, 1, a)[:, None] if y.ndim == 2 else np.linspace(0, 1, a)
    if b:
        y[-b:] *= np.linspace(1, 0, b)[:, None] if y.ndim == 2 else np.linspace(1, 0, b)
    return y


# ---------------------------------------------------------------- osilatörler
def _polyblep(t: np.ndarray, dt: np.ndarray) -> np.ndarray:
    out = np.zeros_like(t)
    m = t < dt
    x = t[m] / dt[m]
    out[m] = x + x - x * x - 1
    m2 = t > 1 - dt
    x = (t[m2] - 1) / dt[m2]
    out[m2] = x * x + x + x + 1
    return out


def phase_of(freq, n: int, phase0: float = 0.0) -> np.ndarray:
    f = np.broadcast_to(np.asarray(freq, dtype=float), (n,))
    return (phase0 + np.cumsum(f) / SR) % 1.0


def saw(freq, n: int, phase0: float = 0.0) -> np.ndarray:
    """Bant sınırlı testere (PolyBLEP)."""
    f = np.broadcast_to(np.asarray(freq, dtype=float), (n,))
    t = phase_of(f, n, phase0)
    dt = np.clip(f / SR, 1e-6, 0.5)
    return 2 * t - 1 - _polyblep(t, dt)


def square(freq, n: int, phase0: float = 0.0, width: float = 0.5) -> np.ndarray:
    f = np.broadcast_to(np.asarray(freq, dtype=float), (n,))
    t = phase_of(f, n, phase0)
    dt = np.clip(f / SR, 1e-6, 0.5)
    y = np.where(t < width, 1.0, -1.0)
    y += _polyblep(t, dt)
    y -= _polyblep((t + 1 - width) % 1.0, dt)
    return y


def sine(freq, n: int, phase0: float = 0.0) -> np.ndarray:
    return np.sin(TAU * phase_of(freq, n, phase0))


def tri(freq, n: int, phase0: float = 0.0) -> np.ndarray:
    t = phase_of(freq, n, phase0)
    return 4 * np.abs(t - 0.5) - 1


def noise(n: int, seed: int) -> np.ndarray:
    return rng(seed).uniform(-1, 1, n)


def pink(n: int, seed: int) -> np.ndarray:
    """Pembe gürültü (Voss benzeri, FFT ile 1/f şekillendirme)."""
    w = rng(seed).standard_normal(n)
    spec = np.fft.rfft(w)
    f = np.arange(spec.shape[0])
    f[0] = 1
    spec /= np.sqrt(f)
    y = np.fft.irfft(spec, n)
    return y / (np.max(np.abs(y)) + 1e-9)


def brown(n: int, seed: int) -> np.ndarray:
    y = np.cumsum(rng(seed).standard_normal(n))
    y = signal.sosfilt(signal.butter(1, 20, "hp", fs=SR, output="sos"), y)
    return y / (np.max(np.abs(y)) + 1e-9)


def metal_bar(f0: float, n: int, decay: float, seed: int = 0, bright: float = 1.0) -> np.ndarray:
    """Serbest çubuk titreşim kipleri (uyumsuz kısmi sesler): çelik, örs, zincir tınısı."""
    ratios = [1.0, 2.756, 5.404, 8.933, 13.345]
    r = rng(seed)
    out = np.zeros(n)
    t = t_axis(n)
    for i, k in enumerate(ratios):
        f = f0 * k * (1 + r.uniform(-0.004, 0.004))
        if f > SR * 0.45:
            break
        amp = (bright ** i) / (1 + i * 0.9)
        out += amp * np.sin(TAU * f * t + r.uniform(0, TAU)) * np.exp(-6.9 * t / (decay / (1 + 0.55 * i)))
    return out


def bell(f0: float, n: int, decay: float, seed: int = 0) -> np.ndarray:
    """Yumuşak metalik çan: armonik + hafif uyumsuz kısmi sesler (altın parıltı)."""
    parts = [(1.0, 1.0), (2.0, 0.45), (2.99, 0.22), (4.18, 0.12), (5.43, 0.07), (6.8, 0.04)]
    r = rng(seed)
    t = t_axis(n)
    out = np.zeros(n)
    for i, (k, a) in enumerate(parts):
        f = f0 * k
        if f > SR * 0.45:
            break
        out += a * np.sin(TAU * f * t + r.uniform(0, TAU)) * np.exp(-6.9 * t / (decay / (1 + 0.4 * i)))
    return out


def fm(fc: float, ratio: float, index, n: int) -> np.ndarray:
    t = t_axis(n)
    mod = np.sin(TAU * fc * ratio * t)
    return np.sin(TAU * fc * t + np.asarray(index) * mod)


# ---------------------------------------------------------------- filtreler
def lp(x: np.ndarray, fc: float, order: int = 2) -> np.ndarray:
    fc = min(fc, SR * 0.45)
    return signal.sosfilt(signal.butter(order, fc, "lp", fs=SR, output="sos"), x, axis=0)


def hp(x: np.ndarray, fc: float, order: int = 2) -> np.ndarray:
    return signal.sosfilt(signal.butter(order, fc, "hp", fs=SR, output="sos"), x, axis=0)


def bp(x: np.ndarray, lo: float, hi: float, order: int = 2) -> np.ndarray:
    hi = min(hi, SR * 0.45)
    return signal.sosfilt(signal.butter(order, [lo, hi], "bp", fs=SR, output="sos"), x, axis=0)


def peak_eq(x: np.ndarray, f: float, q: float, gain_db: float) -> np.ndarray:
    A = 10 ** (gain_db / 40)
    w = TAU * f / SR
    al = np.sin(w) / (2 * q)
    b = [1 + al * A, -2 * np.cos(w), 1 - al * A]
    a = [1 + al / A, -2 * np.cos(w), 1 - al / A]
    return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0)


def sweep_lp_fast(x: np.ndarray, fc_curve: np.ndarray, block: int = 256) -> np.ndarray:
    """Hızlı değişken alçak geçiren: blok başına 2. derece Butterworth, durum aktarılır."""
    n = x.shape[0]
    y = np.zeros_like(x)
    zi = None
    for s in range(0, n, block):
        e = min(n, s + block)
        fc = float(np.clip(fc_curve[min(s, len(fc_curve) - 1)], 25, SR * 0.45))
        sos = signal.butter(2, fc, "lp", fs=SR, output="sos")
        if zi is None:
            zi = np.zeros((sos.shape[0], 2) + x.shape[1:])
        y[s:e], zi = signal.sosfilt(sos, x[s:e], axis=0, zi=zi)
    return y


# ---------------------------------------------------------------- dinamik ve doygunluk
def soft_clip(x: np.ndarray, drive: float = 1.0) -> np.ndarray:
    return np.tanh(x * drive) / np.tanh(drive)


def envelope_follow(x: np.ndarray, attack: float, release: float) -> np.ndarray:
    mono = np.abs(x).max(axis=1) if x.ndim == 2 else np.abs(x)
    # Hızlı yaklaşım: kısa pencere RMS + tek kutuplu yumuşatma (filtfilt değil; nedensel).
    win = max(1, secs(0.005))
    rms = np.sqrt(np.convolve(mono ** 2, np.ones(win) / win, mode="same"))
    a = np.exp(-1 / (SR * release))
    return signal.lfilter([1 - a], [1, -a], rms)


def compress(x: np.ndarray, threshold_db: float = -18, ratio: float = 2.5, release: float = 0.25, makeup_db: float = 0.0) -> np.ndarray:
    env = envelope_follow(x, 0.005, release)
    lvl = 20 * np.log10(env + 1e-9)
    over = np.maximum(0, lvl - threshold_db)
    gain = db(-over * (1 - 1 / ratio) + makeup_db) if np.isscalar(over) else 10 ** ((-over * (1 - 1 / ratio) + makeup_db) / 20)
    return x * (gain[:, None] if x.ndim == 2 else gain)


def loop_stable(x: np.ndarray, fn) -> np.ndarray:
    """Durumlu bir işlem döngü tamponunda kararlı duruma getirilir: iki kopya işlenir,
    ikincisi alınır. Böylece işlem dikişte süreklilik bozmaz."""
    n = x.shape[0]
    y = fn(np.concatenate([x, x], axis=0))
    return y[n:]


# ---------------------------------------------------------------- uzay (reverb / gecikme)
def reverb_ir(seconds: float, seed: int, damp: float = 6000, predelay: float = 0.012, stereo: bool = True) -> np.ndarray:
    n = secs(seconds)
    t = t_axis(n)
    chans = []
    for c in range(2 if stereo else 1):
        w = rng(seed + c * 31).standard_normal(n) * np.exp(-6.9 * t / seconds)
        # Zamanla kararan tını: geç yansımalar daha boğuk.
        early = lp(w, damp)
        late = lp(w, damp * 0.35)
        mix = np.linspace(0, 1, n) ** 0.7
        w = early * (1 - mix) + late * mix
        pd = secs(predelay)
        w = np.concatenate([np.zeros(pd), w])[:n]
        chans.append(w / np.sqrt(np.sum(w ** 2) + 1e-12))
    return np.stack(chans, axis=1) if stereo else chans[0]


def conv_circular(x: np.ndarray, ir: np.ndarray) -> np.ndarray:
    """Dairesel evrişim: döngü tamponunda kuyruk başa sarılır (dikişsiz reverb)."""
    n = x.shape[0]
    out = np.zeros((n, 2))
    xs = x if x.ndim == 2 else np.stack([x, x], axis=1)
    for c in range(2):
        h = np.zeros(n)
        k = min(n, ir.shape[0])
        h[:k] = ir[:k, c] if ir.ndim == 2 else ir[:k]
        out[:, c] = np.fft.irfft(np.fft.rfft(xs[:, c]) * np.fft.rfft(h), n)
    return out


def conv_linear(x: np.ndarray, ir: np.ndarray) -> np.ndarray:
    """Doğrusal evrişim (tek seferlik efekt: kuyruk sona eklenir)."""
    xs = x if x.ndim == 2 else x[:, None]
    irs = ir if ir.ndim == 2 else ir[:, None]
    chans = max(xs.shape[1], irs.shape[1])
    outs = []
    for c in range(chans):
        outs.append(signal.fftconvolve(xs[:, min(c, xs.shape[1] - 1)], irs[:, min(c, irs.shape[1] - 1)]))
    y = np.stack(outs, axis=1)
    return y if chans > 1 else y[:, 0]


def delay_circular(x: np.ndarray, time: float, feedback: float, mix: float, tone: float = 3500, pingpong: bool = True) -> np.ndarray:
    """Döngü tamponunda yankı (geri beslemeli; dairesel indeks ile dikişsiz)."""
    n = x.shape[0]
    d = secs(time)
    xs = x if x.ndim == 2 else np.stack([x, x], axis=1)
    wet = np.zeros_like(xs)
    tap = xs.copy()
    g = 1.0
    for i in range(1, 9):
        g *= feedback
        if g < 0.02:
            break
        tap = lp(tap, tone, 1)
        shifted = np.roll(tap, d * i, axis=0) * g
        if pingpong and i % 2 == 1:
            shifted = shifted[:, ::-1]
        wet += shifted
    return xs + wet * mix


def stereo_widen(x: np.ndarray, ms: float = 0.012, seed: int = 0) -> np.ndarray:
    """Haas genişletme (mono kaynaktan hafif stereo)."""
    d = secs(ms)
    left = x
    right = np.roll(x, d)
    return np.stack([left, right], axis=1)


# ---------------------------------------------------------------- seviye
def normalize_peak(x: np.ndarray, peak_db: float = -1.0) -> np.ndarray:
    p = np.max(np.abs(x)) + 1e-12
    return x * (db(peak_db) / p)


def rms_db(x: np.ndarray) -> float:
    return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)


def normalize_rms(x: np.ndarray, target_db: float, peak_ceiling_db: float = -1.0) -> np.ndarray:
    """Hedef RMS'e getirir; tepe tavanı aşılırsa yumuşak sınırlayıcı uygulanır."""
    y = x * db(target_db - rms_db(x))
    ceiling = db(peak_ceiling_db)
    p = np.max(np.abs(y))
    if p > ceiling:
        y = np.tanh(y / ceiling * 0.9) / np.tanh(0.9) * ceiling if p > ceiling * 1.6 else y * (ceiling / p)
        p2 = np.max(np.abs(y))
        if p2 > ceiling:
            y *= ceiling / p2
    return y
