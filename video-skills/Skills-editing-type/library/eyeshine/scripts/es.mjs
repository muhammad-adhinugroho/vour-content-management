#!/usr/bin/env node
// Eyeshine: one entry point for every step, macOS and Windows.   node es.mjs <command> <project dir> [options]
//   setup                          check / install everything (Blender check, MPFB + MakeHuman assets, Python, voice, assets)
//   new <dir>                      start a story from the template (MILE NINE): script.json, build.py, make_audio.py, overlay.py
//   voice <dir>                    script.json -> data/narration.wav + data/narration.sentences.json (Kokoro, local)
//   words <dir>                    -> data/words.json (every word's time, local Whisper)
//   build <dir> [--draft]          build.py in Blender -> <dir>/scene.blend + data/shots.json
//   stills <dir> 120,480,900       test frames at half size -> review/stills/ (+ review/stills_sheet.jpg)
//   render <dir> [opts]            the whole film, one Blender job, resume-safe -> renders/frames/ (stop any time)
//   progress <dir>                 frames done, seconds per frame, time left
//   sound <dir>                    make_audio.py -> data/mix.wav (sound design under the voice)
//   text <dir> [--check 3,21]      overlay.py -> renders/overlay/ (hook, captions, stamps, end title)
//   final <dir> [--name x]         grade + text + sound -> out/<name>.mp4 and out/<name>_share.mp4
//                                  partial render preview: final <dir> --name x_preview --dur 43.4 --fadeout 0.8 --hold
//   sheet <dir> <subdir> [frames]  contact sheet of rendered frames -> review/sheet.jpg
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPTS = path.dirname(fileURLToPath(import.meta.url));
const SK = path.dirname(SCRIPTS);
const HOME = os.homedir();
const WIN = process.platform === 'win32';
const MAC = process.platform === 'darwin';
const exe = n => n + (WIN ? '.exe' : '');
const EH = process.env.ESHINE_HOME || path.join(HOME, '.cache', 'eyeshine');
const ASSETS = process.env.ESHINE_ASSETS || path.join(EH, 'assets');
const VENV = path.join(EH, 'venv');
const VPY = path.join(VENV, WIN ? 'Scripts' : 'bin', exe('python'));
const UV = path.join(EH, 'bin', exe('uv'));

function which(n) {
  for (const d of (process.env.PATH || '').split(path.delimiter)) for (const e of WIN ? ['.exe', '.cmd', ''] : ['']) {
    const p = path.join(d, n + e);
    try { if (fs.statSync(p).isFile()) return p; } catch { /* not here */ }
  }
  return null;
}
function findFfmpeg() {
  const c = [process.env.ES_FFMPEG, which('ffmpeg'), '/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', 'C:\\ffmpeg\\bin\\ffmpeg.exe',
    path.join(process.env.LOCALAPPDATA || HOME, 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe')];
  return c.find(p => p && fs.existsSync(p)) || null;
}
function findBlender() {
  const c = [process.env.ES_BLENDER, '/Applications/Blender.app/Contents/MacOS/Blender',
    path.join(HOME, 'Applications', 'Blender.app', 'Contents', 'MacOS', 'Blender'), which('blender'), '/snap/bin/blender'];
  if (WIN) for (const pf of [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], 'C:\\Program Files']) {
    const root = pf && path.join(pf, 'Blender Foundation');
    if (root && fs.existsSync(root)) for (const d of fs.readdirSync(root).sort().reverse()) c.push(path.join(root, d, 'blender.exe'));
  }
  return c.find(p => p && fs.existsSync(p)) || null;
}

const FF = findFfmpeg();
const BL = findBlender();
const env = { ...process.env, PYTHONUTF8: '1', ESHINE_SKILL: SK, ESHINE_HOME: EH, ESHINE_ASSETS: ASSETS, BS_ASSETS: ASSETS,
  UV_PYTHON_INSTALL_DIR: path.join(EH, 'python'), UV_CACHE_DIR: path.join(EH, 'uv-cache') };
if (FF) env.PATH = path.dirname(FF) + path.delimiter + (env.PATH || '');

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', env, ...opts });
  if (r.status !== 0) { console.error(`\nfailed: ${path.basename(cmd)} ${args.join(' ')}`); process.exit(r.status || 1); }
}
function capture(cmd, args) { return spawnSync(cmd, args, { encoding: 'utf8', env, maxBuffer: 64 << 20 }); }
function pyOk() { return fs.existsSync(VPY) && capture(VPY, ['-c', 'import numpy, scipy, PIL, soundfile, faster_whisper, kokoro_onnx']).status === 0; }
function py(script, args) {
  if (!pyOk()) { console.error('The Eyeshine Python is not ready: run  node es.mjs setup'); process.exit(1); }
  run(VPY, ['-X', 'utf8', script, ...args]);
}
function blenderNoFactory(args) {   // NOT --factory-startup: MPFB must stay enabled
  if (!BL) { console.error('Blender not found: run  node es.mjs setup'); process.exit(1); }
  run(BL, ['-b', '--python-exit-code', '1', ...args]);   // a Python error in Blender = a failed command
}
function need(dir) { if (!dir) { console.error('give the project folder'); process.exit(1); } return dir; }
async function download(url, out) {
  const r = await fetch(url, { redirect: 'follow' });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.from(await r.arrayBuffer()));
}
function findFile(root, name) {
  for (const e of fs.readdirSync(root, { withFileTypes: true })) {
    const p = path.join(root, e.name);
    if (e.isDirectory()) { const f = findFile(p, name); if (f) return f; } else if (e.name === name) return p;
  }
  return null;
}

