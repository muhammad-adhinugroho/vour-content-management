#!/usr/bin/env node
// Vour Adaptive CLI: one Node entry point.
//   node va.mjs new   <video dir> --mode talk|screen --format v|h --take <file> [--screen <file>] [--face-x 0.5] [--force] [--example]
//   node va.mjs reframe <video dir>    re-frame the kept take (work/source/take.*) for plan.format and plan.faceX, then build
//   node va.mjs build <video dir>      validate + normalise the plan, write index.html size and sound (voice + one <audio> per SFX cue), PLAN.md, work/cues.json, run checkPlan
//   node va.mjs check <video dir>      build without writing, plus checkRender on out/final.mp4 when it exists
//   node va.mjs matte <video dir>      speaker cut-out (Lightbox matte.py) for lightbox beats with subject 'cutout'; VA_DRY=1 prints only
//   node va.mjs snap  <video dir> <t1,t2,...>   HyperFrames stills at those seconds → work/snap/at-<t>s.png
//   node va.mjs words <video dir> [--language xx]   word timings of work/voice.wav → work/tx/words.json (VourEditor transcribe.py), language
//                                      auto-detected unless --language / EDIT_LANG; prints it and writes plan.lang (only that field); VA_DRY=1 prints only
//   node va.mjs render <video dir>     build (strict) then HyperFrames render → work/picture.mp4; VA_DRY=1 checks and prints only
//   node va.mjs finish <video dir>     build (strict) → render → mix_dual.py (out/final.mp4 + out/final-wa.mp4) → checkRender → work/retention.json
//   node va.mjs objects [word...]     3D objects ranked for the words (lib/object-catalog.mjs), or the whole catalog
//   node va.mjs selftest [project dir]          lavfi take → new → build → snap every beat midpoint; fails on a uniform still
//                                               plus one caption moment per register: fails unless talking registers show one caption look and stage registers none
// render and finish build strictly: a canvas asset missing from comp/ or an sfx file missing from the pack is an error there (build only warns).
// A video dir holds comp/ (the HyperFrames page; the plan is comp/assets/plan.js, the single source of truth), work/, out/.
// `new`, `matte` (beat.fg only) and `words` (plan.lang only) are the only commands that rewrite plan.js; `build` and `check` never touch it. The page itself imports
// comp/assets/plan.resolved.js, the normalised plan derived by `build` (and copied by `new` so a fresh project renders).
import { execFileSync, spawnSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, cpSync, copyFileSync, readFileSync, readdirSync, writeFileSync, rmSync, constants as fsConstants } from 'node:fs';
import { join, resolve, dirname, basename, extname } from 'node:path';
import { tmpdir, homedir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validatePlan, normalizeForFormat, planToMarkdown, cuesFromPlan, isMediaPath } from '../lib/plan.mjs';
import { checkPlan, checkRender } from '../lib/retention.mjs';
import { SFX_DEFAULTS, SFX_DIR } from '../lib/sfx.mjs';
import { OBJECT_CATALOG, rankObjects, REGISTER_OBJECTS } from '../lib/object-catalog.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILL = dirname(HERE);
const FFMPEG = existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
const FFPROBE = existsSync('/opt/homebrew/bin/ffprobe') ? '/opt/homebrew/bin/ffprobe' : 'ffprobe';

const SIZES = { v: [1080, 1920], h: [1920, 1080] };
const NPX = 'npx';

const argv = process.argv.slice(2);
const cmd = argv[0];
const BOOLEAN_FLAGS = new Set(['--force', '--example']);
// positionals are the args that are neither a flag nor a flag's value
const positional = argv.slice(1).filter((a, i, all) => !a.startsWith('--') && !(i > 0 && all[i - 1].startsWith('--') && !BOOLEAN_FLAGS.has(all[i - 1])));
function opt(name, fallback = null) {
  const i = argv.indexOf('--' + name);
  return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback;
}
const flag = (name) => argv.includes('--' + name);

function die(msg) { console.error(msg); process.exit(1); }
const DRY = process.env.VA_DRY === '1';
const run = (bin, args) => {
  try { return execFileSync(bin, args, { stdio: ['ignore', 'ignore', 'pipe'] }); }
  catch (e) { die(`${basename(bin)} failed: ${String(e.stderr ?? e.message).trim().split('\n').slice(-6).join('\n')}`); }
};

function probeDuration(file) {
  const out = execFileSync(FFPROBE, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=duration',
    '-of', 'default=nw=1:nk=1', file], { encoding: 'utf8' }).trim();
  let d = Number(out);
  if (!Number.isFinite(d) || d <= 0) {
    d = Number(execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file], { encoding: 'utf8' }).trim());
  }
  return Math.round(d * 100) / 100;
}

/** Whether a file has a real video stream (cover art in an audio file does not count). Exits on an unreadable file. */
function hasVideo(file) {
  const r = spawnSync(FFPROBE, ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=index:stream_disposition=attached_pic',
    '-of', 'json', file], { encoding: 'utf8' });
  if (r.status !== 0) die(`ffprobe failed: ${String(r.stderr || r.error?.message).trim().split('\n').slice(-6).join('\n')}`);
  return (JSON.parse(r.stdout).streams ?? []).some((st) => !st.disposition?.attached_pic);
}

// ------------------------------------------------------------------ plan file
const planFile = (dir) => join(dir, 'comp', 'assets', 'plan.js');
async function loadPlan(dir) {
  const f = planFile(dir);
  if (!existsSync(f)) die(`no plan at ${f}; run: node va.mjs new <dir> ...`);
  return structuredClone((await import(pathToFileURL(f).href + '?t=' + Date.now())).PLAN);
}
function writePlan(dir, plan) {
  writeFileSync(planFile(dir), `// Vour Adaptive plan: data only, JSON-compatible. The single source of truth; only \`va.mjs new\` (and \`va.mjs matte\` for beat.fg, \`va.mjs words\` for lang) rewrite it.\nexport const PLAN = ${JSON.stringify(plan, null, 2)};\n`);
}
const resolvedFile = (dir) => join(dir, 'comp', 'assets', 'plan.resolved.js');
function writeResolved(dir, plan, header) {
  writeFileSync(resolvedFile(dir), `// ${header}\nexport const PLAN = ${JSON.stringify(plan, null, 2)};\n`);
}

// ------------------------------------------------------------------ new / reframe
const sourceDir = (dir) => join(dir, 'work', 'source');
const frameFile = (dir) => join(sourceDir(dir), 'frame.json');
/** The original take `new` kept in work/source/ (take.<ext>), or null for a project made before reframe existed. */
function sourceTake(dir) {
  const d = sourceDir(dir);
  const f = existsSync(d) ? readdirSync(d).find((n) => /^take\.[^.]+$/.test(n)) : null;
  return f ? join(d, f) : null;
}

