// Plan library: validation, 16:9 normalisation, PLAN.md and SFX cue generation.
// Pure functions over plain JSON-compatible data; no I/O.

import { REGISTERS, AVAILABLE, H_LAYOUTS, SWAP_H, PHASE } from './registers.mjs';
import { GRAPHITE_OBJECTS } from './graphite-objects.mjs';
import { LIGHTBOX_OBJECTS } from './lightbox-objects.mjs';
import { resolveObject, closestObjects } from './object-catalog.mjs';

/**
 * @typedef {[string, number]} Word        word text and its start time in seconds
 * @typedef {[string, number, 'k'?]} CapWord  'k' marks the accent keyword
 * @typedef {Object} Beat
 * @property {number} on
 * @property {number} off
 * @property {string} register
 * @property {Word[]} [lead]               small first-tier words
 * @property {Word[]} [keyword]            signature keyword words
 * @property {string} [obj]                3D object id (graphite / lightbox)
 * @property {string} [asset]              canvas: proof image path under assets/media/ (existence checked by `va build`)
 * @property {boolean} [face]              canvas: the speaker holds the first half of the beat, the proof the second
 * @property {'cutout'|'none'} [subject]   lightbox: cut the speaker out in front of the stage (default 'cutout' in talk mode)
 * @property {string[]} [list]            lightbox: up to 3 glass list cards
 * @property {string} [fg]                lightbox: speaker cut-out video, written by `va matte`
 * @property {string} [sfx]                SFX filename, or 'auto' to use the register default
 * @typedef {Object} Cap
 * @property {number} on
 * @property {number} off
 * @property {CapWord[]} words
 * @typedef {Object} Plan
 * @property {'v'|'h'} format
 * @property {'talk'|'screen'} mode
 * @property {'reel'|'long'} target
 * @property {string} accent               '#rrggbb'
 * @property {number} dur
 * @property {number} faceX
 * @property {string} [lang]               the speaker's language as detected by `va words` ('en', 'id', ...)
 * @property {{take: string, screen: string|null}} media
 * @property {Beat[]} beats
 * @property {Cap[]} caps
 * @property {{on: number, off: number, text: string}|null} [cta] only when the speaker says one, in their words
 */

const EPS = 1e-6;
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
const fmt = (n) => String(Math.round(n * 1000) / 1000);
const clock = (n) => n.toFixed(2);

/** Per-beat checks. Each takes (beat, index, plan, errors, warnings). Add new checks (objects, assets) here. */
const BEAT_CHECKS = [checkRegister, checkScreenMedia, checkHLayout, checkGraphiteObject, checkLightbox, checkCanvas];

function checkRegister(beat, i, plan, errors) {
  const r = beat.register;
  if (!REGISTERS.includes(r)) {
    errors.push(`beat ${i}: unknown register "${r}"`);
  } else if (!AVAILABLE.has(r)) {
    const alt = H_LAYOUTS.has(SWAP_H[r]) ? SWAP_H[r] : 'canvas';
    errors.push(`beat ${i}: register "${r}" arrives in phase ${PHASE[r]}; use "${alt}" or "graphite" for now`);
  }
}

function checkScreenMedia(beat, i, plan, errors) {
  if (beat.register === 'screen' && plan.mode === 'talk' && !plan.media?.screen) {
    errors.push(`beat ${i}: screen beat needs media.screen in talk mode`);
  }
}

function checkHLayout(beat, i, plan, errors) {
  if (plan.format === 'h' && AVAILABLE.has(beat.register) && !H_LAYOUTS.has(beat.register)) {
    errors.push(`beat ${i}: ${beat.register} has no 16:9 layout; run normalizeForFormat (swaps to ${SWAP_H[beat.register] ?? 'canvas'})`);
  }
}

/** An unknown object id: the closest ids of the register, each with what it looks like. */
function unknownObject(i, obj, register, ids) {
  const near = closestObjects(obj, ids).map((o) => `${o.id} (${o.short})`).join(', ');
  return `beat ${i}: unknown object "${obj}" for ${register}; closest: ${near} (all: ${ids.join(', ')}; \`va objects <word>\` ranks them by meaning)`;
}

/** obj is optional (no obj = text card); it may be a real id or a catalog alias, normalizeForFormat writes the real id. */
function checkObject(beat, i, register, ids, errors) {
  // no obj: a text card (big title, keyword) — the right choice when no object shows what is said
  if (beat.obj == null || beat.obj === '') return;
  if (typeof beat.obj !== 'string' || !ids.includes(resolveObject(beat.obj))) errors.push(unknownObject(i, String(beat.obj), register, ids));
}

