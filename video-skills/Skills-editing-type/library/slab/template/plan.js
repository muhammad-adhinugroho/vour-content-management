// From the scenes an edit is written in to a plan with times. Pure: the build runs it in Node to check the edit, and
// the page runs it again to draw it, so both always agree.
import { PlanError, holdFor, moments, plain, readSay, round, setWords, withWord } from '../../../../faceless-kit/words.js';
import { HEARD, ACTING, KINDS, PLATES, isFigure, plateOf } from './slab.js';

export { PlanError, plain, readSay, withWord };

/* ------------------------------------------------------------ cuts */

const SLIDES = ['up', 'left', 'up', 'left', 'down', 'up', 'left', 'right', 'up', 'down', 'left', 'up', 'left'];
export const CUTS = ['up', 'left', 'down', 'right', 'in', 'out', 'dim', 'hard'];

/** Fills in the cuts nobody chose, in the proportions of the references: most slide, blur stays around bare text. */
function chooseCuts(scenes) {
  let slide = 0, sinceIn = 9, sinceOut = 9;
  scenes.forEach((sc, i) => {
    if (i === 0) { sc.cut = 'open'; return; }
    const was = scenes[i - 1], grows = (x) => KINDS[x.show?.kind]?.grows;
    sinceIn++; sinceOut++;
    if (sc.cut) {
      if (!CUTS.includes(sc.cut)) throw new PlanError(`scene "${sc.id}": no cut "${sc.cut}". There are: ${CUTS.join(', ')}.`);
    } else if (!sc.show !== !was.show && was.cut !== 'dim') sc.cut = 'dim';
    else if (grows(sc) && sinceIn > 2) sc.cut = 'in';
    else if (grows(was) && !grows(sc) && sinceOut > 4) sc.cut = 'out';
    else {
      const last = scenes.slice(0, i).map((x) => x.cut).filter((c) => SLIDES.includes(c)).slice(-2);
      while (last.length === 2 && last.every((c) => c === SLIDES[slide % SLIDES.length])) slide++;
      sc.cut = SLIDES[slide++ % SLIDES.length];
    }
    if (sc.cut === 'in') sinceIn = 0;
    if (sc.cut === 'out') sinceOut = 0;
  });
}

/* ------------------------------------------------------------ the plan */

/**
 * scenes: the edit. data: {words: [{w, s, e}], dur, brands: {id: {words}}, caps}.
 * Returns {dur, scenes, caps, cues, warnings, errors}; every time in it is a second of the video. An edit with errors is not rendered.
 */
export function makePlan(scenes, data) {
  const { dur, list, caps } = setWords(scenes, data, (given, id) => {
    if (given.show !== undefined && !KINDS[given.show?.kind]) throw new PlanError(`scene "${id}": show must be one of the pictures of slab.js, such as slab('page.png').`);
  });
  // a list whose points are named in the scenes after this one is blurred here already: clear now and blurred again after the cut would be wrong
  const titles = (v) => JSON.stringify(v.list.map((x) => x.title));
  list.forEach((sc, i) => { const v = sc.show; if (['cards', 'timeline'].includes(v?.kind) && v.done === undefined && list.slice(i + 1).some(({ show: w }) => w?.kind === v.kind && w.done !== undefined && titles(w) === titles(v))) sc.show = { ...v, done: 0 }; });

  const wrong = [];                                                              // all of them at once: whoever mends the scenes should not have to build for each
  for (const sc of list) {
    const { at, guess, said } = moments(sc), kind = KINDS[sc.show?.kind], chapter = sc.pages.flatMap((p) => [...p.above, ...p.below]).find((b) => b.type === 'title')?.units[0].words[0].t;
    for (const [key, most] of Object.entries(kind?.most ?? {})) if (sc.show[key]?.length > most) throw new PlanError(`scene "${sc.id}": ${sc.show.kind} holds at most ${most} ${key}, here are ${sc.show[key].length}. Show the ones that matter, or split the scene.`);
    if (sc.show?.kind === 'prompt' && !plain(sc.show.text)) throw new PlanError(`scene "${sc.id}": prompt has no words. prompt('what is typed')`);
    if (kind) try { sc.show = kind.time(sc.show, { at, said, title: chapter, guess: (id) => guess(data.brands?.[id]?.words ?? [id]), start: sc.start, end: sc.end }); } catch (e) { wrong.push(e instanceof PlanError ? e.message : `scene "${sc.id}": ${withWord(e.message, sc.units.map((u) => u.spoken))}`); }
  }
  if (wrong.length) throw new PlanError(wrong.join('\n'));
  // the last thing a scene names has to be seen before the cut
  const hold = data.hold ? null : holdFor(list, pointOf);
  if (hold) return makePlan(scenes, { ...data, hold });
  chooseCuts(list);
  return { dur, scenes: list, caps, cues: soundsOf(list), warnings: look(list, data), errors: rules(list, data.drawn) };
}

