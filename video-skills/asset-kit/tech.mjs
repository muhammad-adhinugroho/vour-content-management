// The tech set, build side: puts the logos, models and pictures an edit uses, and the page modules, into its page folder.
// Lightbox's and Graphite's build call stageTech(); kit.mjs calls the rest from the terminal.
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brandInfo, findBrands } from './brands.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const MODELS_DIR = process.env.VCM_MODELS_DIR || join(HERE, '..', '..', 'assets', 'Models');
/** Artwork that is not ours to pass on, kept on this computer only (assets/ is outside git). */
export const LOGOS_DIR = process.env.VCM_LOGOS_DIR || join(HERE, '..', '..', 'assets', 'Logos');
const MODULES = ['tech.js', 'logo3d.js', 'props.js', 'device.js', 'pictures.js', 'screen.js', 'screen.css'];
const DEVICES = { laptop: 'macbook-pro-m3-rigged', phone: 'iphone-pro' };

/** A logo and the file it is drawn from: the brand's own current artwork when it is on this computer, else the kit's drawing.
 *  Null when there is no such logo, or none on this computer. */
export function logoOf(id) {
  const b = brandInfo(id), current = join(LOGOS_DIR, `${id}.svg`), own = join(HERE, 'brands', `${id}.svg`);
  if (b?.official && existsSync(current)) return { ...b, ink: null, tile: b.official.tile, fit: b.official.fit, file: current };
  return b?.source && existsSync(own) ? { ...b, file: own } : null;
}

/** The credit a CC BY model needs in the video's description, read from assets/Models/ATTRIBUTION.md. */
export function modelCredit(id) {
  const file = join(MODELS_DIR, 'ATTRIBUTION.md');
  const row = existsSync(file) && readFileSync(file, 'utf8').split('\n').find((l) => l.startsWith(`| \`${id}.glb\``));
  if (!row) return null;
  const [, , title, author, license] = row.split('|').map((s) => s.trim().replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'));
  return /CC-BY/.test(license) ? `${title}: ${author}, ${license}` : null;
}

/** The text on a picture and where each word stands (ocr.swift, on this Mac). cache: a file kept next to the project's work. */
export function readLines(picture, cache = null) {
  if (cache && existsSync(cache) && statSync(cache).mtimeMs >= statSync(picture).mtimeMs) return JSON.parse(readFileSync(cache, 'utf8'));
  if (process.platform !== 'darwin') throw new Error('reading text from a picture needs macOS');
  const page = JSON.parse(execFileSync('swift', [join(HERE, 'ocr.swift'), resolve(picture)], { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'pipe'] }));
  if (cache) { mkdirSync(dirname(cache), { recursive: true }); writeFileSync(cache, JSON.stringify(page)); }
  return page;
}

/**
 * Fills <page dir>/assets/tech. want: {logos: [id], models: [id] ("laptop" and "phone" show the user's screen),
 * pictures: [file, relative to root]}. Returns the credits the video's description must carry.
 */
export function stageTech(pageDir, want = {}, { root = pageDir, cacheDir = null } = {}) {
  const dest = join(pageDir, 'assets', 'tech'), logos = [...new Set(want.logos ?? [])], models = [...new Set((want.models ?? []).map((m) => DEVICES[m] ?? m))];
  for (const id of logos) {
    if (!brandInfo(id)) throw new Error(`no logo "${id}"; did you mean ${findBrands(id).slice(0, 3).map((b) => b.id).join(', ') || 'another name'}? (kit.mjs logos lists them)`);
    if (!logoOf(id)) throw new Error(`the ${brandInfo(id).title} logo is not on this computer. "node ${join(HERE, 'official.mjs')} --only ${id}" fetches it from its maker (ask the user first; all of them are about 8 MB); until then write the name as text`);
  }
  for (const id of models) if (!existsSync(join(MODELS_DIR, `${id}.glb`))) throw new Error(`no model ${id}.glb in ${MODELS_DIR}`);
  const files = (want.pictures ?? []).map((p) => resolve(root, p));
  for (const f of files) if (!existsSync(f)) throw new Error(`no picture ${f}`);
  const names = files.map((f) => basename(f));
  if (new Set(names).size !== names.length) throw new Error(`two pictures have the same name: ${names.join(', ')}`);

  rmSync(dest, { recursive: true, force: true });
  for (const d of ['logos', 'models', 'pictures']) mkdirSync(join(dest, d), { recursive: true });
  for (const f of MODULES) copyFileSync(join(HERE, f), join(dest, f));
  cpSync(join(HERE, 'vendor'), join(dest, 'vendor'), { recursive: true });
  const data = { logos: {}, models: {}, pictures: {} };
  for (const id of logos) {
    const { title, tile, fit, file } = logoOf(id), svg = readFileSync(file, 'utf8');
    writeFileSync(join(dest, 'logos', `${id}.svg`), svg);
    writeFileSync(join(dest, 'logos', `${id}-tile.svg`), tileSvg(svg, tile, fit));
    data.logos[id] = { title, tile, fit, src: `assets/tech/logos/${id}.svg`, tileSrc: `assets/tech/logos/${id}-tile.svg` };
  }
  for (const id of models) { copyFileSync(join(MODELS_DIR, `${id}.glb`), join(dest, 'models', `${id}.glb`)); data.models[id] = `assets/tech/models/${id}.glb`; }
  files.forEach((f, i) => {
    copyFileSync(f, join(dest, 'pictures', names[i]));
    let page = { lines: [] };
    try { page = readLines(f, cacheDir && join(cacheDir, `${names[i]}.json`)); } catch (e) { console.warn(`tech: no text read from ${names[i]} (${String(e.stderr || e.message).trim().split('\n')[0]}); phrases on it cannot be focused`); }
    data.pictures[names[i]] = { src: `assets/tech/pictures/${encodeURIComponent(names[i])}`, lines: page.lines };
  });
  writeFileSync(join(dest, 'tech-data.js'), `export const TECH = ${JSON.stringify(data)};\n`);
  return [...logos.map((id) => brandInfo(id).credit), ...models.map(modelCredit)].filter(Boolean);
}

/** The app tile as a flat picture, for page elements. */
function tileSvg(svg, tile, fit) {
  const inner = svg.trim().replace('width="1024" height="1024"', `x="${512 - 512 * fit}" y="${512 - 512 * fit}" width="${1024 * fit}" height="${1024 * fit}"`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="${tile}"/>${inner}</svg>\n`;
}
export const isPicture = (file) => ['.png', '.jpg', '.jpeg', '.webp'].includes(extname(file).toLowerCase());
