#!/usr/bin/env python3
"""Papercut band builder v2: writes band/index.html (1920x1080, the 16:9 band of the reel) from the plan below.
No hook: the video opens on the edit. Times are seconds on the final video = seconds of the talk (TALK0 = 0).
Card pictures come from the web (Wikimedia Commons, credits in work/dl/credits.json), never the speaker's face.
Every number traces to reference/study-joshrenders.md; the extra motion is v2 (Jad: 'way more')."""
import json, os, html, math

P = os.environ.get('PAPERCUT_PROJECT', os.getcwd())
TALK0 = 0.0
DUR = 20.0
RED = '#D22836'
HELV = 'PCH'
HAND = 'PCHand'
W_ = 'assets/img/web/'

els = []
nid = [0]
IMPACTS = []


def _id(p='e'):
    nid[0] += 1
    return f'{p}{nid[0]}'


def kfattr(kf, ease=None, base=None):
    if not kf: return ''
    s = f" data-kf='{json.dumps(kf)}'"
    if ease: s += f' data-ease="{ease}"'
    if base: s += f' data-base="{base}"'
    return s


# ---- keyframe recipes: [dt, x, y, scale, rot, opacity(, scaleX)]
def POP(r=0, s0=0.5, hold=None, drift=(0, 0), dr=0):
    k = [[0, 0, 0, s0, r, 0], [0.067, 0, 0, 1.12, r, 1], [0.133, 0, 0, 0.97, r, 1], [0.2, 0, 0, 1, r, 1]]
    if hold: k.append([hold, drift[0], drift[1], 1.04, r + dr, 1])
    return k


def SLIDE(dx, dy, r=0, hold=None, drift=(0, 0)):
    k = [[0, dx, dy, 1, r, 1], [0.2, -dx * 0.05, -dy * 0.05, 1, r, 1], [0.3, 0, 0, 1, r, 1]]
    if hold: k.append([hold, drift[0], drift[1], 1.03, r, 1])
    return k


def DEAL(fx_, fy, r0, r1, hold, drift):
    return [[0, fx_, fy, 1.25, r0, 1], [0.17, 0, 0, 1, r1, 1], [hold, drift[0], drift[1], 1.03, r1 + 1.5, 1]]


def LINE(dur=0.13):
    return [[0, 0, 0, 1, 0, 1, 0], [dur, 0, 0, 1, 0, 1, 1]]


def DROPIN(h=260):
    return [[0, 0, -h, 1, 0, 0], [0.1, 0, 0, 1, 0, 1], [0.15, 0, -34, 1, 0, 1], [0.2, 0, 0, 1, 0, 1], [0.24, 0, -8, 1, 0, 1], [0.28, 0, 0, 1, 0, 1]]


def BURST(a, dist, r):
    return [[0, 0, 0, 0.3, 0, 1], [0.42, math.cos(a) * dist, math.sin(a) * dist, 1.0, r, 1], [0.6, math.cos(a) * dist * 1.25, math.sin(a) * dist * 1.25, 1.0, r * 1.2, 0]]


def word(text, on, off, x, y, size, fx='pop', c=None, font=HELV, center=False, align='left', weight=500,
         dots=None, dotc=None, extra='', z=20, ls=-0.035, kf=None, ease=None):
    i = _id('w')
    g = fx in ('flick', 'bar', 'bardark', 'grey')
    cls = 'w g' if g else 'w'
    st = [f'font-family:{font}', f'font-size:{size}px', f'font-weight:{weight}', f'letter-spacing:{ls}em', f'z-index:{z}']
    base = None
    if center:
        st += [f'left:{x}px', f'top:{y}px']; base = 'translate(-50%,-50%)'
        if not kf: st.append('transform:translate(-50%,-50%)')
    elif align == 'right':
        st += [f'right:{1920 - x}px', f'top:{y}px']
    else:
        st += [f'left:{x}px', f'top:{y}px']
    if not g: st.append(f'color:{c or "#fff"}')
    st.append(extra)
    attrs = f'data-on="{on:.3f}" data-off="{off:.3f}" data-fx="{fx}"'
    if c: attrs += f' data-c="{c}"'
    if center and not kf: attrs += ' data-center="1"'
    if dots: attrs += f' data-dots="{",".join(str(round(v, 2)) for v in dots)}"'
    if dotc: attrs += f' data-dotc="{dotc}"'
    attrs += kfattr(kf, ease, base)
    bar = '<span class="bar"></span>' if fx in ('flick', 'bar') else ('<span class="bar dark"></span>' if fx == 'bardark' else '')
    els.append(f'<div id="{i}" class="{cls}" {attrs} style="{";".join(s for s in st if s)}">{html.escape(text)}{bar}</div>')
    return i


