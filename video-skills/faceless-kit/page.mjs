// Opens a built page once in a headless browser and brings back what it says about itself: layout advice or an error.
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };

export function browser() {
  const known = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/chromium'];
  const hit = known.find((p) => p && existsSync(p));
  if (hit) return hit;
  const search = (dir, depth) => {
    for (const e of existsSync(dir) ? readdirSync(dir, { withFileTypes: true }) : []) {
      if (e.isFile() && e.name === 'chrome-headless-shell') return join(dir, e.name);
      const found = e.isDirectory() && depth > 0 ? search(join(dir, e.name), depth - 1) : null;
      if (found) return found;
    }
    return null;
  };
  return search(join(homedir(), '.cache', 'hyperframes', 'chrome'), 5) ?? search(join(homedir(), '.cache', 'puppeteer'), 5);
}

/** {notes: [...], problems: [...]} or {error: '...'}; null when there is no browser to ask. */
export async function askPage(comp, seconds = 90) {
  const chrome = browser(), root = resolve(comp);
  if (!chrome) return null;
  let answer;
  const said = new Promise((ok) => { answer = ok; });
  const ask = `<script>(()=>{const go=setInterval(()=>{const a=window.__edit||(window.__hfStartupError&&{error:window.__hfStartupError});if(!a)return;clearInterval(go);fetch('/__said',{method:'POST',body:JSON.stringify(a)})},60)})()</script>`;
  const server = createServer((req, res) => {
    if (req.url === '/__said') { let body = ''; req.on('data', (d) => { body += d; }); req.on('end', () => { res.end(); answer(JSON.parse(body)); }); return; }
    const file = resolve(root, `.${decodeURIComponent(req.url.split('?')[0])}`);
    if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); return void res.end(); }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    if (file === join(root, 'index.html')) res.end(readFileSync(file, 'utf8').replace('<head>', '<head><script>window.__editInspect = true</script>').replace('</body>', `${ask}</body>`)); else createReadStream(file).pipe(res);
  });
  await new Promise((ok) => { server.listen(0, '127.0.0.1', ok); });
  const profile = mkdtempSync(join(tmpdir(), 'edit-'));
  // some agents run their commands in a sandbox. Inside one the browser cannot make its own and starts without ever loading a page: then it
  // is started again without it, the one around it holds. The page is our own and comes from this computer.
  let child;
  const open = (more = []) => {
    child = spawn(chrome, [...more, '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio', '--window-size=1080,1920', `--user-data-dir=${profile}`, `http://127.0.0.1:${server.address().port}/index.html`], { stdio: ['ignore', 'ignore', 'pipe'] });
    const mine = child; let again = more.length > 0;
    mine.on('error', () => answer({ error: `could not start ${chrome}` }));
    mine.stderr.on('data', (d) => { if (!again && /sandbox initialization failed|Failed to initialize sandbox/i.test(d)) { again = true; mine.once('exit', () => open(['--no-sandbox'])); mine.kill('SIGKILL'); } });
  };
  open();
  const late = setTimeout(() => answer({ error: `the page did not finish loading in ${seconds} s; open comp/index.html in a browser and read its console` }), seconds * 1000);
  const result = await said;
  clearTimeout(late); server.close(); server.closeAllConnections?.();
  await new Promise((ok) => { child.once('exit', ok); child.kill('SIGKILL'); setTimeout(ok, 1500); });
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* left in the temp folder */ }      // Chrome's helpers may still be writing there: a leftover in the temp folder is no reason to fail
  return result;
}
