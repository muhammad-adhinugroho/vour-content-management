// Windows for the user's own material, drawn as page elements so small text stays sharp: code, a terminal, a web page or
// article from a screenshot, a repository card. Shape and timing only: each style sets the --ks-* variables of screen.css.
// Everything shown comes from an attachment or the speaker's words.
import { picture } from './pictures.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const eOut = (x) => 1 - (1 - clamp(x)) ** 3;
const eIO = (x) => { x = clamp(x); return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; };
const el = (parent, cls, css = {}, text = '') => { const d = document.createElement('div'); d.className = cls; Object.assign(d.style, css); if (text) d.textContent = text; parent.appendChild(d); return d; };
const plain = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');

/** Letters a reader of pictures takes for each other: "AI" comes back as "Al", "v1.0" as "vl.O", and now and then a Cyrillic
 *  letter in the place of the Latin one that looks the same. */
const TWINS = { '\u0456': 'i', '\u0430': 'a', '\u0435': 'e', '\u043e': 'o', '\u0440': 'p', '\u0441': 'c', '\u0443': 'y', '\u0445': 'x' };
const alike = (key) => key.replace(/[\u0430-\u045f]/g, (c) => TWINS[c] ?? c).replace(/[l1|]/g, 'i').replace(/0/g, 'o');

/** Every place a phrase stands on a screenshot, in reading order: one box per text line it runs over, in shares of the
 *  picture (0 to 1). page: the output of `kit.mjs lines <picture>`. */
export function findPhrases(page, phrase) {
  const want = phrase.split(/\s+/).map(plain).filter(Boolean), found = [];
  const words = page.lines.flatMap((l, i) => l.words.map((w) => ({ ...w, line: i, key: plain(w.text) }))).filter((w) => w.key);
  const stands = (same) => { const at = []; for (let i = 0; want.length && i + want.length <= words.length; i++) if (want.every((w, k) => same(words[i + k].key, w))) at.push(i); return at; };
  const exact = stands((a, b) => a === b);
  for (const i of exact.length ? exact : stands((a, b) => alike(a) === alike(b))) {
    const boxes = new Map();
    words.slice(i, i + want.length).forEach((w) => {
      const b = boxes.get(w.line), r = w.x + w.w, l = page.lines[w.line];
      boxes.set(w.line, b ? { ...b, w: Math.max(b.x + b.w, r) - b.x } : { x: w.x, y: l.y, w: w.w, h: l.h });
    });
    found.push([...boxes.values()]);
  }
  return found;
}
/** What to say when a phrase is not on a picture: the lines that come nearest to it, to be copied word for word, or what stands there at all. */
export function notThere(page, phrase) {
  const want = new Set(phrase.split(/\s+/).map(plain).filter((w) => w.length > 1).map(alike));
  const near = page.lines.map((l) => ({ text: l.text, n: new Set(l.words.map((w) => alike(plain(w.text))).filter((k) => want.has(k))).size })).filter((l) => l.n).sort((a, b) => b.n - a.n).slice(0, 4);
  return `"${phrase}" is not on this picture. ${near.length ? `Nearest to it, to be copied as they stand: ${near.map((l) => `"${l.text}"`).join(', ')}` : `It reads: ${page.lines.slice(0, 14).map((l) => l.text).join(' / ')}`}`;
}
/** The first place a phrase stands. */
export function findPhrase(page, phrase) {
  const [first] = findPhrases(page, phrase);
  if (!first) throw new Error(notThere(page, phrase));
  return first;
}

const WORDS = /\b(import|export|from|const|let|var|function|return|if|else|for|while|await|async|new|class|extends|def|in|not|and|or|None|True|False|true|false|null|try|catch|except|with|as|type|interface|public|private|static|void|fn|use|struct|enum|match|func|package|go|defer|echo|sudo|npm|npx|pnpm|bun|git|pip|brew|docker|curl|cd)\b/;
const TOKENS = new RegExp(`(?<c>//.*|#(?![\\da-fA-F]{3,8}\\b).*|/\\*.*?\\*/)|(?<s>"(?:[^"\\\\]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*'|\`[^\`]*\`)|(?<k>${WORDS.source})|(?<n>\\b\\d[\\d._]*\\b)`, 'g');
function paint(parent, line) {
  let at = 0;
  const put = (text, cls) => { if (!text) return; const s = document.createElement('span'); if (cls) s.className = cls; s.textContent = text; parent.appendChild(s); };
  for (const m of line.matchAll(TOKENS)) { put(line.slice(at, m.index)); put(m[0], 'ks-' + Object.keys(m.groups).find((k) => m.groups[k])); at = m.index + m[0].length; }
  put(line.slice(at));
}

