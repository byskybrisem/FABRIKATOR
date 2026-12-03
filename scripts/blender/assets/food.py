"""Gıda: un paketleme tesisi. Hammadde buğday, ürün un çuvalı.

Kimlik: beyaz hijyenik panel + paslanmaz süpürgelik, düz çatı ve yüksek parapet, beyaz epoksi zemin
üzerinde yeşil yürüme yolu, soğuk beyaz ışık; dışarıda paslanmaz un siloları ve kovalı elevatör
(arka şerit), buğday kabul bunkeri ve eğik helezon (ön sol avlu). Kumanda odası sol arka köşede.
Makine: çuval dolum ve paketleme hattı (Paketleme hattı). Animasyon düğümleri: spout.lift (dolum
ağzı + çuval kelepçesi), seal.ram (ağız dikiş/kapama kafası), sack.belt (çuval bandı),
pal.base > pal.shoulder > pal.elbow > pal.wrist (paletleme robotu), andon.lamp_*.
Teknoloji 2: eleme makinesi (plansifter, sift.shake). Teknoloji 3: streç sarma (wrap.spin, film.lift).
"""
import math

import kit
from _hall import X0, X1, Y0, Y1, hall
from _props import belt_lite, floor_zone, guard, hmi, ladder, motor_lite, rack_lite, robot_arm, sack, sack_pallet, \
    silo

DEPS = ["_hall.py", "_props.py"]
S = "food"
SS = "stainless"


def bagger(a, x, y):
    """Çuval dolum kulesi: paslanmaz şase, tartım bunkeri, dolum ağzı (lift), toz emiş."""
    for sx in (-0.6, 0.6):
        for sy in (-0.5, 0.5):
            a.box((0.08, 0.08, 3.0), (x + sx, y + sy, 1.5), SS, bevel=0)
    for z in (0.08, 1.85, 3.0):
        for sy in (-0.5, 0.5):
            a.box((1.28, 0.08, 0.08), (x, y + sy, z), SS, bevel=0)
        for sx in (-0.6, 0.6):
            a.box((0.08, 1.08, 0.08), (x + sx, y, z), SS, bevel=0)
    a.box((1.3, 1.1, 0.04), (x, y, 3.06), "galv", bevel=0, lod=1)
    # Tartım bunkeri (koni) ve besleme bunkeri.
    a.lathe([(0.1, 2.0), (0.5, 2.5), (0.5, 3.0), (0.0, 3.0)], (x, y, 0), SS, seg=16)
    a.lathe([(0.08, 3.1), (0.38, 3.4), (0.38, 3.85), (0.0, 3.85)], (x, y, 0), SS, seg=16)
    for k in range(3):
        a.box((0.06, 0.06, 0.1), (x + (k - 1) * 0.35, y - 0.5, 2.55), "green", bevel=0, lod=1)  # yük hücreleri
    a.box((0.3, 0.25, 0.25), (x + 0.35, y, 2.05), "green", bevel=0.02)  # klape aktüatörü
    a.cyl(0.07, 0.3, (x + 0.55, y, 2.05), "chrome", axis="X", seg=8)
    # Dolum ağzı + kelepçe + asılı çuval: yukarı-aşağı (lift).
    p = a.part("spout.lift", (x, y, 1.6))
    a.cyl(0.13, 0.55, (x, y, 1.6), SS, seg=14, part=p)
    a.box((0.6, 0.3, 0.06), (x, y, 1.33), "green", bevel=0.01, part=p)
    for sx in (-0.25, 0.25):
        a.box((0.05, 0.34, 0.16), (x + sx, y, 1.25), "grey", bevel=0.005, part=p)
    a.box((0.46, 0.3, 0.62), (x, y, 0.98), "sack", bevel=0.08, seg=2, part=p)
    a.box((0.36, 0.22, 0.08), (x, y, 1.32), "sack", bevel=0.02, part=p)
    # Toz emiş başlığı ve kanal.
    a.box((0.5, 0.4, 0.2), (x, y + 0.35, 1.75), SS, bevel=0.02)
    a.tube([(x, y + 0.45, 1.85), (x, y + 0.45, 3.5), (x - 0.3, Y1 - 0.25, 3.9), (x - 0.3, Y1 - 0.25, 4.6)], 0.09,
           SS, seg=8)
    # Silodan gelen un borusu (duvardan).
    a.tube([(x, Y1 - 0.15, 4.4), (x, y, 4.4), (x, y, 3.85)], 0.11, SS, seg=10)
    a.cyl(0.16, 0.08, (x, y + 0.6, 4.4), "green", axis="Y", seg=10, lod=1)
    # Kumanda panosu.
    a.box((0.55, 0.3, 0.75), (x + 0.95, y - 0.35, 1.35), "white", bevel=0.02)
    a.box((0.4, 0.01, 0.28), (x + 0.95, y - 0.505, 1.45), "screen", bevel=0)
    a.box((0.36, 0.01, 0.22), (x + 0.95, y - 0.51, 1.45), "led_blue", bevel=0, lod=1)
    a.box((0.06, 0.06, 1.0), (x + 0.95, y - 0.35, 0.5), SS, bevel=0)


