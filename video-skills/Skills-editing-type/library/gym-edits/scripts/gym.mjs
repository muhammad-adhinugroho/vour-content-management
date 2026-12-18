#!/usr/bin/env node
// Gym Edits CLI: one entry point, the same on Windows, macOS and Linux (no shell scripts, no Mac-only tools).
//   node gym.mjs install --app <claude|codex|antigravity|gemini|opencode|cursor|agents>   copy this skill into that app's skills folder
//   node gym.mjs setup                          private Python + packages + the cut-out model (prints "All set")
//   node gym.mjs doctor                         what is there and what is missing
//   node gym.mjs selftest                       a 10-second test edit, end to end, on made-up footage + a click track (prints SELFTEST OK)
//   node gym.mjs get    <video file|YouTube URL> <project> [--from s --to s]   1080p30 working copy, shots, contact sheets
//   node gym.mjs look   <project> <t1,t2,...> | --shots 4,9,12 | --render <t1,t2,...>   big frames of the source (or of the render) on one sheet
//   node gym.mjs song   <audio file|URL> <project> [--length 24] [--start s]   beats, downbeats, the hardest section, energy picture
//   node gym.mjs plan   <project> --shots 4,9@612.3,12,... [--word DISCIPLINE] [--force]   a draft plan.json on the beat grid
//   node gym.mjs matte  <project> [shot numbers of the plan] [--model rvm|birefnet]   person cut-outs for the frames the plan uses
//   node gym.mjs render <project> [--preview] [--vertical] [--frames 90,300]   work/picture.mp4 from plan.json (--frames: single frames)
//   node gym.mjs mix    <project>                 song section + sound effects, -14 LUFS, out/final.mp4
//   node gym.mjs check  <project>                 guardrails report out/CHECK.md + contact sheet out/sheet.jpg
//   node gym.mjs build  <project> [--preview]     matte (if needed) + render + mix + check
// A project folder holds project.json, plan.json, work/ (proxy, shots, beats, caches, sheets) and out/.
// Tools live in ~/.gym-edits (GYM_EDITS_HOME): venv/, models/. Override: GYM_EDITS_PY, GYM_EDITS_FFMPEG_DIR.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, readdirSync, statSync, writeFileSync, cpSync, renameSync, realpathSync } from 'node:fs';
import { join, resolve, dirname, basename, delimiter } from 'node:path';
import { homedir, platform } from 'node:os';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILL = dirname(HERE);
const WIN = platform() === 'win32';
const MAC = platform() === 'darwin';
const HOME = homedir();
const ROOT = !WIN && typeof process.getuid === 'function' && process.getuid() === 0;
const DATA = process.env.GYM_EDITS_HOME || join(HOME, '.gym-edits');
const VENV = join(DATA, 'venv');
const PY_PACKAGES = ['numpy', 'opencv-python-headless', 'pillow', 'onnxruntime', 'soundfile', 'yt-dlp'];
const MODELS = {
  'rvm_mobilenetv3_fp32.onnx': ['https://github.com/PeterL1n/RobustVideoMatting/releases/download/v1.0.0/rvm_mobilenetv3_fp32.onnx', 14975696],
};
// only downloaded when asked for (matte --model birefnet): slower, one picture at a time, for footage the video model can't hold
const EXTRA_MODELS = {
  'birefnet-lite.onnx': ['https://github.com/danielgatis/rembg/releases/download/v0.0.0/BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx', 224005088],
};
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
  if (process.env.GYM_EDITS_FFMPEG_DIR) d.push(process.env.GYM_EDITS_FFMPEG_DIR);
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
    d.push('/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/snap/bin', join(HOME, '.local', 'bin'));
  }
  return d;
}
function ffbin(name, quiet = false) {
  const onPath = which(name);
  if (onPath) return onPath;
  for (const d of ffDirs()) { const p = join(d, exe(name)); if (existsSync(p)) return p; }
  if (quiet) return null;
  console.error(`${name} not found. Install it: ${installHint('ffmpeg')}  (then open a NEW terminal, or set GYM_EDITS_FFMPEG_DIR)`);
  process.exit(1);
}
function installHint(what) {
  const h = {
    ffmpeg: WIN ? 'winget install Gyan.FFmpeg' : MAC ? 'brew install ffmpeg' : `${ROOT ? '' : 'sudo '}apt-get install -y ffmpeg`,
    python: WIN ? 'winget install Python.Python.3.12' : MAC ? 'brew install python@3.12  (or the installer from python.org)' : `${ROOT ? '' : 'sudo '}apt-get install -y python3 python3-venv`,
    node: WIN ? 'winget install OpenJS.NodeJS.LTS' : MAC ? 'brew install node' : `${ROOT ? '' : 'sudo '}apt-get install -y nodejs`,
  };
  return h[what];
}
const venvPython = () => join(VENV, WIN ? 'Scripts' : 'bin', exe('python'));
function python(quiet = false) {
  if (process.env.GYM_EDITS_PY && existsSync(process.env.GYM_EDITS_PY)) return process.env.GYM_EDITS_PY;
  if (existsSync(venvPython())) return venvPython();
  if (quiet) return null;
  console.error('No Gym Edits Python yet: run  node gym.mjs setup'); process.exit(1);
}
// a Python 3.10-3.13 to make the venv from; the Windows Store "python" stub is skipped
function basePython() {
  const cands = WIN
    ? [['py', '-3.12'], ['py', '-3.11'], ['py', '-3.13'], ['py', '-3.10'], ['py', '-3'], ['python'], ['python3']]
    : [['python3.12'], ['python3.11'], ['python3.13'], ['python3.10'], ['python3'], ['/usr/bin/python3'], ['python']];
  if (WIN) { const la = process.env.LOCALAPPDATA || join(HOME, 'AppData', 'Local'); for (const v of ['312', '311', '313', '310']) for (const b of [join(la, 'Programs', 'Python'), process.env.ProgramFiles || 'C:\\Program Files']) cands.push([join(b, `Python${v}`, 'python.exe')]); }
  else for (const b of ['/opt/homebrew/bin', '/usr/local/bin', join(HOME, '.local', 'bin')]) for (const v of ['3.12', '3.11', '3.13', '3.10']) cands.push([`${b}/python${v}`]);
  for (const c of cands) {
    const r = spawnSync(c[0], [...c.slice(1), '-c', 'import sys, venv; print(sys.version_info[0], sys.version_info[1])'], { encoding: 'utf8' });
    if (r.error || r.status !== 0) continue;
    const [maj, min] = (r.stdout || '').trim().split(' ').map(Number);
    if (maj === 3 && min >= 10 && min <= 13) return c;
  }
  return null;
}

