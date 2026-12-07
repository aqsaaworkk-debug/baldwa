"""Pictures for the homepage walk (WalkStory.tsx, client 2026-12-04). Writes public/images/walk/:
  bedroom.webp, dressing.webp, bathroom.webp   the client's images (scripts/walk/_<name>-src.png, as supplied: only 480 px
                                               wide, so soft when large; ask for full-size exports)
  outdoor.webp     Poolside Villa film at 2.0 s (the pool, before the walk to the house): card 1's picture
  outdoor-wide.webp  the same film at 9.5 s (pool and garden, wide): the walk back out in card 6
  living.webp      Interior film at 2.4 s (the sofas): card 2's picture and the living room in card 6
  kitchen.webp     Interior film at 6.8 s: card 3's picture
    python scripts/walk/walk-stills.py"""
import cv2, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, 'public/images/walk')
os.makedirs(OUT, exist_ok=True)
for n in ('bedroom', 'dressing', 'bathroom'):
    img = cv2.imread(os.path.join(HERE, f'_{n}-src.png'))
    cv2.imwrite(os.path.join(OUT, f'{n}.webp'), img, [cv2.IMWRITE_WEBP_QUALITY, 94])
    print(n, img.shape)
for name, film, t in (('outdoor', 'poolside-villa.webm', 2.0), ('outdoor-wide', 'poolside-villa.webm', 9.5),
                      ('living', 'interior.mp4', 2.4), ('kitchen', 'interior.mp4', 6.8)):
    cap = cv2.VideoCapture(os.path.join(ROOT, 'public/videos/projects', film))
    cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
    ok, f = cap.read()
    cv2.imwrite(os.path.join(OUT, f'{name}.webp'), f, [cv2.IMWRITE_WEBP_QUALITY, 86])
    print(name, f.shape)
