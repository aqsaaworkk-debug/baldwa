"""Cut the hard-hat man out of the hero film's source for the homepage walk (WalkStory.tsx, client 2026-12-04: "the person in
the hero video moves through the project cards"). From 13.0 to 13.8 s of the 1080p60 source he walks away from the camera,
full body, on a plain paved square: his blue shirt and navy trousers stand out from the warm floor. Each frame: GrabCut seeded
by colour (blue / navy / white helmet as sure figure, the warm floor far from him as sure background), cleaned, feathered;
then scaled to one height with the feet at the same spot, so he walks on the spot and the page moves him.
Writes public/images/walk/man-sheet.webp: one walk cycle (a step, then the same step mirrored), the frames side by side,
each 240 x 420 with the feet 6 px above the bottom, centred. Give a folder to also write a contact sheet there.
    python scripts/walk/man-frames.py"""
import cv2, numpy as np, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'BALDWA HERO VIDEO (online-video-cutter.com) (1).webm')
OUT = os.path.join(ROOT, 'public/images/walk')
DBG = sys.argv[1] if len(sys.argv) > 1 else None
T0, T1 = 13.33, 13.66   # full body, feet in frame, before the film's dissolve at 13.68
H_OUT = 420          # frame height (px); the man's height is 400 of it
X0, X1, Y0 = 600, 1320, 560  # search window in the source frame: below the dome (bluish, like the shirt)
os.makedirs(OUT, exist_ok=True)

cap = cv2.VideoCapture(SRC)
cap.set(cv2.CAP_PROP_POS_MSEC, T0 * 1000)
frames = []
while True:
    t = cap.get(cv2.CAP_PROP_POS_MSEC) / 1000
    ok, f = cap.read()
    if not ok or t > T1: break
    frames.append((t, f[Y0:, X0:X1].copy()))

def cutout(img):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    b, g, r = [img[..., i].astype(np.int16) for i in range(3)]
    v = hsv[..., 2].astype(np.int16); s = hsv[..., 1].astype(np.int16)
    blue = (b - r > 18) & (b > 90)                  # shirt
    navy = (v < 95) & (b >= r - 4)                  # trousers, shoes, shadows of the shirt
    white = (v > 200) & (s < 40)                    # helmet
    core = (blue | navy).astype(np.uint8)
    core = cv2.morphologyEx(core, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(core)
    k = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])
    x, y, w, h = st[k, :4]
    body = (lab == k).astype(np.uint8)
    # head and helmet: a box above the collar (the top rows of the shirt), white helmet pixels in it as sure figure
    rows = np.where(body.any(1))[0]
    cx = np.where(body[rows[0]:rows[0] + 12].any(0))[0].mean()
    hw_, hh_ = int(w * .30), int(w * .52)
    hx0, hx1 = int(cx - hw_ / 2), int(cx + hw_ / 2); hy0 = max(0, y - hh_)
    mask = np.full(img.shape[:2], cv2.GC_BGD, np.uint8)
    mask[max(0, y - 8):y + h + 6, max(0, x - 18):x + w + 18] = cv2.GC_PR_BGD
    mask[max(0, y - 4):y + h + 6, max(0, x - 4):x + w + 4] = cv2.GC_PR_FGD
    mask[max(0, hy0 - 10):y + 4, max(0, hx0 - 14):hx1 + 14] = cv2.GC_PR_BGD
    mask[hy0:y + 4, hx0:hx1] = cv2.GC_PR_FGD
    mask[cv2.erode(body, np.ones((7, 7), np.uint8)) > 0] = cv2.GC_FGD
    hz = np.zeros_like(body); hz[hy0:y, hx0:hx1] = white[hy0:y, hx0:hx1]
    hz = cv2.erode(hz, np.ones((3, 3), np.uint8))
    mask[hz > 0] = cv2.GC_FGD
    # the back of the head and the neck, between the helmet's brim and the collar (skin is as warm as the floor, so the
    # colour model drops it): a taper from 70% of the helmet's width at the brim to 45% at the collar is surely him
    hys, hxs = np.where(hz > 0)
    if len(hys) > 30:
        hb, hl, hr = hys.max(), np.percentile(hxs, 5), np.percentile(hxs, 95)
        hcx, hwid = (hl + hr) / 2, hr - hl
        for yy in range(hb, y + 6):
            f = (yy - hb) / max(1, y + 6 - hb)
            half = hwid * (.35 - .125 * f)
            mask[yy, int(hcx - half):int(hcx + half) + 1] = cv2.GC_FGD
    # the warm floor (well away from him) as sure background, also between the legs and arms
    floor = (r - b > 22) & (s < 120) & (v > 110)
    mask[(floor) & (mask == cv2.GC_PR_FGD) & (cv2.dilate(body, np.ones((9, 9), np.uint8)) == 0)] = cv2.GC_PR_BGD
    bg, fg = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    cv2.grabCut(img, mask, None, bg, fg, 6, cv2.GC_INIT_WITH_MASK)
    m = np.isin(mask, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    # the body (largest piece) and the head, which can come apart from it at a thin neck: keep every piece holding a seed
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    seeds = (mask == cv2.GC_FGD)
    keep = {1 + np.argmax(st[1:, cv2.CC_STAT_AREA])} | {i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] > 150 and seeds[lab == i].any()}
    m = np.isin(lab, list(keep)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((7, 3), np.uint8))  # rejoin the neck
    # fill only small holes (specks), never the floor seen between the legs or between an arm and the body
    inv = (1 - m).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(inv)
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] < 60: m[lab == i] = 1
    a = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.1)
    return a

