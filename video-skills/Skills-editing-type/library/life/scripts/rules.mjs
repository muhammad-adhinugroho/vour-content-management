// What an edit in this style has to keep to. A broken rule stops the build; each message says how it is written right.
import { plain } from '../../../../faceless-kit/words.js';
import { readSay } from '../template/plan.js';
import { known, quantities, timesIn } from './amounts.mjs';
import { propose, spoken } from './meaning.mjs';

/** The largest part of a video that may be only text. */
const TEXT = 0.2, ENDINGS = ['nya', 'mu', 'ku', 'lah', 'kah'];
export const KINDS_OF_VIDEO = ['berita', 'keseharian'];
const visible = (sc) => sc.pages.flatMap((p) => [...p.above, ...p.below]).flatMap((b) => b.units.flatMap((u) => u.words)).filter((w) => !w.hidden).map((w) => w.text);
/** plan: from makePlan. o: {kind, given: the attachments, walls: pages that show only a wall, texts: what the attachments and notes say, people, things, words}. */
export function rules(plan, { kind, given = [], walls = [], texts = [], people, things, words }) {
  const out = [], { scenes } = plan, wrong = (sc, text) => out.push(`scene "${sc.id}": ${text}`), said = words.map((w) => w.w).join(' '), sources = [said, ...texts];
  if (!KINDS_OF_VIDEO.includes(kind)) out.push(`${kind === undefined ? 'scenes.js does not say what kind of video this is' : `kind is 'berita' or 'keseharian', not '${kind}'`}. Write  export const kind = 'keseharian';  over the scenes, or 'berita' when the whole video is about one piece of news.`);

  // the first second decides who stays, and a video of words is a caption
  if (!scenes[0].show) wrong(scenes[0], `the video opens with only text. Show what is said:\n  ${propose(spoken(scenes[0]), people, things)}`);
  const all = scenes.at(-1).end, bare = scenes.filter((sc) => !sc.show), share = bare.reduce((s, sc) => s + sc.end - sc.start, 0) / all;
  if (scenes.length >= 5 && share > TEXT) out.push(`only text for ${Math.round(share * 100)}% of the video, ${TEXT * 100}% is the most. Give a picture to: ${bare.map((sc) => `\n  "${sc.id}": ${propose(spoken(sc), people, things)}`).join('')}`);

  // numbers that are drawn are known, with what they count: "7 juta" is not "tujuh jam"
  const numbers = sources.flatMap((t) => quantities(t)), written = (s) => sources.some((t) => plain(t).includes(plain(s))), made = (text) => quantities(text ?? '').filter((q) => !known(q, numbers)), part = (text, q) => text.split(/\s+/).filter(Boolean).slice(q.from, q.to).join(' ');
  const read = (v) => (v?.kind === 'boxes' ? v.list.map((b) => b.text) : v?.kind === 'map' ? v.list.flatMap((b) => [b.title, b.text]) : v?.kind === 'close' ? v.list.map((b) => b.label) : v?.kind === 'ribbon' ? v.points.map((p) => p.name) : []).filter(Boolean);
  for (const sc of scenes) {
    const v = sc.show; if (!v) continue;
    for (const x of v.kind === 'amount' ? [v.to, v.from].filter(Boolean) : []) if (made(x).length) wrong(sc, `${x} is neither said nor attached. Show only numbers that are, with the same unit.`);
    if (v.kind === 'ribbon') { const [one] = quantities(`${v.before ?? ''}1${v.unit ?? ''}`); for (const p of v.points) if (!known({ n: p.value * (one?.n ?? 1), unit: one?.unit ?? null }, numbers)) wrong(sc, `${v.before ?? ''}${p.value}${v.unit ?? ''} is neither said nor attached. Draw only numbers that are, with the same unit.`); }
    for (const x of read(v)) for (const q of made(x)) if (q.unit) wrong(sc, `"${part(x, q)}" is neither said nor attached, so it is made up. Write what is said.`);
    // the hands of a clock show the time that is said, on a dial of twelve hours
    if (v.clock !== undefined) { const here = timesIn(spoken(sc)), times = here.length ? here : timesIn(said), dial = (s) => { const [h, m] = s.split(':').map(Number); return (h * 60 + m) % 720; }; if (!times.some((x) => dial(x.time) === v.clock % 720)) wrong(sc, times.length ? `the clock shows another time than the voice says. Write  clock: '${times[0].time}'.` : `nobody says what time it is, so the clock would show one nobody meant. Take another picture:\n  ${propose(spoken(sc), people, things)}`); }
    for (const key of v.kind === 'photo' ? ['source', 'date'] : []) if (v[key] && !written(v[key])) wrong(sc, `${key}: "${v[key]}" is neither said nor in the user's notes. Leave it out.`);
  }

  // what is read on the screen is what is heard: not shortened, not put another way, not translated
  const heard = new Set(sources.flatMap((t) => t.split(/\s+/)).map(plain).filter(Boolean));
  for (const sc of scenes) for (const text of read(sc.show)) {
    const all = text.split(/\s+/).filter(Boolean), counted = new Set(quantities(text).filter((q) => known(q, numbers)).flatMap((q) => all.map((_, i) => i).slice(q.from, q.to))), odd = all.filter((w, i) => plain(w) && !counted.has(i) && !heard.has(plain(w)) && !ENDINGS.some((e) => heard.has(plain(w) + e)));
    if (odd.length) wrong(sc, `"${text}": ${odd.map((w) => `"${w}"`).join(', ')} ${odd.length > 1 ? 'are' : 'is'} not said. What is read on the screen is written as it is spoken: "${spoken(sc)}".`);
  }

  // what a picture says is not written beside it as well
  for (const sc of scenes) {
    const v = sc.show, shown = visible(sc), line = ` ${shown.map(plain).join(' ')} `;
    if (v?.kind === 'boxes') for (const b of v.list) { const t = b.text.split(/\s+/).map(plain).filter(Boolean).join(' '); if (t && line.includes(` ${t} `)) wrong(sc, `"${b.text}" stands in the box and in the text over it. Put these words in ( ) in say: heard, not shown.`); }
    if (v?.kind === 'amount') { const [q] = quantities(v.to), over = shown.join(' '), twice = q && quantities(over).find((x) => Math.abs(x.n - q.n) < 1e-9 * Math.max(1, q.n)); if (twice) wrong(sc, `"${v.to}" stands on the picture and in the text: "${part(over, twice)}". Put these words in ( ) in say.`); }
  }

  // words that move into a picture leave a gap: what stands before and after it would be read as one sentence, with another meaning
  const small = /^(yang|dan|tapi|tetapi|jadi|lalu|terus|juga|sudah|ini|itu|nah|ya|kok|sih|dong|deh|kan|pun|the|and|but|so|then|well)$/i;
  for (const sc of scenes) if (sc.show?.kind !== 'amount') for (const p of readSay(sc.say)) for (const side of [p.above, p.below]) {
    const all = side.filter((b) => b.type === 'text').flatMap((b) => b.units.flatMap((u) => u.words)).filter((w) => plain(w.text)), first = all.findIndex((w) => !w.hidden), last = all.findLastIndex((w) => !w.hidden);
    for (let i = first; i >= 0 && i < last; i++) if (all[i].hidden) {
      let j = i; while (all[j].hidden) j++;
      const gone = all.slice(i, j).map((w) => w.text); if (gone.every((w) => small.test(w))) { i = j; continue; }
      const before = all.slice(0, i).filter((w) => !w.hidden).map((w) => w.text).join(' '), after = []; for (let k = j; k < all.length && !all[k].hidden; k++) after.push(all[k].text);
      wrong(sc, `"${before}" and "${after.join(' ')}" would be read as one, for "${gone.join(' ')}" between them is not shown. Start a new page there with --- on a line of its own, make two scenes of it, or show these words.`); break;
    }
  }

  // a list that goes on through the video ends with everything named
  const lists = new Map(scenes.filter((sc) => sc.show?.kind === 'map').map((sc) => [sc.show.list.map((x) => x.title).join('|'), sc]));
  for (const sc of lists.values()) for (const x of sc.show.list) if (x.t === Infinity) wrong(sc, `"${x.title}" is never named, and the list ends here. Name it in this scene (when: 'kata'), go on with the list in a later one (done: ${sc.show.list.filter((y) => y.t < Infinity).length}), or leave it out.`);

  // what the user attached is what the video is about: it is seen
  const clips = scenes.filter((sc) => sc.show?.kind === 'clip').map((sc) => sc.show.file), photos = scenes.filter((sc) => sc.show?.kind === 'photo').map((sc) => sc.show.file);
  for (const a of given.filter((x) => x.kind === 'page' && !walls.includes(x.file))) if (![a.file, a.headline, ...(a.further ?? [])].some((f) => clips.includes(f))) out.push(`${a.file} was attached to be seen, and no scene shows it. clip('${a.file}', { title: 'words of its headline' }) cuts its headline out.`);
  const own = given.filter((x) => ['image', 'video'].includes(x.kind)); if (own.length <= 5) for (const a of own) if (![...photos, ...clips].includes(a.file)) out.push(`${a.file} was attached to be seen, and no scene shows it. photo('${a.file}') shows it; is it a screenshot of an article, then clip('${a.file}', { title: 'words of its headline' }).`);
  return out;
}

