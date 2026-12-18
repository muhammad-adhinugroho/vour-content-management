"""Amethyst glass object library: violet-glass / black-lacquer product renders.

Run (macOS / Windows / Linux, Blender 4.2+ incl. 5.x, built-in only):
    Blender -b -P glass.py -- <out dir> [name ...]

Names: gem crystal queen rook_black link card zero play crown cursor timeline
No names = render all. Each object becomes <out dir>/<name>.png
(RGBA, 1400 px on the long side, transparent background, soft contact shadow).

How it works
- Cycles, GPU if available (Metal / OptiX / CUDA / HIP / oneAPI) else CPU,
  OpenImageDenoise, 'Standard' view transform so the violet stays true.
- Film transparent: camera rays that miss the object become alpha 0.
  'Transparent Glass' is deliberately OFF: with it on, the glass turns into scalar
  alpha and loses its violet tint. Instead refraction rays see a lavender world
  (page colour #e7d6f3 -> #dab7f4), so the glass carries the page colour inside it
  and sits naturally on the Amethyst page. Reflection rays also see Blender's
  bundled studio HDRI (skipped if missing) for crisp white highlights.
- Env overrides for quick tests: AMETHYST_PX (long side), AMETHYST_SAMPLES.
- Glass = Principled transmission + volume absorption (thick parts go deeper
  violet) + a light-path trick so glass casts a soft, lighter shadow.
- A shadow-catcher floor under each object gives a soft grey alpha shadow.
- Framing is automatic: a tiny preview render finds the alpha box (object +
  shadow), then the camera zooms/shifts so the final frame hugs it with a margin.

Turntable (PNG sequence, same look as the stills):
    Blender -b -P glass.py -- <out dir> <name ...> --turn 48 [--deg 40] [--size 900] [--from 32]
writes <out dir>/turn/<name>/0000.png ... 0047.png. The object turns about its own
vertical (world Z) axis from -deg/2 to +deg/2 around the still's pose, cosine
ease-in-out; camera, lights and floor stay put (the shadow is re-traced every
frame). One framing for the whole sequence: previews at several angles are united
into one alpha box, so every frame has the same pixel size and nothing jitters.
No --deg = the per-object default in TURN_DEG. Fewer samples + OpenImageDenoise
with a fixed seed (AMETHYST_TURN_SAMPLES to override).
"""

import math
import os
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

LONG_SIDE = int(os.environ.get("AMETHYST_PX", 1400))
SAMPLES = 128
PREVIEW_PX = 360
MARGIN = 0.07          # of the long side, each side
ALPHA_CUT = 0.08       # alpha that counts as "content" when framing
ALPHA_KNEE = 0.012     # faint floor haze below this is removed from the final PNG
TAIL_KNEE = 0.05       # after the margin fade: trim the shadow's faint tail so it ends
                       # in its own soft shape, not in the rectangle of the frame

# page colours (sRGB hex) -> used for the world seen through the glass
PAGE_TOP = "#e7d6f3"
PAGE_BOTTOM = "#dab7f4"


# ----------------------------------------------------------------- helpers
def srgb(hexstr):
    """'#rrggbb' -> linear RGBA tuple."""
    h = hexstr.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255.0
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (out[0], out[1], out[2], 1.0)


def sock(node, ident, out=False):
    """Socket by identifier or name (robust across Blender versions)."""
    coll = node.outputs if out else node.inputs
    for s in coll:
        if s.identifier == ident:
            return s
    for s in coll:
        if s.name == ident:
            return s
    raise KeyError(f"{node.bl_idname}: no socket {ident}")


def set_in(node, name, value):
    try:
        sock(node, name).default_value = value
    except KeyError:
        pass


