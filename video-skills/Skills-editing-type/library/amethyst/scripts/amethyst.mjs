#!/usr/bin/env node
// Amethyst CLI: one entry point that works the same on Windows, macOS and Linux (no shell scripts, no Mac-only tools).
//   node amethyst.mjs setup                        private Python + packages, cut-out model, speech model, renderer
//   node amethyst.mjs doctor | selftest [--vertical]   what's missing | a 6-second test short with a face, end to end (prints SELFTEST OK)
//   node amethyst.mjs new    <video dir>           copies the page, the art library and the starter plan
//   node amethyst.mjs listen <video dir> --from-file <audio or video> [--lang en]   every word of the whole take with its time (to pick what to keep)
//   node amethyst.mjs take   <video dir> --from-file <audio or video> [--from <s> --to <s> | --keep a-b,c-d] [--rate 1.035]   -> work/voice.wav + work/face.json
//   node amethyst.mjs voice  <video dir> [--voice am_michael] [--speed 0.93]     no recording: reads script.txt (local, free)
//   node amethyst.mjs words  <video dir> [--lang en] [--model small.en]          word times + the waveform sheet
//   node amethyst.mjs find   <video dir> <name> "<words>"      free CC0 / public-domain photos, numbered on a sheet
//   node amethyst.mjs get    <video dir> <name> <number> <out> download one (and its credit line)
//   node amethyst.mjs still  <video dir> --from-file <video> --at <s> --out <name>      a frame of the user, full resolution
//   node amethyst.mjs live   <video dir> <video> <name> --at a-b [--rate 1.035] [--crop x,y,w,h] [--no-matte]   the user moving (15 drawings a second)
//   node amethyst.mjs face   <video dir> <the take> [--only 0,3]    the user in real colour, in sync, for the plan's `face` scenes (after take + plan)
//   node amethyst.mjs cutout <video dir> <src file> <out.png> [cutout.py options]       black-and-white cut-out into comp/assets/img
//   node amethyst.mjs snap   <video dir> <t1,t2,...>           full-size frames + a contact sheet
//   node amethyst.mjs cuts   <video dir>                       every frame around every cut of work/picture.mp4, on one sheet
//   node amethyst.mjs render <video dir>                       work/picture.mp4
//   node amethyst.mjs mix    <video dir> [--music <file>] [--music-from 0] [--bed-db -17] [--no-bed | --code-bed]
//   node amethyst.mjs finish <video dir> [--name Amethyst]      out/<name>_9x16.mp4, -14 LUFS
// A video dir holds comp/ (the page; the plan is comp/assets/plan.js), src/ (photos + CREDITS.txt), work/, out/.
// Tools live in ~/.amethyst (AMETHYST_HOME): venv/, models/, kokoro/. Override: AMETHYST_PY, AMETHYST_FFMPEG_DIR.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, cpSync, readFileSync, writeFileSync, rmSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, dirname, basename, delimiter } from 'node:path';
import { homedir, platform, totalmem } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILL = dirname(HERE);
const WIN = platform() === 'win32';
const MAC = platform() === 'darwin';
const HOME = homedir();
// tools home: ~/.amethyst; on a computer that already has Eclipse set up, its tools are shared (same Python, same models)
const DATA = process.env.AMETHYST_HOME || (!existsSync(join(HOME, '.amethyst', 'venv')) && existsSync(join(HOME, '.eclipse', 'venv')) ? join(HOME, '.eclipse') : join(HOME, '.amethyst'));
const VENV = join(DATA, 'venv');
const HF_VERSION = '0.9.91';
const PY_PACKAGES = ['numpy', 'opencv-python-headless', 'pillow', 'onnxruntime', 'soundfile', 'faster-whisper', 'kokoro-onnx'];
const exe = (n) => n + (WIN ? '.exe' : '');

