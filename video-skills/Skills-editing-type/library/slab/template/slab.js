// What a scene can show. scenes.js imports the helpers below; each one only describes a picture, visuals.js draws it.
//
// A mark is what sits on a badge or a tile: a logo ('claude'), one of the objects of this style ('gift'), a line icon of the
// asset kit ('database', or 'icon:key' when something else has that name), a picture of the user ('foto.png'), or letters
// ('text:PDF').
// `when` is a word of the scene, as it is said: 'Claude', 'Claude#2' for the second time, 'Claude+0.4' a little later.
// Without it a logo lands when its product is named, and everything else lands one after another.

/** A screen on a floating slab: a screenshot or recording from assets/media, or code(), terminal(), repo().
 *  focus: [['words on the screenshot', when]] moves in until they read; text: 70 closer than the usual 50 px high
 *  select: [[words, when]] selects them like a mouse would, in code and terminals too. Words that stand on a page more than
 *  once: the largest are taken, 'MIT license#2' takes the second from the top.
 *  zoom: [[when, x, y, z]] moves in on a spot of a screenshot or recording, x and y from 0 to 1 · click: [when, x, y]
 *  badges: [mark, mark] at the top left and bottom right corner · crack: when, the slab breaks like glass
 *  from: 'clawd-typing' or 'github': who it belongs to or who works on it, standing above on a line
 *  guest: 'clawd-typing' or [object, when], an object that stands on the lower right corner
 *  A picture without focus, select or zoom is shown whole, whatever its shape: what an AI made, a photo, a drawing.
 *  recordings: from (second to start at), speed */
export const slab = (what, o = {}) => ({ kind: 'slab', ...(typeof what === 'string' ? { file: what } : what), ...o });
/** lines: ['const a = 1', ['say(a)', when]]. The first are there, the others typed one after another or on their word.
 *  At most 9 lines of 38 characters, or the text gets too small for a phone. */
export const code = (title, lines) => ({ window: 'code', title, lines });
/** A line that starts with "$ " is typed as a command, the others are its output. */
export const terminal = (lines, title = 'Terminal') => ({ window: 'terminal', title, lines });
/** Only what the page of the repo shows. facts: [['stars', '12.4k', when]]: each comes on its word, or when its name or value is said. */
export const repo = (o) => ({ window: 'repo', ...o });

/** The subject in the middle, tiles around it on lines, turning slowly: what it can do, makes, or works with. The way to show
 *  several things at once. hub('claude-code', ['microsoft-word', 'text:PDF']). secret: true keeps them blurred until named. */
export const hub = (center, around, o = {}) => ({ kind: 'hub', center, around, ...o });
/** Badges on a dashed circle, landing one by one: things that belong together. */
export const ring = (items, o = {}) => ({ kind: 'ring', items, ...o });
/** Badges scattered close together: many of one kind, that belong to nobody. When somebody does something with them: hub. */
export const cluster = (items, o = {}) => ({ kind: 'cluster', items, ...o });
/** Up to 3 tiles in a fan and lines down to up to 3 badges: these work with those. */
export const fan = (items, under = [], o = {}) => ({ kind: 'fan', items, under, ...o });
/** A chain from top to bottom: what becomes of what. A step is a mark, 'card:SKILL.md' (a plate with that text), or [either, when,
 *  {label: 'words'}]. The mascot stands in it without a badge. carry: an icon that travels down it. */
export const flow = (steps, o = {}) => ({ kind: 'flow', steps, ...o });
/** The opening of a chapter: its logo hangs from the subject of the whole video, at the bottom edge. */
export const pendant = (item, from, o = {}) => ({ kind: 'pendant', item, from, ...o });
/** One thing replaces another. when: the word that crosses the old one out. */
export const swap = (from, to, o = {}) => ({ kind: 'swap', from, to, ...o });
/** Up to 3 phones with the user's vertical pictures or videos. */
export const phones = (files, o = {}) => ({ kind: 'phones', files, ...o });
/** A pile of notifications. each: {mark, title, text}, in the words that are said. */
export const notes = (list, o = {}) => ({ kind: 'notes', list, ...o });
/** A calendar page that stops on the day. calendar(25, 'Desember', 2026, {when: '25'}) */
export const calendar = (day, month, year = '', o = {}) => ({ kind: 'calendar', day, month, year, ...o });
/** A limit or a level that fills or runs out, from 0 to 1. For a number that is said: counter. meter({label: 'Limit', from: 0.95, to: 0, when: 'reset'}); bars: 2 shows two of them. */
export const meter = (o) => ({ kind: 'meter', ...o });
/** A number as large as the screen allows, its digits rolling like a counter until they stop on the word that says it:
 *  counter('10%', {when: '10%'}), counter('128.662', {from: '0', label: 'bintang'}). A percentage also lights that many of ten dots
 *  (dots: false for none). Put the number itself in ( ) and let the sentence stand round it: text, ===, text. */
export const counter = (to, o = {}) => ({ kind: 'counter', to: String(to), ...o });
/** A number that rolls to another on its word, such as a price. price('$20', '$0', {when: 'gratis', label: 'per bulan'}) */
export const price = (from, to, o = {}) => ({ kind: 'price', from, to, ...o });
/** A prompt box in which these words are typed, then sent: with the voice when the scene says them, else from `when` on. */
export const prompt = (text, o = {}) => ({ kind: 'prompt', text, ...o });
/** Plates one under the other, each with a logo or object, a title and a line about it: what is in it, what each one does.
 *  cards([{mark: 'microsoft-word', title: 'Word', text: 'bikin dan edit', when}, ...], {from: 'clawd'}): who they come from, above, on a line.
 *  Points that take a sentence each: the same cards in every scene, done: 0, then done: 1, done: 2: what was named stays clear,
 *  what comes later stays blurred. A timeline has done too. */
export const cards = (list, o = {}) => ({ kind: 'cards', list, ...o });
/** The same thing twice, the second better: before and after, without and with. Each is {title, note, text, mark}, note is a number
 *  or a short word at its right; the second one lands on `when`, dark. Texts and numbers from an attachment or as they are said.
 *  Two pictures instead of texts: versus({title: 'Prompt biasa', picture: 'a.png'}, {title: 'Prompt lengkap', picture: 'b.png'}, {when}).
 *  Without a number or a picture both texts are written out, the same ordinary task done both ways: "faster" shows nothing. */
export const versus = (before, after, o = {}) => ({ kind: 'versus', before, after, ...o });
/** A conversation. chat([['me', 'the question'], ['claude', 'the answer', when]]): 'me' stands at the right, a logo at the left.
 *  A message can be a picture the user attached, shown whole: ['openai', 'hasil.png', when], what came out of the prompt above it. */
export const chat = (list, o = {}) => ({ kind: 'chat', list, ...o });
/** A spreadsheet that works: sheet({name: 'biaya.xlsx', head: ['Pos', 'Biaya'], rows: [['Sewa', 1200000]], total: ['Total', '=SUM(B2:B2)'],
 *  when: 'rumus', done: 'jalan'}). The formula is typed from `when` on, at `done` its real result stands there. */
export const sheet = (o) => ({ kind: 'sheet', ...o });
/** A web page that is designed before your eyes. It starts as the page every AI makes; type, color and layout each say on which word
 *  that part changes. title: a few words for its headline. same: 3 shows three of them that look alike, and nothing changes. */
