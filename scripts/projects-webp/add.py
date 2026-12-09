"""Projects page photos from the client's folder webp/ (2026-12-09; sub-folders Commercial, Hospitality, Industrial,
Residential = the filter each photo goes under). Photos already on the Projects page (found by picture content) and repeats
inside the folder are left out (SKIP, with what they match). Web copies up to 1600 px, WebP, in
public/images/projects/gallery/, appended to GALLERY_PHOTOS in src/data/gallery.ts. Run once:  python scripts/projects-webp/add.py
then  python scripts/thumbs.py"""
import cv2, numpy as np, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'webp')
OUT = os.path.join(ROOT, 'public', 'images', 'projects', 'gallery')
GAL = os.path.join(ROOT, 'src', 'data', 'gallery.ts')
MAX = 1600

# Already on the Projects page or repeated in the folder (file: what it matches)
SKIP = {
  'Commercial/WhatsApp Image 2025-08-19 at 13.23.52 (2).webp': 'grocery-store.webp',
  'Commercial/WhatsApp Image 2026-06-25 at 11.06.29.webp': 'Commercial/bd4b00b3-...webp',
  'Hospitality/DSCN1937.webp': 'lakeside-farm-house-01.webp',
  'Residential/8c2cac08-5a3a-471b-8325-2615e52d4037.webp': 'residence-exterior.jpg',
  'Residential/DJI_0188.webp': 'Residential/DJI_0186.webp (same view, seconds apart)',
  'Residential/IMG-20260202-WA0071.webp': 'living-room-01.webp',
  'Residential/IMG-20260202-WA0075.webp': 'kids-room-03.webp',
  'Residential/IMG-20260202-WA0076.webp': 'kids-room-02.webp',
  'Residential/IMG-20260202-WA0084.webp': 'kids-room-01.webp',
  'Residential/IMG-20260202-WA0086.webp': 'bedroom-04.webp',
  'Residential/IMG-20260202-WA0095.webp': 'Residential/IMG-20260202-WA0074.webp',
  'Residential/IMG-20260202-WA0097.webp': 'kids-room-03.webp',
  'Residential/IMG-20260627-WA0002 (1).webp': 'Residential/IMG-20260627-WA0002.webp',
  'Residential/WhatsApp Image 2025-04-15 at 15.43.08.webp': 'bedroom-01.webp',
  'Residential/WhatsApp Image 2025-04-15 at 15.43.09 (2).webp': 'bedroom-02.webp',
  'Residential/WhatsApp Image 2026-03-23 at 10.36.04 (2).webp': 'study-curved-timber.webp',
  'Residential/WhatsApp Image 2026-07-19 at 20.35.32.webp': 'living-dining.jpg',
  'Residential/bedroom 1.webp': 'master-bedroom-01.webp',
  'Residential/mbr 1 2.webp': 'master-bedroom-03.webp',
  'Residential/mbr 1 4.webp': 'bedroom-05.webp',
  'Residential/mbr 2 1.webp': 'bedroom-15.webp',
  'Residential/mbr 2 3.webp': 'bedroom-07.webp',
  'Residential/room 1  (2).webp': 'realwork/bedroom-interior-render.webp (replaced by this larger copy)',
  'Residential/room 2 dressing.webp': 'dressing-room-04.webp',
  'Residential/room 3 3.webp': 'bedroom-21.webp',
  'Residential/room 3 dressing 1.webp': 'powder-room-01.webp',
}
# Same picture, larger here: the page's copy is rewritten from it (same path)
REPLACE = {'Residential/room 1  (2).webp': 'public/images/realwork/bedroom-interior-render.webp'}

