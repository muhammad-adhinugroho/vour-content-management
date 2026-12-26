// The pictures of Life and how they are called from comp/scenes.js. They only describe; visuals.js draws them.
// A moment is a word of the scene: 'HP', 'HP#2' the second time it is said, 'HP+0.3' a little later. Never a number of seconds.

/** The thing that is said, large and in the middle: thing('hp', {when: 'HP'}). It is there from the cut and acts on its word.
 *  A clock shows the time that is said: thing('jam', {when: 'jam', clock: '02:00'}), its hands run up to it.
 *  act: 'nudge' (default) · 'drop' it falls into place · 'shake' · 'lift' · 'sink' · 'shrink' it gets less. `kit` lists them.
 *  mark: what happens to it, on a word: ['dust', 'berdebu'] · 'cross' (bukan, jangan, gagal) · 'check' (selesai, boleh) · 'crack' (rusak) ·
 *  'sweat' (capek, panas) · 'zzz' (tidur) · 'question' (lupa, bingung). It has to be said.
 *  A calendar fills its days: thing('kalender', {when: 'hari', days: ['cross', 2, 'dua']}), or ['check', 'all', 'tiap'] for every day. */
export const thing = (id, o = {}) => ({ kind: 'thing', id, ...o });
/** Somebody who does or goes through what the sentence says: person('susah-tidur'). The pose has to mean the sentence; `kit`
 *  lists what each one stands for. act: 'breathe' (default) · 'restless' · 'sink' · 'climb' · 'sway' · when: the word it acts on. mark: as
 *  for a thing: person('rebahan', {mark: ['cross', 'bukan']}) is "kamu bukan malas". */
export const person = (id, o = {}) => ({ kind: 'person', id, ...o });
/** Dashed boxes that the pointer draws, one after another, each on its word: boxes([['Di luar kamar', 'luar'], ['Matikan', 'matikan']]),
 *  1 to 4. For short answers, steps, before and after: things that are read, not seen. id: the thing or person it is about stands over
 *  them: boxes([['tiap hari', 'tiap']], {id: 'gosok-gigi'}). */
export const boxes = (list, o = {}) => ({ kind: 'boxes', list, ...o });
/** Several things one sentence names, each with its own picture, one after another down the whole page: chain([['lari', 'Lari pagi', 'lari'],
 *  ['menabung', 'nabung', 'nabung'], ['tidur', 'tidur lebih cepat', 'tidur']]): picture, label, word; 2 to 4, and a mark as the fourth part when
 *  something happens to it. The labels say it: put what is spoken in ( ). */
export const chain = (list, o = {}) => ({ kind: 'chain', list, ...o });
/** One thing or person from several sides: whole first, then the camera moves in on the side that is named, at the end whole again with all
 *  labels. close('hp', [['left', 'Layar terang', 'layar'], ['right', 'Notifikasi', 'notifikasi']]): side ('left', 'right', 'top', 'bottom'),
 *  label, word; 1 to 3. The labels say it: from the first of these words on, put what is spoken in ( ). */
export const close = (id, list, o = {}) => ({ kind: 'close', id, list, ...o });
/** A subject with everything that belongs to it round it, one more on each word: map('bantal', [{title: 'HP'}, {title: 'Kopi sore', text:
 *  'jam empat', when: 'kopi'}]), 2 to 5. For a list that goes on through the video: the same call in every scene with done: 1, done: 2 ...,
 *  how many were named before. */
export const map = (id, list, o = {}) => ({ kind: 'map', id, list, ...o });
/** A thing or person, large, under a list: points('susah-tidur') and in say up to four lines that start with *. Has every line a picture of its
 *  own, take chain. */
export const points = (id, o = {}) => ({ kind: 'points', id, ...o });
/** A number that is said, as large as the screen allows; it counts up and arrives with its word: amount('7,1%', {when: 'tujuh'}).
 *  from: '5 jam' when it was another one before. id: who or what the number is about stands under it: amount('5 kilo', {when: 'lima', id:
 *  'lari'}). Put the spoken number in ( ), it stands here already. */