def raw(s): els.append(s)


def video(src, on, off, extra='', wrap=None):
    i = _id('v')
    v = (f'<video id="{i}" class="clip talk" src="assets/{src}" data-start="{on:.3f}" data-duration="{off - on:.3f}" '
         f'data-media-start="{on - TALK0:.3f}" data-track-index="1" muted playsinline style="{extra}"></video>')
    raw(v if not wrap else wrap.replace('{V}', v))


def slices(src, on, dur, n=3, vertical=False, amp=260, scale_css=''):
    """The reference-style cut, pushed: the frame splits into strips that slam in from alternate sides."""
    for k in range(n):
        a, b = k / n * 100, (n - k - 1) / n * 100
        clip = f'inset(0 {b:.2f}% 0 {a:.2f}%)' if vertical else f'inset({a:.2f}% 0 {b:.2f}% 0)'
        d = amp * (1 if k % 2 == 0 else -1)
        kf = [[0, 0, d, 1, 0, 1], [0.17, 0, 0, 1, 0, 1]] if vertical else [[0, d, 0, 1, 0, 1], [0.17, 0, 0, 1, 0, 1]]
        i = _id('s')
        raw(f'<div id="{i}" class="slice" data-on="{on:.3f}" data-off="{on + dur:.3f}"{kfattr(kf)} style="clip-path:{clip};-webkit-clip-path:{clip}">'
            f'<video class="clip talk" src="assets/{src}" data-start="{on:.3f}" data-duration="{dur:.3f}" data-media-start="{on - TALK0:.3f}" '
            f'data-track-index="2" muted playsinline style="{scale_css}"></video></div>')


def card(kind, on, off, inner='', push=True):
    i = _id('c')
    bg = {'paper': 'paper.png', 'grid': 'blackgrid.png', 'flat': 'blackflat.png'}[kind]
    dust = ''
    if kind == 'paper':
        dust = ''.join(f'<img class="full" src="assets/img/dust{k}.png" data-on="{on:.3f}" data-off="{off:.3f}" data-fx="dust" data-k="{k}">' for k in range(4))
    pf = ' data-fx="push"' if push else ''
    raw(f'<div id="{i}" class="card" data-on="{on:.3f}" data-off="{off:.3f}"{pf}>'
        f'<img class="full" src="assets/img/{bg}">{dust}{inner}</div>')


def img(src, on, off, x, y, w, h, kf=None, z=12, cls='ph', extra='', ease=None):
    i = _id('i')
    raw(f'<img id="{i}" class="{cls}" src="{src}" data-on="{on:.3f}" data-off="{off:.3f}"{kfattr(kf, ease)} '
        f'style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;z-index:{z};{extra}">')


def sticker(src, on, off, x, y, w, h, kf=None, z=25, pad=10, dark=False):
    """A print on paper stuck over the shot: paper border, soft shadow."""
    i = _id('k')
    raw(f'<div id="{i}" class="stk{" dk" if dark else ""}" data-on="{on:.3f}" data-off="{off:.3f}"{kfattr(kf)} '
        f'style="left:{x}px;top:{y}px;width:{w + 2 * pad}px;height:{h + 2 * pad}px;padding:{pad}px;z-index:{z}">'
        f'<img src="{src}" style="width:{w}px;height:{h}px"></div>')


def line(on, off, x, y, w, h, kf=None, color=RED, z=35, extra=''):
    i = _id('l')
    raw(f'<div id="{i}" class="ln" data-on="{on:.3f}" data-off="{off:.3f}"{kfattr(kf or LINE(), "out")} '
        f'style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;background:{color};z-index:{z};transform-origin:left center;{extra}"></div>')


def label(text, on, off, x, y, size=20, color=RED, cps=40, z=36):
    i = _id('t')
    raw(f'<div id="{i}" class="lab" data-on="{on:.3f}" data-off="{off:.3f}" data-fx="type" data-text="{html.escape(text)}" data-cps="{cps}" '
        f'style="left:{x}px;top:{y}px;font-size:{size}px;color:{color};z-index:{z}"></div>')


def ring_draw(on, off, cx, cy, rx, ry, dur=0.3, z=45, sw=5):
    i = _id('r')
    L = int(2 * math.pi * max(rx, ry) * 1.1)
    raw(f'<svg id="{i}" class="svgo" data-on="{on:.3f}" data-off="{off:.3f}" data-fx="draw" data-len="{L}" data-dur="{dur}" '
        f'style="z-index:{z}" viewBox="0 0 1920 1080"><ellipse class="st" cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="none" '
        f'stroke="{RED}" stroke-width="{sw}" stroke-dasharray="{L}" stroke-dashoffset="{L}" transform="rotate(-8 {cx} {cy})"/></svg>')


