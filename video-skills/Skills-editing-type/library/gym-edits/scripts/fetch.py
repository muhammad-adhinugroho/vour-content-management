"""Downloads what the user links to: YouTube (and other video sites, via yt-dlp), Google Drive "anyone with the link" files,
ncs.io song pages (the original mp3 + the NCS credit block) and plain direct file URLs. Standard library only, except yt-dlp."""
import html, http.cookiejar, os, re, subprocess, sys, urllib.parse, urllib.request

UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
MEDIA_EXT = ('.mp4', '.mov', '.m4v', '.mkv', '.webm', '.avi', '.mp3', '.wav', '.m4a', '.aac', '.flac', '.ogg', '.opus')


def drive_id(url):
    """the file id of a Google Drive link (file/d/<id>/view, open?id=<id>, uc?id=<id>, usercontent download?id=<id>) or None"""
    u = urllib.parse.urlparse(url)
    if not re.search(r'(^|\.)(drive|docs|drive\.usercontent)\.google\.com$', u.netloc or ''):
        return None
    m = re.search(r'/file/d/([A-Za-z0-9_-]{10,})', u.path)
    if m:
        return m.group(1)
    q = urllib.parse.parse_qs(u.query)
    if q.get('id'):
        return q['id'][0]
    return None


def is_ncs(url):
    u = urllib.parse.urlparse(url)
    return (u.netloc or '').lower() in ('ncs.io', 'www.ncs.io') and u.path.strip('/') != ''


def _opener():
    jar = http.cookiejar.CookieJar()
    op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
    op.addheaders = [('User-Agent', UA)]
    return op, jar


def _filename(resp, fallback):
    cd = resp.headers.get('Content-Disposition') or ''
    m = re.search(r"filename\*=UTF-8''([^;]+)", cd) or re.search(r'filename="?([^";]+)"?', cd)
    if m:
        return urllib.parse.unquote(m.group(1)).strip()
    name = os.path.basename(urllib.parse.urlparse(resp.geturl()).path)
    return name if os.path.splitext(name)[1].lower() in MEDIA_EXT else fallback


def _save(resp, dest_dir, stem, fallback_ext):
    name = _filename(resp, stem + fallback_ext)
    ext = os.path.splitext(name)[1].lower() or fallback_ext
    out = os.path.join(dest_dir, stem + ext)
    tmp = out + '.part'
    got = 0
    with open(tmp, 'wb') as f:
        while True:
            b = resp.read(1 << 20)
            if not b:
                break
            f.write(b); got += len(b)
            if got % (50 << 20) < (1 << 20):
                print(f'  {got / 1e6:.0f} MB', flush=True)
    os.replace(tmp, out)
    return out


def drive_confirm(page, file_id):
    """the real download URL from Drive's "can't scan this file for viruses" page (new form or old confirm token), or None"""
    m = re.search(r'<form[^>]+id="download-form"[^>]+action="([^"]+)"', page) or re.search(r'<form[^>]+action="([^"]+)"[^>]*>', page)
    if m and 'download' in m.group(1):
        action = html.unescape(m.group(1))
        form = page[m.start(): page.find('</form>', m.start()) + 7]
        fields = dict(re.findall(r'<input[^>]+type="hidden"[^>]+name="([^"]+)"[^>]+value="([^"]*)"', form))
        fields.update({k: v for v, k in re.findall(r'<input[^>]+type="hidden"[^>]+value="([^"]*)"[^>]+name="([^"]+)"', form)})
        fields.setdefault('id', file_id)
        return action + ('&' if '?' in action else '?') + urllib.parse.urlencode({k: html.unescape(v) for k, v in fields.items()})
    m = re.search(r'confirm=([0-9A-Za-z_-]+)', page)
    if m:
        return f'https://drive.google.com/uc?export=download&confirm={m.group(1)}&id={file_id}'
    return None


def get_drive(url, dest_dir, stem, fallback_ext):
    fid = drive_id(url)
    op, jar = _opener()
    first = f'https://drive.usercontent.google.com/download?id={fid}&export=download&confirm=t'
    for attempt in (first, f'https://drive.google.com/uc?export=download&id={fid}'):
        resp = op.open(attempt, timeout=60)
        ctype = resp.headers.get('Content-Type', '')
        if 'text/html' not in ctype:
            return _save(resp, dest_dir, stem, fallback_ext)
        page = resp.read().decode('utf-8', 'replace')
        token = next((c.value for c in jar if c.name.startswith('download_warning')), None)
        nxt = drive_confirm(page, fid) or (f'https://drive.google.com/uc?export=download&confirm={token}&id={fid}' if token else None)
        if nxt:
            resp = op.open(nxt, timeout=60)
            if 'text/html' not in resp.headers.get('Content-Type', ''):
                return _save(resp, dest_dir, stem, fallback_ext)
    sys.exit('Google Drive did not give the file. In Drive: Share -> General access -> "Anyone with the link", then send the link again.')


