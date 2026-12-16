# Kırmızı Tuborg 3D spot: scene build + per-frame animation. Blender 5.3 (bpy module), Cycles.
# Usage: python scene.py <first_frame> <last_frame> [step]   env: RES (percent), SPP, OUT
import bpy, bmesh, math, random, os, sys, time
_T0=time.time()
def tp(m): print('TP %.1f'%(time.time()-_T0), m, flush=True)
from mathutils import Vector, Matrix, Euler, Quaternion
from mathutils import noise as mnoise

HERE = os.path.dirname(os.path.abspath(__file__))
FPS = 24; NF = 240
D = bpy.data
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
COL = sc.collection

# ---------------------------------------------------------------- helpers
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def lerp(a, b, s): return a + (b - a) * s
def eo_expo(x): x = clamp(x); return 1.0 if x >= 1 else 1 - 2 ** (-10 * x)
def eio(x): x = clamp(x); return x * x * (3 - 2 * x)
def eio3(x): x = clamp(x); return 4 * x ** 3 if x < .5 else 1 - (-2 * x + 2) ** 3 / 2
def vlerp(a, b, s): return Vector(a).lerp(Vector(b), s)

def link(ob, parent=None):
    COL.objects.link(ob)
    if parent: ob.parent = parent
    return ob

def new_mat(name):
    m = D.materials.new(name); m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    return m, nt, out

def bsdf(nt, **kw):
    p = nt.nodes.new('ShaderNodeBsdfPrincipled')
    for k, v in kw.items(): p.inputs[k.replace('_', ' ')].default_value = v
    return p

def lathe(name, prof, N=160, uvfun=None, matidx=None, parent=None):
    M = len(prof); verts = []
    for i in range(N):
        th = 2 * math.pi * i / N - 1.5 * math.pi
        c, s = math.cos(th), math.sin(th)
        for (r, z) in prof: verts.append((r * c, r * s, z))
    faces = []; info = []
    for i in range(N):
        i2 = (i + 1) % N
        for j in range(M - 1):
            faces.append((i * M + j, i2 * M + j, i2 * M + j + 1, i * M + j + 1)); info.append((i, j))
    me = D.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    if uvfun:
        uv = me.uv_layers.new(name='UVMap')
        for poly, (i, j) in zip(me.polygons, info):
            for li in poly.loop_indices:
                vi = me.loops[li].vertex_index; ci = vi // M; cj = vi % M
                u = ci / N
                if i == N - 1 and ci == 0: u = 1.0
                uv.data[li].uv = (u, uvfun(*prof[cj]))
    if matidx:
        for poly, (i, j) in zip(me.polygons, info): poly.material_index = matidx(prof[j], prof[j + 1])
    me.shade_smooth()
    return link(D.objects.new(name, me), parent)

def lathe_coords(prof, N):
    out = []
    for i in range(N):
        th = 2 * math.pi * i / N - 1.5 * math.pi
        c, s = math.cos(th), math.sin(th)
        for (r, z) in prof: out += [r * c, r * s, z]
    return out

def hull(pts):
    pts = sorted(set(pts))
    def cross(o, a, b): return (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0])
    lo = []; up = []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]

def circ(cx, cy, r, n=48): return [(cx + r * math.cos(2*math.pi*k/n), cy + r * math.sin(2*math.pi*k/n)) for k in range(n)]

def poly_curve(name, loops, extrude, bevel=0.0, parent=None):
    cu = D.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    cu.extrude = extrude; cu.bevel_depth = bevel; cu.bevel_resolution = 2
    for L in loops:
        sp = cu.splines.new('POLY'); sp.points.add(len(L) - 1)
        for k, (x, y) in enumerate(L): sp.points[k].co = (x, y, 0, 1)
        sp.use_cyclic_u = True; sp.use_smooth = True
    return link(D.objects.new(name, cu), parent)

def empty(name, loc=(0, 0, 0), parent=None):
    e = D.objects.new(name, None); e.location = loc; return link(e, parent)

# ---------------------------------------------------------------- materials
def mat_can():
    m, nt, out = new_mat('can_print')
    N = nt.nodes; L = nt.links
    tc = N.new('ShaderNodeTexCoord')
    img = N.new('ShaderNodeTexImage'); img.image = D.images.load(os.path.join(HERE, 'tex/label_col.png')); img.extension = 'EXTEND'
    met = N.new('ShaderNodeTexImage'); met.image = D.images.load(os.path.join(HERE, 'tex/label_metal.png')); met.extension = 'EXTEND'
    met.image.colorspace_settings.name = 'Non-Color'
    L.new(tc.outputs['UV'], img.inputs['Vector']); L.new(tc.outputs['UV'], met.inputs['Vector'])
    # frost mask: fine noise in object space
    fr = N.new('ShaderNodeTexNoise'); fr.inputs['Scale'].default_value = 60.0; fr.inputs['Detail'].default_value = 6
    L.new(tc.outputs['Object'], fr.inputs['Vector'])
    ramp = N.new('ShaderNodeMapRange'); ramp.inputs['From Min'].default_value = 0.35; ramp.inputs['From Max'].default_value = 0.65
    L.new(fr.outputs['Fac'], ramp.inputs['Value'])
    rough = N.new('ShaderNodeMapRange'); rough.inputs['To Min'].default_value = 0.18; rough.inputs['To Max'].default_value = 0.34
    L.new(ramp.outputs['Result'], rough.inputs['Value'])
    crough = N.new('ShaderNodeMapRange'); crough.inputs['To Min'].default_value = 0.04; crough.inputs['To Max'].default_value = 0.30
    L.new(ramp.outputs['Result'], crough.inputs['Value'])
    mist = N.new('ShaderNodeTexNoise'); mist.inputs['Scale'].default_value = 2500.0; mist.inputs['Detail'].default_value = 2
    L.new(tc.outputs['Object'], mist.inputs['Vector'])
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.08; bump.inputs['Distance'].default_value = 0.0002
    L.new(mist.outputs['Fac'], bump.inputs['Height'])
    p = bsdf(nt, Coat_Weight=0.85, Coat_IOR=1.5, Sheen_Weight=0.12, Sheen_Roughness=0.45)
    p.inputs['Sheen Tint'].default_value = (1, 0.92, 0.92, 1)
    L.new(img.outputs['Color'], p.inputs['Base Color']); L.new(met.outputs['Color'], p.inputs['Metallic'])
    sv = N.new('ShaderNodeMapRange'); sv.inputs['From Min'].default_value = 0.95; sv.inputs['From Max'].default_value = 1.0
    L.new(met.outputs['Color'], sv.inputs['Value'])
    rmx = N.new('ShaderNodeMix'); rmx.data_type = 'FLOAT'; rmx.inputs['B'].default_value = 0.07
    L.new(sv.outputs['Result'], rmx.inputs['Factor']); L.new(rough.outputs['Result'], rmx.inputs['A'])
    L.new(rmx.outputs['Result'], p.inputs['Roughness']); L.new(crough.outputs['Result'], p.inputs['Coat Roughness'])
    L.new(bump.outputs['Normal'], p.inputs['Normal']); L.new(bump.outputs['Normal'], p.inputs['Coat Normal'])
    L.new(p.outputs[0], out.inputs['Surface'])
    return m

