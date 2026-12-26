"""Turns a sheet of objects into single pictures with the light of this style.

    python objects.py --colour <sheet.png> <out dir> gift magnifier rocket hourglass     (left to right, top to bottom)
    python objects.py --colour <picture.png> <out dir> clawd-laptop                      (a mascot, the same way)
    python objects.py <sheet.png> <out dir> gift ...                                      (everything in greys; this style no longer does)
    python objects.py --poses <dir>                                                      (every picture of words.txt with its shadow and name -> poses.jpg)

A sheet is a picture with a truly transparent background (or one flat colour; a drawn checkerboard is refused) and objects that do not touch. Each object is
cut out, trimmed and saved as <id>.webp, 720 px on its longest side, with <id>-cast.webp: its shadow, the object's own
shape moved along 45 degrees, softer and lighter with distance, exactly like the slab's (see cast() in visuals.js).
Sizes go into <out dir>/sizes.json. Needs Pillow, numpy and OpenCV.
"""
import json, os, sys
import cv2
import numpy as np

SIDE, ROOM = 720, 170                 # longest side of an object; the room its shadow needs, in the same pixels


def alpha_of(im):
    """The picture as BGRA with a clean edge. Generated sheets leave a thin haze where they should be clear."""
    if im.shape[2] == 4 and im[..., 3].min() < 60:
        haze = np.median(np.concatenate([im[:8, :, 3].ravel(), im[-8:, :, 3].ravel(), im[:, :8, 3].ravel(), im[:, -8:, 3].ravel()]))
        im = im.copy()
        im[..., 3] = np.clip((im[..., 3].astype(np.float32) - haze - 30) / (250 - haze - 30), 0, 1) * 255
        return im
    bgr = im[..., :3].astype(np.float32)
    rim = np.concatenate([bgr[:40].reshape(-1, 3), bgr[-40:].reshape(-1, 3)])
    if np.ptp(rim, axis=0).max() > 24 and np.ptp(rim, axis=1).mean() < 6:
        sys.exit('objects: this sheet has a checkerboard drawn on it instead of a clear background. Ask for it again in a new conversation: a truly transparent PNG, never a checkerboard.')
    edge = np.concatenate([bgr[:6].reshape(-1, 3), bgr[-6:].reshape(-1, 3), bgr[:, :6].reshape(-1, 3), bgr[:, -6:].reshape(-1, 3)])
    back = np.median(edge, 0)
    a = np.clip((np.linalg.norm(bgr - back, axis=2) - 14) / 46, 0, 1)
    colour = np.where(a[..., None] > 0.02, (bgr - back * (1 - a[..., None])) / np.maximum(a[..., None], 0.02), 0)      # without the background's tint
    return np.dstack([np.clip(colour, 0, 255), a * 255]).astype(np.uint8)


def tone(colour, black=24, white=234):
    """Grey only, with the white of the slabs and the ink of the text."""
    grey = colour.mean(2, keepdims=True)
    return np.repeat(np.clip((grey - black) / (white - black), 0, 1) * 238 + 15, 3, axis=2)


def objects(im, count):
    """The objects of a sheet as boxes, in reading order. Loose parts go with the object they are nearest to."""
    solid = (im[..., 3] > 60).astype(np.uint8)
    grown = cv2.dilate(solid, np.ones((3, 3), np.uint8), iterations=max(4, im.shape[0] // 130))
    n, lab, stats, mid = cv2.connectedComponentsWithStats(grown)
    big = sorted(range(1, n), key=lambda i: -stats[i, cv2.CC_STAT_AREA])[:count]
    if len(big) < count:
        sys.exit(f'objects: found {len(big)} objects on the sheet, expected {count}')
    own = {i: i for i in big}
    for i in range(1, n):
        if i not in own and stats[i, cv2.CC_STAT_AREA] > 60:
            own[i] = min(big, key=lambda b: np.hypot(*(mid[i] - mid[b])))
    out = []
    for b in big:
        mask = np.isin(lab, [i for i, o in own.items() if o == b])
        ys, xs = np.nonzero(mask & (im[..., 3] > 8))
        out.append((mid[b], mask, (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)))
    rows = round(np.sqrt(count)) or 1
    out.sort(key=lambda o: o[0][1])
    per = int(np.ceil(count / rows))
    return [o for r in range(rows) for o in sorted(out[r * per:(r + 1) * per], key=lambda o: o[0][0])]


def cast(alpha, length=128, dark=0.6, power=2.3, soft=0.55, steps=16):
    lit = np.ones(alpha.shape, np.float32)
    before = dark
    for i in range(steps):
        after = dark * (1 - (i + 1) / steps) ** power
        off = (i + 0.5) / steps * length
        moved = cv2.warpAffine(alpha, np.float32([[1, 0, off], [0, 1, off]]), alpha.shape[::-1])
        lit *= 1 - (before - after) * cv2.GaussianBlur(moved, (0, 0), (5 + soft * off) / 2)
        before = after
    return 1 - lit


def save(path, im, quality=88):
    ok, data = cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, quality])
    if not ok:
        sys.exit(f'objects: could not write {path}')
    data.tofile(path)


