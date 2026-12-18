"""Render the saved scene as ONE animation job (the forest stays on the GPU between frames; per-frame
write_still renders re-upload ~80 M triangles every frame). Cameras switch on the timeline markers.

  blender -b scene.blend --python tools/render_anim.py -- [--out DIR] [--pct 100] [--samples N]
          [--start F] [--end F] [--step K]

Existing frames are kept (resume-safe: use_overwrite off, placeholders on). Prints s/frame as it goes.
"""
import bpy, os, sys, time

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
opt = lambda n, d=None, c=str: c(argv[argv.index(n) + 1]) if n in argv else d
sc = bpy.context.scene
proj = os.path.dirname(bpy.data.filepath)
out = opt("--out", os.path.join(proj, "renders", "frames"))
os.makedirs(out, exist_ok=True)
sc.render.resolution_percentage = opt("--pct", 100, int)
if "--samples" in argv:
    sc.eevee.taa_render_samples = opt("--samples", c=int)
sc.frame_start = opt("--start", sc.frame_start, int)
sc.frame_end = opt("--end", sc.frame_end, int)
sc.frame_step = opt("--step", 1, int)
sc.render.filepath = os.path.join(out, "")
sc.render.use_file_extension = True
sc.render.use_overwrite = "--force" in argv
sc.render.use_placeholder = True
if "--jpeg" in argv:                       # ~4x smaller than PNG, for a nearly full disk
    sc.render.image_settings.file_format = "JPEG"; sc.render.image_settings.quality = 90
if "--novol" in argv:
    for n in ("Fog", "GroundMist"):
        if n in bpy.data.objects: bpy.data.objects[n].hide_render = True
if "--nohair" in argv:
    for o in bpy.data.objects:
        for m in o.modifiers:
            if m.type == "PARTICLE_SYSTEM": m.show_render = False
if "--volsamples" in argv:
    sc.eevee.volumetric_samples = opt("--volsamples", 48, int)
if "--volshadowsamples" in argv:
    sc.eevee.volumetric_shadow_samples = opt("--volshadowsamples", 16, int)
if "--nohead" in argv:
    for n in ("HeadL", "HeadR"):
        if n in bpy.data.objects: bpy.data.objects[n].data.use_shadow = False
if "--novolshadow" in argv:
    sc.eevee.use_volumetric_shadows = False
if "--noforest" in argv:
    bpy.data.collections["Forest"].hide_render = True
if "--lightshadow" in argv:
    for n in ("Bounce", "MoonShaft"):
        bpy.data.objects[n].data.use_shadow = False
if "--onlybounce" in argv:
    bpy.data.objects["Bounce"].data.use_shadow = False
if "--shadowres" in argv:
    sc.eevee.shadow_resolution_scale = opt("--shadowres", 0.5, float)
if "--nosun" in argv:
    bpy.data.objects["Moon"].data.use_shadow = False
if "--sunres" in argv:
    bpy.data.objects["Moon"].data.shadow_maximum_resolution = opt("--sunres", 0.05, float)
if "--allfar" in argv:
    far = {c.name: c for c in bpy.data.collections if c.name.endswith("_far")}
    for o in bpy.data.collections["Forest"].objects:
        n = o.instance_collection.name
        if not n.endswith("_far"): o.instance_collection = far[n + "_far"]
if "--pool" in argv:
    sc.eevee.shadow_pool_size = argv[argv.index("--pool") + 1]
if "--opaqueshadow" in argv:
    for m in bpy.data.materials:
        if any(k in m.name for k in ("twig", "dead_branch", "fern", "moss", "sapling", "branches")):
            m.use_transparent_shadow = False
T = {"t0": time.time(), "n": 0, "last": time.time()}


def post(scene, *_):
    T["n"] += 1
    now = time.time()
    print(f"[render] frame {scene.frame_current} done in {now - T['last']:.1f} s "
          f"(avg {(now - T['t0']) / T['n']:.1f} s/frame)", flush=True)
    T["last"] = now


bpy.app.handlers.render_post.append(post)
bpy.ops.render.render(animation=True)
print(f"[render] done: {T['n']} frames in {time.time() - T['t0']:.0f} s -> {out}", flush=True)
