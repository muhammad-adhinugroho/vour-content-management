"""Downloads one file and checks it: a dropped or slow line carries on from where it stopped (get.py <url> <file> [size])."""
import os, sys, time, urllib.request


def get(url, path, size=0, tries=8):
    part = str(path) + '.part'; why = ''
    for k in range(tries):
        have = os.path.getsize(part) if os.path.exists(part) else 0
        if size and have > size: os.remove(part); have = 0
        if not (size and have == size):
            try:
                q = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (amethyst)', **({'Range': f'bytes={have}-'} if have else {})})
                with urllib.request.urlopen(q, timeout=60) as r:
                    total = int(r.headers.get('Content-Length') or 0) + (have if r.status == 206 else 0)
                    with open(part, 'ab' if have and r.status == 206 else 'wb') as f:
                        while True:
                            b = r.read(1 << 20)
                            if not b: break
                            f.write(b)
                size = size or total
            except Exception as e: why = str(e)
        n = os.path.getsize(part) if os.path.exists(part) else 0
        if n and (n == size or (not size and not why)): os.replace(part, path); return
        print(f'    {n / 1e6:.0f} MB so far, carrying on ({why or "the line dropped"})', flush=True); why = ''; time.sleep(min(20, 2 + 3 * k))
    sys.exit(f'could not download {url}: run setup again, it carries on from here')


def read(url, headers=None, tries=7):
    """The bytes of a small file (a page, a picture); carries on when the line drops before the end."""
    got = b''; total = None; err = None
    for k in range(tries):
        try:
            q = urllib.request.Request(url, headers={**(headers or {}), **({'Range': f'bytes={len(got)}-'} if got else {})})
            with urllib.request.urlopen(q, timeout=60) as r:
                if r.status != 206: got = b''
                n = r.headers.get('Content-Length'); total = len(got) + int(n) if n and not r.headers.get('Content-Encoding') else None
                while True:
                    b = r.read(1 << 16)
                    if not b: break
                    got += b
            if total is None or len(got) >= total: return got
            err = Exception('the line dropped')
        except Exception as e:
            err = e
            if '429' in str(e): time.sleep(6 + 5 * k); continue
            if '404' in str(e) or '403' in str(e): break
        time.sleep(1 + k)
    raise err


if __name__ == '__main__': get(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 0)
