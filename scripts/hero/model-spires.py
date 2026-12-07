"""Puts the domes' finials back on model.png (client, 2026-12-01: "the dome got cut from the top").

GrabCut (make-standins.py) drops the three thin spires above the domes, and zoom-plates.py paints them out of the room plate,
so without this they vanish as soon as the model shrinks. In a small box around each spire the wall behind is smooth, so the
wall is estimated per row (median of the box's outer columns) and every pixel that differs from it clearly is the spire.
Adds to model.png's alpha in place (safe to rerun). Run after make-standins.py, before zoom-plates.py / encode.mjs:
  python scripts/hero/model-spires.py
"""
import os
import cv2
import numpy as np

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'hero')
# x0, x1, y0, y1 on the frame: from just above each spire tip down into the dome top
BOXES = [(645, 700, 245, 300), (728, 782, 245, 300), (1000, 1062, 240, 312)]
THRESH = 16  # colour distance from the wall

frame = cv2.imread(os.path.join(OUT, 'last-frame.png')).astype(np.float32)
model = cv2.imread(os.path.join(OUT, 'model.png'), cv2.IMREAD_UNCHANGED)
alpha = model[..., 3].astype(np.float32)
for x0, x1, y0, y1 in BOXES:
    box = frame[y0:y1, x0:x1]
    edges = np.concatenate([box[:, :8], box[:, -8:]], axis=1)
    wall = np.median(edges, axis=1, keepdims=True)  # per row
    d = np.linalg.norm(box - wall, axis=2)
    m = (d > THRESH).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    # keep only what joins the existing cut-out (the dome) or the spire's main stem
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    keep = np.zeros_like(m)
    for i in range(1, n):
        if st[i, 4] >= 30:
            keep[lab == i] = 1
    soft = np.clip((d - THRESH * .6) / (THRESH * .8), 0, 1) * cv2.dilate(keep, np.ones((3, 3), np.uint8))
    a = alpha[y0:y1, x0:x1]
    alpha[y0:y1, x0:x1] = np.maximum(a, soft * 255)
model[..., :3] = np.where((alpha > model[..., 3])[..., None], frame.astype(np.uint8), model[..., :3])
model[..., 3] = alpha.astype(np.uint8)
cv2.imwrite(os.path.join(OUT, 'model.png'), model)
print('model.png: spires added')
