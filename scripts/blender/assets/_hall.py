"""Sanayi parseli ortak yapısı: 16x16 m parsel, kesit görünümlü hol (arka ve sol duvar),
avlu, yükleme alanı, depo, kumanda odası, aydınlatma, kablo kanalı, ikaz şeritleri.

Parsel yerel koordinatı (Blender): merkez (0,0), arka = +y, sol = -x, ön (kamera) = -y.
Hol: x [-5.2, 7.6], y [-3.2, 5.2]. Dış şeritler: arka y [5.6, 8], sol x [-8, -5.6].
Ön avlu y [-8, -3.2]: yükleme rampası, kamyon yanaşma.

İşaretler (mk.*): motorun işçileri, ürünleri, araçları yerleştirdiği noktalar.
"""
import math

import kit

X0, X1, Y0, Y1 = -5.2, 7.6, -3.2, 5.2


def hall(a: kit.Asset, *, wall="panel", band="blue", floor="floor_grey", H=5.0, roof="flat", plinth="concrete_dark",
         wall_ribs=True, office=True, columns="steel_dark", light_cold=False, accent="yellow",
         style=None, frame="steel", windows=True, door_x=None, door=True):
    """Ortak hol. Ek seçenekler (varsayılanlar eski davranışı korur):
    style: None (sandviç panel / tuğla), "corrugated" (trapez sac), "precast" (beton prekast panel),
           "sanitary" (beyaz hijyenik panel + paslanmaz süpürgelik), "cladding" (yatay kaset panel).
    frame: "steel" (I profil), "concrete" (betonarme kolon-kiriş), "truss" (kafes kiriş).
    roof: "flat", "sawtooth", "gable", "arched", "shed", "monitor", "parapet", "bowstring".
    windows: True, False veya "tall" (yüksek cam giydirme).
    """
    # Parsel zemini ve bordür.
    a.box((16, 16, 0.2), (0, 0, -0.1), "concrete", bevel=0.02)
    for (sx, sy, x, y) in ((16, 0.25, 0, -8), (16, 0.25, 0, 8), (0.25, 16, -8, 0), (0.25, 16, 8, 0)):
        a.box((sx, sy, 0.16), (x, y, 0.04), "concrete_dark", bevel=0.02)
    # Hol döşemesi (sektör rengi) ve dilatasyon derzleri.
    a.box((X1 - X0, Y1 - Y0, 0.04), ((X0 + X1) / 2, (Y0 + Y1) / 2, 0.02), floor, bevel=0.01)
    for k in range(1, 4):
        x = X0 + k * (X1 - X0) / 4
        a.box((0.02, Y1 - Y0, 0.006), (x, (Y0 + Y1) / 2, 0.043), "concrete_dark", bevel=0, lod=1)
    # Arka ve sol duvar.
    if style is None:
        a.wall(X1 - X0 + 0.44, ((X0 + X1) / 2, Y1 + 0.11, 0), H, axis="X", mat=wall, ribs=wall_ribs, plinth=plinth)
        a.wall(Y1 - Y0, (X0 - 0.11, (Y0 + Y1) / 2, 0), H, axis="Y", mat=wall, ribs=wall_ribs, plinth=plinth)
    else:
        styled_wall(a, X1 - X0 + 0.44, ((X0 + X1) / 2, Y1 + 0.11), H, "X", wall, plinth, style)
        styled_wall(a, Y1 - Y0, (X0 - 0.11, (Y0 + Y1) / 2), H, "Y", wall, plinth, style)
    # Renk bandı ve pencere şeridi.
    a.box((X1 - X0 + 0.44, 0.26, 0.35), ((X0 + X1) / 2, Y1 + 0.11, H - 0.5), band, bevel=0.01)
    a.box((0.26, Y1 - Y0, 0.35), (X0 - 0.11, (Y0 + Y1) / 2, H - 0.5), band, bevel=0.01)
    if windows is True:
        a.window_band(X1 - X0 - 2.0, ((X0 + X1) / 2 + 0.6, Y1 - 0.02, H - 1.5), h=0.9, axis="X")
        a.window_band(Y1 - Y0 - 2.4, (X0 + 0.0, (Y0 + Y1) / 2 - 0.3, H - 1.5), h=0.9, axis="Y")
    elif windows == "tall":
        a.window_band(X1 - X0 - 3.2, ((X0 + X1) / 2 + 1.2, Y1 - 0.02, H - 1.75), h=1.6, axis="X")
        a.window_band(Y1 - Y0 - 2.0, (X0 + 0.0, (Y0 + Y1) / 2 - 0.4, H - 1.75), h=1.6, axis="Y")
    # Kolonlar (duvar boyunca) ve ön kiriş çerçevesi.
    if frame == "steel":
        for x in (X0, X0 + 3.2, X0 + 6.4, X0 + 9.6, X1):
            a.column(H + 0.2, (x, Y1 - 0.12), columns)
        for y in (Y0, Y0 + 2.8, Y0 + 5.6):
            a.column(H + 0.2, (X0 + 0.12, y), columns)
        a.ibeam(X1 - X0, ((X0 + X1) / 2, Y1 - 0.12, H + 0.15), columns, axis="X", h=0.36, w=0.2)
        a.ibeam(Y1 - Y0, (X0 + 0.12, (Y0 + Y1) / 2, H + 0.15), columns, axis="Y", h=0.36, w=0.2)
    else:
        styled_frame(a, H, columns, frame)
    # Çatı profili yalnız arka duvarda (kesit görünüm: sahneyi kapatmaz).
    if roof == "sawtooth":
        for k in range(4):
            x = X0 + 1.6 + k * 3.2
            a.prism([(-1.6, 0), (1.6, 0), (1.6, 1.4), (1.1, 1.4)], 0.18, (x, Y1 + 0.11, H), wall)
            a.box((0.05, 0.22, 1.35), (x + 1.55, Y1 + 0.11, H + 0.7), "glass", bevel=0)
    elif roof == "gable":
        a.prism([(-(X1 - X0) / 2 - 0.2, 0), ((X1 - X0) / 2 + 0.2, 0), (0, 1.6)], 0.24,
                ((X0 + X1) / 2, Y1 + 0.11, H), wall)
    elif roof == "arched":
        pts = [(math.cos(t) * (X1 - X0) / 2, math.sin(t) * 1.4) for t in [i * math.pi / 10 for i in range(11)]]
        a.prism(pts, 0.24, ((X0 + X1) / 2, Y1 + 0.11, H), wall)
    elif roof in ("shed", "monitor", "parapet", "bowstring"):
        styled_roof(a, H, wall, roof, columns)
    # Aydınlatma: duvar konsollu armatürler (sahneyi kapatan tavan yok).
    for k in range(4):
        x = X0 + 1.8 + k * 3.1
        a.box((0.08, 0.7, 0.08), (x, Y1 - 0.35, H - 0.75), "steel_dark", bevel=0.005)
        a.light_fixture((x, Y1 - 0.75, H - 0.85), l=1.2, cold=light_cold, hang=0.0)
    for k in range(2):
        y = Y0 + 2.0 + k * 3.4
        a.box((0.7, 0.08, 0.08), (X0 + 0.35, y, H - 0.75), "steel_dark", bevel=0.005)
        a.light_fixture((X0 + 0.75, y, H - 0.85), l=1.2, cold=light_cold, hang=0.0)
    # Kablo kanalı ve elektrik panoları (sol duvar).
    a.cable_tray([(X0 + 0.25, Y0 + 0.3, H - 0.9), (X0 + 0.25, Y1 - 0.3, H - 0.9), (X1 - 0.4, Y1 - 0.25, H - 0.9)])
    a.cabinet(1.0, 1.9, 0.45, (X0 + 0.4, Y0 + 1.1, 0.04), color="grey_light", face="+x" if False else "-y",
              lights=("led_green", "led_amber"))
    a.cabinet(0.7, 1.6, 0.4, (X0 + 0.4, Y0 + 2.2, 0.04), color="grey_light", lights=("led_green",))
    a.tube([(X0 + 0.4, Y0 + 1.1, 1.95), (X0 + 0.4, Y0 + 1.1, H - 0.9)], 0.05, "cable", seg=6)
    # Yangın dolabı, ilk yardım, güvenlik levhaları.
    a.box((0.6, 0.22, 0.8), (X0 + 4.6, Y1 - 0.12, 1.3), "red", bevel=0.01)
    a.sign((X0 + 5.4, Y1 - 0.02, 1.6), w=0.4, h=0.4, color="yellow", icon="warn", face="-y")
    a.sign((X0 + 6.0, Y1 - 0.02, 1.6), w=0.4, h=0.4, color="blue", border="white", icon="helmet", face="-y")
    a.sign((X0 + 1.8, Y1 - 0.02, 2.6), w=0.5, h=0.25, color="green", border="white", icon="exit", face="-y")
    # Yürüme yolu ve çalışma alanı çizgileri.
    a.floor_line(X1 - X0 - 0.6, ((X0 + X1) / 2, Y0 + 0.5), axis="X", color=accent)
    a.floor_line(Y1 - Y0 - 1.0, (X0 + 1.4, (Y0 + Y1) / 2), axis="Y", color=accent)
    a.floor_line(Y1 - Y0 - 1.0, (4.0, (Y0 + Y1) / 2 + 0.3), axis="Y", color=accent)
    # Kumanda odası (sol arka köşe): camlı kabin, masa, ekran.
    if office:
        ox, oy = X0 + 1.0, Y1 - 1.0
        a.box((1.8, 1.8, 0.1), (ox, oy, 0.09), "floor_white", bevel=0.01)
        for (sx, sy, x, y) in ((1.8, 0.06, ox, oy - 0.9), (0.06, 1.8, ox + 0.9, oy)):
            a.box((sx, sy, 0.9), (x, y, 0.55), "panel_dark", bevel=0.005)
            a.box((sx * 0.98 if sx > 1 else 0.04, sy * 0.98 if sy > 1 else 0.04, 1.3), (x, y, 1.65), "glass", bevel=0)
        a.box((1.9, 1.9, 0.08), (ox, oy, 2.34), "panel_dark", bevel=0.01)
        a.box((1.1, 0.5, 0.05), (ox - 0.2, oy + 0.3, 0.85), "grey_light", bevel=0.005)
        a.box((0.5, 0.04, 0.32), (ox - 0.2, oy + 0.45, 1.1), "screen", bevel=0.004)
        a.box((0.46, 0.02, 0.27), (ox - 0.2, oy + 0.43, 1.1), "led_blue", bevel=0)
    # Ön avlu: yükleme rampası, takoz, ikaz şeridi, bariyer direkleri.
    a.box((3.6, 2.2, 0.9), (4.6, Y0 - 1.1, 0.45), "concrete_dark", bevel=0.03)
    a.box((3.6, 0.12, 0.25), (4.6, Y0 - 2.26, 0.75), "rubber", bevel=0.02)
    a.hazard(3.6, (4.6, Y0 - 2.18, 0.905), axis="X", w=0.12)
    a.box((2.2, 0.06, 0.04), (4.6, Y0 - 2.1, 0.91), "steel_dark", bevel=0)
    for x in (2.6, 6.6):
        a.cyl(0.08, 1.0, (x, Y0 - 2.4, 0.5), "yellow", seg=12)
        a.cyl(0.085, 0.08, (x, Y0 - 2.4, 0.9), "black", seg=12, lod=1)
    dx = (X0 + X1) / 2 - 3.5 if door_x is None else door_x
    if door is True:
        a.roller_door((dx, Y1 + 0.24, 0), w=2.6, h=3.2, face="+y", open_=0.0)
    elif door:
        # Hafif sarmal kapı (dış yüz kameradan görünmez): kasa + tek levha + iç yüzde lamel çizgileri.
        a.box((2.9, 0.2, 0.4), (dx, Y1 - 0.12, 3.42), "steel_dark", bevel=0)
        a.box((2.6, 0.04, 3.2), (dx, Y1 - 0.08, 1.6), door, bevel=0)
        for k in range(1, 10):
            a.box((2.6, 0.012, 0.02), (dx, Y1 - 0.105, k * 0.32), "steel_dark", bevel=0, lod=1)
        for sx in (-1, 1):
            a.box((0.12, 0.1, 3.3), (dx + sx * 1.36, Y1 - 0.08, 1.65), "yellow", bevel=0)
    # Avlu park çizgileri.
    for k in range(4):
        a.floor_line(2.0, (-4.6 + k * 1.6, -6.4), axis="Y", w=0.08, color="white")
    # Ortak işaretler: rampa, servis, kamyon yanaşma.
    a.marker("dock", (4.6, -8.9, 0), 0)
    a.marker("ramp", (4.6, Y0 - 1.6, 0.9), 0)
    a.marker("office", (X0 + 1.0, Y1 - 1.2, 0.14), math.pi)


