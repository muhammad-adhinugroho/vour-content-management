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
  for (const trigger of triggers) {
    const parts = trigger.split('-'), one = parts.length > 1 ? parts.join('') : null;      // "berturut-turut" is written as one word, "minggu depan" as two
    for (let i = 0; i < words.length; i++) if (i + parts.length <= words.length && parts.every((p, k) => same(words[i + k], p))) out.push({ i, n: parts.length, trigger }); else if (one && same(words[i], one)) out.push({ i, n: 1, trigger });
  }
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
    const all = matches(words, o.words), time = DIALS.includes(o.id) ? timesIn(words.join(' '))[0] : null, m = time ? all.find((x) => x.i === time.i) ?? all[0] : all.reduce((a, b) => (!a || b.n > a.n || (b.n === a.n && b.trigger.length > a.trigger.length) ? b : a), null); if (!m) continue;      // "targetnya kebesaran" acts on the word that says more
    const clock = time?.time; if (DIALS.includes(o.id) && !clock) continue;
    const word = words.slice(m.i, m.i + m.n + (clock ? 1 : 0)).join(' ');
    found.push({ id: o.id, kind, word, i: m.i, n: m.n, call: kind === 'person' ? `person(${quote(o.id)})` : `thing(${quote(o.id)}, { when: ${quote(named(words, m.i))}${clock ? `, clock: '${clock}'` : ''} })` });
  }
  // "tas kerja" is a bag, not somebody at work: a word inside a longer name belongs to that name
  return found.filter((f) => !found.some((g) => g.n > f.n && g.i <= f.i && f.i + f.n <= g.i + g.n)).sort((a, b) => a.i - b.i || (a.kind === b.kind ? 0 : a.kind === 'person' ? -1 : 1));
}
/** The same with the calendar last: a date says when, and the sentence is about the other thing ("tanggal sepuluh dompet sudah kosong"). */
export const meant = (all) => [...all.filter((c) => c.id !== 'kalender'), ...all.filter((c) => c.id === 'kalender')];
/** What happens to a picture in a sentence, as an option of its call: {mark, word} or null. Only what is said outright. */
const STRONG = { dust: 'debu berdebu dusty', crack: 'retak pecah rusak broken', question: 'bingung lupa forgot', zzz: 'tidur ketiduran nyenyak sleep', sweat: 'capek lelah berkeringat pegal gerah tired', check: 'selesai beres wajar boleh berhasil done' };
export function markFor(text, at) {
  const words = list(text), before = words[at - 1]; if (/^(bukan|jangan|not|never)$/i.test(before ?? '')) return { mark: 'cross', word: before };
  for (const [mark, all] of Object.entries(STRONG)) { const i = words.findIndex((w) => all.split(' ').some((x) => same(w, x))); if (i >= 0) return { mark, word: words[i] }; } return null;
}
/** Days that are said, as they are filled in on a calendar: "dua hari berturut-turut" is two, "tiap hari" all of them; crossed when they are missed. */
export function daysFor(text) {
  const words = list(text), low = words.map((w) => w.toLowerCase()), how = low.some((w) => /^(bolos|jangan|bukan|absen|gagal|lupa|skip|missed|miss)$/.test(w)) ? 'cross' : 'check', every = low.findIndex((w, i) => /^(tiap|setiap|every)$/.test(w) && /^(hari|day)$/.test(low[i + 1] ?? ''));
  if (every >= 0) return { how, n: 'all', word: words[every] };
  const q = quantities(text).find((x) => x.unit === 'd' && Number.isInteger(x.n) && x.n > 0 && x.n < 36 && !x.range); return q ? { how, n: q.n, word: list(String(text).split(/\s+/).filter(Boolean)[q.from])[0] } : null;
}
/** The things a whole video speaks of, the most often named first: they stand out of focus in the corners. */
export function topic(text, things) {
  const words = list(text); return things.filter((o) => !DIALS.includes(o.id)).map((o) => ({ id: o.id, n: matches(words, o.words).length })).filter((o) => o.n).sort((a, b) => b.n - a.n).map((o) => o.id).slice(0, 8);
}
/** Several things in one sentence, each with a picture of its own: [{id, label, word}], one for each part between commas, "lalu", "dan"; or
 *  nothing when fewer than two parts have one. at: the seconds each word is said at, when they are known: pictures need time to be seen. */
