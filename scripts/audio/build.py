"""FABRİKATÖR ses varlıklarını üretir: python3 scripts/audio/build.py [--only id,id]

Gereksinim (yalnız geliştirici makinesi): Python 3.11+, numpy, scipy, ffmpeg (AAC kodlayıcı).
Çıktı: assets/audio/{music,loops,sfx}/*.m4a ve assets/audio/manifest.json (kaynak + lisans).

Bütün sesler bu depodaki kodla sentezlenir; harici kayıt, sample veya ücretli servis yok.
Döngülerde dikiş testi yapılır (kodlamadan önce ve sonra): son örnek ile ilk örnek arasındaki
sıçrama dosyanın tipik örnek farkının üstündeyse veya kodlanmış dosyanın başı kaynaktan
belirgin biçimde sapıyorsa derleme durur.
"""
from __future__ import annotations

import hashlib
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from scipy.io import wavfile

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from dsp import SR, rms_db  # noqa: E402
from music import TRACKS  # noqa: E402
from sfx import LOOPS, SHOTS  # noqa: E402

ROOT = HERE.parent.parent
OUT = ROOT / "assets" / "audio"
LICENSE = "Özgün (FABRİKATÖR deposunda sentezlendi); oyunla birlikte ticari kullanım serbest, üçüncü taraf hakkı yok."
SOURCE = "scripts/audio/{module}.py → {fn}() (numpy/scipy sentezi, sample yok)"

# kind -> (klasör, kanal sayısı, AAC bit hızı)
FORMAT = {"music": ("music", 2, "96k"), "loop": ("loops", 1, "64k"), "sfx": ("sfx", 1, "64k")}


# Kodlayıcı ön dolgusu (örnek). ffmpeg'in AAC kodlayıcısı akışın ilk ~10 ms'sini bozuyor (her döngü
# başında tık). Çözüm: içerikten önce PRE örnek eklenir (döngüde döngünün sonu, efektte sessizlik),
# zaman damgaları PRE kadar geri kaydırılır; mp4 "edit list" bu kısmı oynatıcıya atlatır (iOS
# AVFoundation ve Android ExoPlayer edit list'e uyar). Böylece kodlayıcı ısınmış olarak başlar.
PRE = 2048


def to_pcm(x: np.ndarray, channels: int) -> np.ndarray:
    data = x if x.ndim == 2 or channels == 1 else np.stack([x, x], axis=1)
    if channels == 1 and data.ndim == 2:
        data = data.mean(axis=1)
    return data


def encode(x: np.ndarray, dest: Path, channels: int, bitrate: str, loop: bool):
    data = to_pcm(x, channels)
    lead = data[-PRE:] if loop else np.zeros((PRE,) + data.shape[1:])
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "in.wav"
        wavfile.write(wav, SR, (np.clip(np.concatenate([lead, data]), -1, 1) * 32767).astype(np.int16))
        dest.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            [
                "ffmpeg", "-y", "-loglevel", "error", "-i", str(wav),
                "-af", f"asetpts=PTS-{PRE}/(SR*TB)",
                "-c:a", "aac", "-b:a", bitrate, "-ac", str(channels), "-ar", str(SR),
                "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact",
                "-movflags", "+faststart", str(dest),
            ],
            check=True,
        )


def decode(path: Path, channels: int) -> np.ndarray:
    out = subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-i", str(path), "-f", "f32le", "-ac", str(channels), "-"],
        check=True, capture_output=True,
    ).stdout
    y = np.frombuffer(out, dtype=np.float32)
    return y.reshape(-1, channels) if channels > 1 else y


def verify(key: str, src: np.ndarray, dec: np.ndarray, loop: bool):
    """Kodlama sonrası: başlangıç bozulması yok, döngü dikişi sürekli."""
    m = min(len(src), len(dec))
    err = np.abs(dec[:m] - src[:m])
    err = err.max(axis=1) if err.ndim == 2 else err
    body = float(np.percentile(err, 99.9))
    start = float(err[:4096].max())
    if start > max(0.03, 3 * body):
        raise SystemExit(f"{key}: kodlama başında bozulma ({start:.3f} > {body:.3f})")
    if loop:
        # Kodlanmış dikiş, kaynağın (zaten sürekli) dikişinden en fazla kodek hata düzeyi kadar sapabilir.
        mono = dec.mean(axis=1) if dec.ndim == 2 else dec
        smono = src.mean(axis=1) if src.ndim == 2 else src
        jump = float(abs(mono[0] - mono[-1]))
        allowed = float(abs(smono[0] - smono[-1])) + 3 * body + 1e-3
        if jump > allowed:
            raise SystemExit(f"{key}: kodlanmış döngü dikişi bozuk ({jump:.4f} > {allowed:.4f})")


def seam_ok(x: np.ndarray) -> tuple[bool, float, float]:
    m = x if x.ndim == 1 else x.mean(axis=1)
    jump = float(abs(m[0] - m[-1]))
    typical = float(np.percentile(np.abs(np.diff(m)), 99))
    return jump <= typical * 1.5 + 1e-4, jump, typical


def main():
    only = set()
    if "--only" in sys.argv:
        only = set(sys.argv[sys.argv.index("--only") + 1].split(","))
    jobs = [("music", k, f, "music") for k, f in TRACKS.items()]
    jobs += [("loop", k, f, "sfx") for k, f in LOOPS.items()]
    jobs += [("sfx", k, f, "sfx") for k, f in SHOTS.items()]
    manifest_path = OUT / "manifest.json"
    manifest = json.loads(manifest_path.read_text()) if manifest_path.exists() else {"assets": {}}
    for kind, key, fn, module in jobs:
        if only and key not in only:
            continue
        folder, ch, br = FORMAT[kind]
        x = fn()
        if kind in ("music", "loop"):
            ok, jump, typical = seam_ok(x)
            if not ok:
                raise SystemExit(f"{key}: döngü dikişi bozuk (sıçrama {jump:.5f} > {typical:.5f})")
        dest = OUT / folder / f"{key}.m4a"
        loop = kind in ("music", "loop")
        encode(x, dest, ch, br, loop)
        dec = decode(dest, ch)
        verify(key, to_pcm(x, ch), dec, loop)
        frames = dec.shape[0]
        src_frames = x.shape[0]
        data = dest.read_bytes()
        manifest["assets"][key] = {
            "file": f"assets/audio/{folder}/{key}.m4a",
            "kind": kind,
            "durationMs": round(1000 * src_frames / SR),
            "decodedFrames": frames,
            "sourceFrames": src_frames,
            "channels": ch,
            "bitrate": br,
            "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(),
            "rmsDb": round(rms_db(x), 1),
            "peakDb": round(20 * float(np.log10(np.max(np.abs(x)) + 1e-12)), 1),
            "source": SOURCE.format(module=module, fn=fn.__name__),
            "license": LICENSE,
        }
        print(f"{kind:5} {key:18} {src_frames / SR:6.2f}s  {len(data) / 1024:7.1f} KB  decoded={frames} src={src_frames}", flush=True)
    manifest["generator"] = "scripts/audio/build.py"
    manifest["sampleRate"] = SR
    manifest["assets"] = dict(sorted(manifest["assets"].items()))
    manifest["totalBytes"] = sum(a["bytes"] for a in manifest["assets"].values())
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
    print("toplam", round(manifest["totalBytes"] / 1024), "KB")


if __name__ == "__main__":
    main()
