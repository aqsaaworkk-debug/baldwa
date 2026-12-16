'use client';
import { useEffect, useRef, useState } from 'react';
import { gsap, ScrollTrigger, useGSAP, relayout } from '@/lib/gsap';
import { prefersReducedMotion, useNearViewport } from '@/lib/dom';
import { HERO_FILM } from '@/lib/journey/film';

// Into the page (client, 2026-12-15, replacing the paper story and its "Welcome to Baldwa & Associates" sheet): the bridge
// from the hero film to Featured projects. It picks up on the film's last frame (the model, the sketched sheet and the
// pencil on the desk). The camera first moves in until the sheet fills the screen (no table in view), then moves down the
// sheet, which carries on below the frame and turns into the page (the almond page colour); Featured projects then comes up
// on that same page (client, 2026-12-15, after a screen recording and a screenshot of the sheet full screen: "after
// scrolling the same paper ... the feature projects also appear on that page"; a table corner, and then a move that kept
// the table beside the sheet in view, were not it).
//
// The picture is a still: the film's own last frame with the paper continued below it across the whole width (the pencil
// whole) and fading into the page colour, made by scripts/table-drop/make_table.py from the film's last frame (desktop) and
// the phone film's last frame (phones in portrait, the same choice as Journey.tsx). The camera is a view rectangle on the
// still: the film's framing (cover, centred), then the sheet (`sheet`: its left, top and width in frame px, inside its
// edges). One number drives it, the scroll into the section; a pure function, so scrolling back restores it. Once the sheet
// fills the screen and has held a moment, the stage stops being pinned and scrolls up with the page like ordinary content
// (client, 2026-12-16: the heading went up while the notebook stayed; now the pencil, the heading and the notebook pages move
// together). For that the stage is as tall as the paper still left below the view (set here, with the section's height and
// the notebook's overlap, --td-philo-mt, so the pages sit just under the heading). Lengths (--td-screens, --td-sheet) in table-drop.css. New file names whenever the pictures change: the
// site's images are cached for a day.
const STILLS = {
  desktop: { src: '/images/page/into-page-2.webp', page: null, w: 1680, h: 1420, frameX: 200, frameW: 1280, frameH: 720,
    sheet: { x: 0, y: 452, w: 1160 },
    // the heading on the sheet (still px; baselines): as in the client's image, a small "Our" left of the pencil, level
    // with it, and "Professional Services" right under its tip (380, 718 in the frame), across the paper. Sizes (client,
    // 2026-12-16): "Our" larger (was 52), "Professional Services" smaller (was 110, stretched to 1036); then both smaller and a
    // little higher, kept clear of the pencil's tip (same day; were 70 at 692 and 82 at 800)
    words: { x: 269, our: { y: 712, size: 60 }, lines: [{ text: 'Professional Services', y: 790 }], size: 70, width: 659 } },
  // phones: the sheet ends inside the frame, so a second still (page) with the paper carried on over the table below it
  // cross-fades in as the camera moves in: the sheet's edge dissolves and the paper goes on
  mobile: { src: '/images/page/into-page-mobile.webp', page: '/images/page/into-page-mobile-page.webp', w: 1320, h: 4920, frameX: 120, frameW: 1080, frameH: 1920,
    sheet: { x: 0, y: 1320, w: 985 },
    // phones: the same under the pencil (tip at 360, 1684 in the frame), on two lines to stay large
    words: { x: 180, our: { y: 1690, size: 84 }, // "Our" closer to "Professional" (client, 2026-12-16; was 1640)
    lines: [{ text: 'Professional', y: 1808 }, { text: 'Services', y: 1936 }], size: 98, width: 0 } },
} as const;
const FADE = .05; // screens: crossfade from the film's last frame (hides the film's scrub lag)
const GAP = .09; // screens: between the heading's last line and the notebook pages under it (client, 2026-12-16: was .04, then .06;
// the notebook's foot padding, philosophy.css, is .03 screens less to match, so the sections after it don't move)

const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

