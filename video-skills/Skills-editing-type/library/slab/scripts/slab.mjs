#!/usr/bin/env node
// Slab, the faceless style for AI topics: one command for the whole edit.  node slab.mjs <command> <project dir>
//   doctor                          what is there and what is missing
//   new <dir> [recording]           an empty project (and the voice in raw/)
//   voice <dir> [recording]         pauses tightened, every word timed -> work/voice.wav, words.json, words.txt
//         [--language id] [--keep-pauses] [--script script.md]   --script: no recording yet, words at a natural pace
//   fix <dir> "heard=right" ...     corrects misheard names in the transcript, keeps their times
//   draft <dir>                     a first comp/scenes.js from the transcript and the attachments
//   pictures [name ...]             every picture a scene can show, how it is written and all its options
//   read <dir> [picture]            what stands on the attached pictures and where: the words for focus, x and y for zoom
//   build <dir>                     comp/scenes.js -> comp/index.html, with advice
//   look <dir> [cuts | 1.2,3.4]     a still of every scene -> work/look.jpg, round every cut -> look-cuts.jpg, at these seconds -> look-times.jpg
//   final <dir> [name] [--music file] [--music-db -24] [--sfx full|soft|none]   -> out/<name>.mp4 and out/<name>-wa.mp4
//   render <dir> | mix <dir>        only the picture, only the sound
//   sheet <dir> [video]             one picture a second -> work/sheet.jpg
//   kit logos|objects|icons|lines ...   logos a line names, objects and icons for a word, the text on a screenshot
//   gallery                         for whoever changes the style: every kind of picture through the rules -> reference/scenes.jpg
//   selftest                        a short sample through every part (prints SELFTEST OK)
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ASSET_KIT, HYPERFRAMES, KIT_DIR, SFX_PACK, SKILL, TRANSCRIBE, die, env, hyperframes, isMain, mascotWords, objectWords, probe, python, run } from './env.mjs';

/** The reader of pictures, for the commands that need it: a new project can be made without the asset kit. */
let tech;
const needTech = async () => { tech ??= await import(pathToFileURL(join(ASSET_KIT, 'tech.mjs')).href); };
const COMMANDS = ['doctor', 'pictures', 'new', 'voice', 'fix', 'draft', 'read', 'build', 'look', 'final', 'render', 'mix', 'sheet', 'kit', 'gallery', 'selftest'];
const HERE = join(SKILL, 'scripts'), SOUND = /\.(wav|mp3|m4a|aac|flac|ogg)$/i, MOVIE = /\.(mp4|mov|m4v|webm)$/i;
const [command, target, ...rest] = process.argv.slice(2);
const flag = (name) => { const i = rest.indexOf(`--${name}`); return i >= 0 ? rest.splice(i, 2)[1] : undefined; };
const has = (name) => { const i = rest.indexOf(`--${name}`); return i >= 0 && Boolean(rest.splice(i, 1)); };
const py = () => python() ?? die('no Python with numpy and soundfile. Run  node slab.mjs doctor');
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));

function doctor() {
  const on = (cmd) => spawnSync(cmd, ['-version'], { env, stdio: 'ignore' }).status === 0;
  const icons = existsSync(join(KIT_DIR, 'manifest.json')), speech = python() && spawnSync(python(), [join(HERE, 'voice.py'), '--check'], { env }).status === 0;
  const rows = [
    ['node 22+', parseInt(process.versions.node, 10) >= 22, 'install Node.js 22 or newer'],
    ['ffmpeg and ffprobe', on('ffmpeg') && on('ffprobe'), 'brew install ffmpeg'],
    ['python with numpy and soundfile', Boolean(python()), 'run the setup of Lightbox or Graphite once, both make one'],
    ['speech to text (vour-editor)', existsSync(TRANSCRIBE), 'video-skills/VourEditor is missing from this copy of the project'],
    ['logos and windows (asset-kit)', existsSync(join(ASSET_KIT, 'tech.mjs')), 'video-skills/asset-kit is missing from this copy of the project'],
    ['font and timeline', existsSync(join(SKILL, 'assets/fonts/InterTight-Var.woff2')) && existsSync(join(SKILL, 'assets/vendor/gsap.min.js')), 'the skill folder is incomplete'],
    ['renderer', spawnSync('npx', ['--no-install', HYPERFRAMES, '--version'], { env, stdio: 'ignore' }).status === 0, `npx -y ${HYPERFRAMES} --version  downloads it once`],
  ];
  for (const [name, ok, fix] of rows) console.log(`  ${ok ? 'OK     ' : 'MISSING'} ${name}${ok ? '' : `\n          ${fix}`}`);
  console.log(`  ${icons ? 'OK     ' : 'WITHOUT'} icons and sounds of the creator (assets/EditKit)${icons ? '' : ': badges take logos, pictures and letters, sounds come from the 71 SFX PACK'}`);
  console.log(`  ${speech ? 'OK     ' : 'WITHOUT'} speech model for Indonesian and other languages${speech ? '' : ': faster-whisper small, about 480 MB; ask the user before downloading it'}`);
  return rows.every((r) => r[1]);
}

