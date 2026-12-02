"""Sektör ve dünya paketlerinin ortak ayrıntı parçaları (kit.Asset üzerinde işlevler).

Hepsi deterministiktir; renkler yalnız kit.PALETTE adlarıdır.
"""
import math

import kit


def R(rot, dx, dy):
    """Yerel (dx, dy) ofsetini z etrafında `rot` kadar döndürür."""
    c, s = math.cos(rot), math.sin(rot)
    return dx * c - dy * s, dx * s + dy * c


def hopper(a, at, top, bot, h, mat, part=None, lod=0):
    """Kare kesitli kesik piramit (huni). `at` = alt merkez; top/bot = kenar uzunluğu."""
    x, y, z = at
    k = math.sqrt(2) / 2
    return a.cyl(bot * k, h, (x, y, z + h / 2), mat, seg=4, r2=top * k, part=part, lod=lod, rot=(0, 0, math.pi / 4))


def ladder(a, at, z0, z1, face="-y", mat="galv", cage=False):
    """Düşey merdiven (iki dikme + basamaklar), isteğe bağlı sırt kafesi."""
    x, y = at
    w = 0.42
    X = face in ("-y", "+y")
    for s in (-1, 1):
        pos = (x + s * w / 2, y, (z0 + z1) / 2) if X else (x, y + s * w / 2, (z0 + z1) / 2)
        a.box((0.04, 0.04, z1 - z0), pos, mat, bevel=0)
    n = int((z1 - z0) / 0.38)
    for k in range(1, n):
        z = z0 + k * (z1 - z0) / n
        a.box((w, 0.025, 0.025) if X else (0.025, w, 0.025), (x, y, z), mat, bevel=0, lod=1)
    if cage:
        sgn = -1 if face in ("-y", "-x") else 1
        for k in range(int((z1 - z0 - 2.2) / 0.9) + 1):
            z = z0 + 2.2 + k * 0.9
            if z > z1:
                break
            c = (x, y + sgn * 0.3, z) if X else (x + sgn * 0.3, y, z)
            a.cyl(0.32, 0.03, c, mat, seg=10, lod=1, caps=False)