def outside_tanks(a, n=2, r=0.95, h=4.0, mat="steel", y=6.8):
    for k in range(n):
        x = -2.0 + k * 2.4
        a.tank((x, y, 0), r, h, mat=mat, legs=4, cone=0.6, top="dome")
        a.tube([(x, y - 0.9, 0.9), (x, Y1 + 0.5, 0.9), (x, Y1 - 0.2, 0.9)], 0.07, "galv", seg=8)


# ---------------------------------------------------------------- hol çeşitleri (sektör kimliği)

def plan_prism(a, pts, z0, z1, mat, lod=0, part=None):
    """Plan çokgenini (x, y) z0..z1 arasında düşey uzatır (trapez sac, kesit duvar)."""
    return a.prism([(x, -y) for x, y in pts], z1 - z0, (0, 0, (z0 + z1) / 2), mat, axis="Z", lod=lod, part=part)


def styled_wall(a, length, at, H, axis, mat, plinth, style, t=0.22):
    """Sektöre özgü duvar. Yalnız iç yüz (kamera tarafı) ayrıntılıdır."""
    x, y = at
    X = axis == "X"
    # İç yüz yönü: arka duvar (X) için -y, sol duvar (Y) için +x.
    def P(u, v, z=0.0):  # u: duvar boyunca, v: içe doğru (+), duvar ortasından
        return (x + u, y - v, z) if X else (x + v, y + u, z)

    def S(lu, lv, lz):
        return (lu, lv, lz) if X else (lv, lu, lz)

    cap = S(length + 0.04, t + 0.08, 0.08)
    if style == "corrugated":
        # Trapez profilli sac: tek parça plan prizması (dikey nervürler).
        a.box(S(length, t - 0.06, H), P(0, -0.03, H / 2), mat, bevel=0)
        pitch, rib = 0.32, 0.05
        n = int(length / pitch)
        pts = []
        for k in range(n):
            u0 = -length / 2 + k * length / n
            st = length / n
            for du, dv in ((0.0, 0.0), (st * 0.3, 0.0), (st * 0.42, rib), (st * 0.88, rib)):
                pts.append((u0 + du, dv))
        pts.append((length / 2, 0.0))
        face = t / 2 - 0.06
        poly = [(u, face + v) for u, v in pts] + [(length / 2, face - 0.02), (-length / 2, face - 0.02)]
        world = [P(u, v)[:2] for u, v in poly]
        plan_prism(a, world, 0.5, H, mat)
        a.box(S(length, t + 0.1, 0.5), P(0, 0, 0.25), plinth, bevel=0.01)
        a.box(cap, P(0, 0, H + 0.04), "steel_dark", bevel=0.008)
        # Bindirme şeritleri (yatay kuşak) ve köşe profili.
        for z in (H * 0.48,):
            a.box(S(length, 0.05, 0.08), P(0, t / 2 + 0.01, z), "steel_dark", bevel=0, lod=1)
        return
    if style == "precast":
        a.box(S(length, t, H), P(0, 0, H / 2), mat, bevel=0)
        n = max(2, round(length / 2.4))
        for k in range(n):
            u = -length / 2 + (k + 0.5) * length / n
            for j, (z0, z1) in enumerate(((0.0, 2.4), (2.4, H))):
                c = ("concrete", "cement")[(k + j) % 2] if mat == "concrete" else mat
                a.box(S(length / n - 0.035, 0.06, z1 - z0 - 0.035), P(u, t / 2 + 0.02, (z0 + z1) / 2), c, bevel=0.015)
        a.box(S(length, t + 0.12, 0.3), P(0, 0, 0.15), plinth, bevel=0.01)
        a.box(cap, P(0, 0, H + 0.04), "concrete_dark", bevel=0.008)
        return
    if style == "sanitary":
        a.box(S(length, t, H), P(0, 0, H / 2), mat, bevel=0)
        n = max(2, round(length / 2.0))
        for k in range(n):
            u = -length / 2 + (k + 0.5) * length / n
            a.box(S(length / n - 0.02, 0.05, H - 0.4), P(u, t / 2 + 0.015, 0.35 + (H - 0.4) / 2), mat, bevel=0.012)
        # Paslanmaz süpürgelik (hijyen kavisi) ve çarpma korkuluğu.
        a.box(S(length, t + 0.12, 0.32), P(0, 0.03, 0.16), "stainless", bevel=0.03)
        a.box(S(length, 0.08, 0.12), P(0, t / 2 + 0.1, 0.9), plinth, bevel=0.03)
        a.box(cap, P(0, 0, H + 0.04), "steel_dark", bevel=0.008)
        return
    if style == "cladding":
        a.box(S(length, t, H), P(0, 0, H / 2), mat, bevel=0)
        rows = [(0.0, 1.2, plinth)] + [(1.2 + i * 0.95, 1.2 + (i + 1) * 0.95, mat) for i in range(int((H - 1.2) / 0.95))]
        if rows[-1][1] < H:
            rows.append((rows[-1][1], H, mat))
        for z0, z1, c in rows:
            a.box(S(length, 0.05, z1 - z0 - 0.03), P(0, t / 2 + 0.015, (z0 + z1) / 2), c, bevel=0.012)
        a.box(cap, P(0, 0, H + 0.04), "steel_dark", bevel=0.008)
        return
    if style == "split":
        # Alt 2,4 m boyalı blok duvar (derzli), üstte yatay nervürlü profil sac.
        zb = 2.4
        a.box(S(length, t, H), P(0, 0, H / 2), mat, bevel=0)
        a.box(S(length, 0.06, zb), P(0, t / 2 + 0.02, zb / 2), plinth, bevel=0.01)
        for k in range(1, 12):
            a.box(S(length, 0.012, 0.012), P(0, t / 2 + 0.05, k * zb / 12), "concrete_dark", bevel=0, lod=1)
        n = int((H - zb) / 0.22)
        for k in range(n):
            a.box(S(length, 0.035, 0.07), P(0, t / 2 + 0.012, zb + 0.12 + k * (H - zb - 0.1) / n), mat, bevel=0,
                  lod=1)
        a.box(S(length, 0.09, 0.1), P(0, t / 2 + 0.04, zb + 0.02), "steel_dark", bevel=0)
        a.box(cap, P(0, 0, H + 0.04), "steel_dark", bevel=0.008)
        return
    raise ValueError(style)


