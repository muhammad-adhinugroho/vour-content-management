# Papercut sounds

All 22 sounds are synthesised by `scripts/make_sfx.py` (sine sweeps, filtered noise, bell partials). No recordings,
no samples: free to use in anything, under this repo's MIT licence. Re-run the script to rebuild them.

Each file's hit sits at the offset `scripts/mix.py` expects (its `OFF` table), and each is levelled so the cue gains in
`mix.py` keep the same balance.