/** What news needs before it is rendered for good; until then it can be looked at. sources: {scene id: {source, date}} of the clippings. */
export function before(scenes, { kind, sources }) {
  if (kind !== 'berita') return [];
  const heads = scenes.filter((sc) => sc.show?.kind === 'clip' && sc.show.title);
  if (!heads.length) return ['this is news, and no clipping proves it. Show the headline of the page that was attached: clip(\'page.jpg\', { title: \'words of the headline\' }). Was none attached, then do not render: ask the user for the link or a screenshot, and say so in your reply.'];
  const whole = heads.filter((sc) => sources[sc.id]?.source && sources[sc.id]?.date);
  if (whole.length) return [];
  const s = sources[heads[0].id] ?? {};
  return [`scene "${heads[0].id}": the clipping has ${!s.source ? 'no source' : 'no date'}. The page does not say it. Write it when the voice does, ${!s.source ? "source: 'Nama media'" : "date: '3 Desember 2026'"}. Otherwise ask the user, write the answer in work/notes.md, and then in the scene.`];
}

/** Advice: true of most good videos, not a rule. */
export function advice({ scenes }) {
  const out = [], all = scenes.at(-1).end, SORT = { person: 'people and things', thing: 'people and things', close: 'people and things', points: 'people and things', map: 'people and things', clip: 'clippings and photos', photo: 'clippings and photos' }, share = {};
  for (const sc of scenes) { const k = SORT[sc.show?.kind] ?? (sc.show ? 'boxes and numbers' : 'only text'); share[k] = (share[k] ?? 0) + (100 * (sc.end - sc.start)) / all; }
  for (const sc of scenes) { const long = sc.end - sc.start; if (long > 6.5 && sc.pages.length < 2 && !['close', 'map', 'clip'].includes(sc.show?.kind)) out.push(`scene "${sc.id}": ${long.toFixed(1)} s on one picture. Split it, or change the text with ---.`); if (long < 1.2 && scenes.length > 1) out.push(`scene "${sc.id}": only ${long.toFixed(1)} s. Join it with its neighbour.`); const n = visible(sc).length / Math.max(1, sc.pages.length); if (n > 9) out.push(`scene "${sc.id}": ${Math.round(n)} words on one screen, the references have 7. Put the small ones in ( ), or start a new page with ---.`); }
  return { notes: out, share: Object.fromEntries(Object.entries(share).map(([k, n]) => [k, Math.round(n)])) };
}
