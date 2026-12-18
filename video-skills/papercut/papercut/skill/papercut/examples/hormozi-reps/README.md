# hormozi-reps: Papercut on a podcast clip (22 s, 2026-11-11)

A podcast clip instead of a talking take. Alex Hormozi on The Diary Of A CEO (Kl-I7sUcAOY):
yt-dlp `--download-sections "*9493-9526" --force-keyframes-at-cuts`; three stretches of one answer joined on silences
(2.03-8.40, 13.24-25.15, 27.15-30.35 of the section); the joins sit under cards, never on his face.
How it was found: auto-subs (`--write-auto-subs --skip-download`) + `vtt_find.py` searching phrases like "most people", "the only way".
Word times: faster-whisper small.en word_timestamps (whisper.cpp -ml 1 ran 0.3 s early here); check the last words on the waveform.
New runtime effects for this one: `grid100` (fill / x / pick / next) and `count` (BOOK 001-100, CALL 001-100, REP 101-200).
Build: `python3 build.py` (concats _head + plan + _tail), render, `mix.py`, assemble like decisions-1111.
