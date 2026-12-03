"""FABRİKATÖR fabrika döngüleri ve oyun efektleri: özgün sentez (sample/kayıt yok).

Döngüler (`LOOPS`) dairesel üretilir: frekanslar döngü süresinde tam devir yapacak şekilde
nicemlenir, gürültü yatakları FFT ile dairesel şekillendirilir, vuruşlar başa sarılır.
Tek seferlik efektler (`SHOTS`) kısa oda yankısıyla bitirilir.
"""
from __future__ import annotations

import numpy as np

from dsp import (
    SR, add, adsr, bell, bp, compress, conv_circular, conv_linear, db, fade_edges, fm, hp,
    loop_len, loop_stable, lp, metal_bar, midi_hz, noise, normalize_rms, peak_eq, perc, pink, reverb_ir,
    rng, saw, secs, sine, soft_clip, square, sweep_lp_fast, t_axis, tri,
)

ROOM = reverb_ir(0.7, 4242, damp=5000, predelay=0.006, stereo=False)
HALL = reverb_ir(2.2, 4343, damp=4200, predelay=0.02, stereo=False)


# ---------------------------------------------------------------- döngü yardımcıları
def q(f: float, L: float) -> float:
    """Frekansı döngü süresinde tam devir yapacak şekilde nicemler (dikişte faz sürekli)."""
    return max(1, round(f * L)) / L


def cyc(fcurve: np.ndarray, L: float, shape=np.sin) -> np.ndarray:
    """Zamanla değişen frekanslı osilatör; toplam faz tam devre yuvarlanır."""
    total = np.sum(fcurve) / SR
    scale = max(1, round(total)) / total
    ph = np.cumsum(fcurve * scale) / SR
    return shape(2 * np.pi * ph) if shape is np.sin else shape(ph % 1.0)


def circ_noise(n: int, seed: int, lo: float, hi: float, slope: float = 0.0) -> np.ndarray:
    """Dairesel bant gürültüsü (FFT): döngüde dikiş yok."""
    spec = np.fft.rfft(rng(seed).standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    m = ((f >= lo) & (f <= hi)).astype(float)
    # Yumuşak kenarlar
    m = np.convolve(m, np.hanning(64) / np.hanning(64).sum(), mode="same")
    if slope:
        m *= (np.maximum(f, 1) / 1000.0) ** slope
    y = np.fft.irfft(spec * m, n)
    return y / (np.max(np.abs(y)) + 1e-9)


def periodic_lfo(n: int, L: float, cycles: int, phase: float = 0.0) -> np.ndarray:
    return np.sin(2 * np.pi * cycles * np.arange(n) / n + phase)


def finish_loop(buf: np.ndarray, rms: float, verb: float = 0.0, ir=None) -> np.ndarray:
    x = buf
    if verb:
        wet = conv_circular(x, ir if ir is not None else ROOM)[:, 0]
        x = x + wet * verb
    x = loop_stable(x, lambda v: compress(hp(v, 35), -16, 2.0, 0.2))
    return normalize_rms(x, rms, -2.0)


def finish_shot(x: np.ndarray, rms: float, verb: float = 0.25, ir=None, tail: float = 0.4) -> np.ndarray:
    y = x
    if verb:
        wet = conv_linear(x, ir if ir is not None else ROOM)
        y = np.concatenate([x, np.zeros(wet.shape[0] - x.shape[0])]) + wet * verb
        y = y[: x.shape[0] + secs(tail)]
    y = hp(y, 40)
    y = normalize_rms(y, rms, -1.0)
    # Sondaki sessizlik kırpılır (dosya boyutu), kısa kuyruk korunur.
    thr = db(-60) * np.max(np.abs(y))
    idx = np.nonzero(np.abs(y) > thr)[0]
    end = min(y.shape[0], (idx[-1] if idx.size else y.shape[0]) + secs(0.03))
    return fade_edges(y[:end], 0.001, 0.03)


def thud(n: int, f0: float = 70, decay: float = 0.25, seed: int = 0, click: float = 0.3) -> np.ndarray:
    t = t_axis(n)
    f = f0 + f0 * 1.4 * np.exp(-t / 0.02)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-6.9 * t / decay)
    hit = lp(noise(n, seed), 1800) * np.exp(-t / 0.008) * click
    return soft_clip(body + hit, 1.3)


def place(buf, sig, t0: float, gain: float = 1.0, wrap: bool = False):
    add(buf, sig, secs(t0), gain, wrap)


