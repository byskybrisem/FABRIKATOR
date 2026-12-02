"""FABRIKATOR Blender modelleme kiti.

Deterministik, tekrar kullanılabilir endüstriyel parça kitaplığı. Her varlık bu
kitle Python'da tanımlanır; build.py tanımları GLB'ye dönüştürür.

Koordinatlar (Blender, Z yukarı): oyun kamerası +x / -y tarafından bakar.
glTF'e (Y yukarı) aktarımda Blender +y oyunda -z olur. Bu yüzden arka duvarlar
Blender'da +y ve -x tarafındadır; ön (kamera) tarafı -y ve +x.

Malzeme modeli: her parça adlandırılmış bir palet rengiyle boyanır. Son aşamada
renk ve pişirilmiş ortam kapanması (AO) köşe rengine yazılır, malzeme yalnızca
sınıf adını taşır (metal, paint, matte, plastic, wood, glass, light). Çalışma
zamanında bütün varlıklar aynı birkaç materyali paylaşır (az çizim çağrısı).
"""
from __future__ import annotations

import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

# ---------------------------------------------------------------- palet

CLASSES = {
    # sınıf: (metalness, roughness)
    "metal": (0.85, 0.34),
    "paint": (0.25, 0.48),
    "matte": (0.0, 0.88),
    "plastic": (0.0, 0.42),
    "wood": (0.0, 0.72),
    "glass": (0.1, 0.08),
    "light": (0.0, 0.5),
}

PALETTE = {
    # çelik ve metaller
    "steel": ("metal", "#a7aeb1"),
    "steel_dark": ("metal", "#5a6266"),
    "alu": ("metal", "#c8cdd0"),
    "chrome": ("metal", "#dfe3e6"),
    "copper": ("metal", "#b8734a"),
    "galv": ("metal", "#9aa29f"),
    "iron": ("metal", "#3f4447"),
    # boyalı metal
    "orange": ("paint", "#d9822b"),
    "yellow": ("paint", "#e3b02f"),
    "blue": ("paint", "#2f6aa3"),
    "navy": ("paint", "#26415e"),
    "green": ("paint", "#3f6f5d"),
    "teal": ("paint", "#2f7f80"),
    "red": ("paint", "#b53a2e"),
    "grey": ("paint", "#6d7579"),
    "grey_light": ("paint", "#b6bcbe"),
    "white": ("paint", "#e6e8e6"),
    "cream": ("paint", "#ddd5c2"),
    "black": ("paint", "#26292b"),
    "panel": ("paint", "#c9cdc9"),
    "panel_blue": ("paint", "#5c7d96"),
    "panel_green": ("paint", "#6f8f78"),
    "panel_dark": ("paint", "#3c4448"),
    "rust": ("paint", "#8d5638"),
    # mat yüzeyler
    "concrete": ("matte", "#9a9a94"),
    "concrete_dark": ("matte", "#76776f"),
    "asphalt": ("matte", "#3b3e40"),
    "gravel": ("matte", "#8b857a"),
    "grass": ("matte", "#5d7a46"),
    "brick": ("matte", "#8f5a43"),
    "brick_light": ("matte", "#b07a5c"),
    "rubber": ("matte", "#26292c"),
    "cable": ("matte", "#1e2124"),
    "cardboard": ("matte", "#b48a5a"),
    "fabric": ("matte", "#e8e2d4"),
    "fabric_blue": ("matte", "#4f6f9c"),
    "fabric_red": ("matte", "#a6463c"),
    "cotton": ("matte", "#f2eee6"),
    "sack": ("matte", "#d8c9a3"),
    "flour": ("matte", "#f3efe6"),
    "cement": ("matte", "#a8a8a3"),
    "block": ("matte", "#b2afa6"),
    "skin": ("matte", "#c98e6b"),
    "denim": ("matte", "#34506e"),
    "workwear": ("matte", "#ffffff"),
    "hivis": ("matte", "#d7f03a"),
    "reflect": ("matte", "#e8eceb"),
    "leather": ("matte", "#4a3426"),
    "floor_epoxy": ("matte", "#6f857a"),
    "floor_grey": ("matte", "#8e9496"),
    "floor_white": ("matte", "#c9cfd1"),
    "soil": ("matte", "#6c5a44"),
    # plastik
    "plastic_black": ("plastic", "#2a2d30"),
    "plastic_white": ("plastic", "#e8eaea"),
    "plastic_blue": ("plastic", "#2c6fb0"),
    "plastic_red": ("plastic", "#c0392b"),
    "plastic_green": ("plastic", "#2f8f5b"),
    "plastic_yellow": ("plastic", "#f0c419"),
    "plastic_grey": ("plastic", "#8c9497"),
    "pcb": ("plastic", "#1f6b45"),
    "screen": ("plastic", "#1b2a33"),
    # ahşap
    "wood": ("wood", "#c18c55"),
    "wood_dark": ("wood", "#8a5c36"),
    "wood_light": ("wood", "#d6b07c"),
    "plywood": ("wood", "#cfa66e"),
    # cam ve ışık
    "glass": ("glass", "#9fc7d6"),
    "glass_dark": ("glass", "#4f6b76"),
    "lamp": ("light", "#fff1d0"),
    "lamp_cold": ("light", "#e8f4ff"),
    "led_green": ("light", "#38d66b"),
    "led_red": ("light", "#ff3b30"),
    "led_amber": ("light", "#ffab2e"),
    "led_blue": ("light", "#3aa0ff"),
    "glow": ("light", "#ff7a2a"),
    "off": ("paint", "#3a3f40"),
    # sektör ve dünya ekleri
    "stainless": ("metal", "#c3c9cb"),
    "steel_corr": ("paint", "#4b5359"),
    "esd_blue": ("paint", "#2b7cc4"),
    "olive": ("paint", "#6b7048"),
    "plastic_orange": ("plastic", "#e8692a"),
    "glass_frost": ("glass", "#cfe3ea"),
    "plaster": ("matte", "#d8ccb6"),
    "brick_dark": ("matte", "#6f4232"),
    "floor_dark": ("matte", "#5f6362"),
    "floor_esd": ("matte", "#8aa0ae"),
    "floor_green": ("matte", "#4f8a62"),
    "floor_warm": ("matte", "#9c8f7c"),
    "dust": ("matte", "#bdb6a6"),
    "sand": ("matte", "#c9ad7c"),
    "wheat": ("matte", "#d3a752"),
    "leaf": ("matte", "#5a8240"),
    "leaf_dark": ("matte", "#3f6631"),
    "bark": ("matte", "#5a4332"),
}


