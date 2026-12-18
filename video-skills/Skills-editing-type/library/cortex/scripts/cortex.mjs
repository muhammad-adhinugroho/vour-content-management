#!/usr/bin/env node
// Cortex CLI: one entry point that works the same on Windows, macOS and Linux (no shell scripts, no Mac-only tools).
//   node cortex.mjs setup                         private Python + packages, speech model, cut-out model
//   node cortex.mjs doctor | selftest             what's missing | a 7-second test short with a stand-in speaker, end to end (prints SELFTEST OK)
//   node cortex.mjs new    <video dir>            the folders + a starter plan.json
//   node cortex.mjs listen <video dir> --from-file <video> [--lang en]   every word of the whole take with its time (to pick what to keep)
//   node cortex.mjs take   <video dir> --from-file <video> [--from <s> --to <s> | --keep a-b,c-d]   -> work/take.mp4 + voice.wav + words + face track
//   node cortex.mjs words  <video dir> [--lang en] [--model small.en]   word times again (work/words.txt + work/wave_words.png)
//   node cortex.mjs mattes <video dir> [--force]  cut the speaker out for the plan's open / collage scenes (local model, free)
//   node cortex.mjs find   <video dir> <name> "<words>"   free CC0 / public-domain photos, numbered on a sheet (src/<name>.png)
//   node cortex.mjs get    <video dir> <name> <number> <out>   download one into src/ (and its credit line)
//   node cortex.mjs frames <video dir> <t1,t2,...>   stills to look at (seconds with a dot) -> work/frames.png
//   node cortex.mjs render <video dir> [--workers 2] work/picture.mp4
//   node cortex.mjs mix    <video dir> [--music <file>] [--music-from 0] [--bed-db 13] [--no-bed]
//   node cortex.mjs finish <video dir> [--name Cortex]   out/<name>_9x16.mp4 (-14 LUFS)
// A video dir holds plan.json, src/ (your pictures), work/, out/. Tools live in ~/.cortex (CORTEX_HOME). Override: CORTEX_PY, CORTEX_FFMPEG_DIR.
import { spawnSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, cpSync, readFileSync, writeFileSync, rmSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, dirname, basename, delimiter } from 'node:path';
import { homedir, platform } from 'node:os';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILL = dirname(HERE);
const WIN = platform() === 'win32';
const MAC = platform() === 'darwin';
const HOME = homedir();
// tools home: ~/.cortex; a computer that already has Eclipse or Amethyst set up shares its Python (same packages)
const DATA = process.env.CORTEX_HOME || (() => {
  if (existsSync(join(HOME, '.cortex', 'venv'))) return join(HOME, '.cortex');
  for (const o of ['.eclipse', '.amethyst']) if (existsSync(join(HOME, o, 'venv'))) return join(HOME, o);
  return join(HOME, '.cortex');
})();
const VENV = join(DATA, 'venv');
const HF_VERSION = '0.10.0';   // HyperFrames: only its remove-background (the speaker cut-out) is used
const PY_PACKAGES = ['numpy', 'opencv-python-headless', 'pillow', 'soundfile', 'faster-whisper'];
const exe = (n) => n + (WIN ? '.exe' : '');
const FPS = 30;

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
  if (process.env.CORTEX_FFMPEG_DIR) d.push(process.env.CORTEX_FFMPEG_DIR);
  d.push(join(DATA, 'bin'), join(HOME, '.eclipse', 'bin'), join(HOME, '.amethyst', 'bin'), join(HOME, '.graphite', 'bin'));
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
function ffbin(name, quiet = false) {
  const onPath = which(name);
  if (onPath) return onPath;
  for (const d of ffDirs()) { const p = join(d, exe(name)); if (existsSync(p)) return p; }
  if (quiet) return null;
  console.error(`${name} not found. Install it: ${installHint('ffmpeg')}  (then open a NEW terminal, or set CORTEX_FFMPEG_DIR)`);
  process.exit(1);
}
function installHint(what) {
  return {
    ffmpeg: WIN ? 'winget install Gyan.FFmpeg' : MAC ? 'brew install ffmpeg' : 'sudo apt install ffmpeg',
    python: WIN ? 'winget install Python.Python.3.12' : MAC ? 'brew install python@3.12  (or the installer from python.org)' : 'sudo apt install python3 python3-venv',
    node: WIN ? 'winget install OpenJS.NodeJS.LTS' : MAC ? 'brew install node' : 'sudo apt install nodejs npm',
  }[what];
}
const venvPython = () => join(VENV, WIN ? 'Scripts' : 'bin', exe('python'));
function python(quiet = false) {
  if (process.env.CORTEX_PY && existsSync(process.env.CORTEX_PY)) return process.env.CORTEX_PY;
  if (existsSync(venvPython())) return venvPython();
  if (quiet) return null;
  console.error('No Cortex Python yet: run  node cortex.mjs setup'); process.exit(1);
}
// a Python 3.10-3.13 to make the venv from (faster-whisper's wheels stop at 3.13); the Windows Store "python" stub is skipped
function basePython() {
  const cands = WIN
    ? [['py', '-3.12'], ['py', '-3.11'], ['py', '-3.13'], ['py', '-3.10'], ['py', '-3'], ['python'], ['python3']]
    : [['python3.12'], ['python3.11'], ['python3.13'], ['python3.10'], ['python3'], ['/usr/bin/python3'], ['python']];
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
  for (const c of [join(d, 'node_modules', 'npm', 'bin', 'npx-cli.js'), join(d, '..', 'lib', 'node_modules', 'npm', 'bin', 'npx-cli.js'), join(d, '..', 'node_modules', 'npm', 'bin', 'npx-cli.js')])
    if (existsSync(c)) return [process.execPath, c];
  return null;
}

