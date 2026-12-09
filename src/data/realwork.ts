// "Real work" section (RealWork.tsx): client-supplied photos from active sites and the project team, plus the site film.
// Order = grid order: the film is the large tile, photos 1 and 2 stack beside it, the rest run three to a row below
// (RealWork.tsx widens the photos of a short last row so the grid ends square).
// kind: short label (alt text context, and the placeholder when a photo is missing) · focus: object-position for the crop ·
// w, h: the photo's size (a short last row shows its photos whole, each at its own shape: RealWork.tsx).

export type RealWorkItem = {
  kind: string;
  src: string | null;
  alt: string;
  focus?: string;
  w?: number;
  h?: number;
};

// Site film (client, 2026-12-09, replacing DJI_0608 / real-work-dji.webm, whose file stays in the folder): the client's
// DJI_0189.webm as supplied, not re-encoded: a drone starting over the team on a slab pour and pulling back over the
// town to the building frames among trees, VP9 3840 x 2160, 59.94 fps, 17 s, no audio, 53 MB. Poster: its first frame, 1280 px.
export const REAL_WORK_VIDEO = {
  src: '/videos/real-work-dji-0189.webm',
  // phones (2026-12-09, quick mobile speed pass): a 1280 x 720, 30 fps H.264 copy of the same film (12 MB instead of 53; the
  // 4K VP9 original made phones stutter while it played). Chosen before anything loads; the original is the fallback.
  srcMobile: '/videos/real-work-dji-0189-mobile.mp4', mobileQuery: '(max-width: 900px)',
  poster: '/images/realwork/real-work-dji-0189-poster.webp',
  label: 'Drone film over the project team on a slab pour, pulling back to the building frames and the town around them',
};

export const REAL_WORK: RealWorkItem[] = [
  { kind: 'Construction', src: '/images/realwork/virtual-binz-site-01.webp', alt: 'Construction team working across a reinforced concrete slab at the Virtual Binz site' },
  { kind: 'On site', src: '/images/realwork/virtual-binz-site-02.webp', alt: 'Site coordination beside workers pouring a reinforced concrete slab at Virtual Binz' },
  { kind: 'Site supervision', src: '/images/realwork/site-supervision.webp', alt: 'Site supervisor in a hard hat and safety vest in front of a building under construction', focus: '50% 46%' },
  { kind: 'Project team', src: '/images/realwork/project-team-site.webp', alt: 'Five members of the project team standing together on an active construction site' },
  { kind: 'Construction', src: '/images/realwork/gattani-residence-site.webp', alt: 'Construction crew placing and levelling concrete across the reinforced slab at Gattani Residence' },
  // client, 2026-11-24 (the raft foundation, bedroom render and basement raft were taken off on request, 2026-12-02; their files stay in the folder)
  { kind: 'Slab pour', src: '/images/realwork/slab-pour-drone.webp', alt: 'Drone view of a crew pouring and spreading concrete over a reinforced slab, with column bars standing up through it', w: 1200, h: 675 },
  { kind: 'Structure', src: '/images/realwork/residence-structure.webp', alt: 'Residence under construction with brick walls, concrete columns and wide cantilevered roof slabs, upper floors still shuttered', w: 1200, h: 800 },
];
