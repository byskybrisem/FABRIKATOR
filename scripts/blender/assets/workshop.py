"""Mobilya atölyesi (başlangıç atölyesi): oyunun mevcut yerleşimiyle (renderers.ts LAYOUT) birebir.

Oda 14 x 14 m, merkez (0,0); duvarlar Blender +y (y=7) ve -x (x=-7), yükseklik 3,6 m, ön taraf açık.
Motor koordinatı (x, z) = Blender (x, -y).
Kimlik: sıcak tuğla duvarlar, ahşap lambri, ahşap kirişler ve tuğla alınlık, sıcak sarkıt lambalar,
sıcak tonlu beton zemin.
- workshop.hall: kabuk + statik donanım (raflar, paletler, mola alanı, sarmal kapı, takım panosu).
- workshop.line: panel ebatlama makinesi (saw.spiny testere, andon), bant konveyör (conv.belt),
  montaj tezgâhı. İşaretler crew0..crew3 (+y bakar), belt0/belt1, raw, stock, service, fx, smoke.
- workshop.lvl2: dübel/delik delme ünitesi (drill.ram > drill.bit.spin).
- workshop.lvl3: CNC router kabini (router.slide > router.head.slidey > router.spindle.spin).
"""
import math

import kit
from _props import belt_lite, motor_lite, pallet_lite

S = "workshop"
HALF, WH = 7.0, 3.6
T = 0.25


def brick_wall(a, length, at, axis, h=WH, openings=()):
    """Tuğla duvar (iç yüz kamera tarafı): gövde, alt ahşap lambri, tuğla hatıl, ahşap tepe kirişi.

    openings: [(u0, u1, z0, z1)] duvar boyunca (u) açıklıklar (kapı/pencere); gövde parçalara bölünür.
    """
    x, y = at
    X = axis == "X"

    def P(u, v, z):  # v: içe doğru
        return (x + u, y - v, z) if X else (x + v, y + u, z)

    def Sz(lu, lv, lz):
        return (lu, lv, lz) if X else (lv, lu, lz)

    u_lo, u_hi = -length / 2, length / 2
    cuts = sorted(openings)
    # Gövde: açıklıklar arasındaki tam yükseklikli parçalar + açıklık üstü/altı dolgu.
    u = u_lo
    for (o0, o1, z0, z1) in cuts:
        if o0 > u:
            a.box(Sz(o0 - u, T, h), P((u + o0) / 2, 0, h / 2), "brick", bevel=0)
        if z1 < h:
            a.box(Sz(o1 - o0, T, h - z1), P((o0 + o1) / 2, 0, (z1 + h) / 2), "brick", bevel=0)
        if z0 > 0:
            a.box(Sz(o1 - o0, T, z0), P((o0 + o1) / 2, 0, z0 / 2), "brick", bevel=0)
        u = o1
    if u < u_hi:
        a.box(Sz(u_hi - u, T, h), P((u + u_hi) / 2, 0, h / 2), "brick", bevel=0)
    # Tuğla derz izleri (iç yüz, yatay) ve hatıl.
    for k in range(1, 9):
        z = 1.1 + k * (h - 1.3) / 9
        segs = []
        u = u_lo
        for (o0, o1, z0, z1) in cuts:
            if z0 <= z <= z1:
                segs.append((u, o0))
                u = o1
        segs.append((u, u_hi))
        for s0, s1 in segs:
            if s1 - s0 > 0.05:
                a.box(Sz(s1 - s0, 0.01, 0.012), P((s0 + s1) / 2, T / 2 + 0.004, z), "brick_dark", bevel=0, lod=1)
    a.box(Sz(length, 0.05, 0.16), P(0, T / 2 + 0.02, h - 0.5), "brick_dark", bevel=0)
    a.box(Sz(length + 0.1, T + 0.12, 0.2), P(0, 0.0, h + 0.1), "wood_dark", bevel=0.015)
    # Alt ahşap lambri (1,1 m) + süpürgelik, açıklıklarda kesilir.
    u = u_lo
    segs = []
    for (o0, o1, z0, z1) in cuts:
        if z0 < 1.1:
            segs.append((u, o0))
            u = o1
    segs.append((u, u_hi))
    for s0, s1 in segs:
        if s1 - s0 < 0.05:
            continue
        a.box(Sz(s1 - s0, 0.03, 1.0), P((s0 + s1) / 2, T / 2 + 0.015, 0.55), "wood", bevel=0)
        a.box(Sz(s1 - s0, 0.05, 0.06), P((s0 + s1) / 2, T / 2 + 0.025, 1.08), "wood_dark", bevel=0.005)
        a.box(Sz(s1 - s0, 0.045, 0.1), P((s0 + s1) / 2, T / 2 + 0.022, 0.05), "wood_dark", bevel=0)
        n = int((s1 - s0) / 0.6)
        for k in range(1, n):
            a.box(Sz(0.012, 0.01, 0.95), P(s0 + k * (s1 - s0) / n, T / 2 + 0.032, 0.55), "wood_dark", bevel=0, lod=1)
    # Tuğla ayaklar (pilastr).
    for k in range(1, 4):
        uu = u_lo + k * length / 4
        if any(o0 - 0.3 < uu < o1 + 0.3 for (o0, o1, _, _) in cuts):
            continue
        a.box(Sz(0.45, 0.12, h), P(uu, T / 2 + 0.06, h / 2), "brick_dark", bevel=0.01)


