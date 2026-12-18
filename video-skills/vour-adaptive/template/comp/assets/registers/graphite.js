// `graphite` stub: a flat stage with the headline until the full register lands (phase 1 task 6-8 overwrites this file).
import { renderHeadline } from '../headline.js';

export default {
  name: 'graphite',
  formats: ['v', 'h'],
  init() {},
  mount() { return null; },
  render(beat, state, t, ctx) {
    ctx.stage.style.background = '#dcdcdc';
    renderHeadline(ctx.headline, beat, t, { signature: 'graphite', y: ctx.vertical ? 0.33 : 0.42, ink: '#3a3a3a' });
  },
  unmount() {},
};
