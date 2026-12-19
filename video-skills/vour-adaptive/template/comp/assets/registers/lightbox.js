// `lightbox`: a white soft-light stage (ported from library/lightbox `ground('spot')` with the diagonal `band` shadow)
// holding one 3D hero object from beat.obj (Lightbox `hero` motion and reveal), optional dark glass list cards from
// beat.list (<= 3 strings, Lightbox `glass` + rows) and, when `va matte` wrote beat.fg, the speaker cut-out composited
// in front of the object. Lead in dark ink, keyword in --accent-key-light (the light-stage keyword shade, >= 3:1) and
// the shared family. 9:16 only; the planner swaps lightbox to canvas in 16:9 and the runtime refuses it there.
// Everything drawn is a pure function of t: the DOM is built on mount and every animated style is set on every render.
import { renderHeadline } from '../headline.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, p) => a + (b - a) * p;
const prog = (t, a, d) => clamp((t - a) / d);
const eOut = (x) => 1 - Math.pow(1 - clamp(x), 3);

// Lightbox timings: circle wipe in 0.4 s, hero enters 0.1 s after the scene, glass cards 0.3 s reveal, edge light 95 deg/s
const WIPE = 0.4;
const HERO_AT = 0.1;
const LIST_AT = 0.45;
const LIST_STEP = 0.3;

/** Layout in px for the 9:16 frame: headline lines, object square S centred on (cx, cy), list cards from card.y down. */
export function lightboxLayout(W, H, { list = 0, fg = false } = {}) {
  // everything centred on the frame (as in the Lightbox reel); 9:16 platform-safe band ends at y 1248: the cards stack
  // upwards from just above it, the object makes room above them; with a cut-out (and no cards) the object sits higher
  // and smaller, behind the speaker's head
  const head = { leadY: 0.185, keyY: 0.252, leadSize: 0.034 * H, keySize: 0.088 * H, cx: 0.5 * W, maxW: 744 };
  const card = { x: Math.round(0.5 * W - 372), w: 744, h: 80, gap: 12 };
  card.y = 1240 - list * (card.h + card.gap) + card.gap;
  const obj = list ? { cx: 0.5 * W, cy: (0.3 * H + card.y) / 2 + 0.02 * H, S: 0.56 * W }
    : fg ? { cx: 0.5 * W, cy: 0.42 * H, S: 0.58 * W }
      : { cx: 0.5 * W, cy: 0.49 * H, S: 0.66 * W };
  return { ...head, obj: { ...obj, S: Math.round(obj.S) }, card };
}

// ------------------------------------------------------------------ ground textures (seeded, built once per page)
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const TEX = {};
function grainURL() {
  if (TEX.grain) return TEX.grain;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); const im = g.createImageData(256, 256); const R = rng(11);
  for (let i = 0; i < im.data.length; i += 4) { const v = 128 + (R() - 0.5) * 120; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0);
  return (TEX.grain = c.toDataURL());
}
// soft plaster mottling
function cloudURL(seed = 5) {
  if (TEX['cloud' + seed]) return TEX['cloud' + seed];
  const c = document.createElement('canvas'); c.width = 540; c.height = 960;
  const g = c.getContext('2d'); const R = rng(seed);
  for (let i = 0; i < 240; i++) {
    const x = R() * 540, y = R() * 960, r = 24 + R() * 110, a = 0.018 + R() * 0.03, w = R() < 0.5;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); const col = w ? '255,255,255' : '70,70,70';
    gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return (TEX['cloud' + seed] = c.toDataURL());
}

/** Lightbox ground 'spot', lifted toward white (soft light, not a grey spotlight), with the diagonal band shadow. */
function groundHTML(W, H) {
  const band = `<svg class="lb-layer" width="${W}" height="${H}" viewBox="0 0 1080 1920" preserveAspectRatio="none">
    <defs><filter id="lb-bl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="16"/></filter></defs>
    <path d="M330 -40 C420 420 380 760 640 1180 C800 1440 980 1640 1180 1800" fill="none" stroke="#000" stroke-opacity=".075" stroke-width="150" filter="url(#lb-bl)"/></svg>`;
  return `<div class="lb-layer lb-base"></div><div class="lb-layer lb-vig"></div>`
    + `<div class="lb-layer lb-cloud" style="background-image:url(${cloudURL()})"></div>`
    + band
    + `<div class="lb-layer lb-dots"></div>`
    + `<div class="lb-layer lb-grain" style="background-image:url(${grainURL()})"></div>`;
}

