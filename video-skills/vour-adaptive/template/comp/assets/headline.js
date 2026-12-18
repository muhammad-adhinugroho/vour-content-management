// Two-tier headline: lead words small (--lead-size), keyword 3-4x (--key-size) in the accent.
// `signature` names the register whose keyword face to use ('graphite' Kaushan, 'canvas' Playfair Italic);
// omitted, the keyword uses the shared family.
import { reveal } from './time.js';

const ITALIC = new Set(['canvas']);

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

/**
 * Render beat.lead / beat.keyword into el (#headline) at time t.
 * opts: {signature, y (0..1 centre of the block, default 0.5), ink (lead colour, default #fff), shadow (bool)}.
 */
export function renderHeadline(el, beat, t, opts = {}) {
  const lead = beat?.lead || [];
  const keyword = beat?.keyword || [];
  if (!lead.length && !keyword.length) { el.innerHTML = ''; el.__beat = null; return; }
  const { signature = null, y = 0.5, ink = '#ffffff', shadow = false } = opts;
  let block = el.firstElementChild;
  if (el.__beat !== beat || !block) {
    el.__beat = beat;
    el.innerHTML = '';
    block = document.createElement('div');
    block.className = 'hl' + (shadow ? ' hl-shadow' : '');
    if (lead.length) block.appendChild(line('hl-lead', lead));
    if (keyword.length) {
      const key = line('hl-key', keyword);
      key.style.fontFamily = signature ? `var(--sig-${signature})` : 'var(--font)';
      key.style.fontStyle = ITALIC.has(signature) ? 'italic' : 'normal';
      key.style.fontWeight = signature ? (ITALIC.has(signature) ? '700' : '400') : '800';
      block.appendChild(key);
    }
    el.appendChild(block);
    const maxW = block.clientWidth || (el.clientWidth || 1080) * 0.88;
    block.querySelectorAll('.hl-lead, .hl-key').forEach((n) => fit(n, maxW));
  }
  block.style.top = (y * 100).toFixed(2) + '%';
  block.querySelector('.hl-lead')?.style.setProperty('color', ink);
  const words = [...lead, ...keyword];
  block.querySelectorAll('.hw').forEach((w, i) => {
    const p = reveal(t, words[i][1], 0.16);
    w.style.opacity = p.toFixed(3);
    w.style.transform = `translateY(${((1 - p) * 0.12).toFixed(3)}em)`;
  });
}