# ---------------------------------------------------------------- döngüler
def loop_ambience() -> np.ndarray:
    """Fabrika salonu: uzak makine uğultusu, havalandırma, seyrek metal yankıları."""
    L = loop_len(16.0)
    n = secs(L)
    buf = np.zeros(n)
    rumble = circ_noise(n, 1, 25, 180, -0.5) * (0.85 + 0.15 * periodic_lfo(n, L, 2))
    air = circ_noise(n, 2, 250, 2400, -0.8) * (0.7 + 0.3 * periodic_lfo(n, L, 3, 1.0))
    hum = sum(a * np.sin(2 * np.pi * q(f, L) * t_axis(n)) for f, a in [(100, 0.5), (200, 0.25), (300, 0.12), (400, 0.06)])
    buf += rumble * 0.9 + air * 0.35 + hum * 0.12
    r = rng(7)
    for i, t0 in enumerate([1.3, 4.9, 7.2, 10.6, 13.8]):
        c = metal_bar(r.uniform(220, 520), secs(1.2), 0.9, 30 + i, 0.7)
        place(buf, lp(c, 3000) * r.uniform(0.08, 0.16), t0, wrap=True)
    for i, t0 in enumerate([3.0, 11.5]):
        h = bp(pink(secs(1.2), 60 + i), 1500, 6000) * np.sin(np.linspace(0, np.pi, secs(1.2))) ** 2
        place(buf, h * 0.1, t0, wrap=True)
    wet = conv_circular(buf, HALL)[:, 0]
    return finish_loop(buf * 0.6 + wet * 0.9, -24)


def loop_motor() -> np.ndarray:
    """Elektrik motoru: şebeke uğultusu, rotor iniltisi, fırça sürtünmesi."""
    L = loop_len(4.0)
    n = secs(L)
    t = t_axis(n)
    wob = 1 + 0.004 * periodic_lfo(n, L, 4)
    whine = sum(a * cyc(np.full(n, f) * wob, L) for f, a in [(q(186, L), 0.6), (q(372, L), 0.3), (q(1490, L), 0.12), (q(2980, L), 0.05)])
    mains = sum(a * np.sin(2 * np.pi * q(f, L) * t) for f, a in [(100, 0.5), (200, 0.2), (300, 0.1)])
    brush = circ_noise(n, 11, 2500, 7000) * (0.6 + 0.4 * np.abs(np.sin(2 * np.pi * q(31, L) * t)))
    buf = whine * 0.5 + mains * 0.45 + brush * 0.08
    return finish_loop(buf, -22, 0.2)


def loop_conveyor() -> np.ndarray:
    """Konveyör: makara tıkırtısı, bant sürtünmesi, tahrik motoru."""
    L = loop_len(4.0)
    n = secs(L)
    t = t_axis(n)
    buf = circ_noise(n, 21, 300, 3000, -0.6) * 0.25
    buf += sum(a * np.sin(2 * np.pi * q(f, L) * t) for f, a in [(68, 0.3), (136, 0.15), (204, 0.06)])
    r = rng(22)
    step = L / 28
    for i in range(28):
        k = secs(0.05)
        click = bp(noise(k, 100 + i), 900, 4200) * perc(k, 0.0005, 0.02) + metal_bar(r.uniform(1100, 1500), k, 0.04, i) * 0.3
        place(buf, click * r.uniform(0.25, 0.5), i * step + r.uniform(-0.006, 0.006), wrap=True)
    for t0 in (0.9, 2.9):
        k = secs(0.25)
        place(buf, thud(k, 110, 0.12, int(t0 * 10), 0.5) * 0.35, t0, wrap=True)
    return finish_loop(buf, -23, 0.3)


def loop_saw() -> np.ndarray:
    """Ahşap kesim makinesi: boşta dönen bıçak, kesimde yük altında pes düşen inilti + talaş."""
    L = loop_len(6.0)
    n = secs(L)
    t = t_axis(n)
    load = np.zeros(n)
    for c0, c1 in [(0.6, 2.2), (3.6, 5.1)]:
        a, b = secs(c0), secs(c1)
        ramp = np.ones(b - a)
        k = secs(0.18)
        ramp[:k] = np.linspace(0, 1, k) ** 0.6
        ramp[-k:] = np.linspace(1, 0, k)
        load[a:b] = ramp
    f = 150 * (1 - 0.09 * load) * (1 + 0.003 * periodic_lfo(n, L, 6))
    motor = cyc(f, L) * 0.5 + cyc(f * 2, L) * 0.25 + cyc(f * 19.4, L) * 0.08 * (1 - 0.5 * load)
    whine = cyc(f * 13.0, L, lambda p: 2 * p - 1)
    whine = bp(whine, 1500, 4200) * (0.12 + 0.12 * load)
    chips = circ_noise(n, 31, 900, 7500, -0.3) * load * (0.75 + 0.25 * np.sin(2 * np.pi * q(23, L) * t))
    buf = motor * 0.6 + whine + chips * 0.42
    return finish_loop(buf, -21, 0.25)