def srgb_to_linear(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_linear(h: str):
    h = h.lstrip("#")
    return tuple(srgb_to_linear(int(h[i : i + 2], 16) / 255) for i in (0, 2, 4))


# ---------------------------------------------------------------- sahne

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.curves, bpy.data.objects):
        for item in list(coll):
            coll.remove(item)


_class_materials: dict[str, bpy.types.Material] = {}


def class_material(cls: str) -> bpy.types.Material:
    m = bpy.data.materials.get(cls)
    if m:
        return m
    m = bpy.data.materials.new(cls)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    metal, rough = CLASSES[cls]
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    attr = nt.nodes.new("ShaderNodeAttribute")
    attr.attribute_name = "Col"
    nt.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    if cls == "light":
        nt.links.new(attr.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 2.0
    if cls == "glass":
        bsdf.inputs["Alpha"].default_value = 0.45
    return m


def palette_material(name: str) -> bpy.types.Material:
    """Geçici, adlandırılmış palet malzemesi (finish() sınıf malzemesine çevirir)."""
    key = "pal:" + name
    m = bpy.data.materials.get(key)
    if m:
        return m
    if name not in PALETTE:
        raise KeyError(f"Palet rengi yok: {name}")
    m = bpy.data.materials.new(key)
    m["palette"] = name
    return m


# ---------------------------------------------------------------- geometri yardımcıları

def _mesh_object(name: str, bm: bmesh.types.BMesh, mat: str) -> bpy.types.Object:
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(palette_material(mat))
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def _rot(rot) -> Matrix:
    if rot is None:
        return Matrix.Identity(4)
    from mathutils import Euler

    return Euler(rot, "XYZ").to_matrix().to_4x4()


AXIS_ROT = {
    "Z": (0, 0, 0),
    "X": (0, math.pi / 2, 0),
    "Y": (math.pi / 2, 0, 0),
}


class Asset:
    """Bir varlığın parçaları. `part` adlı parçalar ayrı düğümdür (animasyon)."""

    def __init__(self, name: str, ground: bool = True):
        self.name = name
        self.ground = ground
        self.objects: list[bpy.types.Object] = []
        self.parts: dict[str, dict] = {}
        self.markers: list[tuple[str, tuple, float]] = []
        self.rng = random.Random(name)

    def marker(self, name: str, at, rot_z: float = 0.0):
        """Oyun motorunun okuduğu boş düğüm (işçi yeri, bant ucu, rampa...)."""
        self.markers.append((name, tuple(at), rot_z))

    # -- parça kaydı
    def part(self, name: str, pivot=(0, 0, 0), parent: str | None = None, lod: bool = False):
        """Animasyonlu alt düğüm: pivot noktası etrafında döner/kayar."""
        self.parts[name] = {"pivot": Vector(pivot), "parent": parent, "lod": lod}
        return name

    def _add(self, obj, part, bevel, seg=1, lod=0):
        obj["part"] = part or ""
        obj["lod"] = lod
        if bevel and bevel > 0:
            mod = obj.modifiers.new("bevel", "BEVEL")
            mod.width = bevel
            mod.segments = seg
            mod.limit_method = "ANGLE"
            mod.angle_limit = math.radians(40)
            mod.harden_normals = False
        self.objects.append(obj)
        return obj

    # -- temel biçimler
    def box(self, size, at, mat, bevel=0.012, rot=None, part=None, seg=1, lod=0):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
        bmesh.ops.transform(bm, matrix=Matrix.Translation(Vector(at)) @ _rot(rot), verts=bm.verts)
        b = min(bevel, min(size) * 0.3) if bevel else 0
        return self._add(_mesh_object(self.name + ".box", bm, mat), part, b, seg, lod)

    def cyl(self, r, h, at, mat, axis="Z", seg=16, r2=None, bevel=0.0, part=None, rot=None, lod=0, caps=True):
        bm = bmesh.new()
        bmesh.ops.create_cone(
            bm, cap_ends=caps, cap_tris=False, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h
        )
        m = Matrix.Translation(Vector(at)) @ _rot(rot) @ _rot(AXIS_ROT[axis])
        bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
        b = min(bevel, r * 0.3, h * 0.3) if bevel else 0
        return self._add(_mesh_object(self.name + ".cyl", bm, mat), part, b, 1, lod)

    def sphere(self, r, at, mat, seg=12, rings=8, scale=(1, 1, 1), part=None, lod=0, rot=None):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
        bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts)
        bmesh.ops.transform(bm, matrix=Matrix.Translation(Vector(at)) @ _rot(rot), verts=bm.verts)
        return self._add(_mesh_object(self.name + ".sph", bm, mat), part, 0, 1, lod)

    def lathe(self, profile, at, mat, seg=20, axis="Z", part=None, lod=0, rot=None, close=True):
        """Dönel profil: [(yarıçap, yükseklik), ...] alttan üste."""
        bm = bmesh.new()
        rings = []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            ca, sa = math.cos(a), math.sin(a)
            rings.append([bm.verts.new((r * ca, r * sa, z)) for r, z in profile])
        for i in range(seg):
            r0, r1 = rings[i], rings[(i + 1) % seg]
            for k in range(len(profile) - 1):
                if profile[k][0] < 1e-5 and profile[k + 1][0] < 1e-5:
                    continue
                try:
                    bm.faces.new((r0[k], r1[k], r1[k + 1], r0[k + 1]))
                except ValueError:
                    pass
        if close:
            for k in (0, len(profile) - 1):
                if profile[k][0] > 1e-5:
                    ring = [rings[i][k] for i in range(seg)]
                    try:
                        f = bm.faces.new(ring if k else list(reversed(ring)))
                    except ValueError:
                        pass
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        m = Matrix.Translation(Vector(at)) @ _rot(rot) @ _rot(AXIS_ROT[axis])
        bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
        return self._add(_mesh_object(self.name + ".lathe", bm, mat), part, 0, 1, lod)

    def prism(self, poly, depth, at, mat, axis="Y", bevel=0.0, part=None, rot=None, lod=0):
        """2B çokgeni (x, z) `axis` boyunca `depth` kadar uzatır (I profil, çatı kesiti...)."""
        bm = bmesh.new()
        front = [bm.verts.new((x, -depth / 2, z)) for x, z in poly]
        face = bm.faces.new(front)
        ext = bmesh.ops.extrude_face_region(bm, geom=[face])
        moved = [v for v in ext["geom"] if isinstance(v, bmesh.types.BMVert)]
        bmesh.ops.translate(bm, vec=(0, depth, 0), verts=moved)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        base = {"Y": (0, 0, 0), "X": (0, 0, math.pi / 2), "Z": (math.pi / 2, 0, 0)}[axis]
        m = Matrix.Translation(Vector(at)) @ _rot(rot) @ _rot(base)
        bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
        return self._add(_mesh_object(self.name + ".prism", bm, mat), part, bevel, 1, lod)

    def tube(self, points, r, mat, seg=8, part=None, fillet=0.12, lod=0, caps=True):
        """Köşeleri yuvarlatılmış boru/kablo (çoklu çizgi)."""
        pts = [Vector(p) for p in points]
        path = [pts[0]]
        for i in range(1, len(pts) - 1):
            a, b, c = pts[i - 1], pts[i], pts[i + 1]
            d0, d1 = (b - a), (c - b)
            f = min(fillet, d0.length / 2, d1.length / 2)
            if f < 1e-4 or d0.normalized().dot(d1.normalized()) > 0.999:
                path.append(b)
                continue
            p0, p1 = b - d0.normalized() * f, b + d1.normalized() * f
            for k in range(5):
                t = k / 4
                path.append((1 - t) ** 2 * p0 + 2 * (1 - t) * t * b + t * t * p1)
        path.append(pts[-1])
        bm = bmesh.new()
        rings = []
        prev_n = None
        for i, p in enumerate(path):
            t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            if prev_n is None:
                up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
                n = t.cross(up).normalized()
            else:
                n = (prev_n - t * prev_n.dot(t)).normalized()
            prev_n = n
            bnorm = t.cross(n)
            rings.append([bm.verts.new(p + (n * math.cos(a) + bnorm * math.sin(a)) * r)
                          for a in (2 * math.pi * k / seg for k in range(seg))])
        for i in range(len(rings) - 1):
            for k in range(seg):
                bm.faces.new((rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k]))
        if caps:
            bm.faces.new(list(reversed(rings[0])))
            bm.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return self._add(_mesh_object(self.name + ".tube", bm, mat), part, 0, 1, lod)

    # -- endüstriyel bileşenler
    def ibeam(self, length, at, mat="steel_dark", h=0.3, w=0.18, axis="Z", t=0.025, part=None, lod=0):
        poly = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, -h / 2 + t), (t / 2, -h / 2 + t), (t / 2, h / 2 - t),
                (w / 2, h / 2 - t), (w / 2, h / 2), (-w / 2, h / 2), (-w / 2, h / 2 - t), (-t / 2, h / 2 - t),
                (-t / 2, -h / 2 + t), (-w / 2, -h / 2 + t)]
        rot = {"Z": (math.pi / 2, 0, 0), "X": (0, 0, math.pi / 2), "Y": (0, 0, 0)}[axis]
        if axis == "Z":
            return self.prism(poly, length, at, mat, axis="Z", part=part, lod=lod)
        return self.prism(poly, length, at, mat, axis="Y", rot=rot if axis == "X" else None, part=part, lod=lod)

    def column(self, h, at, mat="steel_dark", size=0.28):
        x, y = at[0], at[1]
        self.ibeam(h, (x, y, h / 2), mat, h=size, w=size, axis="Z")
        self.box((size * 1.6, size * 1.6, 0.03), (x, y, 0.015), "steel_dark", bevel=0.005)

    def hazard(self, length, at, axis="X", w=0.1, h=0.012, stripes=None):
        """Sarı-siyah ikaz şeridi (zemin veya kenar)."""
        n = stripes or max(2, int(length / 0.14))
        step = length / n
        for i in range(n):
            off = -length / 2 + step * (i + 0.5)
            pos = (at[0] + off, at[1], at[2]) if axis == "X" else (at[0], at[1] + off, at[2])
            size = (step, w, h) if axis == "X" else (w, step, h)
            self.box(size, pos, "yellow" if i % 2 == 0 else "black", bevel=0, lod=1 if i % 2 else 0)

    def floor_line(self, length, at, axis="X", w=0.08, color="yellow"):
        size = (length, w, 0.006) if axis == "X" else (w, length, 0.006)
        self.box(size, (at[0], at[1], 0.003), color, bevel=0)

    def cabinet(self, w, h, d, at, color="grey_light", door=True, face="-y", vents=True, lights=("led_green",)):
        """Elektrik/kumanda panosu: gövde, kapak çizgisi, kulp, havalandırma, sinyal ışıkları."""
        x, y, z = at
        self.box((w, d, h), (x, y, z + h / 2), color, bevel=0.015)
        self.box((w + 0.02, d + 0.02, 0.05), (x, y, z + h + 0.025), "steel_dark", bevel=0.008)
        self.box((w * 0.9, d * 0.9, 0.08), (x, y, z + 0.04), "black", bevel=0.005)
        sx = -1 if face == "-y" else 1
        fy = y + sx * (d / 2 + 0.006)
        if door:
            self.box((0.01, 0.012, h * 0.86), (x, fy, z + h / 2), "steel_dark", bevel=0, lod=1)
            self.box((0.025, 0.03, 0.12), (x + w * 0.38, fy + sx * 0.01, z + h * 0.55), "chrome", bevel=0.005, lod=1)
        if vents:
            for k in range(4):
                self.box((w * 0.5, 0.012, 0.012), (x - w * 0.1, fy, z + 0.18 + k * 0.05), "steel_dark", bevel=0, lod=1)
        for i, led in enumerate(lights):
            self.cyl(0.025, 0.03, (x - w * 0.3 + i * 0.08, fy + sx * 0.01, z + h * 0.82), led, axis="Y", seg=10)

    def motor(self, at, axis="X", r=0.16, l=0.42, color="blue", part=None):
        """Elektrik motoru: kanatlı gövde, fan kapağı, mil, bağlantı kutusu, ayaklar."""
        x, y, z = at
        self.cyl(r, l, at, color, axis=axis, seg=20, bevel=0.01, part=part)
        for k in range(6):
            off = -l * 0.35 + k * l * 0.14
            pos = (x + off, y, z) if axis == "X" else (x, y + off, z)
            self.cyl(r * 1.08, 0.015, pos, color, axis=axis, seg=20, part=part, lod=1)
        end = (x - l / 2 - 0.05, y, z) if axis == "X" else (x, y - l / 2 - 0.05, z)
        self.cyl(r * 0.95, 0.1, end, "steel_dark", axis=axis, seg=20, part=part)
        tip = (x + l / 2 + 0.06, y, z) if axis == "X" else (x, y + l / 2 + 0.06, z)
        self.cyl(0.03, 0.12, tip, "chrome", axis=axis, seg=10, part=part)
        self.box((0.14, 0.12, 0.1), (x, y, z + r + 0.04), color, bevel=0.01, part=part)
        self.box((l * 0.8, r * 1.6, 0.05), (x, y, z - r - 0.02) if axis == "X" else (x, y, z - r - 0.02), "steel_dark",
                 bevel=0.005, part=part, rot=None if axis == "X" else (0, 0, math.pi / 2))

    def beacon(self, at, prefix, h=0.55):
        """Üç katlı ikaz kulesi (andon). Lambalar ayrı düğüm: çalışma zamanında yakılır."""
        x, y, z = at
        self.cyl(0.018, h, (x, y, z + h / 2), "steel_dark", seg=8)
        self.cyl(0.05, 0.04, (x, y, z + 0.02), "black", seg=12)
        for i, name in enumerate(("red", "amber", "green")):
            p = self.part(f"{prefix}.lamp_{name}", (x, y, z + h + i * 0.075))
            self.cyl(0.045, 0.07, (x, y, z + h + 0.035 + i * 0.075), "off", seg=14, part=p)
        self.cyl(0.05, 0.02, (x, y, z + h + 0.235), "black", seg=14)

    def light_fixture(self, at, l=1.2, cold=False, hang=0.6):
        x, y, z = at
        self.box((l, 0.18, 0.06), (x, y, z), "grey_light", bevel=0.01)
        self.box((l * 0.92, 0.12, 0.012), (x, y, z - 0.032), "lamp_cold" if cold else "lamp", bevel=0)
        for dx in (-l * 0.4, l * 0.4):
            self.cyl(0.004, hang, (x + dx, y, z + hang / 2 + 0.03), "cable", seg=4, lod=1)

    def vent_duct(self, points, size=0.32, mat="galv"):
        """Köşeli havalandırma kanalı: çoklu çizgi üzerinde kutu kesitler."""
        for a, b in zip(points, points[1:]):
            a, b = Vector(a), Vector(b)
            mid, d = (a + b) / 2, b - a
            dims = (abs(d.x) + size, abs(d.y) + size, abs(d.z) + size)
            self.box(dims, mid, mat, bevel=0.01)
            if d.length > 1.2:
                n = int(d.length / 1.0)
                for k in range(1, n):
                    p = a + d * (k / n)
                    flange = (abs(d.x) and 0.03 or size + 0.04, abs(d.y) and 0.03 or size + 0.04,
                              abs(d.z) and 0.03 or size + 0.04)
                    self.box(flange, p, "steel_dark", bevel=0, lod=1)

    def roof_fan(self, at, r=0.35, part=None):
        x, y, z = at
        self.cyl(r, 0.3, (x, y, z + 0.15), "galv", seg=20)
        self.cyl(r * 1.15, 0.05, (x, y, z + 0.32), "galv", seg=20)
        self.cyl(r * 0.2, 0.08, (x, y, z + 0.37), "steel_dark", seg=12)

    def pallet(self, at, rot=0.0, color="wood"):
        x, y, z = at
        c, s = math.cos(rot), math.sin(rot)

        def P(dx, dy, dz):
            return (x + dx * c - dy * s, y + dx * s + dy * c, z + dz)

        for dy in (-0.44, 0, 0.44):
            self.box((1.2, 0.1, 0.1), P(0, dy, 0.05), "wood_dark", bevel=0.006, rot=(0, 0, rot))
        for k in range(7):
            self.box((0.13, 1.0, 0.022), P(-0.52 + k * 0.173, 0, 0.111), color, bevel=0.004, rot=(0, 0, rot))

    def rack(self, at, w=2.4, d=1.0, h=3.0, levels=3, color="orange", beams="blue", rot=0.0):
        """Palet rafı: dikmeler, kirişler, ızgara katlar, çaprazlar."""
        x, y, z = at
        c, s = math.cos(rot), math.sin(rot)

        def P(dx, dy, dz):
            return (x + dx * c - dy * s, y + dx * s + dy * c, z + dz)

        for dx in (-w / 2, w / 2):
            for dy in (-d / 2, d / 2):
                self.box((0.08, 0.06, h), P(dx, dy, h / 2), beams, bevel=0.006, rot=(0, 0, rot))
            for k in range(int(h / 0.6)):
                self.box((0.025, d, 0.025), P(dx, 0, 0.3 + k * 0.6), beams, bevel=0, rot=(0, 0, rot), lod=1)
        for i in range(levels):
            zz = 0.12 + i * (h - 0.2) / levels
            for dy in (-d / 2, d / 2):
                self.box((w, 0.05, 0.11), P(0, dy, zz), color, bevel=0.006, rot=(0, 0, rot))
            if i:
                self.box((w - 0.05, d - 0.02, 0.02), P(0, 0, zz + 0.05), "galv", bevel=0, rot=(0, 0, rot), lod=1)

    def railing(self, points, h=1.05, mat="yellow"):
        for a, b in zip(points, points[1:]):
            a, b = Vector(a), Vector(b)
            d = b - a
            n = max(1, int(d.length / 1.2))
            for k in range(n + 1):
                p = a + d * (k / n)
                self.cyl(0.022, h, (p.x, p.y, p.z + h / 2), mat, seg=8)
        for zz in (h, h * 0.55):
            self.tube([(p[0], p[1], p[2] + zz) for p in points], 0.02, mat, seg=6, fillet=0.05)

    def stairs(self, at, steps=6, w=0.8, rise=0.18, run=0.26, axis_y=True):
        x, y, z = at
        for i in range(steps):
            off = i * run
            pos = (x, y - off, z + rise * (i + 0.5)) if axis_y else (x + off, y, z + rise * (i + 0.5))
            self.box((w, run, 0.04) if axis_y else (run, w, 0.04), pos, "galv", bevel=0.004)
        L = math.hypot(steps * run, steps * rise)
        ang = math.atan2(steps * rise, steps * run)
        for side in (-w / 2, w / 2):
            if axis_y:
                self.box((0.04, L, 0.16), (x + side, y - steps * run / 2 + run / 2, z + steps * rise / 2),
                         "yellow", bevel=0.005, rot=(-ang, 0, 0))
            else:
                self.box((L, 0.04, 0.16), (x + steps * run / 2 - run / 2, y + side, z + steps * rise / 2),
                         "yellow", bevel=0.005, rot=(0, ang, 0))

    def fence(self, points, h=1.8, post="galv", mesh_mat="galv"):
        for a, b in zip(points, points[1:]):
            a, b = Vector(a), Vector(b)
            d = b - a
            n = max(1, int(d.length / 2.5))
            for k in range(n + 1):
                p = a + d * (k / n)
                self.cyl(0.035, h, (p.x, p.y, h / 2), post, seg=8)
            mid = (a + b) / 2
            ang = math.atan2(d.y, d.x)
            self.box((d.length, 0.012, h * 0.9), (mid.x, mid.y, h * 0.5), mesh_mat, bevel=0, rot=(0, 0, ang))
            self.box((d.length, 0.04, 0.04), (mid.x, mid.y, h), post, bevel=0, rot=(0, 0, ang))

    def sign(self, at, w=0.6, h=0.4, color="yellow", border="black", icon="warn", face="-y"):
        """Güvenlik levhası: çerçeve + basit piktogram (metin yok)."""
        x, y, z = at
        sy = -1 if face == "-y" else 1
        if face in ("-y", "+y"):
            self.box((w, 0.02, h), (x, y, z), border, bevel=0.004)
            self.box((w * 0.88, 0.024, h * 0.84), (x, y, z), color, bevel=0)
            fy = y + sy * 0.014
            if icon == "warn":
                self.prism([(-w * 0.22, -h * 0.25), (w * 0.22, -h * 0.25), (0, h * 0.28)], 0.01, (x, fy, z), border)
                self.box((w * 0.05, 0.012, h * 0.22), (x, fy + sy * 0.006, z + h * 0.0), color, bevel=0)
            elif icon == "helmet":
                self.sphere(h * 0.22, (x, fy, z), "white", seg=10, rings=6, scale=(1.2, 0.2, 0.8))
            elif icon == "exit":
                self.box((w * 0.18, 0.012, h * 0.5), (x - w * 0.15, fy, z), "white", bevel=0)
                self.prism([(0, -h * 0.15), (w * 0.25, 0), (0, h * 0.15)], 0.012, (x + w * 0.05, fy, z), "white")
        else:
            self.box((0.02, w, h), (x, y, z), border, bevel=0.004)
            self.box((0.024, w * 0.88, h * 0.84), (x, y, z), color, bevel=0)

    def roller_door(self, at, w=3.0, h=3.2, face="+y", color="grey_light", open_=0.0):
        """Endüstriyel sarmal kapı: kasa, lameller, motor kutusu."""
        x, y, z = at
        sy = 1 if face == "+y" else -1
        self.box((w + 0.3, 0.2, 0.45), (x, y, z + h + 0.22), "steel_dark", bevel=0.01)
        for dx in (-w / 2 - 0.08, w / 2 + 0.08):
            self.box((0.14, 0.18, h), (x + dx, y, z + h / 2), "yellow", bevel=0.008)
        closed = h * (1 - open_)
        n = max(1, int(closed / 0.16))
        for k in range(n):
            self.box((w, 0.06, 0.145), (x, y - sy * 0.02, z + h - 0.08 - k * 0.16), color, bevel=0.01, lod=1)
        if n == 0:
            return
        self.box((w, 0.05, closed), (x, y - sy * 0.01, z + h - closed / 2), color, bevel=0)

    def window_band(self, length, at, h=1.0, axis="X", frame="steel_dark"):
        x, y, z = at
        n = max(1, int(length / 1.4))
        step = length / n
        for k in range(n):
            off = -length / 2 + step * (k + 0.5)
            pos = (x + off, y, z) if axis == "X" else (x, y + off, z)
            size = (step - 0.08, 0.06, h - 0.08) if axis == "X" else (0.06, step - 0.08, h - 0.08)
            self.box(size, pos, "glass", bevel=0)
        size = (length, 0.1, 0.06) if axis == "X" else (0.1, length, 0.06)
        for dz in (-h / 2, h / 2):
            self.box(size, (x, y, z + dz), frame, bevel=0.005)
        for k in range(n + 1):
            off = -length / 2 + step * k
            pos = (x + off, y, z) if axis == "X" else (x, y + off, z)
            self.box((0.06, 0.1, h) if axis == "X" else (0.1, 0.06, h), pos, frame, bevel=0.004)

    def wall(self, length, at, h, axis="X", mat="panel", t=0.22, ribs=True, plinth="concrete_dark"):
        """Sandviç panel duvar: kaide, dikey nervürler, üst kapak."""
        x, y, z = at
        size = (length, t, h) if axis == "X" else (t, length, h)
        self.box(size, (x, y, z + h / 2), mat, bevel=0.01)
        psize = (length, t + 0.04, 0.5) if axis == "X" else (t + 0.04, length, 0.5)
        self.box(psize, (x, y, z + 0.25), plinth, bevel=0.01)
        csize = (length + 0.04, t + 0.08, 0.08) if axis == "X" else (t + 0.08, length + 0.04, 0.08)
        self.box(csize, (x, y, z + h + 0.04), "steel_dark", bevel=0.008)
        if ribs:
            n = int(length / 0.5)
            for k in range(1, n):
                off = -length / 2 + k * length / n
                if axis == "X":
                    for sy in (-1, 1):
                        self.box((0.04, 0.02, h - 0.55), (x + off, y + sy * (t / 2 + 0.008), z + 0.5 + (h - 0.5) / 2),
                                 mat, bevel=0, lod=1)
                else:
                    for sx in (-1, 1):
                        self.box((0.02, 0.04, h - 0.55), (x + sx * (t / 2 + 0.008), y + off, z + 0.5 + (h - 0.5) / 2),
                                 mat, bevel=0, lod=1)

    def belt_conveyor(self, at, length, w=0.7, h=0.8, axis="X", prefix="belt", frame="steel", legs="steel_dark"):
        """Bantlı konveyör: şase, kenar profilleri, ayaklar, tamburlar; bant ayrı düğüm (UV kayar)."""
        x, y, z = at
        X = axis == "X"

        def P(a, b, c):
            return (x + a, y + b, z + c) if X else (x + b, y + a, z + c)

        def S(a, b, c):
            return (a, b, c) if X else (b, a, c)

        for side in (-1, 1):
            self.box(S(length, 0.05, 0.14), P(0, side * (w / 2 + 0.03), h - 0.05), frame, bevel=0.008)
        n = max(2, int(length / 1.4) + 1)
        for k in range(n):
            a = -length / 2 + 0.15 + k * (length - 0.3) / (n - 1)
            for side in (-1, 1):
                self.box(S(0.06, 0.06, h - 0.1), P(a, side * (w / 2 - 0.02), (h - 0.1) / 2), legs, bevel=0.005)
            self.box(S(0.04, w, 0.04), P(a, 0, 0.18), legs, bevel=0, lod=1)
            self.box(S(0.12, 0.08, 0.02), P(a, -w / 2 + 0.02, 0.01), legs, bevel=0, lod=1)
            self.box(S(0.12, 0.08, 0.02), P(a, w / 2 - 0.02, 0.01), legs, bevel=0, lod=1)
        for end in (-1, 1):
            self.cyl(0.07, w, P(end * (length / 2 - 0.07), 0, h - 0.07), "steel_dark", axis="Y" if X else "X", seg=14)
        p = self.part(prefix, P(0, 0, h - 0.01))
        self.box(S(length - 0.05, w, 0.025), P(0, 0, h - 0.01), "rubber", bevel=0, part=p)
        self.motor(P(length / 2 - 0.3, -w / 2 - 0.25, h - 0.25), axis="Y" if X else "X", r=0.1, l=0.28, color="blue")

    def roller_conveyor(self, at, length, w=0.8, h=0.6, axis="X", pitch=0.16):
        x, y, z = at
        X = axis == "X"

        def P(a, b, c):
            return (x + a, y + b, z + c) if X else (x + b, y + a, z + c)

        def S(a, b, c):
            return (a, b, c) if X else (b, a, c)

        for side in (-1, 1):
            self.box(S(length, 0.04, 0.12), P(0, side * (w / 2 + 0.02), h - 0.04), "galv", bevel=0.006)
        n = int(length / pitch)
        for k in range(n):
            a = -length / 2 + pitch * (k + 0.5)
            self.cyl(0.03, w, P(a, 0, h - 0.03), "chrome", axis="Y" if X else "X", seg=10, lod=0 if k % 2 == 0 else 1)
        m = max(2, int(length / 1.5) + 1)
        for k in range(m):
            a = -length / 2 + 0.1 + k * (length - 0.2) / (m - 1)
            for side in (-1, 1):
                self.box(S(0.05, 0.05, h - 0.06), P(a, side * (w / 2), (h - 0.06) / 2), "steel_dark", bevel=0.004)

    def cable_tray(self, points, w=0.25):
        for a, b in zip(points, points[1:]):
            a, b = Vector(a), Vector(b)
            mid, d = (a + b) / 2, b - a
            ang = math.atan2(d.y, d.x)
            self.box((d.length, w, 0.015), mid, "galv", bevel=0, rot=(0, 0, ang))
            for sy in (-w / 2, w / 2):
                off = Vector((-math.sin(ang) * sy, math.cos(ang) * sy, 0.04))
                self.box((d.length, 0.012, 0.08), mid + off, "galv", bevel=0, rot=(0, 0, ang), lod=1)
            off = Vector((0, 0, 0.03))
            self.box((d.length, w * 0.7, 0.04), mid + off, "cable", bevel=0.01, rot=(0, 0, ang), lod=1)

    def tank(self, at, r, h, mat="steel", legs=4, cone=0.0, top="dome"):
        """Dikey depo/silo: gövde, kubbe veya koni, ayaklar, merdiven halkaları."""
        x, y, z = at
        base = z + (0.6 if legs else 0)
        prof = []
        if cone > 0:
            prof += [(0.12, base - cone), (r, base)]
        else:
            prof += [(0.0, base), (r, base)]
        prof += [(r, base + h)]
        if top == "dome":
            for k in range(1, 5):
                a = k / 4 * math.pi / 2
                prof.append((r * math.cos(a) + 1e-4 * (k == 4), base + h + r * 0.35 * math.sin(a)))
        else:
            prof += [(r * 0.15, base + h + r * 0.4), (0.0, base + h + r * 0.4)]
        self.lathe(prof, (x, y, 0), mat, seg=24)
        for k in range(1, int(h / 1.2) + 1):
            self.cyl(r + 0.02, 0.04, (x, y, base + k * h / (int(h / 1.2) + 1)), "steel_dark", seg=24, lod=1)
        if legs:
            for k in range(legs):
                a = 2 * math.pi * (k + 0.5) / legs
                lx, ly = x + math.cos(a) * r * 0.85, y + math.sin(a) * r * 0.85
                self.box((0.1, 0.1, base - cone * 0.0), (lx, ly, base / 2), "steel_dark", bevel=0.005)
        return base

    def bolt_ring(self, at, r, n=8, axis="Y", mat="chrome", br=0.012):
        x, y, z = at
        for k in range(n):
            a = 2 * math.pi * k / n
            if axis == "Y":
                p = (x + math.cos(a) * r, y, z + math.sin(a) * r)
            elif axis == "X":
                p = (x, y + math.cos(a) * r, z + math.sin(a) * r)
            else:
                p = (x + math.cos(a) * r, y + math.sin(a) * r, z)
            self.cyl(br, 0.015, p, mat, axis=axis, seg=6, lod=1)