/** A project that opens in the Studio as an empty canvas until the first build. */
function create(dir, recording) {
  for (const d of ['raw', 'work', 'out', 'assets/media', 'comp/assets']) mkdirSync(join(dir, d), { recursive: true });
  if (recording) copyFileSync(resolve(recording), join(dir, 'raw', `voice${extname(recording).toLowerCase()}`));
  const page = join(dir, 'comp', 'index.html');
  if (existsSync(page)) return;
  cpSync(join(SKILL, 'assets', 'vendor'), join(dir, 'comp', 'assets', 'vendor'), { recursive: true });
  writeFileSync(page, `<!doctype html>
<html lang="en"><head><meta charset="UTF-8"><title>Slab</title><script src="assets/vendor/gsap.min.js"></script>
<style>html,body{margin:0;background:#f2f2f2}#root{position:relative;width:1080px;height:1920px;background:#f2f2f2}</style></head>
<body><div id="root" data-composition-id="main" data-start="0" data-duration="5" data-width="1080" data-height="1920"></div>
<script>window.__timelines=window.__timelines||{};window.__timelines.main=gsap.timeline({paused:true}).to({},{duration:5})</script></body></html>
`);
}

/** The voice the user gave: the file named, or the first one the Studio put into the project. */
function findVoice(dir, named) {
  if (named) return existsSync(resolve(named)) ? resolve(named) : die(`no file ${named}`);
  const listed = existsSync(join(dir, 'assets/media/attachments.json')) ? json(join(dir, 'assets/media/attachments.json')).attachments.map((a) => a.file) : [];
  const files = ['assets/media', 'raw'].flatMap((d) => (existsSync(join(dir, d)) ? readdirSync(join(dir, d)).filter((f) => !listed.includes(f)).map((f) => join(dir, d, f)) : []));
  return files.find((f) => SOUND.test(f)) ?? files.find((f) => MOVIE.test(f)) ?? null;
}
function voice(dir) {
  const script = flag('script'), language = flag('language'), keep = has('keep-pauses'), file = script ? null : findVoice(dir, rest[0]);
  if (!script && !file) die(`no recording in raw/ or assets/media.${existsSync(join(dir, 'work/script.md')) ? ' To build on the script until there is one:  voice <dir> --script work/script.md' : ''}`);
  const text = script && [resolve(script), join(dir, script)].find((f) => existsSync(f));
  if (script && !text) die(`no file ${script}`);
  const spelling = !text && existsSync(join(dir, 'work/script.md')) ? ['--spelling', join(dir, 'work/script.md')] : [];
  const attached = join(dir, 'assets/media/attachments.json'), song = existsSync(attached) && json(attached).attachments.some((a) => a.kind === 'audio');      // a long pause is there to hear it
  run(py(), [join(HERE, 'voice.py'), dir, ...(text ? ['--script', text] : [file, '--transcribe', TRANSCRIBE, ...spelling]), ...(language ? ['--language', language] : []), ...(keep ? ['--keep-pauses'] : []), ...(song ? ['--song'] : [])]);
}

