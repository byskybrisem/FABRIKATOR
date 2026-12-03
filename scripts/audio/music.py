"""FABRİKATÖR oyun müziği: üç özgün, sözsüz endüstriyel elektronik parça.

Hepsi bu dosyadaki nota/ritim tanımlarından sentezlenir (sample yok). Parçalar dairesel
render edilir: reverb ve yankı kuyrukları başa sarılır, dosya sonu başına süreklidir.

- main     "Fabrika"  94 BPM, Re minör, 32 ölçü: derin bas, yumuşak mekanik ritim, altın parıltı.
- office   "Yönetim"  80 BPM, Fa lidya, 24 ölçü: sakin pad, saat tıkırtısı, elektrikli piyano.
- heavy    "Sanayi"  100 BPM, Do minör, 32 ölçü: nabız gibi bas, hidrolik nefes, örs vuruşları.

Uzun dinlemede yorucu olmaması için: melodi seyrek, yüksek frekanslar yumuşatılmış,
bölümler 8 ölçüde bir doku değiştirir; döngü başı (bölüm A) en sade bölümdür.
"""
from __future__ import annotations

import numpy as np

from dsp import (
    SR, add, adsr, bell, bp, compress, conv_circular, db, delay_circular, fm, hp, loop_stable,
    loop_len, lp, metal_bar, midi_hz, noise, normalize_rms, pan, peak_eq, perc, pink, reverb_ir, rng,
    saw, secs, sine, soft_clip, square, sweep_lp_fast, t_axis, tri,
)


class Track:
    def __init__(self, bpm: float, bars: int, seed: int):
        self.bpm = bpm
        self.bars = bars
        # Toplam uzunluk AAC çerçevesinin tam katı (dikişsiz döngü); tempo buna göre ince ayarlanır.
        self.n = secs(loop_len(bars * 4 * 60.0 / bpm))
        self.beat = self.n / SR / (bars * 4)
        self.dry = np.zeros((self.n, 2))
        self.verb = np.zeros((self.n, 2))
        self.echo = np.zeros((self.n, 2))
        self.duck = np.ones(self.n)
        self.r = rng(seed)

    def at(self, bar: float, beat: float = 0.0) -> int:
        return secs((bar * 4 + beat) * self.beat)

    def put(self, sig, start, gain=1.0, verb=0.0, echo=0.0, p=0.0):
        s = pan(sig, p) if sig.ndim == 1 else sig
        add(self.dry, s, start, gain, wrap=True)
        if verb:
            add(self.verb, s, start, gain * verb, wrap=True)
        if echo:
            add(self.echo, s, start, gain * echo, wrap=True)

    def sidechain(self, start: int, depth_db: float = -4.0, release: float = 0.22):
        m = secs(release + 0.02)
        t = t_axis(m)
        curve = 1 - (1 - db(depth_db)) * np.exp(-t / (release / 3.5))
        idx = (start + np.arange(m)) % self.n
        self.duck[idx] = np.minimum(self.duck[idx], curve)


# ---------------------------------------------------------------- çalgılar
def pad(notes, dur: float, seed: int, cutoff: float = 1600, attack: float = 1.4, release: float = 2.2, air: float = 0.0):
    """Üç ses kaymalı testere pad (stereo), yavaş nefes alan filtre."""
    n = secs(dur + release)
    r = rng(seed)
    left = np.zeros(n)
    right = np.zeros(n)
    t = t_axis(n)
    for i, m in enumerate(notes):
        f = midi_hz(m)
        for k, (cents, side) in enumerate([(-7, -0.7), (0.0, 0.0), (6.5, 0.7)]):
            vib = 1 + 0.0018 * np.sin(2 * np.pi * (0.13 + 0.05 * k) * t + r.uniform(0, 6))
            v = saw(f * 2 ** (cents / 1200) * vib, n, r.uniform(0, 1))
            a = (side + 1) / 2
            left += v * np.cos(a * np.pi / 2) / (1 + 0.15 * i)
            right += v * np.sin(a * np.pi / 2) / (1 + 0.15 * i)
    lfo = cutoff * (1 + 0.28 * np.sin(2 * np.pi * t / (dur * 1.1) + r.uniform(0, 6)))
    out = np.stack([sweep_lp_fast(left, lfo), sweep_lp_fast(right, lfo * 1.03)], axis=1)
    out = hp(out, 110)
    env = adsr(n, attack, 0.8, 0.85, release)
    out *= env[:, None]
    if air:
        a = hp(pink(n, seed + 5), 5000) * env * air
        out += np.stack([a, np.roll(a, 300)], axis=1)
    return out / (len(notes) * 0.9)


