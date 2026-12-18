"""MILE NINE, the Eyeshine template: 60 s narrated horror short, 9:16, 24 fps. A Poly Haven pine forest at night (fog,
moonlight shafts), the MakeHuman man as a silhouette (never his face), the undead bear as two glowing eyes in the fog,
his SUV with headlights, a dome tent, a campfire, a flashlight beam and a grey spring dawn for the ending. Every cut is
timed from the narration (data/narration.sentences.json + data/words.json). Read reference/build-guide.md before
changing it for a new story.

  node <skill>/scripts/es.mjs build <project> [--draft]   ->  scene.blend + data/shots.json
"""
import sys, os, math, random, json
# the Eyeshine skill sets ESHINE_SKILL / ESHINE_ASSETS (node scripts/es.mjs build <project>)
SK = os.environ.get("ESHINE_SKILL") or os.path.expanduser("~/.claude/skills/eyeshine")
ASSETS = os.environ.get("ESHINE_ASSETS") or os.path.join(os.path.expanduser("~"), ".cache", "eyeshine", "assets")
sys.path.insert(0, os.path.join(SK, "blender"))
P = os.path.dirname(os.path.abspath(__file__))
os.environ["BS_ASSETS"] = ASSETS
import bpy, bmesh, bs, lib
from mathutils import Vector, Matrix, noise

random.seed(9)
FPS = 24
DRAFT = "--draft" in sys.argv
PH = os.path.join(ASSETS, "polyhaven")
W_, H_ = 1080, 1920

# ------------------------------------------------------------------ timing from the narration
SEN = json.load(open(os.path.join(P, "data", "narration.sentences.json"), encoding="utf-8"))["sentences"]
WORDS = json.load(open(os.path.join(P, "data", "words.json"), encoding="utf-8"))


def s(i): return SEN[i]["start"]
def e(i): return SEN[i]["end"]


def w(i, word):
    for x in WORDS:
        if s(i) - 0.4 <= x["s"] <= e(i) + 0.2 and x["w"].strip(".,!?").lower().replace("'", "") == word:
            return x["s"]
    raise KeyError((i, word))


def F(t): return int(round(t * FPS)) + 1


SHOTS = [("A1", 0.0), ("A2", s(2) - 0.2), ("A3", s(4) - 0.25), ("A4", s(5) - 0.25), ("A5", s(6) - 0.25),
         ("A6", s(7) - 0.35), ("A7", s(8) - 0.3), ("A8", s(9) - 0.35), ("A9", s(10) - 0.25),
         ("A10", s(11) - 0.3), ("A11", s(12) - 0.35), ("A12", s(14) - 0.3), ("A13", s(15) - 0.3),
         ("A15", w(16, "closer") - 0.04), ("A16", s(18) - 0.35), ("A17", s(19) - 0.15), ("A18", s(20) - 0.4)]
SF = {k: (1 if t == 0 else F(t)) for k, t in SHOTS}
ORDER = [k for k, _ in SHOTS]
END = F(e(20) + 0.65)                       # last rendered frame; the edit holds black to 60 s
N = END
def nxt(k): i = ORDER.index(k); return SF[ORDER[i + 1]] if i + 1 < len(ORDER) else END + 1
print("[timing]", SF, "end", END)

# ------------------------------------------------------------------ layout (metres, top view: +y = into the woods)
M = Vector((1.4, -2.2, 0.0))            # the man
B = Vector((-4.0, 30.0, 0.0))           # the thing, forty yards out
FWD = (B - M); FWD.z = 0; FWD.normalize()
RGT = Vector((FWD.y, -FWD.x, 0.0))
def MF(dx, dy, z=0.0): return M + RGT * dx + FWD * dy + Vector((0, 0, z))
CAR = Vector((-1.8, 3.8, 0.0))          # the old covered car at the end of the road
CAR2 = Vector((-5.2, 0.0, 0.0))         # where he parks
FIRE = MF(1.5, 0.6)
TENT = MF(2.7, -1.7)
B2 = Vector((-3.7, 7.6, 0.0))           # closer: right behind the old car
YAW_M = 180 + math.degrees(math.atan2(-FWD.x, FWD.y))
FOG = 0.02


def xc(y):
    return -2.0 + 3.0 * math.sin(y / 30.0)


def track_dist(x, y):
    if y > 7.0:
        return 99.0
    return abs(x - xc(y)) / math.sqrt(1 + (0.1 * math.cos(y / 30.0)) ** 2)


KEEP = [(M, 1.0), (CAR, 2.0), (CAR2, 2.0), (FIRE, 1.0), (TENT, 1.6), (B, 1.0), (B2, 1.0)]


def ground_h(x, y):
    hgt = 0.9 * noise.noise(Vector((x / 26.0, y / 26.0, 0.3))) + 0.28 * noise.noise(Vector((x / 7.0, y / 7.0, 1.7)))
    p = Vector((x, y, 0))
    d = min([track_dist(x, y)] + [(p - c).length - r for c, r in KEEP + [(B3, 1.0)]])
    return hgt * lib.smooth(2.0, 9.0, d) + (-0.04 if track_dist(x, y) < 1.6 else 0.0)


# ------------------------------------------------------------------ his drive in (spline through waypoints)
WP = [Vector((xc(y), y, 0)) for y in (-58, -44, -30, -18)] + [Vector((xc(-9) - 0.2, -9, 0)), Vector((-4.3, -4.6, 0)),
                                                          Vector((-5.9, -1.9, 0)), CAR2]


def catmull(pts, n=40):
    out = []
    P_ = [pts[0] + (pts[0] - pts[1])] + pts + [pts[-1] + (pts[-1] - pts[-2])]
    for i in range(1, len(P_) - 2):
        p0, p1, p2, p3 = P_[i - 1], P_[i], P_[i + 1], P_[i + 2]
        for k in range(n):
            t = k / n
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(pts[-1].copy())
    return out


DRIVE = catmull(WP)
DL = [0.0]
for a, b in zip(DRIVE, DRIVE[1:]):
    DL.append(DL[-1] + (b - a).length)
STOP = F(s(3) + 0.1)                      # he stops as the line lands on the car


def drive_at(f):
    """position + heading of his SUV at frame f: steady speed, easing to a stop at STOP"""
    u = min(1.0, max(0.0, (f - 1) / (STOP - 1)))
    k = 0.72                                # fraction of the time at full speed
    v = 1.0 / (k + (1 - k) / 2)             # area under speed curve = 1
    d = v * u if u < k else v * k + v * (u - k) - v * (u - k) ** 2 / (2 * (1 - k))
    d *= DL[-1]
    i = max(0, min(len(DL) - 2, next((j for j in range(len(DL) - 1) if DL[j + 1] >= d), len(DL) - 2)))
    t = (d - DL[i]) / max(1e-6, DL[i + 1] - DL[i])
    p = DRIVE[i].lerp(DRIVE[i + 1], t)
    a, b = DRIVE[max(0, i - 2)], DRIVE[min(len(DRIVE) - 1, i + 3)]
    hd = math.atan2(-(b - a).x, (b - a).y)  # yaw with the car's +y nose
    return p, hd


# ------------------------------------------------------------------ cameras (defined before the forest so it keeps them clear)
def faceP(): return MF(0.0, 0.03, 1.74)


CAMS = {}   # name: dict(lens=, keys=[(frame, loc, aim)], fstop=, shake=, lens_keys=)
def CAM(name, lens, keys, fstop=None, shake=0.004, lens_keys=None):
    CAMS[name] = dict(lens=lens, keys=keys, fstop=fstop, shake=shake, lens_keys=lens_keys)


car_at = lambda f: drive_at(f)[0]
f1, f2 = SF["A1"], nxt("A1") - 1
CAM("A1", 24, [(f1, car_at(f1) + Vector((-2.0, -19.0, 24.0)), car_at(f1) + Vector((0, 11, 0))),
               (f2, car_at(f2) + Vector((-1.4, -13.0, 13.5)), car_at(f2) + Vector((0.3, 10, 0)))], shake=0.015)
f1, f2 = SF["A2"], nxt("A2") - 1
CAM("A2", 26, [(f1, car_at(f1) + Vector((0.5, -6.2, 1.25)), Vector((-2.6, 4.0, 1.0))),
               (f2, Vector((-3.9, -9.2, 1.45)), Vector((-2.4, 4.0, 0.95)))], shake=0.006)
CAM("A3", 42, [(SF["A3"], CAR + Vector((-2.3, -3.9, 2.05)), CAR + Vector((-0.1, -0.5, 1.15))),
               (nxt("A3") - 1, CAR + Vector((-2.0, -3.3, 1.95)), CAR + Vector((-0.1, -0.3, 1.15)))], fstop=3.2, shake=0.003)
CAM("A4", 24, [(SF["A4"], CAR2 + Vector((2.2, 0.2, 1.65)), CAR + Vector((0.3, 0.8, 0.9))),
               (nxt("A4") - 1, CAR2 + Vector((2.3, 0.15, 1.65)), MF(1.5, -0.3, 0.6))], shake=0.006)
CAM("A5", 24, [(SF["A5"], MF(3.6, -6.2, 2.2), MF(-1.6, 3.2, 1.0)),
               (nxt("A5") - 1, MF(3.2, -5.4, 2.05), MF(-1.6, 3.2, 1.0))], shake=0.005)
