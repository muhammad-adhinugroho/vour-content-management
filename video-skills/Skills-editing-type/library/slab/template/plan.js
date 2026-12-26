// From the scenes an edit is written in to a plan with times. Pure: the build runs it in Node to check the edit, and
// the page runs it again to draw it, so both always agree.
import { FPS, onFrame } from './motion.js';
import { KINDS, isFigure, plateOf } from './slab.js';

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
function match(scenes, transcript) {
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
function moments(sc) {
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

/* ------------------------------------------------------------ cuts */

const SLIDES = ['up', 'left', 'up', 'left', 'down', 'up', 'left', 'right', 'up', 'down', 'left', 'up', 'left'];
export const CUTS = ['up', 'left', 'down', 'right', 'in', 'out', 'dim', 'hard'];

/** Fills in the cuts nobody chose, in the proportions of the references: most slide, blur stays around bare text. */
function chooseCuts(scenes) {
  let slide = 0, sinceIn = 9, sinceOut = 9;
  scenes.forEach((sc, i) => {
    if (i === 0) { sc.cut = 'open'; return; }
    const was = scenes[i - 1], grows = (x) => KINDS[x.show?.kind]?.grows;
    sinceIn++; sinceOut++;
    if (sc.cut) {
      if (!CUTS.includes(sc.cut)) throw new PlanError(`scene "${sc.id}": no cut "${sc.cut}". There are: ${CUTS.join(', ')}.`);
    } else if (!sc.show !== !was.show && was.cut !== 'dim') sc.cut = 'dim';
    else if (grows(sc) && sinceIn > 2) sc.cut = 'in';
    else if (grows(was) && !grows(sc) && sinceOut > 4) sc.cut = 'out';
    else {
      const last = scenes.slice(0, i).map((x) => x.cut).filter((c) => SLIDES.includes(c)).slice(-2);
      while (last.length === 2 && last.every((c) => c === SLIDES[slide % SLIDES.length])) slide++;
      sc.cut = SLIDES[slide++ % SLIDES.length];
    }
    if (sc.cut === 'in') sinceIn = 0;
    if (sc.cut === 'out') sinceOut = 0;
  });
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
const round = (t) => Math.round(t * 1000) / 1000;
function capOf(b) {
  const words = b.units.flatMap((u) => u.words).filter((w) => !w.hidden), last = b.units.at(-1);
  const e = round(Math.max(last.e, words[0].s + 0.2));
  return { s: round(words[0].s), w: words.map((w) => w.text).join(' '), last: e, e };
}

/* ------------------------------------------------------------ the plan */

const visible = (block) => block.units.some((u) => u.words.some((w) => !w.hidden));

/**
 * scenes: the edit. data: {words: [{w, s, e}], dur, brands: {id: {words}}, caps}.
 * Returns {dur, scenes, caps, cues, warnings, errors}; every time in it is a second of the video. An edit with errors is not rendered.
 */
export function makePlan(scenes, data) {
  if (!Array.isArray(scenes) || !scenes.length) throw new PlanError('scenes.js has no scenes.');
  const used = new Set();
  const list = scenes.map((given, index) => {
    const id = given.id ?? `scene-${index + 1}`;
    if (!/^[a-z][\w-]*$/i.test(id) || used.has(id)) throw new PlanError(`scene ${index + 1}: "${id}" ${used.has(id) ? 'is already the id of another scene' : 'is not an id; use letters, digits and -'}.`);
    used.add(id);
    if (typeof given.say !== 'string' || !given.say.trim()) throw new PlanError(`scene "${id}": say is missing. It holds the words that are heard during the scene; put them in ( ) to show none.`);
    if (given.show !== undefined && !KINDS[given.show?.kind]) throw new PlanError(`scene "${id}": show must be one of the pictures of slab.js, such as slab('page.png').`);
    const pages = readSay(given.say), blocks = pages.flatMap((p) => [...p.above, ...p.below]);
    return { ...given, id, index, pages, units: blocks.flatMap((b) => b.units) };
  });
  match(list, data.words);
  // a list whose points are named in the scenes after this one is blurred here already: clear now and blurred again after the cut would be wrong
  const titles = (v) => JSON.stringify(v.list.map((x) => x.title));
  list.forEach((sc, i) => { const v = sc.show; if (['cards', 'timeline'].includes(v?.kind) && v.done === undefined && list.slice(i + 1).some(({ show: w }) => w?.kind === v.kind && w.done !== undefined && titles(w) === titles(v))) sc.show = { ...v, done: 0 }; });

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

  const wrong = [];                                                              // all of them at once: whoever mends the scenes should not have to build for each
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
    const { at, guess, said } = moments(sc), kind = KINDS[sc.show?.kind], chapter = sc.pages.flatMap((p) => [...p.above, ...p.below]).find((b) => b.type === 'title')?.units[0].words[0].t;
    for (const [key, most] of Object.entries(kind?.most ?? {})) if (sc.show[key]?.length > most) throw new PlanError(`scene "${sc.id}": ${sc.show.kind} holds at most ${most} ${key}, here are ${sc.show[key].length}. Show the ones that matter, or split the scene.`);
    if (sc.show?.kind === 'prompt' && !plain(sc.show.text)) throw new PlanError(`scene "${sc.id}": prompt has no words. prompt('what is typed')`);
    if (kind) try { sc.show = kind.time(sc.show, { at, said, title: chapter, guess: (id) => guess(data.brands?.[id]?.words ?? [id]), start: sc.start, end: sc.end }); } catch (e) { wrong.push(e instanceof PlanError ? e.message : `scene "${sc.id}": ${withWord(e.message, sc.units.map((u) => u.spoken))}`); }
  }
  if (wrong.length) throw new PlanError(wrong.join('\n'));
  // the voice often goes straight on after the last thing it names: then the next scene waits a moment, so that thing is seen
  if (!data.hold) {
    const late = list.flatMap((sc, i) => { const [t, need] = pointOf(sc.show), next = list[i + 1]; return next && Number.isFinite(t) && sc.end - t < need ? [[next.id, Math.min(t + need + 1 / FPS, next.units[0].s + HOLD_MOST)]] : []; });
    if (late.length) return makePlan(scenes, { ...data, hold: Object.fromEntries(late) });
  }
  chooseCuts(list);
  return { dur, scenes: list, caps, cues: soundsOf(list), warnings: look(list, data), errors: rules(list) };
}

/* ------------------------------------------------------------ sounds: one for everything that moves */

const CUT_SOUND = { up: 'slide', left: 'slide', down: 'slide', right: 'slide', in: 'zoom', out: 'zoom', dim: 'dim' };
function soundsOf(scenes) {
  const cues = [];
  const cue = (t, k) => cues.push({ t: round(t), k });
  for (const sc of scenes) {
    if (CUT_SOUND[sc.cut]) cue(sc.start, CUT_SOUND[sc.cut]);
    for (const b of sc.pages.flatMap((p) => [...p.above, ...p.below])) {
      const words = b.units.flatMap((u) => u.words).filter((w) => !w.hidden);
      if (b.type === 'bullet') cue(words[0].t, 'item');
      if (b.type === 'title') cue(words[0].t, 'title');
      for (const key of ['label', 'under']) for (const g of new Set(words.map((w) => w[key]).filter(Boolean))) cue(words.find((w) => w[key] === g).t, key);
    }
    for (const [t, k] of KINDS[sc.show?.kind]?.sounds?.(sc.show) ?? []) if (t > sc.start - 1e-6) cue(t, k);      // what is there from the cut makes no sound
  }
  return cues.sort((a, b) => a.t - b.t);
}

/* ------------------------------------------------------------ rules: an edit that breaks one is not rendered */

/** A picture that only stands there: nothing happens between things, nothing can be read on it. */
export function bare(sc) {
  const v = sc.show, bullets = sc.pages.some((p) => [...p.above, ...p.below].some((b) => b.type === 'bullet'));
  if (!v || bullets) return false;
  // what a mascot holds or says is something it does; a padlock with a laptop beside it is two things. Only words on it explain a thing
  if (v.kind === 'object') return !(isFigure(v.items[0].mark) ? ['holds', 'thinks', 'says', 'tags', 'badges'] : ['tags']).some((k) => v[k]);
  if (v.kind === 'flow') return !v.steps.some((s) => s.label || plateOf(s.mark));
  return ['tile', 'cluster', 'ring'].includes(v.kind);
}
/** The last thing a picture has to say: [when it is there, how long it has to stand, what it is], or []. */
function pointOf(v) {
  const last = (list) => Math.max(...list.filter(Number.isFinite)), shown = (list) => last(list.map((x) => x.reveal ?? x.said ?? x.t));
  return {
    versus: () => [v.t, 1.4, 'the second card'], sheet: () => [v.done, 0.7, 'the result'], cards: () => [shown(v.list), 0.6, 'the last card'], counter: () => [v.t, 0.8, 'the number'], price: () => [v.t, 0.8, 'the number'],
    hub: () => [shown(v.around), 0.5, 'the last tile'], flow: () => [last(v.steps.map((x) => x.said)), 0.5, 'the last step'], ring: () => [shown(v.items), 0.5, 'the last thing'], cluster: () => [shown(v.items), 0.5, 'the last thing'], files: () => [shown(v.names), 0.5, 'the last file'],
    timeline: () => [shown(v.list), 0.6, 'the last of them'], trend: () => [last(v.points.map((x) => x.t)), 0.8, 'the last point'], compare: () => [last(v.rows.map((x) => x.t)), 0.7, 'the last row'], guess: () => [v.t, 0.9, 'the word that is taken'], call: () => [v.end, 0.5, 'the end of the call'],
    slab: () => [last((v.facts ?? []).map(([, , t]) => t)), 0.6, 'the last fact'], bars: () => [last(v.rows.map((x) => x.t)), 0.8, 'the last bar'], site: () => [last([v.type, v.color, v.layout, ...v.copies]), 0.8, 'the last change'], swap: () => [v.next, 0.7, 'the new one'], chat: () => [last(v.list.map((x) => x.t)), /\.(png|jpe?g|webp)$/i.test(v.list.at(-1).text) ? 1.4 : 0.6, 'the last message'], song: () => [v.t, 2.2, 'the song'], pendant: () => [v.t, 0.5, 'what the chapter is about'],
  }[v?.kind]?.() ?? [];
}
/** A picture for a sentence that has none, or only a thing: a call to copy, with a word of the sentence, whose blanks < > are to be filled in. */
export function propose(text) {
  const all = String(text).trim().split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')).filter(Boolean), line = String(text).replace(/[.?!]+\s*$/, '');
  const quote = (s) => `'${s.replaceAll("'", "\\'")}'`, small = (w) => /^(yang|the|a|di|ke|dari|pilih|pakai|cuma|in|on|to)$/i.test(w), title = (s) => { const t = s.trim().split(/\s+/).slice(-3); while (t.length > 1 && small(t[0])) t.shift(); const u = t.join(' ').replace(/[.,:;?!]+$/, ''); return quote(u[0].toUpperCase() + u.slice(1)); };
  const long = all.filter((w) => !/^(kalau|karena|supaya|sebelum|setelah|sudah|tinggal|tetap|sekarang|kalian|kamu|yang|because|before|after)$/i.test(w)).reduce((a, b) => (b.length > a.length ? b : a), '') || all[0], other = /(?:^|\s)(?:jangan|bukan|not|don't|stop)\s+(.+?)[,.;]?\s+(?:tapi|tetapi|melainkan|pilih|pakai|but|use|instead)\s+(.+)$/i.exec(line);
  if (other) return `versus({ title: ${title(other[1])}, text: '<what that really gives, a whole line>' }, { title: ${title(other[2])}, text: '<the same task done this way>' }, { when: ${quote((other[2].split(/\s+/).find((w) => !small(w)) ?? other[2].split(/\s+/)[0]).replace(/[^\p{L}\p{N}-]+/gu, ''))} })`;
  if (/^(kirim|kirimkan|share|bagikan|sebarkan|send)$/i.test(all[0])) return `chat([['me', '<the message, as you would write it to them>', ${quote(all[0])}]])`;
  if (/^(minta|suruh|tulis|ketik|tanya|tanyakan|bilang|ask|tell|write|type)$/i.test(all[0])) return `prompt('<the words that are typed>', { when: ${quote(all[0])} })`;
  const parts = line.split(/,\s*(?:dan|and|atau|or)?\s*|\s+(?:dan|and)\s+/i).filter((s) => s.trim());
  if (parts.length > 2 && parts.length < 5 && parts.slice(1).every((s) => s.trim().split(/\s+/).length < 4)) return `cards([${parts.map((s) => `{ title: ${title(s.split(':').at(-1))} }`).join(', ')}])`;
  return `chat([['me', '<an ordinary question about it>'], ['robot', '<the answer, one line>', ${quote(long)}]])`;
}
const saidIn = (sc) => sc.units.map((u) => u.spoken).join(' ');
const THINGS = 0.33, SECRET = 3.6, STILL = 3.5, EMPTY = 1.2, isMovie = (f) => /\.(mp4|mov|m4v|webm)$/i.test(f);
function rules(scenes) {
  const out = [], idle = scenes.filter(bare), most = Math.ceil(scenes.length / 8), names = (list) => list.map((sc) => `"${sc.id}"`).join(', ');
  const instead = 'Show what the sentence says: a screen, versus, chat, cards, sheet, site, code, a chain with labels, a hub, or the mascot doing it.';
  if (idle.length > most) out.push(`${idle.length} scenes only have a thing standing there (${names(idle)}); ${scenes.length} scenes may have ${most}. ${instead}${idle.slice(-3).map((sc) => `\n  For "${sc.id}": ${propose(saidIn(sc))}`).join('')}`);
  // the references: at most 31% of a video is things and mascots, nothing stays a secret longer than 3.4 s, and on a page something moves or is marked
  const all = scenes.at(-1).end - scenes[0].start, things = scenes.filter((sc) => ['object', 'tile'].includes(sc.show?.kind)).reduce((s, sc) => s + sc.end - sc.start, 0);
  if (scenes.length >= 6 && things > all * THINGS) out.push(`things and mascots fill ${Math.round((100 * things) / all)}% of the video, ${THINGS * 100}% is the most (${names(scenes.filter((sc) => ['object', 'tile'].includes(sc.show?.kind)))}). ${instead}`);
  for (const { id, show: v, start, end } of scenes) {
    const list = v && (v.around ?? v.names ?? (v.kind === 'object' ? null : v.items) ?? (['cards', 'timeline'].includes(v.kind) ? v.list : v.kind === 'flow' ? v.steps : null)), clear = list ? Math.min(end, ...list.map((i) => i.reveal ?? i.t)) : start;
    if (clear - start > SECRET) out.push(`scene "${id}": nothing is clear for ${(clear - start).toFixed(1)} s, ${SECRET} s is the most. Name one of them earlier, or let the sentence go on over the next picture.`);
    if (v?.kind === 'slab' && v.file && !v.select && !v.clip) {
      const at = [start, ...(v.focus ?? []).map(([, t]) => t), ...(v.zoom ?? []).map(([t]) => t), ...(v.click ? [v.click[0]] : []), ...(v.crack ? [v.crack] : []), end].sort((a, b) => a - b), still = Math.max(...at.slice(1).map((t, i) => t - at[i]));
      if (still > STILL && !isMovie(v.file)) out.push(`scene "${id}": the page stands still for ${still.toFixed(1)} s and nothing on it is marked, so nobody knows where to read. Mark the words that prove the sentence: select: [['words on it', 'kata']], move on to a second spot with focus, or divide the scene.`);
    }
  }
  // a list that goes on ends with all of its points clear
  const goes = new Map(scenes.filter((sc) => ['cards', 'timeline'].includes(sc.show?.kind) && sc.show.done !== undefined).map((sc) => [JSON.stringify(sc.show.list.map((x) => x.title)), sc]));
  for (const { id, show: v } of goes.values()) { const never = v.list.filter((x) => x.reveal === Infinity).map((x) => `"${x.title}"`); if (never.length) out.push(`scene "${id}": ${never.join(', ')} stay${never.length > 1 ? '' : 's'} blurred for good, the list ends here. done says how many were named in the scenes before; without done all of them are there.`); }
  // what the picture says is not written beside it as well
  for (const { id, show: v, pages } of scenes) {
    const shown = pages.flatMap((p) => [...p.above, ...p.below]).flatMap((b) => b.units.flatMap((u) => u.words)).filter((w) => !w.hidden).map((w) => plain(w.text)).filter(Boolean);
    if (v?.kind === 'prompt' && shown.length > 2 && shown.filter((w) => plain(v.text).includes(w)).length > shown.length * 0.6) out.push(`scene "${id}": what is typed in the prompt also stands under it. Put those words in ( ).`);
    if ((v?.kind === 'counter' || v?.kind === 'price') && shown.some((_, i) => [1, 2, 3].some((n) => shown.slice(i, i + n).join('') === plain(v.to)))) out.push(`scene "${id}": "${v.to}" stands on the picture and in the text. Put it in ( ): (${v.to}).`);
  }
  // an empty box is nothing to look at
  for (const { id, show: v, start } of scenes) if (v?.kind === 'prompt' && v.keys[0] - start > EMPTY) out.push(`scene "${id}": the prompt box is empty for ${(v.keys[0] - start).toFixed(1)} s, ${EMPTY} s is the most. ${v.when !== undefined ? 'Leave `when` out: it types from the start of the scene, or along with the voice' : 'The voice says these words late. Give `when` the first word of the scene, or let the words before them go with the scene before'}.`);
  // the same spot of the same page a second time tells nothing new
  const spots = new Map();
  for (const { id, show: v } of scenes) if (v?.kind === 'slab' && v.file && (v.focus || v.select || v.zoom)) {
    const spot = JSON.stringify([v.file, (v.focus ?? []).map(([w]) => w), (v.select ?? []).map(([w]) => w), (v.zoom ?? []).map(([, ...to]) => to)]);
    if (spots.has(spot)) out.push(`scene "${id}": shows the same spot of the same page as "${spots.get(spot)}". Show what proves this sentence, or another kind of picture.`); else spots.set(spot, id);
  }
  // the point of a picture has to stand long enough to be taken in
  for (const { id, show, end } of scenes) {
    const [t, need, what] = pointOf(show);
    if (Number.isFinite(t) && end - t < need) out.push(`scene "${id}": ${what} stands for only ${Math.max(0, end - t).toFixed(1)} s before the cut, it needs ${need} s. Let it come on an earlier word, or let the scene hold more of the sentence.`);
  }
  scenes.forEach((sc, i) => { if (i && bare(sc) && bare(scenes[i - 1])) out.push(`scenes ${names([scenes[i - 1], sc])}: two in a row that explain nothing. ${instead}\n  For "${sc.id}": ${propose(saidIn(sc))}`); });
  return out;
}

/* ------------------------------------------------------------ advice: true problems of rhythm and reading */

function look(scenes, data) {
  const out = [], say = (sc, text) => out.push(`scene "${sc.id}": ${text}`);
  for (const sc of scenes) {
    const long = sc.end - sc.start;
    for (const p of sc.pages) {
      const n = [...p.above, ...p.below].flatMap((b) => b.units.flatMap((u) => u.words)).filter((w) => !w.hidden).length;
      if (n > 16) say(sc, `${n} words on one screen; 16 is the most that reads. Start a new page with --- or split the scene.`);
    }
    if (long < 1.3 && scenes.length > 1) say(sc, `only ${long.toFixed(1)} s on screen, the references stay 1.4 s and more. Join it with its neighbour.`);
    const points = sc.pages.flatMap((p) => [...p.above, ...p.below]).filter((b) => b.type === 'bullet').length;
    if (long > (points > 1 ? 9 : 6) && sc.pages.length < 2) say(sc, `${long.toFixed(1)} s on one picture. Split it, or change the text with ---.`);
    if (!sc.show && !sc.pages.length) say(sc, 'nothing on screen.');
    const things = sc.show?.steps?.slice(0, 1) ?? sc.show?.items ?? [], blurred = sc.show?.secret === undefined && things.length ? Math.min(...things.map((x) => x.reveal ?? 0)) - sc.start : 0;
    if (blurred > 1.6) say(sc, `only a blurred thing is on screen for ${blurred.toFixed(1)} s. Let it clear up on an earlier word (when).`);
    if (sc.show?.kind === 'pendant' && /^text:\d+$/.test(sc.show.item)) say(sc, 'the tile only repeats the number that is said. Hang the thing this chapter is about there: its logo, or an object.');
  }
  const bare = scenes.filter((sc) => !sc.show).reduce((s, sc) => s + sc.end - sc.start, 0), dur = scenes.at(-1).end;
  if (scenes.length > 3 && bare > dur * 0.25) out.push(`${Math.round((bare / dur) * 100)}% of the video is only text; the references stay near 10%. Give more scenes a picture.`);
  const shown = JSON.stringify(scenes.map((sc) => [sc.show, sc.corners, sc.ghost]));
  for (const [id, b] of Object.entries(data.brands ?? {})) if (b.said && !shown.includes(`"${id}"`) && !(/^claude/.test(id) && shown.includes('"clawd'))) out.push(`${b.title} is named but its logo is never shown.`);
  return out;
}