def mat_alu(name='alu', rough=0.18, rings=True):
    m, nt, out = new_mat(name); N = nt.nodes; L = nt.links
    p = bsdf(nt, Base_Color=(0.70, 0.71, 0.73, 1), Metallic=1.0, Roughness=rough)
    if rings:
        tc = N.new('ShaderNodeTexCoord'); w = N.new('ShaderNodeTexWave'); w.wave_type = 'RINGS'
        w.inputs['Scale'].default_value = 900.0; w.inputs['Distortion'].default_value = 2.0
        L.new(tc.outputs['Object'], w.inputs['Vector'])
        b = N.new('ShaderNodeBump'); b.inputs['Strength'].default_value = 0.04; b.inputs['Distance'].default_value = 0.0001
        L.new(w.outputs['Fac'], b.inputs['Height']); L.new(b.outputs['Normal'], p.inputs['Normal'])
    L.new(p.outputs[0], out.inputs['Surface']); return m

def mat_simple(name, **kw):
    m, nt, out = new_mat(name); p = bsdf(nt, **kw); nt.links.new(p.outputs[0], out.inputs['Surface']); return m

def mat_beer():
    m, nt, out = new_mat('beer'); N = nt.nodes; L = nt.links
    p = bsdf(nt, Base_Color=(1.0, 0.9, 0.62, 1), Transmission_Weight=1.0, IOR=1.333, Roughness=0.0)
    va = N.new('ShaderNodeVolumeAbsorption'); va.inputs['Color'].default_value = (1.0, 0.70, 0.18, 1); va.inputs['Density'].default_value = 22.0
    L.new(p.outputs[0], out.inputs['Surface']); L.new(va.outputs[0], out.inputs['Volume']); return m

def mat_foam():
    m, nt, out = new_mat('foam'); N = nt.nodes; L = nt.links
    p = bsdf(nt, Base_Color=(0.96, 0.92, 0.82, 1), Roughness=0.6, Subsurface_Weight=0.5, Subsurface_Scale=0.004)
    tcg = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(tcg.outputs['Generated'], sep.inputs[0])
    cr = N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = 0.0; cr.color_ramp.elements[0].color = (0.80, 0.58, 0.24, 1)
    cr.color_ramp.elements[1].position = 0.38; cr.color_ramp.elements[1].color = (0.95, 0.91, 0.80, 1)
    L.new(sep.outputs['Z'], cr.inputs['Fac']); L.new(cr.outputs['Color'], p.inputs['Base Color'])
    vo2 = N.new('ShaderNodeTexVoronoi'); vo2.inputs['Scale'].default_value = 260.0; L.new(tcg.outputs['Object'], vo2.inputs['Vector'])
    p.inputs['Subsurface Radius'].default_value = (1.0, 0.8, 0.5)
    tc = N.new('ShaderNodeTexCoord'); vo = N.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 900.0
    L.new(tc.outputs['Object'], vo.inputs['Vector'])
    b = N.new('ShaderNodeBump'); b.inputs['Strength'].default_value = 0.6; b.inputs['Distance'].default_value = 0.0004
    mxh = N.new('ShaderNodeMath'); mxh.operation = 'ADD'; L.new(vo.outputs['Distance'], mxh.inputs[0]); L.new(vo2.outputs['Distance'], mxh.inputs[1])
    L.new(mxh.outputs[0], b.inputs['Height']); L.new(b.outputs['Normal'], p.inputs['Normal'])
    L.new(p.outputs[0], out.inputs['Surface']); return m

def mat_emit(name, color, strength):
    m, nt, out = new_mat(name); e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = (*color, 1); e.inputs['Strength'].default_value = strength
    nt.links.new(e.outputs[0], out.inputs['Surface']); return m, e

M_CAN = mat_can(); M_ALU = mat_alu('alu', 0.14); M_TAB = mat_alu('alu_tab', 0.24, rings=False)
M_WATER = mat_simple('water', Base_Color=(1, 1, 1, 1), Transmission_Weight=1.0, IOR=1.33, Roughness=0.0)
M_GLASS = mat_simple('glass', Base_Color=(1, 1, 1, 1), Transmission_Weight=1.0, IOR=1.5, Roughness=0.0)
M_BUBBLE = mat_simple('bubble', Base_Color=(1, 1, 1, 1), Transmission_Weight=1.0, IOR=0.75, Roughness=0.0)
M_INNER = mat_simple('inner', Base_Color=(0.03, 0.012, 0.004, 1), Roughness=0.25)
M_FLOOR = mat_simple('floor', Base_Color=(0.006, 0.005, 0.005, 1), Roughness=0.12)
M_BEER = mat_beer(); M_FOAM = mat_foam()


def shadow_clear(m, tint=(1, 1, 1, 1)):
    nt = m.node_tree; out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    src = out.inputs['Surface'].links[0].from_socket
    lp = nt.nodes.new('ShaderNodeLightPath'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); tr.inputs['Color'].default_value = tint
    mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lp.outputs['Is Shadow Ray'], mx.inputs['Fac']); nt.links.new(src, mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs['Surface'])
for _m, _t in ((M_GLASS, (0.96, 0.96, 0.96, 1)), (M_WATER, (1, 1, 1, 1)), (M_BUBBLE, (1, 1, 1, 1)), (M_BEER, (1.0, 0.82, 0.45, 1))):
    shadow_clear(_m, _t)