def fxlayer(kind, on, off, **kw):
    i = _id('f')
    a = ' '.join(f'data-{k}="{v}"' for k, v in kw.items())
    raw(f'<div id="{i}" class="fxh" data-on="{on:.3f}" data-off="{off:.3f}" data-fx="{kind}" {a}></div>')


def hit(t, amp): IMPACTS.append([round(t, 3), amp])


# ====================================================================== the plan
# A. 0.00-0.81 speaker wide: the lockup "Every / edit" + an archive print of an editing machine
video('talk_wide.mp4', 0.00, 0.81)
word('Every', 0.06, 0.33, 170, 476, 88, weight=700, kf=POP())
word('Every', 0.33, 0.81, 176, 404, 56, weight=400)
word('edit', 0.33, 0.81, 156, 448, 250, fx='flick', c='#ffffff', weight=600, ls=-0.045, dots=[0.50, 156, 470, 470, 200, 11], dotc='#f2f2f2')
sticker(W_ + 'edit_machine.jpg', 0.12, 0.81, 470, 96, 170, 220, kf=POP(-7, hold=0.69, drift=(10, -6), dr=2))
hit(0.40, 0.45)

# B. 0.81-1.62 paper: is a / bunch (a pile of prints dealt in) / of
card('paper', 0.81, 1.62)
word('is a', 0.81, 1.08, 960, 540, 210, center=True, c='#0b0b0b', z=40, kf=POP(s0=0.7))
pile = [(-560, -250, -9), (520, -230, 7), (-640, 120, 6), (600, 160, -6), (-250, -330, 4), (250, 300, -8), (-130, 320, 10), (40, -360, -3)]
for n, (px, py, r) in enumerate(pile):
    w_, h_ = (300, 220) if n % 2 == 0 else (220, 290)
    on = 1.08 + n * 0.033
    a = math.atan2(py, px)
    img(W_ + f'pile_{n}.jpg', on, 1.62, 960 + px - w_ // 2, 540 + py - h_ // 2, w_, h_, z=20 + n,
        kf=DEAL(math.cos(a) * 900, math.sin(a) * 700, r * 3, r, 1.62 - on, (px * 0.06, py * 0.06)), extra='box-shadow:0 12px 26px rgba(0,0,0,0.28)')
word('bunch', 1.08, 1.47, 960, 540, 250, center=True, c='#0b0b0b', z=40, kf=POP(s0=0.6), dots=[1.08, 640, 430, 640, 220, 21], dotc='#141414')
word('of', 1.47, 1.62, 960, 540, 210, center=True, c='#0b0b0b', z=40, kf=POP(s0=0.7))
hit(1.08, 0.4)

# C. 1.62-2.47 paper: DECISIONS behind the stepped pixel portal, pictures flicker every 2 frames, a red ring draws round it
pin = ''.join(f'<img class="pimg" src="{W_}dec_{n}.jpg">' for n in range(7))
hud = ('<div class="hud" style="left:660px;top:470px;color:#fff">KEEP<br><span style="color:#888">0.83 / s</span></div>'
       '<div class="hud" style="left:1150px;top:560px;text-align:right;color:' + RED + '">CUT<br><span style="color:#888">-14 LUFS</span></div>')
card('paper', 1.62, 2.47,
     inner=f'<div id="decw" class="w" data-layout-allow-overlap data-on="1.620" data-off="2.470" data-fx="bigin" data-from="1.62" '
           f'style="left:960px;top:540px;transform:translate(-50%,-50%);font-family:{HELV};font-size:262px;font-weight:500;'
           f'letter-spacing:-0.045em;color:{RED};z-index:30">DECISIONS</div>'
           f'<div id="portal" data-on="1.620" data-off="2.470" data-fx="portal" data-r="330">{pin}{hud}</div>')
ring_draw(1.86, 2.47, 960, 540, 400, 370, dur=0.28)
sticker(W_ + 'dec_4.jpg', 1.96, 2.47, 1330, 120, 170, 200, kf=POP(9, hold=0.5, drift=(18, -10), dr=3))
sticker(W_ + 'dec_1.jpg', 2.03, 2.47, 330, 700, 180, 150, kf=POP(-8, hold=0.44, drift=(-16, 10), dr=-3))
hit(1.62, 0.8)

