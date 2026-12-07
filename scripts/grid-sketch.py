"""Pencil line drawings of homepage grid photos (client, 2026-12-03: on hover the block turns into its pencil sketch and the
colour sweeps back in from the left, after a half-sketch half-render interior reference). For each photo below, writes
public/images/projects/sketch/<name>.webp at the photo's size: a light line drawing on white (colour dodge of the grey over
its blurred negative, so flat areas go white and edges stay as graphite, plus the firmest edges as outlines). Same frame as
the photo, so the colour lines up exactly as it sweeps over the drawing.   python scripts/grid-sketch.py"""
import cv2, numpy as np, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PHOTOS = ['/images/projects/classic-bedroom.jpg', '/images/projects/residence-exterior.jpg',
          # the other grid blocks (client, 2026-12-03: "all remaining cards have the same transition")
          # (not the two film blocks, Poolside Villa and Interior: they keep only their films)
          '/images/projects/gallery/thailand-poshtel-02.webp',
          '/images/projects/industrial-plant.webp', '/images/projects/living-dining.jpg']
OUT = os.path.join(ROOT, 'public/images/projects/sketch')
os.makedirs(OUT, exist_ok=True)

for p in PHOTOS:
    img = cv2.imdecode(np.fromfile(os.path.join(ROOT, 'public', p.lstrip('/')), np.uint8), cv2.IMREAD_COLOR)
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
    g = cv2.bilateralFilter(g, 7, 30, 7)  # calm photo noise and texture so the lines read as drawn, not grainy
    blur = cv2.GaussianBlur(255 - g, (0, 0), 5)
    dodge = np.clip(g * 255 / np.maximum(255 - blur, 1), 0, 255)
    tone = cv2.GaussianBlur(g, (0, 0), 3)
    sketch = dodge * (0.88 + 0.12 * tone / 255)  # only a breath of shading
    edges = cv2.Canny(cv2.GaussianBlur(g.astype(np.uint8), (0, 0), 1.4), 35, 95)
    edges = cv2.GaussianBlur(edges.astype(np.float32), (0, 0), 0.7)
    sketch = np.clip(sketch - edges * 0.5, 0, 255)
    s = np.clip((sketch / 255 - 0.12) / 0.86, 0, 1) ** 1.35  # lift the paper to white, keep the lines grey-black
    out = os.path.join(OUT, os.path.splitext(os.path.basename(p))[0] + '.webp')
    cv2.imwrite(out, (s * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84])
    print(out, img.shape)