// ------------------------------------------------------------------ list cards (Lightbox glass + gnum / gtx rows)
function fitText(node, maxW) {
  let size = parseFloat(getComputedStyle(node).fontSize);
  for (let i = 0; i < 30 && node.scrollWidth > maxW && size > 14; i++) {
    size *= 0.94;
    node.style.fontSize = size.toFixed(1) + 'px';
  }
}
function buildList(beat, L, ctx) {
  const items = (beat.list || []).slice(0, 3);
  if (!items.length) return null;
  const wrap = document.createElement('div');
  wrap.className = 'lb-list';
  const cards = items.map((text, i) => {
    const c = document.createElement('div');
    c.className = 'lb-card';
    Object.assign(c.style, { left: L.card.x + 'px', top: (L.card.y + i * (L.card.h + L.card.gap)).toFixed(1) + 'px', width: L.card.w + 'px', height: L.card.h + 'px' });
    c.innerHTML = `<div class="lb-edge"></div><span class="lb-num">0${i + 1}</span><span class="lb-tx"></span>`;
    c.querySelector('.lb-tx').textContent = text;
    wrap.appendChild(c);
    return c;
  });
  ctx.headline.after(wrap);
  for (const c of cards) fitText(c.querySelector('.lb-tx'), L.card.w - 42 * 2 - 54 - 24);
  return { wrap, cards: cards.map((c) => ({ c, edge: c.querySelector('.lb-edge') })) };
}

// ------------------------------------------------------------------ speaker cut-out (beat.fg, written by `va matte`)
/** The beat's cut-out clip: `va build` declares it in index.html (so HyperFrames seeks it); created here if missing. */
function fgVideo(beat, i, ctx) {
  if (!beat.fg) return null;
  const id = `fg-${i}`;
  let v = ctx.root.querySelector('#' + id);
  if (!v) {
    v = document.createElement('video');
    v.id = id;
    v.className = 'clip fg';
    v.src = beat.fg;
    Object.assign(v.dataset, { start: String(beat.on), duration: String(beat.off - beat.on), trackIndex: String(10 + i) });
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    ctx.glwrap.after(v);
  }
  return v;
}

// circle centre of the wipe, as in Lightbox scene({at: [50, 52]})
const WIPE_X = 0.5, WIPE_Y = 0.52;
/**
 * The wipe at radius R px (null: done). The take shows outside the circle (masked out inside it, over the stage);
 * the 3D layer and the headline are clipped to the circle, as they live inside Lightbox's scene box.
 */
function wipe(ctx, R, L) {
  const v = ctx.talk;
  if (R == null) {
    v.style.maskImage = v.style.webkitMaskImage = '';
    ctx.headline.style.removeProperty('clip-path');
    if (!ctx.headline.getAttribute('style')) ctx.headline.removeAttribute('style');
    ctx.glwrap.style.clipPath = '';
    return;
  }
  const cx = WIPE_X * ctx.W, cy = WIPE_Y * ctx.H;
  v.style.opacity = '1';
  v.style.objectFit = 'cover';
  v.style.objectPosition = `${(ctx.plan.faceX ?? 0.5) * 100}% 50%`;
  v.style.maskImage = v.style.webkitMaskImage =
    `radial-gradient(circle ${R.toFixed(1)}px at ${cx}px ${cy}px, transparent ${R.toFixed(1)}px, #000 ${(R + 1).toFixed(1)}px)`;
  ctx.headline.style.clipPath = `circle(${R.toFixed(1)}px at ${cx}px ${cy}px)`;
  const { cx: ox, cy: oy, S } = L.obj;
  ctx.glwrap.style.clipPath = `circle(${R.toFixed(1)}px at ${(cx - ox + S / 2).toFixed(1)}px ${(cy - oy + S / 2).toFixed(1)}px)`;
}

