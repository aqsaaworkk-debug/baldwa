"""Plates for the hero zoom-out (client, 2026-11-28: the frame stays full screen and only the objects in it shrink back).

Run after make-standins.py (or after replacing its PNGs with the client's files), then extract-lines.py and encode.mjs:
  room-plate.png  the room with the model painted out too, so the room can stay full screen while the model shrinks in
                  front of it (wall and table filled each from their own pixels; the table gets the open table's grain)
  paper-wide.png  the sketched sheet on a canvas wider and taller than the frame (PAD px more on the left and at the
                  bottom), with the parts of the sheet that lie outside the frame carrying on the tone of its nearest edge,
                  so the shrinking sheet shows its real corners instead of straight cuts at the frame's edges
Same frame canvas as the rest (1920 x 1080); paper-wide's frame starts at (PAD_L, 0).

Run:  python scripts/hero/zoom-plates.py
"""
import os
import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'public', 'hero')
PAD_L, PAD_B = 600, 200  # keep in step with HERO_ZOOM.sheetPad in src/lib/heroZoom/config.ts
# the sheet's corners on the frame (as in make-standins.py; two lie outside it)
SHEET = np.array([[84, 672], [1917, 756], [1763, 1237], [-544, 1066]], np.int32)

frame = cv2.imread(os.path.join(OUT, 'last-frame.png'))
H, W = frame.shape[:2]
yy, xx = np.mgrid[0:H, 0:W]


def save(name, bgr, alpha):
    cv2.imwrite(os.path.join(OUT, name), np.dstack([np.clip(bgr, 0, 255).astype(np.uint8), alpha]))
    print(name, 'written')


# ---------- room plate without the model ----------
room = cv2.imread(os.path.join(HERE, '_room-standin-src.jpg'))
room = cv2.resize(room, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32)
ma = cv2.imread(os.path.join(OUT, 'model.png'), cv2.IMREAD_UNCHANGED)[..., 3]
hole = cv2.dilate((ma > 8).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)))
for x0, x1 in [(650, 690), (735, 770), (1010, 1055)]:  # the spire tips, too thin for the cut-out
    hole[245:310, x0:x1] = 1
wall = yy < 502 + (465 - 502) * xx / W  # the table's back edge


def telea(region):
    s = 4
    small = cv2.resize(room, (W // s, H // s), interpolation=cv2.INTER_AREA).astype(np.uint8)
    unknown = ((hole > 0) | ~region).astype(np.uint8)  # fill from this region's own pixels only
    us = cv2.resize(unknown, (W // s, H // s), interpolation=cv2.INTER_NEAREST)
    p = cv2.GaussianBlur(cv2.inpaint(small, us, 20, cv2.INPAINT_TELEA), (0, 0), 3)
    return cv2.resize(p, (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32)


fill_wall, fill_table = telea(wall), telea(~wall)
# the grain of the open table nearer the camera, mapped up row by row, as detail on the smooth fill
tex = cv2.remap(room, xx.astype(np.float32), np.clip(700 + (yy - 460) * 1.4, 0, H - 1).astype(np.float32), cv2.INTER_LINEAR)
fill_table += (tex - cv2.GaussianBlur(tex, (0, 0), 10)) * .8
m = hole > 0
out = room.copy()
out[m & wall] = fill_wall[m & wall]
out[m & ~wall] = fill_table[m & ~wall]
out += np.random.default_rng(1).normal(0, 2.6, (H, W, 1)) * m[..., None]
soft = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 9)[..., None]
save('room-plate.png', out * soft + room * (1 - soft), np.full((H, W), 255, np.uint8))

# ---------- the whole sheet, past the frame's edges ----------
paper = cv2.imread(os.path.join(OUT, 'paper.png'), cv2.IMREAD_UNCHANGED)
lines = cv2.cvtColor(cv2.imread(os.path.join(OUT, 'paper-lines.png')), cv2.COLOR_BGR2GRAY)
# the sheet's tone without the drawing: lines painted out, outside the sheet set to its mean, heavily blurred
sheet_a = (paper[..., 3] > 250)
base = cv2.inpaint(paper[..., :3], ((lines < 250) | ~sheet_a).astype(np.uint8), 5, cv2.INPAINT_TELEA).astype(np.float32)
mean = base[cv2.erode(sheet_a.astype(np.uint8), np.ones((15, 15), np.uint8)) > 0].mean(0)
base[~sheet_a] = mean
base = cv2.GaussianBlur(base, (0, 0), 30)
WW, HH = W + PAD_L, H + PAD_B
# beyond the frame the sheet carries on in the tone of its nearest edge (left column, bottom row)
tone = cv2.copyMakeBorder(base, 0, PAD_B, PAD_L, 0, cv2.BORDER_REPLICATE)
tone += np.random.default_rng(3).normal(0, 1.6, (HH, WW, 1))
wide = tone.copy()
inside = np.zeros((HH, WW), np.float32)
inside[:H, PAD_L:] = 1
inside = cv2.GaussianBlur(cv2.erode(inside, np.ones((25, 25), np.uint8)), (0, 0), 8)[..., None]  # soft seam at the frame edge
wide[:H, PAD_L:] = paper[..., :3]
wide = wide * inside + tone * (1 - inside)
alpha = np.zeros((HH, WW), np.uint8)
cv2.fillPoly(alpha, [SHEET + [PAD_L, 0]], 255)
save('paper-wide.png', wide, cv2.GaussianBlur(alpha, (0, 0), 1.2))
