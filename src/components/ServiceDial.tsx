'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap, useGSAP } from '@/lib/gsap';
import { prefersReducedMotion } from '@/lib/dom';
import '@/styles/service-dial.css';

// Services page (client, 2026-12-09): the H1 with the three service groups hanging under it as a tree (after the client's
// hand sketch: a stem down from the title, a bar across, a drop to each group), the names large and bold, underlined on
// hover, the chosen one staying underlined. (A dial, the groups numbered 01-03 along an arc hanging from a line under the
// H1, was tried the same day and taken off on request: "something feels off".) Choosing a group fades the old
// illustration, text and photos out, then the new illustration settles in, the title fades up, then the text and the four
// photos (after `Screen Recording 2026-12-09 111600.mp4`). The group follows the address (#pmc, #design, #bim).
// Phones only (client, 2026-12-09, "mobile optimisation": "add the semi circle concept ... only on mobile"): the dial in the
// tree's place: a thin line under the H1, a large circle hanging from it with only its lowest arc showing, and 01, 02, 03
// along the arc; the chosen number sits at the bottom, bold, with a dot on the arc, the others tilted with it and greyed;
// choosing one turns the circle until it comes round to the bottom while the content changes as above. CSS shows the tree
// over 760 px and the dial up to 760 px (service-dial.css). Geometry: the line is a chord of the circle as wide as the
// dial; `sag` is how far the arc dips below it.

export type DialGroup = {
  key: string; title: string;
  services: { h3: string; body: string }[];
  art: { src: string; alt: string; w: number; h: number };
  photos: { src: string; alt: string; label: string; w?: number; h?: number; srcSet?: string; focus?: string }[]; // focus: CSS object-position of the 4:3 crop
};

const SIZES = '(max-width: 760px) 50vw, 340px';
const NUM_GAP = 26; // px from the arc to a number's centre, outwards