def guard(a, pts, h=2.0, z=0.0, frame="yellow", fill="glass", post=0.05, lod_fill=0):
    """Emniyet çiti / koruma paneli: dikmeler, üst-alt kayıt, saydam veya tel dolgu."""
    for p0, p1 in zip(pts, pts[1:]):
        dx, dy = p1[0] - p0[0], p1[1] - p0[1]
        L = math.hypot(dx, dy)
        ang = math.atan2(dy, dx)
        n = max(1, round(L / 1.4))
        for k in range(n + 1):
            t = k / n
            a.box((post, post, h), (p0[0] + dx * t, p0[1] + dy * t, z + h / 2), frame, bevel=0.006)
        mx, my = (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2
        for zz in (z + 0.12, z + h - 0.03):
            a.box((L, post * 0.8, 0.05), (mx, my, zz), frame, bevel=0, rot=(0, 0, ang))
        a.box((L - post, 0.012, h - 0.25), (mx, my, z + 0.12 + (h - 0.25) / 2 + 0.02), fill, bevel=0,
              rot=(0, 0, ang), lod=lod_fill)


def hmi(a, at, rot=0.0, color="grey_light", screen=True, h=1.15):
    """Kumanda dikmesi: ayak, eğik ekranlı pano, acil stop."""
    x, y, z = at
    a.box((0.08, 0.08, h - 0.2), (x, y, z + (h - 0.2) / 2), "steel_dark", bevel=0.005)
    a.box((0.3, 0.3, 0.02), (x, y, z + 0.01), "steel_dark", bevel=0.004)
    ox, oy = R(rot, 0, -0.05)
    a.box((0.5, 0.14, 0.38), (x + ox, y + oy, z + h), color, bevel=0.015, rot=(0.35, 0, rot))
    if screen:
        sx, sy = R(rot, -0.04, -0.125)
        a.box((0.34, 0.012, 0.25), (x + sx, y + sy, z + h + 0.02), "screen", bevel=0, rot=(0.35, 0, rot))
        a.box((0.3, 0.008, 0.2), (x + sx, y + sy - 0.004 * math.cos(rot), z + h + 0.02), "led_blue", bevel=0,
              rot=(0.35, 0, rot), lod=1)
    bx, by = R(rot, 0.19, -0.11)
    a.cyl(0.03, 0.03, (x + bx, y + by, z + h + 0.06), "red", seg=10, rot=(0.35 + math.pi / 2, 0, rot))


def crate(a, at, color="plastic_blue", rot=0.0, w=0.6, d=0.4, h=0.3, lod=0, part=None):
    """İstiflenebilir plastik kasa: gövde, üst kenar, yan nervür, sap delikleri."""
    x, y, z = at
    a.box((w, d, h * 0.9), (x, y, z + h * 0.45), color, bevel=0.02, rot=(0, 0, rot), lod=lod, part=part)
    a.box((w + 0.02, d + 0.02, h * 0.12), (x, y, z + h * 0.94), color, bevel=0.01, rot=(0, 0, rot), lod=lod,
          part=part)
    for s in (-1, 1):
        ox, oy = R(rot, s * (w / 2 + 0.003), 0)
        a.box((0.01, d * 0.4, h * 0.14), (x + ox, y + oy, z + h * 0.72), "plastic_black", bevel=0,
              rot=(0, 0, rot), lod=1, part=part)


def sack(a, at, color="sack", rot=0.0, w=0.62, d=0.4, h=0.16, lod=0, part=None):
    """Dolu çuval: yuvarlatılmış yastık biçimi."""
    return a.box((w, d, h), at, color, bevel=min(0.07, h * 0.45), seg=2, rot=(0, 0, rot), lod=lod, part=part)


def sack_pallet(a, at, color="sack", layers=4, rot=0.0, lod_from=2):
    """Palet üzerinde örgülü çuval istifi (2 x 2, katlar arası kaydırmalı)."""
    x, y, z = at
    pallet_lite(a, (x, y, z), rot=rot)
    for L in range(layers):
        zz = z + 0.2 + L * 0.15
        sh = 0.025 if L % 2 else -0.025
        for i in (-1, 1):
            for j in (-1, 1):
                ox, oy = R(rot, i * 0.3 + sh, j * 0.245 - sh)
                a.box((0.58, 0.46, 0.15), (x + ox, y + oy, zz), color, bevel=0.05,
                      rot=(0, 0, rot + sh * 0.6), lod=1 if L >= lod_from else 0)


def block_pallet(a, at, rot=0.0, layers=4, mat="block"):
    """Palet üzerinde delikli yapı bloğu istifi (ön yüzde delikler)."""
    x, y, z = at
    pallet_lite(a, (x, y, z), rot=rot)
    for L in range(layers):
        for i in range(3):
            for j in range(2):
                ox, oy = R(rot, -0.4 + i * 0.4, -0.24 + j * 0.48)
                a.box((0.39, 0.19 * 2.4, 0.19), (x + ox, y + oy, z + 0.22 + 0.095 + L * 0.2), mat, bevel=0.01,
                      rot=(0, 0, rot), lod=1 if (L < layers - 1 and j == 1) else 0)
    # Shrink-wrap bandı.
    a.box((1.22, 1.0, 0.03), (x, y, z + 0.22 + layers * 0.2 - 0.3), "plastic_white", bevel=0, rot=(0, 0, rot), lod=1)


def silo(a, at, r, h, mat="steel", cone=1.2, leg_h=2.4, ladder_face="-y", top_rail=True, seg=16, bands=1,
         band_mat="steel_dark"):
    """Konik tabanlı silo: gövde, koni, kubbe, ayak çerçevesi, kafesli merdiven, üst korkuluk."""
    x, y, z = at
    base = z + leg_h
    prof = [(0.14, base - cone), (r, base), (r, base + h)]
    for k in range(1, 3):
        t = k / 2 * math.pi / 2
        prof.append((r * math.cos(t) + 1e-4, base + h + r * 0.28 * math.sin(t)))
    a.lathe(prof, (x, y, 0), mat, seg=seg)
    a.cyl(0.15, 0.35, (x, y, base - cone - 0.12), "steel_dark", seg=8)
    for k in range(bands):
        a.cyl(r + 0.015, 0.12, (x, y, base + (k + 1) * h / (bands + 1)), band_mat, seg=seg, caps=False)
    for k in range(4):
        ang = math.pi / 4 + k * math.pi / 2
        lx, ly = x + math.cos(ang) * r * 0.78, y + math.sin(ang) * r * 0.78
        a.box((0.14, 0.14, leg_h + 0.3), (lx, ly, z + (leg_h + 0.3) / 2), "steel_dark", bevel=0)
        ang2 = k * math.pi / 2
        a.box((r * 1.1, 0.06, 0.06), (x + math.cos(ang2) * r * 0.55, y + math.sin(ang2) * r * 0.55, z + leg_h * 0.4),
              "steel_dark", bevel=0, rot=(0, 0, ang2 + math.pi / 2), lod=1)
    if ladder_face:
        dx, dy = {"-y": (0, -1), "+y": (0, 1), "-x": (-1, 0), "+x": (1, 0)}[ladder_face]
        ladder(a, (x + dx * (r + 0.18), y + dy * (r + 0.18)), z + 0.2, base + h + 0.2, face=ladder_face, cage=True)
    if top_rail:
        zt = base + h + r * 0.2
        a.cyl(r * 0.45, 0.25, (x, y, zt + 0.1), "galv", seg=10)
        pts = [(x + math.cos(t) * r * 0.92, y + math.sin(t) * r * 0.92, zt) for t in
               (i * 2 * math.pi / 8 for i in range(9))]
        a.tube([(p[0], p[1], p[2] + 0.9) for p in pts], 0.02, "yellow", seg=4, fillet=0.0, lod=1)
        for p in pts[:-1:2]:
            a.box((0.03, 0.03, 0.9), (p[0], p[1], p[2] + 0.45), "yellow", bevel=0, lod=1)
    return base


def robot_arm(a, at, pre, color="orange", s=1.0, dy=1, base_mat="steel_dark"):
    """6 eksenli endüstriyel robot. Düğüm zinciri: base > shoulder > elbow > wrist.

    base Z etrafında döner; shoulder/elbow/wrist X etrafında (kol YZ düzleminde, `dy` yönüne uzanır).
    """
    x, y, z = at
    a.cyl(0.34 * s, 0.1, (x, y, z + 0.05), base_mat, seg=20, bevel=0.01)
    a.bolt_ring((x, y, z + 0.1), 0.28 * s, n=8, axis="Z")
    b = a.part(pre + "base", (x, y, z + 0.1))
    a.cyl(0.27 * s, 0.28 * s, (x, y, z + 0.1 + 0.14 * s), color, seg=20, bevel=0.02, part=b)
    a.box((0.42 * s, 0.4 * s, 0.3 * s), (x, y, z + 0.38 * s + 0.1), color, bevel=0.06 * s, seg=2, part=b)
    a.cyl(0.12 * s, 0.2 * s, (x - 0.27 * s, y - dy * 0.05 * s, z + 0.4 * s), "grey", axis="X", seg=14, part=b)
    zs = z + 0.1 + 0.48 * s
    sh = a.part(pre + "shoulder", (x, y, zs), parent=pre + "base")
    for sx in (-1, 1):
        a.cyl(0.17 * s, 0.08 * s, (x + sx * 0.18 * s, y, zs), color, axis="X", seg=18, part=sh)
    L1 = 0.85 * s
    a.box((0.26 * s, 0.24 * s, L1), (x, y + dy * 0.04 * s, zs + L1 / 2), color, bevel=0.07 * s, seg=2, part=sh)
    a.box((0.2 * s, 0.05 * s, L1 * 0.7), (x, y - dy * 0.1 * s, zs + L1 / 2), "black", bevel=0.01, part=sh, lod=1)
    ze = zs + L1
    el = a.part(pre + "elbow", (x, y, ze), parent=pre + "shoulder")
    a.cyl(0.15 * s, 0.32 * s, (x, y, ze), color, axis="X", seg=18, bevel=0.01, part=el)
    a.box((0.24 * s, 0.3 * s, 0.24 * s), (x, y - dy * 0.12 * s, ze + 0.04 * s), color, bevel=0.05 * s, seg=2, part=el)
    L2 = 0.8 * s
    a.cyl(0.085 * s, L2, (x, y + dy * (L2 / 2 + 0.05 * s), ze + 0.06 * s), color, axis="Y", seg=14, part=el,
          r2=0.07 * s)
    a.cyl(0.06 * s, 0.24 * s, (x + 0.1 * s, y - dy * 0.16 * s, ze + 0.04 * s), "grey", axis="X", seg=10, part=el,
          lod=1)
    yw = y + dy * (L2 + 0.08 * s)
    wr = a.part(pre + "wrist", (x, yw, ze + 0.06 * s), parent=pre + "elbow")
    a.sphere(0.08 * s, (x, yw, ze + 0.06 * s), color, seg=12, rings=8, part=wr)
    a.cyl(0.055 * s, 0.14 * s, (x, yw, ze - 0.04 * s), "steel_dark", seg=12, part=wr)
    a.box((0.16 * s, 0.07 * s, 0.05 * s), (x, yw, ze - 0.13 * s), "steel_dark", bevel=0.005, part=wr)
    for sx in (-1, 1):
        a.box((0.025 * s, 0.05 * s, 0.12 * s), (x + sx * 0.06 * s, yw, ze - 0.21 * s), "chrome", bevel=0, part=wr)
    a.tube([(x - 0.2 * s, y + dy * 0.05, z + 0.5 * s), (x - 0.18 * s, y - dy * 0.12 * s, zs + L1 * 0.6),
            (x - 0.1 * s, y - dy * 0.12 * s, ze + 0.2 * s)], 0.025 * s, "cable", seg=6, part=sh, lod=1)
    return yw, ze - 0.27 * s


def stairs_platform(a, at, w=1.2, d=1.0, h=1.2, mat="galv", rail="yellow", face="-y"):
    """Küçük servis platformu: ızgara döşeme, ayaklar, korkuluk."""
    x, y, z = at
    a.box((w, d, 0.05), (x, y, z + h), mat, bevel=0.005)
    for sx in (-1, 1):
        for sy in (-1, 1):
            a.box((0.06, 0.06, h), (x + sx * (w / 2 - 0.04), y + sy * (d / 2 - 0.04), z + h / 2), "steel_dark",
                  bevel=0)
    a.railing([(x - w / 2, y + d / 2, z + h), (x - w / 2, y - d / 2, z + h), (x + w / 2, y - d / 2, z + h)],
              h=1.0, mat=rail)


def pipe_run(a, pts, r=0.06, mat="galv", flanges=True, seg=10):
    """Boru hattı + flanşlar ve askılar (lod=1)."""
    a.tube(pts, r, mat, seg=seg)
    if flanges:
        for p0, p1 in zip(pts, pts[1:]):
            mx, my, mz = ((p0[i] + p1[i]) / 2 for i in range(3))
            d = [p1[i] - p0[i] for i in range(3)]
            ax = "XYZ"[max(range(3), key=lambda i: abs(d[i]))]
            if math.dist(p0, p1) > 0.8:
                a.cyl(r * 1.6, 0.04, (mx, my, mz), "steel_dark", axis=ax, seg=seg, lod=1)


def floor_zone(a, at, w, d, color="yellow", fill=None, line=0.06):
    """Zemin işaret alanı: dört kenar çizgisi (+ isteğe bağlı dolgu)."""
    x, y = at
    if fill:
        a.box((w, d, 0.006), (x, y, 0.044), fill, bevel=0)
    for (sx, sy, px, py) in ((w, line, x, y - d / 2), (w, line, x, y + d / 2), (line, d, x - w / 2, y),
                             (line, d, x + w / 2, y)):
        a.box((sx, sy, 0.006), (px, py, 0.046), color, bevel=0)


def wall_lamp_cage(a, at):
    x, y, z = at
    a.cyl(0.06, 0.1, (x, y, z), "lamp", seg=10, axis="Y")


def jib_crane(a, at, h=3.6, reach=2.4, rot=0.0, color="yellow"):
    """Döner kollu (jib) vinç: kolon, kol, araba, palanga."""
    x, y, z = at
    a.cyl(0.12, h, (x, y, z + h / 2), color, seg=14)
    a.cyl(0.3, 0.06, (x, y, z + 0.03), "steel_dark", seg=14)
    ex, ey = R(rot, reach / 2, 0)
    a.ibeam(reach, (x + ex, y + ey, z + h - 0.1), color, axis="X" if abs(math.cos(rot)) > 0.5 else "Y", h=0.22,
            w=0.12)
    tx, ty = R(rot, reach * 0.7, 0)
    a.box((0.2, 0.18, 0.18), (x + tx, y + ty, z + h - 0.3), "steel_dark", bevel=0.01)
    a.cyl(0.008, 1.1, (x + tx, y + ty, z + h - 0.95), "cable", seg=4)
    a.box((0.08, 0.05, 0.1), (x + tx, y + ty, z + h - 1.55), "red", bevel=0.005)
    a.tube([(x + tx, y + ty, z + h - 1.6), (x + tx + 0.04, y + ty, z + h - 1.7), (x + tx, y + ty, z + h - 1.75)],
           0.012, "steel_dark", seg=5, fillet=0.0, lod=1)


# ---------------------------------------------------------------- hafif (düşük üçgen) bileşenler

def motor_lite(a, at, axis="X", r=0.14, l=0.38, color="blue", part=None, lod=0):
    """Düşük üçgenli elektrik motoru: gövde, fan kapağı, mil, klemens kutusu, ayak."""
    x, y, z = at
    X = axis == "X"
    a.cyl(r, l, at, color, axis=axis, seg=12, part=part, lod=lod)
    a.cyl(r * 1.06, l * 0.5, at, color, axis=axis, seg=12, part=part, lod=1)
    e = (x - l / 2 - 0.04, y, z) if X else (x, y - l / 2 - 0.04, z)
    a.cyl(r * 0.92, 0.08, e, "steel_dark", axis=axis, seg=12, part=part, lod=lod)
    t = (x + l / 2 + 0.05, y, z) if X else (x, y + l / 2 + 0.05, z)
    a.cyl(0.028, 0.1, t, "chrome", axis=axis, seg=6, part=part, lod=1)
    a.box((0.12, 0.11, 0.08), (x, y, z + r + 0.03), color, bevel=0, part=part, lod=lod)
    a.box((l * 0.8, r * 1.5, 0.04) if X else (r * 1.5, l * 0.8, 0.04), (x, y, z - r - 0.01), "steel_dark", bevel=0,
          part=part, lod=lod)


def belt_lite(a, at, length, w=0.6, h=0.85, axis="X", prefix="belt", frame="steel", legs="steel_dark",
              motor="blue", motor_side=-1):
    """Bantlı konveyör (düşük üçgen): kenar profilleri, ayaklar, tamburlar, motor; bant ayrı düğüm (UV kayar)."""
    x, y, z = at
    X = axis == "X"

    def P(u, v, zz):
        return (x + u, y + v, z + zz) if X else (x + v, y + u, z + zz)

    def S(u, v, zz):
        return (u, v, zz) if X else (v, u, zz)

    for side in (-1, 1):
        a.box(S(length, 0.05, 0.14), P(0, side * (w / 2 + 0.03), h - 0.05), frame, bevel=0.006)
    n = max(2, int(length / 1.4) + 1)
    for k in range(n):
        u = -length / 2 + 0.15 + k * (length - 0.3) / (n - 1)
        for side in (-1, 1):
            a.box(S(0.06, 0.06, h - 0.1), P(u, side * (w / 2 - 0.02), (h - 0.1) / 2), legs, bevel=0)
            a.box(S(0.12, 0.1, 0.02), P(u, side * (w / 2 - 0.02), 0.01), legs, bevel=0, lod=1)
        a.box(S(0.04, w, 0.04), P(u, 0, 0.2), legs, bevel=0, lod=1)
    for end in (-1, 1):
        a.cyl(0.065, w, P(end * (length / 2 - 0.065), 0, h - 0.07), "steel_dark", axis="Y" if X else "X", seg=10)
    p = a.part(prefix, P(0, 0, h - 0.005))
    a.box(S(length - 0.04, w, 0.025), P(0, 0, h - 0.005), "rubber", bevel=0, part=p)
    a.box(S(length - 0.2, w - 0.04, 0.03), P(0, 0, h - 0.1), "steel_dark", bevel=0, lod=1)
    if motor:
        motor_lite(a, P(length / 2 - 0.3, motor_side * (w / 2 + 0.22), h - 0.22), axis="Y" if X else "X", r=0.09,
                   l=0.26, color=motor)


def roller_lite(a, at, length, w=0.7, h=0.7, axis="X", pitch=0.15, frame="galv"):
    x, y, z = at
    X = axis == "X"

    def P(u, v, zz):
        return (x + u, y + v, z + zz) if X else (x + v, y + u, z + zz)

    def S(u, v, zz):
        return (u, v, zz) if X else (v, u, zz)

    for side in (-1, 1):
        a.box(S(length, 0.04, 0.12), P(0, side * (w / 2 + 0.02), h - 0.04), frame, bevel=0.005)
    n = int(length / pitch)
    for k in range(n):
        u = -length / 2 + pitch * (k + 0.5)
        a.cyl(0.03, w, P(u, 0, h - 0.03), "chrome", axis="Y" if X else "X", seg=6, lod=0 if k % 2 == 0 else 1)
    m = max(2, int(length / 1.5) + 1)
    for k in range(m):
        u = -length / 2 + 0.1 + k * (length - 0.2) / (m - 1)
        for side in (-1, 1):
            a.box(S(0.05, 0.05, h - 0.06), P(u, side * w / 2, (h - 0.06) / 2), "steel_dark", bevel=0)


def rack_lite(a, at, w=2.4, d=1.0, h=3.0, levels=3, color="orange", beams="blue", rot=0.0, decks="galv"):
    """Palet rafı (düşük üçgen): dikmeler, kirişler, katlar, çapraz bağlar."""
    x, y, z = at
    c, s = math.cos(rot), math.sin(rot)

    def P(dx, dy, dz):
        return (x + dx * c - dy * s, y + dx * s + dy * c, z + dz)

    nb = max(1, round(w / 2.4))
    for i in range(nb + 1):
        dx = -w / 2 + i * w / nb
        for dy in (-d / 2, d / 2):
            a.box((0.08, 0.06, h), P(dx, dy, h / 2), beams, bevel=0, rot=(0, 0, rot))
        for k in range(int(h / 0.9)):
            a.box((0.025, d, 0.025), P(dx, 0, 0.35 + k * 0.9), beams, bevel=0, rot=(0.7 if k % 2 else -0.7, 0, rot),
                  lod=1)
    for i in range(levels):
        zz = 0.12 + i * (h - 0.2) / levels
        for dy in (-d / 2, d / 2):
            a.box((w, 0.05, 0.11), P(0, dy, zz), color, bevel=0, rot=(0, 0, rot))
        if i:
            a.box((w - 0.05, d - 0.02, 0.02), P(0, 0, zz + 0.05), decks, bevel=0, rot=(0, 0, rot), lod=1)


def pallet_lite(a, at, rot=0.0, color="wood", lod_top=0):
    """Euro palet (düşük üçgen): 3 kızak, 7 üst tahta, 3 alt tahta."""
    x, y, z = at
    for dy in (-0.44, 0.0, 0.44):
        ox, oy = R(rot, 0, dy)
        a.box((1.2, 0.1, 0.1), (x + ox, y + oy, z + 0.06), "wood_dark", bevel=0, rot=(0, 0, rot))
    for k in range(7):
        ox, oy = R(rot, -0.52 + k * 0.173, 0)
        a.box((0.13, 1.0, 0.022), (x + ox, y + oy, z + 0.121), color, bevel=0, rot=(0, 0, rot),
              lod=lod_top if k % 2 else 0)
    for dx in (-0.5, 0.0, 0.5):
        ox, oy = R(rot, dx, 0)
        a.box((0.14, 1.0, 0.02), (x + ox, y + oy, z + 0.01), color, bevel=0, rot=(0, 0, rot), lod=1)