def window(a, at, axis, w=1.6, h=1.3, z=1.8):
    """Ahşap doğramalı pencere (duvar açıklığına oturur)."""
    x, y = at
    X = axis == "X"

    def S_(lu, lv, lz):
        return (lu, lv, lz) if X else (lv, lu, lz)

    a.box(S_(w, 0.04, h), (x, y, z), "glass", bevel=0)
    for dz in (-h / 2, h / 2):
        a.box(S_(w + 0.1, 0.14, 0.08), (x, y, z + dz), "wood_dark", bevel=0)
    for du in (-w / 2, 0, w / 2):
        a.box(S_(0.08, 0.14, h), (x + du, y, z) if X else (x, y + du, z), "wood_dark", bevel=0)
    a.box(S_(w, 0.1, 0.05), (x, y, z), "wood_dark", bevel=0, lod=1)
    a.box(S_(w + 0.2, 0.22, 0.06), ((x, y - 0.06, z - h / 2 - 0.07) if X else (x + 0.06, y, z - h / 2 - 0.07)),
          "concrete", bevel=0.005)


def pendant(a, at, cord=0.9):
    x, y, z = at
    a.cyl(0.006, cord, (x, y, z + cord / 2), "cable", seg=4, lod=1)
    a.lathe([(0.03, 0.12), (0.06, 0.1), (0.22, -0.05), (0.0, -0.05)], (x, y, z), "green", seg=14)
    a.cyl(0.18, 0.012, (x, y, z - 0.055), "lamp", seg=14)


def rack(a, x, y):
    """Ürün rafı: çelik dikmeler + ahşap raflar (üst yüzeyler 0,1 / 1,05 / 2,0 m), 1,0 x 2,2 m."""
    w, d = 1.0, 2.2
    for sx in (-1, 1):
        for sy in (-1, 1):
            a.box((0.05, 0.05, 2.45), (x + sx * (w / 2 - 0.03), y + sy * (d / 2 - 0.03), 1.225), "steel_dark",
                  bevel=0)
    for top in (0.1, 1.05, 2.0):
        a.box((w, d, 0.03), (x, y, top - 0.015), "plywood", bevel=0)
        for sx in (-1, 1):
            a.box((0.03, d, 0.06), (x + sx * (w / 2 - 0.015), y, top - 0.05), "orange", bevel=0)
    ang = math.atan2(1.9, d - 0.1)
    for sg in (-1, 1):
        a.box((0.02, math.hypot(1.9, d - 0.1), 0.025), (x + w / 2 - 0.03, y, 1.05), "steel_dark", bevel=0,
              rot=(sg * ang, 0, 0), lod=1)


