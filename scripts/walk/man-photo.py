"""The walking man for the homepage walk (WalkStory.tsx), from the client's picture of him (client, 2026-12-04: "use this
person for all the cards"; it replaced the cut-out from the hero film, man-frames.py).

Source: scripts/walk/_man-src.png (the client's kitchen picture, 1680 x 936, the man seen from behind mid-stride).
1. Cut-out: OpenCV GrabCut from a box round him, then again with everything outside his outline as sure background;
   only his own piece is kept (thin bits of counter and hob edge are dropped), the edge feathered by a pixel.
2. Walk cycle: the picture holds one pose (left foot back, right foot forward), so the cycle is that pose and its
   mirror image, with in-between frames morphed by optical flow (the feet swap places, the arms swing), a slight rise
   at mid-step and a slight sway towards the standing leg.
Writes public/images/walk/man-sheet.webp: FRAMES frames side by side, each W x H, the feet 1.4% above the bottom.
Run: python scripts/walk/man-photo.py [debug-folder]
"""
import sys
import cv2
import numpy as np

SRC = 'scripts/walk/_man-src.png'
OUT = 'public/images/walk/man-sheet.webp'
BOX = (720, 200, 1070, 936)  # x0, y0, x1, y1 round the man in the source
H = 600                      # frame height (px)
W = 300                      # frame width (px)
PER_STEP = 9                 # frames per step (two steps per cycle)
FRAMES = PER_STEP * 2
FOOT = .014                  # feet this far above the frame's bottom
BOB = .012                   # rise at mid-step, share of his height
SWAY = .010                  # sideways shift towards the standing leg, share of his height


def cut():
    src = cv2.imread(SRC)
    x0, y0, x1, y1 = BOX
    im = src[y0:y1, x0:x1].copy()
    h, w = im.shape[:2]
    m = np.zeros((h, w), np.uint8)
    bg, fg = np.zeros((1, 65)), np.zeros((1, 65))
    cv2.grabCut(im, m, (15, 10, w - 30, h - 15), bg, fg, 8, cv2.GC_INIT_WITH_RECT)
    a = np.where((m == 1) | (m == 3), 255, 0).astype(np.uint8)
    a = cv2.morphologyEx(a, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(a)
    a = np.where(lab == 1 + np.argmax(st[1:, 4]), 255, 0).astype(np.uint8)
    # second pass: outside his (grown) outline is sure background, deep inside it sure figure
    grown = cv2.dilate(a, np.ones((15, 15), np.uint8))
    core = cv2.erode(a, np.ones((11, 11), np.uint8))
    m2 = np.full((h, w), cv2.GC_PR_BGD, np.uint8)
    m2[a > 0] = cv2.GC_PR_FGD
    m2[core > 0] = cv2.GC_FGD
    m2[grown == 0] = cv2.GC_BGD
    cv2.grabCut(im, m2, None, bg, fg, 5, cv2.GC_INIT_WITH_MASK)
    a = np.where((m2 == 1) | (m2 == 3), 255, 0).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(a)
    a = np.where(lab == 1 + np.argmax(st[1:, 4]), 255, 0).astype(np.uint8)
    # fill small holes (not the gaps between arm and body)
    inv = 255 - a
    n, lab, st, _ = cv2.connectedComponentsWithStats(inv)
    for i in range(1, n):
        if st[i, 4] < 80:
            a[lab == i] = 255
    # bits of the lit counter edge caught against his shoulders: pale, unsaturated, below the helmet
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    ys = np.nonzero(a.max(1))[0]
    below = np.zeros_like(a)
    below[int(ys.min() + .13 * (ys.max() - ys.min())):] = 255
    pale = ((hsv[..., 1] < 70) & (hsv[..., 2] > 175) & (im[..., 2].astype(int) > im[..., 0].astype(int) + 12)).astype(np.uint8) * 255
    pale = cv2.dilate(cv2.bitwise_and(pale, below), np.ones((5, 5), np.uint8))
    a[pale > 0] = 0
    n, lab, st, _ = cv2.connectedComponentsWithStats(a)
    a = np.where(lab == 1 + np.argmax(st[1:, 4]), 255, 0).astype(np.uint8)
    a = cv2.GaussianBlur(a, (3, 3), 0)
    # the edge takes the colour from just inside (no fringe of the kitchen behind him)
    band = cv2.dilate(a, np.ones((5, 5), np.uint8)) - cv2.erode(a, np.ones((5, 5), np.uint8))
    inner = (cv2.erode(a, np.ones((5, 5), np.uint8)) > 200).astype(np.uint8) * 255
    fill = cv2.inpaint(im, 255 - inner, 4, cv2.INPAINT_TELEA)
    im = np.where(band[..., None] > 0, fill, im)
    return im, a


def place(im, a):
    """Scale him to the frame: height so his feet sit FOOT above the bottom and his helmet near the top."""
    ys, xs = np.nonzero(a > 20)
    top, bot = ys.min(), ys.max()
    k = (H * (1 - FOOT) - 8) / (bot - top)
    im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    a = cv2.resize(a, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    ys, xs = np.nonzero(a > 20)
    top, bot = ys.min(), ys.max()
    # centre on the torso (rows from the shoulders to the belt), not on the arms or feet
    rows = slice(int(top + .15 * (bot - top)), int(top + .42 * (bot - top)))
    tx = np.nonzero(a[rows].max(0) > 20)[0]
    cx = (tx.min() + tx.max()) / 2
    M = np.float32([[1, 0, W / 2 - cx], [0, 1, H * (1 - FOOT) - bot]])
    rgba = np.dstack([im, a])
    return cv2.warpAffine(rgba, M, (W, H), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))


def flow(a, b):
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    dis.setFinestScale(0)
    dis.setPatchSize(12)
    dis.setVariationalRefinementIterations(10)
    ga = cv2.cvtColor(premul(a), cv2.COLOR_BGR2GRAY)
    gb = cv2.cvtColor(premul(b), cv2.COLOR_BGR2GRAY)
    f = dis.calc(ga, gb, None)
    return cv2.GaussianBlur(f, (0, 0), 3)


def premul(f):
    al = f[..., 3:4].astype(np.float32) / 255
    # the figure on mid grey so its outline drives the flow as much as the cloth
    return (f[..., :3] * al + 128 * (1 - al)).astype(np.uint8)


def warp(f, fl, t):
    h, w = f.shape[:2]
    gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    return cv2.remap(f, gx - t * fl[..., 0], gy - t * fl[..., 1], cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))


