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
 *  guest: 'clawd-typing' or [object, when], an object that stands on the lower right corner
 *  recordings: from (second to start at), speed */
export const slab = (what, o = {}) => ({ kind: 'slab', ...(typeof what === 'string' ? { file: what } : what), ...o });
/** lines: ['const a = 1', ['say(a)', when]]. The first are there, the others typed one after another or on their word.
 *  At most 9 lines of 38 characters, or the text gets too small for a phone. */
export const code = (title, lines) => ({ window: 'code', title, lines });
/** A line that starts with "$ " is typed as a command, the others are its output. */
export const terminal = (lines, title = 'Terminal') => ({ window: 'terminal', title, lines });
/** Only what the page of the repo shows. facts: [['stars', '12.4k', when]] */
export const repo = (o) => ({ window: 'repo', ...o });

/** One badge in the middle, the others around it on lines, turning slowly. secret: true keeps them blurred until named. */
export const hub = (center, around, o = {}) => ({ kind: 'hub', center, around, ...o });
/** Badges on a dashed circle, landing one by one: things that belong together. */
export const ring = (items, o = {}) => ({ kind: 'ring', items, ...o });
/** Badges scattered close together: many of one kind. */
export const cluster = (items, o = {}) => ({ kind: 'cluster', items, ...o });
/** Up to 3 tiles in a fan and lines down to up to 3 badges: these work with those. */
export const fan = (items, under = [], o = {}) => ({ kind: 'fan', items, under, ...o });
/** A chain from top to bottom, step by step. A step is a mark or [mark, when, {label: 'words'}]. carry: an icon that travels down it. */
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
/** A limit or a level, from 0 to 1. meter({label: 'Limit', from: 0.95, to: 0, when: 'reset'}); bars: 2 shows two of them. */
export const meter = (o) => ({ kind: 'meter', ...o });
/** A number that rolls to another on its word, such as a price. price('$20', '$0', {when: 'gratis', label: 'per bulan'}) */
export const price = (from, to, o = {}) => ({ kind: 'price', from, to, ...o });
/** A prompt box in which these words are typed, then sent: with the voice when the scene says them, else from `when` on. */
export const prompt = (text, o = {}) => ({ kind: 'prompt', text, ...o });
/** File cards: files(['PDF', 'EPUB']) */
export const files = (names, o = {}) => ({ kind: 'files', names, ...o });
/** Bars with the numbers that are said: bars([['Claude', 80, when], ['GPT', 72]], {unit: '%'}) */
export const bars = (rows, o = {}) => ({ kind: 'bars', rows, ...o });
/** One object of this style, large, or up to 3 in a row: object('gift'), object(['coins', ['receipt', 'tagihan']]).
 *  when: the word it acts on · act: 'jump' (default), 'shake', 'lift', 'tip' · badges as on a slab. `kit objects` lists them.
 *  A single one can also have, each as a thing or [thing, when]: holds: a mark in its raised hand · thinks: a mark in a cloud
 *  above it · says: '?' or '!' beside its head · tags: up to 3 [label, when] stuck on it, blurred until they are said. */
export const object = (items, o = {}) => ({ kind: 'object', items: Array.isArray(items) ? items : [items], ...o });
/** One big tile with a logo or an icon. */
export const tile = (mark, o = {}) => ({ kind: 'tile', mark, ...o });
/** Anything else: draw((g, ui) => {...}, {w: 600, h: 400}). See "Drawing your own" in SKILL.md. */
export const draw = (paint, o = {}) => ({ kind: 'draw', paint, w: 600, h: 400, ...o });

/* ------------------------------------------------------------ times, sizes and sounds of each picture (no page needed) */

const isPair = (x) => Array.isArray(x);
const asItem = (x) => (isPair(x) ? { mark: x[0], when: x[1], ...(x[2] ?? {}) } : typeof x === 'object' ? { ...x } : { mark: x });
const letters = (mark) => String(mark).replace(/^(text|icon|logo):/, '').replace(/\.\w+$/, '').replaceAll('-', ' ');

