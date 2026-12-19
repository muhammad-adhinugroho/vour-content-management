// `face`: the take full frame (object-fit: cover, centred on plan.faceX). No headline: the runtime's caption carries the
// words and the keyword on the chest, as Graphite's talking frames do (showsCaption).

export default {
  name: 'face',
  formats: ['v', 'h'],
  showsCaption: true,
  init() {},
  mount() { return null; },
  render(beat, state, t, ctx) {
    const v = ctx.talk;
    v.style.opacity = '1';
    v.style.objectFit = 'cover';
    v.style.objectPosition = `${(ctx.plan.faceX ?? 0.5) * 100}% 50%`;
    ctx.stage.style.background = '#000';
    // empty on every seek: a canvas face: true beat calls this after its proof half may have drawn a headline
    if (ctx.headline.firstChild) ctx.headline.innerHTML = '';
    ctx.headline.__beat = null;
  },
  unmount() {},
};
