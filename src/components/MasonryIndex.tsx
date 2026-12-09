'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { gsap, useGSAP } from '@/lib/gsap';
import { prefersReducedMotion } from '@/lib/dom';

// Projects and Services pages (redesign, 2026-11-27, after the client's "ALL PROJECTS" reference image): a centred title in
// capitals with a quiet grey line under it, a hairline, centred text filters (the active one in bold), and the photos in a
// four-column masonry with thin gaps, square corners and no captions (the photo's label fades in on hover). Optional
// `details` (Services: the service write-ups) show above the photos for the active filter. With `hash`, the filter follows the
// address (#pmc, #design, #bim), so links from elsewhere open the right one. Styles: inner.css (.mx-*).

// w, h: pixel size (keeps lazy images in place); srcSet: smaller copies (scripts/thumbs.py), so a tile loads a file its size
// colBreak: a filter key; with that filter chosen, this photo starts a new column (four-column layout only, inner.css .mx-break)
export type MasonryItem = { src: string; alt: string; label: string; tags: string[]; w?: number; h?: number; srcSet?: string; colBreak?: string };
// the tile's width: 2 columns on phones, 3 under 1100 px, 4 up to the 1180 px page column
const SIZES = '(max-width: 760px) 50vw, (max-width: 1100px) 34vw, 300px';

/* eslint-disable @next/next/no-img-element */
export default function MasonryIndex({ title, sub, h1, filters, items, details, hash = false, all = true }: {
  title: string; sub: string; h1: 'title' | 'sub';
  filters: { key: string; label: string }[];
  items: MasonryItem[];
  details?: Record<string, ReactNode>;
  hash?: boolean;
  all?: boolean; // false: no "All" filter, the first filter starts selected (Services)
}) {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(all ? 'all' : filters[0]?.key ?? 'all');
  const keys = filters.map((f) => f.key);
  const visible = items.filter((it) => active === 'all' || it.tags.includes(active));
  const T = h1 === 'title' ? 'h1' : 'p', S = h1 === 'sub' ? 'h1' : 'p';

  useEffect(() => {
    if (!hash) return;
    const fromHash = () => {
      const k = location.hash.slice(1);
      if (keys.includes(k)) setActive(k);
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
  }, [hash]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (k: string) => {
    setActive(k);
    if (hash) history.replaceState(history.state, '', k === 'all' ? location.pathname : `#${k}`);
  };

  // The photos rise in softly, on load and whenever the filter changes. Only those on (or just below) the screen are
  // animated; the rest are already in place when scrolled to (performance, 2026-12-03: with 120 photos the stagger ran
  // for six seconds, mostly off screen).
  useGSAP(() => {
    if (prefersReducedMotion() || !root.current) return;
    const limit = window.innerHeight + 200;
    const items = Array.from(root.current.querySelectorAll<HTMLElement>('.mx-item')).filter((el) => el.getBoundingClientRect().top < limit);
    if (items.length) gsap.from(items, { opacity: 0, y: 24, duration: 0.9, ease: 'power3.out', stagger: 0.05 });
  }, { scope: root, dependencies: [active], revertOnUpdate: true });

  const shown = active === 'all' ? keys : [active];

  return (
    <section className="mx" ref={root} aria-labelledby="mx-title">
      <header className="mx-head">
        <T className="mx-title" id={h1 === 'title' ? 'mx-title' : undefined}>{title}</T>
        <S className="mx-sub" id={h1 === 'sub' ? 'mx-title' : undefined}>{sub}</S>
      </header>

      <nav className="mx-filters" aria-label="Filter">
        {[...(all ? [{ key: 'all', label: 'All' }] : []), ...filters].map((f) => (
          <button type="button" key={f.key} className={active === f.key ? 'is-active' : undefined}
            aria-pressed={active === f.key} onClick={() => choose(f.key)}>{f.label}</button>
        ))}
      </nav>

      {details && (
        <div className="mx-details">
          {shown.filter((k) => details[k]).map((k) => <div key={k}>{details[k]}</div>)}
        </div>
      )}

      <div className="mx-grid" key={active}>
        {visible.map((it, i) => (
          <figure key={`${it.src}-${i}`} className={it.colBreak === active ? 'mx-item mx-break' : 'mx-item'}>
            <img src={it.src} srcSet={it.srcSet} sizes={it.srcSet ? SIZES : undefined} alt={it.alt} width={it.w} height={it.h} loading={i < 8 ? 'eager' : 'lazy'} decoding="async" />
            <figcaption>{it.label}</figcaption>
          </figure>
        ))}
      </div>

    </section>
  );
}
