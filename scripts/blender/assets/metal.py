"""Metal: sac kesim/pres atölyesi. Hammadde çelik sac (rulo), ürün bağlantı plakası.

Kimlik: koyu trapez sac duvar, fener (monitor) çatı, kafes kirişli yüksek hol (H=6), koyu beton zemin
ve çelik plakalar, duvar boyunca sarı kren yolları + duvar gezer kren; dışarıda (ön sol avlu)
toz toplama filtresi, siklon ve yüksek baca.
Makine: düz gövdeli eksantrik pres (Kesim presi) + rulo açıcı + doğrultucu.
Animasyon düğümleri: coil.roll (sac rulosu), str.a.roller / str.b.roller (doğrultma merdaneleri),
press.ram (koç), fly.spinx (volan), out.belt (çıkış bandı), andon.lamp_*.
Teknoloji 2: C gövdeli ikinci pres (c.ram, c.spinx). Teknoloji 3: titreşimli çapak alma (vib.shake).
"""
import math

import kit
from _hall import X0, X1, Y0, Y1, hall
from _props import belt_lite, floor_zone, guard, hmi, hopper, ladder, motor_lite, rack_lite

DEPS = ["_hall.py", "_props.py"]
S = "metal"
PAINT = "orange"


def press(a, x, y):
    """Düz gövdeli (straight-side) eksantrik pres. Sac -y yönünde akar (arka -> ön)."""
    a.box((2.3, 1.7, 0.85), (x, y, 0.43), PAINT, bevel=0.03, seg=2)  # alt gövde
    a.box((2.5, 1.9, 0.08), (x, y, 0.04), "iron", bevel=0.01)
    a.box((1.7, 1.3, 0.14), (x, y, 0.93), "steel", bevel=0.01)  # bolster
    a.box((1.2, 0.9, 0.26), (x, y, 1.13), "steel_dark", bevel=0.01)  # alt kalıp
    for sx in (-0.45, 0.45):
        for sy in (-0.3, 0.3):
            a.cyl(0.035, 0.4, (x + sx, y + sy, 1.46), "chrome", seg=8, lod=1)  # kılavuz kolonlar
    for sx in (-1, 1):
        ux = x + sx * 0.95
        a.box((0.45, 1.45, 2.75), (ux, y, 2.2), PAINT, bevel=0.03, seg=2)
        a.box((0.2, 0.9, 1.4), (ux - sx * 0.13, y - 0.4, 2.2), "iron", bevel=0.01)  # gib penceresi
        a.box((0.47, 0.05, 2.5), (ux, y - 0.74, 2.2), "yellow", bevel=0, lod=1)
    a.box((2.6, 1.75, 1.05), (x, y, 4.05), PAINT, bevel=0.04, seg=2)  # taç
    a.box((2.62, 1.77, 0.12), (x, y, 3.6), "iron", bevel=0.01)
    for sx in (-0.95, 0.95):
        for sy in (-0.55, 0.55):
            a.cyl(0.08, 0.14, (x + sx, y + sy, 4.63), "steel_dark", seg=6, lod=1)  # gergi somunları
    for sy in (-0.45, 0.45):
        a.cyl(0.14, 0.6, (x - 0.5, y + sy, 4.9), "grey", seg=12)  # dengeleme silindirleri
    a.cyl(0.28, 0.4, (x - 1.5, y, 4.05), "grey", axis="X", seg=16, bevel=0.01)  # kavrama-fren
    # Koç (slide) + üst kalıp: aşağı vurur.
    p = a.part("press.ram", (x, y, 2.45))
    a.box((1.42, 1.15, 0.85), (x, y, 2.45), "steel", bevel=0.02, part=p)
    a.box((1.44, 1.17, 0.1), (x, y, 2.88), PAINT, bevel=0.005, part=p)
    a.box((1.1, 0.85, 0.24), (x, y, 1.9), "steel_dark", bevel=0.01, part=p)
    for sx in (-0.45, 0.45):
        a.cyl(0.1, 0.9, (x + sx, y, 3.25), "chrome", seg=10, part=p)  # biyel
    # Volan (X ekseni) + kayış muhafazası + ana motor.
    p = a.part("fly.spinx", (x + 1.45, y + 0.2, 4.05))
    a.cyl(0.68, 0.2, (x + 1.45, y + 0.2, 4.05), "iron", axis="X", seg=24, part=p)
    a.cyl(0.6, 0.22, (x + 1.45, y + 0.2, 4.05), "steel_dark", axis="X", seg=24, part=p)
    a.cyl(0.14, 0.3, (x + 1.45, y + 0.2, 4.05), "steel", axis="X", seg=12, part=p)
    for k in range(3):
        a.box((0.1, 1.1, 0.1), (x + 1.45, y + 0.2, 4.05), PAINT, bevel=0, rot=(k * math.pi / 3, 0, 0), part=p)
    a.box((0.08, 0.18, 0.22), (x + 1.45, y + 0.2 + 0.52, 4.05), "yellow", bevel=0, part=p)  # dönüş işareti
    a.box((0.3, 0.45, 1.6), (x + 1.75, y + 0.5, 4.45), "yellow", bevel=0.02)  # kayış muhafazası
    motor_lite(a, (x + 0.5, y + 0.55, 4.78), axis="X", r=0.2, l=0.6, color="grey")
    # Servo sac besleyici (arka giriş) ve ışık perdesi (ön).
    a.box((1.0, 0.45, 0.5), (x, y + 1.05, 1.25), "grey", bevel=0.02)
    for sx in (-0.4, 0.4):
        a.cyl(0.08, 0.9, (x, y + 1.05, 1.25 + 0.1), "chrome", axis="X", seg=10, lod=1)
    for sx in (-0.78, 0.78):
        a.box((0.06, 0.06, 1.4), (x + sx, y - 0.88, 1.55), "yellow", bevel=0)
        a.box((0.02, 0.02, 1.2), (x + sx - 0.03 * sx / abs(sx), y - 0.91, 1.55), "led_red", bevel=0, lod=1)
    # Taç üstü bakım platformu: merdiven + korkuluk, yağlama hatları.
    ladder(a, (x - 1.3, y + 0.55), 0.05, 4.55, face="-x")
    a.railing([(x - 1.25, y - 0.85, 4.58), (x - 1.25, y + 0.85, 4.58), (x + 1.25, y + 0.85, 4.58)], h=0.9,
              mat="yellow")
    for k in range(3):
        a.tube([(x - 0.75, y - 0.74, 3.5 - k * 0.06), (x - 0.75, y - 0.8, 2.0 + k * 0.3), (x - 0.55, y - 0.8, 1.5)],
               0.012, "copper", seg=4, lod=1)
    a.box((0.3, 0.12, 0.2), (x + 0.6, y - 0.9, 3.9), "steel", bevel=0, lod=1)  # isim plakası
    # Hurda kızağı + hurda konteyneri (ön).
    a.box((0.7, 0.6, 0.04), (x, y - 1.05, 0.95), "steel", bevel=0, rot=(-0.5, 0, 0))
    a.box((1.1, 0.8, 0.6), (x, y - 1.45, 0.34), "yellow", bevel=0.03)
    a.box((1.0, 0.7, 0.05), (x, y - 1.45, 0.62), "iron", bevel=0, lod=1)
    for sx in (-0.4, 0.4):
        a.cyl(0.06, 0.04, (x + sx, y - 1.45, 0.03), "black", axis="X", seg=8, lod=1)


