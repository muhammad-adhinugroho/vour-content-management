// Persistent bottom caption and the CTA pill. Same font, size and position in every register.
// Everything is a pure function of t: the DOM for a chunk is built once, then each seek only sets styles.
import { activeAt, reveal } from './time.js';

function layer(el, cls) {
  let node = el.querySelector(':scope > .' + cls);
  if (!node) {
    node = document.createElement('div');
    node.className = cls;
    el.appendChild(node);
  }
  return node;
}

/** Shrink a single-line node's font until it fits maxW (measured once per build). */
function fit(node, maxW) {
  let size = parseFloat(getComputedStyle(node).fontSize);
  for (let i = 0; i < 24 && node.scrollWidth > maxW && size > 12; i++) {
    size *= 0.94;
    node.style.fontSize = size.toFixed(1) + 'px';
  }
}

/**
 * Render the caption chunk active at t into el (#caps).
 * caps: [{on, off, words: [[text, t, 'k'?]]}]; tokens: {capY, W}.
 */
export function renderCaption(el, caps, t, tokens) {
  const box = layer(el, 'cap');
  const chunk = activeAt(caps, t);
  // no chunk: empty the box too, so the DOM never depends on which chunk was seen before (seek purity)
  if (!chunk) { box.__chunk = null; box.innerHTML = ''; box.removeAttribute('style'); box.style.display = 'none'; return; }
  if (box.__chunk !== chunk) {
    box.__chunk = chunk;
    box.innerHTML = '';
    box.style.fontSize = '';
    const line = document.createElement('div');
    line.className = 'cap-line';
    for (const [text, , k] of chunk.words) {
      const w = document.createElement('span');
      w.className = k === 'k' ? 'cw k' : 'cw';
      w.textContent = text;
      line.appendChild(w);
    }
    box.appendChild(line);
    box.style.display = 'block';
    box.style.visibility = 'hidden';
    fit(box, tokens.W * 0.9);
  }
  box.style.display = 'block';
  box.style.top = (tokens.capY * 100).toFixed(2) + '%';
  let shown = 0;
  box.querySelectorAll('.cw').forEach((w, i) => {
    const p = reveal(t, chunk.words[i][1]);
    if (p > 0) shown++;
    w.style.opacity = p.toFixed(3);
    w.style.transform = `translateY(${((1 - p) * 0.18).toFixed(3)}em)`;
  });
  box.style.visibility = shown ? 'visible' : 'hidden';
}

/** Render the CTA pill on the caption line while it is on; it replaces the caption chunk. cta: {on, off, text}. */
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
  pill.style.top = (tokens.capY * 100).toFixed(2) + '%';
  pill.style.opacity = p.toFixed(3);
  const cap = el.querySelector(':scope > .cap');
  if (cap) cap.style.display = 'none';
}
