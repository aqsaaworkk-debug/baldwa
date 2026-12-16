'use client';
import { useRef, type CSSProperties, type ReactNode } from 'react';
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap';
import { prefersReducedMotion } from '@/lib/dom';
import { BARS, PIECES, RAYS, SUN, SUN_D, Word } from './Logo';

// The logo in depth in the homepage footer's empty middle (client, 2026-12-16: "show it in depth like the space video
// before", the sun film that sat there faded into the navy; a first, larger blueprint version with a grid, points and bright
// gold was "not premium" and too big). The mark is drawn in light, not in its own colours: the triangle in soft almond tones,
// the inner triangle a faint warm tint, the sun a low glowing orb with a soft halo, a few faint specks of dust around it.
// Its parts sit on separate layers at different depths (CSS 3D, each layer scaled so that at rest they line up exactly into
// the logo), so the mark turns slightly with the pointer and drifts slowly, and the layers part like objects in space.
// When the footer comes into view (client, 2026-12-16: assembled from the sun, not rising from below): the half sun opens on
// the horizon, its rays open, the inner triangle grows out of it, the slanted lines slide up their slopes into place one by one,
// the bars and BALDWA open out from the centre, and a light passes across the triangle (again
// every few seconds while the footer is in view). Replays each time the footer comes back into view. Reduced motion or no
// script: the mark, still and flat. Decorative (the footer's own logo is the link and carries the name).

const VB = { x: 258, y: 66, w: 862, h: 980 };
const P = 1600; // perspective (px); keep in step with .fm-cam in footer.css
// layers back to front, with their depth (px towards the viewer)
const LAYERS = [
  { key: 'outer', z: 0 },
  { key: 'strips', z: 34 },
  { key: 'core', z: 62 },
  { key: 'sun', z: 92 },
  { key: 'word', z: 46 },
] as const;
const OUTER = ['m-a', 'm-d'], STRIPS = ['m-b', 'm-c', 'm-e', 'm-f'];
const SLANTS = ['m-c', 'm-f', 'm-b', 'm-e', 'm-a', 'm-d']; // the slanted lines in the order they come in
const LEFT = ['m-a', 'm-b', 'm-c'];
const SLIDE = { x: 78, y: 140 }; // how far down its slope each line starts (the sides' slope, 397 : 713)
const SHEEN_W = 260; // the passing light's band (viewBox units)

// a few faint specks at different depths around the mark (fixed, so server and client agree)
const DUST = Array.from({ length: 26 }, (_, i) => {
  const r = (n: number) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
  return { x: -35 + r(1) * 170, y: -20 + r(2) * 140, z: -420 + r(3) * 560, s: 1.4 + r(4) * 2, o: .14 + r(5) * .34 };
});

function Sheen({ id }: { id: string }) {
  return (
    <linearGradient id={id} className="fm-sheen" gradientUnits="userSpaceOnUse" x1={VB.x - SHEEN_W * 2} y1={0} x2={VB.x - SHEEN_W} y2={110}>
      <stop offset="0" stopColor="#fff6e6" stopOpacity="0" />
      <stop offset=".5" stopColor="#fff6e6" stopOpacity=".55" />
      <stop offset="1" stopColor="#fff6e6" stopOpacity="0" />
    </linearGradient>
  );
}

