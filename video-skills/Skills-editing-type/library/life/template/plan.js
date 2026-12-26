// From the scenes an edit is written in to a plan with times. Pure: the build runs it in Node to check the edit, and the page runs it
// again to draw it, so both always agree.
import { PlanError, holdFor, moments, plain, readSay, round, setWords, withWord } from '../../../../faceless-kit/words.js';
import { KINDS } from './life.js';

export { PlanError, plain, readSay, withWord };

/* ------------------------------------------------------------ cuts */

export const CUTS = ['up', 'left', 'right', 'down', 'in', 'out', 'blur', 'fade', 'hard'];
/** The cuts of L05 and L03 in about their proportions: they zoom and blur as often as they slide, and never do the same twice. */
const TURN = ['left', 'out', 'blur', 'up', 'in', 'fade', 'right', 'out', 'blur', 'left', 'in'];
function chooseCuts(scenes) {
  let k = 0;
  scenes.forEach((sc, i) => {
    if (sc.cut && !CUTS.includes(sc.cut)) throw new PlanError(`scene "${sc.id}": no cut "${sc.cut}". There are: ${CUTS.join(', ')}.`);
    if (i === 0) { sc.cut = 'open'; return; }
    if (sc.cut) return;
    // to and from bare text the page only clears: there is nothing to follow with the eye
    if (!sc.show !== !scenes[i - 1].show) { sc.cut = scenes[i - 1].cut === 'blur' ? 'fade' : 'blur'; return; }
    while (TURN[k % TURN.length] === scenes[i - 1].cut) k++;
    sc.cut = TURN[k++ % TURN.length];
  });
}

/* ------------------------------------------------------------ the plan */

/** scenes: the edit. data: {words: [{w, s, e}], dur, caps}. Returns {dur, scenes, caps, cues}, all times in seconds. */
export function makePlan(scenes, data) {
  const { dur, list, caps } = setWords(scenes, data, (given, id) => { if (given.show !== undefined && !KINDS[given.show?.kind]) throw new PlanError(`scene "${id}": show must be one of the pictures: ${Object.keys(KINDS).join(', ')}.`); });
  const wrong = [];
  for (const sc of list) {
    const { at, guess } = moments(sc), kind = KINDS[sc.show?.kind]; if (!kind) continue;
    if (data.cuts?.[sc.id]) sc.show = { ...sc.show, cut: data.cuts[sc.id] };      // what the build cut out of the page for this scene
    // what has no word of its own acts with the words that matter, or in the middle of the scene
    const heavy = sc.pages.flatMap((p) => [...p.above, ...p.below]).flatMap((b) => b.units.flatMap((u) => u.words)).find((w) => w.bold && !w.hidden)?.t;
    const point = sc.pages.flatMap((p) => [...p.above, ...p.below]).find((b) => b.type === 'bullet')?.units[0].words[0].t ?? null;
    const c = { at, guess: (text) => guess([text]), point, seen: sc.pages.flatMap((p) => [...p.above, ...p.below]).flatMap((b) => b.units.flatMap((u) => u.words)).filter((w) => !w.hidden).map((w) => w.t), start: sc.start, end: sc.end, at_: (w) => (w === undefined ? heavy ?? sc.start + (sc.end - sc.start) * 0.4 : at(w)) };
    try { sc.show = kind.time(sc.show, c); } catch (e) { wrong.push(e instanceof PlanError ? e.message : `scene "${sc.id}": ${withWord(e.message, sc.units.map((u) => u.spoken))}`); continue; }
    // round a number: what is said before it stands over it, what follows under it
    if (kind.splits) for (const p of sc.pages) if (!p.above.length) {
      const part = (early) => p.below.map((b) => ({ ...b, units: b.units.filter((u) => (u.s - 0.14 < sc.show.t - 1e-6) === early) })).filter((b) => b.units.some((u) => u.words.some((w) => !w.hidden)));
      [p.above, p.below] = [part(true), part(false)];
    }
    // where the camera moves in, the text over it is gone first; what is said from then on stands in the labels
    const clear = kind.clear?.(sc.show); if (clear === undefined) continue;
    const late = sc.pages.flatMap((p) => [...p.above, ...p.below]).flatMap((b) => b.units.flatMap((u) => u.words)).filter((w) => !w.hidden && w.t > clear - 0.4);
    if (late.length) wrong.push(`scene "${sc.id}": "${late.map((w) => w.text).join(' ')}" would stand under the moving camera. Put these words in ( ): the labels say them.`);
    for (const p of sc.pages) p.end = Math.min(p.end ?? Infinity, clear - 0.1);
  }
  if (wrong.length) throw new PlanError(wrong.join('\n'));
  // the last thing a scene names has to be seen before the cut
  const last = (v) => KINDS[v?.kind]?.last?.(v) ?? [], hold = data.hold ? null : holdFor(list, last);
  if (hold) return makePlan(scenes, { ...data, hold });
  chooseCuts(list);
  // the field of dots opens the video and lies behind bare text; the corners are framed about every third scene, never two in a row
  list.forEach((sc, i) => {
    sc.dots ??= i === 0 || !sc.show;
    // the corners: something of the topic, out of focus; where the edit has nothing, the black shapes. A chain fills the page itself, and near a page only what belongs to it stands
    const full = sc.show?.kind === 'chain', page = ['clip', 'photo', 'map', 'ribbon', 'close'].includes(sc.show?.kind);
    sc.near = sc.framed === undefined && !full; sc.framed ??= !full && !page; sc.light ??= i % 2 === (sc.show ? 0 : 1) || full || page;
  });
  return { dur, scenes: list, caps, cues: soundsOf(list) };
}

/* ------------------------------------------------------------ sounds: every cut, everything that comes, and what a thing sounds like */

const CUT_SOUND = { up: 'slide', left: 'slide', down: 'slide', right: 'slide', in: 'zoom', out: 'zoom', blur: 'blur', fade: 'blur' };
function soundsOf(scenes) {
  const cues = [], cue = (t, k, until) => cues.push({ t: round(t), k, ...(until ? { until: round(until) } : {}) });
  for (const sc of scenes) {
    if (CUT_SOUND[sc.cut]) cue(sc.start, CUT_SOUND[sc.cut]);
    for (const b of sc.pages.flatMap((p) => [...p.above, ...p.below])) {
      const words = b.units.flatMap((u) => u.words).filter((w) => !w.hidden), heavy = words.find((w) => w.bold);
      if (b.type === 'bullet') cue(words[0].t, 'point'); else if (heavy) cue(heavy.t, 'heavy');
      for (const g of new Set(words.map((w) => w.label).filter(Boolean))) cue(words.find((w) => w.label === g).t, 'box');
    }
    for (const [t, k, until] of KINDS[sc.show?.kind]?.sounds?.(sc.show) ?? []) if (t > sc.start - 1e-6) cue(t, k, until);
  }
  return cues.sort((a, b) => a.t - b.t);
}