def sub_bass(m: float, dur: float, drive: float = 1.6, presence: float = 0.6):
    """Derin bas: alt sinüs + telefon hoparlöründe duyulması için doygun üst armonikler."""
    n = secs(dur + 0.15)
    f = midi_hz(m)
    env = adsr(n, 0.012, 0.25, 0.8, 0.14)
    body = sine(f, n) + 0.3 * sine(2 * f, n, 0.25)
    body = soft_clip(body * drive, 1.4)
    top = hp(lp(saw(f, n), 1100, 2), 140) * presence
    return (body * 0.45 + top) * env


def pulse_bass(m: float, dur: float, accent: float = 1.0):
    n = secs(dur + 0.08)
    f = midi_hz(m)
    t = t_axis(n)
    v = saw(f, n) * 0.7 + square(f * 0.5, n, 0.0, 0.45) * 0.3
    fc = 220 + 900 * accent * np.exp(-t / 0.09)
    v = sweep_lp_fast(v, fc, block=64)
    v = soft_clip(v * 1.8, 1.3) + 0.6 * sine(f, n)
    return v * adsr(n, 0.004, 0.12, 0.55, 0.06)


def kick(seed: int = 0, punch: float = 1.0):
    n = secs(0.45)
    t = t_axis(n)
    f = 44 + 70 * np.exp(-t / 0.035)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.13)
    click = lp(noise(n, seed), 2200) * np.exp(-t / 0.004) * 0.25 * punch
    return soft_clip(body * 1.3 + click, 1.2)


def hat(seed: int, decay: float = 0.05, tone: float = 7500):
    n = secs(decay * 2.2)
    x = hp(noise(n, seed), tone, 2) * perc(n, 0.0008, decay)
    return lp(x, 13000)


def tick(seed: int, f: float = 2600):
    """Mekanik saat/röle tıkırtısı."""
    n = secs(0.06)
    x = bp(noise(n, seed), f * 0.7, f * 1.5) * perc(n, 0.0005, 0.018)
    return x + 0.4 * metal_bar(f * 1.1, n, 0.03, seed)


def clank(seed: int, f0: float = 420, decay: float = 0.55):
    """Uzaktan gelen metal çarpması (örs / zincir): yumuşatılmış, reverb ile kullanılır."""
    n = secs(decay * 1.5)
    t = t_axis(n)
    hit = lp(noise(n, seed), 3000) * np.exp(-t / 0.006) * 0.5
    body = metal_bar(f0, n, decay, seed, bright=0.8)
    return lp(hit + body, 5200)


def hiss(seed: int, dur: float = 0.9, lo: float = 1800, hi: float = 7000):
    """Pnömatik/hidrolik nefes: kabaran ve sönen süzülmüş gürültü."""
    n = secs(dur)
    t = np.linspace(0, 1, n)
    env = np.sin(np.pi * np.minimum(1, t * 1.6) / 2) ** 2 * np.exp(-3.2 * np.maximum(0, t - 0.3))
    return bp(pink(n, seed), lo, hi) * env


def pluck(m: float, seed: int, decay: float = 0.55, bright: float = 2600):
    n = secs(decay * 1.6)
    f = midi_hz(m)
    t = t_axis(n)
    v = saw(f, n, 0.1) * 0.6 + square(f * 1.002, n, 0.3, 0.35) * 0.4
    v = sweep_lp_fast(v, 300 + bright * np.exp(-t / (decay * 0.3)), block=64)
    return v * perc(n, 0.003, decay)


def epiano(m: float, dur: float, vel: float = 1.0):
    """FM elektrikli piyano: yumuşak gövde + kısa tını parlaklığı."""
    n = secs(dur + 1.2)
    f = midi_hz(m)
    t = t_axis(n)
    idx = 1.6 * vel * np.exp(-t / 0.35) + 0.15
    body = fm(f, 1.0, idx, n)
    tine = fm(f * 1.0, 14.0, 0.9 * np.exp(-t / 0.05), n) * np.exp(-t / 0.12) * 0.25
    env = adsr(n, 0.004, 0.9, 0.35, 1.0) * np.exp(-t / 3.0)
    return (body + tine) * env * vel


