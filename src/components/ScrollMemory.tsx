'use client';
// Back / Forward return to where the visitor was on that page (client, 2026-12-04); helpers and notes in
// src/lib/scrollMemory.ts. The browser's own restoration is off: it runs before the homepage's scroll scenes have their
// height, so it always landed at the top.
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { hidePage, isRestoring, readPositions, restoreTo, savePosition, setRestoring } from '@/lib/scrollMemory';
import { jumpTo } from '@/lib/smooth';

export default function ScrollMemory() {
  const path = usePathname();
  const cur = useRef<string | null>(null); // the page the scroll position belongs to
  const frozen = useRef(false); // leaving this page: don't record the jump to the next page's top as this page's position
  const pending = useRef(false); // a Back / Forward is under way: restore when the new page is in

  useEffect(() => {
    history.scrollRestoration = 'manual';
    let raf = 0;
    const record = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (!frozen.current && !isRestoring() && cur.current) savePosition(cur.current, window.scrollY);
      });
    };
    // a link to another page of the site: keep this page's position as it is now
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || u.pathname === cur.current) return;
      if (cur.current) savePosition(cur.current, window.scrollY);
      frozen.current = true;
      setTimeout(() => { frozen.current = false; }, 8000); // safety net if the click didn't navigate after all
    };
    // Back / Forward to another page (the address has already changed; the old page is still on screen)
    const onPop = () => {
      if (location.pathname === cur.current) return; // only the #section changed
      frozen.current = true;
      pending.current = true;
      // before the page renders: no logo intro, and the page hidden until it is back in place (restoreTo shows it)
      if ((readPositions()[location.pathname] ?? 0) > 0) {
        setRestoring(true); hidePage(true);
        setTimeout(() => hidePage(false), 7000); // safety net: restoreTo gives up after 6 s
      }
    };
    window.addEventListener('scroll', record, { passive: true });
    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', onPop);
    // a full page load by Back / Forward (e.g. from another site)
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const y0 = readPositions()[location.pathname] ?? 0;
    if (nav?.type === 'back_forward' && y0 > 0) { frozen.current = true; restoreTo(y0); setTimeout(() => { frozen.current = false; }, 1500); }
    return () => {
      window.removeEventListener('scroll', record);
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPop);
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    const first = cur.current === null;
    cur.current = path;
    if (first) return;
    if (pending.current) {
      pending.current = false;
      const y = readPositions()[path] ?? 0;
      if (y > 0) { restoreTo(y); return armRecording(); }
      setRestoring(false); hidePage(false); // left at the top (nothing saved): back to the top, as below
    }
    // A new visit (or a page left at its top) opens at the top: Next's own scroll to the top didn't always happen (Projects
    // -> About opened the About slides as far down as Projects had been scrolled). #section links are left to the page
    // (Intro.tsx, MasonryIndex).
    if (!location.hash) jumpTo(0);
    return armRecording();
    // start recording the new page once the jump (to its top, or back to its old place) has happened
    function armRecording() {
      const t = setTimeout(() => { frozen.current = false; }, 1500);
      return () => clearTimeout(t);
    }
  }, [path]);

  return null;
}
