"""Services page illustrations (client, 2026-12-09): cut the three supplied isometric pictures out of their backgrounds so
they float on the almond page like the objects in the client's reference recording.

  python scripts/services-dial/cutouts.py [pmc|design|bim ...]

Inputs: scripts/services-dial/_src/{pmc,design,bim}.jpg (as supplied; the client sent the BIM picture twice, same file).
Outputs: public/images/services/<name>.webp (RGBA, up to 1200 px on the long side, cropped to the object and its shadow).

How: a rough object mask from the distance to the picture's edge colour, then the background is modelled locally (a wide
blur of the background pixels only, so vignettes and gradients are followed), and the mask is redone against it. Outside
the object, how much darker a pixel is than the background becomes a soft navy shadow with alpha, so each picture keeps
its own contact shadow. BIM: the tower's upper half is a white wireframe over the blue background, which would vanish on
almond; inside `lines` those pixels (white mixed over the background) are redrawn in navy (--ink) with the same coverage,
so the top reads as a drawing standing on the built half.
"""
import os
import sys

import cv2
import numpy as np

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, '..', '..', 'public', 'images', 'services')
DEEP = np.array([54, 40, 28], np.float32)  # BGR --deep #1C2836 (shadows)
INK = np.array([86, 65, 47], np.float32)   # BGR --ink #2F4156 (BIM wireframe)

# thr: object threshold (Lab distance from the background); shadow: shadow strength; fill: fill closed holes;
# lines: BIM wireframe box (x0, y0, x1, y1 as fractions of the source)
CFG = {
    # the cream base plate is too close to the white background for a colour cut: its outline is traced and added
    'pmc': dict(thr=6, shadow=1.5, fill=False, poly=[(160, 800), (601, 546), (1042, 800), (1042, 822), (600, 1075), (160, 822)], union=True, halo=True),
    # the room's white wall tops and pale floor are too close to the light halo around it for a colour cut: its outline is
    # traced as a polygon instead (source pixels at 1200 px wide)
    'design': dict(thr=16, shadow=1.3, fill=False, poly=[(188, 297), (600, 35), (703, 100), (790, 52), (955, 165), (880, 213),
                                                          (1002, 293), (1003, 598), (600, 856), (188, 598)]),
    'bim': dict(thr=16, shadow=1.3, fill=True, lines=(0.355, 0.115, 0.68, 0.495)),
}