def styled_frame(a, H, mat, frame):
    if frame == "concrete":
        for x in (X0, X0 + 3.2, X0 + 6.4, X0 + 9.6, X1):
            a.box((0.42, 0.42, H + 0.2), (x, Y1 - 0.12, (H + 0.2) / 2), mat, bevel=0.02)
            a.box((0.56, 0.42, 0.3), (x, Y1 - 0.12, H - 0.9), mat, bevel=0.02)  # konsol (kren yolu)
        for y in (Y0, Y0 + 2.8, Y0 + 5.6):
            a.box((0.42, 0.42, H + 0.2), (X0 + 0.12, y, (H + 0.2) / 2), mat, bevel=0.02)
        a.box((X1 - X0 + 0.4, 0.42, 0.55), ((X0 + X1) / 2, Y1 - 0.12, H + 0.1), mat, bevel=0.02)
        a.box((0.42, Y1 - Y0, 0.55), (X0 + 0.12, (Y0 + Y1) / 2, H + 0.1), mat, bevel=0.02)
        return
    if frame == "truss":
        for x in (X0, X0 + 3.2, X0 + 6.4, X0 + 9.6, X1):
            a.column(H + 0.2, (x, Y1 - 0.12), mat)
        for y in (Y0, Y0 + 2.8, Y0 + 5.6):
            a.column(H + 0.2, (X0 + 0.12, y), mat)
        for (L, c, ax) in ((X1 - X0, ((X0 + X1) / 2, Y1 - 0.12), "X"), (Y1 - Y0, (X0 + 0.12, (Y0 + Y1) / 2), "Y")):
            for z in (H - 0.35, H + 0.25):
                size = (L, 0.14, 0.1) if ax == "X" else (0.14, L, 0.1)
                a.box(size, (c[0], c[1], z), mat, bevel=0.006)
            n = int(L / 0.8)
            for k in range(n):
                u = -L / 2 + (k + 0.5) * L / n
                ang = 0.62 if k % 2 else -0.62
                pos = (c[0] + u, c[1], H - 0.05) if ax == "X" else (c[0], c[1] + u, H - 0.05)
                rot = (0, ang, 0) if ax == "X" else (ang, 0, 0)
                a.box((0.05, 0.08, 0.72), pos, mat, bevel=0, rot=rot, lod=1)
        return
    raise ValueError(frame)