def gold(m: float, seed: int, decay: float = 2.6):
    """Altın parıltı: yüksek, yumuşak çan (lacivert/altın kimliğin işitsel imzası)."""
    n = secs(decay * 1.3)
    return lp(bell(midi_hz(m), n, decay, seed), 9000)


def air_bed(n: int, seed: int, lo: float = 300, hi: float = 2400):
    """Fabrika salonu havası: dairesel (dikişsiz) süzülmüş gürültü yatağı."""
    x = pink(n, seed)
    spec = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    shape = np.exp(-0.5 * (np.log(np.maximum(f, 1) / np.sqrt(lo * hi)) / 0.9) ** 2)
    y = np.fft.irfft(spec * shape, n)
    return y / (np.max(np.abs(y)) + 1e-9)


# ---------------------------------------------------------------- miks
def master(tr: Track, verb_seconds: float, rms_target: float, seed: int, echo_time: float) -> np.ndarray:
    ir = reverb_ir(verb_seconds, seed, damp=5200)
    wet = conv_circular(tr.verb, ir)
    echo = delay_circular(tr.echo, echo_time, 0.42, 1.0, tone=2800) - tr.echo
    echo_verb = conv_circular(echo * 0.5, ir)
    mix = tr.dry * tr.duck[:, None] + wet * 0.9 + echo * 0.55 + echo_verb * 0.35

    def bus(x):
        x = hp(x, 26, 2)
        x = peak_eq(x, 2600, 0.45, 4.0)  # telefon hoparlörünün en iyi duyulan bandı (sert değil, geniş)
        x = peak_eq(x, 7000, 0.7, -2.0)  # uzun dinlemede yorgunluk yapan tiz bölge kısılır
        x = peak_eq(x, 180, 0.8, 1.5)  # telefon hoparlöründe bas gövdesi
        x = compress(x, -20, 2.2, 0.3, 2.0)
        return x

    mix = loop_stable(mix, bus)
    return normalize_rms(mix, rms_target, -1.5)