# D. 2.47-4.25 paper: How / long / each / shot / lasts around Muybridge's horse running as film, with a timecode
horse = ''.join(f'<img class="sq" src="{W_}horse_{k:02d}.jpg">' for k in range(len([f for f in os.listdir(f"{P}/band/assets/img/web") if f.startswith("horse_")])))
raw(f'<div class="hfr" data-on="2.470" data-off="4.250"{kfattr(SLIDE(0, 640, -2, hold=1.78, drift=(0, -10)))} style="left:660px;top:318px;width:600px;height:430px;z-index:12">'
    f'<div class="seqwrap" data-on="2.470" data-off="4.250" data-fx="seq" data-fps="15">{horse}</div>'
    f'<div class="sprk l"></div><div class="sprk r"></div>'
    f'<div class="tcw" data-on="2.470" data-off="4.250" data-fx="tc" data-base="0">00:00:00:00</div></div>')
card('paper', 2.47, 4.25)
word('How', 2.47, 4.25, 664, 212, 86, fx='bardark', font=HAND, weight=400, ls=0, z=30)
word('long', 2.55, 4.25, 1258, 212, 86, fx='bardark', font=HAND, weight=400, ls=0, align='right', z=30)
word('each', 3.03, 4.25, 620, 486, 86, fx='bardark', font=HAND, weight=400, ls=0, align='right', z=30)
word('shot', 3.32, 4.25, 1300, 486, 86, fx='bardark', font=HAND, weight=400, ls=0, z=30)
word('lasts', 3.56, 4.25, 890, 776, 96, fx='bardark', c=RED, font=HAND, weight=400, ls=0, z=30)
line(3.64, 4.25, 888, 888, 190, 7)
sticker(W_ + 'watch.jpg', 3.56, 4.25, 1330, 650, 200, 200, kf=POP(10, hold=0.69, drift=(12, 8), dr=4))
hit(2.47, 0.3)

# E. 4.25-5.12 speaker close in the cinemascope strip: when / it / cuts, (the frame slices, scissors land)
video('talk_close.mp4', 4.25, 5.12)
slices('talk_close.mp4', 4.45, 0.20, n=3, amp=280)
word('when', 4.25, 4.38, 160, 460, 132, kf=POP(s0=0.8))
word('it', 4.38, 4.45, 160, 460, 132)
word('cuts,', 4.45, 5.12, 140, 446, 156, fx='flick', c='#ffffff', dots=[4.60, 140, 470, 380, 140, 31], dotc='#f2f2f2')
sticker(W_ + 'scissors.jpg', 4.52, 5.12, 520, 600, 230, 164, kf=POP(14, hold=0.6, drift=(14, -8), dr=-4))
hit(4.52, 0.7)

# F. 5.12-6.00 speaker wide: and / what / kind / of + a film splicer print
video('talk_wide.mp4', 5.12, 6.00)
for w_, a, b in [('and', 5.12, 5.21), ('what', 5.21, 5.45), ('kind', 5.45, 5.85), ('of', 5.85, 6.00)]:
    word(w_, a, b, 170, 460, 132, kf=POP(s0=0.85))
sticker(W_ + 'splicer.jpg', 5.45, 5.94, 180, 640, 250, 170, kf=POP(-5, hold=0.49, drift=(-8, 6), dr=-2))

# G. 6.00-6.52 speaker close: cuts. (vertical slices, red flicker, ding)
video('talk_close.mp4', 6.00, 6.52)
slices('talk_close.mp4', 5.94, 0.20, n=4, vertical=True, amp=320)
word('cuts.', 5.94, 6.52, 140, 446, 164, fx='flick', c='#ffffff', dots=[6.06, 140, 470, 400, 150, 37], dotc='#f2f2f2')
hit(6.00, 0.7)

# H. 6.52-9.24 black grid: When it / zooms, (zoom-through lens > eye > galaxy > earth, speed lines) / -> what / color (colour collage)
zin = ''.join(f'<img class="zi" src="{W_}zoom_{n}.jpg">' for n in range(4))
card('grid', 6.52, 9.24,
     inner=f'<div class="zt" data-on="7.070" data-off="7.650" data-fx="zoomthru" data-speed="5.6" data-z="4.2">{zin}</div>'
           '<div class="zshade" data-on="7.070" data-off="7.650"></div>', push=True)
word('When', 6.52, 6.80, 960, 540, 150, center=True, z=40, kf=POP(s0=0.8))
word('When it', 6.80, 7.07, 960, 540, 150, center=True, z=40)
word('zooms,', 7.07, 7.65, 960, 540, 270, center=True, fx='zoom', z=40, dots=[7.07, 600, 430, 720, 230, 41], dotc='#e8e8e8')
fxlayer('speed', 7.07, 7.62, c='#ffffff')
raw(f'<div class="w" data-on="7.650" data-off="8.000"{kfattr(SLIDE(-120, 0))} style="left:760px;top:476px;font-family:{HELV};font-size:118px;'
    f'font-weight:500;letter-spacing:-0.035em;color:#fff;z-index:40"><span style="color:{RED};font-size:90px;'
    f'position:relative;top:-8px;margin-right:14px">&#8594;</span>what</div>')