function frame(parent, o, kind) {
  const win = el(parent, `ks ks-${kind}`, { left: o.x + 'px', top: o.y + 'px', width: o.w + 'px', height: o.h + 'px' });
  const bar = el(win, 'ks-bar'); for (let i = 0; i < 3; i++) el(bar, 'ks-dot');
  if (o.title) el(bar, kind === 'browser' ? 'ks-url' : 'ks-title', {}, o.title);
  const body = el(win, 'ks-body');
  return { win, body };
}

/** Lines of code or a terminal. lines: [text, seconds] in the order they appear; in a terminal, text that starts with
 *  "$ " is typed as a command and the rest is its output. cps: characters typed a second. wait: from this second on the
 *  prompt and the caret stand there, before the first line is typed. */
function textWindow(parent, o, kind) {
  const { win, body } = frame(parent, o, kind), pad = 34, gutter = kind === 'code' ? 2.6 : 0;
  const rows = o.lines.map(([text, t = 0]) => ({ cmd: kind === 'code' || /^\$ /.test(text), text: kind === 'code' ? text : text.replace(/^\$ /, ''), t }));
  // the renderer may swap the code font for its own, so a character is measured, not assumed
  const probe = document.createElement('canvas').getContext('2d'); probe.font = `500 100px ${getComputedStyle(body).fontFamily}`;
  const MONO = probe.measureText('0').width / 100;
  const longest = Math.max(...rows.map((r) => r.text.length + (kind === 'terminal' && r.cmd ? 2 : 0)));
  const size = Math.min(o.size ?? 44, (o.w - pad * 2) / ((longest + gutter) * MONO), (o.h - 72 - pad * 2) / (rows.length * 1.55));
  if (size < 26) console.warn(`${o.title ?? kind}: the text is ${size.toFixed(0)} px high, too small for a phone. Show fewer or shorter lines.`);
  body.style.fontSize = size.toFixed(2) + 'px'; body.style.padding = pad + 'px';
  rows.forEach((r, i) => {
    r.el = el(body, 'ks-ln' + (kind === 'terminal' && !r.cmd ? ' ks-out' : ''));
    if (kind === 'code') el(r.el, 'ks-no', {}, String((o.first ?? 1) + i)); else if (r.cmd) el(r.el, 'ks-ps', {}, '❯');
    r.tx = el(r.el, 'ks-tx'); paint(r.tx, r.text || ' ');
  });
  const caret = el(body, 'ks-caret'), cps = o.cps ?? 38;
  return {
    el: win, layer: body, rows,
    /** The box of the text that says `phrase` (or of line n, from 1), in the layer's pixels. */
    find(phrase) {
      const r = typeof phrase === 'number' ? rows[phrase - 1] : rows.find((x) => x.text.includes(phrase));
      if (!r) throw new Error(`"${phrase}" is not in ${o.title ?? kind}`);
      const from = typeof phrase === 'number' ? r.text.length - r.text.trimStart().length : r.text.indexOf(phrase), n = typeof phrase === 'number' ? r.text.trim().length : phrase.length, ch = size * MONO;
      return [{ x: r.el.offsetLeft + r.tx.offsetLeft + from * ch, y: r.el.offsetTop + size * 0.2, w: n * ch, h: size * 1.15 }];
    },
    update(t) {
      let live = null;
      rows.forEach((r, i) => {
        const a = t - r.t, waits = i === 0 && r.cmd && a < 0 && t >= (o.wait ?? Infinity); r.el.style.visibility = a >= 0 || waits ? 'visible' : 'hidden';
        if (a < 0 && !waits) return;
        const n = waits ? 0 : r.cmd ? Math.min(r.text.length, Math.floor(a * cps) + 1) : r.text.length;
        r.tx.style.clipPath = `inset(-10% calc(100% - ${n}ch) -10% 0)`; r.el.style.opacity = r.cmd ? 1 : eOut(a / 0.18).toFixed(3);
        if (r.cmd) live = { r, n, typing: !waits && n < r.text.length };
      });
      caret.style.visibility = live && (live.typing || Math.floor(t * 2.2) % 2 === 0) ? 'visible' : 'hidden';
      if (live) { caret.style.left = live.r.el.offsetLeft + live.r.tx.offsetLeft + live.n * size * MONO + 'px'; caret.style.top = live.r.el.offsetTop + size * 0.2 + 'px'; }
    },
  };
}

/** A web page, repository or article from the user's screenshot. The picture moves so each phrase is read on its word.
 *  focus: [[phrase, seconds], ...] · page: the output of `kit.mjs lines` · text: height of a focused line in pixels */
