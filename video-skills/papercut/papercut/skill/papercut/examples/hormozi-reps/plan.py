# Hormozi on Diary of a CEO: "You can read 100 books on sales, but you will learn more about actually selling from your
# first 100 sales calls. If you want to rapidly learn, you want to rapidly do those 100 repetitions as fast as you can, so
# that you can suck 100 times in a row and find the 10 that sucked the least, and then say how do I suck least on the
# next 100, until eventually you suck so little that you're actually good."   Word times: work/words_fw.json (+ until 18.30).

def grid(on, off, x, y, size, mode, z=20, **kw):
    a = ' '.join(f'data-{k}="{v}"' for k, v in kw.items())
    raw(f'<canvas class="g100" data-on="{on:.3f}" data-off="{off:.3f}" data-fx="grid100" data-mode="{mode}" {a} width="{size}" height="{size}" '
        f'style="left:{x}px;top:{y}px;width:{size}px;height:{size}px;z-index:{z}"></canvas>')


def count(on, off, x, y, a, b, dur, pre='', size=32, color=RED, z=45):
    raw(f'<div class="cnt" data-on="{on:.3f}" data-off="{off:.3f}" data-fx="count" data-from="{a}" data-to="{b}" data-dur="{dur}" data-pre="{pre}" '
        f'style="left:{x}px;top:{y}px;font-size:{size}px;color:{color};z-index:{z}"></div>')


def film(on, off, x, y, w, kf=None):
    h = int(w * 360 / 560)
    fr = ''.join(f'<img class="sq" src="{W_}horse_{k:02d}.jpg">' for k in range(11))
    raw(f'<div class="hfr" data-on="{on:.3f}" data-off="{off:.3f}"{kfattr(kf)} style="left:{x}px;top:{y}px;width:{w}px;height:{h + 68}px;z-index:26">'
        f'<div class="seqwrap" data-on="{on:.3f}" data-off="{off:.3f}" data-fx="seq" data-fps="18">{fr}</div><div class="sprk l"></div><div class="sprk r"></div></div>')


# S1 0.00-1.10 speaker wide: You can / read 100 (lockup, flicker) + a cut-out print of old books
video('talk_wide.mp4', 0.00, 1.10)
word('You can', 0.16, 0.46, 170, 460, 132, kf=POP(s0=0.85))
word('read', 0.46, 1.10, 176, 380, 60, weight=400)
word('100', 0.62, 1.10, 150, 430, 290, fx='flick', c='#ffffff', weight=600, ls=-0.04, dots=[0.80, 150, 460, 420, 220, 11], dotc='#f2f2f2')
sticker(W_ + 'books_cut.jpg', 0.80, 1.10, 470, 730, 200, 200, kf=POP(-8, hold=0.3, drift=(6, -4)))
hit(0.70, 0.5)

# S2 1.10-2.20 paper: books (a pile dealt in, a book counter) / on sales,
card('paper', 1.10, 2.20)
pile = [(-560, -250, -9), (520, -230, 7), (-640, 120, 6), (600, 160, -6), (-250, -330, 4), (250, 300, -8), (-130, 320, 10), (40, -360, -3)]
for n, (px, py, r) in enumerate(pile):
    w_, h_ = (300, 220) if n % 2 == 0 else (220, 290)
    on = 1.10 + n * 0.03
    a = math.atan2(py, px)
    img(W_ + f'pile_{n}.jpg', on, 2.20, 960 + px - w_ // 2, 540 + py - h_ // 2, w_, h_, z=20 + n,
        kf=DEAL(math.cos(a) * 900, math.sin(a) * 700, r * 3, r, 2.20 - on, (px * 0.06, py * 0.06)), extra='box-shadow:0 12px 26px rgba(0,0,0,0.28)')
word('books', 1.10, 2.20, 960, 500, 250, center=True, c='#0b0b0b', z=40, kf=POP(s0=0.85), dots=[1.12, 640, 390, 640, 220, 21], dotc='#141414')
word('on', 1.34, 2.20, 790, 650, 96, fx='bardark', font=HAND, weight=400, ls=0, z=40)
word('sales,', 1.56, 2.20, 900, 650, 96, fx='bardark', c=RED, font=HAND, weight=400, ls=0, z=40)
count(1.12, 2.20, 1500, 60, 1, 100, 0.9, pre='BOOK ', color='#0b0b0b')
hit(1.12, 0.4)

