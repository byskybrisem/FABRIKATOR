"""Araçlar: forklift, transpalet, kapalı kasa kamyon, açık kasa (sal) kamyon.

Hepsi orijinde, ilerleme yönü Blender +x. Tekerlekler `*.wheel` düğümü (aks Blender Y; motor
tekerleği Y etrafında döndürür). Forklift: `mast` (düşey kaldırma) > `forks` (çatal, mast'ın çocuğu);
`load` işareti çatal üstündeki yük merkezi (motor paleti çatal düğümüne 0,55 m önde bağlar).
Kamyon: `cargo` işareti yük tabanının ortası. Kurgusal, logosuz renkler.
"""
import math

import kit

LIVERY = "teal"


def wheel(a, name, at, r, w, rim="grey_light", hub="steel_dark", seg=14, dual=False):
    """Lastik + jant + göbek: ayrı düğüm (aks Y)."""
    p = a.part(name, at)
    x, y, z = at
    a.cyl(r, w, at, "rubber", axis="Y", seg=seg, part=p)
    side = 1 if y > 0 else -1
    a.cyl(r * 0.62, w + 0.02, at, rim, axis="Y", seg=seg, part=p)
    a.cyl(r * 0.25, w + 0.05, at, hub, axis="Y", seg=8, part=p)
    for k in range(2 if r > 0.3 else 0):
        a.box((r * 0.9, 0.012, 0.05), (x, y + side * (w / 2 + 0.012), z), hub, bevel=0,
              rot=(0, k * math.pi / 2, 0), part=p, lod=1)
    return p


