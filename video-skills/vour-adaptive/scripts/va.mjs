#!/usr/bin/env node
// Vour Adaptive CLI: one Node entry point.
//   node va.mjs new   <video dir> --mode talk|screen --format v|h --take <file> [--screen <file>] [--face-x 0.5] [--force]
//   node va.mjs build <video dir>      validate + normalise the plan, write index.html size, PLAN.md, work/cues.json, run checkPlan
//   node va.mjs check <video dir>      build without writing, plus checkRender on out/final.mp4 when it exists
// A video dir holds comp/ (the HyperFrames page; the plan is comp/assets/plan.js, the single source of truth), work/, out/.
// `new` is the only command that rewrites plan.js; `build` and `check` never touch it.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validatePlan, normalizeForFormat, planToMarkdown, cuesFromPlan } from '../lib/plan.mjs';
import { checkPlan, checkRender } from '../lib/retention.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILL = dirname(HERE);
const FFMPEG = existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
const FFPROBE = existsSync('/opt/homebrew/bin/ffprobe') ? '/opt/homebrew/bin/ffprobe' : 'ffprobe';

// Task 9 maps real SFX file names per register; until then every register change cues 'tick'.
const SFX_DEFAULTS = { face: 'tick', screen: 'tick', graphite: 'tick', lightbox: 'tick', canvas: 'tick' };

const SIZES = { v: [1080, 1920], h: [1920, 1080] };

const argv = process.argv.slice(2);
const cmd = argv[0];
const BOOLEAN_FLAGS = new Set(['--force']);
// positionals are the args that are neither a flag nor a flag's value
const positional = argv.slice(1).filter((a, i, all) => !a.startsWith('--') && !(i > 0 && all[i - 1].startsWith('--') && !BOOLEAN_FLAGS.has(all[i - 1])));
function opt(name, fallback = null) {
  const i = argv.indexOf('--' + name);
  return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback;
}
const flag = (name) => argv.includes('--' + name);

function die(msg) { console.error(msg); process.exit(1); }
const run = (bin, args) => execFileSync(bin, args, { stdio: ['ignore', 'ignore', 'pipe'] });

function probeDuration(file) {
  const out = execFileSync(FFPROBE, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=duration',
    '-of', 'default=nw=1:nk=1', file], { encoding: 'utf8' }).trim();
  let d = Number(out);
  if (!Number.isFinite(d) || d <= 0) {
    d = Number(execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file], { encoding: 'utf8' }).trim());
  }
  return Math.round(d * 100) / 100;
}

// ------------------------------------------------------------------ plan file
const planFile = (dir) => join(dir, 'comp', 'assets', 'plan.js');
async function loadPlan(dir) {
  const f = planFile(dir);
  if (!existsSync(f)) die(`no plan at ${f}; run: node va.mjs new <dir> ...`);
  return structuredClone((await import(pathToFileURL(f).href + '?t=' + Date.now())).PLAN);
}
function writePlan(dir, plan) {
  writeFileSync(planFile(dir), `// Vour Adaptive plan: data only, JSON-compatible. The single source of truth; \`va.mjs new\` is the only command that rewrites it.\nexport const PLAN = ${JSON.stringify(plan, null, 2)};\n`);
}