async function ensureUv() {
  if (fs.existsSync(UV)) return UV;
  const arch = process.arch === 'arm64' ? 'aarch64' : 'x86_64';
  const target = WIN ? `${arch}-pc-windows-msvc` : MAC ? `${arch}-apple-darwin` : `${arch}-unknown-linux-gnu`;
  const ext = WIN ? 'zip' : 'tar.gz';
  const tmp = path.join(EH, 'downloads', `uv.${ext}`);
  console.log('  downloading uv (gets a private Python 3.12, no admin rights needed)');
  await download(`https://github.com/astral-sh/uv/releases/latest/download/uv-${target}.${ext}`, tmp);
  const xd = path.join(EH, 'downloads', 'uv-x');
  fs.rmSync(xd, { recursive: true, force: true }); fs.mkdirSync(xd, { recursive: true });
  run(WIN ? 'tar.exe' : 'tar', ['-xf', tmp, '-C', xd]);
  const f = findFile(xd, exe('uv'));
  fs.mkdirSync(path.dirname(UV), { recursive: true });
  fs.copyFileSync(f, UV); if (!WIN) fs.chmodSync(UV, 0o755);
  return UV;
}

async function setup() {
  const say = (k, v, hint) => { console.log(`  ${v ? 'ok     ' : 'MISSING'} ${k}${typeof v === 'string' ? '  ' + v : ''}`); if (!v && hint) console.log('    ' + hint); };
  fs.mkdirSync(EH, { recursive: true });
  let ok = true;
  // 1. ffmpeg
  say('ffmpeg', FF || false, WIN ? 'winget install Gyan.FFmpeg' : MAC ? 'brew install ffmpeg' : 'sudo apt install ffmpeg');
  ok = ok && !!FF;
  // 2. Blender 5.x
  let bv = null;
  if (BL) { const r = capture(BL, ['-b', '--factory-startup', '--version']); bv = (r.stdout.match(/Blender (\d+)\.(\d+)/) || []).slice(1).map(Number); }
  const bOk = BL && bv && bv.length && bv[0] >= 5;
  say('Blender 5.x', bOk ? `${BL} (${bv.join('.')})` : false,
    WIN ? 'winget install BlenderFoundation.Blender   (or blender.org/download, 5.2 LTS)'
      : 'download Blender 5.2 LTS from https://www.blender.org/download/lts/ and drag it into Applications');
  ok = ok && !!bOk;
  // 3. Python 3.12 + packages (private, via uv)
  if (!pyOk()) {
    try {
      const uv = await ensureUv();
      console.log('  making a private Python in', VENV);
      if (!fs.existsSync(VPY)) run(uv, ['venv', '--python', '3.12', VENV]);
      run(uv, ['pip', 'install', '--python', VPY, '-q', 'numpy', 'scipy', 'soundfile', 'pillow', 'faster-whisper', 'av>=11,<17', 'kokoro-onnx']);   // av 17+ breaks faster-whisper 1.2's audio reader
      spawnSync(uv, ['cache', 'clean'], { stdio: 'ignore', env });   // ~300 MB of wheels no longer needed
    } catch (e) { console.log('    ' + e.message); }
  }
  say('python 3.12 + packages', pyOk() ? VPY : false);
  ok = ok && pyOk();
  // 4. free assets (Poly Haven, BlenderKit, MakeHuman zip): ~1.5 GB the first time
  if (pyOk()) {
    console.log('  free assets (about 1.5 GB the first time) ->', ASSETS);
    const r = spawnSync(VPY, ['-X', 'utf8', path.join(SCRIPTS, 'get_assets.py')], { stdio: 'inherit', env });
    say('assets', r.status === 0 ? ASSETS : false, 'run setup again: downloads resume where they stopped');
    ok = ok && r.status === 0;
  }
  // 5. MPFB (MakeHuman for Blender) + the MakeHuman system assets
  if (bOk) {
    const zip = path.join(EH, 'downloads', 'makehuman_system_assets_cc0.zip');
    const chk = () => capture(BL, ['-b', '--python', path.join(SK, 'blender', 'setup_mpfb.py'), '--', zip]).stdout || '';
    let out = chk();
    if (out.includes('MPFB_MISSING')) {
      console.log('  installing MPFB (MakeHuman for Blender) from extensions.blender.org');
      spawnSync(BL, ['-b', '--online-mode', '-c', 'extension', 'sync'], { stdio: 'inherit', env });
      spawnSync(BL, ['-b', '--online-mode', '-c', 'extension', 'install', 'mpfb', '--enable'], { stdio: 'inherit', env });
      out = chk();
    }
    say('MPFB', out.includes('MPFB_OK'), 'open Blender > Edit > Preferences > Get Extensions, search MPFB, Install');
    say('MakeHuman assets in MPFB', out.includes('PACK_OK'));
    ok = ok && out.includes('MPFB_OK') && out.includes('PACK_OK');
  }
  // 6. the voice + the word-timing model (downloaded once)
  if (pyOk()) {
    const v = spawnSync(VPY, ['-X', 'utf8', path.join(SCRIPTS, 'voice.py'), '--download'], { stdio: 'inherit', env });
    say('voice (Kokoro)', v.status === 0);
    const w = spawnSync(VPY, ['-X', 'utf8', '-c', "from faster_whisper import WhisperModel; WhisperModel('small.en', device='cpu', compute_type='int8'); print('whisper ready')"], { stdio: 'inherit', env });
    say('word timings (Whisper small.en)', w.status === 0);
    ok = ok && v.status === 0 && w.status === 0;
  }
  console.log(ok ? 'All set' : 'Fix the MISSING lines (the command under each), then run setup again.');
  process.exit(ok ? 0 : 1);
}

