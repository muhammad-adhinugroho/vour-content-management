#!/usr/bin/env python3
"""Stage 1 (Get the videos): fetch reference videos (local files or URLs via yt-dlp) at full resolution."""
import argparse
import hashlib
import json
import os
import shutil
import subprocess
from pathlib import Path


def find_ytdlp() -> str | None:
    home = Path.home()
    for p in [
        home / ".gym-edits/venv/bin/yt-dlp",
        home / ".cache/skylight/bin/yt-dlp",
        Path("/opt/homebrew/bin/yt-dlp"),
        Path("/usr/local/bin/yt-dlp"),
    ]:
        if p.exists():
            return str(p)
    return shutil.which("yt-dlp")


def find_ffmpeg() -> str:
    for p in [shutil.which("ffmpeg"), "/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg", "/usr/bin/ffmpeg"]:
        if p and Path(p).exists():
            return str(p)
    return "ffmpeg"


def download_pinterest_fallback(url: str, dest: Path, ffmpeg_bin: str) -> bool:
    """Resolve pin.it redirects and extract high-res MP4 stream from Pinterest pin pages when yt-dlp fails."""
    import re
    import urllib.request

    ua = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    req = urllib.request.Request(url, headers={"User-Agent": ua, "Accept-Language": "en-US,en;q=0.9"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        html = resp.read().decode("utf-8", errors="ignore")
        final_url = resp.geturl()

    # Look for MP4 video URLs embedded in Pinterest JSON/HTML (prefer 720p/1080p MP4)
    mp4s = re.findall(r"https://v[0-9]*\.pinimg\.com/videos/[^\s\"'\\<>]+\.mp4", html)
    if not mp4s:
        m3u8s = re.findall(r"https://v[0-9]*\.pinimg\.com/videos/[^\s\"'\\<>]+\.m3u8", html)
        if m3u8s:
            subprocess.run(
                [ffmpeg_bin, "-v", "error", "-y", "-i", m3u8s[0], "-c:v", "libx264", "-c:a", "aac", str(dest)],
                check=True,
            )
            return dest.exists() and dest.stat().st_size > 0
        return False

    best = sorted(mp4s, key=lambda u: ("1080p" in u or "720p" in u, len(u)), reverse=True)[0]
    dl_req = urllib.request.Request(best, headers={"User-Agent": ua, "Referer": final_url})
    raw_tmp = dest.with_suffix(".raw.mp4")
    with urllib.request.urlopen(dl_req, timeout=45) as r, open(raw_tmp, "wb") as f:
        shutil.copyfileobj(r, f)
    subprocess.run(
        [ffmpeg_bin, "-v", "error", "-y", "-i", str(raw_tmp), "-c:v", "libx264", "-c:a", "aac", str(dest)],
        check=True,
    )
    raw_tmp.unlink(missing_ok=True)
    return dest.exists() and dest.stat().st_size > 0


def probe(video_path: Path) -> dict:
    ffprobe = shutil.which("ffprobe") or "/opt/homebrew/bin/ffprobe"
    out = subprocess.check_output(
        [
            ffprobe,
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=width,height,r_frame_rate:format=duration",
            "-of",
            "json",
            str(video_path),
        ],
        text=True,
    )
    data = json.loads(out)
    stream = (data.get("streams") or [{}])[0]
    fmt = data.get("format") or {}
    return {
        "width": int(stream.get("width") or 0),
        "height": int(stream.get("height") or 0),
        "r_frame_rate": stream.get("r_frame_rate", "30/1"),
        "duration": round(float(fmt.get("duration") or 0), 3),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--work-dir", required=True)
    ap.add_argument("--refs", nargs="+", required=True)
    args = ap.parse_args()

    work_dir = Path(args.work_dir).resolve()
    refs_dir = work_dir / "refs"
    refs_dir.mkdir(parents=True, exist_ok=True)

    ytdlp = find_ytdlp()
    sources = []

    for idx, raw in enumerate(args.refs[:5], 1):
        ref = raw.strip()
        if not ref:
            continue
        dest = refs_dir / f"ref-{idx}.mp4"
        src_path = Path(ref).expanduser()
        if src_path.exists() and src_path.is_file():
            shutil.copy2(src_path, dest)
        elif ref.startswith(("http://", "https://")):
            ffmpeg_bin = find_ffmpeg()
            out_tmpl = str(refs_dir / f"ref-{idx}.%(ext)s")
            ua = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
            ytdlp_ok = False
            if ytdlp:
                cmd = [
                    ytdlp,
                    "--no-playlist",
                    "--ffmpeg-location",
                    str(Path(ffmpeg_bin).parent),
                    "--user-agent",
                    ua,
                    "-f",
                    "bv*[ext=mp4]+ba[ext=m4a]/bv*+ba/b[ext=mp4]/b",
                    "--merge-output-format",
                    "mp4",
                    "-o",
                    out_tmpl,
                    ref,
                ]
                proc = subprocess.run(cmd, check=False)
                ytdlp_ok = proc.returncode == 0
            if not ytdlp_ok and ("pinterest." in ref or "pin.it/" in ref):
                ytdlp_ok = download_pinterest_fallback(ref, dest, ffmpeg_bin)
            if not ytdlp_ok and not dest.exists():
                raise RuntimeError(f"Failed to download video from URL: {ref}")
            if not dest.exists():
                candidates = sorted(refs_dir.glob(f"ref-{idx}.*"))
                if not candidates:
                    raise RuntimeError(f"Download failed for {ref}")
                if candidates[0] != dest:
                    subprocess.run(
                        [ffmpeg_bin, "-v", "error", "-y", "-i", str(candidates[0]), "-c:v", "libx264", "-c:a", "aac", str(dest)],
                        check=True,
                    )
        else:
            raise FileNotFoundError(f"Reference not found: {ref}")

        sha = hashlib.sha256(dest.read_bytes()).hexdigest()
        meta = probe(dest)
        sources.append({"index": idx, "source": ref, "file": str(dest), "sha256": sha, **meta})

    if not sources:
        raise RuntimeError("No valid reference videos supplied.")

    (work_dir / "sources.json").write_text(json.dumps({"sources": sources}, indent=2))
    print(json.dumps({"ok": True, "count": len(sources), "sources": sources}))


if __name__ == "__main__":
    main()