function checkGraphiteObject(beat, i, plan, errors) {
  if (beat.register !== 'graphite') return;
  checkObject(beat, i, 'graphite', GRAPHITE_OBJECTS, errors);
}

function checkLightbox(beat, i, plan, errors) {
  if (beat.register !== 'lightbox') return;
  checkObject(beat, i, 'lightbox', LIGHTBOX_OBJECTS, errors);
  if (beat.list != null) {
    if (!Array.isArray(beat.list) || beat.list.some((s) => typeof s !== 'string')) errors.push(`beat ${i}: list must be an array of strings`);
    else if (beat.list.length > 3) errors.push(`beat ${i}: list has more than 3 items`);
  }
  if (beat.subject != null && beat.subject !== 'cutout' && beat.subject !== 'none') errors.push(`beat ${i}: subject must be "cutout" or "none"`);
  if (beat.fg != null && !isMediaPath(beat.fg)) errors.push(`beat ${i}: fg must be a path under assets/media/ (got ${JSON.stringify(beat.fg)})`);
}

/** The grey stand-in `va new` installs; a beat swapped to canvas without its own asset points here. */
export const PLACEHOLDER_ASSET = 'assets/media/proof.png';
const MEDIA_PATH = /^assets\/media\/[^/]/;

/** Whether p is a relative path inside comp/assets/media/ (no `..` segment). Existence is checked by `va build`. */
export function isMediaPath(p) {
  return typeof p === 'string' && MEDIA_PATH.test(p) && !p.split('/').includes('..') && !p.endsWith('/');
}

function checkCanvas(beat, i, plan, errors) {
  if (beat.register !== 'canvas') return;
  if (beat.asset == null || beat.asset === '') errors.push(`beat ${i}: canvas beat needs an asset (an image under assets/media/, e.g. ${PLACEHOLDER_ASSET})`);
  else if (!isMediaPath(beat.asset)) errors.push(`beat ${i}: canvas asset must be under assets/media/ (got ${JSON.stringify(beat.asset)})`);
  if (beat.face != null && typeof beat.face !== 'boolean') errors.push(`beat ${i}: face must be true or false`);
}

/** @param {Plan} plan @returns {{errors: string[], warnings: string[]}} */
export function validatePlan(plan) {
  const errors = [];
  const warnings = [];
  if (!plan || typeof plan !== 'object') return { errors: ['plan must be an object'], warnings };

  if (plan.format !== 'v' && plan.format !== 'h') errors.push('format must be "v" or "h"');
  if (plan.mode !== 'talk' && plan.mode !== 'screen') errors.push('mode must be "talk" or "screen"');
  if (plan.target !== 'reel' && plan.target !== 'long') errors.push('target must be "reel" or "long"');
  if (typeof plan.accent !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(plan.accent)) errors.push('accent must be #rrggbb');
  if (!isNum(plan.dur) || plan.dur <= 0) errors.push('dur must be a positive number');
  if (!isNum(plan.faceX)) errors.push('faceX must be a number');
  if (plan.lang != null && (typeof plan.lang !== 'string' || !/^[a-z]{2,3}([-_][A-Za-z]{2,4})?$/.test(plan.lang))) errors.push(`lang must be a language code like "en" or "id" (got ${JSON.stringify(plan.lang)})`);
  // media paths end up in index.html attributes: only what `va new` writes, relative paths under assets/media/
  if (!plan.media || !isMediaPath(plan.media.take)) errors.push(`media.take must be a path under assets/media/ (got ${JSON.stringify(plan.media?.take)})`);
  if (plan.media?.screen != null && !isMediaPath(plan.media.screen)) errors.push(`media.screen must be a path under assets/media/ (got ${JSON.stringify(plan.media.screen)})`);
  if (plan.mode === 'screen' && !plan.media?.screen) errors.push('mode "screen" needs media.screen');

  if (!Array.isArray(plan.beats) || plan.beats.length === 0) {
    errors.push('beats must be a non-empty array');
    return { errors, warnings };
  }
  if (!Array.isArray(plan.caps)) errors.push('caps must be an array');
  // The CTA is optional: only when the speaker asks for something ("comment below"), in their own words.
  if (plan.cta != null && (!isNum(plan.cta.on) || !isNum(plan.cta.off) || typeof plan.cta.text !== 'string')) {
    errors.push('cta must be {on, off, text}');
  }

  let shapeOk = true;
  plan.beats.forEach((b, i) => {
    if (!b || !isNum(b.on) || !isNum(b.off) || b.off <= b.on) {
      errors.push(`beat ${i}: on/off must be numbers with off > on`);
      shapeOk = false;
    }
  });

  if (shapeOk) {
    const beats = plan.beats;
    if (Math.abs(beats[0].on) > EPS) errors.push(`first beat must start at 0, starts at ${fmt(beats[0].on)}`);
    for (let i = 1; i < beats.length; i++) {
      const prev = beats[i - 1].off;
      const on = beats[i].on;
      if (beats[i].on < beats[i - 1].on - EPS) errors.push(`beat ${i}: beats are not sorted by on`);
      else if (on < prev - EPS) errors.push(`beats overlap at ${fmt(on)} (beat ${i - 1} ends ${fmt(prev)})`);
      else if (on > prev + EPS) errors.push(`gap at ${fmt(prev)} before beat ${i} (starts ${fmt(on)})`);
    }
    const end = beats[beats.length - 1].off;
    if (isNum(plan.dur) && Math.abs(end - plan.dur) > 0.01) {
      errors.push(`beats end at ${fmt(end)} but dur is ${fmt(plan.dur)}`);
    }
  }

  plan.beats.forEach((beat, i) => {
    if (!beat) return;
    for (const check of BEAT_CHECKS) check(beat, i, plan, errors, warnings);
  });

  return { errors, warnings };
}

