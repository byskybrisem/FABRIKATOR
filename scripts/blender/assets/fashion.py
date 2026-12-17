"""Moda: hazır giyim ve triko fabrikası. Hammadde yün ipliği, ürün koleksiyon kolisi.

Kimlik: beyaz kaset cephe, pembe bant, testere dişi çatı, ön camekânda manken vitrini.
Makine: dairesel örme makinesi (dönen silindir ve iplik cağlığı) + dikiş bantı.
Animasyon düğümleri: drum.spin (örme silindiri), creel.spin (üst cağlık), sew.shake (dikiş
başlığı), steam.slide (ütü presi), lamp_* (andon).
Teknoloji 2: ikinci örme makinesi. Teknoloji 3: kesim masası (kumaş serimi + kesim kafası).
"""
import math

import kit
from _hall import hall

DEPS = ["_hall.py"]
S = "fashion"


def knitter(a: kit.Asset, at, p="", frame="white"):
    """Dairesel örme makinesi: üç ayak, platin halkası, dönen silindir, tepe cağlığı, tüp kumaş."""
    x, y, z = at
    for k in range(3):
        ang = k * 2 * math.pi / 3 + 0.3
        a.box((0.14, 0.14, 1.0), (x + 0.8 * math.cos(ang), y + 0.8 * math.sin(ang), 0.5), frame, bevel=0.02)
    a.cyl(0.95, 0.08, (x, y, 1.0), "steel_dark", seg=28)
    a.cyl(0.72, 0.06, (x, y, 0.08), "steel_dark", seg=24)
    # Dönen örme silindiri ve altta inen tüp kumaş.
    d = a.part(p + "drum.spin", (x, y, 1.12))
    a.cyl(0.6, 0.22, (x, y, 1.15), "chrome", seg=28, part=d)
    for k in range(8):
        ang = k * math.pi / 4
        a.box((0.06, 0.06, 0.24), (x + 0.6 * math.cos(ang), y + 0.6 * math.sin(ang), 1.15), "steel", bevel=0, part=d)
    a.cyl(0.5, 0.75, (x, y, 0.52), "fabric_red", seg=24)
    a.cyl(0.3, 0.3, (x, y, 0.2), "fabric_red", r2=0.5, seg=20, lod=1)
    # Tepe cağlığı: halka üzerinde iplik konileri, yavaş döner.
    a.cyl(0.05, 1.1, (x, y, 1.8), "steel_dark", seg=10)
    c = a.part(p + "creel.spin", (x, y, 2.3))
    a.cyl(0.85, 0.04, (x, y, 2.3), "steel", seg=24, part=c, caps=True)
    for k in range(10):
        ang = k * 2 * math.pi / 10
        a.lathe([(0.0, 0.0), (0.08, 0.0), (0.045, 0.18), (0.01, 0.2), (0.0, 0.2)],
                (x + 0.72 * math.cos(ang), y + 0.72 * math.sin(ang), 2.32),
                "cotton" if k % 3 else "fabric_red", seg=10, part=c, lod=1 if k % 2 else 0)
    a.box((0.32, 0.12, 0.42), (x + 1.05, y - 0.3, 1.1), "grey_light", bevel=0.01)
    a.box((0.24, 0.02, 0.26), (x + 1.05, y - 0.37, 1.16), "screen", bevel=0)


def sewing(a: kit.Asset, at, p=""):
    """Dikiş masası: tabla, makine gövdesi (kol + başlık), iplik makarası, sandalye, kumaş yığını."""
    x, y, z = at
    a.box((1.3, 0.7, 0.05), (x, y, 0.76), "wood_light", bevel=0.01)
    for sx in (-1, 1):
        a.box((0.05, 0.6, 0.74), (x + sx * 0.6, y, 0.37), "steel_dark", bevel=0)
    a.box((0.5, 0.2, 0.16), (x + 0.05, y + 0.12, 0.87), "white", bevel=0.03)
    a.box((0.12, 0.2, 0.3), (x + 0.27, y + 0.12, 1.0), "white", bevel=0.03)
    h = a.part(p + "sew.shake", (x - 0.15, y + 0.12, 1.05))
    a.box((0.5, 0.18, 0.12), (x + 0.0, y + 0.12, 1.12), "white", bevel=0.03, part=h)
    a.box((0.04, 0.04, 0.14), (x - 0.22, y + 0.06, 1.0), "chrome", bevel=0, part=h)
    a.cyl(0.04, 0.08, (x + 0.2, y + 0.18, 1.22), "fabric_red", seg=10)
    a.box((0.4, 0.3, 0.06), (x - 0.35, y - 0.1, 0.82), "fabric_blue", bevel=0.02)
    a.cyl(0.2, 0.05, (x, y - 0.65, 0.48), "plastic_black", seg=14)
    a.cyl(0.03, 0.45, (x, y - 0.65, 0.23), "steel_dark", seg=8, lod=1)


def mannequin(a: kit.Asset, at, mat):
    """Vitrin mankeni: ayak, gövde (giysi rengiyle), baş."""
    x, y, z = at
    a.cyl(0.22, 0.03, (x, y, z + 0.015), "chrome", seg=10)
    a.cyl(0.025, 0.7, (x, y, z + 0.38), "chrome", seg=6, lod=1)
    a.lathe([(0.0, 0.0), (0.2, 0.0), (0.16, 0.3), (0.13, 0.55), (0.2, 0.75), (0.07, 0.85), (0.0, 0.85)],
            (x, y, z + 0.72), mat, seg=10)
    a.box((0.56, 0.12, 0.1), (x, y, z + 1.45), mat, bevel=0.04)
    a.cyl(0.11, 0.24, (x, y, z + 1.7), "plaster", seg=8, lod=1)