outs = []
for t, img in frames:
    a = cutout(img)
    ys, xs = np.where(a > .5)
    y0, y1 = ys.min(), ys.max()
    feet_x = xs[(ys > y0 + (y1 - y0) * .22) & (ys < y0 + (y1 - y0) * .5)].mean()  # centre of the torso (so a mirrored frame lines up)
    sc = 400 / (y1 - y0)
    # pull the floor colour out of the outline: the edge band is repainted from the figure's own colours
    inner = cv2.erode((a > .97).astype(np.uint8), np.ones((3, 3), np.uint8))
    band = ((a > .02) & (inner == 0)).astype(np.uint8)
    img = cv2.inpaint(img, band, 3, cv2.INPAINT_TELEA)
    a = np.clip((a - .08) / .92, 0, 1)  # a hair tighter
    rgba = np.dstack([img, (a * 255).astype(np.uint8)])
    big = cv2.resize(rgba, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA)
    W = 240
    canvas = np.zeros((H_OUT, W, 4), np.uint8)
    ox = int(round(W / 2 - feet_x * sc)); oy = int(round(H_OUT - 6 - y1 * sc))
    hb, wb = big.shape[:2]
    sx0, sy0 = max(0, -ox), max(0, -oy); dx0, dy0 = max(0, ox), max(0, oy)
    w = min(wb - sx0, W - dx0); h = min(hb - sy0, H_OUT - dy0)
    canvas[dy0:dy0 + h, dx0:dx0 + w] = big[sy0:sy0 + h, sx0:sx0 + w]
    # premultiply-safe edge: colour of the fringe pulled from inside so no floor colour halo
    outs.append((t, canvas, y1 - y0))

print(len(outs), 'frames', [round(o[2]) for o in outs][:5], '...')
# the walk cycle: the source holds about one step, so the cycle is that step and then the same frames mirrored (the other
# leg; from behind he is near enough symmetric). The step chosen is the stretch whose last frame leads most smoothly into
# the mirror of its first (legs compared), so both joins are smooth.
al = np.stack([c[..., 3].astype(np.float32) / 255 for _, c, _ in outs])
legs = al[:, H_OUT // 2:]
best = None
for i in range(len(outs)):
    for j in range(i + 9, len(outs)):
        d = np.abs(legs[j] - legs[i][:, ::-1]).mean()
        if best is None or d < best[0]: best = (d, i, j)
d, i, j = best
step = [c for _, c, _ in outs[i:j]]
cyc = step + [c[:, ::-1] for c in step]
print('step', round(outs[i][0], 3), '->', round(outs[j][0], 3), len(step), 'frames, mirrored to', len(cyc), ', join diff', round(float(d), 4))
sheet = np.hstack(cyc)
cv2.imwrite(os.path.join(OUT, 'man-sheet.webp'), sheet, [cv2.IMWRITE_WEBP_QUALITY, 88])
print('sheet', sheet.shape, os.path.getsize(os.path.join(OUT, 'man-sheet.webp')) // 1024, 'KB')
if DBG:
    tiles = []
    for t, c, _ in outs:
        bgc = np.full((H_OUT, 240, 3), (90, 140, 60), np.uint8)
        al = c[..., 3:4] / 255.
        comp = (c[..., :3] * al + bgc * (1 - al)).astype(np.uint8)
        cv2.putText(comp, '%.2f' % t, (4, 16), 0, .45, (255, 255, 255), 1)
        tiles.append(comp)
    while len(tiles) % 12: tiles.append(np.zeros_like(tiles[0]))
    cv2.imwrite(os.path.join(DBG, 'man-cut.jpg'), np.vstack([np.hstack(tiles[i:i + 12]) for i in range(0, len(tiles), 12)]))