/**
 * Returns a deep copy with object aliases resolved to real ids; for format 'h' replaces registers without a 16:9 layout per SWAP_H. A beat swapped to canvas
 * with no asset of its own gets PLACEHOLDER_ASSET, and its swap carries `placeholder: true`.
 */
export function normalizeForFormat(plan) {
  const copy = JSON.parse(JSON.stringify(plan));
  const swaps = [];
  // object aliases ('people') become the real ids ('circle') the runtime knows
  for (const b of copy.beats ?? []) if (b && typeof b.obj === 'string') b.obj = resolveObject(b.obj);
  if (copy.format === 'h') {
    copy.beats.forEach((b, index) => {
      if (!H_LAYOUTS.has(b.register) && SWAP_H[b.register]) {
        const swap = { index, from: b.register, to: SWAP_H[b.register] };
        b.register = swap.to;
        if (swap.to === 'canvas' && (b.asset == null || b.asset === '')) {
          b.asset = PLACEHOLDER_ASSET;
          swap.placeholder = true;
        }
        swaps.push(swap);
      }
    });
  }
  return { plan: copy, swaps };
}

const words = (ws) => (ws ?? []).map((w) => w[0]).join(' ');
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|');

/** @param {Plan} plan */
export function planToMarkdown(plan) {
  const rows = plan.beats.map((b) => {
    const headline = [words(b.lead), words(b.keyword)].filter(Boolean).join(' ');
    const objAsset = [b.obj, b.asset].filter(Boolean).join(' / ');
    return `| ${clock(b.on)}–${clock(b.off)} | ${b.register} | ${cell(headline)} | ${cell(objAsset)} | ${cell(b.sfx)} |`;
  });
  return [
    '| Time | Register | Headline | Object / asset | SFX |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
  ].join('\n') + '\n';
}

/**
 * SFX cue sheet in the faceless-reel/templates/cues.json shape.
 * One cue per register change and per beat with an explicit sfx filename.
 * @param {Plan} plan
 * @param {Record<string,string>} sfxDefaults register -> filename
 */
export function cuesFromPlan(plan, sfxDefaults = {}) {
  const cues = [];
  plan.beats.forEach((b, i) => {
    const changed = i > 0 && b.register !== plan.beats[i - 1].register;
    const explicit = b.sfx && b.sfx !== 'auto' ? b.sfx : null;
    if (!explicit && !changed) return;
    const file = explicit ?? sfxDefaults[b.register];
    if (!file) return;
    cues.push({ file, at: b.on, gain: 0.42, max_dur: 0.8 });
  });
  return {
    bgm_gain: 0.11,
    duck_gain: 0.45,
    vo_ranges: [[0.1, Math.round((plan.dur - 0.1) * 1000) / 1000]],
    cues,
  };
}