def loop_metal() -> np.ndarray:
    """Metal işleme / CNC: iş mili, kesim titreşimi, soğutma sıvısı, takım değişimi."""
    L = loop_len(6.0)
    n = secs(L)
    t = t_axis(n)
    spindle = sum(a * np.sin(2 * np.pi * q(f, L) * t) for f, a in [(240, 0.4), (480, 0.2), (1210, 0.12), (1815, 0.08)])
    cut = np.zeros(n)
    a, b = secs(0.4), secs(4.4)
    cut[a:b] = 1
    cut = np.convolve(cut, np.hanning(secs(0.25)) / np.hanning(secs(0.25)).sum(), mode="same")
    chatter = circ_noise(n, 41, 1800, 6500) * (0.6 + 0.4 * np.sin(2 * np.pi * q(42, L) * t)) * cut
    squeal = np.sin(2 * np.pi * q(2730, L) * t + 0.6 * np.sin(2 * np.pi * q(5, L) * t)) * cut * 0.05
    coolant = circ_noise(n, 42, 3000, 9000) * 0.06
    buf = spindle * 0.35 + chatter * 0.3 + squeal + coolant
    k = secs(0.5)
    tool = metal_bar(820, k, 0.3, 43) * 0.3 + thud(k, 140, 0.1, 44, 0.6) * 0.3
    place(buf, tool, 5.0, wrap=True)
    place(buf, bp(noise(secs(0.35), 45), 1500, 6000) * perc(secs(0.35), 0.01, 0.25) * 0.15, 5.25, wrap=True)
    return finish_loop(buf, -22, 0.3)


def loop_hydraulic() -> np.ndarray:
    """Hidrolik pres: pompa uğultusu, basınç yükselişi, darbe ve tahliye nefesi (3 sn çevrim)."""
    L = loop_len(6.0)
    n = secs(L)
    t = t_axis(n)
    pump = sum(a * np.sin(2 * np.pi * q(f, L) * t) for f, a in [(120, 0.45), (240, 0.25), (360, 0.15), (480, 0.08)])
    pump *= 0.8 + 0.2 * np.sin(2 * np.pi * q(24, L) * t)
    buf = pump * 0.35 + circ_noise(n, 51, 200, 1200) * 0.08
    for c in range(2):
        base = c * 3.0
        k = secs(1.3)
        tt = t_axis(k)
        rise = np.sin(2 * np.pi * np.cumsum(260 + 220 * tt / 1.3) / SR) * (tt / 1.3) ** 2 * 0.25
        place(buf, rise * np.hanning(k) ** 0.3, base + 0.2, wrap=True)
        hit = secs(0.6)
        place(buf, thud(hit, 55, 0.35, 52 + c, 0.7) * 0.9 + metal_bar(310, hit, 0.4, 53 + c, 0.6) * 0.25, base + 1.5, wrap=True)
        hs = secs(0.9)
        env = np.exp(-np.linspace(0, 4, hs)) * np.minimum(1, np.linspace(0, 12, hs))
        place(buf, bp(pink(hs, 54 + c), 1200, 7000) * env * 0.35, base + 2.0, wrap=True)
    return finish_loop(buf, -21, 0.35)


def loop_robot() -> np.ndarray:
    """Robot kolu: servo iniltileri, kavrayıcı tıkırtısı, pnömatik nefes."""
    L = loop_len(6.0)
    n = secs(L)
    buf = circ_noise(n, 61, 150, 900) * 0.04
    buf += np.sin(2 * np.pi * q(60, L) * t_axis(n)) * 0.05
    moves = [(0.2, 0.7, 380, 760), (1.4, 0.5, 700, 420), (2.6, 0.9, 420, 980), (4.0, 0.6, 900, 520)]
    for i, (t0, d, f0, f1) in enumerate(moves):
        k = secs(d)
        u = np.linspace(0, 1, k)
        f = f0 + (f1 - f0) * (3 * u ** 2 - 2 * u ** 3)
        ph = np.cumsum(f) / SR
        servo = np.sin(2 * np.pi * ph) * 0.5 + np.sin(4 * np.pi * ph) * 0.2 + (2 * (ph * 3 % 1) - 1) * 0.08
        servo = lp(servo, 3500) * np.sin(np.pi * u) ** 0.5
        place(buf, servo * 0.35, t0, wrap=True)
        c = secs(0.06)
        place(buf, (bp(noise(c, 62 + i), 1500, 6000) * perc(c, 0.0003, 0.025) + metal_bar(2100, c, 0.04, i) * 0.3) * 0.5, t0 + d + 0.05, wrap=True)
    hs = secs(0.5)
    place(buf, bp(pink(hs, 69), 2500, 8000) * np.exp(-np.linspace(0, 5, hs)) * 0.25, 5.1, wrap=True)
    return finish_loop(buf, -23, 0.3)


