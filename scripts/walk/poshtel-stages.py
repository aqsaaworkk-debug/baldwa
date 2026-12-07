"""The stages of card 5 on the homepage's Featured projects (WalkStory.tsx; client, 2026-12-07, after
`reference videos/Screen Recording 2026-12-07 104241.mp4`: a blueprint held up against the site, its lines standing on the
site, the building rising, then finished, then a closer look). Everything is made from the client's street render of
Thailand Poshtel, so the layers line up exactly.

Source: Selected Ones for Web/Other Client images/Thailand Poshtel - Interior(1).jpg (1600 x 900; the web copy on the
site is public/images/projects/gallery/thailand-poshtel-01.webp).
1. The building's outline: a polygon round the billboard box, the screened block and the shopfront (traced on the
   render), refined by GrabCut.
2. poshtel-site.webp: the street without the building (painted out by OpenCV inpainting at a quarter size, then
   softened), the site the lines are set out on.
3. poshtel-clay.webp: the building as a plain model (grey, smoothed, light: the structure going up), RGBA.
4. poshtel-cut.webp: the building in colour, RGBA (washed in over the model).
5. poshtel-lines.json: pen lines of the building (OpenCV line segments inside the outline, longest kept, plus the
   outline), sorted from the ground up: [x1, y1, x2, y2] in the render's pixels.
Run: python scripts/walk/poshtel-stages.py [debug-folder]
"""
import json
import sys
import cv2
import numpy as np

SRC = 'Selected Ones for Web/Other Client images/Thailand Poshtel - Interior(1).jpg'
OUT = 'public/images/walk/poshtel-'
POLY = [(600, 418), (690, 352), (688, 268), (880, 128), (975, 128), (1135, 292), (1135, 452), (1118, 458), (1118, 752),
        (1092, 762), (1092, 848), (600, 848)]
FLAT = 790     # below this the outline is kept as traced (the pavement)
MIN_LEN, MAX_LINES = 26, 380


def outline(im):
    h, w = im.shape[:2]
    poly = np.zeros((h, w), np.uint8)
    cv2.fillPoly(poly, [np.array(POLY, np.int32)], 255)
    m = np.full((h, w), cv2.GC_PR_FGD, np.uint8)
    m[cv2.dilate(poly, np.ones((13, 13), np.uint8)) == 0] = cv2.GC_BGD
    m[cv2.erode(poly, np.ones((21, 21), np.uint8)) > 0] = cv2.GC_FGD
    m[(poly == 0) & (m == cv2.GC_PR_FGD)] = cv2.GC_PR_BGD
    bg, fg = np.zeros((1, 65)), np.zeros((1, 65))
    cv2.grabCut(im, m, None, bg, fg, 5, cv2.GC_INIT_WITH_MASK)
    a = np.where((m == 1) | (m == 3), 255, 0).astype(np.uint8)
    a = cv2.bitwise_and(a, cv2.dilate(poly, np.ones((5, 5), np.uint8)))
    a[FLAT:] = poly[FLAT:]
    n, lab, st, _ = cv2.connectedComponentsWithStats(a)
    a = np.where(lab == 1 + np.argmax(st[1:, 4]), 255, 0).astype(np.uint8)
    inv = 255 - a
    n, lab, st, _ = cv2.connectedComponentsWithStats(inv)
    for i in range(1, n):
        if st[i, 4] < 600:
            a[lab == i] = 255
    return cv2.GaussianBlur(a, (3, 3), 0)


def site(im, a):
    # paint the building out: the empty plot shows open sky, from the render's own sky (sampled above the building) at the
    # top to the pale haze at the horizon (sampled between the clouds) and the street's grey at the foot, a faint grain;
    # laid in softly inside the (grown) outline
    h, w = im.shape[:2]
    grow = cv2.dilate(a, np.ones((25, 25), np.uint8))
    f = cv2.GaussianBlur(im, (0, 0), 4).astype(np.float32)
    top = f[30:90, 760:1000].reshape(-1, 3).mean(0)
    haze = f[520:600, 360:470].reshape(-1, 3).mean(0)
    street = f[856:880, 700:1000].reshape(-1, 3).mean(0)
    rows = np.zeros((h, 3), np.float32)
    for y in range(h):
        if y < 760:
            t = (y / 760) ** 1.3
            rows[y] = top * (1 - t) + haze * t
        else:
            t = min(1, (y - 760) / 90)
            rows[y] = haze * (1 - t) + street * t
    fill = np.repeat(rows[:, None, :], w, axis=1)
    fill += np.random.default_rng(1).normal(0, 1.6, fill.shape)
    k = cv2.GaussianBlur(grow, (0, 0), 6).astype(np.float32)[..., None] / 255
    return (im * (1 - k) + fill * k).astype(np.uint8)


