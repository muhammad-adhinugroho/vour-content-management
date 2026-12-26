// Whether a picture means what is said. A thing stands only for itself, a person for what somebody does or goes through; the words of
// both are in assets/<kind>/words.txt. A sentence that has neither gets something to read instead of a riddle.
import { plain } from '../../../../faceless-kit/words.js';
import { DIALS } from '../template/life.js';
import { readSay } from '../template/plan.js';
import { quantities, shownAs, timesIn } from './amounts.mjs';

const ENDINGS = ['', 'nya', 'mu', 'ku', 'lah', 'kah', 's'];
const list = (text) => String(text).split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')).filter(Boolean);
const same = (word, trigger) => ENDINGS.some((e) => plain(word) === plain(trigger) + e);
/** Where a text says one of these words: [{i, n, trigger}], n words from the i-th on. A trigger with dashes is several words in a row; one with
 *  ! before it is where the word means something else: "!rumah-sakit" for a house. */
function matches(words, triggers) {
  const not = triggers.filter((t) => t[0] === '!'); if (not.length) { const other = matches(words, not.map((t) => t.slice(1))); return matches(words, triggers.filter((t) => t[0] !== '!')).filter((m) => !other.some((o) => m.i < o.i + o.n && o.i < m.i + m.n)); }
  const out = [];
  for (const trigger of triggers) { const parts = trigger.split('-'); for (let i = 0; i + parts.length <= words.length; i++) if (parts.every((p, k) => same(words[i + k], p)) || (parts.length > 1 && same(words[i], parts.join('')))) out.push({ i, n: parts.length, trigger }); }
  return out.sort((a, b) => a.i - b.i || b.n - a.n);
}
/** The words of a text that are one of the triggers, as they are said, or null. */
export function says(text, triggers) { const words = list(text), m = matches(words, triggers)[0]; return m ? words.slice(m.i, m.i + m.n).join(' ') : null; }
/** Everything that is spoken in a scene. */
export const spoken = (sc) => readSay(sc.say).flatMap((p) => [...p.above, ...p.below]).flatMap((b) => b.units.map((u) => u.spoken)).join(' ');