/** "klod kod=Claude Code": the times of the words that were heard are shared out over the right ones. */
export function fixWords(words, heard, right) {
  const plain = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ''), want = heard.split(/\s+/).map(plain), to = right.split(/\s+/).filter(Boolean);
  const out = [];
  let hits = 0;
  for (let i = 0; i < words.length; i++) {
    if (!want.every((w, k) => plain(words[i + k]?.w ?? '') === w)) { out.push(words[i]); continue; }
    const s = words[i].s, e = words[i + want.length - 1].e, tail = /[.,?!;:]+$/.exec(words[i + want.length - 1].w)?.[0] ?? '';
    to.forEach((w, k) => out.push({ w: w + (k === to.length - 1 && !/[.,?!;:]$/.test(w) ? tail : ''), s: +(s + ((e - s) * k) / to.length).toFixed(3), e: +(s + ((e - s) * (k + 1)) / to.length).toFixed(3) }));
    i += want.length - 1; hits++;
  }
  return { words: out, hits };
}
function fix(dir) {
  const file = join(dir, 'work', 'words.json');
  let { words } = json(file);
  for (const pair of rest) {
    const [heard, right] = pair.split('=');
    if (!heard?.trim() || !right?.trim()) die(`"${pair}": write it as "heard=right"`);
    const r = fixWords(words, heard, right); words = r.words;
    console.log(`${heard} -> ${right}: ${r.hits || 'not found, nothing changed'}`);
  }
  writeFileSync(file, JSON.stringify({ words }));
}

function listObjects(words) {
  const want = words.flatMap((w) => w.toLowerCase().split(/\s+/)), hits = [...objectWords(), ...mascotWords()].filter((o) => !want.length || want.some((w) => o.id === w || o.words.includes(w)));
  for (const o of hits) console.log(`${o.id.padEnd(12)} ${o.words.join(', ')}`);
  if (hits.some((o) => o.id.startsWith('clawd'))) console.log('clawd... is the mascot of Claude Code: only when Claude or Claude Code is the subject');
  if (!hits.length) console.log('no object for these words; try  kit icons <words>');
}

const build = (dir) => run(process.execPath, [join(HERE, 'build.mjs'), dir]);

function look(dir, what) {
  const scenes = json(join(dir, 'work', 'scenes.json')), out = join(dir, 'work', 'look');
  // the last moment a scene stands still, before it leaves
  const rest_ = scenes.map((s) => Math.max(s.start + 0.45 * (s.end - s.start), s.end - 0.57)), cuts = scenes.slice(1).flatMap((s) => [-3, -1, 0, 2, 6, 14].map((f) => s.start + f / 30));
  const times = what === 'cuts' ? cuts : what ? what.split(',').map(Number) : rest_, cols = what === 'cuts' ? 6 : Math.min(6, times.length), name = `work/look${what === 'cuts' ? '-cuts' : what ? '-times' : ''}.jpg`;
  if (times.some((t) => !Number.isFinite(t))) die(`"${what}" is not a list of seconds`);
  rmSync(out, { recursive: true, force: true });
  hyperframes(['snapshot', '--at', times.map((t) => t.toFixed(3)).join(','), '-o', out, '--no-end'], { cwd: join(dir, 'comp') });
  const stills = readdirSync(out).filter((f) => /^frame-.*\.png$/.test(f)), different = new Set(stills.map((f) => createHash('md5').update(readFileSync(join(out, f))).digest('hex'))).size;
  if (stills.length > 2 && different === 1) die('every still is the same picture: the page does not follow the time');
  run('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-pattern_type', 'glob', '-i', join(out, 'frame-*.png'), '-vf', `scale=360:-1,tile=${cols}x${Math.ceil(times.length / cols)}:padding=6:color=0x9a9a9a`, '-frames:v', '1', '-update', '1', join(dir, name)]);
  console.log(`${name}: ${times.length} stills${what ? '' : `, row by row: ${scenes.map((s) => s.id).join(', ')}`}`);
}

