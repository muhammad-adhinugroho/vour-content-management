// How things move in Life, measured frame by frame on the references (reference/style.md). Slower and quieter than a news ticker:
// a scene breathes in, stands, and is already on its way when it is cut. Pure functions of time in seconds.
import { FPS, onFrame } from '../../../../faceless-kit/words.js';
export { FPS, onFrame };

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const easeInOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; };
/** The share of a way still to go: fast first, then a long soft landing. */
export const settle = (t, frames = 24) => (1 - clamp((t * FPS) / frames)) ** 2.6;

/** A curve given as one value per frame; between two frames it is read in a straight line. */
function curve(values, frame) {
  if (frame <= 0) return values[0];
  if (frame >= values.length - 1) return values.at(-1);
  const i = Math.floor(frame);
  return values[i] + (values[i + 1] - values[i]) * (frame - i);
}

/** A word on its way up to its line: pixels still to go. */
const RISE = [39, 34.2, 30.1, 26.7, 23.7, 20.9, 18.3, 16.1, 14, 12.1, 10.3, 8.7, 7.3, 6, 4.9, 3.9, 3, 2.1, 1.3, 0.6, 0];
export const rise = (t) => curve(RISE, t * FPS);
/** Ink of a word or letter: 18% on the first frame it shows. */
export const inkOf = (t) => 0.18 + 0.82 * (1 - rise(t) / 39);
/** The letters of a heavy word stand in their own places from the start, small, and close up while they grow: their size. */
const GATHER = [0.76, 0.8, 0.835, 0.865, 0.89, 0.912, 0.931, 0.947, 0.961, 0.973, 0.982, 0.989, 0.994, 0.998, 1];
export const gather = (t) => curve(GATHER, t * FPS);
/** They come in no order, within this many frames. */
export const SCATTER = 6;

/** A scene leaving: pixels moved in the 16 frames before its cut, still speeding up when it is cut. */
const LEAVE = [0, 3, 6.4, 10.2, 14.4, 19, 24.4, 30.2, 36.7, 44, 52, 61.4, 72.2, 84.7, 99.6, 118.7, 144.9];
/** The scene after it: pixels still to go, from the first frame after the cut. */
const ARRIVE = [146.3, 124.1, 107.2, 93.2, 81.5, 71.3, 62.4, 54.6, 47.3, 41, 35.3, 30.5, 26, 21.9, 18.3, 15.2, 12.6, 10.2, 8.1, 6.1, 4.5, 3.2, 2.2, 1.2, 0.4, 0];
/** before: seconds until the cut. The last frame a scene is on screen is one frame before it. */
export const leavePx = (before) => curve(LEAVE, LEAVE.length - before * FPS);
export const arrivePx = (after) => curve(ARRIVE, after * FPS);
/** The same two curves as shares, for cuts that scale instead of slide. */
export const leaveShare = (before) => leavePx(before) / 144.9;
export const arriveShare = (after) => arrivePx(after) / 146.3;

/** A cut through blur: 0 sharp, 1 at the cut. 5 frames out, 8 frames in. */
export const blurOut = (before) => clamp((6 - before * FPS) / 5);
export const blurIn = (after) => clamp(1 - (after * FPS) / 8) ** 1.4;

/** The old text is gone before the new one arrives. */
export const FADE = 5 / FPS;
/** How much of a text is left at t when the next one begins at `next`: all of it until five frames before, nothing on the frame of the new word. */
export const textLeft = (t, next) => 1 - clamp((t - (next - FADE - 1 / FPS)) / FADE);

/** Everything drifts a little, slowly, and never stops. */
export const float = (t, seed = 0, px = 9) => px * Math.sin((t / 7.2 + seed * 0.37) * Math.PI * 2);
/** The camera moves in on what a scene shows as long as it stands: share of its size per second. */
export const PUSH = 0.014;