def bubble_glow(m, col=(1.0, 0.93, 0.75, 1), st=0.9):
    nt = m.node_tree; out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    src = out.inputs['Surface'].links[0].from_socket
    em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value = col; em.inputs['Strength'].default_value = st
    fr = nt.nodes.new('ShaderNodeFresnel'); fr.inputs['IOR'].default_value = 1.33
    mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(fr.outputs[0], mx.inputs['Fac'])
    nt.links.new(src, mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs['Surface'])
bubble_glow(M_BUBBLE, st=0.65)

# cyclorama: noisy emission, red -> amber controlled by node 'warm'
def mat_cyc():
    m, nt, out = new_mat('cyc'); N = nt.nodes; L = nt.links
    tc = N.new('ShaderNodeTexCoord'); no = N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 2.2; no.inputs['Detail'].default_value = 3
    L.new(tc.outputs['Object'], no.inputs['Vector'])
    cr = N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = 0.38; cr.color_ramp.elements[1].position = 0.72
    cr.color_ramp.elements[0].color = (0, 0, 0, 1); cr.color_ramp.elements[1].color = (1, 1, 1, 1)
    L.new(no.outputs['Fac'], cr.inputs['Fac'])
    warm = N.new('ShaderNodeValue'); warm.name = 'warm'; warm.outputs[0].default_value = 0.0
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    mix.inputs['A'].default_value = (0.55, 0.012, 0.02, 1); mix.inputs['B'].default_value = (1.0, 0.42, 0.06, 1)
    L.new(warm.outputs[0], mix.inputs['Factor'])
    mul = N.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1.0
    L.new(mix.outputs['Result'], mul.inputs['A']); L.new(cr.outputs['Color'], mul.inputs['B'])
    e = N.new('ShaderNodeEmission'); e.name = 'em'; e.inputs['Strength'].default_value = 0.6
    L.new(mul.outputs['Result'], e.inputs['Color']); L.new(e.outputs[0], out.inputs['Surface'])
    return m, warm, e
M_CYC, CYC_WARM, CYC_EM = mat_cyc()

# ---------------------------------------------------------------- can
can = empty('can_root')
LABEL_TOP = 0.158; LABEL_H = 0.150
prof_can = [(0.0008, 0.0105), (0.010, 0.0095), (0.018, 0.0065), (0.0235, 0.0022), (0.0262, 0.0003), (0.0285, 0.0006),
            (0.0310, 0.0028), (0.0325, 0.0065), (0.0330, 0.0105), (0.0330, 0.014)]
prof_can += [(0.0330, 0.014 + k * (0.148 - 0.014) / 40) for k in range(1, 41)]
prof_can += [(0.03285, 0.1505), (0.0322, 0.1540), (0.0312, 0.1575), (0.0302, 0.1605), (0.0297, 0.1625), (0.0297, 0.1648),
             (0.0302, 0.1662), (0.0303, 0.1673), (0.0299, 0.1682), (0.0291, 0.1686), (0.0285, 0.1680), (0.0283, 0.1665), (0.0282, 0.1645)]
def can_uv(r, z): return clamp((z - (LABEL_TOP - LABEL_H)) / LABEL_H)
def can_mi(p0, p1): return 1 if (p0[1] > 0.1640 and p1[1] > 0.1640) or (p0[1] < 0.0070 and p1[1] < 0.0070) else 0
can_body = lathe('can_body', prof_can, N=192, uvfun=can_uv, matidx=can_mi, parent=can)
can_body.data.materials.append(M_CAN); can_body.data.materials.append(M_ALU)

# opening (teardrop) on -Y side, lid with hole
open_pts = hull(circ(0, -0.0152, 0.0072, 40) + circ(0, -0.0088, 0.0040, 32))
lid = poly_curve('lid', [circ(0, 0, 0.02845, 128), open_pts], 0.0003, parent=can); lid.location = (0, 0, 0.1640)
lid.data.materials.append(M_ALU)
rivet = lathe('rivet', [(0.0005, 0.1650), (0.0022, 0.1650), (0.0026, 0.1655), (0.0024, 0.1656), (0.0005, 0.1657)], N=40, parent=can)
rivet.data.materials.append(M_ALU)
inner = poly_curve('inner', [circ(0, 0, 0.0282, 64)], 0.0002, parent=can); inner.location = (0, 0, 0.143)
inner.data.materials.append(M_INNER)
# panel hinged at the inner end of the opening
PANEL_HINGE = Vector((0, -0.0052, 0.1643))
panel_piv = empty('panel_piv', PANEL_HINGE, parent=can)
cen = (0.0, -0.0120)
panel_pts = [(cen[0] + (x - cen[0]) * 0.94, cen[1] + (y - cen[1]) * 0.94 - PANEL_HINGE.y) for (x, y) in open_pts]
panel = poly_curve('panel', [panel_pts], 0.00025, parent=panel_piv); panel.data.materials.append(M_ALU)
# tab
TAB_PIV = Vector((0, 0.0012, 0.1661))
tab_piv = empty('tab_piv', TAB_PIV, parent=can)
def stadium(y0, y1, w, n=24):
    r = w / 2; pts = []
    for k in range(n + 1): a = math.pi + math.pi * k / n; pts.append((r * math.cos(a), y0 + r + r * math.sin(a)))
    for k in range(n + 1): a = math.pi * k / n; pts.append((r * math.cos(a), y1 - r + r * math.sin(a)))
    return pts
tab_outer = [(x, y - TAB_PIV.y) for (x, y) in stadium(-0.0090, 0.0150, 0.0118)]
tab_hole = [(x, y - TAB_PIV.y) for (x, y) in stadium(0.0040, 0.0122, 0.0070)]
tab = poly_curve('tab', [tab_outer, tab_hole], 0.00022, bevel=0.00012, parent=tab_piv); tab.data.materials.append(M_TAB)

# condensation droplets (big + fine mist) parented to can
def sphere_template(u, v):
    vs = [(0, 0, -1)]
    for i in range(1, v):
        ph = -math.pi / 2 + math.pi * i / v
        for j in range(u): vs.append((math.cos(ph) * math.cos(2 * math.pi * j / u), math.cos(ph) * math.sin(2 * math.pi * j / u), math.sin(ph)))
    vs.append((0, 0, 1)); top = len(vs) - 1; fs = []
    for j in range(u): fs.append((0, 1 + (j + 1) % u, 1 + j))
    for i in range(v - 2):
        for j in range(u):
            a = 1 + i * u + j; b = 1 + i * u + (j + 1) % u
            fs.append((a, b, b + u, a + u))
    base = 1 + (v - 2) * u
    for j in range(u): fs.append((base + j, base + (j + 1) % u, top))
    return vs, fs

