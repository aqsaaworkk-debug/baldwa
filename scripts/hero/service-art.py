"""Drawings for the service steps at the end of the hero zoom-out (client, 2026-12-01): each step's drawing rises out of the
site plan with that service's heading (HERO_ZOOM.services in src/lib/heroZoom/config.ts).

Each source in scripts/hero is _svc-<name>.png (the client's drawing, dark or blue ink on white). Written to
public/hero/svc-<name>.png as ink on transparency ("colour to alpha": white goes, every line keeps its own colour), cropped
to CROP (x0, y0, x1, y1) to drop sheet borders. Then run encode.mjs.
Add a new drawing: save it as _svc-<name>.png, add its crop below (or none), run this, and add a step in config.ts.
Run:  python scripts/hero/service-art.py
"""
import glob
import os
import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'public', 'hero')
CROP = {
    'pmc-elevation': (0, 8, 900, 316),  # the sheet's frame lines at the top, bottom and right
}

for path in sorted(glob.glob(os.path.join(HERE, '_svc-*.png'))):
    name = os.path.basename(path)[5:-4]
    img = cv2.imread(path).astype(np.float32)
    if name in CROP:
        x0, y0, x1, y1 = CROP[name]
        img = img[y0:y1, x0:x1]
    # the paper's own tone (lines removed, heavy blur) is taken as white, so faint paper shading goes too
    paper = cv2.GaussianBlur(cv2.dilate(img, np.ones((9, 9), np.uint8)), (0, 0), 25)
    img = np.clip(img / np.maximum(paper, 1) * 255, 0, 255)
    a = ((255 - img) / 255).max(2)
    a = np.clip((a - .04) / .96, 0, 1)
    rgb = np.where(a[..., None] > 0, (img - 255 * (1 - a[..., None])) / np.maximum(a[..., None], 1e-3), 0)
    out = np.dstack([np.clip(rgb, 0, 255), a * 255]).astype(np.uint8)
    cv2.imwrite(os.path.join(OUT, f'svc-{name}.png'), out)
    print(f'svc-{name}.png', out.shape[1], 'x', out.shape[0])