def decoiler(a, x, y):
    """Rulo açıcı: kaide, mandrel kolonu, sac rulosu (roll), baskı kolu."""
    a.box((1.5, 1.1, 0.35), (x, y, 0.18), PAINT, bevel=0.03)
    a.box((0.45, 0.6, 1.0), (x - 0.65, y, 0.85), PAINT, bevel=0.03, seg=2)
    a.cyl(0.12, 0.5, (x - 0.35, y, 1.05), "steel_dark", axis="X", seg=12)
    p = a.part("coil.roll", (x + 0.05, y, 1.05))
    a.cyl(0.7, 0.55, (x + 0.05, y, 1.05), "steel", axis="X", seg=28, part=p)
    a.cyl(0.28, 0.57, (x + 0.05, y, 1.05), "iron", axis="X", seg=16, part=p)
    a.cyl(0.71, 0.06, (x + 0.05, y, 1.05), "steel_dark", axis="X", seg=28, part=p, lod=1)
    for k in range(3):
        a.box((0.05, 0.03, 1.4), (x + 0.05, y, 1.05), "steel_dark", bevel=0, rot=(k * math.pi / 3, 0, 0), part=p,
              lod=1)
    a.box((0.08, 0.08, 1.1), (x + 0.6, y + 0.35, 0.9), "grey", bevel=0)
    motor_lite(a, (x - 0.65, y - 0.45, 0.7), axis="Y", r=0.13, l=0.3, color="grey")


