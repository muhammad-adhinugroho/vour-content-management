"""Eyeshine characters: the man (MakeHuman via MPFB) and the undead bear (BlenderKit sculpture,
base cut off, neck/head rig, fur, torn flank with ribs, glowing eyes). Imported by build.py inside Blender."""
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix
import bs

ASSETS = os.environ.get("BS_ASSETS") or os.path.join(os.path.expanduser("~"), ".cache", "eyeshine", "assets")
BEAR_BLEND = os.path.join(ASSETS, "blenderkit", "angry_bear", "Sculpture_of_an_old_angry_bear.blend")


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ the man
def make_man(loc=(0, 0, 0), yaw=180.0):
    body, rig = bs.human({
        "name": "Man",
        "phenotype": {"gender": 1.0, "age": 0.55, "muscle": 0.55, "weight": 0.48, "height": 0.6,
                      "race": {"caucasian": 1.0, "african": 0.0, "asian": 0.0}},
        "skin": "middleage_caucasian_male/middleage_caucasian_male.mhmat",
        "eyes": "high-poly/high-poly.mhclo", "eyebrows": "eyebrow001/eyebrow001.mhclo",
        "eyelashes": "eyelashes01/eyelashes01.mhclo", "hair": "long01/long01.mhclo",
        "teeth": "teeth_base/teeth_base.mhclo",
        "clothes": ["male_casualsuit02/male_casualsuit02.mhclo", "shoes03/shoes03.mhclo"], "rig": "default"})
    kids = {o.name: o for o in rig.children_recursive}
    suit = next(o for n, o in kids.items() if "casualsuit02" in n)
    shoes = next(o for n, o in kids.items() if "shoes03" in n)
    hair = next(o for n, o in kids.items() if "long01" in n)
    sweater(suit)
    darken_hair(hair)
    cap = make_cap(rig, hair)
    beard(body, rig)
    calm_eyes(next((o for n, o in kids.items() if "high-poly" in n), None))
    hands = relaxed_arms(rig)
    rig.location, rig.rotation_euler = loc, (0, 0, math.radians(yaw))
    return body, rig, {"suit": suit, "shoes": shoes, "hair": hair, "cap": cap, "hands": hands}


def relaxed_arms(rig):
    """Arms hanging at the sides with IK (hands by the thighs, elbows slightly back) + loosely curled fingers.
    Handles are children of the rig, so they follow wherever the man is placed. Returns the hand handles."""
    bpy.context.view_layer.update()
    out = {}
    for side, sx in (("L", 1), ("R", -1)):
        sh = rig.matrix_world @ rig.pose.bones[f"upperarm01.{side}"].head
        hip_z = sh.z - 0.60
        h = bs.handle(f"hand_{side}", (sh.x + sx * 0.06, sh.y + 0.03, hip_z), 0.03)
        pole = bs.handle(f"elbow_{side}", (sh.x + sx * 0.12, sh.y + 0.45, sh.z - 0.30), 0.03)
        for o in (h, pole):
            o.parent = rig
            o.matrix_parent_inverse = rig.matrix_world.inverted()
        bs.ik(rig, f"lowerarm02.{side}", h, chain=4, pole=pole)
        out[side] = h
        curls = {}
        for f in range(2, 6):
            for j, a in ((1, 22), (2, 30), (3, 20)):
                curls[f"finger{f}-{j}.{side}"] = (a, 0, 0)
        curls[f"finger1-2.{side}"] = (12, 0, 0)
        bs.pose(rig, 1, curls)
    return out


def shaped_coords(obj):
    """Rest-pose vertex positions WITH the shape keys mixed in (MPFB's phenotype lives in shape keys)."""
    me = obj.data; sk = me.shape_keys
    co = [v.co.copy() for v in me.vertices]
    if not sk:
        return co
    basis = sk.reference_key
    co = [d.co.copy() for d in basis.data]
    for kb in sk.key_blocks:
        if kb == basis or kb.mute or abs(kb.value) < 1e-6:
            continue
        rel = kb.relative_key
        for i, (a, b) in enumerate(zip(kb.data, rel.data)):
            co[i] += (a.co - b.co) * kb.value
    return co