coll = [('c_goethe', 7.97, 430, 120, 300, 300, -8), ('c_gorsky', 8.00, 1180, 110, 270, 344, 7), ('c_prism', 8.03, 1250, 560, 360, 257, -5),
        ('c_ishihara', 8.06, 470, 610, 250, 250, 9), ('c_newton', 8.10, 780, 760, 220, 220, -4), ('c_gorsky2', 8.13, 860, 70, 300, 216, 4)]
for n, (src, on, x, y, w_, h_, r) in enumerate(coll):
    img(W_ + src + '.jpg', on, 9.24, x, y, w_, h_, z=15 + n, kf=POP(r, s0=0.3, hold=9.24 - on, drift=((x - 860) * 0.05, (y - 400) * 0.05), dr=r * 0.4),
        extra='box-shadow:0 14px 34px rgba(0,0,0,0.5)')
word('color', 8.00, 9.24, 960, 520, 250, center=True, fx='rgb', c=RED, z=40, kf=POP(s0=0.4, hold=1.24), dots=[8.00, 690, 430, 540, 200, 51], dotc=RED)
word('everything', 8.23, 8.86, 960, 676, 84, center=True, z=40, kf=POP(s0=0.7))
word('everything is,', 8.86, 9.24, 960, 676, 84, center=True, z=40)
hit(7.07, 0.5); hit(8.00, 0.8)

# I. 9.24-11.45 paper: how many / words / of caption / at a time around a colour photo of a typewriter, its caption typing
raw(f'<div class="photo round" data-on="9.240" data-off="11.450"{kfattr(SLIDE(900, 0, 2, hold=2.21, drift=(-14, 0)))} style="left:580px;top:328px;width:760px;height:428px;z-index:12">'
    f'<img src="{W_}typewriter.jpg" style="width:100%;height:100%;object-fit:cover">'
    f'<div class="sub" data-on="9.420" data-off="11.450" data-fx="type" data-cps="24" data-text="how many words of caption at a time"></div></div>')
card('paper', 9.24, 11.45)
word('how', 9.24, 9.42, 584, 222, 88, fx='bardark', font=HAND, weight=400, ls=0, z=30)
word('how many', 9.42, 11.45, 584, 222, 88, c='#0b0b0b', font=HAND, weight=400, ls=0, z=30)
word('words', 9.66, 11.45, 1338, 222, 88, fx='bardark', font=HAND, weight=400, ls=0, align='right', z=30)
word('of', 10.08, 11.45, 584, 770, 88, fx='bardark', font=HAND, weight=400, ls=0, z=30)
word('caption', 10.19, 11.45, 668, 770, 88, fx='bardark', c=RED, font=HAND, weight=400, ls=0, z=30)
ring_draw(10.26, 11.45, 790, 818, 160, 62, dur=0.25, sw=4)
word('at a time', 10.71, 11.45, 1338, 770, 88, fx='grey', font=HAND, weight=400, ls=0, align='right', z=30)
sticker(W_ + 'type.jpg', 10.19, 11.45, 1360, 560, 240, 168, kf=POP(8, hold=1.26, drift=(10, 6), dr=2))
hit(9.24, 0.35)

# J. 11.45-13.49 speaker wide: how BIG (measured) / and where (crosshair) / they / sit, (drops onto a red baseline)
video('talk_wide.mp4', 11.45, 13.49)
word('how', 11.45, 11.77, 170, 470, 120, kf=POP(s0=0.85))
word('how', 11.77, 12.28, 176, 268, 64, weight=400)
word('big', 11.77, 12.28, 150, 380, 330, weight=600, ls=-0.05, kf=[[0, 0, 0, 0.25, 0, 1], [0.1, 0, 0, 1.14, 0, 1], [0.17, 0, 0, 0.96, 0, 1], [0.23, 0, 0, 1, 0, 1]],
     extra='transform-origin:left 60%', dots=[11.80, 150, 420, 440, 240, 81], dotc='#f2f2f2')
