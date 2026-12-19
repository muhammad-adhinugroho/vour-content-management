// `graphite`: a face-free graph-paper card (ported from library/graphite: gridSVG, swooshSVG, renderCard) with one
// greyscale 3D object from beat.obj over the grid. Title = beat.lead (large, dark grey) above the grid, on from the
// card's first frame; subtitle = beat.keyword below it, on its spoken word, in the signature face (--sig-graphite) and --accent-key-light. 9:16 uses the measured
// layout of the Graphite awareness reel (grid centred, 0.79 W; a long title on two lines); 16:9 puts the grid at 60 % of the height with the title above and the subtitle below.
// Everything drawn is a pure function of t: the DOM is rebuilt on mount and every style is set on every render.
import { renderHeadline } from '../headline.js';

const clamp = (x) => Math.max(0, Math.min(1, x));
const eOut = (x) => 1 - Math.pow(1 - clamp(x), 3);

/** Layout in px for the frame: G grid side, (cx, cy) grid centre, S the square 3D layer over the grid. */
export function graphiteLayout(W, H, vertical) {
  const L = vertical
    // the Graphite awareness reel (~/Graphite/Podcast-01, Graphite-Awareness_9x16.mp4: G 0.79 W, cy 0.50 H, title lines
    // 0.192 / 0.237 H at 0.05 H), measured on its frames at 2.5, 7.5 and 10 s: the grid centred and large, the title big
    // and dark above it (a long title breaks into two lines, leadWrap), the keyword under the grid clear of the CTA pill
    ? { G: 0.79 * W, cx: 0.5 * W, cy: 0.5 * H, leadY: 0.237, leadWrap: 0.045 * H, keyY: 0.765, leadSize: 0.05 * H, keySize: 0.07 * H, maxW: 0.84 * W }
    // 16:9: grid 60 % of the height; title above it, subtitle below, both clear of the CTA pill at 0.86 H
    : { G: 0.6 * H, cx: 0.5 * W, cy: 0.42 * H, leadY: 0.06, keyY: 0.775, leadSize: 0.06 * H, keySize: 0.085 * H, maxW: 0.8 * W };
  return { ...L, S: Math.round(L.G * 1.32) };
}

