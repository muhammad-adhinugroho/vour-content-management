#!/usr/bin/env node
// Lightbox: one entry point, the same on Windows, macOS and Linux (no shell scripts).  node lb.mjs <command> <video dir> [options]
//   setup                      private Python + packages, speech model, person cut-out model, renderer
//   doctor                     what's there and what's missing
//   selftest [--vertical]      a 5 s sample with a face through every part of the pipeline (prints SELFTEST OK)
//   new <dir> [take]           make <dir>/raw work out comp (and copy the take to raw/take.mp4)
//   words <dir> [--lang en]    transcribe the raw take -> work/take_words.txt (to choose the lines)
//   cut <dir>                  work/clip.json -> work/clip.mp4, voice.wav, words.json (pauses tightened, words on the waveform)
//   frame <dir> [--head --top --x]   9:16, locked on the face -> work/aroll.mp4
//   matte <dir> s-e [s-e ...]  cut the person out for the behind-the-head beats
//   sprites <dir>              work/sprites.json -> playing tiles
//   shots <dir>                work/shots.json -> the user's screen recordings, cut to the seconds they play
//   kit logos|props|lines ...  the asset kit: logos a line names, 3D objects, the text on a screenshot
//   build <dir>                comp/scenes.js + work/ -> comp/index.html
//   look <dir> 1.2,3.4,...     stills, side by side -> work/look.jpg
//   render <dir>               comp -> work/scenes.mp4
//   mix <dir> [--music f|none] [--music-db -23] [--sfx full|soft|none]   -> work/mix.wav
//   final <dir> [name] [mix options]   build + cues + mix + render -> out/<name>.mp4
//   colour <dir> <video> [s s s]   proves the camera colour is untouched
//   sheet <dir> [video]        1 fps contact sheet -> work/sheet.jpg
// Tools live in ~/.lightbox (LB_HOME). Override: LB_PY, LB_FFMPEG_DIR, LB_CHROME.
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const S = path.dirname(fileURLToPath(import.meta.url)), SK = path.dirname(S), HOME = os.homedir(), WIN = process.platform === 'win32', MAC = process.platform === 'darwin', exe = (n) => n + (WIN ? '.exe' : '');
const HF = 'hyperframes@0.10.0';       // pinned: an unpinned npx broke on 2026-11-30 when 0.10.1 was announced before it could be downloaded
const DATA = process.env.LB_HOME || path.join(HOME, '.lightbox'), VENV = path.join(DATA, 'venv'), VPY = path.join(VENV, WIN ? 'Scripts' : 'bin', exe('python'));
const PKG = ['numpy', 'opencv-python-headless', 'pillow', 'soundfile', 'faster-whisper'];
const LA = process.env.LOCALAPPDATA || path.join(HOME, 'AppData', 'Local'), PF = process.env.ProgramFiles || 'C:\\Program Files';
const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
const subdirs = (d) => { try { return fs.readdirSync(d).map((n) => path.join(d, n)).filter((p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } }); } catch { return []; } };
const which = (n) => { for (const d of (process.env.PATH || process.env.Path || '').split(path.delimiter)) if (d) for (const e of WIN ? ['.exe', '.cmd', ''] : ['']) { const p = path.join(d.replace(/^"|"$/g, ''), n + e); if (isFile(p)) return p; } return null; };
function ffDirs() {
  const d = [process.env.LB_FFMPEG_DIR, path.join(DATA, 'bin'), path.join(HOME, '.eclipse', 'bin'), path.join(HOME, '.graphite', 'bin')];
  // winget's Gyan.FFmpeg unpacks to Packages\Gyan.FFmpeg_...\ffmpeg-<ver>-full_build\bin (PATH only updates in a NEW terminal)
  if (WIN) { d.push(path.join(LA, 'Microsoft', 'WinGet', 'Links')); for (const p of subdirs(path.join(LA, 'Microsoft', 'WinGet', 'Packages')).filter((x) => /ffmpeg/i.test(path.basename(x)))) for (const q of subdirs(p)) d.push(path.join(q, 'bin'));
    d.push('C:\\ffmpeg\\bin', path.join(PF, 'ffmpeg', 'bin'), path.join(process.env.ProgramData || 'C:\\ProgramData', 'chocolatey', 'bin'), path.join(HOME, 'scoop', 'shims')); }
  else { d.push('/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/snap/bin'); for (const x of subdirs(path.join(HOME, 'Desktop'))) d.push(path.join(x, 'bin')); }
  return d.filter(Boolean);
}
const both = (d) => isFile(path.join(d, exe('ffmpeg'))) && isFile(path.join(d, exe('ffprobe')));
const FFD = [which('ffmpeg') && path.dirname(which('ffmpeg')), ...ffDirs()].find((d) => d && both(d)) || null, FF = FFD && path.join(FFD, exe('ffmpeg'));
// Windows spells it "Path": one key only, or the child may get the old value
const env = { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', LB_HF: HF, LB_NODE: process.execPath };
{ const ks = Object.keys(env).filter((k) => k.toLowerCase() === 'path'), k0 = ks[0] || 'PATH', old = ks.length ? env[k0] : ''; for (const k of ks) delete env[k]; env[k0] = [FFD, old].filter(Boolean).join(path.delimiter); }
if (FF) { env.LB_FFMPEG = FF; env.LB_FFPROBE = path.join(FFD, exe('ffprobe')); }
const NPX = [path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npx-cli.js'), path.join(path.dirname(process.execPath), '..', 'lib', 'node_modules', 'npm', 'bin', 'npx-cli.js'), path.join(path.dirname(process.execPath), '..', 'node_modules', 'npm', 'bin', 'npx-cli.js')].find(isFile);
if (NPX) env.LB_NPX = NPX;
const hint = (w) => ({ ffmpeg: WIN ? 'winget install Gyan.FFmpeg' : MAC ? 'brew install ffmpeg' : 'sudo apt install ffmpeg', python: WIN ? 'winget install Python.Python.3.12' : MAC ? 'brew install python@3.12  (or the installer from python.org)' : 'sudo apt install python3 python3-venv', node: WIN ? 'winget install OpenJS.NodeJS.LTS' : MAC ? 'brew install node' : 'sudo apt install nodejs npm' })[w];
const findPy = () => [process.env.LB_PY, VPY].find((p) => p && fs.existsSync(p)) || null;
const pyReady = () => { const p = findPy(); return p && spawnSync(p, ['-X', 'utf8', '-c', 'import numpy, cv2, PIL, soundfile, faster_whisper'], { env }).status === 0 ? p : null; };
// a Python 3.10-3.13 to make the venv from (faster-whisper's wheels stop at 3.13); the Windows Store "python" stub is skipped
function basePython() {
  const c = WIN ? [['py', '-3.12'], ['py', '-3.11'], ['py', '-3.13'], ['py', '-3.10'], ['py', '-3'], ['python'], ['python3']] : [['python3.12'], ['python3.11'], ['python3.13'], ['python3.10'], ['python3'], ['python']];
  if (process.env.LB_BASE_PY) c.unshift([process.env.LB_BASE_PY]);
  if (WIN) for (const v of ['312', '311', '313', '310']) for (const b of [path.join(LA, 'Programs', 'Python'), PF]) c.push([path.join(b, 'Python' + v, 'python.exe')]);
  else for (const b of ['/opt/homebrew/bin', '/usr/local/bin']) for (const v of ['3.12', '3.11', '3.13', '3.10']) c.push([`${b}/python${v}`]);
  for (const x of c) { const r = spawnSync(x[0], [...x.slice(1), '-c', 'import sys, venv; print(sys.version_info[0], sys.version_info[1])'], { encoding: 'utf8' }); if (r.error || r.status !== 0) continue; const [m, n] = (r.stdout || '').trim().split(' ').map(Number); if (m === 3 && n >= 10 && n <= 13) return x; }
  return null;
}
function run(c, a, o = {}) { const r = spawnSync(c, a, { stdio: 'inherit', env, ...o }); if (r.error) { console.error(`could not start ${c}: ${r.error.message}`); process.exit(1); } if (r.status !== 0 && !o.allowFail) { console.error('\nfailed:', path.basename(c), a.slice(0, 6).join(' ')); process.exit(r.status || 1); } return r; }
const py = (f, a, o) => { const P = findPy(); if (!P) { console.error('run  node lb.mjs setup  first'); process.exit(1); } return run(P, ['-X', 'utf8', path.join(S, f), ...a], o); };
const node = (f, a) => run(process.execPath, [path.join(S, f), ...a]);
function hf(a, o = {}) {
  if (NPX) return run(process.execPath, [NPX, '-y', HF, ...a], o);
  const q = (s) => (WIN ? `"${String(s).replace(/"/g, '""')}"` : `'${String(s).replace(/'/g, "'\\''")}'`);      // last resort: npx through the shell, every argument quoted
  return run([WIN ? 'npx.cmd' : 'npx', '-y', HF, ...a].map(q).join(' '), [], { shell: true, ...o });
}
const ff = (a) => { if (!FF) { console.error(`ffmpeg not found: ${hint('ffmpeg')}  (then open a NEW terminal)`); process.exit(1); } return run(FF, ['-hide_banner', '-loglevel', 'error', '-y', ...a]); };

function check() {
  const rows = [['node 22+', parseInt(process.versions.node, 10) >= 22 && process.version, hint('node')], ['ffmpeg + ffprobe', FF, hint('ffmpeg')], ['python + packages', pyReady(), findPy() ? 'node lb.mjs setup' : `node lb.mjs setup   (needs Python 3.10-3.13: ${hint('python')})`], ['npx (HyperFrames)', NPX || which('npx'), hint('node')]];
  for (const [n, f] of [['fonts', 'assets/fonts/InterTight-Var.woff2'], ['three.js + gsap', 'assets/vendor/three.module.js'], ['face model', 'assets/models/face_detection_yunet_2023mar.onnx'], ['logos, 3D objects, windows', '../../../asset-kit/tech.mjs']]) rows.push([n, isFile(path.join(fs.realpathSync(SK), ...f.split('/'))) && 'in the skill', 'install the skill again (files missing)']);
  return rows;
}
function doctor() { let ok = true; for (const [n, v, fix] of check()) { console.log(`  ${v ? 'OK     ' : 'MISSING'} ${n}  ${v || ''}${v ? '' : `\n          fix: ${fix}`}`); if (!v) ok = false; } return ok; }
function setup() {
  console.log(`Lightbox setup (${process.platform}, tools in ${DATA})`); fs.mkdirSync(DATA, { recursive: true });
  if (!pyReady()) {
    if (!fs.existsSync(VPY)) { const base = basePython(); if (!base) { doctor(); console.log(`  MISSING python 3.10-3.13\n          fix: ${hint('python')}`); process.exit(1); } console.log(`  making a private Python in ${VENV} (from ${base.join(' ')})`); run(base[0], [...base.slice(1), '-m', 'venv', VENV]); }
    console.log(`  installing ${PKG.join(', ')} (a few minutes the first time)`);
    run(VPY, ['-m', 'pip', 'install', '--disable-pip-version-check', '-q', '--upgrade', 'pip']); run(VPY, ['-m', 'pip', 'install', '--disable-pip-version-check', '-q', ...PKG]);
  }
  console.log('  speech model (faster-whisper small.en, ~480 MB once)');
  run(findPy(), ['-X', 'utf8', '-c', "from faster_whisper import WhisperModel; m = WhisperModel('small.en', device='cpu', compute_type='int8'); list(m.transcribe(__import__('numpy').zeros(16000, 'float32'))[0]); print('  model ready')"]);
  if (NPX || which('npx')) {
    const tmp = path.join(DATA, 'hf'); fs.mkdirSync(tmp, { recursive: true });
    console.log(`  renderer (${HF} + its Chrome, ~200 MB once)`); hf(['browser', 'ensure'], { cwd: tmp });
    console.log('  person cut-out model (~170 MB once)'); run(findPy(), ['-X', 'utf8', '-c', 'import sys,numpy as np,cv2; cv2.imencode(".png",np.full((320,320,3),128,np.uint8))[1].tofile(sys.argv[1])', path.join(tmp, 'p.png')]);
    hf(['remove-background', path.join(tmp, 'p.png'), '-o', path.join(tmp, 'q.png')], { cwd: tmp, stdio: 'ignore', allowFail: true });
  }
  const ok = doctor(); console.log(ok ? 'All set' : 'Fix the MISSING lines, then run setup again.'); return ok;
}
function look(dir, at) { const o = path.join(dir, 'work', 'look'); fs.rmSync(o, { recursive: true, force: true }); hf(['snapshot', '--at', at, '-o', o, '--no-end'], { cwd: path.join(dir, 'comp'), stdio: ['ignore', 'ignore', 'inherit'] });
  const f = fs.readdirSync(o).filter((x) => /^frame-.*png$/.test(x)).sort().map((x) => path.join(o, x)); ff([...f.flatMap((x) => ['-i', x]), '-filter_complex', f.map((_, i) => `[${i}]scale=480:-1[p${i}]`).join(';') + ';' + f.map((_, i) => `[p${i}]`).join('') + (f.length > 1 ? `hstack=inputs=${f.length}` : 'null'), path.join(dir, 'work', 'look.jpg')]); console.log('work/look.jpg', f.length, 'stills'); }
function final(dir, rest) { const name = rest[0] && !rest[0].startsWith('--') ? rest.shift() : 'lightbox'; node('build.mjs', [dir]); node('cues.mjs', [dir]); py('mix.py', [dir, ...rest]);
  hf(['render', '-o', path.join(dir, 'work', 'scenes.mp4'), '-q', 'delivery', '--quiet'], { cwd: path.join(dir, 'comp') }); fs.mkdirSync(path.join(dir, 'out'), { recursive: true }); const o = path.join(dir, 'out', name + '.mp4');
  ff(['-i', path.join(dir, 'work', 'scenes.mp4'), '-i', path.join(dir, 'work', 'mix.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', '-shortest', o]); console.log('wrote', o); }
function mk(dir) { for (const s of ['raw', 'work', 'out', 'comp/assets']) fs.mkdirSync(path.join(dir, s), { recursive: true }); }
// a talking take made here: a marble bust (CC0) moving in front of a coloured wall, 1280x720 at 25 fps; --vertical: 1080x1920 at 60
const BUST = ['import sys, subprocess, numpy as np, cv2', 'ff, art, out, snd, w, h, fps = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], int(sys.argv[5]), int(sys.argv[6]), int(sys.argv[7])',
  'b = cv2.imdecode(np.fromfile(art, np.uint8), cv2.IMREAD_UNCHANGED); k = (0.8 if w > h else 0.55) * h / b.shape[0]; b = cv2.resize(b, None, fx=k, fy=k, interpolation=cv2.INTER_AREA).astype(np.float32); H, W = b.shape[:2]; a = b[..., 3:] / 255',
  "p = subprocess.Popen([ff, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{w}x{h}', '-r', str(fps), '-i', '-', '-i', snd, '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:v', 'libx264', '-crf', '10', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', out], stdin=subprocess.PIPE)",
  'for i in range(int(7 * fps)):', '    f = np.full((h, w, 3), (150, 158, 168), np.uint8); x = (w - W) // 2 + int(w * .01 * np.sin(i / fps * 2)); y = h - H; f[y:, x:x + W] = (b[..., :3] * a * np.array([.86, .95, 1.0]) + f[y:, x:x + W] * (1 - a)).astype(np.uint8); p.stdin.write(f.tobytes())', 'p.stdin.close(); sys.exit(p.wait())'].join('\n');
function selftest(vert) {
  if (!doctor()) { console.error('run  node lb.mjs setup  first'); process.exit(1); }
  const dir = path.join(DATA, 'selftest'), J = (...p) => path.join(dir, ...p); fs.rmSync(dir, { recursive: true, force: true }); mk(dir); const w = (f, x) => fs.writeFileSync(J(f), JSON.stringify(x), 'utf8');
  console.log(`selftest in ${dir} (about 2 minutes on a fast computer)`);
  // "speech": a tone with two long pauses, so the cut has something to tighten
  ff(['-f', 'lavfi', '-i', "aevalsrc='0.25*sin(2*PI*180*t)*(between(t,0.2,2.6)+between(t,3.4,6.6))':s=48000:d=7", '-ac', '1', J('raw', 'tone.wav')]);
  run(findPy(), ['-X', 'utf8', '-c', BUST, FF, path.join(SK, 'assets', 'test', 'bust.webp'), J('raw', 'take.mp4'), J('raw', 'tone.wav'), ...(vert ? ['1080', '1920', '60'] : ['1280', '720', '25'])]);
  w('work/clip.json', { title: 'selftest', src: 'raw/take.mp4', segments: [[0.1, 6.7]] }); py('cut.py', [dir]);
  w('work/words.json', { words: ['Say', 'it', 'once.', 'Then', 'show', 'it.', 'Two', 'minutes.', 'Not', 'two', 'hours.'].map((x, i) => ({ w: x, s: 0.1 + i * 0.4, e: 0.45 + i * 0.4 })) });
  py('frame.py', [dir]); py('matte.py', [dir, '0.9-2.3']);
  w('work/sprites.json', { bust: { src: 'work/aroll.mp4', t: 0.2, x: 0.5 } }); py('sprites.py', [dir]);
  fs.copyFileSync(path.join(SK, 'examples', 'face-mini', 'scenes.js'), J('comp', 'scenes.js')); node('build.mjs', [dir]); look(dir, '0.8,1.9,3.2,4.8'); final(dir, ['selftest', '--music', 'none']);
  const o = J('out', 'selftest.mp4'); if (!fs.existsSync(o)) { console.error('SELFTEST FAILED: no video'); process.exit(1); }
  const cues = JSON.parse(fs.readFileSync(J('work', 'cues.json'), 'utf8')).length; if (cues < 5) { console.error('SELFTEST FAILED: the sounds were not read from the page'); process.exit(1); }
  const r = py('colour.py', [dir, o, '0.5', '1.6', '--max', '3'], { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', allowFail: true }); console.log((r.stdout + r.stderr).trim().split('\n').pop());
  if (r.status !== 0) { console.error('SELFTEST FAILED: the colour moved\n' + r.stdout + r.stderr); process.exit(1); }
  console.log(`SELFTEST OK  (${cues} sounds, ${o})`);
}
const [cmd, dArg, ...rest] = process.argv.slice(2); const dir = dArg ? path.resolve(dArg) : null;
if (cmd === 'kit') { run(process.execPath, [path.join(S, '..', '..', '..', '..', 'asset-kit', 'kit.mjs'), ...process.argv.slice(3)]); process.exit(0); }
switch (cmd) {
  case 'setup': process.exit(setup() ? 0 : 1); case 'doctor': process.exit(doctor() ? (console.log('All set'), 0) : 1); case 'selftest': selftest(process.argv.includes('--vertical')); break;
  case 'new': mk(dir); if (rest[0]) fs.copyFileSync(path.resolve(rest[0]), path.join(dir, 'raw', 'take.mp4'), fs.constants.COPYFILE_FICLONE); if (!fs.existsSync(path.join(dir, 'comp', 'scenes.js'))) fs.copyFileSync(path.join(SK, 'template', 'scenes.starter.js'), path.join(dir, 'comp', 'scenes.js')); console.log(dir); break;
  case 'words': py('words.py', [dir, ...rest]); break; case 'colour': py('colour.py', [dir, ...rest]); break; case 'cut': py('cut.py', [dir]); fs.rmSync(path.join(dir, 'work', 'words_raw.json'), { force: true }); py('snap.py', [dir]); break;
  case 'frame': py('frame.py', [dir, ...rest]); break; case 'matte': py('matte.py', [dir, ...rest]); break; case 'sprites': py('sprites.py', [dir]); break; case 'shots': node('shots.mjs', [dir]); break;
  case 'build': node('build.mjs', [dir]); break; case 'look': look(dir, rest[0] || '1,5,10'); break; case 'cues': node('cues.mjs', [dir]); break;
  case 'render': hf(['render', '-o', path.join(dir, 'work', 'scenes.mp4'), '-q', 'delivery', '--quiet'], { cwd: path.join(dir, 'comp') }); break;
  case 'mix': node('cues.mjs', [dir]); py('mix.py', [dir, ...rest]); break; case 'final': final(dir, rest); break;
  case 'sheet': { const v = rest[0] || path.join(dir, 'work', 'scenes.mp4'); ff(['-i', v, '-vf', 'fps=1,scale=180:-1,tile=15x6', '-frames:v', '1', path.join(dir, 'work', 'sheet.jpg')]); console.log('work/sheet.jpg'); break; }
  default: console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 21).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
}