def styled_roof(a, H, wall, roof, trim):
    L = X1 - X0 + 0.4
    cx, yb = (X0 + X1) / 2, Y1 + 0.11
    if roof == "shed":
        # Tek eğimli çatı: alçak sol, yüksek sağ; yüksek uçta gün ışığı bandı.
        a.prism([(-L / 2, 0), (L / 2, 0), (L / 2, 1.9), (-L / 2, 0.45)], 0.24, (cx, yb, H), wall)
        ang = math.atan2(1.45, L)
        a.box((math.hypot(L, 1.45) + 0.1, 0.34, 0.1), (cx, yb, H + 1.2 + 0.06), trim, bevel=0.01, rot=(0, -ang, 0))
        for k in range(3):
            x = cx + 1.6 + k * 1.7
            z = H + 0.45 + (x - cx + L / 2) / L * 1.45 - 0.62
            a.box((1.3, 0.26, 0.55), (x, yb, z), "glass", bevel=0)
            a.box((1.42, 0.28, 0.06), (x, yb, z - 0.3), trim, bevel=0.004, lod=1)
    elif roof == "monitor":
        # Fener (monitor) çatı: alçak eğimli omuzlar + yükseltilmiş camlı fener.
        w = 2.4
        a.prism([(-L / 2, 0), (L / 2, 0), (L / 2, 0.5), (w, 1.1), (-w, 1.1), (-L / 2, 0.5)], 0.24, (cx, yb, H), wall)
        a.prism([(-w, 1.1), (w, 1.1), (w, 1.95), (w - 0.2, 1.95), (0, 2.4), (-w + 0.2, 1.95), (-w, 1.95)], 0.24,
                (cx, yb, H), wall)
        a.box((2 * w - 0.4, 0.26, 0.6), (cx, yb, H + 1.5), "glass_dark", bevel=0)
        for k in range(7):
            a.box((0.05, 0.28, 0.62), (cx - w + 0.2 + k * (2 * w - 0.4) / 6, yb, H + 1.5), trim, bevel=0, lod=1)
        a.box((2 * w + 0.2, 0.32, 0.08), (cx, yb, H + 1.12), trim, bevel=0.005)
    elif roof == "parapet":
        # Düz çatı + yüksek parapet, kapak profili, yağmur iniş boruları.
        a.box((L, 0.26, 0.9), (cx, yb, H + 0.45), wall, bevel=0.01)
        a.box((0.26, Y1 - Y0 + 0.3, 0.9), (X0 - 0.11, (Y0 + Y1) / 2 + 0.15, H + 0.45), wall, bevel=0.01)
        a.box((L + 0.06, 0.34, 0.06), (cx, yb, H + 0.93), "stainless", bevel=0.005)
        a.box((0.34, Y1 - Y0 + 0.36, 0.06), (X0 - 0.11, (Y0 + Y1) / 2 + 0.15, H + 0.93), "stainless", bevel=0.005)
    elif roof == "bowstring":
        # Eğrisel testere dişi (üç açıklık): kavisli sırt + düşey cam.
        n = 3
        bw = L / n
        for k in range(n):
            x0 = cx - L / 2 + k * bw
            pts = [(0, 0), (bw, 0), (bw, 1.55)]
            for i in range(1, 7):
                t = i / 7
                pts.append((bw - t * bw, 1.55 * math.cos(t * math.pi / 2) ** 0.8 + 0.05 * (1 - t)))
            a.prism(pts, 0.24, (x0, yb, H), wall)
            a.box((0.06, 0.27, 1.4), (x0 + bw - 0.05, yb, H + 0.8), "glass", bevel=0)
            a.box((0.12, 0.3, 0.08), (x0 + bw - 0.1, yb, H + 1.58), trim, bevel=0.004)