// ------------------------------------------------------------------ running things
function toolEnv() {
  const dirs = [];
  for (const n of ['ffmpeg', 'ffprobe']) { const p = ffbin(n, true); if (p && !dirs.includes(dirname(p))) dirs.push(dirname(p)); }
  // Windows spells it "Path": keep ONE key with the original spelling, or the child may get the old value
  const env = { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', CORTEX_HOME: DATA };
  const f = ffbin('ffmpeg', true); if (f) env.CORTEX_FFMPEG = f;
  const keys = Object.keys(env).filter((k) => k.toUpperCase() === 'PATH');
  const key = keys[0] || 'PATH'; const old = keys.length ? env[key] : '';
  for (const k of keys) delete env[k];
  env[key] = [...dirs, old].filter(Boolean).join(delimiter);
  return env;
}
function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: opts.capture ? ['ignore', 'pipe', 'pipe'] : 'inherit', shell: false, encoding: 'utf8', maxBuffer: 1 << 28, ...opts });
  if (r.error) { console.error(`could not start ${cmd}: ${r.error.message}`); process.exit(1); }
  if (r.status !== 0 && !opts.allowFail) {
    console.error(`${basename(cmd)} failed (exit ${r.status})`); if (opts.capture) console.error((r.stderr || '') + (r.stdout || ''));
    process.exit(r.status || 1);
  }
  return r;
}
function ff(args) { run(ffbin('ffmpeg'), ['-v', 'error', '-y', ...args]); }
function py(script, args, opts = {}) { return run(python(), ['-X', 'utf8', '-I', join(HERE, script), ...args], { env: toolEnv(), ...opts }); }
function hf(dir, args, opts = {}) {
  const n = npxArgv();
  if (n) return run(n[0], [n[1], '--yes', `hyperframes@${HF_VERSION}`, ...args], { cwd: dir, env: toolEnv(), ...opts });
  const q = (s) => (WIN ? `"${String(s).replace(/"/g, '""')}"` : `'${String(s).replace(/'/g, "'\\''")}'`);
  return run([WIN ? 'npx.cmd' : 'npx', '--yes', `hyperframes@${HF_VERSION}`, ...args].map(q).join(' '), [], { cwd: dir, env: toolEnv(), shell: true, ...opts });
}
function opt(name, def) { const i = process.argv.indexOf(`--${name}`); return i > 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : def; }
function duration(file) { const r = run(ffbin('ffprobe'), ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { capture: true }); return parseFloat(r.stdout); }
function needDir(D, what) { if (!D) { console.error(`${what} needs a video folder: node cortex.mjs ${what} <video dir> ...`); process.exit(1); } }
const W = (D, ...p) => join(D, 'work', ...p);
function readPlan(D) {
  const f = join(D, 'plan.json'); if (!existsSync(f)) { console.error(`no plan: write ${f} (SKILL.md, examples/)`); process.exit(1); }
  try { return JSON.parse(readFileSync(f, 'utf8')); } catch (e) { console.error(`plan.json is not valid JSON: ${e.message}`); process.exit(1); }
}

