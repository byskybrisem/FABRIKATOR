"""İnşaat malzemeleri: beton blok fabrikası. Hammadde çimento, ürün yapı bloğu.

Kimlik: prekast beton panel duvar (iki tonlu), betonarme kolon-kiriş, kemerli (arched) çatı profili,
tozlu beton zemin; dışarıda yüksek çimento siloları + helezon (arka şerit), agrega bölmeleri,
kum/çakıl yığınları ve eğik bant konveyör (ön sol avlu).
Makine: blok presi (Blok presi) + planet karıştırıcı. Animasyon düğümleri: mix.spin (karıştırıcı
yıldızı), feed.belt (eğik besleme bandı), hop.shake (dolum bunkeri), tamp.ram (sıkıştırma başlığı),
out.belt (taze blok bandı), andon.lamp_*.
Teknoloji 2: küp istifleyici (cube.slide). Teknoloji 3: buhar kür odası + kazan (boil.glow).
"""
import math

import kit
from _hall import X0, X1, Y0, Y1, hall
from _props import belt_lite, floor_zone, hmi, hopper, ladder, motor_lite, rack_lite, silo

DEPS = ["_hall.py", "_props.py"]
S = "building"
PAINT = "yellow"


def mixer(a, x, y, zp=2.0):
    """Platform üstünde planet karıştırıcı: ayaklar, ızgara, merdiven, kazan, dönen yıldız."""
    for dx in (-0.95, 0.95):
        for dy in (-0.95, 0.95):
            a.box((0.14, 0.14, zp), (x + dx, y + dy, zp / 2), "steel_dark", bevel=0)
    a.box((2.1, 2.1, 0.08), (x, y, zp), "galv", bevel=0.005)
    for dy in (-0.95, 0.95):
        a.box((2.1, 0.06, 0.06), (x, y + dy, zp * 0.45), "steel_dark", bevel=0, lod=1)
    a.railing([(x - 1.05, y - 1.05, zp), (x + 1.05, y - 1.05, zp), (x + 1.05, y + 1.05, zp)], h=1.0, mat=PAINT)
    a.stairs((x + 1.45, y - 0.2 + 1.05, 0.0), steps=8, w=0.7, rise=zp / 8, run=0.25, axis_y=True)
    a.lathe([(0.0, zp + 0.05), (0.95, zp + 0.05), (1.0, zp + 0.15), (1.0, zp + 0.85), (0.9, zp + 0.85),
             (0.9, zp + 0.25), (0.0, zp + 0.25)], (x, y, 0), "grey", seg=20)
    a.cyl(1.02, 0.1, (x, y, zp + 0.85), PAINT, seg=20, caps=False)
    # Köprü kiriş + redüktör + motor.
    a.box((2.1, 0.3, 0.25), (x, y, zp + 1.2), PAINT, bevel=0.02)
    for dx in (-0.98, 0.98):
        a.box((0.2, 0.3, 0.5), (x + dx, y, zp + 0.95), PAINT, bevel=0.01)
    a.cyl(0.32, 0.4, (x, y, zp + 1.5), "grey", seg=14, bevel=0.01)
    motor_lite(a, (x + 0.5, y, zp + 1.55), axis="X", r=0.15, l=0.4, color=PAINT)
    p = a.part("mix.spin", (x, y, zp + 0.5))
    a.cyl(0.08, 0.8, (x, y, zp + 0.75), "steel", seg=8, part=p)
    for k in range(3):
        ang = k * 2 * math.pi / 3
        ox, oy = math.cos(ang) * 0.45, math.sin(ang) * 0.45
        a.box((0.9, 0.08, 0.06), (x + ox / 2, y + oy / 2, zp + 0.95), "steel", bevel=0, rot=(0, 0, ang), part=p)
        a.box((0.06, 0.25, 0.5), (x + ox, y + oy, zp + 0.6), "steel_dark", bevel=0, rot=(0, 0, ang + 0.5), part=p)
    a.cyl(0.8, 0.12, (x, y, zp + 0.42), "cement", seg=20, part=p)  # karışım yüzeyi
    # Boşaltma kapağı ve oluğu.
    a.box((0.35, 0.35, 0.4), (x + 0.6, y - 0.6, zp - 0.15), "grey", bevel=0.01)
    hopper(a, (x + 0.6, y - 0.6, zp - 0.9), 0.5, 0.3, 0.55, "steel_dark")


