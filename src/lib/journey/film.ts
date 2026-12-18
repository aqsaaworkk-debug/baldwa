// Film version of the opening, staged after the reference reel (reference videos/sky.mp4):
// a hero title over clouds, a fast dive through the clouds, then one continuous drone glide
// (forward, tilting down so the horizon leaves the top of the frame, a slight turn).
// Same rule as the 3D journey: everything is a pure function of journey.p.
//
//   hero   title over the first frame of clip A (clouds)
//   part   fast: the title goes, clip A runs its cloud dispersal
//   drone  the camera move over the land (transforms on clip A, see droneAt), then a push-in
//          and dissolve to clip B (no clouds in between)
//   site   clip B, whole (the plot by the road, the founder walks in, the blueprint rises)
import { clamp, lerp, range } from './stages';

// The client's full hero film: one clip, scrubbed by scroll across the whole opening (title over its first frames).
// Put the file in public/videos and set it here, e.g. { src: '/videos/hero.mp4', screens: 4 } (screens = scroll length).
// While it is null, the two-clip opening below is used. Encode it with frequent keyframes so scrubbing stays smooth.
// Client hero film (client, 2026-11-27: "BALDWA HERO VIDEO (online-video-cutter.com) (1).webm", replacing "BALDWA VIDEO (1).mp4"):
// the same film cut down to 15.8 s: the original played at double speed up to the finished resort (its 0-30.4 s), the aerials
// left out, then the desk (the model and a sketched sheet with a pencil). Re-encoded for scrubbing: 1280 px, 30 fps, a keyframe
// every 10 frames, no audio, faststart, ~4.5 Mbit/s (twice the action per second of the old film). The name "NISHIT" is
// printed on the back of the engineer's hard hat, low on the shell just above the brim, on every frame the hat is seen
// (client, 2026-12-17: hero-2.mp4, made by scripts/hero-nishit/desktop.py from the clean cut; before, hero.mp4, the name sat
// high on the crown, floated, and was missing in the cross-fade and as the man walked away). hero-3.mp4 since 2026-12-18
// (client: the name still moved on the hat as he walked): it follows the hat's tracked position frame by frame, no longer
// smoothed (`win` in desktop.py). Burned into the video, not
// overlaid on the page. poster = its first frame. screens: scroll length; fewer screens play it faster (8 since 2026-11-27, the same pace
// per scene as the previous film's 11; it was 15 at first, then 11 on 2026-11-26: "a little faster, less hero scroll").
// Phones in portrait (client, 2026-12-02) get their own film instead: srcMobile, the client's portrait cut
// ("Drone_shot_of_hotel_construction_c60e3202_1080p", 1080 x 1920, 24 fps, 7.9 s) with the generator's diamond mark (bottom
// right) blurred out, re-encoded for scrubbing (keyframe every 8 frames, no audio, faststart). Chosen once before anything
// downloads (mobileQuery), so a phone fetches only that file; the desktop film is the fallback if it fails. Same scroll
// length and cloud timing; the paper scene after it (HeroZoom) is the desktop one, unchanged. "NISHIT" on the back of the hard
// hat, like the desktop film (client, 2026-12-12): hero-mobile-3.mp4, made by scripts/hero-mobile-nishit/, encoded at a
// higher quality the same day (client: "too degraded" on phones; 15.8 MB); redone like the desktop film on 2026-12-17
// (hero-mobile-4.mp4). New names, so browsers that kept an older file for a day get this one.
export const HERO_FILM = {
  src: '/videos/hero-3.mp4', poster: '/images/hero-poster.webp', screens: 5.5, // 8 until 2026-12-09 (client: "reduce scroll time")
  srcMobile: '/videos/hero-mobile-4.mp4', mobileQuery: '(max-width: 900px) and (orientation: portrait)',
} as { src: string; poster: string; screens: number; srcMobile?: string; mobileQuery?: string } | null;

