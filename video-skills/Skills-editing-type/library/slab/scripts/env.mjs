// Where the tools and the things of this style are. What every faceless style needs comes from faceless-kit.
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tool, wordsIn } from '../../../../faceless-kit/tool.mjs';
export { ASSET_KIT, FACELESS_KIT, HYPERFRAMES, KIT_DIR, OWN_SOUNDS, TRANSCRIBE, env, isMain, python, watermark } from '../../../../faceless-kit/tool.mjs';

export const SKILL = dirname(dirname(fileURLToPath(import.meta.url)));
export const { die, run, hyperframes, probe } = tool('slab');
/** Mascots of products, such as Claude Code's. They are not ours to pass on, so they stay on this computer (assets/ is outside git). */
export const MASCOTS = process.env.VCM_MASCOTS_DIR || resolve(SKILL, '..', '..', '..', '..', 'assets', 'Mascots');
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
trash sampah trash hapus dihapus buang dibuang
pencil pensil pencil
laptop laptop
database database data
headphones headphone headphones earphone
music lagu musik music song
guitar gitar guitar
piano piano
picture gambar picture image gambarnya
globe internet website globe
moon bulan moon
sun matahari sun
safe brankas safe
shield keamanan perlindungan security protection
padlock gembok padlock terkunci dikunci mengunci
server server
cloud awan cloud
chain rantai chain putus terputus diputus
battery baterai battery
trophy piala trophy
bug bug
hacker hacker peretas penipu`.split('\n').map((l) => l.split(' ')).map(([id, ...words]) => [id, words]));
/** The poses of the mascots on this computer, the same way. */
export const mascotWords = () => wordsIn(MASCOTS);