// ------------------------------------------------------------------ finding tools
function which(name) {
  for (const d of (process.env.PATH || '').split(delimiter)) {
    if (!d) continue;
    for (const n of WIN ? [name + '.exe', name + '.cmd', name] : [name]) {
      const p = join(d.replace(/^"|"$/g, ''), n);
      try { if (statSync(p).isFile()) return p; } catch { /* not here */ }
    }
  }
  return null;
}
function subdirs(dir) { try { return readdirSync(dir).map((n) => join(dir, n)).filter((p) => statSync(p).isDirectory()); } catch { return []; } }
function ffDirs() {
  const d = [];
  if (process.env.AMETHYST_FFMPEG_DIR) d.push(process.env.AMETHYST_FFMPEG_DIR);
  d.push(join(DATA, 'bin'), join(HOME, '.graphite', 'bin'), join(HOME, '.edit-xray', 'bin'));
  if (WIN) {
    const la = process.env.LOCALAPPDATA || join(HOME, 'AppData', 'Local');
    d.push(join(la, 'Microsoft', 'WinGet', 'Links'));
    // winget's Gyan.FFmpeg unpacks to Packages\Gyan.FFmpeg_...\ffmpeg-<ver>-full_build\bin (PATH only updates in a NEW terminal)
    for (const pkg of subdirs(join(la, 'Microsoft', 'WinGet', 'Packages')).filter((p) => /ffmpeg/i.test(basename(p))))
      for (const b of subdirs(pkg)) d.push(join(b, 'bin'));
    d.push('C:\\ffmpeg\\bin', join(process.env.ProgramFiles || 'C:\\Program Files', 'ffmpeg', 'bin'),
      join(process.env.ProgramData || 'C:\\ProgramData', 'chocolatey', 'bin'), join(HOME, 'scoop', 'shims'));
  } else {
    d.push('/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/snap/bin');
  }
  return d;
}
function ffbin(name, quiet = false) {
  const onPath = which(name);
  if (onPath) return onPath;
  for (const d of ffDirs()) { const p = join(d, exe(name)); if (existsSync(p)) return p; }
  if (quiet) return null;
  console.error(`${name} not found. Install it: ${installHint('ffmpeg')}  (then open a NEW terminal, or set AMETHYST_FFMPEG_DIR)`);
  process.exit(1);
}
function installHint(what) {
  const h = {
    ffmpeg: WIN ? 'winget install Gyan.FFmpeg' : MAC ? 'brew install ffmpeg' : 'sudo apt install ffmpeg',
    python: WIN ? 'winget install Python.Python.3.12' : MAC ? 'brew install python@3.12  (or the installer from python.org)' : 'sudo apt install python3 python3-venv',
    node: WIN ? 'winget install OpenJS.NodeJS.LTS' : MAC ? 'brew install node' : 'sudo apt install nodejs npm',
  };
  return h[what];
}
const venvPython = () => join(VENV, WIN ? 'Scripts' : 'bin', exe('python'));
function python(quiet = false) {
  if (process.env.AMETHYST_PY && existsSync(process.env.AMETHYST_PY)) return process.env.AMETHYST_PY;
  if (existsSync(venvPython())) return venvPython();
  if (quiet) return null;
  console.error('No Amethyst Python yet: run  node amethyst.mjs setup'); process.exit(1);
}
// a Python 3.10-3.13 to make the venv from (faster-whisper's wheels stop at 3.13); the Windows Store "python" stub is skipped
function basePython() {
  const cands = WIN
    ? [['py', '-3.12'], ['py', '-3.11'], ['py', '-3.13'], ['py', '-3.10'], ['py', '-3'], ['python'], ['python3']]
    : [['python3.12'], ['python3.11'], ['python3.13'], ['python3.10'], ['python3'], ['/usr/bin/python3'], ['python']];
  // just installed, PATH not refreshed yet (Windows: winget / python.org; Mac: Homebrew)
  if (WIN) { const la = process.env.LOCALAPPDATA || join(HOME, 'AppData', 'Local'); for (const v of ['312', '311', '313', '310']) for (const b of [join(la, 'Programs', 'Python'), process.env.ProgramFiles || 'C:\\Program Files']) cands.push([join(b, `Python${v}`, 'python.exe')]); }
  else for (const b of ['/opt/homebrew/bin', '/usr/local/bin']) for (const v of ['3.12', '3.11', '3.13', '3.10']) cands.push([`${b}/python${v}`]);
  for (const c of cands) {
    const r = spawnSync(c[0], [...c.slice(1), '-c', 'import sys, venv; print(sys.version_info[0], sys.version_info[1])'], { encoding: 'utf8' });
    if (r.error || r.status !== 0) continue;
    const [maj, min] = (r.stdout || '').trim().split(' ').map(Number);
    if (maj === 3 && min >= 10 && min <= 13) return c;
  }
  return null;
}
// npx without a shell: run npm's own npx-cli.js with this node (a .cmd through cmd.exe breaks on paths with spaces)
function npxArgv() {
  const d = dirname(process.execPath);
  const cands = [join(d, 'node_modules', 'npm', 'bin', 'npx-cli.js'), join(d, '..', 'lib', 'node_modules', 'npm', 'bin', 'npx-cli.js'),
    join(d, '..', 'node_modules', 'npm', 'bin', 'npx-cli.js')];
  for (const c of cands) if (existsSync(c)) return [process.execPath, c];
  return null;
}

