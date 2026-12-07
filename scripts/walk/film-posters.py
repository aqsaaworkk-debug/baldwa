"""Card pictures for the homepage walk's films (WalkStory.tsx, walk.ts): the first frame of each film in public/videos/walk/,
so a card's picture turns into its film without a jump. The bathroom film is portrait (1080 x 1920): its picture is laid out
like the card shows the film, 16:9 with the film at full height in the middle and a blurred copy of it filling the sides.
Writes public/images/walk/film-<name>.webp (1280 x 720).
Run: python scripts/walk/film-posters.py
"""
import cv2
import numpy as np

NAMES = ['outdoor', 'living', 'kitchen', 'bedroom', 'bathroom', 'return']
W, H = 1280, 720


def first(name):
    c = cv2.VideoCapture(f'public/videos/walk/{name}.mp4')
    ok, f = c.read()
    assert ok, name
    return f


def card(f):
    h, w = f.shape[:2]
    if w * 9 >= h * 16:
        return cv2.resize(f, (W, H), interpolation=cv2.INTER_AREA)
    # portrait: blurred middle band behind (as the page's .ws-fill), the film contained in front
    band = int(w * 9 / 16)
    y0 = (h - band) // 2
    bg = cv2.resize(f[y0:y0 + band], (32, 18), interpolation=cv2.INTER_AREA)
    bg = cv2.GaussianBlur(cv2.resize(bg, (W, H), interpolation=cv2.INTER_CUBIC), (0, 0), 18)
    bg = (bg.astype(np.float32) * .85).astype(np.uint8)  # the page dims the fill a little (brightness .85)
    fw = round(w * H / h)
    fg = cv2.resize(f, (fw, H), interpolation=cv2.INTER_AREA)
    x0 = (W - fw) // 2
    bg[:, x0:x0 + fw] = fg
    return bg


for n in NAMES:
    out = f'public/images/walk/film-{n}.webp'
    cv2.imwrite(out, card(first(n)), [cv2.IMWRITE_WEBP_QUALITY, 88])
    print(out)
