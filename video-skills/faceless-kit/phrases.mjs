// Cuts a transcript into phrases, one for each scene of a first draft: at the ends of sentences, at breaths, never into scraps.
import { plain } from './words.js';

const JOINS = new Set('dan tapi tetapi jadi karena yang untuk dengan supaya lalu terus kalau atau sehingga and but so because that which to for with then if or when'.split(' '));
/** Groups the words into scenes: a sentence or a clause, at most 11 words or about 4 seconds. */
export function phrases(words) {
  const out = [];
  let now = [];
  const close = () => { if (now.length) out.push(now); now = []; };
  words.forEach((w, i) => {
    now.push(w);
    const next = words[i + 1], pause = next ? next.s - w.e : 9, long = w.e - now[0].s;
    if (/[.?!]$/.test(w.w) || pause > 0.45 || (/[,;:]$/.test(w.w) && (now.length > 3 || pause > 0.2))) close();
    else if (next && (now.length >= 11 || long > 3.8 || (now.length >= 6 && JOINS.has(plain(next.w))))) close();
  });
  close();
  // a scrap of a phrase goes with its neighbour
  for (let i = 0; i < out.length; i++) {
    const p = out[i], short = p.length < 3 || p.at(-1).e - p[0].s < 0.9, next = out[i + 1], was = out[i - 1], ends = (g) => /[.?!]$/.test(g.at(-1).w);
    // "..., hasilnya begini." and "Caranya gampang." belong to what was said before them; "Jangan A, pilih B." is one thought, and one picture
    if (short && was && ends(p) && was.length + p.length <= 12) { out.splice(i - 1, 2, [...was, ...p]); i -= 1; }
    else if (/^(jangan|bukan|don.?t|not)$/i.test(plain(p[0].w)) && !ends(p) && next && p.length + next.length <= 12) { out.splice(i, 2, [...p, ...next]); }
    else if (short && next && p.length + next.length <= 12) { out.splice(i, 2, [...p, ...next]); i--; }
    else if (short && !next && i && out[i - 1].length + p.length <= 12) { out.splice(i - 1, 2, [...out[i - 1], ...p]); break; }
  }
  return out;
}
