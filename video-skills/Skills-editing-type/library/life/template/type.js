// Sets the text of a screen the way Life does: a small line, the words that matter large under it, a small line to end on. Pure:
// words come with their width at 1 px (w.wide).
import { clamp } from './motion.js';

/** The width of the page and of the text column. */
export const W = 1080, COLUMN = 850;
export const SPACE = 0.235;
/** Small text, the first size that fits. */
const SMALL = [70, 66, 62, 60];
/** The heavy words, as large as the column allows between these two. */
const BIG = [115, 190];
/** Nobody reads a tower of text: three lines at the most, and four points. */
export const LINES = 3, POINTS = 4;
const POINT = [84, 78, 72, 66, 60, 54, 48];

export const wordsOf = (b) => b.units.flatMap((u) => u.words).filter((w) => !w.hidden && w.text);
/** Room inside a dashed box, left and right, for a size of text. */
export const pad = 0.42;
const boxed = (words, i, side) => words[i].label && words[i + side]?.label !== words[i].label;
export const wide = (words, size) => words.reduce((s, w, i) => s + w.wide * size + (i ? SPACE * size : 0) + (boxed(words, i, -1) ? pad * size : 0) + (boxed(words, i, 1) ? pad * size : 0), 0);

/** Breaks words into as few lines as fit, as even as possible. A boxed run stays together when it can. */
function wrap(words, size, max) {
  const pieces = [];
  for (const w of words) { const last = pieces.at(-1); if (w.label && last?.[0].label === w.label && wide([...last, w], size) <= max) last.push(w); else pieces.push([w]); }
  const n = pieces.length, best = Array(n + 1).fill(null);
  best[n] = { lines: 0, waste: 0, next: null };
  for (let i = n - 1; i >= 0; i--) for (let j = i + 1; j <= n; j++) {
    const w = wide(pieces.slice(i, j).flat(), size);
    if (w > max && j > i + 1) break;
    const lines = best[j].lines + 1, waste = best[j].waste + (max - w) ** 2;
    if (!best[i] || lines < best[i].lines || (lines === best[i].lines && waste < best[i].waste)) best[i] = { lines, waste, next: j };
  }
  const out = [];
  for (let i = 0; i < n; i = best[i].next) out.push(pieces.slice(i, best[i].next).flat());
  return out;
}

/** One heavy run with at most a line before and after it: [before, run, after], or null when the sentence is not built like that. */
function stairs(words, column, small, big) {
  const first = words.findIndex((w) => w.bold); if (first < 0 || words.some((w) => w.label)) return null;
  let last = first; while (words[last + 1]?.bold) last++;
  if (words.slice(last + 1).some((w) => w.bold)) return null;
  const run = words.slice(first, last + 1), parts = [words.slice(0, first), run, words.slice(last + 1)], size = Math.floor(clamp(column / wide(run, 1), 0, big[1]));
  if (size < big[0]) return null;
  const s_ = small.find((s) => [parts[0], parts[2]].every((p) => wide(p, s) <= column));
  return s_ ? parts.map((p, i) => ({ words: p, size: i === 1 ? size : s_, big: i === 1 })).filter((r) => r.words.length) : null;
}

/** Places a block of text: {rows: [{words, size, big, x, y, w, h}], h, w, over}. over: the lines it has too many. */
export function compose(blocks, { column = COLUMN, left = (W - COLUMN) / 2, small = SMALL, big = BIG, point = POINT, beside = false } = {}) {
  const texts = blocks.filter((b) => b.type !== 'bullet'), points = blocks.filter((b) => b.type === 'bullet'), words = texts.flatMap(wordsOf);
  if (!words.length && !points.length) return { rows: [], h: 0, w: 0, over: 0 };
  let rows = words.length ? stairs(words, column, small, big) : [];
  if (!rows) for (const size of small) {
    // lines as they were written, or broken where they fit best when that takes too many
    const written = texts.flatMap((b) => wrap(wordsOf(b), size, column)), free = wrap(words, size, column), lines = written.length <= LINES ? written : free;
    rows = lines.map((l) => ({ words: l, size, big: false }));
    if (rows.length <= LINES) break;
  }
  // points are read on a phone: the largest size at which each stays within two lines and no word is wider than the column
  const dot = point.find((s) => points.every((b) => { const l = wrap(wordsOf(b), s, column - 66); return l.length < 3 && l.every((x) => wide(x, s) <= column - 66); })) ?? point.at(-1);
  for (const b of points) for (const [i, line] of wrap(wordsOf(b), dot, column - 66).entries()) rows.push({ words: line, size: dot, big: false, point: b, first: i === 0 });
  const over = Math.max(0, rows.filter((r) => !r.point).length - LINES) + Math.max(0, points.length - POINTS);
  for (const r of rows) r.w = wide(r.words, r.size);
  const large = rows.find((r) => r.big), mid = left + column / 2, edge = beside ? left : Math.max(90, mid - Math.max(0, ...rows.filter((r) => r.point).map((r) => r.w + 66)) / 2);
  let y = 0;
  rows.forEach((r, i) => {
    const before = rows[i - 1];
    if (r.point && r.first) y += before?.point ? 34 : before ? 56 : 0;
    r.h = r.big ? r.size * 1.02 : r.words.some((w) => w.label) ? r.size * 1.75 : r.size * 1.2; r.y = y; y += r.h;
    // like stairs: the line before starts at the left of the heavy words, the line after ends at their right
    const free = large ? large.w - r.w : 0;
    r.x = r.point ? edge + 66 : beside ? left : large && r !== large && free > 0 ? mid - large.w / 2 + (i === 0 ? Math.min(free, large.w * 0.07) : free - Math.min(free, large.w * 0.02)) : mid - r.w / 2;
  });
  return { rows, h: y, w: Math.max(...rows.map((r) => r.w)), over };
}
