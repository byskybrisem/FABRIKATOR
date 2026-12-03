"""Elektronik: SMT dizgi hattı (temiz oda). Hammadde devre kartı seti, ürün kontrol kartı.

Kimlik: beyaz yatay kaset panel duvar, yüksek cam giydirme, ESD mavisi bant ve vurgular, açık mavi-gri
ESD epoksi zemin (karo derzli), cam bölmeli temiz alan + hava duşu, soğuk ışık; dışarıda klima santrali
ve kanallar (ön sol avlu), dikey sıvı azot tankı + buharlaştırıcı (arka şerit). Kumanda odası sol arkada.
Makine: SMT dizgi hattı (Dizgi hattı): yükleyici, krem lehim yazıcı, dizgi makinesi, reflow fırını,
AOI, boşaltıcı. Animasyon düğümleri: pnp.gantry.slide (portal, X), pnp.head.slidey (kafa, Y; portalın
çocuğu), print.slidey (yazıcı rakleti), oven.glow (fırın pencereleri), pcb.belt (kart konveyörü),
andon.lamp_*.
Teknoloji 2: röntgen muayene + rework tezgâhı (xray.glow). Teknoloji 3: akıllı makara kuleleri (t*.reel.lamp_green).
"""
import math

import kit
from _hall import X0, X1, Y0, Y1, hall
from _props import hmi, rack_lite

DEPS = ["_hall.py", "_props.py"]
S = "electronics"
ESD = "esd_blue"
BODY = "white"
ZC = 0.95  # kart taşıma yüksekliği