def beard(body, rig):
    """Short dark beard + moustache as particle hair on the jaw, chin and upper lip."""
    co = shaped_coords(body)
    hb = rig.pose.bones["head"].head
    face = [c for c in co if hb.z - 0.16 < c.z < hb.z + 0.06 and abs(c.x) < 0.02]
    nose = min(face, key=lambda c: c.y)
    print("[beard] nose tip", nose)
    g = body.vertex_groups.new(name="beard")
    n = 0
    for i, c in enumerate(co):
        d = c - nose
        ax = abs(d.x)
        vert = smooth(-0.095, -0.082, d.z) * smooth(-0.012, -0.024, d.z)
        front = smooth(0.105, 0.085, d.y) * (1.0 - smooth(0.035, 0.06, d.y) * smooth(-0.045, -0.06, d.z) * 0.0)
        cheek = 1.0 - smooth(0.03, 0.045, ax) * (1.0 - smooth(-0.040, -0.055, d.z))
        side = smooth(0.088, 0.070, ax)
        lips = 0.0 if (ax < 0.026 and -0.060 < d.z < -0.029) else 1.0
        w = vert * front * cheek * side * lips
        if w > 0.02:
            g.add([i], w, "REPLACE"); n += 1
    print("[beard] verts", n)
    ps = body.modifiers.new("Beard", "PARTICLE_SYSTEM").particle_system
    s = ps.settings
    s.type = "HAIR"; s.count = 16000; s.hair_length = 0.012
    s.child_type = "INTERPOLATED"; s.rendered_child_count = 4; s.child_percent = 2
    s.roughness_2 = 0.004; s.roughness_1 = 0.002; s.radius_scale = 0.0009; s.render_step = 2; s.display_step = 2
    ps.vertex_group_density = "beard"; ps.vertex_group_length = "beard"
    bm_ = bpy.data.materials.new("Beard"); bm_.use_nodes = True
    b = bm_.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = bs.lin("#1A120C"); b.inputs["Roughness"].default_value = 0.8
    b.inputs["Specular IOR Level"].default_value = 0.2
    body.data.materials.append(bm_)
    s.material_slot = "Beard"
    return ps   # added last in the stack = after the armature, so the beard follows the face


