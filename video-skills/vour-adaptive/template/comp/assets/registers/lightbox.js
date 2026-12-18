// `lightbox` stub: a flat stage with the headline until the full register lands (phase 1 task 6-8 overwrites this file).
import { renderHeadline } from '../headline.js';

export default {
  name: 'lightbox',
  formats: ['v'],
  init() {},
  mount() { return null; },
  render(beat, state, t, ctx) {
    ctx.stage.style.background = '#ffffff';
    renderHeadline(ctx.headline, beat, t, { y: ctx.vertical ? 0.33 : 0.42, ink: '#2a2a2a' });
  },
  unmount() {},
};