def droplets(name, n, smin, smax, power, seed, zr=(0.013, 0.149), segs=(10, 6)):
    rng = random.Random(seed); tv_, tf_ = sphere_template(*segs); nv = len(tv_)
    V = []; F = []
    for k in range(n):
        th = rng.uniform(0, 2 * math.pi); z = rng.uniform(*zr)
        s = smin + (smax - smin) * rng.random() ** power
        el = 1.0 + (0.45 * rng.random() if s > 0.0011 else 0.1 * rng.random())
        nrm = Vector((math.cos(th), math.sin(th), 0)); tv = Vector((-math.sin(th), math.cos(th), 0)); up = Vector((0, 0, 1))
        c = nrm * (0.0330 - s * 0.12) + up * z
        off = len(V)
        for (x, y, zz) in tv_:
            V.append(tuple(c + tv * (x * s) + up * (y * s * el) + nrm * (zz * s * 0.5)))
        F += [tuple(i + off for i in f) for f in tf_]
    me = D.meshes.new(name); me.from_pydata(V, [], F); me.update(); me.shade_smooth()
    ob = link(D.objects.new(name, me), can); ob.data.materials.append(M_WATER); return ob
tp('pre-drops')
drops_big = droplets('drops_big', 1500, 0.00035, 0.0024, 3.0, 11)
drops_fine = droplets('drops_fine', 5000, 0.00012, 0.00030, 1.0, 12, segs=(6, 4))
tp('drops')
run_drop = link(D.objects.new('run_drop', D.meshes.new('rd')), can)
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=1.0); bm.to_mesh(run_drop.data); bm.free()
run_drop.data.shade_smooth(); run_drop.data.materials.append(M_WATER)

# cold mist puff at the opening (volume)
mist = link(D.objects.new('mist', D.meshes.new('mist')), can)
bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0); bm.to_mesh(mist.data); bm.free()
mm, mnt, mout = new_mat('mist')
mtc = mnt.nodes.new('ShaderNodeTexCoord'); mno = mnt.nodes.new('ShaderNodeTexNoise'); mno.inputs['Scale'].default_value = 3.0; mno.inputs['Detail'].default_value = 4
mnt.links.new(mtc.outputs['Object'], mno.inputs['Vector'])
mgr = mnt.nodes.new('ShaderNodeTexGradient'); mgr.gradient_type = 'SPHERICAL'; mnt.links.new(mtc.outputs['Object'], mgr.inputs['Vector'])
mmul = mnt.nodes.new('ShaderNodeMath'); mmul.operation = 'MULTIPLY'; mnt.links.new(mno.outputs['Fac'], mmul.inputs[0]); mnt.links.new(mgr.outputs['Fac'], mmul.inputs[1])
MIST_DEN = mnt.nodes.new('ShaderNodeMath'); MIST_DEN.operation = 'MULTIPLY'; MIST_DEN.inputs[1].default_value = 0.0
mnt.links.new(mmul.outputs[0], MIST_DEN.inputs[0])
pv = mnt.nodes.new('ShaderNodeVolumePrincipled'); pv.inputs['Color'].default_value = (1, 1, 1, 1)
mnt.links.new(MIST_DEN.outputs[0], pv.inputs['Density']); mnt.links.new(pv.outputs[0], mout.inputs['Volume'])
mist.data.materials.append(mm)

# ---------------------------------------------------------------- glass + beer
glass_root = empty('glass_root')
GZ0 = 0.012; GZ1 = 0.165
def r_in(z): return 0.0285 + (0.0372 - 0.0285) * clamp((z - GZ0) / (GZ1 - GZ0))
prof_g = [(0.0008, 0.0), (0.024, 0.0), (0.0298, 0.0008), (0.0310, 0.0035), (0.0310, 0.010)]
prof_g += [(r_in(z) + 0.0025, z) for z in [0.012 + k * (0.163 - 0.012) / 30 for k in range(31)]]
prof_g += [(0.0400, 0.1645), (0.0392, 0.1652), (0.0380, 0.1650), (r_in(0.163) + 0.0003, 0.1638)]
prof_g += [(r_in(z), z) for z in [0.160 - k * (0.160 - 0.013) / 30 for k in range(31)]]
prof_g += [(0.026, 0.0122), (0.012, 0.0120), (0.0008, 0.0121)]
glass = lathe('glass', prof_g, N=160, parent=glass_root); glass.data.materials.append(M_GLASS)

LQ_K = 40; LQ_N = 96
def liquid_prof(h):
    h = max(h, GZ0 + 0.0006); zs = [GZ0 + 0.0004 + (h - GZ0 - 0.0004) * k / (LQ_K - 1) for k in range(LQ_K)]
    return [(0.0006, GZ0 + 0.0004)] + [(r_in(z) - 0.0003, z) for z in zs] + [(0.0006, h)]
liquid = lathe('liquid', liquid_prof(0.05), N=LQ_N, parent=glass_root); liquid.data.materials.append(M_BEER)
def foam_prof(h, ft):
    re = r_in(h) - 0.00025
    pr = [(0.0006, h + 0.0001)] + [(re * k / 6, h + 0.0001) for k in range(1, 7)]
    pr += [(r_in(h + ft * k / 6) - 0.00025, h + 0.0001 + ft * 0.85 * k / 6) for k in range(1, 7)]
    rt = r_in(h + ft) - 0.00025
    pr += [(rt * math.cos(0.5 * math.pi * k / 8), h + ft * (0.85 + 0.26 * math.sin(0.5 * math.pi * k / 8))) for k in range(1, 8)]
    pr += [(0.0006, h + ft * 1.11)]
    return pr
foam = lathe('foam', foam_prof(0.1, 0.02), N=LQ_N, parent=glass_root); foam.data.materials.append(M_FOAM)

# bubbles: vertex-instanced spheres
def bubble_system(name, n, radius):
    me = D.meshes.new(name); me.from_pydata([(0, 0, -1)] * n, [], []); host = link(D.objects.new(name, me), glass_root)
    host.instance_type = 'VERTS'
    sme = D.meshes.new(name + '_s'); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=radius)
    bm.to_mesh(sme); bm.free(); sme.shade_smooth(); sp = link(D.objects.new(name + '_s', sme), host); sp.data.materials.append(M_BUBBLE)
    return host