export const site = (title, o = {}) => ({ kind: 'site', title, ...o });
/** A song or a sound the user attached: it is heard from `when` to the end of the scene, soft under the voice and full where the voice
 *  is silent, while its real waveform runs along. song('lagu.mp3', {title: 'Hujan sore', when: 'begini', cover: 'cover.png'}).
 *  cover: a picture or an object, headphones when there is none · from: the second of the song to start at. */
export const song = (file, o = {}) => ({ kind: 'song', file, ...o });
/** File cards: files(['PDF', 'EPUB']) */
export const files = (names, o = {}) => ({ kind: 'files', names, ...o });
/** Bars with the numbers that are said: bars([['Claude', 80, when], ['GPT', 72]], {unit: '%'}) */
export const bars = (rows, o = {}) => ({ kind: 'bars', rows, ...o });
/** What came after what, from top to bottom: the line goes on to each when its date or title is said. timeline([{date: 'Nov 2022',
 *  title: 'ChatGPT rilis', text, mark: 'openai', when}]), up to 4. For news, a history, a plan, the steps of a day. */
export const timeline = (list, o = {}) => ({ kind: 'timeline', list, ...o });
/** One number over time: a line that climbs or falls from point to point, its number counting along. trend([['2022', 1],
 *  ['2023', 100, when]], {label: 'Pengguna ChatGPT', unit: ' juta'}), up to 6. Only numbers that are said or attached. */
export const trend = (points, o = {}) => ({ kind: 'trend', points, ...o });
/** Two or three things side by side on the same questions: compare(['openai', 'claude'], [['Bikin gambar', ['v', 'x'], when]]).
 *  A cell is 'v', 'x', a short word, or '' when nothing is said about it: an 'x' claims that it cannot. */
export const compare = (columns, rows, o = {}) => ({ kind: 'compare', columns, rows, ...o });
/** How a language model writes: a sentence, the words it may go on with, and on `when` the first of them is taken.
 *  guess('Ibu kota Indonesia adalah', ['Jakarta', 'Bandung', 'Medan'], {when: 'Jakarta'}). No percentages: nobody measured them. */
export const guess = (text, words, o = {}) => ({ kind: 'guess', text, words, ...o });
/** A phone that rings: call('Anak', {from: 'Nomor tidak dikenal', answer: when, end: when}). mark: a picture instead of its first
 *  letter. texts: ['Panggilan masuk', 'Panggilan berakhir'] in the language of the voice. */
export const call = (name, o = {}) => ({ kind: 'call', name, ...o });
/** One object of this style, large: object('gift'). Never two side by side: that is decoration, show what they do to each other.
 *  when: the word it acts on · act: 'jump' (default), 'shake', 'lift', 'tip' · badges as on a slab. `kit objects` lists them.
 *  It can also have: holds: a mark in its raised hand, there from the cut or [mark, when] · thinks: [mark, when], in a cloud above
 *  it · says: ['?', when] or ['!', when] beside its head · tags: up to 3 [label, when] stuck on it, blurred until they are said. */
export const object = (items, o = {}) => ({ kind: 'object', items: Array.isArray(items) ? items : [items], ...o });
/** One big tile with a logo or an icon. */
export const tile = (mark, o = {}) => ({ kind: 'tile', mark, ...o });
/** Anything else: draw((g, ui) => {...}, {w: 600, h: 400}). See "Drawing your own" in SKILL.md. */
export const draw = (paint, o = {}) => ({ kind: 'draw', paint, w: 600, h: 400, ...o });

/* ------------------------------------------------------------ times, sizes and sounds of each picture (no page needed) */

const isPair = (x) => Array.isArray(x);
/** The name of a picture, of a sound. */
const isShot = (x) => typeof x === 'string' && /^\S+\.(png|jpe?g|webp)$/i.test(x);
export const isSound = (x) => typeof x === 'string' && /\.(mp3|wav|m4a|aac|flac|ogg)$/i.test(x);
/** A picture that nobody reads from and that is not moved in on: it is shown whole. */
export const isWhole = (v, m) => Boolean(v.file && m?.w && !m.phone && !m.narrow && !v.focus && !v.select && !v.zoom && !v.click && v.h === undefined && (m.video || (m.lines?.length ?? 0) < 8));
const asItem = (x) => (isPair(x) ? { mark: x[0], when: x[1], ...(x[2] ?? {}) } : typeof x === 'object' ? { ...x } : { mark: x });
/** A step of a chain that is a plate with words on it, and one that is the mascot itself. */
export const plateOf = (mark) => /^card:(.+)$/s.exec(mark)?.[1] ?? null;
export const isFigure = (mark) => /^clawd(-|$)/.test(mark);
/** The room above a slab for the one who stands there. */
export const ABOVE = 262;
const letters = (mark) => String(mark).replace(/^(text|icon|logo|card):/, '').replace(/\.(png|jpe?g|webp|svg|gif|mp4|mov|webm|m4v)$/i, '').replaceAll('-', ' ');

/** When the voice names a thing in this scene, or null: the name of its product, what it is called or written on it, and for
 *  "microsoft-word" also just "Word". */
function namedAt(item, c, whole = false) {
  const names = [item.label, item.title, item.mark && letters(item.mark)].filter(Boolean), last = (n) => (/\s/.test(n.trim()) && n.trim().split(/\s+/).at(-1).length > 2 ? [n.trim().split(/\s+/).at(-1)] : []);
  for (const n of [item.mark, ...names, ...(item.mark ? last(letters(item.mark)) : []), ...(whole ? [] : [item.title, item.label].filter(Boolean).flatMap(last))]) { const t = n && c.guess(n); if (typeof t === 'number') return t; }
  return null;
}
/** When each of several things clears up: on its word, or when it is named. Nothing is clear before the voice has come to it. */
function turns(list, c) {
  const own = list.map((i) => namedAt(i, c)), at = list.map((i, k) => (i.when !== undefined ? c.at(i.when) : own[k])), name = (k) => `"${list[k].title ?? list[k].label ?? letters(list[k].mark)}"`;
  at.forEach((t, k) => {
    const full = namedAt(list[k], c, true);
    if (full !== null && t < full - 0.25) throw new Error(`${name(k)} would be seen before it is said. Leave its \`when\` out: it stays blurred until its name.`);
    if (t === null && own.some((x) => x !== null && x > c.start + 0.35)) throw new Error(`${name(k)} is never named here while the others are, so it would stand clear before its turn. Give it the word it belongs to: [mark, 'kata'].`);
  });
  return at;
}

/** The same for a list that stays from scene to scene (done: how many were named before): those are clear, the next ones clear up as
 *  they are named here, and what comes later stays blurred. */
const going = (v, list, c) => (v.done === undefined ? turns(list, c) : list.map((x, i) => (i < v.done ? c.start - 1 : x.when !== undefined ? c.at(x.when) : namedAt(x, c) ?? Infinity)));