const render = (dir) => hyperframes(['render', '-q', 'high', '-f', '30', '-o', join(dir, 'work', 'scenes.mp4')], { cwd: join(dir, 'comp') });
function mix(dir) {
  const music = flag('music'), db = flag('music-db'), sfx = flag('sfx');
  if (music && music !== 'none' && !existsSync(resolve(music))) die(`no file ${music}`);
  const long = json(join(dir, 'work', 'scenes.json')).at(-1).end;
  run(py(), [join(HERE, 'mix.py'), dir, '--kit', KIT_DIR, '--pack', SFX_PACK, '--length', String(long), ...(music && music !== 'none' ? ['--music', resolve(music)] : []), ...(db ? ['--music-db', db] : []), ...(sfx ? ['--sfx', sfx] : [])]);
}
function final(dir) {
  build(dir); mix(dir);
  const name = rest[0] ?? 'final', out = join(dir, 'out', `${name}.mp4`), small = join(dir, 'out', `${name}-wa.mp4`);
  render(dir);
  mkdirSync(join(dir, 'out'), { recursive: true });
  run('ffmpeg', ['-v', 'error', '-y', '-i', join(dir, 'work', 'scenes.mp4'), '-i', join(dir, 'work', 'mix.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', out]);
  run('ffmpeg', ['-v', 'error', '-y', '-i', out, '-vf', 'scale=720:1280:flags=lanczos,setsar=1', '-c:v', 'libx264', '-profile:v', 'main', '-level', '4.0', '-pix_fmt', 'yuv420p', '-preset', 'medium', '-crf', '23', '-maxrate', '3500k', '-bufsize', '7000k', '-g', '60', '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-movflags', '+faststart', small]);
  const p = probe(out);
  console.log(`${out}: ${p.w}x${p.h}, ${p.dur.toFixed(1)} s, ${(statSync(out).size / 1048576).toFixed(1)} MB\n${small}: for WhatsApp, ${(statSync(small).size / 1048576).toFixed(1)} MB`);
}
function sheet(dir) {
  const video = rest[0] ? resolve(rest[0]) : join(dir, 'out', 'final.mp4'), n = Math.ceil(probe(video).dur);
  run('ffmpeg', ['-v', 'error', '-y', '-i', video, '-vf', `fps=1,scale=200:-1,tile=10x${Math.ceil(n / 10)}:padding=4:color=0x9a9a9a`, '-frames:v', '1', '-update', '1', join(dir, 'work', 'sheet.jpg')]);
  console.log('work/sheet.jpg: one picture a second');
}

/** One scene of every kind, built under the same rules as any edit. Agents copy what this picture shows, so it is never made by hand. */
/** The sheet goes into a public repository, the mascots and Google's own icons may not: the robot of this style stands in the place of each mascot. */
function standIns(dir) {
  const own = join(SKILL, 'assets', 'objects'), size = json(join(own, 'sizes.json')).robot, ids = [...new Set(readdirSync(join(SKILL, 'examples')).flatMap((n) => readFileSync(join(SKILL, 'examples', n, 'scenes.js'), 'utf8').match(/\bclawd(-[a-z]+)*\b/g) ?? []))];
  mkdirSync(dir, { recursive: true });
  for (const id of ids) for (const end of ['', '-cast']) copyFileSync(join(own, `robot${end}.webp`), join(dir, `${id}${end}.webp`));
  writeFileSync(join(dir, 'sizes.json'), JSON.stringify(Object.fromEntries(ids.map((id) => [id, size])))); writeFileSync(join(dir, 'words.txt'), ids.map((id) => `${id} | claude`).join('\n'));
  env.VCM_MASCOTS_DIR = env.VCM_LOGOS_DIR = dir;                                 // and the kit's own free drawings in the place of Google's
}
function gallery(out = join(SKILL, 'reference', 'scenes.jpg')) {
  const dir = join(tmpdir(), 'slab-gallery'), from = join(SKILL, 'examples', 'gallery');
  rmSync(dir, { recursive: true, force: true }); create(dir); if (out) standIns(join(dir, 'stand-ins'));
  for (const [file, to] of [['scenes.js', 'comp'], ['words.json', 'work'], ...readdirSync(from).filter((f) => /\.(jpg|txt)$/.test(f)).map((f) => [f, 'assets/media'])]) copyFileSync(join(from, file), join(dir, to, file));
  // a tune of its own, plucked one note after another: sounds are not kept in the repository
  run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', "aevalsrc='0.4*sin(2*PI*t*220*pow(2,(mod(floor(t*3)*5,12))/12))*exp(-5*mod(t,1/3))*(0.45+0.55*abs(sin(t*0.9)))':s=44100:d=20", '-ac', '1', join(dir, 'assets/media/lagu.wav')]);
  build(dir);
  if (!out) return;
  look(dir);
  const labels = readFileSync(join(from, 'scenes.js'), 'utf8').match(/label: "(?:[^"\\]|\\.)*"/g).map((l) => JSON.parse(l.slice(7)));
  writeFileSync(join(dir, 'work', 'labels.json'), JSON.stringify(labels));
  run(py(), [join(HERE, 'gallery.py'), join(dir, 'work', 'look.jpg'), join(dir, 'work', 'labels.json'), out]);
  console.log(`${out}: ${labels.length} pictures`);
}

