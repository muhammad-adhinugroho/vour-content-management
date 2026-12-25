/* A 17 s tutorial short about an open-source repo, to read and borrow from: a logo behind the head, a page highlighted on the word, a repo card,
   a terminal, code in a split screen, and a screen recording. Its files (work/tech.json, work/shots.json) are next to this one; the screenshot and
   the recording it names are the user's attachments and are not in the skill. Every time is a spoken word's time from work/words.json. */
import { text, label, scene, split, loops, faceReturn, captions, stack, grid, start } from './lightbox.js';
import { obj, logo, logosBehind } from './objects.js';
import { win, recording } from './material.js';
export function edit(words) {
  stack([{ html: 'ini', it: true, size: 84, t: 0.02, gap: 40 }, { html: 'three.js', size: 132, t: 0.37 }], { out: 1.1 });
  logosBehind([['threejs', 0.37]], { s: 0.3, e: 1.2 });
  /* the page the speaker talks about, read on the word */
  { const s = 1.16, e = 3.86, g = scene({ s, e, inn: 'circle', out: 'none', ground: 'clean', gopt: { cy: 50 } });
    text(g, 'library 3D untuk', { cls: 'it', y: 300, size: 96, t: 1.26 }); label(g, 'JavaScript', { y: 430, size: 128, t: 2.9 });
    const w = win(g, 'browser', { x: 60, y: 600, w: 960, h: 900, t: 1.24, picture: 'threejs-repo.png', title: 'github.com/mrdoob/three.js', focus: [['JavaScript 3D Library.', 1.95]] });
    w.mark('JavaScript 3D Library.', 2.45); }
  { const s = 3.82, e = 6.4, g = scene({ s, e, inn: 'white', out: 'none', ground: 'spot', gopt: { shadow: 'window', cy: 52 } });
    text(g, 'repo-nya', { cls: 'it', y: 380, size: 104, t: 3.93 }); label(g, 'open source', { y: 528, size: 128, t: 4.54 });
    const w = win(g, 'repo', { x: 90, y: 700, w: 900, h: 460, t: 3.95, owner: 'mrdoob', name: 'three.js', about: 'JavaScript 3D Library.', facts: [['stars', '123k', 5.45], ['forks', '37.5k', 5.6]] }); }
  { const s = 6.36, e = 10.6, g = scene({ s, e, inn: 'white', out: 'none', ground: 'spot', gopt: { shadow: 'blind', cy: 50 } });
    text(g, 'cara pasangnya cuma', { cls: 'it', y: 420, size: 100, t: 6.45 }); label(g, 'satu baris', { y: 572, size: 132, t: 7.72 }); grid(g, { cy: 960, r: 560, t: 6.5 });
    const w = win(g, 'terminal', { x: 80, y: 760, w: 920, h: 330, t: 6.7, title: 'Terminal', size: 66, cps: 15, lines: [['$ npm install three', 8.96]] });
    w.mark('install three', 10.1); }
  { const s = 10.56, e = 14, sp = split({ s: 10.62, e: 13.5, panel: 960, faceY: 735, dur: 0.5 }), g = scene({ s, e, inn: 'white', out: 'none', ground: 'clean', gopt: { cy: 26 }, drift: 0 }); sp.hold(g);
    text(g, 'lalu bikin', { cls: 'it', y: 96, size: 78, t: 10.69 }); text(g, 'kubusnya', { cls: 'bd', y: 198, size: 124, t: 11.47 });
    const w = win(g, 'code', { x: 50, y: 320, w: 980, h: 460, t: 10.75, title: 'cube.js', cps: 60, lines: [['const box = new THREE.BoxGeometry()', 11.0], ['const cube = new THREE.Mesh(box)', 11.6], ['', 12.2], ['scene.add(cube)', 12.28]] });
    w.mark('scene.add(cube)', 12.95); }
  faceReturn(13.62);
  { const s = 13.86, e = 17.2, g = scene({ s, e, inn: 'circle', out: 'none', ground: 'spot', gopt: { shadow: 'window', cy: 52 } });
    text(g, 'dan ini hasilnya', { cls: 'it', y: 380, size: 104, t: 13.95 }); label(g, 'langsung di browser', { y: 1470, size: 104, t: 15.58 });
    recording('cube', { x: 60, y: 560, w: 960, h: 690, t: 14.2, out: 99, title: 'threejs.org' }); }
  captions(words, [[0, 13.6], [13.7, 18]]);
  start();
}