def forklift():
    a = kit.Asset("forklift", ground=True)
    Y = "yellow"
    # Şasi ve gövde.
    a.box((1.75, 1.0, 0.42), (-0.15, 0, 0.42), Y, bevel=0.04, seg=2)
    a.box((1.5, 1.06, 0.08), (-0.1, 0, 0.66), "black", bevel=0.01)  # basamak/zemin
    # Karşı ağırlık (arka, yuvarlatılmış).
    a.box((0.55, 1.1, 0.75), (-0.95, 0, 0.62), "iron", bevel=0.12, seg=2)
    a.box((0.3, 0.9, 0.08), (-1.18, 0, 1.0), "black", bevel=0.02)
    for sy in (-0.35, 0.35):
        a.cyl(0.05, 0.04, (-1.23, sy, 0.75), "led_red", axis="X", seg=8)  # stop lambaları
    # Motor kaputu + koltuk.
    a.box((0.8, 0.9, 0.3), (-0.45, 0, 0.82), Y, bevel=0.06, seg=2)
    a.box((0.45, 0.5, 0.1), (-0.4, 0, 1.02), "black", bevel=0.04, seg=2)
    a.box((0.12, 0.5, 0.5), (-0.62, 0, 1.28), "black", bevel=0.05, seg=2, rot=(0, -0.15, 0))
    # Direksiyon kolonu + direksiyon simidi + gösterge.
    a.box((0.2, 0.3, 0.5), (0.2, 0, 0.9), Y, bevel=0.04)
    a.cyl(0.03, 0.4, (0.15, 0, 1.2), "black", seg=8, rot=(0, -0.5, 0))
    a.lathe([(0.15, -0.015), (0.17, 0.0), (0.15, 0.015), (0.13, 0.0)], (0.06, 0, 1.38), "black", seg=16,
            rot=(0, -0.5, 0))
    a.box((0.08, 0.2, 0.08), (0.28, 0, 1.17), "screen", bevel=0.01)
    for k, sy in enumerate((-0.12, -0.04, 0.04)):
        a.cyl(0.012, 0.25, (0.32, sy, 1.25), "black", seg=4, rot=(0, -0.3, 0), lod=1)  # kumanda kolları
    # Koruyucu tavan (4 dikme + ızgara).
    for x in (-0.75, 0.35):
        for sy in (-0.45, 0.45):
            lean = 0.12 if x > 0 else 0.0
            a.box((0.06, 0.06, 1.45), (x - lean / 2, sy, 1.42), "black", bevel=0, rot=(0, -lean, 0))
    a.box((1.2, 1.0, 0.06), (-0.2, 0, 2.16), "black", bevel=0.01)
    for k in range(5):
        a.box((1.1, 0.03, 0.04), (-0.2, -0.36 + k * 0.18, 2.2), Y, bevel=0, lod=1 if k % 2 else 0)
    # İkaz tepe lambası + farlar.
    a.cyl(0.07, 0.04, (-0.6, 0, 2.21), "black", seg=10)
    a.cyl(0.06, 0.1, (-0.6, 0, 2.28), "led_amber", seg=10)
    for sy in (-0.42, 0.42):
        a.box((0.06, 0.1, 0.08), (0.38, sy, 1.9), "lamp", bevel=0.01)
    # Tekerlekler: ön (yük) büyük, arka (yön) küçük.
    for sy, n in ((0.42, "l"), (-0.42, "r")):
        wheel(a, f"f{n}.wheel", (0.42, sy, 0.3), 0.3, 0.24)
        wheel(a, f"r{n}.wheel", (-0.85, sy * 1.0, 0.22), 0.22, 0.18)
    for sy in (-0.55, 0.55):
        a.box((0.75, 0.08, 0.05), (0.42, sy, 0.62), "black", bevel=0.01)  # çamurluk
    # Asansör direği (mast): iki dikme + traversler + kaldırma silindiri + zincir.
    mx = 0.72
    p = a.part("mast", (mx, 0, 0.1))
    for sy in (-0.32, 0.32):
        a.box((0.1, 0.1, 2.05), (mx, sy, 1.1), "steel_dark", bevel=0.01, part=p)
        a.box((0.06, 0.06, 2.0), (mx + 0.02, sy * 0.78, 1.1), "steel_dark", bevel=0, part=p, lod=1)
    for z in (0.25, 1.15, 2.1):
        a.box((0.1, 0.74, 0.08), (mx, 0, z), "steel_dark", bevel=0.005, part=p)
    a.cyl(0.06, 1.7, (mx - 0.06, 0, 1.0), "chrome", seg=10, part=p)
    a.cyl(0.08, 0.3, (mx - 0.06, 0, 0.3), "steel_dark", seg=10, part=p)
    for sy in (-0.15, 0.15):
        a.box((0.02, 0.03, 1.8), (mx + 0.07, sy, 1.05), "black", bevel=0, part=p, lod=1)
    # Çatal taşıyıcı + çatallar (mast'ın çocuğu). Pivot: çatal topuğu, bıçak üstü - 0,05.
    fx, fz = mx + 0.1, 0.06
    a.part("forks", (fx, 0, fz), parent="mast")
    a.box((0.06, 0.95, 0.42), (fx + 0.02, 0, fz + 0.32), "steel_dark", bevel=0.01, part="forks")
    for z in (0.18, 0.48):
        a.box((0.08, 1.0, 0.06), (fx + 0.04, 0, fz + z), "black", bevel=0.005, part="forks")
    a.box((0.05, 0.9, 0.55), (fx + 0.02, 0, fz + 0.95), "black", bevel=0, part="forks", lod=1)  # yük sırtlığı
    for sy in (-0.28, 0.28):
        a.box((0.05, 0.11, 0.6), (fx + 0.06, sy, fz + 0.3), "iron", bevel=0.005, part="forks")
        a.box((1.1, 0.11, 0.045), (fx + 0.6, sy, fz + 0.025), "iron", bevel=0.005, part="forks")
        a.box((0.12, 0.11, 0.02), (fx + 1.13, sy, fz + 0.012), "iron", bevel=0, part="forks", rot=(0, 0.15, 0),
              lod=1)
    a.marker("load", (fx + 0.55, 0, fz + 0.05))
    return kit.finish(a, lod_min_tris=900)