bub_s = bubble_system('bub_s', 4200, 0.00024); bub_b = bubble_system('bub_b', 300, 0.0006); bub_w = bubble_system('bub_w', 700, 0.00045)
bub_c = bubble_system('bub_c', 3600, 0.00030); bub_st = bubble_system('bub_st', 160, 0.00038)
bub_i = bubble_system('bub_i', 900, 0.00042); bub_t = bubble_system('bub_t', 1400, 0.00028)
rngb = random.Random(5)
BUB = {'bub_s': [(rngb.random(), rngb.uniform(0, 2 * math.pi), rngb.random(), rngb.uniform(0.025, 0.06)) for _ in range(4200)],
       'bub_b': [(rngb.random(), rngb.uniform(0, 2 * math.pi), rngb.random(), rngb.uniform(0.04, 0.08)) for _ in range(300)]}
CHAINS = [(rngb.uniform(0.55, 0.97) if k % 3 else rngb.uniform(0.05, 0.5), rngb.uniform(0, 2 * math.pi), rngb.uniform(0.03, 0.055), rngb.random()) for k in range(120)]
IMPB = [(rngb.random(), rngb.uniform(0, 2 * math.pi), rngb.random(), rngb.uniform(0.6, 1.6)) for _ in range(900)]
TRB = [(rngb.random(), rngb.uniform(0, 2 * math.pi), rngb.random() ** 2) for _ in range(1400)]
STB = [(rngb.random(), rngb.uniform(0, 2 * math.pi), rngb.random(), rngb.uniform(1.5, 3.0)) for _ in range(160)]
WALLB = [(rngb.uniform(0, 2 * math.pi), rngb.random(), rngb.uniform(0.6, 1.4)) for _ in range(700)]

# pour stream
ST_K = 48; ST_R = 14
st_me = D.meshes.new('stream')
sv = [(0, 0, 0)] * (ST_K * ST_R); sf = []
for k in range(ST_K - 1):
    for j in range(ST_R):
        j2 = (j + 1) % ST_R; sf.append((k * ST_R + j, k * ST_R + j2, (k + 1) * ST_R + j2, (k + 1) * ST_R + j))
st_me.from_pydata(sv, [], sf); st_me.shade_smooth()
stream = link(D.objects.new('stream', st_me)); stream.data.materials.append(M_BEER)

# ---------------------------------------------------------------- environment
cyc = lathe('cyc', [(1.6, -0.2), (1.6, 2.2)], N=96); cyc.data.materials.append(M_CYC)
cyc.data.flip_normals()
fl = D.meshes.new('floor'); fl.from_pydata([(-2, -2, 0), (2, -2, 0), (2, 2, 0), (-2, 2, 0)], [], [(0, 1, 2, 3)])
floor = link(D.objects.new('floor', fl)); floor.data.materials.append(M_FLOOR)
BOKEH = []
rk = random.Random(9)
bk_mats = [mat_emit('bk_red', (1.0, 0.05, 0.04), 8.0), mat_emit('bk_amber', (1.0, 0.45, 0.08), 6.0), mat_emit('bk_white', (1.0, 0.85, 0.7), 4.0)]
for k in range(70):
    a = rk.uniform(0, 2 * math.pi); d = rk.uniform(0.55, 1.3); z = rk.uniform(0.02, 0.6)
    me = D.meshes.new('bk'); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=6, radius=rk.uniform(0.004, 0.012))
    bm.to_mesh(me); bm.free(); ob = link(D.objects.new('bk%d' % k, me)); ob.location = (d * math.cos(a), d * math.sin(a), z)
    ob.data.materials.append(bk_mats[rk.choice([0, 0, 0, 1, 1, 2])][0]); ob.visible_shadow = False; ob.visible_diffuse = False
for o in (cyc,): o.visible_shadow = False

world = D.worlds.new('w'); sc.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.002, 0.0015, 0.0015, 1)

def area(name, size, size_y, color, energy):
    l = D.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size = size; l.size_y = size_y; l.color = color; l.energy = energy
    ob = link(D.objects.new(name, l)); ob.visible_camera = False; return ob
rimL = area('rimL', 0.035, 0.55, (1, 0.93, 0.88), 14)
rimR = area('rimR', 0.035, 0.55, (1, 0.93, 0.88), 14)
key = area('key', 0.16, 0.16, (1, 0.95, 0.9), 5)
fill = area('fill', 0.40, 0.40, (1, 0.92, 0.88), 4.0)
bl = D.lights.new('burst', 'POINT'); bl.shadow_soft_size = 0.004; bl.color = (1.0, 0.62, 0.22); bl.energy = 0
burst = link(D.objects.new('burst', bl), can); burst.location = (0, -0.012, 0.172); burst.visible_camera = False

cam_d = D.cameras.new('cam'); cam_d.sensor_fit = 'AUTO'; cam_d.sensor_width = 36; cam_d.clip_start = 0.005; cam_d.clip_end = 20
cam_d.dof.use_dof = True; cam_d.dof.aperture_blades = 7
cam = link(D.objects.new('cam', cam_d)); sc.camera = cam

# ---------------------------------------------------------------- animation model
T_CRACK = 3.0
H_END = 0.112
def h_of(t):
    if t < 4.0: return GZ0
    if t >= 7.5: return H_END
    p = clamp((t - 4.12) / 1.75); return GZ0 + 0.0005 + (H_END - GZ0 - 0.0005) * (1 - (1 - p) ** 1.5)
def ft_of(t):
    if t >= 7.5: return 0.026
    p = clamp((t - 4.12) / 1.75)
    if p < 0.03: return 0.0
    f = 0.0015 + 0.0325 * p ** 2.2
    return f - 0.008 * eio((t - 5.9) / 1.6)
def tilt_of(t): return math.radians(lerp(100, 132, eio((t - 4.0) / 1.9)))
MOUTH_L = Vector((0, -0.0195, 0.1650)); MOUTH_W = Vector((0, 0.030, 0.245))

def impact_xy(t, h):
    Rm = Matrix.Rotation(tilt_of(t), 3, 'X')
    d = (Rm @ Vector((0, -0.45, 1.0))).normalized(); v0 = d * 0.30
    A, B, Cq = -4.905, v0.z, MOUTH_W.z - (h + 0.0005)
    tau = (-B - math.sqrt(max(B * B - 4 * A * Cq, 0))) / (2 * A)
    P = MOUTH_W + v0 * tau + 0.5 * Vector((0, 0, -9.81)) * tau * tau
    return P.x, P.y

