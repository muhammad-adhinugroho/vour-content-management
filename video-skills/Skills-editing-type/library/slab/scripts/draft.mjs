// A first scenes.js from the transcript: phrases become scenes, named products become logos, attachments become slabs.
// It is a start that already builds; the edit is made by going through it scene by scene.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ALONE, ASSET_KIT } from './env.mjs';
import { plain, propose } from '../template/plan.js';
import { isSound, linesOf } from '../template/slab.js';
const { findBrands } = await import(pathToFileURL(join(ASSET_KIT, 'brands.mjs')).href);
const { logoOf } = await import(pathToFileURL(join(ASSET_KIT, 'tech.mjs')).href);

const JOINS = new Set('dan tapi tetapi jadi karena yang untuk dengan supaya lalu terus kalau atau sehingga and but so because that which to for with then if or when'.split(' '));
const SMALL = new Set(`${[...JOINS].join(' ')} di ke dari pada ini itu saya aku kamu kita kalian kami nya juga sudah akan bisa ada tidak nggak gak nah guys nih ya sih dong coba mau buat lagi semua seluruh hari
  the a an of in on at is are was be it its you your we our they this that these those my i not no do does can will just very more most now here there`.split(/\s+/));
const MONTHS = 'januari februari maret april mei juni juli agustus september oktober november desember january february march may june july august october december'.split(' ');
const FILES = new Set(['pdf', 'epub', 'docx', 'csv', 'json', 'png', 'mp4', 'pptx', 'xlsx', 'txt']);
const FIRST = /^(nomor|number|langkah|step|tool|yang)$/i;
/** "Nomor satu, clear.": the first two words number a chapter, the rest is its name. */
const COUNT = /^(\d+|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|pertama|ke(dua|tiga|empat|lima|enam|tujuh|delapan)|one|two|three|four|five|six|seven|eight|nine|ten|first|second|third)\W*$/i;
const isChapter = (words) => FIRST.test(words[0].w) && COUNT.test(words[1]?.w ?? '') && words.length > 2 && words.length < 9;

/** Groups the words into scenes: a sentence or a clause, at most 11 words or about 4 seconds. */
export function phrases(words) {
  const out = [];
  let now = [];
  const close = () => { if (now.length) out.push(now); now = []; };
  words.forEach((w, i) => {
    now.push(w);
    const next = words[i + 1], pause = next ? next.s - w.e : 9, long = w.e - now[0].s;
    if (/[.?!]$/.test(w.w) || pause > 0.45 || (/[,;:]$/.test(w.w) && (now.length > 3 || pause > 0.2))) close();
    else if (next && (now.length >= 11 || long > 3.8 || (now.length >= 6 && JOINS.has(plain(next.w))))) close();
  });
  close();
  // a scrap of a phrase goes with its neighbour
  for (let i = 0; i < out.length; i++) {
    const p = out[i], short = p.length < 3 || p.at(-1).e - p[0].s < 0.9, next = out[i + 1], was = out[i - 1], ends = (g) => /[.?!]$/.test(g.at(-1).w);
    // "..., hasilnya begini." and "Caranya gampang." belong to what was said before them; "Jangan A, pilih B." is one thought, and one picture
    if (short && was && ends(p) && was.length + p.length <= 12) { out.splice(i - 1, 2, [...was, ...p]); i -= 1; }
    else if (/^(jangan|bukan|don.?t|not)$/i.test(plain(p[0].w)) && !ends(p) && next && p.length + next.length <= 12) { out.splice(i, 2, [...p, ...next]); }
    else if (short && next && p.length + next.length <= 12) { out.splice(i, 2, [...p, ...next]); i--; }
    else if (short && !next && i && out[i - 1].length + p.length <= 12) { out.splice(i - 1, 2, [...out[i - 1], ...p]); break; }
  }
  return out;
}

/** The products a phrase names, once each and in the order they are said: "Claude Code" is not also Claude, and an everyday
 *  word that is also a name ("zoom") is not a product. Only those whose logo is on this computer. */
export function named(words) {
  let text = ` ${words.map((w) => plain(w.w)).join(' ')} `;
  const out = [], find = () => findBrands(text).filter((b) => !b.loose && logoOf(b.id));
  for (let found = find(); found.length && out.length < 60; found = find()) {
    const [brand] = found, hit = [...brand.hits].sort((a, b) => b.length - a.length)[0], key = ` ${hit.split(' ').map(plain).join(' ')} `, at = text.indexOf(key);
    if (at < 0) break;
    out.push({ ...brand, at, said: hit });
    text = text.replaceAll(key, ` ${'·'.repeat(Math.max(1, key.length - 2))} `);
  }
  return out.sort((a, b) => a.at - b.at);
}

