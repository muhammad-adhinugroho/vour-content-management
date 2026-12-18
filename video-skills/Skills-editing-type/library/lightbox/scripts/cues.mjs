// Reads the sound cues the scenes register (lightbox.js cue()) by opening the composition in a headless browser. -> work/cues.json
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import os from 'node:os'; import { spawnSync, spawn } from 'node:child_process';
const dir = path.resolve(process.argv[2]), C = path.join(dir, 'comp'), WIN = process.platform === 'win32', H = os.homedir();
function browser() {
  const c = [process.env.LB_CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe', path.join(process.env.LOCALAPPDATA || H, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'];
  const hit = c.find((p) => p && fs.existsSync(p)); if (hit) return hit;
  // no Chrome or Edge installed: the renderer's own (npx hyperframes browser ensure)
  const find = (d, n) => { let e = []; try { e = fs.readdirSync(d, { withFileTypes: true }); } catch { return null; } for (const x of e) { const f = path.join(d, x.name); if (x.isFile() && /^chrome-headless-shell(\.exe)?$/.test(x.name)) return f; if (x.isDirectory() && n > 0) { const r = find(f, n - 1); if (r) return r; } } return null; };
  return find(path.join(H, '.cache', 'hyperframes', 'chrome'), 5);
}
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const POST = `<script>(function(){var n=0,k=setInterval(function(){var c=document.getElementById('cues');if(c){clearInterval(k);fetch('/__cues',{method:'POST',body:c.textContent});}else if(++n>600)clearInterval(k);},100);})()</script>`;
let done = false, p = null, prof = null;
function stop(code) { if (p) { if (WIN) spawnSync('taskkill', ['/T', '/F', '/PID', String(p.pid)], { stdio: 'ignore' }); else p.kill('SIGKILL'); } srv.close(); setTimeout(() => { try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 3 }); } catch { /* Windows may still hold it */ } process.exit(code); }, 400); }
const srv = http.createServer((q, r) => {
  if (q.url === '/__cues') { let b = ''; q.on('data', (d) => { b += d; }); q.on('end', () => { r.end('ok'); if (done) return; done = true; fs.writeFileSync(path.join(dir, 'work', 'cues.json'), b, 'utf8'); console.log(JSON.parse(b).length, 'cues -> work/cues.json'); stop(0); }); return; }
  const f = path.join(C, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(C) || !fs.existsSync(f) || /\.(mp4|webm)$/.test(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  if (path.basename(f) === 'index.html') return r.end(fs.readFileSync(f, 'utf8').replace('</body>', POST + '</body>')); fs.createReadStream(f).pipe(r);
});
srv.listen(0, '127.0.0.1', () => {
  const b = browser(); if (!b) { console.error('no Chrome or Edge found: run  node lb.mjs setup'); process.exit(1); }
  prof = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-'));
  p = spawn(b, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-extensions', `--user-data-dir=${prof}`, '--enable-unsafe-swiftshader', '--window-size=1080,1920', '--remote-debugging-port=0', `http://127.0.0.1:${srv.address().port}/index.html`], { stdio: 'ignore' });
  p.on('error', (e) => { console.error('could not start', b, e.message); process.exit(1); });
  setTimeout(() => { if (!done) { console.error('timeout: the page never finished (open comp/index.html in a browser and read its console)'); stop(1); } }, 90000);
});
