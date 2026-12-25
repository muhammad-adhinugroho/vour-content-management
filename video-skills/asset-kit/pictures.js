// The user's pictures, loaded once for everything that shows them: windows (screen.js) and device screens (device.js).
const PICTURES = new Map();

/** Call once before the first frame. list: [src] */
export async function loadPictures(list, base = '') {
  await Promise.all(list.map(async (src) => { const im = new Image(); im.src = base + src; await im.decode(); PICTURES.set(src, im); }));
}
export function picture(src) {
  const im = PICTURES.get(src);
  if (!im) throw new Error(`picture "${src}" is not loaded (loaded: ${[...PICTURES.keys()].join(', ') || 'none'})`);
  return im;
}