def loop_alarm() -> np.ndarray:
    """Arıza ikazı: iki tonlu, yumuşak ataklı fabrika ikaz lambası sesi (kulak tırmalamaz)."""
    L = loop_len(2.4)
    n = secs(L)
    buf = np.zeros(n)
    for i, (t0, m) in enumerate([(0.0, 76), (0.42, 71)]):
        k = secs(0.36)
        f = midi_hz(m)
        v = tri(f, k) * 0.7 + np.sin(2 * np.pi * f * 2 * t_axis(k)) * 0.15
        place(buf, lp(v, 2500) * adsr(k, 0.03, 0.1, 0.8, 0.12), t0, wrap=True)
    return finish_loop(buf, -24, 0.3)


# ---------------------------------------------------------------- tek seferlik: arayüz
def ui_tap():
    n = secs(0.08)
    x = bp(noise(n, 1), 1800, 5200) * perc(n, 0.0004, 0.012) * 0.6
    x += np.sin(2 * np.pi * 1650 * t_axis(n)) * perc(n, 0.0005, 0.03) * 0.35
    return finish_shot(x, -24, 0.1)


def ui_toggle():
    n = secs(0.12)
    x = np.zeros(n)
    for i, (t0, f) in enumerate([(0.0, 1400), (0.045, 2100)]):
        k = secs(0.05)
        c = bp(noise(k, 2 + i), f * 0.8, f * 2.2) * perc(k, 0.0003, 0.015) + np.sin(2 * np.pi * f * t_axis(k)) * perc(k, 0.0005, 0.025) * 0.5
        place(x, c * (0.7 + 0.3 * i), t0)
    return finish_shot(x, -24, 0.1)


def ui_back():
    n = secs(0.1)
    x = bp(noise(n, 4), 700, 2600) * perc(n, 0.0004, 0.014) * 0.6
    x += np.sin(2 * np.pi * 980 * t_axis(n)) * perc(n, 0.0005, 0.035) * 0.35
    return finish_shot(x, -25, 0.1)


def ui_open():
    n = secs(0.28)
    u = np.linspace(0, 1, n)
    w = sweep_lp_fast(pink(n, 5), 600 + 4000 * u ** 1.5) * np.sin(np.pi * u) ** 1.5 * 0.5
    c = secs(0.05)
    place(w, bp(noise(c, 6), 2000, 6000) * perc(c, 0.0003, 0.012) * 0.4, 0.2)
    return finish_shot(w, -26, 0.2)


def ui_error():
    n = secs(0.36)
    x = np.zeros(n)
    for i, (t0, f) in enumerate([(0.0, 196), (0.15, 165)]):
        k = secs(0.14)
        v = lp(square(f, k, 0, 0.4), 1400) * adsr(k, 0.004, 0.05, 0.6, 0.05)
        place(x, v * 0.6, t0)
    return finish_shot(x, -22, 0.15)


# ---------------------------------------------------------------- tek seferlik: oyun
def coin_clink(seed: int, f0: float) -> np.ndarray:
    k = secs(0.45)
    r = rng(seed)
    t = t_axis(k)
    parts = [1.0, 2.32, 3.85, 5.12]
    x = sum((0.8 / (i + 1)) * np.sin(2 * np.pi * f0 * p * (1 + r.uniform(-0.003, 0.003)) * t) * np.exp(-6.9 * t / (0.32 / (1 + i * 0.6))) for i, p in enumerate(parts))
    return x + hp(noise(k, seed), 4000) * perc(k, 0.0002, 0.008) * 0.4


def coin_small():
    n = secs(0.6)
    x = np.zeros(n)
    for i, (t0, f) in enumerate([(0.0, 2350), (0.075, 2780)]):
        place(x, coin_clink(10 + i, f) * (1 - 0.25 * i), t0)
    place(x, lp(bell(midi_hz(93), secs(0.5), 0.45, 12), 9000) * 0.25, 0.09)
    return finish_shot(x, -20, 0.2)


def coin_big():
    n = secs(1.6)
    x = np.zeros(n)
    r = rng(20)
    for i in range(9):
        t0 = 0.035 * i + r.uniform(0, 0.015)
        place(x, coin_clink(21 + i, r.uniform(2100, 3300)) * (0.75 - 0.05 * i), t0)
    for i, m in enumerate([86, 90, 93, 98]):
        place(x, lp(bell(midi_hz(m), secs(1.2), 1.1, 30 + i), 9000) * 0.22, 0.18 + 0.05 * i)
    return finish_shot(x, -19, 0.3)


def coin_spend():
    n = secs(0.55)
    x = np.zeros(n)
    place(x, thud(secs(0.2), 120, 0.1, 40, 0.6) * 0.5, 0.0)
    k = secs(0.05)
    place(x, bp(noise(k, 41), 1200, 5000) * perc(k, 0.0003, 0.02) * 0.6, 0.01)
    place(x, coin_clink(42, 1900) * 0.45, 0.09)
    place(x, coin_clink(43, 1600) * 0.3, 0.17)
    return finish_shot(x, -22, 0.2)


