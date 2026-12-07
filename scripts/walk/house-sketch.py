"""The house sketch for the opening of the homepage walk (WalkStory.tsx; client, 2026-12-05: the plan drawn in pen, then the
house sketched on it from the ground up, then the real house in colour, after two reference images). Everything is made
from the client's photo of the house, so the sketch, the colour house and the photo line up exactly.

Subjects (SUBJECTS below): `house`, the Three-storey Residence (public/images/projects/residence-exterior.jpg), and
`plant`, the industrial plant (public/images/projects/industrial-plant.webp, card 6, client 2026-12-07); both 1448 x 1086.
Files are written as public/images/walk/<name>-cut.webp, -shade.webp, -lines.json.
1. The house's outline: a polygon round the building, its front planter, the steps and the gate pillar (traced on the
   photo), refined by OpenCV GrabCut so the roof's edge follows the sky.
2. house-cut.webp: the photo inside that outline (RGBA), the colour house before the sky and garden come in.
3. house-shade.webp: a pencil drawing of the house (colour dodge of the photo by its blurred negative, plus fine edges),
   as ink (#2F4156, the site's navy) with the pencil's darkness as alpha, so it lies on any paper.
4. house-lines.json: the pen lines, straight segments found by OpenCV's line segment detector inside the outline, longest
   kept, sorted from the ground up (the order they are drawn in), in photo pixels: [x1, y1, x2, y2] each.
Run: python scripts/walk/house-sketch.py <house|plant> [debug-folder]
"""
import json
import sys
import cv2
import numpy as np

OUT = 'public/images/walk/'
INK = (86, 65, 47)  # BGR of #2F4156
# each subject's outline in its photo, and the line below which the outline is kept as traced (the ground, where GrabCut
# would follow the paving)
# house: building, front planter, steps, gate pillar and its short wall; not the long boundary wall on the right, the trees,
# the path or the lawn
HOUSE_POLY = [(302, 136), (903, 46), (953, 342), (946, 346), (950, 775), (992, 775), (992, 768), (1016, 768), (1016, 800),
        (1090, 800), (1090, 932), (800, 930), (648, 950), (104, 952), (104, 610), (118, 362), (162, 360), (162, 312),
        (206, 312), (206, 352), (372, 345), (372, 198), (302, 152)]
# plant: the shed (its gable end with the loading canopies on the left, the long side to the right), the chimney behind it,
# the equipment yard in front (scrubber, pipes, cooling tower, panels, the tank canopy) to its kerb
PLANT_POLY = [(388, 110), (1176, 470), (1172, 196), (1220, 188), (1228, 490), (1355, 546), (1364, 560), (1364, 678),
              (1426, 690), (1428, 802), (1240, 816), (490, 886), (312, 826), (300, 806), (200, 798), (40, 778), (0, 774),
              (0, 702), (44, 662), (58, 606), (98, 552), (98, 464), (152, 456)]
SUBJECTS = {
    'house': dict(src='public/images/projects/residence-exterior.jpg', poly=HOUSE_POLY, flat=880, min_len=14, max_lines=900),
    'plant': dict(src='public/images/projects/industrial-plant.webp', poly=PLANT_POLY, flat=790, min_len=44, max_lines=420)  # longer lines only: the cladding ribs made a thicket,
}
POLY = HOUSE_POLY
FLAT = 880
MIN_LEN = 14   # shortest pen line (px)
MAX_LINES = 900


def outline(im):
    h, w = im.shape[:2]
    poly = np.zeros((h, w), np.uint8)
    cv2.fillPoly(poly, [np.array(POLY, np.int32)], 255)
    m = np.full((h, w), cv2.GC_PR_FGD, np.uint8)
    m[cv2.dilate(poly, np.ones((15, 15), np.uint8)) == 0] = cv2.GC_BGD
    m[cv2.erode(poly, np.ones((25, 25), np.uint8)) > 0] = cv2.GC_FGD
    # everything outside the polygon but within its grown edge: probably background
    m[(poly == 0) & (m == cv2.GC_PR_FGD)] = cv2.GC_PR_BGD
    bg, fg = np.zeros((1, 65)), np.zeros((1, 65))
    cv2.grabCut(im, m, None, bg, fg, 5, cv2.GC_INIT_WITH_MASK)
    a = np.where((m == 1) | (m == 3), 255, 0).astype(np.uint8)
    # GrabCut only trims the sky off the roof: keep it inside the polygon, the bottom edge straight from the polygon
    a = cv2.bitwise_and(a, cv2.dilate(poly, np.ones((5, 5), np.uint8)))
    a[FLAT:] = poly[FLAT:]
    n, lab, st, _ = cv2.connectedComponentsWithStats(a)
    a = np.where(lab == 1 + np.argmax(st[1:, 4]), 255, 0).astype(np.uint8)
    inv = 255 - a
    n, lab, st, _ = cv2.connectedComponentsWithStats(inv)
    for i in range(1, n):
        if st[i, 4] < 400:
            a[lab == i] = 255
    return cv2.GaussianBlur(a, (3, 3), 0)


