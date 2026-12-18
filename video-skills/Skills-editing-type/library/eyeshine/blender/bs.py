"""bs: the Blender Shorts toolkit. Import it inside Blender:

    import sys; sys.path.insert(0, "<skill>/toolkit"); import bs

Everything is plain bpy, used headless (`blender -b --python build.py`). Units are metres, angles degrees,
times FRAMES (use `bs.T` to turn narration words into frames). Colours are sRGB hex strings like "#38B9E6".
"""
import bpy, json, math, os
from mathutils import Vector, Euler

ASSETS = os.environ.get("BS_ASSETS") or os.path.join(os.path.expanduser("~"), ".cache", "eyeshine", "assets")
D2R = math.pi / 180


# ---------------------------------------------------------------- colour / small utils
def lin(c, a=1.0):
    """'#RRGGBB' (sRGB) -> linear RGBA tuple, what Blender colour sockets want."""
    if not isinstance(c, str):
        return tuple(c) if len(c) == 4 else (*c, a)
    c = c.lstrip("#")
    def f(v):
        v /= 255.0
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (f(int(c[0:2], 16)), f(int(c[2:4], 16)), f(int(c[4:6], 16)), a)


def rad(xyz):
    return tuple(v * D2R for v in xyz)


def coll(name, parent=None):
    """Get or create a collection linked under parent (default: scene collection)."""
    c = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    p = parent or bpy.context.scene.collection
    if c.name not in [x.name for x in p.children]:
        p.children.link(c)
    return c


def link(obj, collection=None):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    (collection or bpy.context.scene.collection).objects.link(obj)
    return obj


# ---------------------------------------------------------------- scene / look
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup(frames=300, fps=30, w=1080, h=1920, samples=64, transparent=True, motion_blur=True, shutter=0.5,
          raytrace=True, look="AgX - Punchy", exposure=0.0):
    """EEVEE, 9:16 1080x1920, 30 fps, frames 1..frames. transparent=True renders RGBA so the flat blue
    background is added at assembly (exact hex, and no colour shift from the view transform)."""
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.fps, sc.frame_start, sc.frame_end = fps, 1, frames
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.render.film_transparent = transparent
    sc.render.use_motion_blur, sc.render.motion_blur_shutter = motion_blur, shutter
    sc.render.motion_blur_position = "START"   # shutter opens ON the frame: a cut frame never samples the shot before it
    e = sc.eevee
    e.taa_render_samples = samples
    e.use_raytracing = raytrace
    e.use_shadows, e.shadow_ray_count, e.shadow_step_count = True, 2, 8
    e.use_fast_gi = True
    sc.view_settings.view_transform = "AgX"
    try:
        sc.view_settings.look = look
    except TypeError:
        pass
    sc.view_settings.exposure = exposure
    im = sc.render.image_settings
    im.file_format, im.color_mode, im.compression = "PNG", "RGBA" if transparent else "RGB", 15
    return sc


def world(hdri=None, strength=1.0, rot=0.0, color="#38B9E6", camera_sees="transparent"):
    """Lighting from an HDRI (reflections, soft fill) or a flat colour. camera_sees: 'transparent' (setup default),
    'color' (camera rays see `color`, flat), or 'hdri'."""
    sc = bpy.context.scene
    w = sc.world or bpy.data.worlds.new("World")
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    light_bg = nt.nodes.new("ShaderNodeBackground")
    light_bg.inputs["Strength"].default_value = strength
    if hdri:
        env = nt.nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(hdri, check_existing=True)
        mapn = nt.nodes.new("ShaderNodeMapping")
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mapn.inputs["Rotation"].default_value = (0, 0, rot * D2R)
        nt.links.new(tc.outputs["Generated"], mapn.inputs["Vector"])
        nt.links.new(mapn.outputs["Vector"], env.inputs["Vector"])
        nt.links.new(env.outputs["Color"], light_bg.inputs["Color"])
    else:
        light_bg.inputs["Color"].default_value = lin(color)
    shader = light_bg.outputs[0]
    if camera_sees == "color":
        flat = nt.nodes.new("ShaderNodeBackground")
        flat.inputs["Color"].default_value = lin(color)
        lp = nt.nodes.new("ShaderNodeLightPath")
        mix = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(lp.outputs["Is Camera Ray"], mix.inputs[0])
        nt.links.new(light_bg.outputs[0], mix.inputs[1])
        nt.links.new(flat.outputs[0], mix.inputs[2])
        shader = mix.outputs[0]
    nt.links.new(shader, out.inputs["Surface"])
    return w


