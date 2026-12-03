"""Tekstil: dokuma fabrikası. Hammadde pamuk ipliği, ürün kumaş topu.

Kimlik: tuğla duvar, testere dişi çatı (kuzey ışığı), nemlendirme santrali ve kanalları.
Makine: armürlü dokuma tezgâhı. Animasyon düğümleri: warp (çözgü levendi), shaft1/2
(gücü çerçeveleri), sley (tefe), cloth (kumaş levendi), lamp_* (andon).
Teknoloji 2: ikinci tezgâh. Teknoloji 3: kumaş kontrol makinesi (ışıklı masa).
"""
import math

import kit
from _hall import X0, X1, Y0, Y1, hall

DEPS = ["_hall.py"]
S = "textile"


def loom(a: kit.Asset, at, frame="teal", p=""):
    """Dokuma tezgâhı. `p`: parça adı öneki (aynı varlıkta birden çok tezgâh)."""
    x, y, z = at
    W = 3.3
    pre = p
    for sx in (-1, 1):
        fx = x + sx * W / 2
        a.box((0.2, 1.5, 1.25), (fx, y, 0.66), frame, bevel=0.03, seg=2)
        a.box((0.32, 1.7, 0.1), (fx, y, 0.05), "steel_dark", bevel=0.01)
        a.box((0.24, 0.5, 0.2), (fx, y - 0.4, 1.36), frame, bevel=0.03, seg=2)
        a.bolt_ring((fx + sx * 0.105, y + 0.45, 0.55), 0.09, n=6, axis="X")
    for (dy, dz, h) in ((0.68, 1.2, 0.14), (-0.68, 1.05, 0.12), (0.0, 0.22, 0.16)):
        a.box((W, 0.14, h), (x, y + dy, dz), frame, bevel=0.02)
    # Çözgü levendi (iplik sarılı) — yavaş döner.
    p = a.part(pre + "warp", (x, y + 0.5, 0.55))
    a.cyl(0.3, W - 0.35, (x, y + 0.5, 0.55), "cotton", axis="X", seg=28, part=p)
    for sx in (-1, 1):
        a.cyl(0.38, 0.04, (x + sx * (W / 2 - 0.2), y + 0.5, 0.55), "steel", axis="X", seg=28, part=p)
    a.cyl(0.05, W, (x, y + 0.5, 0.55), "steel_dark", axis="X", seg=10)
    # Arka besleme silindiri ve çözgü tabakası.
    a.cyl(0.06, W - 0.2, (x, y + 0.72, 1.18), "chrome", axis="X", seg=14)
    ang = math.atan2(1.18 - 0.98, 0.72 - 0.15)
    a.box((W - 0.4, 0.6, 0.008), (x, y + 0.44, 1.08), "cotton", bevel=0, rot=(ang, 0, 0))
    # Gücü çerçeveleri: dönüşümlü yukarı/aşağı.
    for i, dy in enumerate((0.22, 0.1)):
        p = a.part(f"{pre}shaft{i + 1}", (x, y + dy, 0.98))
        for dz in (-0.24, 0.24):
            a.box((W - 0.4, 0.035, 0.04), (x, y + dy, 0.98 + dz), "steel_dark", bevel=0.005, part=p)
        for sx in (-1, 1):
            a.box((0.04, 0.035, 0.52), (x + sx * (W / 2 - 0.22), y + dy, 0.98), "steel_dark", bevel=0, part=p)
        a.box((W - 0.5, 0.012, 0.44), (x, y + dy, 0.98), "alu", bevel=0, part=p)
    # Tefe (tarak + kızak): öne-arkaya sallanır.
    p = a.part(pre + "sley", (x, y - 0.05, 0.3))
    for sx in (-1, 1):
        a.box((0.06, 0.06, 0.66), (x + sx * (W / 2 - 0.25), y - 0.05, 0.63), "steel_dark", bevel=0.005, part=p)
    a.box((W - 0.45, 0.12, 0.06), (x, y - 0.05, 0.86), frame, bevel=0.01, part=p)
    a.box((W - 0.5, 0.02, 0.2), (x, y - 0.05, 0.99), "chrome", bevel=0, part=p)
    # Dokunmuş kumaş: tefe -> göğüs levendi -> kumaş levendi.
    a.box((W - 0.5, 0.55, 0.008), (x, y - 0.35, 1.02), "fabric", bevel=0, rot=(-0.08, 0, 0))
    a.cyl(0.07, W - 0.25, (x, y - 0.66, 1.0), "chrome", axis="X", seg=14)
    a.box((W - 0.5, 0.008, 0.5), (x, y - 0.72, 0.72), "fabric", bevel=0)
    p = a.part(pre + "cloth", (x, y - 0.55, 0.42))
    a.cyl(0.17, W - 0.5, (x, y - 0.55, 0.42), "fabric", axis="X", seg=24, part=p)
    a.box((W - 0.6, 0.02, 0.02), (x, y - 0.55, 0.59), "fabric_blue", bevel=0, part=p)
    # Yan dişli kutusu, motor, kumanda paneli.
    a.box((0.3, 1.2, 1.0), (x + W / 2 + 0.24, y, 0.6), "green", bevel=0.03, seg=2)
    a.motor((x + W / 2 + 0.3, y + 0.75, 0.3), axis="Y", r=0.13, l=0.34, color="blue")
    a.box((0.06, 0.06, 1.0), (x - W / 2 - 0.35, y - 0.6, 0.5), "steel_dark", bevel=0.005)
    a.box((0.4, 0.12, 0.32), (x - W / 2 - 0.35, y - 0.62, 1.15), "grey_light", bevel=0.01)
    a.box((0.3, 0.02, 0.2), (x - W / 2 - 0.35, y - 0.69, 1.17), "screen", bevel=0)
    a.box((0.26, 0.01, 0.15), (x - W / 2 - 0.35, y - 0.70, 1.17), "led_blue", bevel=0, lod=1)
    # Atkı cağlığı: iplik konileri ve kılavuz borular.
    for k in range(4):
        cx = x - W / 2 - 0.3
        cy = y + 0.6 - k * 0.0
        cz = 0.5 + k * 0.22
        a.lathe([(0.0, 0.0), (0.09, 0.0), (0.05, 0.2), (0.012, 0.22), (0.0, 0.22)], (cx, cy - 0.15, cz),
                "cotton" if k % 2 else "fabric_blue", seg=14, axis="Y", lod=1 if k > 1 else 0)
    a.box((0.06, 0.06, 1.4), (x - W / 2 - 0.3, y + 0.75, 0.7), "steel_dark", bevel=0.005)
    a.box((W - 0.2, 0.4, 0.06), (x, y + 0.05, 1.5), "grey_light", bevel=0.01)


