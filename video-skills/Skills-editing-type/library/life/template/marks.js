// What happens to a picture, drawn over it on its word: crossed out, ticked off, covered in dust, cracked, sweating, asleep, puzzled, and
// the days of a calendar filled in one by one. A picture that changes says the sentence; one that only stands there names a word of it.
import { clamp, settle } from './motion.js';
import { el, random } from './visuals.js';

const NS = 'http://www.w3.org/2000/svg', n1 = (x) => x.toFixed(1);
function sheet(body, w, h) { const d = el(body, 'mark', { left: 0, top: 0, width: w, height: h }), s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', `0 0 ${w} ${h}`); d.appendChild(s); return s; }
/** A brush stroke that is drawn from its first point to its last: white under black, so it shows on a dark picture and on the page. */
function stroke(svg, points, wide, at, long, each) {
  const path = `M${points.map((p) => p.map(n1).join(' ')).join('L')}`, len = points.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0);
  const both = [[wide * 1.75, '#fff'], [wide, '#111']].map(([sw, ink]) => { const p = document.createElementNS(NS, 'path'); for (const [k, v] of Object.entries({ d: path, fill: 'none', stroke: ink, 'stroke-width': n1(sw), 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': `${n1(len)} ${n1(len * 2)}` })) p.setAttribute(k, v); svg.appendChild(p); return p; });
  each((t) => { const k = clamp((t - at) / long); for (const p of both) { p.style.visibility = k > 0 ? 'inherit' : 'hidden'; p.setAttribute('stroke-dashoffset', n1(len * (1 - k))); } });
}
/** Pieces that move: make(i) builds one, move(piece, t since the word, i) places it. */
function swarm(svg, n, tag, set, at, each, move) {
  const all = Array.from({ length: n }, (_, i) => { const p = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(set(i))) if (k === 'text') p.textContent = v; else p.setAttribute(k, v); svg.appendChild(p); return p; });
  each((t) => all.forEach((p, i) => { const since = t - at; p.style.visibility = since >= 0 ? 'inherit' : 'hidden'; if (since >= 0) move(p, since, i); }));
}
const DRAWN = {
  cross(svg, w, h, at, ui) { const s = Math.min(w, h), cx = w / 2, cy = h / 2, r = Math.max(s * 0.44, Math.min(w, h, 620) * 0.44), wide = r * 0.13; stroke(svg, [[cx - r, cy - r * 0.92], [cx + r * 0.96, cy + r]], wide, at, 0.14, ui.each); stroke(svg, [[cx + r, cy - r], [cx - r * 0.95, cy + r * 0.94]], wide, at + 0.16, 0.14, ui.each); },
  // at the upper right of a wide picture; on somebody who stands, over the legs, so the head stays free
  check(svg, w, h, at, ui) { const tall = h > w * 1.4, r = tall ? Math.min(h * 0.17, 210) : Math.min(Math.max(w, h) * 0.24, 210), cx = tall ? w / 2 : w - r * 1.12, cy = tall ? h * 0.66 : Math.max(r, h * 0.2); stroke(svg, [[cx - r, cy], [cx - r * 0.28, cy + r * 0.72], [cx + r, cy - r * 0.86]], r * 0.24, at, 0.24, ui.each); },
  dust(svg, w, h, at, ui, src) {
    // a grey film and a web lie on the thing itself, cut out along its shape; specks come down over it
    const next = random(Math.round(w * 7 + h)), film = el(svg.parentNode.parentNode, 'mark film', { left: 0, top: 0, width: w, height: h }); film.style.webkitMaskImage = film.style.maskImage = `url(${src})`;
    svg.parentNode.parentNode.appendChild(svg.parentNode);
    const on = document.createElementNS(NS, 'svg'); on.setAttribute('viewBox', `0 0 ${w} ${h}`); film.appendChild(on);
    const c = [w * 0.62, h * 0.36], R = Math.max(w, h) * 0.66, rays = Array.from({ length: 11 }, (_, i) => (i / 11) * Math.PI * 2 + (next() - 0.5) * 0.3), at_ = (a, r) => [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r];
    const web = [...rays.map((a) => `M${c.map(n1).join(' ')}L${at_(a, R).map(n1).join(' ')}`), ...[0.12, 0.24, 0.37, 0.51, 0.66, 0.83].map((k) => `${rays.map((a, i) => { const p = at_(a, R * k), b = rays[(i + 1) % rays.length] + (i === rays.length - 1 ? Math.PI * 2 : 0), q = at_(b, R * k), m = at_((a + b) / 2, R * k * 0.84); return `${i ? '' : `M${p.map(n1).join(' ')}`}Q${m.map(n1).join(' ')} ${q.map(n1).join(' ')}`; }).join('')}`)];
    swarm(on, web.length, 'path', (i) => ({ d: web[i], fill: 'none', stroke: '#fff', 'stroke-width': 3.4, 'stroke-linecap': 'round' }), at, ui.each, (p, s, i) => { p.style.opacity = (0.95 * clamp((s - i * 0.03) / 0.3)).toFixed(2); });
    ui.each((t) => { film.style.visibility = t >= at ? 'inherit' : 'hidden'; film.style.backgroundColor = `rgba(205,205,205,${(0.5 * clamp((t - at) / 0.7)).toFixed(3)})`; });
    const spot = Array.from({ length: 110 }, () => [next() * w, h * (0.16 + 0.78 * next()), 2.5 + 7 * next(), next(), next()]);
    swarm(svg, spot.length, 'circle', (i) => ({ r: n1(spot[i][2]), fill: ['#8f8f8f', '#c4c4c4', '#6f6f6f'][i % 3] }), at, ui.each, (p, s, i) => { const [x, y, , a, b] = spot[i], k = clamp((s - a * 0.7) / 0.9); p.setAttribute('cx', n1(x + 26 * Math.sin(s * 1.3 + b * 6) * (1 - k * 0.7))); p.setAttribute('cy', n1(y - (1 - k) ** 1.6 * h * 0.6)); p.style.opacity = (0.85 * clamp((s - a * 0.7) / 0.2)).toFixed(2); });
  },
  crack(svg, w, h, at, ui) {
    const c = [w * 0.52, h * 0.42], next = random(Math.round(w + h * 3)), R = Math.max(w, h) * 0.46;
    Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2 + next(), pts = [c]; for (let k = 1; k <= 4; k++) { const b = a + (next() - 0.5) * 0.9, r = (R * k) / 4 * (0.75 + next() * 0.4); pts.push([clamp(c[0] + Math.cos(b) * r, w * 0.06, w * 0.94), clamp(c[1] + Math.sin(b) * r, h * 0.05, h * 0.95)]); } return pts; }).forEach((pts, i) => stroke(svg, pts, 5, at + i * 0.025, 0.18, ui.each));
  },
  sweat(svg, w, h, at, ui) {
    const r = Math.min(w, 520) * 0.06, from = [[0.2, 0.1, -1], [0.8, 0.08, 1], [0.12, 0.2, -1], [0.88, 0.19, 1], [0.3, 0.01, -0.6], [0.7, 0.0, 0.6]];
    swarm(svg, from.length, 'path', () => ({ d: `M0 ${n1(-r * 1.5)}C${n1(r * 0.4)} ${n1(-r * 0.6)} ${n1(r)} ${n1(-r * 0.1)} ${n1(r)} ${n1(r * 0.5)}A${n1(r)} ${n1(r)} 0 1 1 ${n1(-r)} ${n1(r * 0.5)}C${n1(-r)} ${n1(-r * 0.1)} ${n1(-r * 0.4)} ${n1(-r * 0.6)} 0 ${n1(-r * 1.5)}Z`, fill: '#8d8d8d', stroke: '#fff', 'stroke-width': 5 }), at, ui.each, (p, s, i) => { const [x, y, way] = from[i], k = ((s * 1.15 + i * 0.19) % 1), far = Math.min(w, 520) * 0.34; p.setAttribute('transform', `translate(${n1(w * x + way * far * k)} ${n1(h * y - far * 0.5 * Math.sin(k * 2.4) + far * k * k)}) rotate(${n1(-way * 34)})`); p.style.opacity = (clamp(k / 0.12) * clamp((1 - k) / 0.3)).toFixed(2); });
  },
  zzz(svg, w, h, at, ui) {
    const s0 = Math.min(Math.max(w, h) * 0.1, 86);
    swarm(svg, 3, 'path', () => ({ d: 'M-50 -46H50V-22L-12 26H50V50H-50V26L12 -22H-50Z', fill: '#2b2b2b', stroke: '#fff', 'stroke-width': 12, 'paint-order': 'stroke' }), at, ui.each, (p, s, i) => { const k = ((s * 0.42 + i / 3) % 1), size = (s0 / 100) * (0.55 + 0.9 * k); p.setAttribute('transform', `translate(${n1(w * 0.36 + w * 0.3 * k + 14 * Math.sin(k * 7))} ${n1(h * 0.12 - h * 0.34 * k)}) rotate(${n1(-12 + 20 * k)}) scale(${size.toFixed(3)})`); p.style.opacity = (clamp(k / 0.15) * clamp((1 - k) / 0.25)).toFixed(2); });
  },
  question(svg, w, h, at, ui, src, still) {
    // one large on a thing, three round the head of a person; never outside the picture, where the words stand
    const size = still ? Math.min(w, h) * 0.62 : Math.min(Math.max(w, h) * 0.17, 170), spot = still ? [[0.52, 0.72, 4, 1]] : [[0.1, 0.17, -16, 0.86], [0.9, 0.15, 14, 1], [0.84, 0.36, 8, 0.66]];
    swarm(svg, spot.length, 'text', () => ({ text: '?', 'font-size': n1(size), 'font-weight': 800, 'text-anchor': 'middle', fill: '#1d1d1d', stroke: '#fff', 'stroke-width': n1(size * 0.08), 'paint-order': 'stroke' }), at, ui.each, (p, s, i) => { const [x, y, turn, big] = spot[i], k = 1 - settle(s - i * 0.12, 14); p.style.visibility = s >= i * 0.12 ? 'inherit' : 'hidden'; p.setAttribute('transform', `translate(${n1(w * x)} ${n1(h * y + 6 * Math.sin(s * 3 + i))}) rotate(${n1(turn + 5 * Math.sin(s * 2.2 + i * 2))}) scale(${(big * (0.4 + 0.6 * k)).toFixed(3)})`); });
  },
};
export const MARKED = Object.keys(DRAWN);
/** body: the picture, w x h; mark: {how, t}; src: the picture itself, still: whether it is a thing and not a person. */
export function mark(body, w, h, { how, t }, ui, { src, still }) { DRAWN[how](sheet(body, w, h), w, h, t, ui, src, still); }

/** The seconds between two days that are filled in. */
export const dayStep = (n) => Math.min(0.16, 1.5 / Math.max(1, n));
/** The days of a calendar, one after another from the first on. grid: {corners, cols, rows} in pixels of the picture, k its size; days: {how, n, t}. */
export function fillDays(body, grid, k, { how, n, t }, ui) {
  const [a, b, c, d] = grid.corners.map((p) => p.map((x) => x * k)), all = grid.cols * grid.rows, count = Math.min(all, n), mix = (p, q, s) => [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s], spot = (u, v) => mix(mix(a, b, u), mix(d, c, u), v), svg = sheet(body, Math.max(b[0], c[0]) + 40, Math.max(c[1], d[1]) + 40);
  // a few days stand in the middle of the month, where the eye is; many begin at the first
  const from = count <= 4 ? grid.cols * 2 + Math.floor((grid.cols - count) / 2) : 0, step = dayStep(count);
  for (let i = 0; i < count; i++) {
    const col = (from + i) % grid.cols, row = Math.floor((from + i) / grid.cols), at = (u, v) => spot((col + u) / grid.cols, (row + v) / grid.rows), wide = Math.hypot(b[0] - a[0], b[1] - a[1]) / grid.cols * 0.15, when = t + i * step;
    if (how === 'cross') { stroke(svg, [at(0.2, 0.2), at(0.8, 0.8)], wide, when, 0.07, ui.each); stroke(svg, [at(0.8, 0.2), at(0.2, 0.8)], wide, when + 0.07, 0.07, ui.each); } else stroke(svg, [at(0.18, 0.5), at(0.42, 0.76), at(0.84, 0.22)], wide, when, 0.12, ui.each);
  }
}