/**
 * Frame the take for the format: work/aroll.mp4 (9:16 cropped on faceX, never squeezed; 16:9 letterboxed), its picture
 * as comp/assets/media/talk.mp4, and work/voice.wav. Records the framing in work/source/frame.json for `evaluate`.
 */
function frameTake(dir, take, format, faceX) {
  const work = join(dir, 'work');
  const media = join(dir, 'comp', 'assets', 'media');
  mkdirSync(media, { recursive: true });
  mkdirSync(sourceDir(dir), { recursive: true });
  const [w, h] = SIZES[format];
  const vf = format === 'v'
    ? `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}:'min(max(iw*${faceX}-${w / 2},0),iw-${w})':0`
    : `scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:black`;
  const aroll = join(work, 'aroll.mp4');
  run(FFMPEG, ['-y', '-v', 'error', '-i', take, '-vf', vf + ',setsar=1', '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast',
    '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', aroll]);
  run(FFMPEG, ['-y', '-v', 'error', '-i', aroll, '-an', '-c:v', 'copy', join(media, 'talk.mp4')]);
  run(FFMPEG, ['-y', '-v', 'error', '-i', take, '-vn', '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', join(work, 'voice.wav')]);
  writeFileSync(frameFile(dir), JSON.stringify({ format, faceX }) + '\n');
  return aroll;
}

