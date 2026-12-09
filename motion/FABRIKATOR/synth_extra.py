# Extends the skill's synth kit (synth_sfx.py) with sounds this ad needs, all synthesised from scratch:
# metallic ticks (gear/machine), a metal lock clank, a decelerating gear ratchet, counter rolls, sparkles and a warm pad bed.
# Usage: python3 synth_extra.py <folder>
import numpy as np, sys, os, wave
from scipy.signal import butter, sosfilt
SR = 48000
def save(name, x, folder, width=12):
    x = x / (np.abs(x).max() + 1e-9) * 0.9; s = np.stack([x, np.roll(x, width)], 1)
    w = wave.open(os.path.join(folder, name + '.wav'), 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((s * 32767).astype(np.int16).tobytes()); w.close()
def band(x, lo, hi): return sosfilt(butter(2, [lo / (SR / 2), hi / (SR / 2)], 'band', output='sos'), x)
def lp(x, f): return sosfilt(butter(2, f / (SR / 2), 'low', output='sos'), x)
def metal(f0, dur, decay, partials=(1, 2.76, 5.40, 8.93), seed=0):
    n = int(dur * SR); t = np.arange(n) / SR; rng = np.random.default_rng(seed); x = np.zeros(n)
    for k, p in enumerate(partials): x += np.sin(2 * np.pi * f0 * p * t + rng.uniform(0, 6)) * np.exp(-t / (decay / (1 + 0.6 * k))) / (1 + k * 0.7)
    click = band(rng.standard_normal(n), 3000, 12000) * np.exp(-t / 0.0015) * 0.8
    return x * np.minimum(t / 0.0004, 1) + click
def ticks(times, dur, f0, seed, decay=0.018, gain_curve=None):
    n = int(dur * SR); out = np.zeros(n)
    for i, tt in enumerate(times):
        s = metal(f0 * (1 + 0.04 * np.sin(i * 1.7)), 0.08, decay, seed=seed + i); st = int(tt * SR); m = min(len(s), n - st)
        g = gain_curve(i / max(1, len(times) - 1)) if gain_curve else 1
        if m > 0: out[st:st + m] += s[:m] * g
    return out
def main(folder):
    os.makedirs(folder, exist_ok=True)
    save('Metal Tick', metal(2400, 0.12, 0.025, seed=1), folder)
    save('Metal Tick Low', metal(1300, 0.14, 0.03, seed=2), folder)
    n = int(1.1 * SR); t = np.arange(n) / SR
    clank = metal(190, 1.1, 0.35, partials=(1, 2.41, 4.07, 6.30, 8.60), seed=3) + np.sin(2 * np.pi * np.cumsum(np.linspace(110, 48, n)) / SR) * np.exp(-t / 0.22) * 1.4
    save('Metal Lock Clank', clank, folder)
    # gear ratchet: fast ticks slowing down into the lock (last tick at the end)
    k = np.linspace(0, 1, 22); times = 1.05 * (1 - (1 - k) ** 2.2); times = times - times[0]
    save('Gear Ratchet Decel', ticks(times, 1.2, 1900, 10, gain_curve=lambda u: 0.45 + 0.55 * u), folder)
    # counter roll: quick ticks that slow down as the number settles
    k = np.linspace(0, 1, 18); times = 1.0 * (1 - (1 - k) ** 2.6)
    save('Counter Roll', ticks(times, 1.15, 3200, 40, decay=0.008, gain_curve=lambda u: 0.5 + 0.5 * u), folder)
    # sparkle: tiny high crackles
    n = int(0.7 * SR); rng = np.random.default_rng(7); sp = np.zeros(n)
    for i in range(28):
        st = int(rng.uniform(0, 0.45) * SR); m = int(0.012 * SR); sp[st:st + m] += band(rng.standard_normal(m), 5000, 14000) * np.exp(-np.arange(m) / (0.002 * SR)) * rng.uniform(0.3, 1)
    sp += band(rng.standard_normal(n), 6000, 12000) * np.exp(-np.arange(n) / (0.15 * SR)) * 0.15
    save('Sparkle', sp, folder)
    # warm pad: F major 9 voicing, detuned sines, slow swell, low-passed
    n = int(8 * SR); t = np.arange(n) / SR; pad = np.zeros(n)
    for f in (87.31, 130.81, 174.61, 220.00, 261.63, 329.63, 392.00):
        for d in (-0.6, 0.6): pad += np.sin(2 * np.pi * (f + d) * t + f) / (1 + f / 300)
    pad = lp(pad * (0.85 + 0.15 * np.sin(2 * np.pi * 0.25 * t)), 1800)
    save('Warm Pad Bed', pad, folder, width=240)
    print('Wrote the extra kit to', folder)
main(sys.argv[1])