// ------------------------------------------------------------------ setup / doctor
function check() {
  const rows = []; const nodeMajor = parseInt(process.versions.node.split('.')[0], 10);
  rows.push(['node 20+', nodeMajor >= 20, `node ${process.version}`, installHint('node')]);
  for (const n of ['ffmpeg', 'ffprobe']) { const p = ffbin(n, true); rows.push([n, !!p, p || '', installHint('ffmpeg')]); }
  const p = python(true); let ok = false, msg = 'not made yet (setup makes it)';
  if (p) { const r = spawnSync(p, ['-X', 'utf8', '-c', 'import numpy, cv2, PIL, soundfile, faster_whisper; cv2.FaceDetectorYN; print("ok")'], { encoding: 'utf8' }); ok = (r.stdout || '').trim().endsWith('ok'); msg = ok ? p : `${p}: packages missing (run setup)`; }
  rows.push(['python + packages', ok, msg, 'node cortex.mjs setup']);
  rows.push(['npx (cut-outs)', !!(npxArgv() || which('npx')), npxArgv() ? npxArgv()[1] : which('npx') || '', installHint('node')]);
  return rows;
}
function printRows(rows) { for (const [n, ok, info, fix] of rows) console.log(`  ${ok ? 'OK     ' : 'MISSING'} ${n}${info ? '  ' + info : ''}${ok ? '' : `\n          fix: ${fix}`}`); return rows.every((r) => r[1]); }
function setup() {
  console.log(`Cortex setup (${platform()}, tools in ${DATA})`); mkdirSync(DATA, { recursive: true });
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
  if (!ffbin('ffmpeg', true)) { printRows(check()); console.log('Install ffmpeg with the command above, open a new terminal, then run setup again.'); process.exit(1); }
  console.log('  speech model (faster-whisper small.en, ~480 MB once)');
  run(python(), ['-X', 'utf8', '-c', "from faster_whisper import WhisperModel; m = WhisperModel('small.en', device='cpu', compute_type='int8'); list(m.transcribe(__import__('numpy').zeros(16000, 'float32'))[0]); print('  model ready')"], { env: toolEnv() });
  console.log('  speaker cut-out model (HyperFrames remove-background, ~170 MB once)');
  const tmp = join(DATA, 'hf'); mkdirSync(tmp, { recursive: true });
  const png = join(tmp, 'p.png'); run(python(), ['-X', 'utf8', '-c', 'import sys,numpy as np,cv2; cv2.imencode(".png",np.full((320,320,3),128,np.uint8))[1].tofile(sys.argv[1])', png], { env: toolEnv() });
  const q = join(tmp, 'q.png'); rmSync(q, { force: true }); let rb = null;
  for (let k = 0; k < 4 && !existsSync(q); k++) { if (k) console.log('    the download dropped, trying again'); rb = hf(tmp, ['remove-background', png, '-o', q], { capture: true, allowFail: true }); }
  if (!existsSync(q)) { console.error(((rb.stdout || '') + (rb.stderr || '')).slice(-600)); console.log('  MISSING speaker cut-out model\n          fix: run setup again'); process.exit(1); }
  const ok = printRows(check()); console.log(ok ? 'All set' : 'Fix the MISSING lines, then run setup again.'); process.exit(ok ? 0 : 1);
}

