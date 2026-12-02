"""Otomotiv parçaları: CNC talaşlı imalat hücresi. Hammadde alaşım kütüğü, ürün mil yatağı.

Kimlik: alt kısmı boyalı blok, üstü yatay nervürlü mavi-gri profil sac duvar, eğrisel testere dişi
(bowstring) çatı, lacivert çelik çerçeve, koyu hücre zeminleri + sarı yürüme yolları; dışarıda talaş
konteynerleri, kompresör kabini ve dikey hava tankı (ön sol avlu), soğutma kulesi (arka şerit).
Makine: dikey işleme merkezi (CNC hücresi) + 6 eksenli yükleme robotu + emniyet çiti.
Animasyon düğümleri: cnc.door (sürgülü kapı), cnc.spin (iş mili), r.base > r.shoulder > r.elbow >
r.wrist (robot kolu), in.belt / out.belt (giriş/çıkış bantları), chip.belt (talaş konveyörü), andon.lamp_*.
Teknoloji 2: CNC torna (lathe.door, lathe.spinx). Teknoloji 3: koordinat ölçme makinesi
(cmm.slide köprü, cmm.probe.slidey ölçüm kafası).
"""
import math

import kit
from _hall import X0, X1, Y0, Y1, hall
from _props import belt_lite, floor_zone, guard, ladder, motor_lite, rack_lite, robot_arm

DEPS = ["_hall.py", "_props.py"]
S = "automotive"
BODY = "grey_light"
ACC = "navy"


