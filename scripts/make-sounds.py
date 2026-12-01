"""Oyun ses efektlerini prosedürel olarak üretir (özgün, lisans gerektirmez).
Kullanım: python3 scripts/make-sounds.py  -> assets/audio/*.wav (22,05 kHz, mono, 16 bit)."""
import math
import struct
import wave
from pathlib import Path

RATE = 22050
OUT = Path(__file__).resolve().parent.parent / "assets" / "audio"


def env(t, attack, decay):
    return min(1.0, t / attack) * math.exp(-t / decay) if attack > 0 else math.exp(-t / decay)


def tone(freq, length, attack=0.004, decay=0.12, harmonics=((1, 1.0),), vol=0.5, bend=0.0):
    n = int(RATE * length)
    out = []
    phase = [0.0] * len(harmonics)
    for i in range(n):
        t = i / RATE
        f = freq * (1 + bend * t)
        s = 0.0
        for k, (mult, amp) in enumerate(harmonics):
            phase[k] += 2 * math.pi * f * mult / RATE
            s += amp * math.sin(phase[k])
        out.append(vol * env(t, attack, decay) * s)
    return out


def noise_click(length=0.03, vol=0.35, seed=7):
    x = seed
    out = []
    for i in range(int(RATE * length)):
        x = (1103515245 * x + 12345) & 0x7FFFFFFF
        out.append(vol * ((x / 0x7FFFFFFF) * 2 - 1) * math.exp(-i / (RATE * 0.006)))
    return out


def mix(*tracks):
    """(başlangıç_sn, örnekler) çiftlerini üst üste koyar."""
    n = max(int(start * RATE) + len(s) for start, s in tracks)
    out = [0.0] * n
    for start, s in tracks:
        o = int(start * RATE)
        for i, v in enumerate(s):
            out[o + i] += v
    return out


def save(name, samples, gain=0.9):
    peak = max(1e-9, max(abs(v) for v in samples))
    scale = gain / peak
    tail = int(RATE * 0.01)
    data = [v * scale * (min(1.0, (len(samples) - i) / tail)) for i, v in enumerate(samples)]
    with wave.open(str(OUT / (name + ".wav")), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, v)) * 32767)) for v in data))


METAL = ((1, 1.0), (2.76, 0.35), (5.4, 0.12))
BELL = ((1, 1.0), (2, 0.4), (3, 0.18), (4.2, 0.08))

OUT.mkdir(parents=True, exist_ok=True)
# Dokunma: kısa, mekanik tık.
save("tap", mix((0, noise_click(0.025, 0.4)), (0, tone(1800, 0.04, 0.001, 0.008, METAL, 0.3))), 0.55)
# Üretim başladı: makine kolu iki kademeli "ka-çunk" + yükselen ton.
save("start", mix((0, noise_click(0.03, 0.5, 3)), (0, tone(196, 0.22, 0.003, 0.08, METAL, 0.6)),
                  (0.09, noise_click(0.03, 0.4, 11)), (0.09, tone(294, 0.3, 0.003, 0.12, METAL, 0.5, 0.25))), 0.8)
# Başarı: iki notalı temiz çan (beşli aralık).
save("success", mix((0, tone(659.3, 0.5, 0.004, 0.18, BELL, 0.5)), (0.11, tone(987.8, 0.7, 0.004, 0.25, BELL, 0.5))), 0.75)
# Para: metalik, kısa çift ping.
save("coin", mix((0, tone(1318.5, 0.25, 0.002, 0.07, BELL, 0.5)), (0.07, tone(1975.5, 0.35, 0.002, 0.1, BELL, 0.45))), 0.7)
# Seviye/yeni hat: yükselen dört nota.
save("levelup", mix(*[(i * 0.09, tone(f, 0.6, 0.004, 0.22, BELL, 0.45)) for i, f in enumerate((523.3, 659.3, 784.0, 1046.5))]), 0.8)
# Uyarı: iki alçak darbe.
save("warning", mix((0, tone(330, 0.18, 0.005, 0.07, METAL, 0.6)), (0.17, tone(330, 0.2, 0.005, 0.08, METAL, 0.6))), 0.75)
# Hata: alçak, kısa vızıltı (kare dalga yaklaşımı).
save("error", tone(146.8, 0.28, 0.005, 0.1, ((1, 1.0), (3, 0.33), (5, 0.2), (7, 0.14)), 0.6), 0.7)
print("ok", sorted(p.name for p in OUT.glob("*.wav")))
