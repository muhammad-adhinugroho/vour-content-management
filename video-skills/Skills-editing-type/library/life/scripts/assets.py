"""Turns a sheet of generated pictures into the figures and things of Life.

    python assets.py <sheet.png> figures susah-tidur menatap-hp ...       (left to right, top to bottom)
    python assets.py <sheet.png> things hp bantal ...
    python assets.py <sheet.png> figures ditarik-tali --fine              (thin lines, such as strings, belong to it)
    python assets.py --sheet <folder>                                     (figures.jpg and things.jpg: every asset with its name)

A sheet has a clear background and pictures that do not touch. Each one is cut out, cleaned of the haze and crumbs a generator leaves
round it, made truly grey, and saved as assets/<kind>/<id>.webp with <id>-cast.webp, its shadow. Sizes go into sizes.json.
Needs OpenCV and numpy.
"""
import json, os, sys
import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(os.path.dirname(HERE), 'assets')
SIDE = {'figures': 900, 'things': 720}      # longest side of a picture
ROOM = 230                                  # what its shadow needs to the right and below, in the same pixels


def clean(im, fine=False):
    """BGRA with an edge that is really an edge: haze gone, crumbs beside the picture gone, no white fringe."""
    if im.ndim == 2 or im.shape[2] == 3:
        im = cv2.cvtColor(im, cv2.COLOR_GRAY2BGRA if im.ndim == 2 else cv2.COLOR_BGR2BGRA)
        if im[..., 3].min() == 255:
            sys.exit('assets: this sheet has no clear background. Ask for a transparent one.')
    a = im[..., 3].astype(np.float32)
    edge = np.concatenate([a[:8].ravel(), a[-8:].ravel(), a[:, :8].ravel(), a[:, -8:].ravel()])
    a = np.clip((a - np.median(edge) - 40) / 190, 0, 1)
    # opened a little: threads and dots that hang on to the outline are not part of it
    core = cv2.morphologyEx((a > 0.55).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2, 2) if fine else (5, 5)))
    near = cv2.dilate(core, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    a = cv2.GaussianBlur(a * near, (0, 0), 0.6)
    grey = im[..., :3].astype(np.float32).mean(2)
    # what lies just outside a solid pixel takes its grey, so the edge has the tone of the picture and not of the background
    solid = (a > 0.9).astype(np.float32)
    w = cv2.GaussianBlur(solid, (0, 0), 2.2)
    inner = cv2.GaussianBlur(grey * solid, (0, 0), 2.2) / np.maximum(w, 1e-3)
    grey = np.where((a < 0.9) & (w > 1e-3), inner, grey)
    return grey, a


def pieces(a, count):
    """The pictures of a sheet as (mask, box), in reading order. Loose parts go with the picture they are nearest to."""
    grown = cv2.dilate((a > 0.25).astype(np.uint8), np.ones((3, 3), np.uint8), iterations=max(4, a.shape[0] // 130))
    n, lab, stats, mid = cv2.connectedComponentsWithStats(grown)
    big = sorted(range(1, n), key=lambda i: -stats[i, cv2.CC_STAT_AREA])[:count]
    if len(big) < count:
        sys.exit(f'assets: found {len(big)} pictures on the sheet, expected {count}')
    least, own = 0.004 * max(stats[i, cv2.CC_STAT_AREA] for i in big), {i: i for i in big}
    for i in range(1, n):
        if i not in own and stats[i, cv2.CC_STAT_AREA] > least:
            own[i] = min(big, key=lambda b: np.hypot(*(mid[i] - mid[b])))
    out = []
    for b in big:
        mask = np.isin(lab, [i for i, o in own.items() if o == b])
        ys, xs = np.nonzero(mask & (a > 0.05))
        x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        # a tip may just reach the edge; what is cut off lies along it
        solid = mask & (a > 0.3)
        if max(solid[0].sum(), solid[-1].sum(), solid[:, 0].sum(), solid[:, -1].sum()) > a.shape[0] // 150:
            sys.exit('assets: a picture touches the edge of the sheet, so a part of it is missing. Make it again.')
        out.append((mid[b], mask, (x0, y0, x1, y1)))
    rows = round(np.sqrt(count)) or 1
    out.sort(key=lambda o: o[0][1])
    per = int(np.ceil(count / rows))
    return [o[1:] for r in range(rows) for o in sorted(out[r * per:(r + 1) * per], key=lambda o: o[0][0])]


def cast(alpha, length=175, dark=0.62, power=1.75, soft=0.75, steps=18):
    """The light of Life: from the upper left, the shadow long, soft and to the lower right."""
    lit, before = np.ones(alpha.shape, np.float32), dark
    for i in range(steps):
        after = dark * (1 - (i + 1) / steps) ** power
        off = (i + 0.5) / steps * length
        moved = cv2.warpAffine(alpha, np.float32([[1, 0, off * 0.8], [0, 1, off]]), alpha.shape[::-1])
        lit *= 1 - (before - after) * cv2.GaussianBlur(moved, (0, 0), (8 + soft * off) / 2)
        before = after
    return 1 - lit


def tone(grey, kind):
    """Figures are black with light on their edges; things reach from near black to near white."""
    if kind == 'figures':
        return np.clip((grey - 8) * 1.04 + 8, 6, 250)
    return np.clip((grey - 128) * 1.06 + 132, 12, 250)


def save(path, im, quality=88):
    ok, data = cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, quality])
    if not ok:
        sys.exit(f'assets: could not write {path}')
    data.tofile(path)


def cut(sheet, kind, names, folder=None, fine=False):
    im = cv2.imread(sheet, cv2.IMREAD_UNCHANGED)
    if im is None:
        sys.exit(f'assets: cannot read {sheet}')
    out = folder or os.path.join(ASSETS, kind)
    os.makedirs(out, exist_ok=True)
    listing = os.path.join(out, 'sizes.json')
    sizes = json.load(open(listing)) if os.path.exists(listing) else {}
    grey, a = clean(im, fine)
    for name, (mask, (x0, y0, x1, y1)) in zip(names, pieces(a, len(names))):
        g, al = grey[y0:y1, x0:x1], np.where(mask, a, 0)[y0:y1, x0:x1]
        k = SIDE[kind] / max(g.shape)
        w, h = round(g.shape[1] * k), round(g.shape[0] * k)
        how = cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC
        g = tone(cv2.resize(g, (w, h), interpolation=how), kind)
        al = np.clip(cv2.resize(al, (w, h), interpolation=how), 0, 1)
        save(os.path.join(out, f'{name}.webp'), np.dstack([g, g, g, al * 255]).round().astype(np.uint8))
        shade = cv2.resize(cast(np.pad(al, ((0, ROOM), (0, ROOM))).astype(np.float32)), None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA)
        save(os.path.join(out, f'{name}-cast.webp'), np.dstack([np.zeros((*shade.shape, 3)), shade * 255]).round().astype(np.uint8), 80)
        sizes[name] = [w, h]
        print(f'{name}: {w}x{h}')
    json.dump(dict(sorted(sizes.items())), open(listing, 'w'), indent=0)


def sheet(kind, path, cell=(200, 226), side=142, columns=10):
    """One look at everything of a kind there is, as it stands in a video."""
    every = [(kind, n) for n in json.load(open(os.path.join(ASSETS, kind, 'sizes.json')))]
    page = np.full((-(-len(every) // columns) * cell[1], columns * cell[0], 3), 255, np.float32)

    def lay(im, x, y, w, h):
        a = cv2.resize(im[..., 3].astype(np.float32) / 255, (w, h), interpolation=cv2.INTER_AREA)[..., None]
        flat = cv2.resize(im[..., :3].astype(np.float32) * (im[..., 3:].astype(np.float32) / 255), (w, h), interpolation=cv2.INTER_AREA)
        on = page[y:y + h, x:x + w]
        on[:] = on * (1 - a[:on.shape[0], :on.shape[1]]) + flat[:on.shape[0], :on.shape[1]]
    for i, (kind, name) in enumerate(every):
        body, shade = (cv2.imread(os.path.join(ASSETS, kind, f), cv2.IMREAD_UNCHANGED) for f in (f'{name}.webp', f'{name}-cast.webp'))
        k, (h, w) = side / SIDE[kind], body.shape[:2]
        x, y = i % columns * cell[0] + round((cell[0] - w * k) / 2), i // columns * cell[1] + round(94 - h * k / 2)
        lay(shade, x, y, round((w + ROOM) * k), round((h + ROOM) * k)); lay(body, x, y, round(w * k), round(h * k))
        (tw, _), _ = cv2.getTextSize(name, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 1)
        cv2.putText(page, name, (i % columns * cell[0] + (cell[0] - tw) // 2, i // columns * cell[1] + 210), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (40, 40, 40), 1, cv2.LINE_AA)
    cv2.imwrite(path, np.clip(page, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88])
    print(f'{path}: {len(every)} pictures')


if __name__ == '__main__':
    if sys.argv[1:2] == ['--sheet'] and len(sys.argv) == 3:
        for kind in SIDE:
            sheet(kind, os.path.join(sys.argv[2], f'{kind}.jpg'))
    elif len(sys.argv) > 3 and sys.argv[2] in SIDE:
        names = [n for n in sys.argv[3:] if n != '--fine']
        cut(sys.argv[1], sys.argv[2], names, fine=len(names) < len(sys.argv) - 3)
    else:
        sys.exit(__doc__)
