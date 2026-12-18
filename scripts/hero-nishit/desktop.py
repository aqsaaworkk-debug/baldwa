"""NISHIT on the hard hat in the desktop hero film (see helmet.py). Run from this folder:
  python desktop.py track             tracks the hat in both shots, writes track-desktop.json
  python desktop.py preview 260,300   writes preview.jpg (crops of those site frames, with the name)
  python desktop.py encode <out.mp4>  the site film: the client's clean cut, the name laid over it, encoded as before
Site frame n is the clean cut's 60 fps frame 2n (1920 x 1080; the site film is 1280 x 720, 30 fps). The hat's back is on
screen from site frame 255 (just after the white flash) to the cross-fade out at 412-424; between, the cut cross-fades
from one shot of the man to another (343-363), the two hats almost on top of each other: one name slides from the first
hat onto the second over 345-349 (two names there read as doubled text).
"""
import cv2, numpy as np, sys, subprocess
from helmet import track, save_track, load_track, Path, Shell, Handover, Lettering, name_alpha, ink_over

SRC = 'C:/Users/USER/Downloads/BALDWA HERO VIDEO (online-video-cutter.com) (1).mp4'
FF = 'C:/Users/USER/AppData/Local/CapCut/Apps/9.1.0.3879/ffmpeg.exe'
FIRST, LAST = 250, 424            # site frames decoded for the name (the hat is on screen 255-423)
# as the earlier encode: 1280 x 720 (area scaling matched it best), 30 fps, H.264 Main, a keyframe every 10 frames, no
# B-frames, ~4.5 Mbit/s, faststart, BT.709 tags
ENC = ['-c:v', 'h264_nvenc', '-profile:v', 'main', '-preset', 'p7', '-tune', 'hq', '-multipass', '2', '-spatial-aq', '1',
       '-rc', 'vbr', '-b:v', '4.5M', '-maxrate', '6.5M', '-bufsize', '9M', '-g', '10', '-bf', '0', '-pix_fmt', 'yuv420p',
       '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart']
CFG = dict(
    ink=(70, 60, 54), alpha=0.9, blur=0.6, shutter=0.3,      # BGR slate grey, as before; blur in source pixels (1920)
    # the two shots: reference frame, search box, the shell in the reference frame (see helmet.Shell), trusted frames (in the
    # cross-fade the two hats overlap and the fit flips the turn at 349-353: those frames are bridged by the path)
    A=dict(ref=300, box=(890, 600, 1050, 770), track=(range(300, 364), range(300, 254, -1)), keys=[(255, 346)], span=(255, 363),
           shell=dict(cx=970.5, y_eq=696, a=58.5, top=624, text_y=697, width=49, cap=8.7)),
    B=dict(ref=380, box=(900, 575, 1050, 690), track=(range(380, 424), range(380, 343, -1)), keys=[(344, 348), (354, 418)], span=(343, 423),
           shell=dict(cx=977, y_eq=641, a=42.5, top=593, text_y=634, width=35.7, cap=6.3)),
    handover=(345, 349),
    # smoothing windows (frames) for the hat's position, size and turn. The man's walk bobs the hat ~15 px in uneven steps
    # (the film is the older cut at double speed); smoothing the position (5, 9, 13 before) left the name 2-4 px off the
    # hat, alternating frame by frame, so it shook on the shell (client, 2026-12-18). Position follows the track exactly
    # now; size and turn keep a light smoothing (their per-frame noise would flicker the lettering).
    win=(1, 5, 5),
    # the hat's share of the picture in the fades in (after the flash) and out (measured: the frame as a mix of the frames
    # either side of the fade)
    weight=([253, 255, 256, 257, 258, 412, 416, 418, 420, 422, 424], [0, .46, .55, .74, 1, 1, .81, .72, .47, .26, 0]),
)

def frames():
    c = cv2.VideoCapture(SRC); F = {}; k = 0
    while True:
        ok, f = c.read()
        if not ok or k // 2 > LAST: break
        if k % 2 == 0 and k // 2 >= FIRST: F[k // 2] = f
        k += 1
    return F

def paths():
    """the name's pose over time: (path, shell) for the first shot, and the hand-over to the second"""
    T = load_track('track-desktop.json'); P = {}
    for k in ('A', 'B'):
        info, tr = T[k]
        keys = [i for i in tr if any(a <= i <= b for a, b in CFG[k]['keys'])]
        P[k] = (Path(info, tr, keys, win=CFG['win'], span=CFG[k]['span']), Shell(**CFG[k]['shell']))
    return dict(A=P['A'], B=(Handover(*P['A'], *P['B'], *CFG['handover']), P['B'][1]))

