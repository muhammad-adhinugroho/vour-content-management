// The asset kit on the page: animated line icons and light transitions, drawn from frame sheets as a pure function of t
// (a sheet seeks exactly in the capture, where a <video> has to settle).
// An icon tile stores line coverage in alpha and "accent line" in brightness; a transition tile stores light as grey.

const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

/** Tile index of an icon `age` seconds after it lands: loops, or plays once and holds its fullest frame. */
export function iconFrame(m, age) {
  const f = Math.max(0, Math.floor(age * m.fps + 1e-6));
  return m.loop ? f % m.frames : Math.min(f, m.hold);
}

/** Tile index of a transition whose brightest frame falls on the cut at `at`, or -1 when it is not on screen. */
export function transitionFrame(m, at, t) {
  const f = Math.floor((t - at) * m.fps + m.peak + 1e-6);
  return f >= 0 && f < m.frames ? f : -1;
}

const load = (src) => new Promise((res, rej) => {
  const im = new Image();
  im.onload = () => im.decode().then(() => res(im), rej);
  im.onerror = () => rej(new Error(`asset kit: cannot load ${src}`));
  im.src = src;
});

async function createKit(kit, { accent }) {
  const sheets = new Map();
  const all = [...Object.values(kit?.icons ?? {}), ...Object.values(kit?.transitions ?? {})];
  await Promise.all(all.map(async (m) => sheets.set(m.src, await load(m.src))));

  /** Draw tile f of sheet m into a canvas and recolour its pixels with paint(data). Redraws only when something changed. */
  function tile(canvas, m, f, key, paint) {
    const id = `${m.src}:${f}:${key}`;
    if (canvas.__tile === id) return;
    canvas.__tile = id;
    if (canvas.width !== m.w || canvas.height !== m.h) { canvas.width = m.w; canvas.height = m.h; }
    const g = canvas.getContext('2d', { willReadFrequently: true });
    g.clearRect(0, 0, m.w, m.h);
    g.drawImage(sheets.get(m.src), (f % m.cols) * m.w, Math.floor(f / m.cols) * m.h, m.w, m.h, 0, 0, m.w, m.h);
    const img = g.getImageData(0, 0, m.w, m.h);
    paint(img.data);
    g.putImageData(img, 0, 0);
  }

  return {
    /** The icon at `age` seconds: its black line in `ink`, its coloured line in the project accent. */
    icon(canvas, id, age, ink) {
      const m = kit.icons[id];
      const a = rgb(ink), b = rgb(accent);
      tile(canvas, m, iconFrame(m, age), ink, (d) => {
        for (let i = 0; i < d.length; i += 4) {
          if (!d[i + 3]) continue;
          const k = d[i] / 255;
          for (let c = 0; c < 3; c++) d[i + c] = a[c] + (b[c] - a[c]) * k;
        }
      });
    },
    /** The transition into a beat starting at `at`; hides the canvas when it is not on screen. */
    transition(canvas, id, at, t) {
      const m = kit.transitions[id];
      const f = transitionFrame(m, at, t);
      canvas.style.display = f < 0 ? 'none' : 'block';
      if (f < 0) return;
      // light goes black → accent → pale accent, so a warm film burn never brings a second colour into the video
      const mid = m.tone === 'accent' ? rgb(accent) : [150, 150, 150];
      const top = m.tone === 'accent' ? mix(mid, [255, 255, 255], 0.72) : [255, 255, 255];
      tile(canvas, m, f, m.tone, (d) => {
        for (let i = 0; i < d.length; i += 4) {
          const v = d[i] / 255;
          for (let c = 0; c < 3; c++) d[i + c] = v < 0.6 ? mid[c] * (v / 0.6) : mid[c] + (top[c] - mid[c]) * ((v - 0.6) / 0.4);
        }
      });
    },
  };
}

/**
 * Finds <canvas data-kit-icon="id" data-at="s" data-off="s">
 * (placed and sized by your CSS) and <canvas data-kit-light="id" data-at="cut second">, and draws them on every seek.
 */
export async function mountKit(data, { accent, ink = '#1c1c1c', root = document } = {}) {
  const kit = await createKit(data, { accent });
  const icons = [...root.querySelectorAll('canvas[data-kit-icon]')];
  const lights = [...root.querySelectorAll('canvas[data-kit-light]')];
  for (const c of lights) {
    Object.assign(c.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover', mixBlendMode: 'screen', pointerEvents: 'none' });
  }
  const renderAt = (t) => {
    for (const c of icons) {
      const at = Number(c.dataset.at ?? 0), on = t >= at && t < Number(c.dataset.off ?? Infinity);
      c.style.visibility = on ? 'visible' : 'hidden';
      if (on) kit.icon(c, c.dataset.kitIcon, t - at, c.dataset.ink ?? ink);
    }
    for (const c of lights) kit.transition(c, c.dataset.kitLight, Number(c.dataset.at), t);
  };
  window.addEventListener('hf-seek', (e) => renderAt(e.detail?.time ?? e.detail?.timeSeconds ?? 0));
  renderAt(0);
  return { renderAt };
}
