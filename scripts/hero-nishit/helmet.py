"""NISHIT on the back of the hard hat in the hero films (client, 2026-12-17: lower on the shell, just above the brim, printed
on it rather than floating, and on screen in every frame the back of the hat is). Shared by desktop.py (public/videos/hero-2.mp4)
and ../hero-mobile-nishit/render.py (the phone film).

Tracking: each frame is aligned to a masked template of the hat in a reference frame by a similarity (scale, turn, shift):
a scale search with rigid ECC at each scale (a full affine shears: the shell has too little texture). When the fit is weak
(the hat jumps or a cut), a masked template search over a wide window finds it again.

Lettering: the hat is an ellipsoid seen by an orthographic camera a little above it (fitted per shot from the hat's outline
in the reference frame). The name is laid out on its surface (arc lengths round and up the shell) along a latitude just
above the brim, so it curves with the shell, narrows towards the sides and leans with it; each output pixel is cast onto
the shell through the frame's pose, so it is exact at any size. Shaded by the shell's own light, motion-blurred with the hat.
"""
import cv2, numpy as np, json
from PIL import Image, ImageDraw, ImageFont

# ---------------------------------------------------------------- tracking
def helmet_mask(f, box, pad=4):
    x0, y0, x1, y1 = box
    hsv = cv2.cvtColor(f[y0:y1, x0:x1], cv2.COLOR_BGR2HSV)
    m = ((hsv[..., 1] < 60) & (hsv[..., 2] > 140)).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    m = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
    cnt, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    m = np.zeros_like(m); cv2.drawContours(m, [cv2.convexHull(max(cnt, key=cv2.contourArea))], -1, 1, -1)
    return cv2.dilate(m, np.ones((2 * pad + 1, 2 * pad + 1), np.uint8))

class Tracker:
    """pose (s, th, tx, ty): template point p -> s*R(th)*p + (tx, ty); the template's origin is (X0, Y0) in the ref frame"""
    def __init__(self, ref, box, margin=0.35):
        x0, y0 = box[:2]
        m = helmet_mask(ref, box); ys, xs = np.nonzero(m)
        self.w = int(xs.max() - xs.min()); pad = int(margin * self.w)
        self.X0 = int(x0 + xs.min() - pad); self.Y0 = int(y0 + ys.min() - pad)
        X1 = int(x0 + xs.max() + pad); Y1 = int(y0 + ys.max() + pad)
        self.T = cv2.cvtColor(ref, cv2.COLOR_BGR2GRAY).astype(np.float32)[self.Y0:Y1, self.X0:X1].copy()
        self.M = np.zeros(self.T.shape, np.uint8); self.M[ys + y0 - self.Y0, xs + x0 - self.X0] = 255

    def _scaled(self, s):
        Ts = cv2.resize(self.T, None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_LINEAR)
        Ms = (cv2.resize(self.M, (Ts.shape[1], Ts.shape[0]), interpolation=cv2.INTER_NEAREST) > 0).astype(np.uint8) * 255
        return Ts, Ms

    def align(self, frame, pose, blur=5, span=0.06, n=7):
        g = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY).astype(np.float32)
        s0, th0, tx0, ty0 = pose; h, w = self.T.shape
        pad = int(0.7 * max(w, h) * s0) + 10
        bx0 = int(max(0, tx0 - pad)); by0 = int(max(0, ty0 - pad))
        bx1 = int(min(g.shape[1], tx0 + w * s0 + pad)); by1 = int(min(g.shape[0], ty0 + h * s0 + pad))
        win = g[by0:by1, bx0:bx1]
        def at(s):
            Ts, Ms = self._scaled(s)
            c, sn = np.cos(th0), np.sin(th0)
            W0 = np.array([[c, -sn, tx0 - bx0], [sn, c, ty0 - by0]], np.float32)
            try:
                cc, W = cv2.findTransformECCWithMask(Ts, win, Ms, np.full(win.shape, 255, np.uint8), W0, cv2.MOTION_EUCLIDEAN,
                                                     (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 150, 1e-6), blur)
                return float(cc), W
            except cv2.error:
                return -1.0, W0
        ss = s0 * np.linspace(1 - span, 1 + span, n)
        res = [at(s) for s in ss]; ccs = np.array([r[0] for r in res]); k = int(np.argmax(ccs)); sb = ss[k]
        if 0 < k < n - 1 and ccs[k - 1] > -1 and ccs[k + 1] > -1:
            a, b, c_ = ccs[k - 1], ccs[k], ccs[k + 1]; den = a - 2 * b + c_
            if den < 0: sb = ss[k] + 0.5 * (a - c_) / den * (ss[1] - ss[0])
        cc, W = at(sb)
        if cc < ccs[k]: cc, W, sb = ccs[k], res[k][1], ss[k]
        return (float(sb), float(np.arctan2(W[1, 0], W[0, 0])), float(W[0, 2] + bx0), float(W[1, 2] + by0)), cc

    def search(self, frame, pose, radius, scales):
        g = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY).astype(np.float32)
        s0, _, tx0, ty0 = pose; h, w = self.T.shape; best = (-2, None)
        cx, cy = tx0 + w * s0 / 2, ty0 + h * s0 / 2
        for s in scales:
            Ts, Ms = self._scaled(s)
            bx0 = int(max(0, cx - radius - Ts.shape[1] / 2)); by0 = int(max(0, cy - radius - Ts.shape[0] / 2))
            bx1 = int(min(g.shape[1], cx + radius + Ts.shape[1] / 2)); by1 = int(min(g.shape[0], cy + radius + Ts.shape[0] / 2))
            win = g[by0:by1, bx0:bx1]
            if win.shape[0] <= Ts.shape[0] or win.shape[1] <= Ts.shape[1]: continue
            r = np.nan_to_num(cv2.matchTemplate(win, Ts, cv2.TM_CCOEFF_NORMED, mask=(Ms > 0).astype(np.uint8)), nan=-1, posinf=-1, neginf=-1)
            _, mv, _, ml = cv2.minMaxLoc(r)
            if mv > best[0]: best = (mv, (s, 0.0, float(bx0 + ml[0]), float(by0 + ml[1])))
        return best