def cnc(a, x, y, pre="cnc"):
    """Dikey işleme merkezi: kabin, sürgülü kapı, iş mili, tabla, takım magazini, kumanda paneli."""
    W, D, H = 2.4, 1.8, 2.35
    fy = y - D / 2
    a.box((W + 0.1, D + 0.1, 0.25), (x, y, 0.13), "iron", bevel=0.02)
    a.box((W, D, 0.75), (x, y, 0.62), BODY, bevel=0.03, seg=2)  # alt gövde
    a.box((W, D, 0.08), (x, y, 1.02), ACC, bevel=0.005)
    # Kabin: yan duvarlar, tavan, arka; ön yüzde kapı boşluğu (iç mekân görünür).
    a.box((0.55, D, H - 1.05), (x - W / 2 + 0.275, y, 1.05 + (H - 1.05) / 2), BODY, bevel=0.03)
    a.box((0.6, D, H - 1.05), (x + W / 2 - 0.3, y, 1.05 + (H - 1.05) / 2), BODY, bevel=0.03)
    a.box((W, 0.15, H - 1.05), (x, y + D / 2 - 0.075, 1.05 + (H - 1.05) / 2), BODY, bevel=0.02)
    a.box((W, D, 0.2), (x, y, H + 0.1), BODY, bevel=0.03, seg=2)
    a.box((W + 0.02, D + 0.02, 0.06), (x, y, H - 0.02), ACC, bevel=0)
    a.box((W * 0.55, 0.03, 0.25), (x - 0.1, fy - 0.012, H + 0.06), ACC, bevel=0)  # isimsiz alın bandı
    # İç: tabla, mengene, kütük, kolon, iş mili başlığı.
    a.box((1.2, 0.8, 0.12), (x - 0.1, y - 0.1, 1.12), "steel", bevel=0.005)
    a.box((0.5, 0.25, 0.14), (x - 0.1, y - 0.1, 1.25), ACC, bevel=0.005)
    a.cyl(0.11, 0.18, (x - 0.1, y - 0.1, 1.38), "alu", seg=12)
    a.box((0.7, 0.4, 1.3), (x - 0.1, y + 0.6, 1.7), "grey", bevel=0.02)
    a.box((0.4, 0.5, 0.5), (x - 0.1, y + 0.25, 2.0), "grey", bevel=0.02)
    p = a.part(f"{pre}.spin", (x - 0.1, y + 0.1, 1.68))
    a.cyl(0.08, 0.22, (x - 0.1, y + 0.1, 1.7), "steel_dark", seg=10, part=p)
    a.cyl(0.03, 0.14, (x - 0.1, y + 0.1, 1.52), "chrome", seg=6, part=p)
    a.box((0.02, 0.1, 0.12), (x - 0.1 + 0.07, y + 0.1, 1.72), "yellow", bevel=0, part=p)
    # Sürgülü kapı (kapalıyken boşluğu kapatır; boşta +X yönünde açılır).
    p = a.part(f"{pre}.door", (x - 0.15, fy - 0.05, 1.65))
    a.box((1.3, 0.05, 1.25), (x - 0.15, fy - 0.05, 1.65), BODY, bevel=0.01, part=p)
    a.box((0.9, 0.02, 0.75), (x - 0.15, fy - 0.08, 1.75), "glass", bevel=0, part=p)
    a.box((0.05, 0.06, 0.5), (x - 0.72, fy - 0.1, 1.6), "chrome", bevel=0.005, part=p)
    a.box((W, 0.06, 0.06), (x, fy - 0.06, 2.3), "steel_dark", bevel=0)  # kapı rayı
    # Takım magazini (sol yan, disk).
    a.cyl(0.55, 0.3, (x - W / 2 - 0.15, y + 0.2, 1.75), "grey", axis="X", seg=20, bevel=0.01)
    a.cyl(0.45, 0.32, (x - W / 2 - 0.15, y + 0.2, 1.75), ACC, axis="X", seg=20)
    # Kumanda paneli (sağ ön köşe, döner kol).
    a.box((0.55, 0.14, 0.75), (x + W / 2 + 0.05, fy - 0.15, 1.55), "black", bevel=0.02, rot=(0, 0, -0.35))
    a.box((0.42, 0.01, 0.28), (x + W / 2 + 0.03, fy - 0.225, 1.72), "led_blue", bevel=0, rot=(0, 0, -0.35))
    a.box((0.4, 0.01, 0.25), (x + W / 2 + 0.03, fy - 0.225, 1.38), "grey", bevel=0, rot=(0, 0, -0.35), lod=1)
    # Soğutma sıvısı tankı + talaş konveyörü (sağ yandan çıkar, eğik).
    a.box((0.8, 1.4, 0.55), (x + W / 2 + 0.45, y + 0.2, 0.3), "grey", bevel=0.02)
    cx0, cz0, cx1, cz1 = x + W / 2 + 0.3, 0.55, x + W / 2 + 1.5, 1.55
    L = math.hypot(cx1 - cx0, cz1 - cz0)
    ang = math.atan2(cz1 - cz0, cx1 - cx0)
    cm = ((cx0 + cx1) / 2, y + 0.2, (cz0 + cz1) / 2)
    a.box((L, 0.5, 0.3), cm, "grey", bevel=0.01, rot=(0, -ang, 0))
    p = a.part("chip.belt", (cm[0], cm[1], cm[2] + 0.16))
    a.box((L - 0.05, 0.4, 0.02), (cm[0], cm[1], cm[2] + 0.16), "steel_dark", bevel=0, rot=(0, -ang, 0), part=p)
    a.box((0.8, 0.7, 0.75), (cx1 + 0.2, y + 0.2, 0.42), "blue", bevel=0.03)  # talaş arabası
    a.box((0.7, 0.6, 0.06), (cx1 + 0.2, y + 0.2, 0.8), "steel", bevel=0, lod=1)
    motor_lite(a, (cx1, y - 0.15, cz1 - 0.1), axis="Y", r=0.08, l=0.2, color=ACC)
    a.beacon((x + W / 2 - 0.2, y + D / 2 - 0.2, H + 0.2), "andon")