def clay(im, a):
    # a plain model: grey from the render's light, its fine texture smoothed away, lifted into a light concrete range,
    # with the edges a touch darker
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    g = cv2.medianBlur(g, 9)
    g = cv2.bilateralFilter(g, 11, 70, 11)
    g = cv2.GaussianBlur(g, (0, 0), 4)
    lo, hi = np.percentile(g[a > 128], (3, 97))
    t = np.clip((g.astype(np.float32) - lo) / max(1, hi - lo), 0, 1)
    v = 178 + t * 58
    e = cv2.Canny(g, 20, 60).astype(np.float32)  # edges of the smoothed model only (the screen's texture made noise)
    v = v - cv2.GaussianBlur(e, (0, 0), .8) * .18
    warm = np.dstack([v * .97, v * .985, v])  # a faintly warm grey (BGR)
    return np.dstack([np.clip(warm, 0, 255).astype(np.uint8), a])


def lines(im, a):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    segs = cv2.createLineSegmentDetector(cv2.LSD_REFINE_STD).detect(g)[0].reshape(-1, 4)
    inside = cv2.erode(a, np.ones((3, 3), np.uint8)) > 128
    keep = []
    for x1, y1, x2, y2 in segs:
        L = np.hypot(x2 - x1, y2 - y1)
        mx, my = int((x1 + x2) / 2), int((y1 + y2) / 2)
        if L >= MIN_LEN and inside[min(my, inside.shape[0] - 1), min(mx, inside.shape[1] - 1)]:
            keep.append((L, [round(float(v), 1) for v in (x1, y1, x2, y2)]))
    keep.sort(key=lambda k: -k[0])
    keep = [s for _, s in keep[:MAX_LINES]]
    for (x1, y1), (x2, y2) in zip(POLY, POLY[1:] + POLY[:1]):
        keep.append([x1, y1, x2, y2])
    # the screened block drawn as an elevation: its two faces (traced corners) with floor lines and bays
    for tl, tr, br, bl, bays in (((600, 418), (815, 295), (815, 768), (600, 745), 4), ((815, 295), (1118, 455), (1118, 750), (815, 768), 6)):
        lerp = lambda p, q, t: (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
        for k in range(1, 9):
            p, q = lerp(tl, bl, k / 9), lerp(tr, br, k / 9)
            keep.append([round(v, 1) for v in (*p, *q)])
        for k in range(1, bays):
            p, q = lerp(tl, tr, k / bays), lerp(bl, br, k / bays)
            keep.append([round(v, 1) for v in (*p, *q)])
    keep.append([815, 295, 815, 768])
    keep.append([380, 850, 1500, 850])  # the ground line
    keep = [s if s[1] >= s[3] else [s[2], s[3], s[0], s[1]] for s in keep]
    keep.sort(key=lambda s: -max(s[1], s[3]))
    return keep


def main():
    im = cv2.imread(SRC)
    a = outline(im)
    st = site(im, a)
    cv2.imwrite(OUT + 'site.webp', st, [cv2.IMWRITE_WEBP_QUALITY, 86])
    cl = clay(im, a)
    cv2.imwrite(OUT + 'clay.webp', cl, [cv2.IMWRITE_WEBP_QUALITY, 88])
    cut = np.dstack([im, a])
    cv2.imwrite(OUT + 'cut.webp', cut, [cv2.IMWRITE_WEBP_QUALITY, 88])
    segs = lines(im, a)
    with open(OUT + 'lines.json', 'w') as f:
        json.dump({'w': im.shape[1], 'h': im.shape[0], 'lines': segs}, f, separators=(',', ':'))
    print(len(segs), 'lines')
    if len(sys.argv) > 1:
        d = sys.argv[1]
        ln = np.full(im.shape, (86, 65, 47), np.uint8)
        for x1, y1, x2, y2 in segs:
            cv2.line(ln, (int(x1), int(y1)), (int(x2), int(y2)), (231, 237, 242), 1, cv2.LINE_AA)
        ca = cl[..., 3:4] / 255
        cm = (st * (1 - ca) + cl[..., :3] * ca).astype(np.uint8)
        cv2.imwrite(d + '/posh-debug.jpg', cv2.resize(np.vstack([np.hstack([ln, st]), np.hstack([cm, im])]), None, fx=.5, fy=.5))


if __name__ == '__main__':
    main()
