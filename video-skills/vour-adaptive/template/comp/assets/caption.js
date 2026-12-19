// The talking-head caption (Graphite's look: white heavy sans on the chest, no box, the keyword in the red glowing
// script) and the CTA pill. The runtime calls renderCaption only with the caption track on registers whose module sets
// showsCaption (face, screen, the first half of a canvas face: true beat); stage registers carry the words in their headline.
// Everything is a pure function of t: the DOM for a chunk is built once, then each seek only sets styles.
import { activeAt, reveal } from './time.js';

/** Width a caption line may take before the chunk breaks onto two lines (share of the frame width). */
const LINE_W = 0.7;
/** Hard limit for any line (share of the frame width); only a single word wider than this shrinks the caption. */
const MAX_W = 0.84;

function layer(el, cls) {
  let node = el.querySelector(':scope > .' + cls);
  if (!node) {
    node = document.createElement('div');
    node.className = cls;
    el.appendChild(node);
  }
  return node;
}

/** Shrink a node's font until it is no wider than maxW (measured once per build). */
function fit(node, maxW) {
  let size = parseFloat(getComputedStyle(node).fontSize);
  for (let i = 0; i < 24 && node.scrollWidth > maxW && size > 12; i++) {
    size *= 0.94;
    node.style.fontSize = size.toFixed(1) + 'px';
  }
}

/**
 * Index where a run of word widths splits into two lines with the narrowest wider line (balanced), or 0 for one line
 * when the whole run fits `limit`. `gap` is the space between words. Pure; exported for tests.
 */
export function balancedBreak(widths, gap, limit) {
  const total = widths.reduce((a, w) => a + w, 0) + gap * Math.max(0, widths.length - 1);
  if (widths.length < 2 || total <= limit) return 0;
  let best = 0, bestW = Infinity, left = 0;
  for (let k = 1; k < widths.length; k++) {
    left += widths[k - 1] + (k > 1 ? gap : 0);
    const right = total - left - gap;
    const wide = Math.max(left, right);
    if (wide < bestW) { bestW = wide; best = k; }
  }
  return best;
}

function build(box, chunk, W) {
  box.innerHTML = '';
  box.style.fontSize = '';
  const spans = chunk.words.map(([text, , k]) => {
    const w = document.createElement('span');
    w.className = k === 'k' ? 'cw k' : 'cw';
    w.textContent = text;
    return w;
  });
  const first = document.createElement('div');
  first.className = 'cap-line';
  spans.forEach((s) => first.appendChild(s));
  box.appendChild(first);
  box.style.display = 'block';
  box.style.visibility = 'hidden';
  const widths = spans.map((s) => s.getBoundingClientRect().width);
  const gap = parseFloat(getComputedStyle(spans[0]).marginLeft) * 2 || 0;
  const at = balancedBreak(widths, gap, W * LINE_W);
  if (at > 0) {
    const second = document.createElement('div');
    second.className = 'cap-line';
    spans.slice(at).forEach((s) => second.appendChild(s));
    box.appendChild(second);
  }
  // one size for every chunk; only a line still wider than MAX_W (a single long word) shrinks this chunk
  fit(box, W * MAX_W);
}

/**
 * Render the caption chunk active at t into el (#caps). caps null or empty hides it (a stage register is on).
 * caps: [{on, off, words: [[text, t, 'k'?]]}]; tokens: {capY, W}.
 */
export function renderCaption(el, caps, t, tokens) {
  const box = layer(el, 'cap');
  const chunk = activeAt(caps, t);
  // no chunk: empty the box too, so the DOM never depends on which chunk was seen before (seek purity)
  if (!chunk) { box.__chunk = null; box.innerHTML = ''; box.removeAttribute('style'); box.style.display = 'none'; return; }
  if (box.__chunk !== chunk) {
    box.__chunk = chunk;
    build(box, chunk, tokens.W);
  }
  box.style.display = 'block';
  box.style.top = (tokens.capY * 100).toFixed(2) + '%';
  let shown = 0;
  box.querySelectorAll('.cw').forEach((w, i) => {
    const p = reveal(t, chunk.words[i][1], 0.16);
    if (p > 0) shown++;
    w.style.opacity = p.toFixed(3);
    w.style.transform = `translateY(${((1 - p) * 0.3).toFixed(3)}em) scale(${(0.8 + 0.2 * p).toFixed(4)})`;
  });
  box.style.visibility = shown ? 'visible' : 'hidden';
}

/** Render the CTA pill at ctaY while it is on; it replaces the caption chunk. cta: {on, off, text}. */
export function renderCta(el, cta, t, tokens) {
  const pill = layer(el, 'cta');
  const on = !!cta && t >= cta.on && t < cta.off;
  if (!on) { pill.style.display = 'none'; return; }
  if (pill.__text !== cta.text) {
    pill.__text = cta.text;
    pill.textContent = cta.text;
    pill.style.fontSize = '';
    pill.style.display = 'block';
    fit(pill, tokens.W * 0.9);
  }
  const p = reveal(t, cta.on, 0.18);
  pill.style.display = 'block';
  pill.style.top = ((tokens.ctaY ?? tokens.capY) * 100).toFixed(2) + '%';
  pill.style.opacity = p.toFixed(3);
  const cap = el.querySelector(':scope > .cap');
  if (cap) cap.style.display = 'none';
}