def chime(notes, gap: float, decay: float, seed: int, gain: float = 1.0) -> np.ndarray:
    n = secs(gap * len(notes) + decay * 1.2)
    x = np.zeros(n)
    for i, m in enumerate(notes):
        b = bell(midi_hz(m), secs(decay * 1.1), decay, seed + i)
        b += fm(midi_hz(m), 1.0, 0.6, secs(decay * 1.1)) * perc(secs(decay * 1.1), 0.002, decay * 0.6) * 0.3
        place(x, lp(b, 8000) * gain, gap * i)
    return x


def offer_new():
    x = chime([74, 81], 0.16, 0.9, 50)
    return finish_shot(x, -21, 0.35)


def stamp(seed: int) -> np.ndarray:
    k = secs(0.3)
    x = thud(k, 90, 0.12, seed, 0.9) * 0.7
    x += bp(noise(k, seed + 1), 600, 3500) * perc(k, 0.001, 0.05) * 0.35
    return x


def offer_accept():
    n = secs(1.0)
    x = np.zeros(n)
    place(x, stamp(60), 0.0)
    place(x, chime([79, 83, 86], 0.07, 0.7, 61, 0.55), 0.08)
    return finish_shot(x, -20, 0.3)


def offer_decline():
    n = secs(0.6)
    u = np.linspace(0, 1, n)
    x = sweep_lp_fast(pink(n, 70), 3500 - 2800 * u) * np.sin(np.pi * np.minimum(1, u * 1.4)) ** 2 * 0.5
    place(x, thud(secs(0.25), 75, 0.12, 71, 0.3) * 0.5, 0.25)
    return finish_shot(x, -24, 0.2)


def diesel(n: int, f_curve: np.ndarray, seed: int) -> np.ndarray:
    ph = np.cumsum(f_curve) / SR
    pulses = (np.sin(2 * np.pi * ph) > 0.6).astype(float)
    x = lp(pulses - pulses.mean(), 420) * 1.2 + lp(saw(f_curve * 2, n), 300) * 0.3
    x += lp(noise(n, seed), 900) * 0.15 * (0.5 + 0.5 * np.sin(2 * np.pi * ph))
    return soft_clip(x, 1.4)


def order_ship():
    n = secs(1.8)
    x = np.zeros(n)
    place(x, thud(secs(0.4), 85, 0.2, 80, 0.9) * 0.7 + metal_bar(260, secs(0.4), 0.3, 81, 0.6) * 0.2, 0.0)
    k = secs(1.5)
    u = np.linspace(0, 1, k)
    f = 22 + 16 * np.sin(np.pi * np.minimum(1, u * 1.4) / 2)
    # Uzaklaşan motor: yumuşak giriş, üstel sönüm ve sonda sıfıra inen kosinüs (kesik/tık yok).
    tail = np.cos(np.pi / 2 * np.clip((u - 0.7) / 0.3, 0, 1)) ** 2
    eng = diesel(k, f, 82) * np.minimum(1, u * 6) * np.exp(-1.8 * np.maximum(0, u - 0.4)) * tail
    place(x, eng * 0.6, 0.25)
    return finish_shot(x, -20, 0.25)


def delivery_success():
    n = secs(1.8)
    x = np.zeros(n)
    hs = secs(0.5)
    place(x, bp(pink(hs, 90), 1500, 7000) * np.exp(-np.linspace(0, 5, hs)) * np.minimum(1, np.linspace(0, 20, hs)) * 0.35, 0.0)
    place(x, chime([74, 78, 81, 86], 0.085, 1.0, 91, 0.7), 0.12)
    return finish_shot(x, -20, 0.35)


def delivery_late():
    n = secs(1.0)
    x = np.zeros(n)
    for i, (t0, m) in enumerate([(0.0, 69), (0.26, 65)]):
        k = secs(0.45)
        v = fm(midi_hz(m), 1.0, 0.8 * np.exp(-t_axis(k) / 0.2), k) * adsr(k, 0.01, 0.2, 0.4, 0.2)
        place(x, lp(v, 2200) * 0.6, t0)
    return finish_shot(x, -22, 0.3)


def research_start():
    n = secs(1.1)
    u = np.linspace(0, 1, n)
    f = 180 * 2 ** (2.2 * u ** 1.3)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.4 + np.sin(4 * np.pi * np.cumsum(f) / SR) * 0.15
    x = lp(x, 3000) * np.sin(np.pi * np.minimum(1, u * 1.15)) ** 0.8
    r = rng(100)
    for i in range(6):
        k = secs(0.04)
        place(x, np.sin(2 * np.pi * r.choice([1760, 2093, 2349, 2637]) * t_axis(k)) * perc(k, 0.001, 0.03) * 0.2, 0.15 + 0.12 * i)
    return finish_shot(x, -22, 0.3)