// ------------------------------------------------------------------ running things
function toolEnv() {
  const dirs = [];
  for (const n of ['ffmpeg', 'ffprobe']) { const p = ffbin(n, true); if (p && !dirs.includes(dirname(p))) dirs.push(dirname(p)); }
  // Windows spells it "Path": keep ONE key with the original spelling, or the child may get the old value
  const env = { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', AMETHYST_CUT: CUT, AMETHYST_HOME: DATA };
  const keys = Object.keys(env).filter((k) => k.toUpperCase() === 'PATH');
  const key = keys[0] || 'PATH';
  const old = keys.length ? env[key] : '';
  for (const k of keys) delete env[k];
  env[key] = [...dirs, old].filter(Boolean).join(delimiter);
  return env;
}
function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: opts.capture ? ['ignore', 'pipe', 'pipe'] : 'inherit', shell: false, encoding: 'utf8', ...opts });
  if (r.error) { console.error(`could not start ${cmd}: ${r.error.message}`); process.exit(1); }
  if (r.status !== 0 && !opts.allowFail) {
    console.error(`${basename(cmd)} failed (exit ${r.status})`); if (opts.capture) console.error(r.stderr || r.stdout);
    process.exit(r.status || 1);
  }
  return r;
}
function ff(args) { run(ffbin('ffmpeg'), ['-v', 'error', '-y', ...args]); }
function py(script, args, opts = {}) { return run(python(), ['-X', 'utf8', '-I', script, ...args], { env: toolEnv(), ...opts }); }
function hf(dir, args, opts = {}) {
  const n = npxArgv();
  if (n) return run(n[0], [n[1], '--yes', `hyperframes@${HF_VERSION}`, ...args], { cwd: dir, env: toolEnv(), ...opts });
  // last resort: the npx on PATH through the shell, every argument quoted for it
  const q = (s) => (WIN ? `"${String(s).replace(/"/g, '""')}"` : `'${String(s).replace(/'/g, "'\\''")}'`);
  const line = [WIN ? 'npx.cmd' : 'npx', '--yes', `hyperframes@${HF_VERSION}`, ...args].map(q).join(' ');
  return run(line, [], { cwd: dir, env: toolEnv(), shell: true, ...opts });
}
const SEQ_EXT = 'webp';   // turntable frames
function opt(name, def) { const i = process.argv.indexOf(`--${name}`); return i > 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : def; }

const compDir = (D) => join(D, 'comp');
function duration(file) { const r = run(ffbin('ffprobe'), ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { capture: true }); return parseFloat(r.stdout); }
async function loadPlan(D) { const m = await import(pathToFileURL(join(D, 'comp', 'assets', 'plan.js')).href + '?t=' + Date.now()); return m.PLAN; }
function needDir(D, what) { if (!D) { console.error(`${what} needs a video folder: node amethyst.mjs ${what} <video dir> ...`); process.exit(1); } }
// the photo cut-out model: BiRefNet lite needs about 9 GB of memory at its peak; computers under 14 GB get IS-Net (about 1 GB). AMETHYST_CUT=birefnet|isnet to choose
// inside Final Phase several videos can run at once (FP_NODE is set there), so the big one needs a 24 GB computer
const CUT = process.env.AMETHYST_CUT || (totalmem() < (process.env.FP_NODE ? 24e9 : 14e9) ? 'isnet' : 'birefnet');
const MODELS = CUT === 'isnet' ? { 'isnet.onnx': ['https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx', 178648008] }
  : { 'birefnet-lite.onnx': ['https://github.com/danielgatis/rembg/releases/download/v0.0.0/BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx', 224005088] };

