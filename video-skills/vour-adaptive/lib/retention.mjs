// Retention rules. checkPlan reads the plan; checkRender reads measureVideo output.
// Hard failures go to errors; flips, cut rate, same-register runs and face share are warnings.

import { DARK } from './registers.mjs';
import { normWord, objectMeaningCheck } from './object-catalog.mjs';

const EPS = 1e-6;
const MAX_WORDS = 6;
const MAX_FIRST_CUT = 1.5;
const MAX_CTA = 1.5;
const clock = (n) => n.toFixed(2);

const wordCount = (beat) => (beat.lead?.length ?? 0) + (beat.keyword?.length ?? 0);


const MIN_CAPTION_COVER = 0.6;

/**
 * Seconds of the beat the speaker is on screen: a face beat, a lightbox beat `va matte` cuts the speaker out for (its
 * subject, default 'cutout' in talk mode and 'none' in screen mode), and the first half of a canvas `face: true` beat.
 */
function faceSeconds(b, mode) {
  const len = b.off - b.on;
  if (b.register === 'face') return len;
  if (b.register === 'lightbox' && (b.subject ?? (mode === 'talk' ? 'cutout' : 'none')) === 'cutout') return len;
  if (b.register === 'canvas' && b.face === true) return len / 2;
  return 0;
}

/**
 * On-screen words (beat lead and keyword, caption words) that are not in the transcript, compared lower case without
 * punctuation. On-screen text is the speaker's own words in their language: a word missing here was translated or
 * made up. A word ASR split or joined ("self-realization" / "self realization") matches its parts or its join.
 * @param {import('./plan.mjs').Plan} plan
 * @param {{w: string}[]} words work/tx/words.json
 */
export function transcriptWarnings(plan, words) {
  const said = new Set();
  const list = words.map((x) => normWord(x.w ?? x.text ?? x[0] ?? '')).filter(Boolean);
  list.forEach((w, i) => { said.add(w); if (list[i + 1]) said.add(w + list[i + 1]); });
  const known = (raw) => {
    const parts = String(raw).split(/[\s\-\u2010-\u2015/]+/).map(normWord).filter(Boolean);
    return !parts.length || said.has(parts.join('')) || parts.every((p) => said.has(p));
  };
  const out = [];
  const check = (w, where) => {
    const text = Array.isArray(w) ? w[0] : w;
    if (!known(text)) out.push(`on-screen word "${text}" at ${where} is not in the transcript — on-screen text must be the speaker's own words in their language`);
  };
  (plan.beats ?? []).forEach((b, i) => [...(b.lead ?? []), ...(b.keyword ?? [])].forEach((w) => check(w, `beat ${i}`)));
  (plan.caps ?? []).forEach((c, i) => (c.words ?? []).forEach((w) => check(w, `caption ${i}`)));
  return out;
}

/**
 * @param {import('./plan.mjs').Plan} plan
 * @param {{words?: {w: string}[]|null}} [opts] words: work/tx/words.json; without it the transcript check is skipped
 * @returns {{errors: string[], warnings: string[], stats: {firstCut: number, cutsPer10s: number, flips: number, faceShare: number, longestRun: number}}}
 */