def research_complete():
    n = secs(1.8)
    x = np.zeros(n)
    for i, m in enumerate([69, 73, 76, 81, 85]):
        k = secs(0.6)
        v = saw(midi_hz(m), k) * 0.5 + square(midi_hz(m), k, 0, 0.3) * 0.3
        v = sweep_lp_fast(v, 400 + 3500 * np.exp(-t_axis(k) / 0.08), 64) * perc(k, 0.002, 0.4)
        place(x, v * 0.35, 0.06 * i)
    place(x, chime([88, 93], 0.06, 1.2, 110, 0.5), 0.32)
    return finish_shot(x, -20, 0.35)


def machine_buy():
    n = secs(2.0)
    x = np.zeros(n)
    place(x, thud(secs(0.5), 60, 0.3, 120, 1.0) * 0.8, 0.0)
    for i in range(4):
        place(x, metal_bar(300 + 140 * i, secs(0.3), 0.15, 121 + i, 0.8) * 0.15, 0.02 + 0.04 * i)
    k = secs(1.3)
    u = np.linspace(0, 1, k)
    f = 60 + 120 * u ** 0.6
    hum = (np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.4 + np.sin(2 * np.pi * np.cumsum(f * 3) / SR) * 0.15) * np.minimum(1, u * 3) * (1 - u) ** 0.5
    place(x, lp(hum, 2000), 0.35)
    place(x, chime([81, 88], 0.08, 0.8, 125, 0.35), 1.1)
    return finish_shot(x, -20, 0.3)


def brass(notes, dur: float, seed: int) -> np.ndarray:
    """Synth bakır: filtre zarfı açılan testere akoru (fanfar)."""
    n = secs(dur + 0.4)
    t = t_axis(n)
    x = np.zeros(n)
    r = rng(seed)
    for m in notes:
        for c in (-5, 5):
            x += saw(midi_hz(m) * 2 ** (c / 1200), n, r.uniform(0, 1))
    fc = 500 + 2600 * (1 - np.exp(-t / 0.06)) * np.exp(-t / (dur * 1.2))
    return sweep_lp_fast(x / (len(notes) * 2), fc, 64) * adsr(n, 0.02, 0.2, 0.75, 0.35)


def factory_expand():
    n = secs(2.8)
    x = np.zeros(n)
    place(x, thud(secs(0.9), 45, 0.6, 130, 1.0), 0.0)
    place(x, metal_bar(190, secs(1.4), 1.2, 131, 0.7) * 0.25, 0.02)
    place(x, brass([62, 69, 74, 78], 1.4, 132) * 0.6, 0.35)
    place(x, chime([86, 90, 93], 0.07, 1.4, 133, 0.35), 0.5)
    return finish_shot(x, -19, 0.45, HALL, 0.8)


def level_up():
    n = secs(2.6)
    x = np.zeros(n)
    hits = [(0.0, [60, 64, 67], 0.16), (0.18, [65, 69, 72], 0.16), (0.36, [67, 71, 74, 79], 1.1)]
    for t0, ch, d in hits:
        place(x, brass(ch, d, int(t0 * 100) + 140) * 0.55, t0)
    place(x, thud(secs(0.4), 70, 0.25, 141, 0.4) * 0.35, 0.36)
    for i, m in enumerate([84, 88, 91, 96]):
        place(x, lp(bell(midi_hz(m), secs(1.4), 1.3, 150 + i), 9000) * 0.18, 0.4 + 0.07 * i)
    return finish_shot(x, -18, 0.45, HALL, 0.7)


def unlock():
    n = secs(1.8)
    x = np.zeros(n)
    for i, m in enumerate([76, 79, 83, 86, 88, 91]):
        place(x, lp(bell(midi_hz(m), secs(1.0), 0.9, 160 + i), 9000) * (0.3 + 0.04 * i), 0.055 * i)
    k = secs(0.6)
    u = np.linspace(0, 1, k)
    place(x, sweep_lp_fast(pink(k, 170), 500 + 6000 * u ** 2) * np.sin(np.pi * u) ** 2 * 0.25, 0.0)
    return finish_shot(x, -20, 0.4, HALL, 0.6)


def mission_complete():
    n = secs(1.4)
    x = np.zeros(n)
    for i, m in enumerate([72, 76, 79]):
        k = secs(0.5)
        v = saw(midi_hz(m), k) * 0.5 + square(midi_hz(m) * 2, k, 0, 0.3) * 0.2
        v = sweep_lp_fast(v, 600 + 3200 * np.exp(-t_axis(k) / 0.07), 64) * perc(k, 0.002, 0.35)
        place(x, v * 0.4, 0.085 * i)
    place(x, chime([84, 91], 0.05, 1.0, 180, 0.45), 0.26)
    return finish_shot(x, -19, 0.35)


