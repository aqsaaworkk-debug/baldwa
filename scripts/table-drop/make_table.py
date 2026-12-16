# Builds the stills for the homepage handoff from the hero film to Featured projects (TableDrop.tsx, client 2026-12-15):
# the film's last frame with the sheet continued below it (the pencil whole), the paper turning into the page's almond
# (#f2ede7, PageTone ALMOND) so the page carries on into the projects section.
#   python make_table.py <dir with hero-last.png and mob-last-full.png> <out dir> [pylib dir]
# hero-last.png: last frame of public/videos/hero.mp4 (1280 x 720); mob-last-full.png: last frame of the phone film (1080 x 1920).
import sys, json
if len(sys.argv) > 3: sys.path.insert(0, sys.argv[3])
import cv2, numpy as np
SRC, OUT = sys.argv[1], sys.argv[2]
rng = np.random.default_rng(7)
ALMOND = np.array([231, 237, 242], np.float32)  # BGR of #f2ede7


def noise(h, w, cy, cx):
    a = rng.random((max(2, int(h / cy) + 3), max(2, int(w / cx) + 3))).astype(np.float32)
    return cv2.resize(a, (int(a.shape[1] * cx), int(a.shape[0] * cy)), interpolation=cv2.INTER_CUBIC)[:h, :w]


def wood(h, w, px):  # grain running left-right, in the frame's own wood colour
    m = np.median(px, 0)
    g = .3 * noise(h, w, 26, 520) + .3 * noise(h, w, 7, 260) + .25 * noise(h, w, 2.2, 140) + .15 * noise(h, w, 1.2, 60)
    g = np.clip(((g - g.min()) / (np.ptp(g) + 1e-6) - .5) * 1.25 + .5, 0, 1)
    return (m * .8)[None, None] * (1 - g[..., None]) + (m * 1.1)[None, None] * g[..., None]


def smooth(t):
    t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)