/** Gives each item the moment it lands. */
function landing(list, c, { first = 0, gap = 0.13, named = true } = {}) {
  let last = c.start + first - gap;
  const items = list.map(asItem), at = named ? turns(items, c) : [];
  return items.map((item, k) => {
    const t = item.when !== undefined ? c.at(item.when) : at[k] ?? last + gap;
    last = Math.max(last, t);
    return { ...item, t };
  });
}
/** A thing that comes with another one: x is the thing or [thing, when]. */
const with_ = (x, c, usual, key = 'mark') => { const [thing, w] = isPair(x) ? x : [x]; return { [key]: thing, t: w === undefined ? c.guess(thing) ?? c.guess(letters(thing)) ?? usual : c.at(w) }; };
const revealed = (x, c, what, how, key = 'mark', names = []) => { const [thing, w] = isPair(x) ? x : [x]; return { [key]: thing, t: due(w, c, what, names, how) }; };
/** What a formula over one column of a sheet really gives: {text, cells: ['B2', 'B4'], value}. */
export function result({ head, rows, total }) {
  const [, text = ''] = total ?? [], m = /^=(SUM|AVERAGE|MAX|MIN)\(([A-Z])(\d+):([A-Z])(\d+)\)$/.exec(text), col = m ? m[2].charCodeAt(0) - 65 : -1;
  const list = m && m[2] === m[4] ? rows.slice(m[3] - 2, m[5] - 1).map((r) => r[col]) : [];
  if (!list.length || col >= head.length || Number(m[5]) > rows.length + 1 || list.some((n) => typeof n !== 'number')) throw new Error(`sheet: "${text}" cannot be worked out. Write =SUM, =AVERAGE, =MAX or =MIN over numbers of one column, such as =SUM(B2:B${rows.length + 1}); row 1 is the head.`);
  const sum = list.reduce((a, b) => a + b, 0), value = { SUM: sum, AVERAGE: sum / list.length, MAX: Math.max(...list), MIN: Math.min(...list) }[m[1]];
  return { text, cells: [col, m[3] - 2, m[5] - 2], value };
}
/** How wide each character from the space to ~ is in Inter Tight, in hundredths of its size. */
const WIDE = [22,27,45,59,60,79,61,27,32,32,48,62,27,42,26,33,60,37,57,60,61,58,59,53,59,59,26,27,62,62,62,48,93,66,61,69,68,56,54,71,70,23,51,62,52,86,71,73,60,73,60,60,61,70,66,94,62,64,60,32,33,32,43,42,40,53,57,53,57,54,33,57,56,21,21,51,21,84,56,56,57,57,34,49,33,55,52,78,51,52,51,40,30,40,62];
/** How wide a text is at 1 px, and how many lines it takes in a box: no page is needed to size a card. */
const broad = (text) => Array.from(text, (ch) => (WIDE[ch.charCodeAt(0) - 32] ?? 60) / 100 - 0.02).reduce((a, b) => a + b, 0);
export function linesOf(text, size, width) {
  let lines = 1, at = 0;
  for (const word of String(text).split(/\s+/)) { const w = broad(word) * size; if (at && at + 0.2 * size + w > width) { lines++; at = w; } else at += (at ? 0.2 * size : 0) + w; }
  return lines;
}
/** The moment of something that is revealed: its word, or else when the voice says one of its names. There is no usual moment: a thing
 *  whose word is not known would be seen before its turn, and nobody would notice. */
function due(word, c, what, names = [], how = "{when: 'kata'}") {
  if (typeof word === 'number') throw new Error(`${word} is not a word. ${what} follows the voice: give it the word it belongs to, or 'kata+${word}' for a moment later.`);
  const said = names.map((n) => (n ? c.guess(String(n)) : null)).find((t) => typeof t === 'number') ?? null, t = word === undefined ? said : c.at(word);
  if (t === null) throw new Error(`${what} has no word, so it would be seen before the voice comes to it. Give it one: ${how}.`);
  if (said !== null && t < said - 0.25) throw new Error(`${what} would be seen before it is said. Leave its word out: it comes with its name.`);
  return t;
}
const when = (v, c, fallback) => (v.when === undefined ? fallback : c.at(v.when));
const pops = (items) => items.map((i) => [i.reveal ?? i.t, 'land']).filter(([t]) => t < Infinity);

/** No scene starts empty: when the first thing is only named later, everything is there from the cut, blurred, and each
 *  one clears up on its name. secret: true or false decides it by hand. */
function fromTheCut(v, items, c) {
  const wait = v.secret ?? Math.min(...items.map((i) => i.t)) > c.start + 0.35;
  return wait ? items.map((i) => ({ ...i, reveal: i.t, t: c.start - 1 })) : items;
}
/** The same for a picture of one thing. */
const alone = (t, c) => ({ t: c.start - 1, ...(t > c.start + 0.35 ? { reveal: t } : {}) });

/** Lines of a window, which is never empty: a third of the code is there at the cut, a command is half typed. What follows is
 *  typed line after line, fast enough to finish; a line with a word of its own waits for it. */
function typed(v, c) {
  const all = v.lines.map((l) => (isPair(l) ? l : [l])), code = v.window === 'code', own = all.findIndex(([, w]) => w !== undefined);
  const there = code && all.length > 1 ? Math.min(Math.ceil(all.length / 3), own < 0 ? all.length : own) : 0;
  const letters = all.slice(there).reduce((n, [text]) => n + text.length, 0), cps = v.cps ?? Math.max(42, letters / Math.max(0.5, (c.end - c.start) * 0.7 - 0.25 - all.length * 0.12));
  let next = there ? c.start + 0.25 : c.start - (0.45 * all[0][0].length) / cps;
  const types = [], lines = all.map(([text, w], i) => {
    if (i < there) return [text, c.start - 1 - text.length / cps];
    const t = w === undefined ? next : c.at(w), long = code || text.startsWith('$ ') ? text.length / cps : 0;
    if (long) types.push(Math.max(t, c.start));
    next = t + long + 0.12;
    return [text, t];
  });
  return { lines, cps, types, wait: c.start - 1 };
}

/** When each letter of a prompt is typed: with the voice, unless `when` asks for another moment. */
function keysOf(v, c) {
  const said = c.said(v.text), t = when(v, c, said?.[0][0] ?? c.start + 0.25), cps = v.cps ?? Math.max(16, v.text.length / Math.max(0.6, c.end - t - 0.9));
  if (!said || Math.abs(t - said[0][0]) > 0.1) return Array.from(v.text, (_, i) => t + i / cps);
  let at = 0, last = said[0][0];
  return v.text.match(/\s*\S+\s*/g).flatMap((word) => {
    const [s, e] = /[\p{L}\p{N}]/u.test(word) ? said[at++] : [last, last];      // a dash has no sound
    last = e;
    return Array.from(word, (_, i) => s + ((e - s) * i) / word.length);
  });
}

