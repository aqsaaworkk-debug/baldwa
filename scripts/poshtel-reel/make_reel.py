"""Thailand Poshtel card film (homepage Featured projects, card 5; client, 2026-12-08).

Staged after the client's reference "Screen Recording 2026-12-08 173259 - Trim.mp4" (a plan-to-3D reel): the floor seen
straight down as an architectural plan filling the frame; the camera turns and tilts down into a 3D view while warm white
walls (and the glass walls, with their mullions) rise out of the plan in sunlight, their shadows growing with them; the
camera ends close in; the furniture and materials come in room by room over the white walls with a slow push. Then (from
the first brief) a quick zoom out and the finished building, and a fade back to the plan so the loop is seamless.
16:9 1280 x 720, no audio (the cards play muted). All made from the client's two renders: no generated video.

The tilt is a real orthographic camera, not a 2D warp: floor.png is an axonometric render, and the plan's two axes in it
(at `axes` degrees) give its camera (elevation 26.4 deg, turn -36.8 deg). Flattening the render with that camera gives a
true plan. In it:
- opaque walls: the dark wall tops (`walls_keep`: the components that are real walls, picked by hand, plus `walls_add`),
  moved down to the floor by the wall height (`wall_h`, 99 px in the render);
- glass walls: the render's thin vertical mullions, found by shape; their feet are floor points, and three or more in a
  line along a plan axis make one glass wall;
- the plan's drawing: the render's edges, away from the walls' faces (vertical edges dropped: they are things standing
  up, and flattened they would cross the plan as slanted strokes).
Everything is extruded every frame at the camera's current angle, so at the end of the tilt the walls stand exactly on the
render's walls and the render can come in over them. The render's blue-grey ground is recoloured warm (`ground`).

Inputs (_src/): floor.png (the furnished isometric floor), building.png (the street render).
Outputs: output/reel.mp4, output/contact_sheet.png (one frame every 0.5 s), plus the web copies
public/videos/projects/thailand-poshtel.mp4 and public/images/projects/thailand-poshtel-film.webp (its first frame).

Run: python scripts/poshtel-reel/make_reel.py   (needs numpy, opencv-python; encodes with CapCut's ffmpeg, h264_nvenc;
about 3 minutes)
"""
import os
import subprocess
import sys

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))

CONFIG = {
    'W': 1280, 'H': 720, 'fps': 30,
    'ffmpeg': 'C:/Users/USER/AppData/Local/CapCut/Apps/9.1.0.3879/ffmpeg.exe',
    # encoder: CapCut's ffmpeg has no libx264, so NVENC (cq ~ CRF); kept modest so the card streams on slow connections
    'enc': ['-c:v', 'h264_nvenc', '-preset', 'p7', '-tune', 'hq', '-multipass', '2', '-spatial-aq', '1', '-rc', 'vbr',
            '-cq', '21', '-b:v', '3.5M', '-maxrate', '5M', '-bufsize', '10M', '-g', '60', '-bf', '2', '-pix_fmt', 'yuv420p',
            '-movflags', '+faststart'],
    # colours (RGB)
    'paper': (244, 240, 234),          # the plan's paper
    'ground': (236, 230, 222),         # the ground once in 3D (the render's blue-grey ground is recoloured to this)
    'floor_fill': (240, 236, 230),     # the building's floor on the plan
    'floor_model': (240, 236, 230),    # its floor in the white model
    'ink': (66, 64, 62),               # plan walls = the wall tops (the render's tops are dark too)
    'line': (122, 117, 110), 'line_alpha': 0.85, 'line_start': 0.2, 'line_keep': 0.25,  # plan lines; the share left once the walls stand
    'face_lit': (250, 247, 242), 'face_dim': (212, 205, 196), 'ao': 0.22,
    'glass': (214, 226, 230), 'glass_alpha': 0.30, 'mullion': (58, 58, 60),
    'shadow': (0.74, 0.75, 0.80),      # multiply in cast shadows (RGB, slightly cool)
    'shadow_dir': (1.0, -0.55),        # screen direction the shadows fall in the render (to the upper right)
    'shadow_len': 0.95,                # shadow length / wall height
    # plan lines from the render
    'canny': (40, 120), 'line_px': 2, 'line_min': 30, 'vert_tol': 14,
    'hough': (28, 36, 6), 'snap': 5, 'plan_px': 3,   # straight segments (votes, min length, gap), snapped within 5 deg
    # the render's camera and walls (see the docstring)
    'axes': (-18.39, 30.71), 'wall_h': 99,
    'cap_dark': 55, 'cap_len': 34, 'cap_blob': 19,
    'walls_keep': [1, 2, 3, 4, 5, 33, 34, 35, 38, 47, 56, 69, 71, 78, 81, 102, 137, 138, 139, 140, 152, 216, 218, 220],
    'cap_dark2': 62, 'cap_len2': 26, 'walls_more': [1, 243],   # the stair and corridor walls, a bathroom wall
    'walls_add': [(762, 1869, 825, 1896)],   # the freestanding pillar (plan px)
    # glass walls from the mullions
    'mull_dark': 110, 'mull_contrast': 18, 'mull_len': 60,
    'glass_tol': 12, 'glass_gap': 240, 'glass_min': 3, 'glass_ext': 45, 'glass_px': 4, 'mull_px': 6,
    # camera
    'fit': 0.92,                       # the render fitted to this share of the frame width (zoom 1)
    'top_fit': 0.86, 'k_curve': 3.0,   # the plan from above fills this share of the frame; how late it grows into 3D
    'tilt_from': 0.72,                 # share of the tilt already done at the first frame (no flat plan; client, 2026-12-08)
    'rise_from': 0.35,                 # the walls are this far up at the first frame
    'speed': 1.35,                     # the film plays this much faster than the timeline below (client, 2026-12-08)
    'push': [(0.0, 1.22), (2.2, 1.22), (7.4, 1.52)],   # zoom about the building centre
    # timeline (s)
    'tilt1': 2.2, 'rooms0': 2.6, 'rooms_end': 6.2, 'hold_end': 7.4, 'zoom_end': 8.3,
    'bld_in': 8.0, 'bld_settle': 8.8, 'bld_hold': 11.0, 'end': 11.4, 'loop_fade': 0.5,
    'rooms': 8, 'room_seed': 7, 'room_fade': 0.9, 'room_feather': 30,
    'glow_at': 5.7, 'glow_peak': 5.9, 'glow_exposure': 0.03,
    'zoom_to': 0.18, 'zoom_fade': 0.2,
    'bld_from': 2.2, 'bld_anchor': (0.53, 0.55),  # facade centre in building.png (fractions)
    'flash_frames': 2,
    'bld_push': 1.05, 'warm': 0.035,
    'blur_sub': 6,
    'gradient': 0.04,                  # subtle vertical gradient over the floor stages (+-4%)
    'edge_feather': 40,
}
C = CONFIG
W, H, FPS = C['W'], C['H'], C['fps']