function progress(dir) {
  const fr = path.join(dir, 'renders', 'frames');
  const done = fs.existsSync(fr) ? fs.readdirSync(fr).filter(f => /^\d{4}\.(png|jpg)$/.test(f) && fs.statSync(path.join(fr, f)).size > 0).length : 0;
  let total = null;
  try { total = JSON.parse(fs.readFileSync(path.join(dir, 'data', 'shots.json'), 'utf8')).end; } catch { /* not built */ }
  const logs = fs.existsSync(path.join(dir, 'logs')) ? fs.readdirSync(path.join(dir, 'logs')).filter(f => f.startsWith('render')).map(f => path.join(dir, 'logs', f)) : [];
  const times = [];
  for (const l of logs) for (const m of fs.readFileSync(l, 'utf8').matchAll(/frame \d+ done in ([\d.]+) s/g)) times.push(+m[1]);
  const recent = times.slice(-30);
  const spf = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : null;
  console.log(`frames ${done}${total ? ' / ' + total : ''}` + (spf ? `, ${spf.toFixed(1)} s a frame` : '') +
    (spf && total ? `, about ${((total - done) * spf / 3600).toFixed(1)} h left` : ''));
}

function sheet(dir, sub, frames) {
  if (!FF) { console.error('no ffmpeg: run setup'); process.exit(1); }
  const src = path.join(dir, sub);
  let files = fs.readdirSync(src).filter(f => /\.(png|jpg)$/.test(f) && fs.statSync(path.join(src, f)).size > 0).sort();
  if (frames) { const want = frames.split(',').map(s => s.padStart(4, '0')); files = files.filter(f => want.includes(f.slice(0, 4))); }
  else if (files.length > 10) { const step = files.length / 10; files = Array.from({ length: 10 }, (_, i) => files[Math.floor(i * step)]); }
  if (!files.length) { console.error('no frames in', src); process.exit(1); }
  const out = path.join(dir, 'review', sub.replace(/[\\/]/g, '_') + '_sheet.jpg');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const args = ['-y', '-loglevel', 'error'];
  files.forEach(f => args.push('-i', path.join(src, f)));
  const fc = files.map((_, i) => `[${i}]scale=270:-1[v${i}]`).join(';') + ';' + files.map((_, i) => `[v${i}]`).join('') + `hstack=${files.length}`;
  run(FF, [...args, '-filter_complex', files.length > 1 ? fc : '[0]scale=270:-1', '-frames:v', '1', out]);
  console.log(out, '(' + files.map(f => f.slice(0, 4)).join(', ') + ')');
}

