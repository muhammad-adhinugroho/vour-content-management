// What a clipping is made of: the headline or a passage as it stands on the picture of a page, where the page is from and from when.
import { findPhrases, notThere } from '../../../../asset-kit/screen.js';

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'], ENGLISH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** 2026-12-03 as it is written in the language of the voice. */
export const dated = (day, language) => { const [y, m, d] = day.split('-').map(Number); return `${d} ${(language === 'en' ? ENGLISH : MONTHS)[m - 1]} ${y}`; };
const NAMES = [...new Set([...MONTHS, ...ENGLISH, 'Jan', 'Feb', 'Mar', 'Apr', 'Jun', 'Jul', 'Agt', 'Agu', 'Aug', 'Sep', 'Okt', 'Oct', 'Nov', 'Des', 'Dec'])], DATE = new RegExp(`\\b\\d{1,2} (?:${NAMES.join('|')}) \\d{4}\\b|\\b(?:${[...ENGLISH, ...ENGLISH.map((m) => m.slice(0, 3))].join('|')})\\.? \\d{1,2}, \\d{4}\\b`, 'i');
const BYLINE = /\d{1,2}[:.]\d{2}(?!\d)|\b(wib|wita|wit|gmt|senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu|monday|tuesday|wednesday|thursday|friday|saturday|sunday|oleh|penulis|editor|by|published|posted|updated|diterbitkan|dipublikasikan|tayang)\b/i;
const day = (s) => { const [, a, b, c] = /(\S+) (\S+) (\d{4})/.exec(s), m = [a, b].map((x) => NAMES.findIndex((n) => n.toLowerCase() === x.replace(/\W/g, '').toLowerCase())).find((x) => x >= 0), name = NAMES[m].slice(0, 3).toLowerCase(), at = Math.max(MONTHS.findIndex((n) => n.slice(0, 3).toLowerCase() === name), ENGLISH.findIndex((n) => n.slice(0, 3).toLowerCase() === name), { agt: 7, agu: 7, des: 11 }[name] ?? -1); return new Date(Date.UTC(Number(c), at, Number([a, b].map((x) => x.replace(/\D/g, '')).find(Boolean)))); };
/** The date a page was published on, as it stands there, or null: the one in the line under the headline, on its own or with a time, a day or a
 *  name. A date in a sentence is what the news is about ("mulai 1 Januari 2027"), and one that is still to come is never when it was written. */
export function dateIn(text, now = new Date()) {
  for (const line of String(text).split('\n')) {
    const found = DATE.exec(line)?.[0]; if (!found || line.trim().length > 90) continue;
    const rest = line.replace(found, ' ').match(/\p{L}{2,}/gu) ?? [];
    if ((rest.length <= 2 || (BYLINE.test(line.replace(found, ' ')) && rest.length <= 8)) && day(found) <= new Date(now.getTime() + 864e5)) return found;
  }
  return null;
}

/** Whether what was saved of a page is the page, and not the wall in front of it: {ok, why}. */
export function usable(text) {
  const t = String(text ?? '').trim(), wall = [[/verif|captcha|are you (a )?human|robot|enable javascript|access denied|akses ditolak/i, 'a check for visitors'], [/berlangganan|langganan untuk|subscribe|subscription|premium/i, 'a subscription notice'], [/cookie/i, 'a cookie notice'], [/\b(masuk|login|log in|sign in)\b[\s\S]{0,200}\b(kata sandi|password|akun|account)\b/i, 'a login']].find(([re]) => re.test(t.slice(0, 700)));
  if (t.length >= 700 || (t.length >= 300 && !wall)) return { ok: true };
  return { ok: false, why: wall ? wall[1] : t ? 'hardly any text' : 'nothing' };
}

const near = (a, b, by) => Math.abs(a - b) <= by;
/**
 * The piece of a picture that is cut out for some words on it. page: {w, h, lines} from the reader; what: 'title' takes the whole
 * headline they are in, 'quote' the lines round them. Returns {box, lines}: the box in shares of the picture, its lines in shares of the box.
 */
