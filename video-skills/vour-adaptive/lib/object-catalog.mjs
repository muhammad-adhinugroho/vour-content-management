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
    meanings: ['chip', 'cpu', 'processor', 'gpu', 'hardware', 'compute', 'computing', 'semiconductor', 'silicon', 'prosesor', 'cip'],
    aliases: ['cpu', 'processor', 'gpu'] },
  { id: 'server', short: 'server rack',
    looks: 'three stacked rack server units with vent slots and status lights, sliding in one by one',
    meanings: ['server', 'servers', 'hosting', 'host', 'datacenter', 'rack', 'deploy', 'backend', 'infrastructure', 'infrastruktur'],
    aliases: ['servers'] },
  { id: 'database', short: 'database cylinders',
    looks: 'three stacked database cylinders that spread apart',
    meanings: ['database', 'data', 'storage', 'records', 'memory', 'store', 'saved', 'penyimpanan', 'simpan', 'memori'],
    aliases: ['db', 'data', 'storage'] },
  { id: 'lock', short: 'padlock',
    looks: 'a padlock whose chrome shackle drops shut over a body with a keyhole',
    meanings: ['lock', 'security', 'secure', 'safe', 'privacy', 'private', 'password', 'protect', 'protection', 'locked', 'keamanan', 'aman', 'kunci', 'privasi', 'lindungi'],
    aliases: ['padlock'] },
  { id: 'chain', short: 'two chain links',
    looks: 'two interlocked chain links',
    meanings: ['chain', 'link', 'links', 'connect', 'connection', 'integration', 'together', 'bond', 'linked', 'rantai', 'hubung', 'terhubung', 'koneksi'],
    aliases: ['link', 'links'] },
  { id: 'mic', short: 'studio microphone',
    looks: 'a studio microphone capsule with a grille, tilting on a U-shaped stand',
    meanings: ['mic', 'microphone', 'podcast', 'voice', 'audio', 'talk', 'speak', 'record', 'interview', 'sound', 'mikrofon', 'suara', 'bicara', 'rekam'],
    aliases: ['microphone', 'podcast'] },
  { id: 'habits', short: 'round dial with dots', idMisleads: true,
    looks: 'a round ratchet dial with seven buttons that lock in one by one, then a check-mark tick',
    meanings: ['dial', 'knob', 'ring', 'ratchet', 'tune', 'adjust', 'level', 'setting', 'putar', 'atur'],
    aliases: ['dial', 'knob'] },
  { id: 'circle', short: 'three people figures',
    looks: 'three people figures (head and shoulders, the front one dark) with an orbit ring and a dot circling them',
    meanings: ['people', 'person', 'relationships', 'relationship', 'social', 'friends', 'friend', 'team', 'community', 'family', 'audience', 'followers', 'others', 'hang', 'surround', 'surrounded', 'network', 'orang', 'teman', 'tim', 'komunitas', 'keluarga', 'lingkungan', 'pergaulan'],
    aliases: ['people', 'group', 'team', 'community', 'orang'] },
  { id: 'globe', short: 'desk globe',
    looks: 'a dark desk globe with white latitude and longitude lines, spinning on a chrome stand',
    meanings: ['globe', 'world', 'global', 'earth', 'international', 'everywhere', 'worldwide', 'country', 'countries', 'travel', 'dunia', 'bumi', 'negara', 'global'],
    aliases: ['world', 'earth', 'dunia'] },
  { id: 'lens', short: 'camera lens',
    looks: 'a black camera lens with a ridged focus ring and an iris aperture that opens',
    meanings: ['lens', 'camera', 'photo', 'photography', 'film', 'filming', 'shoot', 'shooting', 'footage', 'video', 'kamera', 'foto', 'rekam', 'syuting'],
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
    aliases: ['views', 'viewcount'] },
  { id: 'folders', short: 'four file folders',
    looks: 'four file folders in grey and white that merge into one stack',
    meanings: ['folders', 'folder', 'files', 'file', 'organize', 'organise', 'documents', 'projects', 'merge', 'combine', 'everything', 'berkas', 'dokumen', 'proyek', 'gabung'],
    aliases: ['folder', 'files'] },
  { id: 'tiles', short: 'three app tiles',
    looks: 'three app icon tiles: a white spark, a "3D" tile and a play button',
    meanings: ['apps', 'app', 'tools', 'tool', 'icons', 'software', 'platform', 'stack', 'aplikasi', 'alat'],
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
    meanings: ['eyes', 'creepy', 'horror', 'spooky', 'forest', 'scary', 'mystery', 'seram', 'hutan', 'misteri'],
    aliases: ['eyeshine'] },
  { id: 'free', short: 'FREE price tag',
    looks: 'a paper price tag on a string reading "FREE NEW SKILL" (beat.label sets [big, small])',
    meanings: ['free', 'gratis', 'bonus', 'gift', 'giveaway', 'new', 'skill', 'hadiah', 'baru', 'cuma-cuma'],
    aliases: ['gratis', 'freebie'] },
  { id: 'checklist', short: 'weekly habit tracker',
    looks: 'a weekly tracker card titled MY HABITS with day boxes M T W T F S S that get ticked one by one and a progress bar',
    meanings: ['habit', 'habits', 'routine', 'routines', 'daily', 'discipline', 'consistency', 'consistent', 'streak', 'tracker', 'track', 'checklist', 'todo', 'progress', 'week', 'weekly', 'kebiasaan', 'rutin', 'rutinitas', 'harian', 'disiplin', 'konsisten', 'mingguan'],
    aliases: ['habit', 'tracker', 'todo', 'streak'] },
  { id: 'aware', short: 'bust with a halo ring',
    looks: 'a head-and-shoulders bust with a chrome halo ring, a light orbiting the head and rings expanding outward',
    meanings: ['aware', 'awareness', 'conscious', 'consciousness', 'mindful', 'mindfulness', 'self', 'reflect', 'reflection', 'realization', 'realise', 'realize', 'notice', 'attention', 'sadar', 'kesadaran', 'perhatian', 'refleksi', 'diri'],
    aliases: ['awareness', 'self', 'mindful'] },
  { id: 'brain', short: 'brain',
    looks: 'a pale lobed brain with two hemispheres and small pulses running across it',
    meanings: ['brain', 'mind', 'mental', 'mentally', 'think', 'thinking', 'thought', 'thoughts', 'psychology', 'memory', 'smart', 'intelligence', 'intelligent', 'learn', 'learning', 'idea', 'ideas', 'otak', 'pikiran', 'mental', 'berpikir', 'pintar', 'belajar', 'ide'],
    aliases: ['mind', 'mental', 'otak'] },
  { id: 'eye', short: 'single eye',
    looks: 'a single eye with an iris that looks around, then blinks',
    meanings: ['eye', 'see', 'seeing', 'vision', 'visual', 'watch', 'watching', 'look', 'looking', 'observe', 'view', 'perspective', 'focus', 'mata', 'lihat', 'melihat', 'pandangan', 'fokus'],
    aliases: ['vision', 'see'] },
  { id: 'neural', short: 'neural network',
    looks: 'three layers of nodes joined by lines that light up layer by layer',
    meanings: ['ai', 'neural', 'network', 'model', 'models', 'llm', 'deep', 'learning', 'machine', 'ml', 'gpt', 'training', 'train', 'artificial', 'intelligence', 'algorithm', 'jaringan', 'kecerdasan', 'buatan', 'algoritma'],
    aliases: ['ai', 'network', 'model', 'llm'] },
  { id: 'robot', short: 'robot head',
    looks: 'a friendly robot head with a screen face, two blinking eyes and an antenna',
    meanings: ['agen', 'robot', 'bot', 'agent', 'agents', 'assistant', 'automation', 'automate', 'automated', 'autonomous', 'android', 'asisten', 'otomatis', 'otomasi'],
    aliases: ['bot', 'agent', 'assistant'] },
  { id: 'chat', short: 'chat bubbles',
    looks: 'a question bubble, then a reply bubble whose three dots type',
    meanings: ['chat', 'chatbot', 'ask', 'asking', 'question', 'answer', 'reply', 'message', 'conversation', 'talk', 'prompt', 'prompts', 'tanya', 'jawab', 'pesan', 'percakapan', 'obrolan'],
    aliases: ['chatbot', 'message', 'messages'] },
  { id: 'sparkle', short: 'sparkle star',
    looks: 'a large chrome four-point sparkle star with two small ones twinkling',
    meanings: ['magic', 'generate', 'generative', 'new', 'spark', 'sparkle', 'create', 'creative', 'idea', 'amazing', 'wow', 'ajaib', 'baru', 'kreatif', 'buat'],
    aliases: ['magic', 'star', 'generate'] },
  { id: 'coin', short: 'coin with a ₿ glyph',
    looks: 'a thick chrome coin with a ₿ glyph on its face, spinning to face the camera',
    meanings: ['bitcoin', 'btc', 'crypto', 'cryptocurrency', 'coin', 'coins', 'token', 'tokens', 'satoshi', 'money', 'currency', 'koin', 'kripto', 'uang', 'mata'],
    aliases: ['bitcoin', 'btc', 'crypto', 'token'] },
  { id: 'diamond', short: 'crystal octahedron',
    looks: 'a chrome octahedron crystal with a dark core, floating and turning',
    meanings: ['ethereum', 'eth', 'nft', 'nfts', 'gem', 'diamond', 'asset', 'assets', 'digital', 'value', 'web3', 'permata', 'aset'],
    aliases: ['ethereum', 'eth', 'gem'] },
  { id: 'wallet', short: 'wallet taking a coin',
    looks: 'a dark wallet whose flap opens while a ₿ coin slides in',
    meanings: ['wallet', 'wallets', 'savings', 'save', 'saving', 'hold', 'hodl', 'store', 'portfolio', 'funds', 'dompet', 'tabung', 'tabungan', 'simpan'],
    aliases: ['purse', 'savings'] },
  { id: 'blocks', short: 'linked blocks',
    looks: 'four cubes appearing left to right, joined by short chain links',
    meanings: ['blockchain', 'block', 'blocks', 'ledger', 'decentralized', 'decentralised', 'chain', 'onchain', 'transaction', 'transactions', 'mining', 'miner', 'blok', 'transaksi', 'terdesentralisasi'],
    aliases: ['blockchain', 'ledger'] },
  { id: 'candles', short: 'candlestick chart',
    looks: 'a candlestick chart whose candles grow one by one, trending up to an arrow',
    meanings: ['chart', 'charts', 'trading', 'trade', 'trader', 'price', 'prices', 'market', 'markets', 'candle', 'candles', 'pump', 'gains', 'profit', 'stock', 'stocks', 'invest', 'investing', 'investment', 'growth', 'grafik', 'harga', 'pasar', 'saham', 'investasi', 'untung', 'cuan'],
    aliases: ['chart', 'trading', 'market'] },
  { id: 'key', short: 'chrome key',
    looks: 'a chrome key with a round bow and teeth that turns',
    meanings: ['key', 'keys', 'private', 'seed', 'password', 'passwords', 'access', 'unlock', 'login', 'credential', 'kunci', 'sandi', 'akses', 'buka'],
    aliases: ['privatekey', 'password'] },
  { id: 'exchange', short: 'two chasing arrows',
    looks: 'two curved arrows chasing each other in a circle',
    meanings: ['exchange', 'swap', 'trade', 'convert', 'conversion', 'transfer', 'sync', 'cycle', 'loop', 'tukar', 'konversi', 'transfer', 'siklus'],
    aliases: ['swap', 'convert', 'sync'] },
  { id: 'keyboard', short: 'keyboard typing',
    looks: 'a keyboard with letter legends whose keys press one by one, typing the beat keyword',
    meanings: ['keyboard', 'type', 'typing', 'typed', 'write', 'writing', 'keys', 'input', 'ketik', 'mengetik', 'menulis', 'keyboard', 'tulis'],
    aliases: ['typing', 'keys'] },
  { id: 'laptop', short: 'laptop with code',
    looks: 'a laptop that opens to a dark screen where lines of code are written',
    meanings: ['laptop', 'computer', 'pc', 'work', 'working', 'develop', 'development', 'build', 'building', 'macbook', 'notebook', 'komputer', 'kerja', 'bangun'],
    aliases: ['computer', 'pc', 'notebook'] },
  { id: 'cloud', short: 'cloud with upload arrow',
    looks: 'a puffy white cloud with an arrow rising into it',
    meanings: ['cloud', 'upload', 'uploading', 'sync', 'online', 'storage', 'backup', 'saas', 'internet', 'awan', 'unggah', 'daring'],
    aliases: ['upload', 'online'] },
  { id: 'codewin', short: 'code editor window',
    looks: 'a dark code editor window with a </> mark and code lines appearing',
    meanings: ['code', 'coding', 'coder', 'script', 'scripts', 'programming', 'program', 'developer', 'developers', 'api', 'apis', 'software', 'function', 'kode', 'ngoding', 'pemrograman', 'program'],
    aliases: ['code', 'editor', 'api'] },
  { id: 'gear', short: 'two meshing gears',
    looks: 'two meshing gears turning against each other',
    meanings: ['gear', 'gears', 'settings', 'setting', 'system', 'process', 'mechanism', 'engineering', 'engine', 'workflow', 'configure', 'config', 'optimize', 'sistem', 'proses', 'mesin', 'alur'],
    aliases: ['settings', 'system', 'workflow'] },
  { id: 'shield', short: 'shield with a check',
    looks: 'a dark shield on which a white check mark lands',
    meanings: ['security', 'secure', 'safe', 'safety', 'protect', 'protection', 'protected', 'privacy', 'defend', 'defense', 'trust', 'verified', 'scam', 'hack', 'hacker', 'keamanan', 'aman', 'lindungi', 'perlindungan', 'privasi', 'penipuan'],
    aliases: ['security', 'protect'] },
  { id: 'rocket', short: 'rocket lifting off',
    looks: 'a white rocket with fins lifting off over a flickering flame',
    meanings: ['rocket', 'launch', 'launching', 'growth', 'grow', 'fast', 'faster', 'speed', 'scale', 'scaling', 'boost', 'start', 'startup', 'moon', 'roket', 'luncur', 'tumbuh', 'cepat', 'mulai'],
    aliases: ['launch', 'startup', 'growth'] },
  { id: 'plug', short: 'plug into socket',
    looks: 'a plug sliding into a wall socket',
    meanings: ['plug', 'plugin', 'plugins', 'integrate', 'integration', 'connect', 'connector', 'power', 'socket', 'hook', 'mcp', 'colokan', 'sambung', 'integrasi'],
    aliases: ['plugin', 'connector', 'mcp'] },
  { id: 'mobile', short: 'smartphone app grid',
    looks: 'a smartphone with an app icon grid and a tap ripple on one icon',
    meanings: ['mobile', 'phone', 'smartphone', 'app', 'apps', 'android', 'iphone', 'tap', 'ponsel', 'hp', 'aplikasi'],
    aliases: ['iphone', 'handphone'] },
  { id: 'rack', short: 'server rack with lights',
    looks: 'a dark server rack whose status lights blink row by row',
    meanings: ['datacenter', 'rack', 'racks', 'infrastructure', 'compute', 'gpu', 'gpus', 'cluster', 'node', 'nodes', 'pusat', 'infrastruktur'],
    aliases: ['datacentre', 'cluster'] },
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
  // an id that names something the model does not show (the V2 'habits' dial) never counts as a match
  const names = entry.idMisleads ? [...entry.aliases] : [entry.id, ...entry.aliases];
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