def ease(x):
    x = min(max(x, 0.0), 1.0)
    return 4 * x ** 3 if x < .5 else 1 - (-2 * x + 2) ** 3 / 2


def ease_in(x):
    x = min(max(x, 0.0), 1.0)
    return x ** 3


def ease_out(x):
    x = min(max(x, 0.0), 1.0)
    return 1 - (1 - x) ** 3


def seg(t, a, b):
    return min(max((t - a) / (b - a), 0.0), 1.0)


def rgb(c):  # config RGB -> BGR float
    return np.array(c[::-1], np.float32)


def lerp(a, b, w):
    return a * (1 - w) + b * w


# ---------- the render ----------
src = lambda n: os.path.join(HERE, '_src', n)
floor = cv2.imread(src('floor.png')).astype(np.float32)
building = cv2.imread(src('building.png')).astype(np.float32)
LH, LW = floor.shape[:2]
G8 = cv2.cvtColor(floor.astype(np.uint8), cv2.COLOR_BGR2GRAY)

# its background (blue-grey, with the cast shadows): same hue, any lightness
hsv = cv2.cvtColor(floor.astype(np.uint8), cv2.COLOR_BGR2HSV)
bg_h = int(np.median(hsv[:20, :20, 0]))
bgmask = ((np.abs(hsv[..., 0].astype(int) - bg_h) <= 8) & (hsv[..., 1] >= 18)).astype(np.uint8)
bgmask = cv2.morphologyEx(bgmask, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
n_, lab_, st_, _ = cv2.connectedComponentsWithStats(1 - bgmask, 8)
keep = np.zeros_like(bgmask)
for i in range(1, n_):
    if st_[i, cv2.CC_STAT_AREA] > 1500:
        keep[lab_ == i] = 1
B = cv2.GaussianBlur(cv2.dilate(keep, np.ones((9, 9), np.uint8)).astype(np.float32), (0, 0), 6)  # the building (soft)

# the ground recoloured warm, keeping its lightness (so the render's own shadows stay); only the big ground regions
# (outside, and seen through the glass), not small blue things in the rooms
n_, lab_, st_, _ = cv2.connectedComponentsWithStats(bgmask, 8)
ground_m = np.isin(lab_, [i for i in range(1, n_) if st_[i, cv2.CC_STAT_AREA] > 20000]).astype(np.float32)
ground_m = cv2.GaussianBlur(ground_m, (0, 0), 1.5)[..., None]
lab = cv2.cvtColor(floor / 255, cv2.COLOR_BGR2Lab)
Lm = float(np.median(lab[..., 0][ground_m[..., 0] > .9]))
tl = cv2.cvtColor((rgb(C['ground']) / 255)[None, None], cv2.COLOR_BGR2Lab)[0, 0]
rel = lab[..., 0] / Lm
warm = np.stack([np.clip(tl[0] * rel, 0, 100), tl[1] * np.clip(rel, .5, 1),
                 tl[2] * np.clip(rel, .4, 1) - 3 * (1 - np.clip(rel, 0, 1))], -1)
FLOOR = lerp(floor, cv2.cvtColor(warm.astype(np.float32), cv2.COLOR_Lab2BGR) * 255, ground_m)


def bg_plate(img):
    """the render's own background with the building painted out and blurred: carried out to the frame edges
    (replicate), it hides the layer's rectangle"""
    q = 4
    small = cv2.resize(np.clip(img, 0, 255).astype(np.uint8), (LW // q, LH // q), interpolation=cv2.INTER_AREA)
    m = cv2.resize(cv2.dilate((B > .05).astype(np.uint8), np.ones((25, 25), np.uint8)) * 255, (LW // q, LH // q),
                   interpolation=cv2.INTER_NEAREST)
    small = cv2.inpaint(small, m, 12, cv2.INPAINT_TELEA)
    small = cv2.GaussianBlur(small.astype(np.float32), (0, 0), 10)
    return cv2.resize(small, (LW, LH), interpolation=cv2.INTER_LINEAR)


PLATE = bg_plate(FLOOR)

# soft edge of the layer rectangle
f_ = C['edge_feather']
yy, xx = np.mgrid[0:LH, 0:LW].astype(np.float32)
edge = np.clip(np.minimum.reduce([xx, LW - 1 - xx, yy, LH - 1 - yy]) / f_, 0, 1)
edge = edge * edge * (3 - 2 * edge)

# plan lines: edges of the render; no shadow outlines on the ground; no vertical edges (things standing up: flattened
# they become slanted strokes; the floor's own lines run along the plan axes, never vertical); no short scribbles
g = cv2.bilateralFilter(G8, 7, 40, 7)
e = cv2.Canny(g, *C['canny'])
e[cv2.erode(bgmask, np.ones((7, 7), np.uint8)) > 0] = 0
gf = g.astype(np.float32)
gxe = cv2.GaussianBlur(cv2.Sobel(gf, cv2.CV_32F, 1, 0, ksize=3), (0, 0), 1.5)
gye = cv2.GaussianBlur(cv2.Sobel(gf, cv2.CV_32F, 0, 1, ksize=3), (0, 0), 1.5)
e[np.abs(gye) < np.tan(np.radians(C['vert_tol'])) * np.abs(gxe)] = 0
n_, lab_, st_, _ = cv2.connectedComponentsWithStats(e, 8)
big = np.zeros(n_, bool)
big[1:] = np.maximum(st_[1:, cv2.CC_STAT_WIDTH], st_[1:, cv2.CC_STAT_HEIGHT]) >= C['line_min']
e = (big[lab_] * 255).astype(np.uint8)
e = cv2.dilate(e, np.ones((C['line_px'], C['line_px']), np.uint8))
line_a = cv2.GaussianBlur(e.astype(np.float32) / 255, (0, 0), .6)


# ---------- the render's camera; the plan ----------
def axes(th, ph):
    """orthographic camera turned th and tilted ph above the ground: columns are the screen directions of the plan's
    u and v axes (screen y down; ph = 90 deg looks straight down)"""
    sp = np.sin(ph)
    return np.array([[np.cos(th), -np.sin(th)], [np.sin(th) * sp, np.cos(th) * sp]], np.float64)


_au, _av = np.radians(C['axes'][0]), np.radians(C['axes'][1])
PH1 = np.arcsin(np.sqrt(-np.tan(_au) * np.tan(_av)))   # the render's elevation (26.4 deg)
TH1 = np.arctan(np.tan(_au) / np.sin(PH1))             # and turn (-36.8 deg)
A1 = axes(TH1, PH1)
A1i = np.linalg.inv(A1)
_uv = (A1i @ np.array([[0, 0], [LW, 0], [0, LH], [LW, LH]], float).T).T
MN = _uv.min(0)
WP, HP = (_uv.max(0) - MN).astype(int) + 1
TOIMG = np.hstack([A1, (A1 @ MN)[:, None]]).astype(np.float32)  # plan raster -> floor.png
HW = C['wall_h'] / np.cos(PH1)                                   # wall height in plan px


def flatten(img, nearest=False):
    return cv2.warpAffine(img, TOIMG, (int(WP), int(HP)),
                          flags=cv2.WARP_INVERSE_MAP | (cv2.INTER_NEAREST if nearest else cv2.INTER_LINEAR))


def to_plan(p):  # floor.png px on the ground -> plan raster px
    return (np.asarray(p, float) - A1 @ MN) @ A1i.T


def wall_caps():
    """the dark wall tops in the flattened render: long straight dark runs, minus dark blobs (furniture)"""
    d = flatten(((G8 < C['cap_dark']) * 255).astype(np.uint8), True)
    L = C['cap_len']
    lines = (cv2.morphologyEx(d, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (L, 1))) |
             cv2.morphologyEx(d, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (1, L))))
    blobs = cv2.dilate(cv2.morphologyEx(d, cv2.MORPH_OPEN, np.ones((C['cap_blob'],) * 2, np.uint8)), np.ones((7, 7), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.bitwise_and(lines, cv2.bitwise_not(blobs)), 8)
    caps = np.isin(lab, C['walls_keep']).astype(np.uint8) * 255
    # a second, looser pass for the wall tops the first missed (`walls_more`, picked by hand on the render)
    d = flatten(((G8 < C['cap_dark2']) * 255).astype(np.uint8), True)
    L = C['cap_len2']
    lines = (cv2.morphologyEx(d, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (L, 1))) |
             cv2.morphologyEx(d, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (1, L))))
    blobs = cv2.dilate(cv2.morphologyEx(d, cv2.MORPH_OPEN, np.ones((C['cap_blob'],) * 2, np.uint8)), np.ones((7, 7), np.uint8))
    more = cv2.bitwise_and(lines, cv2.bitwise_not(blobs))
    more[cv2.dilate(caps, np.ones((15, 15), np.uint8)) > 0] = 0
    _, lab, _, _ = cv2.connectedComponentsWithStats(more, 8)
    caps[np.isin(lab, C['walls_more'])] = 255
    for x0, y0, x1, y1 in C['walls_add']:
        caps[y0:y1, x0:x1] = 255
    return cv2.morphologyEx(caps, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))