def sweater(suit):
    """Long-sleeve tee + jeans -> cream knitted sweater + jeans. The top and the jeans are split by which bones
    the vertex follows (legs/pelvis = jeans), stored as a colour attribute the shader mixes on."""
    me = suit.data
    # UV layout of male_casualsuit02: the tee sits in the top 40% (v >= 0.6), its lower sleeves in the
    # right column under v 0.44; everything else is the jeans. Per face-corner, so seams stay clean.
    uv = me.uv_layers.active.data
    attr = me.color_attributes.new("top", "FLOAT_COLOR", "CORNER")
    for li in range(len(me.loops)):
        u, v = uv[li].uv
        top = 1.0 if (v >= 0.6 or (u > 0.735 and v < 0.44)) else 0.0
        attr.data[li].color = (top, top, top, 1)
    m = suit.active_material
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    src = bsdf.inputs["Base Color"].links[0].from_socket if bsdf.inputs["Base Color"].is_linked else None
    at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_name = "top"
    tc = nt.nodes.new("ShaderNodeTexCoord")
    # knit: vertical ribs (wave along X) crossed with fine rows (wave along Z) + yarn noise
    w1 = nt.nodes.new("ShaderNodeTexWave"); w1.wave_type = "BANDS"; w1.bands_direction = "X"
    w1.inputs["Scale"].default_value = 140; w1.inputs["Distortion"].default_value = 2.0
    w2 = nt.nodes.new("ShaderNodeTexWave"); w2.wave_type = "BANDS"; w2.bands_direction = "Z"
    w2.inputs["Scale"].default_value = 260; w2.inputs["Distortion"].default_value = 1.0
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 300
    for w in (w1, w2, nz):
        nt.links.new(tc.outputs["Object"], w.inputs["Vector"])
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"
    nt.links.new(w1.outputs["Fac"], mul.inputs[0]); nt.links.new(w2.outputs["Fac"], mul.inputs[1])
    add = nt.nodes.new("ShaderNodeMath"); add.operation = "ADD"
    nt.links.new(mul.outputs[0], add.inputs[0]); nt.links.new(nz.outputs["Fac"], add.inputs[1])
    knit = nt.nodes.new("ShaderNodeMix"); knit.data_type = "RGBA"
    knit.inputs["A"].default_value = bs.lin("#A99F8C"); knit.inputs["B"].default_value = bs.lin("#D8D0BF")
    nt.links.new(add.outputs[0], knit.inputs["Factor"])
    # jeans: keep the texture but darken it (night, worn dark denim)
    dark = nt.nodes.new("ShaderNodeMix"); dark.data_type = "RGBA"; dark.blend_type = "MULTIPLY"
    dark.inputs["Factor"].default_value = 1.0; dark.inputs["B"].default_value = bs.lin("#6E7C99")
    if src:
        nt.links.new(src, dark.inputs["A"])
    else:
        dark.inputs["A"].default_value = bs.lin("#3A4A6A")
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"
    nt.links.new(at.outputs["Fac"], mix.inputs["Factor"])
    nt.links.new(dark.outputs["Result"], mix.inputs["A"]); nt.links.new(knit.outputs["Result"], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.92
    # yarn bump on the sweater only
    hb = nt.nodes.new("ShaderNodeMath"); hb.operation = "MULTIPLY"
    nt.links.new(add.outputs[0], hb.inputs[0]); nt.links.new(at.outputs["Fac"], hb.inputs[1])
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.12
    bump.inputs["Distance"].default_value = 0.002
    nt.links.new(hb.outputs[0], bump.inputs["Height"])
    if bsdf.inputs["Normal"].is_linked:
        nt.links.new(bsdf.inputs["Normal"].links[0].from_socket, bump.inputs["Normal"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    # remove the printed logo: the logo lives in the texture; the knit replaces the whole top colour anyway


def calm_eyes(eye):
    """The default eye texture reads bloodshot-red under moonlight: pull its saturation down."""
    if not eye or not eye.active_material:
        return
    nt = eye.active_material.node_tree
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf and bsdf.inputs["Base Color"].is_linked:
        src = bsdf.inputs["Base Color"].links[0].from_socket
        hs = nt.nodes.new("ShaderNodeHueSaturation"); hs.inputs["Saturation"].default_value = 0.35
        hs.inputs["Value"].default_value = 0.9
        nt.links.new(src, hs.inputs["Color"]); nt.links.new(hs.outputs["Color"], bsdf.inputs["Base Color"])


def darken_hair(hair):
    m = hair.active_material
    if not m:
        return
    for n in m.node_tree.nodes:
        if n.type == "BSDF_PRINCIPLED":
            n.inputs["Roughness"].default_value = 0.55
    # tint the hair texture dark brown-black
    nt = m.node_tree
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf and bsdf.inputs["Base Color"].is_linked:
        src = bsdf.inputs["Base Color"].links[0].from_socket
        mul = nt.nodes.new("ShaderNodeMix"); mul.data_type = "RGBA"; mul.blend_type = "MULTIPLY"
        mul.inputs["Factor"].default_value = 1.0; mul.inputs["B"].default_value = bs.lin("#4A3A30")
        nt.links.new(src, mul.inputs["A"]); nt.links.new(mul.outputs["Result"], bsdf.inputs["Base Color"])


def make_cap(rig, hair):
    """A dark snapback: half-ellipsoid crown + curved brim, bone-parented to the head."""
    bpy.context.view_layer.update()
    mn, mx = bs.bbox(hair)
    # head top from the hair mesh's upper part (hair hangs long; use the top 25 cm only)
    pts = [hair.matrix_world @ v.co for v in hair.data.vertices]
    top = max(p.z for p in pts)
    up = [p for p in pts if p.z > top - 0.12]
    cx = sum(p.x for p in up) / len(up); cy = sum(p.y for p in up) / len(up)
    # crown
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1.0)
    crown = bpy.context.object; crown.name = "Cap"
    bm = bmesh.new(); bm.from_mesh(crown.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, -0.05),
                           plane_no=(0, 0, 1), clear_inner=True)
    for v in bm.verts:
        v.co.x *= 0.106; v.co.y *= 0.122; v.co.z *= 0.076
    # brim: a flat curved tongue toward -Y (the face side at rest)
    ring = []
    for i in range(25):
        a = math.radians(-70 + i * 140 / 24)
        ring.append((math.sin(a), -math.cos(a)))
    vin = [bm.verts.new((0.098 * s, 0.108 * c, -0.004)) for s, c in ring]
    vout = [bm.verts.new((0.105 * s, (0.108 + 0.075 * math.cos(math.radians(-70 + i * 140 / 24)) ** 1.5) * c,
                          -0.016 - 0.01 * (1 - abs(s)))) for i, (s, c) in enumerate(ring)]
    for i in range(24):
        bm.faces.new((vin[i], vin[i + 1], vout[i + 1], vout[i]))
    bm.to_mesh(crown.data); bm.free()
    for p in crown.data.polygons:
        p.use_smooth = True
    sol = crown.modifiers.new("Solid", "SOLIDIFY"); sol.thickness = 0.006
    crown.modifiers.new("Sub", "SUBSURF").levels = 2
    # world placement at rest (character faces -Y before the rig is turned)
    crown.location = (cx, cy + 0.008, top - 0.098)
    crown.rotation_euler = (math.radians(-12), 0, 0)
    bs.assign(crown, bs.mat("CapCloth", "#151515", rough=0.85))
    bpy.context.view_layer.update()
    mw = crown.matrix_world.copy()
    crown.parent = rig; crown.parent_type = "BONE"; crown.parent_bone = "head"
    bpy.context.view_layer.update()
    crown.matrix_world = mw
    bs.link(crown, rig.users_collection[0])
    return crown


# ------------------------------------------------------------------ the bear
EYE_L = Vector((-0.2282, 0.8743, 1.2329))      # measured on the sculpture by ray-casting its face (raw coords)
EYE_R = Vector((-0.3234, 0.7868, 1.2415))
NOSE = Vector((-0.3734, 0.9591, 1.2165))
CUT = 0.17                                     # plinth top: everything below is the base


def make_bear(loc=(0, 20, 0), scale=1.4, face_to=(0, 0, 0)):
    """Returns (root armature, mesh, eyes). The armature is the object to move; bones: root, neck, head."""
    obj = bs.append(BEAR_BLEND, "objects")[0]
    obj.name = "Bear"
    col = bs.coll("Bear")
    col.objects.link(obj)
    me = obj.data
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, CUT),
                           plane_no=(0, 0, 1), clear_inner=True)
    # keep the biggest connected piece (the bear; rocks/leaves fall off once the plinth is gone)
    bm.verts.ensure_lookup_table()
    seen, comps = set(), []
    for v in bm.verts:
        if v.index in seen:
            continue
        stack, comp = [v], []
        seen.add(v.index)
        while stack:
            x = stack.pop(); comp.append(x)
            for e in x.link_edges:
                y = e.other_vert(x)
                if y.index not in seen:
                    seen.add(y.index); stack.append(y)
        comps.append(comp)
    comps.sort(key=len, reverse=True)
    for comp in comps[1:]:
        bmesh.ops.delete(bm, geom=comp, context="VERTS")
    for v in bm.verts:
        v.co.z -= CUT
    bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    off = Vector((0, 0, -CUT))
    S = Vector((-0.03, 0.30, 1.0)) + off
    E = Vector((-0.17, 0.70, 1.16)) + off
    N = NOSE + off
    # rig
    ad = bpy.data.armatures.new("BearRig")
    rig = bpy.data.objects.new("BearRig", ad)
    col.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    r = ad.edit_bones.new("root"); r.head, r.tail = (0, -0.5, 0.7), (0, 0.1, 0.7)
    n = ad.edit_bones.new("neck"); n.head, n.tail, n.parent = S, E, r
    h = ad.edit_bones.new("head"); h.head, h.tail, h.parent = E, N, n; h.use_connect = True
    bpy.ops.object.mode_set(mode="OBJECT")
    gr, gn, gh = (obj.vertex_groups.new(name=x) for x in ("root", "neck", "head"))
    axis = N - S
    L2 = axis.length_squared
    for v in me.vertices:
        t = (v.co - S).dot(axis) / L2
        legmask = smooth(0.55, 0.78, v.co.z)
        wh = smooth(0.55, 0.78, t) * legmask
        wn = smooth(0.05, 0.45, t) * legmask * (1 - wh)
        wr = max(0.0, 1 - wh - wn)
        if wr > 0: gr.add([v.index], wr, "REPLACE")
        if wn > 0: gn.add([v.index], wn, "REPLACE")
        if wh > 0: gh.add([v.index], wh, "REPLACE")
    obj.parent = rig
    am = obj.modifiers.new("Rig", "ARMATURE"); am.object = rig
    bear_material(obj)
    fur(obj)
    eyes = []
    em = bs.mat("BearEye", "#000000", emit="#E8F4FF", emit_strength=60.0)
    for nm, p in (("EyeL", EYE_L), ("EyeR", EYE_R)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.017)
        e = bpy.context.object; e.name = nm
        bs.link(e, col)
        c = p + off
        inward = (c - (S + (N - S) * 0.75)).normalized()
        e.location = c - inward * 0.007
        bs.assign(e, em)
        e.parent = rig; e.parent_type = "BONE"; e.parent_bone = "head"
        bpy.context.view_layer.update()
        e.matrix_world = Matrix.Translation(c - inward * 0.007)
        e.visible_shadow = False
        eyes.append(e)
    rig.scale = (scale,) * 3
    rig.location = loc
    # yaw the whole bear so the (turned) head points at face_to
    hd = (N - (S + E) * 0.5); hd.z = 0
    want = Vector(face_to) - Vector(loc); want.z = 0
    yaw = math.atan2(want.y, want.x) - math.atan2(hd.y, hd.x)
    rig.rotation_euler = (0, 0, yaw)
    return rig, obj, eyes


