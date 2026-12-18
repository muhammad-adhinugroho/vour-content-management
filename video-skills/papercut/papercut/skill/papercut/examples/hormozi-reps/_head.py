#!/usr/bin/env python3
"""Papercut band builder, Hormozi on Diary of a CEO (Kl-I7sUcAOY 2:38:15-2:38:43, three stretches joined): writes band/index.html (1920x1080, the 16:9 band of the reel) from the plan below.
No hook: the video opens on the edit. Times are seconds on the final video = seconds of the talk (TALK0 = 0).
Card pictures come from the web (Wikimedia Commons, credits in work/dl/credits.json), never the speaker's face.
Every number traces to reference/study-joshrenders.md; the extra motion is v2 (Jad: 'way more')."""
import json, os, html, math

P = os.environ.get('PAPERCUT_PROJECT', os.getcwd())
TALK0 = 0.0
DUR = 22.0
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
    k = [[0, 0, 0, s0, r, 1 if s0 >= 0.8 else 0], [0.067, 0, 0, 1.12, r, 1], [0.133, 0, 0, 0.97, r, 1], [0.2, 0, 0, 1, r, 1]]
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