def palletjack():
    a = kit.Asset("palletjack", ground=True)
    # Sürüş ünitesi (arka gövde) + tiller kolu.
    a.box((0.45, 0.72, 0.75), (-0.2, 0, 0.45), "orange", bevel=0.06, seg=2)
    a.box((0.47, 0.74, 0.08), (-0.2, 0, 0.1), "black", bevel=0.01)
    a.box((0.3, 0.6, 0.06), (-0.22, 0, 0.85), "black", bevel=0.02)
    a.cyl(0.03, 0.85, (-0.55, 0, 0.85), "black", seg=8, rot=(0, -0.55, 0))
    a.box((0.12, 0.4, 0.1), (-0.78, 0, 1.2), "black", bevel=0.03)
    a.box((0.06, 0.08, 0.04), (-0.78, 0, 1.27), "led_green", bevel=0)
    # Kaldırma çatalı (hafif kalkar) + yük tekerlekleri.
    a.part("forks", (0.05, 0, 0.04))
    a.box((0.1, 0.62, 0.55), (0.05, 0, 0.35), "steel_dark", bevel=0.01, part="forks")
    for sy in (-0.2, 0.2):
        a.box((1.15, 0.16, 0.06), (0.65, sy, 0.065), "steel_dark", bevel=0.01, part="forks")
        a.box((0.15, 0.16, 0.03), (1.25, sy, 0.05), "steel_dark", bevel=0, rot=(0, 0.2, 0), part="forks")
    a.marker("load", (0.6, 0, 0.1))
    wheel(a, "drive.wheel", (-0.2, 0.0, 0.12), 0.12, 0.08, rim="orange")
    for sy, n in ((0.3, "l"), (-0.3, "r")):
        wheel(a, f"c{n}.wheel", (-0.25, sy, 0.06), 0.06, 0.05, rim="black")
        wheel(a, f"f{n}.wheel", (1.1, sy * 0.67, 0.04), 0.04, 0.12, rim="grey")
    return kit.finish(a, lod_min_tris=600)


def cab(a, x0, color, trim="white"):
    """Kabin (tek kat, burunsuz): gövde, ön cam, yan camlar, ızgara, tampon, farlar, aynalar, rüzgârlık."""
    L, W, H = 2.1, 2.45, 2.0
    cx = x0 + L / 2
    z0 = 1.05
    a.box((L, W, H), (cx, 0, z0 + H / 2), color, bevel=0.1, seg=2)
    a.box((0.04, W - 0.3, 0.95), (x0 + L + 0.005, 0, z0 + 1.38), "glass_dark", bevel=0, rot=(0, -0.08, 0))
    for sy in (-1, 1):
        a.box((0.9, 0.03, 0.7), (x0 + L - 0.55, sy * (W / 2 + 0.005), z0 + 1.4), "glass_dark", bevel=0)
        a.box((0.03, 0.03, 0.9), (x0 + L - 0.1, sy * (W / 2 + 0.01), z0 + 1.0), "black", bevel=0, lod=1)  # kapı derzi
        a.box((0.03, 0.03, 0.9), (x0 + L - 1.05, sy * (W / 2 + 0.01), z0 + 1.0), "black", bevel=0, lod=1)
        a.box((0.2, 0.04, 0.03), (x0 + L - 0.35, sy * (W / 2 + 0.02), z0 + 1.0), "chrome", bevel=0, lod=1)
        # Ayna kolu + ayna.
        a.box((0.04, 0.3, 0.04), (x0 + L - 0.05, sy * (W / 2 + 0.15), z0 + 1.7), "black", bevel=0)
        a.box((0.06, 0.18, 0.4), (x0 + L - 0.05, sy * (W / 2 + 0.3), z0 + 1.5), "black", bevel=0.02)
        # Basamaklar.
        for k in range(2):
            a.box((0.45, 0.25, 0.05), (x0 + L - 0.55, sy * (W / 2 - 0.05), 0.55 + k * 0.35), "steel_dark", bevel=0)
    # Livre bandı (logosuz), ızgara, tampon, farlar, sinyaller.
    a.box((L - 0.2, W + 0.01, 0.18), (cx - 0.05, 0, z0 + 0.75), trim, bevel=0)
    a.box((0.04, 1.4, 0.55), (x0 + L + 0.01, 0, z0 + 0.45), "black", bevel=0.01)
    for k in range(4):
        a.box((0.05, 1.3, 0.03), (x0 + L + 0.02, 0, z0 + 0.25 + k * 0.12), "steel_dark", bevel=0, lod=1)
    a.box((0.25, W + 0.05, 0.35), (x0 + L + 0.08, 0, 0.75), "grey", bevel=0.04)
    for sy in (-1, 1):
        a.box((0.06, 0.32, 0.16), (x0 + L + 0.2, sy * 0.92, 0.82), "lamp", bevel=0.01)
        a.box((0.06, 0.12, 0.1), (x0 + L + 0.2, sy * 1.12, 0.82), "led_amber", bevel=0)
    # Tavan rüzgârlığı + tepe lambaları.
    a.prism([(0.0, 0.0), (1.3, 0.0), (1.3, 0.1), (0.2, 0.55), (0.0, 0.55)], W - 0.2, (x0 + 0.5, 0, z0 + H),
            color, axis="Y", bevel=0.03)
    for sy in (-0.6, -0.2, 0.2, 0.6):
        a.box((0.04, 0.1, 0.06), (x0 + 1.75, sy, z0 + H + 0.08), "led_amber", bevel=0, lod=1)
    # Egzoz bacası (kabin arkası).
    a.cyl(0.06, 1.6, (x0 - 0.08, -0.95, z0 + 1.3), "chrome", seg=8)


