"""Mağaza görselleri: hız kademeleri (gösterge) ve yöneticiler. Deterministik, harici varlık yok.
Kullanım: python scripts/blender/store_art.py  -> assets/art/store/*.webp (320x320, şeffaf)
"""
import math, os, sys
import bpy

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "assets", "art", "store")
TMP = "/tmp/store_art"
os.makedirs(OUT, exist_ok=True)
os.makedirs(TMP, exist_ok=True)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 48
    sc.cycles.device = "CPU"
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = 640
    sc.view_settings.view_transform = "AgX"
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.05, 0.07, 0.12, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.25
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam); sc.camera = cam
    cam.location = (-0.35, -6.2, 4.2); cam.rotation_euler = (math.radians(56), 0, 0)
    cam.data.lens = 60
    for loc, e, size in (((-3, -3, 6), 450, 3), ((4, -2, 3), 160, 2), ((0, 4, 4), 380, 3)):
        l = bpy.data.objects.new("l", bpy.data.lights.new("l", "AREA"))
        l.data.energy = e; l.data.size = size; l.location = loc
        l.rotation_euler = (0, 0, 0)
        c = l.constraints.new("TRACK_TO"); c.target = cam if False else None
        sc.collection.objects.link(l)
        d = (-loc[0], -loc[1], -loc[2]); l.rotation_euler = vec_rot(d)
    return sc


def vec_rot(d):
    from mathutils import Vector
    return Vector(d).to_track_quat("-Z", "Y").to_euler()


def mat(name, rgb, metal=0.0, rough=0.4, emit=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*rgb, 1)
        b.inputs["Emission Strength"].default_value = emit
    return m


def put(obj, m, bevel=0.0):
    obj.data.materials.append(m)
    if bevel:
        mod = obj.modifiers.new("b", "BEVEL"); mod.width = bevel; mod.segments = 3
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def cyl(r, d, loc, m, v=64, bevel=0.03):
    bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=d, location=loc)
    return put(bpy.context.object, m, bevel)


def box(s, loc, m, rot=(0, 0, 0), bevel=0.03):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.scale = s
    bpy.ops.object.transform_apply(scale=True)
    return put(o, m, bevel)


def sphere(r, loc, m, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=48, ring_count=24)
    o = bpy.context.object; o.scale = scale
    return put(o, m)


def torus_arc(r, t, a0, a1, z, m):
    """Yatay düzlemde (XY) açı aralığında yay: küçük kutu dizisi."""
    n = 28
    for i in range(n):
        a = a0 + (a1 - a0) * (i + 0.5) / n
        box((0.16, t, 0.06), (r * math.sin(a), r * math.cos(a), z), m, rot=(0, 0, -a), bevel=0.01)


def render(name):
    p = os.path.join(TMP, name + ".png")
    bpy.context.scene.render.filepath = p
    bpy.ops.render.render(write_still=True)
    from PIL import Image
    Image.open(p).resize((320, 320), Image.LANCZOS).save(os.path.join(OUT, name + ".webp"), "WEBP", quality=88, method=6)


TIERS = {"speed_25": (0.25, (0.20, 0.75, 0.85)), "speed_50": (0.5, (0.30, 0.85, 0.40)),
         "speed_75": (0.75, (1.0, 0.55, 0.12)), "speed_100": (1.0, (1.0, 0.78, 0.15))}


def gauge(name, frac, rgb):
    reset()
    navy = mat("navy", (0.04, 0.07, 0.14), 0.3, 0.35)
    steel = mat("steel", (0.75, 0.78, 0.82), 1.0, 0.25)
    face = mat("face", (0.09, 0.13, 0.22), 0.0, 0.6)
    glow = mat("glow", rgb, 0.0, 0.3, 2.2)
    dim = mat("dim", (0.18, 0.22, 0.30), 0.0, 0.6)
    red = mat("needle", (1.0, 0.25, 0.15), 0.2, 0.3, 2.0)
    # dişli taban
    cyl(1.75, 0.35, (0, 0, -0.1), steel, 64)
    for i in range(16):
        a = i * math.tau / 16
        box((0.32, 0.38, 0.33), (1.82 * math.sin(a), 1.82 * math.cos(a), -0.1), steel, rot=(0, 0, -a))
    cyl(1.5, 0.3, (0, 0, 0.12), navy, 96)
    cyl(1.3, 0.05, (0, 0, 0.29), face, 96, 0.01)
    a0, a1 = -2.2, 2.2
    torus_arc(1.08, 0.12, a0, a1, 0.33, dim)
    torus_arc(1.08, 0.13, a0, a0 + (a1 - a0) * frac, 0.35, glow)
    # ibre
    ang = a0 + (a1 - a0) * frac
    box((0.08, 1.0, 0.06), (0.5 * math.sin(ang), 0.5 * math.cos(ang), 0.4), red, rot=(0, 0, -ang), bevel=0.02)
    cyl(0.16, 0.12, (0, 0, 0.4), steel, 32)
    # hız şeritleri
    for i, h in enumerate((0.6, 0.0, -0.6)):
        box((0.9 - 0.2 * abs(i - 1), 0.09, 0.05), (-2.05 - 0.15 * i, -0.2 + h, 0.2), glow, bevel=0.02)
    render(name)


