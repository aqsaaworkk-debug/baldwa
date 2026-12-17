"""Tracks the hard hat in the phone hero film's clean master (see ../hero-nishit/helmet.py); writes track.json.
Run from this folder: python track.py
Frames 24-166: the template tracker (the hat rises into view from the bottom at 23-28, jumping ~200 px a frame: found again
by the wide search). From 160 the hat is under ~20 px and the fit drifts: there the white hat's box is measured instead
(centre, top and width), kept as `blob` poses (scale from the width, no turn)."""
import sys, json, cv2, numpy as np
sys.path.insert(0, '../hero-nishit')
from helmet import track, save_track

MASTER = 'C:/Users/USER/Downloads/Drone_shot_of_hotel_construction_c60e3202_1080p.mp4'
REF, BOX = 100, (480, 930, 640, 1060)
SHELL_W = 86.0          # the shell's width at the reference frame (512-597)

def load(p):
    c = cv2.VideoCapture(p); F = []
    while True:
        ok, f = c.read()
        if not ok: break
        F.append(f)
    return F

def blob(f, cx, cy, r=40):
    """the white hat nearest (cx, cy) (only its lit part while it is large; the whole hat once under ~20 px):
    its box's centre x, top row, width, and its centroid"""
    x0, y0 = int(cx - r), int(cy - r); c = f[y0:y0 + 2 * r, x0:x0 + 2 * r]
    hsv = cv2.cvtColor(c, cv2.COLOR_BGR2HSV).astype(int)
    m = ((hsv[..., 1] < 40) & (hsv[..., 2] > 205)).astype(np.uint8)
    n, lab, st, cen = cv2.connectedComponentsWithStats(m)
    best = None
    for k in range(1, n):
        if st[k, 4] < 8: continue
        d = np.hypot(cen[k][0] - r, cen[k][1] - r); sc = st[k, 4] / (1 + d / 8)
        if best is None or sc > best[0]: best = (sc, k)
    if best is None: return None
    k = best[1]; bx, by, bw, bh, _ = st[k]
    return x0 + bx + (bw - 1) / 2, y0 + by, float(bw), (x0 + cen[k][0], y0 + cen[k][1])

if __name__ == '__main__':
    F = load(MASTER)
    info, P = track(F, REF, BOX, range(REF, 167), range(REF, 21, -1))
    # 150-181: the white blob, followed from the tracked hat; from 160 (the whole hat, under ~20 px) its box gives the
    # pose: width over the shell's 86 px, its centre and top on the shell's (554.5, 958) at the reference frame
    h, w = info['shape']; (s, th, tx, ty), _ = P[150]
    c = (tx + w * s / 2, ty + h * s / 2 - 10 * s); B = {}
    for i in range(150, len(F)):
        q = blob(F[i], *c)
        if q is None: break
        bcx, btop, bw, c = q
        if i >= 160:
            s2 = bw / SHELL_W
            B[i] = ((s2, 0.0, bcx - s2 * (554.5 - info['X0']), btop - s2 * (958 - info['Y0'])), 1.0)
            print(i, 'blob', round(bcx, 1), btop, 'w', bw, 'scale', round(s2, 3))
    save_track('track.json', {'M': (info, P), 'blob': (info, B)})