def light(kind="AREA", loc=(0, 0, 3), aim=(0, 0, 0), energy=500, color="#FFFFFF", size=1.0, name=None, angle=3.0):
    """kind: AREA / SUN / SPOT / POINT. energy in W (sun: strength). aim: point it looks at. angle: sun disc deg."""
    d = bpy.data.lights.new(name or kind.title(), kind)
    d.energy = energy
    d.color = lin(color)[:3]
    if kind == "AREA":
        d.shape, d.size = "DISK", size
    elif kind == "SUN":
        d.angle = angle * D2R
    elif kind in ("POINT", "SPOT"):
        d.shadow_soft_size = size
    o = bpy.data.objects.new(d.name, d)
    o.location = loc
    link(o)
    aim_at(o, aim)
    return o


def studio_lights(target=(0, 0, 0.8), scale=1.0, key=1.0):
    """A soft high-key product light: big warm-white key front-left-above, cool fill right, rim behind,
    plus a weak sun for crisp contact shadows. `scale` ~ size of the subject area in metres (1 = desk)."""
    t = Vector(target)
    s = scale
    return {
        "key": light("AREA", t + Vector((-2.2, -2.6, 2.8)) * s, t, 900 * key * s * s, "#FFF3E6", 2.5 * s, "Key"),
        "fill": light("AREA", t + Vector((2.8, -1.8, 1.2)) * s, t, 300 * key * s * s, "#E8F2FF", 3.0 * s, "Fill"),
        "rim": light("AREA", t + Vector((0.6, 3.0, 2.2)) * s, t, 450 * key * s * s, "#FFFFFF", 1.5 * s, "Rim"),
        "sun": light("SUN", t + Vector((0, 0, 5)), t + Vector((0.8, 0.9, 0)), 1.2 * key, "#FFF6EA", angle=6.0, name="Sun"),
    }