// Cloud opening of the hero film (client, 2026-11-23: "cloud dispersal on scroll like before", i.e. like the earlier film,
// which opened fully clouded and parted as you scrolled). Photo clouds cover the first frame and part on scroll while the film
// dives through its own clouds. All in master progress p; the film's first `cloudTime` seconds (sky, clouds, the dive to the
// land) are spread over the first `film` of p so they aren't over in a flick, the rest plays on evenly.
// cloudTime 1.5 since 2026-11-27 (the cut film runs at double speed; it was 3 s in the old one).
export const HERO_CLOUDS = { part: [.02, .17], film: .2, cloudTime: 1.5 } as const;

export const CLIPS = {
  a: { src: '/video/opening-clouds.mp4', from: 13, to: 20 },  // client clip gemini_generated_video_9366a321, first 13 s unused
  b: { src: '/video/opening-site.mp4', from: 0, to: 10 },     // client clip gemini_generated_video_e0871e65, whole
};

const SEGMENTS = [
  { id: 'hero', screens: .6 },
  { id: 'part', screens: .55 },
  { id: 'drone', screens: 1.7 },
  { id: 'site', screens: 3.2 },
] as const;

export type FilmStage = (typeof SEGMENTS)[number]['id'];

export const FILM_SCREENS = SEGMENTS.reduce((n, s) => n + s.screens, 0);

const SPAN = {} as Record<FilmStage, [number, number]>;
{
  let acc = 0;
  for (const s of SEGMENTS) { SPAN[s.id] = [acc / FILM_SCREENS, (acc + s.screens) / FILM_SCREENS]; acc += s.screens; }
}
export const filmAt = (id: FilmStage, t = 0) => lerp(SPAN[id][0], SPAN[id][1], t);
export const filmT = (id: FilmStage, p: number) => range(p, SPAN[id][0], SPAN[id][1]);

// Stage-local timings
export const PART = { title: [0, .3], clouds: [0, .75], clipTo: 16 };  // clip A reaches 0:16 (sky clear) as the part ends
export const JOIN = { push: [.72, 1], cover: [.8, 1], swap: filmAt('site', 0), clear: [0, .14], settle: [0, .3] };
// push / cover: 'drone'-local, the camera pushes in and clip B dissolves in over clip A; settle: 'site'-local, B eases forward

const easeInOut = (t: number) => { const x = clamp(t); return -(Math.cos(Math.PI * x) - 1) / 2; };

// The drone move, as transforms on clip A. Zooming in about a point low in the frame pushes the
// horizon (a third of the way down) up and out of the top, which reads as the camera tilting
// down while it glides forward; the turn and the sideways drift are small, as in the reference.
export const DRONE = { scale: .55, origin: '50% 85%', turn: 3, drift: -2.5 };
export function droneAt(p: number) {
  const t = easeInOut(range(filmT('drone', p), 0, .9)), push = range(filmT('drone', p), JOIN.push[0], JOIN.push[1]);
  return { scale: 1 + DRONE.scale * t + .4 * push * push, rotation: DRONE.turn * t, xPercent: DRONE.drift * t };
}

export function clipTimes(p: number) {
  const part = filmT('part', p), drone = filmT('drone', p), site = filmT('site', p);
  return {
    a: part < 1 ? lerp(CLIPS.a.from, PART.clipTo, part) : lerp(PART.clipTo, CLIPS.a.to, range(drone, 0, .9)),
    b: lerp(CLIPS.b.from, CLIPS.b.to, site),
    showB: p >= JOIN.swap,
  };
}

// The first chapter is the hero title itself (no card in film mode, see journey.css).
export const FILM_CHAPTERS = [
  { id: 'sky', label: 'Sky', kicker: 'Baldwa & Associates', title: 'Architecture and interior design solutions', detail: 'Architecture, BIM engineering and interior design.', show: [0, filmAt('part', .25)], goto: 0 },
  { id: 'site', label: 'Site', kicker: 'Baldwa & Associates · Udaipur', title: 'Architecture, BIM engineering and interior design', detail: 'A cross-functional architecture and design organisation based in Udaipur, Rajasthan.', show: [filmAt('site', .12), filmAt('site', .3)], goto: filmAt('site', .1) },
] as const;