// ------------------------------------------------------------------ running things
function toolEnv() {
  const env = { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', GYM_SKILL: SKILL, GYM_HOME: DATA, GYM_NODE: process.execPath };
  const ffm = ffbin('ffmpeg', true), ffp = ffbin('ffprobe', true);
  if (ffm) env.GYM_FFMPEG = ffm; if (ffp) env.GYM_FFPROBE = ffp;
  // Windows spells it "Path": keep ONE key with the original spelling, or the child may get the old value
  const dirs = [ffm, ffp].filter(Boolean).map((p) => dirname(p)).filter((d, i, a) => a.indexOf(d) === i);
  const keys = Object.keys(env).filter((k) => k.toUpperCase() === 'PATH');
  const key = keys[0] || 'PATH'; const old = keys.length ? env[key] : '';
  for (const k of keys) delete env[k];
  env[key] = [...dirs, old].filter(Boolean).join(delimiter);
  return env;
}
function killTree(pid) {
  if (!pid) return;
  if (WIN) spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
  else { try { process.kill(pid, 'SIGKILL'); } catch { /* gone */ } }
}
function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: opts.capture ? ['ignore', 'pipe', 'pipe'] : 'inherit', shell: false, encoding: 'utf8', maxBuffer: 1 << 28, ...opts });
  if (r.error && r.error.code === 'ETIMEDOUT') { killTree(r.pid); console.error(`${basename(cmd)} took too long and was stopped`); if (!opts.allowFail) process.exit(1); return r; }
  if (r.error) { console.error(`could not start ${cmd}: ${r.error.message}`); process.exit(1); }
  if (r.status !== 0 && !opts.allowFail) {
    console.error(`${basename(cmd)} failed (exit ${r.status})`); if (opts.capture) console.error(r.stderr || r.stdout);
    process.exit(r.status || 1);
  }
  return r;
}
function py(script, args, opts = {}) { return run(python(), ['-X', 'utf8', '-I', join(HERE, script), ...args], { env: toolEnv(), ...opts }); }
function opt(name, def) { const i = process.argv.indexOf(`--${name}`); return i > 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : def; }
const flag = (name) => process.argv.includes(`--${name}`);
// every argument after the command that is not an option or an option's value
function positional() {
  const a = process.argv.slice(3), out = [];
  const valued = new Set(['--app', '--frames', '--from', '--to', '--length', '--start', '--shots', '--word', '--model', '--render', '--name']);
  for (let i = 0; i < a.length; i++) { if (valued.has(a[i])) { i++; continue; } if (a[i].startsWith('--')) continue; out.push(a[i]); }
  return out;
}
function needProject(p, what) { if (!p) { console.error(`${what} needs a project folder: node gym.mjs ${what} ... <project>`); process.exit(1); } return resolve(p); }
function passOpts(names) { const out = []; for (const n of names) { const v = opt(n); if (v !== undefined) out.push(`--${n}`, v); } return out; }
function passFlags(names) { return names.filter((n) => flag(n)).map((n) => `--${n}`); }