def chassis(a, x_front, length, axles, color="black"):
    """Şasi kirişleri, çamurluklar, yakıt deposu, yan koruma, arka tampon + tekerlekler."""
    for sy in (-0.45, 0.45):
        a.box((length, 0.12, 0.28), (x_front - length / 2, sy, 0.92), color, bevel=0.01)
    for (ax, name, dual) in axles:
        for sy, n in ((1.02, "l"), (-1.02, "r")):
            wheel(a, f"{name}{n}.wheel", (ax, sy * (0.98 if dual else 1.0), 0.5), 0.5, 0.42 if dual else 0.3)
            a.box((0.95, 0.4 if dual else 0.35, 0.04), (ax, sy * 1.0, 1.04), "black", bevel=0.01, lod=0 if dual
                  else 1)
    a.cyl(0.28, 0.9, (x_front - 2.6, -0.85, 0.75), "alu", axis="X", seg=12)  # yakıt deposu
    a.box((0.5, 0.45, 0.45), (x_front - 2.6, 0.85, 0.75), "black", bevel=0.02)  # akü kutusu
    for sy in (-1, 1):
        a.box((2.2, 0.04, 0.06), (x_front - 4.3, sy * 1.17, 0.65), "grey_light", bevel=0)
        a.box((2.2, 0.04, 0.06), (x_front - 4.3, sy * 1.17, 0.4), "grey_light", bevel=0, lod=1)
    a.box((0.12, 2.3, 0.15), (x_front - length + 0.05, 0, 0.55), "grey", bevel=0.01)
    a.hazard(2.2, (x_front - length - 0.005, 0, 0.55), axis="Y", w=0.15, h=0.012, stripes=8)