/** A recording that needs no speech model: beeps for a voice, words with known times, and one scene of each main kind. */
function selftest() {
  if (!doctor()) die('something is missing, see above');
  const dir = join(tmpdir(), 'slab-selftest');
  rmSync(dir, { recursive: true, force: true }); create(dir);
  run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', "aevalsrc='0.3*sin(2*PI*190*t)*lt(mod(t,0.4),0.26)':s=48000:d=9.2", '-ac', '1', join(dir, 'work', 'voice.wav')]);
  run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=1280x720:r=30:d=4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', join(dir, 'assets/media/demo.mp4')]);
  run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'gradients=s=1200x1800:c0=white:c1=gray:d=1', '-frames:v', '1', '-update', '1', join(dir, 'assets/media/page.png')]);
  const words = 'tiga alat ini gratis mulai dari Claude lalu GitHub pasang satu perintah lalu lihat hasilnya data kalian aman ya'.split(' ');
  writeFileSync(join(dir, 'work/words.json'), JSON.stringify({ words: words.map((w, i) => ({ w, s: +(i * 0.45 + 0.1).toFixed(3), e: +(i * 0.45 + 0.42).toFixed(3) })) }));
  writeFileSync(join(dir, 'comp/scenes.js'), `import { cluster, code, hub, slab } from './slab.js';
export const scenes = [
  { id: 'open', say: \`tiga **alat** ini [[gratis]]\`, show: hub('text:AI', ['claude', 'github', 'notion'], { secret: true }) },
  { id: 'names', say: \`(mulai dari) **Claude** lalu **GitHub**\`, show: cluster(['claude', 'github']) },
  { id: 'install', say: \`* pasang satu perintah\`, show: slab(code('a.sh', ['npm install slab'])) },
  { id: 'result', say: \`lalu lihat __hasilnya__\`, show: slab('demo.mp4', { badges: ['github'] }) },
  { id: 'safe', say: \`data kalian # aman ya\`.replace(' # ', '\\n# ') },
];
`);
  if (mascotWords().length) gallery(null);                                       // it shows the mascot, which is only on the creator's computer
  build(dir); look(dir); mix(dir); render(dir);
  const p = probe(join(dir, 'work/scenes.mp4')), scenes = json(join(dir, 'work/scenes.json')), cues = json(join(dir, 'work/cues.json')), good = p.w === 1080 && p.h === 1920 && Math.abs(p.dur - scenes.at(-1).end) < 0.1 && cues.length > 8;
  if (!good) die(`SELFTEST FAILED: ${JSON.stringify(p)}, ${cues.length} sounds`);
  console.log(`SELFTEST OK  ${scenes.length} scenes, ${p.dur.toFixed(1)} s, ${cues.length} sounds. Look at ${join(dir, 'work/look.jpg')}`);
}