def bear_material(obj):
    """Dark wet fur, a torn flank where pale ribs show through raw flesh (undead), mottled mange patches."""
    m = bpy.data.materials.new("BearSkin"); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    # torn region on both flanks (object coords): |x| big, y in ribcage range, mid height
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Object"], sep.inputs[0])
    def rng(sock, a, b, soft):
        lo = nt.nodes.new("ShaderNodeMapRange"); lo.interpolation_type = "SMOOTHSTEP"
        lo.inputs["From Min"].default_value = a - soft; lo.inputs["From Max"].default_value = a
        nt.links.new(sock, lo.inputs["Value"])
        hi = nt.nodes.new("ShaderNodeMapRange"); hi.interpolation_type = "SMOOTHSTEP"
        hi.inputs["From Min"].default_value = b + soft; hi.inputs["From Max"].default_value = b
        nt.links.new(sock, hi.inputs["Value"])
        mm = nt.nodes.new("ShaderNodeMath"); mm.operation = "MULTIPLY"
        nt.links.new(lo.outputs[0], mm.inputs[0]); nt.links.new(hi.outputs[0], mm.inputs[1])
        return mm.outputs[0]
    ry = rng(sep.outputs["Y"], -0.15, 0.30, 0.06)
    rz = rng(sep.outputs["Z"], 0.48, 0.80, 0.06)
    tear = nt.nodes.new("ShaderNodeMath"); tear.operation = "MULTIPLY"
    nt.links.new(ry, tear.inputs[0]); nt.links.new(rz, tear.inputs[1])
    # ragged edge
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 9; nz.inputs["Detail"].default_value = 8
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    rag = nt.nodes.new("ShaderNodeMath"); rag.operation = "MULTIPLY"
    nt.links.new(tear.outputs[0], rag.inputs[0]); nt.links.new(nz.outputs["Fac"], rag.inputs[1])
    cut = nt.nodes.new("ShaderNodeMapRange"); cut.inputs["From Min"].default_value = 0.30
    cut.inputs["From Max"].default_value = 0.36
    nt.links.new(rag.outputs[0], cut.inputs["Value"])
    # ribs: bands along Y
    wv = nt.nodes.new("ShaderNodeTexWave"); wv.bands_direction = "Y"; wv.inputs["Scale"].default_value = 7.5
    wv.wave_profile = "SAW"; nt.links.new(tc.outputs["Object"], wv.inputs["Vector"])
    rib = nt.nodes.new("ShaderNodeMapRange"); rib.inputs["From Min"].default_value = 0.62
    rib.inputs["From Max"].default_value = 0.78; nt.links.new(wv.outputs["Fac"], rib.inputs["Value"])
    flesh = nt.nodes.new("ShaderNodeMix"); flesh.data_type = "RGBA"
    flesh.inputs["A"].default_value = bs.lin("#3A0C0A"); flesh.inputs["B"].default_value = bs.lin("#C9BFA6")
    nt.links.new(rib.outputs[0], flesh.inputs["Factor"])
    # fur colour: dark brown with mottling + grey mange
    fn = nt.nodes.new("ShaderNodeTexNoise"); fn.inputs["Scale"].default_value = 4; fn.inputs["Detail"].default_value = 6
    nt.links.new(tc.outputs["Object"], fn.inputs["Vector"])
    fur_c = nt.nodes.new("ShaderNodeMix"); fur_c.data_type = "RGBA"
    fur_c.inputs["A"].default_value = bs.lin("#120C08"); fur_c.inputs["B"].default_value = bs.lin("#3B2C22")
    nt.links.new(fn.outputs["Fac"], fur_c.inputs["Factor"])
    col = nt.nodes.new("ShaderNodeMix"); col.data_type = "RGBA"
    nt.links.new(cut.outputs[0], col.inputs["Factor"])
    nt.links.new(fur_c.outputs["Result"], col.inputs["A"]); nt.links.new(flesh.outputs["Result"], col.inputs["B"])
    nt.links.new(col.outputs["Result"], b.inputs["Base Color"])
    rough = nt.nodes.new("ShaderNodeMapRange"); rough.inputs["To Min"].default_value = 0.75
    rough.inputs["To Max"].default_value = 0.35
    nt.links.new(cut.outputs[0], rough.inputs["Value"]); nt.links.new(rough.outputs[0], b.inputs["Roughness"])
    # rib relief
    hb = nt.nodes.new("ShaderNodeMath"); hb.operation = "MULTIPLY"
    nt.links.new(rib.outputs[0], hb.inputs[0]); nt.links.new(cut.outputs[0], hb.inputs[1])
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.8
    bump.inputs["Distance"].default_value = 0.02
    nt.links.new(hb.outputs[0], bump.inputs["Height"]); nt.links.new(bump.outputs[0], b.inputs["Normal"])
    obj.data.materials.clear(); obj.data.materials.append(m)
    return m