/** Where words stand on a screenshot: the largest place, a title before a line that has them in it, or with 'words#2' the second from the top. findPhrases: screen.js. */
export function spotOf(page, words, findPhrases) {
  const [, phrase, nth] = /^(.*?\S)(?:#(\d+))?$/.exec(words.trim()), all = findPhrases(page, phrase);
  if (!all.length) throw new Error(`"${phrase}" is not on this picture. It reads: ${page.lines.slice(0, 14).map((l) => l.text).join(' / ')}`);
  if (nth && !all[nth - 1]) throw new Error(`"${phrase}" stands ${all.length} time${all.length > 1 ? 's' : ''} on this picture, there is no #${nth}`);
  if (nth) return all[nth - 1];
  // the height of a line is measured a little differently each time: among places about as large, a title of only these words wins
  const tallest = Math.max(...all.map(([b]) => b.h)), share = ([b]) => b.w / (page.lines.find((l) => l.y === b.y && l.h === b.h)?.w || 1);
  return all.filter(([b]) => b.h > tallest * 0.85).reduce((best, spot) => (share(spot) > share(best) + 0.1 ? spot : best));
}

const HUB = 300, RING = 292;
/** Where the badges of a cluster stand, for 1 to 9 of them. */
export const CLUSTER = {
  1: [[0, 0]], 2: [[-150, 0], [150, 0]], 3: [[-160, -96], [160, -96], [0, 150]], 4: [[0, -190], [-205, 0], [205, 0], [0, 190]],
  5: [[-225, -120], [0, -190], [225, -120], [-120, 105], [120, 105]], 6: [[-230, -130], [0, -180], [230, -130], [-230, 110], [0, 60], [230, 110]],
  7: [[-250, -110], [0, -225], [250, -120], [0, 10], [-235, 135], [250, 130], [10, 245]],
  8: [[-250, -170], [0, -235], [250, -170], [-250, 65], [0, 0], [250, 65], [-125, 260], [125, 260]],
  9: [[-250, -235], [0, -235], [250, -235], [-250, 0], [0, 0], [250, 0], [-250, 235], [0, 235], [250, 235]],
};

/**
 * Per picture: time(v, c) resolves its words to seconds; marks(v) and media(v) are what the build has to stage;
 * size(v, media, objects) is the room it takes; sounds(v) what is heard; most: how much of something fits; grows: it is
 * built up from nothing on screen.
 */
export const KINDS = {
  slab: {
    most: { badges: 2, lines: 9, facts: 4 },
    time(v, c) {
      const out = { ...v, badges: v.badges && landing(v.badges, c, { first: 0.05, gap: 0.1, named: false }) };
      for (const key of ['focus', 'select']) if (v[key]) out[key] = v[key].map(([words, w]) => [words, c.at(w)]);
      if (v.crack !== undefined) out.crack = c.at(v.crack);
      if (v.guest) out.guest = with_(v.guest, c, c.start - 1);
      if (v.click) out.click = [c.at(v.click[0]), ...v.click.slice(1)];
      if (v.zoom) out.zoom = v.zoom.map(([w, ...to]) => [c.at(w), ...to]);
      if (v.lines) Object.assign(out, typed(v, c));
      if (v.facts) out.facts = v.facts.map(([k, value, w]) => [k, value, due(w, c, `the fact "${k} ${value}"`, [value, k], `['${k}', '${value}', 'kata'], or leave it out when nothing here says it`)]);
      return out;
    },
    marks: (v) => [...(v.badges ?? []).map((b) => asItem(b).mark), ...(v.from && !isFigure(v.from) ? [v.from] : [])],
    objects: (v) => [...(v.guest ? [asItem(v.guest).mark] : []), ...(v.from && isFigure(v.from) ? [v.from] : [])],
    media: (v) => (v.file ? [v.file] : []),
    size(v, media) {
      const w = v.w ?? 864, top = v.from ? ABOVE : 0, m = media[v.file] ?? { w: 16, h: 9 };
      if (isWhole(v, m)) { const k = Math.min((w - 16) / m.w, 884 / m.h); return { w: Math.round(m.w * k) + 16, h: Math.round(m.h * k) + 16 + top }; }
      const h = v.h ?? (v.window === 'repo' ? (v.facts?.length ? 460 : 340) : v.window ? Math.max(330, Math.min(620, 130 + v.lines.length * 62 + (v.guest && v.lines.some((l) => String(isPair(l) ? l[0] : l).length > 21) ? 160 : 0))) : Math.round(Math.max(380, Math.min(560, (w * m.h) / m.w))));
      return { w, h: h + top };
    },
    sounds: (v) => [
      ...pops([...(v.badges ?? []), ...(v.guest ? [v.guest] : [])]), ...(v.crack ? [[v.crack, 'crack']] : []), ...(v.click ? [[v.click[0], 'click']] : []),
      ...(v.focus ?? []).map(([, t]) => [t, 'move']), ...(v.zoom ?? []).map(([t]) => [t, 'move']), ...(v.select ?? []).map(([, t]) => [t, 'item']),
      ...(v.types ?? []).map((t) => [t, 'type']),
    ],
  },
  hub: {
    most: { around: 8 },
    grows: true,
    time(v, c) {
      // the subject never waits alone: every tile is there at once, blurred until it is named. A secret nobody names stays one
      const given = v.around.map(asItem), said = v.secret ? given.map((i) => (i.when !== undefined ? c.at(i.when) : namedAt(i, c) ?? Infinity)) : turns(given, c);
      return { ...v, around: landing(given.map(({ when: _, ...i }) => i), c, { gap: 0.07, named: false }).map((i, k) => (v.secret || said[k] > c.start + 0.35 ? { ...i, reveal: said[k] } : i)) };
    },
    marks: (v) => [v.center, ...v.around.map((x) => asItem(x).mark)],
    size: () => ({ w: 2 * HUB + 200, h: 2 * HUB + 180 }),
    sounds: (v) => pops(v.around),
  },
  ring: {
    most: { items: 8 },
    grows: true,
    time: (v, c) => ({ ...v, items: fromTheCut(v, landing(v.items, c), c) }),
    marks: (v) => v.items.map((x) => asItem(x).mark),
    size: () => ({ w: 2 * RING + 215, h: 2 * RING + 215 }),
    sounds: (v) => pops(v.items),
  },
  cluster: {
    most: { items: 9 },
    grows: true,
    time: (v, c) => ({ ...v, items: fromTheCut(v, landing(v.items, c), c) }),
    marks: (v) => v.items.map((x) => asItem(x).mark),
    size(v) {
      const at = CLUSTER[Math.min(9, v.items.length)], ys = at.map(([, y]) => y), xs = at.map(([x]) => x);
      return { w: Math.max(...xs) - Math.min(...xs) + 225, h: Math.max(...ys) - Math.min(...ys) + 225 };
    },
    sounds: (v) => pops(v.items),
  },
  fan: {
    most: { items: 3, under: 3 },
    grows: true,
    time(v, c) { const items = landing(v.items, c, { gap: 0.09 }); return { ...v, items, under: landing(v.under, { ...c, start: Math.max(...items.map((i) => i.t)) }, { first: 0.35, gap: 0.2 }) }; },
    marks: (v) => [...v.items, ...v.under].map((x) => asItem(x).mark),
    size: (v) => ({ w: 760, h: v.under.length ? 780 : 330 }),
    sounds: (v) => pops([...v.items, ...v.under]),
  },
  flow: {
    most: { steps: 5 },
    grows: true,
    time(v, c) {
      const steps = landing(v.steps, c, { gap: 0.42 }), slow = steps.some((s, i) => i && s.t > c.start + 1.2);      // a chain that takes long is there from the cut, its steps blurred until they are said
      return { ...v, steps: steps.map((s, i) => ({ ...s, said: s.t, ...(i === 0 || slow ? alone(s.t, c) : {}) })) };
    },
    marks: (v) => [...v.steps.map((x) => asItem(x).mark).filter((m) => !plateOf(m) && !isFigure(m)), ...(v.carry ? [v.carry] : [])],
    objects: (v) => v.steps.map((x) => asItem(x).mark).filter(isFigure),
    size(v) { const n = v.steps.length, d = n > 3 ? 168 : 200, gap = n > 3 ? 74 : 104; return { w: v.steps.some((s) => asItem(s).label || plateOf(asItem(s).mark)) ? 860 : d + 60, h: n * d + (n - 1) * gap, d, gap }; },
    sounds: (v) => pops(v.steps),
  },
  pendant: {
    time: (v, c) => ({ ...v, t: when(v, c, c.title ?? c.guess(v.item) ?? c.start + 0.1) }),      // a secret until the name of the chapter is said
    marks: (v) => [v.item, v.from],
    size: () => ({ w: 1080, h: 1020, fixed: 900 }),
    sounds: (v) => [[v.t, 'land']],
  },
  swap: {
    grows: true,
    time(v, c) { const to = c.guess(v.to), t = v.when === undefined && to !== null ? Math.max(c.start + 0.05, to - 0.35) : due(v.when, c, 'the new one'); return { ...v, t, seen: c.start - 1, next: Math.max(t, c.guess(v.to) ?? t + 0.35) }; },
    marks: (v) => [v.from, v.to],
    size: () => ({ w: 820, h: 330 }),
    sounds: (v) => [[v.t, 'cross'], [v.next, 'land']],
  },
  cards: {
    most: { list: 5 },
    time: (v, c) => {
      if (v.done !== undefined) { const at = going(v, v.list, c); return { ...v, list: v.list.map((x, i) => ({ ...x, t: c.start - 1, ...(i < v.done ? {} : { reveal: at[i] }) })) }; }
      const at = turns(v.list, c), named = v.list.map((x, k) => ({ ...x, t: at[k] }));
      return { ...v, list: fromTheCut(v, named.map((x, i) => ({ ...x, t: x.t ?? Math.max(c.start, ...named.slice(0, i).map((y) => y.t ?? 0)) + 0.13 * i })), c) };
    },
    marks: (v) => v.list.map((x) => x.mark).filter((m) => m && !isFigure(m)).concat(v.from && !isFigure(v.from) ? [v.from] : []),
    objects: (v) => (v.from && isFigure(v.from) ? [v.from] : []),
    size: (v) => ({ w: 864, h: (v.from ? 300 : 0) + v.list.reduce((s, x) => s + (x.text ? 164 : 128) + 30, -30) }),
    sounds: (v) => pops(v.list).map(([t]) => [t, 'drop']),
  },
  versus: {
    time: (v, c) => ({ ...v, t: due(v.when, c, `the card "${v.after.title}"`, [v.after.title]) }),
    marks: (v) => [v.before.mark, v.after.mark].filter(Boolean),
    media: (v) => [v.before.picture, v.after.picture].filter(Boolean),
    size(v, media = {}) {
      const both = [v.before, v.after], shot = (x, w) => { const m = media[x.picture] ?? { w: 1, h: 1 }; return Math.round((w * m.h) / m.w); };
      if (both.every((x) => x.picture && shot(x, 100) > 84)) { const high = Math.min(700, Math.max(...both.map((x) => shot(x, 386)))); return { w: 864, h: 132 + high, beside: true, high }; }      // upright: side by side
      const [a, b] = both.map((x) => 128 + (x.picture ? Math.min(430, shot(x, 832)) + 4 : x.text ? linesOf(x.text, 38, 764) * 50 + 26 : 0)); return { w: 864, h: a + 38 + b, a, b };
    },
    sounds: (v) => [[v.t, 'drop']],
  },
  chat: {
    most: { list: 5 },
    time: (v, c) => ({ ...v, list: v.list.map(([who, text, w], i) => ({ who, text, t: i || w !== undefined ? due(w, c, `the ${isShot(text) ? 'picture' : 'message'} "${text}"`, isShot(text) ? [] : [text], "[who, text, 'kata']") : c.start - 1 })) }),
    marks: (v) => [...new Set(v.list.map(([who]) => who).filter((w) => w !== 'me'))],
    media: (v) => v.list.map(([, text]) => text).filter(isShot),
    size(v, media = {}) {
      const rows = v.list.map(({ text }) => {
        if (isShot(text)) { const m = media[text] ?? { w: 1, h: 1 }, k = Math.min(600 / m.w, 560 / m.h); return { shot: true, w: Math.round(m.w * k) + 20, h: Math.round(m.h * k) + 20 }; }
        const lines = linesOf(text, 44, 572), h = lines * 54 + 52; return { h, w: lines > 1 ? 660 : Math.min(660, Math.round(broad(text) * 44 + 92)) };
      });
      return { w: 864, h: rows.reduce((s, r) => s + r.h + 28, -28), rows };
    },
    sounds: (v) => v.list.map((m) => [m.t, 'item']),
  },
  sheet: {
    most: { head: 4, rows: 6 },
    time(v, c) {
      const { text, cells, value } = result(v), t = due(v.when, c, 'the formula'), done = v.done === undefined ? t + 0.9 : c.at(v.done);
      return { ...v, t, done: Math.max(done, t + 0.35), formula: text, cells, value };
    },
    size: (v) => ({ w: 864, h: 140 + (v.rows.length + 2) * 78 + 22 }),
    sounds: (v) => [[v.t, 'type'], [v.done, 'land']],
  },
  site: {
    time: (v, c) => ({ ...v, ...Object.fromEntries(['type', 'color', 'layout'].map((k) => [k, v.same || v[k] === undefined ? Infinity : c.at(v[k])])), copies: Array.from({ length: v.same ?? 1 }, (_, i) => c.start - 1 + (i ? 1.12 + i * 0.3 : 0)) }),
    size: (v) => ((v.same ?? 1) > 1 ? { w: 850, h: 300 * v.same - 20 } : { w: 864, h: 640 }),
    sounds: (v) => [...['type', 'color', 'layout'].map((k) => [v[k], 'item']), ...v.copies.slice(1).map((t) => [t, 'drop'])].filter(([t]) => t < Infinity),
  },
  phones: {
    most: { files: 3 },
    time: (v, c) => ({ ...v, files: landing(v.files, c, { gap: 0.07, named: false }) }),
    media: (v) => v.files.map((x) => asItem(x).mark),
    size: (v) => ({ w: v.files.length * 288 - 18, h: 560 }),
  },
  notes: {
    most: { list: 4 },
    time: (v, c) => ({ ...v, list: v.list.map((n, i) => ({ ...n, ...(i ? { t: due(n.when, c, `the notification "${n.title ?? n.text}"`, [n.title, n.text]) } : alone(n.when === undefined ? c.start : c.at(n.when), c)) })) }),
    marks: (v) => v.list.map((n) => n.mark).filter(Boolean),
    size: (v) => ({ w: 864, h: 250 + (v.list.length - 1) * 34 }),
    sounds: (v) => v.list.slice(1).map((n) => [n.t, 'drop']),
  },
  calendar: {
    time(v, c) { const t = due(v.when, c, 'the day', [v.day]); return { ...v, t, from: Math.max(c.start + 0.05, t - 0.62) }; },
    size: () => ({ w: 470, h: 540 }),
    sounds: (v) => [[v.from, 'flip'], [v.t, 'land']],
  },
  meter: {
    time: (v, c) => ({ from: 0, to: 1, ...v, t: due(v.when, c, 'the level') }),
    size: (v) => ({ w: 864, h: 120 + 130 * (v.bars ?? 1) }),
    sounds: (v) => [[v.t, 'fill']],
  },
  counter: {
    time(v, c) {
      if (!/\d/.test(v.to)) throw new Error(`counter: "${v.to}" has no number in it.`);
      const t = due(v.when, c, `the number "${v.to}"`, [v.to]), percent = Number(/^(\d{1,3})(?:[.,]\d+)?\s*%$/.exec(v.to)?.[1] ?? NaN);
      return { ...v, t, from_: Math.min(c.start + 0.08, t - 0.7), lit: v.dots !== false && percent <= 100 ? Math.round(percent / 10) : null };
    },
    size: (v) => ({ w: 864, h: 400 + (v.label ? 84 : 0) + (v.lit != null ? 118 : 0) }),
    sounds: (v) => [[Math.max(0, v.from_), 'roll'], [v.t, 'land']],
  },
  price: {
    time: (v, c) => ({ ...v, t: due(v.when, c, `the number "${v.to}"`, [v.to]) }),
    size: () => ({ w: 640, h: 380 }),
    sounds: (v) => [[v.t, 'roll']],
  },
  prompt: {
    time(v, c) { const keys = keysOf(v, c); return { ...v, keys, sent: keys.at(-1) + 0.25 }; },
    size: (v) => ({ w: 880, h: v.text.length > 60 ? 420 : 330 }),
    sounds: (v) => [[v.keys[0], 'type'], [v.sent, 'click']],
  },
  song: {
    time: (v, c) => ({ ...v, t: due(v.when, c, `the song "${v.file}"`, v.title ? [v.title] : []), end: c.end }),
    marks: (v) => (isShot(v.cover) ? [] : [v.cover ?? 'headphones']),
    media: (v) => [v.file, ...(isShot(v.cover) ? [v.cover] : [])],
    size: () => ({ w: 864, h: 560 }),
    sounds: (v) => [[v.t, 'click']],
  },
  files: {
    most: { names: 6 },
    grows: true,
    time: (v, c) => ({ ...v, names: fromTheCut(v, landing(v.names, c), c) }),
    size: (v) => ({ w: Math.min(3, v.names.length) * 290 - 30, h: Math.ceil(v.names.length / 3) * 350 - 30 }),
    sounds: (v) => v.names.map((i) => [i.reveal ?? i.t, 'drop']),
  },
  bars: {
    most: { rows: 5 },
    grows: true,
    time: (v, c) => ({ ...v, rows: v.rows.map(([name, value, w], i) => ({ name, value, t: due(w, c, `the bar "${name}"`, [name], "[name, number, 'kata']") })) }),
    size: () => ({ w: 860, h: 640 }),
    sounds: (v) => v.rows.map((r) => [r.t, 'fill']),
  },
  timeline: {
    most: { list: 4 },
    time(v, c) { const at = going(v, v.list.map((x) => ({ ...x, label: x.date })), c); return { ...v, list: v.list.map((x, i) => ({ ...x, reveal: at[i] ?? due(undefined, c, `"${x.date} ${x.title}"`, [], "when: 'kata'") })) }; },
    marks: (v) => v.list.map((x) => x.mark).filter(Boolean),
    size: (v) => ({ w: 864, h: v.list.length * 172 - 22 }),
    sounds: (v) => v.list.map((x) => [x.reveal, 'item']),
  },
  trend: {
    most: { points: 6 },
    time: (v, c) => ({ ...v, points: v.points.map(([name, value, w], i) => ({ name, value, t: i || w !== undefined ? due(w, c, `the point "${name}"`, [name], "[name, number, 'kata']") : c.start - 1 })) }),
    size: () => ({ w: 864, h: 610 }),
    sounds: (v) => v.points.slice(1).map((p) => [p.t - 0.4, 'fill']),
  },
  compare: {
    most: { columns: 3, rows: 4 },
    time: (v, c) => ({ ...v, rows: v.rows.map(([title, cells, w]) => ({ title, cells, t: due(w, c, `the row "${title}"`, [title], "[title, ['v', 'x'], 'kata']") })) }),
    marks: (v) => v.columns,
    size: (v) => ({ w: 864, h: 176 + v.rows.length * 116 }),
    sounds: (v) => v.rows.map((r) => [r.t, 'item']),
  },
  guess: {
    most: { words: 3 },
    time: (v, c) => ({ ...v, t: due(v.when, c, `the word "${v.words[0]}"`, [v.words[0]]) }),
    size(v) { const a = linesOf(`${v.text} ${v.words[0]}xx`, 56, 756) * 80 + 76; return { w: 864, h: a + 168, a }; },
    sounds: (v) => [[v.t, 'land']],
  },
  call: {
    time: (v, c) => ({ ...v, answer: v.answer === undefined ? Infinity : c.at(v.answer), end: v.end === undefined ? Infinity : c.at(v.end) }),
    marks: (v) => (v.mark ? [v.mark] : []),
    size: () => ({ w: 500, h: 740 }),
    sounds: (v) => [[v.answer, 'click'], [v.end, 'click']].filter(([t]) => t < Infinity),
  },
  object: {
    most: { badges: 2, tags: 3 },
    time(v, c) {
      if (v.items.length > 1) throw new Error(`two objects side by side explain nothing. Show what they do to each other or to the viewer: flow, versus, cards, chat, hub, or a mascot that holds, thinks or says something.`);
      return { ...v, badges: v.badges && landing(v.badges, c, { first: 0.15, gap: 0.1, named: false }), items: [{ ...asItem(v.items[0]), t: c.start - 1 }], ...(v.when === undefined ? {} : { acts: c.at(v.when) }),
        ...(v.holds ? { holds: with_(v.holds, c, c.start - 1) } : {}),
        ...(v.thinks ? { thinks: revealed(v.thinks, c, `what it thinks ("${letters(asItem(v.thinks).mark)}")`, `thinks: ['${asItem(v.thinks).mark}', 'kata']`, 'mark', [asItem(v.thinks).mark, letters(asItem(v.thinks).mark)]) } : {}),
        ...(v.says ? { says: revealed(v.says, c, `the "${asItem(v.says).mark}" beside it`, `says: ['${asItem(v.says).mark}', 'kata']`, 'text') } : {}),
        ...(v.tags ? { tags: v.tags.map((x) => with_(x, c, Infinity, 'text')) } : {}) };
    },
    marks: (v) => [...(v.badges ?? []), ...[v.holds, v.thinks].filter(Boolean)].map((b) => asItem(b).mark),
    objects: (v) => v.items.map((x) => asItem(x).mark),
    size(v, media, objects) {
      const all = v.items.map((i) => objects[i.mark]), n = all.length, tall = v.h ?? 540;
      const first = all.map((o) => tall / Math.max(o.h, o.w * 0.86)), wide = all.reduce((s, o, i) => s + o.w * first[i], (n - 1) * 56), fit = Math.min(1, 850 / wide), k = first.map((x) => x * fit);
      const h = Math.max(...all.map((o, i) => o.h * k[i])), head = Math.round(h * (v.thinks ? 0.5 : v.holds ? 0.3 : v.says ? 0.14 : 0));      // what stands above it needs room too
      return { w: Math.round(Math.min(850, wide)), h: Math.round(h) + head, k, gap: 56 * fit, head };
    },
    sounds: (v) => [...pops([...(v.badges ?? []), ...[v.holds, v.thinks, v.says].filter(Boolean), ...(v.tags ?? [])]), ...(v.acts ? [[v.acts, v.act === 'lift' ? 'fill' : 'land']] : [])],
  },
  tile: {
    time: (v, c) => ({ ...v, ...alone(when(v, c, c.guess(v.mark) ?? c.start), c) }),
    marks: (v) => [v.mark],
    size: () => ({ w: 380, h: 380 }),
    sounds: (v) => (v.reveal ? [[v.reveal, 'land']] : []),
  },
  draw: {
    // its own moments are looked up while it draws: ui.at('word')
    time: (v, c) => ({ ...v, at: c.at }),
    marks: (v) => v.marks ?? [],
    media: (v) => v.media ?? [],
    size: (v) => ({ w: v.w, h: v.h }),
    sounds: (v) => (v.sounds ?? []).map(([w, k]) => [v.at(w), k]),
  },
};

/** Everything a list of scenes needs staged: {marks: [...], media: [...], objects: [...]}. */
export function needs(scenes) {
  const marks = new Set(), media = new Set(), objects = new Set();
  for (const sc of scenes) {
    const kind = KINDS[sc.show?.kind];
    for (const m of kind?.marks?.(sc.show) ?? []) marks.add(m);
    for (const f of kind?.media?.(sc.show) ?? []) media.add(f);
    for (const o of kind?.objects?.(sc.show) ?? []) objects.add(o);
    for (const m of [sc.corners, sc.ghost]) if (m && m !== '?') marks.add(m);
    for (const m of String(sc.say).matchAll(/^\s*:([\w-]+):\s/gm)) marks.add(m[1]);
  }
  return { marks: [...marks], media: [...media], objects: [...objects] };
}

/* ------------------------------------------------------------ what was written, checked before anything is made of it */

/** How each picture is written, what it cannot do without, and every option it knows. An option nobody reads would change nothing
 *  and nobody would be told, so the build refuses it. */
const FORM = {
  slab: ["slab('page.png', { focus: [['words on it', 'kata']] })", [], 'file window title lines owner name about facts focus select text zoom click badges crack from guest speed w h'],
  hub: ["hub('claude-code', ['notion', 'slack'])", ['center', 'around'], 'secret color'],
  ring: ["ring(['notion', 'slack', 'github'])", ['items'], 'secret'],
  cluster: ["cluster(['notion', 'slack', 'github'])", ['items'], 'secret'],
  fan: ["fan(['openai', 'gemini'], ['claude'])", ['items'], 'under'],
  flow: ["flow(['card:SOP', 'clawd-typing', 'card:SKILL.md'])", ['steps'], 'carry'],
  pendant: ["pendant('notion', 'claude'): the thing of this chapter, then the subject of the whole video", ['item', 'from'], 'when'],
  swap: ["swap('notion', 'obsidian', { when: 'kata' })", ['from', 'to'], 'when'],
  cards: ["cards([{ mark: 'microsoft-word', title: 'Word', text: 'bikin dan edit' }], { from: 'clawd' })", ['list'], 'from secret done'],
  versus: ["versus({ title: 'Manual', text: '...' }, { title: 'Pakai AI', text: '...' }, { when: 'kata' })", ['before', 'after'], 'when'],
  chat: ["chat([['me', 'the question'], ['claude', 'the answer', 'kata']])", ['list'], ''],
  song: ["song('lagu.mp3', { title: 'Hujan sore', when: 'kata' })", ['file'], 'title when cover from'],
  sheet: ["sheet({ head: ['Pos', 'Biaya'], rows: [['Sewa', 1200000]], total: ['Total', '=SUM(B2:B2)'], when: 'kata' })", ['head', 'rows', 'total'], 'name when done'],
  site: ["site('Kopi pagi', { type: 'kata', color: 'kata', layout: 'kata' })", ['title'], 'type color layout same'],
  phones: ["phones(['a.png', 'b.mp4'])", ['files'], 'speed'],
  notes: ["notes([{ mark: 'slack', title: 'Slack', text: '...' }, { title: '...', when: 'kata' }])", ['list'], ''],
  calendar: ["calendar(25, 'Desember', 2026, { when: '25' })", ['day', 'month'], 'year when'],
  meter: ["meter({ label: 'Limit', from: 0.95, to: 0, when: 'kata' })", [], 'label from to when bars'],
  counter: ["counter('10%')", ['to'], 'from label when dots'],
  price: ["price('$20', '$0', { when: 'kata' })", ['from', 'to'], 'when label'],
  prompt: ["prompt('what is typed')", ['text'], 'when cps'],
  files: ["files(['PDF', 'EPUB'])", ['names'], 'secret'],
  bars: ["bars([['Normal', 63, 'kata'], ['Caveman', 20, 'kata']])", ['rows'], 'lead unit'],
  timeline: ["timeline([{ date: '2022', title: 'ChatGPT rilis', mark: 'openai' }, { date: '2023', title: 'Claude rilis', when: 'kata' }])", ['list'], 'done'],
  trend: ["trend([['2022', 1], ['2023', 100, 'kata']], { label: 'Pengguna', unit: ' juta' })", ['points'], 'label unit'],
  compare: ["compare(['openai', 'claude'], [['Bikin gambar', ['v', 'x'], 'kata']])", ['columns', 'rows'], ''],
  guess: ["guess('Ibu kota Indonesia adalah', ['Jakarta', 'Bandung', 'Medan'], { when: 'kata' })", ['text', 'words'], 'when'],
  call: ["call('Anak', { from: 'Nomor tidak dikenal', end: 'kata' })", ['name'], 'from mark answer end texts'],
  object: ["object('clawd-wince', { says: ['?', 'kata'] })", ['items'], 'when act badges holds thinks says tags h'],
  tile: ["tile('claude')", ['mark'], 'when'],
  draw: ['draw((g, ui) => { ... }, { w: 600, h: 400 })', ['paint'], 'w h marks media sounds'],
};
const LISTS = ['around', 'items', 'under', 'steps', 'list', 'files', 'names', 'rows', 'head', 'total', 'focus', 'select', 'zoom', 'badges', 'tags', 'facts', 'lines', 'columns', 'points', 'words', 'texts'];
const MONTH = /^(jan|feb|mar|apr|mei|may|jun|jul|agu|aug|sep|okt|oct|nov|des|dec)/i;
const CARD = ['title', 'note', 'text', 'picture', 'mark'], WIDTH = 38;
const SCENE = 'id say show cut corners ghost grid label'.split(' ');
/** Everything that is wrong with how the scenes are written, in words that say how it is written right. */
export function misspelt(scenes) {
  const out = [], ids = new Set();
  scenes.forEach((sc, i) => {
    const say = (why) => out.push(`scene "${sc?.id ?? `number ${i + 1}`}": ${why}`);
    if (!sc || typeof sc !== 'object') return say('is not a scene. Write { id: \'a-name\', say: `the words`, show: ... }.');
    if (typeof sc.say !== 'string') return say('has no words. say: `the words that are heard during it`.');
    const line = /(?:^|\s)(-{4,}|={4,}|==)(?=\s|$)/.exec(sc.say); if (line) say(`"${line[1]}" would stand on the screen. A new text is ---, the place of the picture ===, each on a line of its own.`);
    if (!sc.id) say('has no id. Give it a short name of its own.'); else if (ids.has(sc.id)) say('this id is used twice.');
    ids.add(sc.id);
    for (const k of Object.keys(sc)) if (!SCENE.includes(k)) say(`a scene has no "${k}". It has: ${SCENE.slice(0, -1).join(', ')}. What belongs to the picture goes into its own { }.`);
    if (sc.show === undefined || sc.show === null) return;
    const form = FORM[sc.show.kind];
    if (!form) return say(`show has to be one of the pictures: ${Object.keys(FORM).join(', ')}. For example show: ${FORM.hub[0]}.`);
    const v = sc.show, [how, must, may] = form, known = ['kind', ...must, ...may.split(' ')], bad = (why) => say(`${v.kind}: ${why} Write ${how}.`);
    const gone = must.filter((k) => v[k] === undefined || v[k] === '' || (Array.isArray(v[k]) && !v[k].length));
    if (gone.length) return bad(`${gone.map((k) => `"${k}"`).join(' and ')} ${gone.length > 1 ? 'are' : 'is'} missing.`);
    for (const k of Object.keys(v)) if (v[k] !== undefined && !known.includes(k)) bad(`it has no option "${k}"${may ? `, only ${may.split(' ').join(', ')}` : ''}.`);
    for (const k of LISTS) if (v[k] !== undefined && known.includes(k) && !Array.isArray(v[k])) return bad(`"${k}" is a list in [ ].`);
    if (v.kind === 'slab' && !v.file && !v.window) return bad('it shows a picture of assets/media, or code(), terminal() or repo().');
    const named = ['center', 'item', 'mark', ...(['pendant', 'swap', 'cards', 'slab'].includes(v.kind) && !(v.kind === 'slab' && typeof v.from === 'number') ? ['from'] : []), ...(v.kind === 'swap' ? ['to'] : [])].filter((k) => v[k] !== undefined && typeof v[k] !== 'string');
    if (named.length) return bad(`"${named[0]}" is a name in quotes, such as 'claude'.`);
    for (const k of ['around', 'items', 'under', 'steps', 'badges', 'files', 'names']) if (v[k]?.some((x) => typeof (isPair(x) ? x[0] : x?.mark ?? x) !== 'string')) return bad(`"${k}" holds names in quotes: 'claude', or ['claude', 'kata'].`);
    if (v.when !== undefined && typeof v.when !== 'string') return bad("\"when\" is a word of the voice in quotes: when: 'kata'.");
    for (const k of ['focus', 'select']) if (v[k]?.some((x) => !isPair(x) || typeof x[0] !== 'string' || typeof x[1] !== 'string')) return say(`${k} is a list of pairs: the words on the picture, then the word of the voice. ${k}: [['words on it', 'kata']].`);
    if (v.zoom?.some((x) => !isPair(x) || x.length < 4 || x.slice(1, 3).some((n) => !(n >= 0 && n <= 1)) || !(x[3] >= 1))) return say("zoom is a list of [word of the voice, x, y, times], x and y from 0 to 1 and at least 1 time: zoom: [['kata', 0.5, 0.3, 2]].");
    if (v.kind === 'chat' && v.list.some((x) => !isPair(x) || typeof x[1] !== 'string')) return bad('every message is [who, text, word].');
    if (v.kind === 'bars' && v.rows.some((x) => !isPair(x) || typeof x[1] !== 'number')) return bad('every bar is [name, number, word].');
    if (v.facts?.some((x) => !isPair(x) || x.slice(0, 2).some((t) => typeof t !== 'string' || !t))) return say("facts is a list of [name, value, word of the voice], all in quotes: facts: [['stars', '12.4k', 'bintang']].");
    if ((v.kind === 'cards' || v.kind === 'notes') && v.list.some((x) => !x?.title)) return bad('every one of them has a title.');
    if (v.kind === 'timeline' && (v.list.length < 2 || v.list.some((x) => !x?.date || !x.title))) return bad('at least two, and every one has a date and a title.');
    if (v.kind === 'trend' && (v.points.length < 2 || v.points.some((x) => !isPair(x) || typeof x[1] !== 'number'))) return bad('at least two points, and every one is [name, number, word].');
    if (v.kind === 'compare' && (v.columns.length < 2 || v.rows.some((x) => !isPair(x) || !isPair(x[1]) || x[1].length !== v.columns.length || x[1].some((y) => typeof y !== 'string')))) return bad(`two or three columns, and every row is [title, [one cell for each column], word]. A cell is 'v', 'x' or a short word.`);
    if (v.kind === 'guess' && (v.words.length < 2 || v.words.some((x) => typeof x !== 'string'))) return bad('two or three words in quotes, the one it takes first.');
    if (v.kind === 'calendar' && !MONTH.test(String(v.month))) return bad(`"${v.month}" is not a month. A calendar is for a date that is said; for "minggu ini" show what is done in it.`);
    const blank = JSON.stringify(v, (k, x) => (typeof x === 'function' ? undefined : x)).match(/"<([^<>"]{6,})>"/);
    if (v.kind === 'prompt' && /(\.\.\.|…)\s*$/.test(v.text)) return say(`prompt: "${v.text}" leaves out what matters. Type a real one, an ordinary task from beginning to end.`);
    if (blank && !v.window) return say(`${v.kind}: "<${blank[1]}>" is a blank. Write what stands there, in the language of the voice.`);
    const written = [...(v.list ?? []), ...(v.steps ?? []), ...(v.around ?? []), ...(v.items ?? [])].flatMap((x) => (typeof x === 'string' ? [x] : isPair(x) ? [x[0], x[2]?.label] : [x?.title, x?.label])).filter((x) => typeof x === 'string').map((x) => x.replace(/^(card|text):/, '')), blanks = written.filter((x) => /^(kata|poin|point|langkah|step|item|data|contoh|hasil|fitur|word|example)\s*[0-9a-c]$/i.test(x));
    if (blanks.length > 1) say(`${v.kind}: "${blanks.slice(0, 2).join('", "')}" say nothing. Write what they are: a real word, a real step, a real example.`);
    if (v.kind === 'versus') {
      const both = [v.before, v.after], other = both.flatMap((x) => Object.keys(x ?? {})).find((k) => !CARD.includes(k)), claims = (x) => !x.picture && x.note === undefined && String(x.text ?? '').trim().split(/\s+/).length < 4;
      if (!both.every((x) => x?.title)) return bad('both have a title.');
      if (other) return bad(`a card has no "${other}", only ${CARD.join(', ')}.`);
      if (both.every(claims)) return say(`versus: "${v.before.text ?? v.before.title}" and "${v.after.text ?? v.after.title}" only claim it. Write out the same ordinary task done both ways, a whole line each, so the viewer sees the difference: { title: '${v.before.title}', text: 'Salin isi email ke tabel, satu per satu' }.`);
    }
    if (v.kind === 'song' && !isSound(v.file)) return bad('it plays a sound of assets/media, an mp3, wav or m4a the user attached.');
    if (v.kind === 'slab' && isSound(v.file)) return say(`${v.file} is a sound. show: song('${v.file}', { title: '...', when: 'kata' }).`);
    if (v.window && v.window !== 'repo') { const long = v.lines.map((x) => String(isPair(x) ? x[0] : x)).find((x) => x.length > WIDTH); if (long) return say(`${v.window}: "${long}" has ${long.length} characters, a phone shows ${WIDTH} in a line. Break it into two lines or shorten it.`); }
    const twice = (v.kind === 'cards' || v.kind === 'notes' || v.kind === 'timeline') && v.list.find((x) => /^text:.{4,}/.test(x.mark ?? ''));
    if (twice) return say(`${v.kind}: "${twice.mark.slice(5)}" beside the title says it twice. Leave the mark out, or take an object or a logo.`);
    if (v.kind === 'cards' && v.list.length < 2) return say('cards: one card alone only repeats the sentence under it. Put all the points into one list and keep it from scene to scene: done: 0, then done: 1, done: 2. Or show the thing itself.');
    const lines = v.kind === 'cards' ? v.list : v.kind === 'versus' ? [v.before, v.after] : [], same = lines.map((x) => x.text?.trim().toLowerCase()).find((t, i, a) => t && a.indexOf(t) !== i);
    if (same) say(`${v.kind}: two cards say the same, "${same}". Each says what is particular about it, or has no text.`);
  });
  return out;
}