def daily_reward():
    n = secs(2.0)
    x = np.zeros(n)
    k = secs(0.35)
    place(x, thud(k, 110, 0.15, 190, 0.7) * 0.5 + metal_bar(540, k, 0.25, 191, 0.7) * 0.25, 0.0)
    hs = secs(0.25)
    place(x, bp(pink(hs, 192), 2000, 8000) * np.sin(np.linspace(0, np.pi, hs)) * 0.2, 0.06)
    r = rng(193)
    for i in range(6):
        place(x, coin_clink(194 + i, r.uniform(2200, 3100)) * 0.45, 0.22 + 0.045 * i)
    place(x, chime([81, 85, 88, 93], 0.075, 1.2, 200, 0.4), 0.45)
    return finish_shot(x, -19, 0.4)


def purchase_success():
    n = secs(2.4)
    x = np.zeros(n)
    k = secs(2.0)
    from music import pad  # premium his: müzikteki pad tınısı
    p = pad([62, 66, 69, 73, 76], 1.0, 210, 2600, 0.05, 0.9)[:, 0]
    place(x, p[:k] * 1.2, 0.0)
    place(x, thud(secs(0.4), 65, 0.25, 211, 0.3) * 0.3, 0.0)
    for i, m in enumerate([86, 90, 93, 97, 98]):
        place(x, lp(bell(midi_hz(m), secs(1.4), 1.3, 212 + i), 9500) * 0.2, 0.08 + 0.06 * i)
    return finish_shot(x, -19, 0.45, HALL, 0.7)


def action_fail():
    n = secs(0.45)
    x = np.zeros(n)
    for i, (t0, f) in enumerate([(0.0, 233), (0.12, 185)]):
        k = secs(0.16)
        v = lp(saw(f, k) * 0.5 + square(f, k) * 0.3, 1100) * adsr(k, 0.004, 0.06, 0.5, 0.06)
        place(x, v * 0.6, t0)
    return finish_shot(x, -22, 0.2)


def critical_alert():
    n = secs(1.6)
    x = np.zeros(n)
    for i in range(3):
        for j, m in enumerate([81, 76]):
            k = secs(0.2)
            v = tri(midi_hz(m), k) * 0.6 + np.sin(2 * np.pi * midi_hz(m) * 2 * t_axis(k)) * 0.15
            place(x, lp(v, 3000) * adsr(k, 0.015, 0.05, 0.85, 0.06) * 0.5, i * 0.48 + j * 0.21)
    k = secs(1.5)
    place(x, np.sin(2 * np.pi * 55 * t_axis(k)) * (0.5 + 0.5 * np.sin(2 * np.pi * 2.08 * t_axis(k))) * np.hanning(k) * 0.25, 0.0)
    return finish_shot(x, -20, 0.3)


def notify():
    x = chime([86], 0.0, 0.8, 230, 1.0)
    x = x + np.concatenate([fm(midi_hz(74), 2.0, 0.5, secs(0.4)) * perc(secs(0.4), 0.002, 0.3) * 0.25, np.zeros(max(0, x.shape[0] - secs(0.4)))])[: x.shape[0]]
    return finish_shot(x, -23, 0.3)


# ---------------------------------------------------------------- tek seferlik: makine
def machine_start():
    n = secs(1.7)
    x = np.zeros(n)
    place(x, thud(secs(0.2), 160, 0.08, 300, 0.9) * 0.4, 0.0)
    k = secs(1.5)
    u = np.linspace(0, 1, k)
    f = 20 + 166 * (1 - np.exp(-u * 3.2))
    ph = np.cumsum(f) / SR
    v = np.sin(2 * np.pi * ph) * 0.45 + np.sin(4 * np.pi * ph) * 0.2 + np.sin(2 * np.pi * ph * 8) * 0.06
    v += hp(noise(k, 301), 2500) * 0.04 * u
    place(x, v * np.minimum(1, u * 4) * (1 - 0.5 * u ** 4), 0.08)
    return finish_shot(x, -21, 0.25)


def machine_stop():
    n = secs(1.7)
    x = np.zeros(n)
    k = secs(1.4)
    u = np.linspace(0, 1, k)
    f = 186 * np.exp(-u * 2.4) + 8
    ph = np.cumsum(f) / SR
    v = (np.sin(2 * np.pi * ph) * 0.45 + np.sin(4 * np.pi * ph) * 0.2 + np.sin(2 * np.pi * ph * 8) * 0.06) * (1 - u) ** 1.3
    place(x, v, 0.0)
    hs = secs(0.6)
    place(x, bp(pink(hs, 310), 1500, 6000) * np.exp(-np.linspace(0, 5, hs)) * np.minimum(1, np.linspace(0, 15, hs)) * 0.25, 0.1)
    return finish_shot(x, -22, 0.25)


def production_done():
    n = secs(1.3)
    x = np.zeros(n)
    hs = secs(0.45)
    place(x, bp(pink(hs, 320), 1500, 7500) * np.exp(-np.linspace(0, 5, hs)) * np.minimum(1, np.linspace(0, 25, hs)) * 0.4, 0.0)
    place(x, thud(secs(0.25), 95, 0.12, 321, 0.5) * 0.3, 0.02)
    place(x, chime([84, 91], 0.09, 1.0, 322, 0.55), 0.1)
    return finish_shot(x, -20, 0.3)