def build():
    out = []
    a = kit.Asset(f"{S}.hall")
    hall(a, wall="panel_blue", band=ACC, floor="floor_grey", H=5.0, roof="bowstring", plinth="grey",
         wall_ribs=False, office=False, columns=ACC, light_cold=True, accent="yellow", style="split", windows=True,
         door="grey_light")
    # Hücre zemini (koyu epoksi) ve sarı yürüme yolu çerçevesi.
    a.box((6.8, 3.6, 0.006), (0.9, 2.95, 0.044), "floor_dark", bevel=0)
    floor_zone(a, (0.9, 2.95), 6.8, 3.6, color="yellow", line=0.08)
    # --- Ön sol avlu: kompresör kabini, dikey hava tankı, talaş konteynerleri.
    kx, ky = -6.85, -4.5
    a.box((1.6, 2.4, 2.2), (kx, ky, 1.1), "panel_blue", bevel=0.03, seg=2)
    a.box((1.65, 2.45, 0.1), (kx, ky, 2.25), ACC, bevel=0)
    for k in range(6):
        a.box((0.02, 1.4, 0.05), (kx + 0.81, ky - 0.2, 0.6 + k * 0.18), "steel_dark", bevel=0, lod=1)
    a.box((0.02, 0.7, 1.8), (kx + 0.81, ky + 0.8, 1.0), ACC, bevel=0)
    a.lathe([(0.0, 0.3), (0.45, 0.35), (0.5, 0.6), (0.5, 3.6), (0.4, 3.9), (0.0, 3.95)], (-6.6, -6.4, 0), "grey_light",
            seg=14)
    for k in range(3):
        ang = k * 2 * math.pi / 3
        a.box((0.08, 0.08, 0.4), (-6.6 + math.cos(ang) * 0.4, -6.4 + math.sin(ang) * 0.4, 0.2), "steel_dark", bevel=0)
    a.tube([(-6.6, -5.9, 2.8), (-6.6, ky - 1.2, 2.8), (kx, ky - 1.2, 2.8)], 0.05, "blue", seg=6)
    a.tube([(kx + 0.4, ky + 1.2, 1.8), (kx + 0.4, -2.4, 1.8), (kx + 0.4, -2.4, 3.6), (X0 - 0.1, -2.4, 3.6)], 0.06,
           "blue", seg=6)
    for k, y in enumerate((-7.5,)):
        a.prism([(-0.8, 0), (0.8, 0), (1.05, 1.0), (-0.8, 1.0)], 1.3, (-7.2 + 1.0, y, 0.15), "blue", axis="Y")
        a.box((1.7, 1.2, 0.2), (-6.2, y, 1.1), "steel_dark", bevel=0.05, seg=1)  # talaş yığını
        for sx in (-0.6, 0.6):
            a.box((0.2, 1.4, 0.15), (-6.2 + sx, y, 0.08), "iron", bevel=0)
    # --- Arka şerit: fanlı soğutma kulesi.
    tx, ty = 5.4, 6.9
    a.prism([(-1.0, 0), (1.0, 0), (0.85, 4.2), (-0.85, 4.2)], 2.0, (tx, ty, 1.2), "panel_blue", axis="Y")
    for dx in (-0.9, 0.9):
        for dy in (-0.9, 0.9):
            a.box((0.12, 0.12, 1.3), (tx + dx, ty + dy, 0.65), "steel_dark", bevel=0)
    a.cyl(0.75, 0.5, (tx, ty, 5.65), "grey", seg=16, caps=False)
    a.cyl(0.7, 0.05, (tx, ty, 5.85), "steel_dark", seg=16, lod=1)
    a.cyl(0.12, 0.2, (tx, ty, 5.9), "black", seg=8)
    a.railing([(tx - 0.95, ty - 0.95, 5.4), (tx + 0.95, ty - 0.95, 5.4), (tx + 0.95, ty + 0.95, 5.4)], h=0.9,
              mat="yellow")
    ladder(a, (tx + 1.05, ty), 1.2, 5.4, face="+x")
    a.tube([(tx - 0.8, ty - 0.6, 2.2), (tx - 1.5, 6.0, 2.2), (tx - 1.5, 6.0, 5.6), (2.6, 6.0, 5.6),
            (2.6, Y1 - 0.3, 5.6), (2.6, Y1 - 0.3, 3.6)], 0.08, "green", seg=6)
    # --- Hol içi: ürün rafı (mil yatağı kasaları), kütük alanı, takım tezgâhı.
    rack_lite(a, (6.75, 0.6, 0.04), w=4.0, d=1.0, h=3.0, levels=3, color="orange", beams=ACC, rot=math.pi / 2)
    for lvl in range(3):
        z = 0.04 + 0.12 + lvl * 2.8 / 3 + 0.06
        for k in range(3):
            if (lvl + k) % 3 == 1:
                continue
            a.box((0.8, 1.1, 0.42), (6.75, -0.7 + k * 1.3, z + 0.21), "blue", bevel=0)
            a.box((0.82, 1.12, 0.04), (6.75, -0.7 + k * 1.3, z + 0.43), "steel_dark", bevel=0, lod=1)
    floor_zone(a, (-3.8, 0.4), 1.6, 1.4, color="yellow")
    a.box((1.8, 0.7, 0.9), (-3.4, Y1 - 0.5, 0.45), "grey", bevel=0.02)  # takım tezgâhı
    a.box((1.82, 0.72, 0.05), (-3.4, Y1 - 0.5, 0.92), "wood_dark", bevel=0)
    a.box((1.8, 0.05, 1.0), (-3.4, Y1 - 0.12, 1.5), "grey_light", bevel=0)  # takım panosu
    for k in range(6):
        a.box((0.06, 0.03, 0.25), (-4.1 + k * 0.28, Y1 - 0.16, 1.5), "steel_dark", bevel=0, lod=1)
    out.append(kit.finish(a))

    # --- Ana hat: CNC + yükleme robotu + giriş/çıkış bantları + emniyet çiti.
    b = kit.Asset(f"{S}.line")
    cx, cy = 1.4, 3.55
    cnc(b, cx, cy)
    b.box((0.7, 0.7, 0.5), (-0.4, 1.85, 0.27), ACC, bevel=0.02)  # robot kaidesi
    robot_arm(b, (-0.4, 1.85, 0.52), "r.", color="orange", s=1.0, dy=1)
    belt_lite(b, (-1.9, 1.0, 0.04), 2.6, w=0.45, h=0.85, axis="Y", prefix="in.belt", frame="steel", motor=ACC)
    belt_lite(b, (3.4, 1.2, 0.04), 4.4, w=0.5, h=0.85, axis="X", prefix="out.belt", frame="steel", motor=ACC,
              motor_side=-1)
    for k in range(3):
        b.cyl(0.11, 0.18, (-1.9, 0.2 + k * 0.45, 0.98), "alu", seg=12)  # bekleyen kütükler
    guard(b, [(-2.6, 2.75), (-2.6, 0.45), (1.2, 0.45), (1.2, 0.85)], h=2.0, frame="yellow", fill="glass_dark",
          post=0.06)
    b.box((0.06, 0.06, 2.0), (0.2, 0.45, 1.0), "yellow", bevel=0)
    b.box((0.18, 0.08, 0.16), (0.32, 0.38, 1.1), "red", bevel=0.01)  # kapı kilidi
    b.marker("belt0", (-1.9, 0.0, 0.88))
    b.marker("belt1", (5.4, 1.2, 0.88))
    b.marker("stock", (6.75, 0.6, 0.0), math.pi / 2)
    b.marker("raw", (-3.8, 0.4, 0.05))
    b.marker("crew0", (3.0, 1.95, 0.04), math.pi / 2)
    b.marker("crew1", (-1.9, -0.75, 0.04), math.pi / 2)
    b.marker("crew2", (4.8, 0.45, 0.04), math.pi / 2)
    b.marker("crew3", (0.6, -0.1, 0.04), math.pi / 2)
    b.marker("service", (1.4, 4.75, 0.04), -math.pi / 2)
    b.marker("fx", (cx - 0.1, cy - 0.1, 1.4))
    b.marker("smoke", (cx, cy, 2.6))
    out.append(kit.finish(b))

    # --- Teknoloji 2: CNC torna (eğik yataklı, sürgülü kapı, ayna X ekseninde döner).
    t = kit.Asset(f"{S}.tech2")
    lx, ly = -2.3, -1.85
    t.box((2.3, 1.2, 0.85), (lx, ly, 0.45), BODY, bevel=0.03, seg=2)
    t.box((2.3, 1.2, 0.07), (lx, ly, 0.88), ACC, bevel=0)
    t.box((2.3, 0.15, 1.2), (lx, ly + 0.52, 1.5), BODY, bevel=0.02)
    t.box((0.5, 1.2, 1.2), (lx - 0.9, ly, 1.5), BODY, bevel=0.02)  # fener mili kutusu
    t.box((0.4, 1.2, 1.2), (lx + 0.95, ly, 1.5), BODY, bevel=0.02)
    t.box((2.3, 1.2, 0.18), (lx, ly, 2.19), BODY, bevel=0.03)
    p = t.part("lathe.spinx", (lx - 0.55, ly + 0.05, 1.45))
    t.cyl(0.22, 0.14, (lx - 0.55, ly + 0.05, 1.45), "steel", axis="X", seg=14, part=p)
    for k in range(3):
        t.box((0.05, 0.06, 0.12), (lx - 0.47, ly + 0.05, 1.45), "steel_dark", bevel=0,
              rot=(k * 2 * math.pi / 3, 0, 0), part=p)
    t.cyl(0.08, 0.35, (lx - 0.3, ly + 0.05, 1.45), "alu", axis="X", seg=10, part=p)
    t.box((0.3, 0.3, 0.35), (lx + 0.35, ly + 0.1, 1.55), "grey", bevel=0.01)  # taret
    p = t.part("lathe.door", (lx, ly - 0.62, 1.5))
    t.box((1.0, 0.05, 1.0), (lx, ly - 0.62, 1.5), BODY, bevel=0.01, part=p)
    t.box((0.7, 0.02, 0.6), (lx, ly - 0.65, 1.55), "glass", bevel=0, part=p)
    t.box((0.4, 0.12, 0.55), (lx + 1.3, ly - 0.45, 1.5), "black", bevel=0.02)
    t.box((0.3, 0.01, 0.2), (lx + 1.3, ly - 0.515, 1.62), "led_blue", bevel=0)
    t.beacon((lx + 0.9, ly + 0.45, 2.28), "t2")
    out.append(kit.finish(t))

    # --- Teknoloji 3: koordinat ölçme makinesi (granit tabla + köprü + prob).
    u = kit.Asset(f"{S}.tech3")
    mx, my = 3.6, -1.7
    u.box((1.8, 1.3, 0.7), (mx, my, 0.35), "grey", bevel=0.02)
    u.box((1.9, 1.4, 0.25), (mx, my, 0.83), "iron", bevel=0.02)  # granit tabla
    u.box((0.4, 0.3, 0.16), (mx - 0.2, my, 1.03), "alu", bevel=0.005)
    pg = u.part("cmm.slide", (mx, my, 1.4))
    for sy in (-0.6, 0.6):
        u.box((0.14, 0.12, 1.0), (mx, my + sy, 1.45), "white", bevel=0.01, part=pg)
    u.box((0.2, 1.4, 0.18), (mx, my, 2.0), "white", bevel=0.02, part=pg)
    u.part("cmm.probe.slidey", (mx, my, 1.7), parent="cmm.slide")
    u.box((0.16, 0.16, 0.7), (mx, my, 1.65), "white", bevel=0.01, part="cmm.probe.slidey")
    u.cyl(0.03, 0.15, (mx, my, 1.23), "chrome", seg=6, part="cmm.probe.slidey")
    u.sphere(0.025, (mx, my, 1.15), "red", seg=8, rings=6, part="cmm.probe.slidey")
    u.box((1.0, 0.6, 0.05), (mx + 1.5, my - 0.2, 0.85), "grey_light", bevel=0.005)
    for sx in (-0.45, 0.45):
        u.box((0.05, 0.55, 0.83), (mx + 1.5 + sx, my - 0.2, 0.42), "steel_dark", bevel=0)
    u.box((0.5, 0.04, 0.32), (mx + 1.5, my + 0.0, 1.12), "black", bevel=0.005)
    u.box((0.46, 0.01, 0.28), (mx + 1.5, my - 0.025, 1.12), "led_blue", bevel=0, lod=1)
    out.append(kit.finish(u))
    return out