# S3 2.20-3.70 speaker close (slams in as strips): but / you / will / learn (flicker) / more / about
video('talk_close.mp4', 2.20, 3.70)
slices('talk_close.mp4', 2.20, 0.20, n=3, amp=280)
for w_, a, b in [('but', 2.22, 2.40), ('you', 2.40, 2.54), ('will', 2.54, 2.70)]:
    word(w_, a, b, 140, 446, 140, kf=POP(s0=0.85))
word('learn', 2.70, 3.24, 140, 440, 170, fx='flick', c='#ffffff', dots=[2.85, 140, 460, 360, 150, 31], dotc='#f2f2f2')
word('more', 3.24, 3.46, 130, 410, 220, weight=600, kf=POP(s0=0.4))
word('about', 3.46, 3.70, 140, 446, 140)
hit(3.24, 0.35)

# S4 3.70-4.52 black: actually / selling (red, RGB split) + salesman and handshake prints
card('grid', 3.70, 4.52)
word('actually', 3.74, 4.22, 960, 540, 170, center=True, z=40, kf=POP(s0=0.8))
word('selling', 4.22, 4.52, 960, 540, 260, center=True, fx='rgb', c=RED, z=40, kf=POP(s0=0.4), dots=[4.22, 660, 440, 600, 200, 41], dotc=RED)
sticker(W_ + 'salesman.jpg', 4.20, 4.52, 180, 260, 240, 277, kf=POP(-7, hold=0.32, drift=(-10, 4)), z=30)
sticker(W_ + 'handshake.jpg', 4.24, 4.52, 1380, 110, 300, 225, kf=POP(6, hold=0.28, drift=(10, -6)), z=30)
sticker(W_ + 'handshake2.jpg', 4.28, 4.52, 1340, 690, 280, 205, kf=POP(-5, hold=0.24, drift=(8, 6)), z=30)
hit(4.22, 0.7)

# S5 4.52-6.40 paper: from your / first / 100 / sales calls. around a rotary phone that rings; a call counter; switchboard print
card('paper', 4.52, 6.40)
img(W_ + 'phone_cut.jpg', 4.52, 6.40, 700, 250, 520, 520, z=20, kf=SLIDE(0, 640, -3, hold=1.88, drift=(0, -8)), extra='mix-blend-mode:multiply')
word('from your', 4.56, 6.40, 640, 170, 92, fx='bardark', font=HAND, weight=400, ls=0, z=40)
word('first', 4.98, 6.40, 1290, 170, 92, fx='bardark', font=HAND, weight=400, ls=0, align='right', z=40)
word('100', 5.20, 6.40, 190, 400, 230, c=RED, weight=600, ls=-0.04, z=40, kf=POP(s0=0.4), dots=[5.20, 190, 420, 360, 180, 51], dotc=RED)
word('sales calls.', 5.58, 6.40, 730, 820, 96, fx='bardark', font=HAND, weight=400, ls=0, z=40)
count(5.20, 6.40, 1300, 460, 1, 100, 1.0, pre='CALL ', size=34)
sticker(W_ + 'switchboard.jpg', 5.62, 6.40, 1420, 640, 320, 230, kf=POP(7, hold=0.78, drift=(10, 6), dr=2), z=30)
fxlayer('rings', 5.86, 6.40, cx=960, cy=470, c=RED)
hit(5.20, 0.4)

# S6 6.40-7.75 speaker wide: If you want to / rapidly (speed lines, Muybridge's horse running) / learn,
video('talk_wide.mp4', 6.40, 7.75)
word('If you want to', 6.40, 6.72, 170, 460, 120, kf=POP(s0=0.85))
word('rapidly', 6.72, 7.00, 170, 450, 150, kf=SLIDE(-160, 0))
fxlayer('speed', 6.72, 7.00, c='#ffffff')
film(6.74, 7.75, 470, 640, 330, kf=POP(-5, hold=1.0, drift=(10, -6), dr=2))
word('learn,', 7.00, 7.75, 150, 440, 170, fx='flick', c='#ffffff', dots=[7.15, 150, 460, 380, 150, 61], dotc='#f2f2f2')
hit(6.72, 0.3)

# S7 7.75-9.55 black: you want to / rapidly / do those / 100 repetitions (the grid fills in, 100 squares)
card('grid', 7.75, 9.55)
word('you want to', 7.78, 7.98, 960, 540, 140, center=True, z=40, kf=POP(s0=0.85))
word('rapidly', 7.98, 8.32, 960, 540, 180, center=True, z=40, kf=SLIDE(-200, 0))
fxlayer('speed', 7.98, 8.32, c='#ffffff')
word('do those', 8.32, 8.78, 960, 540, 150, center=True, z=40, kf=POP(s0=0.85))
word('100', 8.78, 9.55, 170, 300, 300, weight=600, ls=-0.04, z=40, kf=POP(s0=0.4), dots=[8.78, 170, 330, 440, 240, 71], dotc='#f2f2f2')
word('repetitions', 9.02, 9.55, 180, 660, 110, fx='bar', c='#ffffff', z=40)
grid(8.78, 9.55, 1060, 230, 600, 'fill', rate=140, ink='#f2f2f2', paper='#3a3a3a')
hit(8.78, 0.8)