def machine_break():
    n = secs(1.9)
    x = np.zeros(n)
    place(x, thud(secs(0.5), 55, 0.3, 330, 1.0) * 0.8, 0.0)
    place(x, metal_bar(410, secs(0.8), 0.6, 331, 0.9) * 0.3, 0.0)
    k = secs(1.2)
    u = np.linspace(0, 1, k)
    grind = fm(300 * (1 - 0.5 * u), 1.41, 4.0 * (1 - u), k) * (1 - u) ** 1.5
    grind = bp(grind + noise(k, 332) * 0.3 * (1 - u), 400, 4000)
    place(x, grind * 0.35, 0.08)
    r = rng(333)
    for i in range(10):
        c = secs(0.02)
        place(x, hp(noise(c, 334 + i), 3500) * perc(c, 0.0002, 0.008) * r.uniform(0.15, 0.4), 0.05 + r.uniform(0, 0.9))
    return finish_shot(x, -19, 0.3)


def machine_repair():
    n = secs(1.9)
    x = np.zeros(n)
    for i in range(6):
        c = secs(0.05)
        place(x, (bp(noise(c, 340 + i), 1500, 6000) * perc(c, 0.0003, 0.015) + metal_bar(1650, c, 0.03, 350 + i) * 0.3) * 0.5, 0.075 * i)
    k = secs(1.0)
    u = np.linspace(0, 1, k)
    f = 50 + 136 * u ** 0.5
    ph = np.cumsum(f) / SR
    place(x, (np.sin(2 * np.pi * ph) * 0.4 + np.sin(4 * np.pi * ph) * 0.15) * np.minimum(1, u * 5) * (1 - u) ** 0.4, 0.5)
    place(x, chime([79, 86], 0.08, 0.9, 360, 0.45), 1.0)
    return finish_shot(x, -20, 0.3)


def warehouse_load():
    n = secs(1.6)
    x = np.zeros(n)
    k = secs(0.35)
    place(x, (thud(k, 140, 0.12, 370, 0.8) + bp(noise(k, 371), 300, 1800) * perc(k, 0.001, 0.06) * 0.4) * 0.6, 0.0)
    k = secs(0.7)
    u = np.linspace(0, 1, k)
    lift = np.sin(2 * np.pi * np.cumsum(320 + 120 * u) / SR) * np.sin(np.pi * u) * 0.15
    place(x, lp(lift, 2000), 0.25)
    for i in range(2):
        b = secs(0.13)
        place(x, lp(square(1046, b, 0, 0.5), 3500) * adsr(b, 0.005, 0.02, 0.8, 0.03) * 0.12, 0.85 + 0.28 * i)
    return finish_shot(x, -21, 0.3)


def press_hit():
    n = secs(1.2)
    x = np.zeros(n)
    hs = secs(0.25)
    place(x, bp(pink(hs, 380), 1500, 6000) * np.linspace(0, 1, hs) ** 2 * 0.25, 0.0)
    place(x, thud(secs(0.6), 50, 0.35, 381, 0.9) * 0.9 + metal_bar(290, secs(0.6), 0.5, 382, 0.7) * 0.25, 0.25)
    return finish_shot(x, -20, 0.35)


LOOPS = {
    "amb_factory": loop_ambience,
    "loop_motor": loop_motor,
    "loop_conveyor": loop_conveyor,
    "loop_saw": loop_saw,
    "loop_metal": loop_metal,
    "loop_hydraulic": loop_hydraulic,
    "loop_robot": loop_robot,
    "loop_alarm": loop_alarm,
}

SHOTS = {
    "ui_tap": ui_tap,
    "ui_toggle": ui_toggle,
    "ui_back": ui_back,
    "ui_open": ui_open,
    "ui_error": ui_error,
    "coin_small": coin_small,
    "coin_big": coin_big,
    "coin_spend": coin_spend,
    "offer_new": offer_new,
    "offer_accept": offer_accept,
    "offer_decline": offer_decline,
    "order_ship": order_ship,
    "delivery_success": delivery_success,
    "delivery_late": delivery_late,
    "research_start": research_start,
    "research_complete": research_complete,
    "machine_buy": machine_buy,
    "factory_expand": factory_expand,
    "level_up": level_up,
    "unlock": unlock,
    "mission_complete": mission_complete,
    "daily_reward": daily_reward,
    "purchase_success": purchase_success,
    "action_fail": action_fail,
    "critical_alert": critical_alert,
    "notify": notify,
    "machine_start": machine_start,
    "machine_stop": machine_stop,
    "production_done": production_done,
    "machine_break": machine_break,
    "machine_repair": machine_repair,
    "warehouse_load": warehouse_load,
    "press_hit": press_hit,
}