/* ------------------------------------------------------------ sounds: one for everything that moves */

const CUT_SOUND = { open: 'open', up: 'slide', left: 'slide', down: 'slide', right: 'slide', in: 'zoom', out: 'zoom', dim: 'dim' };
function soundsOf(scenes) {
  const cues = [];
  const cue = (t, k, until) => cues.push({ t: round(t), k, ...(until > t ? { until: round(until) } : {}) });
  for (const sc of scenes) {
    if (CUT_SOUND[sc.cut]) cue(sc.start, CUT_SOUND[sc.cut]);
    for (const b of sc.pages.flatMap((p) => [...p.above, ...p.below])) {
      const words = b.units.flatMap((u) => u.words).filter((w) => !w.hidden);
      if (b.type === 'bullet') cue(words[0].t, 'item');
      if (b.type === 'title') cue(words[0].t, 'title');
      for (const key of ['label', 'under']) for (const g of new Set(words.map((w) => w[key]).filter(Boolean))) cue(words.find((w) => w[key] === g).t, key);
    }
    for (const [t, k, until] of KINDS[sc.show?.kind]?.sounds?.(sc.show) ?? []) if (t > sc.start - 1e-6 && t < sc.end) cue(t, k, until && Math.min(until, sc.end));      // what is there from the cut makes no sound
    for (const [id, t] of HEARD[sc.show?.kind]?.(sc.show) ?? []) if (/^[a-z]+(-[a-z]+)*$/.test(id ?? '') && t > sc.start + 0.12 && t < sc.end - 0.1) cue(t, `thing:${id.replace(/^clawd-/, '')}`);      // a thing sounds like what it is
  }
  return cues.sort((a, b) => a.t - b.t);
}

/* ------------------------------------------------------------ rules: an edit that breaks one is not rendered */