// ------------------------------------------------------------------ new
async function cmdNew(dir) {
  const mode = opt('mode', 'talk');
  const format = opt('format', 'v');
  const take = opt('take');
  const screen = opt('screen');
  const faceX = Number(opt('face-x', '0.5'));
  if (!['talk', 'screen'].includes(mode)) die('--mode must be talk or screen');
  if (!SIZES[format]) die('--format must be v or h');
  if (!take || !existsSync(take)) die('--take <file> is required and must exist');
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

  const [w, h] = SIZES[format];
  const vf = format === 'v'
    ? `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}:'min(max(iw*${faceX}-${w / 2},0),iw-${w})':0`
    : `scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:black`;
  const aroll = join(work, 'aroll.mp4');
  run(FFMPEG, ['-y', '-v', 'error', '-i', take, '-vf', vf + ',setsar=1', '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast',
    '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', aroll]);
  run(FFMPEG, ['-y', '-v', 'error', '-i', aroll, '-an', '-c:v', 'copy', join(media, 'talk.mp4')]);
  run(FFMPEG, ['-y', '-v', 'error', '-i', take, '-vn', '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', join(work, 'voice.wav')]);
  run(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=0xcccccc:s=1080x1350', '-frames:v', '1', join(media, 'proof.png')]);
  if (screen) cpSync(screen, join(media, 'screen.mp4'));

  const plan = await loadPlan(dir);
  const dur = probeDuration(aroll);
  Object.assign(plan, { format, mode, faceX, dur });
  plan.media = { take: 'assets/media/talk.mp4', screen: screen ? 'assets/media/screen.mp4' : null };
  writePlan(dir, plan);

  console.log(`new: ${dir} (${format}, ${mode}, ${dur} s)`);
  const end = plan.beats.at(-1).off;
  if (Math.abs(end - dur) > 0.01) console.log(`note: plan beats need rewriting for dur ${dur} (example beats end at ${end})`);
}

// ------------------------------------------------------------------ build / check
const unique = (xs) => [...new Set(xs)];

/** Validate the raw plan first so swaps never hide phase errors, then normalise and run the retention check. */
async function evaluate(dir) {
  const raw = await loadPlan(dir);
  const validation = validatePlan(raw);
  // 16:9 layout errors on swappable registers are what normalizeForFormat fixes; everything else stands.
  const errors = validation.errors.filter((e) => !/has no 16:9 layout; run normalizeForFormat/.test(e));
  const warnings = [...validation.warnings];
  if (errors.length) return { raw, plan: null, swaps: [], errors, warnings };
  const { plan, swaps } = normalizeForFormat(raw);
  const after = validatePlan(plan);
  errors.push(...after.errors);
  warnings.push(...after.warnings);
  const retention = checkPlan(plan);
  errors.push(...retention.errors);
  warnings.push(...retention.warnings);
  return { raw, plan, swaps, errors: unique(errors), warnings: unique(warnings) };
}

function patchIndex(html, plan) {
  const [w, h] = SIZES[plan.format];
  const dur = String(plan.dur);
  return html
    .replace(/(<div id="root"[^>]*?)data-duration="[^"]*"/, `$1data-duration="${dur}"`)
    .replace(/(<div id="root"[^>]*?)data-width="[^"]*"/, `$1data-width="${w}"`)
    .replace(/(<div id="root"[^>]*?)data-height="[^"]*"/, `$1data-height="${h}"`)
    .replace(/(<video id="talk"[^>]*?)data-duration="[^"]*"/, `$1data-duration="${dur}"`)
    .replace(/(<meta name="viewport" content=")[^"]*"/, `$1width=${w}, height=${h}"`);
}

async function cmdBuild(dir, { write }) {
  const { plan, swaps, errors, warnings } = await evaluate(dir);
  if (plan) for (const s of swaps) console.log(`swap beat ${s.index}: ${s.from} → ${s.to}`);
  if (plan && write) {
    const indexFile = join(dir, 'comp', 'index.html');
    writeFileSync(indexFile, patchIndex(readFileSync(indexFile, 'utf8'), plan));
    writeFileSync(join(dir, 'PLAN.md'), planToMarkdown(plan));
    mkdirSync(join(dir, 'work'), { recursive: true });
    writeFileSync(join(dir, 'work', 'cues.json'), JSON.stringify(cuesFromPlan(plan, SFX_DEFAULTS), null, 2) + '\n');
  }
  const final = join(dir, 'out', 'final.mp4');
  if (!write && plan && existsSync(final)) {
    const { measureVideo } = await import('../lib/measure.mjs');
    const render = checkRender(await measureVideo(final), plan);
    errors.push(...render.errors);
    warnings.push(...render.warnings);
  }
  for (const e of errors) console.error(`error: ${e}`);
  for (const w of warnings) console.log(`warning: ${w}`);
  if (errors.length) process.exit(1);
  console.log(write ? `build ok: ${plan.format}, ${plan.dur} s, ${plan.beats.length} beats` : 'check ok');
}

// ------------------------------------------------------------------ main
const dir = positional[0] ? resolve(positional[0]) : null;
const usage = 'usage: node va.mjs <new|build|check> <video dir> [options]';
if (!cmd || !dir) die(usage);
if (cmd === 'new') await cmdNew(dir);
else if (cmd === 'build') await cmdBuild(dir, { write: true });
else if (cmd === 'check') await cmdBuild(dir, { write: false });
else die(usage);
