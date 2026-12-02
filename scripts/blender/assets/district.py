"""Sanayi bölgesi dekorları ve parsel durumları.

- streetlight: sokak lambası (lamba başı `glow` düğümü: gece ışıması)
- tree: stilize ama karikatür olmayan yaprak kümesi + gövde
- bollard, bench, container, cones: çevre ayrıntıları
- locked: kilitli parsel (çakıl zemin, çevre çiti, kapı, asma kilit simgesi, yazısız levha)
- site: açılmaya hazır parsel (tesviye toprak, kazıklı ölçüm ipi, şantiye kabini, konik, malzeme)
- depot: lojistik sahası (asfalt, park çizgileri, bekçi kulübesi + bariyer, konteyner ve palet yığınları)
Parsel varlıkları 16 x 16 m, zemin üstü z=0.
"""
import math

import kit


def streetlight():
    a = kit.Asset("streetlight")
    a.cyl(0.18, 0.3, (0, 0, 0.15), "concrete_dark", seg=12)
    a.cyl(0.07, 5.6, (0, 0, 3.0), "galv", seg=12, r2=0.05)
    a.box((1.3, 0.08, 0.08), (0.6, 0, 5.75), "galv", bevel=0.01, rot=(0, -0.12, 0))
    a.box((0.55, 0.26, 0.12), (1.2, 0, 5.82), "grey", bevel=0.03, seg=2)
    p = a.part("glow", (1.2, 0, 5.75))
    a.box((0.48, 0.2, 0.02), (1.2, 0, 5.75), "lamp", bevel=0, part=p)
    a.box((0.2, 0.12, 0.3), (0, -0.09, 1.0), "grey", bevel=0.01, lod=1)
    return kit.finish(a)


def tree(seed=1):
    a = kit.Asset("tree")
    a.cyl(0.13, 2.2, (0, 0, 1.1), "wood_dark", seg=8, r2=0.09)
    for ang, l in ((0.5, 0.9), (2.6, 0.8), (4.3, 0.7)):
        a.cyl(0.05, l, (math.cos(ang) * 0.25, math.sin(ang) * 0.25, 1.9), "wood_dark", seg=6,
              rot=(math.sin(ang) * 0.6, -math.cos(ang) * 0.6, 0))
    blobs = [(0, 0, 3.0, 1.1), (0.55, 0.3, 2.6, 0.8), (-0.5, -0.25, 2.7, 0.85), (0.15, -0.5, 3.5, 0.7),
             (-0.25, 0.45, 3.4, 0.7)]
    for i, (x, y, z, r) in enumerate(blobs):
        a.sphere(r, (x, y, z), "grass" if i % 2 else "green", seg=10, rings=7, scale=(1, 1, 0.85), lod=1 if i > 2 else 0)
    a.cyl(0.6, 0.04, (0, 0, 0.02), "soil", seg=12)
    return kit.finish(a, lod_min_tris=99999)


def bollard():
    a = kit.Asset("bollard")
    a.cyl(0.1, 1.0, (0, 0, 0.5), "yellow", seg=12)
    for z in (0.7, 0.85):
        a.cyl(0.102, 0.06, (0, 0, z), "black", seg=12)
    return kit.finish(a)


def bench():
    a = kit.Asset("bench")
    for x in (-0.7, 0.7):
        a.box((0.06, 0.45, 0.42), (x, 0, 0.21), "iron", bevel=0.01)
    for k in range(3):
        a.box((1.7, 0.12, 0.04), (0, -0.15 + k * 0.15, 0.44), "wood", bevel=0.01)
    for k in range(2):
        a.box((1.7, 0.04, 0.12), (0, 0.24, 0.6 + k * 0.16), "wood", bevel=0.01)
    return kit.finish(a)


def container(a, at, color="blue", rot=0.0, L=6.0):
    x, y, z = at
    c, s = math.cos(rot), math.sin(rot)
    a.box((L, 2.4, 2.55), (x, y, z + 1.275), color, bevel=0.03, rot=(0, 0, rot))
    n = int(L / 0.3)
    for k in range(1, n):
        off = -L / 2 + k * L / n
        for side in (-1, 1):
            px, py = x + c * off - s * side * 1.21, y + s * off + c * side * 1.21
            a.box((0.08, 0.03, 2.3), (px, py, z + 1.275), color, bevel=0, rot=(0, 0, rot), lod=1)
    for end in (-1, 1):
        px, py = x + c * end * (L / 2 + 0.01), y + s * end * (L / 2 + 0.01)
        a.box((0.04, 2.3, 2.4), (px, py, z + 1.275), "steel_dark", bevel=0, rot=(0, 0, rot))