def norm_blur(lab, w, sigma):
    """Blur of lab weighted by w (background pixels), at low resolution: fills the object area from its surroundings."""
    h0, w0 = w.shape
    s = 240 / max(h0, w0)
    small = cv2.resize(lab * w[..., None], None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    ws = cv2.resize(w, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    small = cv2.GaussianBlur(small, (0, 0), sigma)
    ws = cv2.GaussianBlur(ws, (0, 0), sigma)
    out = small / np.maximum(ws, 1e-4)[..., None]
    return cv2.resize(out, (w0, h0), interpolation=cv2.INTER_CUBIC)


def fill_holes(mask):
    h, w = mask.shape
    flood = mask.copy()
    ff = np.zeros((h + 2, w + 2), np.uint8)
    cv2.floodFill(flood, ff, (0, 0), 255)
    return mask | cv2.bitwise_not(flood)


def object_mask(lab, bg, thr, halo=False):
    dist = np.linalg.norm(lab - bg, axis=-1)
    obj = dist > thr
    # shadow is darker background, not object: pixels only darker, with the background's hue
    dl = bg[..., 0] - lab[..., 0]
    dab = np.linalg.norm(lab[..., 1:] - bg[..., 1:], axis=-1)
    obj &= ~((dl > 0) & (dl < 70) & (dab < thr * 0.7))
    # halo: nor is a glow lighter than the background with its hue (the PMC picture's, under the plate)
    if halo:
        obj &= ~((dl < 0) & (dab < thr * 1.5))
    return obj.astype(np.uint8) * 255


def cut(name):
    cfg = CFG[name]
    img = cv2.imread(os.path.join(ROOT, '_src', f'{name}.jpg'))
    scale = 1600 / max(img.shape[:2])
    img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    H, W = img.shape[:2]
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)

    # first pass: background = the edge band's median; then local model from the pixels judged background
    band = max(8, H // 40)
    edge = np.concatenate([lab[:band].reshape(-1, 3), lab[-band:].reshape(-1, 3), lab[:, :band].reshape(-1, 3), lab[:, -band:].reshape(-1, 3)])
    bg = np.broadcast_to(np.median(edge, 0), lab.shape).astype(np.float32)
    for t in (40, 26, cfg['thr']):  # strict first, so a vignette lighter than the edges isn't taken for the object
        obj = object_mask(lab, bg, max(t, cfg['thr']), cfg.get('halo', False))
        obj = cv2.dilate(obj, np.ones((15, 15), np.uint8))  # keep object edges out of the background model
        bg = norm_blur(lab, (obj == 0).astype(np.float32), sigma=6)

    obj = object_mask(lab, bg, cfg['thr'], cfg.get('halo', False))
    obj = cv2.morphologyEx(obj, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    obj = cv2.morphologyEx(obj, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    if cfg['fill']:
        obj = fill_holes(obj)
    n, lbl, stats, _ = cv2.connectedComponentsWithStats(obj)
    keep = np.zeros_like(obj)
    if n > 1:
        big = stats[1:, cv2.CC_STAT_AREA].max()
        for i in range(1, n):
            if stats[i, cv2.CC_STAT_AREA] > big * 0.003:
                keep[lbl == i] = 255
    if 'poly' in cfg:
        k = W / 1200
        keep = keep if cfg.get('union') else np.zeros_like(obj)
        cv2.fillPoly(keep, [np.round(np.array(cfg['poly']) * k).astype(np.int32)], 255, lineType=cv2.LINE_AA)
    a_obj = cv2.GaussianBlur(keep.astype(np.float32) / 255, (0, 0), 0.8)

    dl = bg[..., 0] - lab[..., 0]
    shade = np.clip(dl / 255 * cfg['shadow'] * 2.2, 0, 0.8)
    shade = np.clip((shade - 0.05) / 0.95, 0, 1) * 0.8  # a knee: the background model's small errors don't print as a tint
    shade = cv2.GaussianBlur(shade, (0, 0), 1.5)
    colour = img.astype(np.float32)
    alpha = a_obj.copy()
    tint = np.zeros((H, W), np.float32)  # coverage of navy wireframe lines

    if 'lines' in cfg:
        x0, y0, x1, y1 = cfg['lines']
        box = np.zeros((H, W), bool)
        box[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W)] = True
        bgr_bg = cv2.cvtColor(np.clip(bg, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR).astype(np.float32)
        white = np.float32(250)
        # pixel = (1 - k) * bg + k * white: estimate k per channel, check the fit
        k = np.clip(((colour - bgr_bg) / np.maximum(white - bgr_bg, 1)).mean(-1), 0, 1)
        fit = np.linalg.norm(colour - ((1 - k[..., None]) * bgr_bg + k[..., None] * white), axis=-1)
        wire = box & (fit < 18)
        tint = np.where(wire, np.clip((k - 0.1) / 0.9 * 1.3, 0, 1), 0).astype(np.float32)  # a knee: no veil over plain background
        a_obj = np.where(wire, 0, a_obj)
        alpha = a_obj.copy()

    # composite: object colour, navy wireframe, navy shadow (in that order of priority)
    a_t = (1 - a_obj) * tint
    a_s = (1 - a_obj - a_t) * shade
    alpha = a_obj + a_t + a_s
    rgb = (colour * a_obj[..., None] + INK * a_t[..., None] + DEEP * a_s[..., None]) / np.maximum(alpha, 1e-4)[..., None]

    ys, xs = np.where(alpha > 0.03)
    pad = 12
    yy0, yy1 = max(ys.min() - pad, 0), min(ys.max() + pad, H)
    xx0, xx1 = max(xs.min() - pad, 0), min(xs.max() + pad, W)
    out = np.dstack([np.clip(rgb, 0, 255), np.clip(alpha * 255, 0, 255)]).astype(np.uint8)[yy0:yy1, xx0:xx1]
    s = 1200 / max(out.shape[:2])
    if s < 1:
        out = cv2.resize(out, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, f'{name}.webp')
    cv2.imwrite(path, out, [cv2.IMWRITE_WEBP_QUALITY, 90])
    print(name, out.shape[1], 'x', out.shape[0], os.path.getsize(path) // 1024, 'KB')


if __name__ == '__main__':
    for n in sys.argv[1:] or CFG:
        cut(n)