// ------------------------------------------------------------------ setup / doctor
function check() {
  const rows = []; const nodeMajor = parseInt(process.versions.node.split('.')[0], 10);
  rows.push(['node 18+', nodeMajor >= 18, `node ${process.version}`, installHint('node')]);
  const fm = ffbin('ffmpeg', true), fp = ffbin('ffprobe', true);
  rows.push(['ffmpeg', !!fm, fm ? fm + (fm.startsWith(join(DATA, 'bin')) ? '  (private copy from imageio-ffmpeg)' : '') : '', `${installHint('ffmpeg')}  (or run setup: it falls back to a private ffmpeg)`]);
  rows.push(['ffprobe (optional)', true, fp || 'not found: files are read with ffmpeg instead', '']);
  const p = python(true); let ok = false, msg = 'not made yet (setup makes it)';
  if (p) { const r = spawnSync(p, ['-X', 'utf8', '-c', 'import numpy, cv2, PIL, onnxruntime, soundfile, yt_dlp; print("ok")'], { encoding: 'utf8' }); ok = (r.stdout || '').trim().endsWith('ok'); msg = ok ? p : `${p}: packages missing (run setup)`; }
  rows.push(['python + packages', ok, msg, 'node gym.mjs setup']);
  for (const [n, [, size]] of Object.entries(MODELS)) { const f = join(DATA, 'models', n); const good = existsSync(f) && statSync(f).size === size; rows.push([`cut-out model ${n}`, good, good ? f : '', 'node gym.mjs setup']); }
  const font = join(SKILL, 'assets', 'fonts', 'Anton-Regular.ttf');
  rows.push(['font Anton', existsSync(font), existsSync(font) ? font : '', 'the skill folder is incomplete: copy it again']);
  return rows;
}
function printRows(rows) { for (const [n, ok, info, fix] of rows) console.log(`  ${ok ? 'OK     ' : 'MISSING'} ${n}${info ? '  ' + info : ''}${ok ? '' : `\n          fix: ${fix}`}`); return rows.every((r) => r[1]); }
function download(models) {
  for (const [n, [url, size]] of Object.entries(models)) {
    const f = join(DATA, 'models', n); if (existsSync(f) && statSync(f).size === size) continue;
    console.log(`  downloading ${n} (${Math.round(size / 1e6)} MB, once)`); mkdirSync(join(DATA, 'models'), { recursive: true });
    run(python(), ['-X', 'utf8', '-c', 'import sys,os,urllib.request; urllib.request.urlretrieve(sys.argv[1], sys.argv[2]+".part"); os.replace(sys.argv[2]+".part", sys.argv[2])', url, f], { env: toolEnv(), timeout: 1800e3 });
    if (statSync(f).size !== size) { console.error(`  ${n} is ${statSync(f).size} bytes, expected ${size}: delete it and run setup again`); process.exit(1); }
  }
}
function setup() {
  const t0 = Date.now();
  console.log(`Gym Edits setup (${platform()}, tools in ${DATA})`); mkdirSync(join(DATA, 'models'), { recursive: true });
  const rows = check();
  const sysff = !!ffbin('ffmpeg', true);
  if (!sysff) console.log(`  no ffmpeg on this computer (best: ${installHint('ffmpeg')}); setup will use a private copy from the imageio-ffmpeg package instead`);
  if (!rows.find((r) => r[0] === 'python + packages')[1]) {
    if (!existsSync(venvPython())) {
      const base = basePython();
      if (!base) { printRows(rows); console.log(`  MISSING python 3.10-3.13\n          fix: ${installHint('python')}`); process.exit(1); }
      console.log(`  making a private Python in ${VENV} (from ${base.join(' ')})`); run(base[0], [...base.slice(1), '-m', 'venv', VENV]);
    }
    console.log(`  installing ${PY_PACKAGES.join(', ')} (a few minutes the first time)`);
    run(venvPython(), ['-m', 'pip', 'install', '--disable-pip-version-check', '-q', '--upgrade', 'pip'], { timeout: 1800e3 });
    run(venvPython(), ['-m', 'pip', 'install', '--disable-pip-version-check', '-q', ...PY_PACKAGES], { timeout: 1800e3 });
  }
  if (!ffbin('ffmpeg', true)) {
    console.log('  installing a private ffmpeg (imageio-ffmpeg, about 30 MB)');
    run(venvPython(), ['-m', 'pip', 'install', '--disable-pip-version-check', '-q', 'imageio-ffmpeg'], { timeout: 1800e3 });
    const r = run(venvPython(), ['-X', 'utf8', '-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'], { capture: true });
    const src = r.stdout.trim().split('\n').pop(); mkdirSync(join(DATA, 'bin'), { recursive: true });
    const dst = join(DATA, 'bin', exe('ffmpeg')); cpSync(src, dst);
    if (!WIN) spawnSync('chmod', ['+x', dst]);
  }
  download(MODELS);
  const ok = printRows(check());
  console.log(ok ? `All set  (${Math.round((Date.now() - t0) / 1000)} s)` : 'Fix the MISSING lines, then run setup again.'); process.exit(ok ? 0 : 1);
}

