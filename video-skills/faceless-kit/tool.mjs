// Where the tools of the faceless styles are, and how they are started. Everything runs on this computer; nothing here downloads.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const FACELESS_KIT = dirname(fileURLToPath(import.meta.url));
const VIDEO_SKILLS = dirname(FACELESS_KIT);
export const ASSET_KIT = join(VIDEO_SKILLS, 'asset-kit');
export const KIT_DIR = process.env.EDIT_KIT_DIR || resolve(VIDEO_SKILLS, '..', 'assets', 'EditKit');
export const TRANSCRIBE = join(VIDEO_SKILLS, 'VourEditor', 'skill', 'vour-editor', 'scripts', 'transcribe.py');
/** The creator's own sound effects, outside Git like all of assets/. A style names them in its sounds.json (own, things). */
export const OWN_SOUNDS = process.env.VCM_SOUNDS_DIR || resolve(VIDEO_SKILLS, '..', 'assets', 'Sounds');
export const SFX_PACK = join(VIDEO_SKILLS, 'VourEditor', 'skill', 'vour-editor', 'sfx', '71 SFX PACK');
/** The words.txt of a folder of pictures, "id | word word": [{id, words}]. */
export const wordsIn = (dir) => (existsSync(join(dir, 'words.txt')) ? readFileSync(join(dir, 'words.txt'), 'utf8') : '').split('\n').filter(Boolean).map((l) => l.split('|')).map(([id, words]) => ({ id: id.trim(), words: words.trim().split(' ') }));
/** The creator's name for the bottom of every video: the first line of video-skills/watermark.txt, or nothing. */
export const watermark = (file = join(VIDEO_SKILLS, 'watermark.txt')) => (existsSync(file) ? readFileSync(file, 'utf8') : '').split('\n').map((l) => l.trim()).find((l) => l && !l.startsWith('#')) ?? '';

/** The version the Studio exports with, so a render here and an export there are the same picture. */
export const HYPERFRAMES = `hyperframes@${process.env.HF_VERSION || '0.8.181'}`;

export const env = { ...process.env, PATH: ['/opt/homebrew/bin', '/usr/local/bin', process.env.PATH].filter(Boolean).join(delimiter), PYTHONUTF8: '1' };
/** Whether this file was started, not imported. A skill is usually reached through a link, so real paths are compared. */
export const isMain = (url) => Boolean(process.argv[1]) && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(url));

/** A Python with numpy and soundfile: the Studio's, or the one a sibling style set up. */
export function python() {
  const homes = ['.cache/vour-editor', '.gym-edits', '.graphite', '.lightbox'].map((d) => join(homedir(), d, 'venv', 'bin', 'python'));
  return [process.env.VOUR_EDITOR_PY, ...homes].filter((p) => p && existsSync(p))
    .find((p) => spawnSync(p, ['-c', 'import numpy, soundfile'], { env, stdio: 'ignore' }).status === 0) ?? null;
}

/** The ways to start something, with the name of the style in front of what goes wrong. */
export function tool(name) {
  function die(message) { console.error(`${name}: ${message}`); process.exit(1); }
  function run(cmd, args, options = {}) {
    const r = spawnSync(cmd, args, { stdio: 'inherit', env, ...options });
    if (r.error) die(`could not start ${cmd}: ${r.error.message}`);
    if (r.status !== 0 && !options.allowFail && cmd === process.execPath) process.exit(r.status);      // our own scripts have said what is wrong: a line about node after it only misleads
    if (r.status !== 0 && !options.allowFail) die(`${cmd} ${args.slice(0, 5).join(' ')} failed`);
    return r;
  }
  const read = (cmd, args) => run(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8', maxBuffer: 64 << 20 }).stdout;
  /** The renderer writes pages of progress: it is only shown when something goes wrong. */
  function hyperframes(args, options) {
    const r = run('npx', ['-y', HYPERFRAMES, ...args], { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', maxBuffer: 256 << 20, allowFail: true, ...options });
    if (r.status !== 0) die(`the renderer stopped:\n${`${r.stdout}\n${r.stderr}`.split('\n').filter((l) => l.trim() && !l.startsWith('[INFO]')).slice(-14).join('\n')}`);
    return r;
  }
  /** {w, h, dur, video} of a picture, recording or sound. */
  function probe(file) {
    const j = JSON.parse(read('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height:format=duration', '-of', 'json', file]));
    const v = j.streams?.find((s) => s.codec_type === 'video');
    return { w: v?.width, h: v?.height, dur: Number(j.format?.duration ?? 0), video: /\.(mp4|mov|m4v|webm)$/i.test(file) };
  }
  return { die, run, read, hyperframes, probe };
}