def link_obj(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def mesh_obj(name, bm, smooth_angle=None, mat=None):
    """bmesh -> object. smooth_angle=None => flat facets."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if smooth_angle is not None:
        lim = math.radians(smooth_angle)
        for f in bm.faces:
            f.smooth = True
        for e in bm.edges:
            if len(e.link_faces) == 2:
                try:
                    e.smooth = e.calc_face_angle() < lim
                except ValueError:
                    e.smooth = True
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    link_obj(obj)
    if mat:
        obj.data.materials.append(mat)
    return obj


def bake(obj, smooth_angle=None):
    """Apply modifiers / convert curves+text to a mesh, then smooth by angle."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(obj.evaluated_get(dg))
    mats = list(obj.data.materials) if hasattr(obj.data, "materials") else []
    new = bpy.data.objects.new(obj.name + "_m", me)
    new.matrix_world = obj.matrix_world.copy()
    link_obj(new)
    bpy.data.objects.remove(obj, do_unlink=True)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if smooth_angle is not None:
        lim = math.radians(smooth_angle)
        for f in bm.faces:
            f.smooth = True
        for e in bm.edges:
            if len(e.link_faces) == 2:
                try:
                    e.smooth = e.calc_face_angle() < lim
                except ValueError:
                    e.smooth = True
    else:
        for f in bm.faces:
            f.smooth = False
    bm.to_mesh(me)
    bm.free()
    if mats and not me.materials:
        for m in mats:
            me.materials.append(m)
    return new


def union(objs, smooth_angle=35):
    """Boolean-union objects into the first (exact solver). Avoids glass-in-glass seams."""
    base = objs[0]
    for o in objs[1:]:
        mod = base.modifiers.new("u", "BOOLEAN")
        mod.operation = "UNION"
        mod.solver = "EXACT"
        mod.object = o
        o.hide_render = True
    res = bake(base, smooth_angle)
    for o in objs[1:]:
        bpy.data.objects.remove(o, do_unlink=True)
    return res


def difference(obj, cutters, smooth_angle=35):
    for c in cutters:
        mod = obj.modifiers.new("d", "BOOLEAN")
        mod.operation = "DIFFERENCE"
        mod.solver = "EXACT"
        mod.object = c
        c.hide_render = True
    res = bake(obj, smooth_angle)
    for c in cutters:
        bpy.data.objects.remove(c, do_unlink=True)
    return res


def lathe(name, profile, segs=72, mat=None, smooth_angle=38):
    """Revolve a (r, z) profile around Z. Profile should start/end at r=0."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-6:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / segs),
                                        r * math.sin(2 * math.pi * i / segs), z))
                          for i in range(segs)])
    for a, b in zip(rings[:-1], rings[1:]):
        if len(a) == 1 and len(b) == 1:
            continue
        if len(a) == 1:
            for i in range(segs):
                bm.faces.new((a[0], b[i], b[(i + 1) % segs]))
        elif len(b) == 1:
            for i in range(segs):
                bm.faces.new((a[i], a[(i + 1) % segs], b[0]))
        else:
            for i in range(segs):
                bm.faces.new((a[i], a[(i + 1) % segs], b[(i + 1) % segs], b[i]))
    return mesh_obj(name, bm, smooth_angle, mat)


def rounded_rect(w, h, r, n=10):
    """2D rounded-rectangle outline (CCW), centred."""
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90),
                       (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def round_poly(pts, r, n=6):
    """Round the corners of a 2D polygon (fillet radius r)."""
    out = []
    m = len(pts)
    for i in range(m):
        p0, p1, p2 = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % m])
        d0, d1 = (p0 - p1).normalized(), (p2 - p1).normalized()
        ang = math.acos(max(-1, min(1, d0.dot(d1))))
        t = min(r / math.tan(ang / 2), (p0 - p1).length * 0.45, (p2 - p1).length * 0.45)
        a, b = p1 + d0 * t, p1 + d1 * t
        for k in range(n + 1):  # quadratic bezier a -> p1 -> b
            s = k / n
            q = a * (1 - s) ** 2 + p1 * 2 * s * (1 - s) + b * s * s
            out.append((q.x, q.y))
    return out


def extrude_poly(name, pts, depth, mat=None, bevel=0.0, bevel_segs=4, smooth_angle=40, z0=0.0):
    """Extrude a 2D outline (in XY) along +Z by depth, with an optional edge bevel."""
    bm = bmesh.new()
    bot = [bm.verts.new((x, y, z0)) for x, y in pts]
    top = [bm.verts.new((x, y, z0 + depth)) for x, y in pts]
    bm.faces.new(bot[::-1])
    bm.faces.new(top)
    n = len(pts)
    for i in range(n):
        bm.faces.new((bot[i], bot[(i + 1) % n], top[(i + 1) % n], top[i]))
    obj = mesh_obj(name, bm, None, mat)
    if bevel > 0:
        mod = obj.modifiers.new("bev", "BEVEL")
        mod.width = bevel
        mod.segments = bevel_segs
        mod.limit_method = "ANGLE"
        mod.angle_limit = math.radians(60)
        mod.harden_normals = False
        try:
            mod.profile = 0.5
        except AttributeError:
            pass
    obj = bake(obj, smooth_angle)
    if mat and not obj.data.materials:
        obj.data.materials.append(mat)
    return obj


def uv_sphere(name, r, loc, mat=None, segs=32):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=segs // 2, radius=r)
    bmesh.ops.translate(bm, verts=bm.verts[:], vec=Vector(loc))
    return mesh_obj(name, bm, 80, mat)


def box(name, size, loc, mat=None, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts[:])
    bmesh.ops.translate(bm, verts=bm.verts[:], vec=Vector(loc))
    obj = mesh_obj(name, bm, None, mat)
    if bevel > 0:
        mod = obj.modifiers.new("bev", "BEVEL")
        mod.width = bevel
        mod.segments = 4
        obj = bake(obj, 40)
        if mat and not obj.data.materials:
            obj.data.materials.append(mat)
    return obj


def transform(objs, rot_deg=(0, 0, 0), loc=(0, 0, 0), pivot=(0, 0, 0)):
    """Rotate (XYZ degrees) a group of objects about pivot, then move."""
    bpy.context.view_layer.update()
    R = Euler([math.radians(a) for a in rot_deg], "XYZ").to_matrix().to_4x4()
    M = Matrix.Translation(Vector(loc) + Vector(pivot)) @ R @ Matrix.Translation(-Vector(pivot))
    for o in objs:
        o.matrix_world = M @ o.matrix_world


def world_bbox(objs):
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def drop_to_floor(objs, lift=0.0):
    lo, _ = world_bbox(objs)
    for o in objs:
        o.location.z += lift - lo.z
    bpy.context.view_layer.update()


# --------------------------------------------------------------- materials
def _new_mat(name):
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True  # deprecated (always on) in Blender 5
    except Exception:
        pass
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    return m, nt, out


def glass_mat(name="violet_glass", tint="#fae8ff", absorb="#d95af8", density=0.8,
              ior=1.5, shadow_pass=0.6, deepen_base=None, dispersion=0.0):
    """Clear violet glass.

    tint        surface colour of the transmission (light lavender keeps it clear)
    absorb      colour the light turns while travelling through the glass
    density     how fast it deepens (per Blender unit; objects are ~2 units)
    shadow_pass 0..1 fraction of light shadow rays let through (lighter shadows)
    deepen_base (z0, z1): extra density below z0 fading out by z1 (object space)
    """
    m, nt, out = _new_mat(name)
    p = nt.nodes.new("ShaderNodeBsdfPrincipled")
    set_in(p, "Base Color", srgb(tint))
    set_in(p, "Roughness", 0.0)
    set_in(p, "IOR", ior)
    set_in(p, "Transmission Weight", 1.0)
    set_in(p, "Transmission", 1.0)
    set_in(p, "Specular IOR Level", 0.6)
    if dispersion:
        set_in(p, "Dispersion", dispersion)

    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    set_in(tr, "Color", srgb("#c9a6f2"))
    lp = nt.nodes.new("ShaderNodeLightPath")
    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    nt.links.new(sock(lp, "Is Shadow Ray", True), mul.inputs[0])
    mul.inputs[1].default_value = shadow_pass
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(sock(mul, "Value", True), mix.inputs[0])
    nt.links.new(p.outputs[0], mix.inputs[1])
    nt.links.new(tr.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], sock(out, "Surface"))

    vol = nt.nodes.new("ShaderNodeVolumeAbsorption")
    set_in(vol, "Color", srgb(absorb))
    if deepen_base:
        z0, z1 = deepen_base
        tc = nt.nodes.new("ShaderNodeTexCoord")
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(sock(tc, "Object", True), sep.inputs[0])
        mr = nt.nodes.new("ShaderNodeMapRange")
        nt.links.new(sock(sep, "Z", True), mr.inputs[0])
        mr.inputs[1].default_value = z0
        mr.inputs[2].default_value = z1
        mr.inputs[3].default_value = density * 3.2
        mr.inputs[4].default_value = density
        nt.links.new(mr.outputs[0], sock(vol, "Density"))
    else:
        set_in(vol, "Density", density)
    nt.links.new(vol.outputs[0], sock(out, "Volume"))
    return m


def lacquer_mat(name="black_lacquer", color="#060508", rough=0.22, glow=0.0):
    m, nt, out = _new_mat(name)
    p = nt.nodes.new("ShaderNodeBsdfPrincipled")
    set_in(p, "Base Color", srgb(color))
    if glow:
        set_in(p, "Emission Color", srgb(color))
        set_in(p, "Emission Strength", glow)
    set_in(p, "Roughness", rough)
    set_in(p, "Coat Weight", 1.0)
    set_in(p, "Coat Roughness", 0.02)
    set_in(p, "Specular IOR Level", 0.5)
    nt.links.new(p.outputs[0], sock(out, "Surface"))
    return m


def metal_mat(name="gold", color="#e8c27a", rough=0.18):
    m, nt, out = _new_mat(name)
    p = nt.nodes.new("ShaderNodeBsdfPrincipled")
    set_in(p, "Base Color", srgb(color))
    set_in(p, "Metallic", 1.0)
    set_in(p, "Roughness", rough)
    nt.links.new(p.outputs[0], sock(out, "Surface"))
    return m


def floor_mat():
    m, nt, out = _new_mat("floor")
    p = nt.nodes.new("ShaderNodeBsdfDiffuse")
    set_in(p, "Color", srgb("#eadcf7"))
    nt.links.new(p.outputs[0], sock(out, "Surface"))
    return m


def emit_mat(name, color, strength=1.0):
    m, nt, out = _new_mat(name)
    e = nt.nodes.new("ShaderNodeEmission")
    set_in(e, "Color", srgb(color))
    set_in(e, "Strength", strength)
    nt.links.new(e.outputs[0], sock(out, "Surface"))
    return m


# ------------------------------------------------------------ scene setup
def find_hdri(name="studio.exr"):
    for kind in ("LOCAL", "SYSTEM"):
        try:
            base = bpy.utils.resource_path(kind)
        except Exception:
            continue
        for sub in (("datafiles", "studiolights", "world"),):
            p = os.path.join(base, *sub, name)
            if os.path.isfile(p):
                return p
    p = os.path.join(os.path.dirname(bpy.app.binary_path), "datafiles", "studiolights", "world", name)
    return p if os.path.isfile(p) else None


def setup_world(hdri_gain=0.9):
    w = bpy.data.worlds.new("lavender")
    bpy.context.scene.world = w
    try:
        w.use_nodes = True
    except Exception:
        pass
    nt = w.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputWorld")

    # lavender gradient by view direction (down = page bottom, up = page top)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(sock(tc, "Generated", True), sep.inputs[0])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    # Generated for world = direction; Z in [-1, 1] -> remap
    mr = nt.nodes.new("ShaderNodeMapRange")
    nt.links.new(sock(sep, "Z", True), mr.inputs[0])
    mr.inputs[1].default_value = -0.4
    mr.inputs[2].default_value = 0.5
    nt.links.new(mr.outputs[0], ramp.inputs[0])
    ramp.color_ramp.elements[0].color = srgb(PAGE_BOTTOM)
    ramp.color_ramp.elements[1].color = srgb(PAGE_TOP)

    lav = nt.nodes.new("ShaderNodeBackground")
    nt.links.new(ramp.outputs[0], lav.inputs[0])
    # bright for refraction (the page glowing through the glass), dim for diffuse
    # bounces so the floor shadow is a tight key-light shadow, not a wide haze
    lpd = nt.nodes.new("ShaderNodeLightPath")
    st = nt.nodes.new("ShaderNodeMath")
    st.operation = "MULTIPLY_ADD"
    nt.links.new(sock(lpd, "Is Diffuse Ray", True), st.inputs[0])
    st.inputs[1].default_value = -0.95
    st.inputs[2].default_value = 1.3
    nt.links.new(st.outputs[0], sock(lav, "Strength"))

    gloss_col = ramp.outputs[0]
    hdri = find_hdri()
    if hdri:
        env = nt.nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(hdri, check_existing=True)
        # rotate the HDRI so its key window sits top-left
        mp = nt.nodes.new("ShaderNodeMapping")
        tc2 = nt.nodes.new("ShaderNodeTexCoord")
        nt.links.new(sock(tc2, "Generated", True), mp.inputs[0])
        set_in(mp, "Rotation", (0, 0, math.radians(110)))
        nt.links.new(mp.outputs[0], env.inputs[0])
        sc = nt.nodes.new("ShaderNodeVectorMath")
        sc.operation = "SCALE"
        nt.links.new(env.outputs[0], sc.inputs[0])
        sock(sc, "Scale").default_value = hdri_gain
        sc2 = nt.nodes.new("ShaderNodeVectorMath")
        sc2.operation = "SCALE"
        nt.links.new(ramp.outputs[0], sc2.inputs[0])
        sock(sc2, "Scale").default_value = 0.55
        add = nt.nodes.new("ShaderNodeVectorMath")
        add.operation = "ADD"
        nt.links.new(sc.outputs[0], add.inputs[0])
        nt.links.new(sc2.outputs[0], add.inputs[1])
        gloss_col = add.outputs[0]

    gl = nt.nodes.new("ShaderNodeBackground")
    nt.links.new(gloss_col, gl.inputs[0])
    set_in(gl, "Strength", 1.0)
    lp = nt.nodes.new("ShaderNodeLightPath")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(sock(lp, "Is Glossy Ray", True), mix.inputs[0])
    nt.links.new(lav.outputs[0], mix.inputs[1])
    nt.links.new(gl.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], sock(out, "Surface"))


def add_light(name, kind, loc, target, power, size=1.0, size_y=None, color=(1, 1, 1), shadow=False):
    ld = bpy.data.lights.new(name, kind)
    ld.energy = power
    ld.use_shadow = shadow   # only the key casts the contact shadow
    ld.color = color
    if kind == "AREA":
        if size_y:
            ld.shape = "RECTANGLE"
            ld.size, ld.size_y = size, size_y
        else:
            ld.size = size
    ob = bpy.data.objects.new(name, ld)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    try:
        ob.visible_camera = False
    except AttributeError:
        pass
    link_obj(ob)
    return ob


def setup_lights(c=Vector((0, 0, 0.8))):
    """Soft key top-left, two strip lights for the long glass highlights, rim right."""
    add_light("key", "AREA", (-4.5, -4.0, 6.5), c, 2600, size=3.5, shadow=True)
    add_light("strip_l", "AREA", (-3.6, -2.2, 2.2), c, 520, size=0.35, size_y=4.5)
    add_light("strip_r", "AREA", (3.8, 1.6, 2.6), c, 900, size=0.35, size_y=4.5)
    add_light("top", "AREA", (0.6, 1.2, 6.0), c, 420, size=4.0, size_y=0.6)
    add_light("front", "AREA", (1.5, -6.0, 1.5), c, 260, size=2.5, size_y=1.0)
    # small hot lights: pin-point sparkles on facets and edges
    for i, loc in enumerate(((-2.2, -3.2, 4.2), (2.6, -2.8, 3.6), (0.4, -4.2, 5.2), (-3.4, 0.5, 3.0))):
        add_light(f"spark{i}", "AREA", loc, c, 120, size=0.22)


def setup_flags(c=Vector((0, 0, 0.8))):
    """Product-photo 'flags': dark violet cards behind/beside the object, invisible to
    the camera, shadows and diffuse light; only reflections and refraction see them,
    which gives the glass its crisp dark edges. Plus a soft white panel above."""
    def card(name, loc, w, h, mat):
        bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
        bmesh.ops.scale(bm, vec=Vector((w, h, 1)), verts=bm.verts[:])
        ob = mesh_obj(name, bm, None, mat)
        ob.location = loc
        ob.rotation_euler = (Vector(c) - Vector(loc)).to_track_quat("Z", "Y").to_euler()
        ob.visible_camera = False
        ob.visible_shadow = False
        ob.visible_diffuse = False
        ob.visible_volume_scatter = False
        return ob
    dark = emit_mat("flag_dark", "#2a0b4d", 1.0)
    card("flag_l", (-4.2, 3.6, 1.6), 2.2, 6.0, dark)
    card("flag_r", (4.6, 3.0, 1.6), 2.0, 6.0, dark)
    card("flag_back", (0.3, 6.5, 0.4), 3.0, 1.2, dark)
    # soft white panel for broad reflections: a shadowless area light, not an
    # emissive mesh (a mesh light would cast a wide grey haze on the shadow catcher)
    add_light("soft_top", "AREA", (-1.5, -1.0, 6.0), c, 90, size=3.0)


def setup_floor(z=0.0):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=20)
    bmesh.ops.translate(bm, verts=bm.verts[:], vec=Vector((0, 0, z)))
    ob = mesh_obj("floor", bm, None, floor_mat())
    ob.is_shadow_catcher = True
    return ob


def setup_render(samples):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    cy = sc.cycles
    # GPU if any
    use_gpu = False
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for dev_type in ("METAL", "OPTIX", "CUDA", "HIP", "ONEAPI"):
            try:
                prefs.compute_device_type = dev_type
            except TypeError:
                continue
            prefs.get_devices()
            devs = [d for d in prefs.devices if d.type == dev_type]
            if devs:
                for d in prefs.devices:
                    d.use = d.type == dev_type
                use_gpu = True
                break
    except Exception as e:  # noqa
        print("GPU setup failed:", e)
    cy.device = "GPU" if use_gpu else "CPU"
    cy.samples = samples
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = 0.006
    cy.use_denoising = True
    try:
        cy.denoiser = "OPENIMAGEDENOISE"
        cy.denoising_input_passes = "RGB_ALBEDO_NORMAL"
        cy.denoising_prefilter = "ACCURATE"
    except Exception:
        pass
    cy.max_bounces = 32
    cy.diffuse_bounces = 3
    cy.glossy_bounces = 12
    cy.transmission_bounces = 32
    cy.transparent_max_bounces = 16
    cy.volume_bounces = 0
    cy.caustics_reflective = False
    cy.caustics_refractive = False
    cy.blur_glossy = 0.0
    cy.sample_clamp_indirect = 10.0
    sc.render.film_transparent = True
    try:
        cy.film_transparent_glass = False  # glass stays opaque in alpha, shows lavender inside
    except Exception:
        pass
    sc.render.filter_size = 1.2
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.0
    sc.view_settings.gamma = 1.0
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "8"
    sc.render.image_settings.compression = 15
    sc.render.resolution_percentage = 100
    return use_gpu


def setup_camera(target, elev=18, azim=0, dist=9.0, lens=85):
    cd = bpy.data.cameras.new("cam")
    cd.lens = lens
    cd.sensor_width = 36
    cd.sensor_fit = "AUTO"
    cam = bpy.data.objects.new("cam", cd)
    e, a = math.radians(elev), math.radians(azim)
    t = Vector(target)
    cam.location = t + dist * Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    cam.rotation_euler = (t - cam.location).to_track_quat("-Z", "Y").to_euler()
    link_obj(cam)
    bpy.context.scene.camera = cam
    return cam


# --------------------------------------------------------------- objects
# Each builder returns dict(render=[objs], frame=[objs], cam=dict(...), floor=z)
# 'frame' objects define the framing (preview); 'render' objects appear in the PNG.

def build_gem():
    # IOR above real amethyst (1.54) on purpose: more internal reflection = more sparkle
    g = glass_mat("gem_glass", tint="#fae8ff", absorb="#d95af8", density=1.1, ior=2.05, shadow_pass=0.7,
                  dispersion=0.035)
    bm = bmesh.new()
    rc = 1.0
    T = [bm.verts.new((0.56 * math.cos(k * math.pi / 4), 0.56 * math.sin(k * math.pi / 4), 0.34)) for k in range(8)]
    C = [bm.verts.new((0.82 * math.cos(k * math.pi / 4 + math.pi / 8), 0.82 * math.sin(k * math.pi / 4 + math.pi / 8), 0.19)) for k in range(8)]
    Gt = [bm.verts.new((rc * math.cos(i * math.pi / 8), rc * math.sin(i * math.pi / 8), 0.025)) for i in range(16)]
    Gb = [bm.verts.new((rc * math.cos(i * math.pi / 8), rc * math.sin(i * math.pi / 8), -0.025)) for i in range(16)]
    P = [bm.verts.new((0.52 * math.cos(k * math.pi / 4 + math.pi / 8), 0.52 * math.sin(k * math.pi / 4 + math.pi / 8), -0.40)) for k in range(8)]
    cul = bm.verts.new((0, 0, -0.86))
    bm.faces.new(T)
    for k in range(8):
        k1 = (k + 1) % 8
        bm.faces.new((T[k], T[k1], C[k]))                       # star
        bm.faces.new((T[k], C[k - 1], Gt[2 * k], C[k]))          # bezel (kite)
        bm.faces.new((C[k], Gt[2 * k], Gt[2 * k + 1]))           # upper girdle
        bm.faces.new((C[k], Gt[2 * k + 1], Gt[(2 * k + 2) % 16]))
    for i in range(16):
        i1 = (i + 1) % 16
        bm.faces.new((Gt[i], Gt[i1], Gb[i1], Gb[i]))            # girdle band
    for k in range(8):
        k1 = (k + 1) % 8
        # P[k] sits at angle k*45+22.5, i.e. above Gb[2k+1]
        bm.faces.new((Gb[2 * k], Gb[2 * k + 1], P[k]))           # lower girdle
        bm.faces.new((Gb[2 * k + 1], Gb[(2 * k + 2) % 16], P[k]))
        bm.faces.new((Gb[(2 * k + 2) % 16], P[k1], P[k]))
        bm.faces.new((P[k], P[k1], cul))                         # pavilion main
    gem = mesh_obj("gem", bm, None, g)
    gem.scale = (1.25, 1.25, 1.25)
    transform([gem], rot_deg=(0, 0, 12))
    transform([gem], rot_deg=(27, 0, 0))     # table tilted ~25 deg toward the camera (-Y)
    drop_to_floor([gem], lift=0.06)
    lo, hi = world_bbox([gem])
    return dict(render=[gem], frame=[gem], cam=dict(target=(lo + hi) / 2, elev=21, azim=0, dist=10))


def build_crystal():
    g = glass_mat("crystal_glass", tint="#fae8ff", absorb="#d95af8", density=1.5,
                  deepen_base=(0.0, 1.0))
    parts = []
    # base: a squashed, faceted rock
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
    import random
    rnd = random.Random(7)
    for v in bm.verts:
        v.co.x *= 1.0 * (1 + 0.12 * rnd.uniform(-1, 1))
        v.co.y *= 0.8 * (1 + 0.12 * rnd.uniform(-1, 1))
        v.co.z *= 0.34 * (1 + 0.15 * rnd.uniform(-1, 1))
    bmesh.ops.translate(bm, verts=bm.verts[:], vec=Vector((0, 0, 0.2)))
    parts.append(mesh_obj("base", bm, None, g))

    def prism(name, r, h, tip, tilt, lean_az, root):
        """Hex prism with a pointed tip, leaning `tilt` deg toward azimuth lean_az (0=+X, 90=+Y)."""
        bm = bmesh.new()
        bot = [bm.verts.new((r * math.cos(i * math.pi / 3), r * math.sin(i * math.pi / 3), -0.4)) for i in range(6)]
        top = [bm.verts.new((r * math.cos(i * math.pi / 3), r * math.sin(i * math.pi / 3), h)) for i in range(6)]
        apex = bm.verts.new((0, 0, h + tip))
        bm.faces.new(bot[::-1])
        for i in range(6):
            j = (i + 1) % 6
            bm.faces.new((bot[i], bot[j], top[j], top[i]))
            bm.faces.new((top[i], top[j], apex))
        o = mesh_obj(name, bm, None, g)
        az = math.radians(lean_az)
        axis = Vector((-math.sin(az), math.cos(az), 0))
        o.matrix_world = (Matrix.Translation(Vector(root)) @ Matrix.Rotation(math.radians(tilt), 4, axis)
                          @ Matrix.Rotation(math.radians(rnd.uniform(0, 60)), 4, "Z"))
        return o

    #        r     h     tip   tilt lean  root
    spec = [(0.36, 2.3, 0.62, 4, 90, (0.0, 0.05, 0.2)),
            (0.27, 1.65, 0.46, 24, 180, (-0.35, 0.0, 0.2)),
            (0.30, 1.85, 0.5, 21, 0, (0.38, 0.0, 0.2)),
            (0.22, 1.15, 0.36, 42, 200, (-0.55, -0.2, 0.15)),
            (0.22, 1.1, 0.36, 44, 335, (0.55, -0.2, 0.15)),
            (0.24, 1.4, 0.42, 25, 75, (0.12, 0.38, 0.2)),
            (0.17, 0.85, 0.3, 50, 255, (-0.05, -0.35, 0.15))]
    for i, sp in enumerate(spec):
        parts.append(prism(f"p{i}", *sp))
    obj = union(parts, smooth_angle=None)
    drop_to_floor([obj])
    lo, hi = world_bbox([obj])
    return dict(render=[obj], frame=[obj], cam=dict(target=(lo + hi) / 2, elev=18, azim=0, dist=11))


def _queen(mat):
    prof = [(0, 0), (0.62, 0), (0.64, 0.05), (0.64, 0.12), (0.58, 0.17), (0.56, 0.21),
            (0.47, 0.27), (0.44, 0.33), (0.47, 0.37), (0.44, 0.41), (0.34, 0.46),
            (0.27, 0.62), (0.21, 0.95), (0.17, 1.35), (0.155, 1.6), (0.20, 1.66),
            (0.30, 1.69), (0.30, 1.74), (0.20, 1.77), (0.17, 1.80), (0.23, 1.83),
            (0.23, 1.87), (0.17, 1.90), (0.19, 2.02), (0.28, 2.20), (0.31, 2.24),
            (0.28, 2.25), (0.12, 2.18), (0.07, 2.22), (0.0, 2.28)]
    body = lathe("queen", prof, 96, mat, 36)
    parts = [body]
    for k in range(8):
        a = k * math.pi / 4
        parts.append(uv_sphere(f"qb{k}", 0.055, (0.29 * math.cos(a), 0.29 * math.sin(a), 2.27), mat, 20))
    parts.append(uv_sphere("qtop", 0.09, (0, 0, 2.33), mat, 24))
    return union(parts, 36)


def _rook(mat):
    prof = [(0, 0), (0.55, 0), (0.57, 0.05), (0.57, 0.11), (0.51, 0.15), (0.49, 0.19),
            (0.41, 0.25), (0.39, 0.3), (0.41, 0.34), (0.37, 0.38), (0.30, 0.44),
            (0.27, 0.8), (0.29, 0.98), (0.36, 1.03), (0.37, 1.07), (0.40, 1.10),
            (0.40, 1.34), (0.0, 1.34)]
    body = lathe("rook", prof, 96, mat, 36)
    # crenellations: hollow top + 3 crossing slots -> 6 merlons
    hole = lathe("hole", [(0, 1.22), (0.27, 1.22), (0.27, 1.5), (0, 1.5)], 64)
    cutters = [hole]
    for k in range(3):
        c = box(f"slot{k}", (1.2, 0.13, 0.3), (0, 0, 1.36))
        c.rotation_euler.z = math.radians(30 + 60 * k)
        cutters.append(c)
    bpy.context.view_layer.update()
    return difference(body, cutters, 36)


def _chess_scene(which):
    q = _queen(glass_mat("queen_glass", tint="#fae8ff", absorb="#d95af8", density=1.7))
    r = _rook(lacquer_mat())
    q.location.x = 0
    r.location.x = 0
    bpy.context.view_layer.update()
    lo, hi = world_bbox([q, r])
    cam = dict(target=(lo + hi) / 2, elev=10, azim=0, dist=12)
    render = [q] if which == "queen" else [r]
    return dict(render=render, frame=[q, r], cam=cam)


def build_queen():
    return _chess_scene("queen")


def build_rook_black():
    return _chess_scene("rook")


def _stadium(name, mat, L=0.55, R=0.42, t=0.12):
    bm = bmesh.new()
    nu, nv = 64, 24
    rings = []
    for i in range(nu):
        a = 2 * math.pi * i / nu
        cx, cy = R * math.cos(a), R * math.sin(a)
        cx += L if math.cos(a) > 1e-6 else (-L if math.cos(a) < -1e-6 else 0)
        ring = []
        for j in range(nv):
            b = 2 * math.pi * j / nv
            d = R + t * math.cos(b)
            x = d * math.cos(a) + (cx - R * math.cos(a))
            y = d * math.sin(a)
            z = t * math.sin(b)
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    for i in range(nu):
        a, b = rings[i], rings[(i + 1) % nu]
        for j in range(nv):
            bm.faces.new((a[j], b[j], b[(j + 1) % nv], a[(j + 1) % nv]))
    return mesh_obj(name, bm, 60, mat)


def build_link():
    g = glass_mat("link_glass", tint="#fae8ff", absorb="#d95af8", density=2.6)
    L, R, t = 0.55, 0.42, 0.13
    a = _stadium("linkA", g, L, R, t)
    b = _stadium("linkB", g, L, R, t)
    a.location.x = -(L + R) * 0.52
    b.location.x = (L + R) * 0.52
    b.rotation_euler.x = math.radians(90)
    transform([a, b], rot_deg=(0, -24, 28))
    transform([a, b], rot_deg=(18, 0, 0))
    drop_to_floor([a, b], lift=0.12)
    lo, hi = world_bbox([a, b])
    return dict(render=[a, b], frame=[a, b], cam=dict(target=(lo + hi) / 2, elev=16, azim=0, dist=11))


def build_card():
    g = glass_mat("card_glass", tint="#fae8ff", absorb="#d95af8", density=3.0)
    gold = metal_mat()
    W, H, T = 3.4, 2.14, 0.12
    card = extrude_poly("card", rounded_rect(W, H, 0.2, 10), T, g, bevel=0.025, bevel_segs=3)
    parts = [card]
    # chip (gold, slightly proud of the face) + contact lines in black
    chip = extrude_poly("chip", rounded_rect(0.52, 0.40, 0.07, 6), 0.025, gold, bevel=0.008, bevel_segs=2, z0=T - 0.005)
    chip.location = (-1.05, 0.2, 0)
    parts.append(chip)
    blk = lacquer_mat("chip_lines", "#3a2a14", 0.3)
    for dy in (-0.07, 0.07):
        ln = box("cl", (0.5, 0.012, 0.004), (-1.05, 0.2 + dy, T + 0.021), blk)
        parts.append(ln)
    ln = box("cv", (0.012, 0.38, 0.004), (-1.05, 0.2, T + 0.021), blk)
    parts.append(ln)
    # embossed number groups + name line (raised glass, subtle)
    emb = glass_mat("emboss_glass", tint="#fbf2ff", absorb="#e8a0fb", density=0.6)
    for gi in range(4):
        for di in range(4):
            x = -1.35 + gi * 0.74 + di * 0.15
            bump = extrude_poly("d", rounded_rect(0.1, 0.17, 0.035, 4), 0.022, emb, bevel=0.008, bevel_segs=2, z0=T - 0.004)
            bump.location = (x, -0.32, 0)
            parts.append(bump)
    for k, w in enumerate((1.2, 0.55)):
        bar = extrude_poly("n", rounded_rect(w, 0.09, 0.04, 4), 0.016, emb, bevel=0.006, bevel_segs=2, z0=T - 0.004)
        bar.location = (-1.6 + w / 2 + k * 1.35, -0.72, 0)
        parts.append(bar)
    transform(parts, rot_deg=(62, 0, 0))     # stand it up, leaning back
    transform(parts, rot_deg=(0, 0, -28))    # 3/4 turn
    transform(parts, rot_deg=(0, -8, 0))
    drop_to_floor(parts, lift=0.08)
    lo, hi = world_bbox(parts)
    return dict(render=parts, frame=parts, cam=dict(target=(lo + hi) / 2, elev=14, azim=0, dist=12))


def find_font():
    cands = [
        "/System/Library/Fonts/Supplemental/Arial Black.ttf",
        "/Library/Fonts/Arial Black.ttf",
        r"C:\Windows\Fonts\ariblk.ttf",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]
    for c in cands:
        if os.path.isfile(c):
            return bpy.data.fonts.load(c, check_existing=True)
    return None  # Blender built-in font


def text_obj(body, mat, size=1.6, extrude=0.2, bevel=0.035, spacing=1.0):
    cu = bpy.data.curves.new("txt", "FONT")
    cu.body = body
    f = find_font()
    if f:
        cu.font = f
    cu.size = size
    cu.extrude = extrude
    cu.bevel_depth = bevel
    cu.bevel_resolution = 4
    cu.align_x = "CENTER"
    cu.align_y = "BOTTOM_BASELINE"
    cu.space_character = spacing
    cu.resolution_u = 16
    ob = bpy.data.objects.new("txt", cu)
    link_obj(ob)
    ob.data.materials.append(mat)
    return bake(ob, 40)


def build_zero():
    g = glass_mat("zero_glass", tint="#fae8ff", absorb="#d95af8", density=2.4)
    t = text_obj("$0", g, size=2.2, extrude=0.28, bevel=0.05, spacing=1.05)
    transform([t], rot_deg=(90, 0, 0))
    transform([t], rot_deg=(0, 0, 24))
    drop_to_floor([t])
    lo, hi = world_bbox([t])
    c = (lo + hi) / 2
    for o in [t]:
        o.location.x -= c.x
        o.location.y -= c.y
    lo, hi = world_bbox([t])
    return dict(render=[t], frame=[t], cam=dict(target=(lo + hi) / 2, elev=12, azim=0, dist=12))


def build_play():
    g = glass_mat("play_glass", tint="#fae8ff", absorb="#d95af8", density=2.0)
    white = lacquer_mat("white_lacquer", "#ffffff", 0.3, glow=0.45)
    W, H, T = 2.6, 1.85, 0.42
    tile = extrude_poly("tile", rounded_rect(W, H, 0.5, 12), T, g, bevel=0.12, bevel_segs=5)
    tri = [(-0.36, 0.45), (-0.36, -0.45), (0.46, 0.0)]
    play = extrude_poly("tri", round_poly(tri, 0.09, 6), 0.12, white, bevel=0.03, bevel_segs=3, z0=T - 0.01)
    play.location.x = 0.03
    parts = [tile, play]
    transform(parts, rot_deg=(78, 0, 0))
    transform(parts, rot_deg=(0, 0, -26))
    drop_to_floor(parts)
    lo, hi = world_bbox(parts)
    return dict(render=parts, frame=parts, cam=dict(target=(lo + hi) / 2, elev=14, azim=0, dist=12))


def build_crown():
    g = glass_mat("crown_glass", tint="#fae8ff", absorb="#d95af8", density=3.0)
    R, base_h, tip_h, n_tips, th = 1.0, 0.55, 0.75, 5, 0.12
    segs = 200
    bm = bmesh.new()

    def top_z(a):
        ph = (a * n_tips / (2 * math.pi)) % 1.0
        tri = 1 - abs(ph - 0.5) * 2            # 0 at valleys, 1 at tips
        return base_h + tip_h * (tri ** 1.6)

    rows = []
    for rr in (R, R - th):
        rows.append([bm.verts.new((rr * math.cos(2 * math.pi * i / segs + math.pi / 2), rr * math.sin(2 * math.pi * i / segs + math.pi / 2), 0.0)) for i in range(segs)])
        rows.append([bm.verts.new((rr * math.cos(2 * math.pi * i / segs + math.pi / 2), rr * math.sin(2 * math.pi * i / segs + math.pi / 2), top_z(2 * math.pi * i / segs))) for i in range(segs)])
    ob_, ot, ib, it = rows
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((ob_[i], ob_[j], ot[j], ot[i]))   # outer
        bm.faces.new((ib[j], ib[i], it[i], it[j]))     # inner
        bm.faces.new((ot[i], ot[j], it[j], it[i]))     # top rim
        bm.faces.new((ob_[j], ob_[i], ib[i], ib[j]))   # bottom
    band = mesh_obj("band", bm, 50, g)
    parts = [band]
    for k in range(n_tips):
        a = 2 * math.pi * (k + 0.5) / n_tips + math.pi / 2
        rr = R - th / 2
        parts.append(uv_sphere(f"ball{k}", 0.11, (rr * math.cos(a), rr * math.sin(a), base_h + tip_h + 0.06), g, 24))
    # rounded rims top/bottom of the band
    for z in (0.06, base_h - 0.02):
        bm = bmesh.new()
        nu, nv, t = 128, 16, 0.075 if z < 0.1 else 0.05
        rings = []
        for i in range(nu):
            a = 2 * math.pi * i / nu
            rings.append([bm.verts.new(((R - th / 2 + (th / 2 + t) * math.cos(2 * math.pi * j / nv)) * math.cos(a),
                                        (R - th / 2 + (th / 2 + t) * math.cos(2 * math.pi * j / nv)) * math.sin(a),
                                        z + t * math.sin(2 * math.pi * j / nv))) for j in range(nv)])
        for i in range(nu):
            A, B = rings[i], rings[(i + 1) % nu]
            for j in range(nv):
                bm.faces.new((A[j], B[j], B[(j + 1) % nv], A[(j + 1) % nv]))
        parts.append(mesh_obj("rim", bm, 70, g))
    obj = union(parts, 50)
    transform([obj], rot_deg=(0, 0, 0))
    drop_to_floor([obj])
    lo, hi = world_bbox([obj])
    return dict(render=[obj], frame=[obj], cam=dict(target=(lo + hi) / 2, elev=20, azim=0, dist=11))


def build_cursor():
    g = glass_mat("cursor_glass", tint="#fae8ff", absorb="#d95af8", density=2.3)
    pts = [(0, 0), (0, -17.2), (4.1, -13.4), (6.9, -19.6), (9.6, -18.4), (6.9, -12.4), (12.3, -12.4)]
    s = 0.13
    pts = [(x * s, y * s) for x, y in pts]
    pts = round_poly(pts, 0.12, 5)
    cur = extrude_poly("cursor", pts, 0.4, g, bevel=0.07, bevel_segs=4)
    lo, hi = world_bbox([cur])
    c = (lo + hi) / 2
    cur.location -= Vector((c.x, c.y, 0))
    transform([cur], rot_deg=(70, 0, 0))
    transform([cur], rot_deg=(0, 0, -30))
    transform([cur], rot_deg=(0, 12, 0))
    drop_to_floor([cur], lift=0.15)
    lo, hi = world_bbox([cur])
    return dict(render=[cur], frame=[cur], cam=dict(target=(lo + hi) / 2, elev=16, azim=0, dist=12))


def build_timeline():
    g = glass_mat("tl_glass", tint="#fbefff", absorb="#e090fa", density=0.6)
    shades = [glass_mat("clip_deep", tint="#e0b0ff", absorb="#c040f0", density=4.0),
              glass_mat("clip_mid", tint="#f0d4ff", absorb="#d95af8", density=2.4),
              glass_mat("clip_light", tint="#fbefff", absorb="#e8a0fb", density=1.2)]
    black = lacquer_mat()
    W, H, T = 4.4, 2.5, 0.14
    slab = extrude_poly("slab", rounded_rect(W, H, 0.22, 10), T, g, bevel=0.04, bevel_segs=3)
    parts = [slab]
    rows = [[(-1.95, -0.85, 0), (-0.75, 0.25, 1), (0.35, 1.95, 0)],
            [(-1.95, -1.2, 2), (-1.1, 0.7, 1), (0.85, 1.95, 2)],
            [(-1.95, 0.1, 1), (0.25, 1.4, 0), (1.55, 1.95, 2)]]
    for ri, row in enumerate(rows):
        y = 0.72 - ri * 0.62
        for x0, x1, s in row:
            w = x1 - x0 - 0.06
            blk = extrude_poly("clip", rounded_rect(w, 0.46, 0.1, 6), 0.12, shades[s], bevel=0.03, bevel_segs=3, z0=T + 0.002)
            blk.location = ((x0 + x1) / 2, y, 0)
            parts.append(blk)
    # playhead: thin black bar standing above the rows + a rounded head
    px = 0.55
    bar = box("ph", (0.035, 2.2, 0.03), (px, -0.05, T + 0.15), black, bevel=0.01)
    head = extrude_poly("phh", round_poly([(-0.14, 0.1), (0.14, 0.1), (0.14, -0.06), (0, -0.2), (-0.14, -0.06)], 0.04, 4),
                        0.05, black, bevel=0.012, bevel_segs=2, z0=T + 0.13)
    head.location = (px, 1.15, 0)
    parts += [bar, head]
    transform(parts, rot_deg=(0, 0, -18))
    drop_to_floor(parts)
    lo, hi = world_bbox(parts)
    return dict(render=parts, frame=parts, cam=dict(target=(lo + hi) / 2, elev=48, azim=0, dist=13))


BUILDERS = {
    "gem": build_gem,
    "zero": build_zero,
    "card": build_card,
    "link": build_link,
    "timeline": build_timeline,
    "play": build_play,
    "crown": build_crown,
    "crystal": build_crystal,
    "queen": build_queen,
    "rook_black": build_rook_black,
    "cursor": build_cursor,
}


# ------------------------------------------------------------ rendering
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def alpha_box(path):
    img = bpy.data.images.load(path)
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    a = px.reshape(h, w, 4)[:, :, 3]           # row 0 = bottom
    m = a > ALPHA_CUT
    e = m.copy()                                # 3x3 erosion: drop isolated specks
    e[1:-1, 1:-1] = (m[1:-1, 1:-1] & m[:-2, 1:-1] & m[2:, 1:-1] & m[1:-1, :-2] & m[1:-1, 2:])
    e[0, :] = e[-1, :] = False
    e[:, 0] = e[:, -1] = False
    ys, xs = np.nonzero(e)
    if len(xs) == 0:
        return None
    return xs.min(), xs.max() + 1, ys.min(), ys.max() + 1, w, h


def clean_alpha(path):
    """Remove the near-invisible haze the shadow catcher leaves across the floor."""
    img = bpy.data.images.load(path)
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(-1, 4)
    a = np.clip((px[:, 3] - ALPHA_KNEE) / (1 - ALPHA_KNEE), 0, 1).reshape(h, w)
    # fade the shadow out inside the margin band so it never ends in a hard edge
    band = MARGIN * 0.85 * max(w, h)

    def ramp(n):
        d = np.minimum(np.arange(n), np.arange(n)[::-1]).astype(np.float32)
        t = np.clip(d / band, 0, 1)
        return t * t * (3 - 2 * t)
    a *= ramp(h)[:, None] * ramp(w)[None, :]
    a = np.clip((a - TAIL_KNEE) / (1 - TAIL_KNEE), 0, 1)
    px[:, 3] = a.ravel()
    img.pixels.foreach_set(px.ravel())
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def render_one(name, out_dir, samples=SAMPLES):
    t0 = time.time()
    reset()
    use_gpu = setup_render(samples)
    setup_world()
    spec = BUILDERS[name]()
    setup_floor(0.0)
    setup_flags()
    lo, hi = world_bbox(spec["frame"])
    c = spec["cam"]
    radius = (hi - lo).length / 2
    lens = 85
    cam = setup_camera(c["target"], c.get("elev", 15), c.get("azim", 0), c.get("dist", 10), lens)
    # wide start: frame fits ~2.6x the bounding radius
    half = math.atan(radius * 1.5 / c.get("dist", 10))
    cam.data.lens = 18.0 / math.tan(half)

    sc = bpy.context.scene
    render_set = set(o.name for o in spec["render"])
    frame_set = set(o.name for o in spec["frame"])
    geo = [o for o in sc.objects if o.type in ("MESH", "CURVE", "FONT")
           and o.name != "floor" and not o.name.startswith(("flag", "soft"))]

    # 1) preview (framing objects only)
    for o in geo:
        o.hide_render = o.name not in frame_set
    sc.render.resolution_x = sc.render.resolution_y = PREVIEW_PX
    sc.cycles.samples = 12
    prev = os.path.join(out_dir, f"_{name}_frame.png")
    sc.render.filepath = prev
    for _try in range(3):
        bpy.ops.render.render(write_still=True)
        box_ = alpha_box(prev)
        os.remove(prev)
        if box_ is None:
            raise RuntimeError(f"{name}: preview is empty")
        x0, x1, y0, y1, w, h = box_
        if x0 > 1 and y0 > 1 and x1 < w - 1 and y1 < h - 1:
            break
        cam.data.lens *= 0.65   # content touches the edge: widen and retry
    # normalised (frame = 1.0 wide/high, centre 0)
    bw, bh = (x1 - x0) / w, (y1 - y0) / h
    cx, cy = (x0 + x1) / 2 / w - 0.5, (y0 + y1) / 2 / h - 0.5
    s = max(bw, bh) * (1 + 2 * MARGIN)
    cam.data.lens = cam.data.lens / s
    cam.data.shift_x = cx / s
    cam.data.shift_y = cy / s
    if bw >= bh:
        rx, ry = LONG_SIDE, int(round(LONG_SIDE * (bh + 2 * MARGIN * max(bw, bh)) / (bw + 2 * MARGIN * max(bw, bh))))
    else:
        ry, rx = LONG_SIDE, int(round(LONG_SIDE * (bw + 2 * MARGIN * max(bw, bh)) / (bh + 2 * MARGIN * max(bw, bh))))
    sc.render.resolution_x, sc.render.resolution_y = rx, ry

    # 2) final
    for o in geo:
        o.hide_render = o.name not in render_set
    sc.cycles.samples = samples
    sc.render.filepath = os.path.join(out_dir, f"{name}.png")
    bpy.ops.render.render(write_still=True)
    clean_alpha(sc.render.filepath)
    dt = time.time() - t0
    print(f"AMETHYST {name}: {rx}x{ry} {'GPU' if use_gpu else 'CPU'} {dt:.1f}s", flush=True)
    return dt


# ------------------------------------------------------------ turntable
TURN_SAMPLES = 40          # + OpenImageDenoise; the stills use 128
TURN_SIZE = 900            # long side of every frame
TURN_PREVIEWS = 9          # angles united into the one framing box
TURN_PAD = 0.015           # extra margin (of the long side) on top of MARGIN
TURN_DEG = {"gem": 70, "crystal": 60, "crown": 50, "timeline": 30, "link": 40, "card": 40,
            "zero": 40, "play": 40, "cursor": 40, "queen": 40, "rook_black": 40}


def turn_ease(t):
    """Cosine ease-in-out, 0..1 -> 0..1 (zero speed at both ends)."""
    return 0.5 - 0.5 * math.cos(math.pi * t)


def render_turn(name, out_dir, frames=48, deg=None, size=TURN_SIZE, samples=TURN_SAMPLES, start=0):
    """PNG sequence of one object turning about world Z; returns (seconds/frame, rx, ry).
    start > 0 resumes an interrupted run: frames below it are kept if they exist and have
    this run's pixel size (framing is deterministic), otherwise everything is redone."""
    t_all = time.time()
    deg = TURN_DEG.get(name, 40) if deg is None else deg
    seq_dir = os.path.join(out_dir, "turn", name)
    os.makedirs(seq_dir, exist_ok=True)

    reset()
    use_gpu = setup_render(samples)
    sc = bpy.context.scene
    cy = sc.cycles
    cy.seed = 0                                  # same noise pattern every frame: no boiling
    cy.use_animated_seed = False
    try:
        cy.denoising_use_gpu = True
    except Exception:
        pass
    sc.render.use_persistent_data = True         # keep kernels + scene between frames
    setup_world()
    spec = BUILDERS[name]()
    setup_floor(0.0)
    setup_flags()

    objs = spec["render"]
    lo, hi = world_bbox(objs)
    pivot = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, 0.0))
    base = {o.name: o.matrix_world.copy() for o in objs}

    def pose(ang):
        R = (Matrix.Translation(pivot) @ Matrix.Rotation(math.radians(ang), 4, "Z")
             @ Matrix.Translation(-pivot))
        for o in objs:
            o.matrix_world = R @ base[o.name]
        bpy.context.view_layer.update()

    # camera exactly as for the still (target/elev/dist from the rest pose)
    flo, fhi = world_bbox(spec["frame"])
    c = spec["cam"]
    radius = (fhi - flo).length / 2
    cam = setup_camera(c["target"], c.get("elev", 15), c.get("azim", 0), c.get("dist", 10), 85)
    cam.data.lens = 18.0 / math.tan(math.atan(radius * 1.5 / c.get("dist", 10)))

    render_set = set(o.name for o in objs)
    geo = [o for o in sc.objects if o.type in ("MESH", "CURVE", "FONT")
           and o.name != "floor" and not o.name.startswith(("flag", "soft"))]
    for o in geo:
        o.hide_render = o.name not in render_set

    # 1) framing: union of the alpha boxes over the whole swing
    sc.render.resolution_x = sc.render.resolution_y = PREVIEW_PX
    sc.cycles.samples = 12
    prev = os.path.join(seq_dir, "_preview.png")
    sc.render.filepath = prev
    angles = [-deg / 2 + deg * k / (TURN_PREVIEWS - 1) for k in range(TURN_PREVIEWS)]
    for _try in range(4):
        ub = None
        for ang in angles:
            pose(ang)
            bpy.ops.render.render(write_still=True)
            b = alpha_box(prev)
            os.remove(prev)
            if b is None:
                raise RuntimeError(f"{name}: preview at {ang:.1f} deg is empty")
            ub = b if ub is None else (min(ub[0], b[0]), max(ub[1], b[1]),
                                       min(ub[2], b[2]), max(ub[3], b[3]), b[4], b[5])
        x0, x1, y0, y1, w, h = ub
        if x0 > 1 and y0 > 1 and x1 < w - 1 and y1 < h - 1:
            break
        cam.data.lens *= 0.65    # something touches the edge at some angle: widen, redo
    bw, bh = (x1 - x0) / w, (y1 - y0) / h
    cx, cy_ = (x0 + x1) / 2 / w - 0.5, (y0 + y1) / 2 / h - 0.5
    mg = MARGIN + TURN_PAD
    L = max(bw, bh)
    s = L * (1 + 2 * mg)
    cam.data.lens = cam.data.lens / s
    cam.data.shift_x = cx / s
    cam.data.shift_y = cy_ / s
    if bw >= bh:
        rx, ry = size, int(round(size * (bh + 2 * mg * L) / (bw + 2 * mg * L)))
    else:
        ry, rx = size, int(round(size * (bw + 2 * mg * L) / (bh + 2 * mg * L)))
    sc.render.resolution_x, sc.render.resolution_y = rx, ry
    t_setup = time.time() - t_all

    have = sorted(f for f in os.listdir(seq_dir) if f.endswith(".png") and f[:4].isdigit())
    if start > 0:
        ok = all(f"{i:04d}.png" in have for i in range(start))
        if ok:
            im = bpy.data.images.load(os.path.join(seq_dir, "0000.png"))
            ok = tuple(im.size) == (rx, ry)
            bpy.data.images.remove(im)
        if not ok:
            print(f"AMETHYST turn {name}: earlier frames missing or another size, redoing all", flush=True)
            start = 0
    for f in have:                               # stale frames of an earlier run
        if int(f[:4]) >= start:
            os.remove(os.path.join(seq_dir, f))

    # 2) frames
    sc.cycles.samples = samples
    t_frames = time.time()
    for i in range(start, frames):
        t = i / (frames - 1) if frames > 1 else 0.5
        pose(-deg / 2 + deg * turn_ease(t))
        sc.render.filepath = os.path.join(seq_dir, f"{i:04d}.png")
        bpy.ops.render.render(write_still=True)
        clean_alpha(sc.render.filepath)
        print(f"AMETHYST turn {name} {i + 1}/{frames}", flush=True)
    spf = (time.time() - t_frames) / max(frames - start, 1)
    pose(0.0)
    print(f"AMETHYST turn {name}: {frames} frames {rx}x{ry} {deg:g} deg "
          f"{'GPU' if use_gpu else 'CPU'} {spf:.1f}s/frame (setup {t_setup:.0f}s)", flush=True)
    return spf, rx, ry


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    pos, opt = [], {}
    i = 0
    while i < len(argv):
        a = argv[i]
        if a.startswith("--") and i + 1 < len(argv):
            opt[a[2:]] = argv[i + 1]
            i += 2
        else:
            pos.append(a)
            i += 1
    out_dir = os.path.abspath(pos[0]) if pos else os.path.join(os.getcwd(), "art")
    names = pos[1:] or list(BUILDERS)
    os.makedirs(out_dir, exist_ok=True)
    times = {}
    if "turn" in opt:
        frames = int(opt["turn"])
        deg = float(opt["deg"]) if "deg" in opt else None
        size = int(opt.get("size", TURN_SIZE))
        samples = int(os.environ.get("AMETHYST_TURN_SAMPLES", TURN_SAMPLES))
        start = int(opt.get("from", 0))
        for n in names:
            if n not in BUILDERS:
                print(f"unknown object '{n}', choose from: {' '.join(BUILDERS)}")
                continue
            spf, rx, ry = render_turn(n, out_dir, frames, deg, size, samples, start)
            times[n] = f"{frames}f {rx}x{ry} {spf:.1f}s/frame"
        print("AMETHYST turn done:", ", ".join(f"{k} {v}" for k, v in times.items()), flush=True)
        return
    samples = SAMPLES
    if os.environ.get("AMETHYST_SAMPLES"):
        samples = int(os.environ["AMETHYST_SAMPLES"])
    for n in names:
        if n not in BUILDERS:
            print(f"unknown object '{n}', choose from: {' '.join(BUILDERS)}")
            continue
        times[n] = render_one(n, out_dir, samples)
    print("AMETHYST done:", ", ".join(f"{k} {v:.0f}s" for k, v in times.items()), flush=True)


if __name__ == "__main__":
    main()