def cones():
    a = kit.Asset("cones")
    for k, (x, y) in enumerate(((0, 0), (0.6, 0.2), (1.2, -0.1))):
        a.box((0.36, 0.36, 0.04), (x, y, 0.02), "black", bevel=0.01)
        a.lathe([(0.0, 0.04), (0.15, 0.04), (0.03, 0.72), (0.0, 0.72)], (x, y, 0), "orange", seg=14)
        a.lathe([(0.105, 0.28), (0.108, 0.28), (0.075, 0.42), (0.072, 0.42)], (x, y, 0), "white", seg=14, close=False)
    return kit.finish(a)


def ground(a, mat, border="concrete_dark"):
    a.box((16, 16, 0.2), (0, 0, -0.1), mat, bevel=0.02)
    for (sx, sy, x, y) in ((16, 0.25, 0, -8), (16, 0.25, 0, 8), (0.25, 16, -8, 0), (0.25, 16, 8, 0)):
        a.box((sx, sy, 0.16), (x, y, 0.04), border, bevel=0.02)


def locked():
    a = kit.Asset("locked")
    ground(a, "gravel")
    rng = a.rng
    for k in range(18):
        x, y = rng.uniform(-6.5, 6.5), rng.uniform(-6.5, 6.5)
        a.box((rng.uniform(0.6, 1.6), rng.uniform(0.4, 1.2), 0.03), (x, y, 0.015), "grass", bevel=0, lod=1,
              rot=(0, 0, rng.uniform(0, 3)))
    e = 7.3
    a.fence([(-e, -e), (-e, e), (e, e), (e, -e), (2.0, -e)], h=2.0)
    a.fence([(-2.0, -e), (-e, -e)], h=2.0)
    # Kapı: iki kanat, zincir ve asma kilit simgesi.
    for sx in (-1, 1):
        a.box((1.9, 0.05, 1.8), (sx * 1.0, -e, 1.0), "galv", bevel=0.01)
        a.box((1.9, 0.06, 0.06), (sx * 1.0, -e, 1.9), "steel_dark", bevel=0)
        a.box((0.06, 0.06, 1.85), (sx * 1.98, -e, 0.95), "steel_dark", bevel=0)
    a.tube([(-0.25, -e - 0.05, 1.05), (0, -e - 0.08, 0.95), (0.25, -e - 0.05, 1.05)], 0.015, "steel", seg=6)
    a.box((0.2, 0.08, 0.17), (0, -e - 0.12, 0.86), "yellow", bevel=0.02, seg=2)
    a.lathe([(0.06, 0.0), (0.075, 0.0), (0.075, 0.03), (0.06, 0.03)], (0, -e - 0.12, 0.95), "chrome", seg=12,
            axis="Y", close=False)
    # Yazısız levha (kilitli tesis).
    a.box((0.08, 0.08, 1.8), (3.2, -e + 0.5, 0.9), "steel_dark", bevel=0.01)
    a.box((0.08, 0.08, 1.8), (5.2, -e + 0.5, 0.9), "steel_dark", bevel=0.01)
    a.box((2.3, 0.08, 1.1), (4.2, -e + 0.5, 1.9), "navy", bevel=0.02)
    a.box((2.1, 0.1, 0.9), (4.2, -e + 0.48, 1.9), "white", bevel=0)
    a.box((0.5, 0.12, 0.42), (3.6, -e + 0.46, 1.95), "grey", bevel=0.03, seg=2)
    a.box((1.0, 0.12, 0.06), (4.75, -e + 0.46, 2.1), "grey_light", bevel=0)
    a.box((1.0, 0.12, 0.06), (4.75, -e + 0.46, 1.9), "grey_light", bevel=0)
    a.box((0.7, 0.12, 0.06), (4.6, -e + 0.46, 1.7), "grey_light", bevel=0)
    return kit.finish(a)