def truck_box():
    a = kit.Asset("truck_box", ground=True)
    xf = 4.3
    cab(a, xf - 2.1 - 0.15, "white", trim=LIVERY)
    chassis(a, xf - 0.2, 8.25, [(3.25, "f", False), (-1.9, "m", True), (-3.25, "b", True)])
    # Kapalı kasa (6,4 m): gövde, köşe profilleri, yan nervürler, arka kapılar, stop lambaları.
    bx0, bx1 = -4.3, 2.0
    L = bx1 - bx0
    cx = (bx0 + bx1) / 2
    zf = 1.22
    a.box((L, 2.5, 0.12), (cx, 0, zf - 0.06), "steel_dark", bevel=0.005)
    a.box((L, 2.48, 2.55), (cx, 0, zf + 1.275), "grey_light", bevel=0.03)
    for sy in (-1, 1):
        for sz in (zf + 0.03, zf + 2.52):
            a.box((L + 0.02, 0.06, 0.08), (cx, sy * 1.24, sz), "alu", bevel=0)
        n = 9
        for k in range(1, n):
            a.box((0.04, 0.02, 2.4), (bx0 + k * L / n, sy * 1.245, zf + 1.27), "white", bevel=0, lod=1)
        a.box((L * 0.7, 0.02, 0.35), (cx + 0.4, sy * 1.245, zf + 1.9), LIVERY, bevel=0)  # logosuz şerit
    for sy in (-1, 1):
        a.box((0.08, 0.08, 2.6), (bx0, sy * 1.22, zf + 1.28), "alu", bevel=0)
        a.box((0.08, 0.08, 2.6), (bx1, sy * 1.22, zf + 1.28), "alu", bevel=0)
    a.box((0.03, 0.02, 2.4), (bx0 - 0.01, 0, zf + 1.27), "steel_dark", bevel=0)  # kapı ortası
    for sy in (-0.6, 0.6):
        a.cyl(0.015, 2.3, (bx0 - 0.04, sy, zf + 1.27), "chrome", seg=6, lod=1)  # kilit çubukları
        for z in (zf + 0.4, zf + 2.2):
            a.box((0.04, 0.12, 0.08), (bx0 - 0.03, sy * 1.85, z), "steel_dark", bevel=0, lod=1)  # menteşe
    for sy in (-1, 1):
        a.box((0.05, 0.25, 0.12), (bx0 - 0.02, sy * 0.95, 0.65), "led_red", bevel=0)
        a.box((0.05, 0.1, 0.12), (bx0 - 0.02, sy * 0.7, 0.65), "led_amber", bevel=0)
    a.marker("cargo", (cx, 0, zf))
    return kit.finish(a, lod_min_tris=1200)


def truck_flat():
    a = kit.Asset("truck_flat", ground=True)
    xf = 4.3
    cab(a, xf - 2.1 - 0.15, "blue", trim="white")
    chassis(a, xf - 0.2, 8.25, [(3.25, "f", False), (-1.9, "m", True), (-3.25, "b", True)])
    bx0, bx1 = -4.3, 2.0
    L = bx1 - bx0
    cx = (bx0 + bx1) / 2
    zf = 1.22
    a.box((L, 2.5, 0.14), (cx, 0, zf - 0.07), "wood_dark", bevel=0.005)  # ahşap taban
    for k in range(1, 12):
        a.box((L, 0.012, 0.01), (cx, -1.25 + k * 2.5 / 12, zf + 0.002), "wood", bevel=0, lod=1)
    for sy in (-1, 1):
        a.box((L, 0.06, 0.2), (cx, sy * 1.25, zf - 0.08), "grey", bevel=0.005)  # yan kenar
        for k in range(5):
            a.box((0.07, 0.07, 0.5), (bx0 + 0.3 + k * (L - 0.6) / 4, sy * 1.23, zf + 0.25), "steel_dark", bevel=0)
    # Ön koruma panosu (ızgaralı).
    a.box((0.1, 2.5, 1.2), (bx1 - 0.05, 0, zf + 0.6), "grey", bevel=0.01)
    for k in range(5):
        a.box((0.12, 2.3, 0.04), (bx1 - 0.05, 0, zf + 0.2 + k * 0.2), "steel_dark", bevel=0, lod=1)
    for sy in (-1, 1):
        a.box((0.05, 0.25, 0.12), (bx0 - 0.02, sy * 0.95, 0.65), "led_red", bevel=0)
        for kx in (bx0 + 0.4, bx1 - 0.5):
            a.box((0.1, 0.06, 0.06), (kx, sy * 1.1, zf + 0.03), "yellow", bevel=0, lod=1)  # twist-lock
    a.marker("cargo", (cx, 0, zf))
    return kit.finish(a, lod_min_tris=1200)


def build():
    return [forklift(), palletjack(), truck_box(), truck_flat()]