def shot(t):
    return 1 if t < 2.0 else 2 if t < 4.0 else 3 if t < 7.5 else 4

def cam_params(t):
    # returns center, R, phi, el, lens, fstop
    def s1(t):
        a = eo_expo(t / 0.5); q = clamp((t - 0.5) / 1.5)
        return ((0, 0, lerp(0.104, 0.090, a)), lerp(0.85, 0.19, a) - 0.035 * q, lerp(-128, -97, a) + 9 * q, lerp(14, 3, a), 85, 2.2)
    def lidp(t):
        q = clamp((t - 2.0) / 2.0)
        return ((0, -0.004, 0.163), 0.172 - 0.03 * eio((t - 2.4) / 1.6), lerp(-60, -47, q), 40, 60, 2.8)
    def s3a(t):
        a = eo_expo((t - 4.0) / 0.45); q = clamp((t - 4.45) / 1.45)
        return ((0, 0.004, lerp(0.135, 0.122, q)), lerp(0.60, 0.41, a) - 0.045 * q, -16 + 10 * clamp((t - 4) / 1.9), lerp(16, 6, a), 50, 4.0)
    def s3b(t):
        q = clamp((t - 6.2) / 1.3); h = h_of(t)
        return ((0, 0, h - 0.012), 0.150 - 0.018 * eio(q), lerp(-2, 22, clamp((t - 5.9) / 1.6)), 3, 85, 4.0)
    def s4(t):
        a = eo_expo((t - 7.5) / 0.5); q = clamp((t - 7.5) / 2.5)
        return ((0, 0.012, 0.098), lerp(0.17, 0.25, a) + 0.20 * eio((t - 7.9) / 2.1), -97 + 9 * q, lerp(2, 8, q), lerp(50, 46, q), 4.5)
    def blend(A, B, s):
        return (tuple(vlerp(A[0], B[0], s)), *[lerp(a, b, s) for a, b in zip(A[1:], B[1:])])
    if t < 2.0: return s1(t)
    if t < 4.0: return blend(s1(2.0), lidp(t), eio3((t - 2.0) / 0.45))
    if t < 5.9: return s3a(t)
    if t < 7.5: return blend(s3a(5.9), s3b(t), eio3((t - 5.9) / 0.35))
    return s4(t)

def orbit(c, R, phi, el):
    p, e = math.radians(phi), math.radians(el)
    return Vector((c[0] + R * math.cos(e) * math.cos(p), c[1] + R * math.cos(e) * math.sin(p), c[2] + R * math.sin(e)))

def can_xform(t):
    sh = shot(t)
    if sh <= 2: return Matrix.Identity(4)
    if sh == 3:
        R = Matrix.Rotation(tilt_of(t), 4, 'X'); T = MOUTH_W - (R @ MOUTH_L); return Matrix.Translation(T) @ R
    return Matrix.Translation((-0.046, 0.0, 0.0)) @ Matrix.Rotation(math.radians(6), 4, 'Z')

def tab_angle(t):
    if t < 2.72: return 0.0
    if t < 3.0: return math.radians(68) * eio((t - 2.72) / 0.28) ** 1.3
    if t < 3.25: return math.radians(68)
    if t < 3.65: return math.radians(lerp(68, 14, eio((t - 3.25) / 0.4)))
    return math.radians(14)
def panel_angle(t):
    if t < 2.98: return 0.0
    return math.radians(72) * eo_expo((t - 2.98) / 0.14)
def burst_of(t):
    if t < T_CRACK: return 0.0
    return math.exp(-(t - T_CRACK) / 0.32)
def warm_of(t):
    if t < T_CRACK: return 0.0
    if t < 4.0: return 0.85 * eio((t - T_CRACK) / 0.35)
    return 0.6 if t < 7.5 else 0.7

def subject(t):
    sh = shot(t)
    return Vector({1: (0, 0, 0.09), 2: (0, 0, 0.155), 3: (0, 0.01, 0.15), 4: (0, 0.012, 0.09)}[sh])

