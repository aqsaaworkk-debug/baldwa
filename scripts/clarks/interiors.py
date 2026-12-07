"""Renders for the Clarks Udaipur pencil film (/clarks, client, 2026-12-02): the two interiors, then the construction
photo and the completed resort at the end.

Each source in scripts/clarks is _<name>-src.jpg or .png (the client's image). Written to public/images/clarks/:
  <name>.webp         the image, up to 2400 px wide (never enlarged): the colour wash at the end of each shot. Its alpha
                      is the sky mask (SKY below): those renders have a black-to-red sky, which the film replaces with the
                      paper so the image sits on the drawing sheet.
  <name>-sketch.webp  a graphite drawing of it (grey, colour-dodge "pencil sketch" plus the strongest edges), which the
                      film draws onto the paper stroke by stroke before the colour washes in
Run:  python scripts/clarks/interiors.py
"""
import glob
import os
import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'public', 'images', 'clarks')
W = 2400
SKY = {'construction', 'completed'}


def sky_mask(img):
    """Everything above the skyline, feathered: 1 = sky. The skyline is found per column as the first strong edge from
    the top (roof edges, trusses, hills, scaffolding); the sky gradient itself is smooth."""
    g = cv2.GaussianBlur(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.2)
    tex = cv2.magnitude(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1))
    strong = cv2.erode((tex > 45).astype(np.uint8), np.ones((3, 1), np.uint8))  # edges at least 3 px tall
    h, w = strong.shape
    first = np.where(strong.any(0), strong.argmax(0), h).astype(np.float32)
    # thin outliers (a stray hot pixel high in the sky, a gap between edges) are smoothed out across neighbouring columns
    first = cv2.medianBlur(first.reshape(1, -1).astype(np.uint16), 5).astype(np.float32).ravel()
    first = -cv2.dilate(-first.reshape(1, -1), np.ones((1, 7), np.float32)).ravel()  # follow the highest edge nearby
    rows = np.arange(h, dtype=np.float32)[:, None]
    m = (rows < first[None, :] - 3).astype(np.float32)
    return cv2.GaussianBlur(m, (0, 0), 2.5)


paths = sorted(glob.glob(os.path.join(HERE, '_*-src.jpg')) + glob.glob(os.path.join(HERE, '_*-src.png')))
for path in paths:
    name = os.path.basename(path)[1:].rsplit('-src', 1)[0]
    img = cv2.imread(path)
    w = min(W, img.shape[1])
    h = round(img.shape[0] * w / img.shape[1])
    img = cv2.resize(img, (w, h), interpolation=cv2.INTER_AREA)
    sky = sky_mask(img) if name in SKY else np.zeros(img.shape[:2], np.float32)
    rgba = np.dstack([img, ((1 - sky) * 255).astype(np.uint8)])
    cv2.imwrite(os.path.join(OUT, f'{name}.webp'), rgba, [cv2.IMWRITE_WEBP_QUALITY, 86])

    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
    # colour dodge of the grey over its blurred negative: flat areas go to paper white, edges and texture stay as graphite
    blur = cv2.GaussianBlur(255 - g, (0, 0), 6)
    dodge = np.clip(g * 255 / np.maximum(255 - blur, 1), 0, 255)
    # a little of the tone back so dark materials (slat wall, curtains) read as shaded, not as outlines only
    tone = cv2.GaussianBlur(g, (0, 0), 2)
    sketch = dodge * (0.78 + 0.22 * tone / 255)
    # strongest edges darkened as firm pencil outlines
    edges = cv2.Canny(cv2.GaussianBlur(g.astype(np.uint8), (0, 0), 1.6), 40, 110)
    edges = cv2.GaussianBlur(edges.astype(np.float32), (0, 0), 0.8)
    sketch = np.clip(sketch - edges * 0.55, 0, 255)
    # graphite curve: lift the paper, deepen the darks
    s = sketch / 255
    s = np.clip((s - 0.18) / 0.8, 0, 1) ** 1.6
    s = s * (1 - sky) + sky  # no sky in the drawing either
    cv2.imwrite(os.path.join(OUT, f'{name}-sketch.webp'), (s * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82])
    print(name, img.shape, f'sky {sky.mean():.0%}')
