// Pure helpers shared by the runtime, caption and headline. No DOM; importable from Node tests.

/** Index of the beat active at t: [on, off), clamped to the first / last beat outside the plan. */
export function activeIndex(beats, t) {
  if (!beats.length) return -1;
  if (t < beats[0].on) return 0;
  for (let i = 0; i < beats.length; i++) if (t >= beats[i].on && t < beats[i].off) return i;
  return beats.length - 1;
}

/** Item of a list of {on, off} active at t, or null. */
export const activeAt = (items, t) => (items || []).find((c) => t >= c.on && t < c.off) || null;

/** 0 before `at`, eased 0→1 over `len` seconds, 1 after. */
export function reveal(t, at, len = 0.12) {
  if (t < at) return 0;
  const p = Math.min(1, (t - at) / len);
  return 1 - (1 - p) ** 3;
}

const rgbOf = (hex) => { const n = parseInt(String(hex).replace('#', ''), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const luminance = (rgb) => {
  const lin = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
};
const hexOf = (rgb) => '#' + rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('');

/** WCAG contrast ratio of two #rrggbb colours. */
export function contrast(a, b) {
  const [x, y] = [luminance(rgbOf(a)), luminance(rgbOf(b))].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/**
 * The accent as set on a light ground: unchanged when it reads (contrast >= min, large text 3:1), else mixed toward
 * ink (#121212) in 1 % steps until it does (#ff5145 on Canvas paper #eeecf0: #f14d42 at 3:1, #e54a3f at 3.3:1).
 */
export function accentOn(accent, ground, min = 3) {
  const a = rgbOf(accent), ink = [0x12, 0x12, 0x12];
  for (let k = 0; k <= 100; k++) {
    const c = hexOf(a.map((v, i) => v + (ink[i] - v) * (k / 100)));
    if (contrast(c, ground) >= min) return k === 0 ? accent : c;
  }
  return '#121212';
}

/** Ink colour for text set on the accent: near-black on light accents, white on dark ones. */
export function inkFor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex));
  if (!m) return '#ffffff';
  const n = parseInt(m[1], 16);
  const lin = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return L > 0.45 ? '#111111' : '#ffffff';
}

/**
 * Error message when a beat's register module has no layout for the plan's format (module.formats), else null.
 * `va build` swaps such registers (lightbox → canvas in 16:9); a plan that skipped it must not render a broken stage.
 */
export function formatError(plan, registers) {
  const name = plan.format === 'h' ? '16:9' : '9:16';
  for (const [i, b] of (plan.beats || []).entries()) {
    const formats = registers[b.register]?.formats;
    if (formats && !formats.includes(plan.format)) {
      return `vour-adaptive: beat ${i}: register "${b.register}" has no ${name} layout; run va build so the plan is normalised for format "${plan.format}"`;
    }
  }
  return null;
}

/**
 * Whether a register module shows the caption track at t of beat: module.showsCaption is true (face, screen), a function
 * of (beat, t) (canvas: the face half of a face: true beat), or absent (stage registers, whose headline carries the words).
 */
export function showsCaption(module, beat, t) {
  const s = module?.showsCaption;
  return typeof s === 'function' ? !!s(beat, t) : !!s;
}