def chord_bars(tr: Track, chords, bars_per_chord: int):
    """(bar, chord_index) sırası: akor döngüsü parça boyunca tekrarlanır."""
    out = []
    for b in range(0, tr.bars, bars_per_chord):
        out.append((b, chords[(b // bars_per_chord) % len(chords)]))
    return out


# ---------------------------------------------------------------- parça 1: Fabrika
def track_main() -> np.ndarray:
    tr = Track(94, 32, 101)
    chords = [
        # (pad notaları, bas kökü, parıltı notası)
        ([50, 57, 60, 64, 65], 38, 81),  # Dm9
        ([46, 53, 57, 60, 62], 34, 77),  # Bbmaj9
        ([43, 50, 53, 57, 58], 31, 74),  # Gm9
        ([45, 52, 55, 62, 64], 33, 76),  # A7sus(9)
    ]
    for bar, (notes, root, top) in chord_bars(tr, chords, 2):
        sec = bar // 8  # 0 A sade, 1 B ritim, 2 C arp, 3 D sadeleşme
        dur = 2 * 4 * tr.beat
        cutoff = [1900, 2400, 2900, 2100][sec]
        tr.put(pad(notes, dur, 1000 + bar, cutoff, air=0.05), tr.at(bar), 0.6, verb=0.5)
        # Bas: A bölümünde uzun notalar, sonra yumuşak senkoplu figür.
        if sec == 0:
            tr.put(sub_bass(root, dur * 0.98), tr.at(bar), 0.3, verb=0.05)
        else:
            for b2 in range(2):
                for beat, length in [(0, 1.5), (1.5, 0.5), (2, 1.0), (3.5, 0.45)]:
                    m = root + (12 if (beat == 3.5 and b2 == 1) else 0)
                    tr.put(sub_bass(m, length * tr.beat * 0.92), tr.at(bar + b2, beat), 0.3, verb=0.04)
        if sec in (1, 2):
            tr.put(gold(top, 7 + bar), tr.at(bar, 0.02), 0.14, verb=0.9, p=0.35)

    for bar in range(tr.bars):
        sec = bar // 8
        if sec in (1, 2) or (sec == 3 and bar < 28):
            for beat in (0, 2):
                tr.put(kick(bar * 4 + beat, 0.8), tr.at(bar, beat), 0.4)
                tr.sidechain(tr.at(bar, beat), -3.5)
        # Mekanik dokular: 8'lik hi-hat ve 16'lık röle tıkırtısı (hafif swing).
        for s16 in range(16):
            beat = s16 / 4 + (0.03 if s16 % 2 else 0)
            v = 0.55 + 0.45 * tr.r.random()
            if sec >= 1 and s16 % 2 == 1 and not (sec == 3 and bar >= 28):
                tr.put(hat(bar * 16 + s16, 0.045 if s16 % 4 == 3 else 0.03), tr.at(bar, beat), 0.2 * v, verb=0.15, p=0.25)
            if s16 % 4 == 2 or (sec >= 2 and s16 % 2 == 0):
                tr.put(tick(bar * 31 + s16, 2400 + 300 * (s16 % 3)), tr.at(bar, beat), 0.09 * v, verb=0.25, p=-0.3)
        if sec >= 1 and bar % 2 == 1:
            tr.put(clank(bar, 380 + 40 * (bar % 3)), tr.at(bar, 2.75), 0.12, verb=0.8, p=0.5)
        if bar % 4 == 3:
            tr.put(hiss(bar), tr.at(bar, 3.0), 0.1, verb=0.6, p=-0.4)

    # Arp (bölüm C) + seyrek altın motif.
    pattern = [0, 2, 1, 3, 2, 4, 3, 1]
    for bar in range(16, 24):
        notes, _, _ = chords[(bar // 2) % 4]
        tones = sorted(notes)[1:] + [notes[1] + 12]
        for s in range(16):
            m = tones[pattern[s % 8] % len(tones)] + 12
            v = 0.7 + 0.3 * ((s % 4) == 0)
            tr.put(pluck(m, bar * 16 + s, 0.35, 1800), tr.at(bar, s / 4), 0.12 * v, verb=0.3, echo=0.5, p=0.2 * np.sin(s))

    air = air_bed(tr.n, 77, 200, 1800)
    tr.put(np.stack([air, np.roll(air, secs(0.4))], axis=1), 0, 0.02)
    return master(tr, 2.8, -20.0, 11, 3 * tr.beat / 4)


# ---------------------------------------------------------------- parça 2: Yönetim
def track_office() -> np.ndarray:
    tr = Track(80, 24, 202)
    chords = [
        ([53, 57, 60, 64, 67], 41, [72, 69, 67]),  # Fmaj9
        ([50, 53, 57, 60, 64], 38, [69, 65, 64]),  # Dm9
        ([46, 50, 57, 60, 64], 34, [69, 67, 64]),  # Bbmaj9(#11 renk)
        ([48, 55, 57, 62, 64], 36, [67, 64, 62]),  # C6/9
    ]
    for bar, (notes, root, motif) in chord_bars(tr, chords, 2):
        sec = bar // 8
        dur = 2 * 4 * tr.beat
        tr.put(pad(notes, dur, 2000 + bar, [1700, 2000, 2300][sec], 1.8, 2.6, air=0.04), tr.at(bar), 0.6, verb=0.55)
        tr.put(sub_bass(root, 4 * tr.beat * 0.95, 1.2, 0.45), tr.at(bar), 0.26, verb=0.05)
        tr.put(sub_bass(root + (7 if bar % 4 == 2 else 0), 4 * tr.beat * 0.9, 1.2, 0.45), tr.at(bar + 1), 0.24, verb=0.05)
        if sec >= 1:
            # Seyrek elektrikli piyano motifi: iki ölçüde üç nota.
            for i, (beat, m) in enumerate(zip([0.5, 2.0, 5.0], motif)):
                tr.put(epiano(m, tr.beat * 1.5, 0.8 - 0.1 * i), tr.at(bar, beat), 0.2, verb=0.5, echo=0.35, p=-0.2 + 0.2 * i)
        if bar % 8 == 0:
            tr.put(gold(motif[0] + 12, 50 + bar, 3.2), tr.at(bar, 0.01), 0.1, verb=1.0, p=0.4)
    for bar in range(tr.bars):
        sec = bar // 8
        for beat in range(4):
            # Saat tıkırtısı: ofisin sakin nabzı.
            tr.put(tick(bar * 4 + beat, 1700 if beat % 2 == 0 else 2100), tr.at(bar, beat), 0.08, verb=0.3, p=0.35)
        if sec >= 1:
            for s in range(8):
                if s % 2 == 1:
                    tr.put(hat(bar * 8 + s, 0.035, 8500), tr.at(bar, s / 2 + 0.03), 0.1, verb=0.2, p=-0.3)
        if sec == 2 and bar % 2 == 0:
            notes, _, _ = chords[(bar // 2) % 4]
            for i, m in enumerate(sorted(notes)[2:] + [notes[2] + 12]):
                tr.put(pluck(m + 12, bar * 5 + i, 0.5, 1400), tr.at(bar, 1 + i * 0.75), 0.09, verb=0.4, echo=0.6, p=0.3)
    air = air_bed(tr.n, 88, 250, 1500)
    tr.put(np.stack([air, np.roll(air, secs(0.5))], axis=1), 0, 0.012)
    return master(tr, 3.2, -21.0, 22, 2 * tr.beat / 3)


# ---------------------------------------------------------------- parça 3: Sanayi
def track_heavy() -> np.ndarray:
    tr = Track(100, 32, 303)
    chords = [
        ([48, 55, 58, 62, 63], 36, 79),  # Cm9
        ([44, 51, 55, 60], 32, 75),  # Abmaj7
        ([41, 48, 51, 55, 56], 29, 72),  # Fm9
        ([43, 50, 53, 60], 31, 74),  # G7sus4
    ]
    for bar, (notes, root, top) in chord_bars(tr, chords, 2):
        sec = bar // 8
        dur = 2 * 4 * tr.beat
        tr.put(pad(notes, dur, 3000 + bar, [1700, 2200, 2600, 1800][sec], 1.0, 1.8, air=0.06), tr.at(bar), 0.55, verb=0.45)
        if sec == 0:
            tr.put(sub_bass(root, dur * 0.98, 1.8), tr.at(bar), 0.3)
        else:
            for b2 in range(2):
                for e in range(8):
                    m = root + (12 if e in (3, 7) else 0)
                    acc = 1.0 if e % 2 == 0 else 0.55
                    tr.put(pulse_bass(m, tr.beat * 0.45, acc), tr.at(bar + b2, e / 2), 0.2)
        if sec == 2:
            tr.put(gold(top, 300 + bar, 2.2), tr.at(bar, 0.02), 0.12, verb=0.9, p=-0.35)
    for bar in range(tr.bars):
        sec = bar // 8
        if 1 <= sec and not (sec == 3 and bar >= 28):
            for beat in range(4):
                tr.put(kick(bar * 4 + beat, 1.0), tr.at(bar, beat), 0.42)
                tr.sidechain(tr.at(bar, beat), -4.5, 0.2)
        if sec >= 2 and not (sec == 3 and bar >= 28):
            for beat in (1, 3):
                slam = clank(bar * 2 + beat, 260, 0.35) * 0.7
                burst = hp(noise(secs(0.2), bar + beat), 1200) * perc(secs(0.2), 0.001, 0.09) * 0.5
                slam[: burst.shape[0]] += burst
                tr.put(slam, tr.at(bar, beat), 0.2, verb=0.5, p=0.1)
        for s16 in range(16):
            v = 0.6 + 0.4 * tr.r.random()
            if s16 % 2 == 0 or sec >= 1:
                tr.put(tick(bar * 16 + s16, 3000), tr.at(bar, s16 / 4 + (0.025 if s16 % 2 else 0)), 0.08 * v, verb=0.2, p=0.3 * np.sin(s16))
            if sec >= 1 and s16 % 4 == 2:
                tr.put(hat(bar * 7 + s16, 0.06, 6500), tr.at(bar, s16 / 4), 0.18 * v, verb=0.15, p=-0.25)
        if bar % 4 == 3:
            tr.put(hiss(bar + 900, 1.3, 1200, 6000), tr.at(bar, 2.5), 0.14, verb=0.5, p=0.45)
        if bar % 2 == 0:
            tr.put(clank(bar + 500, 180, 1.1), tr.at(bar, 0.0), 0.12, verb=0.9, p=-0.5)
    air = air_bed(tr.n, 99, 120, 1200)
    tr.put(np.stack([air, np.roll(air, secs(0.3))], axis=1), 0, 0.03)
    return master(tr, 2.4, -19.5, 33, 3 * tr.beat / 4)


TRACKS = {"main": track_main, "office": track_office, "heavy": track_heavy}
