// Vour Adaptive runtime: one plan, one paused GSAP timeline, register modules seeked as a pure function of t.
// The page renders plan.resolved.js (derived by `va build` from plan.js), never plan.js directly.
import { PLAN } from './plan.resolved.js';
import { activeIndex, inkFor, formatError, accentOn, showsCaption } from './time.js';
import { renderCaption, renderCta } from './caption.js';
import face from './registers/face.js';
import screen from './registers/screen.js';
import graphite from './registers/graphite.js';
import lightbox from './registers/lightbox.js';
import canvas from './registers/canvas.js';

const SIZES = { v: [1080, 1920], h: [1920, 1080] };

async function makeThree(W, H) {
  try {
    const THREE = await import('three');
    const canvasEl = document.getElementById('gl');
    const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 100);
    camera.position.set(0, 0, 10);
    return { THREE, renderer, scene, camera, OBJ: {} };
  } catch (err) {
    console.warn('vour-adaptive: no WebGL, 3D registers fall back to flat stages', err);
    return { THREE: null, renderer: null, scene: null, camera: null, OBJ: {} };
  }
}

/** Build the runtime. renderAt(t) is a no-op until `ready` resolves (fonts measured, registers initialised). */
export function createRuntime({ root, plan, registers }) {
  const [W, H] = SIZES[plan.format] || SIZES.v;
  const vertical = plan.format !== 'h';
  root.classList.add(vertical ? 'v' : 'h');
  root.classList.add('mode-' + plan.mode);
  const accent = plan.accent || '#ff5145';
  root.style.setProperty('--accent', accent);
  root.style.setProperty('--accent-ink', inkFor(accent));
  // the keyword on every light stage (graphite, lightbox, canvas): the accent where it reads at 3:1 on the darkest light
  // ground (graphite #dcdcdc), else darkened toward ink just enough. Strokes, the caption keyword on the take, the CTA and dark
  // stages keep the pure accent.
  const accentKeyLight = accentOn(accent, '#dcdcdc', 3.0);
  root.style.setProperty('--accent-key-light', accentKeyLight);

  const $ = (id) => root.querySelector('#' + id);
  const ctx = {
    root, W, H, vertical, plan,
    stage: $('stage'), subject: $('subject'), headline: $('headline'), caps: $('caps'), glwrap: $('glwrap'),
    talk: $('talk'), screen: $('screen'),
    tokens: null, three: null,
  };
  const used = [...new Set(plan.beats.map((b) => b.register))];
  for (const name of used) if (!registers[name]) throw new Error(`vour-adaptive: no register module "${name}"`);
  const badFormat = formatError(plan, registers);
  if (badFormat) throw new Error(badFormat);

  let isReady = false;
  let current = -1;
  let state = null;

  function resetLayers() {
    ctx.stage.innerHTML = '';
    ctx.stage.removeAttribute('style');
    ctx.subject.innerHTML = '';
    ctx.headline.innerHTML = '';
    ctx.headline.__beat = null;
    // the 3D layer is positioned and sized by the register that uses it; start every beat from the stylesheet
    ctx.glwrap.removeAttribute('style');
    ctx.glwrap.style.display = 'none';
  }

  function renderAt(t) {
    if (!isReady) return;
    const i = activeIndex(plan.beats, t);
    if (i !== current) {
      if (current >= 0) {
        const prev = plan.beats[current];
        registers[prev.register].unmount?.(prev, state, ctx);
      }
      resetLayers();
      current = i;
      state = i >= 0 ? registers[plan.beats[i].register].mount?.(plan.beats[i], ctx) ?? null : null;
    }
    // Media visibility is decided on every seek: only the register that shows a video turns it on.
    ctx.talk.style.opacity = '0';
    if (ctx.screen) ctx.screen.style.opacity = '0';
    for (const v of root.querySelectorAll('video.fg')) v.style.opacity = '0';
    if (i >= 0) registers[plan.beats[i].register].render(plan.beats[i], state, t, ctx);
    // the caption only on talking registers (module.showsCaption: true, or a function of (beat, t)); stage registers
    // carry the words in their headline. The CTA shows on every register.
    renderCaption(ctx.caps, i >= 0 && showsCaption(registers[plan.beats[i].register], plan.beats[i], t) ? plan.caps : null, t, ctx.tokens);
    renderCta(ctx.caps, plan.cta, t, ctx.tokens);
  }

  const ready = (async () => {
    await Promise.all(['800 40px PJS', '400 40px Kaushan', 'italic 700 40px Playfair'].map((f) => document.fonts.load(f)));
    await document.fonts.ready;
    const css = getComputedStyle(root);
    const v = (name) => css.getPropertyValue(name).trim();
    ctx.tokens = {
      accent, accentInk: inkFor(accent), accentKeyLight, font: v('--font'), sigGraphite: v('--sig-graphite'), sigCanvas: v('--sig-canvas'),
      capY: Number(v(vertical ? '--cap-y-v' : '--cap-y-h')), ctaY: Number(v(vertical ? '--cta-y-v' : '--cta-y-h')), W, H,
    };
    // WebGL only when a register in this plan draws 3D (graphite, lightbox); other plans never load three
    if (used.some((name) => registers[name].uses3D)) ctx.three = await makeThree(W, H);
    for (const name of used) await registers[name].init?.(ctx);
    isReady = true;
  })();

  return { renderAt, ready };
}

/** Boot: the page's single paused timeline, a proxy whose `time` setter renders the frame (Graphite pattern). */
async function boot() {
  const root = document.getElementById('root');
  const rt = createRuntime({ root, plan: PLAN, registers: { face, screen, graphite, lightbox, canvas } });
  window.__va = { renderAt: rt.renderAt, PLAN };
  await rt.ready;
  const DUR = PLAN.dur;
  const proxy = { current: 0, set time(value) { this.current = value; rt.renderAt(value); }, get time() { return this.current; } };
  const tl = gsap.timeline({ paused: true });
  tl.to(proxy, { time: DUR, duration: DUR, ease: 'none' }, 0);
  window.__timelines ??= {};
  window.__timelines['main'] = tl;
  rt.renderAt(0);
}

if (typeof document !== 'undefined' && document.getElementById('root')) boot();