# file, slug, label, alt  (real photos first in each folder, then renders)
NEW = [
  # Commercial
  ('Commercial/IMG-20260611-WA0022.webp', 'conference-hall', 'Conference hall', 'Hall with rows of desks and chairs, ceiling fans and a raised dais at the far end'),
  ('Commercial/IMG-20260626-WA0003.webp', 'conference-hall', 'Conference hall', 'Render of a conference hall with long timber desks in rows facing a raised dais and screen'),
  ('Commercial/WhatsApp Image 2026-06-25 at 11.06.39.webp', 'conference-hall', 'Conference hall', 'Render of the conference hall from the side, timber desks with microphones and a projection screen'),
  ('Commercial/a8e69a3b-68d6-4832-93d1-41e1285942bd.webp', 'conference-hall', 'Conference hall', 'Render of the conference hall from the back, rows of desks leading to the dais'),
  ('Commercial/bd4b00b3-5350-46b4-bd34-317484afa215.webp', 'conference-hall', 'Conference hall', 'Render of the conference hall from the dais, curved timber desks and a timber slatted ceiling'),
  ('Commercial/IMG-20260219-WA0015.webp', 'office', 'Office', 'Render of an office pantry with timber slatted cabinets, a round table and a lit backsplash'),
  ('Commercial/IMG-20260219-WA0021.webp', 'office', 'Office', 'Render of an executive cabin with a timber desk, a round meeting table and an arched doorway'),
  ('Commercial/IMG-20260219-WA0032.webp', 'office', 'Office', 'Render of an office cabin with lit display shelves, a round table and pink chairs'),
  ('Commercial/WhatsApp Image 2025-08-19 at 13.23.51.webp', 'grocery-store', 'Grocery store', 'Render of a fruit and vegetable display under a suspended lit frame in a grocery store'),
  ('Commercial/WhatsApp Image 2025-08-19 at 13.23.53 (1) (1).webp', 'grocery-store', 'Grocery store', 'Render of a grocery store aisle with timber shelving and black hanging rails'),
  ('Commercial/WhatsApp Image 2025-08-19 at 13.23.53.webp', 'grocery-store', 'Grocery store', 'Render of grocery store shelving along a wall, packed shelves and empty timber bays'),
  ('Commercial/WhatsApp Image 2025-08-19 at 13.23.54 (2) (1).webp', 'grocery-store', 'Grocery store', 'Render of a grocery store with stacked product islands and linear lights overhead'),
  ('Commercial/WhatsApp Image 2025-08-19 at 13.23.55 (2) (1).webp', 'grocery-store', 'Grocery store', 'Render of a grocery store counter with timber shelving and a bakery display'),
  ('Commercial/WhatsApp Image 2025-08-19 at 13.23.55 (2).webp', 'grocery-store', 'Grocery store', 'Render of a brick feature wall with a neon sign and shopping trolleys in a grocery store'),
  # Hospitality
  ('Hospitality/DJI_0020.webp', 'hotel-site', 'Hotel site', 'Aerial view of a hotel structure under construction on a hillside'),
  ('Hospitality/DJI_0034.webp', 'hotel-site', 'Hotel site', 'Concrete frame of the hotel with columns and slabs, a tower crane beyond'),
  ('Hospitality/DJI_0039.webp', 'hotel-site', 'Hotel site', 'Aerial view of a curved pool shell with its reinforcement in place'),
  ('Hospitality/DJI_0040.webp', 'hotel-site', 'Hotel site', 'Aerial view of curved pool walls and reinforcement beside the hotel frame'),
  ('Hospitality/DJI_0051.webp', 'hotel-site', 'Hotel site', 'Aerial view of a scalloped pool shell under construction'),
  ('Hospitality/DJI_0997.webp', 'hotel-site', 'Hotel site', 'Aerial view of the hotel frame with its roof slab reinforcement'),
  ('Hospitality/WhatsApp Image 2025-06-11 at 14.31.42 (1).webp', 'hotel-site', 'Hotel site', 'A multi-storey hotel frame under construction above a rubble slope'),
  ('Hospitality/WhatsApp Image 2025-06-11 at 14.32.56.webp', 'hotel-site', 'Hotel site', 'View from the building over site sheds and green hills'),
  ('Hospitality/DJI_20240925132547_0378_D (1).webp', 'hill-site', 'Hill site', 'Panoramic aerial view of green hills and tracks under a cloudy sky'),
  ('Hospitality/SCENE 2.webp', 'roadside-restaurant', 'Roadside restaurant', 'Render of a roadside restaurant with thatched pavilions and a terracotta facade'),
  ('Hospitality/SCENE 7.webp', 'roadside-restaurant', 'Roadside restaurant', 'Render of the restaurant entrance with glazed doors, steps and large terracotta pots'),
  ('Hospitality/SCENE 1.webp', 'roadside-restaurant', 'Roadside restaurant', 'Render of the restaurant dining hall with timber tables, terracotta walls and woven pendants'),
  ('Hospitality/SCENE 10.webp', 'roadside-restaurant', 'Roadside restaurant', 'Render of the dining hall with rows of timber tables under a slatted ceiling'),
  ('Hospitality/ROOM 102 (1).webp', 'hotel-room', 'Hotel room', 'Render of a hotel room with an arched blue study niche beside the bed'),
  ('Hospitality/SCENE 1 (101).webp', 'hotel-room', 'Hotel room', 'Render of a hotel room with oval wall mirrors behind the bed and a timber ceiling fan'),
  ('Hospitality/SCENE 1 (104).webp', 'hotel-room', 'Hotel room', 'Render of a hotel room lounge corner with a daybed, a round table and a TV unit'),
  ('Hospitality/room 1 scene 1.webp', 'hotel-room', 'Hotel room', 'Render of a hotel room with an arched headboard wall, a leather bed and armchairs'),
  ('Hospitality/room 2 scene 2.webp', 'hotel-room', 'Hotel room', 'Render of a hotel room with arched niches, a TV unit and a study desk'),
  ('Hospitality/room 2 scene 3 (1).webp', 'hotel-room', 'Hotel room', 'Render of a bay window seat with green curtains in a hotel room'),
  ('Hospitality/room 3 scene 4-min.webp', 'hotel-room', 'Hotel room', 'Render of a timber wardrobe and lit display unit in a hotel room'),
  ('Hospitality/room scene 2.webp', 'hotel-room', 'Hotel room', 'Render of a hotel room with a floating TV unit and a backlit mirror'),
  ('Hospitality/room scene 4.webp', 'hotel-room', 'Hotel room', 'Render of a hotel room with a backlit mirror, a TV unit and a balcony door'),
  ('Hospitality/room scene 5.webp', 'hotel-room', 'Hotel room', 'Render of a hotel room with a teal upholstered bed and white wardrobes'),
  # Industrial
  ('Industrial/IMG_20251025_115442.webp', 'industrial-plant', 'Industrial plant', 'Inside a plant shed: a long steel platform with process equipment'),
  ('Industrial/IMG_20251025_122203.webp', 'industrial-plant', 'Industrial plant', 'Steel reactor vessels and pipework inside the plant'),
  ('Industrial/IMG_20251025_124452.webp', 'industrial-plant', 'Industrial plant', 'A large industrial shed with its loading openings, people walking across the yard'),
  ('Industrial/IMG_20251025_134915.webp', 'industrial-plant', 'Industrial plant', 'The plant shed and its chimney, a tanker parked by the barriers'),
  # Residential: site photos
  ('Residential/DJI_0186.webp', 'residence-site', 'Residence under construction', 'Crew pouring a roof slab on a residence, the town and hills beyond'),
  ('Residential/DJI_0670.webp', 'residence-site', 'Residence under construction', 'Aerial view of foundation trenches and footings on a residential plot'),
  ('Residential/DSCN1885.webp', 'residence-site', 'Residence under construction', 'Concrete frame and brick walls of a multi-storey residence under construction'),
  ('Residential/DSC_0036.webp', 'residence-site', 'Residence under construction', 'Brick walls and a cantilevered roof slab of a house under construction'),
  ('Residential/IMG_20251112_144045.webp', 'garden', 'Garden', 'Lawn with clipped yellow hedges and a paved path in front of a house'),
  ('Residential/IMG_20251117_175901.webp', 'interior-in-progress', 'Interior in progress', 'Bare interior with a suspended ceiling frame and boards on the floor'),
  ('Residential/IMG_20251117_180521.webp', 'interior-in-progress', 'Interior in progress', 'Unfinished room with built-in shelves and a window onto the city at dusk'),
  # Residential: exteriors and plans
  ('Residential/0a4a1b86-0e66-4527-b9b8-56b9a173428e.webp', 'villa', 'Villa', 'Aerial render of a villa with a pool, lawn and a curving drive'),
  ('Residential/cd328e3e-849f-4386-ade8-2b9a562b1cb1.webp', 'villa', 'Villa', 'Aerial render of a pool edge with a fire feature, a timber deck and planting'),
  ('Residential/WhatsApp Image 2026-03-23 at 10.37.07.webp', 'villa', 'Villa', 'Render of a white villa beside a pool and palm trees at dusk'),
  ('Residential/WhatsApp Image 2026-07-03 at 17.39.28.webp', 'arched-villa', 'Arched villa', 'Render of a cream villa with arched windows and a columned rotunda at dusk'),
  ('Residential/WhatsApp Image 2026-07-03 at 17.40.01 (1).webp', 'arched-villa', 'Arched villa', 'Render of the arched villa front with its carved door and planters'),
  ('Residential/1-jpeg.webp', 'residence', 'Residence', 'Render of a narrow multi-storey house with a perforated terracotta screen'),
  ('Residential/1-jpg.webp', 'residence', 'Residence', 'Render of a house facade with timber louvres and a framed upper terrace'),
  ('Residential/DAY 1.webp', 'residence', 'Residence', 'Render of a two-storey house with stone cladding on a street corner'),
  ('Residential/NAmberi_3 - Photo.webp', 'residence', 'Residence', 'Render of a house entrance at night with lit wall panels and planters'),
  ('Residential/WhatsApp Image 2024-11-28 at 15.52.16.webp', 'residence', 'Residence', 'Render of a white four-storey house with glass balconies'),
  ('Residential/WhatsApp Image 2026-09-21 at 17.31.13 (3).webp', 'residence', 'Residence', 'Render of a three-storey house with lit balconies at dusk'),
  ('Residential/night 2 (1).webp', 'residence', 'Residence', 'Render of a house with a perforated brick screen and a dark frame at dusk'),
  ('Residential/night view 2.webp', 'residence', 'Residence', 'Render of a house with vertical fins and glass balconies at dusk'),
  ('Residential/COURTYARD -01.webp', 'courtyard', 'Courtyard', 'Render of a courtyard with a stone path, sculpture and green walls'),
  ('Residential/IMG-20260309-WA0002.webp', 'courtyard', 'Courtyard', 'Render of a lit path between tall slatted screens leading to a glazed entrance'),
  ('Residential/BALCONY 1.webp', 'balcony', 'Balcony', 'Render of a balcony with a lawn floor, a swing seat and hanging lanterns'),
  ('Residential/Ground Floor.webp', 'floor-plan', 'Floor plan', 'Rendered ground floor plan with furniture, a courtyard and parking'),
  ('Residential/Second Floor (1).webp', 'floor-plan', 'Floor plan', 'Rendered second floor plan with three bedrooms and a lounge'),
  ('Residential/Yash sir plan .webp', 'floor-plan', 'Floor plan', 'Rendered floor plan of two mirrored homes with bedrooms and terraces'),
  # Residential: interiors
  ('Residential/IMG-20260116-WA0026.webp', 'living-room', 'Living room', 'Render of a living room with a red sectional sofa and a round timber table'),
  ('Residential/IMG-20260116-WA0027.webp', 'living-room', 'Living room', 'Render of a living room with a palm mural wall and cream sofas'),
  ('Residential/IMG-20260116-WA0082.webp', 'living-room', 'Living room', 'Render of the living room from the other side, a TV wall and a blue armchair'),
  ('Residential/IMG-20260202-WA0073.webp', 'living-room', 'Living room', 'Render of a living room with green sofas and a timber lattice partition'),
  ('Residential/WhatsApp Image 2026-07-19 at 20.35.32 (1).webp', 'living-room', 'Living room', 'Render of a living room with curved white sofas beside a staircase'),
  ('Residential/living-dining-02 (1).webp', 'living-room', 'Living room', 'Render of a living room with a fireplace wall and a cream sectional'),
  ('Residential/IMG-20260116-WA0080.webp', 'living-and-dining', 'Living and dining', 'Render of a living and dining room with a mural wall and blue dining chairs'),
  ('Residential/IMG-20260116-WA0099.webp', 'living-and-dining', 'Living and dining', 'Render of the same living and dining room with a timber dining set'),
  ('Residential/living-dining-01.webp', 'living-and-dining', 'Living and dining', 'Render of an open living and dining room with a glass partition and a chandelier'),
  ('Residential/living-dining-04.webp', 'dining-room', 'Dining room', 'Render of a dining room with a chandelier and a mirrored wall'),
  ('Residential/IMG-20260627-WA0001 (1).webp', 'kitchen-and-dining', 'Kitchen and dining', 'Render of a kitchen and dining room with arched shelving and a breakfast bar'),
  ('Residential/IMG-20260627-WA0002.webp', 'kitchen-and-dining', 'Kitchen and dining', 'Render of an oval dining table in front of an arched kitchen'),
  ('Residential/IMG-20260116-WA0085.webp', 'kitchen', 'Kitchen', 'Render of floor-to-ceiling timber and grey kitchen units'),
  ('Residential/IMG-20260116-WA0086.webp', 'kitchen', 'Kitchen', 'Render of a galley kitchen with a double-door fridge and a window at the end'),
  ('Residential/WhatsApp Image 2025-10-15 at 17.24.50.webp', 'kitchen', 'Kitchen', 'Render of a kitchen with timber upper cabinets and a lattice partition'),
  ('Residential/WhatsApp Image 2025-10-07 at 10.13.58 (1).webp', 'entrance-foyer', 'Entrance foyer', 'Render of a home entrance with a grid screen, a name plate, timber ceiling slats and dark stone steps'),
  ('Residential/SCENE 3.webp', 'foyer-and-puja', 'Foyer and puja', 'Render of a foyer with a puja unit and tall timber fins'),
  ('Residential/IMG-20260116-WA0089.webp', 'kids-room', "Kids' room", 'Render of a child\'s room with a racing car headboard and a study desk'),
  ('Residential/IMG-20260202-WA0074.webp', 'kids-room', "Kids' room", 'Render of a child\'s room with a space mural, a swing chair and porthole wardrobes'),
  ('Residential/IMG-20260202-WA0077.webp', 'kids-room', "Kids' room", 'Render of a child\'s room with a green house-shaped headboard and a scalloped ceiling'),
  ('Residential/IMG-20260202-WA0081.webp', 'kids-room', "Kids' room", 'Render of a child\'s room with animal wardrobe doors and a pouf'),
  ('Residential/IMG-20260116-WA0093.webp', 'bedroom', 'Bedroom', 'Render of a bedroom with a black canopy bed and a timber floor'),
  ('Residential/IMG-20260116-WA0098.webp', 'bedroom', 'Bedroom', 'Render of a bedroom with a round mirror headboard and painted wardrobe doors'),
  ('Residential/WhatsApp Image 2024-04-05 at 18.37.50.webp', 'bedroom', 'Bedroom', 'Render of a classic bedroom with a tufted green bed, drapes and a chandelier'),
  ('Residential/WhatsApp Image 2026-03-15 at 17.00.01.webp', 'bedroom', 'Bedroom', 'Bedroom with a low timber bed, white wardrobes and green curtains'),
  ('Residential/WhatsApp Image 2026-03-23 at 10.36.03.webp', 'bedroom', 'Bedroom', 'Render of a bedroom with a floral wall panel and pendant lights'),
  ('Residential/trashed-1784964730-IMG-20260624-WA0018.webp', 'bedroom', 'Bedroom', 'Render of a bedroom suite with a lattice headboard, a lounge and a folding screen'),
  ('Residential/trashed-1784964735-IMG-20260624-WA0016 (1).webp', 'bedroom', 'Bedroom', 'Render of a bedroom seen through an arch, timber ceiling beams and a sofa'),
  ('Residential/yashavi-room-03.webp', 'bedroom', 'Bedroom', 'Render of a bedroom with a painted tree panel and an arched window'),
  ('Residential/parents-room-03.webp', 'parents-room', "Parents' room", 'Render of a bedroom with a low timber bed and a pendant light'),
  ('Residential/parents-room-04.webp', 'parents-room', "Parents' room", 'Render of a bedroom with timber wardrobes, a dressing table and a TV wall'),
  ('Residential/room 3 dressing 3.webp', 'dressing-room', 'Dressing room', 'Render of a cane-panelled wardrobe beside a timber door'),
  ('Residential/WhatsApp Image 2026-03-16 at 15.54.15.webp', 'powder-room', 'Powder room', 'Render of a powder room with a round mirror and twin dark stone basins'),
]
CAT_FIX = {'lakeside-farm-house-01.webp': 'Hospitality', 'lakeside-farm-house-02.webp': 'Hospitality'}

