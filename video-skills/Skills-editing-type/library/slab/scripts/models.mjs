// The 3D models of template/models*.js, looked at outside a video: a sheet of all of them or some, and their sizes for assets/objects/sizes.json.
//   node models.mjs                      after a model was added or changed: writes sizes.json and reference/objects.jpg
//   node models.mjs <out.png> <names|parts> [columns] [pixels] [t:act:on,...]     a look at some, at several moments of their movement:
//                                        'all' leaves the mascot out: the sheet goes into a public repository
//                                        t: seconds the scene runs, act: seconds since its word (negative before), on: seconds since it came
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { SKILL, die, isMain, objectWords } from './env.mjs';
import { browser } from '../../../../faceless-kit/page.mjs';

/** Draws the models and gives back {sizes, png, seen}. names: a list, or 'all' or 'parts'. seen: {name: {colour: 0 to 255, moves: how much of it changes between two of the times, 0 to 1,
 *  cut: share of the border of its canvas that is covered, empty: a time at which nothing is there}}. */
export async function drawModels(names, { columns = 8, pixels = 330, times = [[1.2, 9, 3]] } = {}) {
  const page = `<!doctype html><meta charset="utf-8"><body><script>addEventListener('error', (e) => say({ error: e.message + ' ' + e.filename + ':' + e.lineno })); const say = (x) => fetch('/said', { method: 'POST', body: JSON.stringify(x) });</script><script type="module">
import { mount, open, sizeOf } from '/template/world.js'; import { MODELS, PARTS } from '/template/models.js';
try {
  const want = ${JSON.stringify(names)}, ids = want === 'all' ? Object.keys(MODELS).filter((id) => !/^clawd/.test(id)) : want === 'parts' ? Object.keys(PARTS) : want, times = ${JSON.stringify(times)}, S = ${pixels}, columns = ${columns}, sizes = {}, seen = {}, small = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), N = 72; small.canvas.width = small.canvas.height = N; let before = null;
  open(ids); const cells = ids.flatMap((id) => times.map((t) => [id, t])), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = columns * S; c.height = Math.ceil(cells.length / columns) * S; g.fillStyle = '#f0f0f0'; g.fillRect(0, 0, c.width, c.height);
  cells.forEach(([id, [t, act, on]], i) => { const [w, h] = sizes[id] = sizeOf(id), k = (S * 0.62) / 720, m = mount(document.createElement('div'), id, w * k, h * k), x = (i % columns) * S + S / 2, y = Math.floor(i / columns) * S + S * 0.47; m.paint(t, on, act);
    small.clearRect(0, 0, N, N); small.drawImage(m.body, 0, 0, N, N); const d = small.getImageData(0, 0, N, N).data, me = seen[id] ??= { colour: 0, moves: 0, cut: 0 }; let there = 0, edge = 0, other = 0;
    for (let k = 0; k < N * N; k++) { const a = d[4 * k + 3], x0 = k % N, y0 = Math.floor(k / N); if (a > 200) me.colour = Math.max(me.colour, Math.max(d[4 * k], d[4 * k + 1], d[4 * k + 2]) - Math.min(d[4 * k], d[4 * k + 1], d[4 * k + 2])); if (a > 120) { there++; if (!x0 || !y0 || x0 === N - 1 || y0 === N - 1) edge++; } if (before?.id === id) { let q = 0; for (let j = 0; j < 4; j++) q += Math.abs(d[4 * k + j] - before.d[4 * k + j]); if (q > 60) other++; } }
    if (before?.id === id) me.moves = Math.max(me.moves, other / Math.max(1, there)); me.cut = Math.max(me.cut, edge / (4 * N)); if (!there) me.empty = act; before = { id, d };
    for (const q of [m.shade, m.body]) g.drawImage(q, x - (w * k) / 2 + parseFloat(q.style.left), y - (h * k) / 2 + parseFloat(q.style.top), parseFloat(q.style.width), parseFloat(q.style.height));
    g.fillStyle = '#444'; g.font = '16px sans-serif'; g.textAlign = 'center'; g.fillText(id + (times.length > 1 ? ' ' + act + ' s' : ''), x, (Math.floor(i / columns) + 1) * S - 12); });
  await say({ sizes, seen, png: c.toDataURL('image/png').split(',')[1] });
} catch (e) { await say({ error: String(e.stack ?? e) }); }
</script>`;
  let answer; const said = new Promise((ok) => { answer = ok; }), late = setTimeout(() => answer({ error: 'the models were not drawn within 80 s' }), 80000);
  const server = createServer((req, res) => {
    if (req.url === '/said') { let b = ''; req.on('data', (d) => { b += d; }); req.on('end', () => { res.end(); answer(JSON.parse(b)); }); return; }
    if (req.url === '/') { res.writeHead(200, { 'content-type': 'text/html' }); return void res.end(page); }
    const file = resolve(SKILL, `.${req.url}`); if (!file.startsWith(SKILL + sep) || !existsSync(file)) { res.writeHead(404); return void res.end(); }
    res.writeHead(200, { 'content-type': extname(file) === '.js' ? 'text/javascript' : 'application/octet-stream' }); res.end(readFileSync(file));
  });
  await new Promise((ok) => { server.listen(0, '127.0.0.1', ok); });
  const profile = mkdtempSync(join(tmpdir(), 'slab-models-')), child = spawn(browser() ?? die('no Chrome on this computer'), ['--headless=new', '--no-first-run', '--no-default-browser-check', '--mute-audio', `--user-data-dir=${profile}`, `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' }), result = await said;
  clearTimeout(late); server.close(); server.closeAllConnections?.(); await new Promise((ok) => { child.once('exit', ok); child.kill('SIGKILL'); setTimeout(ok, 1500); });
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* left in the temp folder */ }
  if (result.error) die(`the models cannot be drawn: ${result.error}`);
  return { sizes: result.sizes, seen: result.seen, png: Buffer.from(result.png, 'base64') };
}

if (isMain(import.meta.url)) {
  const [out, names, columns, pixels, times] = process.argv.slice(2);
  if (out) {
    const { png } = await drawModels(names === 'all' || names === 'parts' ? names : names.split(','), { ...(columns ? { columns: +columns } : {}), ...(pixels ? { pixels: +pixels } : {}), ...(times ? { times: times.split(',').map((t) => t.split(':').map(Number)) } : {}) });
    writeFileSync(out, png); console.log(out);
  } else {
    const { sizes, png } = await drawModels('all', { columns: 8, pixels: 330 }), file = join(SKILL, 'assets/objects/sizes.json'), sheet = join(SKILL, 'reference/objects.jpg'), before = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}, words = new Set(objectWords().map((o) => o.id));
    const pictures = Object.fromEntries(Object.entries(before).filter(([id]) => !sizes[id] && ['webp', 'png'].some((x) => existsSync(join(SKILL, 'assets/objects', `${id}.${x}`)))));
    writeFileSync(file, `${JSON.stringify({ ...sizes, ...pictures }).replace(/\],/g, '],\n')}\n`);
    const temp = join(tmpdir(), `slab-models-${process.pid}.png`); writeFileSync(temp, png); spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', temp, '-q:v', '4', '-update', '1', '-frames:v', '1', sheet]); rmSync(temp, { force: true });
    console.log(`${Object.keys(sizes).length} models, ${Object.keys(pictures).length} pictures: ${file}\n${sheet}`);
    for (const id of Object.keys(sizes)) if (!words.has(id)) console.log(`! "${id}" has no words in assets/objects/words.txt, so no sentence leads to it`);
  }
}
