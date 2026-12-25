// Current artwork from its makers, Google's product icons above all -> assets/Logos/<id>.svg, a picture on a square that every
// style uses like any other logo.
//   node official.mjs [--only gmail,upscayl]     downloads, about 8 MB for all of them: ask the user first
//   node official.mjs --from <folder>            from files that are already there, named by logo id (gmail.svg, chrome.png)
// The artwork is its maker's. It is shown to name a product, unchanged, and never as if they had made the video. It may not be
// passed on, which is why assets/ is outside git.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { BRAND_CATALOG } from './brands.mjs';
import { LOGOS_DIR } from './tech.mjs';

const ADDRESS = {
  help: (name) => `https://knowledge.workspace.google.com/static/images/icons/product/${name}.svg`,
  brand: (name) => `https://www.gstatic.com/images/branding/productlogos/${name}/192px.svg`,
  about: (path) => `https://www.gstatic.com/marketing-cms/assets/images/${path}=s0`,
  web: (url) => url,
};
const TYPE = { '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1]?.split(',') ?? [] : null;
const at = process.argv.indexOf('--from'), folder = at > 0 ? process.argv[at + 1] : null;
if (at > 0 && !existsSync(folder ?? '')) { console.error('official: --from needs the folder with the files'); process.exit(1); }

async function fileOf({ id, official }) {
  if (folder) { const name = readdirSync(folder).find((f) => f.slice(0, -extname(f).length) === id); return name && { data: readFileSync(join(folder, name)), type: TYPE[extname(name)] }; }
  const [kind, name] = official.source.split(/:(.*)/), url = ADDRESS[kind](name), r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return { data: Buffer.from(await r.arrayBuffer()), type: TYPE[extname(url.replace(/=s0$/, ''))] };
}

function browser() {
  const known = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/chromium'];
  const cache = join(homedir(), '.cache', 'hyperframes', 'chrome'), own = existsSync(cache) ? readdirSync(cache, { recursive: true }).find((f) => f.endsWith('/chrome-headless-shell')) : null;
  return [process.env.CHROME_PATH, own && join(cache, own), ...known].find((p) => p && existsSync(p));
}

/** In the page: each icon without its empty edge, in the middle of a square. A vector is drawn at 640 px, so it looks the same
 *  in Safari, which cannot draw all of Google's gradients; a picture keeps its own size. */
async function square() {
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
  const out = {};
  for (const id of await (await fetch('list')).json()) {
    try {
      const im = new Image(); im.src = `file/${id}`; await im.decode();
      const vector = (await fetch(`file/${id}`, { method: 'HEAD' })).headers.get('content-type').includes('svg'), k = vector ? 1280 / Math.max(im.naturalWidth, im.naturalHeight) : 1;
      const [a, g] = canvas(Math.round(im.naturalWidth * k), Math.round(im.naturalHeight * k)); g.drawImage(im, 0, 0, a.width, a.height);
      const { data } = g.getImageData(0, 0, a.width, a.height); let x0 = a.width, y0 = a.height, x1 = -1, y1 = -1;
      for (let i = 3, n = 0; i < data.length; i += 4, n++) if (data[i] > 8) { const x = n % a.width, y = (n - x) / a.width; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const w = x1 - x0 + 1, h = y1 - y0 + 1, side = Math.max(w, h), to = vector ? Math.min(640, side) : side, z = to / side, [b, d] = canvas(to, to);
      d.imageSmoothingQuality = 'high'; d.drawImage(a, x0, y0, w, h, ((side - w) / 2) * z, ((side - h) / 2) * z, w * z, h * z);
      out[id] = b.toDataURL('image/webp', 0.95);
    } catch (e) { out[id] = `! ${e.message}`; }
  }
  await fetch('done', { method: 'POST', body: JSON.stringify(out) });
}

const files = new Map(), failed = [], want = BRAND_CATALOG.filter((b) => b.official && (!only || only.includes(b.id)));
for (let i = 0; i < want.length; i += 8) await Promise.all(want.slice(i, i + 8).map(async (b) => { const f = await fileOf(b).catch((e) => { failed.push(`${b.id}: ${e.message}`); }); if (f) files.set(b.id, f); else if (folder) failed.push(`${b.id}: not in ${folder}`); }));
const chrome = browser();
if (!chrome) { console.error('official: needs Google Chrome, or the renderer\'s own: npx hyperframes browser ensure'); process.exit(1); }
let done;
const answer = new Promise((ok) => { done = ok; });
const server = createServer((req, res) => {
  const f = files.get(req.url.replace('/file/', ''));
  if (f) { res.writeHead(200, { 'content-type': f.type }); return void res.end(req.method === 'HEAD' ? undefined : f.data); }
  if (req.url === '/list') return void res.end(JSON.stringify([...files.keys()]));
  if (req.url === '/done') { let body = ''; req.on('data', (d) => { body += d; }); req.on('end', () => { res.end(); done(JSON.parse(body)); }); return; }
  res.writeHead(200, { 'content-type': 'text/html' }); res.end(`<!doctype html><script type="module">(${square})()</script>`);
});
await new Promise((ok) => { server.listen(0, '127.0.0.1', ok); });
const profile = mkdtempSync(join(tmpdir(), 'logos-')), child = spawn(chrome, ['--headless=new', '--no-first-run', `--user-data-dir=${profile}`, `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' });
const late = setTimeout(() => { console.error('official: the browser gave no answer in 90 s'); child.kill(); process.exit(1); }, 90000), pictures = await answer;
clearTimeout(late); server.close(); server.closeAllConnections?.();
await new Promise((ok) => { child.once('exit', ok); child.kill('SIGKILL'); setTimeout(ok, 1500); });
try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* left in the temp folder */ }      // Chrome's helpers may still be writing there: a leftover in the temp folder is no reason to fail
mkdirSync(LOGOS_DIR, { recursive: true });
let count = 0;
for (const [id, src] of Object.entries(pictures)) {
  if (!src.startsWith('data:')) { failed.push(`${id}: ${src}`); continue; }
  writeFileSync(join(LOGOS_DIR, `${id}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 640 640"><image width="640" height="640" href="${src}"/></svg>\n`); count++;
}
console.log(`${count} icons → ${LOGOS_DIR}${failed.length ? `\nnot written:\n  ${failed.join('\n  ')}` : ''}`);
