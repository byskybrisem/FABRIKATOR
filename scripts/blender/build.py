"""FABRIKATOR varlık derleyicisi (Blender 5.x / bpy).

Kullanım:
  python scripts/blender/build.py [paket ...] [--force] [--previews]

Her paket `scripts/blender/assets/<ad>.py` içindeki `build()` işlevidir; bir veya
daha çok varlık kökü (Empty) döndürür. Çıktılar:
  assets/3d/glb/<paket>.glb        glTF 2.0 ikili (Y yukarı, köşe rengi, sınıf malzemeleri)
  assets/3d/previews/<paket>.png   Cycles önizleme (--previews)
  assets/3d/build-report.json      üçgen, düğüm, malzeme, sınır ve özet (hash) kaydı

Artımlı: kit.py + paket kaynağının özeti değişmediyse ve GLB varsa paket atlanır.
İlerleme rapora her paket sonunda yazılır; yarıda kalan iş yalnız eksik paketlerle sürer.
"""
from __future__ import annotations

import hashlib
import importlib.util
import json
import math
import os
import sys
import time

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "assets"))
import kit  # noqa: E402

OUT = os.path.join(ROOT, "assets", "3d")
GLB = os.path.join(OUT, "glb")
PREV = os.path.join(OUT, "previews")
REPORT = os.path.join(OUT, "build-report.json")


def digest(*paths):
    h = hashlib.sha256()
    for p in paths:
        with open(p, "rb") as f:
            h.update(f.read())
    return h.hexdigest()[:16]


def load_pack(name):
    path = os.path.join(HERE, "assets", name + ".py")
    spec = importlib.util.spec_from_file_location("pack_" + name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod, path


def stats(roots):
    out = {}
    for r in roots:
        tri = {"lod0": 0, "lod1": 0, "parts": 0}
        nodes, mats, markers = [], set(), []
        lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
        for o in [r] + list(r.children_recursive):
            if o.type == "EMPTY" and o is not r:
                markers.append(o.name)
                continue
            if o.type != "MESH":
                continue
            t = kit.tris(o)
            if o.get("lod1"):
                tri["lod1"] += t
            elif o.name.endswith(".body"):
                tri["lod0"] += t
            else:
                tri["parts"] += t
                nodes.append(o.name)
            for m in o.data.materials:
                mats.add(m.name)
            for c in o.bound_box:
                w = o.matrix_world @ Vector(c)
                lo = Vector(map(min, lo, w))
                hi = Vector(map(max, hi, w))
        out[r.name] = {"tris": tri, "parts": sorted(nodes), "markers": sorted(markers),
                       "materials": sorted(mats), "bounds": [list(map(lambda v: round(v, 2), lo)),
                                                             list(map(lambda v: round(v, 2), hi))]}
    return out


def export(roots, path):
    objs = []
    for r in roots:
        objs += [r] + list(r.children_recursive)
    for o in bpy.context.scene.objects:
        o.select_set(o in objs)
    bpy.context.view_layer.objects.active = roots[0]
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="NONE",
        export_vertex_color="ACTIVE",
        export_all_vertex_colors=False,
        export_extras=True,
        export_animations=False,
    )


def preview(roots, path, size=480):
    scene = bpy.context.scene
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for r in roots:
        for o in r.children_recursive:
            if o.type != "MESH" or o.get("lod1"):
                continue
            for c in o.bound_box:
                w = o.matrix_world @ Vector(c)
                lo = Vector(map(min, lo, w))
                hi = Vector(map(max, hi, w))
            o.hide_render = False
        for o in r.children_recursive:
            if o.get("lod1"):
                o.hide_render = True
    center = (lo + hi) / 2
    radius = (hi - lo).length / 2
    cam_data = bpy.data.cameras.new("cam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = radius * 2.05
    cam = bpy.data.objects.new("cam", cam_data)
    scene.collection.objects.link(cam)
    # Oyun kamerasıyla aynı izometrik açı (oyun +x,+z = Blender +x,-y).
    el, az = math.atan(1 / math.sqrt(2)), math.radians(45)
    d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    cam.location = center + d * (radius * 4)
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    sun_data = bpy.data.lights.new("sun", "SUN")
    sun_data.energy = 3.2
    sun_data.angle = math.radians(8)
    sun = bpy.data.objects.new("sun", sun_data)
    sun.rotation_euler = (math.radians(50), math.radians(-20), math.radians(-35))
    scene.collection.objects.link(sun)
    if scene.world is None:
        scene.world = bpy.data.worlds.new("w")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (0.55, 0.6, 0.66, 1)
    bg.inputs[1].default_value = 0.9
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = path
    scene.view_settings.view_transform = "AgX"
    bpy.ops.render.render(write_still=True)
    for o in (cam, sun):
        bpy.data.objects.remove(o)


def main(argv):
    force = "--force" in argv
    previews = "--previews" in argv
    names = [a for a in argv if not a.startswith("--")]
    if not names:
        names = sorted(f[:-3] for f in os.listdir(os.path.join(HERE, "assets")) if f.endswith(".py") and not f.startswith("_"))
    os.makedirs(GLB, exist_ok=True)
    os.makedirs(PREV, exist_ok=True)
    report = json.load(open(REPORT)) if os.path.exists(REPORT) else {"packs": {}}
    report.setdefault("packs", {})
    for name in names:
        mod, path = load_pack(name)
        h = digest(os.path.join(HERE, "kit.py"), path, *[os.path.join(HERE, "assets", d) for d in getattr(mod, "DEPS", [])])
        glb = os.path.join(GLB, name + ".glb")
        prev = report["packs"].get(name, {})
        if not force and prev.get("hash") == h and os.path.exists(glb) and (not previews or os.path.exists(os.path.join(PREV, name + ".png"))):
            print(f"[skip] {name} ({h})")
            continue
        t0 = time.time()
        kit.reset()
        roots = mod.build()
        if not isinstance(roots, (list, tuple)):
            roots = [roots]
        info = stats(roots)
        export(roots, glb)
        if previews:
            preview(roots, os.path.join(PREV, name + ".png"))
        report["packs"][name] = {
            "hash": h,
            "glb": os.path.relpath(glb, ROOT),
            "bytes": os.path.getsize(glb),
            "seconds": round(time.time() - t0, 1),
            "assets": info,
            "license": "original",
            "source": "blender",
            "blender": bpy.app.version_string,
        }
        report["blender"] = bpy.app.version_string
        with open(REPORT, "w") as f:
            json.dump(report, f, indent=1, sort_keys=True)
        tot = sum(a["tris"]["lod0"] + a["tris"]["parts"] for a in info.values())
        print(f"[ok] {name}: {len(roots)} varlık, {tot} üçgen, {os.path.getsize(glb) // 1024} KB, {time.time() - t0:.1f} sn")


if __name__ == "__main__":
    main(sys.argv[1:])
