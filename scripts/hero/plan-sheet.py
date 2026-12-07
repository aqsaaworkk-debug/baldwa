"""Layers for the paper lift in the hero zoom-out (client, 2026-12-01: the model and pencil shrink back while the sheet
comes forward, lifts up to fill the screen and turns into the client's site plan).

  sheet-flat.png  the sheet from paper-wide.png, rectified to the frame's 16:9 box (HeroZoom maps it back onto the sheet's
                  corners with a CSS matrix3d, so at p = 0 it sits exactly where the sheet lies in the last frame)
  sheet-blank.png sheet-flat without its sketch (paper tone and light only), under the site plan's lines on the desk
  plan-lines.png  the client's site plan (_plan-src.png) as ink on transparency: the paper's own tone is divided out, so the
                  lines sit on the flat --plan fill with no edge or seam
Run after zoom-plates.py, then encode.mjs:  python scripts/hero/plan-sheet.py
"""
import os
import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'public', 'hero')
PAD_L = 600  # paper-wide's frame starts at x = PAD_L (zoom-plates.py)
# the sheet's corners on the frame, TL TR BR BL (as in zoom-plates.py / HERO_ZOOM.sheet)
SHEET = np.float32([[84, 672], [1917, 756], [1763, 1237], [-544, 1066]])
W, H = 1920, 1080
PAD_HOLE = 8  # px added around make-standins.py's hole (on the frame)

wide = cv2.imread(os.path.join(OUT, 'paper-wide.png'), cv2.IMREAD_UNCHANGED)
src = SHEET + np.float32([PAD_L, 0])
dst = np.float32([[0, 0], [W, 0], [W, H], [0, H]])
flat = cv2.warpPerspective(wide, cv2.getPerspectiveTransform(src, dst), (W, H), flags=cv2.INTER_CUBIC,
                           borderMode=cv2.BORDER_REPLICATE)
# The pencil was painted out of the sheet with a smear (zoom-plates / make-standins). The pencil now fades as soon as the
# sheet starts to lift (client, 2026-12-01), so that patch would show: fill it with the sheet's own smooth tone instead
# (normalised blur of the sheet around it, plus a little grain).
pa = (cv2.imread(os.path.join(OUT, 'pencil.png'), cv2.IMREAD_UNCHANGED)[..., 3] > 8).astype(np.uint8) * 255
shadow = np.roll(pa, 26, axis=0) | np.roll(np.roll(pa, 16, axis=0), -10, axis=1)  # the same hole as make-standins.py
hole = cv2.dilate(pa | shadow, np.ones((35 + PAD_HOLE, 35 + PAD_HOLE), np.uint8))
hole = cv2.warpPerspective(hole, cv2.getPerspectiveTransform(SHEET, dst), (W, H))
rgb = flat[..., :3].astype(np.float32)
gray = rgb.mean(2)
keep = ((hole == 0) & (gray > cv2.GaussianBlur(gray, (0, 0), 15) - 6)).astype(np.float32)  # paper only, no pencil lines
num = cv2.GaussianBlur(rgb * keep[..., None], (0, 0), 70)
den = cv2.GaussianBlur(keep, (0, 0), 70)[..., None]
tone = num / np.maximum(den, 1e-3) + np.random.default_rng(5).normal(0, 1.4, (H, W, 1))
soft = cv2.GaussianBlur((hole > 0).astype(np.float32), (0, 0), 6)[..., None]
flat[..., :3] = np.clip(rgb * (1 - soft) + tone * soft, 0, 255).astype(np.uint8)
cv2.imwrite(os.path.join(OUT, 'sheet-flat.png'), flat)
print('sheet-flat.png written')

# sheet-blank: the same sheet with its elevation sketch taken off (paper tone and light only), so the site plan's lines can
# replace the sketch while the sheet still lies on the desk (client, 2026-12-01)
rgb = flat[..., :3].astype(np.float32)
gray = rgb.mean(2)
ink = cv2.dilate((gray < cv2.GaussianBlur(gray, (0, 0), 12) - 3).astype(np.uint8), np.ones((7, 7), np.uint8))
keep = (1 - ink).astype(np.float32)
tone = cv2.GaussianBlur(rgb * keep[..., None], (0, 0), 30) / np.maximum(cv2.GaussianBlur(keep, (0, 0), 30), 1e-3)[..., None]
tone += np.random.default_rng(7).normal(0, 1.4, (H, W, 1))
blank = flat.copy()
blank[..., :3] = np.clip(tone, 0, 255).astype(np.uint8)
cv2.imwrite(os.path.join(OUT, 'sheet-blank.png'), blank)
print('sheet-blank.png written')

plan = cv2.cvtColor(cv2.imread(os.path.join(HERE, '_plan-src.png')), cv2.COLOR_BGR2GRAY).astype(np.float32)
paper = cv2.GaussianBlur(cv2.dilate(plan, np.ones((9, 9), np.uint8)), (0, 0), 25)  # the paper's tone, lines removed
g = np.clip(plan / np.maximum(paper, 1) * 255, 0, 255)
INK = 38.0  # darkest pencil tone
a = np.clip((255 - g) / (255 - INK), 0, 1)
a[a < .03] = 0
rgba = np.dstack([np.full_like(g, INK)] * 3 + [a * 255]).astype(np.uint8)
cv2.imwrite(os.path.join(OUT, 'plan-lines.png'), rgba)
print('plan-lines.png written', plan.shape[::-1], 'paper tone', np.median(plan))
