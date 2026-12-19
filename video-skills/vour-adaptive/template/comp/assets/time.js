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
