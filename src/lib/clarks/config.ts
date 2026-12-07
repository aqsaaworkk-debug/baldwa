// Clarks Udaipur pencil film (/clarks): every timing, colour and asset in one place.
// The film is a pure function of its time t (0..DURATION): the GSAP timeline is seeked, the camera is a spline of t.

export const FPS = 60;
export const DURATION = 40;
export const SIZE = { w: 1920, h: 1080 };

// Paper and graphite (sRGB; three converts them). The graphite is the film's only colour outside the site palette: the brief asks for black pencil.
// `/clarks?home` renders the homepage cut (public/videos/clarks-film.mp4, FeaturedFilm.tsx): drawn on the lifted sheet's
// paper (--plan, so it carries straight on from the hero zoom-out) and without the vignette (it fills the screen there).
export const HOME_CUT = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('home');
export const PAPER = HOME_CUT ? '#FBFAFB' : '#F2EDE7'; // --plan for the homepage cut, else the site's almond (--paper)
export const VIGNETTE = HOME_CUT ? 0 : 0.09;
export const INK = '#2B2A28';

// Chapter marks on the scrubber. 0-15 s follow the brief; the interiors, then the construction photo and the completed
// resort at the end, were added on request (client, 2026-12-02).
export const CHAPTERS = [
  { t: 0, label: 'Plan' },
  { t: 3, label: 'Structure' },
  { t: 6, label: 'Assembly' },
  { t: 9, label: 'Detail' },
  { t: 12, label: 'Orbit' },
  { t: 15, label: 'Into the room' },
  { t: 22.2, label: 'Lounge' },
  { t: 27.5, label: 'Model' },
  { t: 29.6, label: 'Construction' },
  { t: 35.2, label: 'Completed' },
] as const;

// Image shots, in the order they appear (client images; the colour files and their pencil sketches are made by
// scripts/clarks/interiors.py). pan: -1 shows the bottom of the image, 1 the top (when it is cropped to the frame).
// sketch: false washes the colour straight in over the shot before it, with no pencil stage (the completed resort over the
// construction photo, client 2026-12-02).
export const SLIDES = [
  { key: 'bedroom', aspect: 2400 / 1600, pan: [0, 0], sketch: true },
  { key: 'lounge', aspect: 2400 / 1920, pan: [0.6, -0.15], sketch: true },
  { key: 'construction', aspect: 1536 / 1024, pan: [0.1, -0.35], sketch: true },
  { key: 'completed', aspect: 1536 / 1024, pan: [-0.2, -0.3], sketch: false },
] as const;
export const slideFiles = (key: string) => ({ sketch: `/images/clarks/${key}-sketch.webp`, color: `/images/clarks/${key}.webp` });

// Camera keys: azimuth (deg, 0 = from the front, +z), elevation (deg), distance (m), target, vertical fov.
// Track A runs the exterior and the push into the middle block's L1 window; track B is the shot of the model after the
// rooms, from the front left like the construction and completed images that follow it.
export type CamKey = { t: number; az: number; el: number; d: number; tx: number; ty: number; tz: number; fov: number };
const k = (t: number, az: number, el: number, d: number, tx: number, ty: number, tz: number, fov = 20): CamKey => ({ t, az, el, d, tx, ty, tz, fov });
export const CAM_A: CamKey[] = [
  k(0, -12, 64, 215, 4, 0, 3),
  k(3, -18, 57, 198, 2, 1, -1),
  k(6, -26, 34, 172, -2, 6, -6),
  k(9, -32, 25, 152, -4, 8, -6),
  k(12, -38, 19, 132, -5, 8, -7),
  k(13.5, -14, 17, 134, -2, 8.5, -7),
  k(15, 14, 15, 138, 0, 9.5, -7),
  k(16, 7, 9, 58, 0, 10.8, -8),
  k(17, 0, 2, 4, 0, 11.2, -8.4, 26),
];
export const CAM_B: CamKey[] = [
  k(27.5, -46, 15, 150, 3, 7, -6),
  k(30.2, -38, 12, 128, 3, 8, -6),
];
export const CAM_SPLIT = 27.5;
