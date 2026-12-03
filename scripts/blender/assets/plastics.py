"""Plastik: enjeksiyon kalıphanesi. Hammadde granül, ürün plastik kasa.

Kimlik: beyaz-açık gri nervürlü sandviç panel, tek eğimli (shed) çatı ve gün ışığı bandı,
dışarıda granül siloları + pnömatik taşıma hattı (arka şerit), kalıp soğutma çilleri (sol şerit).
Makine: yatay enjeksiyon presi (Enjeksiyon presi). Animasyon düğümleri: inj.spinx (vida tahriki),
mould.clamp (hareketli plaka + kalıp yarısı), robot.slide (kasa alıcı robot arabası),
out.belt (çıkış bandı), andon.lamp_* (andon).
Teknoloji 2: kırıcı (granülatör, gran.spinx) + kalıp ısıtma üniteleri.
Teknoloji 3: kasa istifleme hücresi (stack.lift) + görüntü kontrol tüneli.
"""
import math

import kit
from _hall import X0, X1, Y0, Y1, hall
from _props import belt_lite, crate, floor_zone, guard, hmi, hopper, motor_lite, rack_lite, roller_lite, silo

DEPS = ["_hall.py", "_props.py"]
S = "plastics"

BODY = "white"
ACC = "plastic_blue"