export function several(text, people, things, at = null) {
  const parts = []; let from = 0; const raw = String(text).split(/\s+/).filter(Boolean), cut = /^(lalu|terus|dan|sama|then|and)$/i;
  raw.forEach((w, i) => { const plainWord = list(w)[0] ?? ''; if (cut.test(plainWord) && i > from) { parts.push([from, i]); from = i + 1; } if (/[,.;:?!]["')]*$/.test(w) && i + 1 > from) { parts.push([from, i + 1]); from = i + 1; } }); if (from < raw.length) parts.push([from, raw.length]);
  const seen = new Set(), found = [];
  for (const [a, b] of parts) {
    const words = raw.slice(a, b), said = words.join(' '), pick = candidates(said, people, things).find((c) => !seen.has(c.id) && !DIALS.includes(c.id)); if (!pick || words.length > 6) continue;
    const label = list(said).join(' '), t = at?.[a + pick.i]; if (at && found.length && t - found.at(-1).t < 0.36) continue;
    const m = markFor(said, pick.i); seen.add(pick.id); found.push({ id: pick.id, label, word: list(said)[pick.i], t, from: a, to: b, ...(m ? { mark: [m.mark, m.word] } : {}) });
  }
  return found.length < 2 ? [] : found.slice(0, 4);
}
/** The same as it is written in scenes.js. */
export const chained = (all) => `chain([${all.map((x) => `[${quote(x.id)}, ${quote(x.label)}, ${quote(x.word)}${x.mark ? `, [${x.mark.map(quote).join(', ')}]` : ''}]`).join(', ')}])`;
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
export const propose = (text, people, things) => { const r = readable(text); return r.call.startsWith('amount') ? r.call : meant(candidates(text, people, things))[0]?.call ?? r.call; };

/** The pictures that do not mean their sentence, each with what would. */
export function strays(scenes, people, things) {
  const out = [], whole = scenes.map((sc) => (typeof sc?.say === 'string' ? spoken(sc) : '')).join(' '), of = (id) => people.find((p) => p.id === id) ?? things.find((p) => p.id === id);
  scenes.forEach((sc, n) => {
    const v = sc?.show;
    if (v?.kind === 'chain' && Array.isArray(v.list)) for (const [id, label, w] of v.list) { const o = of(id); if (o && !says(`${label ?? ''} ${w ?? ''}`, o.words) && !says(spoken(sc), o.words)) out.push(`scene "${sc.id}": the picture "${id}" stands for "${label}", and that is not what it shows. ${candidates(String(label), people, things).slice(0, 3).map((c) => `"${c.id}" does ("${c.word}")`).join(', ') || 'Nothing in the style does: leave this part out of the chain and let it be read.'}`); }
    const o = v?.id && of(v.id); if (!o) return;                                   // a name nobody knows is reported where the files are looked for
    const wrong = (text) => out.push(`scene "${sc.id}": ${text}`), text = spoken(sc), words = list(text), hits = matches(words, o.words), before = scenes[n - 1]?.show;
    const instead = () => { const c = candidates(text, people, things).slice(0, 3), r = readable(text); if (c.length && r.call.startsWith('amount')) c.unshift({ call: r.call, word: r.hide.join(' ') }); return c.length ? `These mean it: ${c.map((x) => `${x.call} ("${x.word}")`).join(', ')}.` : `Nothing in the style does, so let it be read:\n  ${r.call}\n  and put "${r.hide.join(' ')}" in ( ) in say. Say in your reply that a picture for this sentence is missing.`; };
    if (['close', 'map', 'points', 'boxes', 'amount'].includes(v.kind)) { if (!says(whole, o.words)) wrong(`"${v.id}" is what this is about, but nobody speaks of it in the whole video. Take what the video is about.`); return; }
    if (before?.id === v.id) return;                                               // it was explained a moment ago and stays
    // "bukan malas" over somebody lying about says the opposite, unless he is crossed out
    const no = hits.find((h) => /^(bukan|jangan|not|never)$/i.test(words[h.i - 1] ?? '')); if (no && hits.length === 1 && [v.mark].flat()[0] !== 'cross') return wrong(`it says "${words[no.i - 1]} ${words[no.i]}", and the picture shows just that. Cross it out: mark: ['cross', '${words[no.i - 1]}'].`);
    if (v.kind === 'person') { if (!hits.length) wrong(`"${v.id}" does nothing that is said here. ${instead()}`); return; }
    if (!hits.length) return wrong(`nobody says "${o.words[0].replaceAll('-', ' ')}" here, and a thing stands only for itself, never for an idea. ${instead()}`);
    if (v.when === undefined) return;
    const [, word, nth] = /^(.*?)(?:#(\d+))?(?:\+[\d.]+)?$/.exec(String(v.when)), at = list(word)[0], i = words.map((w, k) => (plain(w) === plain(at ?? '') ? k : -1)).filter((k) => k >= 0)[(nth ?? 1) - 1] ?? -1;
    if (i >= 0 && !hits.some((h) => i >= h.i - 1 && i <= h.i + h.n + 1)) wrong(`"${v.id}" acts on the word that names it: when: '${named(words, hits[0].i)}', not '${v.when}'.`);
  });
  return out;
}
