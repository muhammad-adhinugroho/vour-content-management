#!/usr/bin/env python3
"""Search Wikimedia Commons for freely licensed pictures per card slot and download thumbnails + credits.
Usage: fetch_images.py <outdir> <slot>=<query> [<slot>=<query> ...]   (4 results per query)"""
import json, os, sys, urllib.parse, urllib.request, urllib.error, concurrent.futures as cf
UA = 'PapercutDemo/1.0 (personal video project)'
OK = ('public domain', 'cc0', 'cc by', 'cc-by', 'pd', 'no restrictions')
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
import time
def get(url, tries=6):
    for k in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=40) as r:
                data = r.read(); time.sleep(0.8); return data
        except urllib.error.HTTPError as e:
            if e.code == 429 and k < tries - 1: time.sleep(4 * (k + 1)); continue
            raise
def search(slot, q, n=4):
    u = ('https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=12'
         f'&gsrsearch={urllib.parse.quote(q + " filetype:bitmap")}&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=1100')
    j = json.loads(get(u)); rows = []
    pages = sorted(j.get('query', {}).get('pages', {}).values(), key=lambda p: p.get('index', 99))
    for p in pages:
        ii = p['imageinfo'][0]; m = ii.get('extmetadata', {})
        lic = (m.get('LicenseShortName', {}).get('value') or '').strip()
        if not any(k in lic.lower() for k in OK): continue
        if ii.get('width', 0) < 500: continue
        rows.append(dict(slot=slot, query=q, title=p['title'], license=lic, page=ii.get('descriptionurl'),
                         artist=urllib.parse.unquote(m.get('Artist', {}).get('value', ''))[:200], thumb=ii.get('thumburl')))
        if len(rows) >= n: break
    for k, r in enumerate(rows):
        ext = os.path.splitext(r['thumb'].split('?')[0])[1].lower() or '.jpg'
        fn = os.path.join(out, f'{slot}_{k}{ext}')
        try:
            open(fn, 'wb').write(get(r['thumb'])); r['file'] = fn
        except Exception as e:
            r['file'] = None; r['err'] = str(e)
    return rows
jobs = [a.split('=', 1) for a in sys.argv[2:]]
allrows = []
with cf.ThreadPoolExecutor(1) as ex:
    for rows in ex.map(lambda sq: search(*sq), jobs): allrows += rows
old = []
cred = os.path.join(out, 'credits.json')
if os.path.exists(cred): old = json.load(open(cred))
json.dump(old + allrows, open(cred, 'w'), indent=1)
for r in allrows: print(r['slot'], '|', r['license'], '|', r['title'][:70], '|', 'ok' if r.get('file') else r.get('err'))