export function checkPlan(plan, { words = null } = {}) {
  const errors = [];
  const warnings = [];
  const beats = plan.beats ?? [];
  const dur = plan.dur;

  // First cut and frame 0.
  const firstCut = beats.length ? beats[0].off : 0;
  if (firstCut > MAX_FIRST_CUT + EPS) errors.push(`first cut ${clock(firstCut)} s > ${MAX_FIRST_CUT} s`);
  const b0 = beats[0];
  if (b0) {
    const hook = b0.on === 0 && (b0.keyword?.length ?? 0) > 0;
    // the real screen is screen mode's face: the spec opens screen mode on it
    const hero = b0.register === 'face' || b0.register === 'screen' || Boolean(b0.obj) || Boolean(b0.asset);
    if (!(hook && hero)) errors.push('frame 0 needs a hero or the face plus a hook keyword');
  }
  // Screen mode opens and closes on the real screen (warnings: the agent may have a reason). The closing beat is the
  // last one that starts before the CTA; a beat that only carries the CTA does not count.
  if (plan.mode === 'screen' && beats.length) {
    if (beats[0].register !== 'screen') warnings.push('screen mode should open on "screen"');
    const ctaOn = Number.isFinite(plan.cta?.on) ? plan.cta.on : Infinity;
    const last = beats.findLast((b) => b.on < ctaOn - EPS) ?? beats.at(-1);
    if (last.register !== 'screen') warnings.push('screen mode should close on "screen"');
  }

  // Words per screen.
  beats.forEach((b, i) => {
    const n = wordCount(b);
    if (n > MAX_WORDS) errors.push(`${n} words on screen at beat ${i} (max ${MAX_WORDS})`);
  });
  (plan.caps ?? []).forEach((c, i) => {
    const n = c.words?.length ?? 0;
    if (n > MAX_WORDS) errors.push(`${n} words on screen at caption ${i} (max ${MAX_WORDS})`);
  });

  // SFX on every register change (first beat exempt).
  for (let i = 1; i < beats.length; i++) {
    if (beats[i].register !== beats[i - 1].register && !beats[i].sfx) {
      errors.push(`no SFX on register change at ${clock(beats[i].on)} s`);
    }
  }

  // CTA: optional. It exists only when the speaker asks for something, in their own words, and its pill is short.
  const cta = plan.cta;
  if (cta) {
    const text = String(cta.text ?? '').trim();
    if (!text) errors.push('CTA text is empty: remove plan.cta when the speaker does not ask for anything');
    if (text && words?.length && transcriptWarnings({ caps: [{ words: text.split(/\s+/).map((w) => [w]) }] }, words).length) {
      errors.push(`CTA "${text}" is not what the speaker said — a CTA is only shown when the speaker asks for it, in their own words; otherwise remove plan.cta`);
    }
    const len = cta.off - cta.on;
    if (len > MAX_CTA + EPS) errors.push(`CTA ${clock(len)} s > ${MAX_CTA} s`);
  }

  // Reel length.
  if (plan.target === 'reel' && plan.format === 'v' && (dur < 18 - EPS || dur > 21 + EPS)) {
    errors.push(`reel length ${dur.toFixed(1)} s outside 18–21 s`);
  }

  // Warnings and stats.
  let flips = 0;
  for (let i = 1; i < beats.length; i++) {
    if (DARK.has(beats[i].register) !== DARK.has(beats[i - 1].register)) flips++;
  }
  if (flips < 3) warnings.push(`light/dark flips ${flips} < 3`);

  const cutsPer10s = dur > 0 ? (Math.max(beats.length - 1, 0) / dur) * 10 : 0;
  if (cutsPer10s < 2.5 - EPS) warnings.push(`cuts per 10 s ${cutsPer10s.toFixed(1)} < 2.5`);

  let longestRun = 0;
  for (let i = 0; i < beats.length;) {
    let j = i;
    while (j + 1 < beats.length && beats[j + 1].register === beats[i].register) j++;
    const s = beats[j].off - beats[i].on;
    longestRun = Math.max(longestRun, s);
    if (s > 8 + EPS) warnings.push(`register "${beats[i].register}" runs ${Math.round(s * 100) / 100} s > 8 s`);
    i = j + 1;
  }

  const faceShare = dur > 0 ? beats.reduce((a, b) => a + faceSeconds(b, plan.mode), 0) / dur : 0;
  if (plan.mode === 'talk' && (faceShare < 0.3 - EPS || faceShare > 0.5 + EPS)) {
    warnings.push(`face share ${Math.round(faceShare * 100)}% outside 30–50%`);
  }

  // The caption track (shown on talking registers; stage headlines carry the words): a warning only, a plan may be
  // captioned after its beats are planned.
  const capSeconds = (plan.caps ?? []).reduce((a, c) => a + Math.max(0, Math.min(c.off, dur) - Math.max(c.on, 0)), 0);
  const captionCover = dur > 0 ? Math.min(1, capSeconds / dur) : 0;
  if (captionCover < MIN_CAPTION_COVER - EPS) {
    warnings.push(`captions cover ${Math.round(captionCover * 100)}% of the video, below ${MIN_CAPTION_COVER * 100}%`);
  }

  // The 3D object must show what the speaker means (lib/object-catalog.mjs): an error when it matches none of the
  // beat's words, a warning when another object fits them clearly better.
  beats.forEach((b, i) => {
    if (b.register !== 'graphite' && b.register !== 'lightbox') return;
    const { error, warning } = objectMeaningCheck(b, i, b.register, plan.caps ?? []);
    if (error) errors.push(error);
    if (warning) warnings.push(warning);
  });
  if (Array.isArray(words)) warnings.push(...transcriptWarnings(plan, words));

  return { errors, warnings, stats: { firstCut, cutsPer10s, flips, faceShare, longestRun, captionCover } };
}

/**
 * @param {{duration: number, fps: number, uniformRuns: {start: number, frames: number}[], cuts: number[]}} measure
 * @returns {{errors: string[], warnings: string[]}}
 */
export function checkRender(measure, plan) { // eslint-disable-line no-unused-vars
  const errors = [];
  const warnings = [];
  for (const run of measure.uniformRuns) {
    if (run.frames > 2) errors.push(`uniform run of ${run.frames} frames at ${clock(run.start)} s`);
  }
  const first = measure.cuts[0];
  if (first !== undefined && first > MAX_FIRST_CUT + EPS) {
    warnings.push(`first cut ${clock(first)} s > ${MAX_FIRST_CUT} s measured`);
  }
  return { errors, warnings };
}