def shift_plan(m, v):
    return cv2.warpAffine(m, np.float32([[1, 0, v[0]], [0, 1, v[1]]]), (int(WP), int(HP)), flags=cv2.INTER_NEAREST)


caps = wall_caps()
DN = A1i @ np.array([0.0, C['wall_h']])          # plan offset from a wall's top to its foot in the flattened render
foot = shift_plan(caps, DN)
sweep = np.zeros_like(caps)                       # where the flattened render shows wall faces
for f in np.linspace(0, 1, 25):
    sweep |= shift_plan(caps, DN * f)
sweep = cv2.dilate(sweep, np.ones((9, 9), np.uint8))


def glass_walls():
    """mullions: thin dark vertical lines about a wall high; their feet, in rows along a plan axis, are glass walls"""
    gf = G8.astype(np.float32)
    side = np.minimum(np.roll(gf, 4, 1), np.roll(gf, -4, 1))
    thin = (((side - gf) > C['mull_contrast']) & (gf < C['mull_dark'])).astype(np.uint8) * 255
    vert = cv2.morphologyEx(thin, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (1, 45)))
    _, _, st, _ = cv2.connectedComponentsWithStats(vert, 8)
    feet = np.array([(x + w / 2, y + h) for x, y, w, h, a in st[1:] if h >= C['mull_len'] and w <= 6], float)
    panes = np.zeros((int(HP), int(WP)), np.uint8)
    mulls = np.zeros_like(panes)
    if not len(feet):
        return panes, mulls
    q = to_plan(feet)
    used = np.zeros(len(q), bool)
    for ax in (0, 1):                      # walls along u (same v) and along v (same u)
        o = 1 - ax
        idx = list(np.argsort(q[:, o]))
        groups, cur = [], [idx[0]]
        for a, b in zip(idx, idx[1:]):
            if q[b, o] - q[a, o] <= C['glass_tol']:
                cur.append(b)
            else:
                groups.append(cur)
                cur = [b]
        groups.append(cur)
        for gr in groups:
            gr = sorted(gr, key=lambda i: q[i, ax])
            run = [gr[0]]
            for a, b in list(zip(gr, gr[1:])) + [(gr[-1], None)]:
                if b is not None and q[b, ax] - q[a, ax] <= C['glass_gap']:
                    run.append(b)
                    continue
                if len(run) >= C['glass_min']:
                    pts = q[run]
                    c = np.median(pts[:, o])
                    lo, hi = pts[:, ax].min() - C['glass_ext'], pts[:, ax].max() + C['glass_ext']
                    t = C['glass_px'] / 2
                    if ax == 0:
                        cv2.rectangle(panes, (int(lo), int(c - t)), (int(hi), int(c + t)), 255, -1)
                    else:
                        cv2.rectangle(panes, (int(c - t), int(lo)), (int(c + t), int(hi)), 255, -1)
                    used[run] = True
                if b is not None:
                    run = [b]
    m = C['mull_px'] / 2
    for (x, y) in q[used]:
        cv2.rectangle(mulls, (int(x - m), int(y - m)), (int(x + m), int(y + m)), 255, -1)
    return panes, mulls


