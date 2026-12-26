// comp/scenes.js + work/words.json -> comp/index.html, a HyperFrames composition. node build.mjs <project dir>
import { spawnSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ALONE, ASSET_KIT, KIT_DIR, MASCOTS, SKILL, die, isMain, mascotWords, objectWords, probe, run, watermark } from './env.mjs';
import { PlanError, bare, makePlan, plain, propose, readSay, withWord } from '../template/plan.js';
import { KINDS, isFigure, isSound, misspelt, needs, spotOf } from '../template/slab.js';
import { named } from './draft.mjs';
import { askPage } from './page.mjs';
const { BRAND_CATALOG, brandInfo, findBrands } = await import(pathToFileURL(join(ASSET_KIT, 'brands.mjs')).href);
const { isPicture, logoOf, readLines, stageTech } = await import(pathToFileURL(join(ASSET_KIT, 'tech.mjs')).href);

const RUNTIME = ['motion.js', 'plan.js', 'slab.js', 'visuals.js', 'stage.js', 'type.js', 'slab.css'];
const json = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : fallback);
/** Words that point at a product only by the way ("repo", "next"): no advice about a missing logo for these. */
const LOOSE = new Set(['repo', 'repository', 'open source', 'commit', 'branch', 'container', 'terminal', 'shell', 'next', 'nest', 'cursor', 'cloud code', 'copilot', 'manus', 'react', 'runway', 'swift', 'reels']);

/* ------------------------------------------------------------ marks */

