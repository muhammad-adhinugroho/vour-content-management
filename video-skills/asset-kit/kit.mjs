#!/usr/bin/env node
// The asset kit: animated icons, light transitions and sounds from the creator's own packs, for any HyperFrames page.
//   node kit.mjs icons [word...]     icons ranked for the words a line says (English or Indonesian), or every id
//   node kit.mjs list                transitions and sounds, and what each is for
//   node kit.mjs stage <project dir> [--icons a,b] [--transitions a] [--sfx a,b]   copies them to <project>/assets/kit
//   node kit.mjs logos [words...]    logos of the products a line names ("klod", "cet gpt" work too), or every id
//   node kit.mjs props               the 3D objects of props.js and what each one acts out
//   node kit.mjs lines <picture> [phrase]   the text on a screenshot, or where a phrase stands on it (macOS)
//   node kit.mjs import-logos [--lobe <package dir>] [--simple <package dir>] [--devicon <dir>] [--thesvg <repo dir>]   rewrites brands/*.svg
//   node official.mjs [--only <ids>] [--from <folder>]   current artwork from its makers -> assets/Logos (downloads: ask the user first)
//   node kit.mjs import --icons <dir> --transitions <dir> --sfx <dir> [--force]    rebuilds the kit from the downloads
// The media lives in assets/EditKit (EDIT_KIT_DIR), outside git.
import { spawnSync } from 'node:child_process';
import { constants, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRAND_CATALOG, cleanSvg, findBrands } from './brands.mjs';
import { logoOf, readLines } from './tech.mjs';
import { ICON_CATALOG, SFX_CATALOG, TRANSITION_CATALOG, iconSfx, rankIcons, transitionInfo } from './catalog.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const KIT_DIR = process.env.EDIT_KIT_DIR || join(HERE, '..', '..', 'assets', 'EditKit');
const PACKS = ['icons', 'transitions', 'sfx'];
const IMPORT_USAGE = 'node kit.mjs import --icons <dir> --transitions <dir> --sfx <dir> [--force]';
const [cmd, ...args] = process.argv.slice(2);

function die(msg) { console.error(`kit: ${msg}`); process.exit(1); }
function opt(name) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && !args[i + 1]?.startsWith('--') ? args[i + 1] : undefined;
}

/** {icons, transitions, sfx}: each id's sheet or sound facts; empty when the kit was never imported. */
function loadKit() {
  const file = join(KIT_DIR, 'manifest.json');
  return { icons: {}, transitions: {}, sfx: {}, ...(existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}) };
}

function icons(words) {
  if (!words.length) return console.log(ICON_CATALOG.map((i) => i.id).join(' '));
  const hits = rankIcons(words).slice(0, 12);
  for (const i of hits) console.log(`${String(i.score).padStart(3)}  ${i.id.padEnd(20)} ${i.meanings.join(', ')}  (matched: ${i.hits.join(', ')}; sound: ${iconSfx(i.id)})`);
  if (!hits.length) console.log('no icon means these words; leave the icon out');
}

function list() {
  const kit = loadKit();
  const mark = (kind, id) => (kit[kind][id] ? ' ' : '!');
  console.log('transitions');
  for (const t of TRANSITION_CATALOG) console.log(` ${mark('transitions', t.id)} ${t.id.padEnd(12)} ${t.use}  [${t.tone}, sound: ${t.sfx}]`);
  console.log('sounds');
  for (const s of SFX_CATALOG) console.log(` ${mark('sfx', s.id)} ${s.id.padEnd(12)} ${s.meanings.join(', ')}`);
  console.log(`icons: ${ICON_CATALOG.filter((i) => kit.icons[i.id]).length} of ${ICON_CATALOG.length} imported; \`kit.mjs icons <word>\` ranks them`);
  console.log(`! = not imported (${KIT_DIR})`);
}

function stage(project) {
  if (!project || !existsSync(project)) die('usage: node kit.mjs stage <project dir> [--icons a,b] [--transitions a] [--sfx a,b]');
  const ids = (name) => (opt(name) ?? '').split(',').filter(Boolean);
  const want = { icons: ids('icons'), transitions: ids('transitions') };
  want.sfx = [...new Set([...ids('sfx'), ...want.transitions.map((t) => transitionInfo(t)?.sfx).filter(Boolean)])];
  const kit = loadKit();
  const missing = PACKS.flatMap((kind) => want[kind].filter((id) => !kit[kind][id]));
  if (missing.length) die(`not in the kit: ${missing.join(', ')} (see \`kit.mjs icons <word>\` and \`kit.mjs list\`; if the kit is empty: ${IMPORT_USAGE})`);

  const dest = join(resolve(project), 'assets', 'kit');
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  const copy = (kind, file, as = file) => copyFileSync(join(KIT_DIR, kind, file), join(dest, as), constants.COPYFILE_FICLONE);
  const data = { icons: {}, transitions: {} };
  for (const kind of ['icons', 'transitions']) for (const id of want[kind]) {
    copy(kind, `${id}.webp`, `${kind}-${id}.webp`);
    data[kind][id] = { ...kit[kind][id], tone: transitionInfo(id)?.tone, src: `assets/kit/${kind}-${id}.webp` };
  }
  copyFileSync(join(HERE, 'kit.js'), join(dest, 'kit.js'));
  writeFileSync(join(dest, 'kit-data.js'), `export const KIT = ${JSON.stringify(data, null, 1)};\n`);
  console.log(`kit: ${[...want.icons, ...want.transitions].join(', ') || 'sounds only'} → ${dest}`);
  for (const id of want.sfx) {
    copy('sfx', `${id}.wav`);
    console.log(`sound ${join(dest, `${id}.wav`)}: ${kit.sfx[id].dur} s, start ${kit.sfx[id].hit} s before the moment it marks`);
  }
}

