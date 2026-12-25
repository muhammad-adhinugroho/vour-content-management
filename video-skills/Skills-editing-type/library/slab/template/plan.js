// From the scenes an edit is written in to a plan with times. Pure: the build runs it in Node to check the edit, and
// the page runs it again to draw it, so both always agree.
import { FADE, FPS, onFrame } from './motion.js';
import { KINDS } from './slab.js';

/** A scene is cut this long before its first word is heard, and a word shows this long before it is heard. */
const CUT_LEAD = 0.19, WORD_LEAD = 0.14;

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
  return String(say).split(/^\s*---\s*$/m).map((page) => {
    const lines = page.split('\n').map((l) => l.trim()).filter(Boolean), at = lines.indexOf('===');
    return { above: lines.slice(0, Math.max(at, 0)).map(block), below: lines.slice(at + 1).map(block) };
  });
}

/* ------------------------------------------------------------ matching it to the voice */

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
      throw new PlanError(`scene "${units[u].scene}": the text says "${units.slice(u, u + 4).map((x) => x.spoken).join(' ')}", but ${said}. Write what is said, or correct a misheard word in work/words.json. {heard|shown} shows a number or a name in another spelling.`);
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
  /** The units that say a phrase, or null. */
  const run = (phrase, nth = 1) => {
    const want = phrase.split(/\s+/).map(plain).filter(Boolean);
    for (let i = 0; want.length && i + want.length <= units.length; i++) if (want.every((w, k) => says(units[i + k], w)) && !--nth) return units.slice(i, i + want.length);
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
 * Returns {dur, scenes, caps, cues, warnings}; every time in it is a second of the video.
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

  const lastWord = data.words.at(-1).e, dur = onFrame(Math.max(data.dur ?? 0, lastWord + 0.7));
  list.forEach((sc, i) => { sc.start = i ? onFrame(Math.max(list[i - 1].start + 0.4, sc.units[0].s - CUT_LEAD)) : 0; });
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
    sc.pages.forEach((p, k) => { p.end = sc.pages[k + 1] ? sc.pages[k + 1].start + FADE / 2 : null; });
    const { at, guess, said } = moments(sc), kind = KINDS[sc.show?.kind];
    for (const [key, most] of Object.entries(kind?.most ?? {})) if (sc.show[key]?.length > most) throw new PlanError(`scene "${sc.id}": ${sc.show.kind} holds at most ${most} ${key}, here are ${sc.show[key].length}. Show the ones that matter, or split the scene.`);
    if (sc.show?.kind === 'prompt' && !plain(sc.show.text)) throw new PlanError(`scene "${sc.id}": prompt has no words. prompt('what is typed')`);
    if (kind) sc.show = kind.time(sc.show, { at, said, guess: (id) => guess(data.brands?.[id]?.words ?? [id]), start: sc.start, end: sc.end });
  }
  chooseCuts(list);
  return { dur, scenes: list, caps, cues: soundsOf(list), warnings: look(list, data) };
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
    if (long > 6 && sc.pages.length < 2) say(sc, `${long.toFixed(1)} s on one picture. Split it, or change the text with ---.`);
    if (!sc.show && !sc.pages.length) say(sc, 'nothing on screen.');
    const empty = sc.show?.kind === 'prompt' ? sc.show.keys[0] - sc.start : 0;
    if (empty > 1.2) say(sc, `the prompt box is empty for ${empty.toFixed(1)} s. Let it type from an earlier word (when).`);
  }
  const bare = scenes.filter((sc) => !sc.show).reduce((s, sc) => s + sc.end - sc.start, 0), dur = scenes.at(-1).end;
  if (scenes.length > 3 && bare > dur * 0.25) out.push(`${Math.round((bare / dur) * 100)}% of the video is only text; the references stay near 10%. Give more scenes a picture.`);
  const shown = JSON.stringify(scenes.map((sc) => [sc.show, sc.corners, sc.ghost]));
  for (const [id, b] of Object.entries(data.brands ?? {})) if (b.said && !shown.includes(`"${id}"`) && !(/^claude/.test(id) && shown.includes('"clawd'))) out.push(`${b.title} is named but its logo is never shown.`);
  return out;
}