# Eyeshine: never his face. A6 low behind-left: his black shape against the fire, which he is looking at
CAM("A6", 35, [(SF["A6"], MF(-1.3, -2.4, 1.15), MF(0.9, 0.8, 1.05)), (nxt("A6") - 1, MF(-1.1, -2.1, 1.12), MF(0.9, 0.8, 1.05))],
    fstop=4.0, shake=0.003)
CAM("A7", 40, [(SF["A7"], MF(-0.1, 0.7, 1.72), MF(-2.5, 12.0, 1.6)), (nxt("A7") - 1, MF(-0.1, 0.85, 1.72), MF(-2.5, 12.0, 1.6))],
    shake=0.002)
# A8 close behind his right shoulder, focused on the old car: his head is a soft dark shape that whips to it
_cu = MF(-2.17, 6.44) - M; _cu.z = 0; _cu.normalize(); _cp = Vector((_cu.y, -_cu.x, 0))
CAM("A8", 40, [(SF["A8"], M - _cu * 1.35 + _cp * 0.25 + Vector((0, 0, 1.74)), CAR + Vector((0, 0, 1.0))),
               (nxt("A8") - 1, M - _cu * 1.2 + _cp * 0.23 + Vector((0, 0, 1.74)), CAR + Vector((0, 0, 1.0)))],
    fstop=2.8, shake=0.004)
CAM("A9", 30, [(SF["A9"], MF(0.44, -1.30, 1.86), MF(-1.6, 10.0, 1.35)), (nxt("A9") - 1, MF(0.42, -1.10, 1.85), MF(-1.6, 10.0, 1.35))],
    fstop=4.0, shake=0.004)
# A10 / A12 long lens and A11 over the shoulder aim at the eyes (filled in once the bear exists)
# A13 over his left shoulder at the eyes: he turns his head away, the eyes stay in frame (re-aimed at the real eyes later)
CAM("A13", 50, [(SF["A13"], MF(-0.20, -1.65, 1.80), B + Vector((0, 0, 1.2))), (nxt("A13") - 1, MF(-0.18, -1.45, 1.79), B + Vector((0, 0, 1.2)))],
    fstop=2.8, shake=0.004)
CAM("A16", 20, [(SF["A16"], Vector((5.2, -9.2, 3.4)), Vector((-3.2, 2.2, 0.4))),
                (nxt("A16") - 1, Vector((4.6, -8.4, 3.2)), Vector((-3.2, 2.2, 0.4)))], shake=0.003)
CAM("A17", 30, [(SF["A17"], Vector((1.6, -5.6, 1.45)), Vector((-3.4, 1.9, 0.85))),
                (nxt("A17") - 1, Vector((1.3, -5.1, 1.45)), Vector((-3.4, 1.9, 0.85)))], shake=0.003)
A18_A, A18_B = Vector((0.4, -4.4, 1.42)), Vector((-1.4, -3.1, 1.40))
A18_AIM = CAR2 + Vector((0, 0, 1.05))
_d = (A18_AIM - A18_B); _d.z = 0; _d.normalize()
B3 = CAR2 + _d * 11.0 + Vector((-_d.y, _d.x, 0)) * 1.6     # in the trees behind his car, a little to the side
CAM("A18", 32, [(SF["A18"], A18_A, A18_AIM), (END, A18_B, A18_AIM)], shake=0.003)


def cam_pts():
    pts = []
    for c in CAMS.values():
        ks = c["keys"]
        for (fa, a, _), (fb, b, _) in zip(ks, ks[1:]):
            for i in range(8):
                pts.append(a.lerp(b, i / 8))
        pts.append(ks[-1][1])
    return pts


def sight(p, a, b, r):
    ab = b - a; ab.z = 0
    t = max(0, min(1, (p - a).dot(ab) / max(1e-6, ab.length_squared)))
    q = a + ab * t; q.z = 0
    return (p - q).length < r


# ------------------------------------------------------------------ scene, look
bs.reset()
sc = bs.setup(frames=N, fps=FPS, w=W_, h=H_, samples=16 if DRAFT else 24, transparent=False,
              motion_blur=False, raytrace=False, look="AgX - Base Contrast", exposure=0.5)
ee = sc.eevee
ee.volumetric_tile_size = "8"; ee.volumetric_samples = 48; ee.volumetric_sample_distribution = 0.85
ee.volumetric_start = 0.1; ee.volumetric_end = 160.0
ee.use_volumetric_shadows = True; ee.volumetric_shadow_samples = 16
ee.use_fast_gi = False; ee.shadow_ray_count = 1; ee.shadow_step_count = 6
ee.shadow_resolution_scale = 0.75
ee.clamp_volume_direct = 0.0
LIB = bs.coll("_library")
bpy.context.view_layer.layer_collection.children["_library"].exclude = True


def variants(blend, keep):
    out = {}
    for o in bs.append(blend, "objects", keep):
        if o.type != "MESH":
            continue
        c = bpy.data.collections.new("V_" + o.name)
        LIB.children.link(c)
        c.objects.link(o)
        o.parent = None
        o.location, o.rotation_euler = (0, 0, 0), (0, 0, 0)
        out[o.name] = c
    return out


def inst(col, loc, yaw=0.0, scale=1.0, parent_col=None, name=None, tilt=(0, 0)):
    o = bpy.data.objects.new(name or col.name[2:], None)
    o.instance_type, o.instance_collection = "COLLECTION", col
    o.location = loc
    o.rotation_euler = (math.radians(tilt[0]), math.radians(tilt[1]), math.radians(yaw))
    o.scale = (scale,) * 3
    (parent_col or bpy.context.scene.collection).objects.link(o)
    return o


def hold(target, path, f, before, after, index=-1):
    """instant change at frame f (key the old value at f-1, the new one at f)"""
    for fr, v in ((f - 1, before), (f, after)):
        if index >= 0:
            getattr(target, path)[index] = v
        else:
            setattr(target, path, v)
        target.keyframe_insert(path, frame=fr, index=index)


def keyv(target, path, f, v):
    setattr(target, path, v)
    target.keyframe_insert(path, frame=f)


def linear(idblock):
    ad = idblock.animation_data
    if ad and ad.action:
        for fc in bs._fcurves(ad.action):
            for k in fc.keyframe_points:
                k.interpolation = "LINEAR"


# ------------------------------------------------------------------ ground
def ground():
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=220, y_subdivisions=220, size=220, location=(0, 10, 0))
    g = bpy.context.object; g.name = "Ground"
    tr = g.data.attributes.new("track", "FLOAT", "POINT")
    for v in g.data.vertices:
        wv = g.matrix_world @ v.co
        v.co.z = ground_h(wv.x, wv.y)
        tr.data[v.index].value = (1.0 - lib.smooth(1.1, 2.4, track_dist(wv.x, wv.y))) * (1 - lib.smooth(3.0, 6.5, wv.y))
    for p in g.data.polygons:
        p.use_smooth = True
    m = bpy.data.materials.new("ForestFloor"); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (0.42, 0.42, 0.42)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    def img(path, non_color=False):
        n = nt.nodes.new("ShaderNodeTexImage"); n.image = bpy.data.images.load(path, check_existing=True)
        if non_color:
            n.image.colorspace_settings.name = "Non-Color"
        nt.links.new(mp.outputs["Vector"], n.inputs["Vector"])
        return n
    fl = os.path.join(PH, "forest_leaves_02", "textures"); md = os.path.join(PH, "brown_mud_leaves_01", "textures")
    a_d = img(os.path.join(fl, "forest_leaves_02_diffuse_2k.jpg")); a_n = img(os.path.join(fl, "forest_leaves_02_nor_gl_2k.exr"), True)
    a_r = img(os.path.join(fl, "forest_leaves_02_rough_2k.jpg"), True)
    b_d = img(os.path.join(md, "brown_mud_leaves_01_diff_2k.jpg")); b_n = img(os.path.join(md, "brown_mud_leaves_01_nor_gl_2k.exr"), True)
    b_r = img(os.path.join(md, "brown_mud_leaves_01_rough_2k.exr"), True)
    at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_name = "track"
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 0.6; nz.inputs["Detail"].default_value = 6
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    fac = nt.nodes.new("ShaderNodeMapRange"); fac.inputs["From Min"].default_value = 0.25; fac.inputs["From Max"].default_value = 0.75
    mulf = nt.nodes.new("ShaderNodeMath"); mulf.operation = "MULTIPLY"
    nt.links.new(at.outputs["Fac"], mulf.inputs[0]); nt.links.new(nz.outputs["Fac"], mulf.inputs[1])
    addf = nt.nodes.new("ShaderNodeMath"); addf.operation = "MULTIPLY_ADD"
    nt.links.new(at.outputs["Fac"], addf.inputs[0]); addf.inputs[1].default_value = 0.6; nt.links.new(mulf.outputs[0], addf.inputs[2])
    nt.links.new(addf.outputs[0], fac.inputs["Value"])
    def mix(x, y, kind="RGBA"):
        n = nt.nodes.new("ShaderNodeMix"); n.data_type = kind; n.clamp_factor = True
        nt.links.new(fac.outputs[0], n.inputs["Factor"])
        nt.links.new(x, n.inputs["A"] if kind == "RGBA" else n.inputs[2]); nt.links.new(y, n.inputs["B"] if kind == "RGBA" else n.inputs[3])
        return n.outputs["Result"]
    col = mix(a_d.outputs["Color"], b_d.outputs["Color"])
    dark = nt.nodes.new("ShaderNodeMix"); dark.data_type = "RGBA"; dark.blend_type = "MULTIPLY"
    dark.inputs["Factor"].default_value = 1.0; dark.inputs["B"].default_value = bs.lin("#8C8C80")
    nt.links.new(col, dark.inputs["A"]); nt.links.new(dark.outputs["Result"], b.inputs["Base Color"])
    nt.links.new(mix(a_r.outputs["Color"], b_r.outputs["Color"]), b.inputs["Roughness"])
    nmap = nt.nodes.new("ShaderNodeNormalMap"); nmap.inputs["Strength"].default_value = 1.2
    nt.links.new(mix(a_n.outputs["Color"], b_n.outputs["Color"]), nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], b.inputs["Normal"])
    bs.assign(g, m)
    return g