export function excerpt(page, words, what) {
  const all = findPhrases(page, words);
  if (!all.length) throw new Error(notThere(page, words));
  // the same words also stand in menus and teasers: the largest is the headline, the fullest line the passage
  const at = all.map((spot) => page.lines.find((l) => l.y === spot[0].y && l.h === spot[0].h)).filter(Boolean).sort((a, b) => (what === 'title' ? b.h - a.h : b.text.length - a.text.length))[0];
  const column = page.lines.filter((l) => near(l.x, at.x, 0.03) && l.h > at.h * 0.68 && l.h < at.h * 1.45).sort((a, b) => a.y - b.y), i = column.indexOf(at);
  let from = i, to = i;
  // lines of one paragraph follow each other at one pace; a wider gap begins another
  const pace = Math.min(...[[i, i - 1], [i + 1, i]].filter(([p, q]) => column[p] && column[q]).map(([p, q]) => column[p].y - column[q].y), at.h * 2.4), step = Math.min(at.h * 2.4, pace * 1.3) / at.h;
  while (from > 0 && column[from].y - column[from - 1].y < at.h * step) from--;
  while (to < column.length - 1 && column[to + 1].y - column[to].y < at.h * step) to++;
  if (what === 'quote') { from = Math.max(from, i - 1); to = Math.min(to, from + 3); if (to < i + 1 && i + 1 < column.length) from = Math.max(from, i - 1); }
  const lines = column.slice(from, to + 1), cut = lines.find((l) => l.x + l.w > 0.985);
  if (cut) throw new Error(`"${cut.text}" runs up to the edge of this picture, so it may be cut off. Is it a screenshot of the user, ask for one with some room on the right, or show it whole: photo('file')`);
  // what stands right above and below stays out of the cutting
  const foot = lines.at(-1).y + lines.at(-1).h, right = Math.max(...lines.map((l) => l.x + l.w)), beside = page.lines.filter((l) => !lines.includes(l) && l.x < right && l.x + l.w > lines[0].x), over = beside.filter((l) => l.y + l.h <= lines[0].y + at.h * 0.2), under = beside.filter((l) => l.y >= foot - at.h * 0.2);
  const pad = at.h * 0.75, x0 = Math.max(0, Math.min(...lines.map((l) => l.x)) - pad * 1.2), y0 = Math.max(0, lines[0].y - pad * 0.85, ...over.map((l) => l.y + l.h + (lines[0].y - l.y - l.h) * 0.45)), x1 = Math.min(1, Math.max(...lines.map((l) => l.x + l.w)) + pad * 1.2), y1 = Math.min(1, foot + pad * 0.85, ...under.map((l) => foot + (l.y - foot) * 0.55)), box = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  const place = (o) => ({ ...o, x: (o.x - x0) / box.w, w: o.w / box.w });
  return { box, lines: lines.map((l) => ({ ...place(l), y: (l.y - y0) / box.h, h: l.h / box.h, words: l.words.map(place) })) };
}
/** Boxes round words as the reader measured them, without their comma: widened into the gap to the words beside them. aspect: width of the cutting over its height. */
export function roomy(boxes, lines, aspect) {
  return boxes.map((b) => {
    const l = lines.find((x) => Math.abs(x.y - b.y) < 1e-6) ?? { words: [] }, most = (b.h / aspect) * 0.32, end = b.x + b.w, before = l.words.filter((w) => w.x + w.w <= b.x + 1e-6).at(-1), after = l.words.find((w) => w.x >= end - 1e-6), own = l.words.filter((w) => w.x < end - 1e-6).at(-1), mark = !after && /[,.;:!?]$/.test(own?.text ?? l.text ?? '') ? (b.h / aspect) * 0.16 : 0;
    const left = before ? Math.min(most * 0.5, Math.max(0, (b.x - before.x - before.w) * 0.45)) : most * 0.5, right = after ? Math.min(most, Math.max(0, (after.x - end) * 0.6)) : most + mark;
    return { ...b, x: b.x - left, w: b.w + left + right };
  });
}
/** How large the text of an excerpt will be: the height of its lines against its width. The picture on which it is largest is taken. */
export const legible = ({ box, lines }, page) => (Math.max(...lines.map((l) => l.h)) * box.h * page.h) / (box.w * page.w);
