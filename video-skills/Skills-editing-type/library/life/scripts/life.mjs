#!/usr/bin/env node
// Life, the faceless style for daily life and the news in it: one command for the whole edit.  node life.mjs <command> <project dir>
//   doctor                          what is there and what is missing
//   new <dir> [recording]           an empty project (and the voice in raw/)
//   voice <dir> [recording]         pauses tightened, every word timed -> work/voice.wav, words.json, words.txt
//         [--language id] [--keep-pauses] [--script script.md]   --script: no recording yet, words at a natural pace
//   fix <dir> "heard=right" ...     corrects misheard names in the transcript, keeps their times
//   draft <dir>                     a first comp/scenes.js from the transcript and the attachments: it builds as it is
//   pictures [name ...]             every picture a scene can show, how it is written and all its options
//   kit <words>                     the people and things that mean a sentence; without words all of them
//   read <dir> [picture]            what stands on the attached pictures: the words for title, quote and proof
//   build <dir>                     comp/scenes.js -> comp/index.html, with advice
//   look <dir> [cuts | 1.2,3.4]     a still of every scene -> work/look.jpg, round every cut -> look-cuts.jpg, at these seconds -> look-times.jpg
//   final <dir> [name] [--music file] [--music-db -24] [--sfx full|soft|none]   -> out/<name>.mp4 and out/<name>-wa.mp4
//   render <dir> | mix <dir>        only the picture, only the sound
//   sheet <dir> [video]             one picture a second -> work/sheet.jpg
//   gallery                         for whoever changes the style: every kind of picture through the rules -> reference/scenes.jpg
//   selftest                        an example through every part, sound and render included (prints SELFTEST OK)
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { options, steps } from '../../../../faceless-kit/steps.mjs';
import { candidates, readable } from './meaning.mjs';
import { ASSET_KIT, FACELESS_KIT, HYPERFRAMES, OWN_SOUNDS, SKILL, TRANSCRIBE, die, env, isMain, probe, python, run, stock } from './env.mjs';

const COMMANDS = ['doctor', 'pictures', 'kit', 'new', 'voice', 'fix', 'draft', 'read', 'build', 'look', 'final', 'render', 'mix', 'sheet', 'gallery', 'selftest'];
const HERE = join(SKILL, 'scripts'), [command, target, ...rest] = process.argv.slice(2), given = options(rest);
const build = (dir, why) => run(process.execPath, [join(HERE, 'build.mjs'), dir, ...(why ? [why] : [])]);
const { create, voice, hears, fix, look, render, mix, final, sheet, folder, py } = steps({
  name: 'life', build, sounds: join(HERE, 'sounds.json'), empty: { title: 'Life', colour: '#ffffff', vendor: join(SKILL, 'assets', 'vendor') },
});

const json = (file) => JSON.parse(readFileSync(file, 'utf8'));

function doctor() {
  const on = (cmd) => spawnSync(cmd, ['-version'], { env, stdio: 'ignore' }).status === 0;
  const effects = existsSync(OWN_SOUNDS) && readdirSync(OWN_SOUNDS).some((f) => f.startsWith('l-')), speech = hears();
  const rows = [
    ['node 22+', parseInt(process.versions.node, 10) >= 22, 'install Node.js 22 or newer'],
    ['ffmpeg and ffprobe', on('ffmpeg') && on('ffprobe'), 'brew install ffmpeg'],
    ['python with numpy and soundfile', Boolean(python()), 'run the setup of Lightbox or Graphite once, both make one'],
    ['speech to text (vour-editor)', existsSync(TRANSCRIBE), 'video-skills/VourEditor is missing from this copy of the project'],
    ['font and timeline', existsSync(join(SKILL, 'assets/fonts/InterTight-Var.woff2')) && existsSync(join(SKILL, 'assets/vendor/gsap.min.js')), 'the skill folder is incomplete'],
    ['people and things', stock('figures').length > 0 && stock('things').length > 0, 'the skill folder is incomplete'],
    ['renderer', spawnSync('npx', ['--no-install', HYPERFRAMES, '--version'], { env, stdio: 'ignore' }).status === 0, `npx -y ${HYPERFRAMES} --version  downloads it once`],
  ];
  for (const [name, ok, how] of rows) console.log(`  ${ok ? 'OK     ' : 'MISSING'} ${name}${ok ? '' : `\n          ${how}`}`);
  console.log(`  ${effects ? 'OK     ' : 'WITHOUT'} sounds of the creator (assets/Sounds)${effects ? '' : ': sounds come from the 71 SFX PACK'}`);
  console.log(`  ${speech ? 'OK     ' : 'WITHOUT'} speech model for Indonesian and other languages${speech ? '' : ': faster-whisper small, about 480 MB; ask the user before downloading it'}`);
  return rows.every((r) => r[1]);
}

