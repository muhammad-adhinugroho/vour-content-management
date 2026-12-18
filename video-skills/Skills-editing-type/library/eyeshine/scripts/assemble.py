"""Frames + text layer + sound -> the finished 9:16 MP4 (cross-platform; needs ffmpeg on PATH).

  node <skill>/scripts/es.mjs final <project> [--name mile_nine] [--dur 43.4 --fadeout 0.8 --hold]   (--hold: a preview of a
  partial render: the last rendered frame is held instead of black)

The 3D frames get the grade (slight lift, cool, low saturation, vignette, fine moving grain) and are padded with
black to 60 s after the last frame (the cut to black). The caption layer (renders/overlay) goes on top, ungraded.
Audio: data/mix.wav, two-pass loudnorm to -14 LUFS / -1 dBTP. Writes out/<name>.mp4 (master, CRF 18) and
out/<name>_share.mp4 (CRF 21, for uploading).
"""
import glob, json, os, subprocess, sys

P = os.path.abspath(sys.argv[1])
a = sys.argv[2:]
opt = lambda k, d: a[a.index(k) + 1] if k in a else d
frames = os.path.join(P, opt("--frames", "renders/frames"))
name = opt("--name", "mile_nine")
DUR, FPS = float(opt("--dur", json.load(open(os.path.join(P, "script.json"), encoding="utf-8")).get("length", 60.0))), 24
FADE = float(opt("--fadeout", 0.0))   # preview cuts: fade picture + sound out over the last FADE s
os.makedirs(os.path.join(P, "out"), exist_ok=True)
out = os.path.join(P, "out", name + ".mp4")
share = os.path.join(P, "out", name + "_share.mp4")
snd = os.path.join(P, "data", "mix.wav")
ext = "jpg" if glob.glob(os.path.join(frames, "0001.jpg")) else "png"
nfr = len(glob.glob(os.path.join(frames, "[0-9][0-9][0-9][0-9]." + ext)))
pad = max(0.0, DUR - nfr / FPS)

m = subprocess.run(["ffmpeg", "-hide_banner", "-i", snd, "-af", "loudnorm=I=-14:TP=-1:LRA=11:print_format=json",
                    "-f", "null", "-"], capture_output=True, text=True).stderr
j = json.loads(m[m.rindex("{"):m.rindex("}") + 1])
ln = (f"loudnorm=I=-14:TP=-1:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:"
      f"measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true")

grade = ",".join([
    (f"tpad=stop_mode=clone:stop_duration={pad:.3f}" if "--hold" in a else f"tpad=stop_mode=add:stop_duration={pad:.3f}:color=black"),
    "format=gbrpf32le",
    "curves=all='0/0.03 0.25/0.255 0.6/0.635 1/0.975'",
    "colorbalance=bs=0.03:bm=0.012:rs=-0.01",
    "eq=saturation=0.85:contrast=1.03",
    "vignette=angle=PI/5:mode=forward",
    "format=yuv420p",
    "noise=alls=6:allf=t+u",
    "fade=t=in:st=0:d=0.6",
] + ([f"fade=t=out:st={DUR - FADE:.3f}:d={FADE:.3f}"] if FADE else []))
fc = f"[0:v]{grade}[g];[1:v]format=rgba[o];[g][o]overlay=format=auto:shortest=0[v]"
cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
       "-framerate", str(FPS), "-start_number", "1", "-i", os.path.join(frames, "%04d." + ext),
       "-framerate", str(FPS), "-start_number", "1", "-i", os.path.join(P, "renders", "overlay", "%04d.png"),
       "-i", snd, "-filter_complex", fc, "-map", "[v]", "-map", "2:a", "-af", ln + ",aresample=48000" + (f",aformat=channel_layouts=stereo,afade=t=out:st={DUR - FADE:.3f}:d={FADE:.3f}" if FADE else ""),
       "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
       "-c:a", "aac", "-b:a", "256k", "-t", str(DUR), out]
subprocess.run(cmd, check=True)
subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", out, "-c:v", "libx264", "-preset", "slow",
                "-crf", "21", "-tune", "grain", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart",
                share], check=True)
d = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out],
                   capture_output=True, text=True).stdout.strip()
l = subprocess.run(["ffmpeg", "-hide_banner", "-i", out, "-af", "ebur128", "-f", "null", "-"],
                   capture_output=True, text=True).stderr
lufs = [x for x in l.splitlines() if x.strip().startswith("I:")][-1].split()[1]
mb = lambda p: os.path.getsize(p) / 1e6
print(f"ok: {out} {float(d):.2f}s {lufs} LUFS {mb(out):.0f} MB | share {mb(share):.0f} MB")
