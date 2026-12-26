// Where the tools are. Everything runs on this computer; nothing here downloads.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SKILL = dirname(dirname(fileURLToPath(import.meta.url)));
const VIDEO_SKILLS = resolve(SKILL, '..', '..', '..');
export const ASSET_KIT = join(VIDEO_SKILLS, 'asset-kit');
export const KIT_DIR = process.env.EDIT_KIT_DIR || resolve(VIDEO_SKILLS, '..', 'assets', 'EditKit');
/** Mascots of products, such as Claude Code's. They are not ours to pass on, so they stay on this computer (assets/ is outside git). */
export const MASCOTS = process.env.VCM_MASCOTS_DIR || resolve(VIDEO_SKILLS, '..', 'assets', 'Mascots');
export const TRANSCRIBE = join(VIDEO_SKILLS, 'VourEditor', 'skill', 'vour-editor', 'scripts', 'transcribe.py');
export const SFX_PACK = join(VIDEO_SKILLS, 'VourEditor', 'skill', 'vour-editor', 'sfx', '71 SFX PACK');
const wordsIn = (dir) => (existsSync(join(dir, 'words.txt')) ? readFileSync(join(dir, 'words.txt'), 'utf8') : '').split('\n').filter(Boolean).map((l) => l.split('|')).map(([id, words]) => ({ id: id.trim(), words: words.trim().split(' ') }));
/** The objects of this style and the words they stand for, English and Indonesian: [{id, words}]. */
export const objectWords = () => wordsIn(join(SKILL, 'assets', 'objects'));
/** The objects that may stand alone in a scene, and the words that name the very thing: a book for "buku", not for "belajar". Every
 *  other one is a sign for an idea (a target, a brain, a rocket for "fast"): in a hub or on a card it helps, alone it explains nothing. */
export const ALONE = new Map(`gift gratis free hadiah kado gift bonus reset
bookmark save simpan bookmark tandai
book buku book novel
folder folder
key key token kunci api
card kartu card
banknotes uang cash money gaji rupiah dolar
coins koin coin uang
receipt tagihan struk nota kuitansi bill invoice receipt
envelope surat amplop email surel letter
camera kamera camera foto photo
phone hp ponsel handphone phone smartphone telepon
document dokumen document berkas laporan surat
coffee kopi ngopi coffee
wallet dompet wallet
cart keranjang belanjaan cart
microphone mikrofon mic microphone rekaman
newspaper koran newspaper
spreadsheet spreadsheet excel tabel
box kotak paket box package
trash sampah trash
pencil pensil pencil`.split('\n').map((l) => l.split(' ')).map(([id, ...words]) => [id, words]));
/** The poses of the mascots on this computer, the same way. */
export const mascotWords = () => wordsIn(MASCOTS);
/** The creator's name for the bottom of every video: the first line of video-skills/watermark.txt, or nothing. */
export const watermark = (file = join(VIDEO_SKILLS, 'watermark.txt')) => (existsSync(file) ? readFileSync(file, 'utf8') : '').split('\n').map((l) => l.trim()).find((l) => l && !l.startsWith('#')) ?? '';

/** The version the Studio exports with, so a render here and an export there are the same picture. */
export const HYPERFRAMES = `hyperframes@${process.env.HF_VERSION || '0.8.181'}`;

export const env = { ...process.env, PATH: ['/opt/homebrew/bin', '/usr/local/bin', process.env.PATH].filter(Boolean).join(delimiter), PYTHONUTF8: '1' };
/** Whether this file was started, not imported. The skill is usually reached through a link, so real paths are compared. */
export const isMain = (url) => Boolean(process.argv[1]) && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(url));
export function die(message) { console.error(`slab: ${message}`); process.exit(1); }

export function run(cmd, args, options = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', env, ...options });
  if (r.error) die(`could not start ${cmd}: ${r.error.message}`);
  if (r.status !== 0 && !options.allowFail && cmd === process.execPath) process.exit(r.status);      // our own scripts have said what is wrong: a line about node after it only misleads
  if (r.status !== 0 && !options.allowFail) die(`${cmd} ${args.slice(0, 5).join(' ')} failed`);
  return r;
}
export const read = (cmd, args) => run(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8', maxBuffer: 64 << 20 }).stdout;
/** The renderer writes pages of progress: it is only shown when something goes wrong. */
export function hyperframes(args, options) {
  const r = run('npx', ['-y', HYPERFRAMES, ...args], { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', maxBuffer: 256 << 20, allowFail: true, ...options });
  if (r.status !== 0) die(`the renderer stopped:\n${`${r.stdout}\n${r.stderr}`.split('\n').filter((l) => l.trim() && !l.startsWith('[INFO]')).slice(-14).join('\n')}`);
  return r;
}

/** A Python with numpy and soundfile: the Studio's, or the one a sibling style set up. */
export function python() {
  const homes = ['.cache/vour-editor', '.gym-edits', '.graphite', '.lightbox'].map((d) => join(homedir(), d, 'venv', 'bin', 'python'));
  return [process.env.VOUR_EDITOR_PY, ...homes].filter((p) => p && existsSync(p))
    .find((p) => spawnSync(p, ['-c', 'import numpy, soundfile'], { env, stdio: 'ignore' }).status === 0) ?? null;
}

/** {w, h, dur, video} of a picture, recording or sound. */
export function probe(file) {
  const j = JSON.parse(read('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height:format=duration', '-of', 'json', file]));
  const v = j.streams?.find((s) => s.codec_type === 'video');
  return { w: v?.width, h: v?.height, dur: Number(j.format?.duration ?? 0), video: /\.(mp4|mov|m4v|webm)$/i.test(file) };
}
