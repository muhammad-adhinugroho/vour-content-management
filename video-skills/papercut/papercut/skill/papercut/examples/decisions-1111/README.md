# decisions-1111: the first Papercut video (20 s demo, 2026-11-11)

Source: a stretch of Jad's own talking take (`aroll.mp4` + `aroll.wav`, already cut).
(already cut). Line: "Every edit is a bunch of decisions ... where does the music drop. All of those are decisions."
v1: two stretches 107.55-118.96 + 121.00-126.35 under a 2.9 s monitor hook. v2 (current): one stretch 107.55-126.35 (18.8 s), no hook, a 1.2 s grid outro.
Project folder layout: `band/`, `work/`, `out/`.

## Order (v2)

```bash
P=<your project folder>; A=<your take>.mp4; W=<your take>.wav; PY=~/.claude/skills/papercut/.venv/bin/python
G="eq=contrast=1.04:saturation=1.06:gamma=1.0,colorbalance=rs=0.02:bs=-0.02"   # v3: as bright as the raw (never darken the speaker)
for spec in "wide:crop=1670:939:0:20" "close:crop=1324:745:60:50"; do n=${spec%%:*}; c=${spec#*:}
  ffmpeg -y -ss 107.55 -to 126.35 -i $A -vf "$c,scale=1920:1080:flags=lanczos,$G,fps=30,format=yuv420p" -c:v libx264 -crf 15 -g 30 -an $P/band/assets/talk_$n.mp4; done
ffmpeg -y -ss 107.55 -to 126.35 -i $W -af "afade=t=in:d=0.01,afade=t=out:st=18.78:d=0.02" -ar 48000 $P/work/voice.wav
$PY -I scripts/fetch_images.py work/dl edit="Moviola film editing machine" thinker="Rodin The Thinker sculpture" ...   # see credits
$PY scripts/gen_assets.py && $PY -I scripts/gen_web_assets.py
python3 scripts/build_band.py && (cd band && npx hyperframes check && npx hyperframes render -o ../work/band.mp4 -q delivery)
$PY -I scripts/mix.py
ffmpeg -y -i work/band.mp4 -i work/mix.wav -filter_complex "[0:v]scale=1080:608:flags=lanczos,setsar=1,pad=1080:1920:0:656:black,setsar=1,fps=30,format=yuv420p[v]" -map "[v]" -map 1:a -c:v libx264 -crf 16 -preset slow -pix_fmt yuv420p -c:a aac -b:a 320k -movflags +faststart -shortest out/Papercut-Demo-v2_9x16.mp4
ffmpeg -y -i work/band.mp4 -i work/mix.wav -map 0:v -map 1:a -c:v libx264 -crf 16 -preset slow -pix_fmt yuv420p -c:a aac -b:a 320k -movflags +faststart -shortest out/Papercut-Demo-v2_16x9.mp4
```

## Lessons from this one
- whisper -ml 1 times are good to about 0.1 s but merge short words; snapping to energy rises made it worse on short words. Hand-check.
- Background-clip text + a child bar span works in HyperFrames; hide elements with `display`, not `visibility` (a visible child shows through a hidden parent).
- A label line wraps if its container is `left:50%`: give `.lb` `white-space:nowrap`.
- Scores: round 1 26/40, round 4 28/40. Left on purpose: no speaker zooms (moving shots, held frames), Jad on screen 50% vs 43% (the
  "what are the sounds" line stayed on the speaker to cut black-card time to the reel's 11%), cuts on the beat (the bed was 129 BPM, the reel's ~91).
  measure.py counts the hook's label/monitor changes and the portal's first step as cuts (median shot, hook cuts, jump zooms).
- v2 (Jad's notes): no hook, web pictures, way more motion. Scorecard v2 23/40: the misses are the extra motion and sound asked for in the notes.
- Commons: one request at a time (429 otherwise); original files of animated GIFs got blocked, so the Muybridge frames were sliced from the 1878 card.
- A sticker whose window runs into the next slice shows over the strips: end stickers where the slices start.