line(11.86, 12.28, 160, 368, 450, 3)
line(11.86, 12.28, 160, 360, 3, 18, kf=[[0, 0, 0, 1, 0, 1], [0.1, 0, 0, 1, 0, 1]])
line(11.86, 12.28, 607, 360, 3, 18, kf=[[0, 0, 0, 0, 0, 1], [0.12, 0, 0, 1, 0, 1]])
label('W 452 PX', 11.92, 12.28, 630, 356)
line(11.88, 12.28, 120, 404, 3, 250, kf=[[0, 0, 0, 1, 0, 0], [0.12, 0, 0, 1, 0, 1]])
label('H 330', 11.96, 12.28, 60, 520, size=18)
word('and', 12.28, 12.57, 170, 470, 120, kf=POP(s0=0.85))
word('where', 12.57, 12.81, 540, 250, 120, kf=SLIDE(-380, 220))
line(12.60, 12.81, 0, 250, 1920, 2)
line(12.60, 12.81, 540, 0, 2, 1080, kf=[[0, 0, 0, 1, 0, 0], [0.08, 0, 0, 1, 0, 1]])
label('X 540  Y 250', 12.64, 12.81, 560, 214, size=20)
word('they', 12.81, 13.05, 170, 470, 120, kf=POP(s0=0.85))
line(12.93, 13.49, 150, 612, 520, 4)
label('BASELINE 612', 12.98, 13.49, 160, 626, size=18)
word('sit,', 13.05, 13.49, 170, 480, 132, kf=DROPIN(320))
hit(11.77, 0.6); hit(13.10, 0.45)

# K. 13.49-14.61 black: what / are / the / sounds + a gramophone print with sound rings
card('flat', 13.49, 14.61)
for w_, a, b in [('what', 13.49, 13.72), ('are', 13.72, 14.01), ('the', 14.01, 14.16)]:
    word(w_, a, b, 960, 540, 230, center=True, z=40, kf=POP(s0=0.6))
word('sounds', 14.16, 14.61, 820, 540, 250, center=True, z=40, kf=POP(s0=0.5), dots=[14.16, 500, 430, 640, 230, 61], dotc='#e8e8e8')
sticker(W_ + 'gramophone.jpg', 14.10, 14.61, 1290, 180, 300, 300, kf=POP(6, hold=0.51, drift=(8, -6), dr=2), z=30)
fxlayer('rings', 14.16, 14.61, cx=1480, cy=330, c='#ffffff')
hit(13.49, 0.5); hit(14.16, 0.3)

# L. 14.61-15.62 paper: sounds [a black slab with the live waveform] cuts, (scissors snip in)
card('paper', 14.61, 15.62,
     inner='<div class="slab" style="left:815px;top:262px;width:290px;height:556px">'
           '<canvas data-on="14.610" data-off="15.620" data-fx="wave" width="250" height="300" '
           'style="position:absolute;left:20px;top:128px;width:250px;height:300px"></canvas>'
           '<div class="hud" style="left:22px;top:22px">REC 00:15</div>'
           '<div class="hud" style="left:22px;top:500px">-14 LUFS</div></div>')
word('sounds', 14.61, 15.62, 772, 488, 104, fx='bardark', align='right', z=30)
word('cuts,', 15.05, 15.62, 1148, 488, 104, fx='bardark', z=30)
img(W_ + 'scissors.jpg', 15.05, 15.62, 1150, 250, 300, 214, z=28, kf=[[0, 60, -40, 1, -28, 0], [0.1, 0, 0, 1.06, 4, 1], [0.16, 0, 0, 1, 0, 1], [0.57, 6, -4, 1.02, -2, 1]],
    extra='mix-blend-mode:multiply')
img(W_ + 'phonograph.jpg', 14.66, 15.62, 380, 560, 340, 243, z=28, kf=POP(-6, hold=0.96, drift=(-10, 6)), extra='mix-blend-mode:multiply')

# M. 15.62-16.98 speaker close: and / where / does / the / music (a record spins in), the bed is out
video('talk_close.mp4', 15.62, 16.98)
for w_, a, b in [('and', 15.62, 15.74), ('where', 15.74, 16.09), ('does', 16.09, 16.38), ('the', 16.38, 16.61), ('music', 16.61, 16.98)]:
    word(w_, a, b, 150, 456, 140, kf=POP(s0=0.85))
raw(f'<div class="vinylw" data-on="16.610" data-off="16.980"{kfattr(POP(0, s0=0.2))} style="left:540px;top:560px;width:300px;height:300px;z-index:26">'
    f'<img class="vinyl" data-on="16.610" data-off="16.980" data-fx="spin" data-speed="420" src="{W_}vinyl.jpg"></div>')

# N. 16.98-18.80 speaker, punched in: drop. (everything bursts out of the word) / All of those / are decisions.
video('talk_close.mp4', 16.98, 18.80, extra='transform:scale(1.2);transform-origin:68% 34%')
word('drop.', 16.98, 17.50, 130, 430, 210, fx='flick', c='#ffffff', dots=[17.05, 130, 455, 480, 170, 71], dotc='#f2f2f2', z=50)
burst = ['dec_6', 'pile_0', 'c_goethe', 'pile_3', 'watch', 'c_gorsky', 'pile_5', 'dec_0', 'splicer', 'c_prism', 'pile_2', 'edit_machine']
for n, src in enumerate(burst):
    a = -math.pi * 0.95 + n * (math.pi * 1.9 / (len(burst) - 1))
    img(W_ + src + '.jpg', 17.00 + n * 0.012, 17.62, 330 - 90, 520 - 70, 180, 140, z=40,
        kf=BURST(a, 520 + (n % 3) * 120, (n - 6) * 9), extra='box-shadow:0 10px 24px rgba(0,0,0,0.45)')