def track(frames, ref, box, fwd, bwd, thr=0.9, radius=320, log=print, refind=None):
    """frames[i] -> BGR frame. returns the tracker's template info and {frame: (pose, score)}"""
    tr = Tracker(frames[ref], box)
    p0 = (1.0, 0.0, float(tr.X0), float(tr.Y0)); out = {ref: (p0, 1.0)}
    for rng in (fwd, bwd):
        p, prev = p0, None
        for i in rng:
            if i == ref: continue
            pp = p if prev is None else tuple(np.array(p) + 0.5 * (np.array(p) - np.array(prev)))
            pn, cc = tr.align(frames[i], pp)
            if cc < thr and (refind is None or i in refind):
                # the hat jumped too far for the prediction: search a wide window, at most -15% / +20% in size
                mv, ps = tr.search(frames[i], p, radius, p[0] * np.linspace(0.85, 1.2, 8))
                if ps is not None:
                    pn2, cc2 = tr.align(frames[i], ps)
                    if cc2 > cc + 0.03 and 0.85 < pn2[0] / p[0] < 1.2:
                        pn, cc = pn2, cc2; log(f'  {i}: re-found ({cc:.2f})')
            out[i] = (pn, cc); prev, p = p, pn
    return dict(X0=tr.X0, Y0=tr.Y0, shape=list(tr.T.shape)), out

def save_track(path, shots):
    json.dump({k: dict(info, P={str(i): [list(p), c] for i, (p, c) in P.items()}) for k, (info, P) in shots.items()}, open(path, 'w'))

def load_track(path):
    J = json.load(open(path))
    return {k: (dict(X0=v['X0'], Y0=v['Y0'], shape=v['shape']), {int(i): (tuple(p), c) for i, (p, c) in v['P'].items()}) for k, v in J.items()}

# ---------------------------------------------------------------- smoothing: a pose as a function of (fractional) frame time
def _sg(y, win, order=2):
    h = win // 2; out = y.copy()
    for i in range(len(y)):
        a, b = max(0, i - h), min(len(y), i + h + 1); xs = np.arange(a, b) - i
        out[i] = np.polyval(np.polyfit(xs, y[a:b], min(order, b - a - 1)), 0)
    return out