def load(p): return cv2.imdecode(np.fromfile(p, dtype=np.uint8), cv2.IMREAD_COLOR)
def save(im, path):
    h, w = im.shape[:2]; s = min(1, MAX / max(w, h))
    if s < 1: im = cv2.resize(im, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA)
    ok, buf = cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 84]); buf.tofile(path)
    return im.shape[1], im.shape[0]

all_files = {os.path.relpath(os.path.join(d, f), SRC).replace(os.sep, '/') for d, _, fs in os.walk(SRC) for f in fs}
listed = {n[0] for n in NEW} | set(SKIP)
assert all_files == listed, (all_files - listed, listed - all_files)
assert not ({n[0] for n in NEW} & set(SKIP))

gal = open(GAL, encoding='utf-8').read()
used = set(re.findall(r'/gallery/([a-z0-9-]+-\d\d)\.webp', gal))
lines = []
for f, slug, label, alt in NEW:
    cat = f.split('/')[0]
    n = 1
    while '%s-%02d' % (slug, n) in used: n += 1
    name = '%s-%02d' % (slug, n); used.add(name)
    w, h = save(load(os.path.join(SRC, f)), os.path.join(OUT, name + '.webp'))
    lines.append("  { src: '/images/projects/gallery/%s.webp', w: %d, h: %d, alt: %s, label: %s, category: '%s' }, // webp\\%s"
                 % (name, w, h, '"' + alt.replace('"', '\\"') + '"', '"' + label + '"', cat, f.replace('/', '\\')))
for f, dest in REPLACE.items():
    print('replaced', dest, save(load(os.path.join(SRC, f)), os.path.join(ROOT, dest)))
for fn, cat in CAT_FIX.items():
    gal = re.sub(r"(%s', [^\n]*category: ')\w+'" % re.escape(fn), r"\g<1>%s'" % cat, gal)
marker = '\n];'
i = gal.rindex(marker)
gal = gal[:i] + "\n  // the client's folder webp/ (2026-12-09): scripts/projects-webp/add.py\n" + '\n'.join(lines) + gal[i:]
open(GAL, 'w', encoding='utf-8').write(gal)
print(len(lines), 'added')