word('All', 17.50, 17.81, 150, 392, 108, kf=POP(s0=0.85))
word('All of', 17.81, 17.87, 150, 392, 108)
word('All of those', 17.87, 18.80, 150, 392, 108)
word('are', 18.32, 18.40, 150, 510, 108)
word('are decisions.', 18.40, 18.80, 150, 510, 108, fx='flick', c='#ffffff', dots=[18.50, 150, 520, 600, 120, 91], dotc='#f2f2f2')
line(18.52, 18.80, 330, 640, 420, 6)
sticker(W_ + 'dec_0.jpg', 17.87, 18.80, 170, 690, 190, 140, kf=POP(-9, hold=0.93, drift=(-10, 8), dr=-3))
sticker(W_ + 'dec_6.jpg', 18.32, 18.80, 520, 110, 150, 200, kf=POP(8, hold=0.48, drift=(10, -8), dr=3))
hit(16.98, 1.0)

# O. 18.80-20.00 outro paper: every picture snaps into a grid, one a frame, then DECISIONS slams on top
card('paper', 18.80, 20.00)
order = [5, 0, 9, 3, 11, 6, 1, 8, 2, 10, 4, 7]
for k, n in enumerate(order):
    cx_, cy_ = n % 4, n // 4
    x, y = 210 + cx_ * 390, 170 + cy_ * 260
    r_ = ((n * 37) % 9) - 4
    kf_ = [[0, 0, 0, 0.92, r_, 1], [0.067, 0, 0, 1.06, r_, 1], [0.133, 0, 0, 1, r_, 1]] if k == 0 else POP(r_, s0=0.6)
    img(W_ + f'grid_{n}.jpg', 18.80 + k * 0.034, 20.00, x, y, 330, 220, z=12, kf=kf_,
        extra='box-shadow:0 10px 24px rgba(0,0,0,0.25)')
raw(f'<div class="band2" data-on="19.200" data-off="20.000"{kfattr([[0, 0, 0, 1, 0, 1, 0], [0.12, 0, 0, 1, 0, 1, 1]])} style="left:0;top:402px;width:1920px;height:276px;z-index:30;transform-origin:center"></div>')
raw(f'<div class="w" data-on="19.200" data-off="20.000" data-fx="bigin" data-from="1.7" style="left:960px;top:540px;transform:translate(-50%,-50%);'
    f'font-family:{HELV};font-size:262px;font-weight:500;letter-spacing:-0.045em;color:{RED};z-index:40" data-dots="19.2,560,430,800,230,101" data-dotc="{RED}">DECISIONS</div>')
hit(18.80, 0.5); hit(19.20, 0.8)

