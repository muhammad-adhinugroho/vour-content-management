// `screen`: the screen recording full frame (talk mode, media.screen) or the desk camera file (screen mode,
// where talk.mp4 is desk + monitor + hands); keyword headline in the top third (the recording needs the label) and the
// runtime's caption (showsCaption).
import { renderHeadline } from '../headline.js';

export default {
  name: 'screen',
  formats: ['v', 'h'],
  showsCaption: true,
  init() {},
  mount() { return null; },
  render(beat, state, t, ctx) {
    const camera = ctx.plan.mode === 'screen' || !ctx.screen;
    const v = camera ? ctx.talk : ctx.screen;
    v.style.opacity = '1';
    // a camera file fills the frame; a recorded screen keeps every pixel of the UI readable
    v.style.objectFit = camera ? 'cover' : 'contain';
    v.style.objectPosition = camera ? `${(ctx.plan.faceX ?? 0.5) * 100}% 50%` : '50% 50%';
    ctx.stage.style.background = '#111111';
    const keywordOnly = { ...beat, lead: [] };
    renderHeadline(ctx.headline, keywordOnly, t, { y: ctx.vertical ? 0.22 : 0.18, ink: '#ffffff', shadow: true });
  },
  unmount() {},
};