/** Gives each item the moment it lands. */
function landing(list, c, { first = 0, gap = 0.13, named = true } = {}) {
  let last = c.start + first - gap;
  return list.map(asItem).map((item) => {
    const t = item.when !== undefined ? c.at(item.when) : (named ? c.guess(item.mark) ?? c.guess(letters(item.mark)) : null) ?? last + gap;
    last = Math.max(last, t);
    return { ...item, t };
  });
}
/** A thing that comes with another one: x is the thing or [thing, when]. */
const with_ = (x, c, usual, key = 'mark') => { const [thing, w] = isPair(x) ? x : [x]; return { [key]: thing, t: w === undefined ? c.guess(thing) ?? c.guess(letters(thing)) ?? usual : c.at(w) }; };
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

/** Where words stand on a screenshot: the largest place, or with 'words#2' the second from the top. findPhrases: screen.js. */
export function spotOf(page, words, findPhrases) {
  const [, phrase, nth] = /^(.*?\S)(?:#(\d+))?$/.exec(words.trim()), all = findPhrases(page, phrase);
  if (!all.length) throw new Error(`"${phrase}" is not on this picture. It reads: ${page.lines.slice(0, 14).map((l) => l.text).join(' / ')}`);
  if (nth && !all[nth - 1]) throw new Error(`"${phrase}" stands ${all.length} time${all.length > 1 ? 's' : ''} on this picture, there is no #${nth}`);
  return nth ? all[nth - 1] : [...all].sort((a, b) => b[0].h - a[0].h)[0];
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
      if (v.facts) out.facts = v.facts.map(([k, value, w], i) => [k, value, w === undefined ? c.start + 0.3 + i * 0.15 : c.at(w)]);
      return out;
    },
    marks: (v) => (v.badges ?? []).map((b) => asItem(b).mark),
    objects: (v) => (v.guest ? [asItem(v.guest).mark] : []),
    media: (v) => (v.file ? [v.file] : []),
    size(v, media) {
      const w = v.w ?? 864;
      if (v.h) return { w, h: v.h };
      if (v.window === 'repo') return { w, h: v.facts?.length ? 460 : 340 };
      if (v.window) return { w, h: Math.max(330, Math.min(620, 130 + v.lines.length * 62)) };
      const m = media[v.file] ?? { w: 16, h: 9 };
      return { w, h: Math.round(Math.max(380, Math.min(560, (w * m.h) / m.w))) };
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
      const said = (i) => (i.when !== undefined ? c.at(i.when) : c.guess(i.mark) ?? Infinity);      // a secret nobody names stays one
      return { ...v, around: landing(v.around, c, { gap: 0.07, named: false }).map((i) => (v.secret ? { ...i, reveal: said(i) } : i)) };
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
    time(v, c) { const [first, ...others] = landing(v.steps, c, { gap: 0.42 }); return { ...v, steps: [{ ...first, said: first.t, ...alone(first.t, c) }, ...others] }; },
    marks: (v) => [...v.steps.map((x) => asItem(x).mark), ...(v.carry ? [v.carry] : [])],
    size(v) { const n = v.steps.length, d = n > 3 ? 168 : 200, gap = n > 3 ? 74 : 104; return { w: v.steps.some((s) => asItem(s).label) ? 860 : d, h: n * d + (n - 1) * gap }; },
    sounds: (v) => pops(v.steps),
  },
  pendant: {
    time: (v, c) => ({ ...v, t: when(v, c, c.guess(v.item) ?? c.start + 0.1) }),
    marks: (v) => [v.item, v.from],
    size: () => ({ w: 1080, h: 1020, fixed: 900 }),
    sounds: (v) => [[v.t, 'land']],
  },
  swap: {
    grows: true,
    time(v, c) { const t = when(v, c, c.start + 0.7); return { ...v, t, seen: c.start - 1, next: Math.max(t, c.guess(v.to) ?? t + 0.35) }; },
    marks: (v) => [v.from, v.to],
    size: () => ({ w: 820, h: 330 }),
    sounds: (v) => [[v.t, 'cross'], [v.next, 'land']],
  },
  phones: {
    most: { files: 3 },
    time: (v, c) => ({ ...v, files: landing(v.files, c, { gap: 0.07, named: false }) }),
    media: (v) => v.files.map((x) => asItem(x).mark),
    size: (v) => ({ w: v.files.length * 288 - 18, h: 560 }),
  },
  notes: {
    most: { list: 4 },
    time: (v, c) => ({ ...v, list: v.list.map((n, i) => ({ ...n, t: n.when !== undefined ? c.at(n.when) : i ? c.start + 0.05 + i * 0.16 : c.start - 1 })) }),
    marks: (v) => v.list.map((n) => n.mark).filter(Boolean),
    size: (v) => ({ w: 864, h: 250 + (v.list.length - 1) * 34 }),
    sounds: (v) => v.list.slice(1).map((n) => [n.t, 'drop']),
  },
  calendar: {
    time(v, c) { const t = when(v, c, c.guess(String(v.day)) ?? c.start + 0.5); return { ...v, t, from: Math.max(c.start + 0.05, t - 0.62) }; },
    size: () => ({ w: 470, h: 540 }),
    sounds: (v) => [[v.from, 'flip'], [v.t, 'land']],
  },
  meter: {
    time: (v, c) => ({ from: 0, to: 1, ...v, t: when(v, c, c.start + 0.5) }),
    size: (v) => ({ w: 864, h: 120 + 130 * (v.bars ?? 1) }),
    sounds: (v) => [[v.t, 'fill']],
  },
  price: {
    time: (v, c) => ({ ...v, t: when(v, c, c.start + 0.6) }),
    size: () => ({ w: 640, h: 380 }),
    sounds: (v) => [[v.t, 'roll']],
  },
  prompt: {
    time(v, c) { const keys = keysOf(v, c); return { ...v, keys, sent: keys.at(-1) + 0.25 }; },
    size: (v) => ({ w: 880, h: v.text.length > 60 ? 420 : 330 }),
    sounds: (v) => [[v.keys[0], 'type'], [v.sent, 'click']],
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
    time: (v, c) => ({ ...v, rows: v.rows.map(([name, value, w], i) => ({ name, value, t: w === undefined ? c.guess(name) ?? c.start + 0.2 + i * 0.25 : c.at(w) })) }),
    size: () => ({ w: 860, h: 640 }),
    sounds: (v) => v.rows.map((r) => [r.t, 'fill']),
  },
  object: {
    most: { items: 3, badges: 2, tags: 3 },
    time(v, c) {
      const [one, ...others] = landing(v.items, c, { named: false, gap: 0.22 }), waits = others.length && one.when !== undefined;      // the first is there from the cut
      return { ...v, badges: v.badges && landing(v.badges, c, { first: 0.15, gap: 0.1, named: false }), items: [waits ? one : { ...one, t: c.start - 1 }, ...others], ...(v.when === undefined ? {} : { acts: c.at(v.when) }),
        ...(v.holds ? { holds: with_(v.holds, c, c.start - 1) } : {}), ...(v.thinks ? { thinks: with_(v.thinks, c, c.start + 0.35) } : {}), ...(v.says ? { says: with_(v.says, c, c.start + 0.3, 'text') } : {}),
        ...(v.tags ? { tags: v.tags.map((x) => with_(x, c, Infinity, 'text')) } : {}) };
    },
    marks: (v) => [...(v.badges ?? []), ...[v.holds, v.thinks].filter(Boolean)].map((b) => asItem(b).mark),
    objects: (v) => v.items.map((x) => asItem(x).mark),
    size(v, media, objects) {
      const all = v.items.map((i) => objects[i.mark]), n = all.length, tall = v.h ?? [540, 430, 340][n - 1];
      const first = all.map((o) => tall / Math.max(o.h, o.w * 0.86)), wide = all.reduce((s, o, i) => s + o.w * first[i], (n - 1) * 56), fit = Math.min(1, 850 / wide), k = first.map((x) => x * fit);
      const h = Math.max(...all.map((o, i) => o.h * k[i])), head = Math.round(h * (v.thinks ? 0.5 : v.holds ? 0.3 : v.says ? 0.14 : 0));      // what stands above it needs room too
      return { w: Math.round(Math.min(850, wide)), h: Math.round(h) + head, k, gap: 56 * fit, head };
    },
    sounds: (v) => [...(v.items.length > 1 ? v.items.map((i) => [i.t, 'drop']) : []), ...pops([...(v.badges ?? []), ...[v.holds, v.thinks, v.says].filter(Boolean), ...(v.tags ?? [])]), ...(v.acts ? [[v.acts, v.act === 'lift' ? 'fill' : 'land']] : [])],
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
