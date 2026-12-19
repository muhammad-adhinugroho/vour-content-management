#!/usr/bin/env node
// Vour Adaptive CLI: one Node entry point.
//   node va.mjs new   <video dir> --mode talk|screen --format v|h --take <file> [--screen <file>] [--face-x 0.5] [--force]
//   node va.mjs build <video dir>      validate + normalise the plan, write index.html size, PLAN.md, work/cues.json, run checkPlan
//   node va.mjs check <video dir>      build without writing, plus checkRender on out/final.mp4 when it exists
//   node va.mjs matte <video dir>      speaker cut-out (Lightbox matte.py) for lightbox beats with subject 'cutout'; VA_DRY=1 prints only
//   node va.mjs snap  <video dir> <t1,t2,...>   HyperFrames stills at those seconds → work/snap/at-<t>s.png
//   node va.mjs selftest [project dir]          lavfi take → new → build → snap every beat midpoint; fails on a uniform still
// A video dir holds comp/ (the HyperFrames page; the plan is comp/assets/plan.js, the single source of truth), work/, out/.
// `new` and `matte` (beat.fg only) are the only commands that rewrite plan.js; `build` and `check` never touch it. The page itself imports
// comp/assets/plan.resolved.js, the normalised plan derived by `build` (and copied by `new` so a fresh project renders).
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { tmpdir, homedir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validatePlan, normalizeForFormat, planToMarkdown, cuesFromPlan, isMediaPath } from '../lib/plan.mjs';
import { checkPlan, checkRender } from '../lib/retention.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILL = dirname(HERE);
const FFMPEG = existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
const FFPROBE = existsSync('/opt/homebrew/bin/ffprobe') ? '/opt/homebrew/bin/ffprobe' : 'ffprobe';

// Task 9 maps real SFX file names per register; until then every register change cues 'tick'.
const SFX_DEFAULTS = { face: 'tick', screen: 'tick', graphite: 'tick', lightbox: 'tick', canvas: 'tick' };

const SIZES = { v: [1080, 1920], h: [1920, 1080] };
const NPX = 'npx';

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
  writeFileSync(planFile(dir), `// Vour Adaptive plan: data only, JSON-compatible. The single source of truth; only \`va.mjs new\` (and \`va.mjs matte\`, for beat.fg) rewrite it.\nexport const PLAN = ${JSON.stringify(plan, null, 2)};\n`);
}
const resolvedFile = (dir) => join(dir, 'comp', 'assets', 'plan.resolved.js');
function writeResolved(dir, plan, header) {
  writeFileSync(resolvedFile(dir), `// ${header}\nexport const PLAN = ${JSON.stringify(plan, null, 2)};\n`);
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
  // in screen mode the take itself is the camera file of desk + monitor + hands, so it is also the screen source
  const screenSrc = screen ? 'assets/media/screen.mp4' : mode === 'screen' ? 'assets/media/talk.mp4' : null;
  plan.media = { take: 'assets/media/talk.mp4', screen: screenSrc };
  writePlan(dir, plan);
  writeResolved(dir, plan, 'Copy of plan.js written by `va new` so the page renders before the first build; `va build` replaces it.');

  console.log(`new: ${dir} (${format}, ${mode}, ${dur} s)`);
  const end = plan.beats.at(-1).off;
  if (Math.abs(end - dur) > 0.01) console.log(`note: plan beats need rewriting for dur ${dur} (example beats end at ${end})`);
}

// ------------------------------------------------------------------ build / check
const unique = (xs) => [...new Set(xs)];
const fmtSec = (n) => String(Math.round(n * 1000) / 1000);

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
  // canvas images are build-time files: a missing one is a warning now (the page shows an empty frame there)
  for (const b of plan.beats) {
    if (b.register === 'canvas' && isMediaPath(b.asset) && !existsSync(join(dir, 'comp', b.asset))) warnings.push(`canvas asset ${b.asset} not found in comp/`);
  }
  warnings.push(...retention.warnings);
  return { raw, plan, swaps, errors: unique(errors), warnings: unique(warnings) };
}

const SCREEN_VIDEO = /\n?[ \t]*<video id="screen"[^>]*><\/video>/;
const FG_VIDEO = /\n?[ \t]*<video id="fg-\d+"[^>]*><\/video>/g;
const sec = (n) => String(Math.round(n * 10000) / 10000);
/** The cut-out clip of lightbox beat i (registers/lightbox.js creates the same element when a page lacks it). */
const fgClip = (b, i) => `<video id="fg-${i}" class="clip fg" src="${b.fg}" data-start="${sec(b.on)}" data-duration="${sec(b.off - b.on)}" data-track-index="${10 + i}" muted playsinline></video>`;