def build(name, frame, P, E, wood_px, fade, sheet=None, fill=None):
    fh, fw = frame.shape[:2]; W, H = fw + 2 * P, fh + E
    X, Y = np.meshgrid(np.arange(W, dtype=np.float32) - P, np.arange(H, dtype=np.float32))
    img = wood(H, W, wood_px)
    fr = frame.astype(np.float32)
    if sheet:
        # the sheet continues below the frame: its right edge x = rx0 + rslope (y - ry0); paper colour per column from paper
        # pixels only (not the pencil or the drawing), smoothed
        rx0, ry0, rslope = sheet
        rows = fr[fh - 40:fh - 2]; ok = (rows.mean(2) > 185) & ((rows[..., 2] - rows[..., 0]) < 55)
        c = np.zeros((fw, 3), np.float32); good = np.zeros(fw, bool)
        for x in range(fw):
            if ok[:, x].sum() >= 8: c[x] = np.median(rows[ok[:, x], x], 0); good[x] = True
        xs = np.arange(fw)
        for k in range(3): c[:, k] = np.interp(xs, xs[good], c[good, k])
        c = cv2.GaussianBlur(c.reshape(1, fw, 3), (0, 0), 25).reshape(fw, 3)
        cfull = np.concatenate([np.repeat(c[:1], P, 0), c, np.repeat(c[-1:], P, 0)])
        pap = cfull[None] * np.ones((H, 1, 1), np.float32) + rng.normal(0, 1.4, (H, W, 1))
        # below the frame the paper fills the whole width (client, 2026-12-15: no table, the paper is the page)
        a = (Y >= fh).astype(np.float32)[..., None]
        img = img * (1 - a) + pap * a
    out = img.copy()
    out[:fh, P:P + fw] = fr
    # blend the first rows below the frame from its last row (columns where the pencil or drawing touches it are left out)
    seam = 40
    last = fr[fh - 1].copy(); below = out[fh + seam, P:P + fw]
    odd = np.abs(last.mean(1) - below.mean(1)) > 28
    odd = cv2.dilate(odd.astype(np.uint8).reshape(1, -1), np.ones((1, 15), np.uint8))[0] > 0
    if odd.any() and (~odd).any():
        xs = np.arange(fw)
        for k in range(3): last[odd, k] = np.interp(xs[odd], xs[~odd], last[~odd, k])
    for i in range(seam):
        t = smooth((i + 1) / (seam + 1))
        out[fh + i, P:P + fw] = last * (1 - t) + out[fh + i, P:P + fw] * t
    if sheet:
        # The pencil's lower side and its soft shadow are cut by the frame's bottom for x < ~720; rebuilt below the frame.
        # Its lower outline (measured: the dark lower edge of the body ends at y = 704 - .16 (x - 600)): the sharpened cone
        # from the tip (380, 718) to (470, 725), then the body; only a few rows of the pencil itself are cut (the last row
        # carried down). Below it: the paper with the shadow profile measured beside the pencil in the
        # frame (ratio to the paper by distance under the edge), weaker towards the tip.
        SD = [0, 4, 8, 12, 16, 20, 24, 30]; SR = [.52, .59, .69, .76, .81, .89, .96, 1]
        base_row = cv2.GaussianBlur(out[fh + 44:fh + 45].astype(np.float32), (0, 0), sigmaX=6, sigmaY=0)[0]  # the paper under the band, smoothed
        def low(x): return 718 + (x - 380) * 7 / 90 if x < 470 else 704 - .16 * (x - 600)
        for x in range(380, 800):
            lo = low(x); k = min(1, max(0, (x - 372) / 110)) ** .8  # fades in from the tip
            base = base_row[P + x]
            for y in range(fh, fh + 44):  # the whole seam strip: the shadow, then clean paper
                d = y - lo
                if d < 0:
                    out[y, P + x] = fr[fh - 1, x]
                    continue
                r = np.interp(d, SD, SR); r = 1 - (1 - r) * k
                out[y, P + x] = base * r + rng.normal(0, 1.4)  # with the paper's grain
            # meet the frame's own shadow at the seam: the first rows below it blend from the frame's last row
            for i in range(6 if x >= 470 else 0):  # (under the cone the frame's last row is a bright fringe: not carried)
                t = (i + 1) / 7; y = fh + i
                if y - lo >= 0: out[y, P + x] = fr[fh - 1, x] * (1 - t) + out[y, P + x] * t
    # the paper (and the table beside it) turns into the page: almond from fade[0] rows below the frame, fully by fade[1]
    f = smooth((Y - fh - fade[0]) / (fade[1] - fade[0]))[..., None]
    variants = {name: out}
    if fill:
        # phones: the sheet ends inside the frame (bottom edge y = b0 + bs x, right edge x = r0 + rs (y - ry)). A second
        # still has the sheet carried on over the table below it (the page cross-fades to it as the camera starts moving):
        # each column's paper colour from just above the bottom edge, the right edge continued
        b0, bs, r0, ry, rs = fill
        col = np.zeros((fw, 3), np.float32); good = np.zeros(fw, bool)
        for x in range(fw):
            yb = int(b0 + bs * x); px = fr[yb - 70:yb - 10, x]; ok = (px.mean(1) > 165) & ((px[:, 2] - px[:, 0]) < 55)
            if ok.sum() >= 10: col[x] = np.median(px[ok], 0); good[x] = True
        xs = np.arange(fw)
        for k in range(3): col[:, k] = np.interp(xs, xs[good], col[good, k])
        col = cv2.GaussianBlur(col.reshape(1, fw, 3), (0, 0), 20).reshape(fw, 3)
        cfull = np.concatenate([np.repeat(col[:1], P, 0), col, np.repeat(col[-1:], P, 0)])
        pap = cfull[None] * np.ones((H, 1, 1), np.float32) + rng.normal(0, 1.4, (H, W, 1))
        inside = np.clip(Y - (b0 + bs * X) + 4, 0, 1)  # everything below the sheet's bottom edge, the whole width
        page = out * (1 - inside[..., None]) + pap * inside[..., None]
        variants[name + '-page'] = page
    for n, v in variants.items():
        v = np.clip(v * (1 - f) + ALMOND * f, 0, 255).astype(np.uint8)
        cv2.imwrite(f'{OUT}/{n}.webp', v, [cv2.IMWRITE_WEBP_QUALITY, 86])
    return dict(w=W, h=H, frameX=P, frameW=fw, frameH=fh)


D = cv2.imread(f'{SRC}/hero-last.png'); M = cv2.imread(f'{SRC}/mob-last-full.png')
meta = {
    # desktop: the sheet's right edge leaves the frame at x 1213 and runs down-left (-.316 px per row)
    'desktop': build('into-page-2', D, P=200, E=700, wood_px=D[680:715, 1240:1278].reshape(-1, 3).astype(np.float32),
                     fade=(110, 600), sheet=(1213, 715, -.316)),
    # phones: the sheet ends inside the frame (bottom edge y = 1673 + .2025 x, right edge x = 1066 - .18 (y - 1500)); the
    # -page still carries it on below, the whole width
    'mobile': build('into-page-mobile', M, P=120, E=3000, wood_px=M[1890:1918].reshape(-1, 3).astype(np.float32),
                    fade=(300, 1900), fill=(1673, .2025, 1066, 1500, -.18)),
}
print(json.dumps(meta))
