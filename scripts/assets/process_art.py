#!/usr/bin/env python3
"""Higgsfield sayfalarını (ızgara düzeni) oyun varlıklarına böler ve mobil için küçültür.
Kullanım: python3 scripts/assets/process_art.py <ham-sayfa-klasörü>
Girdi dosyaları: hero.png buildings_cut.png finance.png products1.png products2.png vignettes.png
Çıktı: assets/brand/hero-factory.jpg, assets/art/*, assets/products/*"""
import sys, os
from PIL import Image
import numpy as np

SRC = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
A = os.path.join(ROOT, "assets")

def load(n):
    return Image.open(os.path.join(SRC, n)).convert("RGBA")

def cells(im, cols, rows):
    w, h = im.size
    for r in range(rows):
        for c in range(cols):
            yield r * cols + c, im.crop((c * w // cols, r * h // rows, (c + 1) * w // cols, (r + 1) * h // rows))

def trim_fit(cell, size, pad=0.04, thr=24):
    a = np.array(cell)[:, :, 3]
    ys, xs = np.where(a > thr)
    if len(xs) == 0:
        return None
    box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    obj = cell.crop(box)
    inner = int(size * (1 - 2 * pad))
    s = min(inner / obj.width, inner / obj.height)
    obj = obj.resize((max(1, round(obj.width * s)), max(1, round(obj.height * s))), Image.LANCZOS)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.alpha_composite(obj, ((size - obj.width) // 2, (size - obj.height) // 2))
    return out

def save_png(im, path):
    """WebP (alfa kanallı, kayıplı q85): PNG'ye göre ~4 kat küçük; iOS 14+ ve Android yerel çözer."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, quality=85, method=6)
    return os.path.getsize(path)

total = 0
def emit(sheet, cols, rows, names, outdir, size):
    global total
    im = load(sheet)
    for i, cell in cells(im, cols, rows):
        if i >= len(names) or names[i] is None:
            continue
        out = trim_fit(cell, size)
        assert out is not None, (sheet, i)
        n = save_png(out, os.path.join(outdir, names[i] + ".webp"))
        total += n
        print(f"{outdir.replace(ROOT + '/', '')}/{names[i]}.webp {n // 1024} KB")

emit("buildings_cut.png", 4, 2, ["furniture", "textile", "plastics", "food", "metal", "building", "electronics", "automotive"],
     os.path.join(A, "art", "buildings"), 448)
emit("finance.png", 3, 2, ["cash", "crate", "gold", "vault", "chest", "bank"], os.path.join(A, "art", "finance"), 320)
emit("products1.png", 4, 3, ["chair", "table", "shelf", "board", "kit", "textile-material", "textile-product", "plastics-material",
                              "plastics-product", "food-material", "food-product"], os.path.join(A, "products"), 320)
emit("products2.png", 4, 2, ["metal-material", "metal-product", "building-material", "building-product", "electronics-material",
                              "electronics-product", "automotive-material", "automotive-product"], os.path.join(A, "products"), 320)

# 2x2 başlık sahneleri: ince ayırıcı çizgiyi kırp, JPEG.
v = Image.open(os.path.join(SRC, "vignettes.png")).convert("RGB")
w, h = v.size
m = 10
for (name, c, r) in [("bank", 0, 0), ("exchange", 1, 0), ("supply", 0, 1), ("office", 1, 1)]:
    t = v.crop((c * w // 2 + m, r * h // 2 + m, (c + 1) * w // 2 - m, (r + 1) * h // 2 - m)).resize((720, 720), Image.LANCZOS)
    p = os.path.join(A, "art", "banners", name + ".jpg")
    os.makedirs(os.path.dirname(p), exist_ok=True)
    t.save(p, quality=80, optimize=True, progressive=True)
    total += os.path.getsize(p)
    print("banner", name, os.path.getsize(p) // 1024, "KB")

# Açılış görseli.
hero = Image.open(os.path.join(SRC, "hero.png")).convert("RGB")
hero = hero.resize((1080, round(1080 * hero.height / hero.width)), Image.LANCZOS)
p = os.path.join(A, "brand", "hero-factory.jpg")
hero.save(p, quality=82, optimize=True, progressive=True)
total += os.path.getsize(p)
print("hero", hero.size, os.path.getsize(p) // 1024, "KB")
print("toplam", total // 1024, "KB")