function patchIndex(html, plan) {
  const [w, h] = SIZES[plan.format];
  const dur = String(plan.dur);
  // a separate screen recording only exists in talk mode with media.screen; in screen mode #talk is the camera file
  html = html.replace(SCREEN_VIDEO, '');
  if (plan.mode === 'talk' && plan.media?.screen) {
    html = html.replace(/(<video id="talk"[^>]*><\/video>)/, `$1\n  <video id="screen" class="clip" src="${plan.media.screen}" data-start="0" data-duration="${dur}" data-track-index="2" muted playsinline></video>`);
  }
  // the speaker cut-outs written by `va matte`: one clip per lightbox beat, stacked over the 3D layer (z-order in index.html)
  html = html.replace(FG_VIDEO, '');
  const fgs = plan.beats.map((b, i) => (b.register === 'lightbox' && b.fg ? fgClip(b, i) : null)).filter(Boolean);
  if (fgs.length) html = html.replace(/(<div id="glwrap">[\s\S]*?<\/div>)/, `$1${fgs.map((v) => `\n  ${v}`).join('')}`);
  return html
    .replace(/(<div id="root"[^>]*?)data-duration="[^"]*"/, `$1data-duration="${dur}"`)
    .replace(/(<div id="root"[^>]*?)data-width="[^"]*"/, `$1data-width="${w}"`)
    .replace(/(<div id="root"[^>]*?)data-height="[^"]*"/, `$1data-height="${h}"`)
    .replace(/(<video id="talk"[^>]*?)data-duration="[^"]*"/, `$1data-duration="${dur}"`)
    .replace(/(<meta name="viewport" content=")[^"]*"/, `$1width=${w}, height=${h}"`);
}

async function cmdBuild(dir, { write }) {
  const { plan, swaps, errors, warnings } = await evaluate(dir);
  if (plan) for (const s of swaps) console.log(`swap beat ${s.index}: ${s.from} → ${s.to}${s.placeholder ? ' (placeholder proof asset)' : ''}`);
  if (plan && write) {
    const indexFile = join(dir, 'comp', 'index.html');
    writeFileSync(indexFile, patchIndex(readFileSync(indexFile, 'utf8'), plan));
    writeResolved(dir, plan, 'Normalised plan derived by `va build`, do not edit. Edit plan.js and run build again.');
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
  if (process.env.VA_DRY === '1') { console.log([py, ...args].map(shq).join(' ')); return; }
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

async function cmdSelftest(dir) {
  const format = opt('format', 'v');
  const proj = dir ?? join(mkdtempSync(join(tmpdir(), 'va-selftest-')), 'video');
  mkdirSync(proj, { recursive: true });
  const take = join(proj, 'take.mp4');
  run(FFMPEG, ['-y', '-v', 'error',
    '-f', 'lavfi', '-i', 'testsrc=s=1920x1080:r=30:d=20',
    '-f', 'lavfi', '-i', 'sine=f=440:r=48000:d=20',
    '-t', '20', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '64k', take]);
  step('new', ['new', proj, '--mode', 'talk', '--format', format, '--take', take, '--force']);
  step('build', ['build', proj]);
  const plan = (await import(pathToFileURL(resolvedFile(proj)).href + '?t=' + Date.now())).PLAN;
  const mids = plan.beats.map((b) => ({ t: (b.on + b.off) / 2, label: `beat ${plan.beats.indexOf(b)} ${b.register}` }));
  if (plan.cta) mids.push({ t: (plan.cta.on + plan.cta.off) / 2, label: 'cta' });
  const files = snap(proj, mids.map((m) => m.t));
  const bad = [];
  files.forEach((f, i) => {
    const { mean, std } = luma(f);
    console.log(`${stamp(mids[i].t).padStart(6)} s  ${mids[i].label.padEnd(18)} luma mean ${mean.toFixed(1)} std ${std.toFixed(1)}  ${f}`);
    if (std < 2) bad.push(`${mids[i].label} at ${stamp(mids[i].t)} s is uniform (luma std ${std.toFixed(2)})`);
  });
  compareGraphite(proj, plan, mids, files);
  for (const b of bad) console.error(`error: ${b}`);
  if (bad.length) process.exit(1);
  console.log(`selftest ok: ${proj}`);
}

// ------------------------------------------------------------------ main
const dir = positional[0] ? resolve(positional[0]) : null;
const usage = 'usage: node va.mjs <new|build|check|matte|snap> <video dir> [options] | node va.mjs selftest [project dir]';
if (cmd === 'selftest') await cmdSelftest(dir);
else if (!cmd || !dir) die(usage);
else if (cmd === 'new') await cmdNew(dir);
else if (cmd === 'build') await cmdBuild(dir, { write: true });
else if (cmd === 'check') await cmdBuild(dir, { write: false });
else if (cmd === 'matte') await cmdMatte(dir);
else if (cmd === 'snap') cmdSnap(dir);
else die(usage);
