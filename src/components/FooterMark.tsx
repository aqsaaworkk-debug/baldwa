'use client';
import { useRef } from 'react';
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap';
import { prefersReducedMotion } from '@/lib/dom';
import { BARS, PIECES, RAYS, SUN, SUN_D, Word } from './Logo';
import type { MarkScene, Part, State } from '@/lib/three/footerMark';

// The logo in the homepage footer's empty middle (client, 2026-12-16: "show it in depth"; a first, larger blueprint version
// with bright gold was "not premium" and too big).
// Built as it comes in (client, 2026-12-17: "it should give a feel like it's getting constructed ... first a grid, then the
// drawing starts, but no circles, then it gets constructed, a realistic 3D effect"; a version after a reference recording,
// with circles and a dive onto a popping sun, was turned down): a three.js scene (src/lib/three/footerMark.ts). A faint grid
// on a tilted drafting board; the horizon line and the centre axis draw themselves, then the triangle's sides run on in
// dashes and the dimensions (the base's width, the height) are set out; the logo's outlines are drawn in pen, part by part;
// then it is constructed: the bars, the outer sides, the strips, the inner triangle and the name rise out of their outlines
// as solids, lit from the upper left and casting shadows on the board, while the camera turns round them; the sun rises
// last and begins to glow, then its rays. The finished mark stands up off the board to face the viewer, the board and its
// lines fade, and it rests in depth, still and in one colour (client, 2026-12-17); it turns a little with the pointer. About 8 s; replays each time the footer comes back into view. Reduced motion, no script or no WebGL: the
// flat mark below (the same tones), still. Decorative (the footer's own logo is the link and carries the name).

const VB = { x: 258, y: 66, w: 862, h: 980 };
// when each part is drawn in pen (s) and when it is built
const DRAWN: [Part, number][] = [['bars', 2.05], ['m-a', 2.2], ['m-d', 2.32], ['m-b', 2.46], ['m-e', 2.56], ['m-c', 2.66], ['m-f', 2.76], ['m-g', 2.9], ['word', 3.0], ['sun', 3.1], ['rays', 3.25]];
const BUILT: [Part, number, number][] = [['bars', 3.7, .7], ['m-a', 3.95, .8], ['m-d', 4.1, .8], ['m-b', 4.3, .7], ['m-e', 4.4, .7], ['m-c', 4.52, .7], ['m-f', 4.62, .7], ['m-g', 4.82, .8], ['word', 4.95, .8], ['sun', 5.2, 1.2], ['rays', 5.85, .7]];