# ---------------------------------------------------------------- bitirme

def _realize(obj):
    dg = bpy.context.evaluated_depsgraph_get()
    if not obj.modifiers:
        return
    me = bpy.data.meshes.new_from_object(obj.evaluated_get(dg))
    old = obj.data
    obj.modifiers.clear()
    obj.data = me
    if old.users == 0:
        bpy.data.meshes.remove(old)


def _join(objs, name):
    if len(objs) == 1:
        objs[0].name = name
        return objs[0]
    target = objs[0]
    with bpy.context.temp_override(active_object=target, object=target, selected_objects=objs,
                                   selected_editable_objects=objs):
        bpy.ops.object.join()
    target.name = name
    return target


def _uv_box(obj, scale=0.5):
    """Dünya ölçekli kutu yansıtma: 1 m = `1/scale` doku tekrarı; doku yoğunluğu her yerde eşit."""
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    uv = bm.loops.layers.uv.verify()
    mw = obj.matrix_world
    for f in bm.faces:
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for loop in f.loops:
            co = mw @ loop.vert.co
            if ax == 0:
                u, v = co.y, co.z
            elif ax == 1:
                u, v = co.x, co.z
            else:
                u, v = co.x, co.y
            loop[uv].uv = (u * scale, v * scale)
    bm.to_mesh(me)
    bm.free()


