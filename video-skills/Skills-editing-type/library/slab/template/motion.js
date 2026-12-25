// How things move in this style, measured frame by frame on the references (reference/style.md).
// Pure functions of time in seconds, so every frame can be drawn on its own.
export const FPS = 30;

/** Rounds a time to the frame grid, so a cut and the curves around it land on whole frames. */
export const onFrame = (t) => Math.round(t * FPS) / FPS;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/** A curve given as one value per frame; between two frames it is read in a straight line. */
function curve(values, frame) {
  if (frame <= 0) return values[0];
  if (frame >= values.length - 1) return values.at(-1);
  const i = Math.floor(frame);
  return values[i] + (values[i + 1] - values[i]) * (frame - i);
}

/** The one curve of the style: the share of the way still to go, 1 to 0 in 26 frames. */
const SETTLE = [1, 0.86, 0.74, 0.645, 0.565, 0.5, 0.445, 0.395, 0.35, 0.307, 0.27, 0.235, 0.205, 0.178, 0.152, 0.128, 0.108, 0.09, 0.074, 0.06, 0.047, 0.036, 0.026, 0.017, 0.01, 0.004, 0];
export const settle = (t, frames = 26) => curve(SETTLE, (t * FPS * 26) / frames);

/** A scene leaving: pixels moved in the 16 frames before its cut, still speeding up when it is cut. */
const LEAVE = [0, 0.2, 0.4, 0.8, 1.8, 3.6, 6.1, 9.6, 14.1, 19.7, 26.8, 35.5, 46.2, 59.6, 76.5, 98.7, 130.3];
/** The scene after it: pixels still to go, from the first frame after the cut. */
const ARRIVE = [312, 239, 204, 178, 157, 139, 124, 110, 98, 87, 76.5, 67.4, 58.8, 51.4, 44.8, 38.7, 33, 27.9, 23.2, 19, 15.1, 11.6, 8.6, 6, 3.7, 1.7, 0];
/** before: seconds until the cut. The last frame a scene is on screen is one frame before it. */
export const leavePx = (before) => curve(LEAVE, LEAVE.length - before * FPS);
export const arrivePx = (after) => curve(ARRIVE, after * FPS);
/** The same two curves as shares, for cuts that scale instead of slide. */
export const leaveShare = (before) => leavePx(before) / 130.3;
export const arriveShare = (after) => arrivePx(after) / 312;

/** A badge landing: its size from 0, past full, and back to rest at frame 20. */
const POP = [0, 0.2, 0.44, 0.66, 0.85, 0.99, 1.09, 1.155, 1.18, 1.165, 1.12, 1.06, 1.005, 0.97, 0.96, 0.965, 0.976, 0.987, 0.995, 0.999, 1];
export const pop = (t) => curve(POP, t * FPS);

/** Ink of a word on its way in: 30% on the first frame it shows. */
export const inkOf = (left) => 1 - 0.7 * left;

/** A cut through grey blur: 0 sharp, 1 at the cut. 4 frames out, 5 frames in. */
export const dimOut = (before) => clamp((4 - (before * FPS - 1)) / 4);
export const dimIn = (after) => clamp(1 - (after * FPS) / 5);

/** The old text fades while the new one arrives. */
export const FADE = 8 / FPS;

/** The slow rise and fall of everything solid: 13 px each way. */
export const float = (t, seed = 0, px = 13) => px * Math.sin((t / 6.4 + seed * 0.37) * Math.PI * 2);
/** Corner ornaments turn all the time. */
export const SPIN = 37;

export const easeInOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; };
export const lerp = (a, b, k) => a + (b - a) * k;