/** What stands above each helper of template/life.js, so nobody has to open the code for it. */
function pictures(only) {
  const source = readFileSync(join(SKILL, 'template', 'life.js'), 'utf8').split('/* ----')[0];
  const all = [...source.matchAll(/\/\*\* ((?:(?!\*\/)[\s\S])*?)\s*\*\/\nexport const (\w+) = /g)].map(([, text, name]) => [name, text.replace(/\n \* ?/g, '\n    ')]), wrong = only.filter((n) => !all.some(([name]) => name === n));
  if (wrong.length) die(`no picture ${wrong.join(', ')}. There are: ${all.map(([name]) => name).join(', ')}`);
  if (!only.length) console.log(source.split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n'));
  for (const [name, text] of all) if (!only.length || only.includes(name)) console.log(`\n${name}\n    ${text}`);
}
/** The people and things for a sentence, as they are written in a scene, or all of them with their words. */
function listed(text) {
  const people = stock('figures'), things = stock('things');
  if (!text) { for (const [kind, all] of [['people, person(id)', people], ['things, thing(id, { when })', things]]) { console.log(`\n${kind}`); for (const o of all) console.log(`  ${o.id.padEnd(20)} ${o.words.join(', ')}`); } return; }
  const fits = candidates(text, people, things), r = readable(text); if (fits.length && r.call.startsWith('amount')) fits.unshift({ call: r.call, word: r.hide.join(' ') });
  for (const c of fits) console.log(`${c.call.padEnd(52)} "${c.word}"`);
  if (!fits.length) console.log(`nothing in the style means this. It can be read:  ${r.call}   and  ${r.hide.join(' ')}  goes in ( ) in say`);
}
const media = (dir) => join(dir, 'assets', 'media'), given_ = (dir) => (existsSync(join(media(dir), 'attachments.json')) ? json(join(media(dir), 'attachments.json')).attachments : []);
/** The text on a picture of assets/media, kept in work/lines. */
async function linesOn(dir, file) { const { readLines } = await import(pathToFileURL(join(ASSET_KIT, 'tech.mjs')).href); return readLines(join(media(dir), file), join(dir, 'work', 'lines', `${file}.json`)).lines; }
async function draft(dir) {
  const file = join(dir, 'comp', 'scenes.js'); if (existsSync(file)) die('comp/scenes.js is already there. Move it away first to start over.');
  if (!existsSync(join(dir, 'work/words.json'))) die(`the voice comes first:  node ${join(HERE, 'life.mjs')} voice ${dir}`);
  // the reader of pages comes with the asset kit; a new project can be made without it
  const { draftScenes } = await import('./draft.mjs'), { usable } = await import('./news.mjs'), given = [];
  for (const a of given_(dir)) {
    const text = a.text && existsSync(join(media(dir), a.text)) ? readFileSync(join(media(dir), a.text), 'utf8') : '';
    if (a.kind === 'page' && !usable(text).ok) { console.log(`${a.file} shows ${usable(text).why} instead of the page: it is left out. Tell the user that ${a.url} could not be read.`); continue; }
    let title; if (a.kind === 'page' && a.headline) try { title = (await linesOn(dir, a.headline)).filter((l) => /\p{L}{3}/u.test(l.text)).sort((x, y) => x.y - y.y)[0]?.text; } catch { /* not a Mac: the words are filled in by hand */ }
    given.push({ ...a, ...(title ? { title } : {}) });
  }
  writeFileSync(file, draftScenes(json(join(dir, 'work/words.json')).words, given, stock('figures'), stock('things')));
  console.log(readFileSync(file, 'utf8'));
  console.log(`Next: go through ${file} scene by scene with "What to show" in the guide: does the picture say the sentence, and does the next one say something else?\nThen:  node ${join(HERE, 'life.mjs')} build ${dir}\nThere is nothing to read in scripts/ or template/: the build names whatever is written wrong, all of it at once, and how it is written right.`);
}
async function readPictures(dir, only) {
  const all = given_(dir), files = only ? [basename(only)] : all.length ? all.flatMap((a) => [a.headline, a.file, ...(a.further ?? [])]).filter((f) => f && /\.(png|jpe?g|webp)$/i.test(f)) : existsSync(media(dir)) ? readdirSync(media(dir)).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)) : [];
  if (!files.length) die('no pictures in assets/media');
  console.log('title, quote and proof take words exactly as they stand here. The file of a clipping is the page itself, whichever of its pictures the words are on.');
  for (const f of files) { if (!existsSync(join(media(dir), f))) die(`no picture ${f} in assets/media`); console.log(`\n${f}`); for (const l of (await linesOn(dir, f)).sort((a, b) => a.y - b.y)) console.log(`  ${l.text}`); }
}

