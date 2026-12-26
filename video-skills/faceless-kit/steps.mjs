// The steps of a faceless edit that are the same in every style: the voice, stills, the render, the sound, the finished files.
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import { FACELESS_KIT, KIT_DIR, OWN_SOUNDS, SFX_PACK, TRANSCRIBE, env, python, tool } from './tool.mjs';
import { spawnSync } from 'node:child_process';

const SOUND = /\.(wav|mp3|m4a|aac|flac|ogg)$/i, MOVIE = /\.(mp4|mov|m4v|webm)$/i;
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));

/** The options after a command: flag('music') takes --music and its value out of them, has('song') a switch. */
export const options = (rest) => ({
  rest,
  flag: (name) => { const i = rest.indexOf(`--${name}`); return i >= 0 ? rest.splice(i, 2)[1] : undefined; },
  has: (name) => { const i = rest.indexOf(`--${name}`); return i >= 0 && Boolean(rest.splice(i, 1)); },
});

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

/** The words as a text to read through, a line for each sentence or longer clause with the second it starts at. */
export function readable(words) {
  const lines = []; let line = [];
  for (const w of words) { line.push(w); if (/[.?!]$/.test(w.w) || (/,$/.test(w.w) && line.length > 5)) { lines.push(line); line = []; } }
  if (line.length) lines.push(line);
  return lines.map((l) => `[${l[0].s.toFixed(2).padStart(6)}] ${l.map((w) => w.w).join(' ')}\n`).join('');
}