# ---------------------------------------------------------------- materials
def mat(name, color="#CCCCCC", rough=0.5, metal=0.0, emit=None, emit_strength=0.0, alpha=1.0, sss=0.0,
        coat=0.0, transmission=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = lin(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Subsurface Weight"].default_value = sss
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Transmission Weight"].default_value = transmission
    if emit:
        b.inputs["Emission Color"].default_value = lin(emit)
        b.inputs["Emission Strength"].default_value = emit_strength
    if alpha < 1.0:
        b.inputs["Alpha"].default_value = alpha
        m.surface_render_method = "BLENDED"
    return m


def assign(obj, material, slot=None):
    if slot is None:
        obj.data.materials.clear()
        obj.data.materials.append(material)
    else:
        obj.material_slots[slot].material = material
    return obj


# ---------------------------------------------------------------- assets
def append(blend, kind="objects", names=None):
    """Append datablocks ('objects', 'materials', 'collections', 'actions', ...) from a .blend. Returns them."""
    with bpy.data.libraries.load(blend, link=False) as (src, dst):
        avail = getattr(src, kind)
        setattr(dst, kind, [n for n in avail if names is None or n in names])
    return [x for x in getattr(dst, kind) if x is not None]


def _blend_in(folder):
    bl = sorted(f for f in os.listdir(folder) if f.endswith(".blend"))
    if not bl:
        raise FileNotFoundError(f"no .blend in {folder}")
    return os.path.join(folder, bl[0])


def prop(asset_id, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, collection=None, source="polyhaven", name=None):
    """Bring in a downloaded model (assets/<source>/<asset_id>/*.blend) under one Empty you move/animate.
    Returns the Empty; its children are the asset's objects (parenting inside the file is kept)."""
    folder = os.path.join(ASSETS, source, asset_id)
    objs = append(_blend_in(folder), "objects")
    c = collection or coll(name or asset_id)
    root = bpy.data.objects.new((name or asset_id) + "_root", None)
    root.empty_display_size = 0.2
    link(root, c)
    for o in objs:
        c.objects.link(o)
        if o.parent is None:
            o.parent = root
    root.location, root.rotation_euler, root.scale = loc, rad(rot), (scale,) * 3
    return root


def bbox(root):
    """World-space (min, max) Vectors over the renderable meshes under `root` (or of root itself)."""
    bpy.context.view_layer.update()
    objs = [root] + list(root.children_recursive)
    pts = [o.matrix_world @ Vector(v) for o in objs if o.type == "MESH" and not o.hide_render for v in o.bound_box]
    mn = Vector([min(p[i] for p in pts) for i in range(3)])
    mx = Vector([max(p[i] for p in pts) for i in range(3)])
    return mn, mx


def fit(root, height=None, width=None, floor=None):
    """Scale `root` uniformly so the asset is `height` (z) or `width` (largest of x/y) metres, then optionally
    drop it so its lowest point sits at z=`floor` (e.g. the desk top). Downloaded models come at odd sizes:
    always fit them."""
    mn, mx = bbox(root)
    size = (mx - mn)
    k = height / size.z if height else (width / max(size.x, size.y) if width else 1.0)
    root.scale = root.scale * k
    if floor is not None:
        mn, _ = bbox(root)
        root.location.z += floor - mn.z
    return root


def texture_material(asset_id, source="polyhaven", tiling=1.0):
    """A Poly Haven *texture* (.blend holds one material with its maps). Optional UV tiling multiplier."""
    m = append(_blend_in(os.path.join(ASSETS, source, asset_id)), "materials")[0]
    if tiling != 1.0:
        for n in m.node_tree.nodes:
            if n.type == "MAPPING":
                n.inputs["Scale"].default_value = (tiling, tiling, tiling)
    return m


def box(name, size=(1, 1, 1), loc=(0, 0, 0), material=None, bevel=0.004, collection=None):
    """A bevelled box with a proper UV unwrap (cube projection in metres). size = full dimensions."""
    import bmesh
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    uv = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        a, b = [(1, 2), (0, 2), (0, 1)][ax]
        for l in f.loops:
            l[uv].uv = (l.vert.co[a], l.vert.co[b])
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.location = loc
    link(o, collection)
    if bevel:
        m = o.modifiers.new("Bevel", "BEVEL")
        m.width, m.segments, m.limit_method = bevel, 3, "ANGLE"
        me.shade_smooth_by_angle() if hasattr(me, "shade_smooth_by_angle") else None
    if material:
        assign(o, material)
    return o


# ---------------------------------------------------------------- humans (MPFB / MakeHuman)
def human(spec):
    """Create a MakeHuman character with MPFB. spec keys (all optional):
      name, phenotype: {gender 0..1 (1=male), age 0..1 (0.5 = 25 y), muscle, weight, height, proportions,
                        cupsize, firmness, race: {african, asian, caucasian}}
      skin: "<skin mhmat path relative to MPFB data, see bs_assets.txt>", eyes, eyebrows, eyelashes, hair, teeth, tongue,
      clothes: [<mhclo paths>], rig: "default" | "game_engine" | "mixamo" | "" (no rig), subdiv: 0/1
    Returns (basemesh, armature_or_None). The helper meshes/clothes are children of the basemesh/armature."""
    from bl_ext.blender_org.mpfb.services.humanservice import HumanService
    info = HumanService._create_default_human_info_dict()
    ph = info["phenotype"]
    for k, v in (spec.get("phenotype") or {}).items():
        if k == "race":
            ph["race"].update(v)
        else:
            ph[k] = v
    for k in ("skin_mhmat", "eyes", "eyebrows", "eyelashes", "hair", "teeth", "tongue", "proxy"):
        if spec.get(k if k != "skin_mhmat" else "skin"):
            info[k] = spec[k if k != "skin_mhmat" else "skin"]
    info["skin_material_type"] = spec.get("skin_material_type", "ENHANCED_SSS" if spec.get("skin") else "NONE")
    info["clothes"] = list(spec.get("clothes", []))
    info["rig"] = spec.get("rig", "default")
    settings = HumanService.get_default_deserialization_settings()
    settings["subdiv_levels"] = spec.get("subdiv", 1)
    basemesh = HumanService.deserialize_from_dict(info, settings)
    if spec.get("name"):
        basemesh.name = spec["name"]
    arm = basemesh.parent if basemesh.parent and basemesh.parent.type == "ARMATURE" else None
    if arm and spec.get("name"):
        arm.name = spec["name"] + "_rig"
    return basemesh, arm


def pose(arm, frame, bones, interp="BEZIER"):
    """Rotate pose bones (XYZ euler degrees, relative to rest) and key them at `frame`.
    bones = {"upperarm01.L": (x, y, z), ...}. Unlisted bones keep their current keys."""
    for bname, xyz in bones.items():
        pb = arm.pose.bones[bname]
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = rad(xyz)
        pb.keyframe_insert("rotation_euler", frame=frame)
    _interp(arm, interp)


def handle(name, loc, size=0.04):
    """An Empty to drive IK targets/poles (animate it with bs.key(h, frame, location=...))."""
    h = link(bpy.data.objects.new(name, None))
    h.location, h.empty_display_size, h.empty_display_type = loc, size, "SPHERE"
    return h


def ik(rig, bone, target, chain, pole=None, pole_angle=-90, rotate_to_target=False):
    """IK constraint on a pose bone, e.g. hand on a key / paw on a laptop:
         ik(rig, "lowerarm02.L", h_hand, chain=4, pole=h_elbow)   # MPFB default rig arm
         ik(rig, "lowerleg02.L", h_foot, chain=4, pole=h_knee)    # leg
    target/pole are Empties from bs.handle(). rotate_to_target also turns the bone to the target's rotation."""
    c = rig.pose.bones[bone].constraints.new("IK")
    c.target, c.chain_count, c.use_rotation = target, chain, rotate_to_target
    if pole is not None:
        c.pole_target, c.pole_angle = pole, pole_angle * D2R
    return c


# ---------------------------------------------------------------- camera & animation
def camera(name="Cam", lens=35, loc=(0, -3, 1.5), aim=(0, 0, 1), fstop=None, sensor=36):
    """A camera that always looks at an 'aim' Empty (animate both). fstop -> depth of field focused on the aim."""
    cd = bpy.data.cameras.new(name)
    cd.lens, cd.sensor_width, cd.clip_start = lens, sensor, 0.01
    cam = link(bpy.data.objects.new(name, cd))
    cam.location = loc
    tgt = link(bpy.data.objects.new(name + "_aim", None))
    tgt.location = aim
    tgt.empty_display_size = 0.05
    c = cam.constraints.new("TRACK_TO")
    c.target, c.track_axis, c.up_axis = tgt, "TRACK_NEGATIVE_Z", "UP_Y"
    if fstop:
        cd.dof.use_dof, cd.dof.focus_object, cd.dof.aperture_fstop = True, tgt, fstop
    if bpy.context.scene.camera is None:
        bpy.context.scene.camera = cam
    cam["aim"] = tgt.name
    return cam


def aim_of(cam):
    return bpy.data.objects[cam["aim"]]


def aim_at(obj, target):
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def _interp(obj, interp):
    ad = obj.animation_data
    if not (ad and ad.action):
        return
    for fc in _fcurves(ad.action):
        for k in fc.keyframe_points:
            k.interpolation = interp
            if interp == "BEZIER":
                k.handle_left_type = k.handle_right_type = "AUTO_CLAMPED"


def _fcurves(action):
    """F-curves of an action on both the legacy and the layered (Blender 4.4+/5.x slotted) action API."""
    if hasattr(action, "fcurves") and len(getattr(action, "fcurves", [])):
        return list(action.fcurves)
    out = []
    for layer in getattr(action, "layers", []):
        for strip in layer.strips:
            for bag in getattr(strip, "channelbags", []):
                out.extend(bag.fcurves)
    return out


def key(obj, frame, interp="BEZIER", **props):
    """key(obj, 30, location=(0,0,1), rotation=(0,0,90), scale=1.2, any_other_attr=value).
    rotation is in degrees; scale may be a number. Ease defaults to smooth (auto-clamped Bezier)."""
    for k, v in props.items():
        path = {"rotation": "rotation_euler"}.get(k, k)
        if k == "rotation":
            v = rad(v)
        if k == "scale" and isinstance(v, (int, float)):
            v = (v, v, v)
        setattr(obj, path, v)
        obj.keyframe_insert(path, frame=frame)
    _interp(obj, interp)


def move(cam, frame, loc=None, aim=None, lens=None, interp="BEZIER"):
    """Key a camera move: its position, the point it looks at, and/or its focal length, at `frame`."""
    if loc is not None:
        key(cam, frame, interp, location=loc)
    if aim is not None:
        key(aim_of(cam), frame, interp, location=aim)
    if lens is not None:
        cam.data.lens = lens
        cam.data.keyframe_insert("lens", frame=frame)


def shake(obj, strength=0.004, speed=0.6, rot=True):
    """Hand-held drift: noise modifiers on location (m) and a little rotation. Keyed objects only."""
    if not (obj.animation_data and obj.animation_data.action):
        obj.keyframe_insert("location", frame=1)
    if rot:
        obj.keyframe_insert("rotation_euler", frame=1)
    for fc in _fcurves(obj.animation_data.action):
        if fc.data_path in ("location", "rotation_euler") and not any(m.type == "NOISE" for m in fc.modifiers):
            m = fc.modifiers.new("NOISE")
            m.scale = 30 / speed
            m.strength = strength if fc.data_path == "location" else strength * 0.6
            m.phase = fc.array_index * 13.7


def cut(frame, cam):
    """Switch the active camera at `frame` (timeline marker bound to the camera)."""
    mk = bpy.context.scene.timeline_markers.new(f"F{frame}_{cam.name}", frame=frame)
    mk.camera = cam
    return mk


def hold_cuts(objs, cuts=None):
    """Call once, after ALL animation is keyed. Characters and props usually 'teleport' between shots (new pose, new
    place). With motion blur, the last frame before a cut would smear towards the next shot's pose. For every
    f-curve of `objs` (objects; their armature/object actions) this pins the value at cut-1 and cut and makes the
    cut-1 key CONSTANT, so nothing moves towards the next shot. cuts default to the bs.cut() markers."""
    sc = bpy.context.scene
    cuts = sorted(set(cuts or [m.frame for m in sc.timeline_markers if m.camera]))
    cuts = [c for c in cuts if c > sc.frame_start]
    seen = set()
    for o in objs:
        ad = o.animation_data
        if not (ad and ad.action) or ad.action.name in seen:
            continue
        seen.add(ad.action.name)
        for fc in _fcurves(ad.action):
            vals = [(c, fc.evaluate(c - 1), fc.evaluate(c)) for c in cuts]
            for c, v0, v1 in vals:
                if abs(v0 - v1) < 1e-7:
                    continue
                a = fc.keyframe_points.insert(c - 1, v0, options={"FAST"})
                b = fc.keyframe_points.insert(c, v1, options={"FAST"})
            fc.update()
            for c, v0, v1 in vals:
                if abs(v0 - v1) < 1e-7:
                    continue
                for k in fc.keyframe_points:
                    if abs(k.co.x - (c - 1)) < 1e-4:
                        k.interpolation = "CONSTANT"
                    elif abs(k.co.x - c) < 1e-4:
                        k.handle_left_type = k.handle_right_type = "AUTO_CLAMPED"
            fc.update()


# ---------------------------------------------------------------- narration timing
class T:
    """Narration timing in frames. T(project_dir) reads data/words.json (made by words.py).
    T.w('keyboard')        -> frame where the first 'keyboard' starts
    T.w('keys', after=300) -> first 'keys' starting at/after frame 300;  which='e' gives the end frame."""
    def __init__(self, project, fps=30):
        self.fps = fps
        self.words = json.load(open(os.path.join(project, "data", "words.json"), encoding="utf-8"))
        self.end = max(w["e"] for w in self.words)

    def f(self, seconds):
        return int(round(seconds * self.fps)) + 1

    def w(self, word, after=0, which="s", offset=0.0):
        n = "".join(ch for ch in word.lower() if ch.isalnum())
        for x in self.words:
            xn = "".join(ch for ch in x["w"].lower() if ch.isalnum())
            if xn.startswith(n) and self.f(x[which]) >= after:
                return self.f(x[which] + offset)
        raise KeyError(f"word '{word}' not found after frame {after}")


# ---------------------------------------------------------------- render
def save(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=path, compress=True)


def still(frame, path, pct=50, samples=None):
    sc = bpy.context.scene
    old = (sc.render.resolution_percentage, sc.eevee.taa_render_samples)
    sc.render.resolution_percentage = pct
    if samples:
        sc.eevee.taa_render_samples = samples
    sc.frame_set(frame)
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    sc.render.resolution_percentage, sc.eevee.taa_render_samples = old
