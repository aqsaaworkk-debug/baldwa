"""Stand-in layers for the hero zoom-out scene (src/components/HeroZoom.tsx), until the client supplies the real cutouts.

Makes, from public/hero/last-frame.png (the hero film's last shown frame, 1920 x 1080), on the same canvas so that stacking
them reproduces that frame at progress 0:
  room-plate.png  the room with the sheet and pencil painted out (from scripts/hero/_room-standin-src.jpg; zoom-plates.py then
                  paints the model out too and adds paper-wide.png)
  model.png       the palace model and its base (OpenCV GrabCut)
  paper.png       the sketched sheet on the table, the pencil painted out (polygon from the sheet's fitted corners)
  pencil.png      the pencil (a band along its axis, refined with GrabCut)
  blueprint.png   the client's floor plan (scripts/hero/_blueprint-src.png), centred on the same canvas

Run:  python scripts/hero/make-standins.py   then   python scripts/hero/zoom-plates.py   then   python scripts/hero/extract-lines.py   then   node scripts/hero/encode.mjs
Replace any of the PNGs with the real ones and rerun the last three.
"""
import os
import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'public', 'hero')
frame = cv2.imread(os.path.join(OUT, 'last-frame.png'))
H, W = frame.shape[:2]


def save(name, bgr, alpha):
    cv2.imwrite(os.path.join(OUT, name), np.dstack([bgr, alpha]))


def feather(mask, r=1.5):
    return cv2.GaussianBlur(mask, (0, 0), r)


# Sheet: corners fitted on the 1920 px frame (two of them off the frame)
SHEET = np.array([[84, 672], [1917, 756], [1763, 1237], [-544, 1066]], np.int32)
# Pencil: a band along its axis, from the eraser end to the tip
tip, end = np.array([563, 1076], float), np.array([1774, 884], float)
axis = (end - tip) / np.linalg.norm(end - tip)
nrm = np.array([-axis[1], axis[0]])

# pencil: a straight object, so a polygon along its axis: the sharpened cone at the tip, then the hexagonal body and the
# ferrule and eraser (half-widths in px measured on the frame)
def along(t, half):
    c = tip + axis * t
    return [c + nrm * half, c - nrm * half]
L = np.linalg.norm(end - tip)
prof = [(0, 1.5), (30, 6), (165, 24), (L - 120, 27), (L - 115, 30), (L, 30)]
left = [along(t, h)[0] for t, h in prof]; right = [along(t, h)[1] for t, h in prof]
poly = np.array(left + right[::-1], np.int32)
pencil = np.zeros((H, W), np.uint8)
cv2.fillPoly(pencil, [poly], 255)
save('pencil.png', frame, feather(pencil))

# paper: the sheet polygon, minus nothing; under the pencil the sheet is painted in from around it
sheet = np.zeros((H, W), np.uint8)
cv2.fillPoly(sheet, [SHEET], 255)
# the hole covers the pencil and its soft shadow (cast down and to the left)
shadow = np.roll(pencil, 26, axis=0) | np.roll(np.roll(pencil, 16, axis=0), -10, axis=1)
hole = cv2.dilate(pencil | shadow, np.ones((35, 35), np.uint8))
paper_rgb = cv2.inpaint(frame, hole, 9, cv2.INPAINT_TELEA)
save('paper.png', paper_rgb, feather(sheet, 1.2))

# model: GrabCut in the box around the model and its base, above the sheet
mm = np.full((H, W), cv2.GC_BGD, np.uint8)
cv2.rectangle(mm, (130, 240), (1900, 665), cv2.GC_PR_FGD, -1)
cv2.rectangle(mm, (420, 330), (1650, 560), cv2.GC_FGD, -1)
mm[sheet > 0] = cv2.GC_BGD
mm[240:345, 1540:1900] = cv2.GC_BGD  # the stone block on the bookshelf behind the model's right end
b, f = np.zeros((1, 65)), np.zeros((1, 65))
cv2.grabCut(frame, mm, None, b, f, 6, cv2.GC_INIT_WITH_MASK)
model = np.where((mm == cv2.GC_FGD) | (mm == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
model = cv2.morphologyEx(model, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(model)
model = np.where(lab == 1 + np.argmax(st[1:, 4]), 255, 0).astype(np.uint8)
save('model.png', frame, feather(model))

# room plate: the earlier still with the sheet and pencil already painted out in the table's wood (same frame, same canvas)
room = cv2.imread(os.path.join(HERE, '_room-standin-src.jpg'))
room = cv2.resize(room, (W, H), interpolation=cv2.INTER_AREA)
save('room-plate.png', room, np.full((H, W), 255, np.uint8))

# blueprint: the client's plan, centred, 92% of the canvas height, on transparent
bp = cv2.imread(os.path.join(HERE, '_blueprint-src.png'))
h = int(H * .92); w = int(bp.shape[1] * h / bp.shape[0])
bp = cv2.resize(bp, (w, h), interpolation=cv2.INTER_AREA)
# whiten its paper (divide by a heavy blur) so only the lines multiply onto the page's --paper background
bpf = bp.astype(np.float32)
bp = np.clip(bpf / np.maximum(cv2.GaussianBlur(bpf, (0, 0), 28), 1) * 255 * 1.04, 0, 255).astype(np.uint8)
canvas = np.full((H, W, 3), 255, np.uint8); alpha = np.zeros((H, W), np.uint8)
x0, y0 = (W - w) // 2, (H - h) // 2
canvas[y0:y0 + h, x0:x0 + w] = bp; alpha[y0:y0 + h, x0:x0 + w] = 255
save('blueprint.png', canvas, alpha)
print('stand-ins written to', os.path.normpath(OUT))
