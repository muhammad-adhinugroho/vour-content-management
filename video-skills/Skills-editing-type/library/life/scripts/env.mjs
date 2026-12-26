// Where the pictures of this style are. What every faceless style needs comes from faceless-kit.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tool, wordsIn } from '../../../../faceless-kit/tool.mjs';
export { ASSET_KIT, FACELESS_KIT, HYPERFRAMES, OWN_SOUNDS, TRANSCRIBE, env, isMain, python, watermark } from '../../../../faceless-kit/tool.mjs';

export const SKILL = dirname(dirname(fileURLToPath(import.meta.url)));
export const { die, run, hyperframes, probe } = tool('life');
/** The people and things of this style: [{id, words, w, h, room, src, cast}], with the words each one stands for, Indonesian and English. */
export const stock = (kind, dir = join(SKILL, 'assets', kind)) => {
  const sizes = existsSync(join(dir, 'sizes.json')) ? JSON.parse(readFileSync(join(dir, 'sizes.json'), 'utf8')) : {}, words = new Map(wordsIn(dir).map((o) => [o.id, o.words]));
  // where the dial of a clock is: its hands are drawn on it
  const dials = existsSync(join(dir, 'dials.json')) ? JSON.parse(readFileSync(join(dir, 'dials.json'), 'utf8')) : {};
  // and where the days of a calendar are: they are filled in on it
  const grids = existsSync(join(dir, 'grids.json')) ? JSON.parse(readFileSync(join(dir, 'grids.json'), 'utf8')) : {};
  return Object.entries(sizes).map(([id, [w, h]]) => ({ id, words: words.get(id) ?? [], w, h, room: 230, src: join(dir, `${id}.webp`), cast: join(dir, `${id}-cast.webp`), ...(dials[id] ? { dial: dials[id] } : {}), ...(grids[id] ? { grid: grids[id] } : {}) }));
};
