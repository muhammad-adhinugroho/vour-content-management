// The asset kit's tech set on the page: 3D logos, props, devices with the user's screen, and windows for their material.
// A style imports from here and dresses everything in its own materials, type and colours.
import { TECH } from './tech-data.js';
import { loadLogos, logoInfo } from './logo3d.js';
import { loadModels } from './device.js';
import { screenWindow } from './screen.js';

export { logoTile, logoSolid, logoCanvas, logoInfo } from './logo3d.js';
export { model, laptop as laptopShowing, phone as phoneShowing } from './device.js';
export { propIds, rowX } from './props.js';
import { prop } from './props.js';

/** A prop whose times (`at`, `times`, `fixed`) are written as seconds of the video, like everything else in an edit. t0: when it arrives. */
export function propAt(id, t0, { at, times, fixed, ...options }) {
  const age = (t) => Math.max(0, t - t0);
  return prop(id, { ...options, ...(at === undefined ? {} : { at: age(at) }), ...(times ? { times: times.map(age) } : {}), ...(fixed === undefined ? {} : { fixed: age(fixed) }) });
}

/** Loads what the build staged. Await it before building the scenes. */
export const loadTech = () => Promise.all([document.fonts.load('500 40px Menlo'), document.fonts.load("500 40px 'JetBrains Mono'"), loadLogos(TECH.logos), loadModels(TECH.models, Object.values(TECH.pictures).map((p) => p.src))]);

export function pictureInfo(name) {
  const p = TECH.pictures[name];
  if (!p) throw new Error(`picture "${name}" is not in this project (staged: ${Object.keys(TECH.pictures).join(', ') || 'none'})`);
  return p;
}
/** A window with the user's material. A browser takes `picture`: a staged file name; a repo card shows the GitHub mark. */
export function screen(parent, kind, o) {
  if (kind === 'browser') { const p = pictureInfo(o.picture); return screenWindow(parent, kind, { ...o, src: p.src, page: p }); }
  if (kind === 'repo') return screenWindow(parent, kind, { ...o, logo: o.logo === null ? null : logoInfo(o.logo ?? 'github').tileSrc });
  return screenWindow(parent, kind, o);
}