async function cmdNew(dir) {
  const mode = opt('mode', 'talk');
  const format = opt('format', 'v');
  const take = opt('take');
  const screen = opt('screen');
  const faceX = Number(opt('face-x', '0.5'));
  if (!['talk', 'screen'].includes(mode)) die('--mode must be talk or screen');
  if (!SIZES[format]) die('--format must be v or h');
  if (!take || !existsSync(take)) die('--take <file> is required and must exist');
  // before anything is written: an audio-only file would otherwise fail half-way through with a cryptic ffmpeg error
  if (!hasVideo(take)) die(`Vour Adaptive needs a video take (no video stream found in ${take})`);
  if (screen && !existsSync(screen)) die(`--screen file not found: ${screen}`);
  if (!Number.isFinite(faceX) || faceX < 0 || faceX > 1) die('--face-x must be between 0 and 1');
  if (existsSync(join(dir, 'comp')) && !flag('force')) die(`${join(dir, 'comp')} already exists (pass --force to overwrite)`);

  const comp = join(dir, 'comp');
  const media = join(comp, 'assets', 'media');
  const work = join(dir, 'work');
  cpSync(join(SKILL, 'template', 'comp'), comp, { recursive: true });
  mkdirSync(media, { recursive: true });
  mkdirSync(work, { recursive: true });
  mkdirSync(join(dir, 'out'), { recursive: true });

  // keep the original take for `va reframe` (a clone on APFS, so no extra space); one take.<ext> at a time
  const kept = join(sourceDir(dir), 'take' + (extname(take) || '.mp4'));
  if (resolve(take) !== kept) {
    rmSync(sourceDir(dir), { recursive: true, force: true });
    mkdirSync(sourceDir(dir), { recursive: true });
    copyFileSync(take, kept, fsConstants.COPYFILE_FICLONE);
  }
  const aroll = frameTake(dir, kept, format, faceX);
  run(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=0xcccccc:s=1080x1350', '-frames:v', '1', join(media, 'proof.png')]);
  if (screen) cpSync(screen, join(media, 'screen.mp4'));

  const plan = await loadPlan(dir);
  const dur = probeDuration(aroll);
  Object.assign(plan, { format, mode, faceX, dur });
  // in screen mode the take itself is the camera file of desk + monitor + hands, so it is also the screen source
  const screenSrc = screen ? 'assets/media/screen.mp4' : mode === 'screen' ? 'assets/media/talk.mp4' : null;
  plan.media = { take: 'assets/media/talk.mp4', screen: screenSrc };
  if (!flag('example')) {
    // A new project shows the take untouched until the agent writes real beats from the transcript:
    // the template's example beats must never look like an edit that already happened.
    plan.beats = [{ on: 0, off: dur, register: mode === 'screen' ? 'screen' : 'face' }];
    plan.caps = [];
    plan.cta = null;
  }
  writePlan(dir, plan);
  writeResolved(dir, plan, 'Copy of plan.js written by `va new` so the page renders before the first build; `va build` replaces it.');

  console.log(`new: ${dir} (${format}, ${mode}, ${dur} s)`);
  if (flag('example')) {
    const end = plan.beats.at(-1).off;
    if (Math.abs(end - dur) > 0.01) console.log(`note: plan beats need rewriting for dur ${dur} (example beats end at ${end})`);
  } else {
    console.log('next: run `va words`, then write the beats, captions and CTA in comp/assets/plan.js and run `va build`');
  }
}

/** Re-frame the kept take for the plan's current format and faceX (plan.js untouched), then build. */
async function cmdReframe(dir) {
  const plan = await loadPlan(dir);
  if (!SIZES[plan.format]) die('reframe: plan.format must be "v" or "h"');
  if (!Number.isFinite(plan.faceX) || plan.faceX < 0 || plan.faceX > 1) die('reframe: plan.faceX must be between 0 and 1');
  const take = sourceTake(dir);
  if (!take) die(`reframe: no original take in ${sourceDir(dir)} (the project was made before \`va reframe\` existed): copy the original take there as take.<ext> and run reframe again`);
  frameTake(dir, take, plan.format, plan.faceX);
  console.log(`reframe: ${dir} (${plan.format}${plan.format === 'v' ? `, faceX ${plan.faceX}` : ''}) from ${take}`);
  if (plan.beats?.some((b) => b.fg)) console.log('note: the speaker cut-outs (beat.fg) were cut from the old framing: run `va matte` again');
  await cmdBuild(dir, { write: true });
}

/** talk.mp4 must be the frame size of plan.format, and (9:16) cropped on plan.faceX: `va reframe` fixes both. */
function framingCheck(dir, plan, errors, warnings) {
  const talk = join(dir, 'comp', 'assets', 'media', 'talk.mp4');
  if (!SIZES[plan.format] || !existsSync(talk)) return;
  const [w, h] = SIZES[plan.format];
  const got = videoSize(talk);
  if (got !== `${w}x${h}`) {
    errors.push(`talk.mp4 is ${got} but the plan format is "${plan.format}" (${w}×${h}): run \`va reframe ${dir}\``);
    return;
  }
  const framed = existsSync(frameFile(dir)) ? JSON.parse(readFileSync(frameFile(dir), 'utf8')) : null;
  if (plan.format === 'v' && framed && framed.format === 'v' && isFinite(plan.faceX) && framed.faceX !== plan.faceX) {
    warnings.push(`talk.mp4 was cropped at faceX ${framed.faceX} but the plan says ${plan.faceX}: run \`va reframe ${dir}\``);
  }
}

// ------------------------------------------------------------------ build / check
const unique = (xs) => [...new Set(xs)];
const fmtSec = (n) => String(Math.round(n * 1000) / 1000);

/** Validate the raw plan first so swaps never hide phase errors, then normalise and run the retention check.
 *  strict (render, finish): files the delivery needs and the page or the mix would silently drop are errors. */
async function evaluate(dir, { strict = false } = {}) {
  const raw = await loadPlan(dir);
  const validation = validatePlan(raw);
  // 16:9 layout errors on swappable registers are what normalizeForFormat fixes; everything else stands.
  const errors = validation.errors.filter((e) => !/has no 16:9 layout; run normalizeForFormat/.test(e));
  const warnings = [...validation.warnings];
  framingCheck(dir, raw, errors, warnings);
  if (errors.length) return { raw, plan: null, swaps: [], errors, warnings, stats: null };
  const { plan, swaps } = normalizeForFormat(raw);
  const after = validatePlan(plan);
  errors.push(...after.errors);
  warnings.push(...after.warnings);
  // on-screen words are checked against the transcript once `va words` has written it
  const wordsFile = join(dir, 'work', 'tx', 'words.json');
  let words = null;
  if (existsSync(wordsFile)) {
    try { words = JSON.parse(readFileSync(wordsFile, 'utf8')); } catch (e) { warnings.push(`work/tx/words.json is not valid JSON (${e.message}); transcript check skipped`); }
  }
  const retention = checkPlan(plan, { words });
  errors.push(...retention.errors);
  // canvas images are build-time files: a missing one is a warning at build (the page shows an empty frame there), an error at render
  for (const b of plan.beats) {
    if (b.register === 'canvas' && isMediaPath(b.asset) && !existsSync(join(dir, 'comp', b.asset))) (strict ? errors : warnings).push(`canvas asset ${b.asset} not found in comp/`);
  }
  // mix_dual.py skips a cue whose file is missing with only a warning, which would drop a register-change SFX
  if (strict) {
    for (const c of cuesFor(plan).cues) {
      if (!existsSync(c.file.startsWith('/') ? c.file : join(SFX_DIR, c.file))) errors.push(`sfx ${c.file} not found in ${SFX_DIR}`);
    }
  }
  warnings.push(...retention.warnings);
  return { raw, plan, swaps, errors: unique(errors), warnings: unique(warnings), stats: retention.stats };
}

const SCREEN_VIDEO = /\n?[ \t]*<video id="screen"[^>]*><\/video>/;
const FG_VIDEO = /\n?[ \t]*<video id="fg-\d+"[^>]*><\/video>/g;
const sec = (n) => String(Math.round(n * 10000) / 10000);
/** A value for a double-quoted HTML attribute. */
const attr = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** The cut-out clip of lightbox beat i (registers/lightbox.js creates the same element when a page lacks it). */
const fgClip = (b, i) => `<video id="fg-${i}" class="clip fg" src="${attr(b.fg)}" data-start="${sec(b.on)}" data-duration="${sec(b.off - b.on)}" data-track-index="${10 + i}" muted playsinline></video>`;

/**
 * The composition's sound, between marker comments so a rebuild replaces it: the voice (assets/media/voice.wav) and one
 * clip per SFX cue (assets/sfx/<file>), so the HyperFrames preview and any HyperFrames render play the SFX. `va finish`
 * still mixes the delivery from work/voice.wav + work/cues.json (mix_dual.py maps only the picture's video stream).
 * audio: {voice: {src, duration}|null, sfx: [{src, at, duration, gain}]}
 */
const AUDIO_BLOCK = /\n?[ \t]*<!-- va:audio[\s\S]*?<!-- \/va:audio -->/;
function audioBlock(audio) {
  const lines = [];
  if (audio.voice) lines.push(`<audio id="voice" class="clip" src="${attr(audio.voice.src)}" data-start="0" data-duration="${sec(audio.voice.duration)}" data-track-index="20" data-volume="1"></audio>`);
  audio.sfx.forEach((c, n) => lines.push(`<audio id="sfx-${n}" class="clip" src="${attr(c.src)}" data-start="${sec(c.at)}" data-duration="${sec(c.duration)}" data-track-index="21" data-volume="${sec(c.gain)}"></audio>`));
  return ['<!-- va:audio: written by `va build` from work/voice.wav and work/cues.json; edit the plan, not this block -->', ...lines, '<!-- /va:audio -->']
    .map((l) => '  ' + l).join('\n');
}

function patchIndex(html, plan, audio = null) {
  const [w, h] = SIZES[plan.format];
  const dur = String(plan.dur);
  html = html.replace(AUDIO_BLOCK, '');
  if (audio && (audio.voice || audio.sfx.length)) {
    const block = audioBlock(audio);
    const end = /\n<\/div>\s*\n<script type="module"/.exec(html);
    html = end ? html.slice(0, end.index) + '\n' + block + html.slice(end.index) : html.replace('</body>', () => block + '\n</body>');
  }
  // a separate screen recording only exists in talk mode with media.screen; in screen mode #talk is the camera file
  html = html.replace(SCREEN_VIDEO, '');
  if (plan.mode === 'talk' && plan.media?.screen) {
    html = html.replace(/<video id="talk"[^>]*><\/video>/, (m) => `${m}\n  <video id="screen" class="clip" src="${attr(plan.media.screen)}" data-start="0" data-duration="${dur}" data-track-index="2" muted playsinline></video>`);
  }
  // the speaker cut-outs written by `va matte`: one clip per lightbox beat, stacked over the 3D layer (z-order in index.html)
  html = html.replace(FG_VIDEO, '');
  const fgs = plan.beats.map((b, i) => (b.register === 'lightbox' && b.fg ? fgClip(b, i) : null)).filter(Boolean);
  // function replacements: a `$` in a media path must stay literal
  if (fgs.length) html = html.replace(/<div id="glwrap">[\s\S]*?<\/div>/, (m) => m + fgs.map((v) => `\n  ${v}`).join(''));
  return html
    .replace(/(<div id="root"[^>]*?)data-duration="[^"]*"/, `$1data-duration="${dur}"`)
    .replace(/(<div id="root"[^>]*?)data-width="[^"]*"/, `$1data-width="${w}"`)
    .replace(/(<div id="root"[^>]*?)data-height="[^"]*"/, `$1data-height="${h}"`)
    .replace(/(<video id="talk"[^>]*?)data-duration="[^"]*"/, `$1data-duration="${dur}"`)
    .replace(/(<meta name="viewport" content=")[^"]*"/, `$1width=${w}, height=${h}"`);
}

/** work/cues.json for mix_dual.py: the plan's cues, resolved against the 71 SFX PACK. */
const cuesFor = (plan) => ({ sfx_dir: SFX_DIR, ...cuesFromPlan(plan, SFX_DEFAULTS) });

/** Seconds of audio in a file (format duration), or null when ffprobe cannot read it. */
function audioLength(file) {
  const r = spawnSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file], { encoding: 'utf8' });
  const d = Number(r.stdout.trim());
  return r.status === 0 && Number.isFinite(d) && d > 0 ? d : null;
}
/** A file name safe in an src attribute and a URL: lower case letters, digits, dot and dash. */
const safeName = (name) => basename(name).toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-+|-+$/g, '') || 'sfx';

/**
 * Copy the composition's sound into comp/: work/voice.wav → assets/media/voice.wav, each cue's SFX → assets/sfx/<safe name>
 * (the folder is cleared first, so a dropped cue leaves no stale file). A cue whose file is missing is skipped here
 * (`render` and `finish` fail on it). Returns the audio description patchIndex writes.
 */
function stageAudio(dir, plan, cues) {
  const comp = join(dir, 'comp');
  const voice = join(dir, 'work', 'voice.wav');
  let v = null;
  if (existsSync(voice)) {
    const dest = join(comp, 'assets', 'media', 'voice.wav');
    mkdirSync(dirname(dest), { recursive: true });
    rmSync(dest, { force: true });
    copyFileSync(voice, dest, fsConstants.COPYFILE_FICLONE);
    v = { src: 'assets/media/voice.wav', duration: Math.min(audioLength(voice) ?? plan.dur, plan.dur) };
  }
  const sfxDir = join(comp, 'assets', 'sfx');
  rmSync(sfxDir, { recursive: true, force: true });
  const sfx = [];
  const lengths = new Map();
  for (const c of cues.cues) {
    const file = c.file.startsWith('/') ? c.file : join(cues.sfx_dir, c.file);
    if (!existsSync(file)) continue;
    const name = safeName(c.file);
    if (!lengths.has(name)) {
      mkdirSync(sfxDir, { recursive: true });
      copyFileSync(file, join(sfxDir, name), fsConstants.COPYFILE_FICLONE);
      lengths.set(name, audioLength(file));
    }
    const len = lengths.get(name) ?? c.max_dur;
    const duration = Math.min(c.max_dur, len, plan.dur - c.at);
    if (duration > 0) sfx.push({ src: `assets/sfx/${name}`, at: c.at, duration, gain: c.gain });
  }
  return { voice: v, sfx };
}

/** evaluate, report swaps, and (write) derive plan.resolved.js, index.html, PLAN.md and work/cues.json. */
async function prepare(dir, { write, strict = false }) {
  const ev = await evaluate(dir, { strict });
  const { plan, swaps } = ev;
  if (plan) for (const s of swaps) console.log(`swap beat ${s.index}: ${s.from} → ${s.to}${s.placeholder ? ' (placeholder proof asset)' : ''}`);
  if (plan && write) {
    const indexFile = join(dir, 'comp', 'index.html');
    const cues = cuesFor(plan);
    writeFileSync(indexFile, patchIndex(readFileSync(indexFile, 'utf8'), plan, stageAudio(dir, plan, cues)));
    writeResolved(dir, plan, 'Normalised plan derived by `va build`, do not edit. Edit plan.js and run build again.');
    writeFileSync(join(dir, 'PLAN.md'), planToMarkdown(plan));
    mkdirSync(join(dir, 'work'), { recursive: true });
    writeFileSync(join(dir, 'work', 'cues.json'), JSON.stringify(cues, null, 2) + '\n');
  }
  return ev;
}
const report = ({ errors, warnings }) => {
  for (const e of errors) console.error(`error: ${e}`);
  for (const w of warnings) console.log(`warning: ${w}`);
};

async function cmdBuild(dir, { write }) {
  const { plan, errors, warnings } = await prepare(dir, { write });
  const final = join(dir, 'out', 'final.mp4');
  if (!write && plan && existsSync(final)) {
    const { measureVideo } = await import('../lib/measure.mjs');
    const render = checkRender(await measureVideo(final), plan);
    errors.push(...render.errors);
    warnings.push(...render.warnings);
  }
  report({ errors, warnings });
  if (errors.length) process.exit(1);
  console.log(write ? `build ok: ${plan.format}, ${plan.dur} s, ${plan.beats.length} beats` : 'check ok');
}

// ------------------------------------------------------------------ matte
const MATTE_PY = join(SKILL, '..', 'Skills-editing-type', 'library', 'lightbox', 'scripts', 'matte.py');
function pythonBin() {
  if (process.env.VOUR_EDITOR_PY) return process.env.VOUR_EDITOR_PY;
  const venv = join(homedir(), '.cache', 'vour-editor', 'venv', 'bin', 'python');
  return existsSync(venv) ? venv : 'python3';
}
const shq = (a) => (/^[\w@%+=:,./-]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`);

/** Index ranges [start, end) of the top-level object literals inside the `beats` array of a plan.js source, or null. */
function beatSpans(src) {
  const m = /\bbeats["']?\s*:\s*\[/.exec(src);
  if (!m) return null;
  const spans = [];
  let depth = 0, start = -1;
  for (let i = m.index + m[0].length; i < src.length; i++) {
    const ch = src[i];
    if (ch === '"' || ch === "'" || ch === '`') { for (i++; i < src.length && src[i] !== ch; i++) if (src[i] === '\\') i++; continue; }
    if (ch === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); if (i < 0) return null; continue; }
    if (ch === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i) + 1; if (i <= 0) return null; continue; }
    if ('{(['.includes(ch)) { if (depth === 0 && ch === '{') start = i; depth++; }
    else if ('})]'.includes(ch)) {
      if (depth === 0) return spans;           // the closing ] of beats
      depth--;
      if (depth === 0 && ch === '}') spans.push([start, i + 1]);
    }
  }
  return null;
}

/** plan.js source with beat `index`'s string field `key` set to `value`, every other byte unchanged; null if not found. */
function setBeatField(src, index, key, value) {
  const span = beatSpans(src)?.[index];
  if (!span) return null;
  const obj = src.slice(span[0], span[1]);
  const json = /"register"\s*:/.test(obj);
  const q = json ? '"' : "'";
  const lit = q + value + q;
  const existing = new RegExp(`(["']?${key}["']?\\s*:\\s*)(["'])[^"']*\\2`).exec(obj);
  let out;
  if (existing) {
    out = obj.slice(0, existing.index) + existing[1] + lit + obj.slice(existing.index + existing[0].length);
  } else {
    const body = obj.slice(0, -1).replace(/\s*$/, '');
    const tail = obj.slice(body.length);           // whitespace and the closing brace
    const comma = body.endsWith(',') || body.endsWith('{') ? '' : ',';
    const prop = (json ? `"${key}"` : key) + ': ' + lit;
    if (tail.includes('\n')) {
      const indent = /\n([ \t]*)[^\n]*$/.exec(body)?.[1] ?? '  ';
      out = body + comma + '\n' + indent + prop + tail;
    } else {
      out = body + comma + ' ' + prop + tail;
    }
  }
  return src.slice(0, span[0]) + out + src.slice(span[1]);
}

/** The PLAN object literal's top-level keys: {key, at (index where the key starts), valueStart, valueEnd (the comma or closing brace)}. */
function topFields(src) {
  const m = /\bPLAN\s*=\s*\{/.exec(src);
  if (!m) return null;
  const keys = [];
  let depth = 0, cur = null, expectKey = true;
  for (let i = m.index + m[0].length; i < src.length; i++) {
    const ch = src[i];
    if (/\s/.test(ch)) continue;
    if (ch === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); if (i < 0) return null; continue; }
    if (ch === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i) + 1; if (i <= 0) return null; continue; }
    if (depth === 0 && expectKey) {
      const k = /^(["']?)([A-Za-z_$][\w$]*)\1\s*:/.exec(src.slice(i, i + 100));
      if (k) { cur = { key: k[2], at: i, valueStart: i + k[0].length }; expectKey = false; i += k[0].length - 1; continue; }
    }
    if (ch === '"' || ch === "'" || ch === '`') { for (i++; i < src.length && src[i] !== ch; i++) if (src[i] === '\\') i++; continue; }
    if ('{(['.includes(ch)) depth++;
    else if ('})]'.includes(ch)) {
      if (depth === 0) { if (cur) keys.push({ ...cur, valueEnd: i }); return keys; }
      depth--;
    } else if (ch === ',' && depth === 0) { if (cur) keys.push({ ...cur, valueEnd: i }); cur = null; expectKey = true; }
  }
  return null;
}

/** plan.js source with the PLAN object's top-level string field `key` set to `value`, every other byte unchanged; null if not found. */
function setTopField(src, key, value) {
  const keys = topFields(src);
  if (!keys) return null;
  const json = /"format"\s*:/.test(src);
  const lit = JSON.stringify(value);
  const lit2 = json ? lit : `'${String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  const have = keys.find((k) => k.key === key);
  if (have) {
    const raw = src.slice(have.valueStart, have.valueEnd);
    const lead = /^\s*/.exec(raw)[0], trail = /\s*$/.exec(raw)[0];
    return src.slice(0, have.valueStart) + lead + lit2 + trail + src.slice(have.valueEnd);
  }
  // a new field goes on its own line after the last scalar-looking field before beats (after "faceX" when present)
  const after = keys.find((k) => k.key === 'faceX') ?? keys.find((k) => k.key === 'dur') ?? keys[0];
  if (!after) return null;
  const lineStart = src.lastIndexOf('\n', after.at) + 1;
  const indent = /^[ \t]*/.exec(src.slice(lineStart))[0];
  const prop = (json ? `"${key}"` : key) + ': ' + lit2;
  const end = after.valueEnd;
  if (src[end] !== ',') return null;
  return src.slice(0, end + 1) + '\n' + indent + prop + ',' + src.slice(end + 1);
}

async function cmdMatte(dir) {
  const plan = await loadPlan(dir);
  if (plan.format === 'h') { console.log('matte: skipped, 16:9 project (lightbox beats render as canvas)'); return; }
  if (plan.mode === 'screen') { console.log('matte: skipped, screen mode (no speaker to cut out)'); return; }
  const picks = plan.beats.map((b, i) => ({ b, i }))
    .filter(({ b }) => b.register === 'lightbox' && (b.subject ?? 'cutout') === 'cutout');
  if (!picks.length) { console.log('matte: no lightbox beat with subject "cutout"'); return; }
  const aroll = join(dir, 'work', 'aroll.mp4');
  const args = ['-X', 'utf8', MATTE_PY, dir, ...picks.map(({ b }) => `${fmtSec(b.on)}-${fmtSec(b.off)}`)];
  const py = pythonBin();
  if (DRY) { console.log([py, ...args].map(shq).join(' ')); return; }
  if (!existsSync(aroll)) die(`matte: no ${aroll}; run: node va.mjs new <dir> ...`);
  const r = spawnSync(py, args, { stdio: 'inherit' });
  if (r.status !== 0) die(`matte: matte.py failed (${r.error?.message ?? 'exit ' + r.status})`);

  const media = join(dir, 'comp', 'assets', 'media');
  mkdirSync(media, { recursive: true });
  let src = readFileSync(planFile(dir), 'utf8');
  const want = structuredClone(plan);
  picks.forEach(({ i }, k) => {
    const file = join(dir, 'work', `fg_${k}.webm`);
    if (!existsSync(file)) die(`matte: matte.py wrote no ${file}`);
    cpSync(file, join(media, `fg_${k}.webm`));
    const fg = `assets/media/fg_${k}.webm`;
    want.beats[i].fg = fg;
    src = src == null ? null : setBeatField(src, i, 'fg', fg);
  });
  // keep the author's file byte for byte apart from the fg fields; fall back to a full rewrite if the edit did not land
  if (src != null) writeFileSync(planFile(dir), src);
  const got = src != null ? await loadPlan(dir) : null;
  if (!got || JSON.stringify(got) !== JSON.stringify(want)) {
    writePlan(dir, want);
    console.log('matte: plan.js rewritten in full (could not edit the fg field in place)');
  }
  for (const { i } of picks) console.log(`matte: beat ${i} fg = ${want.beats[i].fg}`);
  await cmdBuild(dir, { write: true });
}

// ------------------------------------------------------------------ snap
const stamp = (t) => String(Math.round(t * 1000) / 1000);

/** HyperFrames stills at exact seconds into work/snap/at-<t>s.png (cleared first). Returns the PNG paths. */
function snap(dir, times) {
  const out = join(dir, 'work', 'snap');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const at = times.map(stamp).join(',');
  const r = spawnSync(NPX, ['hyperframes', 'snapshot', 'comp', '--at', at, '--no-end', '--keep', '-o', out],
    { cwd: dir, encoding: 'utf8', timeout: 600_000 });
  if (r.status !== 0) die(`hyperframes snapshot failed (${r.status}):\n${r.stdout}\n${r.stderr}`);
  const files = times.map((t) => join(out, `at-${stamp(t)}s.png`));
  const missing = files.filter((f) => !existsSync(f));
  if (missing.length) die(`hyperframes snapshot wrote no still for: ${missing.join(', ')}\n${r.stdout}`);
  return files;
}

function cmdSnap(dir) {
  const times = String(positional[1] ?? '').split(',').filter(Boolean).map(Number);
  if (!times.length || times.some((t) => !Number.isFinite(t) || t < 0)) die('usage: node va.mjs snap <video dir> <t1,t2,...>');
  for (const f of snap(dir, times)) console.log(f);
}

// ------------------------------------------------------------------ words / render / finish
const TRANSCRIBE_PY = join(SKILL, '..', 'VourEditor', 'skill', 'vour-editor', 'scripts', 'transcribe.py');
const MIX_PY = join(SKILL, '..', 'faceless-reel', 'scripts', 'mix_dual.py');
const RENDER_ARGS = ['hyperframes', 'render', 'comp', '-q', 'delivery', '-f', '30', '-o', 'work/picture.mp4'];
const MIX_ARGS = [MIX_PY, '--video', 'work/picture.mp4', '--vo', 'work/voice.wav', '--cues', 'work/cues.json', '--out-dir', 'out'];
const inDir = (dir, bin, args) => `cd ${shq(dir)} && ${[bin, ...args].map(shq).join(' ')}`;

async function cmdWords(dir) {
  // no --language unless the user gave one: forcing a language makes whisper translate the speech into it
  const lang = opt('language') || process.env.EDIT_LANG || null;
  const voice = join(dir, 'work', 'voice.wav');
  const py = pythonBin();
  const args = [TRANSCRIBE_PY, dir, '--src', voice, ...(lang ? ['--language', lang] : [])];
  if (DRY) { console.log([py, ...args].map(shq).join(' ')); return; }
  if (!existsSync(voice)) die(`words: no ${voice}; run: node va.mjs new <dir> ...`);
  const r = spawnSync(py, args, { stdio: 'inherit' });
  const out = join(dir, 'work', 'tx', 'words.json');
  if (r.status !== 0 || !existsSync(out)) die(`words: transcribe.py failed (${r.error?.message ?? 'exit ' + r.status})`);
  console.log(`words: ${JSON.parse(readFileSync(out, 'utf8')).length} words → ${out}`);
  const langFile = join(dir, 'work', 'tx', 'lang.json');
  const found = existsSync(langFile) ? JSON.parse(readFileSync(langFile, 'utf8')) : { language: lang, source: lang ? 'forced' : 'unknown' };
  if (!found.language) {
    console.log('words: language not detected; read work/tx/transcript.txt and write every on-screen word in the language spoken there');
    return;
  }
  console.log(`words: language ${found.language} (${found.source}); write every caption, title, list card and the CTA in it, verbatim from the transcript`);
  if (existsSync(planFile(dir))) setPlanLang(dir, found.language);
}

/** plan.lang = lang, every other byte of plan.js unchanged (falls back to a full rewrite if the edit does not land). */
async function setPlanLang(dir, lang) {
  const before = await loadPlan(dir);
  if (before.lang === lang) return;
  const src = readFileSync(planFile(dir), 'utf8');
  const next = setTopField(src, 'lang', lang);
  const strip = ({ lang: _, ...rest }) => JSON.stringify(rest);
  if (next != null) writeFileSync(planFile(dir), next);
  const got = next != null ? await loadPlan(dir) : null;
  if (!got || got.lang !== lang || strip(got) !== strip(before)) {
    const entries = Object.entries(before).filter(([k]) => k !== 'lang');
    const at = entries.findIndex(([k]) => k === 'faceX') + 1 || entries.length;
    writePlan(dir, Object.fromEntries([...entries.slice(0, at), ['lang', lang], ...entries.slice(at)]));
    console.log('words: plan.js rewritten in full (could not set lang in place)');
  }
  console.log(`words: plan.lang = "${lang}"`);
}

/** The strict build every delivery starts with; exits 1 on errors (finish first records them in work/retention.json). */
async function deliveryBuild(dir, { onErrors } = {}) {
  const ev = await prepare(dir, { write: !DRY, strict: true });
  report(ev);
  if (ev.errors.length) { onErrors?.(ev); process.exit(1); }
  return ev;
}

function renderPicture(dir) {
  if (DRY) { console.log(inDir(dir, NPX, RENDER_ARGS)); return; }
  const picture = join(dir, 'work', 'picture.mp4');
  rmSync(picture, { force: true });
  const r = spawnSync(NPX, RENDER_ARGS, { cwd: dir, stdio: 'inherit', timeout: 3_600_000 });
  if (r.status !== 0 || !existsSync(picture)) die(`render: hyperframes render failed (${r.error?.message ?? 'exit ' + r.status})`);
  console.log(`render: ${picture}`);
}

async function cmdRender(dir) {
  await deliveryBuild(dir);
  renderPicture(dir);
}

/** Integrated loudness (LUFS) and true peak (dBTP) of a file's audio, via FFmpeg ebur128. */
function loudness(file) {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-i', file, '-vn', '-filter_complex', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' });
  const summary = r.stderr.slice(r.stderr.lastIndexOf('Summary:'));
  const num = (re) => Number(re.exec(summary)?.[1]);
  return { integrated: num(/I:\s+(-?[\d.]+) LUFS/), truePeak: num(/Peak:\s+(-?[\d.]+) dBFS/) };
}

function videoSize(file) {
  const s = JSON.parse(execFileSync(FFPROBE, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'json', file], { encoding: 'utf8' })).streams[0];
  return `${s.width}x${s.height}`;
}

async function cmdFinish(dir) {
  const retentionFile = join(dir, 'work', 'retention.json');
  const writeRetention = (ev, render) => writeFileSync(retentionFile, JSON.stringify({
    plan: { errors: ev.errors, warnings: ev.warnings, stats: ev.stats },
    render: render && { errors: render.errors, warnings: render.warnings },
  }, null, 2) + '\n');
  if (!DRY) rmSync(retentionFile, { force: true });   // never leave a previous run's verdict beside a failed one
  const ev = await deliveryBuild(dir, { onErrors: (e) => { if (!DRY) { mkdirSync(join(dir, 'work'), { recursive: true }); writeRetention(e, null); } } });
  renderPicture(dir);
  if (DRY) { console.log(inDir(dir, 'python3', MIX_ARGS)); return; }
  const final = join(dir, 'out', 'final.mp4');
  const wa = join(dir, 'out', 'final-wa.mp4');
  rmSync(final, { force: true });
  rmSync(wa, { force: true });
  const mix = spawnSync('python3', MIX_ARGS, { cwd: dir, stdio: 'inherit' });
  if (mix.status !== 0 || !existsSync(final) || !existsSync(wa)) die(`finish: mix_dual.py failed (${mix.error?.message ?? 'exit ' + mix.status})`);

  const want = SIZES[ev.plan.format].join('x');
  const got = videoSize(final);
  if (got !== want) die(`finish: ${final} is ${got}, expected ${want} for format "${ev.plan.format}"`);

  const { measureVideo } = await import('../lib/measure.mjs');
  const measure = await measureVideo(final);
  const render = checkRender(measure, ev.plan);
  writeRetention(ev, render);
  report(render);

  const st = ev.stats;
  const lu = loudness(final);
  const cutsMeasured = measure.duration > 0 ? (measure.cuts.length / measure.duration) * 10 : 0;
  const rows = [
    ['duration', `${ev.plan.dur} s plan, ${measure.duration.toFixed(2)} s rendered`],
    ['first cut', `${st.firstCut} s plan, ${measure.cuts[0] ?? '-'} s measured`],
    ['cuts/10s', `${st.cutsPer10s.toFixed(1)} plan, ${cutsMeasured.toFixed(1)} measured`],
    ['flips', String(st.flips)],
    ['face share', `${Math.round(st.faceShare * 100)} %`],
    ['loudness', `${lu.integrated} LUFS integrated, ${lu.truePeak} dBTP peak (target -14)`],
    ['outputs', `${final} (${videoSize(final)}), ${wa} (${videoSize(wa)})`],
    ['retention', `${retentionFile}: ${ev.errors.length + render.errors.length} errors, ${ev.warnings.length + render.warnings.length} warnings`],
  ];
  console.log('\nfinish summary');
  for (const [k, v] of rows) console.log(`  ${k.padEnd(11)} ${v}`);
  if (render.errors.length) process.exit(1);
}

// ------------------------------------------------------------------ selftest
/** Mean and standard deviation of a PNG's luma. */
function luma(png) {
  const buf = execFileSync(FFMPEG, ['-v', 'error', '-i', png, '-vf', 'format=gray', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'],
    { maxBuffer: 256 * 1024 * 1024 });
  let sum = 0;
  for (const v of buf) sum += v;
  const mean = sum / buf.length;
  let sq = 0;
  for (const v of buf) sq += (v - mean) ** 2;
  return { mean, std: Math.sqrt(sq / buf.length) };
}

function step(label, args) {
  const r = spawnSync('node', [join(HERE, 'va.mjs'), ...args], { encoding: 'utf8' });
  process.stdout.write(r.stdout);
  if (r.status !== 0) die(`selftest: ${label} failed\n${r.stderr}`);
}

// A finished Graphite export to compare the graphite register against, and a card time in it (the globe card).
const GRAPHITE_REF = process.env.VA_GRAPHITE_REF
  ?? join(SKILL, '..', '..', 'workspace', 'edits', 'Comparisons', 'Awareness-Duo', 'Graphite', 'out', 'final.mp4');
const GRAPHITE_REF_T = process.env.VA_GRAPHITE_REF_T ?? '10.9';

/** work/compare_graphite.png: the first graphite beat's snapshot beside a card frame of the Graphite reference, both 960 px tall. */
function compareGraphite(proj, plan, mids, files) {
  const i = plan.beats.findIndex((b) => b.register === 'graphite');
  if (i < 0) return;
  if (!existsSync(GRAPHITE_REF)) { console.log(`no Graphite reference at ${GRAPHITE_REF} (set VA_GRAPHITE_REF); skipped compare_graphite.png`); return; }
  const out = join(proj, 'work', 'compare_graphite.png');
  run(FFMPEG, ['-y', '-v', 'error', '-i', files[i], '-ss', GRAPHITE_REF_T, '-i', GRAPHITE_REF,
    '-filter_complex', '[0:v]scale=-2:960[a];[1:v]scale=-2:960[b];[a][b]hstack=inputs=2', '-frames:v', '1', out]);
  console.log(`compare_graphite.png: ${mids[i].label} beside ${GRAPHITE_REF} at ${GRAPHITE_REF_T} s → ${out}`);
}

/**
 * One time per register in the plan inside a caption chunk: the middle of the first chunk's overlap with the first beat
 * of that register that has one. `show`: whether that register's module shows the caption there (module.showsCaption,
 * read from the project's own register files): talking registers must show it with one look, stage registers must not.
 */
async function captionTimes(proj, plan) {
  const assets = join(proj, 'comp', 'assets');
  const { showsCaption } = await import(pathToFileURL(join(assets, 'time.js')).href);
  const out = [];
  for (const reg of unique(plan.beats.map((b) => b.register))) {
    const module = (await import(pathToFileURL(join(assets, 'registers', `${reg}.js`)).href)).default;
    for (const b of plan.beats.filter((x) => x.register === reg)) {
      const c = (plan.caps ?? []).find((k) => k.on < b.off && k.off > b.on);
      if (!c) continue;
      const a = Math.max(b.on, c.on), z = Math.min(b.off, c.off);
      const t = Math.round(((a + z) / 2) * 1000) / 1000;
      out.push({ t, label: `caption on ${reg}`, reg, show: showsCaption(module, b, t) });
      break;
    }
  }
  return out;
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.mp4': 'video/mp4',
  '.webm': 'video/webm', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };

/**
 * The caption element's computed look at each time, read from the real page in headless Chrome (HyperFrames' browser):
 * comp/ is served locally with a probe module that seeks window.__va.renderAt(t) and reads #caps .cap.
 */
async function probeCaptions(proj, times, [W, H]) {
  const { createServer } = await import('node:http');
  const comp = join(proj, 'comp');
  const chrome = execFileSync(NPX, ['hyperframes', 'browser', 'path'], { encoding: 'utf8' }).trim().split('\n').at(-1);
  const probe = join(comp, 'va-probe.html');
  writeFileSync(probe, readFileSync(join(comp, 'index.html'), 'utf8').replace('</body>', `<script type="module">
const until = async (f) => { for (let i = 0; i < 2000 && !f(); i++) await new Promise((r) => setTimeout(r, 10)); };
await until(() => window.__timelines && window.__timelines.main);
const out = ${JSON.stringify(times)}.map((t) => {
  window.__va.renderAt(t);
  const c = document.querySelector('#caps .cap');
  const s = c && getComputedStyle(c);
  if (!c || s.display === 'none') return null;
  const b = c.getBoundingClientRect();
  return { fontFamily: s.fontFamily, fontSize: s.fontSize, fontWeight: s.fontWeight, centreX: Math.round(b.left + b.width / 2),
    centreY: Math.round(b.top + b.height / 2), height: Math.round(b.height), background: s.backgroundColor, color: s.color };
});
const p = document.createElement('pre'); p.id = 'va-probe'; p.textContent = JSON.stringify(out); document.body.appendChild(p);
</script>\n</body>`));
  const server = createServer((req, res) => {
    const file = join(comp, decodeURIComponent(req.url.split('?')[0]).replace(/\.\.+/g, ''));
    if (!file.startsWith(comp) || !existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    // async: the server lives in this process
    const stdout = await new Promise((done) => {
      const p = spawn(chrome, ['--headless', '--no-sandbox', '--hide-scrollbars', '--mute-audio', `--window-size=${W},${H}`,
        '--virtual-time-budget=30000', '--dump-dom', `http://127.0.0.1:${server.address().port}/va-probe.html`]);
      let out = '';
      p.stdout.on('data', (d) => { out += d; });
      const kill = setTimeout(() => p.kill('SIGKILL'), 120_000);
      p.on('close', () => { clearTimeout(kill); done(out); });
    });
    const m = /<pre id="va-probe">([\s\S]*?)<\/pre>/.exec(stdout);
    if (!m) die('selftest: the caption probe page produced no result');
    return JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
  } finally {
    server.close();
    rmSync(probe, { force: true });
  }
}