function browserWindow(parent, o) {
  const { win, body } = frame(parent, o, 'browser'), im = picture(o.src), H = o.h - 72;
  const layer = el(body, 'ks-page', { width: o.w + 'px', height: o.w * im.naturalHeight / im.naturalWidth + 'px', backgroundImage: `url(${im.src})` });
  const ph = o.w * im.naturalHeight / im.naturalWidth;
  const px = (b) => ({ x: b.x * o.w, y: b.y * ph, w: b.w * o.w, h: b.h * ph });
  const find = (phrase) => findPhrase(o.page, phrase).map(px);
  const view = (boxes) => {
    const x0 = Math.min(...boxes.map((b) => b.x)), x1 = Math.max(...boxes.map((b) => b.x + b.w)), y0 = boxes[0].y, y1 = boxes.at(-1).y + boxes.at(-1).h;
    const z = clamp((o.text ?? 54) / boxes[0].h, 1, Math.max(1, Math.min(4, o.w * 0.9 / (x1 - x0))));
    // the page never shows past its own edges
    const x = clamp((x0 + x1) / 2 * z - o.w / 2, 0, o.w * z - o.w), y = clamp((y0 + y1) / 2 * z - H * 0.46, 0, Math.max(0, ph * z - H));
    return { x, y, z };
  };
  const stops = [{ x: 0, y: 0, z: 1, t: -1 }, ...(o.focus ?? []).map(([phrase, t]) => ({ ...view(find(phrase)), t }))];
  return {
    el: win, layer, find,
    /** 0 before the first phrase, then which one is being read (1, 2, ...). */
    update(t) {
      let v = stops[0];
      stops.slice(1).forEach((s) => { const p = eIO((t - s.t + 0.42) / 0.5); v = { x: v.x + (s.x - v.x) * p, y: v.y + (s.y - v.y) * p, z: v.z + (s.z - v.z) * p }; });
      layer.style.transform = `translate(${-v.x.toFixed(2)}px,${-v.y.toFixed(2)}px) scale(${v.z.toFixed(4)})`;
    },
  };
}

/** A repository card. facts: [[label, value], ...], only what the attachment shows or the speaker says. */
function repoWindow(parent, o) {
  const win = el(parent, 'ks ks-repo', { left: o.x + 'px', top: o.y + 'px', width: o.w + 'px', height: o.h + 'px' });
  const head = el(win, 'ks-rh'); if (o.logo) { const i = el(head, 'ks-ri'); i.style.backgroundImage = `url(${o.logo})`; }
  const name = el(head, 'ks-rn'); el(name, 'ks-ro', {}, `${o.owner} /`); const rn = el(name, 'ks-rr', {}, o.name);
  const room = o.w - 84 - (o.logo ? 150 : 0); if (rn.offsetWidth > room) rn.style.fontSize = 84 * room / rn.offsetWidth + 'px';
  const about = o.about ? el(win, 'ks-ra', {}, o.about) : null, row = el(win, 'ks-rf');
  const facts = (o.facts ?? []).map(([k, v, t]) => { const f = el(row, 'ks-fact'); el(f, 'ks-fv', {}, String(v)); el(f, 'ks-fk', {}, k); return { f, t }; });
  const box = (d) => { let x = 0, y = 0; for (let e = d; e && e !== win; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { x, y, w: d.offsetWidth, h: d.offsetHeight }; };
  return {
    el: win, layer: win,
    /** The box of a fact's value, of the name, or of words in the description (one box per line). */
    find(phrase) {
      if (phrase === o.name) return [box(rn)];
      const fact = facts.find((_, i) => String(o.facts[i][1]) === phrase || o.facts[i][0] === phrase); if (fact) return [box(fact.f.firstChild)];
      const at = o.about?.indexOf(phrase) ?? -1; if (at < 0) throw new Error(`"${phrase}" is not on the ${o.name} card`);
      const r = document.createRange(); r.setStart(about.firstChild, at); r.setEnd(about.firstChild, at + phrase.length);
      const base = win.getBoundingClientRect(), k = base.width / win.offsetWidth;
      return [...r.getClientRects()].map((c) => ({ x: (c.left - base.left) / k, y: (c.top - base.top) / k, w: c.width / k, h: c.height / k }));
    },
    update(t) { facts.forEach(({ f, t: at = 0 }) => { const p = eOut((t - at) / 0.24); f.style.opacity = p.toFixed(3); f.style.transform = `translateY(${(22 * (1 - p)).toFixed(1)}px)`; }); },
  };
}

/** kind: code | terminal | browser | repo. Every window has {el, layer, find(phrase) -> boxes, update(seconds)}. */
export function screenWindow(parent, kind, o) {
  if (kind === 'browser') return browserWindow(parent, o);
  if (kind === 'repo') return repoWindow(parent, o);
  if (kind === 'code' || kind === 'terminal') return textWindow(parent, o, kind);
  throw new Error(`no window "${kind}" (there are: code, terminal, browser, repo)`);
}