// ------------------------------------------------------------------ the steps
function readJSON(f) { return JSON.parse(readFileSync(f, 'utf8')); }
function matteNeeded(P) {
  // the cut-outs are made once per source frame; render makes any that are missing, this says whether to run matte first
  return !existsSync(join(P, 'work', 'matte.json'));
}
function stepMatte(P, ids = []) {
  const model = opt('model', 'rvm');
  if (model === 'birefnet') download(EXTRA_MODELS);
  py('matte.py', [P, '--model', model, ...ids]);
}
function stepRender(P) { py('render.py', [P, ...passFlags(['preview', 'vertical']), ...passOpts(['frames'])]); }
function stepMix(P) { py('mix.py', [P]); }
function stepCheck(P) { py('check.py', [P]); }

async function selftest() {
  const t0 = Date.now(); const P = join(DATA, 'selftest'); rmSync(P, { recursive: true, force: true }); mkdirSync(join(P, 'in'), { recursive: true });
  console.log(`selftest in ${P} (2-6 minutes)`);
  // test-only material made here: a 40 s made-up "gym" clip with a moving figure and hard cuts, and a 140 BPM click/kick track
  py('fakemedia.py', [join(P, 'in', 'workout.mp4'), join(P, 'in', 'beat.wav')]);
  py('get.py', [join(P, 'in', 'workout.mp4'), P]);
  py('song.py', [join(P, 'in', 'beat.wav'), P, '--length', '20']);
  py('plan.py', [P, '--word', 'DISCIPLINE', '--force']);
  stepMatte(P); stepRender(P); stepMix(P); stepCheck(P);
  const out = join(P, 'out', 'final.mp4');
  const plan = readJSON(join(P, 'plan.json'));
  const chk = readJSON(join(P, 'out', 'check.json')); const dur = chk.duration;
  const v = { width: chk.width, height: chk.height, r_frame_rate: chk.fps === 30 ? '30/1' : String(chk.fps) }; const a = chk.audio;
  const problems = [];
  if (!v || v.width !== 1920 || v.height !== 1080) problems.push('the video is not 1920x1080');
  if (!v || v.r_frame_rate !== '30/1') problems.push(`frame rate ${v && v.r_frame_rate}`);
  if (!a) problems.push('no sound');
  if (Math.abs(dur - plan.length) > 0.15) problems.push(`length ${dur.toFixed(2)} s, plan says ${plan.length}`);
  if (!(chk.lufs > -17.5 && chk.lufs < -12)) problems.push(`loudness ${chk.lufs} LUFS`);
  if (!(chk.white_runs >= 1)) problems.push('no white flash found in the picture');
  if (!(chk.red_frames >= 20)) problems.push('the red word is missing');
  if (!existsSync(join(P, 'out', 'sheet.jpg'))) problems.push('no contact sheet');
  if (problems.length) { console.error('SELFTEST FAILED: ' + problems.join('; ') + `\n  look at ${join(P, 'out', 'CHECK.md')} and ${join(P, 'out', 'sheet.jpg')}`); process.exit(1); }
  console.log(`SELFTEST OK  (${out}, ${dur.toFixed(2)} s, ${chk.passed}/${chk.total} guardrails on a made-up clip, ${Math.round((Date.now() - t0) / 1000)} s)`);
}