def block_machine(a, x, y):
    """Beton blok presi: kolonlu şase, dolum bunkeri (shake), sıkıştırma başlığı (ram), kalıp, besleme arabası."""
    for dx in (-1.0, 1.0):
        for dy in (-0.75, 0.75):
            a.box((0.22, 0.22, 3.6), (x + dx, y + dy, 1.8), PAINT, bevel=0.02)
    for dy in (-0.75, 0.75):
        a.box((2.24, 0.24, 0.3), (x, y + dy, 3.55), PAINT, bevel=0.02)
    for dx in (-1.0, 1.0):
        a.box((0.24, 1.74, 0.3), (x + dx, y, 3.55), PAINT, bevel=0.02)
    a.box((2.4, 1.9, 0.5), (x, y, 0.25), "grey", bevel=0.03)  # titreşim masası
    a.box((1.5, 1.2, 0.12), (x, y, 0.56), "steel_dark", bevel=0.005)  # üretim paleti (tahta)
    a.box((1.6, 1.25, 0.32), (x, y, 0.8), "steel", bevel=0.01)  # kalıp kutusu
    for k in range(4):
        a.box((0.03, 1.2, 0.33), (x - 0.6 + k * 0.4, y, 0.8), "steel_dark", bevel=0, lod=1)
    # Hidrolik silindirler (başlık için).
    for dx in (-0.55, 0.55):
        a.cyl(0.1, 0.9, (x + dx, y, 3.05), "grey", seg=10)
        a.cyl(0.05, 0.6, (x + dx, y, 2.4), "chrome", seg=8)
    p = a.part("tamp.ram", (x, y, 1.85))
    a.box((1.7, 1.25, 0.28), (x, y, 2.1), PAINT, bevel=0.02, part=p)
    for i in range(3):
        for j in range(2):
            a.box((0.36, 0.42, 0.35), (x - 0.5 + i * 0.5, y - 0.27 + j * 0.54, 1.82), "steel_dark", bevel=0.005,
                  part=p)
    # Besleme arabası + dolum bunkeri (arka üst): titreşir.
    a.box((1.5, 1.0, 0.25), (x, y + 1.25, 1.15), "steel", bevel=0.01)
    for dx in (-0.65, 0.65):
        a.box((0.1, 0.1, 1.95), (x + dx, y + 1.25, 2.25), PAINT, bevel=0)
    p = a.part("hop.shake", (x, y + 1.25, 2.6))
    hopper(a, (x, y + 1.25, 2.0), 1.4, 0.7, 1.0, "grey", part=p)
    a.box((1.42, 1.42, 0.08), (x, y + 1.25, 3.04), PAINT, bevel=0.005, part=p)
    a.box((0.18, 0.18, 0.18), (x + 0.75, y + 1.25, 2.5), "steel_dark", bevel=0.01, part=p)  # vibratör
    # Hidrolik ünite + kumanda dolabı.
    a.box((1.0, 0.7, 0.7), (x + 1.9, y + 0.9, 0.35), "grey", bevel=0.02)
    motor_lite(a, (x + 1.9, y + 0.9, 0.9), axis="X", r=0.14, l=0.36, color=PAINT)
    a.tube([(x + 1.5, y + 0.8, 0.7), (x + 1.1, y + 0.8, 1.2), (x + 1.1, y + 0.6, 3.0)], 0.025, "black", seg=5,
           lod=1)
    a.cabinet(0.7, 1.7, 0.35, (x - 1.75, y - 0.6, 0.04), color="grey_light", lights=("led_green", "led_amber"))
    a.box((0.5, 0.01, 0.3), (x - 1.75, y - 0.785, 1.35), "screen", bevel=0)