prev_eul = [Euler((0, 0, 0))]
def apply(t, kf=False):
    f = t * FPS
    c, R, phi, el, lens, fstop = cam_params(t)
    cpos = orbit(c, R, phi, el)
    look = Vector(c)
    if shot(t) == 1:  # look slightly at can surface
        look = Vector(c)
    q = (look - cpos).to_track_quat('-Z', 'Y'); e = q.to_euler('XYZ', prev_eul[0]); prev_eul[0] = e
    cam.location = cpos; cam.rotation_euler = e; cam_d.lens = lens; cam_d.dof.aperture_fstop = fstop
    sh = shot(t)
    # focus: nearest surface of subject toward camera
    hor = Vector((cpos.x - c[0], cpos.y - c[1], 0));
    hor = hor.normalized() if hor.length > 1e-6 else Vector((0, -1, 0))
    if sh == 1: fp = Vector((c[0], c[1], c[2])) + hor * 0.033
    elif sh == 2: fp = Vector((0, -0.010, 0.165))
    elif sh == 3 and t >= 5.9: fp = Vector((c[0], c[1], c[2])) + hor * (r_in(c[2]) - 0.0012)
    elif sh == 3: fp = Vector((0, 0.006, 0.175))
    else: fp = Vector((-0.046, 0, 0.09)) + hor * 0.033
    cam_d.dof.focus_distance = (fp - cpos).length
    # can
    can.matrix_world = can_xform(t)
    tab_piv.rotation_euler = (tab_angle(t) if sh <= 2 else math.radians(14), 0, 0)
    panel_piv.rotation_euler = (panel_angle(t) if sh <= 2 else math.radians(72), 0, 0)
    # running drop (shot 1 only)
    th = math.radians(-90 + 7.5)
    zz = 0.121 - 0.058 * clamp((t - 0.35) / 1.65) ** 1.7
    nrm = Vector((math.cos(th), math.sin(th), 0))
    run_drop.location = nrm * 0.0332 + Vector((0, 0, zz)); run_drop.scale = (0.0026, 0.0026, 0.0036)
    run_drop.rotation_euler = (0, 0, th - math.pi / 2)
    run_drop.hide_render = sh != 1
    # mist puff
    b = burst_of(t)
    mist.location = Vector((0, -0.013, 0.170 + 0.012 * clamp((t - T_CRACK) / 0.8)))
    s = 0.006 + 0.020 * clamp((t - T_CRACK) / 0.9) ** 0.6; mist.scale = (s, s, s * 1.2)
    MIST_DEN.inputs[1].default_value = 18.0 * (math.exp(-(t - T_CRACK) / 0.45) if t >= T_CRACK else 0.0) * (1.0 if sh == 2 else 0.0)
    mist.hide_render = not (sh == 2 and t >= T_CRACK)
    burst.data.energy = 0.5 * b if sh == 2 else 0.0
    # glass
    glass_root.location = (0, 0, 0) if sh == 3 else (0.048, 0.030, 0)
    for o in (glass, liquid, foam, bub_s, bub_b, bub_w, bub_c, bub_t): o.hide_render = sh <= 2
    bub_w.hide_render = not (sh == 3 and t >= 5.9)
    bub_s.hide_render = not (sh == 3 and t >= 5.9)
    # environment colour
    w = warm_of(t)
    CYC_WARM.outputs[0].default_value = w
    CYC_EM.inputs['Strength'].default_value = (0.55 + 1.8 * b) if sh <= 2 else (1.1 if sh == 3 else 1.25)
    # lights follow camera
    sub = subject(t); fwd = Vector((sub.x - cpos.x, sub.y - cpos.y, 0)).normalized(); side = fwd.cross(Vector((0, 0, 1)))
    up = Vector((0, 0, 1))
    def aim(ob, pos):
        ob.location = pos; ob.rotation_euler = (sub - pos).to_track_quat('-Z', 'Y').to_euler()
    aim(rimL, sub + fwd * 0.22 - side * 0.17 + up * 0.05)
    aim(rimR, sub + fwd * 0.22 + side * 0.17 + up * 0.05)
    aim(key, sub - fwd * 0.02 + side * 0.22 + up * 0.26)
    aim(fill, sub - fwd * 0.30 - side * 0.12 + up * 0.06)
    warmc = Vector((1, 0.93, 0.88)).lerp(Vector((1, 0.72, 0.42)), w)
    for o in (rimL, rimR): o.data.color = warmc; o.data.energy = 14 * (1 + 0.8 * b)
    key.data.energy = (5.0 if sh == 1 else 3.2) if sh <= 2 else 6.0
    fill.data.energy = 4.0 if sh <= 2 else 2.0
    fill.data.size = 0.40 if sh <= 2 else 0.14; fill.data.size_y = fill.data.size
    if kf:
        for ob, paths in ((cam, ('location', 'rotation_euler')), (can, ('location', 'rotation_euler')), (tab_piv, ('rotation_euler',)),
                          (panel_piv, ('rotation_euler',)), (run_drop, ('location',)), (rimL, ('location', 'rotation_euler')),
                          (rimR, ('location', 'rotation_euler')), (key, ('location', 'rotation_euler')), (fill, ('location', 'rotation_euler'))):
            for p in paths: ob.keyframe_insert(p, frame=f)
        cam_d.keyframe_insert('lens', frame=f)