def site():
    a = kit.Asset("site")
    ground(a, "soil")
    a.box((11, 9, 0.06), (1.0, 1.0, 0.03), "gravel", bevel=0.02)
    # Ölçüm kazıkları ve ip (gelecek hol köşeleri).
    pts = [(-5.2, -3.2), (7.6, -3.2), (7.6, 5.2), (-5.2, 5.2)]
    for x, y in pts:
        a.box((0.06, 0.06, 0.8), (x, y, 0.4), "wood_light", bevel=0.005)
        a.box((0.07, 0.07, 0.12), (x, y, 0.76), "orange", bevel=0.005)
    a.tube([(x, y, 0.65) for x, y in pts + [pts[0]]], 0.008, "red", seg=4, fillet=0.0)
    # Şantiye kabini.
    a.box((3.0, 2.3, 2.5), (-4.8, -5.6, 1.25), "white", bevel=0.03)
    a.box((3.1, 2.4, 0.12), (-4.8, -5.6, 2.56), "grey", bevel=0.02)
    a.box((0.9, 0.05, 2.0), (-4.2, -6.76, 1.0), "grey_light", bevel=0.01)
    a.box((1.0, 0.05, 0.6), (-5.4, -6.76, 1.6), "glass", bevel=0)
    for x, y in ((-6.1, -6.6), (-3.5, -6.6), (-6.1, -4.6), (-3.5, -4.6)):
        a.box((0.2, 0.2, 0.2), (x, y, 0.1), "concrete_dark", bevel=0.01)
    # Malzeme: palet üstünde çimento torbaları, demir çubuk demeti, kum yığını.
    a.pallet((2.0, -5.4, 0))
    for k in range(6):
        a.box((0.5, 0.35, 0.14), (1.75 + (k % 2) * 0.52, -5.6 + (k // 2 % 3) * 0.37, 0.2 + (k // 6) * 0.14),
              "cement", bevel=0.04, seg=2)
    for k in range(7):
        a.cyl(0.016, 5.0, (4.0, -5.4 + k * 0.05, 0.12 + (k % 2) * 0.03), "rust", axis="X", seg=6)
    a.lathe([(0.0, 0.0), (1.4, 0.0), (0.9, 0.45), (0.3, 0.75), (0.0, 0.8)], (-1.6, 3.6, 0), "sack", seg=18)
    for x in (6.0, 6.6, 7.2):
        a.lathe([(0.0, 0.0), (0.15, 0.0), (0.03, 0.6), (0.0, 0.6)], (x, -7.0, 0), "orange", seg=12)
    a.sign((5.2, -7.1, 1.4), w=0.9, h=0.6, color="yellow", icon="helmet", face="-y")
    a.box((0.06, 0.06, 1.1), (5.2, -7.1, 0.55), "steel_dark", bevel=0)
    return kit.finish(a)


def depot():
    a = kit.Asset("depot")
    ground(a, "asphalt")
    for k in range(5):
        a.floor_line(5.0, (-6.0 + k * 2.6 + 1.3, 3.8), axis="Y", w=0.1, color="white")
    a.floor_line(13.0, (0.5, 1.3), axis="X", w=0.1, color="yellow")
    container(a, (-3.5, -4.6, 0.0), "blue")
    container(a, (-3.5, -4.6, 2.55), "red")
    container(a, (3.2, -4.6, 0.0), "green")
    container(a, (3.2, -2.1, 0.0), "orange", L=6.0)
    for k in range(3):
        a.pallet((-6.3, 0.6 + k * 1.3, 0))
        a.pallet((-6.3, 0.6 + k * 1.3, 0.14))
    # Bekçi kulübesi ve bariyer.
    a.box((2.0, 2.0, 2.6), (5.9, 6.3, 1.3), "white", bevel=0.03)
    a.box((2.2, 2.2, 0.14), (5.9, 6.3, 2.66), "navy", bevel=0.02)
    a.box((1.6, 0.05, 0.9), (5.9, 5.28, 1.6), "glass", bevel=0)
    a.box((0.3, 0.3, 1.0), (4.6, 7.2, 0.5), "yellow", bevel=0.02)
    a.box((4.0, 0.08, 0.08), (2.6, 7.2, 0.95), "red", bevel=0.01)
    for k in range(5):
        a.box((0.4, 0.09, 0.09), (1.2 + k * 0.8, 7.2, 0.95), "white", bevel=0, lod=1)
    return kit.finish(a)


def build():
    return [streetlight(), tree(), bollard(), bench(), cones(), locked(), site(), depot()]
