"""Download what the user links to: a Google Drive share link, an ncs.io song page, a plain direct file link, or
anything yt-dlp knows (YouTube, Instagram, TikTok, Vimeo...). Standard library only, apart from yt-dlp."""
import html, http.cookiejar, os, re, shutil, subprocess as sp, sys, urllib.parse, urllib.request

UA = 'Mozilla/5.0 (vlog-edits skill; +https://ncs.io)'
MEDIA = ('.mp4', '.mov', '.m4v', '.mkv', '.webm', '.avi', '.mp3', '.wav', '.m4a', '.aac', '.flac', '.ogg', '.opus')


def drive_id(url):
    """The file id of a Google Drive link (file/d/<id>/view, open?id=, uc?id=, drive.usercontent.google.com/download?id=)."""
    u = urllib.parse.urlparse(url)
    if not re.search(r'(^|\.)(drive|docs)\.google\.com$|^drive\.usercontent\.google\.com$', u.netloc):
        return None
    m = re.search(r'/file/d/([A-Za-z0-9_-]{10,})', u.path)
    if m:
        return m[1]
    q = urllib.parse.parse_qs(u.query)
    if q.get('id'):
        return q['id'][0]
    return None


def confirm_url(page, file_id):
    """Drive's 'can't scan this file for viruses' page: rebuild the form it submits (or the old confirm=XXXX link)."""
    m = re.search(r'<form[^>]+id="download-form"[^>]+action="([^"]+)"', page) or re.search(r'<form[^>]+action="([^"]+)"', page)
    if m:
        action = html.unescape(m[1])
        fields = dict(re.findall(r'<input[^>]+type="hidden"[^>]+name="([^"]+)"[^>]+value="([^"]*)"', page))
        fields.update({k: v for v, k in re.findall(r'<input[^>]+type="hidden"[^>]+value="([^"]*)"[^>]+name="([^"]+)"', page)})
        fields.setdefault('id', file_id)
        return action + ('&' if '?' in action else '?') + urllib.parse.urlencode(fields)
    m = re.search(r'confirm=([0-9A-Za-z_-]+)', page)
    if m:
        return f'https://drive.usercontent.google.com/download?id={file_id}&export=download&confirm={m[1]}'
    return None


def _open(opener, url):
    return opener.open(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60)


def _save(resp, outdir, stem, fallback_ext):
    cd = resp.headers.get('Content-Disposition') or ''
    m = re.search(r"filename\*=UTF-8''([^;]+)", cd) or re.search(r'filename="?([^";]+)"?', cd)
    name = urllib.parse.unquote(m[1]) if m else os.path.basename(urllib.parse.urlparse(resp.geturl()).path)
    ext = os.path.splitext(name)[1].lower()
    if ext not in MEDIA:
        ext = fallback_ext
    out = os.path.join(outdir, stem + ext); part = out + '.part'
    total = int(resp.headers.get('Content-Length') or 0); got = 0; step = 0
    with open(part, 'wb') as f:
        while True:
            b = resp.read(1 << 20)
            if not b:
                break
            f.write(b); got += len(b)
            if total and got * 10 // total > step:
                step = got * 10 // total; print(f'    {got / 1e6:.0f}/{total / 1e6:.0f} MB', flush=True)
    os.replace(part, out)
    return out


def drive(url, outdir, stem, ext):
    fid = drive_id(url)
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    link = f'https://drive.usercontent.google.com/download?id={fid}&export=download'
    for _ in range(3):
        resp = _open(opener, link)
        ctype = resp.headers.get('Content-Type', '')
        if 'text/html' not in ctype:
            return _save(resp, outdir, stem, ext)
        page = resp.read().decode('utf-8', 'replace')
        nxt = confirm_url(page, fid)
        if not nxt or nxt == link:
            break
        link = nxt
    raise SystemExit('Google Drive did not give the file. Share it as "Anyone with the link" (Viewer) and send that link again.')