// ------------------------------------------------------------------ the steps
function newVideo(D) {
  for (const d of ['work', 'out', 'src']) mkdirSync(join(D, d), { recursive: true });
  const p = join(D, 'plan.json');
  if (!existsSync(p)) cpSync(join(SKILL, 'examples', 'starter', 'plan.json'), p);
  console.log(`${D} ready. Next: take, then write plan.json (starter there; a full worked plan: ${join(SKILL, 'examples', 'editing-2027', 'plan.json')}).`);
}
function listen(D) {
  const src = opt('from-file'); if (!src || !existsSync(src)) { console.error('listen needs --from-file <your video>'); process.exit(1); }
  mkdirSync(W(D), { recursive: true }); ff(['-i', src, '-vn', '-ar', '16000', '-ac', '1', W(D, 'take16k.wav')]);
  py('words.py', [D, '--wav', 'work/take16k.wav', '--name', 'take', '--lang', opt('lang', 'en'), ...(opt('model') ? ['--model', opt('model')] : [])]);
}
function hdrFilter(src) {   // phones film HDR (HLG / PQ): turn it into normal colour when this ffmpeg can (zscale), else say so
  const r = run(ffbin('ffprobe'), ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=color_transfer', '-of', 'csv=p=0', src], { capture: true, allowFail: true });
  if (!/arib-std-b67|smpte2084/.test(r.stdout || '')) return '';
  const fl = run(ffbin('ffmpeg'), ['-hide_banner', '-filters'], { capture: true, allowFail: true });
  if (/ zscale /.test(fl.stdout || '')) { console.log('HDR take: converted to normal colour (filming with HDR off is closer)'); return 'zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=mobius:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,'; }
  console.log('HDR take and this ffmpeg cannot convert it: the colour will look washed out. Film with HDR off, or use an ffmpeg with zscale.'); return '';
}
function take(D) {
  const src = opt('from-file'); if (!src || !existsSync(src)) { console.error('take needs --from-file <your video>'); process.exit(1); }
  mkdirSync(W(D), { recursive: true });
  const R = opt('keep') ? opt('keep').split(',').map((s) => s.split('-').map(Number)) : [[parseFloat(opt('from', '0')), parseFloat(opt('to', String(duration(src))))]];
  if (R.some(([a, b]) => !(b > a))) { console.error('--keep pieces are start-end in seconds, like 0-3.5,6.2-14'); process.exit(1); }
  const hdr = hdrFilter(src);
  const parts = R.map(([a, b], i) => `[0:v]trim=start=${a}:end=${b},setpts=PTS-STARTPTS[v${i}];[0:a]atrim=start=${a}:end=${b},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=mono,afade=t=in:d=0.01,afade=t=out:st=${Math.max(0, b - a - 0.012).toFixed(3)}:d=0.012[a${i}]`).join(';');
  const f = `${parts};${R.map((_, i) => `[v${i}][a${i}]`).join('')}concat=n=${R.length}:v=1:a=1[vc][ac];[vc]${hdr}fps=${FPS},scale=w=1920:h=1920:force_original_aspect_ratio=decrease:force_divisible_by=2:out_color_matrix=bt709:out_range=tv,format=yuv420p[v]`;
  ff(['-i', src, '-filter_complex', f, '-map', '[v]', '-map', '[ac]', '-c:v', 'libx264', '-crf', '12', '-preset', 'medium', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-c:a', 'aac', '-b:a', '256k', W(D, 'take.mp4')]);
  ff(['-i', W(D, 'take.mp4'), '-vn', '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', W(D, 'voice.wav')]);
  const pr = run(ffbin('ffprobe'), ['-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=width,height,nb_read_packets', '-of', 'json', W(D, 'take.mp4')], { capture: true });
  const st = JSON.parse(pr.stdout).streams[0];
  writeFileSync(W(D, 'take.json'), JSON.stringify({ w: st.width, h: st.height, n: +st.nb_read_packets, dur: duration(W(D, 'take.mp4')), src: resolve(src), keep: R }), 'utf8');
  console.log(`work/take.mp4 ${st.width}x${st.height}, ${(+st.nb_read_packets / FPS).toFixed(2)} s (kept ${R.length} piece${R.length > 1 ? 's' : ''})`);
  rmSync(W(D, 'matte'), { recursive: true, force: true });
  words(D); py('track.py', [D]);
}
function words(D) {
  ff(['-i', W(D, 'voice.wav'), '-ar', '16000', '-ac', '1', W(D, 'voice16k.wav')]);
  py('words.py', [D, '--lang', opt('lang', 'en'), ...(opt('model') ? ['--model', opt('model')] : [])]);
}
function mattes(D) {   // the speaker cut out (alpha) for every open / collage scene, a little wider than the scene
  const plan = readPlan(D), tk = JSON.parse(readFileSync(W(D, 'take.json'), 'utf8')); const dir = W(D, 'matte'); mkdirSync(dir, { recursive: true });
  const scenes = [...plan.scenes].sort((a, b) => a.t0 - b.t0).map((s, k, all) => ({ ...s, id: s.id || `${s.type}${k}`, t1: s.t1 ?? (all[k + 1] ? all[k + 1].t0 : plan.dur) })).filter((s) => ['open', 'collage'].includes(s.type));
  if (!scenes.length) { console.log('no open or collage scene: no cut-outs needed'); return; }
  const scale = Math.min(1, 1280 / Math.max(tk.w, tk.h)); const sw = Math.round(tk.w * scale / 2) * 2, sh = Math.round(tk.h * scale / 2) * 2;
  for (const s of scenes) {
    const i0 = Math.max(0, Math.floor((s.t0 - 0.25) * FPS)), i1 = Math.min(tk.n, Math.ceil((s.t1 + 0.25) * FPS)); const js = join(dir, `${s.id}.json`);
    if (!process.argv.includes('--force') && existsSync(js)) { const o = JSON.parse(readFileSync(js, 'utf8')); if (o.i0 === i0 && o.n >= i1 - i0 - 1) { console.log(`cut-out ${s.id}: already there`); continue; } }
    console.log(`cut-out ${s.id}: ${((i1 - i0) / FPS).toFixed(1)} s (about ${Math.ceil((i1 - i0) / FPS * 4)} s on a fast computer, longer on an old one)`);
    const clip = join(dir, `${s.id}.mp4`), webm = join(dir, `${s.id}.webm`), out = join(dir, s.id); rmSync(out, { recursive: true, force: true }); mkdirSync(out);
    ff(['-ss', Math.max(0, (i0 - 0.25) / FPS).toFixed(4), '-i', W(D, 'take.mp4'), '-frames:v', String(i1 - i0), '-an', '-vf', `scale=${sw}:${sh}`, '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', clip]);
    hf(dir, ['remove-background', basename(clip), '-o', basename(webm)]);
    ff(['-c:v', 'libvpx-vp9', '-i', webm, '-vf', 'alphaextract,format=gray', join(out, '%04d.png')]);
    const n = readdirSync(out).filter((x) => x.endsWith('.png')).length; if (!n) { console.error(`cut-out ${s.id} came out empty`); process.exit(1); }
    writeFileSync(js, JSON.stringify({ i0, n, scale: sw / tk.w }), 'utf8'); rmSync(clip, { force: true }); rmSync(webm, { force: true });
  }
}
function frames(D, list) { if (!list) { console.error('frames needs times: node cortex.mjs frames <video dir> 1.0,2.5,4.0'); process.exit(1); } readPlan(D); py('cortex.py', [D, 'frames', list]); }
const workers = () => Math.max(1, Math.min(8, +opt('workers') || +process.env.CORTEX_WORKERS || 2));
async function render(D) {
  const plan = readPlan(D); const N = Math.round(plan.dur * FPS); py('cortex.py', [D, 'prep']);
  const parts = W(D, 'parts'); rmSync(parts, { recursive: true, force: true }); mkdirSync(parts, { recursive: true });
  const n = workers(), step = Math.ceil(N / n), R = []; for (let a = 0; a < N; a += step) R.push([a, Math.min(N, a + step)]);
  console.log(`render: ${N} frames on ${R.length} worker${R.length > 1 ? 's' : ''} (about ${Math.ceil(N / 30 * 1.6 / R.length)} min on a fast computer)`);
  const t0 = Date.now(), env = toolEnv();
  const codes = await Promise.all(R.map(([a, b]) => new Promise((ok) => {
    const p = spawn(python(), ['-X', 'utf8', '-I', join(HERE, 'cortex.py'), D, 'video', String(a), String(b)], { env, stdio: ['ignore', 'pipe', 'inherit'] });
    p.stdout.on('data', (d) => { const l = String(d).trim().split('\n').pop(); if (/frame \d+/.test(l)) process.stdout.write(`  ${l}   \r`); });
    p.on('close', ok);
  })));
  if (codes.some((c) => c !== 0)) { console.error('render failed (see the error above)'); process.exit(1); }
  const names = R.map(([a, b]) => `vid_${String(a).padStart(5, '0')}_${String(b).padStart(5, '0')}.mp4`);
  writeFileSync(join(parts, 'list.txt'), names.map((n) => `file '${n}'`).join('\n') + '\n', 'utf8');   // names only: no backslashes in the concat list
  run(ffbin('ffmpeg'), ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'list.txt', '-c', 'copy', join('..', 'picture.mp4')], { cwd: parts });
  console.log(`\nwork/picture.mp4 (${duration(W(D, 'picture.mp4')).toFixed(2)} s) in ${((Date.now() - t0) / 60000).toFixed(1)} min`);
}
function mix(D) {
  // the bed: --music <your own file>, else none (voice + the effects made in code)
  readPlan(D); const a = [];
  const music = opt('music') || null;
  if (music && !process.argv.includes('--no-bed')) { ff(['-i', music, '-vn', '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', W(D, 'music.wav')]); a.push('--music', W(D, 'music.wav'), '--music-from', opt('music-from', '0'), '--bed-db', opt('bed-db', '13')); }
  else a.push('--no-bed');
  py('mix.py', [D, ...a]);
}
function finish(D) {
  mkdirSync(join(D, 'out'), { recursive: true }); const o = join(D, 'out', `${opt('name', 'Cortex')}_9x16.mp4`);
  if (!existsSync(W(D, 'picture.mp4')) || !existsSync(W(D, 'mix.wav'))) { console.error('finish needs render and mix first'); process.exit(1); }
  ff(['-i', W(D, 'picture.mp4'), '-i', W(D, 'mix.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', '-shortest', o]);
  const chk = run(ffbin('ffmpeg'), ['-hide_banner', '-i', o, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { capture: true });
  console.log(o, (chk.stderr.match(/I:\s+-?[\d.]+ LUFS/g) || []).pop(), (chk.stderr.match(/Peak:\s+-?[\d.]+ dBFS/g) || []).pop()); return o;
}
// a stand-in "talking take" for the selftest: a marble bust (CC0) moving a little in front of a coloured wall, 1280x720 at 25 fps
const BUST_TAKE = ['import sys, subprocess, numpy as np, cv2', 'ff, art, out, snd = sys.argv[1:5]; w, h, fps = 1280, 720, 25',
  "b = cv2.imdecode(np.fromfile(art, np.uint8), cv2.IMREAD_UNCHANGED); k = 0.86 * h / b.shape[0]; b = cv2.resize(b, None, fx=k, fy=k, interpolation=cv2.INTER_AREA).astype(np.float32); H, W = b.shape[:2]; a = b[..., 3:] / 255",
  "p = subprocess.Popen([ff, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{w}x{h}', '-r', str(fps), '-i', '-', '-i', snd, '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:v', 'libx264', '-crf', '12', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', out], stdin=subprocess.PIPE)",
  'yy = np.linspace(0, 1, h)[:, None, None]',
  'for i in range(int(7.6 * fps)):', '    f = (np.array([150, 170, 196], np.float32) * (1.05 - .25 * yy) + np.zeros((h, w, 3), np.float32)).astype(np.uint8); x = (w - W) // 2 + int(w * .01 * np.sin(i / fps * 2)); y = h - H',
  '    f[y:, x:x + W] = (b[..., :3] * a * np.array([.86, .95, 1.0]) + f[y:, x:x + W] * (1 - a)).astype(np.uint8); p.stdin.write(f.tobytes())', 'p.stdin.close(); sys.exit(p.wait())'].join('\n');
async function selftest() {
  const D = join(DATA, 'selftest-cortex'); rmSync(D, { recursive: true, force: true }); newVideo(D); console.log(`selftest in ${D} (about 3 to 8 minutes)`);
  const tone = W(D, 'tone.wav'), tk = join(D, 'src', 'take.mp4');
  ff(['-f', 'lavfi', '-i', 'sine=f=180:sample_rate=48000:d=7.6,volume=0.2', '-ac', '1', tone]);
  run(python(), ['-X', 'utf8', '-c', BUST_TAKE, ffbin('ffmpeg'), join(SKILL, 'assets', 'selftest_bust.webp'), tk, tone], { env: toolEnv() });
  process.argv.push('--from-file', tk, '--keep', '0-7.5'); take(D);
  if (!existsSync(W(D, 'words.json')) || !existsSync(W(D, 'track.json'))) { console.error('SELFTEST FAILED: the transcription or the face track'); process.exit(1); }
  cpSync(join(SKILL, 'examples', 'selftest', 'plan.json'), join(D, 'plan.json')); mattes(D); await render(D); process.argv.push('--no-bed'); mix(D); const o = finish(D);
  const plan = readPlan(D);
  if (!existsSync(o) || Math.abs(duration(o) - plan.dur) > 0.2) { console.error('SELFTEST FAILED: the video is missing or the wrong length'); process.exit(1); }
  // at 1.6 s the head is open: green halftone around the card, the red-brown brain on the bust's head, glowing objects above it (not there yet at 0.33 s)
  const rgb = ['-frames:v', '1', '-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc:flags=bicubic+accurate_rnd+full_chroma_int'];
  ff(['-ss', '1.6', '-i', o, ...rgb, W(D, 'frame.png')]); ff(['-ss', '0.34', '-i', o, ...rgb, W(D, 'frame0.png')]);
  const chk = run(python(), ['-X', 'utf8', '-c', [
    'import sys, numpy as np, cv2', 'rd = lambda p: cv2.imdecode(np.fromfile(p, np.uint8), 1).astype(float); f = rd(sys.argv[1]); f0 = rd(sys.argv[2])',
    'side = np.median(f[1450:1800, 10:90].reshape(-1, 3), 0); green = side[1] > side[2] + 8 and side[1] > side[0] + 2',
    'card = f[447:1332, 116:964]; cb, cg, cr = card[..., 0], card[..., 1], card[..., 2]; brain = int(((cr > cg + 25) & (cr > cb + 15) & (cr > 70)).sum())',
    'objs = int((f[150:700, 116:964, 1] - f0[150:700, 116:964, 1] > 40).sum())',
    'print(f"ground {side[::-1].round()} (green {green}), brain pixels {brain}, new glowing pixels above the head {objs}"); sys.exit(0 if green and brain > 2500 and objs > 3000 else 1)'].join('\n'), W(D, 'frame.png'), W(D, 'frame0.png')], { capture: true, allowFail: true, env: toolEnv() });
  console.log((chk.stdout + chk.stderr).trim().split('\n').pop()); if (chk.status !== 0) { console.error(`SELFTEST FAILED: look at ${W(D, 'frame.png')}`); process.exit(1); }
  console.log(`SELFTEST OK  (${o})`);
}

// ------------------------------------------------------------------ main
const [cmd, dirArg, ...rest] = process.argv.slice(2);
const D = dirArg && !dirArg.startsWith('--') ? resolve(dirArg) : null;
if (cmd === 'setup') setup();
else if (cmd === 'doctor') { const ok = printRows(check()); console.log(ok ? 'All set' : 'Run  node cortex.mjs setup'); }
else if (cmd === 'selftest') await selftest();
else if (['new', 'listen', 'take', 'words', 'mattes', 'find', 'get', 'frames', 'render', 'mix', 'finish'].includes(cmd)) {
  needDir(D, cmd);
  if (cmd === 'new') newVideo(D); else if (cmd === 'listen') listen(D); else if (cmd === 'take') take(D); else if (cmd === 'words') words(D); else if (cmd === 'mattes') mattes(D);
  else if (cmd === 'find') py('find.py', ['search', D, ...rest]); else if (cmd === 'get') py('find.py', ['get', D, ...rest]);
  else if (cmd === 'frames') frames(D, rest[0]); else if (cmd === 'render') await render(D); else if (cmd === 'mix') mix(D); else finish(D);
}
else console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 17).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
