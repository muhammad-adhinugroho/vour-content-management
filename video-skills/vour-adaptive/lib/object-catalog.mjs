// What every 3D object looks like and what it can mean, so the agent picks the object by what the speaker means.
// One entry per id the graphite register renders (lib/graphite-objects.mjs: the shared V2 models in
// template/comp/assets/objects3d.js, then Graphite's card objects in graphite3d.js); lightbox renders the first 12.
// `looks` is what the model really draws (read from its builder), `short` the few words a warning prints,
// `meanings` the English and Indonesian words a line can use for it, `aliases` other ids a plan may write for it
// (resolved to the real id by normalizeForFormat). test/objects.test.mjs keeps the ids equal to both registers' lists
// and the aliases unique.
import { GRAPHITE_OBJECTS } from './graphite-objects.mjs';
import { LIGHTBOX_OBJECTS } from './lightbox-objects.mjs';

export const OBJECT_CATALOG = [
  { id: 'terminal', short: 'terminal window',
    looks: 'a terminal window slab with three window dots, a > prompt chevron and a sliding cursor bar',
    meanings: ['terminal', 'command', 'cli', 'code', 'coding', 'script', 'developer', 'programmer', 'shell', 'prompt', 'run', 'install', 'kode', 'ngoding', 'perintah', 'jalankan'],
    aliases: ['cli', 'console', 'shell'] },
  { id: 'browser', short: 'browser window',
    looks: 'a browser window with an address bar, a hero banner holding a small 3D gem and three tiles popping up',
    meanings: ['browser', 'website', 'web', 'site', 'page', 'landing', 'internet', 'online', 'url', 'app', 'situs', 'halaman', 'aplikasi'],
    aliases: ['web', 'website', 'page'] },
  { id: 'chip', short: 'CPU chip',
    looks: 'a square CPU chip with pins on all four sides and a raised die split into four squares',
    meanings: ['chip', 'cpu', 'processor', 'ai', 'model', 'compute', 'hardware', 'gpu', 'brain', 'smart', 'intelligence', 'prosesor', 'otak', 'pintar', 'kecerdasan'],
    aliases: ['cpu', 'processor', 'gpu'] },
  { id: 'server', short: 'server rack',
    looks: 'three stacked rack server units with vent slots and status lights, sliding in one by one',
    meanings: ['server', 'hosting', 'cloud', 'backend', 'deploy', 'infrastructure', 'api', 'scale', 'infrastruktur'],
    aliases: ['rack', 'cloud', 'hosting'] },
  { id: 'database', short: 'database cylinders',
    looks: 'three stacked database cylinders that spread apart',
    meanings: ['database', 'data', 'storage', 'records', 'memory', 'store', 'saved', 'penyimpanan', 'simpan', 'memori'],
    aliases: ['db', 'data', 'storage'] },
  { id: 'lock', short: 'padlock',
    looks: 'a padlock whose chrome shackle drops shut over a body with a keyhole',
    meanings: ['lock', 'security', 'secure', 'safe', 'privacy', 'private', 'password', 'protect', 'protection', 'locked', 'keamanan', 'aman', 'kunci', 'privasi', 'lindungi'],
    aliases: ['padlock', 'security'] },
  { id: 'chain', short: 'two chain links',
    looks: 'two interlocked chain links',
    meanings: ['chain', 'link', 'connect', 'connection', 'integration', 'together', 'blockchain', 'bond', 'linked', 'rantai', 'hubung', 'terhubung', 'koneksi', 'integrasi'],
    aliases: ['link', 'links'] },
  { id: 'mic', short: 'studio microphone',
    looks: 'a studio microphone capsule with a grille, tilting on a U-shaped stand',
    meanings: ['mic', 'microphone', 'podcast', 'voice', 'audio', 'talk', 'speak', 'record', 'interview', 'sound', 'mikrofon', 'suara', 'bicara', 'rekam'],
    aliases: ['microphone', 'podcast'] },
  { id: 'habits', short: 'habit dial',
    looks: 'a round ratchet dial with seven buttons that lock in one by one, then a check-mark tick',
    meanings: ['habit', 'habits', 'routine', 'daily', 'discipline', 'consistency', 'consistent', 'progress', 'streak', 'practice', 'kebiasaan', 'rutin', 'harian', 'disiplin', 'konsisten'],
    aliases: ['dial', 'habit', 'routine'] },
  { id: 'circle', short: 'three people figures',
    looks: 'three people figures (head and shoulders, the front one dark) with an orbit ring and a dot circling them',
    meanings: ['people', 'person', 'relationships', 'relationship', 'mental', 'mindset', 'social', 'friends', 'friend', 'team', 'community', 'family', 'audience', 'followers', 'circle', 'others', 'hang', 'mind', 'thoughts', 'orang', 'teman', 'tim', 'komunitas', 'keluarga', 'hubungan', 'pikiran', 'sosial', 'lingkaran'],
    aliases: ['people', 'group', 'team', 'community', 'orang'] },
  { id: 'globe', short: 'desk globe',
    looks: 'a dark desk globe with white latitude and longitude lines, spinning on a chrome stand',
    meanings: ['globe', 'world', 'global', 'earth', 'international', 'everywhere', 'worldwide', 'country', 'countries', 'awareness', 'dunia', 'bumi', 'negara'],
    aliases: ['world', 'earth', 'dunia'] },
  { id: 'lens', short: 'camera lens',
    looks: 'a black camera lens with a ridged focus ring and an iris aperture that opens',
    meanings: ['lens', 'camera', 'focus', 'photo', 'photography', 'video', 'film', 'see', 'view', 'vision', 'look', 'watch', 'perspective', 'kamera', 'fokus', 'foto', 'lihat', 'pandangan'],
    aliases: ['camera', 'kamera'] },
  { id: 'tag', short: 'price tag',
    looks: 'a paper price tag on a string, swinging; it reads "$$$ PRICE" unless beat.label sets [big, small]',
    meanings: ['price', 'cost', 'expensive', 'cheap', 'money', 'pay', 'sale', 'deal', 'discount', 'dollar', 'harga', 'mahal', 'murah', 'uang', 'bayar', 'diskon'],
    aliases: ['price', 'pricetag'] },
  { id: 'calendar', short: 'flip calendar',
    looks: 'a flip calendar whose pages run from JAN to DEC, faster and faster',
    meanings: ['calendar', 'month', 'months', 'year', 'years', 'week', 'weeks', 'date', 'schedule', 'deadline', 'time', 'long', 'bulan', 'tahun', 'minggu', 'jadwal', 'tanggal', 'lama'],
    aliases: ['months', 'schedule'] },
  { id: 'phone', short: 'phone with a view counter',
    looks: 'a smartphone showing a video thumbnail and a view counter climbing to 4.8 million',
    meanings: ['phone', 'views', 'viral', 'video', 'content', 'social', 'tiktok', 'reels', 'instagram', 'youtube', 'million', 'mobile', 'hp', 'ponsel', 'penonton', 'juta', 'konten'],
    aliases: ['smartphone', 'views', 'mobile'] },
  { id: 'folders', short: 'four file folders',
    looks: 'four file folders in grey and white that merge into one stack',
    meanings: ['folders', 'folder', 'files', 'file', 'organize', 'organise', 'documents', 'projects', 'merge', 'combine', 'everything', 'berkas', 'dokumen', 'proyek', 'gabung'],
    aliases: ['folder', 'files'] },
  { id: 'tiles', short: 'three app tiles',
    looks: 'three app icon tiles: a white spark, a "3D" tile and a play button',
    meanings: ['apps', 'app', 'tools', 'tool', 'icons', 'software', 'platform', 'stack', 'claude', 'chatgpt', 'ai', 'aplikasi', 'alat'],
    aliases: ['apps', 'icons', 'tools'] },
  { id: 'clock', short: 'alarm clock',
    looks: 'a chrome twin-bell alarm clock whose hands run through the night, then it rings',
    meanings: ['clock', 'time', 'hour', 'hours', 'minutes', 'alarm', 'wake', 'morning', 'sleep', 'night', 'late', 'early', 'waktu', 'jam', 'menit', 'pagi', 'tidur', 'malam', 'bangun'],
    aliases: ['alarm', 'time', 'jam'] },
  { id: 'card', short: 'payment card',
    looks: 'a dark metal payment card ("MONTHLY PLAN", •••• 4092) turning toward the camera',
    meanings: ['card', 'subscription', 'payment', 'pay', 'credit', 'bank', 'billing', 'monthly', 'plan', 'purchase', 'buy', 'kartu', 'langganan', 'pembayaran', 'bulanan', 'beli'],
    aliases: ['creditcard', 'subscription', 'payment'] },
  { id: 'eyes', short: 'app icon with glowing eyes',
    looks: 'a black glossy app icon with two glowing eyes in a pine forest that blink once',
    meanings: ['eyes', 'eye', 'watching', 'watch', 'seen', 'notice', 'attention', 'dark', 'night', 'mystery', 'creepy', 'mata', 'melihat', 'perhatian', 'gelap'],
    aliases: ['eye', 'eyeshine'] },
  { id: 'free', short: 'FREE price tag',
    looks: 'a paper price tag on a string reading "FREE NEW SKILL" (beat.label sets [big, small])',
    meanings: ['free', 'gratis', 'bonus', 'gift', 'giveaway', 'new', 'skill', 'hadiah', 'baru', 'cuma-cuma'],
    aliases: ['gratis', 'freebie'] },
];