class Path:
    """smoothed hat pose over time. keys: the frames whose track is trusted; outside them the motion is carried on
    (a line fitted to the nearest `fit` trusted frames), e.g. through a cross-fade where the hat is a ghost.
    The hat's centre, log scale and turn are smoothed separately (turn the most: its jitter reads as wobble)."""
    def __init__(self, info, P, keys, win=(5, 9, 13), fit=8, span=None, override=None):
        h, w = info['shape']; self.info = info
        P = dict(P)
        if override: P.update(override)
        ks = np.array(sorted(keys))
        S = np.array([P[k][0] for k in ks])
        c, sn = np.cos(S[:, 1]) * S[:, 0], np.sin(S[:, 1]) * S[:, 0]
        cx = c * w / 2 - sn * h / 2 + S[:, 2]; cy = sn * w / 2 + c * h / 2 + S[:, 3]
        ls, th = np.log(S[:, 0]), np.unwrap(S[:, 1])
        cx, cy, ls, th = _sg(cx, win[0]), _sg(cy, win[0]), _sg(ls, win[1]), _sg(th, win[2])
        lo, hi = span if span else (ks[0], ks[-1])
        ext = lambda arr, side, t: np.polyval(np.polyfit(ks[:fit] if side < 0 else ks[-fit:], arr[:fit] if side < 0 else arr[-fit:], 1), t)
        pre = np.arange(lo, ks[0]); post = np.arange(ks[-1] + 1, hi + 1)
        self.t = np.concatenate([pre, ks, post]).astype(float)
        self.v = [np.concatenate([ext(a, -1, pre), a, ext(a, 1, post)]) for a in (cx, cy, ls, th)]
        self.h, self.w = h, w
    def W(self, t):
        """2x3: reference-frame point -> frame point at time t"""
        cx, cy, ls, th = (np.interp(t, self.t, a) for a in self.v)
        s = np.exp(ls); c, sn = np.cos(th) * s, np.sin(th) * s
        # template centre (w/2, h/2) lands on (cx, cy); reference point q -> template q - (X0, Y0)
        qx, qy = self.info['X0'] + self.w / 2, self.info['Y0'] + self.h / 2
        return np.array([[c, -sn, cx - c * qx + sn * qy], [sn, c, cy - sn * qx - c * qy]], np.float64)
    def scale(self, t): return float(np.exp(np.interp(t, self.t, self.v[2])))