/* eslint-disable @next/next/no-img-element */
export default function ServiceDial({ title, groups }: { title: string; groups: DialGroup[] }) {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0); // the chosen group (changes at once)
  // the group whose content is on the page (changes after the fade out); n counts the changes, so coming back to the
  // group already shown, part way through its fade out, still brings it back in
  const [view, setView] = useState({ i: 0, n: 0 });
  const shown = view.i;
  const activeRef = useRef(0);
  const show = (i: number) => setView((v) => ({ i, n: v.n + 1 }));
  const busy = useRef<gsap.core.Timeline | null>(null);
  const dial = useRef<HTMLDivElement>(null);
  const turn = useRef({ r: 0 });             // the dial's position, in groups (0 = first group at the bottom), tweened
  const geo = useRef({ c: 0, s: 0, R: 0, step: 0 });

  // place the dots and numbers for the dial's current turn (a pure function of turn.r)
  const place = () => {
    const el = dial.current;
    if (!el || !geo.current.R) return;
    const { c, s, R, step } = geo.current;
    el.querySelectorAll<HTMLElement>('.sd-mark').forEach((m, i) => {
      const a = (i - turn.current.r) * step;
      const x = c + R * Math.sin(a), y = s - R * (1 - Math.cos(a));
      const d = Math.min(Math.abs(i - turn.current.r), 2);
      const dot = m.querySelector<HTMLElement>('.sd-dot')!, num = m.querySelector<HTMLElement>('.sd-num')!;
      dot.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      num.style.transform = `translate(${x + Math.sin(a) * NUM_GAP}px, ${y + Math.cos(a) * NUM_GAP}px) translate(-50%, -50%) rotate(${-a}rad) scale(${1 - 0.3 * Math.min(d, 1)})`;
      m.style.opacity = String(1 - 0.28 * d);
    });
  };

  // size the circle from the dial's width (0 while it is hidden on wider screens)
  const measure = () => {
    const el = dial.current;
    if (!el || !el.clientWidth) return;
    // The sag (how far the arc dips) is set by the CSS, from the screen width, so the dial has its final height before
    // this script runs (it was set here, and the page under it jumped once the script started; 2026-12-09). Read it back.
    const W = el.clientWidth, c = W / 2;
    const s = Math.max(1, el.offsetHeight - 58);
    const R = (c * c + s * s) / (2 * s);
    const step = Math.asin(Math.min(0.95, (0.42 * c) / R)); // all three numbers stay on the screen
    geo.current = { c, s, R, step };
    el.style.setProperty('--sd-R', `${R}px`);
    el.classList.add('is-ready'); // the arc shows once it has its size (resizing it on screen counted as a layout shift)
    place();
  };

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (dial.current) ro.observe(dial.current);
    return () => ro.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const { contextSafe } = useGSAP({ scope: root });

  const choose = contextSafe((i: number, instant = false) => {
    if (i === activeRef.current && !instant) return;
    activeRef.current = i;
    setActive(i);
    history.replaceState(history.state, '', `#${groups[i].key}`);
    busy.current?.kill();
    gsap.killTweensOf(turn.current);
    if (instant || prefersReducedMotion()) {
      turn.current.r = i;
      place();
      show(i);
      return;
    }
    gsap.to(turn.current, { r: i, duration: 1.1, ease: 'power3.inOut', onUpdate: place });
    const out = root.current!.querySelectorAll('.sd-text > *, .sd-ph');
    busy.current = gsap.timeline({ onComplete: () => show(i) })
      .to(out, { opacity: 0, y: -10, duration: 0.35, ease: 'power2.in', stagger: 0.02 }, 0)
      .to(root.current!.querySelectorAll('.sd-art-img.is-on'), { opacity: 0, scale: 0.96, duration: 0.4, ease: 'power2.in' }, 0);
  });

  // the address picks the group (on load without motion, then on hash changes)
  useEffect(() => {
    const fromHash = (instant: boolean) => {
      const i = groups.findIndex((g) => g.key === location.hash.slice(1));
      if (i >= 0) choose(i, instant);
    };
    fromHash(true);
    const onHash = () => fromHash(false);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // the new group comes in: illustration, then title, then text and photos (also on first load)
  useGSAP(() => {
    const q = gsap.utils.selector(root);
    const art = q('.sd-art-img');
    gsap.killTweensOf([art, q('.sd-text > *'), q('.sd-ph')]); // an earlier change still coming in (e.g. load, then the address)
    gsap.set(art, { opacity: 0 });
    if (prefersReducedMotion()) {
      gsap.set(art[shown], { opacity: 1, scale: 1 });
      return;
    }
    gsap.timeline()
      .fromTo(art[shown], { opacity: 0, scale: 0.94, y: 24 }, { opacity: 1, scale: 1, y: 0, duration: 1, ease: 'power3.out' }, 0)
      .fromTo(q('.sd-text h2'), { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }, 0.15)
      .fromTo(q('.sd-text > :not(h2)'), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.08 }, 0.3)
      .fromTo(q('.sd-ph'), { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.07 }, 0.4);
  }, { scope: root, dependencies: [view] });

  const onKey = (e: React.KeyboardEvent) => {
    const a = activeRef.current;
    if (e.key === 'ArrowRight' && a < groups.length - 1) { e.preventDefault(); choose(a + 1); }
    if (e.key === 'ArrowLeft' && a > 0) { e.preventDefault(); choose(a - 1); }
  };

  const g = groups[shown];
  return (
    <section className="sd" ref={root} aria-labelledby="sd-title">
      <h1 className="sd-title" id="sd-title">{title}</h1>

      <nav className="sd-tree" aria-label="Services" onKeyDown={onKey}>
        <ul>
          {groups.map((grp, i) => (
            <li key={grp.key}>
              <button type="button" className={i === active ? 'is-active' : undefined} aria-pressed={i === active}
                onClick={() => choose(i)}><span>{grp.title}</span></button>
            </li>
          ))}
        </ul>
      </nav>

      {/* phones: the dial (hidden over 760 px) */}
      <div className="sd-dial" ref={dial} onKeyDown={onKey}>
        <div className="sd-ring" aria-hidden="true" />
        <ol className="sd-marks" aria-label="Services">
          {groups.map((grp, i) => (
            <li key={grp.key} className={`sd-mark${i === active ? ' is-active' : ''}`}>
              <button type="button" aria-label={grp.title} aria-pressed={i === active} onClick={() => choose(i)}>
                <span className="sd-dot" aria-hidden="true" />
                <span className="sd-num">{String(i + 1).padStart(2, '0')}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      <div className="sd-stage">
        <div className="sd-art">
          {groups.map((grp, i) => (
            <img key={grp.key} className={`sd-art-img${i === shown ? ' is-on' : ''}`} src={grp.art.src} alt={i === shown ? grp.art.alt : ''}
              aria-hidden={i === shown ? undefined : true} width={grp.art.w} height={grp.art.h} decoding="async"
              fetchPriority={i === shown ? 'high' : 'low'} /* the chosen group's picture first, the others after it (2026-12-09) */ />
          ))}
        </div>
        <div className="sd-text" key={g.key}>
          <h2>{g.title}</h2>
          {g.services.map((s) => (
            <div key={s.h3} className="sd-svc">
              <h3>{s.h3}</h3>
              <p>{s.body}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="sd-photos" key={`ph-${g.key}`}>
        {g.photos.slice(0, 4).map((p) => (
          <figure key={p.src} className="sd-ph">
            <img src={p.src} srcSet={p.srcSet} sizes={p.srcSet ? SIZES : undefined} alt={p.alt} width={p.w} height={p.h} loading="lazy" decoding="async" style={p.focus ? { objectPosition: p.focus } : undefined} />
            <figcaption>{p.label}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
