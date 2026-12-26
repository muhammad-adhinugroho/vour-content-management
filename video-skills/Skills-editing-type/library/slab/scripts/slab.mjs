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
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fixWords, options, steps } from '../../../../faceless-kit/steps.mjs';
import { ASSET_KIT, FACELESS_KIT, HYPERFRAMES, KIT_DIR, OWN_SOUNDS, SKILL, TRANSCRIBE, die, env, isMain, mascotWords, objectWords, probe, python, run } from './env.mjs';
export { fixWords };

/** The reader of pictures, for the commands that need it: a new project can be made without the asset kit. */
let tech;
const needTech = async () => { tech ??= await import(pathToFileURL(join(ASSET_KIT, 'tech.mjs')).href); };
const COMMANDS = ['doctor', 'pictures', 'new', 'voice', 'fix', 'draft', 'read', 'build', 'look', 'final', 'render', 'mix', 'sheet', 'kit', 'gallery', 'selftest'];
const HERE = join(SKILL, 'scripts'), [command, target, ...rest] = process.argv.slice(2), given = options(rest);
const build = (dir) => run(process.execPath, [join(HERE, 'build.mjs'), dir]);
const { create, voice, hears, fix, look, render, mix, final, sheet, folder, py } = steps({
  name: 'slab', build, sounds: join(HERE, 'sounds.json'), empty: { title: 'Slab', colour: '#f2f2f2', vendor: join(SKILL, 'assets', 'vendor') },
});
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));

function doctor() {
  const on = (cmd) => spawnSync(cmd, ['-version'], { env, stdio: 'ignore' }).status === 0;
  const icons = existsSync(join(KIT_DIR, 'manifest.json')), speech = hears();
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
  const own = json(join(HERE, 'sounds.json')), wanted = [...new Set([...Object.values(own.own), ...Object.values(own.things)].flatMap((s) => s.files))], there = existsSync(OWN_SOUNDS) ? readdirSync(OWN_SOUNDS).map((f) => f.replace(/\.\w+$/, '')) : [], gone = wanted.filter((n) => !there.includes(n));
  console.log(`  ${gone.length ? 'WITHOUT' : 'OK     '} sound effects of the creator (assets/Sounds)${gone.length ? `: ${gone.length} of ${wanted.length} are missing, the kit stands in` : ''}`);
  console.log(`  ${speech ? 'OK     ' : 'WITHOUT'} speech model for Indonesian and other languages${speech ? '' : ': faster-whisper small, about 480 MB; ask the user before downloading it'}`);
  return rows.every((r) => r[1]);
}

function listObjects(words) {
  const want = words.flatMap((w) => w.toLowerCase().split(/\s+/)), hits = [...objectWords(), ...mascotWords()].filter((o) => !want.length || want.some((w) => o.id === w || o.words.includes(w)));
  const does = Object.fromEntries(readFileSync(join(SKILL, 'assets/objects/does.txt'), 'utf8').trim().split('\n').map((l) => l.split(' | ')));
  for (const o of hits) console.log(`${o.id.padEnd(12)} ${o.words.join(', ')}${does[o.id] ? `\n${' '.repeat(13)}on its word: ${does[o.id]}` : ''}`);
  if (hits.some((o) => o.id.startsWith('clawd'))) console.log('clawd... is the mascot of Claude Code: only when Claude or Claude Code is the subject');
  if (!hits.length) console.log('no object for these words; try  kit icons <words>');
}

/** The sheet goes into a public repository, the mascots and Google's own icons may not: the robot of this style stands in the place of each mascot. */
function standIns(dir) {
  const own = join(SKILL, 'assets', 'objects'), size = json(join(own, 'sizes.json')).robot, ids = [...new Set(readdirSync(join(SKILL, 'examples')).flatMap((n) => readFileSync(join(SKILL, 'examples', n, 'scenes.js'), 'utf8').match(/\bclawd(-[a-z]+)*\b/g) ?? []))];
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'sizes.json'), JSON.stringify(Object.fromEntries(ids.map((id) => [id, size])))); writeFileSync(join(dir, 'words.txt'), ids.map((id) => `${id} | claude`).join('\n'));
  env.SLAB_STAND_IN = 'robot'; env.VCM_MASCOTS_DIR = env.VCM_LOGOS_DIR = dir;                                 // and the kit's own free drawings in the place of Google's
}
/** One scene of every kind, built under the same rules as any edit. Agents copy what this picture shows, so it is never made by hand. */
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
  run(py(), [join(FACELESS_KIT, 'gallery.py'), join(dir, 'work', 'look.jpg'), join(dir, 'work', 'labels.json'), out]);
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
  { id: 'open', say: \`tiga **alat** ini [[gratis]]\`, show: hub('text:AI', ['claude', 'github', 'text:Skill'], { secret: true }) },
  { id: 'names', say: \`(mulai dari) **Claude** lalu **GitHub**\`, show: cluster(['claude', 'github']) },
  { id: 'install', say: \`* pasang satu perintah\`, show: slab(code('a.sh', ['npm install slab'])) },
  { id: 'result', say: \`lalu lihat __hasilnya__\`, show: slab('demo.mp4', { badges: ['github'] }) },
  { id: 'safe', say: \`data kalian # aman ya\`.replace(' # ', '\\n# ') },
];
`);
  if (mascotWords().length) gallery(null);                                       // it shows the mascot, which is only on the creator's computer
  build(dir); look(dir); mix(dir, given); render(dir);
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
  const dir = ['doctor', 'pictures', 'gallery', 'selftest', 'kit'].includes(command) ? null : folder(command, target, rest);
  switch (command) {
    case 'doctor': console.log(doctor() ? 'All set' : 'Fix what is missing first'); break;
    case 'pictures': pictures([target, ...rest].filter(Boolean)); break;
    case 'new': create(dir, rest[0]); console.log(dir); break;
    case 'voice': voice(dir, given); break;
    case 'fix': fix(dir, given); break;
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
    case 'mix': mix(dir, given); break;
    case 'final': final(dir, given); break;
    case 'sheet': sheet(dir, rest[0]); break;
    case 'kit': if (target === 'objects') { listObjects(rest); break; } run(process.execPath, [join(ASSET_KIT, 'kit.mjs'), ...process.argv.slice(3)]); break;
    case 'gallery': gallery(); break;
    case 'selftest': selftest(); break;
  }
}