# ---------------------------------------------------------------- lettering
class Lettering:
    def __init__(self, text='NISHIT', font='C:/Windows/Fonts/arialbd.ttf', track_em=0.14, size=320):
        f = ImageFont.truetype(font, size)
        asc = f.getbbox('H')[1]; cap = f.getbbox('H')[3] - asc
        ws = [f.getlength(ch) for ch in text]; trk = track_em * size
        tw = int(sum(ws) + trk * (len(ws) - 1)) + 40
        img = Image.new('L', (tw, int(cap * 2)), 0); dr = ImageDraw.Draw(img); x = 20
        for ch, w in zip(text, ws):
            dr.text((x, int(cap * 0.5) - asc), ch, fill=255, font=f); x += w + trk
        T = np.array(img, np.float32) / 255
        cols = np.nonzero(T.max(0) > 0.5)[0]; rows = np.nonzero(T.max(1) > 0.5)[0]
        self.T = T; self.cx = (cols.min() + cols.max() + 1) / 2; self.cy = (rows.min() + rows.max() + 1) / 2
        self.tw = cols.max() + 1 - cols.min(); self.th = rows.max() + 1 - rows.min()
        self._mips = {}
    def mip(self, k):
        """the texture shrunk by k (<= 1), for sampling without aliasing"""
        k = min(1.0, 2 ** np.ceil(np.log2(max(k, 1 / 64))))
        if k not in self._mips:
            T = self.T if k == 1 else cv2.resize(self.T, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
            self._mips[k] = (T, k)
        return self._mips[k]

class Shell:
    """the hat's shell in a reference frame (pixels): centre x, the row of its widest point (the equator's sides), half
    width, the top of its outline; `sag` = how far the back of the equator sits below its sides, over the half width
    (the camera's height); depth = front-to-back over side-to-side half axis. The name: its centre's row at the back,
    its width round the shell and its cap height (surface pixels at the reference frame)."""
    def __init__(self, cx, y_eq, a, top, text_y, width, cap, sag=0.25, depth=1.2):
        self.cx, self.y_eq, self.a = cx, y_eq, a
        self.b = depth * a
        self.e = np.arcsin(min(0.95, sag * a / self.b))
        se, ce = np.sin(self.e), np.cos(self.e)
        self.c = np.sqrt(max(1.0, ((y_eq - top) ** 2 - (self.b * se) ** 2)) / ce ** 2)
        P, Q = self.b * se, self.c * ce
        self.lam0 = np.arccos(np.clip((text_y - y_eq) / np.hypot(P, Q), -1, 1)) - np.arctan2(Q, P)
        self.text_y, self.width, self.cap = text_y, width, cap
        # arc lengths: round the latitude (per unit cos(lat)) and up the back meridian
        ph = np.linspace(-np.pi / 2, np.pi / 2, 2001)
        dl = np.sqrt((self.a * np.cos(ph)) ** 2 + (self.b * np.sin(ph)) ** 2)
        U = np.concatenate([[0], np.cumsum((dl[1:] + dl[:-1]) / 2 * np.diff(ph))]); U -= np.interp(0, ph, U)
        self._ph, self._U = ph, U
        la = np.linspace(-np.pi / 2, np.pi / 2, 2001)
        dm = np.sqrt((self.b * np.sin(la)) ** 2 + (self.c * np.cos(la)) ** 2)
        V = np.concatenate([[0], np.cumsum((dm[1:] + dm[:-1]) / 2 * np.diff(la))]); V -= np.interp(self.lam0, la, V)
        self._la, self._V = la, V
    def surface(self, x, y):
        """reference-frame points -> (u, v) on the shell round / up from the name's centre, and a visibility mask"""
        X = x - self.cx; yy = y - self.y_eq; se, ce = np.sin(self.e), np.cos(self.e)
        A = (se / self.c) ** 2 + (ce / self.b) ** 2
        B = 2 * yy * se * ce * (1 / self.b ** 2 - 1 / self.c ** 2)
        C = (X / self.a) ** 2 + (yy * ce / self.c) ** 2 + (yy * se / self.b) ** 2 - 1
        D = B * B - 4 * A * C; ok = D > 0
        t = (-B + np.sqrt(np.maximum(D, 0))) / (2 * A)
        Y = -yy * ce + t * se; Z = yy * se + t * ce
        lam = np.arcsin(np.clip(Y / self.c, -1, 1)); cl = np.cos(lam)
        phi = np.arctan2(X / self.a, Z / self.b)
        u = np.interp(phi, self._ph, self._U) * cl
        v = np.interp(lam, self._la, self._V)
        return u, v, ok & (np.abs(phi) < np.pi / 2 - 0.05)
    def box(self):
        """the name's region in the reference frame, with a margin"""
        w, c = self.width * 0.62, self.cap * 1.6
        return self.cx - w, self.text_y - c - self.b * np.sin(self.e) * 0.3, self.cx + w, self.text_y + c

def stamp(shell, L, W, up=3, frame_shape=None):
    """alpha of the name in a frame whose pose is W (2x3, reference -> frame). returns (X0, Y0, alpha) at frame pixels"""
    bx0, by0, bx1, by1 = shell.box()
    cor = np.array([[bx0, by0, 1], [bx1, by0, 1], [bx0, by1, 1], [bx1, by1, 1]]) @ W.T
    X0, Y0 = int(np.floor(cor[:, 0].min())) - 2, int(np.floor(cor[:, 1].min())) - 2
    X1, Y1 = int(np.ceil(cor[:, 0].max())) + 2, int(np.ceil(cor[:, 1].max())) + 2
    if frame_shape is not None:
        H, Wd = frame_shape[:2]
        if X1 <= 0 or Y1 <= 0 or X0 >= Wd or Y0 >= H: return X0, Y0, None
    xs = X0 + (np.arange((X1 - X0) * up) + 0.5) / up; ys = Y0 + (np.arange((Y1 - Y0) * up) + 0.5) / up
    gx, gy = np.meshgrid(xs, ys)
    Wi = cv2.invertAffineTransform(W.astype(np.float64))
    rx = Wi[0, 0] * gx + Wi[0, 1] * gy + Wi[0, 2]; ry = Wi[1, 0] * gx + Wi[1, 1] * gy + Wi[1, 2]
    u, v, ok = shell.surface(rx, ry)
    s = np.sqrt(abs(np.linalg.det(W[:, :2])))
    T, k = L.mip(2.0 * shell.width * s * up / L.tw)
    mx = ((L.cx + u / shell.width * L.tw) * k).astype(np.float32)
    my = ((L.cy - v / shell.cap * L.th) * k).astype(np.float32)
    a = cv2.remap(T, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0) * ok
    return X0, Y0, cv2.resize(a, (X1 - X0, Y1 - Y0), interpolation=cv2.INTER_AREA)

def name_alpha(shell, L, path, t, frame_shape, shutter=0.5, blur=0.6, up=3):
    """the name's alpha over the frame at time t, motion-blurred over `shutter` frames: (X0, Y0, alpha) or None"""
    W0, W1 = path.W(t - shutter / 2), path.W(t + shutter / 2)
    bx0, by0, bx1, by1 = shell.box(); pts = np.array([[bx0, by0, 1], [bx1, by1, 1], [bx0, by1, 1], [bx1, by0, 1]])
    move = np.abs(pts @ W1.T - pts @ W0.T).max()
    n = int(np.clip(np.ceil(move / 0.35), 1, 15))
    st = []
    for j in range(n):
        tj = t + ((j + 0.5) / n - 0.5) * shutter if n > 1 else t
        X0, Y0, a = stamp(shell, L, path.W(tj), up, frame_shape)
        if a is not None: st.append((X0, Y0, a))
    if not st: return None
    BX = min(s[0] for s in st) - 3; BY = min(s[1] for s in st) - 3
    acc = np.zeros((max(s[1] + s[2].shape[0] for s in st) - BY + 3, max(s[0] + s[2].shape[1] for s in st) - BX + 3), np.float32)
    for X0, Y0, a in st: acc[Y0 - BY:Y0 - BY + a.shape[0], X0 - BX:X0 - BX + a.shape[1]] += a / len(st)
    if blur > 0: acc = cv2.GaussianBlur(acc, (0, 0), blur)
    H, Wd = frame_shape[:2]
    x0, y0, x1, y1 = max(0, BX), max(0, BY), min(Wd, BX + acc.shape[1]), min(H, BY + acc.shape[0])
    if x1 <= x0 or y1 <= y0: return None
    return x0, y0, acc[y0 - BY:y1 - BY, x0 - BX:x1 - BX]

def ink_over(region, a, ink, alpha, white=232.0):
    """the printed name over a frame region (BGR float): the ink shaded by the shell's own light. returns (colour, alpha)"""
    Lm = cv2.cvtColor(np.clip(region, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)
    Lm = cv2.GaussianBlur(Lm, (0, 0), 1.5)
    shade = np.clip(Lm / white, 0.35, 1.08)[..., None]
    return np.array(ink, np.float32) * shade, (a * alpha)[..., None]

class Handover:
    """one name carried from one shot's hat to the next through a cross-fade (where the two hats overlap, two names
    read as doubled text): shell2's reference coordinates, the pose sliding from shot 1's hat (t0) to shot 2's (t1)"""
    def __init__(self, path1, shell1, path2, shell2, t0, t1):
        self.p1, self.p2, self.t0, self.t1 = path1, path2, t0, t1
        k = shell1.a / shell2.a   # shell2 reference -> shell1 reference: the name's centre onto the name's centre
        self.S = np.array([[k, 0, shell1.cx - k * shell2.cx], [0, k, shell1.text_y - k * shell2.text_y], [0, 0, 1]])
        self.anchor = np.array([shell2.cx, shell2.text_y, 1.0])
        self.t = np.array([min(path1.t[0], path2.t[0]), max(path1.t[-1], path2.t[-1])])
    def W(self, t):
        u = float(np.clip((t - self.t0) / (self.t1 - self.t0), 0, 1)); u = u * u * (3 - 2 * u)
        Wa = self.p1.W(t) @ self.S; Wb = self.p2.W(t)
        if u <= 0: return Wa
        if u >= 1: return Wb
        def parts(W): return W @ self.anchor, np.log(np.sqrt(abs(np.linalg.det(W[:, :2])))), np.arctan2(W[1, 0], W[0, 0])
        (ca, la, ta), (cb, lb, tb) = parts(Wa), parts(Wb)
        c = ca + u * (cb - ca); s = np.exp(la + u * (lb - la)); th = ta + u * (tb - ta)
        R = np.array([[np.cos(th), -np.sin(th)], [np.sin(th), np.cos(th)]]) * s
        return np.c_[R, c - R @ self.anchor[:2]]
    def scale(self, t): return float(np.sqrt(abs(np.linalg.det(self.W(t)[:, :2]))))