def build():
    out = []
    a = kit.Asset(f"{S}.hall")
    hall(a, wall="white", band="fabric_red", floor="floor_white", H=5.0, roof="sawtooth", plinth="concrete_dark",
         wall_ribs=False, office=True, columns="steel", accent="fabric_red", style="cladding")
    # Ön vitrin: camekân, iki manken, tabela.
    a.box((4.6, 0.12, 2.4), (-1.6, -3.6, 1.25), "glass", bevel=0)
    a.box((4.8, 0.2, 0.14), (-1.6, -3.6, 2.5), "fabric_red", bevel=0.01)
    a.box((4.8, 1.0, 0.1), (-1.6, -3.95, 0.05), "floor_white", bevel=0.01)
    mannequin(a, (-2.8, -4.0, 0.1), "fabric_red")
    mannequin(a, (-1.6, -4.0, 0.1), "denim")
    mannequin(a, (-0.4, -4.0, 0.1), "cream")
    # Arka şerit: buhar kazanı (ütü), sol şerit: kumaş topu deposu.
    a.tank((-1.5, 6.8, 0), 0.8, 2.2, mat="stainless", legs=4, top="dome")
    a.vent_duct([(-0.6, 6.8, 2.0), (1.6, 6.8, 2.0), (1.6, 5.4, 2.0)], size=0.4)
    a.rack((6.7, 1.0, 0.04), w=4.6, d=1.0, h=3.0, levels=3, color="grey_light", beams="navy", rot=math.pi / 2)
    a.box((2.0, 2.2, 0.006), (-3.9, -1.6, 0.045), "yellow", bevel=0)
    a.box((1.9, 2.1, 0.008), (-3.9, -1.6, 0.047), "floor_white", bevel=0)
    # Giysi askı rayı (hol üstü, sabit).
    a.box((6.0, 0.06, 0.06), (1.6, 0.4, 2.6), "chrome", bevel=0)
    for k in range(10):
        a.box((0.36, 0.05, 0.6), (-1.0 + k * 0.6, 0.4, 2.2), "fabric_blue" if k % 2 else "fabric_red", bevel=0, lod=1 if k % 2 else 0)
    out.append(kit.finish(a))

    # Ana hat: örme makinesi + dikiş masaları + ütü presi + koli bandı.
    b = kit.Asset(f"{S}.line")
    knitter(b, (-2.6, 3.6, 0), p="a.")
    sewing(b, (0.6, 3.4, 0), p="a.")
    sewing(b, (2.4, 3.4, 0), p="b.")
    # Ütü presi: alt tabla + kayan üst kapak.
    b.box((1.2, 0.8, 0.9), (4.4, 3.4, 0.45), "grey_light", bevel=0.02)
    s = b.part("steam.slide", (4.4, 3.4, 1.05))
    b.box((1.0, 0.6, 0.12), (4.4, 3.4, 1.05), "stainless", bevel=0.02, part=s)
    b.box((0.9, 0.5, 0.04), (4.4, 3.4, 0.92), "fabric_blue", bevel=0)
    b.beacon((5.2, 2.9, 1.0), "andon")
    b.roller_conveyor((4.0, 1.5, 0.04), 3.6, w=0.8, h=0.62, axis="X")
    for k in range(3):
        b.box((0.42, 0.32, 0.26), (3.2 + k * 0.6, 1.5, 0.79), "cardboard", bevel=0.01, lod=1 if k else 0)
    b.marker("belt0", (2.4, 1.5, 0.68))
    b.marker("belt1", (5.6, 1.5, 0.68))
    b.marker("stock", (6.7, 1.0, 0.0), math.pi / 2)
    b.marker("raw", (-3.9, -1.6, 0.05))
    b.marker("crew0", (0.6, 2.7, 0.04), math.pi / 2)
    b.marker("crew1", (2.4, 2.7, 0.04), math.pi / 2)
    b.marker("crew2", (-2.6, 2.4, 0.04), math.pi / 2)
    b.marker("crew3", (4.4, 2.6, 0.04), math.pi / 2)
    b.marker("service", (-1.4, 3.6, 0.04), math.pi)
    b.marker("fx", (1.5, 3.4, 1.2))
    b.marker("smoke", (4.4, 3.4, 1.4))
    out.append(kit.finish(b))

    t2 = kit.Asset(f"{S}.tech2")
    knitter(t2, (-1.2, 0.2, 0), p="b.", frame="grey_light")
    out.append(kit.finish(t2))

    t3 = kit.Asset(f"{S}.tech3")
    # Kesim masası: uzun tabla, serilmiş kumaş katları, köprü üzerinde kayan kesim kafası.
    x, y = 1.8, -1.6
    t3.box((4.2, 1.6, 0.08), (x, y, 0.9), "white", bevel=0.01)
    for sx in (-1, 1):
        for sy in (-1, 1):
            t3.box((0.08, 0.08, 0.86), (x + sx * 1.95, y + sy * 0.7, 0.43), "steel_dark", bevel=0)
    for k in range(4):
        t3.box((3.9, 1.4, 0.02), (x, y, 0.95 + k * 0.022), "fabric_blue" if k % 2 else "cotton", bevel=0)
    c = t3.part("cut.slide", (x, y, 1.3))
    t3.box((0.14, 1.8, 0.14), (x, y, 1.4), "fabric_red", bevel=0.02, part=c)
    t3.box((0.24, 0.24, 0.3), (x, y + 0.1, 1.2), "grey_light", bevel=0.02, part=c)
    t3.cabinet(0.5, 1.2, 0.35, (x + 2.5, y, 0.04), color="white", lights=("led_green",))
    out.append(kit.finish(t3))
    return out
