"""Render chosen frames as stills (framing checks).
  blender -b scene.blend --python tools/stills.py -- --frames 60,200,... [--out review/stills] [--pct 50] [--samples 12]"""
import bpy, os, sys, time
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
opt = lambda n, d=None, c=str: c(argv[argv.index(n) + 1]) if n in argv else d
sc = bpy.context.scene
proj = os.path.dirname(bpy.data.filepath)
out = os.path.join(proj, opt("--out", "review/stills")); os.makedirs(out, exist_ok=True)
sc.render.resolution_percentage = opt("--pct", 50, int)
sc.eevee.taa_render_samples = opt("--samples", 12, int)
sc.render.image_settings.file_format = "JPEG"; sc.render.image_settings.quality = 90
for f in [int(x) for x in opt("--frames").split(",")]:
    t = time.time()
    sc.frame_set(f)
    sc.render.filepath = os.path.join(out, f"{f:04d}.jpg")
    bpy.ops.render.render(write_still=True)
    print(f"[still] {f} {time.time() - t:.1f}s", flush=True)