const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const light = (hex) => { const [r, g, b] = parts(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const colourful = (hex) => { const p = parts(hex); return Math.max(...p) - Math.min(...p) > 0.25; };

/**
 * How a logo stands on a white badge, always in the brand's own colours: a coloured drawing as it is, a one-colour mark in
 * whichever of its two colours is dark enough to read, and a coloured drawing made for a dark tile together with its tile.
 */
export function logoOnWhite({ ink, tile, fit }) {
  if (!ink) return light(tile) > 0.8 ? { tile: false } : { tile: true };
  if (fit === 1) return { tile: true };
  return { tile: false, paint: light(ink) < 0.72 ? ink : light(tile) < 0.72 ? tile : '#000000' };
}

function stageMark(id, comp, tech, objects) {
  const [, kind, name] = /^(?:(text|icon|logo):)?(.+)$/.exec(id), brand = logoOf(name);
  if (kind === 'text') return { type: 'text', text: name };
  if (brand && kind !== 'icon') {
    const how = logoOnWhite(brand), staged = tech.logos[name], line = [brand.tile, brand.ink].find((c) => c && colourful(c) && light(c) < 0.8);
    let src = how.tile ? staged.tileSrc : staged.src;
    if (how.paint && how.paint.toLowerCase() !== brand.ink.toLowerCase()) {
      src = staged.src.replace('.svg', '-mark.svg');
      writeFileSync(join(comp, src), readFileSync(join(comp, staged.src), 'utf8').replaceAll(brand.ink, how.paint));
    }
    return { type: 'logo', src, tileSrc: staged.tileSrc, tile: how.tile, title: brand.title, ...(line ? { line } : {}) };
  }
  if (isPicture(name)) return { type: 'picture', src: tech.pictures[basename(name)].src };
  return objects[name] && kind !== 'icon' ? { type: 'object', ...objects[name] } : { type: 'icon', id: name };
}

/* ------------------------------------------------------------ the creator's caption edits */

/** What was changed or deleted in the Studio timeline since the last build, moved onto the new captions. */
export function keepCaptionEdits(fresh, was, now) {
  if (!was || !now) return { caps: fresh, kept: 0, lost: [] };
  const left = new Map(now.map((c) => [c.i, c]));
  const edits = was.map((from) => ({ from, cap: left.get(from.i) ?? null })).filter(({ from, cap }) => !cap || ['w', 's', 'e'].some((k) => from[k] !== cap[k]));
  let kept = 0;
  const caps = fresh.flatMap((cap) => {
    const n = edits.findIndex(({ from }) => from.w === cap.w && Math.abs(from.s - cap.s) < 1.5);
    if (n < 0) return [cap];
    const [{ from, cap: to }] = edits.splice(n, 1);
    kept++;
    return to ? [{ ...cap, w: to.w, s: Math.max(0, cap.s + to.s - from.s), e: cap.e + to.e - from.e, last: cap.e + to.e - from.e }] : [];
  });
  return { caps, kept, lost: edits.map((e) => e.cap?.w ?? `(deleted) ${e.from.w}`) };
}
/** Line icons in a picture although the style has a solid object for the same word. ids: the marks as written. */
export const flatIcons = (ids, isFlat) => ids.filter((id) => !id.startsWith('icon:') && isFlat(id)).flatMap((id) => {
  const solid = objectWords().find((o) => id.split('-').some((w) => o.words.includes(w)));
  return solid ? [`"${id}" is a flat line icon among solid things. The object "${solid.id}" fits better (icon:${id} keeps the icon).`] : [];
});
/** What the user attached and is not on screen, or too little: the references show screens 40% of the time. scenes: of the plan. */
export function attachedAdvice(scenes, files) {
  const on = (sc) => { const v = JSON.stringify(sc.show ?? null).replace(/-part\d+(?=\.jpg")/g, ''); return files.some((f) => v.includes(JSON.stringify(f))); }, long = (list) => list.reduce((s, sc) => s + sc.end - sc.start, 0);
  const shown = JSON.stringify(scenes.map((sc) => [sc.show, sc.corners, sc.ghost])).replace(/-part\d+(?=\.jpg")/g, ''), share = Math.round((100 * long(scenes.filter(on))) / long(scenes));
  const out = files.filter((f) => !shown.includes(JSON.stringify(f))).map((f) => `${f} is attached but no scene shows it.`);
  if (files.length && !out.length && share < 20) out.push(`the attached material is on screen ${share}% of the time, in the references 40%. Show another part of it where it proves what is said.`);
  return out;
}
/** What the time of a video goes to, in percent, and what it goes to in the 14 references (measured in reference/style.md; their closing scenes left out). */
const REFERENCE = { 'screens and cards': 47, diagrams: 20, 'objects and mascot': 16, 'only text': 12, chapters: 6 };
const SORT = { hub: 'diagrams', flow: 'diagrams', fan: 'diagrams', ring: 'diagrams', cluster: 'diagrams', swap: 'diagrams', draw: 'diagrams', timeline: 'diagrams', object: 'objects and mascot', tile: 'objects and mascot', pendant: 'chapters', text: 'only text' };
export function shares(scenes) {
  const out = Object.fromEntries(Object.keys(REFERENCE).map((k) => [k, 0])), all = scenes.reduce((s, sc) => s + sc.end - sc.start, 0);
  for (const sc of scenes) out[SORT[sc.show?.kind ?? 'text'] ?? 'screens and cards'] += (100 * (sc.end - sc.start)) / all;
  return Object.fromEntries(Object.entries(out).map(([k, n]) => [k, Math.round(n)]));
}
/** The objects of this style and the mascots on this computer: {id: {w, h, dir}}, 720 px on the longest side, each with a picture of its shadow. */
const OBJECTS = join(SKILL, 'assets', 'objects'), SHADOW_ROOM = 170;
/** The picture of an object and that of its shadow; the user may have put a png in the place of a webp. */
export const objectFiles = (id, dir) => [id, `${id}-cast`].map((n) => ['webp', 'png'].map((x) => `${n}.${x}`).find((f) => existsSync(join(dir, f))));
export const objectSizes = () => Object.fromEntries([OBJECTS, MASCOTS].flatMap((dir) => Object.entries(json(join(dir, 'sizes.json'), {})).map(([id, [w, h]]) => [id, { w, h, dir }])));
const CAPS = /const caps = (\[.*?\]);\n/s;

/* ------------------------------------------------------------ what a picture means */

/** Whether one of these words is what the voice says: "kerjaan" for "kerja", "telepon" for "teleponnya". */
export const meant = (words, said) => words.map(plain).filter((w) => w.length > 2).some((w) => (said.length > 2 && w.startsWith(said.slice(0, 5)) && w.length < said.length + 4) || said.startsWith(w));
/** The spoken words of a scene. */
const spoken = (sc) => readSay(sc.say).flatMap((p) => [...p.above, ...p.below]).flatMap((b) => b.units.map((u) => u.spoken)), wordOf = (when) => plain(String(when).replace(/[#+][\d.]+$/, ''));
/** Poses that say something of their own: the rest (working, thinking, pointing) fits most sentences. */
const MOODS = /-(out|sleep|nap|angry|wince|hoodie|chef|summer|christmas|halloween|paraglide|headphones|rocket|coffee|phone|camera)$/;
/** A thing or a mascot that stands alone and is not what is said. known: Map(id -> words); poses: [{id, words}] of the mascots. */
export function strays(scenes, known, poses) {
  const wrong = [], advice = [], text = scenes.map((sc) => sc.say).join(' '), claude = /\bclaude\b/i.test(text) && !/\b(chatgpt|openai|gemini|deepseek|copilot|grok|llama|qwen)\b/i.test(text);
  for (const sc of scenes) {
    const v = sc.show, pages = readSay(sc.say), all = spoken(sc).map(plain).filter(Boolean), marks = v?.kind === 'object' ? v.items : v?.kind === 'tile' ? [v.mark] : [], id = String(marks[0] ?? '').replace(/^icon:/, ''), alone = bare({ show: v && { ...v, items: marks.map((mark) => ({ mark })) }, pages });
    const fits = poses.map((p) => ({ id: p.id, word: spoken(sc).find((w) => p.words.includes(plain(w))) ?? spoken(sc).find((w) => meant(p.words, plain(w))) })).filter((p) => p.word && p.id !== 'clawd').slice(0, 3), named = fits.map((p) => `'${p.id}' ("${p.word.replace(/[^\p{L}\p{N}-]+/gu, '')}")`).join(', ');
    const figures = v ? [v.from, Array.isArray(v.guest) ? v.guest[0] : v.guest, ...(v.steps ?? []).map((x) => (Array.isArray(x) ? x[0] : x)), ...(alone ? [] : marks)].filter((m) => typeof m === 'string' && isFigure(m)) : [];
    const own = v?.kind === 'object' && isFigure(id) && [...(v.badges ?? []), v.holds].flat().find((b) => typeof b === 'string' && /^claude/.test(b));
    if (own) wrong.push(`scene "${sc.id}": the mascot is Claude Code already, "${own}" on it says the same again. Leave it out.`);
    const centre = v?.kind === 'hub' && typeof v.center === 'string' ? v.center.replace(/^icon:/, '') : null;
    if (centre && known.has(centre) && !isFigure(centre) && !['robot', 'people'].includes(centre) && !all.some((w) => meant([centre, ...known.get(centre)], w))) wrong.push(`scene "${sc.id}": "${centre}" stands in the middle and nobody says it. There stands who or what the sentence is about: a logo, 'robot' for AI, 'people', or its word: 'text:...'.`);
    if (v?.kind === 'hub' && ['robot', 'people'].includes(centre) && v.around.length < 3 && v.around.every((x) => /^text:/.test(String(Array.isArray(x) ? x[0] : x)))) wrong.push(`scene "${sc.id}": ${v.around.length > 1 ? 'two words' : 'a word'} beside "${centre}" only repeat${v.around.length > 1 ? '' : 's'} the sentence. Show what the sentence says:\n  ${propose(spoken(sc).join(' '))}`);
    if (alone && isFigure(id)) { if (!all.some((w) => meant(known.get(id) ?? [], w))) wrong.push(`scene "${sc.id}": "${id}" does nothing that is said here. ${named ? `These do: ${named}.` : 'Let it do something: says, thinks, holds or tags.'}`); }
    else if (alone && marks.length === 1 && !/^(text|logo):/.test(id) && !isPicture(id) && (known.has(id) || !brandInfo(id))) {
      const said = v.when === undefined ? all : [wordOf(v.when)], instead = `Show what the sentence says:\n  ${propose(spoken(sc).join(' '))}`;
      if (claude && fits.length && !['bookmark', 'gift'].includes(id)) wrong.push(`scene "${sc.id}": in a video about Claude its mascot does this, not a "${id}": ${named}.`);
      else if (!ALONE.has(id)) wrong.push(`scene "${sc.id}": "${id}" is a sign that could stand in any video, so alone it explains nothing in this one. ${instead}`);
      else if (!said.some((w) => meant(ALONE.get(id), w))) wrong.push(`scene "${sc.id}": nobody reads "${v.when === undefined ? spoken(sc).slice(0, 4).join(' ') : v.when}" in the picture "${id}". A thing may stand alone only on the word that names it (${ALONE.get(id).slice(0, 4).join(', ')}). ${instead}`);
    } else for (const f of new Set(figures)) if (fits.length && MOODS.test(f) && !fits.some((p) => p.id === f) && !all.some((w) => meant(known.get(f) ?? [], w))) advice.push(`scene "${sc.id}": "${f}" is there, and what is said would be ${named}.`);
  }
  return { wrong, advice };
}

/* ------------------------------------------------------------ build */

/** Every number in a text, in digits or in Indonesian or English words: "dua puluh lima" is 25, "100 juta" is 100 and 100000000. */
const ONES = { nol: 0, kosong: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, sebelas: 11, zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const TIMES = { puluh: 10, ratus: 100, hundred: 100 }, GREAT = { ribu: 1e3, thousand: 1e3, rb: 1e3, juta: 1e6, million: 1e6, jt: 1e6, miliar: 1e9, billion: 1e9, triliun: 1e12, trillion: 1e12 };
export function numbersIn(text) {
  const out = new Set(); let sum = 0, part = null;
  const end = () => { if (part !== null) { out.add(part); out.add(sum + part); } else if (sum) out.add(sum); sum = 0; part = null; };
  for (const raw of String(text).toLowerCase().split(/[\s/–—-]+/)) {
    const digits = /^[^\d\p{L}]*(\d[\d.,]*)/u.exec(raw)?.[1].replace(/[.,]+$/, ''), word = raw.replace(/[^\p{L}]/gu, '');
    if (digits) {
      end();
      // 1.200 and 1,200 are thousands, 4,5 and 4.5 a fraction
      part = /^\d{1,3}([.,]\d{3})+$/.test(digits) ? Number(digits.replace(/[.,]/g, '')) : Number(digits.replace(',', '.')); if (Number.isNaN(part)) part = null; else out.add(part);
      if (GREAT[word]) { out.add(part * GREAT[word]); end(); }
    } else if (word in ONES) part = part !== null && part >= 20 && part % 10 === 0 && ONES[word] < 10 ? part + ONES[word] : part !== null && part >= 100 && part % 100 === 0 ? part + ONES[word] : (end(), ONES[word]);
    else if (word === 'belas' && part !== null) part = part - (part % 10) + 10 + (part % 10);
    else if (word === 'seratus') part = 100; else if (word === 'seribu') { sum += 1000; part = null; out.add(1000); }
    else if (TIMES[word] && part !== null) { const last = TIMES[word] === 10 ? part % 10 : part; part = part - last + last * TIMES[word]; }
    else if (GREAT[word] && part !== null) { out.add(part); sum += part * GREAT[word]; out.add(sum); part = null; }
    else if (!/^(dan|and|koma)$/.test(word)) end();
  }
  end(); return out;
}

/** What is measured in a text, a number with its unit, in digits or in words: "dua kali", "3 jam", "Rp50.000" -> [{text, key: '2 kali'}]. */
const UNIT = { '%': '%', persen: '%', percent: '%', detik: 's', second: 's', seconds: 's', menit: 'min', minute: 'min', minutes: 'min', jam: 'h', hour: 'h', hours: 'h', hari: 'd', day: 'd', days: 'd', minggu: 'w', week: 'w', weeks: 'w', bulan: 'mo', month: 'mo', months: 'mo', tahun: 'y', year: 'y', years: 'y', kali: 'x', x: 'x', times: 'x', token: 'tok', tokens: 'tok', rupiah: 'rp', dolar: '$', dollar: '$', dollars: '$' };
export function measured(text) {
  const out = [], all = String(text).toLowerCase().replace(/(rp|\$)\s*(\d[\d.,]*)/g, (_, c, n) => ` ${n.replace(/[.,]$/, '')} ${c === '$' ? 'dolar' : 'rupiah'} `).replace(/(\d)\s*(%|x\b|[a-z])/g, '$1 $2').split(/\s+/).map((w) => w.replace(/^[^\p{L}\d%]+|[^\p{L}\d%]+$/gu, '')).filter(Boolean);
  all.forEach((w, i) => {
    const unit = Object.hasOwn(UNIT, w) && UNIT[w]; if (!unit) return;
    for (let k = Math.min(5, i); k > 0; k--) { const part = all.slice(i - k, i), n = [...numbersIn(part.join(' '))]; if (n.length && part.every((x) => numbersIn(x).size || /^(puluh|belas|ratus|ribu|juta|miliar|hundred|thousand|million|billion)$/.test(x))) { out.push({ text: [...part, w].join(' '), key: `${Math.max(...n)} ${unit}` }); break; } }
  });
  return out;
}

/** Ends the build with everything that is wrong, one line each. */
const refuse = (list) => die(`${list.length > 1 ? `${list.length} things have` : 'one thing has'} to change before this can be rendered:\n${list.map((p) => `  x ${p}`).join('\n')}`);

export async function build(dir) {
  const comp = join(dir, 'comp'), work = join(dir, 'work'), assets = join(comp, 'assets'), scenesFile = join(comp, 'scenes.js');
  const transcript = json(join(work, 'words.json'), null), words = Array.isArray(transcript) ? transcript : transcript?.words;
  if (!words?.length) die('no work/words.json yet. Run  slab.mjs voice <dir>  first.');
  if (!existsSync(scenesFile)) die('no comp/scenes.js yet. Run  slab.mjs draft <dir>  or copy one from examples/.');
  mkdirSync(assets, { recursive: true });
  for (const f of RUNTIME) copyFileSync(join(SKILL, 'template', f), join(comp, f));
  for (const d of ['fonts', 'vendor']) cpSync(join(SKILL, 'assets', d), join(d === 'fonts' ? comp : assets, d), { recursive: true });
  writeFileSync(join(comp, 'package.json'), JSON.stringify({ name: 'slab-edit', private: true, type: 'module' }));

  const { scenes } = await import(`${pathToFileURL(scenesFile).href}?t=${Date.now()}`).catch((e) => {
    // node names the line and the place in it, the import only the kind of mistake
    const where = spawnSync(process.execPath, ['--check', scenesFile], { encoding: 'utf8' }).stderr.split('\n').slice(0, 3).join('\n').replace(scenesFile, 'comp/scenes.js').replace(/^file:\/\//, '');
    die(`comp/scenes.js cannot be read: ${e.message}${where.trim() ? `\n${where}` : ''}${/does not provide an export/.test(e.message) ? `. The pictures are: ${Object.keys(KINDS).join(', ')}, and code, terminal and repo for a slab.` : ''}`);
  });
  if (!Array.isArray(scenes)) die('comp/scenes.js must have  export const scenes = [...]');
  const spelling = misspelt(scenes).map((m) => { const sc = scenes.find((x) => m.startsWith(`scene "${x?.id}"`)); return sc ? withWord(m, String(sc.say).replace(/[*_()[\]{}|#]|---|===/g, ' ').trim().split(/\s+/)) : m; });
  const known = new Map([...objectWords(), ...mascotWords()].map((o) => [o.id, o.words]));
  if (spelling.length) refuse([...spelling, ...strays(scenes.filter((sc) => sc?.id && typeof sc.say === 'string' && !spelling.some((m) => m.startsWith(`scene "${sc.id}"`))), known, mascotWords()).wrong]);

  // what the scenes name, sorted into logos, pictures, icons and recordings
  const lost = [], home = (id, key) => `scene "${scenes.find((sc) => needs([sc])[key].includes(id))?.id}": `;
  const want = needs(scenes), icons = json(join(KIT_DIR, 'manifest.json'), { icons: {} }).icons;
  const find = (file) => [join(dir, 'assets', 'media', file), join(dir, file)].find((f) => existsSync(f)) ?? lost.push(`there is no file ${file} in assets/media. There are: ${existsSync(join(dir, 'assets/media')) ? readdirSync(join(dir, 'assets/media')).filter((f) => !/\.(txt|json)$/.test(f)).join(', ') || 'none' : 'none'}`);
  const names = want.marks.map((id) => id.replace(/^(icon|logo):/, '')), logos = [], pictures = new Set(), sizes = objectSizes(), things = new Set(want.objects);
  // small marks in front of a list are line icons; anywhere else an object of the style comes before an icon of the same name
  const listed = new Set(scenes.flatMap((sc) => [...String(sc.say).matchAll(/^\s*:([\w-]+):\s/gm)].map((m) => m[1])));
  const isIcon = (id, name) => icons[name] && (id.startsWith('icon:') || listed.has(id) || !sizes[name]);
  for (const o of want.objects) if (!sizes[o]) lost.push(`${home(o, 'objects')}there is no object "${o}"${o.startsWith('clawd') ? ': the mascot\'s poses are in assets/Mascots of the project, or not on this computer' : ''}. There are: ${Object.keys(sizes).join(', ')}`);
  want.marks.forEach((id, i) => {
    if (id.startsWith('text:')) return;
    if (brandInfo(names[i]) && !id.startsWith('icon:')) logos.push(names[i]);
    else if (isPicture(names[i])) pictures.add(find(names[i]));
    else if (isIcon(id, names[i])) return;
    else if (sizes[names[i]] && !id.startsWith('icon:')) things.add(names[i]);
    else {
      const words = names[i].split(/[^\p{L}\p{N}]+/u).map(plain).filter((w) => w.length > 2);
      const near = [...findBrands(words.join(' ')).slice(0, 3).map((b) => b.id), ...[...objectWords(), ...mascotWords()].filter((o) => words.some((w) => o.id.includes(w) || o.words.includes(w))).slice(0, 4).map((o) => o.id)];
      lost.push(`${home(id, 'marks')}"${id}" is not a logo, an object, an icon or a picture. ${near.length ? `Perhaps: ${near.map((n) => `'${n}'`).join(', ')}. ` : ''}Look with  slab.mjs kit logos|objects|icons <words>, or write letters as 'text:PDF'`);
    }
  });
  // a picture that comes on a word it does not mean is a riddle; one that stood for a chapter has been explained
  for (const sc of scenes) if (sc.corners && sc.corners !== '?' && !brandInfo(sc.corners.replace(/^logo:/, ''))) lost.push(`scene "${sc.id}": corners cut what is in them in half, so they take a logo or '?', not "${sc.corners}".`);
  const chapters = new Set(scenes.map((sc) => sc.show?.kind === 'pendant' && sc.show.item));
  for (const sc of scenes) for (const x of [...(sc.show?.around ?? []), ...(['ring', 'cluster'].includes(sc.show?.kind) ? sc.show.items : [])]) {
    if (!Array.isArray(x) || typeof x[1] !== 'string' || chapters.has(x[0]) || /^text:/.test(x[0]) || isPicture(x[0]) || brandInfo(x[0])) continue;
    const id = x[0].replace(/^icon:/, ''), said = plain(x[1].replace(/[#+].*$/, '')), means = [id, ...id.split('-'), ...(known.get(id) ?? [])].map(plain).filter((w) => w.length > 2);
    if (!means.some((w) => w.startsWith(said.slice(0, 5)) || said.startsWith(w))) lost.push(`scene "${sc.id}": nobody reads "${x[1]}" in the picture "${x[0]}". Write the word: ['text:${x[1][0].toUpperCase()}${x[1].slice(1).replace(/[#+].*$/, '')}', '${x[1]}'], or show an example of it with cards or chat.`);
  }
  const { wrong: stray, advice: poses } = strays(scenes, known, mascotWords()); lost.push(...stray);
  for (const f of want.media) if (isPicture(f)) pictures.add(find(f)); else if (isSound(f)) find(f);
  if (lost.length) refuse(lost);
  if (scenes.some((s) => s.show?.window === 'repo')) logos.push('github');
  let credits;
  try { credits = stageTech(comp, { logos, pictures: [...pictures] }, { root: dir, cacheDir: join(work, 'lines') }); } catch (e) { die(e.message); }
  const { TECH } = await import(`${pathToFileURL(join(assets, 'tech', 'tech-data.js')).href}?t=${Date.now()}`);
  const wanted = names.filter((n, i) => !want.marks[i].startsWith('text:') && !logos.includes(n) && isIcon(want.marks[i], n));
  rmSync(join(assets, 'objects'), { recursive: true, force: true }); mkdirSync(join(assets, 'objects'), { recursive: true });
  const objects = Object.fromEntries([...things].map((id) => {
    const [src, cast] = objectFiles(id, sizes[id].dir);
    if (!src || !cast) die(`the ${src ? 'shadow' : 'picture'} of "${id}" is missing: ${join(sizes[id].dir, `${id}${src ? '-cast' : ''}.webp`)}`);
    for (const f of [src, cast]) copyFileSync(join(sizes[id].dir, f), join(assets, 'objects', f));
    return [id, { w: sizes[id].w, h: sizes[id].h, room: SHADOW_ROOM, src: `assets/objects/${src}`, cast: `assets/objects/${cast}` }];
  }));
  rmSync(join(assets, 'kit'), { recursive: true, force: true });
  if (wanted.length) run(process.execPath, [join(ASSET_KIT, 'kit.mjs'), 'stage', comp, '--icons', [...new Set(wanted)].join(',')], { stdio: ['ignore', 'ignore', 'inherit'] });

  const marks = Object.fromEntries([...want.marks, ...(logos.includes('github') ? ['github'] : [])].map((id) => [id, listed.has(id) && wanted.includes(id) ? { type: 'icon', id } : stageMark(id, comp, TECH, objects)]));
  const given = json(join(dir, 'assets', 'media', 'attachments.json'), { attachments: [] }).attachments, pageOf = (f) => given.find((a) => a.file === f || a.further?.includes(f));
  const media = Object.fromEntries(want.media.map((f) => { const file = find(f), p = probe(file), narrow = given.find((a) => a.file === f)?.further; return [f, { ...p, file, ...(narrow ? { narrow } : {}), ...(given.some((a) => a.further?.includes(f)) ? { phone: true } : {}), ...(p.video ? {} : TECH.pictures[basename(file)]) }]; }));

  // the plan: the first run finds the times of the captions, the second carries the creator's changes to them
  const said = new Set(named(words).filter((b) => b.said.length > 4 && !LOOSE.has(b.said)).map((b) => b.id));
  const brands = Object.fromEntries(BRAND_CATALOG.filter((b) => said.has(b.id) || logos.includes(b.id)).map((b) => [b.id, { title: b.title, words: [b.title, ...b.words], said: said.has(b.id) }]));
  const voice = join(work, 'voice.wav'), data = { words: words.map(({ w, s, e }) => ({ w, s, e })), dur: existsSync(voice) ? probe(voice).dur + 0.35 : 0, brands };
  let plan, edits, captions;
  try {
    plan = makePlan(scenes, data);
    const page = existsSync(join(comp, 'index.html')) ? CAPS.exec(readFileSync(join(comp, 'index.html'), 'utf8')) : null;
    edits = keepCaptionEdits(plan.caps, json(join(work, 'caps.json'), null), page && JSON.parse(page[1]));
    captions = plan.caps;
    plan = makePlan(scenes, { ...data, caps: edits.caps });
  } catch (e) { if (e instanceof PlanError) refuse(e.message.split(/\n(?=scene ")/)); throw e; }

  const { findPhrases, notThere } = await import(pathToFileURL(join(assets, 'tech', 'screen.js')).href);
  /** Words that are not on this picture of a page: on which of its others they are. */
  const elsewhere = (file, words) => {
    const page = pageOf(file), others = page ? [page.file, ...(page.further ?? [])].filter((f) => f !== file) : [];
    const hit = others.find((f) => { try { spotOf(readLines(find(f), join(work, 'lines', `${f}.json`)), words, findPhrases); return true; } catch { return false; } });
    return hit ? `\n  It is on ${hit}` : '';
  };
  const missed = [];
  for (const { id, show } of plan.scenes) for (const [key, words] of ['focus', 'select'].flatMap((k) => (show?.[k] ?? []).map(([w]) => [k, w]))) {
    const wrong = (why) => missed.push(`scene "${id}": ${why}`);
    if (show.lines && key === 'select') { if (!show.lines.some(([l]) => l.includes(words))) wrong(`"${words}" is not in one line of "${show.title}"`); }
    else if (show.window && key === 'focus') wrong('focus moves in on a screenshot. In code and terminals, select marks the words.');
    else if (show.file && media[show.file].video) wrong(`${key} reads a screenshot. In a recording, move in with zoom: [['word', x, y, 2]].`);
    else if (show.file) { try { spotOf(media[show.file], words, findPhrases); } catch (e) { wrong(`${/is not on this picture/.test(e.message) ? notThere(media[show.file], words.replace(/#\d+$/, '')) : e.message}${elsewhere(show.file, words)}`); } }
  }
  // a cross says that it cannot: only when the voice says so, or a page that was attached
  const NOT = /(^|[^\p{L}])(tidak|tak|nggak|enggak|engga|gak|ga|belum|tanpa|bukan|cuma|hanya|no|not|cannot|can't|never|without|only|doesn't|isn't)([^\p{L}]|$)/iu, page_ = existsSync(join(dir, 'assets/media')) && readdirSync(join(dir, 'assets/media')).some((f) => f.endsWith('.txt'));
  for (const sc of scenes) if (sc.show?.kind === 'compare' && !page_ && sc.show.rows.some((r) => r[1].includes('x')) && !NOT.test(sc.say)) missed.push(`scene "${sc.id}": compare: an 'x' says that it cannot do this, and nobody says so here. Leave the cell empty, '', or write what is said about it in a word.`);
  // a number that is drawn is said, or stands on an attachment
  const texts = existsSync(join(dir, 'assets/media')) ? readdirSync(join(dir, 'assets/media')).filter((f) => f.endsWith('.txt')).map((f) => readFileSync(join(dir, 'assets/media', f), 'utf8')) : [], given_ = new Set([0, ...numbersIn(words.map((w) => w.w).join(' ')), ...texts.flatMap((t) => [...numbersIn(t)])]);
  for (const { id, show: v } of plan.scenes) {
    const drawn = v?.kind === 'bars' ? v.rows.map((r) => r.value) : v?.kind === 'trend' ? v.points.map((p) => p.value) : ['counter', 'price'].includes(v?.kind) ? [v.to, ...(v.kind === 'price' ? [v.from] : [])].flatMap((x) => [...numbersIn(x)].slice(0, 1)) : v?.kind === 'calendar' ? [Number(v.day)] : [], made = drawn.filter((n) => !given_.has(Math.abs(n)));
    if (made.length) missed.push(`scene "${id}": ${v.kind}: ${[...new Set(made)].slice(0, 3).join(', ')} ${made.length > 1 ? 'are' : 'is'} neither said nor on an attachment. Draw only numbers that are${v.kind === 'calendar' ? '; for a plan or a day without a date: timeline' : v.kind === 'counter' || v.kind === 'price' ? '' : ', or show the same without numbers: versus, compare, cards, or guess for how a model picks a word'}.`);
  }
  // "3 jam" against "15 menit" on two cards is a measurement: it is said or attached, or it is made up
  const known_ = new Set([words.map((w) => w.w).join(' '), ...texts].flatMap(measured).map((m) => m.key));
  for (const { id, show: v } of plan.scenes) if (['versus', 'cards'].includes(v?.kind)) {
    const made = (v.kind === 'versus' ? [v.before, v.after] : v.list).flatMap((x) => [x.note, x.text]).filter((x) => x !== undefined).flatMap(measured).filter((m) => !known_.has(m.key) && !m.key.startsWith('1 ')).map((m) => m.text);
    if (made.length) missed.push(`scene "${id}": ${v.kind}: "${[...new Set(made)].slice(0, 3).join('", "')}" ${made.length > 1 ? 'are' : 'is'} neither said nor on an attachment, so it is made up. Say what is done differently instead: 'Salin isi email satu per satu' and 'Cek dan kirim draf dari AI'.`);
  }
  // "dua jam" under a counter that says "2 jam" is the same number twice
  for (const { id, show: v, pages } of plan.scenes) if (v?.kind === 'counter') {
    const shown = pages.flatMap((p) => [...p.above, ...p.below]).flatMap((b) => b.units.flatMap((u) => u.words)).filter((w) => !w.hidden).map((w) => w.text), [n] = numbersIn(v.to);
    const again = [1, 2, 3, 4].flatMap((k) => shown.flatMap((_, i) => { const part = shown.slice(i, i + k); return part.length === k && numbersIn(part.join(' ')).has(n) ? [part.join(' ')] : []; }))[0];
    if (n !== undefined && again && !plan.errors.some((e) => e.startsWith(`scene "${id}": "${v.to}" stands`))) missed.push(`scene "${id}": "${v.to}" stands on the picture, and "${again}" in the text says it again. Put it in ( ), with what belongs to it: heard, not shown.`);
  }
  if (scenes.length > 3 && !scenes[0].show) missed.push(`scene "${scenes[0].id}": the video opens with only text. The first second decides who stays: show what the sentence says.\n  ${propose(spoken(scenes[0]).join(' '))}`);
  for (const { id, show: v } of plan.scenes) for (const [line] of v?.window === 'terminal' ? v.lines : []) {
    const made = !line.startsWith('$ ') && [...line.matchAll(/(?:^|\s)(\d[\d.,]*)(?=\s|%|$)/g)].some((m) => ![...numbersIn(m[1])].some((n) => given_.has(n)));
    if (made) missed.push(`scene "${id}": terminal: "${line}" is the output of something nobody ran: its number is neither said nor on an attachment. Say it without a number, or show the command alone.`);
  }
  // a picture, a recording or a song the user made and attached is what the video is about: it is seen. Pages are proof, of those enough is shown
  const results = given.filter((a) => ['image', 'video', 'audio'].includes(a.kind)).map((a) => a.file), shownFiles = new Set(want.media.concat(want.marks)), unseen = results.length <= 5 ? results.filter((f) => !shownFiles.has(f)) : [];
  for (const f of unseen) missed.push(`${f} was attached to be seen, and no scene shows it. ${isSound(f) ? `song('${f}', { when: 'kata' }) plays it` : /\.(mp4|mov|m4v|webm)$/i.test(f) ? `slab('${f}') shows it, phones(['${f}']) an upright one` : `slab('${f}') shows it whole, ['openai', '${f}', 'kata'] in a chat as the answer to a prompt, versus({ title: '...', picture: '${f}' }, ...) beside another`}.`);
  if (missed.length) refuse(missed);

  // recordings, cut to the seconds they are on screen
  rmSync(join(assets, 'shots'), { recursive: true, force: true });
  const clips = plan.scenes.flatMap((sc) => (sc.show?.kind === 'slab' && media[sc.show.file]?.video ? [{ id: `${sc.index}`, sc, file: sc.show.file, ...sc.show }]
    : sc.show?.kind === 'phones' ? sc.show.files.map((f, k) => ({ id: `${sc.index}-${k}`, sc, file: f.mark, from: f.from, speed: f.speed })).filter((c) => media[c.file].video) : []));
  const notes = [];
  for (const c of clips) {
    const m = media[c.file], long = c.sc.end - c.sc.start, from = c.from ?? 0, speed = c.speed ?? 1, out = join(assets, 'shots', `${c.id}.mp4`);
    mkdirSync(join(assets, 'shots'), { recursive: true });
    if (from + long * speed > m.dur + 0.05) notes.push(`scene "${c.sc.id}": ${c.file} ends ${(from + long * speed - m.dur).toFixed(1)} s early, its last frame stays. Start earlier (from) or play slower (speed).`);
    run('ffmpeg', ['-v', 'error', '-y', '-ss', String(from), '-i', m.file, '-an', '-vf', `setpts=(PTS-STARTPTS)/${speed},fps=30,scale='min(1600,iw)':-2,tpad=stop_mode=clone:stop_duration=${long.toFixed(2)}`, '-t', long.toFixed(3), '-c:v', 'libx264', '-crf', '15', '-g', '15', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
  }
  const videos = clips.map((c, i) => `<div class="rec" id="rec-${c.id}"><video id="clip-${c.id}" class="clip" src="assets/shots/${c.id}.mp4" data-start="${c.sc.start.toFixed(4)}" data-duration="${(c.sc.end - c.sc.start).toFixed(4)}" data-track-index="${2 + i}" muted playsinline></video></div>`).join('\n');

  // a song: the part that is heard, as the shape of its sound; the mixer plays the same part (work/songs.json)
  const songs = plan.scenes.filter((sc) => sc.show?.kind === 'song').map((sc) => {
    const m = media[sc.show.file], long = sc.end - sc.show.t, pcm = spawnSync('ffmpeg', ['-v', 'error', '-i', m.file, '-vn', '-ac', '1', '-ar', '8000', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }).stdout, x = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length >> 2);
    const loud = (a, b) => Math.sqrt(x.subarray(a, b).reduce((s, v) => s + v * v, 0) / Math.max(1, b - a)), blocks = Array.from({ length: Math.floor(x.length / 800) }, (_, i) => loud(i * 800, i * 800 + 800)), top = Math.max(...blocks);
    if (!(top > 0.001)) die(`${sc.show.file} has no sound in it`);
    const from = sc.show.from ?? Math.max(0, blocks.findIndex((b) => b > top * 0.15)) / 10, n = 48, bars = Array.from({ length: n }, (_, i) => loud(...[i, i + 1].map((k) => Math.floor((from + (long * k) / n) * 8000)))), most = Math.max(...bars, 1e-6);
    if (from + long > m.dur + 0.05) notes.push(`scene "${sc.id}": ${sc.show.file} ends ${(from + long - m.dur).toFixed(1)} s before the scene. Start earlier in it (from).`);
    return { index: sc.index, file: m.file, t: sc.show.t, end: sc.end, from, dur: m.dur, peaks: bars.map((b) => Math.round((100 * b) / most) / 100) };
  });
  const page = { songs: Object.fromEntries(songs.map(({ index, peaks, from, dur }) => [index, { peaks, from, dur }])), handle: watermark(), words: data.words, dur: data.dur, brands, marks, objects, media: Object.fromEntries(Object.entries(media).map(([f, { file, ...m }]) => [f, m])) };
  writeFileSync(join(comp, 'index.html'), `<!doctype html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=1080, height=1920"><title>Slab</title>
<script>window.__hfTimelinesBuilding = true; // the renderer waits until stage.js has loaded fonts and pictures</script>
<script src="assets/vendor/gsap.min.js"></script>
<link rel="stylesheet" href="assets/tech/screen.css"><link rel="stylesheet" href="slab.css"></head>
<body><div id="root" data-composition-id="main" data-start="0" data-duration="${plan.dur.toFixed(4)}" data-width="1080" data-height="1920">
<div id="media">${videos}</div><div id="scenes"></div><div id="dim"></div></div>
<script type="module">
import { start } from './stage.js';
import * as edit from './scenes.js';
// one entry per written line; the Studio timeline edits these, and the next build keeps what was changed
const caps = ${JSON.stringify(edits.caps)};
start(edit, { ...${JSON.stringify(page).replaceAll('</', '<\\/')}, caps }).then(({ timeline }) => {
  // last: the renderer may seek the moment the timeline is there
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = timeline;
  window.__hfTimelinesBuilding = false;
  window.dispatchEvent(new Event('hf-timelines-built'));
}).catch((e) => { window.__hfStartupError = String(e?.message ?? e); throw e; });
</script></body></html>
`);
  // only now, together with the page: had a build that failed left its captions behind, the next one would take them for changes the creator made
  writeFileSync(join(work, 'caps.json'), JSON.stringify(captions));
  writeFileSync(join(comp, 'hyperframes.json'), JSON.stringify({ $schema: 'https://hyperframes.heygen.com/schema/hyperframes.json', paths: { blocks: 'compositions', components: 'compositions/components', assets: 'assets' }, media: { autoProxy: true }, authoringSkill: 'general-video' }, null, 1));
  // for the Studio timeline and the mixer
  const label = (sc) => sc.pages.flatMap((p) => [...p.above, ...p.below]).flatMap((b) => b.units.flatMap((u) => u.words)).filter((w) => !w.hidden).map((w) => w.text).join(' ').slice(0, 60);
  writeFileSync(join(work, 'scenes.json'), JSON.stringify(plan.scenes.map((sc) => ({ id: sc.id, label: label(sc) || sc.id, start: sc.start, end: sc.end, cut: sc.cut, show: sc.show?.kind ?? 'text' })), null, 1));
  writeFileSync(join(work, 'cues.json'), JSON.stringify(plan.cues));
  writeFileSync(join(work, 'songs.json'), JSON.stringify(songs.map(({ file, t, end, from }) => ({ file, t, end, from }))));

  const attached = json(join(dir, 'assets', 'media', 'attachments.json'), { attachments: [] }).attachments.filter((a) => a.kind !== 'text').map((a) => a.file);
  const solid = needs(scenes.map((sc) => ({ ...sc, say: '', show: sc.show && { ...sc.show, carry: undefined } }))).marks;      // not the small ones in lists and on lines
  if (edits.lost?.length) notes.push(`these caption edits had no line to go to and are gone: ${edits.lost.join(' / ')}`);
  return { plan, credits, kept: edits.kept, notes: [...plan.warnings, ...poses, ...attachedAdvice(plan.scenes, attached), ...flatIcons(solid, (id) => marks[id].type === 'icon'), ...notes] };
}

if (isMain(import.meta.url)) {
  const dir = resolve(process.argv[2] ?? die('usage: node build.mjs <project dir>'));
  const { plan, credits, kept, notes } = await build(dir).catch((e) => die(`the build stumbled over something it does not know: ${e.message}.\nCompare every show in comp/scenes.js with how it is called in examples/gallery/scenes.js. You do not have to look into the scripts.`)), page = await askPage(join(dir, 'comp'));
  if (page?.error) die(`the page cannot be drawn: ${page.error}`);
  for (const sc of plan.scenes) console.log(`${sc.start.toFixed(2).padStart(6)}  ${(sc.end - sc.start).toFixed(1).padStart(4)} s  ${sc.cut.padEnd(5)} ${sc.id.padEnd(16)} ${sc.show?.kind ?? 'text'}`);
  console.log(`built comp/index.html: ${plan.scenes.length} scenes, ${plan.dur.toFixed(1)} s, ${plan.cues.length} sounds${kept ? `, ${kept} caption edits from the timeline kept` : ''}`);
  const mix = shares(plan.scenes);
  console.log(`on screen: ${Object.entries(mix).map(([k, n]) => `${k} ${n}%`).join(' · ')}\nreferences: ${Object.entries(REFERENCE).map(([k, n]) => `${k} ${n}%`).join(' · ')}`);
  if (plan.scenes.length > 8 && (mix['objects and mascot'] > 22 || mix['screens and cards'] < 30)) notes.push('the video shows things where the references show screens, cards and numbers. Take more proof from what the user attached.');
  for (const n of [...notes, ...(page?.notes ?? [])]) console.log(`! ${n}`);
  const problems = [...plan.errors, ...(page?.problems ?? [])];
  if (problems.length) refuse(problems);
  console.log(`Every rule is kept. Next:  slab.mjs look ${dir}  and one look at work/look.jpg: does each picture say its sentence? Then  slab.mjs final ${dir}`);
  if (credits.length) console.log(`credits for the video's description:\n  ${credits.join('\n  ')}`);
}
