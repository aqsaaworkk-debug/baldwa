"""Projects page photos pasted in chat by the client (2026-12-17: "add these images on the projects page and there are
hospital images also so sort accordingly and also industrial"). Every pasted image was compared with every photo on the
site by picture content: none was there already except the industrial plant interior (pasted twice), which is
gallery/industrial-plant-01.webp, so it is left out. The hospital and clinic renders go under a new Healthcare filter; the
rest are homes (Residential). Web copies up to 1600 px, WebP, in public/images/projects/gallery/, inserted in
GALLERY_PHOTOS before the three photos kept at the end on request. Names on the renders (the doctor's name plate, the
hospital's sign, a house name) are not used in the labels. The originals are not kept in the repo (34 MB; the Navratna
house renders 7680 px wide). Run once:  python scripts/projects-webp/add-pasted.py <folder with 3.jpg ... 30.jpg>
then  python scripts/thumbs.py"""
import cv2, numpy as np, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = sys.argv[1]
OUT = os.path.join(ROOT, 'public', 'images', 'projects', 'gallery')
GAL = os.path.join(ROOT, 'src', 'data', 'gallery.ts')
MAX = 1600
SKIP = {'31.jpg': 'gallery/industrial-plant-01.webp', '32.jpg': 'gallery/industrial-plant-01.webp'}

# pasted file, slug, label, category, alt
NEW = [
  # Residential: interiors
  ('3.jpg', 'bedroom', 'Bedroom', 'Residential', 'Render of a bedroom with a powder-blue bed, white wardrobes and a backlit curved TV wall'),
  ('8.jpg', 'master-bedroom', 'Master bedroom', 'Residential', 'Render of a beige bedroom with fluted timber wardrobes, a lit ring artwork and a lounge chair by the window'),
  ('5.png', 'living-room', 'Living room', 'Residential', 'Render of a living room with sheer curtains, cream sofas, a sage armchair and a looped pendant light'),
  ('7.png', 'living-and-dining', 'Living and dining', 'Residential', 'Render of a round dining table under globe pendants, the living room and kitchen beyond'),
  ('6.png', 'kitchen', 'Kitchen', 'Residential', 'Render of a kitchen with a curved breakfast bar, sage bar stools and cloud-shaped pendants'),
  ('4.png', 'kitchen', 'Kitchen', 'Residential', 'Render of a kitchen with a black fridge in cream tall units, a lit bottle niche and a fluted glass door'),
  ('10.jpg', 'bedroom', 'Bedroom', 'Residential', 'Render of a bedroom with a leaf mosaic wall, a cane-panelled wardrobe and a study desk'),
  ('13.jpg', 'bedroom', 'Bedroom', 'Residential', 'Render of a bed against timber panelling and a leaf mosaic headboard panel'),
  ('12.jpg', 'study', 'Study', 'Residential', 'Render of a study with a floating timber desk, a botanical wallpaper strip and lit shelves'),
  ('11.jpg', 'lounge', 'Lounge', 'Residential', 'Render of a lounge with timber panelled walls, arched display niches and a white modular sofa'),
  ('17.jpg', 'living-room', 'Living room', 'Residential', 'Render of a double-height living room with floor-to-ceiling curtains and a corner sofa'),
  ('14.jpg', 'living-room', 'Living room', 'Residential', 'Render of the double-height living room, a tall TV wall with brass lights beside the curtains'),
  ('18.jpg', 'living-room', 'Living room', 'Residential', 'Render of the double-height living room with its lit TV wall, a timber door and a wash basin niche'),
  ('19.jpg', 'living-room', 'Living room', 'Residential', 'Render of the lit TV wall rising past the mezzanine in the double-height living room'),
  ('15.jpg', 'living-room', 'Living room', 'Residential', 'Render of a TV wall in timber and cream panels under a mezzanine with planters'),
  ('16.jpg', 'living-room', 'Living room', 'Residential', 'Render of timber doors and a ribbed console under the mezzanine of the living room'),
  # Residential: exteriors
  ('22.jpg', 'residence', 'Residence', 'Residential', 'Render of a two-storey house with copper bands and a dark cantilevered balcony, a ramp up to the drive'),
  ('20.jpg', 'residence', 'Residence', 'Residential', 'Render of the same house from the curved drive, a car parked by the entrance'),
  ('21.jpg', 'residence', 'Residence', 'Residential', 'Render of the house at sunset with wall lights on and a pink sky'),
  ('9.jpg', 'residential-colony', 'Residential colony', 'Residential', 'Night render of a residential colony from above, a lit park between two roads'),
  # Healthcare
  ('29.jpg', 'hospital', 'Hospital', 'Healthcare', 'Render of a hospital from the corner, its glazed stair tower and a lit canopy over the drop-off'),
  ('30.jpg', 'hospital', 'Hospital', 'Healthcare', 'Render of the hospital front with a perforated screen across the corner and a ramp to the entrance'),
  ('28.jpg', 'hospital', 'Hospital', 'Healthcare', 'Render of the hospital side with its glazed tower and stone-clad base'),
  ('25.jpg', 'clinic', 'Clinic', 'Healthcare', "Render of a doctor's cabin with a brain motif on a white brick wall and a slatted timber wall behind the desk"),
  ('26.jpg', 'clinic', 'Clinic', 'Healthcare', "Render of the doctor's cabin with lit shelves behind the desk"),
  ('24.jpg', 'clinic', 'Clinic', 'Healthcare', "Render of a doctor's cabin with a timber desk, a recliner and an arched shelf of awards"),
  ('23.jpg', 'clinic', 'Clinic', 'Healthcare', 'Render of a clinic examination bay with a grey track curtain, a window blind and an armchair'),
  ('27.jpg', 'clinic', 'Clinic', 'Healthcare', 'Render of a clinic TV wall with brass inlay lines and slatted timber panels'),
]

def load(p): return cv2.imdecode(np.fromfile(p, dtype=np.uint8), cv2.IMREAD_COLOR)
def save(im, path):
    h, w = im.shape[:2]; s = min(1, MAX / max(w, h))
    if s < 1: im = cv2.resize(im, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA)
    ok, buf = cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 84]); buf.tofile(path)
    return im.shape[1], im.shape[0]

files = {f for f in os.listdir(SRC) if f.split('.')[0].isdigit() and int(f.split('.')[0]) >= 3}
assert files == {n[0] for n in NEW} | set(SKIP), files ^ ({n[0] for n in NEW} | set(SKIP))

gal = open(GAL, encoding='utf-8').read()
used = set(re.findall(r'/gallery/([a-z0-9-]+-\d\d)\.webp', gal))
lines = []
for f, slug, label, cat, alt in NEW:
    n = 1
    while '%s-%02d' % (slug, n) in used: n += 1
    name = '%s-%02d' % (slug, n); used.add(name)
    w, h = save(load(os.path.join(SRC, f)), os.path.join(OUT, name + '.webp'))
    lines.append("  { src: '/images/projects/gallery/%s.webp', w: %d, h: %d, alt: %s, label: %s, category: '%s' }, // pasted in chat, %s"
                 % (name, w, h, '"' + alt.replace('"', '\\"') + '"', '"' + label + '"', cat, f))
marker = '\n  // moved to the end on request'
i = gal.index(marker)
gal = gal[:i] + "\n  // pasted in chat by the client (2026-12-17): scripts/projects-webp/add-pasted.py\n" + '\n'.join(lines) + gal[i:]
open(GAL, 'w', encoding='utf-8').write(gal)
print(len(lines), 'added')