def pencil(im, a):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    inv = 255 - g
    blur = cv2.GaussianBlur(inv, (0, 0), 9)
    dodge = cv2.divide(g, 255 - blur, scale=256)  # colour dodge: light paper, the forms drawn in graphite
    dark = 255 - np.clip(dodge, 0, 255).astype(np.float32)
    edges = cv2.Canny(cv2.GaussianBlur(g, (3, 3), 0), 40, 110).astype(np.float32)
    edges = cv2.GaussianBlur(edges, (0, 0), .6)
    alpha = np.clip(dark * 1.5 + edges * .45, 0, 255)
    alpha = alpha * (a.astype(np.float32) / 255)
    out = np.zeros((*g.shape, 4), np.uint8)
    out[..., :3] = INK
    out[..., 3] = alpha.astype(np.uint8)
    return out


def lines(im, a):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    lsd = cv2.createLineSegmentDetector(cv2.LSD_REFINE_STD)
    segs = lsd.detect(g)[0].reshape(-1, 4)
    inside = cv2.erode(a, np.ones((3, 3), np.uint8)) > 128
    keep = []
    for x1, y1, x2, y2 in segs:
        L = np.hypot(x2 - x1, y2 - y1)
        if L < MIN_LEN:
            continue
        mx, my = int((x1 + x2) / 2), int((y1 + y2) / 2)
        if not inside[min(my, inside.shape[0] - 1), min(mx, inside.shape[1] - 1)]:
            continue
        keep.append((L, [round(float(v), 1) for v in (x1, y1, x2, y2)]))
    keep.sort(key=lambda k: -k[0])
    keep = [s for _, s in keep[:MAX_LINES]]
    # the outline itself as pen lines (the polygon's edges above the ground), so the silhouette is always drawn
    for (x1, y1), (x2, y2) in zip(POLY, POLY[1:] + POLY[:1]):
        if min(y1, y2) < FLAT + 20 and np.hypot(x2 - x1, y2 - y1) > 20:
            keep.append([x1, y1, x2, y2])
    # each line pointing upwards (drawn from its lower end), sorted from the ground up
    keep = [s if s[1] >= s[3] else [s[2], s[3], s[0], s[1]] for s in keep]
    keep.sort(key=lambda s: -max(s[1], s[3]))
    return keep


def main():
    global POLY, FLAT, MIN_LEN, MAX_LINES
    name = sys.argv[1] if len(sys.argv) > 1 else 'house'
    cfg = SUBJECTS[name]
    POLY, FLAT, MIN_LEN, MAX_LINES = cfg['poly'], cfg['flat'], cfg['min_len'], cfg['max_lines']
    im = cv2.imread(cfg['src'])
    a = outline(im)
    cut = np.dstack([im, a])
    cv2.imwrite(OUT + f'{name}-cut.webp', cut, [cv2.IMWRITE_WEBP_QUALITY, 90])
    shade = pencil(im, a)
    cv2.imwrite(OUT + f'{name}-shade.webp', shade, [cv2.IMWRITE_WEBP_QUALITY, 90])
    segs = lines(im, a)
    with open(OUT + f'{name}-lines.json', 'w') as f:
        json.dump({'w': im.shape[1], 'h': im.shape[0], 'lines': segs}, f, separators=(',', ':'))
    print(name, len(segs), 'lines')
    if len(sys.argv) > 2:
        d = sys.argv[2]
        paper = np.full(im.shape, 251, np.uint8)
        al = shade[..., 3:4] / 255
        sk = (paper * (1 - al) + shade[..., :3] * al).astype(np.uint8)
        ln = paper.copy()
        for x1, y1, x2, y2 in segs:
            cv2.line(ln, (int(x1), int(y1)), (int(x2), int(y2)), INK, 1, cv2.LINE_AA)
        ca = cut[..., 3:4] / 255
        cc = (paper * (1 - ca) + im * ca).astype(np.uint8)
        cv2.imwrite(d + f'/hs-{name}.jpg', np.vstack([np.hstack([ln, sk]), np.hstack([cc, im])]))


if __name__ == '__main__':
    main()
