"""One-off: the sketch lines of public/hero/paper.png as a multiply layer (public/hero/paper-lines.png).

Divides the sheet by a heavy Gaussian blur of itself, so the paper's tone, edge shading and lighting turn white and only the
pencil lines remain (darker than their surroundings). The result is opaque where the sheet is and white elsewhere, meant for
mix-blend-mode: multiply over the flat --paper fill (HeroZoom.tsx). Rerun whenever paper.png changes.

Run:  python scripts/hero/extract-lines.py
"""
import os
import cv2
import numpy as np

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'hero')
src = cv2.imread(os.path.join(OUT, 'paper.png'), cv2.IMREAD_UNCHANGED)
rgb, a = src[..., :3].astype(np.float32), src[..., 3].astype(np.float32) / 255

# fill outside the sheet with its own mean so the blur doesn't drag the edge dark
mean = (rgb * a[..., None]).sum((0, 1)) / max(a.sum(), 1)
filled = rgb * a[..., None] + mean * (1 - a[..., None])
blur = cv2.GaussianBlur(filled, (0, 0), 24)
lines = np.clip(filled / np.maximum(blur, 1) , 0, 1)
gray = lines.mean(2)
# lift the faint paper grain to white, keep the pencil strokes (gamma darkens them slightly)
gray = np.clip((gray - .55) / .43, 0, 1) ** 1.35
# The flat sheet becomes the page background (2026-11-28), so keep only the drawing: clear the sheet's own edge shading and
# the pencil's body and shadow (pencil.png's shape, widened), which otherwise stay as smudges after the pencil fades out.
edge = cv2.erode((a > .5).astype(np.uint8), np.ones((29, 29), np.uint8))
pencil = cv2.imread(os.path.join(OUT, 'pencil.png'), cv2.IMREAD_UNCHANGED)
if pencil is not None:
    near = cv2.dilate((pencil[..., 3] > 8).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (35, 35)))
    # its shadow falls up to ~70 px below it and to the right of the eraser (light from the upper left)
    for dy in range(0, 71, 10):
        for dx in range(0, 71, 10):
            edge[np.roll(near, (dy, dx), axis=(0, 1)) > 0] = 0
gray = np.where(edge > 0, gray, 1)
out = (255 * (gray * a + (1 - a))).astype(np.uint8)
cv2.imwrite(os.path.join(OUT, 'paper-lines.png'), np.dstack([out, out, out, (a * 255).astype(np.uint8)]))
print('paper-lines.png written')