const BY_ID = new Map(OBJECT_CATALOG.map((o) => [o.id, o]));
const ALIAS = new Map(OBJECT_CATALOG.flatMap((o) => o.aliases.map((a) => [a, o.id])));

/** Lower case, letters and digits only ("Mental," → "mental", "I'm" → "im"). */
export const normWord = (w) => String(w).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');

/** The catalog entry of a real object id, or null. */
export const objectInfo = (id) => BY_ID.get(id) ?? null;

/** The real id for an id or alias (case-insensitive); unknown names come back unchanged. */
export function resolveObject(name) {
  if (typeof name !== 'string') return name;
  if (BY_ID.has(name)) return name;
  const k = name.toLowerCase();
  return BY_ID.has(k) ? k : ALIAS.get(k) ?? name;
}

/** The ids each register renders. */
export const REGISTER_OBJECTS = { graphite: GRAPHITE_OBJECTS, lightbox: LIGHTBOX_OBJECTS };

/**
 * How well an object fits the words: 3 per word equal to its id or an alias, 2 per word in its meanings,
 * 1 per word of 4+ letters sharing a 4-letter start with one of them. Returns {score, hits: [word]}.
 */
export function scoreObject(entry, words) {
  let score = 0;
  const hits = [];
  const names = [entry.id, ...entry.aliases];
  for (const raw of words) {
    const w = normWord(raw);
    if (!w) continue;
    let s = 0;
    if (names.includes(w)) s = 3;
    else if (entry.meanings.includes(w)) s = 2;
    else if (w.length >= 4 && [...names, ...entry.meanings].some((m) => m.length >= 4 && m.slice(0, 4) === w.slice(0, 4))) s = 1;
    if (s) { score += s; hits.push(raw); }
  }
  return { score, hits };
}