function importPacks() {
  const packs = PACKS.filter((k) => opt(k));
  if (!packs.length) die(`usage: ${IMPORT_USAGE}`);
  for (const k of packs) if (!existsSync(opt(k))) die(`no folder ${opt(k)}`);
  const catalog = {
    // the packs name a second version "icon (1).mp4"; the catalog writes it icon-1
    icons: ICON_CATALOG.map(({ id }) => ({ id, src: `${id.replace(/-(\d+)$/, ' ($1)')}.mp4` })),
    transitions: TRANSITION_CATALOG, sfx: SFX_CATALOG,
  };
  const venv = join(homedir(), '.cache', 'vour-editor', 'venv', 'bin', 'python');
  const python = process.env.VOUR_EDITOR_PY ?? (existsSync(venv) ? venv : 'python3');
  const r = spawnSync(python, [join(HERE, 'kit_import.py'), '--out', KIT_DIR, ...packs.flatMap((k) => [`--${k}`, opt(k)]), ...(args.includes('--force') ? ['--force'] : [])],
    { input: JSON.stringify(catalog), stdio: ['pipe', 'inherit', 'inherit'] });
  if (r.status !== 0) die(`import failed (${r.error?.message ?? 'exit ' + r.status})`);
}

function logos(words) {
  if (!words.length) return console.log(BRAND_CATALOG.map((b) => b.id).join(' '));
  const hits = findBrands(words.join(' '));
  for (const b of hits) console.log(`${b.id.padEnd(16)} ${b.title}  (heard: ${b.hits.join(', ')}${b.loose ? '; an everyday word too, so check that the product is meant' : ''})${b.credit ? `  credit: ${b.credit}` : ''}${logoOf(b.id) ? '' : '  NOT on this computer: node official.mjs fetches it'}`);
  if (!hits.length) console.log('no logo for these words; write the name instead of drawing a logo');
}

/** The comment above each builder in props.js is its description: one place to read and to change. */
function props() {
  const src = readFileSync(join(HERE, 'props.js'), 'utf8');
  for (const [, note, id, options] of src.matchAll(/\/\*\* ([^*]+) \*\/\n  (\w+)\(\{ ([^\n]*) \}\) \{/g)) console.log(`${id.padEnd(11)} ${note}  [${options.replace(/\bM, F\b,? ?|\bM\b,? ?/, '') || 'no options'}]`);
}

function lines(file, phrase) {
  if (!file || !existsSync(file)) die('usage: node kit.mjs lines <picture> [phrase]');
  const page = readLines(file);
  if (!phrase) return page.lines.forEach((l, i) => console.log(`${String(i + 1).padStart(3)}  ${l.text}`));
  const text = page.lines.filter((l) => l.text.toLowerCase().includes(phrase.toLowerCase()));
  console.log(text.length ? text.map((l) => JSON.stringify(l)).join('\n') : `"${phrase}" is not on one line of this picture`);
}

function importLogos() {
  const from = Object.fromEntries([['lobe', 'icons'], ['simple', 'icons'], ['devicon', ''], ['thesvg', 'public/icons']].filter(([name]) => opt(name)).map(([name, sub]) => [name, join(opt(name), sub)]));
  if (!Object.keys(from).length) die('say where the packages are: node kit.mjs import-logos --lobe <package dir> --simple <package dir> --devicon <dir> --thesvg <repo dir>');
  for (const [name, dir] of Object.entries(from)) if (!existsSync(dir)) die(`no ${name} icons in ${dir}`);
  mkdirSync(join(HERE, 'brands'), { recursive: true });
  const mine = BRAND_CATALOG.filter((b) => b.source && from[b.source.split(':')[0]]), missing = [];
  for (const b of mine) {
    const [kind, name] = b.source.split(':'), file = join(from[kind], `${name}.svg`);
    if (existsSync(file)) writeFileSync(join(HERE, 'brands', `${b.id}.svg`), cleanSvg(readFileSync(file, 'utf8'), b)); else missing.push(b.id);
  }
  console.log(`${mine.length - missing.length} logos → ${join(HERE, 'brands')}${missing.length ? `\nnot in these packages, left as they are: ${missing.join(', ')}` : ''}`);
}

if (cmd === 'icons') icons(args);
else if (cmd === 'logos') logos(args);
else if (cmd === 'props') props();
else if (cmd === 'lines') lines(args[0], args.slice(1).join(' '));
else if (cmd === 'import-logos') importLogos();
else if (cmd === 'list') list();
else if (cmd === 'stage') stage(args[0]);
else if (cmd === 'import') importPacks();
else die('usage: node kit.mjs <icons|logos|props|lines|list|stage|import|import-logos>');