const quote = (s) => `'${String(s).replaceAll("'", "\\'")}'`;
/** The word as `when` names it: 'rumah', or 'rumah#2' when it is said before as well. */
const named = (words, i) => { const nth = words.slice(0, i + 1).filter((w) => plain(w) === plain(words[i])).length; return `${words[i]}${nth > 1 ? `#${nth}` : ''}`; };

/** The people and things that mean something in a sentence, in its order: [{id, kind, word, call}]. */
export function candidates(text, people, things) {
  const words = list(text), found = [];
  for (const [kind, all] of [['person', people], ['thing', things]]) for (const o of all) {
    const all = matches(words, o.words), time = DIALS.includes(o.id) ? timesIn(words.join(' '))[0] : null, m = time ? all.find((x) => x.i === time.i) ?? all[0] : all[0]; if (!m) continue;
    const clock = time?.time; if (DIALS.includes(o.id) && !clock) continue;
    const word = words.slice(m.i, m.i + m.n + (clock ? 1 : 0)).join(' ');
    found.push({ id: o.id, kind, word, i: m.i, call: kind === 'person' ? `person(${quote(o.id)})` : `thing(${quote(o.id)}, { when: ${quote(named(words, m.i))}${clock ? `, clock: '${clock}'` : ''} })` });
  }
  return found.sort((a, b) => a.i - b.i || (a.kind === 'person' ? -1 : 1));
}
/** What can be read when nothing can be shown: a number that is said, the parts of a list, or the words the sentence ends on. {call, hide}: hide are the words that then belong in ( ). */
export function readable(text) {
  const words = list(text), raw = String(text).split(/\s+/).filter(Boolean);
  // a number with what it counts, or one in thousands and more: not the time of day, and not "satu hari nanti"
  const q = quantities(text).find((x) => ((x.unit && x.unit !== 'x') || /\b(ribu|rb|juta|jt|miliar|triliun|thousand|million|billion|trillion)\b/i.test(raw.slice(x.from, x.to).join(' '))) && !(x.n === 1 && !x.range) && !/^(jam|pukul|setengah)$/i.test(list(raw[x.from - 1] ?? '')[0] ?? ''));
  if (q) {
    const hide = list(raw.slice(q.from, q.to).join(' ')), at = words.findIndex((_, i) => hide.every((h, k) => words[i + k] === h)), when = quote(named(words, Math.max(0, at)));
    // "7-9 jam" and "1/2 jam" are not one number that arrives: they are read as they are said
    return q.range || q.fraction ? { call: `boxes([[${quote(hide.join(' '))}, ${when}]])`, hide } : { call: `amount(${quote(shownAs(q, text))}, { when: ${when} })`, hide };
  }
  const parts = String(text).replace(/[.?!]+\s*$/, '').split(/,\s*(?:dan|and|atau|or)?\s*|\s+(?:dan|and|atau|or)\s+/i).map((p) => list(p)).filter((p) => p.length);
  if (parts.length > 2 && parts.length < 5 && parts.slice(1).every((p) => p.length < 4)) { const shown = parts.map((p, i) => (i ? p : p.slice(-1))); return { call: `boxes([${shown.map((p) => `[${quote(p.join(' '))}, ${quote(p.at(-1))}]`).join(', ')}])`, hide: shown.flat() }; }
  const SMALL = /^(yang|di|ke|dari|dan|atau|itu|ini|ya|kok|sih|dong|lagi|juga|saja|aja|justru|sudah|udah|akan|cuma|hanya|malah|jadi|karena|the|a|of|to|it|is|are|just|only)$/i, after = list(String(text).replace(/[.?!,]+\s*$/, '').split(/,\s/).at(-1)), end = (after.length > 1 ? after : words).slice(-3); while (end.length > 1 && SMALL.test(end[0])) end.shift();
  return { call: `boxes([[${quote(end.join(' '))}, ${quote(end.find((w) => !SMALL.test(w)) ?? end[0])}]])`, hide: end };
}
/** A picture for a sentence, as it is written in scenes.js. */
export const propose = (text, people, things) => { const r = readable(text); return r.call.startsWith('amount') ? r.call : candidates(text, people, things)[0]?.call ?? r.call; };

/** The pictures that do not mean their sentence, each with what would. */
export function strays(scenes, people, things) {
  const out = [], whole = scenes.map((sc) => (typeof sc?.say === 'string' ? spoken(sc) : '')).join(' '), of = (id) => people.find((p) => p.id === id) ?? things.find((p) => p.id === id);
  scenes.forEach((sc, n) => {
    const v = sc?.show, o = v?.id && of(v.id); if (!o) return;                      // a name nobody knows is reported where the files are looked for
    const wrong = (text) => out.push(`scene "${sc.id}": ${text}`), text = spoken(sc), words = list(text), hits = matches(words, o.words), before = scenes[n - 1]?.show;
    const instead = () => { const c = candidates(text, people, things).slice(0, 3), r = readable(text); if (c.length && r.call.startsWith('amount')) c.unshift({ call: r.call, word: r.hide.join(' ') }); return c.length ? `These mean it: ${c.map((x) => `${x.call} ("${x.word}")`).join(', ')}.` : `Nothing in the style does, so let it be read:\n  ${r.call}\n  and put "${r.hide.join(' ')}" in ( ) in say. Say in your reply that a picture for this sentence is missing.`; };
    if (['close', 'map', 'points'].includes(v.kind)) { if (!says(whole, o.words)) wrong(`"${v.id}" is what this is about, but nobody speaks of it in the whole video. Take what the video is about.`); return; }
    if (before?.id === v.id) return;                                               // it was explained a moment ago and stays
    if (v.kind === 'person') { if (!hits.length) wrong(`"${v.id}" does nothing that is said here. ${instead()}`); return; }
    if (!hits.length) return wrong(`nobody says "${o.words[0].replaceAll('-', ' ')}" here, and a thing stands only for itself, never for an idea. ${instead()}`);
    if (v.when === undefined) return;
    const [, word, nth] = /^(.*?)(?:#(\d+))?(?:\+[\d.]+)?$/.exec(String(v.when)), at = list(word)[0], i = words.map((w, k) => (plain(w) === plain(at ?? '') ? k : -1)).filter((k) => k >= 0)[(nth ?? 1) - 1] ?? -1;
    if (i >= 0 && !hits.some((h) => i >= h.i - 1 && i <= h.i + h.n + 1)) wrong(`"${v.id}" acts on the word that names it: when: '${named(words, hits[0].i)}', not '${v.when}'.`);
  });
  return out;
}