async function cmdSelftest(dir) {
  const format = opt('format', 'v');
  const proj = dir ?? join(mkdtempSync(join(tmpdir(), 'va-selftest-')), 'video');
  mkdirSync(proj, { recursive: true });
  const take = join(proj, 'take.mp4');
  run(FFMPEG, ['-y', '-v', 'error',
    '-f', 'lavfi', '-i', 'testsrc=s=1920x1080:r=30:d=20',
    '-f', 'lavfi', '-i', 'sine=f=440:r=48000:d=20',
    '-t', '20', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '64k', take]);
  step('new', ['new', proj, '--mode', 'talk', '--format', format, '--take', take, '--force', '--example']);
  step('build', ['build', proj]);
  const plan = (await import(pathToFileURL(resolvedFile(proj)).href + '?t=' + Date.now())).PLAN;
  const mids = plan.beats.map((b) => ({ t: (b.on + b.off) / 2, label: `beat ${plan.beats.indexOf(b)} ${b.register}` }));
  if (plan.cta) mids.push({ t: (plan.cta.on + plan.cta.off) / 2, label: 'cta' });
  const caps = await captionTimes(proj, plan);
  const all = snap(proj, [...mids, ...caps].map((m) => m.t));
  const files = all.slice(0, mids.length);
  const bad = [];
  files.forEach((f, i) => {
    const { mean, std } = luma(f);
    console.log(`${stamp(mids[i].t).padStart(6)} s  ${mids[i].label.padEnd(18)} luma mean ${mean.toFixed(1)} std ${std.toFixed(1)}  ${f}`);
    if (std < 2) bad.push(`${mids[i].label} at ${stamp(mids[i].t)} s is uniform (luma std ${std.toFixed(2)})`);
  });
  compareGraphite(proj, plan, mids, files);
  // inside a chunk: talking registers show the caption at capY, without a box, with one font, size and colour;
  // stage registers (their headline carries the words) show none
  const tokens = readFileSync(join(proj, 'comp', 'assets', 'tokens.css'), 'utf8');
  const capY = Number(new RegExp(`--cap-y-${plan.format === 'h' ? 'h' : 'v'}:\\s*([\\d.]+)`).exec(tokens)?.[1]);
  const size = SIZES[plan.format];
  const looks = await probeCaptions(proj, caps.map((c) => c.t), size);
  const ref = looks.find((l, k) => l && caps[k].show);
  caps.forEach((c, k) => {
    const look = looks[k];
    const what = look ? `caption ${look.fontFamily} ${look.fontSize} at y ${look.centreY}, ${look.height} px tall` : c.show ? 'no caption' : 'no caption (stage register)';
    console.log(`${stamp(c.t).padStart(6)} s  ${c.label.padEnd(18)} ${what}  ${all[mids.length + k]}`);
    if (!c.show) {
      if (look) bad.push(`${c.label} at ${stamp(c.t)} s: a caption is shown on a stage register (its headline carries the words)`);
      return;
    }
    if (!look) { bad.push(`${c.label} at ${stamp(c.t)} s: the caption is not shown`); return; }
    if (Math.abs(look.centreY - capY * size[1]) > 2 || Math.abs(look.centreX - size[0] / 2) > 2) bad.push(`${c.label} at ${stamp(c.t)} s: caption centred at ${look.centreX},${look.centreY}, not ${size[0] / 2},${Math.round(capY * size[1])}`);
    if (look.background !== 'rgba(0, 0, 0, 0)') bad.push(`${c.label} at ${stamp(c.t)} s: caption has a background (${look.background})`);
    for (const key of ['fontFamily', 'fontSize', 'fontWeight', 'color', 'background']) {
      if (look[key] !== ref[key]) bad.push(`${c.label} at ${stamp(c.t)} s: caption ${key} ${look[key]} differs from ${caps[looks.indexOf(ref)].label} (${ref[key]})`);
    }
  });
  for (const b of bad) console.error(`error: ${b}`);
  if (bad.length) process.exit(1);
  console.log(`selftest ok: ${proj}`);
}

