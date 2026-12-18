"""Text layer for MILE NINE (Red Ghost rules): the white condensed hook with one boxed word, one-line yellow
captions in the lower third, glowing cream stamps (place / time / date), the title on black at the end.
Every item is timed from data/words.json. Writes RGBA PNGs renders/overlay/%04d.png (1080x1920, 24 fps, 60 s).

  node <skill>/scripts/es.mjs text <project> [--check 3.0,21.5,...]   (--check writes review/ov_<t>.png only)
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

P = os.path.dirname(os.path.abspath(__file__))
SK = os.environ.get("ESHINE_SKILL") or os.path.expanduser("~/.claude/skills/eyeshine")
FONTS = os.path.join(SK, "assets", "fonts")
ARIAL_B = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
if not os.path.exists(ARIAL_B):                       # Windows / Linux
    for c in ("C:/Windows/Fonts/arialbd.ttf", "/usr/share/fonts/truetype/msttcorefonts/Arial_Bold.ttf"):
        if os.path.exists(c):
            ARIAL_B = c; break
    else:
        ARIAL_B = os.path.join(FONTS, "Arimo-700.woff2")
BARLOW7, BARLOW6 = os.path.join(FONTS, "BarlowCondensed-700.woff2"), os.path.join(FONTS, "BarlowCondensed-600.woff2")
W, H, FPS = 1080, 1920, 24
DUR = float(json.load(open(os.path.join(P, "script.json"), encoding="utf-8")).get("length", 60.0))   # the story length (s)
YEL, CREAM = (244, 236, 28), (242, 226, 190)
CAP_Y = 1395

SEN = json.load(open(os.path.join(P, "data", "narration.sentences.json"), encoding="utf-8"))["sentences"]
WORDS = json.load(open(os.path.join(P, "data", "words.json"), encoding="utf-8"))
s = lambda i: SEN[i]["start"]
e = lambda i: SEN[i]["end"]


def w(i, word):
    for x in WORDS:
        if s(i) - 0.4 <= x["s"] <= e(i) + 0.2 and x["w"].strip(".,!?").lower().replace("'", "").replace("’", "") == word:
            return x["s"]
    raise KeyError((i, word))


def font(path, size):
    return ImageFont.truetype(path, size)


# ------------------------------------------------------------------ layers (each rendered once)
def caption_layer(text, size=54):
    f = font(ARIAL_B, size)
    while f.getlength(text) > W - 110 and size > 34:
        size -= 2; f = font(ARIAL_B, size)
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sh).text((W / 2, CAP_Y + 4), text, font=f, anchor="mm", fill=(0, 0, 0, 190),
                            stroke_width=int(size * 0.15), stroke_fill=(0, 0, 0, 190))
    im = Image.alpha_composite(im, sh.filter(ImageFilter.GaussianBlur(9)))
    d = ImageDraw.Draw(im)
    d.text((W / 2, CAP_Y), text, font=f, anchor="mm", fill=YEL + (255,), stroke_width=max(2, int(size * 0.075)),
           stroke_fill=(0, 0, 0, 235))
    return im


def hook_layer(words, boxed, size=84, y=CAP_Y):
    f = font(BARLOW7, size)
    gap, pad = size * 0.26, size * 0.14
    ws = [f.getlength(x) for x in words]
    total = sum(ws) + gap * (len(words) - 1) + (pad * 2 if boxed >= 0 else 0)
    x = (W - total) / 2
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d, ds = ImageDraw.Draw(im), ImageDraw.Draw(sh)
    for i, word in enumerate(words):
        if i == boxed:
            bx, bw, by, bh = x, ws[i] + pad * 2, y - size * 0.56, size * 1.1
            d.rectangle((bx, by, bx + bw, by + bh), fill=(20, 8, 6, 184), outline=CREAM + (230,), width=3)
            x += pad
        ds.text((x, y + size * 0.03 + 3), word, font=f, anchor="lm", fill=(0, 0, 0, 205))
        d.text((x, y + size * 0.03), word, font=f, anchor="lm", fill=(255, 255, 255, 255))
        x += ws[i] + (pad if i == boxed else 0) + gap
    out = Image.alpha_composite(sh.filter(ImageFilter.GaussianBlur(8)), im)
    return out


def stamp_layer(text, size=220, y=470, track=0.02):
    f = font(BARLOW6, size)
    while f.getlength(text) + size * track * len(text) > W - 120:
        size -= 6; f = font(BARLOW6, size)
    widths = [f.getlength(c) for c in text]
    total = sum(widths) + size * track * (len(text) - 1)
    def draw(col, img):
        d = ImageDraw.Draw(img); x = (W - total) / 2
        for c, cw in zip(text, widths):
            d.text((x, y), c, font=f, anchor="lm", fill=col); x += cw + size * track
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for blur, col in ((size * 0.30, (255, 150, 70, 140)), (size * 0.13, (255, 196, 130, 170)), (size * 0.05, (255, 230, 190, 200))):
        g = Image.new("RGBA", (W, H), (0, 0, 0, 0)); draw(col, g)
        out = Image.alpha_composite(out, g.filter(ImageFilter.GaussianBlur(blur / 2)))
    # the face: a warm vertical gradient
    mask = Image.new("L", (W, H), 0); draw(255, mask)
    grad = Image.new("RGBA", (W, H))
    top, bot = (255, 247, 230), (242, 214, 166)
    gd = ImageDraw.Draw(grad)
    for yy in range(int(y - size * 0.45), int(y + size * 0.45)):
        k = (yy - (y - size * 0.45)) / (size * 0.9)
        gd.line([(0, yy), (W, yy)], fill=tuple(int(a + (b - a) * k) for a, b in zip(top, bot)) + (255,))
    face = Image.new("RGBA", (W, H), (0, 0, 0, 0)); face.paste(grad, (0, 0), mask)
    return Image.alpha_composite(out, face)


# ------------------------------------------------------------------ the timeline: (layer, t0, t1, fade)
ITEMS = []
def yel(text, t0, t1): ITEMS.append((caption_layer(text), t0, t1, 0.08))
def hk(words, boxed, t0, t1): ITEMS.append((hook_layer(words, boxed), t0, t1, 0.08))
def stamp(text, t0, t1, **kw): ITEMS.append((stamp_layer(text, **kw), t0, t1, 0.3))

hk(["HE", "DROVE", "NINE", "MILES"], 2, s(0), w(0, "into") - 0.04)
hk(["INTO", "THE", "PINES"], 2, w(0, "into") - 0.04, w(0, "to") - 0.04)
hk(["TO", "BE", "ALONE."], 2, w(0, "to") - 0.04, e(0) + 0.35)
yel("He wasn't.", s(1), e(1) + 0.7)
stamp("MILE 9", s(2) - 0.15, e(2) + 0.2)
yel("At the end of the logging road,", s(2), w(2, "there") - 0.02)
yel("there was a clearing.", w(2, "there") - 0.02, e(2) + 0.3)
yel("And a car, under a cover.", s(3), e(3) + 0.5)
yel("Dust on the cover.", s(4), w(4, "pine") - 0.02)
yel("Pine needles in the folds.", w(4, "pine") - 0.02, e(4) + 0.35)
yel("No tent. No footprints.", s(5), w(5, "one") - 0.22)
yel("No one.", w(5, "one") - 0.22, e(5) + 0.4)
yel("A hunter's, he figured.", s(6), w(6, "set") - 0.18)
yel("He set up camp anyway.", w(6, "set") - 0.18, e(6) + 0.6)
stamp("11:52 P.M.", s(7) - 0.3, e(7) + 0.35)
yel("Around midnight,", s(7), w(7, "the") - 0.02)
yel("the forest went quiet.", w(7, "the") - 0.02, e(7) + 0.4)
yel("No owls. No wind.", s(8), w(8, "nothing") - 0.02)
yel("Nothing.", w(8, "nothing") - 0.02, e(8) + 0.8)
yel("Then a branch snapped,", s(9), w(9, "behind") - 0.02)
yel("behind the car.", w(9, "behind") - 0.02, e(9) + 0.3)
yel("He swept his flashlight through the trees.", s(10), e(10) + 0.5)
yel("Two eyes. White.", s(11), w(11, "forty") - 0.02)
yel("Forty yards out.", w(11, "forty") - 0.02, e(11) + 0.6)
yel("Animal eyes only shine", s(12), w(12, "when") - 0.02)
yel("when light hits them.", w(12, "when") - 0.02, e(12) + 0.3)
yel("So he switched the flashlight off.", s(13), e(13) + 0.7)
yel("The eyes stayed lit.", s(14), e(14) + 1.0)
yel("He looked away for a second.", s(15), e(15) + 0.4)
yel("When he looked back,", s(16), w(16, "they") - 0.02)
yel("they were closer.", w(16, "they") - 0.02, e(16) + 0.4)
yel("Close enough to hear it breathe.", s(17), e(17) + 1.2)
stamp("APRIL", s(18) - 0.3, e(18) + 0.2)
yel("Rangers found his car in the spring,", s(18), e(18) + 0.18)
yel("parked next to the other one.", s(19), e(19) + 0.8)
yel("Someone had put a cover over it.", s(20), e(20) + 0.55)
stamp("MILE NINE", 59.0, 60.2, size=150, y=930, track=0.06)


def frame_at(t):
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for layer, t0, t1, fd in ITEMS:
        if t0 - 1e-6 <= t < t1:
            a = min(1.0, (t - t0) / fd, (t1 - t) / fd)
            if a >= 0.999:
                im = Image.alpha_composite(im, layer)
            elif a > 0:
                l2 = layer.copy(); l2.putalpha(l2.getchannel("A").point(lambda v: int(v * a)))
                im = Image.alpha_composite(im, l2)
    return im


if "--check" in sys.argv:
    os.makedirs(os.path.join(P, "review"), exist_ok=True)
    for t in sys.argv[sys.argv.index("--check") + 1].split(","):
        frame_at(float(t)).save(os.path.join(P, "review", f"ov_{t}.png"))
    sys.exit()

out = os.path.join(P, "renders", "overlay"); os.makedirs(out, exist_ok=True)
for n in range(int(DUR * FPS)):
    t = n / FPS
    im = frame_at(t)
    im.save(os.path.join(out, f"{n + 1:04d}.png"), compress_level=6)
print("overlay:", int(DUR * FPS), "frames ->", out)