export default function FooterMark() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const el = root.current;
    if (!el || prefersReducedMotion()) return;
    const foot = el.closest('footer') ?? el;
    const cam = el.querySelector<HTMLElement>('.fm-cam')!;
    const canvas = el.querySelector<HTMLCanvasElement>('.fm-canvas')!;
    const glow = el.querySelector<HTMLElement>('.fm-glow')!;
    el.classList.add('fm-3d'); // the flat mark steps aside for the scene (back if WebGL fails)
    gsap.set(glow, { opacity: 0, scale: .7 });
    gsap.set(cam, { '--fm-s': 1 });
    cam.classList.add('fm-masked'); // the board fades out at the edges of the space between the columns while it is built

    let S: State | null = null, scene: MarkScene | null = null, dead = false, onScreen = false, wantPlay = false;
    const pointer = { x: 0, y: 0 }, amb = { drift: 0 };
    let tl: gsap.core.Timeline | null = null;

    const draw = () => { if (scene && S && onScreen) scene.render(S, pointer, amb.drift); };
    // whole device pixels: the canvas is centred with translates and the page scrolls smoothly, both of which can leave it
    // on a fraction of a pixel, where the browser blurs it; it is nudged onto the pixel grid every frame
    let snapped = '';
    const snap = () => {
      const r = cam.getBoundingClientRect(), d = window.devicePixelRatio || 1;
      const t = `translate(${((Math.round(r.left * d) - r.left * d) / d).toFixed(3)}px,${((Math.round(r.top * d) - r.top * d) / d).toFixed(3)}px)`;
      if (t !== snapped) { canvas.style.transform = t; snapped = t; }
    };
    const fit = () => {
      if (!scene) return;
      const r = cam.getBoundingClientRect(), box = el.getBoundingClientRect();
      if (!r.width || !r.height || !box.height) return;
      const d = window.devicePixelRatio || 1;
      scene.resize(Math.round(r.width * d) / d, Math.round(r.height * d) / d, box.height);
      snap();
    };
    const ro = new ResizeObserver(() => { fit(); draw(); });

    const build = (s: State) => {
      const t = gsap.timeline({ paused: true });
      // the camera: looking down on the board, turning round as it is built, then to the front as the mark stands
      t.to(s, { az: -4, el: 54, dist: 1.05, duration: 3.7, ease: 'power1.inOut' }, 0)
        .to(s, { az: 20, el: 30, dist: .95, duration: 2.8, ease: 'power2.inOut' }, 3.7)
        .to(s, { az: 0, el: 0, dist: 1.05, duration: 1.6, ease: 'power3.inOut' }, 6.5); // a little further back at rest (client, 2026-12-17: halfway, 1.1 was too far)
      // the grid, the construction lines and the dimensions
      t.to(s, { grid: 1, duration: 1, ease: 'power1.out' }, 0)
        .to(s, { hz: 1, duration: 1, ease: 'power2.inOut' }, .3)
        .to(s, { ax: 1, duration: .95, ease: 'power2.inOut' }, .55)
        .to(s, { sl: 1, duration: .9, ease: 'power2.inOut' }, 1.15)
        .to(s, { dim: 1, duration: 1, ease: 'power1.inOut' }, 1.45);
      // the outlines in pen, then the solids rising out of them
      DRAWN.forEach(([p, at]) => t.to(s.ol, { [p]: 1, duration: .55, ease: 'power2.inOut' }, at));
      t.to(s, { edges: 1, duration: .5 }, 3.7).to(s, { draft: .4, duration: .9 }, 4.2);
      BUILT.forEach(([p, at, d]) => t.to(s.ex, { [p]: 1, duration: d, ease: p === 'sun' ? 'power2.inOut' : 'power3.out' }, at));
      t.to(s, { sun: 1, duration: 1.6, ease: 'power1.inOut' }, 5.3);
      // standing up: the board, its lines and the shadows go, the halo comes up
      t.to(s, { stand: 1, duration: 1.6, ease: 'power3.inOut' }, 6.5)
        .to(s, { board: 0, grid: 0, draft: 0, duration: 1, ease: 'power1.in' }, 6.5)
        .to(s, { edges: 0, duration: .9 }, 6.8)
        .to(cam, { '--fm-s': 2.6, duration: 1.2, ease: 'power1.in' }, 6.5)
        .call(() => cam.classList.remove('fm-masked'), [], 8.1)
        .to(glow, { opacity: 1, scale: 1, duration: 1.3, ease: 'power2.out' }, 6.8); // done as it finishes standing
      return t;
    };

    // at rest it holds still in one colour (client, 2026-12-17: "blurry and shaky ... changing colours at the end"): the
    // slow drift, the passing light and the halo's breathing were taken out; only the pointer turns it a little

    const reset = () => {
      tl?.pause(0);
      amb.drift = 0; if (S) S.sheen = -1;
      gsap.set(glow, { opacity: 0, scale: .7 }); gsap.set(cam, { '--fm-s': 1 }); cam.classList.add('fm-masked');
      draw();
    };
    const play = () => { if (!tl) { wantPlay = true; return; } reset(); tl.play(0); };

    // the scene (and three.js) loads when the footer is within two screens
    const load = async () => {
      try {
        const m = await import('@/lib/three/footerMark');
        if (dead) return;
        scene = await m.createMarkScene(canvas);
        if (dead) { scene.dispose(); return; }
        S = m.initialState();
        tl = build(S);
        ro.observe(cam); fit(); draw();
        if (wantPlay) play();
      } catch {
        el.classList.remove('fm-3d'); cam.classList.remove('fm-masked'); gsap.set(glow, { clearProps: 'all' });
      }
    };
    const near = new IntersectionObserver((e) => { if (e[0].isIntersecting) { near.disconnect(); load(); } }, { rootMargin: '200% 0px' });
    near.observe(foot);

    // render only while the footer is on screen
    const tick = () => { if (scene) snap(); draw(); };
    const vis = ScrollTrigger.create({
      trigger: foot, start: 'top bottom', end: 'bottom top',
      onToggle: (s) => {
        onScreen = s.isActive;
        if (onScreen) gsap.ticker.add(tick); else gsap.ticker.remove(tick);
      },
    });

    // the pointer turns the standing mark a little
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const r = el.getBoundingClientRect();
      pointer.x = gsap.utils.clamp(-1, 1, (e.clientX - (r.left + r.width / 2)) / (innerWidth / 2));
      pointer.y = gsap.utils.clamp(-1, 1, (e.clientY - (r.top + r.height / 2)) / (innerHeight / 2));
    };
    const onLeave = () => { pointer.x = 0; pointer.y = 0; };
    foot.addEventListener('pointermove', onMove as EventListener);
    foot.addEventListener('pointerleave', onLeave);

    // phones (client, 2026-12-16): the mark sits at the top of the footer, so it plays when it is well in view itself
    const phone = window.matchMedia('(max-width: 760px)').matches;
    const st = ScrollTrigger.create({
      ...(phone ? { trigger: el, start: 'top 75%' } : { trigger: foot, start: 'top 45%' }),
      onEnter: play,
      onLeaveBack: () => { wantPlay = false; reset(); },
    });

    return () => {
      dead = true;
      st.kill(); vis.kill(); near.disconnect(); ro.disconnect(); gsap.ticker.remove(tick);
      tl?.kill();
      scene?.dispose();
      el.classList.remove('fm-3d'); cam.classList.remove('fm-masked');
      foot.removeEventListener('pointermove', onMove as EventListener);
      foot.removeEventListener('pointerleave', onLeave);
    };
  }, { scope: root });

  const OUTER = ['m-a', 'm-d'], STRIPS = ['m-b', 'm-c', 'm-e', 'm-f'];
  return (
    <div ref={root} className="foot-mark" aria-hidden="true">
      <div className="fm-glow" />
      {/* the flat mark: without script, WebGL or motion */}
      <svg className="fm-flat" viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`} xmlns="http://www.w3.org/2000/svg" focusable="false">
        <defs>
          <linearGradient id="fm-tone" gradientUnits="userSpaceOnUse" x1="0" y1={VB.y + 20} x2="0" y2={SUN.cy}>
            <stop offset="0" stopColor="#f2ede7" stopOpacity=".44" />
            <stop offset="1" stopColor="#f2ede7" stopOpacity=".1" />
          </linearGradient>
          <linearGradient id="fm-warm" gradientUnits="userSpaceOnUse" x1="0" y1="485" x2="0" y2={SUN.cy}>
            <stop offset="0" stopColor="#f4b251" stopOpacity=".42" />
            <stop offset="1" stopColor="#f4b251" stopOpacity=".1" />
          </linearGradient>
          <radialGradient id="fm-orb" gradientUnits="userSpaceOnUse" cx={SUN.cx} cy={SUN.cy - 18} r={SUN.r + 10}>
            <stop offset="0" stopColor="#fff1d6" />
            <stop offset=".55" stopColor="#f6c674" />
            <stop offset="1" stopColor="#e8923c" />
          </radialGradient>
        </defs>
        {PIECES.filter((p) => OUTER.includes(p.c) || STRIPS.includes(p.c)).map((p) => <path key={p.c} className="fm-piece" d={p.d} />)}
        {PIECES.filter((p) => p.c === 'm-g').map((p) => <path key={p.c} d={p.d} fill="url(#fm-warm)" />)}
        {RAYS.map((d) => <path key={d} className="fm-ray" d={d} />)}
        <path className="fm-sun-disc" d={SUN_D} fill="url(#fm-orb)" />
        {BARS.map((b) => <rect key={b.y} className="fm-bar" x={b.x} y={b.y} width={b.w} height={b.h} />)}
        <Word className="fm-word" />
      </svg>
      <div className="fm-cam"><canvas className="fm-canvas" /></div>
    </div>
  );
}
