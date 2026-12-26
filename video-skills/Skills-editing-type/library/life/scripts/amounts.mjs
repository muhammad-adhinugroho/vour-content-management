// Numbers as they are said: with their scale and their unit, so that "7 juta" is not "tujuh jam", and the time of day.
import { numbersIn } from '../../../../faceless-kit/numbers.mjs';

const GREAT = { ribu: 1e3, rb: 1e3, thousand: 1e3, juta: 1e6, jt: 1e6, million: 1e6, miliar: 1e9, milyar: 1e9, billion: 1e9, triliun: 1e12, trillion: 1e12 };
const UNIT = { '%': '%', persen: '%', percent: '%', detik: 's', second: 's', seconds: 's', menit: 'min', minute: 'min', minutes: 'min', jam: 'h', hour: 'h', hours: 'h', hari: 'd', day: 'd', days: 'd', minggu: 'w', week: 'w', weeks: 'w', bulan: 'mo', month: 'mo', months: 'mo', tahun: 'y', year: 'y', years: 'y', kali: 'x', x: 'x', times: 'x', rupiah: 'rp', dolar: '$', dollar: '$', dollars: '$', orang: 'orang', people: 'orang', kg: 'kg', kilo: 'kg', kilogram: 'kg', gram: 'g', liter: 'l', gelas: 'gelas' };
const PART = /^(puluh|belas|ratus|hundred)$/, HALF = 'setengah';
const has = (o, k) => Object.hasOwn(o, k), single = (w) => (/^\d/.test(w) ? NaN : [...numbersIn(w)][0] ?? NaN);
const digits = (s) => (/^\d{1,3}([.,]\d{3})+$/.test(s) ? Number(s.replace(/[.,]/g, '')) : Number(s.replace(',', '.')));
/** [{w, i, end}]: the pieces of a text and the word each is a part of; end: something closes after it. */
function pieces(text) {
  return String(text).split(/\s+/).filter(Boolean).flatMap((raw, i) => { const all = raw.toLowerCase().match(/rp(?=\.?\s*\d|$)|\$|%|\d+(?:[.,]\d+)*|[\p{L}]+(?:'[\p{L}]+)?|[/–-]/gu) ?? []; return all.flatMap((w) => (/^se(ribu|juta|miliar)$/.test(w) ? ['satu', w.slice(2)] : [w])).map((w, k, whole) => ({ w, i, end: k === whole.length - 1 && /[,;:?!]["')]*$|\.["')]*$/.test(raw) })); });
}
/** "dua tiga kali": two numbers side by side are not one, as they are in "twenty five". */
const pair = (a, b) => single(a) >= 0 && !(single(a) >= 20 && single(a) % 10 === 0 && single(b) < 10) && !(single(a) >= 100 && single(b) < 100);
/** One number from the k-th piece on: {n, next, words, fraction}, or null. */
function numberAt(p, k) {
  const start = k; let n, fraction = false;
  const words = (from) => { let j = from; while (j < p.length && ((!Number.isNaN(single(p[j].w)) && !(j > from && pair(p[j - 1].w, p[j].w))) || (j > from && (PART.test(p[j].w) || has(GREAT, p[j].w))))) { j++; if (p[j - 1].end) break; } return j; };
  if (/^\d/.test(p[k]?.w ?? '')) {
    n = digits(p[k++].w);
    if (p[k]?.w === '/' && /^\d/.test(p[k + 1]?.w ?? '')) { n /= digits(p[k + 1].w); k += 2; fraction = true; }
  } else if (p[k]?.w === HALF || p[k]?.w === 'half') { n = 0.5; k++; if (p[k]?.w === 'an') k++; } else {
    const j = words(k); if (j === k) return null;
    // "dua ribu dua puluh tujuh": what stands before each scale, times that scale, and the rest
    n = 0; let part = []; const sum = (by) => { if (part.length) n += Math.max(...numbersIn(part.join(' '))) * by; part = []; };
    for (const { w } of p.slice(k, j)) if (has(GREAT, w)) sum(GREAT[w]); else part.push(w);
    sum(1); k = j;
  }
  if (/^(koma|point)$/.test(p[k]?.w ?? '')) { let d = '', j = k + 1; while (j < p.length && d.length < 3 && (single(p[j].w) <= 9 || /^\d$/.test(p[j].w))) d += /^\d$/.test(p[j].w) ? p[j++].w : single(p[j++].w); if (d) { n = Number(`${n}.${d}`); k = j; } }
  if (p[k]?.w === HALF && n >= 1) { n += 0.5; k++; } else if (p[k]?.w === 'and' && p[k + 1]?.w === 'a' && p[k + 2]?.w === 'half') { n += 0.5; k += 3; }
  if (has(GREAT, p[k]?.w)) { n *= GREAT[p[k].w]; k++; }
  return Number.isFinite(n) ? { n, next: k, start, fraction } : null;
}
/** Every number of a text with what it counts: [{n, unit, from, to, range, fraction}]. from and to are its words, the first and the one after the last. */
export function quantities(text) {
  const p = pieces(text), out = [];
  for (let k = 0; k < p.length;) {
    const coin = p[k].w === 'rp' ? 'rp' : p[k].w === '$' ? '$' : null, a = numberAt(p, coin ? k + 1 : k); if (!a) { k++; continue; }
    const from = p[k].i, tail = (x) => { const u = p[x.next], unit = u && has(UNIT, u.w) && !p[x.next - 1].end ? UNIT[u.w] : null; return { unit, next: x.next + (unit ? 1 : 0) }; };
    const link = /^([–-]|sampai|hingga|to)$/.test(p[a.next]?.w ?? '') ? numberAt(p, a.next + 1) : p[a.next] && !p[a.next - 1].end && single(p[a.next - 1].w) >= 0 && single(p[a.next].w) >= 0 ? numberAt(p, a.next) : null;
    if (link) { const t = tail(link), unit = coin ?? t.unit; for (const n of [a.n, link.n]) out.push({ n, unit, from, to: p[t.next - 1].i + 1, range: true, fraction: false }); k = t.next; continue; }
    const t = tail(a); out.push({ n: a.n, unit: coin ?? t.unit, from, to: p[t.next - 1].i + 1, range: false, fraction: a.fraction }); k = t.next;
  }
  return out;
}
/** Whether a quantity that is shown is one of those that were said. One that was said without its unit counts when the unit is said beside it. */
export const known = (q, said) => said.some((s) => Math.abs(s.n - q.n) <= Math.abs(q.n) * 1e-9 && (!q.unit || s.unit === q.unit || (!s.unit && (q.unit === 'rp' || q.unit === '$' || said.some((o) => o.unit === q.unit)))));
/** A quantity as it is written large: "7 jam" for "tujuh jam", "57,9%" for "57,9 persen", in the language it is said in. */
export function shownAs(q, text) {
  const words = String(text).split(/\s+/).filter(Boolean).slice(q.from, q.to).map((w) => w.replace(/^["'(]+|["'),.;:?!]+$/g, '')), last = words.at(-1).toLowerCase(), money = /^(rupiah|dolar|dollars?)$/.test(last), rest = money ? words.slice(0, -1) : words;
  const percent = (s) => s.replace(/\s*(persen|percent|%)$/i, '%');
  if (/\d/.test(rest.join(' '))) return percent(rest.join(' '));
  const great = rest.map((w) => w.toLowerCase()).findLast((w) => has(GREAT, w)), unit = q.unit && !money ? rest.at(-1) : '', n = q.n / (great ? GREAT[great] : 1), point = /^(percent|seconds?|minutes?|hours?|days?|weeks?|months?|years?|times|people|thousand|million|billion|trillion)$/i.test(unit || great || '') ? '.' : ',';
  // a number that does not come out even in its largest scale is written in full: 5.729.876
  const even = Math.abs(n * 10 - Math.round(n * 10)) < 1e-9 || !great, s = even && !(n >= 1000 && unit) ? String(Number(n.toFixed(3))).replace('.', point) : String(q.n).replace(/\B(?=(\d{3})+$)/g, point === '.' ? ',' : '.');
  return percent([s, even && great, unit].filter(Boolean).join(' '));
}

const pad = (n) => String(n).padStart(2, '0'), clock = (h, m) => { const at = (((h * 60 + m) % 1440) + 1440) % 1440; return `${pad(Math.floor(at / 60))}:${pad(at % 60)}`; };
/** The times of day in a text: [{time: '02:00', i}], i the word it begins with. "jam setengah dua" is 01:30, "8 jam" is no time. */
export function timesIn(text) {
  const raw = String(text).split(/\s+/).filter(Boolean), low = raw.map((w) => w.toLowerCase().replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, '')), out = [], count = (w) => (/^\d+$/.test(w ?? '') ? Number(w) : single(w ?? ''));
  /** A number of at most two words from the k-th on. */
  const small = (k) => { if (/^\d+$/.test(low[k] ?? '')) return [Number(low[k]), k + 1]; let j = k; while (j < low.length && j < k + 3 && (!Number.isNaN(single(low[j])) || (j > k && PART.test(low[j])))) j++; for (; j > k; j--) { const all = [...numbersIn(low.slice(k, j).join(' '))], n = Math.max(...all); if (j === k + 1 || (all.length < 3 && low.slice(k + 1, j).every((w) => PART.test(w) || single(low[k]) >= 10 || PART.test(low[k + 1])) && n < 60)) return [n, j]; } return [NaN, k]; };
  low.forEach((w, i) => {
    if (/^(jam|pukul)$/.test(w)) {
      if (!Number.isNaN(count(low[i - 1])) || PART.test(low[i - 1] ?? '')) return;            // "8 jam" is how long, not when
      const written = /^(\d{1,2})[.:](\d{2})$/.exec(low[i + 1] ?? ''); if (written && written[1] < 25 && written[2] < 60) return void out.push({ time: clock(Number(written[1]), Number(written[2])), i });
      const half = low[i + 1] === HALF, [h, next] = small(i + (half ? 2 : 1)); if (!(h >= 0 && h <= 24)) return;
      if (half) return void out.push({ time: clock(h, -30), i });
      const way = /^(lewat|lebih)$/.test(low[next] ?? '') ? 1 : low[next] === 'kurang' ? -1 : 0, more = way ? (low[next + 1] === 'seperempat' ? 15 : small(next + 1)[0]) : small(next)[0];
      out.push({ time: clock(h, more > 0 && more < 60 && !has(UNIT, low[next + 1] === 'puluh' ? low[next + 2] : low[next + 1]) ? (way || 1) * more : way && more === 15 ? way * 15 : 0), i });
    } else if (/^(o'clock|oclock|am|pm|a\.m|p\.m)$/.test(w)) { const at = /^(\d{1,2})[.:](\d{2})$/.exec(low[i - 1] ?? ''), h = at ? Number(at[1]) : count(low[i - 1]); if (h >= 1 && h <= 12) out.push({ time: clock(h, at ? Number(at[2]) : 0), i: i - 1 }); }
  });
  return out;
}
