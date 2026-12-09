'use client';
import { useEffect, useRef, useState } from 'react';
import { gsap, useGSAP } from '@/lib/gsap';
import { prefersReducedMotion, useNearViewport } from '@/lib/dom';
import { REAL_WORK, REAL_WORK_VIDEO } from '@/data/realwork';

// Real work (client, 2026-11-23; full width 2026-11-24): an eyebrow and "Real work" heading styled like the other sections, then the site film and the site photos together in one compact grid.
// The film is the large tile; the photos sit beside and under it. The studio introduction (HomeIntro) that used to sit
// beside the founder photo was taken out on request; it will be placed elsewhere later.

// Photos after the first two run three to a row. A short last row (one or two photos left) goes under the grid as a strip
// of its own, the full width, each photo whole at its own shape (client, 2026-12-07: the two last photos were cut when
// widened to fill the row); on small screens they stack, full width. In the grid, on small screens (two columns), an odd
// last photo goes full width.
const SHORT = (REAL_WORK.length - 2) % 3;
const GRID = SHORT ? REAL_WORK.slice(0, -SHORT) : REAL_WORK;
const LAST = SHORT ? REAL_WORK.slice(-SHORT) : [];
const oddLast = (i: number) => (GRID.length % 2 === 1 && i === GRID.length - 1 ? ' rw-odd-last' : '');

/* eslint-disable @next/next/no-img-element */
export default function RealWork() {
  const root = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const near = useNearViewport(root);
  // phones get the lighter copy of the film (picked before it loads: the video only loads once the section is near)
  const [src, setSrc] = useState(REAL_WORK_VIDEO.src);
  useEffect(() => { if (matchMedia(REAL_WORK_VIDEO.mobileQuery).matches) setSrc(REAL_WORK_VIDEO.srcMobile); }, []);

  // The film and its poster load only once the section is close (a poster in the markup was fetched at page open, competing
  // with the hero; performance, 2026-12-09), and it plays only while on screen (muted, looping).
  useGSAP(() => {
    const v = video.current;
    if (!near || !v) return;
    if (prefersReducedMotion()) { v.controls = true; v.preload = 'metadata'; v.load(); return; } // poster + controls, no autoplay
    v.preload = 'auto';
    v.load();
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => { }); else v.pause(); }, { threshold: .15 });
    io.observe(v);
    return () => { io.disconnect(); v.pause(); };
  }, { scope: root, dependencies: [near] });

  // Each tile opens from the bottom as it comes into view; the photo or film drifts slightly inside its frame.
  useGSAP(() => {
    if (!near || prefersReducedMotion()) return;
    const mm = gsap.matchMedia();
    mm.add('(min-width: 0px)', () => {
      gsap.utils.toArray<HTMLElement>('.rw-frame').forEach((f, i) => {
        gsap.fromTo(f, { clipPath: 'inset(100% 0% 0% 0% round 18px)' }, {
          clipPath: 'inset(0% 0% 0% 0% round 18px)', duration: 1.3, ease: 'expo.out', delay: (i % 3) * .08,
          scrollTrigger: { trigger: f, start: 'top 90%', once: true },
        });
        const media = f.querySelector('img, video');
        // the last row's photos are shown whole: no drift
        if (media && !f.closest('.rw-last')) gsap.fromTo(media, { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: f, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
    });
    return () => mm.revert();
  }, { scope: root, dependencies: [near] });

  return (
    <section id="real-work" className="rw gut" ref={root} aria-labelledby="rw-title">
      {/* Faded line sketch (client, 2026-11-24) filling the gap between Process and this section; it sits behind everything */}
      <img className="rw-sketch" src="/images/process-to-site-sketch.webp" alt="" aria-hidden="true" width={1737} height={441} loading="lazy" decoding="async" />
      <div className="rw-head rv">
        <h2 className="eyebrow sec-label" id="rw-title">On site</h2>
      </div>
      <div className="rw-grid">
        <figure className="rw-item rw-film">
          <div className="rw-frame">
            <video ref={video} src={src} poster={near ? REAL_WORK_VIDEO.poster : undefined} muted loop playsInline preload="none"
              onError={() => { if (src !== REAL_WORK_VIDEO.src) setSrc(REAL_WORK_VIDEO.src); }}
              aria-label={REAL_WORK_VIDEO.label} />
          </div>
        </figure>
        {GRID.map((it, i) => (
          <figure key={it.src ?? i} className={`rw-item rw-photo rw-photo-${i + 1}${oddLast(i)}`}>
            <div className={`rw-frame${it.src ? '' : ' empty'}`}>
              {it.src
                ? <img src={it.src} alt={it.alt} loading="lazy" decoding="async" style={it.focus ? { objectPosition: it.focus } : undefined} />
                : <span className="rw-ph" aria-hidden="true">Photo · {it.kind}</span>}
            </div>
          </figure>
        ))}
      </div>
      {LAST.length > 0 && (
        <div className="rw-last">
          {LAST.map((it, i) => {
            const r = it.w && it.h ? it.w / it.h : 16 / 9;
            return (
              <figure key={it.src ?? i} className="rw-item rw-photo" style={{ flexGrow: r, aspectRatio: r }}>
                <div className="rw-frame">
                  {it.src && <img src={it.src} alt={it.alt} loading="lazy" decoding="async" width={it.w} height={it.h} />}
                </div>
              </figure>
            );
          })}
        </div>
      )}
    </section>
  );
}