def build():
    out = []
    a = kit.Asset(f"{S}.hall")
    # Zemin: sıcak tonlu perdahlı beton, derzler, ön kenar şeridi.
    a.box((2 * HALF, 2 * HALF, 0.1), (0, 0, -0.05), "floor_warm", bevel=0.01)
    a.box((2 * HALF + 0.3, 0.15, 0.12), (0, -HALF - 0.08, -0.04), "concrete_dark", bevel=0.01)
    a.box((0.15, 2 * HALF + 0.3, 0.12), (HALF + 0.08, 0, -0.04), "concrete_dark", bevel=0.01)
    for k in (-3.5, 0.0, 3.5):
        a.box((0.02, 2 * HALF, 0.004), (k, 0, 0.002), "concrete_dark", bevel=0, lod=1)
        a.box((2 * HALF, 0.02, 0.004), (0, k, 0.002), "concrete_dark", bevel=0, lod=1)
    # Yürüme yolu (sarı) ve palet alanı çerçevesi.
    a.box((11.2, 0.07, 0.006), (0.4, 2.55, 0.004), "yellow", bevel=0)
    a.box((0.07, 7.4, 0.006), (-4.4, 2.3, 0.004), "yellow", bevel=0)
    # Duvarlar: arka (+y) pencereli, sol (-x) sarmal kapılı (y ~ 2,6) ve pencereli.
    yb, xl = HALF + T / 2, -HALF - T / 2
    back_win = [(-4.4, -2.8), (1.6, 3.2), (4.6, 6.2)]
    brick_wall(a, 2 * HALF + T, (-T / 2, yb), "X", openings=[(u0 + T / 2, u1 + T / 2, 1.15, 2.45)
                                                             for (u0, u1) in back_win])
    for (u0, u1) in back_win:
        window(a, ((u0 + u1) / 2, yb), "X", w=u1 - u0, h=1.3, z=1.8)
    brick_wall(a, 2 * HALF, (xl, 0.0), "Y", openings=[(1.1, 4.1, 0.0, 3.0), (-4.6, -3.0, 1.15, 2.45)])
    window(a, (xl, -3.8), "Y", w=1.6, h=1.3, z=1.8)
    # Tuğla alınlık (arka duvar üçgeni) + ahşap mertek uçları + yuvarlak havalandırma.
    a.prism([(-HALF - T, 0), (HALF, 0), (-T / 2, 1.7)], T, (0, yb, WH + 0.2), "brick")
    a.cyl(0.32, T + 0.04, (-T / 2, yb, WH + 0.85), "wood_dark", axis="Y", seg=16)
    a.cyl(0.25, T + 0.06, (-T / 2, yb, WH + 0.85), "glass_dark", axis="Y", seg=16)
    ang = math.atan2(1.7, HALF + T / 2)
    for sx in (-1, 1):
        L = math.hypot(HALF + T / 2, 1.7) + 0.3
        a.box((L, T + 0.2, 0.14), (-T / 2 + sx * (HALF + T / 2) / 2, yb, WH + 0.2 + 0.85 + 0.07), "wood_dark",
              bevel=0.01, rot=(0, sx * ang, 0))
    for k in range(10):
        yy = -6.3 + k * 1.4
        a.box((0.5, 0.1, 0.16), (xl + 0.3, yy, WH + 0.05), "wood_dark", bevel=0, lod=1)
    # Sarmal kapı (sol duvar, y ~ 2,6): kasa, kutu, lamel çizgili kanat (3/4 kapalı), eşik.
    dy0 = 2.6
    a.box((0.3, 3.4, 0.45), (xl + 0.05, dy0, 3.25), "steel_dark", bevel=0.01)
    for sy in (-1.6, 1.6):
        a.box((0.2, 0.14, 3.0), (xl + 0.1, dy0 + sy, 1.5), "yellow", bevel=0.005)
    a.box((0.05, 3.0, 2.2), (xl + 0.02, dy0, 1.9), "grey_light", bevel=0)
    for k in range(1, 14):
        a.box((0.012, 3.0, 0.02), (xl + 0.05, dy0, 0.8 + k * 0.16), "grey", bevel=0, lod=1)
    a.box((0.05, 3.0, 0.08), (xl + 0.05, dy0, 0.82), "steel_dark", bevel=0)
    a.hazard(3.0, (xl + 0.35, dy0, 0.006), axis="Y", w=0.25, h=0.008)
    # Ürün rafları (sandalye / masa / raf).
    for (rx, ry) in ((6.1, 1.4), (6.1, -1.2), (6.1, -3.8)):
        rack(a, rx, ry)
    # Hammadde paletleri (3) ve kit paleti.
    for (px, py) in ((-5.4, 5.2), (-5.4, 3.2), (-5.4, 1.2), (-5.4, -0.9)):
        pallet_lite(a, (px, py, 0.0))
        a.box((1.3, 1.1, 0.006), (px, py, 0.004), "yellow", bevel=0, lod=1)
    # Mola alanı: masa, iki bank, çay ocağı dolabı, su sebili, askılık.
    mx, my = -4.4, -4.6
    a.box((1.6, 0.85, 0.05), (mx, my, 0.75), "wood_light", bevel=0.01)
    for sx in (-0.7, 0.7):
        a.box((0.06, 0.7, 0.72), (mx + sx, my, 0.36), "wood_dark", bevel=0)
    a.box((1.4, 0.05, 0.05), (mx, my, 0.2), "wood_dark", bevel=0, lod=1)
    for sy in (-0.7, 0.7):
        a.box((1.6, 0.32, 0.05), (mx, my + sy, 0.45), "wood", bevel=0.008)
        for sx in (-0.65, 0.65):
            a.box((0.06, 0.28, 0.43), (mx + sx, my + sy, 0.215), "wood_dark", bevel=0)
    a.box((0.12, 0.08, 0.1), (mx - 0.3, my + 0.1, 0.82), "white", bevel=0.01)  # çaydanlık/kupa
    a.cyl(0.04, 0.1, (mx + 0.2, my - 0.15, 0.83), "red", seg=8)
    a.box((1.2, 0.55, 0.9), (-6.6, -4.4, 0.45), "wood", bevel=0.01)
    a.box((1.22, 0.57, 0.04), (-6.6, -4.4, 0.92), "wood_dark", bevel=0)
    a.box((0.3, 0.25, 0.32), (-6.75, -4.4, 1.1), "black", bevel=0.01)
    a.box((0.32, 0.32, 1.0), (-6.6, -5.6, 0.5), "white", bevel=0.02)
    a.cyl(0.13, 0.35, (-6.6, -5.6, 1.18), "glass", seg=12)
    a.box((0.04, 0.04, 1.7), (-6.7, -3.4, 0.85), "wood_dark", bevel=0)
    a.cyl(0.18, 0.03, (-6.7, -3.4, 0.015), "wood_dark", seg=10)
    a.sphere(0.07, (-6.7, -3.4, 1.72), "wood_dark", seg=8, rings=6)
    # Takım panosu (arka duvar, tezgâh arkası) ve alet silüetleri.
    a.box((2.2, 0.04, 1.0), (5.4, HALF - 0.03, 1.7), "plywood", bevel=0.005)
    for k, (dx, w, h, c) in enumerate(((-0.8, 0.06, 0.35, "red"), (-0.55, 0.05, 0.3, "steel"),
                                       (-0.3, 0.15, 0.05, "steel"), (0.0, 0.05, 0.4, "wood_dark"),
                                       (0.3, 0.2, 0.2, "yellow"), (0.65, 0.06, 0.32, "steel_dark"))):
        a.box((w, 0.03, h), (5.4 + dx, HALF - 0.06, 1.7), c, bevel=0, lod=1 if k % 2 else 0)
    # Elektrik panosu, yangın tüpü, ilk yardım, levhalar, saat.
    a.cabinet(0.8, 1.2, 0.3, (-6.65, -1.9, 0.6), color="grey_light", face="-y", lights=("led_green",))
    a.cyl(0.08, 0.5, (-6.75, 0.3, 0.35), "red", seg=10)
    a.box((0.04, 0.4, 0.3), (-6.86, 0.3, 1.5), "white", bevel=0)
    a.sign((0.9, HALF - 0.02, 2.3), w=0.4, h=0.4, color="yellow", icon="warn", face="-y")
    a.sign((-0.4, HALF - 0.02, 2.3), w=0.4, h=0.4, color="blue", border="white", icon="helmet", face="-y")
    a.cyl(0.22, 0.04, (3.9, HALF - 0.02, 2.75), "white", axis="Y", seg=16)
    a.cyl(0.24, 0.03, (3.9, HALF, 2.75), "wood_dark", axis="Y", seg=16, lod=1)
    # Sıcak sarkıt lambalar (duvar konsollu).
    for x in (-4.8, -1.6, 1.6, 4.8):
        a.box((0.06, 0.9, 0.06), (x, HALF - 0.45, 3.2), "wood_dark", bevel=0)
        pendant(a, (x, HALF - 0.85, 2.55), cord=0.6)
    for y in (-3.6, 0.6):
        a.box((0.9, 0.06, 0.06), (-HALF + 0.45, y, 3.2), "wood_dark", bevel=0)
        pendant(a, (-HALF + 0.85, y, 2.55), cord=0.6)
    # Talaş lekesi (testere çevresi), arka duvara dayalı levha istifi, kırpıntı kutusu, süpürge.
    a.box((2.6, 1.8, 0.004), (-2.0, 4.7, 0.003), "wood_light", bevel=0, rot=(0, 0, 0.08))
    for k in range(4):
        a.box((1.0, 0.02, 2.2), (3.75 + k * 0.012, HALF - 0.2 - k * 0.025, 1.12), "plywood" if k % 2 else "wood_light",
              bevel=0, rot=(-0.12, 0, 0))
    a.box((0.7, 0.5, 0.55), (0.0, 6.4, 0.28), "wood_dark", bevel=0.01)
    for k in range(5):
        a.box((0.06, 0.3 - k * 0.03, 0.5 + k * 0.08), (-0.2 + k * 0.1, 6.4, 0.45 + k * 0.04), "wood_light", bevel=0,
              rot=(0.1 * (k - 2), 0, 0), lod=1)
    a.cyl(0.012, 1.3, (-6.85, -2.9, 0.7), "wood", seg=4, rot=(0.15, 0, 0))
    a.box((0.3, 0.06, 0.08), (-6.85, -3.0, 0.08), "black", bevel=0)
    # Toz toplama kanalı (arka duvar boyunca).
    a.tube([(-1.0, HALF - 0.35, 2.6), (-3.2, HALF - 0.35, 2.6)], 0.09, "galv", seg=8)
    out.append(kit.finish(a))

    # --- Ana hat: panel ebatlama makinesi + bant konveyör + montaj tezgâhı.
    b = kit.Asset(f"{S}.line")
    sx_, sy_ = -2.2, 4.6
    # Gövde ve döküm tabla.
    b.box((1.1, 0.85, 0.82), (sx_ + 0.15, sy_ + 0.2, 0.41), "cream", bevel=0.03, seg=2)
    b.box((1.12, 0.87, 0.12), (sx_ + 0.15, sy_ + 0.2, 0.06), "green", bevel=0.01)
    b.box((1.25, 1.0, 0.06), (sx_ + 0.15, sy_ + 0.25, 0.86), "steel", bevel=0.01)
    b.box((0.5, 0.02, 0.3), (sx_ + 0.15, sy_ - 0.235, 0.45), "green", bevel=0)
    # Sürgülü tabla (alüminyum, X boyunca) + kızak + gönye cetveli.
    b.box((3.0, 0.38, 0.07), (sx_, sy_ - 0.45, 0.865), "alu", bevel=0.01)
    for dz in (0.74, 0.79):
        b.box((3.0, 0.05, 0.05), (sx_, sy_ - 0.45, dz), "steel_dark", bevel=0, lod=1 if dz > 0.75 else 0)
    for xx in (sx_ - 1.35, sx_ + 1.35):
        b.box((0.08, 0.08, 0.72), (xx, sy_ - 0.45, 0.36), "steel_dark", bevel=0)
    b.box((1.8, 0.06, 0.08), (sx_ - 0.5, sy_ - 0.6, 0.94), "alu", bevel=0.005)  # gönye cetveli
    b.box((0.08, 0.1, 0.12), (sx_ - 1.3, sy_ - 0.6, 0.96), "red", bevel=0.005)
    # Paralel cetvel + ray (arka).
    b.box((1.25, 0.05, 0.05), (sx_ + 0.15, sy_ + 0.72, 0.85), "steel_dark", bevel=0)
    b.box((0.9, 0.06, 0.09), (sx_ + 0.3, sy_ + 0.5, 0.935), "alu", bevel=0.005)
    # Kesilen panel (kontrplak) sürgülü tablada.
    b.box((1.6, 0.85, 0.018), (sx_ - 0.6, sy_ - 0.1, 0.915), "plywood", bevel=0, rot=(0, 0, 0.0))
    # Testere bıçağı (Y etrafında döner) + çizici bıçak.
    p = b.part("saw.spiny", (sx_ + 0.15, sy_ + 0.05, 0.84))
    b.cyl(0.17, 0.006, (sx_ + 0.15, sy_ + 0.05, 0.84), "chrome", axis="Y", seg=24, part=p)
    for k in range(2):
        ang = k * math.pi
        b.box((0.06, 0.008, 0.015), (sx_ + 0.15 + math.cos(ang) * 0.12, sy_ + 0.05, 0.84 + math.sin(ang + 0.6) * 0.12),
              "steel_dark", bevel=0, part=p)
    b.cyl(0.04, 0.012, (sx_ + 0.15, sy_ + 0.05, 0.84), "steel_dark", axis="Y", seg=10, part=p)
    b.cyl(0.05, 0.005, (sx_ + 0.42, sy_ + 0.05, 0.84), "chrome", axis="Y", seg=12)
    # Bıçak koruyucu + üst kol + toz hortumu.
    b.box((0.32, 0.12, 0.13), (sx_ + 0.15, sy_ + 0.05, 1.12), "red", bevel=0.02)
    b.box((0.06, 0.06, 1.25), (sx_ + 0.85, sy_ + 0.75, 1.42), "steel_dark", bevel=0)
    b.box((0.72, 0.06, 0.06), (sx_ + 0.5, sy_ + 0.75, 2.02), "steel_dark", bevel=0)
    b.box((0.06, 0.72, 0.06), (sx_ + 0.15, sy_ + 0.41, 2.02), "steel_dark", bevel=0)
    b.box((0.04, 0.04, 0.82), (sx_ + 0.15, sy_ + 0.05, 1.6), "steel", bevel=0)
    b.tube([(sx_ + 0.15, sy_ + 0.05, 1.2), (sx_ + 0.2, sy_ + 0.2, 1.6), (sx_ + 0.3, sy_ + 0.9, 2.3),
            (1.2 - 2.2 + 0.0, 6.65, 2.6)], 0.05, "black", seg=6)
    # Kumanda kutusu + andon.
    b.box((0.25, 0.14, 0.3), (sx_ + 0.75, sy_ - 0.28, 0.66), "grey_light", bevel=0.01)
    b.cyl(0.03, 0.02, (sx_ + 0.7, sy_ - 0.355, 0.7), "led_green", axis="Y", seg=8)
    b.cyl(0.03, 0.02, (sx_ + 0.8, sy_ - 0.355, 0.7), "red", axis="Y", seg=8)
    b.beacon((sx_ + 0.85, sy_ + 0.75, 2.05), "andon", h=0.3)
    # Toz toplama ünitesi (arka duvar dibinde, torba filtreli).
    dx, dy = -1.0, 6.3
    b.box((0.7, 0.55, 0.12), (dx, dy, 0.06), "green", bevel=0.01)
    b.cyl(0.2, 0.4, (dx, dy, 0.4), "green", seg=14)
    motor_lite(b, (dx, dy, 0.72), axis="X", r=0.12, l=0.3, color="green")
    b.cyl(0.25, 0.9, (dx - 0.15, dy, 1.35), "cotton", seg=14)
    b.cyl(0.26, 0.6, (dx + 0.15, dy - 0.05, 0.5), "glass_frost", seg=14, lod=1)
    b.tube([(dx, dy, 0.6), (dx, dy, 2.6)], 0.09, "galv", seg=8)
    # Bant konveyör (x: -0,9 .. 4,3; y = 4,6; üst yüzey 0,78).
    belt_lite(b, (1.7, 4.6, 0.0), 5.2, w=0.7, h=0.77, axis="X", prefix="conv.belt", frame="green", motor="green")
    # Montaj tezgâhı (5,4 , 4,6).
    bx, by = 5.4, 4.6
    b.box((2.0, 0.9, 0.08), (bx, by, 0.88), "wood_light", bevel=0.01)
    for sx in (-0.92, 0.92):
        for sy in (-0.38, 0.38):
            b.box((0.08, 0.08, 0.84), (bx + sx, by + sy, 0.42), "wood", bevel=0)
    b.box((1.9, 0.8, 0.03), (bx, by, 0.2), "plywood", bevel=0)
    b.box((0.5, 0.7, 0.55), (bx + 0.6, by, 0.5), "wood", bevel=0.01)  # çekmece blok
    for k in range(3):
        b.box((0.3, 0.01, 0.03), (bx + 0.6, by - 0.355, 0.35 + k * 0.17), "steel_dark", bevel=0, lod=1)
    b.box((0.2, 0.15, 0.12), (bx - 0.95, by - 0.3, 0.97), "iron", bevel=0.01)  # mengene
    b.box((0.04, 0.2, 0.03), (bx - 0.95, by - 0.42, 0.95), "chrome", bevel=0)
    # Yarı montajlı sandalye (oturak + ayaklar + sırt).
    b.box((0.45, 0.42, 0.04), (bx - 0.1, by + 0.05, 1.18), "wood", bevel=0.01)
    for (lx, ly) in ((-0.3, -0.13), (0.1, -0.13), (-0.3, 0.23), (0.1, 0.23)):
        b.box((0.04, 0.04, 0.26), (bx + lx, by + ly, 1.04), "wood_dark", bevel=0)
    b.box((0.4, 0.03, 0.35), (bx - 0.1, by + 0.25, 1.38), "wood", bevel=0.005)
    b.box((0.18, 0.06, 0.08), (bx + 0.4, by - 0.25, 0.96), "yellow", bevel=0.01)  # akülü tornavida
    b.box((0.05, 0.05, 0.12), (bx + 0.4, by - 0.25, 0.88), "black", bevel=0)
    b.cyl(0.006, 0.6, (bx - 0.6, by + 0.35, 1.22), "steel_dark", seg=4, lod=1)
    b.box((0.25, 0.12, 0.06), (bx - 0.6, by + 0.25, 1.52), "grey_light", bevel=0.005)  # tezgâh lambası
    b.marker("belt0", (-0.7, 4.6, 0.79))
    b.marker("belt1", (4.1, 4.6, 0.79))
    b.marker("raw", (-5.4, 3.2, 0.14))
    b.marker("stock", (6.1, 1.4, 0.0), math.pi / 2)
    b.marker("crew0", (-2.2, 3.45, 0.0), math.pi / 2)
    b.marker("crew1", (0.6, 3.55, 0.0), math.pi / 2)
    b.marker("crew2", (2.4, 3.55, 0.0), math.pi / 2)
    b.marker("crew3", (5.4, 3.55, 0.0), math.pi / 2)
    b.marker("service", (-0.85, 5.6, 0.0), math.pi)
    b.marker("fx", (sx_ + 0.35, sy_ + 0.05, 1.0))
    b.marker("smoke", (sx_ + 0.15, sy_ + 0.25, 0.9))
    out.append(kit.finish(b))

    # --- Seviye 2: dübel/delik delme ünitesi (testerenin solu).
    t = kit.Asset(f"{S}.lvl2")
    dx, dy = -4.15, 5.55
    t.box((0.7, 0.7, 0.8), (dx, dy, 0.4), "cream", bevel=0.03, seg=2)
    t.box((0.72, 0.72, 0.1), (dx, dy, 0.05), "green", bevel=0.01)
    t.box((0.9, 0.75, 0.05), (dx, dy - 0.05, 0.83), "steel", bevel=0.01)
    t.box((0.86, 0.06, 0.06), (dx, dy + 0.1, 0.89), "alu", bevel=0)  # dayama cetveli
    t.box((0.18, 0.2, 1.2), (dx, dy + 0.27, 1.45), "cream", bevel=0.02)  # kolon
    p = t.part("drill.ram", (dx, dy + 0.05, 1.55))
    t.box((0.3, 0.32, 0.4), (dx, dy + 0.05, 1.55), "green", bevel=0.03, seg=2, part=p)
    motor_lite(t, (dx, dy + 0.1, 1.9), axis="Y", r=0.09, l=0.26, color="cream", part=p)
    t.part("drill.bit.spin", (dx, dy - 0.05, 1.3), parent="drill.ram")
    t.cyl(0.04, 0.1, (dx, dy - 0.05, 1.3), "steel_dark", seg=10, part="drill.bit.spin")
    t.cyl(0.012, 0.18, (dx, dy - 0.05, 1.16), "chrome", seg=6, part="drill.bit.spin")
    t.box((0.03, 0.02, 0.06), (dx + 0.03, dy - 0.05, 1.3), "yellow", bevel=0, part="drill.bit.spin")
    for sx in (-0.3, 0.3):
        t.cyl(0.03, 0.2, (dx + sx, dy - 0.1, 1.0), "chrome", seg=8)  # pnömatik baskı
        t.cyl(0.04, 0.02, (dx + sx, dy - 0.1, 0.9), "black", seg=8, lod=1)
    t.box((0.2, 0.1, 0.18), (dx + 0.42, dy - 0.3, 0.7), "grey_light", bevel=0.01)
    t.cyl(0.025, 0.02, (dx + 0.42, dy - 0.355, 0.72), "led_green", axis="Y", seg=8)
    t.box((0.4, 0.3, 0.012), (dx - 0.1, dy - 0.15, 0.865), "plywood", bevel=0)
    out.append(kit.finish(t))

    # --- Seviye 3: CNC router kabini (ön sol, mola alanı ile kit paleti arası).
    u = kit.Asset(f"{S}.lvl3")
    cx, cy = -5.6, -2.6
    W, D = 2.4, 1.5
    u.box((W, D, 0.75), (cx, cy, 0.375), "grey", bevel=0.02)
    u.box((W + 0.02, D + 0.02, 0.06), (cx, cy, 0.78), "green", bevel=0)
    u.box((W - 0.2, D - 0.2, 0.04), (cx, cy, 0.83), "steel_dark", bevel=0)  # vakum tabla
    u.box((1.6, 1.0, 0.018), (cx + 0.1, cy, 0.86), "plywood", bevel=0)
    # Kabin: köşe dikmeleri + polikarbonat paneller + çatı.
    for sx in (-1, 1):
        for sy in (-1, 1):
            u.box((0.07, 0.07, 1.45), (cx + sx * (W / 2 - 0.035), cy + sy * (D / 2 - 0.035), 1.53), "steel_dark",
                  bevel=0)
    u.box((W, D, 0.06), (cx, cy, 2.27), "steel_dark", bevel=0.005)
    u.box((W - 0.1, 0.02, 1.35), (cx, cy - D / 2 + 0.03, 1.53), "glass", bevel=0)
    u.box((0.02, D - 0.1, 1.35), (cx + W / 2 - 0.03, cy, 1.53), "glass", bevel=0)
    u.box((W - 0.1, 0.02, 1.35), (cx, cy + D / 2 - 0.03, 1.53), "glass_dark", bevel=0)
    u.box((0.02, D - 0.1, 1.35), (cx - W / 2 + 0.03, cy, 1.53), "glass_dark", bevel=0)
    for sy in (-0.6, 0.6):
        u.box((W - 0.2, 0.08, 0.1), (cx, cy + sy, 1.0), "steel_dark", bevel=0)  # X kızakları
    pg = u.part("router.slide", (cx, cy, 1.2))
    for sy in (-0.62, 0.62):
        u.box((0.16, 0.1, 0.35), (cx, cy + sy, 1.18), "green", bevel=0.01, part=pg)
    u.box((0.18, 1.35, 0.18), (cx, cy, 1.42), "green", bevel=0.02, part=pg)
    u.part("router.head.slidey", (cx - 0.12, cy, 1.25), parent="router.slide")
    u.box((0.16, 0.22, 0.32), (cx - 0.13, cy, 1.3), "cream", bevel=0.01, part="router.head.slidey")
    u.cyl(0.06, 0.2, (cx - 0.13, cy, 1.55), "grey", seg=10, part="router.head.slidey")
    u.part("router.spindle.spin", (cx - 0.13, cy, 1.08), parent="router.head.slidey")
    u.cyl(0.035, 0.1, (cx - 0.13, cy, 1.08), "steel", seg=8, part="router.spindle.spin")
    u.cyl(0.008, 0.08, (cx - 0.13, cy, 0.99), "chrome", seg=4, part="router.spindle.spin")
    u.box((0.02, 0.01, 0.05), (cx - 0.11, cy, 1.08), "yellow", bevel=0, part="router.spindle.spin")
    u.cabinet(0.5, 1.3, 0.35, (cx + W / 2 + 0.35, cy + 0.2, 0.0), color="grey_light",
              lights=("led_green", "led_amber"))
    u.box((0.4, 0.04, 0.28), (cx + W / 2 + 0.35, cy - 0.15, 1.45), "black", bevel=0.005)
    u.box((0.36, 0.01, 0.24), (cx + W / 2 + 0.35, cy - 0.175, 1.45), "led_blue", bevel=0, lod=1)
    u.tube([(cx - 0.13, cy, 1.72), (cx - 0.13, cy, 2.6), (cx - 0.13, 6.65, 2.6), (-3.2, 6.65, 2.6)], 0.06, "galv",
           seg=6)
    out.append(kit.finish(u))
    return out