_DIRS = None


def _hemisphere(n=20):
    global _DIRS
    if _DIRS is None:
        r = random.Random(42)
        dirs = []
        for _ in range(n):
            u, v = r.random(), r.random()
            phi = 2 * math.pi * u
            ct = math.sqrt(1 - v)
            st = math.sqrt(v)
            dirs.append(Vector((math.cos(phi) * st, math.sin(phi) * st, ct)))
        _DIRS = dirs
    return _DIRS


def bake_ao(objs, ground=True, dist=0.9, strength=0.85, floor=0.32):
    """Köşe başına ortam kapanması: BVH ışın izleme (deterministik, GPU gerekmez)."""
    verts, polys, off = [], [], 0
    for o in objs:
        mw = o.matrix_world
        verts += [mw @ v.co for v in o.data.vertices]
        polys += [[i + off for i in p.vertices] for p in o.data.polygons]
        off += len(o.data.vertices)
    if ground:
        g = 40.0
        base = len(verts)
        verts += [Vector((-g, -g, -0.001)), Vector((g, -g, -0.001)), Vector((g, g, -0.001)), Vector((-g, g, -0.001))]
        polys.append([base, base + 1, base + 2, base + 3])
    tree = BVHTree.FromPolygons(verts, polys, epsilon=0.0)
    hemi = _hemisphere()
    out = {}
    for o in objs:
        mw = o.matrix_world
        nm = mw.to_3x3().inverted().transposed()
        ao = []
        for v in o.data.vertices:
            p = mw @ v.co
            n = (nm @ v.normal).normalized()
            t = n.orthogonal().normalized()
            b = n.cross(t)
            origin = p + n * 0.004
            occ = 0.0
            for d in hemi:
                w = t * d.x + b * d.y + n * d.z
                hit = tree.ray_cast(origin, w, dist)
                if hit[0] is not None:
                    occ += 1.0 - (hit[3] / dist) * 0.6
            a = 1.0 - strength * occ / len(hemi)
            ao.append(max(floor, min(1.0, a)))
        out[o.name] = ao
    return out