def module(a, x, y, L, D=1.25, H=1.45, hood=True, color=BODY, window=True):
    """SMT modül gövdesi: alt kabin, ESD bandı, üst kapak (camlı), kart giriş yarıkları, ayaklar."""
    a.box((L, D, 0.85), (x, y, 0.5), color, bevel=0.03, seg=2)
    a.box((L + 0.01, D + 0.01, 0.06), (x, y, 0.95), ESD, bevel=0.005)
    if hood:
        a.box((L, D - 0.1, H - 1.0), (x, y, 0.98 + (H - 1.0) / 2), color, bevel=0.04, seg=2)
        if window:
            a.box((L * 0.7, 0.02, (H - 1.0) * 0.55), (x, y - (D - 0.1) / 2 - 0.004, 1.0 + (H - 1.0) * 0.5),
                  "glass_dark", bevel=0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            a.cyl(0.035, 0.08, (x + sx * (L / 2 - 0.1), y + sy * (D / 2 - 0.1), 0.04), "steel_dark", seg=6, lod=1)
    a.box((L * 0.8, 0.01, 0.5), (x, y - D / 2 - 0.004, 0.5), "grey_light", bevel=0, lod=1)  # kapak derzi


def build():
    out = []
    a = kit.Asset(f"{S}.hall")
    hall(a, wall="white", band=ESD, floor="floor_esd", H=5.0, roof="flat", plinth="grey_light", wall_ribs=False,
         office=True, columns="grey_light", light_cold=True, accent=ESD, style="cladding", windows="tall",
         door="white")
    # ESD zemin karo derzleri (temiz alan).
    for k in range(8):
        a.box((0.015, 3.6, 0.004), (-3.0 + k * 1.2, 3.4, 0.043), "grey_light", bevel=0, lod=1)
    for k in range(3):
        a.box((8.8, 0.015, 0.004), (1.3, 2.0 + k * 1.2, 0.043), "grey_light", bevel=0, lod=1)
    # Cam bölmeli temiz alan (ön ve sağ cephe) + hava duşu kabini.
    zf = 1.55

    def partition(x0, y0, x1, y1):
        L = math.hypot(x1 - x0, y1 - y0)
        ang = math.atan2(y1 - y0, x1 - x0)
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        a.box((L, 0.06, 0.9), (mx, my, 0.45), BODY, bevel=0.005, rot=(0, 0, ang))
        a.box((L, 0.02, 1.5), (mx, my, 1.65), "glass_frost", bevel=0, rot=(0, 0, ang))
        a.box((L, 0.08, 0.08), (mx, my, 2.42), "alu", bevel=0, rot=(0, 0, ang))
        n = max(1, round(L / 1.5))
        for k in range(n + 1):
            t = k / n
            a.box((0.06, 0.06, 2.45), (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 1.225), "alu", bevel=0)

    partition(-3.2, zf, -1.0, zf)
    partition(0.4, zf, 5.7, zf)
    partition(5.7, zf, 5.7, Y1 - 0.2)
    # Hava duşu (kapı boşluğunda).
    a.box((1.4, 0.9, 2.3), (-0.3, zf - 0.1, 1.15), BODY, bevel=0.03)
    a.box((0.8, 0.02, 1.9), (-0.3, zf - 0.56, 1.0), "glass_frost", bevel=0)
    a.box((1.42, 0.92, 0.08), (-0.3, zf - 0.1, 2.3), ESD, bevel=0.005)
    a.cyl(0.03, 0.02, (0.25, zf - 0.56, 2.05), "led_green", axis="Y", seg=8)
    # ESD tezgâhı ve topraklama noktası (bölme önünde).
    a.box((1.6, 0.75, 0.05), (2.3, 0.6, 0.9), "plastic_blue", bevel=0.005)
    for sx in (-0.75, 0.75):
        a.box((0.05, 0.7, 0.88), (2.3 + sx, 0.6, 0.44), "alu", bevel=0)
    a.box((1.6, 0.05, 0.6), (2.3, 0.95, 1.25), "grey_light", bevel=0)
    a.box((0.5, 0.35, 0.3), (1.9, 0.65, 1.08), "screen", bevel=0.01)
    # --- Ön sol avlu: klima santrali (AHU) + kanallar sol duvara.
    ax, ay = -6.8, -5.6
    a.box((1.7, 3.6, 2.0), (ax, ay, 1.05), BODY, bevel=0.03, seg=2)
    a.box((1.9, 3.8, 0.1), (ax, ay, 0.05), "concrete_dark", bevel=0)
    a.box((1.72, 3.62, 0.12), (ax, ay, 2.06), ESD, bevel=0)
    for k in range(3):
        a.box((0.01, 1.0, 1.4), (ax + 0.86, ay - 1.15 + k * 1.15, 1.0), "grey_light", bevel=0, lod=1)
        a.box((0.03, 0.06, 0.25), (ax + 0.87, ay - 0.75 + k * 1.15, 1.0), "steel_dark", bevel=0, lod=1)
    for j in (-1.0, 0.2):
        a.cyl(0.45, 0.12, (ax, ay + j, 2.16), "grey", seg=14)
        a.cyl(0.08, 0.05, (ax, ay + j, 2.24), "black", seg=6, lod=1)
    a.vent_duct([(ax, ay + 1.4, 2.3), (ax, ay + 1.4, 4.3), (ax, -1.4, 4.3), (X0 - 0.15, -1.4, 4.3)], size=0.55,
                mat="galv")
    a.vent_duct([(ax + 0.45, ay + 1.0, 2.3), (ax + 0.45, ay + 1.0, 3.6), (ax + 0.45, 0.8, 3.6),
                 (X0 - 0.15, 0.8, 3.6)], size=0.4, mat="galv")
    # --- Arka şerit: dikey sıvı azot tankı + buharlaştırıcı.
    nx, ny = 5.6, 6.9
    a.lathe([(0.0, 1.0), (0.7, 1.0), (0.75, 1.2), (0.75, 6.6), (0.55, 7.05), (0.0, 7.15)], (nx, ny, 0), BODY, seg=14)
    for k in range(3):
        a.box((0.12, 0.12, 1.1), (nx + math.cos(k * 2.1) * 0.55, ny + math.sin(k * 2.1) * 0.55, 0.55), "steel_dark",
              bevel=0)
    a.cyl(0.77, 0.12, (nx, ny, 5.2), ESD, seg=14, caps=False)
    for k in range(2):
        vx = 7.0
        vy = 6.4 + k * 0.7
        a.box((0.08, 0.5, 4.2), (vx, vy, 2.1), "alu", bevel=0)
        a.box((0.5, 0.08, 4.2), (vx, vy, 2.1), "alu", bevel=0)
    a.tube([(nx + 0.6, ny - 0.3, 1.3), (6.9, 6.1, 1.3), (6.9, 6.1, 5.6), (2.5, 6.1, 5.6), (2.5, Y1 - 0.3, 5.6),
            (2.5, Y1 - 0.3, 3.2)], 0.04, "copper", seg=6)
    # --- Hol içi: ESD ürün rafı (kart kutuları).
    rack_lite(a, (6.75, 0.6, 0.04), w=4.0, d=1.0, h=2.4, levels=4, color=ESD, beams="grey_light", rot=math.pi / 2,
              decks="grey_light")
    for lvl in range(4):
        z = 0.04 + 0.12 + lvl * 2.2 / 4 + 0.06
        for k in range(4):
            if (k + lvl) % 4 == 3:
                continue
            a.box((0.5, 0.7, 0.28), (6.75, -0.8 + k * 0.95, z + 0.14), "plastic_black" if k % 2 else ESD, bevel=0)
    a.box((1.2, 0.8, 0.006), (-3.6, -0.8, 0.045), ESD, bevel=0)
    a.box((1.1, 0.7, 0.008), (-3.6, -0.8, 0.047), "floor_esd", bevel=0)
    out.append(kit.finish(a))

    # --- Ana hat: SMT dizgi hattı.
    b = kit.Asset(f"{S}.line")
    y = 3.3
    # Yükleyici (magazin asansörü).
    lx = -2.6
    b.box((0.8, 1.0, 0.9), (lx, y, 0.45), BODY, bevel=0.03, seg=2)
    b.box((0.81, 1.01, 0.05), (lx, y, 0.92), ESD, bevel=0)
    for sx in (-0.33, 0.33):
        b.box((0.05, 0.6, 1.0), (lx + sx, y, 1.45), "alu", bevel=0)
    b.box((0.6, 0.55, 0.62), (lx, y, 1.45), "grey", bevel=0.01)
    for k in range(10):
        b.box((0.56, 0.5, 0.012), (lx, y, 1.18 + k * 0.055), "pcb", bevel=0, lod=1 if k % 2 else 0)
    # Krem lehim yazıcı.
    px = -1.45
    module(b, px, y, 1.2)
    p = b.part("print.slidey", (px, y, 1.35))
    b.box((0.7, 0.08, 0.12), (px, y, 1.35), "steel", bevel=0.005, part=p)
    b.box((0.6, 0.02, 0.1), (px, y - 0.05, 1.26), "copper", bevel=0, part=p)
    b.beacon((px - 0.45, y + 0.45, 1.46), "andon")
    # Dizgi (pick & place) makinesi: camlı kapak, portal + kafa, besleyici bankası.
    mx = 0.4
    module(b, mx, y, 1.9, hood=False)
    b.box((1.9, 1.15, 0.08), (mx, y, 1.02), "grey_light", bevel=0.005)
    for sx in (-0.92, 0.92):
        b.box((0.06, 1.15, 0.6), (mx + sx, y, 1.35), BODY, bevel=0.005)
    b.box((1.9, 1.15, 0.06), (mx, y, 1.67), BODY, bevel=0.01)
    b.box((1.8, 0.02, 0.6), (mx, y - 0.575, 1.35), "glass", bevel=0)
    b.box((1.8, 1.1, 0.02), (mx, y, 1.66), "glass", bevel=0)
    for sy in (-0.45, 0.45):
        b.box((1.8, 0.08, 0.06), (mx, y + sy, 1.55), "steel_dark", bevel=0)  # X kızakları
    pg = b.part("pnp.gantry.slide", (mx, y, 1.5))
    b.box((0.14, 1.0, 0.12), (mx, y, 1.5), ESD, bevel=0.01, part=pg)
    b.part("pnp.head.slidey", (mx - 0.12, y, 1.38), parent="pnp.gantry.slide")
    b.box((0.12, 0.2, 0.22), (mx - 0.12, y, 1.38), "grey", bevel=0.01, part="pnp.head.slidey")
    for k in range(4):
        b.cyl(0.01, 0.12, (mx - 0.12 + (k - 1.5) * 0.025, y - 0.05, 1.22), "chrome", seg=4, part="pnp.head.slidey")
    for k in range(10):
        fx = mx - 0.85 + k * 0.19
        b.box((0.15, 0.45, 0.18), (fx, y - 0.85, 0.98), "grey", bevel=0, lod=1 if k % 2 else 0)
        b.cyl(0.16, 0.03, (fx, y - 1.0, 1.25), "plastic_black" if k % 3 else "plastic_white", axis="X", seg=12,
              lod=1 if k % 2 else 0)
    b.box((1.95, 0.55, 0.05), (mx, y - 0.85, 0.88), ESD, bevel=0)
    b.box((0.4, 0.06, 0.3), (mx + 0.95, y - 0.66, 1.6), "screen", bevel=0, rot=(0.3, 0, 0))
    # Reflow fırını: uzun gövde, ısıtma bölgeleri, ışıyan pencereler, egzoz bacaları.
    ox = 2.65
    b.box((2.5, 1.2, 0.9), (ox, y, 0.5), BODY, bevel=0.03, seg=2)
    b.box((2.5, 1.15, 0.45), (ox, y, 1.18), "grey_light", bevel=0.04, seg=2)
    b.box((2.51, 1.21, 0.05), (ox, y, 0.96), ESD, bevel=0)
    for k in range(5):
        b.box((0.02, 1.17, 0.46), (ox - 1.0 + k * 0.5, y, 1.18), "grey", bevel=0, lod=1)
    p = b.part("oven.glow", (ox - 0.35, y - 0.61, 0.62))
    for k in range(4):
        b.box((0.3, 0.02, 0.12), (ox - 1.0 + k * 0.45, y - 0.605, 0.62), "off", bevel=0, part=p)
    b.box((0.4, 0.02, 0.25), (ox + 0.95, y - 0.605, 0.62), "glass_dark", bevel=0)  # soğutma bölgesi
    for k in range(2):
        b.cyl(0.09, 2.6, (ox - 0.6 + k * 1.0, y + 0.3, 2.7), "alu", seg=10)
    b.box((0.4, 0.01, 0.25), (ox + 0.9, y - 0.585, 1.25), "screen", bevel=0)
    # AOI.
    ax = 4.4
    module(b, ax, y, 0.95, H=1.6)
    b.box((0.3, 0.3, 0.25), (ax, y, 1.72), "black", bevel=0.01)
    b.box((0.35, 0.06, 0.25), (ax + 0.2, y - 0.66, 1.4), "screen", bevel=0)
    # Boşaltıcı.
    ux = 5.25
    b.box((0.7, 1.0, 0.9), (ux, y, 0.45), BODY, bevel=0.03, seg=2)
    b.box((0.71, 1.01, 0.05), (ux, y, 0.92), ESD, bevel=0)
    b.box((0.55, 0.55, 0.5), (ux, y, 1.3), "grey", bevel=0.01)
    for k in range(5):
        b.box((0.5, 0.5, 0.012), (ux, y, 1.12 + k * 0.08), "pcb", bevel=0, lod=1)
    # Kart konveyörü (tüm hat boyunca, makinelerin arasında görünür).
    for sy in (-0.12, 0.12):
        b.box((8.2, 0.03, 0.05), (1.3, y + sy, ZC - 0.02), "alu", bevel=0)
    p = b.part("pcb.belt", (1.3, y, ZC - 0.035))
    b.box((8.1, 0.2, 0.012), (1.3, y, ZC - 0.035), "rubber", bevel=0, part=p)
    hmi(b, (5.3, 2.35, 0.04), rot=0.0, color=BODY)
    # Modül sinyal kuleleri, operatör ekran kolları, üst kablo kanalı.
    for (sx, h) in ((-2.3, 1.75), (0.95, 1.7), (3.7, 1.62), (4.75, 1.6)):
        b.cyl(0.012, 0.25, (sx, y + 0.45, h + 0.12), "steel_dark", seg=4, lod=1)
        for j, c in enumerate(("led_red", "led_amber", "led_green")):
            b.cyl(0.03, 0.05, (sx, y + 0.45, h + 0.27 + j * 0.055), c if c == "led_green" else "off", seg=8)
    for (sx, zz) in ((-1.45, 1.5), (4.4, 1.65)):
        b.box((0.04, 0.3, 0.04), (sx + 0.4, y - 0.7, zz), "steel_dark", bevel=0)
        b.box((0.42, 0.04, 0.28), (sx + 0.4, y - 0.86, zz + 0.1), "black", bevel=0.005, rot=(0.25, 0, 0))
        b.box((0.38, 0.01, 0.24), (sx + 0.4, y - 0.885, zz + 0.1), "led_blue", bevel=0, rot=(0.25, 0, 0), lod=1)
    b.box((8.0, 0.25, 0.1), (1.3, y + 0.75, 2.2), "grey_light", bevel=0.005)
    for xx in (-2.4, 0.4, 2.6, 4.8):
        b.box((0.04, 0.04, 2.2 - 1.5), (xx, y + 0.75, 1.85), "steel_dark", bevel=0, lod=1)
    b.marker("belt0", (-2.2, y, ZC))
    b.marker("belt1", (5.0, y, ZC))
    b.marker("stock", (6.75, 0.6, 0.0), math.pi / 2)
    b.marker("raw", (-3.6, -0.8, 0.05))
    b.marker("crew0", (-1.45, 2.15, 0.04), math.pi / 2)
    b.marker("crew1", (0.4, 2.0, 0.04), math.pi / 2)
    b.marker("crew2", (4.4, 2.15, 0.04), math.pi / 2)
    b.marker("crew3", (2.3, -0.1, 0.04), math.pi / 2)
    b.marker("service", (1.3, 4.6, 0.04), -math.pi / 2)
    b.marker("fx", (ox, y, 1.3))
    b.marker("smoke", (ox - 0.6, y + 0.3, 1.8))
    out.append(kit.finish(b))

    # --- Teknoloji 2: röntgen muayene kabini + rework tezgâhı.
    t = kit.Asset(f"{S}.tech2")
    tx, ty = -1.6, -0.2
    t.box((1.3, 1.1, 1.75), (tx, ty, 0.9), "grey_light", bevel=0.04, seg=2)
    t.box((1.32, 1.12, 0.08), (tx, ty, 1.0), ESD, bevel=0)
    t.box((0.6, 0.02, 0.4), (tx - 0.1, ty - 0.56, 1.3), "glass_dark", bevel=0)
    t.sign((tx + 0.4, ty - 0.56, 1.45), w=0.22, h=0.22, color="yellow", icon="warn", face="-y")
    p = t.part("xray.glow", (tx - 0.1, ty - 0.565, 1.55))
    t.box((0.5, 0.012, 0.04), (tx - 0.1, ty - 0.565, 1.55), "off", bevel=0, part=p)
    t.box((0.5, 0.06, 0.32), (tx + 0.25, ty - 0.7, 1.95), "screen", bevel=0.01)
    t.box((0.05, 0.05, 0.3), (tx + 0.25, ty - 0.65, 1.75), "steel_dark", bevel=0)
    # Rework tezgâhı: ESD üst tabla, mikroskop, lehim istasyonu.
    wx = tx + 1.6
    t.box((1.4, 0.75, 0.05), (wx, ty, 0.9), ESD, bevel=0.005)
    for sx in (-0.65, 0.65):
        t.box((0.05, 0.7, 0.88), (wx + sx, ty, 0.44), "alu", bevel=0)
    t.box((1.4, 0.05, 0.5), (wx, ty + 0.36, 1.2), "grey_light", bevel=0)
    t.box((0.06, 0.06, 0.45), (wx - 0.2, ty + 0.15, 1.15), "black", bevel=0)
    t.cyl(0.05, 0.25, (wx - 0.2, ty + 0.0, 1.3), "black", seg=10, rot=(0.6, 0, 0))
    t.box((0.25, 0.2, 0.1), (wx + 0.35, ty + 0.05, 0.98), "grey", bevel=0.01)
    t.box((0.3, 0.25, 0.01), (wx, ty - 0.1, 0.93), "pcb", bevel=0)
    t.box((0.5, 0.5, 0.45), (wx, ty - 0.75, 0.25), "plastic_black", bevel=0.03)  # ESD sandalye
    out.append(kit.finish(t))

    # --- Teknoloji 3: akıllı makara kuleleri (LED'li raflar).
    u = kit.Asset(f"{S}.tech3")
    for k in range(3):
        rx, ry = 2.6 + k * 0.85, -1.9
        u.box((0.75, 0.75, 2.1), (rx, ry, 1.05), BODY, bevel=0.03, seg=2)
        u.box((0.77, 0.77, 0.1), (rx, ry, 2.12), ESD, bevel=0)
        u.box((0.55, 0.02, 1.4), (rx, ry - 0.38, 1.15), "glass_dark", bevel=0)
        p = u.part(f"t{k}.reel.lamp_green", (rx, ry - 0.39, 1.15))
        for j in range(4):
            u.box((0.5, 0.012, 0.02), (rx, ry - 0.39, 0.65 + j * 0.33), "off", bevel=0, part=p)
        u.box((0.25, 0.02, 0.16), (rx, ry - 0.385, 1.95), "screen", bevel=0)
    out.append(kit.finish(u))
    return out