# S8 9.55-10.70 speaker close: as / fast (frame splits, flicker) / as you can, + strongman and boxer prints
video('talk_close.mp4', 9.55, 10.70)
slices('talk_close.mp4', 9.76, 0.20, n=4, vertical=True, amp=320)
word('as', 9.56, 9.76, 140, 446, 140, kf=POP(s0=0.85))
word('fast', 9.76, 10.04, 140, 430, 190, fx='flick', c='#ffffff', dots=[9.88, 140, 450, 320, 160, 81], dotc='#f2f2f2')
word('as you can,', 10.04, 10.70, 140, 446, 140, kf=POP(s0=0.85))
sticker(W_ + 'sandow.jpg', 10.04, 10.70, 600, 600, 180, 245, kf=POP(7, hold=0.66, drift=(8, -6), dr=2))
sticker(W_ + 'boxer.jpg', 10.22, 10.70, 230, 650, 175, 228, kf=POP(-6, hold=0.48, drift=(-6, 6), dr=-2))
hit(9.80, 0.6)

# S9 10.70-12.95 paper: so that you can / suck (red) / 100 times / in a row: a red X stamped on 100 squares, crumpled paper
card('paper', 10.70, 12.95)
word('so that you can', 10.70, 12.95, 150, 250, 92, c='#0b0b0b', z=40, kf=POP(s0=0.85))
word('suck', 11.60, 12.95, 140, 360, 260, c=RED, weight=600, ls=-0.04, z=40, kf=POP(s0=0.4), dots=[11.60, 140, 400, 520, 220, 91], dotc=RED)
word('100 times', 11.86, 12.95, 150, 650, 110, c='#0b0b0b', z=40, kf=POP(s0=0.7))
word('in a row', 12.56, 12.95, 156, 790, 96, fx='bardark', font=HAND, weight=400, ls=0, z=40)
grid(11.86, 12.95, 1060, 210, 640, 'x', rate=95, paper='#d6d6d6')
for n, (x, y, s_, r) in enumerate([(800, 110, 170, -12), (830, 780, 190, 9), (1730, 50, 150, 18), (1740, 880, 160, -15)]):
    img(W_ + 'crumple.jpg', 11.62 + n * 0.04, 12.95, x, y, s_, s_, z=30, kf=POP(r, s0=0.3, hold=1.3, drift=(0, 8), dr=r * 0.3), extra='mix-blend-mode:multiply')
hit(11.60, 0.6)

# S10 12.95-15.25 paper: and find the / 10 (ten squares light up with red rings) / that sucked / the least,
card('paper', 12.95, 15.25)
grid(12.95, 13.78, 560, 140, 800, 'x', rate=4000, paper='#d6d6d6')
grid(13.78, 15.25, 560, 140, 800, 'pick', prate=16, paper='#d6d6d6')
word('and find the', 12.98, 13.78, 110, 300, 84, font=HAND, weight=400, ls=0, c='#0b0b0b', z=40, kf=POP(s0=0.85))
word('10', 13.78, 15.25, 110, 380, 300, c=RED, weight=600, ls=-0.04, z=40, kf=POP(s0=0.4), dots=[13.78, 110, 400, 360, 240, 101], dotc=RED)
word('that sucked', 13.96, 15.25, 1400, 380, 84, fx='bardark', font=HAND, weight=400, ls=0, z=40)
word('the least,', 15.06, 15.25, 1400, 500, 84, fx='bardark', c=RED, font=HAND, weight=400, ls=0, z=40)
hit(13.78, 0.6)

# S11 15.25-16.80 speaker wide: and then / say, / how do I (the Thinker) / suck
video('talk_wide.mp4', 15.25, 16.80)
word('and then', 15.26, 15.96, 170, 460, 132, kf=POP(s0=0.85))
word('say,', 15.96, 16.20, 170, 460, 132)
word('how do I', 16.20, 16.58, 170, 460, 140, kf=POP(s0=0.7))
word('suck', 16.58, 16.80, 170, 450, 160, c=RED, weight=600, kf=POP(s0=0.6))
sticker(W_ + 'thinker.jpg', 16.18, 16.80, 560, 640, 190, 250, kf=POP(8, hold=0.62, drift=(8, -6), dr=2))