// ------------------------------------------------------------------ setup / doctor
function check() {
  const rows = []; const nodeMajor = parseInt(process.versions.node.split('.')[0], 10);
  rows.push(['node 22+', nodeMajor >= 22, `node ${process.version}`, installHint('node')]);
  for (const n of ['ffmpeg', 'ffprobe']) { const p = ffbin(n, true); rows.push([n, !!p, p || '', installHint('ffmpeg')]); }
  const p = python(true); let ok = false, msg = 'not made yet (setup makes it)';
  if (p) { const r = spawnSync(p, ['-X', 'utf8', '-c', 'import numpy, cv2, PIL, onnxruntime, soundfile, faster_whisper, kokoro_onnx; print("ok")'], { encoding: 'utf8' }); ok = (r.stdout || '').trim().endsWith('ok'); msg = ok ? p : `${p}: packages missing (run setup)`; }
  rows.push(['python + packages', ok, msg, 'node amethyst.mjs setup']);
  for (const [n, [, size]] of Object.entries(MODELS)) { const f = join(DATA, 'models', n); const good = existsSync(f) && statSync(f).size === size; rows.push([`cut-out model ${n}`, good, good ? f : '', 'node amethyst.mjs setup']); }
  rows.push(['npx (HyperFrames)', !!(npxArgv() || which('npx')), npxArgv() ? npxArgv()[1] : which('npx') || '', installHint('node')]);
  return rows;
}
function printRows(rows) { for (const [n, ok, info, fix] of rows) console.log(`  ${ok ? 'OK     ' : 'MISSING'} ${n}${info ? '  ' + info : ''}${ok ? '' : `\n          fix: ${fix}`}`); return rows.every((r) => r[1]); }
function setup() {
  console.log(`Amethyst setup (${platform()}, tools in ${DATA})`); mkdirSync(join(DATA, 'models'), { recursive: true });
  let rows = check();
  if (!rows.find((r) => r[0] === 'python + packages')[1]) {
    if (!existsSync(venvPython())) {
      const base = basePython();
      if (!base) { printRows(rows); console.log(`  MISSING python 3.10-3.13\n          fix: ${installHint('python')}`); process.exit(1); }
      console.log(`  making a private Python in ${VENV} (from ${base.join(' ')})`); run(base[0], [...base.slice(1), '-m', 'venv', VENV]);
    }
    console.log(`  installing ${PY_PACKAGES.join(', ')} (a few minutes the first time)`);
    run(venvPython(), ['-m', 'pip', 'install', '--disable-pip-version-check', '-q', '--upgrade', 'pip']);
    run(venvPython(), ['-m', 'pip', 'install', '--disable-pip-version-check', '-q', ...PY_PACKAGES]);
  }
  for (const [n, [url, size]] of Object.entries(MODELS)) {
    const f = join(DATA, 'models', n); if (existsSync(f) && statSync(f).size === size) continue;
    console.log(`  downloading ${n} (${Math.round(size / 1e6)} MB, once)`);
    run(python(), ['-X', 'utf8', join(HERE, 'get.py'), url, f, String(size)], { env: toolEnv() });
  }
  console.log('  speech model (faster-whisper small.en, ~480 MB once)');
  run(python(), ['-X', 'utf8', '-c', "from faster_whisper import WhisperModel; m = WhisperModel('small.en', device='cpu', compute_type='int8'); list(m.transcribe(__import__('numpy').zeros(16000, 'float32'))[0]); print('  model ready')"], { env: toolEnv() });
  console.log(`  renderer (HyperFrames ${HF_VERSION} + its Chrome)`); const tmp = join(DATA, 'hf'); mkdirSync(tmp, { recursive: true }); hf(tmp, ['browser', 'ensure']);
  console.log('  person cut-out model for the face mode (~168 MB once)');
  const png = join(tmp, 'p.png'); run(python(), ['-X', 'utf8', '-c', 'import sys,numpy as np,cv2; cv2.imencode(".png",np.full((320,320,3),128,np.uint8))[1].tofile(sys.argv[1])', png], { env: toolEnv() });
  const q = join(tmp, 'q.png'); rmSync(q, { force: true }); let rb = null;
  for (let k = 0; k < 4 && !existsSync(q); k++) { if (k) console.log('    the download dropped, trying again'); rb = hf(tmp, ['remove-background', png, '-o', q], { capture: true, allowFail: true }); }
  if (!existsSync(q)) { console.error(((rb.stdout || '') + (rb.stderr || '')).slice(-600)); console.log('  MISSING person cut-out model\n          fix: run setup again'); process.exit(1); }
  const ok = printRows(check()); console.log(ok ? 'All set' : 'Fix the MISSING lines, then run setup again.'); process.exit(ok ? 0 : 1);
}