export default {
  name: 'lightbox',
  formats: ['v'],
  uses3D: true,

  async init(ctx) {
    if (!ctx.three?.THREE || ctx.three.lightbox) return;
    const { createLightbox3D } = await import('../lightbox3d.js');
    const lb = createLightbox3D(ctx.three);
    for (const beat of ctx.plan.beats) if (beat.register === 'lightbox' && beat.obj) lb.objectFor(beat);
    ctx.three.lightbox = lb;
    ctx.three.renderer.compile(ctx.three.scene, ctx.three.camera);
  },

  mount(beat, ctx) {
    const { W, H } = ctx;
    const index = ctx.plan.beats.indexOf(beat);
    const L = lightboxLayout(W, H, { list: (beat.list || []).length, fg: !!beat.fg });
    // mount is idempotent: a stale list from an interrupted beat is dropped before building
    ctx.root.querySelectorAll('.lb-list').forEach((n) => n.remove());
    const box = document.createElement('div');
    box.className = 'lb-box';
    box.innerHTML = `<div class="lb-cam">${groundHTML(W, H)}</div>`;
    ctx.stage.appendChild(box);
    const kw = beat.keyword?.[0]?.[1];
    return {
      L, cam: box.firstElementChild,
      list: buildList(beat, L, ctx),
      fg: fgVideo(beat, index, ctx),
      obj: ctx.three?.lightbox?.objectFor(beat) ?? null,
      // the spoken focus word, where the hero's action peaks (Lightbox hero `beat`), relative to the hero's entry
      peak: kw != null && kw > beat.on + HERO_AT && kw < beat.off ? kw - beat.on - HERO_AT : undefined,
    };
  },

  render(beat, state, t, ctx) {
    const { L } = state;
    const age = t - beat.on, len = beat.off - beat.on;
    ctx.stage.style.background = '#ffffff';

    // scene in: Lightbox circle wipe (0.4 s) opening the stage over the take, then a slow settle of the stage (drift 0.028)
    const p = prog(age, 0, WIPE);
    const R = p < 1 ? 4 + 1180 * (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2.2) / 2) : null;
    wipe(ctx, R, L);
    state.cam.style.transform = `scale(${(1 + 0.028 * (1 - eOut(prog(age, 0, Math.max(1, len))))).toFixed(5)})`;

    // no obj and no list: a text card — the words take the middle of the white stage
    const text = !beat.obj && !(beat.list?.length);
    renderHeadline(ctx.headline, beat, t, {
      ink: '#161616', keyInk: 'var(--accent-key-light)', leadFromStart: true, cx: L.cx, maxW: L.maxW,
      leadY: text ? 0.38 : L.leadY, keyY: text ? 0.5 : L.keyY,
      leadSize: L.leadSize * (text ? 1.5 : 1), keySize: L.keySize * (text ? 1.4 : 1),
    });

    // glass list cards: house reveal (opacity + blur + slide up), the light running round the edge
    if (state.list) {
      state.list.cards.forEach(({ c, edge }, i) => {
        const at = beat.on + LIST_AT + i * LIST_STEP;
        const q = eOut(prog(t, at, 0.3));
        c.style.visibility = t >= at ? 'visible' : 'hidden';
        c.style.opacity = q.toFixed(3);
        c.style.filter = q < 0.99 ? `blur(${(18 * (1 - q)).toFixed(2)}px)` : 'none';
        c.style.transform = `translateY(${(54 * (1 - q)).toFixed(2)}px) scale(${lerp(0.97, 1, q).toFixed(4)})`;
        edge.style.setProperty('--a', (((t - at) * 95 + 200) % 360 + 360) % 360 + 'deg');
      });
    }

    // the speaker cut-out: media time inside the matte is t - beat.on (it covers work/aroll.mp4 from on to off)
    if (state.fg) {
      state.fg.style.opacity = '1';
      const want = clamp(age, 0, Math.max(0, len - 1 / 30));
      if (state.fg.readyState > 0 && Math.abs(state.fg.currentTime - want) > 0.5 / 30) state.fg.currentTime = want;
    }

    const three = ctx.three;
    if (!state.obj || !three?.renderer) return;
    const { renderer, camera, scene } = three;
    const { cx, cy, S } = L.obj;
    // Lightbox rev() on the hero wrap: y 60, blur 16, scale 0.9, 0.42 s
    const r = eOut(prog(age, HERO_AT, 0.42));
    const k = S / 1020;
    const g = ctx.glwrap.style;
    g.display = age >= HERO_AT - 0.001 ? 'block' : 'none';
    g.left = (cx - S / 2).toFixed(1) + 'px';
    g.top = (cy - S / 2).toFixed(1) + 'px';
    g.width = g.height = S + 'px';
    g.right = g.bottom = 'auto';
    g.opacity = r.toFixed(3);
    g.transform = `translateY(${(60 * (1 - r)).toFixed(2)}px) scale(${lerp(0.9, 1, r).toFixed(4)})`;
    const blur = 16 * (1 - r);
    g.filter = (blur > 0.15 ? `blur(${blur.toFixed(2)}px) ` : '')
      + `drop-shadow(${(-34 * k).toFixed(1)}px ${(46 * k).toFixed(1)}px ${(30 * k).toFixed(1)}px rgba(0,0,0,.34)) drop-shadow(0 ${(6 * k).toFixed(1)}px ${(8 * k).toFixed(1)}px rgba(0,0,0,.25))`;
    // the shared renderer, camera and scene take Lightbox's settings on every frame (another register may have changed them)
    const size = renderer.getSize(new three.THREE.Vector2());
    if (size.x !== S || size.y !== S) renderer.setSize(S, S, false);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = three.THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = three.THREE.SRGBColorSpace;
    camera.fov = 28; camera.aspect = 1; camera.near = 0.1; camera.far = 100;
    camera.position.set(0, 0, 12); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
    scene.environment = three.lightbox.environment;
    if (three.graphite) three.graphite.root.visible = false;
    three.lightbox.root.visible = true;
    for (const o of three.lightbox.objects) o.visible = o === state.obj;
    state.obj.userData.anim(Math.max(0, age - HERO_AT), len - HERO_AT, state.peak);
    renderer.render(scene, camera);
  },

  unmount(beat, state, ctx) {
    wipe(ctx, null);
    state?.list?.wrap.remove();
    if (state?.fg) state.fg.style.opacity = '0';
    const three = ctx.three;
    if (!three?.lightbox) return;
    three.lightbox.root.visible = false;
    for (const o of three.lightbox.objects) o.visible = false;
    three.scene.environment = null;
    three.renderer.toneMapping = three.THREE.NoToneMapping;
    three.renderer.setSize(ctx.W, ctx.H, false);
  },
};