/** A picture that only stands there: nothing happens between things, nothing can be read on it. */
export function bare(sc) {
  const v = sc.show, bullets = sc.pages.some((p) => [...p.above, ...p.below].some((b) => b.type === 'bullet'));
  if (!v || bullets) return false;
  // what a mascot holds or says is something it does; a padlock with a laptop beside it is two things. Only words on it explain a thing
  if (v.kind === 'object') return !(isFigure(v.items[0].mark) ? ['holds', 'thinks', 'says', 'tags', 'badges'] : ['tags']).some((k) => v[k]);
  if (v.kind === 'flow') return !v.steps.some((s) => s.label || plateOf(s.mark));
  return ['tile', 'cluster', 'ring'].includes(v.kind);
}
/** The last thing a picture has to say: [when it is there, how long it has to stand, what it is], or []. */
function pointOf(v) {
  const last = (list) => Math.max(...list.filter(Number.isFinite)), shown = (list) => last(list.map((x) => x.reveal ?? x.said ?? x.t));
  return {
    versus: () => [v.t, 1.4, 'the second card'], sheet: () => [v.done, 0.7, 'the result'], cards: () => [shown(v.list), 0.6, 'the last card'], counter: () => [v.t, 0.8, 'the number'], price: () => [v.t, 0.8, 'the number'],
    hub: () => [shown(v.around), 0.5, 'the last tile'], flow: () => [last(v.steps.map((x) => x.said)), 0.5, 'the last step'], ring: () => [shown(v.items), 0.5, 'the last thing'], cluster: () => [shown(v.items), 0.5, 'the last thing'], files: () => [shown(v.names), 0.5, 'the last file'],
    timeline: () => [shown(v.list), 0.6, 'the last of them'], trend: () => [last(v.points.map((x) => x.t)), 0.8, 'the last point'], compare: () => [last(v.rows.map((x) => x.t)), 0.7, 'the last row'], guess: () => [v.t, 0.9, 'the word that is taken'], call: () => [v.end, 0.5, 'the end of the call'],
    collect: () => [last(v.fly) + 0.5, 0.5, 'the last thing that flies in'], belt: () => [last(v.at) + 0.16, 0.5, 'the last stamp'], guard: () => [v.breaks ?? v.t, 0.8, 'what happens at the shield'], stream: () => [shown(v.to), 0.8, 'the last one it reaches'], trail: () => [shown(v.steps), 0.7, 'the last step'],
    scan: () => [v.t, 0.8, 'what the magnifier finds'], clock: () => [v.t, 0.8, 'the clock'], pick: () => [v.t < Infinity ? v.t : shown(v.items), 0.9, 'the choice'], weigh: () => [v.t, 0.9, 'the side that goes down'], wipe: () => [v.t + 0.75, 0.9, 'the second picture'], develop: () => [last(v.steps.map((x) => x.t)), 0.9, 'the last step of the picture'], race: () => [v.t, 0.8, 'the finish'],
    network: () => [v.t, 0.8, 'what comes out'], becomes: () => [v.t, 0.9, 'what it turned into'], pile: () => [v.clear === undefined ? v.t : v.clear + 0.4, 0.6, 'the pile'], night: () => [v.morning, 0.8, 'the morning'], work: () => [v.done ?? NaN, 0.6, 'the tick'],
    slab: () => [last((v.facts ?? []).map(([, , t]) => t)), 0.6, 'the last fact'], bars: () => [last(v.rows.map((x) => x.t)), 0.8, 'the last bar'], site: () => [last([v.type, v.color, v.layout, ...v.copies]), 0.8, 'the last change'], swap: () => [v.next, 0.7, 'the new one'], chat: () => [last(v.list.map((x) => x.t)), /\.(png|jpe?g|webp)$/i.test(v.list.at(-1).text) ? 1.4 : 0.6, 'the last message'], song: () => [v.t, 2.2, 'the song'], pendant: () => [v.t, 0.5, 'what the chapter is about'],
  }[v?.kind]?.() ?? [];
}
/** What a sentence is about, by the words that give it away, and the picture that plays it. c.w: that word, c.who: who works here (the mascot in a video about
 *  Claude, else a robot), c.things: what the sentence names that can be drawn, [[mark, word]]. In this order: the particular before the general. */