def ncs_page(url):
    """(mp3 URL, credit text) from an ncs.io song page"""
    op, _ = _opener()
    page = op.open(url, timeout=60).read().decode('utf-8', 'replace')
    links = re.findall(r'https://audio\.ncs\.io/[^"\'\s\\]+?\.mp3', page)
    mp3 = next((l for l in links if '/original-' in l), links[0] if links else None)
    if not mp3:
        sys.exit(f'no song file found on {url}')
    m = re.search(r'<code[^>]*>(Song:.*?NoCopyrightSounds.*?)</code>', page, re.S)
    if m:
        credit = html.unescape(m.group(1)).replace('\\n', '\n').strip()
    else:
        artist = re.search(r'data-ga-artist="([^"]+)"', page); song = re.search(r'data-ga-song="([^"]+)"', page)
        a = html.unescape(artist.group(1)) if artist else 'ARTIST'; s = html.unescape(song.group(1)) if song else 'TITLE'
        credit = f'Song: {a} - {s} [NCS Release]\nMusic provided by NoCopyrightSounds\nFree Download/Stream: {url}'
    return mp3, credit


def fetch(url, dest_dir, stem, kind='video'):
    """downloads `url` to dest_dir/stem.<ext> and returns (path, credit text or None). kind: video | audio"""
    os.makedirs(dest_dir, exist_ok=True)
    for f in os.listdir(dest_dir):
        if os.path.splitext(f)[0] == stem:
            os.remove(os.path.join(dest_dir, f))
    ext = '.mp4' if kind == 'video' else '.mp3'
    if drive_id(url):
        print('downloading from Google Drive', flush=True)
        return get_drive(url, dest_dir, stem, ext), None
    if is_ncs(url):
        mp3, credit = ncs_page(url)
        print(f'downloading {mp3}', flush=True)
        op, _ = _opener()
        return _save(op.open(mp3, timeout=60), dest_dir, stem, '.mp3'), credit
    path = urllib.parse.urlparse(url).path.lower()
    if path.endswith(MEDIA_EXT):
        print('downloading the file', flush=True)
        op, _ = _opener()
        return _save(op.open(url, timeout=60), dest_dir, stem, ext), None
    print('downloading with yt-dlp', flush=True)
    ff = os.environ.get('GYM_FFMPEG') or 'ffmpeg'
    fmt = 'bv*[height<=1080][ext=mp4]+ba[ext=m4a]/bv*[height<=1080]+ba/b[height<=1080]/b' if kind == 'video' else 'ba/b'
    cmd = [sys.executable, '-m', 'yt_dlp', '--no-playlist', '-f', fmt, '-o', os.path.join(dest_dir, stem + '.%(ext)s')]
    if kind == 'video':
        cmd += ['--merge-output-format', 'mp4']
    if os.path.isabs(ff):
        cmd += ['--ffmpeg-location', ff]
    if os.environ.get('GYM_NODE'):
        cmd += ['--js-runtimes', 'node:' + os.environ['GYM_NODE']]
    r = subprocess.run(cmd + [url])
    got = sorted(f for f in os.listdir(dest_dir) if os.path.splitext(f)[0] == stem and not f.endswith('.part'))
    if r.returncode or not got:
        sys.exit('download failed. Download it yourself (any way you like) and pass the file instead of the link.')
    return os.path.join(dest_dir, got[0]), None


if __name__ == '__main__':
    # tests that need no network: link parsing and the Drive confirm page
    for u, want in [('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp_q-r/view?usp=sharing', '1AbCdEfGhIjKlMnOp_q-r'),
                    ('https://drive.google.com/open?id=1AbCdEfGhIjKlMnOp_q-r', '1AbCdEfGhIjKlMnOp_q-r'),
                    ('https://drive.google.com/uc?id=1AbCdEfGhIjKlMnOp_q-r&export=download', '1AbCdEfGhIjKlMnOp_q-r'),
                    ('https://drive.usercontent.google.com/download?id=1AbCdEfGhIjKlMnOp_q-r&export=download', '1AbCdEfGhIjKlMnOp_q-r'),
                    ('https://www.youtube.com/watch?v=abc', None), ('https://ncs.io/pullup', None)]:
        assert drive_id(u) == want, (u, drive_id(u))
    page = ('<html><form id="download-form" action="https://drive.usercontent.google.com/download" method="get">'
            '<input type="hidden" name="id" value="1AbC"><input type="hidden" name="export" value="download">'
            '<input type="hidden" name="confirm" value="t"><input type="hidden" name="uuid" value="u-1"></form></html>')
    u = drive_confirm(page, '1AbC')
    q = urllib.parse.parse_qs(urllib.parse.urlparse(u).query)
    assert u.startswith('https://drive.usercontent.google.com/download?') and q['confirm'] == ['t'] and q['uuid'] == ['u-1'] and q['id'] == ['1AbC'], u
    assert 'confirm=XyZ1' in drive_confirm('<a href="/uc?export=download&amp;confirm=XyZ1&amp;id=1AbC">Download anyway</a>', '1AbC')
    assert is_ncs('https://ncs.io/pullup') and not is_ncs('https://ncs.io/')
    print('fetch tests OK')