// ------------------------------------------------------------------ objects
/** `va objects [word...]`: objects ranked for the words (what each looks like), or the whole catalog without words. */
function cmdObjects(words) {
  const where = (id) => (REGISTER_OBJECTS.lightbox.includes(id) ? 'graphite, lightbox' : 'graphite');
  if (!words.length) {
    console.log('id        registers           aliases                        looks like');
    for (const o of OBJECT_CATALOG) console.log(`${o.id.padEnd(9)} ${where(o.id).padEnd(19)} ${o.aliases.join(', ').padEnd(30)} ${o.looks}`);
    console.log('\nmeanings: `va objects <word...>` ranks the objects for the words a line uses (English or Indonesian)');
    return;
  }
  const ranked = rankObjects(words);
  console.log(`objects for: ${words.join(' ')}`);
  const hits = ranked.filter((o) => o.score > 0);
  for (const o of hits.length ? hits : ranked.slice(0, 5)) {
    console.log(`${String(o.score).padStart(3)}  ${o.id.padEnd(9)} ${o.short.padEnd(28)} ${o.looks}${o.hits.length ? `  (matched: ${o.hits.join(', ')})` : ''}  [${where(o.id)}]`);
  }
  if (!hits.length) console.log('no object means these words; choose by what the speaker means, or stage the line on another register');
}

// ------------------------------------------------------------------ main
const dir = positional[0] ? resolve(positional[0]) : null;
const usage = 'usage: node va.mjs <new|reframe|build|check|matte|words|snap|render|finish> <video dir> [options] | node va.mjs selftest [project dir] | node va.mjs objects [word...]';
if (cmd === 'objects') cmdObjects(argv.slice(1));
else if (cmd === 'selftest') await cmdSelftest(dir);
else if (!cmd || !dir) die(usage);
else if (cmd === 'new') await cmdNew(dir);
else if (cmd === 'reframe') await cmdReframe(dir);
else if (cmd === 'build') await cmdBuild(dir, { write: true });
else if (cmd === 'check') await cmdBuild(dir, { write: false });
else if (cmd === 'matte') await cmdMatte(dir);
else if (cmd === 'snap') cmdSnap(dir);
else if (cmd === 'words') await cmdWords(dir);
else if (cmd === 'render') await cmdRender(dir);
else if (cmd === 'finish') await cmdFinish(dir);
else die(usage);