/** What stands above each helper of template/slab.js, so nobody has to open the code for it. */
function pictures(only) {
  const source = readFileSync(join(SKILL, 'template', 'slab.js'), 'utf8').split('/* ----')[0];
  const all = [...source.matchAll(/\/\*\* ((?:(?!\*\/)[\s\S])*?)\s*\*\/\nexport const (\w+) = /g)].map(([, text, name]) => [name, text.replace(/\n \* ?/g, '\n    ')]);
  const wrong = only.filter((n) => !all.some(([name]) => name === n));
  if (wrong.length) die(`no picture ${wrong.join(', ')}. There are: ${all.map(([name]) => name).join(', ')}`);
  if (!only.length) console.log(source.split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n'));
  for (const [name, text] of all) if (!only.length || only.includes(name)) console.log(`\n${name}\n    ${text}`);
}
/** The text on a picture of assets/media, kept in work/lines. */
const linesOn = (dir, file) => tech.readLines(join(dir, 'assets/media', file), join(dir, 'work', 'lines', `${file}.json`)).lines;
/** An attachment with the largest words on it: a linked page by its first part in a phone's width, where they read best. */
function titled(dir, a) {
  const file = a.further?.[0] ?? a.file;
  if (a.kind === 'text' || !tech.isPicture(file)) return a;
  try {
    const all = linesOn(dir, file).filter((l) => /\p{L}{3}/u.test(l.text) && l.w < 0.93), top = all.sort((x, y) => y.h - x.h)[0];
    return top ? { ...a, file, title: top.text.replace(/^\P{L}+/u, '') } : a;
  } catch { return a; }                                                           // not a Mac: the draft stands without it
}
function readPictures(dir, only) {
  const media = join(dir, 'assets/media'), files = (only ? [basename(only)] : existsSync(media) ? readdirSync(media).sort() : []).filter(tech.isPicture);
  if (!files.length) die('no pictures in assets/media');
  console.log("focus and select take words exactly as they stand here. zoom takes x and y: the middle of what is shown, from 0 to 1.");
  for (const f of files) {
    if (!existsSync(join(media, f))) die(`no picture ${f} in assets/media`);
    console.log(`\n${f}`);
    for (const l of linesOn(dir, f)) console.log(`  x ${(l.x + l.w / 2).toFixed(2)}  y ${(l.y + l.h / 2).toFixed(2)}  ${l.text}`);
  }
}

if (isMain(import.meta.url)) {
  const usage = readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\nimport ')[0].split('\n').slice(1).map((l) => l.replace(/^\/\/ ?/, '')).join('\n');
  if (command === undefined || /^(help|-h|--help)$/.test(command)) { console.log(usage); process.exit(0); }
  if (!COMMANDS.includes(command)) die(`no command "${command}"\n${usage}`);
  const dir = target && resolve(target), needsDir = !['doctor', 'pictures', 'gallery', 'selftest', 'kit'].includes(command);
  if (needsDir && !dir) die(`${command} needs the project folder`);
  if (needsDir && target.startsWith('-')) die(`the project folder comes right after the command: slab.mjs ${command} <dir> ${[target, ...rest].join(' ')}`);
  if (needsDir && command !== 'new' && !existsSync(dir)) die(`no folder ${dir}`);
  if (needsDir && ['work', 'comp', 'raw', 'out', 'assets'].includes(basename(dir)) && existsSync(join(dir, '..', 'comp'))) die(`${dir} is a part of a project. Give the project folder itself: ${resolve(dir, '..')}`);
  switch (command) {
    case 'doctor': console.log(doctor() ? 'All set' : 'Fix what is missing first'); break;
    case 'pictures': pictures([target, ...rest].filter(Boolean)); break;
    case 'new': create(dir, rest[0]); console.log(dir); break;
    case 'voice': voice(dir); break;
    case 'fix': fix(dir); break;
    case 'draft': {
      const file = join(dir, 'comp', 'scenes.js'), attached = join(dir, 'assets/media/attachments.json');
      if (existsSync(file)) die('comp/scenes.js is already there. Move it away first to start over.');
      await needTech();
      const { draftScenes } = await import('./draft.mjs');
      mkdirSync(join(dir, 'comp'), { recursive: true }); writeFileSync(file, draftScenes(json(join(dir, 'work/words.json')).words, existsSync(attached) ? json(attached).attachments.map((a) => titled(dir, a)) : [], objectWords(), mascotWords()));
      console.log(readFileSync(file, 'utf8'));
      console.log(`Next: give every scene the picture that explains its sentence ("What to show" in the guide), in ${file}\nThen:  node ${join(HERE, 'slab.mjs')} build ${dir}\nThere is nothing to read in scripts/ or template/: the build names whatever is written wrong, all of it at once, and how it is written right.`); break;
    }
    case 'read': await needTech(); readPictures(dir, rest[0]); break;
    case 'build': build(dir); break;
    case 'look': look(dir, rest[0]); break;
    case 'render': render(dir); console.log('work/scenes.mp4'); break;
    case 'mix': mix(dir); break;
    case 'final': final(dir); break;
    case 'sheet': sheet(dir); break;
    case 'kit': if (target === 'objects') { listObjects(rest); break; } run(process.execPath, [join(ASSET_KIT, 'kit.mjs'), ...process.argv.slice(3)]); break;
    case 'gallery': gallery(); break;
    case 'selftest': selftest(); break;
  }
}