export const amount = (to, o = {}) => ({ kind: 'amount', to: String(to), ...o });
/** A number that rises or falls: a black ribbon that runs from one to the next, each on its word. ribbon([['2026', 2.2, 'dua'],
 *  ['2027', 3, 'tiga']], {unit: ' juta'}), 2 to 5. Only numbers that are said or attached. before: 'Rp ' for what stands in front. */
export const ribbon = (points, o = {}) => ({ kind: 'ribbon', points, ...o });
/** A picture or recording the user attached, in black and white: photo('pasar.jpg'). source and date stand under it in dashed boxes when
 *  they are known: said, or written in the user's notes. from: the second a recording starts at. */
export const photo = (file, o = {}) => ({ kind: 'photo', file, ...o });

/** A clipping: the headline as it stands on the page the user attached, in black and white, with where it is from and from when. The camera
 *  then moves in on the words that prove the sentence. clip('page.jpg', {title: 'words of the headline', proof: ['naik 7,1%', 'tujuh']}).
 *  quote: 'words of a passage' instead of title cuts out a passage of the text. source and date come from the page by themselves; write
 *  them only when the page does not say them and the voice does. */
export const clip = (file, o = {}) => ({ kind: 'clip', file, ...o });

/* ------------------------------------------------------------ times, sizes and sounds of each picture (no page needed) */

/** How long a thing is seen whole before the camera moves in on it, in seconds. */
const WHOLE = 0.8, SIDES = ['left', 'right', 'top', 'bottom'];
/** The moment of something that is revealed: its word, or else when the voice says one of its names. There is no usual moment: what has no
 *  word would be seen before its turn. */
function due(word, c, what, names, how) {
  if (typeof word === 'number') throw new Error(`${word} is not a word. ${what} follows the voice: give it the word it belongs to.`);
  const t = word === undefined ? names.map((n) => c.guess(n)).find((x) => x !== null) ?? null : c.at(word);
  if (t === null) throw new Error(`${what} has no word, so it would be seen before the voice comes to it. Give it one: ${how}.`);
  return t;
}
const pair = (x) => (Array.isArray(x) ? x : [x]);
/** Things with a dial. Their hands are drawn, so that they never show a time nobody said. */
export const DIALS = ['jam'];
const minutes = (s) => { const [, h, m] = /^([01]?\d|2[0-3])[:.]([0-5]\d)$/.exec(String(s)) ?? []; return h === undefined ? null : Number(h) * 60 + Number(m); };
const ACTS = { thing: ['nudge', 'drop', 'shake', 'lift', 'sink', 'shrink'], person: ['breathe', 'restless', 'sink', 'climb', 'sway'] };
/** What every figure and thing has: it is there from the cut, and what happens to it happens on a word. */
const acting = (v, c, usual) => {
  const [act, w] = pair(v.act ?? usual), out = { ...v, t: c.start - 1, act: { how: act, t: c.at_(w ?? v.when) } };
  if (v.mark) { const [how, on] = pair(v.mark); out.mark = { how, t: on === undefined ? out.act.t : c.at(on), word: on ?? null }; }
  if (v.days) { const [how, n, on] = v.days; out.days = { how, n: n === 'all' ? 35 : n, all: n === 'all', t: on === undefined ? out.act.t : c.at(on) }; }
  return out;
};
/** What can be drawn on a picture, and the words it stands for: a mark nobody says is a riddle. */
export const MARKS = {
  cross: 'bukan jangan stop berhenti gagal salah nggak enggak gak tidak tanpa batal dilarang ditolak lupa bolos not never no stop wrong failed',
  check: 'selesai beres berhasil boleh wajar cukup aman bisa mulai sudah oke lulus lunas done okay fine success',
  dust: 'debu berdebu usang nganggur lama dusty dust',
  crack: 'retak pecah rusak jebol hancur patah gagal broken cracked',
  sweat: 'keringat berkeringat capek lelah panas pegal lari gerah ngos-ngosan tegang takut cemas sweat tired nervous',
  zzz: 'tidur ngantuk mengantuk ketiduran nyenyak istirahat sleep asleep tired',
  question: 'bingung lupa apa kenapa mengapa gimana bagaimana mana kapan siapa why what how which forgot',
};
const marked = (m) => { const [how, on] = pair(m); return MARKS[how] === undefined ? `there is no mark "${how}". There are: ${Object.keys(MARKS).join(', ')}. With its word: mark: ['cross', 'bukan'].` : on !== undefined && typeof on !== 'string' ? `a mark comes on a word: mark: ['${how}', 'kata'].` : null; };
const dated = (v) => (v.days === undefined ? null : v.id !== 'kalender' ? "only the calendar has days: thing('kalender', { days: ['cross', 2, 'dua'] })." : !Array.isArray(v.days) || !['cross', 'check'].includes(v.days[0]) || !(v.days[1] === 'all' || (Number.isInteger(v.days[1]) && v.days[1] > 0 && v.days[1] < 36)) ? "days is how, how many, and the word: days: ['cross', 2, 'dua'] or ['check', 'all', 'tiap']." : null);