// ------------------------------------------------------------------ install into an agent's personal skills folder
const APPS = {
  claude: ['.claude', 'skills'], codex: ['.agents', 'skills'], antigravity: ['.agents', 'skills'], agents: ['.agents', 'skills'],
  gemini: ['.gemini', 'skills'], opencode: ['.config', 'opencode', 'skills'], cursor: ['.cursor', 'skills'],
};
function install() {
  const app = (opt('app') || '').toLowerCase();
  if (!APPS[app]) {
    console.log('usage: node gym.mjs install --app <app>   (copies this skill folder into that app\'s personal skills folder)');
    const seen = new Set(); for (const [k, v] of Object.entries(APPS)) console.log(`  ${k.padEnd(12)} ${join(HOME, ...v, 'gym-edits')}`);
    console.log('  (codex, antigravity and agents share ~/.agents/skills, which Codex, Antigravity, Gemini CLI, OpenCode and Cursor all read)');
    process.exit(1);
  }
  const target = join(HOME, ...APPS[app], 'gym-edits');
  const real = (p) => { try { return realpathSync(p); } catch { return resolve(p); } };
  if (existsSync(target) && real(target) === real(SKILL)) { console.log(`${target}\nInstalled (already running from there)`); return; }
  // an old copy goes OUT of every skills folder (a copy left inside one loads as a second skill)
  const d = new Date(), z = (n) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}`;
  if (existsSync(target)) {
    const bdir = join(HOME, 'skill-backups'); mkdirSync(bdir, { recursive: true });
    let b = join(bdir, `gym-edits-${stamp}`); for (let k = 2; existsSync(b); k++) b = join(bdir, `gym-edits-${stamp}-${k}`);
    try { renameSync(target, b); } catch { cpSync(target, b, { recursive: true }); rmSync(target, { recursive: true, force: true }); }
    console.log(`old copy moved to ${b}`);
  }
  mkdirSync(dirname(target), { recursive: true });
  cpSync(SKILL, target, { recursive: true, filter: (s) => !/(__pycache__|\.DS_Store|\.pyc$)/.test(s) });
  if (!existsSync(join(target, 'SKILL.md'))) { console.error('copy failed: no SKILL.md in ' + target); process.exit(1); }
  console.log(`${target}\nInstalled. Next: node "${join(target, 'scripts', 'gym.mjs')}" setup   then   selftest. Start a new ${app} session so the skill loads.`);
}

// ------------------------------------------------------------------ main
const cmd = process.argv[2];
const pos = positional();
if (cmd === 'install') install();
else if (cmd === 'setup') setup();
else if (cmd === 'doctor') { const ok = printRows(check()); console.log(ok ? 'All set' : 'Run  node gym.mjs setup'); }
else if (cmd === 'selftest') await selftest();
else if (cmd === 'get' || cmd === 'song') {
  if (pos.length < 2) { console.error(`usage: node gym.mjs ${cmd} <${cmd === 'get' ? 'video file or YouTube URL' : 'audio file or URL'}> <project>`); process.exit(1); }
  const src = /^https?:\/\//i.test(pos[0]) ? pos[0] : resolve(pos[0]); const P = needProject(pos[1], cmd);
  if (!/^https?:\/\//i.test(src) && !existsSync(src)) { console.error(`not found: ${src}`); process.exit(1); }
  if (cmd === 'get') py('get.py', [src, P, ...passOpts(['from', 'to'])]);
  else py('song.py', [src, P, ...passOpts(['length', 'start'])]);
}
else if (['look', 'plan', 'matte', 'render', 'mix', 'check', 'build'].includes(cmd)) {
  const P = needProject(pos[0], cmd);
  if (cmd === 'look') py('look.py', [P, ...pos.slice(1), ...passOpts(['shots', 'render'])]);
  else if (cmd === 'plan') py('plan.py', [P, ...passOpts(['shots', 'word']), ...passFlags(['force'])]);
  else if (cmd === 'matte') stepMatte(P, pos.slice(1));
  else if (cmd === 'render') stepRender(P);
  else if (cmd === 'mix') stepMix(P);
  else if (cmd === 'check') stepCheck(P);
  else { if (matteNeeded(P)) stepMatte(P); stepRender(P); stepMix(P); stepCheck(P); }
}
else console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 18).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