const [cmd, dirArg, ...rest] = process.argv.slice(2);
const dir = dirArg && !dirArg.startsWith('--') ? path.resolve(dirArg) : null;
switch (cmd) {
  case 'setup': await setup(); break;
  case 'new': {
    need(dir);
    for (const s of ['data', 'renders', 'review', 'out', 'logs']) fs.mkdirSync(path.join(dir, s), { recursive: true });
    for (const f of fs.readdirSync(path.join(SK, 'template'))) {
      const to = path.join(dir, f);
      if (!fs.existsSync(to)) fs.copyFileSync(path.join(SK, 'template', f), to);
    }
    console.log(dir); break;
  }
  case 'voice': py(path.join(SCRIPTS, 'voice.py'), dirArg ? [dir || dirArg, ...rest] : rest); break;
  case 'words': py(path.join(SCRIPTS, 'words.py'), [need(dir), ...rest]); break;
  case 'build': blenderNoFactory(['--python', path.join(need(dir), 'build.py'), ...(rest.length ? ['--', ...rest] : [])]); break;
  case 'stills': {
    need(dir);
    const frames = rest.find(a => /^\d[\d,]*$/.test(a)) || '1';
    const extra = rest.filter(a => a !== frames);
    blenderNoFactory([path.join(dir, 'scene.blend'), '--python', path.join(SK, 'blender', 'stills.py'), '--', '--frames', frames, ...extra]);
    sheet(dir, path.join('review', 'stills'), frames);
    break;
  }
  case 'render': {
    need(dir); fs.mkdirSync(path.join(dir, 'logs'), { recursive: true });
    const fr = path.join(dir, 'renders', 'frames');   // a stopped render leaves an empty placeholder: drop it so it is redone
    if (fs.existsSync(fr)) for (const f of fs.readdirSync(fr)) if (fs.statSync(path.join(fr, f)).size === 0) fs.rmSync(path.join(fr, f));
    const log = fs.openSync(path.join(dir, 'logs', `render_${Date.now()}.log`), 'w');
    const r = spawnSync(BL, ['-b', '--python-exit-code', '1', path.join(dir, 'scene.blend'), '--python', path.join(SK, 'blender', 'render_anim.py'), '--', ...rest],
      { stdio: ['ignore', log, log], env });
    progress(dir); process.exit(r.status || 0);
  }
  case 'progress': progress(need(dir)); break;
  case 'sound': py(path.join(need(dir), 'make_audio.py'), rest); break;
  case 'text': py(path.join(need(dir), 'overlay.py'), rest); break;
  case 'final': py(path.join(SCRIPTS, 'assemble.py'), [need(dir), ...rest]); break;
  case 'sheet': sheet(need(dir), rest[0] || path.join('renders', 'frames'), rest[1]); break;
  default:
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 17).map(l => l.replace(/^\/\/ ?/, '')).join('\n'));
}