/* eslint-disable @next/next/no-img-element */
export default function TableDrop() {
  const root = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<'live' | 'still' | null>(null);
  const [kind, setKind] = useState<keyof typeof STILLS>('desktop');
  const near = useNearViewport(root, '2400px');

  useEffect(() => {
    setMode(prefersReducedMotion() ? 'still' : 'live');
    if (HERO_FILM?.srcMobile && HERO_FILM.mobileQuery && window.matchMedia(HERO_FILM.mobileQuery).matches) setKind('mobile');
  }, []);
  // the mode changes this section's height (table-drop.css): re-measure the triggers below
  useEffect(() => { if (mode) relayout(); }, [mode]);

  useGSAP(() => {
    if (mode !== 'live' || !root.current) return;
    const sec = root.current;
    const $ = gsap.utils.selector(sec);
    const stage = $('.td-stage')[0], cam = $('.td-cam')[0], page = $('.td-page')[0], words = $('.td-words')[0];
    const S = STILLS[kind];
    const css = getComputedStyle(sec);
    const screens = parseFloat(css.getPropertyValue('--td-screens')) || .55; // pinned this long (the sheet arrives, then holds)
    const sheetAt = parseFloat(css.getPropertyValue('--td-sheet')) || .4;
    const philo = sec.nextElementSibling as HTMLElement | null;
    let trigger: ScrollTrigger | null = null;
    let lift = 0; // px: wide screens, how far the sheet scrolls up before the hold so the whole notebook is in view

    // Before every refresh: the stage as tall as the paper below the sheet view (so it scrolls away like a page), the section
    // pinned for `screens`, and the notebook pulled up over it so its pages start GAP under the heading's last line. Wide
    // screens: the stage then stays put --td-open screens longer, while the notebook is pinned under the heading and its pages
    // open (Philosophy.tsx pins it over the same scroll), so the heading and the pages hold together and then move on together.
    // Where the pages would not fit under the heading (wide, short screens: the heading grows with the width; client,
    // 2026-12-16, a 1900 x 837 screenshot with the pages half cut off), the sheet first scrolls up by `lift` (--td-lift, read
    // by Philosophy.tsx), at most until "Our" reaches the header, so the heading is at the top and the pages whole below it.
    const size = () => {
      const vw = window.innerWidth, vh = window.innerHeight;
      const k = vw / S.sheet.w;
      const H = Math.max(vh, (S.h - S.sheet.y) * k);
      const paper = !!philo?.matches('.philo--paper');
      const open = paper && window.matchMedia('(min-width: 901px)').matches ? (parseFloat(css.getPropertyValue('--td-open')) || 0) * vh : 0;
      lift = 0;
      if (philo && paper) {
        const last = S.words.lines[S.words.lines.length - 1];
        const headFoot = (last.y + S.words.size * .25 - S.sheet.y) * k;
        const cards = philo.querySelector<HTMLElement>('.ph-cards');
        // the pages' place in the notebook section, as laid out without its pin: this runs at the start of every refresh,
        // before GSAP reverts the pins, and once the notebook's pin is over GSAP holds the pinned block a screen lower inside
        // its pin-spacer. Measuring the pages against the block, and the block's place by the spacer (which stays in the
        // flow), keeps it right; measured directly, a refresh while scrolled past the notebook (a resize, an image loading)
        // pulled the notebook and everything after it up by that screen, so this stage covered the Interactive layout.
        let into = 0;
        if (cards) {
          const block = philo.querySelector<HTMLElement>('.philo-in');
          const spacer = block?.parentElement?.classList.contains('pin-spacer') ? block.parentElement : block;
          into = block && spacer
            ? cards.getBoundingClientRect().top - block.getBoundingClientRect().top + spacer.getBoundingClientRect().top - philo.getBoundingClientRect().top
            : cards.getBoundingClientRect().top - philo.getBoundingClientRect().top;
        }
        if (open && cards) {
          const ourTop = (S.words.our.y - S.words.our.size * .8 - S.sheet.y) * k;
          const head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--head')) || 72;
          const need = headFoot + GAP * vh + cards.offsetHeight + .04 * vh - vh; // the pages' foot past the screen's
          lift = Math.round(Math.max(0, Math.min(need, ourTop - head)));
        }
        sec.parentElement?.style.setProperty('--td-philo-mt', `${Math.round(headFoot + GAP * vh - into - H - open - lift)}px`);
      }
      sec.style.setProperty('--td-lift', `${lift}`);
      stage.style.height = `${H}px`;
      sec.style.height = `${screens * vh + lift + open + H}px`;
    };

    const paint = () => {
      const vw = window.innerWidth, vh = window.innerHeight;
      const into = trigger ? window.scrollY - trigger.start : -sec.getBoundingClientRect().top;
      const u = Math.min(screens, Math.max(0, into / vh));
      // the film's framing (object-fit: cover, centred) -> the sheet filling the screen, where it stays
      const ar = vh / vw;
      const s0 = Math.max(vw / S.frameW, vh / S.frameH);
      const w0 = vw / s0;
      const v0 = [S.frameX + (S.frameW - w0) / 2, (S.frameH - w0 * ar) / 2, w0];
      const v1 = [S.frameX + S.sheet.x, S.sheet.y, S.sheet.w];
      const tA = smooth((u - FADE) / (sheetAt - FADE));
      const [vx, vy, vwS] = v0.map((v, i) => v + (v1[i] - v) * tA);
      const k = vw / vwS;
      // then, wide screens, up with the scroll by `lift` (the notebook scrolls with it), before the hold
      const up = Math.min(lift, Math.max(0, into - screens * vh));
      gsap.set(cam, { width: S.w, height: S.h, x: -vx * k, y: -vy * k - up, scale: k, transformOrigin: '0 0' });
      gsap.set(stage, { autoAlpha: Math.min(1, u / FADE) });
      if (page) gsap.set(page, { opacity: smooth((u - FADE) / (sheetAt - FADE)) });
      // the heading shows on the sheet as the camera arrives on it
      gsap.set(words, { opacity: smooth((u - sheetAt + .15) / .15) });
    };

    ScrollTrigger.addEventListener('refreshInit', size);
    size();
    trigger = ScrollTrigger.create({
      trigger: sec, start: 'top top', end: () => `+=${screens * window.innerHeight + lift}`, invalidateOnRefresh: true,
      onUpdate: paint, onToggle: paint, onRefresh: paint,
    });
    paint();
    relayout();
    return () => {
      trigger?.kill();
      ScrollTrigger.removeEventListener('refreshInit', size);
      stage.style.height = sec.style.height = '';
      sec.style.removeProperty('--td-lift');
      sec.parentElement?.style.removeProperty('--td-philo-mt');
    };
  }, { scope: root, dependencies: [mode, kind] });

  const W = STILLS[kind];
  return (
    <section ref={root} className={`td${mode === 'still' ? ' td-still' : ''}`} aria-hidden="true">
      <div className="td-stage">
        <div className="td-cam">
          {/* the picture loads once the section is within a few screens */}
          <img className="td-img" src={near && mode === 'live' ? STILLS[kind].src : undefined} alt="" decoding="async" />
          {/* "Our Professional Services" written on the sheet under the pencil (client, 2026-12-15, after an image; the site's
              font and navy). It moves with the paper. The services section after this one carries the heading for screen
              readers (Philosophy variant="paper"). */}
          <svg className="td-words" viewBox={`0 0 ${W.w} ${W.h}`} width={W.w} height={W.h}>
            <text x={W.words.x} y={W.words.our.y} fontSize={W.words.our.size}>Our</text>
            {W.words.lines.map((l) => (
              <text key={l.text} x={W.words.x} y={l.y} fontSize={W.words.size}
                {...(W.words.width ? { textLength: W.words.width, lengthAdjust: 'spacing' } : {})}>{l.text}</text>
            ))}
          </svg>
          {STILLS[kind].page && <img className="td-img td-page" src={near && mode === 'live' ? STILLS[kind].page ?? undefined : undefined} alt="" decoding="async" />}
        </div>
      </div>
    </section>
  );
}