def straightener(a, x, y):
    a.box((1.1, 0.8, 0.9), (x, y, 0.45), PAINT, bevel=0.03, seg=2)
    for sx in (-0.5, 0.5):
        a.box((0.12, 0.85, 0.5), (x + sx, y, 1.15), "grey", bevel=0.01)
    for k in range(4):
        a.cyl(0.05, 0.9, (x, y + 0.3 - k * 0.2, 1.02), "chrome", axis="X", seg=10)
    for name, zz in (("str.a.roller", 1.28), ("str.b.roller", 1.2)):
        p = a.part(name, (x, y + 0.05 if "a." in name else y - 0.15, zz))
        a.cyl(0.07, 0.9, (x, y + 0.05 if "a." in name else y - 0.15, zz), "steel", axis="X", seg=12, part=p)
    a.box((0.9, 0.5, 0.1), (x, y, 1.45), "grey", bevel=0.01)
    a.box((0.25, 0.25, 0.2), (x - 0.4, y + 0.2, 1.6), "grey", bevel=0.01)
    motor_lite(a, (x + 0.78, y, 0.55), axis="Y", r=0.12, l=0.3, color="grey")


def build():
    out = []
    a = kit.Asset(f"{S}.hall")
    hall(a, wall="steel_corr", band="orange", floor="floor_dark", H=6.0, roof="monitor", plinth="concrete_dark",
         wall_ribs=False, office=False, columns="iron", light_cold=False, accent="yellow", style="corrugated",
         frame="truss", windows=False, door="yellow")
    # Zemin çelik plakaları (pres temeli çevresi).
    for (px, py) in ((0.6, 1.0), (0.6, 3.3)):
        a.box((3.0, 2.2, 0.02), (px, py, 0.05), "steel_dark", bevel=0)
    # Kren yolları (arka ve sol duvar boyunca): konsol, I kiriş, ray, tamponlar.
    zr = 4.7
    a.ibeam(X1 - X0 - 0.4, ((X0 + X1) / 2, Y1 - 0.5, zr), "yellow", axis="X", h=0.42, w=0.24)
    a.box((X1 - X0 - 0.4, 0.06, 0.06), ((X0 + X1) / 2, Y1 - 0.5, zr + 0.24), "steel", bevel=0)
    a.ibeam(Y1 - Y0 - 0.4, (X0 + 0.5, (Y0 + Y1) / 2, zr), "yellow", axis="Y", h=0.42, w=0.24)
    a.box((0.06, Y1 - Y0 - 0.4, 0.06), (X0 + 0.5, (Y0 + Y1) / 2, zr + 0.24), "steel", bevel=0)
    for x in (X0 + 3.2, X0 + 6.4, X0 + 9.6, X1 - 0.3):
        a.box((0.3, 0.45, 0.3), (x, Y1 - 0.38, zr - 0.35), "iron", bevel=0)
    for y in (Y0 + 0.3, Y0 + 2.8, Y0 + 5.6):
        a.box((0.45, 0.3, 0.3), (X0 + 0.38, y, zr - 0.35), "iron", bevel=0)
    for x in (X0 + 0.3, X1 - 0.3):
        a.box((0.2, 0.3, 0.25), (x, Y1 - 0.5, zr + 0.3), "red", bevel=0)
    a.tube([(X0 + 0.5, Y1 - 0.25, zr + 0.45), (X1 - 0.3, Y1 - 0.25, zr + 0.45)], 0.015, "steel_dark", seg=4, lod=1)
    # Duvar gezer kren (arka ray üzerinde, sol uçta park).
    cx = -3.0
    a.box((0.6, 0.6, 1.0), (cx, Y1 - 0.55, zr + 0.1), "yellow", bevel=0.02)
    a.box((0.35, 3.0, 0.4), (cx, Y1 - 2.0, zr + 0.2), "yellow", bevel=0.02)
    a.box((0.45, 0.45, 0.35), (cx, Y1 - 2.9, zr - 0.15), "steel_dark", bevel=0.01)
    a.cyl(0.01, 1.8, (cx, Y1 - 2.9, zr - 1.2), "cable", seg=4)
    a.box((0.22, 0.12, 0.14), (cx, Y1 - 2.9, zr - 2.15), "red", bevel=0.01)
    a.tube([(cx, Y1 - 2.9, zr - 2.2), (cx + 0.05, Y1 - 2.9, zr - 2.35), (cx, Y1 - 2.9, zr - 2.45)], 0.02,
           "steel_dark", seg=5, fillet=0.0)
    a.box((0.7, 0.04, 0.4), (cx, Y1 - 3.0, zr + 0.2), "yellow", bevel=0, lod=1)
    # --- Ön sol avlu: torbalı toz filtresi, siklon, fan, yüksek baca.
    fx, fy = -6.75, -4.5
    for dx in (-0.65, 0.65):
        for dy in (-0.65, 0.65):
            a.box((0.12, 0.12, 2.0), (fx + dx, fy + dy, 1.0), "iron", bevel=0)
    hopper(a, (fx, fy, 1.4), 1.5, 0.3, 0.8, "galv")
    a.box((1.5, 1.5, 2.6), (fx, fy, 3.5), "galv", bevel=0.02)
    a.box((1.6, 1.6, 0.25), (fx, fy, 4.9), "orange", bevel=0.01)
    for k in range(3):
        a.box((1.52, 0.04, 0.05), (fx, fy - 0.76, 2.6 + k * 0.7), "steel_dark", bevel=0, lod=1)
    ladder(a, (fx + 0.76, fy), 0.1, 5.0, face="+x", cage=True)
    a.railing([(fx - 0.75, fy + 0.75, 5.03), (fx + 0.75, fy + 0.75, 5.03), (fx + 0.75, fy - 0.75, 5.03)], h=0.9,
              mat="yellow")
    a.lathe([(0.1, 1.2), (0.5, 2.6), (0.5, 3.8), (0.25, 4.0), (0.0, 4.0)], (fx + 0.1, fy - 1.75, 0), "galv", seg=14)
    for dx in (-0.3, 0.3):
        a.box((0.08, 0.08, 2.7), (fx + 0.1 + dx, fy - 1.75, 1.35), "iron", bevel=0)
    a.tube([(X0 - 0.2, -2.6, 4.4), (fx + 0.1, -2.6, 4.4), (fx + 0.1, fy - 1.75, 4.4), (fx + 0.1, fy - 1.75, 4.0)],
           0.22, "galv", seg=8)
    a.tube([(fx + 0.1, fy - 1.25, 3.6), (fx + 0.1, fy - 0.85, 3.6)], 0.18, "galv", seg=8)
    a.box((0.8, 0.8, 0.8), (fx - 0.2, -7.15, 0.5), "orange", bevel=0.02)  # fan
    motor_lite(a, (fx + 0.45, -7.15, 0.45), axis="X", r=0.16, l=0.4, color="grey")
    a.tube([(fx, fy - 0.6, 1.4), (fx - 0.2, -6.7, 0.9), (fx - 0.2, -7.05, 0.9)], 0.16, "galv", seg=8)
    a.lathe([(0.42, 0.0), (0.34, 0.3), (0.3, 10.0), (0.33, 10.0), (0.33, 10.25), (0.0, 10.25)],
            (-7.45, -6.3, 0), "steel_dark", seg=14)
    for z in (3.0, 6.0, 9.0):
        a.cyl(0.33, 0.12, (-7.45, -6.3, z), "red" if z == 9.0 else "iron", seg=14, caps=False)
    a.tube([(fx - 0.2, -7.15, 0.9), (-7.45, -7.15, 0.9), (-7.45, -6.3, 0.9)], 0.15, "galv", seg=8)
    # --- Hol içi: hammadde (rulo) alanı, bitmiş parça rafı, aletler.
    floor_zone(a, (-3.4, 2.9), 1.8, 1.8, color="yellow")
    for k, yy in enumerate((1.25,)):
        a.box((1.2, 0.8, 0.2), (-3.4, yy, 0.12), "iron", bevel=0)
        a.cyl(0.55, 0.5, (-3.4, yy, 0.75), "steel", axis="X", seg=20)
        a.cyl(0.22, 0.52, (-3.4, yy, 0.75), "iron", axis="X", seg=12)
    rack_lite(a, (6.75, 0.6, 0.04), w=4.0, d=1.0, h=3.0, levels=3, color="orange", beams="iron", rot=math.pi / 2)
    for lvl in range(3):
        z = 0.04 + 0.12 + lvl * 2.8 / 3 + 0.06
        for k in range(2):
            yy = -0.35 + k * 1.9
            a.box((0.9, 1.1, 0.5), (6.75, yy, z + 0.25), "galv", bevel=0)  # tel sepet
            a.box((0.8, 1.0, 0.05), (6.75, yy, z + 0.47), "steel_dark", bevel=0, lod=1)
    a.box((1.6, 0.7, 0.9), (-1.4, Y1 - 0.5, 0.45), "red", bevel=0.02)  # takım dolabı
    a.box((1.62, 0.72, 0.05), (-1.4, Y1 - 0.5, 0.92), "iron", bevel=0)
    out.append(kit.finish(a))

    # --- Ana hat: rulo açıcı -> doğrultucu -> pres -> çıkış bandı.
    b = kit.Asset(f"{S}.line")
    px, py = 0.6, 1.0
    decoiler(b, px, 4.25)
    straightener(b, px, 2.85)
    press(b, px, py)
    # Sac şerit: rulodan doğrultucuya (sarkma döngüsü) ve besleyiciye.
    b.box((0.5, 0.008, 0.62), (px + 0.05, 3.6, 0.72), "steel", bevel=0, rot=(-0.35, 0, 0))
    b.box((0.5, 0.75, 0.008), (px, 1.95, 1.25), "steel", bevel=0)
    b.box((0.5, 0.25, 0.008), (px, 3.42, 1.06), "steel", bevel=0)
    belt_lite(b, (3.85, py, 0.04), 3.6, w=0.6, h=0.8, axis="X", prefix="out.belt", frame="steel", motor="grey")
    b.box((0.75, 0.55, 0.04), (px + 1.0, py, 1.0), "steel", bevel=0, rot=(0, 0.25, 0))  # ürün kızağı
    b.beacon((px - 1.05, py - 0.75, 3.6), "andon")
    hmi(b, (px - 1.3, py - 1.1, 0.04), rot=0.0, color="grey_light")
    guard(b, [(px - 1.2, py + 0.9), (px - 1.2, 3.9)], h=1.6, frame="yellow", fill="galv", lod_fill=0)
    b.marker("belt0", (2.2, py, 0.86))
    b.marker("belt1", (5.5, py, 0.86))
    b.marker("stock", (6.75, 0.6, 0.0), math.pi / 2)
    b.marker("raw", (-3.4, 2.9, 0.05))
    b.marker("crew0", (px - 0.2, -0.85, 0.04), math.pi / 2)
    b.marker("crew1", (px - 1.0, 2.6, 0.04), 0.0)
    b.marker("crew2", (4.3, 0.2, 0.04), math.pi / 2)
    b.marker("crew3", (-2.4, -2.0, 0.04), math.pi / 2)
    b.marker("service", (2.4, 2.6, 0.04), math.pi)
    b.marker("fx", (px, py, 1.4))
    b.marker("smoke", (px + 1.45, py + 0.2, 4.2))
    out.append(kit.finish(b))

    # --- Teknoloji 2: C gövdeli eksantrik pres (yan istasyon).
    t = kit.Asset(f"{S}.tech2")
    cx, cy = -2.4, -0.8
    t.box((1.3, 1.1, 0.9), (cx, cy, 0.45), "teal", bevel=0.03, seg=2)
    t.box((0.9, 0.7, 0.1), (cx, cy - 0.05, 0.95), "steel", bevel=0.01)
    t.box((1.0, 0.55, 2.3), (cx, cy + 0.32, 1.95), "teal", bevel=0.03, seg=2)  # C boğazı arkası
    t.box((1.1, 1.05, 0.75), (cx, cy + 0.05, 2.8), "teal", bevel=0.03, seg=2)  # baş
    t.box((0.6, 0.5, 0.22), (cx, cy - 0.12, 1.13), "steel_dark", bevel=0.01)
    p = t.part("c.ram", (cx, cy - 0.15, 1.95))
    t.box((0.5, 0.45, 0.65), (cx, cy - 0.15, 1.95), "steel", bevel=0.02, part=p)
    t.box((0.4, 0.35, 0.15), (cx, cy - 0.15, 1.56), "steel_dark", bevel=0.01, part=p)
    p = t.part("c.spinx", (cx + 0.7, cy + 0.15, 2.8))
    t.cyl(0.5, 0.16, (cx + 0.7, cy + 0.15, 2.8), "iron", axis="X", seg=20, part=p)
    for k in range(3):
        t.box((0.18, 0.85, 0.08), (cx + 0.7, cy + 0.15, 2.8), "teal", bevel=0, rot=(k * math.pi / 3, 0, 0), part=p)
    motor_lite(t, (cx, cy + 0.4, 3.35), axis="X", r=0.15, l=0.4, color="grey")
    t.box((0.4, 0.3, 0.6), (cx - 0.85, cy - 0.3, 1.0), "grey_light", bevel=0.02)
    t.box((0.3, 0.01, 0.2), (cx - 0.85, cy - 0.455, 1.1), "screen", bevel=0)
    t.box((0.8, 0.6, 0.45), (cx + 1.0, cy - 0.5, 0.25), "yellow", bevel=0.02)  # parça kasası
    out.append(kit.finish(t))

    # --- Teknoloji 3: titreşimli çapak alma (vibro) + kurutma tablası.
    u = kit.Asset(f"{S}.tech3")
    vx, vy = 3.4, -1.6
    u.cyl(0.75, 0.45, (vx, vy, 0.25), "grey", seg=20, bevel=0.02)
    p = u.part("vib.shake", (vx, vy, 0.8))
    u.lathe([(0.25, 0.5), (0.85, 0.55), (0.95, 0.9), (0.95, 1.05), (0.8, 1.05), (0.75, 0.75), (0.3, 0.72),
             (0.25, 0.9), (0.0, 0.9)], (vx, vy, 0), "blue", seg=24, part=p)
    u.cyl(0.78, 0.05, (vx, vy, 0.8), "concrete", seg=24, part=p)  # seramik ortam
    for k in range(4):
        a_ = k * math.pi / 2 + 0.4
        u.cyl(0.07, 0.35, (vx + math.cos(a_) * 0.62, vy + math.sin(a_) * 0.62, 0.62), "black", seg=8, lod=1)
    u.box((1.2, 0.5, 0.06), (vx + 1.0, vy - 0.3, 0.95), "steel", bevel=0, rot=(0, -0.2, 0))
    u.box((1.0, 0.8, 0.85), (vx + 1.5, vy + 0.1, 0.43), "grey_light", bevel=0.02)
    u.box((0.9, 0.7, 0.05), (vx + 1.5, vy + 0.1, 0.88), "galv", bevel=0)
    u.box((0.35, 0.25, 0.5), (vx - 1.0, vy + 0.3, 0.7), "grey_light", bevel=0.02)
    u.box((0.25, 0.01, 0.15), (vx - 1.0, vy + 0.17, 0.8), "screen", bevel=0)
    out.append(kit.finish(u))
    return out
