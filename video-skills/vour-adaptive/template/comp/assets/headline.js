// Two-tier headline: lead words small (--lead-size), keyword 3-4x (--key-size) in the accent. Stage registers (graphite,
// lightbox, canvas) pass leadFromStart so the lead is the title from the first frame.
// `signature` names the register whose keyword face to use ('graphite' Kaushan, 'canvas' Playfair Italic);
// omitted, the keyword uses the shared family.
import { reveal } from './time.js';

const ITALIC = new Set(['canvas']);
/** leadFromStart: the title fades in over LEAD_FADE s, its words staggered over at most LEAD_SPREAD s in all
 *  (0.05 s per word for two words), so the whole title is on 0.25 s after the card opens. */
const LEAD_FADE = 0.2;
const LEAD_SPREAD = 0.05;

function fit(node, maxW) {
  let size = parseFloat(getComputedStyle(node).fontSize);
  for (let i = 0; i < 30 && node.scrollWidth > maxW && size > 12; i++) {
    size *= 0.94;
    node.style.fontSize = size.toFixed(1) + 'px';
  }
}

function line(cls, words) {
  const div = document.createElement('div');
  div.className = cls;
  for (const [text] of words) {
    const w = document.createElement('span');
    w.className = 'hw';
    w.textContent = text;
    div.appendChild(w);
  }
  return div;
}

/** Move the lead's last words into a second line so the wider of the two is as narrow as possible; the new line takes
 *  the old line's top and the old line moves up by gap px. Word order in the DOM is kept (reveal times follow it). */
function wrapLead(lineEl, gap) {
  const spans = [...lineEl.children];
  const em = parseFloat(getComputedStyle(lineEl).fontSize) * 0.24;      // the two 0.12em margins of each word
  const widths = spans.map((s) => s.getBoundingClientRect().width + em);
  const total = widths.reduce((a, b) => a + b, 0);
  let k = 1, best = Infinity, acc = 0;
  for (let i = 1; i < spans.length; i++) {
    acc += widths[i - 1];
    const worst = Math.max(acc, total - acc);
    if (worst < best) { best = worst; k = i; }
  }
  const second = lineEl.cloneNode(false);
  for (const s of spans.slice(k)) second.appendChild(s);
  lineEl.after(second);
  second.style.top = lineEl.style.top;
  lineEl.style.top = `calc(${lineEl.style.top} - ${gap.toFixed(1)}px)`;
}

/**
 * Render beat.lead / beat.keyword into el (#headline) at time t.
 * opts: {signature, y (0..1 centre of the block, default 0.5), ink (lead colour, default #fff), shadow (bool)}.
 * Split layout (graphite: title above a stage element, keyword below it): leadY / keyY place each line's centre
 * independently (0..1 of the frame height) instead of y; leadSize / keySize (px) override --lead-size / --key-size;
 * cx / maxW (px) centre the block horizontally with that width (the lines are fitted to maxW).
 * keyInk overrides the keyword colour (default var(--accent)); light stages pass 'var(--accent-key-light)'.
 * leadWrap (px, split layout): a lead wider than maxW at its full size breaks into two balanced lines instead of shrinking;
 * the second line keeps leadY and the first sits leadWrap px above it (Graphite's two-line title).
 * leadFromStart (stage registers): the lead is the card's title, on from leadAt (default beat.on) with a small per-word
 * stagger, instead of word by word as spoken; the keyword still reveals on its spoken time.
 */
export function renderHeadline(el, beat, t, opts = {}) {
  const lead = beat?.lead || [];
  const keyword = beat?.keyword || [];
  if (!lead.length && !keyword.length) { el.innerHTML = ''; el.__beat = null; return; }
  const { signature = null, y = 0.5, ink = '#ffffff', shadow = false } = opts;
  const { leadY = null, keyY = null, leadSize = null, keySize = null, cx = null, maxW = null, keyInk = null } = opts;
  const { leadFromStart = false, leadAt = beat?.on ?? 0, leadWrap = null } = opts;
  const split = leadY != null || keyY != null;
  let block = el.firstElementChild;
  if (el.__beat !== beat || !block) {
    el.__beat = beat;
    el.innerHTML = '';
    block = document.createElement('div');
    block.className = 'hl' + (shadow ? ' hl-shadow' : '') + (split ? ' hl-split' : '');
    if (cx != null && maxW != null) Object.assign(block.style, { left: (cx - maxW / 2).toFixed(1) + 'px', right: 'auto', width: maxW + 'px' });
    if (leadSize != null) block.style.setProperty('--lead-size', leadSize.toFixed(1) + 'px');
    if (keySize != null) block.style.setProperty('--key-size', keySize.toFixed(1) + 'px');
    if (lead.length) {
      const l = line('hl-lead', lead);
      if (split) l.style.top = ((leadY ?? 0.5) * 100).toFixed(2) + '%';
      block.appendChild(l);
    }
    if (keyword.length) {
      const key = line('hl-key', keyword);
      key.style.fontFamily = signature ? `var(--sig-${signature})` : 'var(--font)';
      key.style.fontStyle = ITALIC.has(signature) ? 'italic' : 'normal';
      key.style.fontWeight = signature ? (ITALIC.has(signature) ? '700' : '400') : '800';
      if (keyInk) key.style.color = keyInk;
      if (split) key.style.top = ((keyY ?? 0.5) * 100).toFixed(2) + '%';
      block.appendChild(key);
    }
    el.appendChild(block);
    const fitW = block.clientWidth || (el.clientWidth || 1080) * 0.88;
    const first = block.querySelector('.hl-lead');
    if (split && leadWrap != null && first && lead.length > 1 && first.scrollWidth > fitW) wrapLead(first, leadWrap);
    block.querySelectorAll('.hl-lead, .hl-key').forEach((n) => fit(n, fitW));
  }
  if (!split) block.style.top = (y * 100).toFixed(2) + '%';
  block.querySelectorAll('.hl-lead').forEach((n) => n.style.setProperty('color', ink));
  const stagger = lead.length > 1 ? LEAD_SPREAD / (lead.length - 1) : 0;
  const times = [
    ...lead.map(([, at], i) => (leadFromStart ? leadAt + i * stagger : at)),
    ...keyword.map(([, at]) => at),
  ];
  const len = (i) => (leadFromStart && i < lead.length ? LEAD_FADE : 0.16);
  block.querySelectorAll('.hw').forEach((w, i) => {
    const p = reveal(t, times[i], len(i));
    w.style.opacity = p.toFixed(3);
    w.style.transform = `translateY(${((1 - p) * 0.12).toFixed(3)}em)`;
  });
}
