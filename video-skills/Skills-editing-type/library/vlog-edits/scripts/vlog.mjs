#!/usr/bin/env node
// Vlog Edits CLI: one entry point that works the same on Windows, macOS and Linux (no shell scripts, no Mac-only tools).
//   node vlog.mjs install --app <claude|codex|antigravity|gemini|opencode|cursor|agents>   copy this skill where your AI app reads skills
//   node vlog.mjs setup                         private Python + packages + cut-out model (prints "All set")
//   node vlog.mjs doctor | selftest             what's missing | an 8-second test edit end to end (prints SELFTEST OK)
//   node vlog.mjs get    <video file | YouTube / Drive / direct link> <project>     proxy + shots + contact sheets
//   node vlog.mjs look   <project> <from-to> [--every 0.25]                        a finer sheet of one stretch of the source
//   node vlog.mjs song   <song file | link | ncs.io page> <project> [--length 18] [--start s] [--drop s]   beats + best section
//   node vlog.mjs plan   <project> --picks 12.4*,55,... --title "ONE DAY|TWO WHEELS" --place SINGAPORE [--titles "..@9.6"] [--sub "JUST HIT"]
//   node vlog.mjs matte  <project> [from-to ...]      person cut-outs for the white flash and the place name
//   node vlog.mjs render <project> [--frames 10,40]   work/picture.mp4 (or stills of a few frames)
//   node vlog.mjs mix    <project>                    music + sound kit, -14 LUFS -> out/final.mp4 + out/final_720p.mp4
//   node vlog.mjs check  <project>                    guardrails -> out/check.md + out/sheet.jpg
// Tools live in ~/.vlog-edits (VLOG_HOME): venv/, models/. Override: VLOG_PY, VLOG_FFMPEG_DIR.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, cpSync, rmSync, readdirSync, statSync, renameSync } from 'node:fs';
import { join, dirname, basename, delimiter, resolve, relative, isAbsolute } from 'node:path';
import { homedir, platform } from 'node:os';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILL = dirname(HERE);
const WIN = platform() === 'win32';
const MAC = platform() === 'darwin';
const HOME = homedir();
const DATA = process.env.VLOG_HOME || join(HOME, '.vlog-edits');
const VENV = join(DATA, 'venv');
const PY_PACKAGES = ['numpy', 'opencv-python-headless', 'pillow', 'onnxruntime', 'soundfile', 'yt-dlp', 'imageio-ffmpeg'];
const MODELS = [
  ['rvm_mobilenetv3_fp32.onnx', 'https://github.com/PeterL1n/RobustVideoMatting/releases/download/v1.0.0/rvm_mobilenetv3_fp32.onnx', 14975696],
  ['isnet.onnx', 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx', 178648008], // only if RVM can't be had
];
const exe = (n) => n + (WIN ? '.exe' : '');
const isRoot = () => typeof process.getuid === 'function' && process.getuid() === 0;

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
  if (process.env.VLOG_FFMPEG_DIR) d.push(process.env.VLOG_FFMPEG_DIR);
  d.push(join(DATA, 'bin'));
  if (WIN) {
    const la = process.env.LOCALAPPDATA || join(HOME, 'AppData', 'Local');
    d.push(join(la, 'Microsoft', 'WinGet', 'Links'));
    // winget's Gyan.FFmpeg unpacks to Packages\Gyan.FFmpeg_...\ffmpeg-<ver>-full_build\bin (PATH only updates in a NEW terminal)
    for (const pkg of subdirs(join(la, 'Microsoft', 'WinGet', 'Packages')).filter((p) => /ffmpeg/i.test(basename(p))))
      for (const b of subdirs(pkg)) d.push(join(b, 'bin'));
    d.push('C:\\ffmpeg\\bin', join(process.env.ProgramFiles || 'C:\\Program Files', 'ffmpeg', 'bin'),
      join(process.env.ProgramData || 'C:\\ProgramData', 'chocolatey', 'bin'), join(HOME, 'scoop', 'shims'));
  } else d.push('/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/snap/bin');
  return d;
}
let bundledFF; // the static ffmpeg inside the private Python (imageio-ffmpeg), for computers that can't install one
function bundledFfmpeg() {
  if (bundledFF !== undefined) return bundledFF;
  bundledFF = null; const p = python(true);
  if (p) {
    const r = spawnSync(p, ['-X', 'utf8', '-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'], { encoding: 'utf8' });
    const f = (r.stdout || '').trim(); if (r.status === 0 && f && existsSync(f)) bundledFF = f;
  }
  return bundledFF;
}
function ffbin(name, quiet = false) {
  const onPath = which(name);
  if (onPath) return onPath;
  for (const d of ffDirs()) { const p = join(d, exe(name)); if (existsSync(p)) return p; }
  if (name === 'ffmpeg' && bundledFfmpeg()) return bundledFfmpeg();
  if (quiet) return null;
  console.error(`${name} not found. Install it: ${installHint('ffmpeg')}  (then open a NEW terminal), or run setup (it can use a bundled ffmpeg)`);
  process.exit(1);
}
function installHint(what) {
  const apt = isRoot() ? 'apt-get' : 'sudo apt-get';
  const h = {
    ffmpeg: WIN ? 'winget install Gyan.FFmpeg' : MAC ? 'brew install ffmpeg' : `${apt} install -y ffmpeg`,
    python: WIN ? 'winget install Python.Python.3.12' : MAC ? 'brew install python@3.12  (or the installer from python.org)' : `${apt} install -y python3 python3-venv python3-pip`,
    node: WIN ? 'winget install OpenJS.NodeJS.LTS' : MAC ? 'brew install node' : `${apt} install -y nodejs`,
  };
  return h[what];
}
const venvPython = () => join(VENV, WIN ? 'Scripts' : 'bin', exe('python'));
function python(quiet = false) {
  if (process.env.VLOG_PY && existsSync(process.env.VLOG_PY)) return process.env.VLOG_PY;
  if (existsSync(venvPython())) return venvPython();
  if (quiet) return null;
  console.error('No Vlog Edits Python yet: run  node vlog.mjs setup'); process.exit(1);
}
// a Python 3.10-3.13 to make the venv from; the Windows Store "python" stub is skipped
function basePython() {
  const cands = WIN
    ? [['py', '-3.12'], ['py', '-3.11'], ['py', '-3.13'], ['py', '-3.10'], ['py', '-3'], ['python'], ['python3']]
    : [['python3.12'], ['python3.11'], ['python3.13'], ['python3.10'], ['python3'], ['/usr/bin/python3'], ['python']];
  if (WIN) { const la = process.env.LOCALAPPDATA || join(HOME, 'AppData', 'Local'); for (const v of ['312', '311', '313', '310']) for (const b of [join(la, 'Programs', 'Python'), process.env.ProgramFiles || 'C:\\Program Files']) cands.push([join(b, `Python${v}`, 'python.exe')]); }
  else for (const b of ['/opt/homebrew/bin', '/usr/local/bin']) for (const v of ['3.12', '3.11', '3.13', '3.10']) cands.push([`${b}/python${v}`]);
  for (const c of cands) {
    const r = spawnSync(c[0], [...c.slice(1), '-c', 'import sys, venv, ensurepip; print(sys.version_info[0], sys.version_info[1])'], { encoding: 'utf8' });
    if (r.error || r.status !== 0) continue;
    const [maj, min] = (r.stdout || '').trim().split(' ').map(Number);
    if (maj === 3 && min >= 10 && min <= 13) return c;
  }
  return null;
}