/** Objects ranked for the words (best first), each {id, score, hits, short, looks}; `ids` limits the candidates. */
export function rankObjects(words, ids = OBJECT_CATALOG.map((o) => o.id)) {
  return ids.map((id) => BY_ID.get(id)).filter(Boolean)
    .map((o) => ({ ...scoreObject(o, words), id: o.id, short: o.short, looks: o.looks, aliases: o.aliases }))
    .sort((a, b) => b.score - a.score || ids.indexOf(a.id) - ids.indexOf(b.id));
}

function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return d[a.length][b.length];
}

/** Up to n ids of `ids` closest to an unknown name: by meaning first, then by spelling of the id or an alias. */
export function closestObjects(name, ids, n = 3) {
  const w = normWord(name);
  return ids.map((id) => BY_ID.get(id)).filter(Boolean).map((o) => ({
    id: o.id, short: o.short,
    meaning: scoreObject(o, [name]).score,
    spelling: Math.min(...[o.id, ...o.aliases].map((x) => editDistance(w, x))),
  })).sort((a, b) => b.meaning - a.meaning || a.spelling - b.spelling).slice(0, n);
}

/**
 * The words of a beat that say what it means: keyword first, then lead. A warning when another object of the
 * register fits them at least 2 points better than the chosen one (and the chosen one scores under 2).
 * Returns the warning text or null.
 */
export function objectMeaningWarning(beat, index, register = beat.register) {
  const ids = REGISTER_OBJECTS[register];
  const chosen = BY_ID.get(resolveObject(beat.obj));
  if (!ids || !chosen) return null;
  const words = [...(beat.keyword ?? []), ...(beat.lead ?? [])].map((w) => (Array.isArray(w) ? w[0] : w));
  const mine = scoreObject(chosen, words).score;
  const [best] = rankObjects(words, ids.filter((id) => id !== chosen.id));
  if (!best || best.score < 2 || best.score < mine + 2) return null;
  const said = best.hits.map((h) => `"${h}"`).join(', ');
  const name = best.aliases[0] && best.aliases[0] !== best.id ? `${best.aliases[0]} (${best.id}: ${best.short})` : `${best.id} (${best.short})`;
  return `beat ${index}: ${said} suggests ${name}, not ${chosen.id} (${chosen.short}); run \`va objects ${best.hits.map(normWord).join(' ')}\``;
}

/**
 * The catalog as a Markdown table, carried between `<!-- objects:catalog -->` markers: in full by reference/registers.md,
 * compact (id, short look, aliases) by SKILL.md. test/docs.test.mjs keeps both equal to this output.
 */
export function catalogMarkdown({ compact = false } = {}) {
  const lb = new Set(LIGHTBOX_OBJECTS);
  const cell = (x) => String(x).replace(/\|/g, '\\|');
  if (compact) {
    return ['| obj | looks like | aliases |', '|---|---|---|',
      ...OBJECT_CATALOG.map((o) => `| \`${o.id}\`${lb.has(o.id) ? '' : ' (graphite only)'} | ${cell(o.short)} | ${o.aliases.join(', ')} |`)].join('\n');
  }
  const rows = OBJECT_CATALOG.map((o) => `| \`${o.id}\` | ${cell(o.looks)} | ${o.aliases.join(', ')} | ${o.meanings.slice(0, 8).join(', ')} | ${lb.has(o.id) ? 'graphite, lightbox' : 'graphite'} |`);
  return ['| obj | looks like | aliases | means (first words; `va objects` lists all) | registers |', '|---|---|---|---|---|', ...rows].join('\n');
}
