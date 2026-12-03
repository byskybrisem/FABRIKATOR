"""Sanayi bölgesi sesleri: özgün sentez (harici kayıt/sample yok, lisans gerektirmez).
Kullanım: python3 scripts/make-factory-sounds.py -> assets/audio/*.wav (22,05 kHz, mono, 16 bit).

- industry.wav  döngü: sanayi hattı uğultusu (motor temel frekansı + harmonikler + bant sürtünmesi)
- press.wav     tek: pres darbesi (alçak gümleme + metal çınlama)
- alarm.wav     döngü: arıza ikazı (iki tonlu, yumuşak; kulak tırmalamaz)
- forklift.wav  tek: forklift motoru + geri vites bip sesi
- complete.wav  tek: parti tamamlandı (pnömatik boşaltma + çan)
"""
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

RATE = 22050
OUT = Path(__file__).resolve().parent.parent / "assets" / "audio"

import struct  # noqa: E402
import wave  # noqa: E402


def save(name, samples, gain=0.85, loop=False):
    peak = max(1e-9, max(abs(v) for v in samples))
    scale = gain / peak
    fade = int(RATE * (0.0 if loop else 0.01))
    data = [v * scale * (min(1.0, (len(samples) - i) / fade) if fade else 1.0) for i, v in enumerate(samples)]
    with wave.open(str(OUT / (name + ".wav")), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, v)) * 32767)) for v in data))


def lowpass(xs, a):
    y, out = 0.0, []
    for x in xs:
        y += a * (x - y)
        out.append(y)
    return out


def noise(n, seed):
    r = random.Random(seed)
    return [r.uniform(-1, 1) for _ in range(n)]


def loopable(xs, fade_s=0.25):
    """Uçlar çapraz geçişle birleştirilir: döngüde tık yok."""
    f = int(RATE * fade_s)
    head, body = xs[:f], xs[f:]
    for i in range(f):
        k = i / f
        body[-f + i] = body[-f + i] * (1 - k) + head[i] * k
    return body


OUT.mkdir(parents=True, exist_ok=True)

# Sanayi uğultusu: 4 sn döngü. 50 Hz şebeke motoru + 100/150 Hz harmonik, yavaş genlik dalgası,
# alçak geçirgen gürültü (havalandırma), periyodik hafif mekanik tık (rulman).
n = int(RATE * 4.25)
air = lowpass(noise(n, 3), 0.04)
hum = []
for i in range(n):
    t = i / RATE
    s = 0.55 * math.sin(2 * math.pi * 50 * t) + 0.3 * math.sin(2 * math.pi * 100 * t + 0.4)
    s += 0.12 * math.sin(2 * math.pi * 150 * t + 1.1) + 0.06 * math.sin(2 * math.pi * 330 * t)
    s *= 0.8 + 0.2 * math.sin(2 * math.pi * 0.5 * t)
    s += air[i] * 2.2
    tick = (t * 6) % 1
    s += 0.15 * math.exp(-tick * 60) * math.sin(2 * math.pi * 2100 * t)
    hum.append(s)
save("industry", loopable(hum), 0.6, loop=True)

# Pres darbesi.
n = int(RATE * 0.9)
thud = lowpass(noise(n, 9), 0.08)
press = []
for i in range(n):
    t = i / RATE
    s = 1.2 * math.sin(2 * math.pi * (70 - 30 * t) * t) * math.exp(-t / 0.12)
    s += thud[i] * 3 * math.exp(-t / 0.05)
    s += 0.35 * math.exp(-t / 0.35) * (math.sin(2 * math.pi * 820 * t) + 0.5 * math.sin(2 * math.pi * 2263 * t))
    press.append(s)
save("press", press, 0.8)

# Arıza ikazı: 2 sn döngü, 620/520 Hz yumuşak üçgen dalga.
n = int(RATE * 2.0)
alarm = []
for i in range(n):
    t = i / RATE
    f = 620 if (t % 1.0) < 0.5 else 520
    ph = (t * f) % 1
    tri = 4 * abs(ph - 0.5) - 1
    gate = min(1, (t % 0.5) / 0.02) * min(1, (0.5 - (t % 0.5)) / 0.04)
    alarm.append(tri * gate * 0.6)
save("alarm", alarm, 0.55, loop=True)

# Forklift: dizel/elektrik motor uğultusu + üç geri vites bip.
n = int(RATE * 2.6)
eng = lowpass(noise(n, 21), 0.06)
fork = []
for i in range(n):
    t = i / RATE
    rpm = 28 + 6 * math.sin(2 * math.pi * 0.7 * t)
    s = 0.5 * math.sin(2 * math.pi * rpm * t) * (0.6 + 0.4 * math.sin(2 * math.pi * rpm * 0.5 * t))
    s += eng[i] * 2.5
    env = min(1, t / 0.3) * min(1, (2.6 - t) / 0.4)
    s *= env
    beep = t - 1.2
    if 0 <= beep < 1.2 and (beep % 0.4) < 0.18:
        s += 0.45 * math.sin(2 * math.pi * 1250 * t)
    fork.append(s)
save("forklift", fork, 0.6)

# Parti tamamlandı: pnömatik "psst" + iki notalı çan.
n = int(RATE * 1.1)
hiss = noise(n, 33)
done = []
for i in range(n):
    t = i / RATE
    s = hiss[i] * 0.4 * math.exp(-t / 0.12) * (1 - math.exp(-t / 0.01))
    for start, f in ((0.15, 784.0), (0.32, 1174.7)):
        if t >= start:
            u = t - start
            s += 0.45 * math.exp(-u / 0.3) * (math.sin(2 * math.pi * f * u) + 0.35 * math.sin(2 * math.pi * 2 * f * u))
    done.append(s)
save("complete", done, 0.7)
print("ok", sorted(p.name for p in OUT.glob("*.wav")))