def _write_colors(obj, ao):
    me = obj.data
    attr = me.color_attributes.get("Col") or me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
    cols = []
    for poly in me.polygons:
        mat = me.materials[poly.material_index]
        pal = mat.get("palette") if mat else None
        cls, hexc = PALETTE.get(pal, ("matte", "#888888"))
        base = hex_linear(hexc)
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index
            a = 1.0 if cls == "light" else ao[vi]
            cols.append((base[0] * a, base[1] * a, base[2] * a, 1.0))
    for i, c in enumerate(cols):
        attr.data[i].color = c
    me.color_attributes.active_color = attr
    me.color_attributes.render_color_index = me.color_attributes.find("Col")


def _to_classes(obj):
    me = obj.data
    classes, remap = [], {}
    for i, m in enumerate(me.materials):
        pal = m.get("palette") if m else None
        cls = PALETTE.get(pal, ("matte",))[0]
        if cls not in classes:
            classes.append(cls)
        remap[i] = classes.index(cls)
    idx = [remap[p.material_index] for p in me.polygons]
    me.materials.clear()
    for c in classes:
        me.materials.append(class_material(c))
    for p, i in zip(me.polygons, idx):
        p.material_index = i


def _decimate(obj, ratio, name):
    copy = obj.copy()
    copy.data = obj.data.copy()
    copy.name = name
    bpy.context.scene.collection.objects.link(copy)
    mod = copy.modifiers.new("dec", "DECIMATE")
    mod.ratio = ratio
    mod.use_collapse_triangulate = True
    _realize(copy)
    return copy


