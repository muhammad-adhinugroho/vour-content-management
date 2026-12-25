// The asset kit from import to a drawn page, on synthetic packs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ICON_CATALOG, TRANSITION_CATALOG, SFX_CATALOG, rankIcons } from '../catalog.mjs';

const KIT = dirname(dirname(fileURLToPath(import.meta.url)));
const FFMPEG = existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
const ff = (...args) => execFileSync(FFMPEG, ['-y', '-v', 'error', ...args]);
let root, kitDir;
const run = (...args) => spawnSync('node', [join(KIT, 'kit.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, EDIT_KIT_DIR: kitDir } });
const ok = (...args) => { const r = run(...args); assert.equal(r.status, 0, r.stderr + r.stdout); return r.stdout; };
const python = () => { const v = join(homedir(), '.cache/vour-editor/venv/bin/python'); return process.env.VOUR_EDITOR_PY ?? (existsSync(v) ? v : 'python3'); };
/** RGBA bytes of a region of an image. */
const pixels = (file, crop) => execFileSync(FFMPEG, ['-v', 'error', '-i', file, '-vf', `format=rgba,crop=${crop}`, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-']);

test('a catalog id is unique and every transition names a sound of the kit', () => {
  for (const c of [ICON_CATALOG, TRANSITION_CATALOG, SFX_CATALOG]) assert.equal(new Set(c.map((x) => x.id)).size, c.length);
  for (const t of TRANSITION_CATALOG) assert.ok(SFX_CATALOG.some((s) => s.id === t.sfx), t.id);
});

test('icons are found by English and Indonesian words', () => {
  assert.equal(rankIcons(['hacker'])[0].id, 'hacker');
  assert.equal(rankIcons(['menabung', 'nabung'])[0].id, 'save-money');
  assert.equal(rankIcons(['kerjasama'])[0].id, 'handshake');
});

before(() => {
  root = mkdtempSync(join(tmpdir(), 'edit-kit-'));
  kitDir = join(root, 'kit');
  for (const d of ['icons', 'sfx/STANDART PACK/Random Mix', 'sfx/SFX/Glitch sounds', 'tr/Glitch transition']) mkdirSync(join(root, d), { recursive: true });
  // an icon: a black bar (left) and a teal bar (right) on white
  for (const id of ['hourglass', 'one']) {
    ff('-f', 'lavfi', '-i', 'color=c=0xfdfdfd:s=512x512:r=25:d=0.4,format=rgb24,drawbox=100:100:120:312:black:fill,drawbox=292:100:120:312:0x33cbcb:fill',
      '-c:v', 'libx264', '-crf', '8', '-pix_fmt', 'yuv420p', join(root, 'icons', `${id}.mp4`));
  }
  // a light transition: black, a lit half frame at 0.4 s, black
  ff('-f', 'lavfi', '-i', "color=c=black:s=1920x1080:r=25:d=0.8,drawbox=960:0:960:1080:white:fill:enable='between(t,0.39,0.45)'",
    '-c:v', 'mjpeg', join(root, 'tr/Glitch transition/Glitch Transition (9).mov'));
  // a sound: 0.5 s of silence, then a quiet lead-in whose loudest instant is 0.2 s in
  const beep = "aevalsrc='if(gte(t,0.5),if(between(t,0.7,0.75),0.5,0.05)*sin(2*PI*880*t),0)':d=1:s=48000";
  ff('-f', 'lavfi', '-i', beep, join(root, 'sfx/SFX/Glitch sounds/Fast Glitch 4.mp3'));
  ff('-f', 'lavfi', '-i', beep, join(root, 'sfx/STANDART PACK/Random Mix/correct sfx.mp3'));
  ok('import', '--icons', join(root, 'icons'), '--transitions', join(root, 'tr'), '--sfx', join(root, 'sfx'));
});
after(() => rmSync(root, { recursive: true, force: true }));
const manifest = () => JSON.parse(readFileSync(join(kitDir, 'manifest.json'), 'utf8'));

test('import splits an icon into ink and accent lines with a clear ground', () => {
  const m = manifest().icons.hourglass;
  assert.equal(m.frames, 10);
  const png = join(root, 'tile.png');
  execFileSync(python(), ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).crop((0,0,int(sys.argv[3]),int(sys.argv[3]))).save(sys.argv[2])',
    join(kitDir, 'icons', 'hourglass.webp'), png, String(m.w)]);
  const at = (x) => { const [r, , , a] = pixels(png, `1:1:${Math.round(m.w * x)}:${m.h / 2}`); return [r, a]; };
  const [ink, gap, accent] = [at(0.18), at(0.5), at(0.82)];
  assert.ok(ink[0] < 40 && ink[1] > 230, `ink ${ink}`);
  assert.ok(gap[1] < 15, `ground ${gap}`);
  assert.ok(accent[0] > 215 && accent[1] > 230, `accent ${accent}`);
});

test('import finds the brightest frame of a transition and the loudest instant of a trimmed sound', () => {
  const m = manifest();
  assert.equal(m.transitions.glitch.peak, 10);          // 0.4 s at 25 fps
  assert.ok(Math.abs(m.sfx.glitch.hit - 0.22) < 0.05, `hit ${m.sfx.glitch.hit}`);
  assert.ok(m.sfx.glitch.dur < 0.56, `the leading silence is cut (${m.sfx.glitch.dur} s)`);
});

test('icons and list explain the choices', () => {
  assert.match(ok('icons', 'hacker', 'bocor'), /hacker[\s\S]*password-1/);
  assert.match(ok('list'), /leak[\s\S]*whoosh/);
});

test('stage puts sheets, sounds and the player into a HyperFrames project', async () => {
  const d = join(root, 'reel');
  mkdirSync(d, { recursive: true });
  const out = ok('stage', d, '--icons', 'hourglass,one', '--transitions', 'glitch', '--sfx', 'success');
  const { KIT: data } = await import(pathToFileURL(join(d, 'assets/kit/kit-data.js')).href);
  assert.deepEqual([Object.keys(data.icons), Object.keys(data.transitions)], [['hourglass', 'one'], ['glitch']]);
  for (const x of [...Object.values(data.icons), ...Object.values(data.transitions)]) assert.ok(existsSync(join(d, x.src)), x.src);
  for (const f of ['kit.js', 'success.wav', 'glitch.wav']) assert.ok(existsSync(join(d, 'assets/kit', f)), f);   // the transition brings its sound
  assert.match(out, /success\.wav.*start [\d.]+ s before/);
  const missing = run('stage', d, '--icons', 'rocket');
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /rocket.*import/);
});

const skip = process.env.KIT_RENDER !== '1' && 'set KIT_RENDER=1 to run the render test';
test('mountKit plays icons and lights in a HyperFrames page', { skip }, () => {
  const d = join(root, 'plain');
  mkdirSync(d, { recursive: true });
  ok('stage', d, '--icons', 'one', '--transitions', 'glitch');
  writeFileSync(join(d, 'index.html'), `<!doctype html><html><body style="margin:0"><div id="root" data-composition-id="main" data-start="0" data-width="1080" data-height="1920" data-duration="4" style="position:relative;width:1080px;height:1920px;background:#fff;overflow:hidden">
<canvas data-kit-icon="one" data-at="1" data-off="3" style="position:absolute;left:290px;top:300px;width:500px;height:500px"></canvas>
<div style="position:absolute;left:0;top:1000px;width:1080px;height:920px;background:#000"></div>
<canvas data-kit-light="glitch" data-at="2"></canvas></div>
<script src="assets/gsap.min.js"></script>
<script type="module">
import { mountKit } from "./assets/kit/kit.js"; import { KIT } from "./assets/kit/kit-data.js";
const kit = await mountKit(KIT, { accent: "#2050ff" });
const tl = gsap.timeline({ paused: true }); tl.to({}, { duration: 4 }); tl.eventCallback("onUpdate", () => kit.renderAt(tl.time()));
window.__timelines = { main: tl };
</script></body></html>`);
  copyFileSync(join(KIT, '../Skills-editing-type/library/slab/assets/vendor/gsap.min.js'), join(d, 'assets/gsap.min.js'));
  execFileSync('npx', ['hyperframes', 'snapshot', '.', '--at', '0.5,1.5,2.01', '--no-end', '--keep', '-o', join(d, 'snap')], { cwd: d, stdio: 'ignore' });
  const mean = (t, crop) => { const b = pixels(join(d, 'snap', `at-${t}s.png`), crop); let s = 0; for (let i = 0; i < b.length; i += 4) s += b[i]; return s / (b.length / 4); };
  assert.ok(mean(0.5, '400:400:340:350') > 250, 'nothing before data-at');
  assert.ok(mean(1.5, '100:200:330:450') < 60, 'the ink bar is there');
  assert.ok(mean(1.5, '200:200:800:1400') < 5 && mean(2.01, '200:200:800:1400') > 200, 'the light peaks at data-at');
});