panes, mulls = glass_walls()
panes[foot > 0] = 0

# the building's floor: the flattened render also shows the walls' faces as slanted bands beyond the back walls; a point
# is floor only if the point a wall height in front of it is building too
bldP = flatten(B)
bldP = bldP * shift_plan(bldP, DN)
ys_, xs_ = np.nonzero(bldP > .5)
OX, OY = max(xs_.min() - 200, 0), max(ys_.min() - 200, 0)
X1, Y1 = min(xs_.max() + 200, WP), min(ys_.max() + 200, HP)
O_CROP = np.array([OX, OY], float)
QC = np.array([(xs_.min() + xs_.max()) / 2, (ys_.min() + ys_.max()) / 2]) - O_CROP  # building centre (crop px)
BW_, BH_ = xs_.max() - xs_.min(), ys_.max() - ys_.min()
cr = lambda m: np.ascontiguousarray(m[OY:Y1, OX:X1]).astype(np.float32)

walls_any = ((foot > 0) | (panes > 0) | (mulls > 0)).astype(np.uint8)
clear = 1 - cv2.GaussianBlur(((sweep > 0) | (cv2.dilate(walls_any, np.ones((5, 5), np.uint8)) > 0)).astype(np.float32), (0, 0), 3)
P_BLD = cr(cv2.GaussianBlur((bldP > .5).astype(np.float32), (0, 0), 1.5))
# the plan's drawing redrawn crisp: straight segments of the render's edges, snapped to the plan's two axes
def plan_lines():
    raw = ((flatten(line_a) * clear * (bldP > .5)) > .35).astype(np.uint8) * 255
    segs = cv2.HoughLinesP(raw, 1, np.pi / 360, C['hough'][0], minLineLength=C['hough'][1], maxLineGap=C['hough'][2])
    out = np.zeros(raw.shape, np.uint8)
    for x0, y0, x1, y1 in (segs.reshape(-1, 4) if segs is not None else []):
        a = np.degrees(np.arctan2(y1 - y0, x1 - x0)) % 180
        if min(a, 180 - a) <= C['snap']:
            y = (y0 + y1) // 2
            cv2.line(out, (int(x0), int(y)), (int(x1), int(y)), 255, C['plan_px'], cv2.LINE_AA)
        elif abs(a - 90) <= C['snap']:
            x = (x0 + x1) // 2
            cv2.line(out, (int(x), int(y0)), (int(x), int(y1)), 255, C['plan_px'], cv2.LINE_AA)
    return out.astype(np.float32) / 255 * (1 - (cv2.dilate(walls_any, np.ones((5, 5), np.uint8)) > 0))