def manager(name, gold):
    reset()
    if gold:
        suit = mat("suit", (1.0, 0.62, 0.08), 1.0, 0.25, 0.12)
        trim = mat("trim", (1.0, 0.8, 0.3), 1.0, 0.15, 1.2)
        base = mat("base", (0.85, 0.52, 0.06), 1.0, 0.3)
    else:
        suit = mat("suit", (0.12, 0.25, 0.55), 0.0, 0.5)
        trim = mat("trim", (0.95, 0.75, 0.2), 0.4, 0.4)
        base = mat("base", (0.06, 0.09, 0.16), 0.3, 0.4)
    skin = mat("skin", (0.85, 0.62, 0.48), 0.0, 0.5) if not gold else mat("skin2", (1.0, 0.7, 0.25), 1.0, 0.2, 0.2)
    white = mat("white", (0.92, 0.93, 0.95), 0.0, 0.5) if not gold else trim
    board = mat("board", (0.45, 0.3, 0.15), 0.0, 0.6) if not gold else base
    helmet = mat("helmet", (1.0, 0.82, 0.1), 0.1, 0.35, 0.0 if not gold else 0.6)
    cyl(1.45, 0.25, (0, 0, -0.15), base, 64)
    # gövde, kafa, baret
    sphere(0.62, (0, 0, 0.9), suit, (1, 0.75, 1.25))
    box((0.36, 0.1, 0.7), (0, -0.48, 1.0), white, bevel=0.03)
    box((0.1, 0.05, 0.5), (0, -0.55, 0.95), trim, bevel=0.01)
    sphere(0.4, (0, 0, 1.95), skin)
    sphere(0.45, (0, 0, 2.12), helmet, (1, 1, 0.62))
    cyl(0.58, 0.05, (0, 0, 2.02), helmet, 48, 0.01)
    # kollar ve pano
    sphere(0.17, (0.62, -0.1, 0.95), suit, (1, 1, 2.2))
    sphere(0.17, (-0.62, -0.2, 1.0), suit, (1, 1, 2.0))
    box((0.55, 0.06, 0.7), (-0.55, -0.55, 1.05), board, rot=(math.radians(-15), 0, math.radians(20)), bevel=0.02)
    box((0.42, 0.03, 0.5), (-0.56, -0.6, 1.05), white, rot=(math.radians(-15), 0, math.radians(20)), bevel=0.0)
    # yanında kasa ve para kutuları
    crate = mat("crate", (0.55, 0.36, 0.18), 0.0, 0.7) if not gold else base
    box((0.55, 0.55, 0.5), (1.0, 0.3, 0.2), crate, bevel=0.04)
    coin = mat("coin", (1.0, 0.7, 0.1), 1.0, 0.25, 0.3 if not gold else 1.5)
    for i in range(4):
        cyl(0.22, 0.07, (1.0, -0.55, 0.0 + i * 0.08), coin, 32, 0.01)
    if gold:
        spark = mat("spark", (1.0, 0.9, 0.5), 0.0, 0.2, 25.0)
        for x, y, z, r in ((-1.2, 0.2, 2.3, 0.07), (1.25, -0.2, 1.9, 0.06), (0.9, 0.5, 2.6, 0.05), (-0.9, -0.6, 2.8, 0.05), (-1.3, -0.4, 1.3, 0.05)):
            sphere(r, (x, y, z), spark)
        glowring = mat("ring", (1.0, 0.75, 0.2), 0.0, 0.2, 6.0)
        bpy.ops.mesh.primitive_torus_add(major_radius=1.5, minor_radius=0.04, location=(0, 0, -0.02))
        put(bpy.context.object, glowring)
    cam = bpy.context.scene.camera
    cam.location = (0, -6.4, 3.0); cam.rotation_euler = (math.radians(72), 0, 0)
    cam.data.lens = 50
    cam.location.z += 0.2
    render(name)


only = set(sys.argv[1:])
for k, (f, c) in TIERS.items():
    if not only or k in only:
        gauge(k, f, c)
for k, g in (("manager_12h", False), ("manager_24h", True)):
    if not only or k in only:
        manager(k, g)