L = Lettering()

def which(PS, i):
    return PS['A'] if i < CFG['handover'][0] else PS['B']

def layer(F, i, PS):
    """the name over site frame i: (x0, y0, BGR, alpha) at source size, or None"""
    w = float(np.interp(i, *CFG['weight']))
    if w <= 0.002: return None
    path, shell = which(PS, i)
    if not (path.t[0] <= i <= path.t[-1]): return None
    f = F[i].astype(np.float32)
    r = name_alpha(shell, L, path, i, f.shape, CFG['shutter'], CFG['blur'])
    if r is None: return None
    x0, y0, a = r
    col, al = ink_over(f[y0:y0 + a.shape[0], x0:x0 + a.shape[1]], a, CFG['ink'], CFG['alpha'] * w)
    return x0, y0, col, al

if __name__ == '__main__':
    cmd = sys.argv[1]
    F = frames()
    if cmd == 'track':
        shots = {}
        for k in ('A', 'B'):
            print('shot', k); c = CFG[k]
            shots[k] = track(F, c['ref'], c['box'], *c['track'])
        save_track('track-desktop.json', shots)
    elif cmd == 'preview':
        PS = paths(); cr = []
        for i in [int(x) for x in sys.argv[2].split(',')]:
            f = F[i].astype(np.float32); r = layer(F, i, PS)
            if r is not None:
                x0, y0, C, A_ = r; sl = (slice(y0, y0 + C.shape[0]), slice(x0, x0 + C.shape[1]))
                f[sl] = f[sl] * (1 - A_) + C * A_
            path, shell = which(PS, i); W = path.W(i); c = W @ [shell.cx, shell.text_y - 20, 1]; z = int(110 * path.scale(i)) + 10
            g = cv2.copyMakeBorder(np.clip(f, 0, 255).astype(np.uint8), 300, 300, 300, 300, cv2.BORDER_CONSTANT)
            g = g[int(c[1]) - z + 300:int(c[1]) + z + 300, int(c[0]) - z + 300:int(c[0]) + z + 300]
            g = cv2.resize(g, (320, 320), interpolation=cv2.INTER_CUBIC); cv2.putText(g, str(i), (4, 18), 0, .6, (0, 0, 255), 2); cr.append(g)
        while len(cr) % 6: cr.append(np.zeros_like(cr[0]))
        cv2.imwrite('preview.jpg', np.vstack([np.hstack(cr[k:k + 6]) for k in range(0, len(cr), 6)]))
    elif cmd == 'encode':
        PS = paths(); out = sys.argv[2]
        fc = ("[0:v]select='not(mod(n\\,2))',setpts=N/30/TB[b];[1:v]setpts=N/30/TB,format=rgba[t];"
              "[b][t]overlay=format=yuv444:eof_action=pass,scale=1280:720:flags=area,format=yuv420p[v]")
        p = subprocess.Popen([FF, '-y', '-hide_banner', '-loglevel', 'error', '-i', SRC, '-f', 'rawvideo', '-pix_fmt', 'rgba',
                              '-s', '1920x1080', '-r', '30', '-i', '-', '-filter_complex', fc, '-map', '[v]', '-an', '-r', '30', *ENC, out],
                             stdin=subprocess.PIPE)
        n = int(cv2.VideoCapture(SRC).get(cv2.CAP_PROP_FRAME_COUNT) + 1) // 2
        blank = np.zeros((1080, 1920, 4), np.uint8)
        for i in range(n):
            r = layer(F, i, PS) if i in F else None
            if r is None:
                p.stdin.write(blank.tobytes()); continue
            x0, y0, C, A_ = r; img = blank.copy()
            rgb = np.clip(C[..., ::-1] + 0.5, 0, 255).astype(np.uint8)
            img[y0:y0 + C.shape[0], x0:x0 + C.shape[1], :3] = rgb
            img[y0:y0 + C.shape[0], x0:x0 + C.shape[1], 3] = np.clip(A_[..., 0] * 255 + 0.5, 0, 255).astype(np.uint8)
            p.stdin.write(img.tobytes())
        p.stdin.close(); print('ffmpeg exit', p.wait())