// ------------------------------------------------------------------ running things
function toolEnv() {
  const env = { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', VLOG_HOME: DATA };
  const ff = ffbin('ffmpeg', true); const fp = ffbin('ffprobe', true);
  if (ff) env.VLOG_FFMPEG = ff;
  if (fp) env.VLOG_FFPROBE = fp;
  // Windows spells it "Path": keep ONE key with the original spelling, or the child may get the old value
  const keys = Object.keys(env).filter((k) => k.toUpperCase() === 'PATH');
  const key = keys[0] || 'PATH'; const old = keys.length ? env[key] : '';
  for (const k of keys) delete env[k];
  env[key] = [...new Set([ff, fp].filter(Boolean).map(dirname)), dirname(process.execPath), old].filter(Boolean).join(delimiter);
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
function py(script, args, opts = {}) { return run(python(), ['-X', 'utf8', '-I', join(HERE, script), ...args], { env: toolEnv(), ...opts }); }
function need(n, usage) { if (process.argv.length < 3 + n) { console.error('usage: node vlog.mjs ' + usage); process.exit(1); } }

// ------------------------------------------------------------------ install / setup / doctor
const APPS = {
  claude: ['.claude', 'skills'], codex: ['.agents', 'skills'], antigravity: ['.agents', 'skills'], agents: ['.agents', 'skills'],
  gemini: ['.gemini', 'skills'], opencode: ['.config', 'opencode', 'skills'], cursor: ['.cursor', 'skills'],
};
function install() {
  const i = process.argv.indexOf('--app'); const app = i > 0 ? (process.argv[i + 1] || '').toLowerCase() : '';
  if (!APPS[app]) {
    console.log('Where should the skill go? node vlog.mjs install --app <name>');
    for (const [k, v] of Object.entries(APPS)) console.log(`  ${k.padEnd(12)} ${join(HOME, ...v, 'vlog-edits')}`);
    console.log('  (codex, antigravity and agents share ~/.agents/skills, which Codex, Antigravity, Gemini CLI, OpenCode and Cursor all read)');
    process.exit(1);
  }
  const target = join(HOME, ...APPS[app], 'vlog-edits');
  const rel = relative(resolve(target), resolve(SKILL));
  if (resolve(target) === resolve(SKILL)) { console.log(`${target}\nInstalled (already there)`); return; }
  if (existsSync(target)) {
    const d = new Date(); const z = (n) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}`;
    let backup = join(HOME, 'skill-backups', `vlog-edits-${stamp}`); let n = 2;
    while (existsSync(backup)) backup = join(HOME, 'skill-backups', `vlog-edits-${stamp}-${n++}`);
    mkdirSync(dirname(backup), { recursive: true });
    if (!rel.startsWith('..') && !isAbsolute(rel)) { console.error('The skill is running from inside the target folder: unzip it somewhere else first.'); process.exit(1); }
    try { renameSync(target, backup); } catch { cpSync(target, backup, { recursive: true }); rmSync(target, { recursive: true, force: true }); }
    console.log(`  old copy moved out of the skills folder to ${backup}`);
  }
  mkdirSync(dirname(target), { recursive: true });
  cpSync(SKILL, target, { recursive: true, filter: (s) => !/(__pycache__|\.DS_Store|\.pyc)$/.test(s) });
  console.log(`${target}\nInstalled. Next: node "${join(target, 'scripts', 'vlog.mjs')}" setup`);
}
function check() {
  const rows = []; const nodeMajor = parseInt(process.versions.node.split('.')[0], 10);
  rows.push(['node 18+', nodeMajor >= 18, `node ${process.version}`, installHint('node')]);
  const p = python(true); let ok = false, msg = 'not made yet (setup makes it)';
  if (p) {
    const r = spawnSync(p, ['-X', 'utf8', '-c', 'import numpy, cv2, PIL, onnxruntime, soundfile, yt_dlp, imageio_ffmpeg; print("ok")'], { encoding: 'utf8' });
    ok = (r.stdout || '').trim().endsWith('ok'); msg = ok ? p : `${p}: packages missing (run setup)`;
  }
  rows.push(['python + packages', ok, msg, 'node vlog.mjs setup']);
  const ff = ffbin('ffmpeg', true);
  rows.push(['ffmpeg', !!ff, ff ? (ff === bundledFF ? `${ff} (bundled; ${installHint('ffmpeg')} gives a faster one)` : ff) : '', installHint('ffmpeg')]);
  const m = MODELS.map(([n, , size]) => [n, join(DATA, 'models', n), size]).find(([, f, size]) => existsSync(f) && statSync(f).size === size);
  rows.push(['cut-out model', !!m, m ? m[1] : '', 'node vlog.mjs setup']);
  return rows;
}
function printRows(rows) { for (const [n, ok, info, fix] of rows) console.log(`  ${ok ? 'OK     ' : 'MISSING'} ${n}${info ? '  ' + info : ''}${ok ? '' : `\n          fix: ${fix}`}`); return rows.every((r) => r[1]); }
function download(url, file, size) {
  const r = run(python(), ['-X', 'utf8', '-c', 'import sys,os,urllib.request; urllib.request.urlretrieve(sys.argv[1], sys.argv[2]+".part"); os.replace(sys.argv[2]+".part", sys.argv[2])', url, file], { env: toolEnv(), allowFail: true });
  return r.status === 0 && existsSync(file) && statSync(file).size === size;
}
function setup() {
  console.log(`Vlog Edits setup (${platform()}, skill in ${SKILL}, tools in ${DATA})`); mkdirSync(join(DATA, 'models'), { recursive: true });
  let rows = check();
  if (!rows.find((r) => r[0] === 'python + packages')[1]) {
    if (!existsSync(venvPython())) {
      const base = basePython();
      if (!base) { printRows(rows); console.log(`  MISSING python 3.10-3.13 with venv\n          fix: ${installHint('python')}`); process.exit(1); }
      console.log(`  making a private Python in ${VENV} (from ${base.join(' ')})`); run(base[0], [...base.slice(1), '-m', 'venv', VENV]);
    }
    console.log(`  installing ${PY_PACKAGES.join(', ')} (a few minutes the first time)`);
    run(venvPython(), ['-m', 'pip', 'install', '--disable-pip-version-check', '-q', '--upgrade', 'pip']);
    run(venvPython(), ['-m', 'pip', 'install', '--disable-pip-version-check', '-q', ...PY_PACKAGES]);
    bundledFF = undefined;
  }
  const [rvm, isnet] = MODELS;
  const have = (m) => existsSync(join(DATA, 'models', m[0])) && statSync(join(DATA, 'models', m[0])).size === m[2];
  if (!have(rvm) && !have(isnet)) {
    console.log(`  downloading the person cut-out model ${rvm[0]} (${(rvm[2] / 1e6).toFixed(0)} MB, once)`);
    if (!download(rvm[1], join(DATA, 'models', rvm[0]), rvm[2])) {
      console.log(`  could not get it; trying ${isnet[0]} instead (${(isnet[2] / 1e6).toFixed(0)} MB)`);
      download(isnet[1], join(DATA, 'models', isnet[0]), isnet[2]);
    }
  }
  const ok = printRows(check());
  if (ok && !which('ffmpeg') && !ffDirs().some((d) => existsSync(join(d, exe('ffmpeg'))))) console.log(`  (using the bundled ffmpeg; for faster renders: ${installHint('ffmpeg')})`);
  console.log(ok ? 'All set' : 'Fix the MISSING lines, then run setup again.'); process.exit(ok ? 0 : 1);
}

// ------------------------------------------------------------------ selftest
function selftest() {
  const t0 = Date.now(); const D = join(DATA, 'selftest'); rmSync(D, { recursive: true, force: true }); mkdirSync(D, { recursive: true });
  const P = join(D, 'project'); const step = (s) => console.log(`\n== ${s}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  step('test media (made in code)'); py('synth.py', [D]);
  step('get'); py('get.py', [join(D, 'test-vlog.mp4'), P]);
  step('song'); py('song.py', [join(D, 'test-beat.wav'), P, '--length', '8']);
  step('plan'); py('plan.py', [P, '--picks', '1.0*,3.2*,6.1*,9.0*,11.5*,4.0*,7.3*,12.4*,2.0*,5.0*,8.0*,10.0*,13.0*', '--title', 'SELF TEST|ONE TAKE', '--place', 'TESTVILLE']);
  step('matte'); py('matte.py', [P]);
  step('render'); py('render.py', [P]);
  step('mix'); py('mix.py', [P]);
  step('check'); py('check.py', [P]);
  const f = join(P, 'out', 'final.mp4');
  const ok = existsSync(f) && statSync(f).size > 100000 && existsSync(join(P, 'out', 'sheet.jpg'));
  console.log(`\n${ok ? 'SELFTEST OK' : 'SELFTEST FAILED'} in ${((Date.now() - t0) / 1000).toFixed(0)} s: ${f}`); process.exit(ok ? 0 : 1);
}

// ------------------------------------------------------------------ main
const cmd = process.argv[2]; const rest = process.argv.slice(3);
if (cmd === 'install') install();
else if (cmd === 'setup') setup();
else if (cmd === 'doctor') { const ok = printRows(check()); console.log(ok ? 'All set' : 'Run setup.'); process.exit(ok ? 0 : 1); }
else if (cmd === 'selftest') selftest();
else if (cmd === 'get') { need(2, 'get <video file | link> <project>'); py('get.py', rest); }
else if (cmd === 'look') { need(2, 'look <project> <from-to> [--every 0.25]'); py('get.py', ['look', ...rest]); }
else if (cmd === 'song') { need(2, 'song <song file | link> <project> [--length 18]'); py('song.py', rest); }
else if (cmd === 'plan') { need(1, 'plan <project> --picks ... --title "A|B" --place NAME'); py('plan.py', rest); }
else if (cmd === 'matte') { need(1, 'matte <project> [from-to ...]'); py('matte.py', rest); }
else if (cmd === 'render') { need(1, 'render <project> [--frames 10,40]'); py('render.py', rest); }
else if (cmd === 'mix') { need(1, 'mix <project>'); py('mix.py', rest); }
else if (cmd === 'check') { need(1, 'check <project>'); py('check.py', rest); }
else {
  console.log(readFileHead()); process.exit(cmd ? 1 : 0);
}
function readFileHead() {
  return ['Vlog Edits. Commands:', '  install --app <claude|codex|antigravity|gemini|opencode|cursor|agents>', '  setup | doctor | selftest',
    '  get <video|link> <project>    look <project> <from-to>    song <song|link> <project> [--length 18]',
    '  plan <project> --picks ... --title "A|B" --place NAME    matte <project>    render <project>    mix <project>    check <project>',
    'Read SKILL.md for the method.'].join('\n');
}