def ncs(url, outdir, project_dir):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    page = urllib.request.urlopen(req, timeout=60).read().decode('utf-8', 'replace')
    slug = urllib.parse.urlparse(url).path.strip('/').split('/')[-1].lower()
    links = re.findall(r'https://audio\.ncs\.io/[^"\'\\\s]+?\.mp3', page)
    pick = ([l for l in links if f'/{slug}/original-' in l.lower()] or [l for l in links if '/original-' in l] or links)
    if not pick:
        raise SystemExit('no song file found on that ncs.io page: download the MP3 there and pass the file instead')
    m = re.search(r'Song: ([^\\<"]+?) \[NCS Release\]', page)
    title = html.unescape(m[1]).strip() if m else slug
    credit = f'Song: {title} [NCS Release]\nMusic provided by NoCopyrightSounds\nFree Download/Stream: {url}\n'
    with open(os.path.join(project_dir, 'MUSIC_CREDIT.txt'), 'w', encoding='utf-8') as f:
        f.write(credit)
    print('  NCS credit for the video description (also in MUSIC_CREDIT.txt):\n' + ''.join('    ' + l + '\n' for l in credit.splitlines()), flush=True)
    resp = urllib.request.urlopen(urllib.request.Request(pick[0], headers={'User-Agent': UA}), timeout=60)
    return _save(resp, outdir, 'song', '.mp3')


def ytdlp(url, outdir, audio_only, ffmpeg):
    tmpl = os.path.join(outdir, ('song' if audio_only else 'video') + '.%(ext)s')
    fmt = 'ba/b' if audio_only else 'bv*[height<=1080][ext=mp4]+ba[ext=m4a]/bv*[height<=1080]+ba/b[height<=1080]/b'
    base = [sys.executable, '-m', 'yt_dlp', '--no-playlist', '-f', fmt, '-o', tmpl, '--ffmpeg-location', ffmpeg]
    if not audio_only:
        base += ['--merge-output-format', 'mp4']
    node = shutil.which('node')
    tries = ([base + ['--js-runtimes', 'node' + (':' + node if node else '')]] if 'youtu' in url.lower() else []) + [base]
    for a in tries:
        if sp.run(a + [url]).returncode == 0:
            break
    else:
        raise SystemExit('download failed. Check the link (public? not private?), or download the file yourself and pass its path.')
    got = [os.path.join(outdir, f) for f in os.listdir(outdir) if f.startswith(('song.' if audio_only else 'video.')) and not f.endswith('.part')]
    if not got:
        raise SystemExit('download finished but no file was found in ' + outdir)
    return max(got, key=os.path.getmtime)


def fetch(url, outdir, audio_only, ffmpeg, project_dir):
    os.makedirs(outdir, exist_ok=True)
    stem, ext = ('song', '.mp3') if audio_only else ('video', '.mp4')
    host = urllib.parse.urlparse(url).netloc.lower()
    if drive_id(url):
        print('  downloading from Google Drive', flush=True); return drive(url, outdir, stem, ext)
    if host.endswith('ncs.io') and not host.startswith('audio.'):
        print('  downloading from NCS', flush=True); return ncs(url, outdir, project_dir)
    if os.path.splitext(urllib.parse.urlparse(url).path)[1].lower() in MEDIA:
        print('  downloading', url, flush=True)
        return _save(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60), outdir, stem, ext)
    print('  downloading with yt-dlp', flush=True)
    return ytdlp(url, outdir, audio_only, ffmpeg)


if __name__ == '__main__':  # self-check of the link parsing and the Drive confirm page (no network)
    ids = [drive_id(u) for u in ('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing', 'https://drive.google.com/open?id=1AbCdEfGhIjKlMnOp',
                                 'https://drive.google.com/uc?id=1AbCdEfGhIjKlMnOp&export=download', 'https://drive.usercontent.google.com/download?id=1AbCdEfGhIjKlMnOp')]
    assert ids == ['1AbCdEfGhIjKlMnOp'] * 4, ids
    assert drive_id('https://www.youtube.com/watch?v=x') is None
    page = ('<form id="download-form" action="https://drive.usercontent.google.com/download" method="get">'
            '<input type="hidden" name="id" value="1AbCdEfGhIjKlMnOp"><input type="hidden" name="export" value="download">'
            '<input type="hidden" name="confirm" value="t"><input type="hidden" name="uuid" value="u-1"></form>')
    u = confirm_url(page, '1AbCdEfGhIjKlMnOp')
    assert u.startswith('https://drive.usercontent.google.com/download?') and 'confirm=t' in u and 'uuid=u-1' in u, u
    assert 'confirm=AB12' in confirm_url('<a href="/uc?export=download&amp;confirm=AB12&amp;id=x">', 'x')
    print('fetch self-check OK')