# S12 16.80-18.28 black: least / on the / next / 100 (a new 100 cascades in, the counter rolls 101-200)
card('grid', 16.80, 18.28)
word('least', 16.82, 17.08, 960, 540, 220, center=True, z=40, kf=POP(s0=0.6))
word('on the', 17.08, 17.44, 960, 540, 150, center=True, z=40)
word('next', 17.44, 17.62, 960, 540, 200, center=True, z=40, kf=POP(s0=0.7))
word('100', 17.62, 18.28, 170, 330, 300, weight=600, ls=-0.04, z=40, kf=POP(s0=0.4), dots=[17.62, 170, 350, 440, 240, 111], dotc='#f2f2f2')
grid(17.62, 18.28, 1060, 240, 600, 'next', speed=2.2, ink='#f2f2f2')
count(17.62, 18.28, 1060, 180, 101, 200, 0.6, pre='REP ', size=32)
hit(17.62, 0.7)

# S13 18.28-20.40 speaker close: until / eventually / you / suck / so / little (tiny) / that you're / actually / good. (punch in, everything bursts out)
video('talk_close.mp4', 18.28, 20.06)
for w_, a, b in [('until', 18.30, 18.46), ('eventually', 18.46, 18.74), ('you', 18.74, 18.98), ('suck', 18.98, 19.18), ('so', 19.18, 19.36)]:
    word(w_, a, b, 140, 446, 140, kf=POP(s0=0.85))
word('little', 19.36, 19.54, 150, 500, 44, kf=[[0, 0, 0, 3.2, 0, 1], [0.1, 0, 0, 1, 0, 1]])
line(19.40, 19.54, 150, 560, 110, 3)
label('44 PX', 19.40, 19.54, 150, 572, size=18)
word("that you're", 19.54, 19.86, 140, 446, 140)
word('actually', 19.86, 20.06, 140, 446, 140, kf=POP(s0=0.85))
video('talk_close.mp4', 20.06, 20.40, extra='transform:scale(1.2);transform-origin:68% 34%')
word('good.', 20.06, 20.40, 130, 420, 230, fx='flick', c='#ffffff', dots=[20.14, 130, 450, 480, 180, 121], dotc='#f2f2f2', z=50)
burst = ['pile_0', 'salesman', 'trophy', 'pile_3', 'switchboard', 'sandow', 'thinker', 'handshake', 'boxer2', 'applause', 'pile_5', 'sandow2']
for n, src in enumerate(burst):
    a = -math.pi * 0.95 + n * (math.pi * 1.9 / (len(burst) - 1))
    img(W_ + src + '.jpg', 20.12 + n * 0.012, 20.40, 330 - 90, 520 - 70, 180, 140, z=40,
        kf=BURST(a, 520 + (n % 3) * 120, (n - 6) * 9), extra='box-shadow:0 10px 24px rgba(0,0,0,0.45)')
hit(20.12, 1.0)

# S14 20.40-22.00 outro paper: every picture snaps into a grid, then 100 REPS. slams on top
card('paper', 20.40, 22.00)
order = [5, 0, 9, 3, 11, 6, 1, 8, 2, 10, 4, 7]
for k, n in enumerate(order):
    cx_, cy_ = n % 4, n // 4
    x, y = 210 + cx_ * 390, 170 + cy_ * 260
    r_ = ((n * 37) % 9) - 4
    kf_ = [[0, 0, 0, 0.92, r_, 1], [0.067, 0, 0, 1.06, r_, 1], [0.133, 0, 0, 1, r_, 1]] if k == 0 else POP(r_, s0=0.6)
    img(W_ + f'grid_{n}.jpg', 20.40 + k * 0.034, 22.00, x, y, 330, 220, z=12, kf=kf_, extra='box-shadow:0 10px 24px rgba(0,0,0,0.25)')
raw(f'<div class="band2" data-on="20.800" data-off="22.000"{kfattr([[0, 0, 0, 1, 0, 1, 0], [0.12, 0, 0, 1, 0, 1, 1]])} style="left:0;top:402px;width:1920px;height:276px;z-index:30;transform-origin:center"></div>')
raw(f'<div class="w" data-on="20.800" data-off="22.000" data-fx="bigin" data-from="1.7" style="left:960px;top:540px;transform:translate(-50%,-50%);'
    f'font-family:{HELV};font-size:250px;font-weight:600;letter-spacing:-0.045em;color:{RED};z-index:40" data-dots="20.8,560,430,800,230,131" data-dotc="{RED}">100 REPS.</div>')
hit(20.40, 0.5); hit(20.80, 0.8)