def build():
    out = []
    a = kit.Asset(f"{S}.hall")
    hall(a, wall="concrete", band="yellow", floor="dust", H=5.0, roof="arched", plinth="concrete_dark",
         wall_ribs=False, office=False, columns="concrete_dark", light_cold=False, accent="yellow", style="precast",
         frame="concrete", windows=True, door="orange")
    # Toz lekeleri (makine çevresi).
    for (px, py, sx, sy, r) in ((0.6, 3.2, 3.4, 2.4, 0.1), (-2.6, 3.3, 2.6, 2.2, -0.2), (3.8, 3.2, 3.0, 1.2, 0.05)):
        a.box((sx, sy, 0.004), (px, py, 0.043), "cement", bevel=0, rot=(0, 0, r))
    # --- Arka şerit: iki yüksek çimento silosu + helezonlar (duvar üstünden karıştırıcıya).
    for k, x in enumerate((2.2, 5.0)):
        silo(a, (x, 6.9, 0), 1.15, 5.6, mat="grey_light", cone=1.2, leg_h=2.6, ladder_face="+x" if k else None,
             top_rail=k == 1, seg=12, bands=1, band_mat=PAINT)
        a.cyl(0.25, 1.0, (x, 6.9, 9.0), "galv", seg=10)  # toz filtresi
    a.tube([(2.2, 6.9, 1.1), (-1.6, Y1 + 0.1, 5.7), (-2.6, 3.6, 5.2), (-2.6, 3.6, 3.4)], 0.15, "grey", seg=8)
    a.tube([(5.0, 6.9, 1.1), (5.0, 6.0, 1.3)], 0.15, "grey", seg=8)
    # --- Ön sol avlu: agrega bölmeleri, kum/çakıl yığınları, eğik bant konveyör.
    for y in (-7.8, -6.2, -4.6, -3.45):
        a.box((2.3, 0.3, 1.3), (-6.85, y, 0.65), "concrete", bevel=0.02)
    a.box((0.3, 4.6, 1.3), (-7.85, -5.6, 0.65), "concrete", bevel=0.02)
    for (y, mat, h) in ((-7.0, "sand", 1.2), (-5.4, "gravel", 1.0), (-4.05, "sand", 0.8)):
        a.lathe([(0.95, 0.0), (0.75, h * 0.45), (0.4, h * 0.85), (0.0, h)], (-6.8, y, 0), mat, seg=10)
    # Eğik bant: bunkerden sol duvara.
    bx0, by0, bz0 = -6.2, -4.0, 0.9
    bx1, by1, bz1 = -6.2, -0.6, 4.3
    L = math.dist((bx0, by0, bz0), (bx1, by1, bz1))
    ang = math.atan2(bz1 - bz0, by1 - by0)
    mx, my, mz = (bx0 + bx1) / 2, (by0 + by1) / 2, (bz0 + bz1) / 2
    a.box((0.6, L, 0.25), (mx, my, mz), "grey", bevel=0.01, rot=(ang, 0, 0))
    a.box((0.5, L, 0.04), (mx, my, mz + 0.14), "rubber", bevel=0, rot=(ang, 0, 0))
    for t in (0.25, 0.6, 0.95):
        z = bz0 + (bz1 - bz0) * t
        a.box((0.08, 0.08, z), (bx0, by0 + (by1 - by0) * t, z / 2), "steel_dark", bevel=0)
    hopper(a, (bx0, by0 - 0.3, 0.4), 1.2, 0.4, 0.7, PAINT)
    a.box((0.8, 1.2, 0.8), (-6.1, -0.2, 4.4), "grey", bevel=0.02)  # transfer kulesi
    a.box((0.9, 0.3, 0.3), (-5.6, -0.2, 4.4), "grey", bevel=0)
    # --- Hol içi: ürün rafı (blok paletleri), hammadde (çimento torbası) alanı.
    rack_lite(a, (6.75, 0.6, 0.04), w=4.0, d=1.0, h=3.0, levels=3, color="orange", beams="concrete_dark",
              rot=math.pi / 2)
    for lvl in range(3):
        z = 0.04 + 0.12 + lvl * 2.8 / 3 + 0.06
        for k in range(2):
            if lvl == 2 and k == 0:
                continue
            yy = -0.35 + k * 1.9
            a.box((1.0, 1.2, 0.12), (6.75, yy, z + 0.06), "wood", bevel=0)
            for j in range(3):
                a.box((0.95, 1.15, 0.19), (6.75, yy, z + 0.22 + j * 0.2), "block", bevel=0)
    floor_zone(a, (-3.6, -0.3), 1.6, 1.4, color="yellow")
    out.append(kit.finish(a))

    # --- Ana hat: karıştırıcı -> eğik besleme bandı -> blok presi -> taze blok bandı.
    b = kit.Asset(f"{S}.line")
    by = 3.5
    mixer(b, -2.6, 3.6)
    block_machine(b, 0.7, by - 0.25)
    # Eğik besleme bandı (karıştırıcı altından bunker üstüne).
    x0, z0, x1, z1 = -1.95, 1.2, 0.0, 3.35
    L = math.hypot(x1 - x0, z1 - z0)
    ang = math.atan2(z1 - z0, x1 - x0)
    yb = by + 1.0
    b.box((L, 0.55, 0.2), ((x0 + x1) / 2, yb, (z0 + z1) / 2 - 0.1), "grey", bevel=0.01, rot=(0, -ang, 0))
    p = b.part("feed.belt", ((x0 + x1) / 2, yb, (z0 + z1) / 2 + 0.01))
    b.box((L - 0.05, 0.45, 0.03), ((x0 + x1) / 2, yb, (z0 + z1) / 2 + 0.01), "rubber", bevel=0, rot=(0, -ang, 0),
          part=p)
    for (xx, zz) in ((x0 + 0.3, z0), (x1 - 0.3, z1)):
        b.box((0.08, 0.5, zz - 0.15), (xx, yb, (zz - 0.15) / 2), "steel_dark", bevel=0)
    belt_lite(b, (3.75, by, 0.04), 3.7, w=0.9, h=0.6, axis="X", prefix="out.belt", frame="grey", motor=PAINT)
    for k in range(3):
        b.box((0.95, 0.85, 0.04), (2.55 + k * 1.15, by, 0.66), "wood_dark", bevel=0)  # üretim tahtaları
    b.beacon((1.7, by - 1.0, 3.7), "andon")
    b.marker("belt0", (2.2, by, 0.68))
    b.marker("belt1", (5.4, by, 0.68))
    b.marker("stock", (6.75, 0.6, 0.0), math.pi / 2)
    b.marker("raw", (-3.6, -0.3, 0.05))
    b.marker("crew0", (-0.9, 2.15, 0.04), math.pi / 2)
    b.marker("crew1", (0.8, 2.0, 0.04), math.pi / 2)
    b.marker("crew2", (3.9, 2.4, 0.04), math.pi / 2)
    b.marker("crew3", (-2.4, 2.0, 0.04), math.pi / 2)
    b.marker("service", (0.7, 4.75, 0.04), -math.pi / 2)
    b.marker("fx", (0.7, by - 0.25, 1.0))
    b.marker("smoke", (2.6, by + 0.65, 1.0))
    out.append(kit.finish(b))

    # --- Teknoloji 2: küp istifleyici (portal + tutucu araba).
    t = kit.Asset(f"{S}.tech2")
    cx, cy = 2.9, -0.9
    for dx in (-1.3, 1.3):
        for dy in (-0.5, 0.5):
            t.box((0.16, 0.16, 2.6), (cx + dx, cy + dy, 1.3), PAINT, bevel=0.01)
        t.box((0.18, 1.2, 0.2), (cx + dx, cy, 2.6), PAINT, bevel=0.01)
    for dy in (-0.5, 0.5):
        t.box((2.8, 0.18, 0.22), (cx, cy + dy, 2.65), PAINT, bevel=0.01)
    p = t.part("cube.slide", (cx, cy, 2.45))
    t.box((0.5, 1.15, 0.3), (cx, cy, 2.45), "grey", bevel=0.02, part=p)
    t.cyl(0.07, 0.9, (cx, cy, 1.85), "chrome", seg=10, part=p)
    t.box((1.0, 0.8, 0.12), (cx, cy, 1.38), "steel_dark", bevel=0.01, part=p)
    for sx in (-0.48, 0.48):
        t.box((0.05, 0.8, 0.35), (cx + sx, cy, 1.15), "steel", bevel=0, part=p)
    for k, xx in enumerate((cx - 0.75, cx + 0.75)):
        t.box((1.0, 1.0, 0.12), (xx, cy, 0.1), "wood", bevel=0)
        for j in range(3 if k else 2):
            t.box((0.95, 0.95, 0.19), (xx, cy, 0.26 + j * 0.2), "block", bevel=0.01)
    t.box((0.4, 0.3, 0.6), (cx + 1.7, cy - 0.5, 0.9), "grey_light", bevel=0.02)
    t.box((0.25, 0.01, 0.18), (cx + 1.7, cy - 0.655, 1.0), "screen", bevel=0)
    t.box((0.06, 0.06, 0.6), (cx + 1.7, cy - 0.5, 0.3), "steel_dark", bevel=0)
    out.append(kit.finish(t))

    # --- Teknoloji 3: buhar kür odası + kazan.
    u = kit.Asset(f"{S}.tech3")
    kx, ky = -1.4, -1.7
    u.box((2.6, 1.6, 2.5), (kx, ky, 1.25), "panel", bevel=0.03, seg=2)
    u.box((2.62, 1.62, 0.12), (kx, ky, 2.45), PAINT, bevel=0.01)
    for k in range(3):
        u.box((0.03, 0.03, 2.3), (kx - 0.85 + k * 0.85, ky - 0.81, 1.2), "steel_dark", bevel=0, lod=1)
    u.box((1.8, 0.05, 2.0), (kx, ky - 0.82, 1.0), "grey_light", bevel=0)
    u.box((2.1, 0.2, 0.3), (kx, ky - 0.86, 2.15), "steel_dark", bevel=0)
    for k in range(1, 9):
        u.box((1.8, 0.012, 0.02), (kx, ky - 0.85, k * 0.22), "grey", bevel=0, lod=1)
    for sx in (-0.95, 0.95):
        u.box((0.1, 0.1, 2.1), (kx + sx, ky - 0.84, 1.05), PAINT, bevel=0)
    u.box((0.5, 0.06, 0.3), (kx + 1.0, ky - 0.83, 2.2), "screen", bevel=0)
    u.cyl(0.42, 1.3, (kx + 1.85, ky + 0.25, 0.7), "red", axis="Y", seg=16, bevel=0.01)  # buhar kazanı
    u.box((0.6, 0.4, 0.3), (kx + 1.85, ky + 0.25, 0.15), "steel_dark", bevel=0)
    p = u.part("boil.glow", (kx + 1.85, ky - 0.42, 0.7))
    u.cyl(0.1, 0.03, (kx + 1.85, ky - 0.42, 0.7), "glow", axis="Y", seg=12, part=p)
    u.cyl(0.08, 1.6, (kx + 1.85, ky + 0.7, 1.9), "steel_dark", seg=8)
    u.tube([(kx + 1.85, ky + 0.25, 1.1), (kx + 1.85, ky + 0.25, 2.2), (kx + 1.3, ky + 0.25, 2.2)], 0.05, "galv",
           seg=6)
    out.append(kit.finish(u))
    return out