P_LINE = cr(plan_lines()) * C['line_alpha']
P_FOOT = cr(foot / 255)
P_PANE = cr(panes / 255)
P_MULL = cr(mulls / 255)

# light: from the side opposite the shadows; faces lit by how much they face it
sd = A1i @ np.array(C['shadow_dir'])
sd /= np.linalg.norm(sd)
fb = cv2.GaussianBlur(foot.astype(np.float32) / 255, (0, 0), 2.5)
gx, gy = cv2.Sobel(fb, cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(fb, cv2.CV_32F, 0, 1, ksize=3)
gn = np.hypot(gx, gy) + 1e-6
lam = (gx * sd[0] + gy * sd[1]) / gn             # outward normal (-grad) . light direction (-sd)
lam[gn < .05] = .3
shade = lerp(rgb(C['face_dim']), rgb(C['face_lit']), np.clip(lam, 0, 1)[..., None]) * (1 + .12 * np.clip(lam, -1, 0))[..., None]
P_SHADE = cr(shade)


def shadow_reach(occ):
    """cast shadows: for every plan point, the smallest share of the wall height whose shadow reaches it"""
    reach = np.full(occ.shape, 9.0, np.float32)
    ln = C['shadow_len'] * HW
    for f in np.linspace(0, 1, 48)[::-1]:
        reach[shift_plan(occ, sd * ln * f) > 0] = f
    return reach


P_REACH = cr(shadow_reach(((foot > 0) | (mulls > 0)).astype(np.uint8)))
P_REACH_G = cr(shadow_reach(panes))

# ---------- canvas ----------
grad = (1 + C['gradient'] * np.linspace(1, -1, H, dtype=np.float32))[:, None, None]


def canvas(col, w=W, h=H):
    out = np.empty((h, w, 3), np.float32)
    out[:] = col
    return out


s0 = C['fit'] * W / LW
_bys, _bxs = np.nonzero(B > .5)
AXL, AYL = (_bxs.min() + _bxs.max()) / 2, (_bys.min() + _bys.max()) / 2  # building centre in the render
CX, CY = W / 2, H / 2


def floor_matrix(zoom):
    """render -> canvas: fitted, the building centre at the frame centre, zoomed about it"""
    s = s0 * zoom
    return np.array([[s, 0, CX - s * AXL], [0, s, CY - s * AYL]], np.float32)


def warp(img, m, size=(W, H), border=0.0):
    ch = img.shape[2] if img.ndim == 3 else 1
    return cv2.warpAffine(img, m, size, flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(border,) * ch)


def place(img, m):
    """a render-sized layer over the warm ground plate carried out to the frame edges, feathered into it"""
    al = warp(edge, m)[..., None]
    back = cv2.warpAffine(PLATE, m, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return back * (1 - al) + warp(img, m) * al


def push(t):
    p = C['push']
    for (t0, z0), (t1, z1) in zip(p, p[1:]):
        if t <= t1:
            return z0 + (z1 - z0) * ease(seg(t, t0, t1))
    return p[-1][1]


# ---------- the model: plan -> walls ----------
def draw_model(m, size, hc, r, e, bgc):
    """the plan and its walls through the plan(crop) -> screen matrix m: walls hc screen px high (r: share risen,
    e: share of the tilt done, for the colours)"""
    w, h = size
    out = canvas(bgc, w, h)
    out = lerp(out, lerp(rgb(C['floor_fill']), rgb(C['floor_model']), e), warp(P_BLD, m, size)[..., None])
    if r > 0:  # cast shadows, growing with the walls
        sa = np.clip((r - warp(P_REACH, m, size, 9.0)) / .04, 0, 1)
        sa = np.maximum(sa, .25 * np.clip((r - warp(P_REACH_G, m, size, 9.0)) / .04, 0, 1)) * min(r * 3, 1)
        out *= 1 - sa[..., None] * (1 - rgb(C['shadow']))
    out = lerp(out, rgb(C['line']), warp(P_LINE, m, size)[..., None] * lerp(C['line_start'], C['line_keep'], r))
    fo, fp, fm = warp(P_FOOT, m, size), warp(P_PANE, m, size), warp(P_MULL, m, size)
    rows = np.nonzero((fo + fp + fm).max(1) > 0)[0]
    if not len(rows):
        return out
    n = int(round(hc))
    y0, y1 = max(rows[0] - n, 0), rows[-1] + 1
    sh = warp(P_SHADE, m, size)
    ink, mul, gl = rgb(C['ink']), rgb(C['mullion']), rgb(C['glass'])
    s_op = np.full((y1 - y0, w), -1, np.int32)
    s_gl = np.full((y1 - y0, w), -1, np.int32)
    # at every screen pixel the highest wall slice is the nearest one (orthographic camera, walls all one height), so
    # the slices are drawn from the foot up, each over the last
    for s in range(n + 1):
        a = y0 + s                               # the footprint rows that land on rows y0.. at height s
        hh = min(y1 + s, h) - a
        if hh <= 0:
            break
        O = out[y0:y0 + hh]
        ao, am, ap = fo[a:a + hh, :, None], fm[a:a + hh, :, None], fp[a:a + hh, :, None]
        col = ink if s == n else sh[a:a + hh] * (1 - C['ao'] * (1 - np.sqrt(s / max(n, 1))))
        O[:] = lerp(O, col, ao)
        O[:] = lerp(O, mul, am)
        rail = s <= 1 or s >= n - 1
        if rail:                                 # glass: dark rails at the foot and the top
            O[:] = lerp(O, ink, ap)
        else:
            s_gl[:hh][ap[..., 0] > .5] = s
        hit = (ao[..., 0] > .5) | (am[..., 0] > .5)
        if rail:
            hit |= ap[..., 0] > .5
        s_op[:hh][hit] = s
    tint = ((s_gl > s_op) * C['glass_alpha']).astype(np.float32)[..., None]
    out[y0:y1] = lerp(out[y0:y1], gl, tint)
    return out


def pose(t):
    """plan(crop) -> canvas matrix, wall height on screen, risen share, tilt share"""
    e = C['tilt_from'] + (1 - C['tilt_from']) * ease_out(seg(t, 0, C['tilt1']))
    r = C['rise_from'] + (1 - C['rise_from']) * ease_out(seg(t, 0, C['tilt1']))
    th, ph = TH1 * e, np.pi / 2 + (PH1 - np.pi / 2) * e
    fm = floor_matrix(push(t))
    sc = fm[0, 0]
    k0 = C['top_fit'] * min(H / BH_, W / BW_) / sc
    k = k0 + (1 - k0) * e ** C['k_curve']   # grows late, so the turning plan stays inside the frame
    R = axes(th, ph)
    pc = TOIMG[:, :2] @ (QC + O_CROP) + TOIMG[:, 2]             # the building centre in the render
    pcs = sc * pc + fm[:, 2]
    off = (1 - e) * (np.array([CX, CY]) - pcs)                  # centred while seen from above
    lin = sc * k * R
    m = np.hstack([lin, (pcs - lin @ QC + off)[:, None]]).astype(np.float32)
    return m, sc * k * HW * np.cos(ph) * r, r, e


def opening(t):
    m, hc, r, e = pose(t)
    return draw_model(m, (W, H), hc, r, e, lerp(rgb(C['paper']), rgb(C['ground']), e))


# the white model in the render's own frame, for the room-by-room reveal (the same geometry as the end of the tilt)
_M_LAYER = np.hstack([TOIMG[:, :2], (TOIMG[:, :2] @ O_CROP + TOIMG[:, 2])[:, None]]).astype(np.float32)
MODEL = draw_model(_M_LAYER, (LW, LH), C['wall_h'], 1.0, 1.0, rgb(C['ground']))

# rooms: a soft partition of the floor into irregular cells (Voronoi of fixed random points inside the building)
rs = np.random.RandomState(C['room_seed'])
ys, xs = np.nonzero(B > .5)
pts = np.stack([xs, ys], 1)[rs.choice(len(xs), 4000, replace=False)]
cent = pts[rs.choice(len(pts), C['rooms'], replace=False)].astype(np.float32)
for _ in range(12):
    d = ((pts[:, None, :] - cent[None]) ** 2).sum(-1)
    k = d.argmin(1)
    cent = np.stack([pts[k == i].mean(0) if np.any(k == i) else cent[i] for i in range(C['rooms'])]).astype(np.float32)
jit = rs.normal(0, 1, (LH // 8, LW // 8)).astype(np.float32)
jit = cv2.resize(cv2.GaussianBlur(jit, (0, 0), 3), (LW, LH)) * 60  # wobbly borders
d = np.stack([np.hypot(xx - cx + jit, yy - cy - jit) for cx, cy in cent])
owner = d.argmin(0)
ROOM = [cv2.GaussianBlur((owner == i).astype(np.float32), (0, 0), C['room_feather']) for i in range(C['rooms'])]
order = rs.permutation(C['rooms'])
starts = np.linspace(C['rooms0'], C['rooms_end'] - C['room_fade'], C['rooms'])
ROOM_START = {int(order[j]): float(starts[j]) for j in range(C['rooms'])}


def floor_stage(t):
    if t < C['tilt1']:
        return opening(t)
    m = floor_matrix(push(t))
    # the furnished render over the white model, room by room; the ground's drawn shadows give way to its own
    bgf = ease(seg(t, C['rooms0'], C['rooms_end']))
    alpha = (1 - B) * bgf
    for i, R in enumerate(ROOM):
        alpha = alpha + B * R * ease(seg(t, ROOM_START[i], ROOM_START[i] + C['room_fade']))
    out = place(lerp(MODEL, FLOOR, np.clip(alpha, 0, 1)[..., None]), m)
    gu = ease(seg(t, C['glow_at'], C['glow_peak'])) * (1 - ease(seg(t, C['glow_peak'], C['rooms_end'])))
    if gu > 0:  # a gentle warm glow as the last room comes in
        out = out * (1 + C['glow_exposure'] * gu) * np.array([1 - .03 * gu, 1, 1 + .04 * gu], np.float32)
    return out


# ---------- the building ----------
bh, bw = building.shape[:2]
bs = max(W / bw, H / bh)
ax_, ay_ = C['bld_anchor'][0] * bw, C['bld_anchor'][1] * bh
ox = min(max(W / 2 - ax_ * bs, W - bw * bs), 0)
oy = (H - bh * bs) / 2
AX, AY = ox + ax_ * bs, oy + ay_ * bs  # the anchor's place on the canvas at 100% (a fixed point of the zoom)


def building_frame(scale, warm=0.0):
    s = bs * scale
    out = warp(building, np.array([[s, 0, AX - ax_ * s], [0, s, AY - ay_ * s]], np.float32))
    if warm:
        out = out * np.array([1 - warm, 1, 1 + warm], np.float32)
    return out


def zoom_floor(t):
    z0 = push(C['hold_end'])
    z = z0 * (1 + (C['zoom_to'] / z0 - 1) * ease_in(seg(t, C['hold_end'], C['zoom_end'])))
    m = floor_matrix(z)
    fade = 1 - seg(t, C['zoom_end'] - C['zoom_fade'], C['zoom_end'])
    al = warp(edge, m)[..., None] * fade
    # the ground stays where it was at the end of the hold; only the floor flies out
    back = cv2.warpAffine(PLATE, floor_matrix(z0), (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return back * (1 - al) + warp(FLOOR, m) * al


def frame(t):
    if t < C['hold_end']:
        return floor_stage(t)
    if t < C['bld_in']:
        return zoom_floor(t)
    if t < C['bld_settle']:
        return building_frame(C['bld_from'] + (1 - C['bld_from']) * ease_out(seg(t, C['bld_in'], C['bld_settle'])))
    if t < C['end']:
        u = ease(seg(t, C['bld_settle'], C['bld_hold']))
        return building_frame(1 + (C['bld_push'] - 1) * u, warm=C['warm'] * ease(seg(t, C['bld_settle'], C['bld_settle'] + 1)))
    v = ease(seg(t, C['end'], C['end'] + C['loop_fade']))  # seamless loop: fade back to the first frame
    return building_frame(C['bld_push'], warm=C['warm']) * (1 - v) + FIRST * v


FIRST = floor_stage(0.0) * grad  # the first frame as render() makes it (with the gradient)


def render(t):
    if C['hold_end'] <= t < C['bld_settle']:  # motion blur: average sub-frames across the frame's interval
        out = sum(frame(t + (k / C['blur_sub'] - .5) * C['speed'] / FPS) for k in range(C['blur_sub'])) / C['blur_sub']
    else:
        out = frame(t)
    if t < C['bld_in']:
        out = out * grad
    fi = int(round((t - C['bld_in']) * FPS / C['speed']))
    if 0 <= fi < C['flash_frames']:  # white flash at the handoff
        a = 1.0 if fi == 0 else .5
        out = out * (1 - a * .85) + 255 * a * .85
    return np.clip(out, 0, 255).astype(np.uint8)


def main():
    out_dir = os.path.join(HERE, 'output')
    os.makedirs(out_dir, exist_ok=True)
    n = int(round((C['end'] + C['loop_fade']) / C['speed'] * FPS))
    mp4 = os.path.join(out_dir, 'reel.mp4')
    cmd = [C['ffmpeg'], '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS),
           '-i', '-', '-an', *C['enc'], mp4]
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    sheet = []
    for i in range(n):
        t = i / FPS * C['speed']
        img = render(t)
        ff.stdin.write(img.tobytes())
        if i % (FPS // 2) == 0:
            sheet.append((t, img))
        if i % 30 == 0:
            print(f'{t:5.1f}s', end='\r', flush=True)
    ff.stdin.close()
    if ff.wait():
        sys.exit('ffmpeg failed')
    tw, th, cols = 320, 180, 6  # contact sheet: one frame every 0.5 s
    rows = (len(sheet) + cols - 1) // cols
    cs = np.full((rows * (th + 22), cols * tw, 3), 255, np.uint8)
    for j, (t, img) in enumerate(sheet):
        r, c = divmod(j, cols)
        cs[r * (th + 22) + 22:r * (th + 22) + 22 + th, c * tw:(c + 1) * tw] = cv2.resize(img, (tw, th), interpolation=cv2.INTER_AREA)
        cv2.putText(cs, f'{t / C["speed"]:.1f}s', (c * tw + 6, r * (th + 22) + 16), cv2.FONT_HERSHEY_SIMPLEX, .45, (40, 40, 40), 1, cv2.LINE_AA)
    cv2.imwrite(os.path.join(out_dir, 'contact_sheet.png'), cs)
    web = os.path.join(ROOT, 'public', 'videos', 'projects', 'thailand-poshtel.mp4')
    with open(mp4, 'rb') as a, open(web, 'wb') as b:
        b.write(a.read())
    cv2.imwrite(os.path.join(ROOT, 'public', 'images', 'projects', 'thailand-poshtel-film.webp'), sheet[0][1],
                [cv2.IMWRITE_WEBP_QUALITY, 86])
    print(f'\n{n} frames, {os.path.getsize(mp4) / 1e6:.1f} MB -> {web}')


if __name__ == '__main__':
    main()