def tris(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def finish(asset: Asset, lod_ratio=0.4, lod_min_tris=1500, ao=True):
    """Parçaları birleştirir, pivotları kurar, UV + AO + renk yazar, LOD1 üretir.

    Dönüş: varlığın kök boş nesnesi (Empty). Kök altında `body` (+ `body.lod1`)
    ve adlandırılmış animasyon düğümleri bulunur.
    """
    scene = bpy.context.scene
    for o in asset.objects:
        _realize(o)
    # LOD: lod=1 işaretli küçük ayrıntılar LOD1 gövdesinde yer almaz.
    groups: dict[str, list] = {}
    for o in asset.objects:
        groups.setdefault(o["part"], []).append(o)
    root = bpy.data.objects.new(asset.name, None)
    scene.collection.objects.link(root)
    nodes = {}
    static = groups.pop("", [])
    detail = [o for o in static if o.get("lod", 0) == 1]
    core = [o for o in static if o.get("lod", 0) == 0]
    lod_src = None
    if core and detail:
        # LOD1 kaynağı: küçük ayrıntılar (lod=1) olmadan çekirdek gövdenin kopyası.
        copies = []
        for o in core:
            c = o.copy()
            c.data = o.data.copy()
            scene.collection.objects.link(c)
            copies.append(c)
        lod_src = _join(copies, asset.name + ".body.lod1")
    made = []
    body = _join(core + detail, asset.name + ".body") if static else None
    if body:
        body.parent = root
        made.append(body)
    for name, objs in groups.items():
        info = asset.parts[name]
        node = _join(objs, f"{asset.name}.{name}")
        piv = info["pivot"]
        node.data.transform(Matrix.Translation(-piv))
        node.location = piv
        nodes[name] = node
        made.append(node)
    for name, node in nodes.items():
        parent = asset.parts[name]["parent"]
        if parent and parent in nodes:
            node.parent = nodes[parent]
            node.location = asset.parts[name]["pivot"] - asset.parts[parent]["pivot"]
        else:
            node.parent = root
    bpy.context.view_layer.update()
    for o in made + ([lod_src] if lod_src else []):
        o.data.set_sharp_from_angle(angle=math.radians(32))
        _uv_box(o)
    parts_only = [o for o in made if o is not body]
    ao_map = bake_ao(made, ground=asset.ground) if ao else {o.name: [1.0] * len(o.data.vertices) for o in made}
    for o in made:
        _write_colors(o, ao_map[o.name])
    lod = None
    if lod_src is None and body and tris(body) > lod_min_tris:
        lod_src = body.copy()
        lod_src.data = body.data.copy()
        lod_src.name = asset.name + ".body.lod1"
        scene.collection.objects.link(lod_src)
    elif lod_src is not None:
        lao = bake_ao([lod_src] + parts_only, ground=asset.ground) if ao else {lod_src.name: [1.0] * len(lod_src.data.vertices)}
        _write_colors(lod_src, lao[lod_src.name])
    if lod_src is not None:
        lod = lod_src
        if tris(lod) > lod_min_tris:
            mod = lod.modifiers.new("dec", "DECIMATE")
            mod.ratio = lod_ratio
            mod.use_collapse_triangulate = True
            _realize(lod)
        lod.parent = root
        lod["lod1"] = True
    for o in made + ([lod] if lod else []):
        _to_classes(o)
    for name, at, rz in asset.markers:
        e = bpy.data.objects.new(f"{asset.name}.mk.{name}", None)
        scene.collection.objects.link(e)
        e.location = at
        e.rotation_euler = (0, 0, rz)
        e.parent = root
    root["fab_asset"] = asset.name
    return root


def place(root, at=(0, 0, 0), rot_z=0.0):
    root.location = at
    root.rotation_euler = (0, 0, rot_z)
    return root