const js = (s) => `'${String(s).replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;

/** What a phrase could show, as code. files: attachments not used yet, in the order the user added them; objects: those not shown yet. */
function picture(words, brands, files, objects, subject) {
  const line = words.map((w) => w.w).join(' '), keys = words.map((w) => plain(w.w));
  const asks = /\b(tulis|ketik|prompt|minta|write|type|ask)\b/i.test(line), file = files.findIndex((f) => !isSound(f.file) && !(asks && f.kind === 'image') && plain(f.file.replace(/\.\w+$/, '')).length > 2 && f.file.toLowerCase().split(/[^a-z0-9]+/).some((part) => part.length > 3 && keys.includes(part)));
  const tune = files.findIndex((f) => isSound(f.file)), pictures = files.some((f) => !isSound(f.file)), hear = words.find((w) => (pictures ? /^(dengar\w*|lagu\w*|musik\w*|listen|hear|song|music)$/i : /^(dengar\w*|hasil\w*|begini|listen|hear|result)$/i).test(plain(w.w)));
  if (tune >= 0 && hear) return { use: 'song', code: `song(${js(files.splice(tune, 1)[0].file)}, { when: ${js(plain(hear.w))} })` };
  const point = /\b(lihat|liat|cek|buka|hasil\w*|begini|tampil\w*|look|see|open|check|here|result)\b/i.test(line);
  const next = file >= 0 ? file : files.findIndex((f) => !isSound(f.file));
  if (next >= 0 && (file >= 0 || point)) {
    const f = files.splice(next, 1)[0];
    const opts = [...(f.title ? [`focus: [[${js(f.title)}, ${js(words[0].w.replace(/[^\p{L}\p{N}]+$/u, ''))}]]`] : []), ...(brands.length ? [`badges: [${js(brands[0].id)}]`] : [])];      // points at its title for now
    return { use: 'slab', code: `slab(${js(f.file)}${opts.length ? `, { ${opts.join(', ')} }` : ''})` };
  }
  const month = keys.findIndex((k) => MONTHS.includes(k)), day = keys[month - 1];
  if (month > 0 && /^\d{1,2}$/.test(day)) {
    const year = keys.slice(month + 1).find((k) => /^20\d\d$/.test(k));
    return { use: 'calendar', code: `calendar(${day}, ${js(words[month].w.replace(/[^\p{L}]/gu, ''))}${year ? `, ${year}` : ''}, { when: ${js(day)} })` };
  }
  // several products round the one the video is about, or round a robot when that is one of them
  // "Gemini nyambung ke Gmail dan Google Docs": the one that does it stands in the middle. "ChatGPT, Claude, atau Gemini" is a list
  const first = brands[0]?.said.split(' ').length, does = brands.length > 2 && brands[0].at < 2 && !/[,;]$/.test(words[first - 1].w);
  if (does) return { use: 'hub', code: `hub(${js(brands[0].id)}, [${brands.slice(1, 8).map((b) => js(b.id)).join(', ')}])` };
  if (brands.length > 1) return { use: 'hub', code: `hub(${js(!subject || brands.some((b) => b.id === subject) ? 'robot' : subject)}, [${brands.slice(0, 7).map((b) => js(b.id)).join(', ')}])` };
  const pose = objects.findIndex((o) => o.id.startsWith('clawd-') && o.words.some((w) => keys.includes(w)));      // the mascot does what is said, where its logo would only stand
  if (brands.length && !(pose >= 0 && /^claude/.test(brands[0].id))) return { use: 'tile', idle: true, code: `tile(${js(brands[0].id)})` };
  const kinds = [...new Set(keys.filter((k) => FILES.has(k)))];
  if (kinds.length) return { use: 'files', code: `files([${kinds.slice(0, 6).map((k) => js(k.toUpperCase())).join(', ')}])` };
  const reset = words.find((w) => /^(reset|kuota|limit|quota)/i.test(w.w));
  if (reset) return { use: 'meter', code: `meter({ from: 0.05, to: 1, when: ${js(plain(reset.w))} })` };
  const telling = keys.filter((k) => k.length > 2 && !SMALL.has(k)), at = objects.findIndex((o) => telling.includes(o.id) || o.words.some((w) => telling.includes(w))), [thing] = at < 0 ? [] : objects.splice(at, 1);
  if (thing) return { use: 'object', idle: true, code: `object(${js(thing.id)}, { when: ${js(telling.find((k) => k === thing.id || thing.words.includes(k)))} })` };
  return null;
}

/** The text of a phrase, its one or two weighty words in bold. */
function say(words, brands) {
  const names = new Set(brands.flatMap((b) => b.said.split(' ')).map(plain)), keys = words.map((w) => plain(w.w));
  let heavy = keys.map((k) => names.has(k) || /\d/.test(k));
  if (!heavy.some(Boolean)) { const best = Math.max(...keys.map((k) => (SMALL.has(k) ? 0 : k.length))); heavy = keys.map((k) => best > 3 && k.length === best && !SMALL.has(k)); }
  const text = words.map((w, i) => { const t = w.w.replace(/([*_()[\]{}\\`$])/g, '\\$1'); return heavy[i] ? `${heavy[i - 1] ? '' : '**'}${t}${heavy[i + 1] ? '' : '**'}` : t; });
  return isChapter(words) ? `${words.slice(0, 2).map((w) => w.w).join(' ')}\n      # ${words.slice(2).map((w) => w.w).join(' ')}` : text.join(' ');
}