function gridSVG(W, H, L) {
  const G = L.G, x0 = L.cx - G / 2, y0 = L.cy - G / 2, n = 20, M = 4, ext = G * 0.022;
  let s = `<svg class="g-grid" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  for (let i = 0; i <= n; i++) {
    const p = (i / n) * G;
    if (i % (n / M) === 0) continue;
    s += `<line x1="${x0 + p}" y1="${y0}" x2="${x0 + p}" y2="${y0 + G}" stroke="#7d7d7d" stroke-width="1" opacity="0.42"/>`;
    s += `<line x1="${x0}" y1="${y0 + p}" x2="${x0 + G}" y2="${y0 + p}" stroke="#7d7d7d" stroke-width="1" opacity="0.42"/>`;
  }
  for (let i = 0; i <= M; i++) {
    const p = (i / M) * G;
    s += `<line x1="${x0 + p}" y1="${y0 - ext}" x2="${x0 + p}" y2="${y0 + G + ext}" stroke="#3f3f3f" stroke-width="1.6" opacity="0.75"/>`;
    s += `<line x1="${x0 - ext}" y1="${y0 + p}" x2="${x0 + G + ext}" y2="${y0 + p}" stroke="#3f3f3f" stroke-width="1.6" opacity="0.75"/>`;
  }
  for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) {
    const cx = x0 + (i + 0.5) * G / M, cy = y0 + (j + 0.5) * G / M;
    s += `<circle cx="${cx}" cy="${cy}" r="${Math.max(1.6, G * 0.0026)}" fill="#444" opacity="0.8"/>`;
  }
  return s + '</svg>';
}

// the big grey swoosh behind the grid: from the bottom edge, curving up past the grid's top corner (3 variants)
function swooshSVG(W, H, L, vertical, v) {
  const G = L.G, gx = (W - G) / 2, gy = L.cy - G / 2;
  const P = [
    [[gx - 0.05 * G, H + 40], [gx - 0.02 * G, gy + 0.55 * G], [gx + 0.5 * G, gy + 0.05 * G], [gx + 0.92 * G, gy + 0.1 * G]],
    [[W - gx + 0.05 * G, H + 40], [W - gx + 0.02 * G, gy + 0.6 * G], [W - gx - 0.5 * G, gy + 0.05 * G], [gx + 0.1 * G, gy + 0.12 * G]],
    [[gx + 0.15 * G, H + 40], [gx + 0.05 * G, gy + 0.75 * G], [gx + 0.75 * G, gy + 0.2 * G], [W + 40, gy - 0.05 * G]],
  ][v % 3];
  const d = `M${P[0][0]},${P[0][1]} C${P[1][0]},${P[1][1]} ${P[2][0]},${P[2][1]} ${P[3][0]},${P[3][1]}`;
  return `<svg class="g-sw" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><path d="${d}" pathLength="1" fill="none"
    stroke="#a9a9a9" stroke-opacity="0.55" stroke-width="${(vertical ? 0.13 * W : 0.09 * H).toFixed(1)}" stroke-linecap="round"
    stroke-dasharray="1 1" stroke-dashoffset="1"/></svg>`;
}

export default {
  name: 'graphite',
  formats: ['v', 'h'],
  uses3D: true,

  async init(ctx) {
    if (!ctx.three?.THREE || ctx.three.graphite) return;
    const { createGraphite3D } = await import('../graphite3d.js');
    const g3d = createGraphite3D(ctx.three, { font: ctx.tokens.font });
    for (const beat of ctx.plan.beats) if (beat.register === 'graphite' && beat.obj) g3d.objectFor(beat);
    ctx.three.graphite = g3d;
    ctx.three.renderer.compile(ctx.three.scene, ctx.three.camera);
  },

  mount(beat, ctx) {
    const { W, H, vertical } = ctx;
    const L = graphiteLayout(W, H, vertical);
    const card = document.createElement('div');
    card.className = 'g-card';
    card.innerHTML = `<div class="g-cin"><div class="g-bg"></div><div class="g-streak"></div>`
      // no obj: a text card — the swoosh stays, the empty grid goes, the words take the middle of the frame
      + swooshSVG(W, H, L, vertical, ctx.plan.beats.indexOf(beat)) + (beat.obj ? gridSVG(W, H, L) : '') + '</div>';
    ctx.stage.appendChild(card);
    return {
      L,
      cin: card.querySelector('.g-cin'),
      streak: card.querySelector('.g-streak'),
      path: card.querySelector('.g-sw path'),
      obj: ctx.three?.graphite?.objectFor(beat) ?? null,
    };
  },

  render(beat, state, t, ctx) {
    const { W } = ctx;
    const { L } = state;
    const age = t - beat.on, len = beat.off - beat.on;
    const push = 1 + 0.03 * clamp(age / len);
    ctx.stage.style.background = '#dcdcdc';
    state.cin.style.transform = `scale(${push.toFixed(5)})`;
    state.streak.style.transform = `translate(${(age * W * 0.018).toFixed(2)}px, ${(age * -W * 0.006).toFixed(2)}px)`;
    state.path.setAttribute('stroke-dashoffset', (1 - eOut((age - 0.08) / 0.6)).toFixed(4));
    const text = !beat.obj;
    renderHeadline(ctx.headline, beat, t, {
      signature: 'graphite', ink: '#4a4a4a', keyInk: 'var(--accent-key-light)', leadFromStart: true, cx: L.cx, maxW: L.maxW,
      leadY: text ? 0.36 : L.leadY, keyY: text ? 0.52 : L.keyY,
      leadSize: L.leadSize * (text ? 1.25 : 1), keySize: L.keySize * (text ? 1.6 : 1), leadWrap: L.leadWrap,
    });

    const three = ctx.three;
    if (!state.obj || !three?.renderer) return;
    const { renderer, camera, scene } = three;
    const g = ctx.glwrap.style;
    g.display = 'block';
    g.left = (L.cx - L.S / 2).toFixed(1) + 'px';
    g.top = (L.cy - L.S / 2).toFixed(1) + 'px';
    g.width = g.height = L.S + 'px';
    g.right = g.bottom = 'auto';
    g.transform = `scale(${push.toFixed(5)})`;
    g.filter = `grayscale(1) drop-shadow(${(L.S * 0.016).toFixed(1)}px ${(L.S * 0.028).toFixed(1)}px ${(L.S * 0.022).toFixed(1)}px rgba(0,0,0,0.34))`;
    // the shared renderer, camera and scene take Graphite's settings on every frame (another register may have changed them)
    const size = renderer.getSize(new three.THREE.Vector2());
    if (size.x !== L.S || size.y !== L.S) renderer.setSize(L.S, L.S, false);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = three.THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = three.THREE.SRGBColorSpace;
    camera.fov = 28; camera.aspect = 1; camera.near = 0.1; camera.far = 100;
    camera.position.set(0, 0, 12); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
    scene.environment = three.graphite.environment;
    if (three.lightbox) three.lightbox.root.visible = false;
    three.graphite.root.visible = true;
    for (const o of three.graphite.objects) o.visible = o === state.obj;
    state.obj.userData.anim(age, len);
    renderer.render(scene, camera);
  },

  unmount(beat, state, ctx) {
    const three = ctx.three;
    if (!three?.graphite) return;
    three.graphite.root.visible = false;
    for (const o of three.graphite.objects) o.visible = false;
    three.scene.environment = null;
    three.renderer.toneMapping = three.THREE.NoToneMapping;
    three.renderer.setSize(ctx.W, ctx.H, false);
  },
};
