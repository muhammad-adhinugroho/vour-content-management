// The words of a faceless edit: reads `say`, ties it to the voice word by word, and gives every scene and word its time.
// Shared by the faceless styles, and without a look of its own: how things appear is decided by the style that calls it. Pure: it
// runs in Node to check an edit and again in the page to draw it.
export const FPS = 30;

/** Rounds a time to the frame grid, so a cut and the curves around it land on whole frames. */
export const onFrame = (t) => Math.round(t * FPS) / FPS;

/** A scene is cut this long before its first word is heard, and a word shows this long before it is heard. */
const CUT_LEAD = 0.19, WORD_LEAD = 0.14;
/** A chapter name is read this long after its last word is heard, even if the next scene then starts up to HOLD_MOST after its own. */
const HOLD = 0.7, HOLD_MOST = 0.25;

/** Something the person writing the scenes has to change; the message says what. */
export class PlanError extends Error {}

/** A word as it is compared: letters and digits only. */
export const plain = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');
const isLetter = (ch) => ch !== undefined && /[\p{L}\p{N}]/u.test(ch);

/* ------------------------------------------------------------ reading `say` */

const BULLET = /^(\*|x|v|>|:[\w-]+:)\s+(?=\S)/;

/**
 * One line of `say` as units. A unit is what is matched to the voice; its words are what is shown, which is the same
 * thing except in {spoken|shown}.
 */
function readLine(line, newGroup) {
  const units = [];
  const on = { bold: false, italic: false, under: 0, label: 0, hidden: false };
  let word = null;
  const flush = () => { if (word) units.push({ spoken: word.text, words: [word] }); word = null; };
  const put = (ch) => {
    word ??= { text: '', bold: false, italic: false, under: 0, label: 0, hidden: false };
    word.text += ch;
    if (isLetter(ch)) for (const k of Object.keys(on)) word[k] ||= on[k];
  };
  for (let i = 0; i < line.length; i++) {
    const ch = line[i], two = line.slice(i, i + 2);
    const inside = (n) => isLetter(line[i - 1]) && isLetter(line[i + n]);      // snake_case is a name, not italics
    if (ch === '\\' && i + 1 < line.length) put(line[++i]);
    else if (/\s/.test(ch)) flush();
    else if (two === '**') { on.bold = !on.bold; i++; }
    else if (two === '[[') { on.label = newGroup(); i++; }
    else if (two === ']]') { on.label = 0; i++; }
    else if (two === '__' && !inside(2)) { on.under = on.under ? 0 : newGroup(); i++; }
    else if (ch === '_' && !inside(1)) on.italic = !on.italic;
    else if (ch === '*' && (on.italic ? /\S/.test(line[i - 1]) : /\S/.test(line[i + 1] ?? '') && !isLetter(line[i - 1]))) on.italic = !on.italic;
    else if (ch === '(') on.hidden = true;
    else if (ch === ')') on.hidden = false;
    else if (ch === '{' && line.indexOf('}', i) > 0) {
      const end = line.indexOf('}', i), [spoken, shown = ''] = line.slice(i + 1, end).split('|');
      flush();
      const words = readLine(shown, newGroup).flatMap((u) => u.words);
      for (const w of words) for (const k of Object.keys(on)) w[k] ||= on[k];
      units.push({ spoken, words: words.length ? words : [{ text: '', hidden: true }] });
      i = end;
    } else put(ch);
  }
  flush();
  for (const w of units.flatMap((u) => u.words)) w.text = w.text.replace(/[,.;:]+$/, '');      // the screen has no commas
  return units;
}

/** `say` as pages of text: [{above: [block], below: [block]}]. A block is one written line. */
export function readSay(say) {
  let groups = 0;
  const newGroup = () => ++groups;
  const block = (line) => {
    if (line.startsWith('# ')) return { type: 'title', units: readLine(line.slice(2), newGroup) };
    const bullet = BULLET.exec(line);
    if (bullet) return { type: 'bullet', icon: bullet[1].replaceAll(':', ''), units: readLine(line.slice(bullet[0].length), newGroup) };
    return { type: 'text', units: readLine(line, newGroup) };
  };
  return String(say).replace(/[ \t]+(---|===)[ \t]+/g, '\n$1\n').split(/^\s*---\s*$/m).map((page) => {
    const lines = page.split('\n').map((l) => l.trim()).filter(Boolean), at = lines.indexOf('===');
    return { above: lines.slice(0, Math.max(at, 0)).map(block), below: lines.slice(at + 1).map(block) };
  });
}

/* ------------------------------------------------------------ matching it to the voice */