/** A phrase in pieces of at most three lines, divided after a comma or in its middle: the draft keeps the rules it is judged by. */
function pages(words) {
  const text = (list) => list.map((w) => w.w).join(' '), all = text(words).length;
  if (words.length < 4 || isChapter(words) || linesOf(text(words), 80, 850) <= 3) return [words];
  const off = (i) => Math.abs(text(words.slice(0, i)).length - all / 2) - (/[,;:]$/.test(words[i - 1].w) ? all / 4 : 0), at = words.slice(2, -1).map((_, i) => i + 2).sort((a, b) => off(a) - off(b))[0];
  return [...pages(words.slice(0, at)), ...pages(words.slice(at))];
}

/** A list: which phrases open a chapter, and what stands for each, the product it is about or its number. Null for anything else. */
function chaptersOf(groups) {
  const at = groups.flatMap((g, i) => (isChapter(g) ? [i] : [])), [subject] = named(groups.flat());
  if (at.length < 2 || !subject) return null;
  const own = at.map((i) => named(groups[i])[0]?.id), marks = own.every((id) => id && id !== subject.id) ? own : at.map((_, n) => `text:${n + 1}`);
  return { subject: js(subject.id), at, marks: marks.map(js) };
}

/** The source of a scenes.js. attachments: [{file, kind, title}], the files of assets/media/attachments.json and the largest words on each. objects, mascots: [{id, words}];
 *  the mascot is Claude Code's, so it only comes into a video that is about Claude. */
export function draftScenes(words, attachments = [], objects = [], mascots = []) {
  const files = attachments.filter((a) => a.kind !== 'text'), left = [...(named(words).some((b) => /^claude/.test(b.id)) ? [...mascots].sort((a, b) => (a.id === 'clawd') - (b.id === 'clawd')) : []), ...objects.filter((o) => ALONE.has(o.id)).map((o) => ({ ...o, words: ALONE.get(o.id) }))], used = new Set(), ids = new Set();
  const groups = phrases(words), list = chaptersOf(groups), often = (id) => groups.filter((g) => named(g).some((b) => b.id === id)).length, [lead, ...rivals] = named(words).map((b) => b.id), subject = rivals.some((id) => often(id) >= often(lead) && often(lead) > 1) ? undefined : lead, room = Math.ceil(groups.length / 8);
  const about = named(words).some((b) => /^claude/.test(b.id)), does = (group) => { const hit = about && mascots.flatMap((m) => { const w = group.map((x) => plain(x.w)).find((k) => m.words.includes(k)); return w && m.id !== 'clawd' ? [`'${m.id}' ("${w}")`] : []; })[0]; return hit ? `, or a screen with the mascot that does it: slab(..., { guest: ${hit.replace(/ \(.*/, '')} })` : ''; };
  let idle = 0, before = false;                                                 // things that only stand there: few, and never two in a row (rules() in plan.js)
  const scenes = groups.map((group, i) => {
    const brands = named(group), n = list?.at.indexOf(i) ?? -1;
    let show = n >= 0 ? { use: 'pendant', code: `pendant(${list.marks[n]}, ${list.subject})` }
      : list && i === list.at[0] - 1 && i > 0 ? { use: 'hub', code: `hub(${list.subject}, [${list.marks.join(', ')}], { secret: true })` }
      : picture(group, brands, files, left, subject);
    const empty = show?.idle && (before || idle >= room);
    if (empty) show = null;
    before = Boolean(show?.idle); idle += before ? 1 : 0;
    if (show) used.add(show.use);
    const base = plain(group.map((w) => plain(w.w)).filter((k) => k.length > 3 && !SMALL.has(k))[0] ?? '').replace(/^\d+/, '').normalize('NFKD').replace(/[^a-z0-9]/g, '') || `bagian${i + 1}`;
    let id = base; for (let n = 2; ids.has(id); n++) id = `${base}-${n}`;
    ids.add(id);
    return `  { id: ${js(id)}, say: \`${pages(group).map((p) => say(p, brands)).join('\n      ---\n      ')}\`${show ? `, show: ${show.code}` : ''} },${!show && n < 0 ? `      // what shows this sentence? perhaps: ${propose(group.map((w) => w.w).join(' '))}${does(group)}` : ''}`;
  });
  return `import { ${[...used].sort().join(', ') || 'slab'} } from './slab.js';\n\nexport const scenes = [\n${scenes.join('\n')}\n];\n`;
}
