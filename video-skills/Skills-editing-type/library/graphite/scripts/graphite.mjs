#!/usr/bin/env node
// Graphite CLI: one entry point that works the same on Windows, macOS and Linux (no shell scripts, no Mac-only tools).
//   node graphite.mjs setup [--no-model]          private Python + packages, checks ffmpeg/Node, fetches the speech model + renderer
//   node graphite.mjs doctor                      what's there and what's missing
//   node graphite.mjs selftest                    a 6-second test video, both shapes, end to end (prints SELFTEST OK)
//   node graphite.mjs new    <video dir>          copies the template page into <dir>/comp
//   node graphite.mjs listen <video dir> --take <video>                  every word of the whole take, to pick the stretch
//   node graphite.mjs prep   <video dir> --take <video> [--audio <file>] (--from <s> --to <s> | --keep a-b,c-d,...) [--face-x 0.5]
//   node graphite.mjs words  <video dir> [--model small.en]               word times of the cut voice + a waveform sheet
//   node graphite.mjs build  <video dir> [v|h|both]                       plan length into the page; comp_h for 16:9
//   node graphite.mjs snap   <video dir> <v|h> <t1,t2,...>
//   node graphite.mjs render <video dir> [v|h|both]
//   node graphite.mjs mix    <video dir> [--music <file>] [--music-from 30]
//   node graphite.mjs finish <video dir> [v|h|both] [--name Graphite]
// A video dir holds comp/ (the HyperFrames page; the plan is comp/assets/plan.js), comp_h/ (built), work/, out/.
// Tools live in ~/.graphite (GRAPHITE_HOME): venv/ (Python), selftest/. Override: GRAPHITE_PY, GRAPHITE_FFMPEG_DIR, GRAPHITE_MUSIC.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, cpSync, readFileSync, writeFileSync, rmSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, dirname, basename, delimiter } from 'node:path';
import { homedir, platform } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { stageTech } from '../../../../asset-kit/tech.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILL = dirname(HERE);
const WIN = platform() === 'win32';
const MAC = platform() === 'darwin';
const HOME = homedir();
const DATA = process.env.GRAPHITE_HOME || join(HOME, '.graphite');
const VENV = join(DATA, 'venv');
const HF_VERSION = '0.9.91';
const PY_PACKAGES = ['numpy', 'soundfile', 'pillow', 'faster-whisper'];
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
  if (process.env.GRAPHITE_FFMPEG_DIR) d.push(process.env.GRAPHITE_FFMPEG_DIR);
  d.push(join(DATA, 'bin'));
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
  console.error(`${name} not found. Install it: ${installHint('ffmpeg')}  (then open a NEW terminal, or set GRAPHITE_FFMPEG_DIR)`);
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
  if (process.env.GRAPHITE_PY && existsSync(process.env.GRAPHITE_PY)) return process.env.GRAPHITE_PY;
  if (existsSync(venvPython())) return venvPython();
  if (quiet) return null;
  console.error('No Graphite Python yet: run  node graphite.mjs setup'); process.exit(1);
}
// a Python 3.9-3.13 to make the venv from (faster-whisper's wheels stop at 3.13); the Windows Store "python" stub is skipped
function basePython() {
  const cands = WIN
    ? [['py', '-3.12'], ['py', '-3.11'], ['py', '-3.13'], ['py', '-3.10'], ['py', '-3'], ['python'], ['python3']]
    : [['python3.12'], ['python3.11'], ['python3.13'], ['python3.10'], ['python3'], ['/usr/bin/python3'], ['python']];
  for (const c of cands) {
    const r = spawnSync(c[0], [...c.slice(1), '-c', 'import sys, venv; print(sys.version_info[0], sys.version_info[1])'], { encoding: 'utf8' });
    if (r.error || r.status !== 0) continue;
    const [maj, min] = (r.stdout || '').trim().split(' ').map(Number);
    if (maj === 3 && min >= 9 && min <= 13) return c;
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
  const env = { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' };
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
function opt(name, def) { const i = process.argv.indexOf(`--${name}`); return i > 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : def; }
function fmts(x) { return !x || x === 'both' ? ['v', 'h'] : [x]; }
const compDir = (D, f) => join(D, f === 'h' ? 'comp_h' : 'comp');
function duration(file) {
  const r = run(ffbin('ffprobe'), ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { capture: true });
  return parseFloat(r.stdout);
}
async function loadPlan(D) {
  const m = await import(pathToFileURL(join(D, 'comp', 'assets', 'plan.js')).href + '?t=' + Date.now());
  return m.PLAN;
}
function needDir(D, what) { if (!D) { console.error(`${what} needs a video folder: node graphite.mjs ${what} <video dir> ...`); process.exit(1); } }

// ------------------------------------------------------------------ setup / doctor
function check() {
  const rows = [];
  const nodeMajor = parseInt(process.versions.node.split('.')[0], 10);
  rows.push(['node 18+', nodeMajor >= 18, `node ${process.version}`, installHint('node')]);
  for (const n of ['ffmpeg', 'ffprobe']) { const p = ffbin(n, true); rows.push([n, !!p, p || '', installHint('ffmpeg')]); }
  const p = python(true);
  let pyOk = false, pyMsg = 'not made yet (setup makes it)';
  if (p) {
    const r = spawnSync(p, ['-X', 'utf8', '-c', 'import numpy, soundfile, PIL, faster_whisper; print("ok")'], { encoding: 'utf8' });
    pyOk = (r.stdout || '').trim() === 'ok'; pyMsg = pyOk ? p : `${p}: packages missing (run setup)`;
  }
  rows.push(['python + packages', pyOk, pyMsg, 'node graphite.mjs setup']);
  rows.push(['logos, 3D objects, windows', typeof stageTech === 'function', 'in the skill', 'install the skill again (files missing)']);
  rows.push(['npx (HyperFrames)', !!(npxArgv() || which('npx')), npxArgv() ? npxArgv()[1] : which('npx') || '', installHint('node')]);
  return rows;
}
function printRows(rows) {
  for (const [name, ok, info, fix] of rows) console.log(`  ${ok ? 'OK     ' : 'MISSING'} ${name}${info ? '  ' + info : ''}${ok ? '' : `\n          fix: ${fix}`}`);
  return rows.every((r) => r[1]);
}
function setup() {
  console.log(`Graphite setup (${platform()}, tools in ${DATA})`);
  mkdirSync(DATA, { recursive: true });
  let rows = check();
  const sysOk = rows.filter((r) => r[0] !== 'python + packages').every((r) => r[1]);
  if (!python(true) || !rows.find((r) => r[0] === 'python + packages')[1]) {
    if (!existsSync(venvPython())) {
      const base = basePython();
      if (!base) { printRows(rows); console.log(`  MISSING python 3.9-3.13\n          fix: ${installHint('python')}`); console.log('Fix the MISSING lines, then run setup again.'); process.exit(1); }
      console.log(`  making a private Python in ${VENV} (from ${base.join(' ')})`);
      run(base[0], [...base.slice(1), '-m', 'venv', VENV]);
    }
    console.log(`  installing ${PY_PACKAGES.join(', ')} (a few minutes the first time)`);
    run(venvPython(), ['-m', 'pip', 'install', '--disable-pip-version-check', '-q', '--upgrade', 'pip']);
    run(venvPython(), ['-m', 'pip', 'install', '--disable-pip-version-check', '-q', ...PY_PACKAGES]);
  }
  if (!process.argv.includes('--no-model') && python(true)) {
    console.log('  speech model (faster-whisper small.en, ~480 MB once)');
    run(python(), ['-X', 'utf8', '-c', "from faster_whisper import WhisperModel; WhisperModel('small.en', device='cpu', compute_type='int8'); print('  model ready')"], { env: toolEnv() });
  }
  if (sysOk) {
    console.log(`  renderer (HyperFrames ${HF_VERSION} + its Chrome, ~200 MB once)`);
    const tmp = join(DATA, 'hf'); mkdirSync(tmp, { recursive: true });
    hf(tmp, ['browser', 'ensure']);
  }
  rows = check();
  const ok = printRows(rows);
  console.log(ok ? 'All set' : 'Fix the MISSING lines, then run setup again.');
  process.exit(ok ? 0 : 1);
}

// ------------------------------------------------------------------ the steps
function keepRanges() {
  if (opt('keep')) return opt('keep').split(',').map((s) => s.trim().split('-').map(Number)).filter((r) => r.length === 2 && r[1] > r[0]);
  const from = parseFloat(opt('from', '0')), to = parseFloat(opt('to'));
  return Number.isFinite(to) ? [[from, to]] : [];
}
function prep(D) {
  const take = opt('take'), audio = opt('audio', take);
  const fx = parseFloat(opt('face-x', '0.5'));
  const R = keepRanges().map(([a, b]) => [Math.round(a * 30) / 30, Math.round(b * 30) / 30]);   // on frame edges: picture = sound
  if (!take || !R.length) { console.error('prep needs --take <video> and --from <s> --to <s> (or --keep 1.2-5.8,7.0-12.4)'); process.exit(1); }
  mkdirSync(join(D, 'work'), { recursive: true }); mkdirSync(join(D, 'comp', 'assets'), { recursive: true });
  const len = R.reduce((s, [a, b]) => s + (b - a), 0);
  // the voice: each range with 10 ms fades so a join never clicks, then joined
  const af = R.map(([a, b], i) => `[0:a]atrim=start=${a}:end=${b},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=mono,` +
    `afade=t=in:d=0.010,afade=t=out:st=${Math.max(0, b - a - 0.012).toFixed(3)}:d=0.012[a${i}]`).join(';');
  const aj = R.length > 1 ? `;${R.map((_, i) => `[a${i}]`).join('')}concat=n=${R.length}:v=0:a=1[aout]` : ';[a0]anull[aout]';
  ff(['-i', audio, '-filter_complex', af + aj, '-map', '[aout]', '-ar', '48000', '-ac', '1', join(D, 'work', 'voice.wav')]);
  ff(['-i', join(D, 'work', 'voice.wav'), '-ar', '16000', join(D, 'work', 'voice16k.wav')]);
  const vj = (tail) => R.map(([a, b], i) => `[0:v]fps=30,trim=start=${a}:end=${b},setpts=PTS-STARTPTS[v${i}]`).join(';') +
    (R.length > 1 ? `;${R.map((_, i) => `[v${i}]`).join('')}concat=n=${R.length}:v=1:a=0[vc]` : ';[v0]null[vc]') + `;[vc]${tail}[vout]`;
  // 9:16: a full-height crop centred on the face (x as a fraction of the width), never a squeeze
  const v9 = `crop='min(iw,ih*9/16)':ih:'max(0,min(iw-min(iw,ih*9/16),iw*${fx}-min(iw,ih*9/16)/2))':0,scale=1080:1920:flags=lanczos,setsar=1,format=yuv420p`;
  const h16 = 'scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080,setsar=1,format=yuv420p';
  const enc = ['-an', '-c:v', 'libx264', '-crf', '14', '-g', '15', '-r', '30'];
  ff(['-i', take, '-filter_complex', vj(v9), '-map', '[vout]', ...enc, join(D, 'comp', 'assets', 'talk_v.mp4')]);
  ff(['-i', take, '-filter_complex', vj(h16), '-map', '[vout]', ...enc, join(D, 'work', 'talk_h.mp4')]);
  console.log(`voice ${len.toFixed(2)} s from ${R.length} range(s); comp/assets/talk_v.mp4 (9:16, face at x=${fx}), work/talk_h.mp4 (16:9). Next: words.`);
}
function listen(D) {
  const take = opt('take');
  if (!take) { console.error('listen needs --take <video>'); process.exit(1); }
  mkdirSync(join(D, 'work'), { recursive: true });
  ff(['-i', take, '-vn', '-ac', '1', '-ar', '16000', join(D, 'work', 'take16k.wav')]);
  py(join(HERE, 'words.py'), [D, '--wav', join('work', 'take16k.wav'), '--name', 'take_words', ...(opt('model') ? ['--model', opt('model')] : [])]);
  // one frame of the take with a 0-1 ruler across it: read where the face's centre is -> prep --face-x
  const fr = join(D, 'work', 'take_frame.png');
  ff(['-ss', String(Math.max(0, duration(take) * 0.3).toFixed(2)), '-i', take, '-frames:v', '1', '-vf', 'scale=1280:-2', fr]);
  run(python(), ['-X', 'utf8', '-c', [
    'import sys; from PIL import Image, ImageDraw',
    'p = sys.argv[1]; im = Image.open(p).convert("RGB"); d = ImageDraw.Draw(im); W, H = im.size',
    'for i in range(11):',
    '    x = round(i / 10 * (W - 1)); d.line([x, 0, x, H], fill=(255, 40, 40), width=1 if i % 5 else 3)',
    '    d.rectangle([x + 2, 4, x + 34, 22], fill=(0, 0, 0)); d.text((x + 5, 7), f"{i / 10:.1f}", fill=(255, 255, 255))',
    'im.save(p)'].join('\n'), fr], { env: toolEnv() });
  console.log(`face position: look at ${fr} (red lines = 0.0 ... 1.0 across the frame) and pass the face's centre as prep --face-x`);
}
// what the plan's cards need from the asset kit: logos, models, the user's pictures
function techOf(plan) {
  const want = { logos: [], models: [], pictures: [] };
  for (const c of plan.cards) {
    (c.logos || []).forEach(([id]) => want.logos.push(id));
    if (c.prop?.logo) want.logos.push(c.prop.logo);
    if (c.obj === 'repo' && c.win.logo !== null) want.logos.push(c.win.logo || 'github');
    if (c.obj === 'laptop') want.models.push('laptop');
    if (c.obj === 'mobile') want.models.push('phone');
    if (c.obj === 'model') want.models.push(c.model.id);
    const pic = c.picture || c.win?.picture;
    if (pic) want.pictures.push(join('assets', 'media', pic));
  }
  want.pictures = [...new Set(want.pictures)];
  return want;
}
// the user's screen recordings, each cut to its card's length -> comp/assets/rec/<card>.mp4 and its place in the page
function recordings(D, plan) {
  const dir = join(D, 'comp', 'assets', 'rec'); rmSync(dir, { recursive: true, force: true });
  let html = '';
  plan.cards.forEach((c, k) => {
    if (c.obj !== 'recording') return;
    const { src, from = 0, speed = 1 } = c.rec, file = resolve(D, src), len = c.off - c.on, out = join(dir, `${k}.mp4`);
    if (!existsSync(file)) { console.error(`card ${k + 1}: no recording ${file}`); process.exit(1); }
    if (from + len * speed > duration(file) + 0.05) { console.error(`card ${k + 1}: needs ${from.toFixed(2)}-${(from + len * speed).toFixed(2)} s, ${src} is ${duration(file).toFixed(2)} s long`); process.exit(1); }
    mkdirSync(dir, { recursive: true });
    ff(['-ss', String(from), '-i', file, '-an', '-t', String(len), '-vf', `setpts=(PTS-STARTPTS)/${speed},fps=30,scale='min(1920,iw)':-2`, '-c:v', 'libx264', '-crf', '14', '-g', '15', '-pix_fmt', 'yuv420p', out]);
    const [w, h] = run(ffbin('ffprobe'), ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', out], { capture: true }).stdout.trim().split(',');
    html += `<div class="ks" id="rec-${k}" data-w="${w}" data-h="${h}"><div class="ks-bar"><div class="ks-dot"></div><div class="ks-dot"></div><div class="ks-dot"></div><div class="ks-title"></div></div><div class="ks-body"><div class="ks-cam">` +
      `<video id="recv-${k}" class="clip" src="assets/rec/${k}.mp4" data-start="${c.on}" data-duration="${len.toFixed(3)}" data-track-index="${2 + k}" muted playsinline></video></div></div></div>`;
  });
  return html;
}
async function build(D, which) {
  const plan = await loadPlan(D);
  const credits = stageTech(join(D, 'comp'), techOf(plan), { root: D, cacheDir: join(D, 'work', 'lines') });
  const recs = recordings(D, plan);
  const talkLen = duration(join(D, 'comp', 'assets', 'talk_v.mp4'));
  for (const f of fmts(which)) {
    if (f === 'h') {
      rmSync(join(D, 'comp_h'), { recursive: true, force: true });
      cpSync(join(D, 'comp'), join(D, 'comp_h'), { recursive: true, filter: (s) => !s.includes('.hyperframes') && !s.endsWith('talk_v.mp4') });
      cpSync(join(D, 'work', 'talk_h.mp4'), join(D, 'comp_h', 'assets', 'talk_h.mp4'));
    }
    const idx = join(compDir(D, f), 'index.html');
    let h = readFileSync(idx, 'utf8');
    h = h.replace(/(data-composition-id="main"[^>]*data-duration=")[\d.]+/, `$1${plan.dur}`)
      .replace(/(id="talk"[^>]*data-duration=")[\d.]+/, `$1${talkLen.toFixed(3)}`)
      .replace(/<div id="recs">[\s\S]*?<!--\/recs-->/, () => `<div id="recs">${recs}</div><!--/recs-->`);
    if (f === 'h') h = h.replace('data-width="1080" data-height="1920"', 'data-width="1920" data-height="1080"')
      .replace('width=1080, height=1920', 'width=1920, height=1080').replace('assets/talk_v.mp4', 'assets/talk_h.mp4');
    writeFileSync(idx, h, 'utf8');
    // the renderer's check: advisory. It flags white captions on a bright camera as "contrast" (the captions carry a shadow);
    // read what it prints and fix real problems (missing files, JS errors, text off the frame) before rendering.
    const r = hf(compDir(D, f), ['check'], { allowFail: true });
    console.log(r.status === 0 ? `check ${f}: passed` : `check ${f}: it flagged things (above). Contrast on the talking shot is expected; fix anything else.`);
  }
  if (credits.length) console.log(`credits for the video's description:\n  ${credits.join('\n  ')}`);
}
async function mix(D) {
  const plan = await loadPlan(D);
  writeFileSync(join(D, 'work', 'plan.json'), JSON.stringify(plan), 'utf8');
  const a = [];
  const music = opt('music', process.env.GRAPHITE_MUSIC);
  if (music) {
    if (!existsSync(music)) { console.error(`music not found: ${music}`); process.exit(1); }
    ff(['-i', music, '-vn', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', join(D, 'work', 'music.wav')]);   // any format -> wav
    a.push('--music', join(D, 'work', 'music.wav'));
  }
  if (opt('music-from')) a.push('--music-from', opt('music-from'));
  py(join(HERE, 'mix.py'), [D, ...a]);
}
function finish(D, which) {
  const name = opt('name', 'Graphite');
  const raw = join(D, 'work', 'mix_raw.wav');
  const meas = run(ffbin('ffmpeg'), ['-hide_banner', '-i', raw, '-af', 'ebur128', '-f', 'null', '-'], { capture: true });
  const I = parseFloat([...meas.stderr.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop()[1]);
  const gain = (-12 - I + 0.35).toFixed(2);        // -12 LUFS like the reference reel (-11.5); the limiter keeps the peak under -1 dB
  ff(['-i', raw, '-af', `volume=${gain}dB,alimiter=limit=0.79:attack=2:release=60:level=disabled,aresample=48000`, '-c:a', 'pcm_s24le', join(D, 'work', 'mix.wav')]);
  mkdirSync(join(D, 'out'), { recursive: true });
  const outs = [];
  for (const f of fmts(which)) {
    const o = join(D, 'out', `${name}_${f === 'h' ? '16x9' : '9x16'}.mp4`);
    ff(['-i', join(D, 'work', `picture_${f}.mp4`), '-i', join(D, 'work', 'mix.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
      '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', '-shortest', o]);
    console.log(o); outs.push(o);
  }
  const chk = run(ffbin('ffmpeg'), ['-hide_banner', '-i', join(D, 'work', 'mix.wav'), '-af', 'ebur128=peak=true', '-f', 'null', '-'], { capture: true });
  console.log((chk.stderr.match(/I:\s+-?[\d.]+ LUFS/g) || []).pop(), (chk.stderr.match(/Peak:\s+-?[\d.]+ dBFS/g) || []).pop());
  return outs;
}
function newVideo(D) {
  mkdirSync(join(D, 'work'), { recursive: true }); mkdirSync(join(D, 'out'), { recursive: true });
  if (existsSync(join(D, 'comp'))) { console.error('comp/ already there, not overwriting'); process.exit(1); }
  cpSync(join(SKILL, 'template', 'comp'), join(D, 'comp'), { recursive: true });
  stageTech(join(D, 'comp'));                      // the page opens in a preview before the first build
  console.log(`${join(D, 'comp')} ready. Rewrite comp/assets/plan.js for this video (it holds the first video's plan as the example).`);
}

// a 6.5 s video from a made-up take: one caption group, one card (price tag), another caption group; both shapes
const SELFTEST_PLAN = `export const PLAN = {
  dur: 6.5, drops: [], clockRing: 1.2, labels: { tag: ['OK', 'SELFTEST'] },
  cards: [ { on: 2.2, off: 4.2, obj: 'tag', title: [['Graphite', 2.2], ['works', 2.7]], sub: [['on', 3.2], ['this', 3.4], ['computer', 3.6]], subStyle: 'hand' } ],
  caps: [
    { on: 0.0, off: 2.2, lines: [[['This', 0.1], ['is', 0.4]], [['a', 0.7], ['test', 1.0, 'r']]], dx: [-0.3, 0.4] },
    { on: 4.2, off: 6.5, lines: [[['All', 4.3], ['set', 4.7, 'R']]] },
  ],
};
`;
async function selftest() {
  const D = join(DATA, 'selftest');
  rmSync(D, { recursive: true, force: true }); mkdirSync(D, { recursive: true });
  const take = join(D, 'take.mp4');
  console.log(`selftest in ${D}`);
  ff(['-f', 'lavfi', '-i', 'testsrc2=s=1920x1080:r=30:d=7,eq=brightness=-0.4:contrast=0.5', '-f', 'lavfi', '-i', 'sine=f=180:sample_rate=48000:d=7,volume=0.15',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', take]);
  newVideo(D);
  writeFileSync(join(D, 'comp', 'assets', 'plan.js'), SELFTEST_PLAN, 'utf8');
  process.argv.push('--take', take, '--keep', '0-2.5,3-7');      // two ranges: the join is tested too
  prep(D);
  py(join(HERE, 'words.py'), [D]);
  await build(D, 'both');
  for (const f of ['v', 'h']) hf(compDir(D, f), ['render', '-o', join(D, 'work', `picture_${f}.mp4`), '-q', 'draft']);
  await mix(D);
  const outs = finish(D, 'both');
  const bad = outs.filter((o) => !existsSync(o) || Math.abs(duration(o) - 6.5) > 0.2);
  if (bad.length) { console.error('SELFTEST FAILED: ' + bad.join(', ')); process.exit(1); }
  console.log('SELFTEST OK');
}

// ------------------------------------------------------------------ main
const [cmd, dirArg, ...rest] = process.argv.slice(2);
const D = dirArg && !dirArg.startsWith('--') ? resolve(dirArg) : null;

if (cmd === 'setup') setup();
else if (cmd === 'kit') run(process.execPath, [join(HERE, '..', '..', '..', '..', 'asset-kit', 'kit.mjs'), ...process.argv.slice(3)]);
else if (cmd === 'doctor') { const ok = printRows(check()); console.log(ok ? 'All set' : 'Run  node graphite.mjs setup'); }
else if (cmd === 'selftest') await selftest();
else if (cmd === 'new') { needDir(D, cmd); newVideo(D); }
else if (cmd === 'listen') { needDir(D, cmd); listen(D); }
else if (cmd === 'prep') { needDir(D, cmd); prep(D); }
else if (cmd === 'words') { needDir(D, cmd); py(join(HERE, 'words.py'), [D, ...(opt('model') ? ['--model', opt('model')] : [])]); }
else if (cmd === 'build') { needDir(D, cmd); await build(D, rest[0]); }
else if (cmd === 'snap') { needDir(D, cmd); hf(compDir(D, rest[0]), ['snapshot', '--at', rest[1], '--no-end', '-o', join(D, 'work', `snap_${rest[0]}`)]); }
else if (cmd === 'render') { needDir(D, cmd); for (const f of fmts(rest[0])) hf(compDir(D, f), ['render', '-o', join(D, 'work', `picture_${f}.mp4`), '-q', 'delivery']); }
else if (cmd === 'mix') { needDir(D, cmd); await mix(D); }
else if (cmd === 'finish') { needDir(D, cmd); finish(D, rest[0] && !rest[0].startsWith('--') ? rest[0] : 'both'); }
else console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 16).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