/**
 * Per picture: time(v, c) turns its words into seconds; needs(v) names what the build has to stage; size(v, stock) is the room it
 * takes; sounds(v) what is heard: [when, which, until]; under: false when the text stands over it; last(v) the last thing it shows and how long that has to
 * stand; clear(v): from when on no text may stand over it; leaves(v, t): whether it may run off the page then, moments(v): when that is
 * looked at; splits: its text stands round it, in the order it is said; options and check(v): how it may be written.
 */
export const KINDS = {
  thing: {
    options: ['when', 'act', 'h', 'clock', 'mark', 'days'],
    time: (v, c) => ({ ...acting(v, c, 'nudge'), ...(v.clock ? { clock: minutes(v.clock) } : {}) }),
    needs: (v) => ({ things: [v.id] }),
    size: (v, stock) => fit(stock.things[v.id], 880, v.h ?? 860),
    sounds: (v) => [[v.act.t, { drop: 'drop', shake: 'shake' }[v.act.how] ?? 'nudge'], ...heard(v)],
    last: (v) => (v.days ? [v.days.t + Math.min(1.5, 0.16 * v.days.n), 0.5, 'the days'] : v.mark ? [v.mark.t, 0.8, 'the mark'] : []),
    check: (v) => act(v, 'thing') ?? (v.mark === undefined ? null : marked(v.mark)) ?? dated(v) ?? (DIALS.includes(v.id) ? (v.clock === undefined ? `which time does the clock show? Write the one that is said: clock: '02:00'. Is no time said, then "${v.id}" would show one nobody meant: take another picture.` : minutes(v.clock) === null ? `clock is written as '02:00', not '${v.clock}'.` : null) : v.clock !== undefined ? `only a clock has a time: ${DIALS.join(', ')}.` : null),
  },
  person: {
    options: ['when', 'act', 'h', 'mark'], under: false,
    time: (v, c) => acting(v, c, 'breathe'),
    needs: (v) => ({ figures: [v.id] }),
    size: (v, stock) => fit(stock.figures[v.id], 950, v.h ?? 1150),
    sounds: (v) => heard(v),
    last: (v) => (v.mark ? [v.mark.t, 0.8, 'the mark'] : []),
    check: (v) => act(v, 'person') ?? (v.mark === undefined ? null : marked(v.mark)),
  },
  close: {
    options: [], under: false,
    time(v, c) {
      const list = v.list.map(([side, label, w]) => ({ side, label, t: due(w, c, `the label "${label}"`, [label], `['${side}', '${label}', 'kata']`) }));
      // the camera waits until the last word over the thing has been read
      const said = list[0].t, read = Math.max(0, ...c.seen.filter((t) => t < said - 1e-3)); list[0].t = Math.max(said, Math.min(said + 0.6, read + 0.85));
      const whole = list[0].t - c.start, last = list.at(-1).t, back = Math.min(c.end - 1.45, last + 1.5);
      if (whole < WHOLE) throw new Error(`"${v.id}" is seen whole for ${Math.max(0, whole).toFixed(1)} s before the camera moves in, ${WHOLE} s is the least. Let the scene begin with the words before "${v.list[0][2] ?? v.list[0][1]}".`);
      if (back - last < 0.7) throw new Error(`"${v.id}" is not whole again at the end: "${list.at(-1).label}" comes too late. Take fewer labels, or let the scene go on with the next words.`);
      const near = list.findIndex((x, i) => i && x.t - list[i - 1].t < 1.1); if (near > 0) throw new Error(`"${list[near - 1].label}" and "${list[near].label}" follow each other too fast for the camera: 1.1 s between their words is the least. Take one of them, or words further apart.`);
      return { ...v, t: c.start - 1, list, back };
    },
    needs: (v) => ({ either: [v.id] }),
    size: () => ({ w: 1080, h: 1260 }),
    sounds: (v) => [...v.list.map((x) => [x.t, 'move']), [v.back, 'move']],
    clear: (v) => v.list[0].t - 0.3, leaves: (v, t) => t > v.list[0].t - 0.52 && t < v.back + 0.12, moments: (v) => v.list.map((x) => x.t + 0.65),
    check: (v) => (!Array.isArray(v.list) || v.list.length < 1 || v.list.length > 3 || v.list.some((x) => !Array.isArray(x) || !SIDES.includes(x[0]) || typeof x[1] !== 'string') ? `close needs 1 to 3 labels, each ['left', 'Layar terang', 'layar']: a side (${SIDES.join(', ')}), a label, the word it belongs to.` : v.list.find((x) => x[1].length > 30) ? `the label "${v.list.find((x) => x[1].length > 30)[1]}" is too long to stand beside a thing: 30 letters at the most.` : null),
  },
  map: {
    options: ['done'], under: false,
    time(v, c) {
      const done = v.done ?? 0, moment = (x) => { const w = String(x.when ?? x.title); if (!/[#+][\d.]+$/.test(w)) return c.guess(w); try { return c.at(w); } catch { return null; } }, list = v.list.map((x, i) => ({ ...x, t: i < done ? c.start - 1 : moment(x) ?? Infinity }));      // what is not said here comes in a later scene
      if (!list.slice(done).some((x) => x.t < Infinity) && done < list.length) throw new Error(`none of them is named here: ${list.slice(done).map((x) => `"${x.title}"`).join(', ')}. Give the one this scene is about its word: { title: '${list[done].title}', when: 'kata' }.`);
      return { ...v, t: c.start - 1, list };
    },
    needs: (v) => ({ either: [v.id] }),
    size: (v) => ({ w: 1080, h: v.list.length > 4 ? 1320 : 1240 }),
    sounds: (v) => v.list.filter((x) => Number.isFinite(x.t)).map((x) => [x.t, 'land']),
    last: (v) => [Math.max(...v.list.map((x) => x.t).filter(Number.isFinite)), 0.6, 'the last of them'],
    check: (v) => (!Array.isArray(v.list) || v.list.length < 2 || v.list.length > 5 || v.list.some((x) => typeof x?.title !== 'string') ? "map holds 2 to 5 of them, each { title: 'Kopi sore', text: 'jam empat', when: 'kopi' }." : null),
  },
  points: {
    options: ['act', 'when'], under: false,
    time(v, c) { if (c.point === null) throw new Error("points needs a list: lines in say that start with *, such as\n* HP di kasur\n* kopi sore"); return acting({ ...v, act: v.act ?? 'breathe' }, { ...c, at_: (w) => (w === undefined ? c.point : c.at(w)) }, 'breathe'); },
    needs: (v) => ({ either: [v.id] }),
    size: (v, stock) => fit(stock.things[v.id] ?? stock.figures[v.id], 940, 1060),
    sounds: (v) => heard(v),
    check: (v) => act(v, 'person'),
  },
  amount: {
    options: ['when', 'from', 'id'], under: true, splits: true,
    time: (v, c) => ({ ...v, t: due(v.when, c, `the number "${v.to}"`, [v.to], "{when: 'kata'}") }),
    needs: (v) => (v.id ? { either: [v.id] } : {}),
    size: (v, stock) => { const p = v.id && (stock.things[v.id] ?? stock.figures[v.id]), f = p ? fit(p, 930, 900) : null; return { w: 1000, h: 330 + (f ? 40 + f.h : 0), pic: f }; },
    sounds: (v) => [[v.t - 0.6, 'count', v.t], [v.t, 'land'], ...(v.id ? [[v.t, `thing:${v.id}`]] : [])],
    last: (v) => [v.t, 0.8, 'the number'],
    check: (v) => ([v.to, v.from].find((x) => x !== undefined && !/\d/.test(x)) !== undefined ? `"${[v.to, v.from].find((x) => x !== undefined && !/\d/.test(x))}" has no number in it. amount('7,1%'), amount('Rp 4.559.287').` : null),
  },
  ribbon: {
    options: ['unit', 'before'], under: false,
    time: (v, c) => ({ ...v, points: v.points.map(([name, value, w]) => ({ name: String(name), value, t: due(w, c, `the point "${name}"`, [String(name), String(value)], `['${name}', ${value}, 'kata']`) })) }),
    needs: () => ({}),
    size: () => ({ w: 1080, h: 860 }),
    sounds: (v) => v.points.map((p) => [p.t, 'move']),
    last: (v) => [v.points.at(-1).t, 0.8, 'the last number'],
    check: (v) => (!Array.isArray(v.points) || v.points.length < 2 || v.points.length > 5 ? "ribbon needs 2 to 5 points: ribbon([['2026', 2.2, 'dua'], ['2027', 3, 'tiga']], { unit: ' juta' })" : v.points.find((p) => typeof p?.[1] !== 'number') ? `the second part of a point is a number: ['${v.points.find((p) => typeof p?.[1] !== 'number')?.[0]}', 2.2, 'kata'].` : null),
  },
  photo: {
    options: ['source', 'date', 'from'], under: false,
    time: (v, c) => ({ ...v, t: c.start - 1 }),
    needs: (v) => ({ media: [v.file] }),
    size: (v, stock, media) => { const m = media?.[v.file] ?? { w: 4, h: 3 }, tag = v.source || v.date ? 150 : 0, s = m.h > m.w ? fit(m, 820, 1040) : fit(m, 980, 780); return { w: Math.max(980, s.w), h: s.h + tag, card: s }; },
    sounds: () => [],
    check: (v) => (/\.(png|jpe?g|webp|mp4|mov|m4v|webm)$/i.test(v.file ?? '') ? null : `photo takes a file the user attached: photo('${v.file ? `${String(v.file).replace(/\W+/g, '-')}.jpg` : 'pasar.jpg'}').`),
  },
  clip: {
    options: ['title', 'quote', 'proof', 'source', 'date'], under: false,
    time(v, c) {
      if (!v.proof) return { ...v, t: c.start - 1 };
      const said = due(v.proof[1], c, `the proof "${v.proof[0]}"`, [v.proof[0]], `proof: ['${v.proof[0]}', 'kata']`), near = Math.max(said, c.start + WHOLE + 0.2);
      if (near - said > 0.7) throw new Error(`the clipping is seen whole for ${Math.max(0, said - c.start).toFixed(1)} s before the camera moves in on "${v.proof[0]}", ${WHOLE} s is the least. Let the scene begin with the words before "${v.proof[1] ?? v.proof[0]}".`);
      return { ...v, t: c.start - 1, near };
    },
    needs: (v) => ({ clips: [v.file] }),
    size: (v) => { const cut = v.cut ?? { w: 900, h: 300 }, h = Math.round(Math.min(700, (980 * cut.h) / cut.w)); return { w: 1080, h: Math.max(430, h) + 160, card: { w: Math.round((h * cut.w) / cut.h), h }, room: Math.max(430, h) }; },
    sounds: (v) => (v.near ? [[v.near, 'move'], [v.near + 0.35, 'box']] : []),
    last: (v) => (v.near ? [v.near, 1.1, 'the proof'] : []),
    leaves: (v, t) => v.near !== undefined && t > v.near - 0.5,
    check: (v) => (!v.title === !v.quote ? "a clipping shows a headline or a passage: clip('page.jpg', { title: 'words of the headline' }) or { quote: 'words of the passage' }." : v.proof !== undefined && (!Array.isArray(v.proof) || typeof v.proof[0] !== 'string') ? "proof is the words on the page and the word that is said: proof: ['naik 7,1%', 'tujuh']." : null),
  },
  chain: {
    options: [], under: false,
    time: (v, c) => ({ ...v, t: c.start - 1, list: v.list.map(([id, label, w, m]) => { const t = due(w, c, `the picture "${id}"`, [label], `['${id}', '${label}', 'kata']`); return { id, label, t, ...(m ? { mark: { how: pair(m)[0], t: pair(m)[1] === undefined ? t + 0.3 : c.at(pair(m)[1]) } } : {}) }; }) }),
    needs: (v) => ({ either: v.list.map((x) => x[0] ?? x.id) }),
    size: (v) => ({ w: 1080, h: { 2: 1330, 3: 1470, 4: 1490 }[v.list.length] ?? 1470 }),
    sounds: (v) => v.list.flatMap((x, i) => [...(i ? [[x.t, 'enter']] : []), [x.t, 'land'], [x.t + 0.05, `thing:${x.id}`], ...marks(x.mark)]),
    last: (v) => [v.list.at(-1).t, 0.8, 'the last of them'],
    check: (v) => (!Array.isArray(v.list) || v.list.length < 2 || v.list.length > 4 || v.list.some((x) => !Array.isArray(x) || typeof x[0] !== 'string' || typeof x[1] !== 'string' || !x[1].trim()) ? "chain holds 2 to 4 pictures, each ['lari', 'Lari pagi', 'lari']: the picture, its label, the word it belongs to." : v.list.find((x) => x[1].length > 34) ? `the label "${v.list.find((x) => x[1].length > 34)[1]}" is too long to stand beside a picture: 34 letters at the most.` : v.list.map((x) => (x[3] === undefined ? null : marked(x[3]))).find(Boolean) ?? null),
  },
  boxes: {
    options: ['id'], under: false,
    time: (v, c) => ({ ...v, list: v.list.map((x) => { const [text, w] = pair(x); return { text, t: due(w, c, `the box "${text}"`, [text], `['${text}', 'kata']`) }; }) }),
    needs: (v) => (v.id ? { either: [v.id] } : {}),
    size: (v, stock) => { const p = v.id && (stock.things[v.id] ?? stock.figures[v.id]), f = p ? fit(p, 900, 800) : null, h = v.list.length * BOX + (v.list.length - 1) * 58; return { w: 940, h: h + (f ? f.h + 80 : 0), pic: f }; },
    sounds: (v) => [...v.list.flatMap((x) => [[x.t, 'box'], [x.t + 0.25, 'click']]), ...(v.id ? [[v.list[0].t, `thing:${v.id}`]] : [])],
    last: (v) => [v.list.at(-1).t, 0.8, 'the last box'],
    check: (v) => (!Array.isArray(v.list) || v.list.length < 1 || v.list.length > 4 ? "boxes needs 1 to 4 of them: boxes([['Di luar kamar', 'luar']])" : v.list.some((x) => typeof pair(x)[0] !== 'string' || !pair(x)[0].trim()) ? "a box is a text and its word: ['Di luar kamar', 'luar']" : null),
  },
};
/** What a picture sounds like when its word is said, and what happens to it. */
/** People are silent, and so is what happens to a body: sleep and sweat are seen, not heard. Of a person only the picture comes in; scripts/sounds.json has a line for things alone. */
const SILENT = ['zzz', 'sweat'], marks = (m) => (m && !SILENT.includes(m.how) ? [[m.t, m.how]] : []);
const heard = (v) => [...(v.kind === 'person' ? [] : [[v.act.t, `thing:${v.id}`]]), ...marks(v.mark), ...(v.days ? [[v.days.t, 'day', v.days.t + Math.min(1.5, 0.16 * v.days.n)]] : [])];
const act = (v, kind) => { const [how] = pair(v.act ?? ACTS[kind][0]); return ACTS[kind].includes(how) ? null : `${kind} has no act "${how}". There are: ${ACTS[kind].join(', ')}. With a word of its own: act: ['${ACTS[kind][1]}', 'kata']`; };
/** Largest size inside w x h that keeps the shape of a picture. */
function fit(p, w, h) { if (!p) return { w: h, h }; const k = Math.min(w / p.w, h / p.h); return { w: Math.round(p.w * k), h: Math.round(p.h * k) }; }

/** What the scenes need from the build: {things, figures, media}, each once. kindOf(id): whether a thing or a person has this name. */
export function needs(scenes, kindOf = () => 'things') {
  const out = { things: [], figures: [], media: [], clips: [] };
  for (const { show } of scenes) for (const [k, ids] of Object.entries(show ? KINDS[show.kind]?.needs(show) ?? {} : {})) for (const id of ids) { const to = out[k === 'either' ? kindOf(id) : k]; if (!to.includes(id)) to.push(id); }
  return out;
}

/** How high a dashed box is. */
export const BOX = 176;
const OWN = { thing: ['id'], person: ['id'], chain: ['list'], boxes: ['list'], close: ['id', 'list'], map: ['id', 'list'], points: ['id'], amount: ['to'], ribbon: ['points'], photo: ['file'], clip: ['file'] }, SCENE = ['id', 'say', 'show', 'cut', 'dots', 'framed', 'light'];
/** Everything that is written in a way nobody meant, with how it is written right. */
export function misspelt(scenes) {
  const out = [];
  scenes.forEach((sc, i) => {
    const wrong = (text) => out.push(`scene "${sc?.id ?? i + 1}": ${text}`);
    if (!sc || typeof sc !== 'object') return void wrong('is not a scene. Write { id, say, show }.');
    for (const k of Object.keys(sc)) if (!SCENE.includes(k)) wrong(`a scene has no "${k}". It has: ${SCENE.join(', ')}.`);
    const v = sc.show; if (v === undefined) return;
    const kind = KINDS[v?.kind]; if (!kind) return void wrong(`show is not a picture. The pictures are: ${Object.keys(KINDS).join(', ')}.`);
    for (const k of Object.keys(v)) if (k !== 'kind' && !OWN[v.kind].includes(k) && !kind.options.includes(k)) wrong(`${v.kind} has no "${k}". It has: ${kind.options.join(', ') || 'no options'}.`);
    if (typeof v.when === 'number') wrong(`when is a word that is said, not a number of seconds.`);
    const bad = kind.check?.(v); if (bad) wrong(bad);
  });
  return out;
}