# ------------------------------------------------------------------ forest
FAR = {}
CPTS = None
SIGHTS = None


def blocked(x, y, r_tree):
    p = Vector((x, y, 0))
    if track_dist(x, y) < 2.4 + r_tree * 0.2:
        return True
    for c, r in ((M, 5.0), (CAR, 5.0), (CAR2, 5.0), (FIRE, 3.0), (TENT, 3.6), (B, 3.2), (B2, 3.0), (B3, 2.6)):
        if (p - c).length < r:
            return True
    for a, b, rr in SIGHTS:
        if sight(p, a, b, rr):
            return True
    for q in CPTS:
        if q.z < 26 and (Vector((q.x, q.y, 0)) - p).length < (2.6 if q.z > 6 else 1.5):
            return True
    return False


def decimated(col, ratio):
    src = col.objects[0]
    mod = src.modifiers.new("Dec", "DECIMATE"); mod.ratio = ratio; mod.use_collapse_triangulate = False
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(src.evaluated_get(dg))
    src.modifiers.remove(mod)
    o = bpy.data.objects.new(src.name + "_far", me)
    c = bpy.data.collections.new("V_" + o.name); LIB.children.link(c); c.objects.link(o)
    return c


def forest():
    F_ = bs.coll("Forest")
    pine = os.path.join(PH, "pine_tree_01", "pine_tree_01_1k.blend")
    fir = os.path.join(PH, "fir_tree_01", "fir_tree_01_1k.blend")
    pv = variants(pine, [f"pine_tree_01_{k}_LOD2" for k in "abc"])
    fv = variants(fir, [f"fir_tree_01_{k}_LOD2" for k in "abc"])
    pts, cell = [], {}
    def ok(x, y, r):
        gx, gy = int(x // 4), int(y // 4)
        for i in range(gx - 2, gx + 3):
            for j in range(gy - 2, gy + 3):
                for (qx, qy, qr) in cell.get((i, j), []):
                    if (qx - x) ** 2 + (qy - y) ** 2 < (r + qr) ** 2:
                        return False
        return True
    # framing trunks: between them we find the eyes
    hand = [(-6.9, 10.6), (0.9, 11.8), (0.5, 17.6), (-7.6, 18.2), (2.6, 22.2), (-8.8, 26.6), (0.9, 27.6),
            (-9.6, 3.2), (6.8, 2.6), (8.2, -6.4), (-9.4, -6.6), (-1.2, 23.5)]
    for x, y in hand:
        if blocked(x, y, 0.5):
            print("[forest] hand tree blocked, skipped", x, y); continue
        pts.append((x, y, 1.0, True)); cell.setdefault((int(x // 4), int(y // 4)), []).append((x, y, 1.0))
    tries = 0
    while tries < 60000:
        tries += 1
        x, y = random.uniform(-80, 80), random.uniform(-90, 100)
        r = 1.9 if Vector((x, y, 0)).length < 50 else 2.4
        if blocked(x, y, r) or not ok(x, y, r):
            continue
        pts.append((x, y, r, False)); cell.setdefault((int(x // 4), int(y // 4)), []).append((x, y, r))
    for x, y, r, handp in pts:
        p = Vector((x, y, 0))
        k = random.choice("abc")
        pine_zone = (p - Vector((0, 6, 0))).length < 36 or abs(x - xc(y)) < 14
        sp = "pine" if handp or (pine_zone and random.random() < 0.8) else "fir"
        col = pv[f"pine_tree_01_{k}_LOD2"] if sp == "pine" else fv[f"fir_tree_01_{k}_LOD2"]
        o = inst(col, (x, y, ground_h(x, y) - 0.25), random.uniform(0, 360), random.uniform(0.85, 1.2), F_,
                 tilt=(random.uniform(-2, 2), random.uniform(-2, 2)))
    FAR.update({f"pine_tree_01_{k}_LOD2": decimated(pv[f"pine_tree_01_{k}_LOD2"], 0.3) for k in "abc"})
    FAR.update({f"fir_tree_01_{k}_LOD2": decimated(fv[f"fir_tree_01_{k}_LOD2"], 0.35) for k in "abc"})
    print("[forest] trees", len(pts))
    return pts


ROCKS = []
BARK = None


def clutter(trees):
    global BARK
    C = bs.coll("Clutter")
    def load(aid, pick=None):
        blend = next(os.path.join(PH, aid, f) for f in os.listdir(os.path.join(PH, aid)) if f.endswith(".blend"))
        with bpy.data.libraries.load(blend) as (src, dst):
            names = [nm for nm in src.objects if (pick is None or pick(nm))]
        return list(variants(blend, names).values())
    lod0 = lambda nm: "LOD1" not in nm and "LOD2" not in nm and "LOD3" not in nm
    ferns = load("fern_02", lod0)
    rocks = load("rock_moss_set_01", lod0); ROCKS.extend(rocks)
    logs = load("dead_tree_trunk_02", lod0)
    stumps = load("tree_stump_01", lod0)
    branches = load("dry_branches_medium_01", lod0)
    roots = load("pine_roots", lod0)
    boulder = load("boulder_01", lod0)
    sapl = load("fir_sapling", lod0)
    moss = load("moss_01", lod0)
    def spot(rmin=0.0, rmax=45.0, center=(0, 8), avoid=1.2):
        for _ in range(200):
            a = random.uniform(0, 2 * math.pi); d = math.sqrt(random.uniform(rmin ** 2, rmax ** 2))
            x, y = center[0] + d * math.cos(a), center[1] + d * math.sin(a)
            p = Vector((x, y, 0))
            if track_dist(x, y) < 1.8:
                continue
            if any((p - c).length < avoid + r for c, r in ((M, 1.2), (CAR, 2.6), (CAR2, 2.8), (FIRE, 1.4), (TENT, 2.0),
                                                            (B, 1.6), (B2, 1.6), (B3, 1.4))):
                continue
            if any((Vector((q.x, q.y, 0)) - p).length < 0.9 for q in CPTS if q.z < 3):
                continue
            return x, y
        return None
    def put(cols, count, smin, smax, **kw):
        for _ in range(count):
            sp_ = spot(**kw)
            if sp_:
                x, y = sp_
                inst(random.choice(cols), (x, y, ground_h(x, y) - 0.02), random.uniform(0, 360), random.uniform(smin, smax), C)
    put(ferns, 560, 0.8, 1.5, rmax=42)
    put(ferns, 160, 0.8, 1.4, rmax=16, center=(-4, -34))
    put(rocks, 70, 0.6, 1.6, rmax=40)
    put(branches, 90, 0.8, 1.3, rmax=38)
    put(moss, 80, 0.8, 1.6, rmax=36)
    put(stumps, 12, 0.8, 1.2, rmax=38)
    put(boulder, 5, 0.5, 0.9, rmin=9, rmax=34)
    put(sapl, 4, 0.5, 0.9, rmin=7, rmax=30)
    for _ in range(7):
        sp_ = spot(rmin=6, rmax=34)
        if sp_:
            inst(random.choice(logs), (sp_[0], sp_[1], ground_h(*sp_) + 0.05), random.uniform(0, 360), random.uniform(0.9, 1.3), C)
    for x, y, r, handp in trees:
        if handp or (Vector((x, y, 0)) - Vector((0, 8, 0))).length < 22:
            if random.random() < 0.25:
                inst(random.choice(roots), (x, y, ground_h(x, y) - 0.1), random.uniform(0, 360), random.uniform(0.5, 0.8), C)


def cull(cams):
    samples = []
    for cam in cams:
        mk = sorted(m.frame for m in sc.timeline_markers if m.camera == cam)[0]
        nx = sorted([m.frame for m in sc.timeline_markers if m.frame > mk] + [N + 1])[0]
        for f in list(range(mk, nx, 6)) + [nx - 1]:
            sc.frame_set(f)
            tv = 18.0 / cam.data.lens            # portrait: the 36 mm sensor spans the height
            samples.append((cam.matrix_world.inverted(), cam.matrix_world.translation.copy(), tv * W_ / H_, tv,
                            130.0 if cam.name == "A1" else 95.0))
    def seen(pts, margin):
        best = 1e9
        for inv, loc, th, tv, maxd in samples:
            for p in pts:
                q = inv @ p; z = -q.z
                if 0.2 < z < maxd and abs(q.x) < (th * (1 + margin)) * z + 1.0 and abs(q.y) < (tv * (1 + margin)) * z + 1.0:
                    best = min(best, (p - loc).length)
        return best
    kept = {"near": 0, "far": 0, "gone": 0}
    for o in list(bpy.data.collections["Forest"].objects):
        b = o.location
        pts = [b + Vector((0, 0, h)) for h in (1, 8, 16)] + [b + Vector((dx, dy, 10)) for dx, dy in ((3.5, 0), (-3.5, 0), (0, 3.5), (0, -3.5))]
        d = seen(pts, 0.12)
        if d > 1e8 or (d > 70 and random.random() < 0.35):
            bpy.data.objects.remove(o); kept["gone"] += 1
        elif d > 30:
            o.instance_collection = FAR[o.instance_collection.name[2:]]; kept["far"] += 1
        else:
            kept["near"] += 1
    gone = 0
    for o in list(bpy.data.collections["Clutter"].objects):
        b = o.location
        if seen([b + Vector((0, 0, 0.3)), b + Vector((0, 0, 1.0))], 0.08) > 60:
            bpy.data.objects.remove(o); gone += 1
    print("[cull] trees", kept, "clutter removed", gone)
    sc.frame_set(1)


# ------------------------------------------------------------------ light, sky, fog (+ the spring dawn at A16)
DAWN = None


def atmosphere():
    wd = bs.world(hdri=os.path.join(PH, "satara_night_no_lamps", "satara_night_no_lamps_4k.hdr"), strength=0.35,
                  rot=40, camera_sees="hdri")
    nt = wd.node_tree
    env = next(n for n in nt.nodes if n.type == "TEX_ENVIRONMENT")
    bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
    hs = nt.nodes.new("ShaderNodeHueSaturation"); hs.inputs["Saturation"].default_value = 0.1
    tint = nt.nodes.new("ShaderNodeMix"); tint.data_type = "RGBA"; tint.blend_type = "MULTIPLY"
    tint.inputs["Factor"].default_value = 1.0; tint.inputs["B"].default_value = bs.lin("#8FA6D8")
    nt.links.new(env.outputs["Color"], hs.inputs["Color"]); nt.links.new(hs.outputs["Color"], tint.inputs["A"])
    nt.links.new(tint.outputs["Result"], bg.inputs["Color"])
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 5, 34.0))
    fog = bpy.context.object; fog.name = "Fog"; fog.scale = (260, 300, 70)
    fm = bpy.data.materials.new("Fog"); fm.use_nodes = True
    ft = fm.node_tree; ft.nodes.remove(ft.nodes["Principled BSDF"])
    fv = ft.nodes.new("ShaderNodeVolumePrincipled")
    gco = ft.nodes.new("ShaderNodeTexCoord"); gsep = ft.nodes.new("ShaderNodeSeparateXYZ")
    ft.links.new(gco.outputs["Generated"], gsep.inputs[0])
    fall = ft.nodes.new("ShaderNodeMapRange"); fall.interpolation_type = "SMOOTHSTEP"
    fall.inputs["From Min"].default_value = 0.20; fall.inputs["From Max"].default_value = 0.46
    fall.inputs["To Min"].default_value = FOG; fall.inputs["To Max"].default_value = FOG * 0.18
    ft.links.new(gsep.outputs["Z"], fall.inputs["Value"]); ft.links.new(fall.outputs[0], fv.inputs["Density"])
    fv.inputs["Color"].default_value = bs.lin("#C3CCDA")
    fv.inputs["Anisotropy"].default_value = 0.45
    ft.links.new(fv.outputs[0], ft.nodes["Material Output"].inputs["Volume"])
    bs.assign(fog, fm); fog.visible_shadow = False
    moon = bs.light("SUN", (0, 60, 50), (-6, 10, 0), 4.0, "#A8BEFF", name="Moon", angle=0.6)
    moon.data.volume_factor = 1.0
    shaft = bs.light("SPOT", (M.x + 2.5, M.y + 7.0, 21.0), (M.x - 1.6, M.y + 1.2, 0.0), 26000, "#B4C6FF", size=0.6,
                     name="MoonShaft")
    shaft.data.spot_size = math.radians(19); shaft.data.spot_blend = 0.65
    shaft.data.volume_factor = 0.35
    shaft.data.use_shadow = False
    fill = bs.light("AREA", (M.x - 1.2, M.y + 2.4, 3.0), (M.x, M.y, 1.5), 18, "#9FB3E8", size=3.0, name="Bounce")
    fill.data.volume_factor = 0.0
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 5, 1.4))
    mist = bpy.context.object; mist.name = "GroundMist"; mist.scale = (150, 190, 3.2)
    mm = bpy.data.materials.new("Mist"); mm.use_nodes = True
    mt = mm.node_tree; mt.nodes.remove(mt.nodes["Principled BSDF"])
    pv = mt.nodes.new("ShaderNodeVolumePrincipled"); pv.inputs["Color"].default_value = bs.lin("#C9D2E0")
    pv.inputs["Anisotropy"].default_value = 0.35
    nz = mt.nodes.new("ShaderNodeTexNoise"); nz.noise_dimensions = "4D"
    nz.inputs["Scale"].default_value = 0.05; nz.inputs["Detail"].default_value = 3
    wco = mt.nodes.new("ShaderNodeSeparateXYZ"); tc = mt.nodes.new("ShaderNodeTexCoord")
    mt.links.new(tc.outputs["Generated"], wco.inputs[0])
    gm = mt.nodes.new("ShaderNodeMapping"); gm.inputs["Scale"].default_value = (150, 190, 3.2)
    mt.links.new(tc.outputs["Object"], gm.inputs["Vector"]); mt.links.new(gm.outputs["Vector"], nz.inputs["Vector"])
    nz.inputs["W"].default_value = 0.0; nz.inputs["W"].keyframe_insert("default_value", frame=1)
    nz.inputs["W"].default_value = 2.2; nz.inputs["W"].keyframe_insert("default_value", frame=N)
    linear(mm.node_tree)
    shape = mt.nodes.new("ShaderNodeMapRange"); shape.inputs["From Min"].default_value = 0.42
    shape.inputs["From Max"].default_value = 0.72
    mt.links.new(nz.outputs["Fac"], shape.inputs["Value"])
    hfall = mt.nodes.new("ShaderNodeMapRange")
    hfall.inputs["To Min"].default_value = 1.0; hfall.inputs["To Max"].default_value = 0.0
    mt.links.new(wco.outputs["Z"], hfall.inputs["Value"])
    d1 = mt.nodes.new("ShaderNodeMath"); d1.operation = "MULTIPLY"
    mt.links.new(shape.outputs[0], d1.inputs[0]); mt.links.new(hfall.outputs[0], d1.inputs[1])
    d2 = mt.nodes.new("ShaderNodeMath"); d2.operation = "MULTIPLY"; d2.inputs[1].default_value = 0.09
    mt.links.new(d1.outputs[0], d2.inputs[0]); mt.links.new(d2.outputs[0], pv.inputs["Density"])
    mt.links.new(pv.outputs[0], mt.nodes["Material Output"].inputs["Volume"])
    bs.assign(mist, mm); mist.visible_shadow = False
    # ---- spring dawn from A16: grey sky, pale low sun, brighter thicker mist, no moon shaft
    f = SF["A16"]
    hold(bg.inputs["Strength"], "default_value", f, 0.35, 1.5)
    hold(tint.inputs["B"], "default_value", f, bs.lin("#8FA6D8"), bs.lin("#C4CCD6"))
    hold(hs.inputs["Saturation"], "default_value", f, 0.1, 0.05)
    hold(moon.data, "energy", f, 4.0, 1.6)
    hold(moon.data, "color", f, bs.lin("#A8BEFF")[:3], bs.lin("#E9E6E0")[:3])
    hold(moon.data, "angle", f, math.radians(0.6), math.radians(8.0))
    hold(shaft.data, "energy", f, 26000, 0.0)
    hold(fill.data, "energy", f, 18, 40)
    hold(fall.inputs["To Min"], "default_value", f, FOG, FOG * 1.25)
    hold(fv.inputs["Color"], "default_value", f, bs.lin("#C3CCDA"), bs.lin("#D3D7DC"))
    hold(pv.inputs["Color"], "default_value", f, bs.lin("#C9D2E0"), bs.lin("#D8DBDF"))
    hold(sc.view_settings, "exposure", f, 0.5, 0.0)
    return moon


def compositor():
    sc.render.use_compositing = True
    t = bpy.data.node_groups.new("Grade", "CompositorNodeTree")
    t.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    rl = t.nodes.new("CompositorNodeRLayers")
    gl = t.nodes.new("CompositorNodeGlare")
    gl.inputs["Type"].default_value = "Bloom"
    gl.inputs["Threshold"].default_value = 1.2
    gl.inputs["Strength"].default_value = 0.9
    gl.inputs["Size"].default_value = 0.55
    out = t.nodes.new("NodeGroupOutput")
    t.links.new(rl.outputs["Image"], gl.inputs["Image"]); t.links.new(gl.outputs["Image"], out.inputs[0])
    sc.compositing_node_group = t


# ------------------------------------------------------------------ the cars
UNDER = Vector((0, 0, -40))


def dusty(mat):
    """dust settles on the top of the old cover"""
    nt = mat.node_tree; b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    src = b.inputs["Base Color"].links[0].from_socket if b.inputs["Base Color"].links else None
    geo = nt.nodes.new("ShaderNodeNewGeometry"); sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geo.outputs["Normal"], sep.inputs[0])
    up = nt.nodes.new("ShaderNodeMapRange"); up.inputs["From Min"].default_value = 0.35; up.inputs["From Max"].default_value = 0.95
    nt.links.new(sep.outputs["Z"], up.inputs["Value"])
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 9.0; nz.inputs["Detail"].default_value = 8
    nr = nt.nodes.new("ShaderNodeMapRange"); nr.inputs["From Min"].default_value = 0.38; nr.inputs["From Max"].default_value = 0.7
    nt.links.new(nz.outputs["Fac"], nr.inputs["Value"])
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; mul.use_clamp = True
    nt.links.new(up.outputs[0], mul.inputs[0]); nt.links.new(nr.outputs[0], mul.inputs[1])
    mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.clamp_factor = True
    k = nt.nodes.new("ShaderNodeMath"); k.operation = "MULTIPLY"; k.inputs[1].default_value = 0.8
    nt.links.new(mul.outputs[0], k.inputs[0]); nt.links.new(k.outputs[0], mx.inputs["Factor"])
    if src:
        nt.links.new(src, mx.inputs["A"])
    else:
        mx.inputs["A"].default_value = b.inputs["Base Color"].default_value
    mx.inputs["B"].default_value = bs.lin("#6E6658")
    nt.links.new(mx.outputs["Result"], b.inputs["Base Color"])


def needles(obj, count, seed):
    """pine needles lying on the up-facing parts of a mesh (one joined mesh, world space)"""
    rnd = random.Random(seed)
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg); me = ev.to_mesh()
    mw = obj.matrix_world
    tris = []
    me.calc_loop_triangles()
    for lt in me.loop_triangles:
        vs = [mw @ me.vertices[i].co for i in lt.vertices]
        n = (vs[1] - vs[0]).cross(vs[2] - vs[0])
        a = n.length / 2
        if a <= 0: continue
        n.normalize()
        wgt = a * lib.smooth(0.3, 0.85, n.z)
        if wgt > 0: tris.append((wgt, vs, n))
    ev.to_mesh_clear()
    tot = sum(t[0] for t in tris)
    bm = bmesh.new()
    for _ in range(count):
        r = rnd.uniform(0, tot)
        for wgt, vs, n in tris:
            r -= wgt
            if r <= 0: break
        u, v = rnd.random(), rnd.random()
        if u + v > 1: u, v = 1 - u, 1 - v
        p = vs[0] + (vs[1] - vs[0]) * u + (vs[2] - vs[0]) * v + n * 0.004
        t1 = n.orthogonal().normalized(); t2 = n.cross(t1)
        ang = rnd.uniform(0, 2 * math.pi)
        d = t1 * math.cos(ang) + t2 * math.sin(ang)
        L = rnd.uniform(0.03, 0.06); wd = 0.0011
        side = n.cross(d).normalized() * wd
        a0, a1 = p - d * L / 2, p + d * L / 2
        vv = [bm.verts.new(x) for x in (a0 - side, a0 + side, a1 + side, a1 - side,
                                         a0 + n * wd * 1.2, a1 + n * wd * 1.2)]
        bm.faces.new((vv[0], vv[1], vv[2], vv[3])); bm.faces.new((vv[1], vv[4], vv[5], vv[2])); bm.faces.new((vv[4], vv[0], vv[3], vv[5]))
    me2 = bpy.data.meshes.new(obj.name + "_needles"); bm.to_mesh(me2); bm.free()
    o = bpy.data.objects.new(obj.name + "_needles", me2)
    bpy.context.scene.collection.objects.link(o)
    bs.assign(o, bs.mat("Needles", "#2C1C0E", rough=0.8))
    o.visible_shadow = False
    return o


def covered(loc, yaw, name):
    root = bs.prop("covered_car", loc=tuple(loc), rot=(0, 0, yaw), name=name)
    bs.fit(root, width=4.4, floor=ground_h(loc.x, loc.y) - 0.14)
    bpy.context.view_layer.update()
    body = next(o for o in root.children_recursive if o.type == "MESH" and o.name.startswith("covered_car") and "wheel" not in o.name)
    if body.active_material and not body.active_material.get("dusty"):
        dusty(body.active_material); body.active_material["dusty"] = 1
    nd = needles(body, 1100, sum(map(ord, name)))
    nd.parent = root; nd.matrix_parent_inverse = root.matrix_world.inverted()
    return root


def suv():
    """his car: free BlenderKit Land Cruiser, headlights + tail lights as real lights and small emitters"""
    blend = os.path.join(ASSETS, "blenderkit", "land_cruiser", "Toyota_Land_Cruiser_200.blend")
    objs = bs.append(blend, "objects")
    c = bs.coll("SUV")
    root = bpy.data.objects.new("SUV_root", None); c.objects.link(root)
    for o in objs:
        if o.type in ("LIGHT", "CAMERA"):
            bpy.data.objects.remove(o); continue
        c.objects.link(o)
        if o.parent is None:
            o.parent = root
    bs.fit(root, width=4.85, floor=0.0)
    bpy.context.view_layer.update()
    mn, mx = bs.bbox(root)
    k = root.scale[0]
    lens = []
    em_h = bs.mat("Headlamp", "#000000", emit="#FFF1DC", emit_strength=40.0)
    em_t = bs.mat("Taillamp", "#200000", emit="#FF1A10", emit_strength=14.0)
    lights = []
    for sx in (-1, 1):
        hp = Vector((sx * 0.70, mx.y - 0.12, 0.98))
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.07, location=hp, segments=16, ring_count=8)
        h = bpy.context.object; h.scale = (1.4, 0.35, 0.8); bs.assign(h, em_h); h.visible_shadow = False
        sp = bs.light("SPOT", hp + Vector((0, 0.12, 0)), hp + Vector((sx * 0.6 + 2.6, 12.0, -1.0)), 700, "#FFE9C8", size=0.06,
                      name=f"Head{'LR'[sx > 0]}")
        sp.data.spot_size = math.radians(58); sp.data.spot_blend = 0.55; sp.data.volume_factor = 1.6
        tp = Vector((sx * 0.80, mn.y + 0.06, 1.12))
        bpy.ops.mesh.primitive_cube_add(size=1, location=tp)
        t = bpy.context.object; t.scale = (0.12, 0.05, 0.26); bs.assign(t, em_t); t.visible_shadow = False
        tl = bs.light("POINT", tp + Vector((0, -0.2, 0)), tp, 6, "#FF2010", size=0.05, name=f"Tail{'LR'[sx > 0]}")
        tl.data.use_shadow = False; tl.data.volume_factor = 0.6
        for o in (h, sp, t, tl):
            c.objects.link(o) if o.name not in c.objects else None
            o.parent = root; o.matrix_parent_inverse = root.matrix_world.inverted()
        lights += [sp, tl]
        lens += [h, t]
    # drive: a key every frame to the stop, then park; gone (covered) from the dawn
    for f in range(1, STOP + 1):
        p, hd = drive_at(f)
        root.location = (p.x, p.y, ground_h(p.x, p.y)); root.rotation_euler = (0, 0, hd)
        root.keyframe_insert("location", frame=f); root.keyframe_insert("rotation_euler", frame=f)
    p, hd = drive_at(STOP)
    park = Vector((p.x, p.y, ground_h(p.x, p.y)))
    root.location = park; root.keyframe_insert("location", frame=SF["A16"] - 1)
    root.location = park + UNDER; root.keyframe_insert("location", frame=SF["A16"])
    linear(root)
    # lights on while he arrives, off once camp is set
    f = SF["A5"]
    for l in lights:
        hold(l.data, "energy", f, l.data.energy, 0.0)
    for m_ in (em_h, em_t):
        sock = next(n for n in m_.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Emission Strength"]
        hold(sock, "default_value", f, sock.default_value, 0.0)
    return root, park, hd


# ------------------------------------------------------------------ camp: tent + lantern, fire
def flame_material():
    m = bpy.data.materials.new("Flame"); m.use_nodes = True
    nt = m.node_tree; nt.nodes.remove(nt.nodes["Principled BSDF"])
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (3.2, 3.2, 1.6)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    mp.inputs["Location"].default_value = (0, 0, 0); mp.inputs["Location"].keyframe_insert("default_value", frame=1)
    mp.inputs["Location"].default_value = (0, 0, -N / FPS * 2.4); mp.inputs["Location"].keyframe_insert("default_value", frame=N)
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.noise_dimensions = "4D"
    nz.inputs["Scale"].default_value = 1.6; nz.inputs["Detail"].default_value = 3; nz.inputs["Distortion"].default_value = 0.6
    nz.inputs["W"].default_value = 0; nz.inputs["W"].keyframe_insert("default_value", frame=1)
    nz.inputs["W"].default_value = N / FPS * 1.3; nz.inputs["W"].keyframe_insert("default_value", frame=N)
    linear(nt)
    nt.links.new(mp.outputs["Vector"], nz.inputs["Vector"])
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Object"], sep.inputs[0])
    # mask = (1 - z/0.75) - |x| * 2.6 - noise * 0.55
    zz = nt.nodes.new("ShaderNodeMath"); zz.operation = "MULTIPLY_ADD"; zz.inputs[1].default_value = -1 / 0.75; zz.inputs[2].default_value = 1.0
    nt.links.new(sep.outputs["Z"], zz.inputs[0])
    ax = nt.nodes.new("ShaderNodeMath"); ax.operation = "ABSOLUTE"; nt.links.new(sep.outputs["X"], ax.inputs[0])
    m1 = nt.nodes.new("ShaderNodeMath"); m1.operation = "MULTIPLY_ADD"; m1.inputs[1].default_value = -2.6
    nt.links.new(ax.outputs[0], m1.inputs[0]); nt.links.new(zz.outputs[0], m1.inputs[2])
    m2 = nt.nodes.new("ShaderNodeMath"); m2.operation = "MULTIPLY_ADD"; m2.inputs[1].default_value = -0.55
    nt.links.new(nz.outputs["Fac"], m2.inputs[0]); nt.links.new(m1.outputs[0], m2.inputs[2])
    ramp = nt.nodes.new("ShaderNodeValToRGB"); cr = ramp.color_ramp
    cr.elements[0].position = 0.0; cr.elements[0].color = (0, 0, 0, 0)
    cr.elements[1].position = 0.55; cr.elements[1].color = (*bs.lin("#FFE6A8")[:3], 1)
    e1 = cr.elements.new(0.12); e1.color = (*bs.lin("#B52A06")[:3], 1)
    e2 = cr.elements.new(0.28); e2.color = (*bs.lin("#FF7A1E")[:3], 1)
    nt.links.new(m2.outputs[0], ramp.inputs["Fac"])
    alpha = nt.nodes.new("ShaderNodeMapRange"); alpha.inputs["From Min"].default_value = 0.02; alpha.inputs["From Max"].default_value = 0.14
    nt.links.new(m2.outputs[0], alpha.inputs["Value"])
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Strength"].default_value = 9.0
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(alpha.outputs[0], mix.inputs[0]); nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    return m, em.inputs["Strength"]


def bark_material():
    m = bpy.data.materials.new("FireLog"); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(os.path.join(PH, "pine_bark", "textures", "pine_bark_diff_2k.jpg"), check_existing=True)
    dk = nt.nodes.new("ShaderNodeMix"); dk.data_type = "RGBA"; dk.blend_type = "MULTIPLY"; dk.inputs["Factor"].default_value = 1
    dk.inputs["B"].default_value = bs.lin("#3A3430")
    nt.links.new(tex.outputs["Color"], dk.inputs["A"]); nt.links.new(dk.outputs["Result"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.9
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 14; nz.inputs["Detail"].default_value = 6
    nz.noise_dimensions = "4D"
    nz.inputs["W"].default_value = 0; nz.inputs["W"].keyframe_insert("default_value", frame=1)
    nz.inputs["W"].default_value = N / FPS * 0.25; nz.inputs["W"].keyframe_insert("default_value", frame=N)
    linear(nt)
    mr = nt.nodes.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = 0.55; mr.inputs["From Max"].default_value = 0.72
    nt.links.new(nz.outputs["Fac"], mr.inputs["Value"])
    ramp = nt.nodes.new("ShaderNodeValToRGB"); cr = ramp.color_ramp
    cr.elements[0].color = (0, 0, 0, 1); cr.elements[1].color = (*bs.lin("#FF6A1C")[:3], 1)
    nt.links.new(mr.outputs[0], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 6.0
    return m, b.inputs["Emission Strength"]


def camp():
    gz = ground_h(FIRE.x, FIRE.y)
    # stone ring: always there (a cold fire ring left by someone before him)
    ring = bs.coll("FireRing")
    for i in range(10):
        a = i / 10 * 2 * math.pi + random.uniform(-0.1, 0.1)
        p = FIRE + Vector((math.cos(a) * 0.48, math.sin(a) * 0.48, 0))
        inst(random.choice(ROCKS), (p.x, p.y, gz - 0.03), random.uniform(0, 360), random.uniform(0.16, 0.22), ring)
    fire_root = bpy.data.objects.new("FireRoot", None); bs.link(fire_root)
    fire_root.location = (FIRE.x, FIRE.y, gz)
    logm, log_em = bark_material()
    for i in range(5):
        a = i / 5 * 2 * math.pi + 0.3
        bpy.ops.mesh.primitive_cylinder_add(radius=0.045, depth=0.62, vertices=12)
        lg = bpy.context.object; lg.name = f"FireLog{i}"
        lg.location = (FIRE.x + math.cos(a) * 0.16, FIRE.y + math.sin(a) * 0.16, gz + 0.12)
        lg.rotation_euler = (0, math.radians(62), a)
        bs.assign(lg, logm)
        lg.parent = fire_root; lg.matrix_parent_inverse = fire_root.matrix_world.inverted()
    bpy.ops.mesh.primitive_circle_add(radius=0.3, fill_type="NGON", location=(FIRE.x, FIRE.y, gz + 0.02))
    bed = bpy.context.object; bed.name = "Embers"; bs.assign(bed, logm)
    bed.parent = fire_root; bed.matrix_parent_inverse = fire_root.matrix_world.inverted()
    fm, fl_strength = flame_material()
    flames = bpy.data.objects.new("Flames", None); bs.link(flames)
    flames.location = (FIRE.x, FIRE.y, gz + 0.06)
    for i in range(3):
        bpy.ops.mesh.primitive_plane_add(size=1)
        pl = bpy.context.object; pl.name = f"FlameCard{i}"
        me = pl.data
        for v in me.vertices:
            v.co = Vector((v.co.x * 0.62, 0, (v.co.y + 0.5) * 0.8))
        pl.location = (0, 0, 0); pl.rotation_euler = (0, 0, math.radians(i * 60))
        pl.parent = flames
        bs.assign(pl, fm); pl.visible_shadow = False
    fm.surface_render_method = "BLENDED"
    light = bs.light("POINT", (FIRE.x, FIRE.y, gz + 0.45), (FIRE.x, FIRE.y, 0), 140, "#FF8A3D", size=0.18, name="FireLight")
    light.data.volume_factor = 0.4
    # ---- tent with a lantern inside, its door toward the fire
    face_dir = (FIRE - TENT); face_dir.z = 0
    door_a = 0.0                                            # door on local +x; the tent is turned to face the fire
    bm = bmesh.new()
    R, Hh, NU, NV = 1.02, 1.12, 64, 18
    pole_l = bm.verts.layers.float.new("pole"); door_l = bm.verts.layers.float.new("door")   # layers before verts
    top = bm.verts.new((0, 0, Hh))
    rows, attr = [], {}
    for j in range(1, NV + 1):
        rho = j / NV
        row = []
        for i in range(NU):
            ph = i / NU * 2 * math.pi
            sq = R / (abs(math.cos(ph)) ** 4 + abs(math.sin(ph)) ** 4) ** 0.25     # square footprint, poles on the diagonals
            sag = 1 - 0.07 * (math.cos(2 * ph) ** 2) * math.sin(math.pi * rho)
            r = sq * rho * sag
            z = Hh * max(0.0, 1 - rho ** 2) ** 0.55 * (1 - 0.05 * (math.cos(2 * ph) ** 2) * math.sin(math.pi * rho))
            wob = 0.006 * noise.noise(Vector((math.cos(ph) * 4, math.sin(ph) * 4, z * 5)))
            row.append(bm.verts.new((r * math.cos(ph) + wob, r * math.sin(ph) + wob, z)))
        rows.append(row)
    for j, row in enumerate(rows):
        for i, v in enumerate(row):
            ph = i / NU * 2 * math.pi
            dp = min(abs(((ph - math.pi / 4) + math.pi / 4) % (math.pi / 2) - math.pi / 4), 1)
            v[pole_l] = 1.0 if dp < 0.035 else 0.0
            dd = abs((ph - door_a + math.pi) % (2 * math.pi) - math.pi)
            v[door_l] = 1.0 if (dd < 0.42 and v.co.z < 0.92) else 0.0
    for i in range(NU):
        bm.faces.new((top, rows[0][i], rows[0][(i + 1) % NU]))
    for j in range(NV - 1):
        for i in range(NU):
            bm.faces.new((rows[j][i], rows[j + 1][i], rows[j + 1][(i + 1) % NU], rows[j][(i + 1) % NU]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    tme = bpy.data.meshes.new("Tent"); bm.to_mesh(tme); bm.free()
    tent = bpy.data.objects.new("Tent", tme); bs.link(tent)
    for p in tme.polygons: p.use_smooth = True
    sub = tent.modifiers.new("Sub", "SUBSURF"); sub.levels = sub.render_levels = 1
    tm = bpy.data.materials.new("TentNylon"); tm.use_nodes = True
    nt = tm.node_tree; pb = nt.nodes["Principled BSDF"]
    pb.inputs["Roughness"].default_value = 0.5
    ap, ad = nt.nodes.new("ShaderNodeAttribute"), nt.nodes.new("ShaderNodeAttribute")
    ap.attribute_name, ad.attribute_name = "pole", "door"
    c1 = nt.nodes.new("ShaderNodeMix"); c1.data_type = "RGBA"; c1.clamp_factor = True
    c1.inputs["A"].default_value = bs.lin("#46503A"); c1.inputs["B"].default_value = bs.lin("#22261D")
    nt.links.new(ap.outputs["Fac"], c1.inputs["Factor"])
    c2 = nt.nodes.new("ShaderNodeMix"); c2.data_type = "RGBA"; c2.clamp_factor = True
    nt.links.new(c1.outputs["Result"], c2.inputs["A"]); c2.inputs["B"].default_value = bs.lin("#2E3427")
    nt.links.new(ad.outputs["Fac"], c2.inputs["Factor"])
    nt.links.new(c2.outputs["Result"], pb.inputs["Base Color"])
    wv = nt.nodes.new("ShaderNodeTexWave"); wv.inputs["Scale"].default_value = 60; wv.inputs["Distortion"].default_value = 2
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.05
    nt.links.new(wv.outputs["Fac"], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], pb.inputs["Normal"])
    trn = nt.nodes.new("ShaderNodeBsdfTranslucent"); trn.inputs["Color"].default_value = bs.lin("#C98A4E")
    mx = nt.nodes.new("ShaderNodeMixShader"); mx.inputs[0].default_value = 0.22
    nt.links.new(pb.outputs[0], mx.inputs[1]); nt.links.new(trn.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    bs.assign(tent, tm)
    tent.location = (TENT.x, TENT.y, ground_h(TENT.x, TENT.y) - 0.02)
    tent.rotation_euler = (0, 0, math.atan2(face_dir.y, face_dir.x))
    lan = bs.light("POINT", (TENT.x, TENT.y, tent.location.z + 0.4), (TENT.x, TENT.y, 0), 9, "#FFB060", size=0.08, name="Lantern")
    lan.data.use_shadow = False; lan.data.volume_factor = 0.0
    # ---- timeline: camp appears with A5, fire burns, dies to coals by midnight, all gone (but the ring) at dawn
    a5, a6, a16 = SF["A5"], SF["A6"], SF["A16"]
    for o, base in ((fire_root, fire_root.location.copy()), (flames, flames.location.copy()), (tent, tent.location.copy())):
        hold(o, "location", a5, base + UNDER, base)
    hold(tent, "location", a16, tent.location.copy(), tent.location + UNDER)
    hold(flames, "location", a16, flames.location.copy(), flames.location + UNDER)
    hold(flames, "scale", a6, (1, 1, 1), (0.42, 0.42, 0.32))
    hold(light.data, "energy", a5, 0.0, 140.0); hold(light.data, "energy", a6, 140.0, 38.0); hold(light.data, "energy", a16, 38.0, 0.0)
    hold(lan.data, "energy", a5, 0.0, 9.0); hold(lan.data, "energy", a16, 9.0, 0.0)
    hold(log_em, "default_value", a6, 6.0, 3.0); hold(log_em, "default_value", a16, 3.0, 0.0)
    # flicker: noise on the fire light's energy
    fc = next(f for f in bs._fcurves(light.data.animation_data.action) if f.data_path == "energy")
    nm = fc.modifiers.new("NOISE"); nm.scale = 2.5; nm.strength = 30.0; nm.phase = 3.0
    nm2 = fc.modifiers.new("NOISE"); nm2.scale = 0.8; nm2.strength = 12.0; nm2.phase = 11.0
    return light


# ------------------------------------------------------------------ characters
def bear_yaw(loc, face_to):
    off = Vector((0, 0, -lib.CUT))
    S_ = Vector((-0.03, 0.30, 1.0)) + off; E_ = Vector((-0.17, 0.70, 1.16)) + off; N_ = lib.NOSE + off
    hd = (N_ - (S_ + E_) * 0.5); hd.z = 0
    want = Vector(face_to) - Vector(loc); want.z = 0
    return math.atan2(want.y, want.x) - math.atan2(hd.y, hd.x)


def characters():
    body, rig, parts = lib.make_man(loc=tuple(M), yaw=YAW_M)
    bear, bmesh_, eyes = lib.make_bear(loc=tuple(B), scale=1.42, face_to=tuple(M))
    # --- where the man is: underground until camp is set (A5), gone at dawn
    base = rig.location.copy()
    hold(rig, "location", SF["A5"], base + UNDER, base)
    hold(rig, "location", SF["A16"], base, base + UNDER)
    # --- head: looking at the fire (down, to his right), the snap whips it to the car (his left)
    def head(f, hy, tilt):
        bs.pose(rig, f, {"head": (tilt, hy * 0.6, 0), "neck01": (tilt * 0.5, hy * 0.4, 0)})
    FIRE_LOOK, CAR_LOOK, BEAR_LOOK = (-46, 16), (17, 2), (-2, 1)
    snap = F(w(9, "snapped") + 0.12)
    away0, away1 = F(w(15, "away") - 0.15), F(w(15, "away") + 0.55)
    back0, back1 = F(w(16, "looked") - 0.05), F(w(16, "back") + 0.35)
    for f, (hy, tl) in ((1, BEAR_LOOK), (SF["A5"], (-30, 8)), (SF["A6"], FIRE_LOOK), (snap, FIRE_LOOK),
                        (snap + 4, (CAR_LOOK[0] + 4, CAR_LOOK[1])), (snap + 9, CAR_LOOK), (SF["A9"], CAR_LOOK),
                        (SF["A10"], (6, 1)), (SF["A11"], BEAR_LOOK), (away0, BEAR_LOOK), (away1, (-42, 14)),
                        (back0, (-42, 14)), (back1, BEAR_LOOK), (END, BEAR_LOOK)):
        head(f, hy, tl)
    for f in range(1, N + 1, 48):
        bs.pose(rig, f, {"spine03": (0.0, 0, 0)}); bs.pose(rig, f + 24, {"spine03": (1.6 if f < SF["A8"] else 2.4, 0, 0)})
    # --- right arm comes up with the flashlight from A9 on (evaluate the rig where it stands, not underground)
    hand, elbow = parts["hands"]["R"], bpy.data.objects["elbow_R"]
    sc.frame_set(SF["A9"]); bpy.context.view_layer.update()
    def local(h, wpos):
        return (rig.matrix_world @ h.matrix_parent_inverse).inverted() @ wpos
    up_hand, up_elbow = MF(0.30, 0.42, 1.28), MF(0.52, -0.02, 1.02)
    for h, wp in ((hand, up_hand), (elbow, up_elbow)):
        hold(h, "location", SF["A9"], h.location.copy(), local(h, wp))
    # flashlight: a little black tube in his hand + a spot light, both pointed at an aim empty that sweeps
    aim = bpy.data.objects.new("BeamAim", None); bs.link(aim)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.019, depth=0.2, vertices=16)
    tube = bpy.context.object; tube.name = "Flashlight"
    tube.data.transform(Matrix.Rotation(math.radians(90), 4, "X") @ Matrix.Translation((0, 0, -0.06)))
    bs.assign(tube, bs.mat("FlashBody", "#0C0C0E", rough=0.4, metal=0.6))
    tube.visible_shadow = False
    torch = bs.light("SPOT", (0, 0, 0), (0, 1, 0), 0.0, "#F2F4FF", size=0.03, name="Torch")
    torch.data.spot_size = math.radians(22); torch.data.spot_blend = 0.45; torch.data.volume_factor = 1.0
    tube.parent = hand; tube.matrix_parent_inverse = Matrix.Identity(4); tube.location = (0, 0, 0)
    torch.parent = tube; torch.matrix_parent_inverse = Matrix.Identity(4); torch.location = (0, 0.17, 0)
    for o, ax, up in ((tube, "TRACK_Y", "UP_Z"), (torch, "TRACK_NEGATIVE_Z", "UP_Y")):
        c = o.constraints.new("TRACK_TO"); c.target = aim; c.track_axis, c.up_axis = ax, up
    # where the eyes are at B (needed for the aim), evaluated with the bear in place
    sc.frame_set(SF["A10"]); bpy.context.view_layer.update()
    eye_c = (eyes[0].matrix_world.translation + eyes[1].matrix_world.translation) * 0.5
    on, off = SF["A9"], F(w(13, "off") + 0.1)
    hold(torch.data, "energy", on, 0.0, 1000.0)
    hold(torch.data, "energy", off, 1000.0, 0.0)
    sweep = [(SF["A9"], MF(5.5, 9.0, 1.0)), (F(w(10, "flashlight")), MF(2.0, 12.0, 1.3)),
             (SF["A10"] - 1, MF(-3.6, 14.0, 1.3)),
             (SF["A10"], eye_c + Vector((4.0, 1.5, 0.2))), (F(w(11, "eyes") - 0.05), eye_c + Vector((1.2, 2.5, 0.0))),
             (F(w(11, "white")), eye_c + Vector((0.55, 3.0, -0.1))), (SF["A11"], eye_c + Vector((0.5, 3.0, -0.1))),
             (off, eye_c + Vector((0.35, 3.0, -0.15)))]
    for f, p in sweep:
        bs.key(aim, f, location=tuple(p))
    # --- the bear: underground until A9; far (B) A9..A15; close (B2) at A15; underground; behind the cars at A18
    bb = bear.location.copy(); by = bear.rotation_euler.z
    def place(f, loc, yaw, before):
        hold(bear, "location", f, before[0], loc)
        hold(bear, "rotation_euler", f, before[1], (0, 0, yaw))
    bz = lambda p: Vector((p.x, p.y, ground_h(p.x, p.y) - 0.03))
    p0 = bz(B)
    bear.location = p0 + UNDER; bear.keyframe_insert("location", frame=1)
    place(SF["A9"], p0, by, (p0 + UNDER, (0, 0, by)))
    p2 = bz(B2); y2 = bear_yaw(B2, MF(0, 0.6))
    place(SF["A15"], p2, y2, (p0, (0, 0, by)))
    place(SF["A16"], p2 + UNDER, y2, (p2, (0, 0, y2)))
    p3 = bz(B3); y3 = bear_yaw(B3, A18_B)
    place(SF["A18"], p3, y3, (p2 + UNDER, (0, 0, y2)))
    def bear_pose(f, pitch, yaw=0.0, breath=0.0):
        bs.pose(bear, f, {"neck": (pitch * 0.6 + breath, yaw * 0.5, 0), "head": (pitch * 0.4, yaw * 0.5, 0)})
    for f in range(1, N + 1, 66):
        bear_pose(f, -24, 0, 0.0); bear_pose(f + 33, -24, 0, -2.2)
    bear_pose(SF["A15"], -20, 0, 0.0); bear_pose(SF["A15"] + 30, -24, 0, -2.0); bear_pose(SF["A15"] + 60, -27, 2, -1.0)
    bear_pose(SF["A16"] - 1, -29, 3, -2.0)
    # eyes: off until "two eyes"; a slow blink after "stayed lit"; shut behind the cars until the very end
    em = eyes[0].active_material.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]
    for f, v in ((1, 0), (SF["A10"] - 1, 0), (SF["A10"], 70), (SF["A12"], 90), (SF["A15"] - 1, 90), (SF["A15"], 45),
                 (SF["A16"] - 1, 45), (SF["A16"], 0), (F(57.45), 0), (F(57.45) + 3, 110), (END, 140)):
        em.default_value = v; em.keyframe_insert("default_value", frame=f)
    blink = F(w(14, "lit") + 0.55)
    for eye in eyes:
        for f, sz in ((1, 1.0), (blink, 1.0), (blink + 3, 0.08), (blink + 6, 0.08), (blink + 10, 1.0),
                      (SF["A18"] - 1, 1.0), (SF["A18"], 0.05), (F(57.45), 0.05), (F(57.45) + 4, 1.0)):
            eye.scale = (1, 1, sz); eye.keyframe_insert("scale", frame=f)
    bpy.context.view_layer.update()
    return body, rig, bear, eyes, eye_c


# ------------------------------------------------------------------ build
SIGHTS = [(M, B, 1.6), (M, B2, 1.2), (A18_B, B3, 1.4), (A18_A, B3, 1.2), (Vector((1.6, -5.6, 0)), CAR2, 0.5)]
CPTS = cam_pts()
ground()
trees = forest()
clutter(trees)
old = covered(CAR, 192, "OldCar")
suv_root, park, park_hd = suv()
hiscar = covered(park, math.degrees(park_hd) + 180, "HisCarCovered")
base_hc = hiscar.location.copy()
hiscar.location = base_hc + UNDER; hiscar.keyframe_insert("location", frame=1)
hold(hiscar, "location", SF["A16"], base_hc + UNDER, base_hc)
moon = atmosphere()
compositor()
firelight = camp()
body, rig, bear, eyes, eye_c = characters()
# camping clothes for this film: the cream knit becomes a dark rust sweater, the beard becomes stubble,
# and no cap (in close-ups it read as a helmet)
cream = bs.lin("#A99F8C")
for o in rig.children_recursive:
    if o.type == "MESH" and "casualsuit02" in o.name and o.active_material:
        for nd in o.active_material.node_tree.nodes:
            if nd.bl_idname != "ShaderNodeMix":
                continue
            try:
                v = list(nd.inputs["A"].default_value)
            except TypeError:
                continue
            if len(v) >= 3 and all(abs(v[i] - cream[i]) < 1e-4 for i in range(3)):
                nd.inputs["A"].default_value = bs.lin("#3A2018"); nd.inputs["B"].default_value = bs.lin("#6B3A27")
                print("[man] sweater recoloured")
for ps in body.particle_systems:
    if ps.name == "Beard":
        ps.settings.hair_length = 0.0065
bpy.data.materials["Beard"].node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = bs.lin("#2A1C13")
bpy.data.objects["Cap"].hide_render = True
# Eyeshine rule: he is a silhouette, never a face. Every surface of him goes near-black (alpha cards keep their alpha),
# so he reads as a shape against the fire, the fog and the flashlight, with only a faint sheen on the edges.
SIL = bs.lin("#0A0A0C")
seen_m = set()
for o in [body] + list(rig.children_recursive):
    if o.type != "MESH":
        continue
    for slot in o.material_slots:
        m = slot.material
        if not m or m.name in seen_m or not m.use_nodes:
            continue
        seen_m.add(m.name)
        nt = m.node_tree
        out = next((n for n in nt.nodes if n.bl_idname == "ShaderNodeOutputMaterial" and n.is_active_output), None)
        src = out.inputs["Surface"].links[0].from_node if out and out.inputs["Surface"].links else None
        if out and (src is None or src.bl_idname != "ShaderNodeBsdfPrincipled"):
            # the MakeHuman skin is a node group: swap the whole surface for a plain dark matte one
            pb = nt.nodes.new("ShaderNodeBsdfPrincipled")
            nt.links.new(pb.outputs[0], out.inputs["Surface"])
            if "Displacement" in out.inputs:
                for l in list(out.inputs["Displacement"].links):
                    nt.links.remove(l)
        for nd in m.node_tree.nodes:
            if nd.bl_idname == "ShaderNodeBsdfPrincipled":
                for nm, v in (("Base Color", SIL), ("Subsurface Weight", 0.0), ("Coat Weight", 0.0),
                              ("Emission Strength", 0.0), ("Specular IOR Level", 0.2), ("Roughness", 0.8)):
                    if nm in nd.inputs:
                        for l in list(nd.inputs[nm].links):
                            m.node_tree.links.remove(l)
                        nd.inputs[nm].default_value = v
            elif nd.bl_idname in ("ShaderNodeBsdfHairPrincipled", "ShaderNodeBsdfHair", "ShaderNodeBsdfDiffuse"):
                for nm in ("Color", "Base Color"):
                    if nm in nd.inputs:
                        for l in list(nd.inputs[nm].links):
                            m.node_tree.links.remove(l)
                        nd.inputs[nm].default_value = SIL
print("[man] silhouette materials:", sorted(seen_m))
sc.frame_set(1)
print("[layout] eyes at", eye_c, "park", park, "B3", B3)
# cameras that look at the eyes
eyes_now = lambda: (eyes[0].matrix_world.translation + eyes[1].matrix_world.translation) * 0.5
CAM("A10", 120, [(SF["A10"], MF(0.36, 0.55, 1.72), eye_c - Vector((0, 0, 0.1))),
                 (nxt("A10") - 1, MF(0.36, 0.55, 1.72), eye_c - Vector((0, 0, 0.12)))], fstop=2.8, shake=0.006,
    lens_keys=[(SF["A10"], 110), (nxt("A10") - 1, 135)])
ots = eye_c + RGT * (-1.2) + Vector((0, 0, 0.9))
CAM("A11", 36, [(SF["A11"], MF(0.42, -1.25, 1.85), ots), (nxt("A11") - 1, MF(0.40, -0.92, 1.84), ots)], fstop=3.5, shake=0.004)
CAM("A12", 150, [(SF["A12"], MF(0.30, 0.6, 1.72), eye_c - Vector((0, 0, 0.05))),
                 (nxt("A12") - 1, MF(0.30, 0.6, 1.72), eye_c - Vector((0, 0, 0.06)))], fstop=2.8, shake=0.007,
    lens_keys=[(SF["A12"], 150), (nxt("A12") - 1, 170)])
CAM("A13", 50, [(SF["A13"], MF(-0.20, -1.65, 1.80), eye_c - Vector((0, 0, 0.1))),
                (nxt("A13") - 1, MF(-0.18, -1.45, 1.79), eye_c - Vector((0, 0, 0.1)))], fstop=2.8, shake=0.004)
sc.frame_set(SF["A15"] + 2); bpy.context.view_layer.update()
e2 = eyes_now()
CAM("A15", 34, [(SF["A15"], MF(-0.25, 1.05, 1.64), e2 - Vector((0, 0, 0.35))),
                (nxt("A15") - 1, MF(-0.55, 1.85, 1.60), e2 - Vector((0, 0, 0.3)))], fstop=3.2, shake=0.005)
sc.frame_set(1)
cams = []
for k in ORDER:
    c = CAMS[k]
    cam = bs.camera(k, lens=c["lens"], loc=tuple(c["keys"][0][1]), aim=tuple(c["keys"][0][2]), fstop=c["fstop"])
    for f, loc, aim in c["keys"]:
        bs.move(cam, f, loc=tuple(loc), aim=tuple(aim))
    for f, L in (c["lens_keys"] or []):
        bs.move(cam, f, lens=L)
    bs.shake(cam, c["shake"], speed=0.45)
    bs.cut(SF[k], cam)
    cams.append(cam)
sc.camera = cams[0]
cull(cams)
for m in bpy.data.materials:
    if any(k in m.name for k in ("twig", "dead_branch", "fern", "moss", "sapling", "branches")):
        m.use_transparent_shadow = False
sc.frame_end = END
bs.save(os.path.join(P, "scene.blend"))
json.dump({"shots": SF, "end": END, "fps": FPS, "stop_t": (STOP - 1) / FPS}, open(os.path.join(P, "data", "shots.json"), "w", encoding="utf-8"), indent=1)
print("[build] saved scene.blend; frames 1 -", END)
