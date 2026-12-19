// Register catalogue for the vour-adaptive style: availability, 16:9 layouts, swaps, light/dark.

export const REGISTERS = ['face', 'screen', 'graphite', 'lightbox', 'canvas', 'storyboard', 'eclipse', 'cortex', 'amethyst'];

/** Registers the phase 1 composition can render. */
export const AVAILABLE = new Set(['face', 'screen', 'graphite', 'lightbox', 'canvas']);

/** Registers that have a 16:9 layout in phase 1. */
export const H_LAYOUTS = new Set(['face', 'screen', 'graphite', 'canvas']);

/** Replacement register when a 9:16 plan is switched to 16:9. */
export const SWAP_H = {
  lightbox: 'canvas',
  cortex: 'graphite',
  amethyst: 'graphite',
  storyboard: 'canvas',
  eclipse: 'canvas',
};

/** Phase in which each register ships. */
export const PHASE = {
  face: 1, screen: 1, graphite: 1, lightbox: 1, canvas: 1,
  eclipse: 2,
  storyboard: 3, cortex: 3, amethyst: 3,
};

/** Dark registers; everything else is light. Used to count light/dark flips. */
export const DARK = new Set(['eclipse']);
