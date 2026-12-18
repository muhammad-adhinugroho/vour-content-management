// Lightbox build: work/ + comp/scenes.js -> comp/index.html (a HyperFrames composition). node build.mjs <video dir>
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const SK = path.dirname(path.dirname(fileURLToPath(import.meta.url))); const dir = path.resolve(process.argv[2]);
const C = path.join(dir, 'comp'), A = path.join(C, 'assets'), Wk = path.join(dir, 'work');
const cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); };
const J = (f, d) => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d;
fs.cpSync(path.join(SK, 'assets', 'fonts'), path.join(C, 'fonts'), { recursive: true });
fs.cpSync(path.join(SK, 'assets', 'vendor'), path.join(A, 'vendor'), { recursive: true });
for (const f of ['lightbox.js', 'lightbox.css', 'objects.js', 'v2-models.js', 'caption-fit.js']) cp(path.join(SK, 'template', f), path.join(C, f));
if (!fs.existsSync(path.join(C, 'edit.css'))) fs.writeFileSync(path.join(C, 'edit.css'), '');
const fr = J(path.join(Wk, 'frame.json')), dur = +fr.dur.toFixed(4);
cp(path.join(Wk, 'aroll.mp4'), path.join(A, 'aroll.mp4'));
const fg = J(path.join(Wk, 'fg.json'), []); fg.forEach((f) => cp(path.join(Wk, f.file), path.join(A, f.file)));
const shots = J(path.join(Wk, 'shots.json'), []); shots.forEach((s) => cp(path.join(Wk, s.file), path.join(A, s.file)));
// two words at a time, no punctuation, broken at every comma / full stop
const ws = J(path.join(Wk, 'words.json')).words; const caps = []; let cur = [];
const flush = () => { if (cur.length) caps.push({ s: cur[0].s, w: cur.map((x) => x.w.replace(/[.,?!;:]+$/g, '')).join(' '), last: cur[cur.length - 1].e }); cur = []; };
ws.forEach((w) => { cur.push(w); if (cur.length === 2 || /[.,?!;:]$/.test(w.w)) flush(); }); flush();
caps.forEach((c, i) => { const n = caps[i + 1]; c.e = +(n && n.s - c.last < 0.7 ? n.s : Math.min(c.last + 0.35, n ? n.s : dur)).toFixed(3); });
const vid = (id, src, s, d, tr, z) => `<video id="${id}" class="clip" src="assets/${src}" data-start="${s}" data-duration="${d}" data-track-index="${tr}" muted playsinline></video>`;
const voice=path.join(Wk,'voice.wav');
const audio=fs.existsSync(voice)?'<audio id="dialog" class="clip" src="assets/voice.wav" data-track-index="30" data-start="0" data-duration="'+dur+'"></audio>':'';
if(audio)cp(voice,path.join(A,'voice.wav'));
const html = `<!doctype html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=1080, height=1920"><title>Lightbox</title>
<script src="assets/vendor/gsap.min.js"></script>
<script type="importmap">{ "imports": { "three": "./assets/vendor/three.module.js", "three/addons/": "./assets/vendor/jsm/" } }</script>
<link rel="stylesheet" href="lightbox.css"><link rel="stylesheet" href="edit.css"></head>
<body><div id="root" data-composition-id="main" data-start="0" data-duration="${dur}" data-width="1080" data-height="1920">
${audio}
<div id="arollwrap" class="layer" style="z-index:1">${vid('aroll', 'aroll.mp4', 0, dur, 1)}</div>
<div id="dim" class="layer" style="z-index:2;background:linear-gradient(180deg,rgba(6,6,8,.92) 0%,rgba(6,6,8,.8) 45%,rgba(6,6,8,.5) 75%);opacity:0"></div>
<div id="behind" class="layer" style="z-index:3"></div>
<div id="fgwrap" class="layer" style="z-index:4">${fg.map((f, i) => vid('fg' + i, f.file, f.s, +(f.e - f.s).toFixed(4), 2 + i)).join('')}</div>
<div id="shots" class="layer" style="z-index:5">${shots.map((s, i) => vid('shot' + i, s.file, s.s, +(s.e - s.s).toFixed(4), 8 + i)).join('')}</div>
<div id="caps" class="layer" style="z-index:16"></div><div id="cards" class="layer" style="z-index:15"></div>
</div>
<script type="module">
import { SPR } from './lightbox.js'; import { edit } from './scenes.js';
Object.assign(SPR, ${JSON.stringify(J(path.join(A, 'sprites.json'), {}))});
const caps = ${JSON.stringify(caps)};
window.__timelines = window.__timelines || {};
Promise.all(['800 100px InterTight','650 60px InterTight','900 400px Inter','italic 90px ISerif','400 90px Playfair'].map((f) => document.fonts.load(f, 'Ag'))).then(() => edit(caps));
</script></body></html>`;
fs.writeFileSync(path.join(C, 'index.html'), html);
fs.writeFileSync(path.join(C, 'package.json'), JSON.stringify({ name: 'lightbox-edit', private: true, type: 'module' }));
fs.writeFileSync(path.join(C, 'hyperframes.json'), JSON.stringify({ $schema: 'https://hyperframes.heygen.com/schema/hyperframes.json', paths: { blocks: 'compositions', components: 'compositions/components', assets: 'assets' }, media: { autoProxy: true }, authoringSkill: 'general-video' }, null, 1));
console.log(`built ${path.join(C, 'index.html')}  ${dur} s, ${caps.length} captions`);
