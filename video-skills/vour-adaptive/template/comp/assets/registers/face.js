// `face`: the take full frame (object-fit: cover, centred on plan.faceX); keyword headline optional, upper third.
import { renderHeadline } from '../headline.js';

export default {
  name: 'face',
  formats: ['v', 'h'],
  init() {},
  mount() { return null; },
  render(beat, state, t, ctx) {
    const v = ctx.talk;
    v.style.opacity = '1';
    v.style.objectFit = 'cover';
    v.style.objectPosition = `${(ctx.plan.faceX ?? 0.5) * 100}% 50%`;
    ctx.stage.style.background = '#000';
    renderHeadline(ctx.headline, beat, t, { y: ctx.vertical ? 0.25 : 0.22, ink: '#ffffff', shadow: true });
  },
  unmount() {},
};