def sealer(a, x, y):
    """Çuval ağzı kapama: dikme, kol, dikiş kafası (ram)."""
    a.box((0.14, 0.14, 1.5), (x, y - 0.55, 0.75), SS, bevel=0)
    a.box((0.5, 0.4, 0.04), (x, y - 0.55, 0.02), SS, bevel=0)
    a.box((0.16, 0.6, 0.12), (x, y - 0.3, 1.45), SS, bevel=0.01)
    a.box((0.5, 0.36, 0.32), (x, y - 0.62, 1.2), "white", bevel=0.02)
    a.cyl(0.03, 0.03, (x - 0.15, y - 0.81, 1.25), "led_green", axis="Y", seg=8, lod=1)
    p = a.part("seal.ram", (x, y, 1.25))
    a.box((0.3, 0.28, 0.3), (x, y - 0.05, 1.25), "green", bevel=0.02, part=p)
    a.box((0.06, 0.1, 0.22), (x, y + 0.02, 1.02), "chrome", bevel=0, part=p)
    a.box((0.2, 0.06, 0.05), (x, y + 0.08, 0.92), "steel_dark", bevel=0, part=p)
    # Çuval ağzı kılavuzları (bant üstünde).
    for sy in (-0.3, 0.3):
        a.box((1.6, 0.03, 0.06), (x - 0.2, y + sy, 0.95), SS, bevel=0)


