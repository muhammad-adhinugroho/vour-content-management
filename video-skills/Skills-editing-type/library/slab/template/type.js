// Breaks the text of a screen into lines and gives every line its place. Pure: words come with their width at 1 px (w.wide).
import { clamp } from './motion.js';

/** The width of the page and of the text column. */
export const W = 1080, COLUMN = 850;
/** Words that matter are heavier and a little larger. */
export const BOLD = 1.13, SPACE = 0.232;
/** Text sizes, and the most lines each one is used for. */
const SIZES = [[104, 2], [98, 3], [90, 3], [84, 3], [78, 3], [72, 3]];
/** Nobody reads a tower of text: three lines at the most, and a list with its points four. */
export const LINES = 3, POINTS = 4;

export const wordsOf = (b) => b.units.flatMap((u) => u.words).filter((w) => !w.hidden && w.text);

/** Words that stay together: a label is one piece (unless it is wider than the column), everything else can break. */
function pieces(words) {
  const out = [];
  for (const w of words) { const last = out.at(-1); if (w.label && last?.[0].label === w.label) last.push(w); else out.push([w]); }
  return out;
}
export const pad = 0.3;
export const wide = (words, size) => words.reduce((s, w, i) => s + w.wide * size + (i ? SPACE * size : 0) + (w.label && words[i - 1]?.label !== w.label ? pad * size : 0) + (w.label && words[i + 1]?.label !== w.label ? pad * size : 0), 0);

/** Breaks a line of words into as few lines as fit, as even as possible. */
function wrap(words, size, max) {
  const all = pieces(words).flatMap((p) => (wide(p, size) > max ? p.map((w) => [w]) : [p])), n = all.length, best = Array(n + 1).fill(null);
  best[n] = { lines: 0, waste: 0, next: null };
  for (let i = n - 1; i >= 0; i--) for (let j = i + 1; j <= n; j++) {
    const width = wide(all.slice(i, j).flat(), size);
    if (width > max && j > i + 1) break;
    const rest = best[j], lines = rest.lines + 1, waste = rest.waste + (max - width) ** 2;
    if (!best[i] || lines < best[i].lines || (lines === best[i].lines && waste < best[i].waste)) best[i] = { lines, waste, next: j };
  }
  const out = [];
  for (let i = 0; i < n; i = best[i].next) out.push(all.slice(i, best[i].next).flat());
  return out;
}

/** Lines that were written one by one, joined into a paragraph that can break where it fits best. Titles and points stay. */
const joined = (blocks) => blocks.reduce((out, b) => {
  const last = out.at(-1);
  if (b.type === 'text' && last?.type === 'text') out[out.length - 1] = { ...last, units: [...last.units, ...b.units] }; else out.push(b);
  return out;
}, []);

/** The rows of one block of text at a size: what is on them, how high they are, where they start. */
function rowsOf(blocks, size) {
  const rows = [], bullets = blocks.filter((b) => b.type === 'bullet').length, icon = size * 0.86, indent = icon + size * 0.38;
  const bulletGap = [0, 60, 96, 78, 54, 36][Math.min(5, bullets)];
  blocks.forEach((b, k) => {
    const words = wordsOf(b), before = blocks[k - 1];
    if (!words.length) return;
    let gap = !before ? 0 : before.type === b.type ? (b.type === 'bullet' ? bulletGap : 0) : b.type === 'title' || before.type === 'title' ? 14 : 46;
    if (b.type === 'title') {
      const s = Math.round(clamp(COLUMN / wide(words, 1), 84, 190));
      return void rows.push({ type: 'title', words, size: s, h: s * 1.06, gap });
    }
    for (const line of wrap(words, size, b.type === 'bullet' ? COLUMN - indent : COLUMN)) {
      const label = line.some((w) => w.label), bold = line.some((w) => w.bold);
      rows.push({ type: b.type, words: line, size, indent: b.type === 'bullet' ? indent : 0, icon: b.type === 'bullet' && gap !== null && line[0] === words[0] ? b.icon : null, iconSize: icon, h: size * (label ? 1.42 : bold ? 1.2 : 1.13), gap: (gap ?? 0) + (label && (rows.length || gap) ? size * 0.12 : 0), block: b });
      gap = 0;
    }
  });
  return rows;
}

/** Picks the largest size at which a block of text keeps to its lines, broken as it was written or, when that takes too
 *  many, wherever it fits, and places every row. over: the lines it still has too many. */
export function compose(blocks) {
  if (!blocks.length) return { rows: [], h: 0, w: 0 };
  const list = blocks.some((b) => b.type === 'bullet');
  let rows, size, over = 0;
  search: for (const [s, most] of SIZES) {
    if (list && s > 88) continue;
    for (const given of [blocks, joined(blocks)]) {
      size = s; rows = rowsOf(given, s); over = Math.max(0, rows.length - (list ? POINTS : most));
      if (!over && rows.every((r) => r.type === 'title' || wide(r.words, r.size) + r.indent <= COLUMN + 1)) break search;
    }
  }
  over = Math.max(0, rows.length - (list ? POINTS : LINES));
  for (const r of rows) r.w = wide(r.words, r.size) + (r.indent ?? 0);
  // bullets share one left edge; three lines round a heavy one step to the right like stairs
  const listX = Math.max(115, (W - Math.max(0, ...rows.filter((r) => r.type === 'bullet').map((r) => r.w))) / 2);
  const heavy = rows.length === 3 && rows.every((r) => r.type === 'text') && rows[1].words.every((w) => w.bold) && rows[1].w > Math.max(rows[0].w, rows[2].w) && !rows.some((r) => r.words.some((w) => w.label));
  let y = 0;
  rows.forEach((r, i) => {
    y += r.gap; r.y = y; y += r.h;
    r.x = r.type === 'bullet' ? listX : heavy && i === 0 ? (W - rows[1].w) / 2 : heavy && i === 2 ? (W + rows[1].w) / 2 - r.w : (W - r.w) / 2;
  });
  return { rows, h: y, w: Math.max(...rows.map((r) => r.w)), size, over };
}