/** The words a beat says: its keyword, its lead and the caption words spoken while it is on screen. */
export function beatWords(beat, caps = []) {
  const fromCaps = caps.flatMap((c) => (c.words ?? []).filter((w) => Array.isArray(w) && w[1] >= beat.on - 0.05 && w[1] < beat.off));
  return [...(beat.keyword ?? []), ...(beat.lead ?? []), ...fromCaps].map((w) => (Array.isArray(w) ? w[0] : w));
}

/**
 * Whether the beat's 3D object shows what the speaker says. Returns {error, warning} (each a string or null):
 * - error: the object matches none of the beat's words (a viewer would not see why it is there). An explicit
 *   `objReason` on the beat downgrades it to a warning.
 * - warning: another object of the register fits the words at least 2 points better.
 * A beat without obj (a text card) is always fine.
 */
export function objectMeaningCheck(beat, index, register = beat.register, caps = []) {
  const ids = REGISTER_OBJECTS[register];
  const chosen = BY_ID.get(resolveObject(beat.obj));
  if (!ids || !chosen) return { error: null, warning: null };
  const words = beatWords(beat, caps);
  const mine = scoreObject(chosen, words).score;
  const ranked = rankObjects(words, ids.filter((id) => id !== chosen.id)).filter((o) => o.score >= 2);
  const said = words.slice(0, 6).map((w) => `"${w}"`).join(', ');
  const name = (o) => (o.aliases[0] && o.aliases[0] !== o.id ? `${o.aliases[0]} (${o.id}: ${o.short})` : `${o.id} (${o.short})`);
  if (mine === 0) {
    const tryThese = ranked.slice(0, 2).map(name).join(' or ');
    const msg = `beat ${index}: object "${chosen.id}" (${chosen.short}) does not match what is said (${said || 'no words'}); `
      + (tryThese ? `try ${tryThese}, or ` : '') + 'leave obj out for a text card';
    return beat.objReason ? { error: null, warning: `${msg} (kept: objReason "${beat.objReason}")` } : { error: msg, warning: null };
  }
  const [best] = ranked;
  if (best && best.score >= mine + 2) {
    return { error: null, warning: `beat ${index}: ${best.hits.map((h) => `"${h}"`).join(', ')} suggests ${name(best)}, not ${chosen.id} (${chosen.short}); run \`va objects ${best.hits.map(normWord).join(' ')}\`` };
  }
  return { error: null, warning: null };
}

/**
 * The catalog as a Markdown table, carried between `<!-- objects:catalog -->` markers: in full by reference/registers.md,
 * compact (id, short look, aliases) by SKILL.md. test/docs.test.mjs keeps both equal to this output.
 */
export function catalogMarkdown({ compact = false } = {}) {
  const lb = new Set(LIGHTBOX_OBJECTS);
  const cell = (x) => String(x).replace(/\|/g, '\\|');
  if (compact) {
    // one line per object, short: the full table with meanings is in reference/registers.md
    return OBJECT_CATALOG.map((o) => `\`${o.id}\` ${cell(o.short)}${lb.has(o.id) ? '' : ' (graphite only)'}`).join(' · ');
  }
  const rows = OBJECT_CATALOG.map((o) => `| \`${o.id}\` | ${cell(o.looks)} | ${o.aliases.join(', ')} | ${o.meanings.slice(0, 8).join(', ')} | ${lb.has(o.id) ? 'graphite, lightbox' : 'graphite'} |`);
  return ['| obj | looks like | aliases | means (first words; `va objects` lists all) | registers |', '|---|---|---|---|---|', ...rows].join('\n');
}