def morph(a, b, t):
    fab, fba = flow(a, b), flow(b, a)
    wa = warp(a, fab, t).astype(np.float32)
    wb = warp(b, fba, 1 - t).astype(np.float32)
    s = t * t * (3 - 2 * t)
    # colour weighted by each side's coverage, coverage the larger of the two (no see-through hands or legs mid-step)
    ka, kb = wa[..., 3:4] / 255 * (1 - s), wb[..., 3:4] / 255 * s
    rgb = (wa[..., :3] * ka + wb[..., :3] * kb) / np.maximum(ka + kb, 1e-4)
    mx = np.maximum(wa[..., 3:4], wb[..., 3:4])
    al = np.where(mx > 128, mx, wa[..., 3:4] * (1 - s) + wb[..., 3:4] * s)
    return np.dstack([rgb, al]).clip(0, 255).astype(np.uint8)


def torso_mask(A):
    """His head and shirt down to the belt, without the forearms: kept from the photo itself in every frame (the shirt is
    near symmetric; morphing it to its mirror image crossed its creases)."""
    a = A[..., 3]
    ys = np.nonzero(a.max(1) > 20)[0]
    top, bot = ys.min(), ys.max()
    hgt = bot - top
    belt, armpit = int(top + .40 * hgt), int(top + .22 * hgt)
    row = a[int(top + .34 * hgt)] > 128
    cx = A.shape[1] // 2
    x0 = x1 = cx
    while x0 > 0 and row[x0 - 1]: x0 -= 1
    while x1 < len(row) - 1 and row[x1 + 1]: x1 += 1
    m = np.zeros_like(a)
    m[:armpit] = 255
    m[armpit:belt, x0 + 3:x1 - 3] = 255
    m = cv2.GaussianBlur(m, (0, 0), 3)
    return m.astype(np.float32)[..., None] / 255


def keep_torso(f, A, k):
    return (A.astype(np.float32) * k + f.astype(np.float32) * (1 - k)).astype(np.uint8)


def shift(f, dx, dy):
    M = np.float32([[1, 0, dx], [0, 1, dy]])
    return cv2.warpAffine(f, M, (W, H), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))


def main():
    im, a = cut()
    A = place(im, a)
    B = A[:, ::-1].copy()  # the other step: his mirror image
    k = torso_mask(A)
    frames = []
    for half, (p, q) in enumerate([(A, B), (B, A)]):
        for i in range(PER_STEP):
            t = i / PER_STEP
            f = keep_torso(p if i == 0 else morph(p, q, t), A, k)
            # up at mid-step, over the standing leg (the back foot is the one that stays down: left in A, right in B)
            rise = np.sin(np.pi * t) * BOB * H
            side = np.sin(np.pi * t) * SWAY * H * (-1 if half == 0 else 1)
            frames.append(shift(f, side, -rise))
    sheet = np.hstack(frames)
    cv2.imwrite(OUT, sheet, [cv2.IMWRITE_WEBP_QUALITY, 90])
    print(OUT, sheet.shape, len(frames), 'frames')
    if len(sys.argv) > 1:
        d = sys.argv[1]
        bgc = np.full((H, W, 3), (200, 0, 200), np.uint8)
        tiles = []
        for f in frames:
            al = f[..., 3:4] / 255
            tiles.append((f[..., :3] * al + bgc * (1 - al)).astype(np.uint8))
        cv2.imwrite(d + '/man-contact.jpg', np.vstack([np.hstack(tiles[:PER_STEP]), np.hstack(tiles[PER_STEP:])]))


if __name__ == '__main__':
    main()