/** name: of the command. build(dir, why): why is 'final' before the render that is handed over. sounds: the sounds.json of the style. empty: {title, colour, vendor} of a project before its first build. */
export function steps({ name, build, sounds, empty }) {
  const { die, run, hyperframes, probe } = tool(name), py = () => python() ?? die(`no Python with numpy and soundfile. Run  node ${name}.mjs doctor`);

  /** A project that opens in the Studio as an empty canvas until the first build. */
  function create(dir, recording) {
    for (const d of ['raw', 'work', 'out', 'assets/media', 'comp/assets']) mkdirSync(join(dir, d), { recursive: true });
    if (recording) copyFileSync(resolve(recording), join(dir, 'raw', `voice${extname(recording).toLowerCase()}`));
    const page = join(dir, 'comp', 'index.html');
    if (existsSync(page)) return;
    cpSync(empty.vendor, join(dir, 'comp', 'assets', 'vendor'), { recursive: true });
    writeFileSync(page, `<!doctype html>
<html lang="en"><head><meta charset="UTF-8"><title>${empty.title}</title><script src="assets/vendor/gsap.min.js"></script>
<style>html,body{margin:0;background:${empty.colour}}#root{position:relative;width:1080px;height:1920px;background:${empty.colour}}</style></head>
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
  function voice(dir, { flag, has, rest }) {
    const script = flag('script'), language = flag('language'), keep = has('keep-pauses'), file = script ? null : findVoice(dir, rest[0]);
    if (!script && !file) die(`no recording in raw/ or assets/media.${existsSync(join(dir, 'work/script.md')) ? ' To build on the script until there is one:  voice <dir> --script work/script.md' : ''}`);
    const text = script && [resolve(script), join(dir, script)].find((f) => existsSync(f));
    if (script && !text) die(`no file ${script}`);
    const spelling = !text && existsSync(join(dir, 'work/script.md')) ? ['--spelling', join(dir, 'work/script.md')] : [];
    const attached = join(dir, 'assets/media/attachments.json'), song = existsSync(attached) && json(attached).attachments.some((a) => a.kind === 'audio');      // a long pause is there to hear it
    run(py(), [join(FACELESS_KIT, 'voice.py'), dir, ...(text ? ['--script', text] : [file, '--transcribe', TRANSCRIBE, ...spelling]), ...(language ? ['--language', language] : []), ...(keep ? ['--keep-pauses'] : []), ...(song ? ['--song'] : [])]);
  }
  /** Whether the speech model for Indonesian and other languages is on this computer. */
  const hears = () => Boolean(python()) && spawnSync(python(), [join(FACELESS_KIT, 'voice.py'), '--check'], { env }).status === 0;

  function fix(dir, { rest }) {
    const file = join(dir, 'work', 'words.json');
    let { words } = json(file);
    for (const pair of rest) {
      const [heard, right] = pair.split('=');
      if (!heard?.trim() || !right?.trim()) die(`"${pair}": write it as "heard=right"`);
      const r = fixWords(words, heard, right); words = r.words;
      console.log(`${heard} -> ${right}: ${r.hits || 'not found, nothing changed'}`);
    }
    writeFileSync(file, JSON.stringify({ words })); writeFileSync(join(dir, 'work', 'words.txt'), readable(words));
    console.log('work/words.json and work/words.txt are corrected');
  }

  function look(dir, what) {
    if (!existsSync(join(dir, 'work', 'scenes.json'))) die(`nothing is built yet, so there is nothing to look at. Run  node ${name}.mjs build ${dir}  until it reports nothing after x.`);
    const scenes = json(join(dir, 'work', 'scenes.json')), out = join(dir, 'work', 'look');
    // the last moment a scene stands still, before it leaves
    const rest_ = scenes.map((s) => Math.max(s.start + 0.45 * (s.end - s.start), s.end - 0.57)), cuts = scenes.slice(1).flatMap((s) => [-3, -1, 0, 2, 6, 14].map((f) => s.start + f / 30));
    const times = what === 'cuts' ? cuts : what ? what.split(',').map(Number) : rest_, cols = what === 'cuts' ? 6 : Math.min(6, times.length), file = `work/look${what === 'cuts' ? '-cuts' : what ? '-times' : ''}.jpg`;
    if (times.some((t) => !Number.isFinite(t))) die(`"${what}" is not a list of seconds`);
    rmSync(out, { recursive: true, force: true });
    hyperframes(['snapshot', '--at', times.map((t) => t.toFixed(3)).join(','), '-o', out, '--no-end'], { cwd: join(dir, 'comp') });
    const stills = readdirSync(out).filter((f) => /^frame-.*\.png$/.test(f)), different = new Set(stills.map((f) => createHash('md5').update(readFileSync(join(out, f))).digest('hex'))).size;
    if (stills.length > 2 && different === 1) die('every still is the same picture: the page does not follow the time');
    run('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-pattern_type', 'glob', '-i', join(out, 'frame-*.png'), '-vf', `scale=360:-1,tile=${cols}x${Math.ceil(times.length / cols)}:padding=6:color=0x9a9a9a`, '-frames:v', '1', '-update', '1', join(dir, file)]);
    console.log(`${file}: ${times.length} stills${what ? '' : `, row by row: ${scenes.map((s) => s.id).join(', ')}`}`);
  }

  const render = (dir) => hyperframes(['render', '-q', 'high', '-f', '30', '-o', join(dir, 'work', 'scenes.mp4')], { cwd: join(dir, 'comp') });
  function mix(dir, { flag }) {
    const music = flag('music'), db = flag('music-db'), sfx = flag('sfx');
    if (music && music !== 'none' && !existsSync(resolve(music))) die(`no file ${music}`);
    const long = json(join(dir, 'work', 'scenes.json')).at(-1).end;
    run(py(), [join(FACELESS_KIT, 'mix.py'), dir, '--sounds', sounds, '--kit', KIT_DIR, '--own', OWN_SOUNDS, '--pack', SFX_PACK, '--length', String(long), ...(music && music !== 'none' ? ['--music', resolve(music)] : []), ...(db ? ['--music-db', db] : []), ...(sfx ? ['--sfx', sfx] : [])]);
  }
  function final(dir, given) {
    build(dir, 'final'); mix(dir, given);
    const title = given.rest[0] ?? 'final', out = join(dir, 'out', `${title}.mp4`), small = join(dir, 'out', `${title}-wa.mp4`);
    render(dir);
    mkdirSync(join(dir, 'out'), { recursive: true });
    run('ffmpeg', ['-v', 'error', '-y', '-i', join(dir, 'work', 'scenes.mp4'), '-i', join(dir, 'work', 'mix.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', out]);
    run('ffmpeg', ['-v', 'error', '-y', '-i', out, '-vf', 'scale=720:1280:flags=lanczos,setsar=1', '-c:v', 'libx264', '-profile:v', 'main', '-level', '4.0', '-pix_fmt', 'yuv420p', '-preset', 'medium', '-crf', '23', '-maxrate', '3500k', '-bufsize', '7000k', '-g', '60', '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-movflags', '+faststart', small]);
    const p = probe(out);
    console.log(`${out}: ${p.w}x${p.h}, ${p.dur.toFixed(1)} s, ${(statSync(out).size / 1048576).toFixed(1)} MB\n${small}: for WhatsApp, ${(statSync(small).size / 1048576).toFixed(1)} MB`);
  }
  function sheet(dir, video) {
    const from = video ? resolve(video) : join(dir, 'out', 'final.mp4'), n = Math.ceil(probe(from).dur);
    run('ffmpeg', ['-v', 'error', '-y', '-i', from, '-vf', `fps=1,scale=200:-1,tile=10x${Math.ceil(n / 10)}:padding=4:color=0x9a9a9a`, '-frames:v', '1', '-update', '1', join(dir, 'work', 'sheet.jpg')]);
    console.log('work/sheet.jpg: one picture a second');
  }

  /** The project folder a command was given, or an end with what is wrong about it. */
  function folder(command, target, rest) {
    const dir = target && resolve(target);
    if (!dir) die(`${command} needs the project folder`);
    if (target.startsWith('-')) die(`the project folder comes right after the command: ${name}.mjs ${command} <dir> ${[target, ...rest].join(' ')}`);
    if (command !== 'new' && !existsSync(dir)) die(`no folder ${dir}`);
    if (['work', 'comp', 'raw', 'out', 'assets'].includes(basename(dir)) && existsSync(join(dir, '..', 'comp'))) die(`${dir} is a part of a project. Give the project folder itself: ${resolve(dir, '..')}`);
    return dir;
  }
  return { create, findVoice, voice, hears, fix, look, render, mix, final, sheet, folder, py };
}