def build():
    out = []
    a = kit.Asset(f"{S}.hall")
    hall(a, wall="brick_light", band="cream", floor="floor_epoxy", H=5.0, roof="sawtooth", plinth="brick",
         wall_ribs=False, office=False, columns="navy", accent="yellow")
    # Nemlendirme santrali (arka şerit) ve kanallar.
    a.box((4.2, 1.9, 2.4), (-1.0, 6.8, 1.2), "panel", bevel=0.04, seg=2)
    for k in range(3):
        a.cyl(0.42, 0.12, (-2.4 + k * 1.4, 6.8, 2.44), "galv", seg=20)
        a.cyl(0.36, 0.05, (-2.4 + k * 1.4, 6.8, 2.52), "steel_dark", seg=20, lod=1)
    a.vent_duct([(1.2, 6.8, 1.8), (2.6, 6.8, 1.8), (2.6, 5.4, 1.8)], size=0.6)
    a.vent_duct([(2.6, 4.9, 4.2), (X0 + 0.6, 4.9, 4.2)], size=0.5)
    for k in range(4):
        a.cyl(0.14, 0.08, (X0 + 1.4 + k * 2.6, 4.9, 3.92), "steel_dark", seg=12, lod=1)
    # Su deposu (sol şerit).
    a.tank((-6.8, 2.0, 0), 0.9, 3.0, mat="galv", legs=4, top="dome")
    # Hammadde alanı ve depo rafı.
    a.rack((6.7, 1.0, 0.04), w=4.6, d=1.0, h=3.0, levels=3, color="orange", beams="navy", rot=math.pi / 2)
    a.box((2.0, 2.2, 0.006), (-3.9, -1.6, 0.045), "yellow", bevel=0)
    a.box((1.9, 2.1, 0.008), (-3.9, -1.6, 0.047), "floor_epoxy", bevel=0)
    out.append(kit.finish(a))

    # Ana hat: 1. tezgâh + kumaş bandı.
    b = kit.Asset(f"{S}.line")
    loom(b, (0.9, 3.4, 0), p="a.")
    loom(b, (-3.0, 3.4, 0), p="b.", frame="teal")
    b.beacon((2.95, 2.85, 1.5), "andon")
    b.roller_conveyor((4.0, 1.5, 0.04), 3.6, w=0.8, h=0.62, axis="X")
    b.marker("belt0", (2.4, 1.5, 0.68))
    b.marker("belt1", (5.6, 1.5, 0.68))
    b.marker("stock", (6.7, 1.0, 0.0), math.pi / 2)
    b.marker("raw", (-3.9, -1.6, 0.05))
    b.marker("crew0", (0.0, 2.1, 0.04), math.pi / 2)
    b.marker("crew1", (1.5, 2.1, 0.04), math.pi / 2)
    b.marker("crew2", (-2.6, 2.1, 0.04), math.pi / 2)
    b.marker("crew3", (-1.05, -1.3, 0.04), math.pi / 2)
    b.marker("service", (2.95, 3.4, 0.04), math.pi)
    b.marker("fx", (0.9, 3.0, 1.2))
    b.marker("smoke", (2.8, 3.4, 1.2))
    out.append(kit.finish(b))

    t2 = kit.Asset(f"{S}.tech2")
    loom(t2, (-1.05, 0.0, 0), p="c.", frame="panel_blue")
    out.append(kit.finish(t2))

    t3 = kit.Asset(f"{S}.tech3")
    # Kumaş kontrol makinesi: eğik ışıklı masa, sarım levendi, ayak çerçevesi.
    x, y = 4.9, 3.9
    for sx in (-1, 1):
        t3.box((0.12, 0.9, 1.6), (x + sx * 1.1, y, 0.8), "white", bevel=0.02)
    t3.box((2.1, 0.06, 1.0), (x, y + 0.1, 1.3), "lamp_cold", bevel=0, rot=(-0.5, 0, 0))
    t3.box((2.2, 0.1, 1.08), (x, y + 0.14, 1.3), "grey_light", bevel=0.01, rot=(-0.5, 0, 0))
    p = t3.part("roll", (x, y - 0.35, 0.55))
    t3.cyl(0.2, 2.0, (x, y - 0.35, 0.55), "fabric", axis="X", seg=24, part=p)
    t3.box((2.0, 0.008, 0.9), (x, y - 0.1, 0.95), "fabric", bevel=0, rot=(-0.5, 0, 0))
    t3.cabinet(0.5, 1.2, 0.35, (x + 1.5, y, 0.04), color="white", lights=("led_green",))
    out.append(kit.finish(t3))
    return out