def poses(folder, cell=(250, 272), side=175, columns=8, ground=241):
    """One look at everything a folder holds, as it stands in a video."""
    names = [line.split('|')[0].strip() for line in open(os.path.join(folder, 'words.txt'), encoding='utf-8') if '|' in line]
    rows, k = -(-len(names) // columns), side / SIDE
    out = np.full((rows * cell[1], columns * cell[0], 3), ground, np.float32)

    def lay(im, x, y, w, h):
        a = cv2.resize(im[..., 3].astype(np.float32) / 255, (w, h), interpolation=cv2.INTER_AREA)[..., None]
        flat = cv2.resize(im[..., :3].astype(np.float32) * (im[..., 3:].astype(np.float32) / 255), (w, h), interpolation=cv2.INTER_AREA)
        on = out[y:y + h, x:x + w]                                             # a shadow may run off the sheet
        on[:] = on * (1 - a[:on.shape[0], :on.shape[1]]) + flat[:on.shape[0], :on.shape[1]]
    for i, name in enumerate(names):
        im, shade = (cv2.imread(os.path.join(folder, f), cv2.IMREAD_UNCHANGED) for f in (f'{name}.webp', f'{name}-cast.webp'))
        if im is None or shade is None:
            sys.exit(f'objects: {name} has no picture or no shadow in {folder}')
        h, w = im.shape[:2]
        x, y = i % columns * cell[0] + round((cell[0] - w * k) / 2), i // columns * cell[1] + round(122 - h * k / 2)
        lay(shade, x, y, round((w + ROOM) * k), round((h + ROOM) * k))
        lay(im, x, y, round(w * k), round(h * k))
        (tw, _), _ = cv2.getTextSize(name, cv2.FONT_HERSHEY_SIMPLEX, 0.45, 1)
        cv2.putText(out, name, (i % columns * cell[0] + (cell[0] - tw) // 2, i // columns * cell[1] + 262), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (60, 60, 60), 1, cv2.LINE_AA)
    cv2.imwrite(os.path.join(folder, 'poses.jpg'), np.clip(out, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90])
    print(f'poses.jpg: {len(names)} pictures')


def main():
    if sys.argv[1:2] == ['--poses'] and len(sys.argv) == 3:
        return poses(sys.argv[2])
    args = [a for a in sys.argv[1:] if a != '--colour']
    keep = len(args) < len(sys.argv) - 1
    if len(args) < 3:
        sys.exit(__doc__)
    sheet, out, names = args[0], args[1], args[2:]
    im = cv2.imread(sheet, cv2.IMREAD_UNCHANGED)
    if im is None:
        sys.exit(f'objects: cannot read {sheet}')
    im = alpha_of(cv2.cvtColor(im, cv2.COLOR_GRAY2BGR) if im.ndim == 2 else im)
    os.makedirs(out, exist_ok=True)
    listing = os.path.join(out, 'sizes.json')
    sizes = json.load(open(listing)) if os.path.exists(listing) else {}
    for name, (_, mask, (x0, y0, x1, y1)) in zip(names, objects(im, len(names))):
        cut = im[y0:y1, x0:x1].copy()
        cut[~mask[y0:y1, x0:x1]] = 0
        k = SIDE / max(cut.shape[:2])
        # scaled with the colour weighted by alpha, or the edge picks up what lies under the transparent part
        a = cut[..., 3:].astype(np.float32) / 255
        w, h = round(cut.shape[1] * k), round(cut.shape[0] * k)
        how = cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC
        flat = cv2.resize(cut[..., :3].astype(np.float32) * a, (w, h), interpolation=how)
        alpha = np.clip(cv2.resize(a[..., 0], (w, h), interpolation=how), 0, 1)
        colour = np.clip(flat / np.maximum(alpha[..., None], 1e-3), 0, 255)
        save(os.path.join(out, f'{name}.webp'), np.dstack([colour if keep else tone(colour), alpha * 255]).astype(np.uint8))
        shade = cast(np.pad(alpha, ((0, ROOM), (0, ROOM))).astype(np.float32))
        small = cv2.resize(shade, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA)
        save(os.path.join(out, f'{name}-cast.webp'), np.dstack([np.zeros((*small.shape, 3)), small * 255]).astype(np.uint8), 80)
        sizes[name] = [w, h]
        print(f'{name}: {w}x{h}')
    json.dump(dict(sorted(sizes.items())), open(listing, 'w'), indent=0)


if __name__ == '__main__':
    main()