def update_meshes(t):
    sh = shot(t)
    h = h_of(t); ft = ft_of(t)
    liquid.hide_render = sh <= 2 or h < GZ0 + 0.002
    liquid.data.vertices.foreach_set('co', lathe_coords(liquid_prof(h), LQ_N)); liquid.data.update()
    foam.hide_render = sh <= 2 or ft < 0.001
    fc = lathe_coords(foam_prof(h, max(ft, 0.001)), LQ_N)
    ftt = max(ft, 0.001); zc = h + ftt * 0.5; amp = 0.18 * ftt + 0.0006
    pouring = sh == 3 and 4.04 <= t <= 5.95
    ix, iy = impact_xy(t, h) if pouring else (0.0, 0.0)
    pour_w = (1 - clamp((t - 5.6) / 0.4)) if pouring else 0.0
    for i in range(0, len(fc), 3):
        x, y, z = fc[i:i + 3]
        n = mnoise.noise(Vector((x * 150, y * 150, t * 1.3))) + 0.35 * mnoise.noise(Vector((x * 380, y * 380, t * 2.0 + 5)))
        if z > zc:
            w = clamp((z - zc) / (ftt * 0.6))
            mound = pour_w * 0.006 * math.exp(-((x - ix) ** 2 + (y - iy) ** 2) / (2 * 0.011 ** 2))
            fc[i + 2] = z + amp * w * n + mound * w
        elif z < h + 0.0003:
            nb = mnoise.noise(Vector((x * 90, y * 90, t * 0.8 + 11)))
            fc[i + 2] = z - (0.5 + 0.5 * nb) * (0.0010 + 0.06 * ftt)
    foam.data.vertices.foreach_set('co', fc); foam.data.update()
    # bubbles
    for host in (bub_s, bub_b):
        co = []
        top = h - 0.0015
        for (rr, a, ph, v) in BUB[host.name]:
            L = top - (GZ0 + 0.002)
            if L < 0.004 or sh <= 2: co += [0, 0, -1]; continue
            z = GZ0 + 0.002 + ((ph * L + v * t) % L)
            rad = (r_in(z) - 0.0015) * math.sqrt(rr)
            wob = 0.0004 * math.sin(30 * t + a * 7)
            co += [rad * math.cos(a) + wob, rad * math.sin(a), z]
        host.data.vertices.foreach_set('co', co); host.data.update()
    co = []
    L = (h - 0.0015) - (GZ0 + 0.002)
    macro = sh == 3 and t >= 5.9
    for ci, (rr, a, v, ph) in enumerate(CHAINS):
        for k in range(30):
            if L < 0.004 or sh <= 2 or (not macro and ci % 6): co += [0, 0, -1]; continue
            pass
            z = GZ0 + 0.002 + (((k / 30.0) + ph) * L + v * t) % L
            rad = (r_in(z) - 0.0012) * math.sqrt(rr)
            co += [rad * math.cos(a) + 0.00025 * math.sin(25 * z + ci), rad * math.sin(a), z]
    bub_c.data.vertices.foreach_set('co', co); bub_c.data.update()
    # entrained cloud below the stream impact
    co = []
    for (rr, a, ph, sp) in IMPB:
        if not pouring or h < GZ0 + 0.006: co += [0, 0, -1]; continue
        life = (ph + sp * t * 1.7) % 1.0
        depth = (h - GZ0 - 0.002) * min(1.0, 0.9) * (1 - life) ** 1.4
        spread = 0.004 + 0.016 * life
        x = ix + spread * math.sqrt(rr) * math.cos(a); y = iy + spread * math.sqrt(rr) * math.sin(a)
        rad = math.hypot(x, y); lim = r_in(h - depth) - 0.0012
        if rad > lim: x *= lim / rad; y *= lim / rad
        co += [x, y, h - 0.0008 - depth * pour_w]
    bub_i.data.vertices.foreach_set('co', co); bub_i.data.update()
    # dense band of bubbles just below the foam
    co = []
    for (rr, a, dz) in TRB:
        if sh <= 2 or ft < 0.002: co += [0, 0, -1]; continue
        z = h - 0.0002 - dz * (0.004 + 0.1 * ft) + 0.0003 * math.sin(9 * t + a * 5)
        rad = (r_in(z) - 0.0006) * math.sqrt(rr)
        co += [rad * math.cos(a), rad * math.sin(a), z]
    bub_t.data.vertices.foreach_set('co', co); bub_t.data.update()
    co = []
    for (a, zz, sc_) in WALLB:
        z = GZ0 + 0.003 + zz * (h - GZ0 - 0.006)
        if sh <= 2 or h < GZ0 + 0.01: co += [0, 0, -1]; continue
        rad = r_in(z) - 0.00075
        co += [rad * math.cos(a), rad * math.sin(a), z]
    bub_w.data.vertices.foreach_set('co', co); bub_w.data.update()
    # stream
    on = sh == 3 and 4.04 <= t <= 5.92
    stream.hide_render = not on
    co = [0.0] * (ST_K * ST_R * 3)
    if on:
        Rm = Matrix.Rotation(tilt_of(t), 3, 'X')
        d = (Rm @ Vector((0, -0.45, 1.0))).normalized(); v0 = d * 0.30; g = Vector((0, 0, -9.81))
        P0 = MOUTH_W
        zt = GZ0 + 0.0005 + h  # land at liquid surface (glass at origin)
        zt = h + 0.0005
        # time to reach zt: P0.z + v0.z*tau - 4.905 tau^2 = zt
        A, B, Cq = -4.905, v0.z, P0.z - zt
        tau_end = (-B - math.sqrt(B * B - 4 * A * Cq)) / (2 * A)
        grow = clamp((t - 4.04) / 0.12); fade = 1 - clamp((t - 5.62) / 0.30)
        rs = 0.0042 * (0.25 + 0.75 * fade) if fade > 0 else 0.0
        for k in range(ST_K):
            u = k / (ST_K - 1); tau = tau_end * u * grow
            P = P0 + v0 * tau + 0.5 * g * tau * tau
            P.x += 0.0005 * math.sin(40 * t + 25 * u) * u
            dv = (v0 + g * tau).normalized()
            n1 = dv.cross(Vector((1, 0, 0))).normalized(); n2 = dv.cross(n1).normalized()
            r = rs * (1 - 0.38 * u) * (1 + 0.06 * math.sin(55 * t - 30 * u))
            for j in range(ST_R):
                a = 2 * math.pi * j / ST_R; q = P + (n1 * math.cos(a) + n2 * math.sin(a)) * r
                i3 = (k * ST_R + j) * 3; co[i3:i3 + 3] = [q.x, q.y, q.z]
    stream.data.vertices.foreach_set('co', co); stream.data.update()
    bco = []
    for (u0, a, rr, sp) in STB:
        if not on or rs <= 0: bco += [0, 0, -1]; continue
        u = (u0 + sp * t) % 1.0; kf_ = u * (ST_K - 1); k0 = int(kf_); k1 = min(k0 + 1, ST_K - 1); w = kf_ - k0
        cx = cy = cz = 0.0
        for j in range(ST_R):
            for kk, ww in ((k0, 1 - w), (k1, w)):
                i3 = (kk * ST_R + j) * 3; cx += co[i3] * ww; cy += co[i3 + 1] * ww; cz += co[i3 + 2] * ww
        cx /= ST_R; cy /= ST_R; cz /= ST_R
        r = rs * (1 - 0.38 * u) * 0.6 * math.sqrt(rr)
        bco += [cx + r * math.cos(a), cy + r * math.sin(a), cz]
    bub_st.data.vertices.foreach_set('co', bco); bub_st.data.update()
    bub_st.hide_render = not on

# ---------------------------------------------------------------- render settings
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
pct = int(os.environ.get('RES', '100'))
sc.render.resolution_x = 1080; sc.render.resolution_y = 1920; sc.render.resolution_percentage = pct
sc.render.fps = FPS; sc.frame_start = 0; sc.frame_end = NF - 1
cy = sc.cycles
cy.samples = int(os.environ.get('SPP', '24')); cy.use_adaptive_sampling = True; cy.adaptive_threshold = 0.03; cy.adaptive_min_samples = 8
cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.time_limit = float(os.environ.get('TLIM', '0'))
cy.max_bounces = 12; cy.diffuse_bounces = 2; cy.glossy_bounces = 4; cy.transmission_bounces = 12; cy.volume_bounces = 1; cy.transparent_max_bounces = 8
cy.caustics_reflective = False; cy.caustics_refractive = False; cy.blur_glossy = 0.6; cy.sample_clamp_indirect = 6.0
sc.render.use_motion_blur = os.environ.get('MB', '1') == '1'; sc.render.motion_blur_shutter = 0.5
sc.render.use_persistent_data = True
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_depth = '16'
sc.view_settings.view_transform = 'AgX'
for lk in ('AgX - Medium High Contrast', 'Medium High Contrast'):
    try: sc.view_settings.look = lk; break
    except Exception: pass

tp('prebake')
# bake transform keyframes for motion blur
bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
for fr in range(-1, NF + 1):
    apply(fr / FPS, kf=True)

tp('baked')
def render(frames, outdir):
    os.makedirs(outdir, exist_ok=True)
    for fr in frames:
        t = fr / FPS
        sc.frame_set(fr)
        apply(t)
        update_meshes(t)
        sc.render.filepath = os.path.join(outdir, 'f%04d.png' % fr)
        bpy.ops.render.render(write_still=True)
        print('DONE_FRAME', fr, flush=True)

if __name__ == '__main__':
    args = sys.argv[1:]
    if args:
        if args[0] == 'list':
            frames = [int(x) for x in args[1].split(',')]
        else:
            a, b = int(args[0]), int(args[1]); st = int(args[2]) if len(args) > 2 else 1
            frames = list(range(a, b + 1, st))
        render(frames, os.environ.get('OUT', os.path.join(HERE, 'frames')))