const PLAYS = [
  [/^(numpuk|menumpuk|bertumpuk|tumpukan|kebanyakan|kebanjiran|banjir|spam|menggunung|berantakan|flood\w*|overload\w*)$/, (c) => `pile('${c.one ?? 'envelope'}', { when: ${c.w} })`],
  [/^(bocor|dicuri|diretas|dibobol|leak\w*|hacked|stolen)$/, (c) => `guard(['${c.one ?? 'database'}'], { from: 'hacker', breaks: ${c.w} })`],
  [/^(aman|amankan|privasi|akses|lindungi|melindungi|dijaga|safe|secure|privacy|access|protect\w*)$/, (c) => `guard(['${c.one ?? 'database'}'], { from: '${c.claude ? 'clawd' : 'robot'}', when: ${c.w} })`],
  [/^(malam|malamnya|semalam|semalaman|tidur|overnight|night|sleep\w*)$/, (c) => `night('${c.who}'${c.morning ? `, { morning: ${c.morning} }` : ''})`],
  [/^(bug|bugnya|error|errornya|salahnya|kesalahan|mistakes?)$/, (c) => `scan('${c.claude ? 'code' : 'text'}', { finds: ['bug', ${c.w}] })`],
  [/^(cek|dicek|ngecek|periksa|diperiksa|cari|dicari|mencari|temukan|teliti|riset|baca|dibaca|membaca|check|search|find|read|review|scan)$/, (c) => `scan('text', { when: ${c.w} })`],
  [/^(pilih|memilih|dipilih|mana|choose|pick|which)$/, (c) => (c.things.length > 2 ? `pick([${c.list(5)}])` : `pick(['text:<pilihan 1>', 'text:<pilihan 2>', 'text:<pilihan 3>'], { take: 'text:<pilihan 2>', when: ${c.w} })`)],
  [/^(berulang|berulangulang|otomatis|rutin|rutinitas|membosankan|repeat\w*|automatic\w*|routine|boring)$/, (c) => (c.things.length > 1 ? `belt([${c.list(5)}], { who: '${c.robot}' })` : `belt(['spreadsheet', 'envelope', 'document'], { who: '${c.robot}', when: ${c.w} })`)],
  [/^(jam|menit|detik|waktu|waktunya|seharian|hours?|minutes?|seconds?|time)$/, (c) => `clock({ when: ${c.w} })`],
  [/^(simpan|kumpulkan|masukkan|masukin|catat|gabungkan|satukan|serahkan|titip|titipkan|gather|collect|save|store)$/, (c) => (c.things.length ? `collect([${c.list(5)}], '${/^(serahkan|titip)/.test(c.key) ? c.robot : 'folder'}')` : `collect(['document', 'envelope', 'spreadsheet'], '${/^(serahkan|titip)/.test(c.key) ? c.robot : 'folder'}', { when: ${c.w} })`)],
  [/^(nyambung|sambungkan|menyambung|hubungkan|terhubung|kirim|dikirim|ambil|sinkron|connect\w*|send|sent|sync\w*)$/, (c) => (/\b(ke|to)\s+(ai|chatgpt|claude|robot|dia)\b/i.test(c.text) ? `stream('people', ['${c.robot}'], { carry: ['${c.one ?? 'document'}'] })` : `stream('${c.robot}', ['${c.one ?? 'phone'}'], { carry: ['document', 'envelope'] })`)],
  [/^(berubah|ubah|ganti|diganti|menjadi|become\w*|turns?|changes?)$/, (c) => (c.things.length > 1 ? `becomes('${c.things[0][0]}', '${c.things[1][0]}', { when: '${c.things[1][1]}' })` : `becomes('text:<sebelumnya>', 'text:<sesudahnya>', { when: ${c.w} })`)],
  [/^(belajar|mikir|berpikir|memikirkan|model|dilatih|paham|mengerti|menalar|learn\w*|think\w*|trained|training|understands?)$/, (c) => `network({ in: 'text:<yang masuk>', out: 'text:<yang keluar>', when: ${c.w} })`],
  [/^(cepat|duluan|ngebut|kalah|menang|tercepat|fast\w*|ahead|quick\w*)$/, (c) => `race([['${c.robot}', '<yang duluan>'], ['people', '<yang tertinggal>']], { wins: 0, when: ${c.w} })`],
  [/^(lebih|daripada|dibanding|dibandingkan|sepadan|penting|terpenting|better|than|worth|important)$/, (c) => `weigh('text:<yang satu>', 'text:<yang lebih berat>', { heavy: 'right', when: ${c.w} })`],
  [/^(kerja|bekerja|kerjain|kerjakan|mengerjakan|ngoding|coding|bikin|buat|buatkan|bikinkan|nulis|menulis|membuat|works?|working|writes?|writing|builds?|codes?|makes?)$/, (c) => `work('${c.who}', { makes: '${c.claude || /cod|ngod/.test(c.key) ? 'code' : 'text'}' })`],
];
/** A picture for a sentence that has none, or only a thing: a call to copy, with a word of the sentence, whose blanks < > are to be filled in. A picture in which
 *  something happens where the words name an action. things: what of it can be drawn, [[mark, word]]; claude: the video is about Claude; not: kinds that are used up. */