# ---------------------------------------------------------------- page
env = json.load(open(f'{P}/work/env.json'))
page = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=1920, height=1080" />
<title>Papercut band</title>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
<style>
@font-face {{ font-family: '{HELV}'; src: local('Helvetica Neue Medium'), local('HelveticaNeue-Medium'); font-weight: 500; }}
@font-face {{ font-family: '{HELV}'; src: local('Helvetica Neue'), local('HelveticaNeue'); font-weight: 400; }}
@font-face {{ font-family: '{HELV}'; src: local('Helvetica Neue Bold'), local('HelveticaNeue-Bold'); font-weight: 600 900; }}
@font-face {{ font-family: '{HAND}'; src: url('assets/fonts/PatrickHand.woff2') format('woff2'); font-weight: 400; }}
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
html, body {{ width: 1920px; height: 1080px; overflow: hidden; background: #000; }}
#root {{ position: relative; width: 1920px; height: 1080px; overflow: hidden; background: #000; }}
#stage {{ position: absolute; inset: 0; transform-origin: 50% 50%; }}
.talk {{ position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; object-fit: cover; z-index: 1; }}
.slice {{ position: absolute; inset: 0; z-index: 3; }}
.card {{ position: absolute; inset: 0; z-index: 5; overflow: hidden; }}
.full {{ position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; }}
.w {{ position: absolute; white-space: nowrap; line-height: 1; }}
.w.g {{ color: transparent; -webkit-background-clip: text; background-clip: text; background-image: linear-gradient(90deg,#fff,#fff);
       padding: 0.06em 0.04em 0.14em 0.02em; margin: -0.06em -0.04em -0.14em -0.02em; }}
.bar {{ position: absolute; left: 0.02em; right: 0.02em; top: 0.22em; bottom: 0.2em; background: #fff; box-shadow: 0 0 14px rgba(255,255,255,0.7); }}
.bar.dark {{ background: #0b0b0b; box-shadow: none; }}
#stage > .w {{ filter: drop-shadow(0 1px 2px rgba(0,0,0,0.45)) drop-shadow(0 4px 20px rgba(0,0,0,0.5)); }}
.ph {{ position: absolute; object-fit: cover; }}
.stk {{ position: absolute; background: #f1f1ef; box-shadow: 0 14px 34px rgba(0,0,0,0.42); }}
.stk img {{ display: block; object-fit: cover; }}
.photo {{ position: absolute; overflow: hidden; background: #111; }}
.photo.round {{ border-radius: 20px; }}
.sub {{ position: absolute; left: 50%; bottom: 22px; transform: translateX(-50%); background: rgba(0,0,0,0.78); color: #fff;
        font: 500 30px '{HELV}'; padding: 6px 14px; white-space: nowrap; min-height: 44px; }}
.hfr {{ position: absolute; background: #0d0d0d; box-shadow: 0 16px 40px rgba(0,0,0,0.28); }}
.seqwrap {{ position: absolute; left: 0; right: 0; top: 34px; bottom: 34px; overflow: hidden; }}
.seqwrap .sq {{ width: 100%; height: 100%; object-fit: cover; display: block; }}
.sprk {{ position: absolute; left: 0; right: 0; height: 34px; background: repeating-linear-gradient(90deg, #0d0d0d 0 12px, #e9e9e6 12px 28px, #0d0d0d 28px 40px);
        background-size: 40px 14px; background-repeat: repeat-x; background-position: center; }}
.sprk.l {{ top: 0; }} .sprk.r {{ bottom: 0; }}
.tcw {{ position: absolute; left: 14px; bottom: 44px; font: 400 22px 'Space Mono', monospace; color: #fff; letter-spacing: 0.02em; }}
#portal {{ position: absolute; inset: 0; background: #000; z-index: 40; }}
#portal .pimg {{ position: absolute; left: 790px; top: 300px; width: 340px; height: 462px; object-fit: cover; }}
.hud {{ position: absolute; font: 400 19px 'Space Mono', monospace; color: #d9d9d9; line-height: 1.35; letter-spacing: 0.04em; z-index: 3; }}
.slab {{ position: absolute; background: #050505; border-radius: 40px; z-index: 10; box-shadow: 0 18px 40px rgba(0,0,0,0.18); }}
#scope {{ position: absolute; inset: 0; z-index: 4; pointer-events: none; }}
#scope .lbT, #scope .lbB {{ position: absolute; left: 0; right: 0; background: #000; }}
#scope .lbT {{ top: 0; }} #scope .lbB {{ bottom: 0; }}
.zt {{ position: absolute; inset: 0; overflow: hidden; z-index: 6; }}
.zt .zi {{ position: absolute; left: 50%; top: 50%; width: 1920px; height: 1080px; object-fit: cover; transform-origin: 50% 50%; box-shadow: 0 0 0 3px #000; }}
.zshade {{ position: absolute; inset: 0; background: rgba(0,0,0,0.38); z-index: 7; }}
.ln {{ position: absolute; }}
.lab {{ position: absolute; font-family: 'Space Mono', monospace; letter-spacing: 0.06em; white-space: nowrap; }}
.svgo {{ position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; pointer-events: none; }}
.fxh {{ position: absolute; width: 0; height: 0; }}
.vinylw {{ position: absolute; }}
.vinyl {{ width: 100%; height: 100%; border-radius: 50%; object-fit: cover; box-shadow: 0 14px 34px rgba(0,0,0,0.5); }}
.band2 {{ position: absolute; background: #efefef; }}
#fx {{ position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; z-index: 60; pointer-events: none; }}
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="{DUR}" data-width="1920" data-height="1080">
<div id="stage">
{chr(10).join(els)}
</div>
<canvas id="fx" width="1920" height="1080"></canvas>
</div>
<script>window.PC_ENV = {json.dumps(env)}; window.PC_TALK0 = {TALK0}; window.PC_IMPACTS = {json.dumps(IMPACTS)};</script>
<script src="assets/papercut.js"></script>
</body>
</html>
'''
open(f'{P}/band/index.html', 'w').write(page)
json.dump(IMPACTS, open(f'{P}/work/impacts.json', 'w'))
print('wrote', f'{P}/band/index.html', len(els), 'elements,', len(IMPACTS), 'impacts')