def press(a, y=3.4):
    """Yatay enjeksiyon presi: enjeksiyon ünitesi (sol) -> kalıp -> kapama ünitesi (sağ)."""
    # --- Gövde (yatak): enjeksiyon tarafı yüksek, kapama tarafı alçak.
    a.box((3.3, 1.3, 0.95), (-1.6, y, 0.52), BODY, bevel=0.04, seg=2)
    a.box((3.0, 1.34, 0.12), (-1.6, y, 0.1), ACC, bevel=0.01)
    a.box((2.95, 1.3, 0.85), (1.45, y, 0.47), BODY, bevel=0.04, seg=2)
    a.box((2.95, 1.34, 0.12), (1.45, y, 0.1), ACC, bevel=0.01)
    for x in (-2.7, -1.6, -0.5, 0.6, 1.6, 2.5):
        a.box((0.012, 0.01, 0.62), (x, y - 0.656, 0.55), "grey_light", bevel=0, lod=1)  # kapak derzleri
    for x in (-2.15, -1.05):
        a.box((0.03, 0.02, 0.1), (x + 0.42, y - 0.66, 0.62), "steel_dark", bevel=0, lod=1)
    # Yan havalandırma panjuru ve hidrolik ünite (arka yüz).
    for k in range(5):
        a.box((0.7, 0.01, 0.03), (-2.4, y - 0.656, 0.3 + k * 0.07), "grey", bevel=0, lod=1)
    a.box((1.2, 0.35, 0.55), (-1.2, y + 0.82, 0.3), "grey", bevel=0.02)
    motor_lite(a, (-0.3, y + 0.85, 0.32), axis="X", r=0.15, l=0.4, color=ACC)
    # --- Enjeksiyon ünitesi: kızak, taşıyıcı, enjeksiyon silindirleri.
    zc = 1.36
    for sy in (-0.32, 0.32):
        a.box((2.6, 0.08, 0.06), (-1.55, y + sy, 1.02), "steel_dark", bevel=0.005)
    a.box((0.55, 0.9, 0.62), (-2.75, y, zc), BODY, bevel=0.04, seg=2)  # taşıyıcı (hidromotor yuvası)
    a.box((0.56, 0.92, 0.08), (-2.75, y, zc + 0.24), ACC, bevel=0.01)
    a.cyl(0.17, 0.3, (-3.15, y, zc), "grey", axis="X", seg=18, bevel=0.01)  # hidromotor
    a.cyl(0.12, 0.06, (-3.33, y, zc), "steel_dark", axis="X", seg=18)
    for sy in (-0.3, 0.3):
        a.cyl(0.07, 1.5, (-1.75, y + sy, zc + 0.05), "chrome", axis="X", seg=12)
        a.cyl(0.11, 0.5, (-2.25, y + sy, zc + 0.05), "grey", axis="X", seg=14)
    # Vida tahriki: açıkta kalan vida gövdesi + kavrama (X etrafında döner).
    p = a.part("inj.spinx", (-2.27, y, zc))
    a.cyl(0.05, 0.44, (-2.27, y, zc), "chrome", axis="X", seg=12, part=p)
    for k in range(5):
        a.cyl(0.095, 0.018, (-2.45 + k * 0.09, y, zc), "steel", axis="X", seg=14, part=p,
              rot=(0.35 * (1 if k % 2 else -1), 0, 0))
    a.cyl(0.13, 0.06, (-2.5, y, zc), "steel_dark", axis="X", seg=6, part=p)
    # Besleme boğazı, kurutucu huni, vakum yükleyici.
    a.box((0.32, 0.42, 0.3), (-1.92, y, zc), "steel_dark", bevel=0.02)
    a.cyl(0.05, 0.2, (-1.92, y, zc + 0.25), "steel", seg=10)
    a.lathe([(0.06, 1.75), (0.3, 2.05), (0.3, 2.95), (0.26, 3.0), (0.0, 3.0)], (-1.92, y, 0), "alu", seg=20)
    a.cyl(0.31, 0.06, (-1.92, y, 2.12), ACC, seg=20)
    a.cyl(0.31, 0.06, (-1.92, y, 2.9), ACC, seg=20)
    a.lathe([(0.0, 3.0), (0.17, 3.0), (0.17, 3.38), (0.1, 3.48), (0.0, 3.48)], (-1.92, y, 0), "grey_light", seg=16)
    a.box((0.22, 0.2, 0.3), (-1.92, y + 0.36, 2.45), "grey", bevel=0.02)  # kurutucu ısıtıcı kutusu
    a.cyl(0.03, 0.4, (-1.92, y + 0.29, 2.2), "copper", seg=8, lod=1)
    # Silodan gelen granül hortumu (yükleyiciden duvara).
    a.tube([(-1.92, y, 3.47), (-1.92, y + 0.1, 3.8), (-1.92, Y1 - 0.3, 3.9)], 0.04, "plastic_white", seg=8)
    # Isıtıcı bantlı kovan ve meme.
    a.cyl(0.1, 1.9, (-0.85, y, zc), "steel", axis="X", seg=14)
    for k in range(6):
        a.cyl(0.145, 0.14, (-1.55 + k * 0.26, y, zc), "copper" if k % 2 else "steel_dark", axis="X", seg=12)
    a.box((1.5, 0.36, 0.04), (-0.95, y, zc + 0.2), "grey_light", bevel=0.005, lod=1)  # ısı kalkanı
    a.cyl(0.05, 0.18, (0.03, y, zc), "steel_dark", axis="X", seg=10, r2=0.03)
    a.tube([(-1.5, y - 0.15, zc + 0.15), (-1.5, y - 0.4, zc + 0.15), (-1.5, y - 0.6, 0.95)], 0.02, "cable", seg=6,
           lod=1)
    # --- Kapama ünitesi: sabit plaka, kalıp, hareketli plaka (clamp), arka plaka, kolonlar.
    zp = 1.62
    a.box((0.3, 1.3, 1.42), (0.22, y, zp), "grey", bevel=0.03, seg=2)
    a.box((0.32, 0.5, 0.5), (0.22, y, zp), ACC, bevel=0.01)
    a.box((0.28, 1.0, 0.9), (0.52, y, zp), "steel", bevel=0.015)  # sabit kalıp yarısı
    a.box((0.06, 0.9, 0.8), (0.69, y, zp), "steel_dark", bevel=0.005)
    a.box((0.3, 1.28, 1.4), (2.62, y, zp), "grey", bevel=0.03, seg=2)
    a.cyl(0.2, 0.5, (2.95, y, zp), "grey", axis="X", seg=18, bevel=0.01)
    a.cyl(0.16, 0.06, (3.22, y, zp), "steel_dark", axis="X", seg=18)
    for sy in (-0.48, 0.48):
        for sz in (-0.48, 0.48):
            a.cyl(0.052, 2.75, (1.42, y + sy, zp + sz), "chrome", axis="X", seg=12)
            for xx in (0.05, 2.8):
                a.cyl(0.085, 0.1, (xx, y + sy, zp + sz), "steel_dark", axis="X", seg=6, lod=1)
    p = a.part("mould.clamp", (1.3, y, zp))
    a.box((0.26, 1.0, 0.9), (1.08, y, zp), "steel", bevel=0.015, part=p)  # hareketli kalıp yarısı
    a.box((0.04, 0.82, 0.74), (0.94, y, zp), ACC, bevel=0.005, part=p)
    a.box((0.28, 1.22, 1.32), (1.35, y, zp), "grey", bevel=0.03, seg=2, part=p)
    for sy in (-0.48, 0.48):
        for sz in (-0.48, 0.48):
            a.cyl(0.08, 0.3, (1.35, y + sy, zp + sz), "steel_dark", axis="X", seg=12, part=p)
    a.cyl(0.1, 1.1, (2.0, y, zp), "chrome", axis="X", seg=14, part=p)  # kapama mili
    a.box((0.16, 0.5, 0.5), (1.55, y, zp), "steel_dark", bevel=0.01, part=p)
    # Kalıp soğutma hortumları (mavi / kırmızı).
    for k, c in enumerate(("plastic_blue", "plastic_red", "plastic_blue")):
        a.tube([(0.5, y + 0.5, zp + 0.2 - k * 0.2), (0.5, y + 0.75, zp + 0.1 - k * 0.2),
                (0.6, y + 0.75, 1.0)], 0.022, c, seg=6, lod=1)
    # Koruma kapıları (saydam polikarbonat, sürgülü) - ön ve arka.
    for sy, h in ((-0.68, 1.3), (0.68, 1.3)):
        a.box((2.2, 0.04, 0.05), (1.5, y + sy, 0.97 + h), "grey", bevel=0.004)
        a.box((2.2, 0.04, 0.05), (1.5, y + sy, 0.97), "grey", bevel=0.004)
        for xx in (0.45, 1.5, 2.55):
            a.box((0.05, 0.05, h), (xx, y + sy, 0.97 + h / 2), BODY, bevel=0)
        a.box((2.1, 0.012, h - 0.06), (1.5, y + sy, 0.97 + h / 2), "glass", bevel=0)
    a.box((0.04, 0.05, 0.35), (1.0, y - 0.72, 1.6), "chrome", bevel=0.005)  # kapı kolu
    a.box((2.1, 1.3, 0.02), (1.5, y, 2.29), "glass", bevel=0, lod=1)  # üst koruma
    # --- Kasa alıcı robot: sabit plakadan yükselen kiriş + sürgülü araba (X boyunca).
    zb = 3.15
    a.box((0.2, 0.2, zb - 2.3), (0.22, y + 0.55, (zb + 2.3) / 2), "alu", bevel=0.01)
    a.box((4.4, 0.22, 0.24), (2.2, y + 0.55, zb), "alu", bevel=0.02, seg=2)
    a.box((0.05, 0.24, 0.26), (4.42, y + 0.55, zb), ACC, bevel=0.005)
    a.box((4.3, 0.12, 0.1), (2.2, y + 0.55, zb + 0.19), "cable", bevel=0.01, lod=1)  # kablo zinciri
    p = a.part("robot.slide", (1.5, y + 0.3, zb))
    a.box((0.4, 0.3, 0.34), (1.5, y + 0.33, zb), ACC, bevel=0.03, seg=2, part=p)
    a.box((0.12, 0.12, 1.25), (1.5, y + 0.12, zb - 0.55), "alu", bevel=0.01, part=p)  # düşey kol
    a.box((0.06, 0.04, 1.0), (1.5, y + 0.05, zb - 0.4), "cable", bevel=0, part=p, lod=1)
    a.box((0.5, 0.36, 0.04), (1.5, y + 0.12, zb - 1.2), "steel_dark", bevel=0.005, part=p)  # tutucu plaka
    for sx in (-0.18, 0.18):
        for sy in (-0.12, 0.12):
            a.cyl(0.03, 0.06, (1.5 + sx, y + 0.12 + sy, zb - 1.25), "plastic_black", seg=8, part=p, lod=1)
    # Operatör panosu (döner kol) ve kumanda dolabı.
    a.box((0.06, 0.06, 0.7), (-0.25, y - 0.62, 1.3), "grey", bevel=0.005)
    a.box((0.55, 0.12, 0.42), (-0.25, y - 0.75, 1.72), BODY, bevel=0.02, rot=(0.25, 0, 0))
    a.box((0.42, 0.01, 0.28), (-0.25, y - 0.815, 1.74), "screen", bevel=0, rot=(0.25, 0, 0))
    a.box((0.38, 0.01, 0.22), (-0.25, y - 0.82, 1.75), "led_blue", bevel=0, rot=(0.25, 0, 0), lod=1)
    a.cyl(0.03, 0.03, (-0.02, y - 0.84, 1.58), "red", axis="Y", seg=10)