export function propose(text, { things = [], claude = false, not = [] } = {}) {
  const all = String(text).trim().split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')).filter(Boolean), line = String(text).replace(/[.?!]+\s*$/, '');
  const quote = (s) => `'${s.replaceAll("'", "\\'")}'`, small = (w) => /^(yang|the|a|di|ke|dari|pilih|pakai|cuma|in|on|to|dan|and|kasih|dia)$/i.test(w), title = (s) => { const t = s.trim().split(/\s+/).slice(-3); while (t.length > 1 && small(t[0])) t.shift(); const u = t.join(' ').replace(/[.,:;?!]+$/, ''); return u[0].toUpperCase() + u.slice(1); };
  const morning = all.find((w) => /^(pagi|paginya|subuh|morning)$/i.test(w)), who = claude ? 'clawd-typing' : 'robot', robot = claude ? 'clawd' : 'robot';
  const other = /(?:^|\s)(?:jangan|bukan|not|don't|stop)\s+(.+?)[,.;]?\s+(?:tapi|tetapi|melainkan|pilih|pakai|but|use|instead)\s+(.+)$/i.exec(line), long = all.filter((w) => !/^(kalau|karena|supaya|sebelum|setelah|sudah|tinggal|tetap|sekarang|kalian|kamu|yang|because|before|after)$/i.test(w)).reduce((a, b) => (b.length > a.length ? b : a), '') || all[0];
  if (other && !not.includes('weigh')) return `weigh(${quote(`text:${title(other[1])}`)}, ${quote(`text:${title(other[2])}`)}, { heavy: 'right', when: ${quote((other[2].split(/\s+/).find((w) => !small(w)) ?? other[2].split(/\s+/)[0]).replace(/[^\p{L}\p{N}-]+/gu, ''))} })`;
  // "minta tiga hal: keputusan, tugas, dan tenggat": what is named after the colon is what is seen
  const listed = (from) => { const parts = from.split(/[,:]\s*(?:dan|and|atau|or)?\s*|\s+(?:dan|and)\s+/i).filter((s) => s.trim() && s.trim().split(/\s+/).length < 4); return parts.length > 2 && parts.length < 6 && !not.includes('collect') ? `collect([${parts.map((s) => { const words = s.trim().split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}-]+/gu, '')); return `['text:${title(s).replaceAll("'", "\\'")}', ${quote(words.find((w) => !small(w)) ?? words[0])}]`; }).join(', ')}], '${robot}')` : null; };
  const named = /:/.test(line) && listed(line.slice(line.lastIndexOf(':') + 1)); if (named) return named;
  const played = (list) => { for (const [words, play] of list) {
    const hit = all.find((w, i) => words.test(plain(w)) && !(i === 0 && /^jadi$/i.test(w)));
    if (!hit) continue;
    const code = play({ w: quote(hit), key: plain(hit), text: line, who, robot, claude, morning: morning && quote(morning), things, one: things[0]?.[0], list: (n) => things.slice(0, n).map(([m, w]) => `['${m}', ${quote(w)}]`).join(', ') });
    if (!not.includes(/^\w+/.exec(code)[0])) return code;
  } return null; };
  const first = played(PLAYS.slice(0, -1)); if (first) return first;
  const list = listed(line); if (list) return list;
  const works = played(PLAYS.slice(-1)); if (works) return works;
  if (/^(minta|suruh|tulis|ketik|tanya|tanyakan|bilang|ask|tell|write|type)$/i.test(all[0])) return `prompt('<the words that are typed>', { when: ${quote(all[0])} })`;
  return `becomes('text:<how it was>', 'text:<how it is then>', { when: ${quote(long)} })`;
}
const saidIn = (sc) => sc.units.map((u) => u.spoken).join(' ');
/** A plate that only holds words. Two pictures beside each other, or a picture as an answer, are what it is about. */
export const isPlate = (sc) => PLATES.includes(sc.show?.kind) && !(sc.show.kind === 'versus' && sc.show.before.picture) && !(sc.show.kind === 'chat' && sc.show.list.some((m) => /\.(png|jpe?g|webp)$/i.test(m.text ?? m[1])));
const THINGS = 0.33, SECRET = 3.6, STILL = 3.5, EMPTY = 1.2, isMovie = (f) => /\.(mp4|mov|m4v|webm)$/i.test(f);
function rules(scenes, drawn = {}) {
  const out = [], idle = scenes.filter(bare), most = Math.ceil(scenes.length / 8), names = (list) => list.map((sc) => `"${sc.id}"`).join(', ');
  const claude = JSON.stringify(scenes.map((sc) => sc.show ?? 0)).includes('"claw') || scenes.some((sc) => /\bclaude\b/i.test(saidIn(sc))), play = (sc, not) => `\n  For "${sc.id}": ${propose(saidIn(sc), { claude, not, things: drawn[sc.id] })}`;
  const instead = 'Play what the sentence says: work, scan, collect, belt, guard, stream, trail, night, clock, pick, weigh, race, network, becomes, pile, or a real screen.';
  // a white plate with words on it says the sentence a second time. The references: 6% of the time, and never two after each other
  const plates = scenes.filter(isPlate), room = Math.max(1, Math.floor(scenes.length / 6));
  if (plates.length > room) out.push(`${plates.length} scenes are plates with words on them (${names(plates)}); ${scenes.length} scenes may have ${room}. ${instead}${plates.slice(room).slice(0, 4).map((sc) => play(sc)).join('')}`);
  else scenes.forEach((sc, i) => { if (i && isPlate(sc) && isPlate(scenes[i - 1])) out.push(`scenes ${names([scenes[i - 1], sc])}: two plates with words after each other. ${instead}${play(sc)}`); });
  const acting = scenes.filter((sc) => ACTING.includes(sc.show?.kind) || sc.show?.kind === 'draw'), few = Math.ceil(scenes.filter((sc) => sc.show?.kind !== 'pendant').length / 4);
  if (scenes.length >= 6 && acting.length < few) out.push(`something happens in ${acting.length} of ${scenes.length} scenes, ${few} is the least (${ACTING.join(', ')}). In the others things only appear.${scenes.filter((sc) => !ACTING.includes(sc.show?.kind) && !['slab', 'pendant'].includes(sc.show?.kind)).slice(0, 4).map((sc) => play(sc)).join('')}`);
  for (const kind of ACTING) { const same = acting.filter((sc) => sc.show.kind === kind), most_ = scenes.length > 18 ? 3 : 2; if (same.length > most_) out.push(`${kind} is played ${same.length} times (${names(same)}), ${most_} is the most: the third time nobody looks. Take another one.${play(same.at(-1), [kind])}`); }
  scenes.forEach((sc, i) => { if (i && ACTING.includes(sc.show?.kind) && scenes[i - 1].show?.kind === sc.show.kind) out.push(`scenes ${names([scenes[i - 1], sc])}: ${sc.show.kind} twice in a row. Let one scene hold both sentences (---), or play the second one another way.${play(sc, [sc.show.kind])}`); });
  if (idle.length > most) out.push(`${idle.length} scenes only have a thing standing there (${names(idle)}); ${scenes.length} scenes may have ${most}. ${instead}${idle.slice(-3).map((sc) => play(sc)).join('')}`);
  // the references: at most 31% of a video is things and mascots, nothing stays a secret longer than 3.4 s, and on a page something moves or is marked
  const all = scenes.at(-1).end - scenes[0].start, things = scenes.filter((sc) => ['object', 'tile'].includes(sc.show?.kind)).reduce((s, sc) => s + sc.end - sc.start, 0);
  if (scenes.length >= 6 && things > all * THINGS) out.push(`things and mascots fill ${Math.round((100 * things) / all)}% of the video, ${THINGS * 100}% is the most (${names(scenes.filter((sc) => ['object', 'tile'].includes(sc.show?.kind)))}). ${instead}`);
  for (const { id, show: v, start, end } of scenes) {
    const list = v && (v.around ?? v.names ?? (v.kind === 'object' ? null : v.items) ?? (['cards', 'timeline'].includes(v.kind) ? v.list : v.kind === 'flow' ? v.steps : null)), clear = list ? Math.min(end, ...list.map((i) => i.reveal ?? i.t)) : start;
    if (clear - start > SECRET) out.push(`scene "${id}": nothing is clear for ${(clear - start).toFixed(1)} s, ${SECRET} s is the most. Name one of them earlier, or let the sentence go on over the next picture.`);
    if (v?.kind === 'slab' && v.file && !v.select && !v.clip) {
      const at = [start, ...(v.focus ?? []).map(([, t]) => t), ...(v.zoom ?? []).map(([t]) => t), ...(v.click ? [v.click[0]] : []), ...(v.crack ? [v.crack] : []), end].sort((a, b) => a - b), still = Math.max(...at.slice(1).map((t, i) => t - at[i]));
      if (still > STILL && !isMovie(v.file)) out.push(`scene "${id}": the page stands still for ${still.toFixed(1)} s and nothing on it is marked, so nobody knows where to read. Mark the words that prove the sentence: select: [['words on it', 'kata']], move on to a second spot with focus, or divide the scene.`);
    }
  }
  // a list that goes on ends with all of its points clear
  const goes = new Map(scenes.filter((sc) => ['cards', 'timeline'].includes(sc.show?.kind) && sc.show.done !== undefined).map((sc) => [JSON.stringify(sc.show.list.map((x) => x.title)), sc]));
  for (const { id, show: v } of goes.values()) { const never = v.list.filter((x) => x.reveal === Infinity).map((x) => `"${x.title}"`); if (never.length) out.push(`scene "${id}": ${never.join(', ')} stay${never.length > 1 ? '' : 's'} blurred for good, the list ends here. done says how many were named in the scenes before; without done all of them are there.`); }
  // what the picture says is not written beside it as well
  for (const { id, show: v, pages } of scenes) {
    const shown = pages.flatMap((p) => [...p.above, ...p.below]).flatMap((b) => b.units.flatMap((u) => u.words)).filter((w) => !w.hidden).map((w) => plain(w.text)).filter(Boolean);
    if (v?.kind === 'prompt' && shown.length > 2 && shown.filter((w) => plain(v.text).includes(w)).length > shown.length * 0.6) out.push(`scene "${id}": what is typed in the prompt also stands under it. Put those words in ( ).`);
    if ((v?.kind === 'counter' || v?.kind === 'price') && shown.some((_, i) => [1, 2, 3].some((n) => shown.slice(i, i + n).join('') === plain(v.to)))) out.push(`scene "${id}": "${v.to}" stands on the picture and in the text. Put it in ( ): (${v.to}).`);
  }
  // the screen has no full stops: two sentences in one text run into each other, "Claude tetap kerja Caranya gampang"
  for (const { id, pages } of scenes) for (const p of pages) for (const side of [p.above, p.below]) {
    const words = side.filter((b) => b.type === 'text').flatMap((b) => b.units.flatMap((u) => u.words.map((w, k) => ({ text: w.text, hidden: w.hidden, ends: k === u.words.length - 1 && /[.?!]["')\]*_]*$/.test(u.spoken.trim()) })))), at = words.findIndex((w, i) => w.ends && !w.hidden && words.slice(i + 1).some((x) => !x.hidden));
    if (at >= 0) { const next = words.slice(at + 1).find((x) => !x.hidden).text; out.push(`scene "${id}": "${words[at].text}" ends a sentence and "${next}" begins the next, but full stops are not shown, so they would be read as one. Put --- on a line of its own between them, or make two scenes of it.`); }
  }
  // an empty box is nothing to look at
  for (const { id, show: v, start } of scenes) if (v?.kind === 'prompt' && v.keys[0] - start > EMPTY) out.push(`scene "${id}": the prompt box is empty for ${(v.keys[0] - start).toFixed(1)} s, ${EMPTY} s is the most. ${v.when !== undefined ? 'Leave `when` out: it types from the start of the scene, or along with the voice' : 'The voice says these words late. Give `when` the first word of the scene, or let the words before them go with the scene before'}.`);
  // the same spot of the same page a second time tells nothing new
  const spots = new Map();
  for (const { id, show: v } of scenes) if (v?.kind === 'slab' && v.file && (v.focus || v.select || v.zoom)) {
    const spot = JSON.stringify([v.file, (v.focus ?? []).map(([w]) => w), (v.select ?? []).map(([w]) => w), (v.zoom ?? []).map(([, ...to]) => to)]);
    if (spots.has(spot)) out.push(`scene "${id}": shows the same spot of the same page as "${spots.get(spot)}". Show what proves this sentence, or another kind of picture.`); else spots.set(spot, id);
  }
  // the point of a picture has to stand long enough to be taken in
  for (const { id, show, end } of scenes) {
    const [t, need, what] = pointOf(show);
    if (Number.isFinite(t) && end - t < need - 0.05) out.push(`scene "${id}": ${what} stands for only ${Math.max(0, end - t).toFixed(1)} s before the cut, it needs ${need} s. Let it come on an earlier word, or let the scene hold more of the sentence.`);
  }
  scenes.forEach((sc, i) => { if (i && bare(sc) && bare(scenes[i - 1])) out.push(`scenes ${names([scenes[i - 1], sc])}: two in a row that explain nothing. ${instead}${play(sc)}`); });
  return out;
}

/* ------------------------------------------------------------ advice: true problems of rhythm and reading */

function look(scenes, data) {
  const out = [], say = (sc, text) => out.push(`scene "${sc.id}": ${text}`);
  for (const sc of scenes) {
    const long = sc.end - sc.start;
    for (const p of sc.pages) {
      const n = [...p.above, ...p.below].flatMap((b) => b.units.flatMap((u) => u.words)).filter((w) => !w.hidden).length;
      if (n > 16) say(sc, `${n} words on one screen; 16 is the most that reads. Start a new page with --- or split the scene.`);
    }
    if (long < 1.3 && scenes.length > 1) say(sc, `only ${long.toFixed(1)} s on screen, the references stay 1.4 s and more. Join it with its neighbour.`);
    const points = sc.pages.flatMap((p) => [...p.above, ...p.below]).filter((b) => b.type === 'bullet').length;
    if (long > (points > 1 ? 9 : 6) && sc.pages.length < 2) say(sc, `${long.toFixed(1)} s on one picture. Split it, or change the text with ---.`);
    if (!sc.show && !sc.pages.length) say(sc, 'nothing on screen.');
    const things = sc.show?.steps?.slice(0, 1) ?? sc.show?.items ?? [], blurred = sc.show?.secret === undefined && things.length ? Math.min(...things.map((x) => x.reveal ?? 0)) - sc.start : 0;
    if (blurred > 1.6) say(sc, `only a blurred thing is on screen for ${blurred.toFixed(1)} s. Let it clear up on an earlier word (when).`);
    if (sc.show?.kind === 'pendant' && /^text:\d+$/.test(sc.show.item)) say(sc, 'the tile only repeats the number that is said. Hang the thing this chapter is about there: its logo, or an object.');
  }
  const bare = scenes.filter((sc) => !sc.show).reduce((s, sc) => s + sc.end - sc.start, 0), dur = scenes.at(-1).end;
  if (scenes.length > 3 && bare > dur * 0.25) out.push(`${Math.round((bare / dur) * 100)}% of the video is only text; the references stay near 10%. Give more scenes a picture.`);
  const shown = JSON.stringify(scenes.map((sc) => [sc.show, sc.corners, sc.ghost]));
  for (const [id, b] of Object.entries(data.brands ?? {})) if (b.said && !shown.includes(`"${id}"`) && !(/^claude/.test(id) && shown.includes('"clawd'))) out.push(`${b.title} is named but its logo is never shown.`);
  return out;
}