// ------------------------------------------------------------------ the steps
function newVideo(D) {
  for (const d of ['work', 'out', 'src']) mkdirSync(join(D, d), { recursive: true });
  if (existsSync(join(D, 'comp'))) { console.error('comp/ already there, not overwriting'); process.exit(1); }
  cpSync(join(SKILL, 'template', 'comp'), join(D, 'comp'), { recursive: true });
  cpSync(join(SKILL, 'art'), join(D, 'comp', 'assets', 'img'), { recursive: true, filter: (s) => !s.endsWith('.txt') && !basename(s).startsWith('_') });
  cpSync(join(SKILL, 'art', 'CREDITS.txt'), join(D, 'src', 'CREDITS.txt'));
  console.log(`${join(D, 'comp')} ready. Write comp/assets/plan.js (starter there; full worked example: ${join(SKILL, 'examples', 'two-edits', 'plan.js')}).`);
}
function readFace(D) { const f = join(D, 'work', 'face.json'); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}; }
function writeFace(D, j) { const f = join(D, 'work', 'face.json'), n = JSON.stringify(j); if (!existsSync(f) || readFileSync(f, 'utf8') !== n) writeFileSync(f, n, 'utf8'); }   // only when it changed: the cut-outs are reused
function listen(D) {
  const src = opt('from-file'); if (!src) { console.error('listen needs --from-file <audio or video>'); process.exit(1); }
  mkdirSync(join(D, 'work'), { recursive: true }); ff(['-i', src, '-vn', '-ar', '16000', '-ac', '1', join(D, 'work', 'take16k.wav')]);
  py(join(HERE, 'words.py'), [D, '--wav', 'work/take16k.wav', '--name', 'take', '--lang', opt('lang', 'en'), ...(opt('model') ? ['--model', opt('model')] : [])]);
}
function take(D) {
  const src = opt('from-file'); if (!src) { console.error('take needs --from-file <audio or video>'); process.exit(1); }
  mkdirSync(join(D, 'work'), { recursive: true });
  const R = opt('keep') ? opt('keep').split(',').map((s) => s.split('-').map(Number)) : [[parseFloat(opt('from', '0')), parseFloat(opt('to', String(duration(src))))]];
  const rate = parseFloat(opt('rate', '1')); if (!(rate >= 0.9 && rate <= 1.1)) { console.error('--rate stays between 0.9 and 1.1 (over 1.05 it starts to sound sped up)'); process.exit(1); }
  const f = R.map(([a, b], i) => `[0:a]atrim=start=${a}:end=${b},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=mono,afade=t=in:d=0.01,afade=t=out:st=${Math.max(0, b - a - 0.012).toFixed(3)}:d=0.012[a${i}]`).join(';') + ';' + R.map((_, i) => `[a${i}]`).join('') + `concat=n=${R.length}:v=0:a=1${rate !== 1 ? `,atempo=${rate}` : ''}[o]`;
  ff(['-i', src, '-filter_complex', f, '-map', '[o]', '-ar', '48000', '-ac', '1', join(D, 'work', 'voice.wav')]);
  const j = readFace(D); delete j.ranges; delete j.hold; writeFace(D, { ...j, rate, keep: R });
  console.log(`work/voice.wav ${duration(join(D, 'work', 'voice.wav')).toFixed(2)} s (kept ${R.length} piece${R.length > 1 ? 's' : ''}, also in work/face.json for the picture). Next: words.`);
}
function words(D) {
  ff(['-i', join(D, 'work', 'voice.wav'), '-ar', '16000', '-ac', '1', join(D, 'work', 'voice16k.wav')]);
  py(join(HERE, 'words.py'), [D, '--lang', opt('lang', 'en'), ...(opt('model') ? ['--model', opt('model')] : [])]);
}
function still(D) {
  const out = join(D, 'src', `${opt('out', 'me')}.png`); mkdirSync(join(D, 'src'), { recursive: true });
  ff(['-ss', opt('at', '0'), '-i', opt('from-file'), '-frames:v', '1', out]); console.log(out);
}
function live(D) {
  const i = process.argv.indexOf('live'); const [src, name, ...more] = process.argv.slice(i + 2);
  run(python(), ['-X', 'utf8', '-I', join(HERE, 'live.py'), D, resolve(src), name, ...more], { env: { ...toolEnv(), AMETHYST_FFMPEG: ffbin('ffmpeg') } });
}
async function face(D, i = process.argv.indexOf('face')) {
  const [src, ...more] = process.argv.slice(i + 2); const n = npxArgv();
  if (!src || src.startsWith('--') || !existsSync(src)) { console.error('face needs the take: node amethyst.mjs face <video dir> <video>'); process.exit(1); }
  const plan = await loadPlan(D), j = readFace(D); if (!j.keep) j.keep = [[0, duration(src)]];
  // the ranges come from the plan: one per face scene (a little early), neighbours joined; a hand-written list stays with "manual": true
  if (!j.manual) {
    const R = []; for (const s of plan.scenes.filter((q) => q.face)) { const kind = s.face.base ? (s.face.cut === false ? 'base' : 'both') : 'cut', t0 = Math.max(0, s.t0 - 0.07), t1 = Math.min(plan.dur, s.t1 + 0.03), L = R[R.length - 1]; if (L && t0 - L[1] < 0.35 && (L[2] === kind || t1 - L[0] < 4)) { L[1] = t1; if (L[2] !== kind) L[2] = 'both'; } else R.push([+t0.toFixed(3), t1, kind]); }
    for (let k = 1; k < R.length; k++) if (R[k][0] < R[k - 1][1]) R[k - 1][1] = +(R[k][0] + 0.07).toFixed(3);
    if (!R.length) { console.error('no scene in the plan has  face: { base: 1 }  or  face: { base: 0 }'); process.exit(1); }
    j.ranges = R.map(([a, b, k]) => [+a.toFixed(3), +b.toFixed(3), k]); j.vo = plan.vo || 0;
  }
  // Amethyst frames the speaker smaller than Eclipse: the head (top of hair to chin) is plan.faceFrame.head of the height, its top at .top
  const fr = plan.faceFrame || { head: 0.2, top: 0.4 }; if (!j.manualFrame) { j.head = fr.head; j.top = fr.top; }
  mkdirSync(join(D, 'work'), { recursive: true }); writeFace(D, j); console.log(`face on screen: ${j.ranges.reduce((a, r) => a + r[1] - r[0], 0).toFixed(1)} s in ${j.ranges.length} ranges (about ${Math.ceil(j.ranges.reduce((a, r) => a + r[1] - r[0], 0) * 30 * 0.7 / 60)} min on a fast computer, up to 5x that on an old one)`);
  py(join(HERE, 'facecam.py'), [D, resolve(src), ...more], { env: { ...toolEnv(), AMETHYST_FFMPEG: ffbin('ffmpeg'), AMETHYST_HF: `hyperframes@${HF_VERSION}`, ...(n ? { AMETHYST_NODE: n[0], AMETHYST_NPX: n[1] } : {}) } });
  const M = JSON.parse(readFileSync(join(compDir(D), 'assets', 'face', 'face.json'), 'utf8')), idx = join(compDir(D), 'index.html');
  const v = (k, m, q, tr) => `<video id="${q}${k}" class="clip" src="${m[q === 'fb' ? 'base' : 'cut']}" data-start="${m.s}" data-duration="${m.d}" data-track-index="${tr}" muted playsinline></video>`;
  const B = M.map((m, k) => (m.base ? v(k, m, 'fb', 2 + (k % 2)) : '')).join(''), C = M.map((m, k) => (m.cut ? v(k, m, 'fc', 6 + (k % 2)) : '')).join('');
  let h = readFileSync(idx, 'utf8').replace(/ *<div id="(faceBase|back|faceCut)">[^\n]*<\/div>\n/g, '');
  writeFileSync(idx, h.replace('  <div id="stage"></div>', `  <div id="faceBase">${B}</div>\n  <div id="back"></div>\n  <div id="faceCut">${C}</div>\n  <div id="stage"></div>`), 'utf8');
  rmSync(join(D, 'work', 'facetmp'), { recursive: true, force: true }); console.log('face footage in the page:', M.length, 'ranges');
}
function cutout(D) {
  const i = process.argv.indexOf('cutout'); const [src, out, ...more] = process.argv.slice(i + 2);
  const s = existsSync(src) ? resolve(src) : join(D, 'src', src); const o = join(D, 'comp', 'assets', 'img', basename(out));
  py(join(HERE, 'cutout.py'), [s, o, ...more]);
}
async function build(D) {
  const plan = await loadPlan(D); const idx = join(compDir(D), 'index.html');
  writeFileSync(idx, readFileSync(idx, 'utf8').replace(/(data-composition-id="main"[^>]*data-duration=")[\d.]+/, `$1${plan.dur}`), 'utf8');
  mkdirSync(join(D, 'work'), { recursive: true }); writeFileSync(join(D, 'work', 'plan.json'), JSON.stringify(plan), 'utf8');
  const need = (L) => [...[].concat(L.src || []), ...(L.frames || []), ...(L.seq ? [join(L.seq, `0000.${L.ext || SEQ_EXT}`), join(L.seq, String((L.n || 48) - 1).padStart(4, '0') + `.${L.ext || SEQ_EXT}`)] : [])];   // stills, people lists, phone frames, turntables
  for (const s of plan.scenes) for (const L of s.layers || []) for (const f of need(L)) if (!existsSync(join(compDir(D), 'assets', 'img', f))) { console.error(`scene ${s.id}: missing picture comp/assets/img/${f}`); process.exit(1); }
  return plan;
}
const SHEET = ['import sys, glob, os', 'from PIL import Image', 'd, out, w, cols = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])',
  "f = sorted(glob.glob(os.path.join(d, 'frame-*.png'))); ims = []", 'for p in f:', "    i = Image.open(p).convert('RGB'); ims.append(i.resize((w, round(i.height * w / i.width)), Image.LANCZOS))",
  'h = ims[0].height; o = Image.new("RGB", (cols * (w + 6), ((len(ims) + cols - 1) // cols) * (h + 6)), (0, 200, 0))',
  'for k, i in enumerate(ims): o.paste(i, ((k % cols) * (w + 6), (k // cols) * (h + 6)))', 'o.save(out)'].join('\n');
async function snap(D, times) {
  await build(D); const dir = join(D, 'work', 'snap'); rmSync(dir, { recursive: true, force: true });
  hf(compDir(D), ['snapshot', '--at', times, '--no-end', '-o', dir]);
  run(python(), ['-X', 'utf8', '-c', SHEET, dir, join(D, 'work', 'snap.png'), '360', '6'], { env: toolEnv() }); console.log(join(D, 'work', 'snap.png'));
}
// render workers: --workers N, else FP_RENDER_WORKERS, else 2 (each worker is a Chrome; 2 keeps a 16 GB computer usable while it renders)
const workers = () => String(Math.max(1, Math.min(6, +opt('workers') || +process.env.FP_RENDER_WORKERS || 2)));
async function render(D, q = 'delivery') { await build(D); hf(compDir(D), ['render', '-o', join(D, 'work', 'picture.mp4'), '-q', q, '--workers', workers()]); }
async function cuts(D) {
  const plan = await loadPlan(D); const c = plan.scenes.slice(1).map((s) => Math.round(s.t0 * 30)).slice(+opt('from', 0), +opt('to', 12));
  const sel = c.map((n) => `between(n,${n - 6},${n + 9})`).join('+');
  ff(['-i', join(D, 'work', 'picture.mp4'), '-vf', `select='${sel}',scale=150:-1,tile=16x${c.length}:padding=3:color=0x00cc00`, '-fps_mode', 'vfr', '-frames:v', '1', join(D, 'work', 'cuts.png')]);
  console.log(join(D, 'work', 'cuts.png'));
}
async function mix(D) {
  // the bed: --music <file>, else one made in code (--no-bed: none)
  await build(D); const a = [];
  const music = opt('music') || null; if (music) console.log('bed:', music);
  if (music) { ff(['-i', music, '-vn', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', join(D, 'work', 'music.wav')]); a.push('--music', join(D, 'work', 'music.wav'), '--music-from', opt('music-from', '0')); }
  if (opt('bed-db')) a.push(`--bed-db=${opt('bed-db')}`); if (process.argv.includes('--no-bed')) a.push('--no-bed');
  ff(['-i', join(D, 'work', 'voice.wav'), '-af', 'highpass=f=70,equalizer=f=160:t=q:w=1:g=1.5,equalizer=f=3200:t=q:w=1.1:g=2,acompressor=threshold=-20dB:ratio=3:attack=6:release=90:makeup=2', '-ar', '48000', '-ac', '1', join(D, 'work', 'voice_fx.wav')]);
  py(join(HERE, 'mix.py'), [D, ...a]);
}
function finish(D) {
  const raw = join(D, 'work', 'mix_raw.wav'), m = join(D, 'work', 'mix.wav');
  const meas = run(ffbin('ffmpeg'), ['-hide_banner', '-i', raw, '-af', 'ebur128', '-f', 'null', '-'], { capture: true });
  const I = parseFloat([...meas.stderr.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop()[1]);
  ff(['-i', raw, '-af', `volume=${(-14 - I + 0.2).toFixed(2)}dB,alimiter=limit=0.80:attack=2:release=60:level=disabled,aresample=48000`, '-c:a', 'pcm_s24le', m]);
  mkdirSync(join(D, 'out'), { recursive: true }); const o = join(D, 'out', `${opt('name', 'Amethyst')}_9x16.mp4`);
  ff(['-i', join(D, 'work', 'picture.mp4'), '-i', m, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', '-shortest', o]);
  const chk = run(ffbin('ffmpeg'), ['-hide_banner', '-i', m, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { capture: true });
  console.log(o, (chk.stderr.match(/I:\s+-?[\d.]+ LUFS/g) || []).pop(), (chk.stderr.match(/Peak:\s+-?[\d.]+ dBFS/g) || []).pop()); return o;
}
const BUST_TAKE = ['import sys, subprocess, numpy as np, cv2', 'ff, art, out, snd, w, h, fps = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], int(sys.argv[5]), int(sys.argv[6]), int(sys.argv[7])',
  "b = cv2.imdecode(np.fromfile(art, np.uint8), cv2.IMREAD_UNCHANGED); k = (0.8 if w > h else 0.55) * h / b.shape[0]; b = cv2.resize(b, None, fx=k, fy=k, interpolation=cv2.INTER_AREA).astype(np.float32); H, W = b.shape[:2]; a = b[..., 3:] / 255",
  "p = subprocess.Popen([ff, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{w}x{h}', '-r', str(fps), '-i', '-', '-i', snd, '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:v', 'libx264', '-crf', '10', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', out], stdin=subprocess.PIPE)",
  'for i in range(int(7 * fps)):', '    f = np.full((h, w, 3), (120, 150, 190), np.uint8); x = (w - W) // 2 + int(w * .01 * np.sin(i / fps * 2)); y = h - H; f[y:, x:x + W] = (b[..., :3] * a * np.array([.86, .95, 1.0]) + f[y:, x:x + W] * (1 - a)).astype(np.uint8); p.stdin.write(f.tobytes())', 'p.stdin.close(); sys.exit(p.wait())'].join('\n');
async function selftest() {
  const D = join(DATA, 'selftest-amethyst'); rmSync(D, { recursive: true, force: true }); newVideo(D); console.log(`selftest in ${D} (about 4 minutes on a fast computer)`);
  // a talking take made here: a marble bust (CC0) moving in front of a coloured wall, 1280x720 at 25 fps; --vertical: 1080x1920 at 60
  const vert = process.argv.includes('--vertical'), tone = join(D, 'work', 'tone.wav'), tk = join(D, 'src', 'take.mp4');
  ff(['-f', 'lavfi', '-i', 'sine=f=180:sample_rate=48000:d=7,volume=0.2', '-ac', '1', tone]);
  run(python(), ['-X', 'utf8', '-c', BUST_TAKE, ffbin('ffmpeg'), join(SKILL, 'assets', 'selftest_bust.png'), tk, tone, ...(vert ? ['1080', '1920', '60'] : ['1280', '720', '25'])], { env: toolEnv() });
  process.argv.push('--from-file', tk, '--keep', '0.2-3.1,3.4-6.5', '--rate', '1.02'); take(D);
  words(D); if (!existsSync(join(D, 'work', 'words.json'))) { console.error('SELFTEST FAILED: the transcription step'); process.exit(1); }
  cpSync(join(SKILL, 'examples', 'face-mini', 'plan.js'), join(D, 'comp', 'assets', 'plan.js'));
  process.argv.push('face', D, tk); const k = process.argv.lastIndexOf('face'); await face(D, k);
  await render(D, 'draft'); await mix(D); const o = finish(D); const plan = await loadPlan(D);
  if (!existsSync(o) || Math.abs(duration(o) - plan.dur) > 0.2) { console.error('SELFTEST FAILED: the video is missing or the wrong length'); process.exit(1); }
  // at 3.0 s the speaker stands on the lavender page: the band under the title must be lavender, and a good share of the lower half must be the grey stone bust (lavender has far less green)
  const rgb = ['-frames:v', '1', '-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc:flags=bicubic+accurate_rnd+full_chroma_int'];
  ff(['-ss', '3.0', '-i', o, ...rgb, join(D, 'work', 'frame.png')]);
  const chk = run(python(), ['-X', 'utf8', '-c', 'import sys,numpy as np,cv2; f=cv2.imdecode(np.fromfile(sys.argv[1],np.uint8),1).astype(float); c=np.median(f[420:520].reshape(-1,3),0); low=f[1100:1900].reshape(-1,3); share=float(((np.abs(low[:,1]-low.mean(1))<10)&(np.abs(low[:,2]-low[:,0])<30)).mean()); lav=c[0]>c[1]+12 and c[2]>c[1]+4 and c.mean()>180; bust=share>0.25; print(f"page {c[::-1].round()} (lavender {lav}), stone-grey share of the lower half {share:.2f} (cut out {bust})"); sys.exit(0 if lav and bust else 1)', join(D, 'work', 'frame.png')], { capture: true, allowFail: true, env: toolEnv() });
  console.log((chk.stdout + chk.stderr).trim().split('\n').pop()); if (chk.status !== 0) { console.error(`SELFTEST FAILED: look at ${join(D, 'work', 'frame.png')}`); process.exit(1); }
  // the faceless default: the starter plan (turning glass, a row of people with one in violet, the crowd) must render too
  cpSync(join(SKILL, 'examples', 'faceless-mini', 'plan.js'), join(D, 'comp', 'assets', 'plan.js')); await render(D, 'draft'); const pic = join(D, 'work', 'picture.mp4');
  ff(['-ss', '2.7', '-i', pic, ...rgb, join(D, 'work', 'frame2.png')]); ff(['-ss', '1.0', '-i', pic, ...rgb, join(D, 'work', 'frame3.png')]);
  const chk2 = run(python(), ['-X', 'utf8', '-c', 'import sys,numpy as np,cv2; r=lambda p: cv2.imdecode(np.fromfile(p,np.uint8),1).astype(float); a=r(sys.argv[1]); b=r(sys.argv[2]); h=np.median(a[1500:1800,470:610].reshape(-1,3),0); g=np.median(b[1150:1400,380:700].reshape(-1,3),0); vi=h[0]>h[1]+40 and h[2]>h[1]+15 and h.mean()<200; gem=g.mean()<205 and g[0]>g[1]+20; print(f"violet person {h[::-1].round()} ({vi}), glass gem {g[::-1].round()} ({gem})"); sys.exit(0 if vi and gem else 1)', join(D, 'work', 'frame2.png'), join(D, 'work', 'frame3.png')], { capture: true, allowFail: true, env: toolEnv() });
  console.log((chk2.stdout + chk2.stderr).trim().split('\n').pop()); if (chk2.status !== 0) { console.error(`SELFTEST FAILED: the faceless posters, look at ${join(D, 'work', 'frame2.png')} and frame3.png`); process.exit(1); }
  console.log(`SELFTEST OK  (${o})`);
}

// ------------------------------------------------------------------ main
const [cmd, dirArg, ...rest] = process.argv.slice(2);
const D = dirArg && !dirArg.startsWith('--') ? resolve(dirArg) : null;
if (cmd === 'setup') setup();
else if (cmd === 'doctor') { const ok = printRows(check()); console.log(ok ? 'All set' : 'Run  node amethyst.mjs setup'); }
else if (cmd === 'selftest') await selftest();
else if (['new', 'listen', 'take', 'voice', 'words', 'find', 'get', 'still', 'live', 'face', 'cutout', 'snap', 'cuts', 'render', 'mix', 'finish'].includes(cmd)) {
  needDir(D, cmd);
  if (cmd === 'new') newVideo(D); else if (cmd === 'listen') listen(D); else if (cmd === 'take') take(D); else if (cmd === 'words') words(D); else if (cmd === 'still') still(D); else if (cmd === 'cutout') cutout(D); else if (cmd === 'live') live(D); else if (cmd === 'face') await face(D);
  else if (cmd === 'voice') { mkdirSync(join(D, 'work'), { recursive: true }); py(join(HERE, 'voice.py'), [D, '--voice', opt('voice', 'am_michael'), '--speed', opt('speed', '0.93')]); }
  else if (cmd === 'find') py(join(HERE, 'find.py'), ['search', D, ...rest]); else if (cmd === 'get') py(join(HERE, 'find.py'), ['get', D, ...rest]);
  else if (cmd === 'snap') await snap(D, rest[0]); else if (cmd === 'cuts') await cuts(D); else if (cmd === 'render') await render(D); else if (cmd === 'mix') await mix(D); else finish(D);
}
else console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 22).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