/** An example with a word of this scene in the place of 'kata', which is copied as it stands, and the words there are to choose from. */
export const withWord = (message, words) => (message.includes("'kata") ? `${message.replaceAll(/'kata(?=['+])/g, `'${words.map((w) => w.replace(/[^\p{L}\p{N}-]+/gu, '')).reduce((a, b) => (b.length > a.length ? b : a), '')}`)} This scene says: ${words.join(' ')}` : message);

/** How many units and transcript words say the same thing from here on: "low-quality" is "low quality". */
function pair(units, u, heard, i) {
  let a = 1, b = 1, left = plain(units[u].spoken), right = i < heard.length ? plain(heard[i].w) : '';
  while (left !== right) {
    if (left.length < right.length) {
      if (!right.startsWith(left) || u + a >= units.length) return null;
      left += plain(units[u + a++].spoken);
    } else {
      if (!left.startsWith(right) || i + b >= heard.length || !right) return null;
      right += plain(heard[i + b++].w);
    }
  }
  return { a, b };
}

/** What to do about a text that is not what the voice says here: words left out, said before, or never said. */
function repair(units, u, heard, i) {
  const key = (list, at, n) => list.slice(at, at + n).join(' '), text = units.map((x) => plain(x.spoken)), voice = heard.map((w) => plain(w.w)), said = (from, to) => heard.slice(from, to).map((w) => w.w).join(' ');
  const find = (list, want, from, to) => { for (let k = from; want && k < to; k++) if (key(list, k, want.split(' ').length) === want) return k; return -1; };
  const next = key(text, u, Math.min(2, text.length - u)), ahead = find(voice, next, i + 1, Math.min(voice.length, i + 40)), before = find(voice, next, 0, i), later = i < voice.length ? find(text, key(voice, i, 2), u + 1, Math.min(text.length, u + 40)) : -1;
  if (ahead > 0) return `Left out: "${said(i, ahead)}". Put it back, here or at the end of the scene before; in ( ) when it is not to be seen.`;
  if (before >= 0) return 'These words are in an earlier scene already. Take them out of one of the two.';
  if (later > 0) return `Never said here: "${units.slice(u, later).map((x) => x.spoken).join(' ')}". Take it out.`;
  return 'Write what is said, or correct a misheard word in work/words.json. {heard|shown} shows a number or a name in another spelling.';
}

/** Gives every unit its time in the voice. Stops when the text is not what is said. */
export function match(scenes, transcript) {
  const heard = transcript.filter((w) => plain(w.w));
  const all = scenes.flatMap((sc) => sc.units.map((unit) => ({ sc, unit })));
  const units = all.filter(({ unit }) => plain(unit.spoken)).map(({ sc, unit }) => Object.assign(unit, { scene: sc.id }));
  let i = 0;
  for (let u = 0; u < units.length;) {
    const hit = pair(units, u, heard, i);
    if (!hit) {
      const said = heard[i] ? `the voice says "${heard.slice(i, i + 4).map((w) => w.w).join(' ')}" (${heard[i].s.toFixed(2)} s)` : 'the voice has already ended';
      throw new PlanError(`scene "${units[u].scene}": the text says "${units.slice(u, u + 4).map((x) => x.spoken).join(' ')}", but ${said}. ${repair(units, u, heard, i)}`);
    }
    const run = units.slice(u, u + hit.a), s = heard[i].s, e = heard[i + hit.b - 1].e;
    const letters = run.map((x) => plain(x.spoken).length), total = letters.reduce((x, y) => x + y, 0);
    let done = 0;
    run.forEach((x, k) => { x.s = s + ((e - s) * done) / total; done += letters[k]; x.e = s + ((e - s) * done) / total; });
    u += hit.a; i += hit.b;
  }
  if (i < heard.length) {
    throw new PlanError(`no scene has these words: "${heard.slice(i, i + 12).map((w) => w.w).join(' ')}" (from ${heard[i].s.toFixed(2)} s). Give every word a scene; words in ( ) are heard but not shown.`);
  }
  // a dash or a plus has no sound: it comes with the word after it
  for (let k = all.length - 1; k >= 0; k--) {
    const { unit } = all[k], next = all[k + 1]?.unit;
    if (unit.s === undefined) Object.assign(unit, { s: next?.s ?? heard.at(-1).e, e: next?.s ?? heard.at(-1).e });
  }
  for (const { unit } of all) unit.words.forEach((w, k) => { w.s = unit.s + ((unit.e - unit.s) * k) / unit.words.length; });
}

/** Finds the moment a phrase is said in a scene: 'Claude', 'Claude#2' for the second time, 'Claude+0.4' a bit later. */
export function moments(sc) {
  const units = sc.units.filter((u) => plain(u.spoken));
  const says = (u, w) => plain(u.spoken) === w || plain(u.words.map((x) => x.text).join('')) === w;
  /** "musiknya" and "kantormu" are "musik" and "kantor" with a word grown on to them. */
  const grown = (u, w) => w.length > 2 && ['nya', 'mu', 'ku', 'lah', 'kah'].some((end) => plain(u.spoken) === w + end);
  /** The units that say a phrase, or null: as it is written, else with such an ending. */
  const run = (phrase, nth = 1) => runs(phrase, nth, says) ?? runs(phrase, nth, (u, w) => says(u, w) || grown(u, w));
  const runs = (phrase, nth, same) => {
    const want = phrase.split(/\s+/).map(plain).filter(Boolean);
    for (let i = 0; want.length && i + want.length <= units.length; i++) if (want.every((w, k) => same(units[i + k], w)) && !--nth) return units.slice(i, i + want.length);
    return null;
  };
  const find = (phrase, nth) => run(phrase, nth)?.[0].s ?? null;
  const show = (t) => onFrame(Math.max(sc.start, t - WORD_LEAD));
  return {
    /** when: a phrase of the scene, or seconds after the scene starts. */
    at(when) {
      if (typeof when === 'number') return onFrame(sc.start + when);
      const [, phrase, nth, plus] = /^(.*?)(?:#(\d+))?(?:\+(\d*\.?\d+))?$/.exec(String(when).trim());
      const t = find(phrase, Number(nth ?? 1));
      if (t === null) throw new PlanError(`scene "${sc.id}": "${when}" is not said here. It says: ${units.map((u) => u.spoken).join(' ')}`);
      return show(t + Number(plus ?? 0));
    },
    /** [start, end] of every word of a text that is said here, or null. */
    said: (text) => run(text)?.map((u) => [u.s, u.e].map((t) => Math.max(sc.start, t - WORD_LEAD))) ?? null,
    /** The first of these phrases that is said here, or null. */
    guess(phrases) {
      const hits = phrases.map((p) => find(p)).filter((t) => t !== null);
      return hits.length ? show(Math.min(...hits)) : null;
    },
  };
}

/* ------------------------------------------------------------ scenes with their times */

export const visible = (block) => block.units.some((u) => u.words.some((w) => !w.hidden));

/**
 * Gives the scenes of an edit their times. scenes: [{id, say, ...}]. data: {words: [{w, s, e}], dur, caps, hold: {id: seconds}}.
 * valid(scene, id) may refuse one. Returns {dur, list, caps}: every scene with start, end, units and pages, every word with its t.
 */
export function setWords(scenes, data, valid = () => {}) {
  if (!Array.isArray(scenes) || !scenes.length) throw new PlanError('scenes.js has no scenes.');
  const used = new Set();
  const list = scenes.map((given, index) => {
    const id = given.id ?? `scene-${index + 1}`;
    if (!/^[a-z][\w-]*$/i.test(id) || used.has(id)) throw new PlanError(`scene ${index + 1}: "${id}" ${used.has(id) ? 'is already the id of another scene' : 'is not an id; use letters, digits and -'}.`);
    used.add(id);
    if (typeof given.say !== 'string' || !given.say.trim()) throw new PlanError(`scene "${id}": say is missing. It holds the words that are heard during the scene; put them in ( ) to show none.`);
    valid(given, id);
    const pages = readSay(given.say), blocks = pages.flatMap((p) => [...p.above, ...p.below]);
    return { ...given, id, index, pages, units: blocks.flatMap((b) => b.units) };
  });
  match(list, data.words);

  const lastWord = data.words.at(-1).e, dur = onFrame(Math.max(data.dur ?? 0, lastWord + 0.7));
  const nameOf = (sc) => sc.pages.at(-1).below.concat(sc.pages.at(-1).above).find((b) => b.type === 'title')?.units.at(-1);
  list.forEach((sc, i) => {
    if (!i) { sc.start = 0; return; }
    const first = sc.units[0].s, name = nameOf(list[i - 1]), hold = Math.max(name ? Math.min(name.s + HOLD, first + HOLD_MOST) : 0, data.hold?.[sc.id] ?? 0);
    sc.start = onFrame(Math.max(list[i - 1].start + 0.4, first - CUT_LEAD, hold));
  });
  list.forEach((sc, i) => { sc.end = list[i + 1]?.start ?? dur; });

  // the lines of text, and what the creator changed about them in the timeline
  const written = list.flatMap((sc) => sc.pages.flatMap((p) => [...p.above, ...p.below])).filter(visible);
  const caps = written.map((b, i) => ({ i, ...capOf(b) }));
  applyCaps(written, data.caps);

  for (const sc of list) {
    for (const p of sc.pages) for (const side of ['above', 'below']) p[side] = p[side].filter(visible);
    sc.pages = sc.pages.filter((p) => p.above.length || p.below.length);
    sc.pages.forEach((p, k) => {
      const words = [...p.above, ...p.below].flatMap((b) => b.units.flatMap((u) => u.words)).filter((w) => !w.hidden);
      for (const w of words) w.t = onFrame(Math.max(sc.start + 1 / FPS, w.s - WORD_LEAD));
      p.start = k ? Math.min(...words.map((w) => w.t)) : sc.start;
    });
    // gone when the new words come: two texts never lie over each other
    sc.pages.forEach((p, k) => { p.end = sc.pages[k + 1] ? sc.pages[k + 1].start + 1 / FPS : null; });
  }
  return { dur, list, caps };
}

/** The voice often goes straight on after the last thing a picture shows: then the next scene waits a moment, so that thing is seen.
 *  pointOf(show) -> [when it is there, how long it has to stand]. Returns {id: seconds} for setWords, or null when nothing has to wait. */
export function holdFor(list, pointOf) {
  const late = list.flatMap((sc, i) => { const [t, need] = pointOf(sc.show), next = list[i + 1]; return next && Number.isFinite(t) && sc.end - t < need ? [[next.id, Math.min(t + need + 1 / FPS, next.units[0].s + HOLD_MOST)]] : []; });
  return late.length ? Object.fromEntries(late) : null;
}

/* ------------------------------------------------------------ the timeline's caption editor */

/**
 * Applies the text and times the creator changed in the Studio timeline. A caption is one written line, known by its
 * number `i`; a line whose caption was deleted there is not shown. The styling of a line stays; a line with another
 * number of words shares its styling out over the new ones.
 */
function applyCaps(blocks, caps) {
  if (!caps) return;
  const changed = new Map(caps.map((c) => [c.i, c]));
  blocks.forEach((b, i) => {
    const cap = changed.get(i);
    if (!cap) { for (const w of b.units.flatMap((u) => u.words)) w.hidden = true; return; }
    const old = b.units.flatMap((u) => u.words).filter((w) => !w.hidden), texts = cap.w.split(/\s+/).filter(Boolean);
    const auto = capOf(b);
    if (cap.w === auto.w && cap.s === auto.s && cap.e === auto.e) return;
    const from = old[0].s, span = Math.max(0.05, auto.e - from), k = Math.max(0.05, cap.e - cap.s) / span;
    const words = texts.map((text, n) => {
      const like = old[Math.min(old.length - 1, Math.floor((n * old.length) / texts.length))];
      const s = texts.length === old.length ? cap.s + (old[n].s - from) * k : cap.s + ((cap.e - cap.s) * n) / texts.length;
      return { ...like, text, s };
    });
    b.units = [{ spoken: '', words, s: cap.s, e: cap.e }];
  });
}
export const round = (t) => Math.round(t * 1000) / 1000;
function capOf(b) {
  const words = b.units.flatMap((u) => u.words).filter((w) => !w.hidden), last = b.units.at(-1);
  const e = round(Math.max(last.e, words[0].s + 0.2));
  return { s: round(words[0].s), w: words.map((w) => w.text).join(' '), last: e, e };
}

/** What was changed or deleted in the Studio timeline since the last build, moved onto the new captions. */
export function keepCaptionEdits(fresh, was, now) {
  if (!was || !now) return { caps: fresh, kept: 0, lost: [] };
  const left = new Map(now.map((c) => [c.i, c]));
  const edits = was.map((from) => ({ from, cap: left.get(from.i) ?? null })).filter(({ from, cap }) => !cap || ['w', 's', 'e'].some((k) => from[k] !== cap[k]));
  let kept = 0;
  const caps = fresh.flatMap((cap) => {
    const n = edits.findIndex(({ from }) => from.w === cap.w && Math.abs(from.s - cap.s) < 1.5);
    if (n < 0) return [cap];
    const [{ from, cap: to }] = edits.splice(n, 1);
    kept++;
    return to ? [{ ...cap, w: to.w, s: Math.max(0, cap.s + to.s - from.s), e: cap.e + to.e - from.e, last: cap.e + to.e - from.e }] : [];
  });
  return { caps, kept, lost: edits.map((e) => e.cap?.w ?? `(deleted) ${e.from.w}`) };
}