/** An example as a project of its own in a temporary folder, with its words at a natural pace and no voice. */
function example(name) {
  const dir = join(tmpdir(), `life-${name}`), from = join(SKILL, 'examples', name), attached = join(from, 'media');
  rmSync(dir, { recursive: true, force: true }); create(dir);
  copyFileSync(join(from, 'scenes.js'), join(dir, 'comp/scenes.js')); copyFileSync(join(from, 'words.json'), join(dir, 'work/words.json'));
  if (existsSync(join(from, 'notes.md'))) copyFileSync(join(from, 'notes.md'), join(dir, 'work/notes.md'));
  for (const f of existsSync(attached) ? readdirSync(attached) : []) copyFileSync(join(attached, f), join(dir, 'assets/media', f));
  return dir;
}
/** One scene of every kind, built under the same rules as any edit. Agents copy what this picture shows, so it is never made by hand. */
function gallery(out = join(SKILL, 'reference', 'scenes.jpg')) {
  const dir = example('gallery'), labels = join(SKILL, 'examples', 'gallery', 'labels.json');
  build(dir); look(dir); mkdirSync(join(SKILL, 'reference'), { recursive: true });
  run(py(), [join(FACELESS_KIT, 'gallery.py'), join(dir, 'work', 'look.jpg'), labels, out]);
  console.log(`${out}: ${json(labels).length} pictures`);
}
/** The news example from its words to the finished files, with beeps for a voice: no speech model is needed. */
function selftest() {
  if (!doctor()) die('something is missing, see above');
  const dir = example('jam-kerja'), long = json(join(dir, 'work/words.json')).words.at(-1).e + 0.4;
  run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `aevalsrc='0.3*sin(2*PI*190*t)*lt(mod(t,0.4),0.26)':s=48000:d=${long}`, '-ac', '1', join(dir, 'work', 'voice.wav')]);
  final(dir, options([])); build(example('gallery')); build(example('susah-tidur'));
  const p = probe(join(dir, 'out/final.mp4')), small = probe(join(dir, 'out/final-wa.mp4')), scenes = json(join(dir, 'work/scenes.json')), colour = spawnSync('ffmpeg', ['-v', 'error', '-i', join(dir, 'out/final.mp4'), '-vf', 'fps=2,signalstats,metadata=print:key=lavfi.signalstats.SATMAX:file=-', '-f', 'null', '-'], { env, encoding: 'utf8' }).stdout.match(/SATMAX=([\d.]+)/g)?.map((x) => Number(x.slice(7))) ?? [99];
  if (p.w !== 1080 || p.h !== 1920 || small.w !== 720 || Math.abs(p.dur - scenes.at(-1).end) > 0.15 || Math.max(...colour) > 6) die(`SELFTEST FAILED: ${JSON.stringify({ p, small, end: scenes.at(-1).end, colour: Math.max(...colour) })}`);
  console.log(`SELFTEST OK  ${scenes.length} scenes, ${p.dur.toFixed(1)} s, no colour. Look at ${join(dir, 'out/final.mp4')}`);
}

if (isMain(import.meta.url)) {
  const usage = readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\nimport ')[0].split('\n').slice(1).map((l) => l.replace(/^\/\/ ?/, '')).join('\n');
  if (command === undefined || /^(help|-h|--help)$/.test(command)) { console.log(usage); process.exit(0); }
  if (!COMMANDS.includes(command)) die(`no command "${command}"\n${usage}`);
  const dir = ['doctor', 'pictures', 'kit', 'gallery', 'selftest'].includes(command) ? null : folder(command, target, rest);
  switch (command) {
    case 'doctor': console.log(doctor() ? 'All set' : 'Fix what is missing first'); break;
    case 'new': create(dir, rest[0]); console.log(dir); break;
    case 'voice': voice(dir, given); break;
    case 'fix': fix(dir, given); break;
    case 'pictures': pictures([target, ...rest].filter(Boolean)); break;
    case 'kit': listed([target, ...rest].filter(Boolean).join(' ')); break;
    case 'draft': await draft(dir); break;
    case 'read': await readPictures(dir, rest[0]); break;
    case 'build': build(dir); break;
    case 'look': look(dir, rest[0]); break;
    case 'render': render(dir); console.log('work/scenes.mp4'); break;
    case 'mix': mix(dir, given); break;
    case 'final': final(dir, given); break;
    case 'sheet': sheet(dir, rest[0]); break;
    case 'gallery': gallery(); break;
    case 'selftest': selftest(); break;
  }
}
