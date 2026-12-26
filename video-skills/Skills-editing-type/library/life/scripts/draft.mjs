// A first scenes.js from the transcript: each phrase becomes a scene with a picture that means it, or with something to read. It
// already builds; the edit is made by going through it scene by scene.
import { phrases } from '../../../../faceless-kit/phrases.mjs';
import { plain } from '../template/plan.js';
import { candidates, readable } from './meaning.mjs';

const SMALL = new Set('dan tapi tetapi jadi karena yang untuk dengan supaya lalu terus kalau atau di ke dari pada ini itu saya aku kamu kita kalian kami nya juga sudah akan bisa ada tidak nggak gak nah ya sih kok deh dulu saja aja lagi masih baru coba satu the a an of in on at is are was be it you your we and but so because that which to for with biasanya bikin membuat perlu cukup justru bukan banyak lebih paling sama sampai buat hanya cuma sering selalu kadang malah memang semua setiap tiap belum harus mau mulai pakai jangan coba hal apa siapa kapan gimana bagaimana kenapa seperti kayak begitu gitu begini gini adalah supaya sebelum sesudah setelah sambil when if just very really every usually make makes need only more most not can will what how why they he she have has'.split(' '));
const clean = (w) => w.replace(/[^\p{L}\p{N}%-]+/gu, ''), quote = (s) => `'${s.replaceAll("'", "\\'")}'`;
/** Words that would mean something else in say. */
const safe = (w) => w.replace(/([*_\\])/g, '\\$1').replace(/[()[\]{}|`]/g, '');

/** given: the attachments, a page with the first words of its headline as `title` when they could be read. */
export function draftScenes(words, given = [], people = [], things = []) {
  const pages = given.filter((a) => a.kind === 'page'), own = given.filter((a) => ['image', 'video'].includes(a.kind)), used = new Map(), helpers = new Set(), lines = [], groups = phrases(words).flatMap((g) => {
    // a number that comes late in its phrase gets a scene of its own, or there would be only text until then
    const r = readable(g.map((w) => w.w).join(' ')), k = r.call.startsWith('amount') ? g.findIndex((_, i) => r.hide.every((h, n) => plain(g[i + n]?.w ?? '') === plain(h))) : 0;
    return k > 1 && g[k].s - g[0].s > 2.4 ? [g.slice(0, k), g.slice(k)] : [g];
  });
  let bare = 0, last = null;
  groups.forEach((group, i) => {
    const text = group.map((w) => w.w).join(' '), page = (i % 2 === 0 && pages[i / 2]) || null, picture = !page && own.length && i > 0 && i % 2 === 1 ? own.shift() : null;
    let call, hide = [], heavy;
    if (page) { call = `clip(${quote(page.file)}, { title: ${quote(page.title ?? 'words of the headline')} })`; helpers.add('clip'); }
    else if (picture) { call = `photo(${quote(picture.file)})`; helpers.add('photo'); }
    else {
      // the picture that was used least; the same one never in two scenes running, unless nothing else means the sentence
      const fits = candidates(text, people, things).sort((a, b) => (used.get(a.id) ?? 0) - (used.get(b.id) ?? 0) || Number(a.id === last) - Number(b.id === last) || a.i - b.i), number = readable(text), pick = number.call.startsWith('amount') ? null : fits.find((c) => (used.get(c.id) ?? 0) < 2 && c.id !== last) ?? fits[0];
      if (pick) { call = pick.call; heavy = pick.word.split(' ').map(plain); used.set(pick.id, (used.get(pick.id) ?? 0) + 1); last = pick.id; helpers.add(pick.kind); }
      else if (i && !number.call.startsWith('amount') && bare < Math.floor(groups.length / 7) && group.length < 8) { bare++; last = null; }
      else { const r = readable(text); call = r.call; hide = r.hide.map(plain); last = null; helpers.add(/^\w+/.exec(call)[0]); }
    }
    // the words that matter are heavy: those of the picture, or what the phrase ends on, where a sentence says what is new
    const carries = (w) => clean(w.w) && !SMALL.has(clean(w.w).toLowerCase()) && !hide.includes(plain(w.w)), ends = () => { let b = group.findLastIndex(carries); if (b < 0) return ['']; const a = b > 0 && carries(group[b - 1]) && !/[,.;:?!]$/.test(group[b - 1].w) && clean(group[b - 1].w + group[b].w).length < 17 ? b - 1 : b; return group.slice(a, b + 1).map((w) => plain(w.w)); };
    const key = heavy ?? ends();
    const from = heavy ? group.findIndex((_, k) => heavy.every((h, n) => plain(group[k + n]?.w ?? '') === h)) : group.findLastIndex((_, k) => key[0] && key.every((h, n) => plain(group[k + n]?.w ?? '') === h)), to = from < 0 ? -1 : from + key.length - 1;
    const h0 = hide.length ? group.findIndex((_, k) => hide.every((h, n) => plain(group[k + n]?.w ?? '') === h)) : -1, hidden = (k) => (h0 >= 0 ? k >= h0 && k < h0 + hide.length : hide.includes(plain(group[k].w)));
    let say = '';
    group.forEach((w, k) => { const open = hidden(k) && !(k && hidden(k - 1)) ? '(' : '', shut = hidden(k) && !(k + 1 < group.length && hidden(k + 1)) ? ')' : '', bold = !hidden(k) && k >= from && k <= to; say += `${k ? ' ' : ''}${open}${bold && k === from ? '**' : ''}${safe(w.w)}${bold && k === to ? '**' : ''}${shut}`; });
    const id = `s${i + 1}-${(plain(clean(group.find((w) => !SMALL.has(plain(w.w)))?.w ?? group[0].w)) || 'x').replace(/[^a-z0-9]/g, '').slice(0, 12) || 'x'}`;
    lines.push(`  { id: '${id}', say: \`${say}\`${call ? `, show: ${call}` : ''} },`);
  });
  return `import { ${[...helpers].sort().join(', ')} } from './life.js';\n\nexport const kind = '${pages.length ? 'berita' : 'keseharian'}';\nexport const scenes = [\n${lines.join('\n')}\n];\n`;
}
