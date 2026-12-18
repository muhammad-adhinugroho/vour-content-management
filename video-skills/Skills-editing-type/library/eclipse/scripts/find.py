"""Free photos to cut out: Wikimedia Commons, CC0 and public domain only.
  find.py search <video dir> <name> "<words>"          src/<name>.png (numbered thumbnails) + src/<name>.json
  find.py get    <video dir> <name> <number> <out> [--width 2400]    src/<out>.jpg + a line in src/CREDITS.txt
Commons limits fast requests: this waits between thumbnails, so a search takes about 30 s."""
import sys, json, time, io, re, urllib.request, urllib.parse
from pathlib import Path
from PIL import Image, ImageDraw
UA = {'User-Agent': 'poster-asset-finder/1.0 (generic client)'}
def get(u):
    for k in range(7):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()
        except Exception as e:
            if '429' in str(e): time.sleep(6 + 5 * k); continue
            if k < 2: time.sleep(2); continue
            raise
def api(p): return json.loads(get('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode({'action': 'query', 'format': 'json', **p})))
mode, D, name = sys.argv[1], Path(sys.argv[2]), sys.argv[3]; S = D / 'src'; S.mkdir(parents=True, exist_ok=True)
if mode == 'search':
    d = api({'generator': 'search', 'gsrsearch': sys.argv[4] + ' filetype:bitmap haswbstatement:P275=Q6938433|P6216=Q19652', 'gsrnamespace': 6, 'gsrlimit': int(sys.argv[sys.argv.index('--n') + 1]) if '--n' in sys.argv else 36, 'prop': 'imageinfo', 'iiprop': 'url|size|extmetadata', 'iiurlwidth': 250})
    R = []
    for pg in sorted(d.get('query', {}).get('pages', {}).values(), key=lambda x: x.get('index', 0)):
        ii = pg['imageinfo'][0]; lic = ii.get('extmetadata', {}).get('LicenseShortName', {}).get('value', '')
        if re.search(r'CC0|Public domain|PDM|No restrictions', lic, re.I) and max(ii['width'], ii['height']) >= 900: R.append(dict(title=pg['title'], thumb=ii.get('thumburl'), w=ii['width'], h=ii['height'], lic=lic))
    c = 250; W = 6; sh = Image.new('RGB', (W * c, max(1, (len(R) + W - 1) // W) * c), (40, 40, 40)); dr = ImageDraw.Draw(sh)
    for k, r in enumerate(R):
        x, y = (k % W) * c, (k // W) * c
        try: im = Image.open(io.BytesIO(get(r['thumb']))).convert('RGB'); im.thumbnail((c - 6, c - 22)); sh.paste(im, (x, y + 16))
        except Exception as e: dr.text((x, y + 60), str(e)[:34], fill='red')
        dr.text((x + 2, y + 2), f"{k}  {r['w']}x{r['h']}  {r['lic'][:14]}", fill='yellow'); time.sleep(0.8)
    sh.save(S / f'{name}.png'); (S / f'{name}.json').write_text(json.dumps(R, indent=1), encoding='utf-8')
    for k, r in enumerate(R): print(k, r['title'][:90], r['lic'], f"{r['w']}x{r['h']}")
    print(f'look at {S / (name + ".png")}, then: get ... {name} <number> <out>')
else:
    i, out = int(sys.argv[4]), sys.argv[5]; w = int(sys.argv[sys.argv.index('--width') + 1]) if '--width' in sys.argv else 2400
    r = json.loads((S / f'{name}.json').read_text(encoding='utf-8'))[i]
    ii = list(api({'titles': r['title'], 'prop': 'imageinfo', 'iiprop': 'url|extmetadata', 'iiurlwidth': w})['query']['pages'].values())[0]['imageinfo'][0]
    im = Image.open(io.BytesIO(get(ii.get('thumburl') or ii['url']))).convert('RGB'); im.save(S / f'{out}.jpg', quality=95)
    with open(S / 'CREDITS.txt', 'a', encoding='utf-8') as f: f.write(f"{out}\t{r['title']}\t{r['lic']}\t{ii['descriptionurl']}\n")
    print(S / f'{out}.jpg', im.size, r['lic'])
