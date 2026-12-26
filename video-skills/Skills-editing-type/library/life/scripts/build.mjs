// comp/scenes.js + work/words.json -> comp/index.html, a HyperFrames composition. node build.mjs <project dir>
import { spawnSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { askPage } from '../../../../faceless-kit/page.mjs';
import { keepCaptionEdits } from '../../../../faceless-kit/words.js';
import { KINDS, misspelt, needs } from '../template/life.js';
import { PlanError, makePlan, plain } from '../template/plan.js';
import { strays, topic } from './meaning.mjs';
import { dated, dateIn, excerpt, legible, roomy, usable } from './news.mjs';
import { advice, before, rules } from './rules.mjs';
import { findPhrases } from '../../../../asset-kit/screen.js';
import { readLines } from '../../../../asset-kit/tech.mjs';
import { FACELESS_KIT, SKILL, die, isMain, probe, run, stock, watermark } from './env.mjs';

/** Where the template finds what the faceless styles share. In a project it lies beside it. */
const SHARED = '../../../../faceless-kit/';
const RUNTIME = ['motion.js', 'type.js', 'plan.js', 'life.js', 'marks.js', 'visuals.js', 'stage.js', 'life.css'];
const json = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : fallback);
/** Whether a picture or recording lies on its side in the file and is shown turned by a quarter. */
const turned = (file) => /-?(90|270)\b/.test(run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-read_intervals', '%+#1', '-show_entries', 'frame_side_data=rotation', '-of', 'csv=p=0', file], { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', allowFail: true }).stdout ?? '');
const CAPS = /const caps = (\[.*?\]);\n/s;
/** Ends the build with everything that is wrong, one line each. */
const refuse = (list) => die(`${list.length > 1 ? `${list.length} things have` : 'one thing has'} to change before this can be rendered:\n${list.map((p) => `  x ${p}`).join('\n')}`);

/** forGood: this build is rendered and handed over, so what news needs has to be there. */
export async function build(dir, forGood = false) {
  const comp = join(dir, 'comp'), work = join(dir, 'work'), assets = join(comp, 'assets'), scenesFile = join(comp, 'scenes.js');
  const transcript = json(join(work, 'words.json'), null), words = Array.isArray(transcript) ? transcript : transcript?.words;
  if (!words?.length) die('no work/words.json yet. Run  life.mjs voice <dir>  first.');
  if (!existsSync(scenesFile)) die('no comp/scenes.js yet. Run  life.mjs draft <dir>  or copy one from examples/.');
  mkdirSync(assets, { recursive: true });
  for (const f of RUNTIME) writeFileSync(join(comp, f), readFileSync(join(SKILL, 'template', f), 'utf8').replaceAll(SHARED, './'));
  for (const f of ['words.js', 'checks.js']) copyFileSync(join(FACELESS_KIT, f), join(comp, f));
  for (const d of ['fonts', 'vendor']) cpSync(join(SKILL, 'assets', d), join(d === 'fonts' ? comp : assets, d), { recursive: true });
  writeFileSync(join(comp, 'package.json'), JSON.stringify({ name: 'life-edit', private: true, type: 'module' }));

  const edit = await import(`${pathToFileURL(scenesFile).href}?t=${Date.now()}`).catch((e) => {
    // node names the line and the place in it, the import only the kind of mistake
    const where = spawnSync(process.execPath, ['--check', scenesFile], { encoding: 'utf8' }).stderr.split('\n').slice(0, 3).join('\n').replace(scenesFile, 'comp/scenes.js').replace(/^file:\/\//, '');
    die(`comp/scenes.js cannot be read: ${e.message}${where.trim() ? `\n${where}` : ''}${/does not provide an export/.test(e.message) ? `. The pictures are: ${Object.keys(KINDS).join(', ')}.` : ''}`);
  });
  const { scenes, kind } = edit, people = stock('figures'), things = stock('things');
  if (!Array.isArray(scenes)) die('comp/scenes.js must have  export const scenes = [...]');
  const spelling = misspelt(scenes); if (spelling.length) refuse(spelling);
  const stray = strays(scenes.filter((sc) => typeof sc.say === 'string'), people, things);

  const persons = new Set(people.map((o) => o.id)), kindOf = (id) => (persons.has(id) ? 'figures' : 'things'), want = needs(scenes, kindOf), lost = [], pictures = {};
  // what the video is about lies out of focus in the corners: said by the edit, or found in what is said
  const around = edit.around ?? topic(words.map((w) => w.w).join(' '), things), unheard = strays([{ id: 'around', say: words.map((w) => w.w).join(' ').replace(/[()[\]{}|*_`]/g, ''), show: { kind: 'chain', list: (edit.around ?? []).map((id) => [id, '', '']) } }], people, things);
  if (edit.around && !Array.isArray(edit.around)) die("around is a list of things of the topic: export const around = ['kalender', 'sepatu-lari'];");
  if (unheard.length) refuse(unheard.map((_, i) => `around: "${edit.around[i]}" is not what this video speaks of. Things it does: ${topic(words.map((w) => w.w).join(' '), things).join(', ') || 'none'}. Without  export const around  the build takes these.`).slice(0, 1));
  for (const id of around) want[kindOf(id)].includes(id) || want[kindOf(id)].push(id);
  rmSync(join(assets, 'pictures'), { recursive: true, force: true }); mkdirSync(join(assets, 'pictures'), { recursive: true });
  for (const kind of ['things', 'figures']) {
    const all = new Map(stock(kind).map((o) => [o.id, o]));
    pictures[kind] = Object.fromEntries(want[kind].flatMap((id) => {
      const o = all.get(id);
      if (!o) { lost.push(`scene "${scenes.find((sc) => needs([sc], kindOf)[kind].includes(id))?.id}": there is no picture "${id}". ${people.length && kind === 'things' ? `People: ${people.map((p) => p.id).join(', ')}. ` : ''}Things: ${things.map((p) => p.id).join(', ')}`); return []; }
      for (const f of [o.src, o.cast]) copyFileSync(f, join(assets, 'pictures', f.split('/').at(-1)));
      return [[id, { w: o.w, h: o.h, room: o.room, src: `assets/pictures/${id}.webp`, cast: `assets/pictures/${id}-cast.webp`, ...(o.dial ? { dial: o.dial } : {}), ...(o.grid ? { grid: o.grid } : {}) }]];
    }));
  }
  lost.push(...stray);
  // what the user attached: pictures as they are, recordings cut to the seconds they are on screen (below)
  const folder = join(dir, 'assets', 'media'), there = existsSync(folder) ? readdirSync(folder) : [], media = {};
  for (const f of want.media) {
    if (!there.includes(f)) { lost.push(`scene "${scenes.find((sc) => needs([sc]).media.includes(f))?.id}": there is no file ${f} in assets/media. There are: ${there.filter((x) => !/\.(txt|json)$/.test(x)).join(', ') || 'none'}`); continue; }
    const p = probe(join(folder, f)), out = `assets/pictures/${f}`, lies = turned(join(folder, f));
    // a phone keeps an upright picture lying, with a note to turn it; here it is turned for good
    if (!p.video) { if (lies) run('ffmpeg', ['-v', 'error', '-y', '-i', join(folder, f), '-frames:v', '1', '-update', '1', '-q:v', '2', join(comp, out)]); else copyFileSync(join(folder, f), join(comp, out)); }
    media[f] = { w: lies ? p.h : p.w, h: lies ? p.w : p.h, dur: p.dur, video: p.video, ...(p.video ? {} : { src: out }) };
  }
  // the clippings: the piece of the page the words stand on, on the picture where it reads best
  const given = json(join(folder, 'attachments.json'), { attachments: [] }).attachments, heard = words.map((w) => w.w).join(' '), language = /\b(yang|dan|ini|itu|dari|untuk|kamu|nggak|tidak|jadi)\b/i.test(heard) ? 'id' : 'en', noted = existsSync(join(work, 'notes.md')) ? readFileSync(join(work, 'notes.md'), 'utf8') : '', cuts = {}, sources = {}, walls = given.filter((a) => a.kind === 'page' && !usable(a.text && there.includes(a.text) ? readFileSync(join(folder, a.text), 'utf8') : '').ok).map((a) => a.file);
  for (const sc of scenes) if (sc.show?.kind === 'clip') {
    const v = sc.show, wrong = (text) => lost.push(`scene "${sc.id}": ${text}`), page = given.find((a) => a.file === v.file || a.headline === v.file || a.further?.includes(v.file));
    if (!there.includes(v.file)) { wrong(`there is no file ${v.file} in assets/media. ${given.some((a) => a.kind === 'page') ? `Pages that were attached: ${given.filter((a) => a.kind === 'page').map((a) => a.file).join(', ')}` : 'No page was attached: ask the user for the link.'}`); continue; }
    const text = page?.text ? readFileSync(join(folder, page.text), 'utf8') : '', state = page?.kind === 'page' ? usable(text) : { ok: true };
    if (!state.ok) { walls.push(page.file); wrong(`${v.file} shows ${state.why} instead of the page, so it proves nothing. Take this scene out, and tell the user that this page could not be saved: ${page.url}`); continue; }
    const from = page ? [...(v.title && page.headline && there.includes(page.headline) ? [page.headline] : []), page.file, ...(page.further ?? [])] : [v.file], tries = from.map((f) => { try { const lines = readLines(join(folder, f), join(work, 'lines', `${f}.json`)), e = excerpt(lines, v.title ?? v.quote, v.title ? 'title' : 'quote'); return { f, seen: lines.lines, ...e, size: legible(e, lines) }; } catch (e) { return { f, error: e.message }; } }), proves = (x) => (v.proof && findPhrases({ lines: x.lines }, v.proof[0]).length ? 1 : 0),
      // the same words also stand in teasers for other articles: the cutting with the proof on it comes first, a headline from the top of the page, a passage from where it reads best
      best = tries.filter((x) => x.box).sort((a, b) => proves(b) - proves(a) || (v.title ? tries.indexOf(a) - tries.indexOf(b) : b.size - a.size))[0];
    if (!best) { wrong(tries.find((x) => /Nearest/.test(x.error))?.error ?? tries[0].error); continue; }
    const p = probe(join(folder, best.f)), box = { x: Math.round(best.box.x * p.w), y: Math.round(best.box.y * p.h), w: Math.round(best.box.w * p.w), h: Math.round(best.box.h * p.h) }, src = `assets/pictures/clip-${sc.id}.png`;
    let proof;
    if (v.proof) { const spot = findPhrases({ lines: best.lines }, v.proof[0]); if (!spot.length) { wrong(`proof: "${v.proof[0]}" is not in this cutting. It says: ${best.lines.map((l) => l.text).join(' ')}. Take words from it, or cut out the passage that has them: quote: '${v.proof[0]}'.`); continue; } proof = roomy(spot[0], best.lines, box.w / box.h); }
    run('ffmpeg', ['-v', 'error', '-y', '-i', join(folder, best.f), '-vf', `crop=${box.w}:${box.h}:${box.x}:${box.y}`, '-frames:v', '1', '-update', '1', join(comp, src)]);
    // where it is from and from when: the page says it, or the voice does
    const page_ = `${text}\n${tries.flatMap((x) => x.seen ?? []).map((l) => l.text).join('\n')}`, holds = (s) => plain(`${page_}\n${heard}\n${noted}`).includes(plain(s));
    for (const key of ['source', 'date']) if (v[key] && !holds(v[key])) wrong(`${key}: "${v[key]}" stands neither on the page, nor in what is said, nor in the user's notes. Did the user tell you, write it down in work/notes.md first, in their words.`);
    const source = v.source ?? page?.site ?? (page?.url ? new URL(page.url).hostname.replace(/^www\./, '') : null), date = v.date ?? (page?.published ? dated(page.published, language) : dateIn(page_));
    cuts[sc.id] = { src, w: box.w, h: box.h, ...(proof ? { proof } : {}), source, date }; sources[sc.id] = { source, date, page: page?.file ?? v.file, read: tries.flatMap((x) => x.seen ?? []).map((l) => l.text).join('\n') };
  }
  if (lost.length) refuse(lost);

  // the plan: the first run finds the times of the captions, the second carries the creator's changes to them
  const voice = join(work, 'voice.wav'), data = { words: words.map(({ w, s, e }) => ({ w, s, e })), dur: existsSync(voice) ? probe(voice).dur + 0.35 : 0, cuts };
  let plan, edits, captions;
  try {
    plan = makePlan(scenes, data);
    const page = existsSync(join(comp, 'index.html')) ? CAPS.exec(readFileSync(join(comp, 'index.html'), 'utf8')) : null;
    edits = keepCaptionEdits(plan.caps, json(join(work, 'caps.json'), null), page && JSON.parse(page[1]));
    captions = plan.caps;
    plan = makePlan(scenes, { ...data, caps: edits.caps });
  } catch (e) { if (e instanceof PlanError) refuse(e.message.split(/\n(?=scene ")/)); throw e; }

  const texts = [...given.filter((a) => a.text && there.includes(a.text)).map((a) => readFileSync(join(folder, a.text), 'utf8')), ...Object.values(sources).map((s) => s.read), ...(noted ? [noted] : [])];
  const missed = rules(plan, { kind, given, walls, texts, people, things, words }), first = before(plan.scenes, { kind, sources });
  if (forGood) missed.push(...first);
  if (missed.length) refuse(missed);

  const { notes, share } = advice(plan), clips = plan.scenes.filter((sc) => sc.show?.kind === 'photo' && media[sc.show.file].video);
  for (const sc of clips) {
    const m = media[sc.show.file], long = sc.end - sc.start, from = sc.show.from ?? 0;
    if (from + long > m.dur + 0.05) notes.push(`scene "${sc.id}": ${sc.show.file} ends ${(from + long - m.dur).toFixed(1)} s early, its last frame stays. Start earlier: from.`);
    run('ffmpeg', ['-v', 'error', '-y', '-ss', String(from), '-i', join(folder, sc.show.file), '-an', '-vf', `fps=30,scale='min(1280,iw)':-2,tpad=stop_mode=clone:stop_duration=${long.toFixed(2)}`, '-t', long.toFixed(3), '-c:v', 'libx264', '-crf', '15', '-g', '15', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(assets, 'pictures', `rec-${sc.index}.mp4`)]);
  }
  const videos = clips.map((sc, i) => `<div class="rec" id="rec-${sc.index}"><video id="clip-${sc.index}" class="clip" src="assets/pictures/rec-${sc.index}.mp4" data-start="${sc.start.toFixed(4)}" data-duration="${(sc.end - sc.start).toFixed(4)}" data-track-index="${2 + i}" muted playsinline></video></div>`).join('\n');
  const page = { around, media, cuts, language, handle: watermark(), words: data.words, dur: data.dur, stock: pictures };
  writeFileSync(join(comp, 'index.html'), `<!doctype html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=1080, height=1920"><title>Life</title>
<script>window.__hfTimelinesBuilding = true; // the renderer waits until stage.js has loaded fonts and pictures</script>
<script src="assets/vendor/gsap.min.js"></script>
<link rel="stylesheet" href="life.css"></head>
<body><div id="root" data-composition-id="main" data-start="0" data-duration="${plan.dur.toFixed(4)}" data-width="1080" data-height="1920">
<div id="media">${videos}</div><div id="scenes"></div></div>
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
  if (edits.lost?.length) notes.push(`these caption edits had no line to go to and are gone: ${edits.lost.join(' / ')}`);
  if (walls.length) notes.push(`${walls.join(', ')}: only a wall was saved, not the page. Tell the user in your reply that this link could not be read.`);
  return { plan, kept: edits.kept, notes, share, first: forGood ? [] : first };
}

if (isMain(import.meta.url)) {
  const dir = resolve(process.argv[2] ?? die('usage: node build.mjs <project dir> [final]'));
  const { plan, kept, notes, share, first } = await build(dir, process.argv[3] === 'final'), page = await askPage(join(dir, 'comp'));
  if (page?.error) die(`the page cannot be drawn: ${page.error}`);
  for (const sc of plan.scenes) console.log(`${sc.start.toFixed(2).padStart(6)}  ${(sc.end - sc.start).toFixed(1).padStart(4)} s  ${sc.cut.padEnd(5)} ${sc.id.padEnd(16)} ${sc.show?.kind ?? 'text'}${sc.show?.id ? ` ${sc.show.id}` : ''}`);
  console.log(`built comp/index.html: ${plan.scenes.length} scenes, ${plan.dur.toFixed(1)} s, ${plan.cues.length} sounds${kept ? `, ${kept} caption edits from the timeline kept` : ''}`);
  for (const n of [...notes, ...(page?.notes ?? [])]) console.log(`! ${n}`);
  const problems = page?.problems ?? [];
  if (problems.length) refuse(problems);
  console.log(`on screen: ${Object.entries(share).map(([k, n]) => `${k} ${n}%`).join(' · ')}   (L05 and L03: people and things 53-71%, only text 13-16%)`);
  for (const f of first) console.log(`! before the final render: ${f}`);
  console.log(`Every rule is kept. Next:  node ${join(SKILL, 'scripts', 'life.mjs')} look ${dir}  and one look at work/look.jpg: does each picture say its sentence? Then  life.mjs final ${dir}`);
}