function Layer({ k, children }: { k: string; children: ReactNode }) {
  return (
    <svg className={`fm-l fm-l-${k}`} viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`} xmlns="http://www.w3.org/2000/svg" focusable="false">
      {children}
    </svg>
  );
}

export default function FooterMark() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const el = root.current;
    if (!el || prefersReducedMotion()) return;
    const q = gsap.utils.selector(el);
    const foot = el.closest('footer') ?? el;
    const layers = LAYERS.map((l) => ({ ...l, el: q(`.fm-l-${l.key}`)[0] }));

    // starting states, set before the timeline is built; at rest each layer's scale cancels its depth
    layers.forEach((l) => gsap.set(l.el, { z: l.z, scale: (P - l.z) / P, transformOrigin: '50% 50%' }));
    gsap.set(q('.fm-glow'), { opacity: 0, scale: .7 });
    gsap.set(q('.fm-dust'), { opacity: 0 });
    gsap.set(q('.fm-sun-disc'), { scale: 0, svgOrigin: `${SUN.cx} ${SUN.cy}` });
    gsap.set(q('.fm-pc-m-g'), { scale: 0, opacity: 0, svgOrigin: `${SUN.cx} ${SUN.cy}` });
    // each slanted line starts further down its own slope, outside its place
    SLANTS.forEach((c) => gsap.set(q(`.fm-pc-${c}`), { x: (LEFT.includes(c) ? -1 : 1) * SLIDE.x, y: SLIDE.y, opacity: 0 }));
    gsap.set(q('.fm-ray'), { scale: 0, opacity: 0, svgOrigin: `${SUN.cx} ${SUN.cy}` });
    gsap.set(q('.fm-bar'), { scaleX: 0, svgOrigin: `${SUN.cx} ${BARS[0].y}` });
    gsap.set(q('.fm-open'), { attr: { x: SUN.cx, width: 0 } });

    const sheens = q('.fm-sheen');
    const band = { x: VB.x - SHEEN_W * 2 };
    const drawSheen = () => sheens.forEach((g) => {
      g.setAttribute('x1', String(band.x)); g.setAttribute('x2', String(band.x + SHEEN_W));
    });
    const sweep = () => gsap.fromTo(band, { x: VB.x - SHEEN_W * 2 }, { x: VB.x + VB.w + SHEEN_W, duration: 2.4, ease: 'power2.inOut', onUpdate: drawSheen, immediateRender: false });

    // after the entrance: the slow drift and a light passing every few seconds, only while the footer is in view
    const float = gsap.timeline({ paused: true, repeat: -1, yoyo: true, defaults: { ease: 'sine.inOut' } })
      .to(q('.fm-rig'), { rotationY: 5, rotationX: -2.5, y: -6, duration: 6 });
    const glowBreath = gsap.to(q('.fm-glow'), { opacity: .7, duration: 4.5, ease: 'sine.inOut', repeat: -1, yoyo: true, paused: true });
    const sheenLoop = gsap.timeline({ paused: true, repeat: -1, repeatDelay: 5.5, delay: 4 }).add(sweep());
    const ambient = [float, glowBreath, sheenLoop];

    const tl = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } })
      .to(q('.fm-glow'), { opacity: 1, scale: 1, duration: 3, ease: 'power2.out' }, 0)
      .to(q('.fm-dust'), { opacity: (i: number) => DUST[i].o, duration: 2.4, ease: 'power1.out', stagger: { each: .04, from: 'random' } }, .1)
      // the half sun opens on the horizon and its rays fan out (client, 2026-12-16)
      .to(q('.fm-sun-disc'), { scale: 1, duration: 1.3 }, .15)
      .to(q('.fm-ray'), { scale: 1, opacity: 1, duration: 1.4, stagger: { each: .06, from: 'center' } }, .9)
      // the inner triangle grows out of the sun, then the slanted lines slide up their slopes into place one by one,
      // inner to outer, left and right in turn
      .to(q('.fm-pc-m-g'), { scale: 1, opacity: 1, duration: 1.3 }, 1.05)
      .to(SLANTS.map((c) => q(`.fm-pc-${c}`)[0]), { x: 0, y: 0, opacity: 1, duration: .9, ease: 'power3.out', stagger: .13 }, 1.2);
    tl
      // the bars and the name open out from the centre
      .to(q('.fm-bar'), { scaleX: 1, duration: 1.6 }, 1.6)
      .to(q('.fm-open'), { attr: { x: BARS[1].x, width: BARS[1].w }, duration: 1.7 }, 1.8)
      // a light passes across the triangle, then the slow drift begins
      .add(sweep(), 2.3)
      .add(() => ambient.forEach((a) => a.restart(true)), 3.4);

    // the pointer turns the mark a little, so its layers part in depth
    const turnY = gsap.quickTo(q('.fm-turn'), 'rotationY', { duration: 1.4, ease: 'power3.out' });
    const turnX = gsap.quickTo(q('.fm-turn'), 'rotationX', { duration: 1.4, ease: 'power3.out' });
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const r = el.getBoundingClientRect();
      turnY(gsap.utils.clamp(-1, 1, (e.clientX - (r.left + r.width / 2)) / (innerWidth / 2)) * 10);
      turnX(gsap.utils.clamp(-1, 1, (e.clientY - (r.top + r.height / 2)) / (innerHeight / 2)) * -7);
    };
    const onLeave = () => { turnY(0); turnX(0); };
    foot.addEventListener('pointermove', onMove as EventListener);
    foot.addEventListener('pointerleave', onLeave);

    // phones (client, 2026-12-16): the mark sits at the top of the footer, so it plays when it is well in view itself
    const phone = window.matchMedia('(max-width: 760px)').matches;
    const st = ScrollTrigger.create({
      ...(phone ? { trigger: el, start: 'top 75%' } : { trigger: foot, start: 'top 45%' }),
      onEnter: () => tl.restart(),
      onLeaveBack: () => { tl.pause(0); ambient.forEach((a) => a.pause(0)); band.x = VB.x - SHEEN_W * 2; drawSheen(); },
    });
    // the ambient motion runs only while the footer is on screen
    const vis = ScrollTrigger.create({
      trigger: foot, start: 'top bottom', end: 'bottom top',
      onToggle: (s) => { if (tl.progress() < 1) return; ambient.forEach((a) => (s.isActive ? a.resume() : a.pause())); },
    });
    return () => {
      st.kill(); vis.kill(); tl.kill(); ambient.forEach((a) => a.kill());
      foot.removeEventListener('pointermove', onMove as EventListener);
      foot.removeEventListener('pointerleave', onLeave);
    };
  }, { scope: root });

  const pieces = (names: string[], sheen: string) => PIECES.filter((p) => names.includes(p.c)).map((p) => (
    <g key={p.c} className={`fm-pc fm-pc-${p.c}`}>
      <path className="fm-piece" d={p.d} />
      <path d={p.d} fill={`url(#${sheen})`} />
    </g>
  ));

  return (
    <div ref={root} className="foot-mark" aria-hidden="true">
      <div className="fm-glow" />
      <div className="fm-cam">
        <div className="fm-turn">
          <div className="fm-rig">
            {DUST.map((d, i) => (
              <span key={i} className="fm-dust"
                style={{ left: `${d.x.toFixed(1)}%`, top: `${d.y.toFixed(1)}%`, width: `${d.s.toFixed(1)}px`, height: `${d.s.toFixed(1)}px`, '--o': d.o.toFixed(2), transform: `translateZ(${d.z.toFixed(0)}px)` } as CSSProperties} />
            ))}
            <Layer k="outer">
              <defs>
                <linearGradient id="fm-tone" gradientUnits="userSpaceOnUse" x1="0" y1={VB.y + 20} x2="0" y2={SUN.cy}>
                  <stop offset="0" stopColor="#f2ede7" stopOpacity=".44" />
                  <stop offset="1" stopColor="#f2ede7" stopOpacity=".1" />
                </linearGradient>
                <Sheen id="fm-sh0" />
              </defs>
              {pieces(OUTER, 'fm-sh0')}
            </Layer>
            <Layer k="strips">
              <defs><Sheen id="fm-sh1" /></defs>
              {pieces(STRIPS, 'fm-sh1')}
            </Layer>
            <Layer k="core">
              <defs>
                <linearGradient id="fm-warm" gradientUnits="userSpaceOnUse" x1="0" y1="485" x2="0" y2={SUN.cy}>
                  <stop offset="0" stopColor="#f4b251" stopOpacity=".42" />
                  <stop offset="1" stopColor="#f4b251" stopOpacity=".1" />
                </linearGradient>
                <Sheen id="fm-sh2" />
              </defs>
              {PIECES.filter((p) => p.c === 'm-g').map((p) => (
                <g key={p.c} className={`fm-pc fm-pc-${p.c}`}><path d={p.d} fill="url(#fm-warm)" /><path d={p.d} fill="url(#fm-sh2)" /></g>
              ))}
            </Layer>
            <Layer k="sun">
              <defs>
                <radialGradient id="fm-orb" gradientUnits="userSpaceOnUse" cx={SUN.cx} cy={SUN.cy - 18} r={SUN.r + 10}>
                  <stop offset="0" stopColor="#fff1d6" />
                  <stop offset=".55" stopColor="#f6c674" />
                  <stop offset="1" stopColor="#e8923c" />
                </radialGradient>
              </defs>
              <g className="fm-rays">{RAYS.map((d) => <path key={d} className="fm-ray" d={d} />)}</g>
              <path className="fm-sun-disc" d={SUN_D} fill="url(#fm-orb)" />
            </Layer>
            <Layer k="word">
              <defs>
                <clipPath id="fm-open"><rect className="fm-open" x={BARS[1].x} y={BARS[0].y + 14} width={BARS[1].w} height={BARS[1].y - BARS[0].y - 16} /></clipPath>
              </defs>
              {BARS.map((b) => <rect key={b.y} className="fm-bar" x={b.x} y={b.y} width={b.w} height={b.h} />)}
              <g clipPath="url(#fm-open)"><Word className="fm-word" /></g>
            </Layer>
          </div>
        </div>
      </div>
    </div>
  );
}
