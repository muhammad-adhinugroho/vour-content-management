// Register SFX defaults: the file a beat with sfx 'auto' cues when the register changes.
// Every name is a file in VourEditor's 71 SFX PACK (SFX_DIR); a test checks they exist and last ≤ 1.2 s.
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL = dirname(dirname(fileURLToPath(import.meta.url)));

/** The pack mix_dual.py resolves cue file names against (written into work/cues.json as sfx_dir). */
export const SFX_DIR = join(SKILL, '..', 'VourEditor', 'skill', 'vour-editor', 'sfx', '71 SFX PACK');

export const SFX_DEFAULTS = {
  face: 'clean-fast-swooshaiff-14784.mp3',   // soft swoosh, 0.98 s
  screen: 'clean-fast-swooshaiff-14784.mp3',
  graphite: 'camera-shutter-6305.mp3',       // camera shutter, 0.34 s
  lightbox: 'Click - Sound Effect (HD).mp3', // glass tick, 0.91 s
  canvas: 'Paper Slide 03.wav',              // paper slide, 1.07 s
};