def build():
    out = []
    a = kit.Asset(f"{S}.hall")
    hall(a, wall="white", band="green", floor="floor_white", H=5.0, roof="parapet", plinth="green",
         wall_ribs=False, office=True, columns="grey_light", light_cold=True, accent="green", style="sanitary",
         door="grey_light")
    # Yeşil yürüme yolu.
    a.box((X1 - X0 - 0.6, 0.9, 0.006), ((X0 + X1) / 2 + 0.1, Y0 + 0.55, 0.044), "floor_green", bevel=0)
    a.box((0.9, 3.6, 0.006), (4.0, -0.9, 0.044), "floor_green", bevel=0)
    # --- Arka şerit: iki paslanmaz un silosu + kovalı elevatör + dağıtım boruları.
    for k, x in enumerate((2.9, 5.6)):
        silo(a, (x, 6.95, 0), 1.05, 4.6, mat=SS, cone=1.0, leg_h=2.2, ladder_face="+x" if k else None,
             top_rail=k == 0, seg=12, bands=1, band_mat="green")
    ex, ey = 0.6, 7.1
    a.box((0.55, 0.85, 8.4), (ex, ey, 4.2), "white", bevel=0)
    a.box((0.8, 1.1, 0.7), (ex, ey, 8.6), "green", bevel=0.02)
    a.box((0.9, 1.2, 0.5), (ex, ey, 0.25), "green", bevel=0.02)
    for k in range(5):
        a.box((0.6, 0.9, 0.04), (ex, ey, 1.6 + k * 1.4), "steel_dark", bevel=0, lod=1)
    motor_lite(a, (ex + 0.6, ey, 8.6), axis="X", r=0.14, l=0.36, color="green")
    for x in (2.9, 5.6):
        a.tube([(ex, ey - 0.3, 8.4), (x - 0.7, ey - 0.2, 7.85)], 0.12, SS, seg=8)
    a.tube([(2.9, 6.95, 1.1), (2.9, 6.1, 1.0), (2.9, 6.1, 4.4), (2.9, Y1 + 0.1, 4.4)], 0.11, SS, seg=6)
    # --- Ön sol avlu: buğday kabul bunkeri (ızgara) + eğik helezon (sol duvara girer).
    px, py = -6.8, -6.2
    a.box((2.0, 2.4, 0.12), (px, py, 0.06), "concrete_dark", bevel=0.01)
    a.box((1.6, 2.0, 0.02), (px, py, 0.125), "iron", bevel=0)
    for k in range(9):
        a.box((1.6, 0.03, 0.03), (px, py - 0.9 + k * 0.225, 0.14), "galv", bevel=0, lod=1)
    a.box((1.7, 0.12, 0.6), (px, py + 1.1, 0.3), "yellow", bevel=0.01)
    a.cyl(0.18, 9.0, (px + 0.3, -1.7, 2.6), "grey_light", axis="Y", seg=10)
    a.box((0.5, 0.6, 0.5), (px + 0.3, py + 1.4, 0.45), "green", bevel=0.02)
    motor_lite(a, (px + 0.3, py + 1.85, 0.5), axis="Y", r=0.12, l=0.3, color="green")
    for y in (-5.0, -2.0, 1.0):
        a.box((0.1, 0.1, 2.6), (px + 0.3, y, 1.3), "steel_dark", bevel=0)
    a.tube([(px + 0.3, 2.7, 2.6), (px + 0.3, 3.4, 2.6), (px + 0.3, 3.4, 4.6), (X0 - 0.1, 3.4, 4.6)], 0.15,
           "grey_light", seg=6)
    # --- Hol içi: ürün rafı (çuval paletleri).
    rack_lite(a, (6.75, 0.6, 0.04), w=4.0, d=1.0, h=3.0, levels=3, color="green", beams="grey_light", rot=math.pi / 2)
    for lvl in range(3):
        z = 0.04 + 0.12 + lvl * 2.8 / 3 + 0.06
        for k in range(2):
            if lvl == 2 and k == 1:
                continue
            yy = -0.35 + k * 1.9
            a.box((1.0, 1.2, 0.12), (6.75, yy, z + 0.06), "wood", bevel=0)
            a.box((0.95, 1.15, 0.55 if lvl < 2 else 0.4), (6.75, yy, z + 0.12 + (0.275 if lvl < 2 else 0.2)), "sack",
                  bevel=0)
    floor_zone(a, (-3.5, -1.3), 1.6, 1.4, color="green")
    # Lavabo + el dezenfeksiyon istasyonu (hijyen girişi).
    a.box((0.9, 0.45, 0.85), (-1.0, Y1 - 0.3, 0.43), SS, bevel=0)
    a.box((0.7, 0.35, 0.06), (-1.0, Y1 - 0.3, 0.86), "chrome", bevel=0)
    a.box((0.3, 0.12, 0.45), (0.0, Y1 - 0.08, 1.4), "white", bevel=0)
    a.sign((0.6, Y1 - 0.02, 1.7), w=0.4, h=0.4, color="blue", border="white", icon="helmet", face="-y")
    out.append(kit.finish(a))

    # --- Ana hat: dolum kulesi + çuval bandı + ağız kapama + metal dedektörü + paletleme robotu.
    b = kit.Asset(f"{S}.line")
    by = 3.5
    bagger(b, -1.8, by)
    belt_lite(b, (0.55, by, 0.04), 4.7, w=0.7, h=0.55, axis="X", prefix="sack.belt", frame=SS, motor="green",
              motor_side=1)
    sealer(b, 0.0, by)
    # Metal dedektörü + kontrol tartısı (tünel).
    mx = 1.6
    b.box((0.6, 0.95, 0.12), (mx, by, 0.6), SS, bevel=0.01)
    for sy in (-0.42, 0.42):
        b.box((0.6, 0.1, 0.8), (mx, by + sy, 0.95), "white", bevel=0.02)
    b.box((0.6, 0.95, 0.18), (mx, by, 1.4), "white", bevel=0.02)
    b.box((0.4, 0.01, 0.12), (mx, by - 0.48, 1.4), "screen", bevel=0)
    b.cyl(0.025, 0.02, (mx + 0.2, by - 0.48, 1.18), "led_green", axis="Y", seg=8, lod=1)
    b.box((0.06, 0.06, 0.5), (mx + 0.55, by - 0.45, 0.83), SS, bevel=0)
    b.box((0.5, 0.06, 0.05), (mx + 0.55, by - 0.2, 0.83), "red", bevel=0)  # ayırma kolu
    # Paletleme robotu + palet + emniyet çiti.
    rx, ry = 3.95, 2.65
    b.box((0.7, 0.7, 0.5), (rx, ry, 0.29), "grey_light", bevel=0.02)
    robot_arm(b, (rx, ry, 0.54), "pal.", color="green", s=1.0, dy=1)
    sack_pallet(b, (4.95, 4.05, 0.04), color="sack", layers=3)
    guard(b, [(3.0, 1.85), (5.85, 1.85), (5.85, 4.85)], h=1.9, frame="yellow", fill="glass", post=0.05)
    b.beacon((-1.2, 2.95, 3.06), "andon")
    hmi(b, (3.2, 1.55, 0.04), rot=0.0, color="white")
    b.marker("belt0", (-1.6, by, 0.6))
    b.marker("belt1", (2.75, by, 0.6))
    b.marker("stock", (6.75, 0.6, 0.0), math.pi / 2)
    b.marker("raw", (-3.5, -1.3, 0.05))
    b.marker("crew0", (-1.8, 2.3, 0.04), math.pi / 2)
    b.marker("crew1", (0.0, 2.35, 0.04), math.pi / 2)
    b.marker("crew2", (1.6, 2.4, 0.04), math.pi / 2)
    b.marker("crew3", (3.2, 1.1, 0.04), math.pi / 2)
    b.marker("service", (-0.6, 4.6, 0.04), -math.pi / 2)
    b.marker("fx", (-1.8, by, 1.5))
    b.marker("smoke", (-1.2, by, 2.4))
    out.append(kit.finish(b))

    # --- Teknoloji 2: plansifter (asılı eleme makinesi, sallanır).
    t = kit.Asset(f"{S}.tech2")
    sx, sy = -1.3, 0.2
    for dx in (-0.95, 0.95):
        for dy in (-0.75, 0.75):
            t.box((0.1, 0.1, 2.8), (sx + dx, sy + dy, 1.4), "green", bevel=0)
    for dy in (-0.75, 0.75):
        t.box((2.0, 0.12, 0.14), (sx, sy + dy, 2.8), "green", bevel=0.01)
    t.box((0.12, 1.6, 0.14), (sx - 0.95, sy, 2.8), "green", bevel=0)
    t.box((0.12, 1.6, 0.14), (sx + 0.95, sy, 2.8), "green", bevel=0)
    p = t.part("sift.shake", (sx, sy, 1.3))
    t.box((1.5, 1.15, 0.95), (sx, sy, 1.3), "white", bevel=0.04, seg=2, part=p)
    for k in range(6):
        t.box((1.52, 1.17, 0.03), (sx, sy, 0.92 + k * 0.15), "grey_light", bevel=0, part=p, lod=1)
    t.box((0.4, 0.4, 0.2), (sx, sy, 0.75), "grey", bevel=0.02, part=p)
    for dx in (-0.65, 0.65):
        for dy in (-0.5, 0.5):
            t.cyl(0.015, 1.0, (sx + dx, sy + dy, 2.25), "steel_dark", seg=4, lod=1)
    for dx in (-0.4, 0.0, 0.4):
        t.cyl(0.09, 0.45, (sx + dx, sy - 0.45, 0.5), "cotton", seg=10)  # esnek çıkış çorapları
        t.cyl(0.11, 0.1, (sx + dx, sy - 0.45, 0.25), SS, seg=10)
    t.cyl(0.1, 0.55, (sx, sy, 2.1), "cotton", seg=10)
    t.tube([(sx, sy, 2.4), (sx, sy, 4.3), (sx, Y1 - 0.15, 4.3)], 0.1, SS, seg=8)
    out.append(kit.finish(t))

    # --- Teknoloji 3: streç sarma makinesi.
    u = kit.Asset(f"{S}.tech3")
    wx, wy = 2.6, -1.3
    u.cyl(1.0, 0.12, (wx, wy, 0.06), "grey", seg=24, bevel=0.01)
    u.box((0.7, 0.25, 0.12), (wx + 0.2, wy - 1.05, 0.06), "yellow", bevel=0.01)  # rampa
    p = u.part("wrap.spin", (wx, wy, 0.14))
    u.cyl(0.92, 0.04, (wx, wy, 0.14), SS, seg=24, part=p)
    u.box((1.2, 1.0, 0.14), (wx, wy, 0.23), "wood", bevel=0, part=p)
    u.box((1.18, 0.98, 0.75), (wx, wy, 0.68), "sack", bevel=0.04, part=p)
    u.box((1.22, 1.02, 0.5), (wx, wy, 0.62), "glass_frost", bevel=0.03, part=p)  # streç film
    mx_ = wx + 1.35
    u.box((0.28, 0.28, 2.6), (mx_, wy, 1.3), "green", bevel=0.02)
    u.box((0.5, 0.6, 0.15), (mx_, wy, 0.075), "grey", bevel=0.01)
    p = u.part("film.lift", (mx_ - 0.25, wy, 0.6))
    u.box((0.3, 0.45, 0.35), (mx_ - 0.25, wy, 0.6), "grey_light", bevel=0.02, part=p)
    u.cyl(0.07, 0.5, (mx_ - 0.42, wy, 0.6), "glass_frost", seg=10, part=p)
    u.box((0.4, 0.3, 0.6), (mx_ + 0.1, wy - 0.6, 1.1), "white", bevel=0.02)
    u.box((0.28, 0.01, 0.18), (mx_ + 0.1, wy - 0.755, 1.2), "screen", bevel=0)
    u.box((0.05, 0.05, 0.8), (mx_ + 0.1, wy - 0.6, 0.4), SS, bevel=0)
    out.append(kit.finish(u))
    return out