def build():
    out = []
    a = kit.Asset(f"{S}.hall")
    hall(a, wall="white", band="plastic_blue", floor="floor_grey", H=5.2, roof="shed", plinth="grey",
         wall_ribs=True, office=False, columns="grey", light_cold=True, accent="yellow", door="grey_light")
    # --- Arka şerit: üç granül silosu; vakum taşıma hattı duvarın üstünden hole girer.
    for k, x in enumerate((1.2, 3.2, 5.2)):
        silo(a, (x, 6.95, 0), 0.8, 4.3, mat="alu", cone=0.9, leg_h=1.9, ladder_face="+x" if k == 2 else None,
             top_rail=(k == 1), seg=12, band_mat=ACC)
    a.tube([(1.2, 6.15, 6.0), (-1.92, 6.15, 6.0), (-1.92, Y1 - 0.3, 6.0), (-1.92, Y1 - 0.3, 3.9)], 0.06, "alu",
           seg=6)
    for x in (-1.2, 0.2):
        a.box((0.06, 0.06, 0.75), (x, 6.15, 5.6), "steel_dark", bevel=0, lod=1)
    # --- Ön sol avlu: kalıp soğutma çilleri (üç fanlı) ve sol duvara giren soğutma suyu hattı.
    cx, cy = -6.75, -5.2
    a.box((1.5, 3.4, 1.5), (cx, cy, 0.8), "grey_light", bevel=0.03)
    a.box((1.7, 3.6, 0.1), (cx, cy, 0.05), "concrete_dark", bevel=0)
    a.box((1.52, 3.42, 0.08), (cx, cy, 1.56), ACC, bevel=0)
    for j in (-1.05, 0.0, 1.05):
        a.box((0.01, 0.9, 1.0), (cx + 0.76, cy + j, 0.8), "grey", bevel=0, lod=1)
        a.cyl(0.42, 0.1, (cx, cy + j, 1.65), "steel_dark", seg=12)
        a.cyl(0.08, 0.04, (cx, cy + j, 1.71), "black", seg=6, lod=1)
    a.tube([(cx + 0.5, cy + 1.7, 1.0), (cx + 0.5, -2.6, 1.0), (cx + 0.5, -2.6, 3.3), (X0 - 0.1, -2.6, 3.3)], 0.07,
           "plastic_blue", seg=6)
    a.tube([(cx + 0.2, cy + 1.7, 0.8), (cx + 0.2, -2.8, 0.8), (cx + 0.2, -2.8, 3.1), (X0 - 0.1, -2.8, 3.1)], 0.07,
           "plastic_red", seg=6)
    # --- Hol içi: soğutma suyu hattı (duvarda), kasa rafı, hammadde alanı, kalıp rafı.
    a.tube([(X0 + 0.15, -2.6, 3.3), (X0 + 0.15, 4.95, 3.3), (0.5, 4.95, 3.3), (0.5, 4.95, 2.2)], 0.05,
           "plastic_blue", seg=5)
    a.tube([(X0 + 0.15, -2.8, 3.1), (X0 + 0.15, 4.8, 3.1), (0.7, 4.8, 3.1), (0.7, 4.8, 2.2)], 0.05,
           "plastic_red", seg=5)
    rack_lite(a, (6.75, 0.6, 0.04), w=4.0, d=1.0, h=3.0, levels=3, color="plastic_blue", beams="grey", rot=math.pi / 2)
    for lvl in range(3):
        z = 0.04 + 0.12 + lvl * 2.8 / 3 + 0.06
        for k in range(5):
            if (lvl + k) % 3 == 2:
                continue
            n = 2 if lvl < 2 else 1
            a.box((0.4, 0.6, 0.3 * n - 0.01), (6.75, -0.95 + k * 0.78, z + 0.15 * n), "plastic_blue" if k % 2
                  else "plastic_grey", bevel=0)
    floor_zone(a, (-3.8, 0.4), 1.8, 1.5, color="yellow")
    # Oktabin (granül kutusu) ve kalıp rafı (sol arka köşe).
    a.box((1.1, 0.95, 0.12), (-4.35, 2.15, 0.1), "wood_dark", bevel=0)
    a.box((1.1, 0.95, 0.95), (-4.35, 2.15, 0.65), "cardboard", bevel=0.04)
    rx, ry = -3.9, 4.6
    for sx in (-0.9, 0.9):
        for sy in (-0.3, 0.3):
            a.box((0.06, 0.06, 1.6), (rx + sx, ry + sy, 0.8), "yellow", bevel=0)
    for z in (0.3, 1.0, 1.6):
        a.box((1.9, 0.7, 0.05), (rx, ry, z), "steel_dark", bevel=0)
    for k, (z, c) in enumerate(((0.33, "plastic_blue"), (0.33, "steel"), (1.03, "plastic_red"), (1.03, "steel"))):
        x = rx - 0.45 + (k % 2) * 0.9
        a.box((0.6, 0.5, 0.45), (x, ry, z + 0.25), "steel", bevel=0)
        a.box((0.62, 0.52, 0.08), (x, ry, z + 0.25), c, bevel=0)
    out.append(kit.finish(a))

    # --- Ana hat: enjeksiyon presi + çıkış bandı.
    b = kit.Asset(f"{S}.line")
    press(b, y=3.4)
    belt_lite(b, (4.45, 3.4, 0.04), 2.7, w=0.62, h=0.85, axis="X", prefix="out.belt", frame="alu", motor=ACC)
    b.box((0.7, 0.04, 0.3), (3.35, 3.05, 1.05), "glass", bevel=0)  # yan siper
    b.box((0.7, 0.04, 0.3), (3.35, 3.75, 1.05), "glass", bevel=0)
    b.beacon((2.62, 2.95, 2.33), "andon")
    hmi(b, (5.3, 2.75, 0.04), rot=0.0, color=BODY)
    b.marker("belt0", (3.35, 3.4, 0.9))
    b.marker("belt1", (5.6, 3.4, 0.9))
    b.marker("stock", (6.75, 0.6, 0.0), math.pi / 2)
    b.marker("raw", (-3.8, 0.4, 0.05))
    b.marker("crew0", (-0.25, 2.1, 0.04), math.pi / 2)
    b.marker("crew1", (1.5, 2.1, 0.04), math.pi / 2)
    b.marker("crew2", (4.6, 2.3, 0.04), math.pi / 2)
    b.marker("crew3", (-1.9, 2.1, 0.04), math.pi / 2)
    b.marker("service", (-1.2, 4.6, 0.04), -math.pi / 2)
    b.marker("fx", (0.8, 3.4, 1.65))
    b.marker("smoke", (-1.0, 3.4, 1.7))
    out.append(kit.finish(b))

    # --- Teknoloji 2: kırıcı (sprue granülatörü) + iki kalıp ısıtma ünitesi.
    t = kit.Asset(f"{S}.tech2")
    gx, gy = -1.2, 0.35
    t.box((1.1, 0.85, 0.7), (gx, gy, 0.39), "grey_light", bevel=0.03, seg=2)
    t.box((1.12, 0.87, 0.1), (gx, gy, 0.08), ACC, bevel=0.01)
    t.box((0.75, 0.7, 0.45), (gx + 0.1, gy, 0.97), "grey", bevel=0.03, seg=2)  # kesme odası
    hopper(t, (gx + 0.1, gy, 1.2), 0.95, 0.6, 0.55, "grey_light")
    t.box((0.97, 0.97, 0.05), (gx + 0.1, gy, 1.77), ACC, bevel=0.005)
    t.box((0.2, 0.5, 0.4), (gx - 0.5, gy, 0.98), "steel_dark", bevel=0.02)
    motor_lite(t, (gx - 0.2, gy - 0.6, 0.45), axis="X", r=0.14, l=0.4, color=ACC)
    p = t.part("gran.spinx", (gx - 0.62, gy, 0.98))
    t.cyl(0.3, 0.08, (gx - 0.66, gy, 0.98), "steel_dark", axis="X", seg=20, part=p)
    for k in range(4):
        t.box((0.03, 0.5, 0.05), (gx - 0.7, gy, 0.98), "steel", bevel=0, rot=(k * math.pi / 4, 0, 0), part=p)
    t.cyl(0.08, 0.12, (gx - 0.66, gy, 0.98), "yellow", axis="X", seg=12, part=p)
    t.box((0.5, 0.4, 0.3), (gx + 0.1, gy - 0.55, 0.2), "plastic_grey", bevel=0.03)  # öğütülmüş malzeme kutusu
    t.tube([(gx + 0.1, gy - 0.4, 0.35), (gx + 0.1, gy - 0.4, 0.9), (gx + 0.5, gy - 0.1, 1.9),
            (gx + 0.9, gy + 1.0, 2.6)], 0.05, "plastic_white", seg=8)
    for k, x in enumerate((0.4, 1.0)):
        t.box((0.45, 0.6, 0.75), (x, 0.4, 0.46), "white" if k else "grey_light", bevel=0.03, seg=2)
        for sx in (-0.17, 0.17):
            for sy in (-0.24, 0.24):
                t.cyl(0.04, 0.03, (x + sx, 0.4 + sy, 0.05), "black", axis="X", seg=6, lod=1)
        t.box((0.25, 0.01, 0.12), (x, 0.095, 0.7), "screen", bevel=0)
        t.cyl(0.02, 0.02, (x - 0.1, 0.09, 0.55), "led_green", axis="Y", seg=8, lod=1)
        t.tube([(x + 0.1, 0.7, 0.6), (x + 0.1, 1.4, 0.8), (x + 0.3, 2.3, 1.1)], 0.022,
               "plastic_red" if k else "plastic_blue", seg=6)
    out.append(kit.finish(t))

    # --- Teknoloji 3: görüntü kontrol tüneli + kasa istifleme kulesi.
    u = kit.Asset(f"{S}.tech3")
    cx, cy = 3.1, -0.9
    roller_lite(u, (cx - 0.7, cy, 0.04), 1.8, w=0.66, h=0.72, axis="X")
    u.box((0.8, 0.9, 0.7), (cx - 0.9, cy, 1.1), "white", bevel=0.03, seg=2)  # görüntü tüneli
    u.box((0.82, 0.92, 0.06), (cx - 0.9, cy, 1.48), ACC, bevel=0.005)
    u.box((0.6, 0.01, 0.3), (cx - 0.9, cy - 0.46, 1.1), "glass_dark", bevel=0)
    u.box((0.3, 0.2, 0.15), (cx - 0.9, cy, 1.6), "black", bevel=0.01)
    hmi(u, (cx - 0.1, cy - 0.75, 0.04), rot=0.0, color="white")
    # İstif kulesi: çerçeve + kaldırma tablası (lift).
    sx0 = cx + 0.8
    for dx in (-0.45, 0.45):
        for dy in (-0.4, 0.4):
            u.box((0.08, 0.08, 2.4), (sx0 + dx, cy + dy, 1.24), "white", bevel=0.008)
    u.box((1.0, 0.9, 0.1), (sx0, cy, 2.45), ACC, bevel=0.01)
    u.box((0.4, 0.3, 0.3), (sx0, cy, 2.65), "grey", bevel=0.02)
    p = u.part("stack.lift", (sx0, cy, 0.3))
    u.box((0.8, 0.6, 0.05), (sx0, cy, 0.3), "steel_dark", bevel=0.005, part=p)
    for k in range(3):
        crate(u, (sx0, cy, 0.33 + k * 0.3), "plastic_blue", part=p)
    guard(u, [(sx0 - 0.6, cy - 0.6), (sx0 + 0.6, cy - 0.6), (sx0 + 0.6, cy + 0.6)], h=1.6, frame="yellow",
          fill="glass")
    u.box((0.05, 0.05, 1.5), (sx0 - 0.6, cy - 0.6, 0.79), "black", bevel=0, lod=1)
    u.cyl(0.03, 0.04, (sx0 - 0.6, cy - 0.6, 1.58), "led_amber", seg=8)
    out.append(kit.finish(u))
    return out