def fur(obj, count=18000, length=0.028):
    """Particle-hair fur, kept off the torn flank (density group)."""
    g = obj.vertex_groups.new(name="fur")
    for v in obj.data.vertices:
        c = v.co
        inside = smooth(-0.21, -0.15, c.y) * smooth(0.36, 0.30, c.y) * smooth(0.42, 0.48, c.z) * smooth(0.86, 0.80, c.z)
        g.add([v.index], 1.0 - 0.95 * inside, "REPLACE")
    ps = obj.modifiers.new("Fur", "PARTICLE_SYSTEM").particle_system
    s = ps.settings
    s.type = "HAIR"; s.count = count; s.hair_length = length
    s.child_type = "INTERPOLATED"; s.rendered_child_count = 8; s.child_percent = 2
    s.clump_factor = 0.55; s.roughness_2 = 0.006; s.roughness_endpoint = 0.004
    s.root_radius = 1.0; s.radius_scale = 0.004
    s.use_advanced_hair = False
    s.display_step = 2; s.render_step = 2
    ps.vertex_group_density = "fur"
    s.material_slot = obj.data.materials[0].name if obj.data.materials else ""
    fm = bpy.data.materials.new("BearFur"); fm.use_nodes = True
    b = fm.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = bs.lin("#1A120D"); b.inputs["Roughness"].default_value = 0.6
    obj.data.materials.append(fm)
    s.material_slot = "BearFur"
    return ps
