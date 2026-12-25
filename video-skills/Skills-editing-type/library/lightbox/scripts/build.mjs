// Lightbox build: work/ + comp/scenes.js -> comp/index.html (a HyperFrames composition). node build.mjs <video dir>
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { spawnSync } from 'node:child_process';
import { stageTech } from '../../../../asset-kit/tech.mjs';
const SK = path.dirname(path.dirname(fileURLToPath(import.meta.url))); const dir = path.resolve(process.argv[2]);
const C = path.join(dir, 'comp'), A = path.join(C, 'assets'), Wk = path.join(dir, 'work');
const cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); };
const J = (f, d) => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d;
fs.cpSync(path.join(SK, 'assets', 'fonts'), path.join(C, 'fonts'), { recursive: true });
fs.cpSync(path.join(SK, 'assets', 'vendor'), path.join(A, 'vendor'), { recursive: true });
for (const f of ['lightbox.js', 'lightbox.css', 'objects.js', 'material.js']) cp(path.join(SK, 'template', f), path.join(C, f));
if (!fs.existsSync(path.join(C, 'edit.css'))) fs.writeFileSync(path.join(C, 'edit.css'), '');
const fr = J(path.join(Wk, 'frame.json')), dur = +fr.dur.toFixed(4);
cp(path.join(Wk, 'aroll.mp4'), path.join(A, 'aroll.mp4'));
const fg = J(path.join(Wk, 'fg.json'), []); fg.forEach((f) => cp(path.join(Wk, f.file), path.join(A, f.file)));
// the user's screen recordings (work/shots.json, cut by shots.mjs) and the logos, models and pictures of work/tech.json
const shots = Object.entries(J(path.join(Wk, 'shots.json'), {})).map(([name, o]) => {
  const f = path.join(Wk, 'shots', name + '.mp4'); if (!fs.existsSync(f)) { console.error(`recording "${name}" is not cut yet: run  lb.mjs shots <dir>`); process.exit(1); }
  const [w, h] = spawnSync(process.env.LB_FFPROBE || 'ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout.trim().split(',').map(Number);
  cp(f, path.join(A, 'shots', name + '.mp4')); return { name, w, h, s: o.s, e: o.e };
});
const credits = stageTech(C, J(path.join(Wk, 'tech.json'), {}), { root: dir, cacheDir: path.join(Wk, 'lines') });
// two words at a time, no punctuation, broken at every comma / full stop
const ws = J(path.join(Wk, 'words.json')).words; const caps = []; let cur = [];
const flush = () => { if (cur.length) caps.push({ s: cur[0].s, w: cur.map((x) => x.w.replace(/[.,?!;:]+$/g, '')).join(' '), last: cur[cur.length - 1].e }); cur = []; };
ws.forEach((w) => { cur.push(w); if (cur.length === 2 || /[.,?!;:]$/.test(w.w)) flush(); }); flush();
caps.forEach((c, i) => { const n = caps[i + 1]; c.e = +(n && n.s - c.last < 0.7 ? n.s : Math.min(c.last + 0.35, n ? n.s : dur)).toFixed(3); });
const vid = (id, src, s, d, tr, z) => `<video id="${id}" class="clip" src="assets/${src}" data-start="${s}" data-duration="${d}" data-track-index="${tr}" muted playsinline></video>`;
const html = `<!doctype html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=1080, height=1920"><title>Lightbox</title>
<script src="assets/vendor/gsap.min.js"></script>
<script type="importmap">{ "imports": { "three": "./assets/vendor/three.module.js", "three/addons/": "./assets/vendor/jsm/" } }</script>
<link rel="stylesheet" href="assets/tech/screen.css"><link rel="stylesheet" href="lightbox.css"><link rel="stylesheet" href="edit.css"></head>
<body><div id="root" data-composition-id="main" data-start="0" data-duration="${dur}" data-width="1080" data-height="1920">
<div id="arollwrap" class="layer" style="z-index:1">${vid('aroll', 'aroll.mp4', 0, dur, 1)}</div>
<div id="dim" class="layer" style="z-index:2;background:linear-gradient(180deg,rgba(6,6,8,.92) 0%,rgba(6,6,8,.8) 45%,rgba(6,6,8,.5) 75%);opacity:0"></div>
<div id="behind" class="layer" style="z-index:3"></div>
<div id="fgwrap" class="layer" style="z-index:4">${fg.map((f, i) => vid('fg' + i, f.file, f.s, +(f.e - f.s).toFixed(4), 2 + i)).join('')}</div>
<div id="caps" class="layer" style="z-index:16"></div><div id="cards" class="layer" style="z-index:15"></div>
<div id="shots" class="layer" style="z-index:25;pointer-events:none">${shots.map((s, i) => `<div class="ks shot" id="shot-${s.name}" data-s="${s.s}" data-e="${s.e}" data-w="${s.w}" data-h="${s.h}"><div class="ks-bar"><div class="ks-dot"></div><div class="ks-dot"></div><div class="ks-dot"></div><div class="ks-title"></div></div><div class="ks-body"><div class="ks-cam">${vid('rec-' + s.name, `shots/${s.name}.mp4`, s.s, +(s.e - s.s).toFixed(4), 8 + i)}</div></div></div>`).join('')}</div>
</div>
<script type="module">
import { SPR } from './lightbox.js'; import { loadTech } from './assets/tech/tech.js'; import { edit } from './scenes.js';
Object.assign(SPR, ${JSON.stringify(J(path.join(A, 'sprites.json'), {}))});
const caps = ${JSON.stringify(caps)};
window.__timelines = window.__timelines || {};
Promise.all([loadTech(), ...['800 100px InterTight','650 60px InterTight','900 400px Inter','italic 90px ISerif','400 90px Playfair'].map((f) => document.fonts.load(f, 'Ag'))]).then(() => edit(caps));
</script></body></html>`;
fs.writeFileSync(path.join(C, 'index.html'), html);
fs.writeFileSync(path.join(C, 'package.json'), JSON.stringify({ name: 'lightbox-edit', private: true, type: 'module' }));
fs.writeFileSync(path.join(C, 'hyperframes.json'), JSON.stringify({ $schema: 'https://hyperframes.heygen.com/schema/hyperframes.json', paths: { blocks: 'compositions', components: 'compositions/components', assets: 'assets' }, media: { autoProxy: true }, authoringSkill: 'general-video' }, null, 1));
console.log(`built ${path.join(C, 'index.html')}  ${dur} s, ${caps.length} captions`);
if (credits.length) console.log(`credits for the video's description:\n  ${credits.join('\n  ')}`);
