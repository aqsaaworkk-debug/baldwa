'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Lenis from 'lenis';
import { gsap, ScrollTrigger } from '@/lib/gsap';
import { prefersReducedMotion } from '@/lib/dom';
import { setLenis } from '@/lib/smooth';

// Lenis smooth scrolling for the whole site (client, 2026-11-27, with the hero zoom-out scene), driven by GSAP's ticker so
// ScrollTrigger and Lenis share one clock. The pinned sections stay CSS sticky, so they work with it unchanged. Lenis pauses
// while the page is locked (logo intro, menu, project and 3D dialogs), and is off under reduced motion and on touch screens.
const LOCKS = ['intro-lock', 'menu-open', 'pj-lock'];

export default function SmoothScroll() {
  const path = usePathname();
  useEffect(() => {
    // Touch screens keep the browser's own scrolling (quick mobile speed pass, 2026-12-09): Lenis only smooths the mouse wheel
    // and trackpad anyway, so on phones it was only extra work every frame.
    if (prefersReducedMotion() || matchMedia('(hover: none) and (pointer: coarse)').matches) return;
    const lenis = new Lenis({ lerp: .11, wheelMultiplier: 1, anchors: true });
    lenis.on('scroll', ScrollTrigger.update);
    setLenis(lenis);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const html = document.documentElement;
    const sync = () => (LOCKS.some((c) => html.classList.contains(c)) ? lenis.stop() : lenis.start());
    const mo = new MutationObserver(sync);
    mo.observe(html, { attributes: true, attributeFilter: ['class'] });
    sync();

    return () => { mo.disconnect(); gsap.ticker.remove(tick); setLenis(null); lenis.destroy(); };
  }, []);
  // A lock left on by a page that has gone (its dialog or menu unmounted before it could clear it) would keep the next page
  // from scrolling: the menu and project dialogs only exist on the page that set them, so clear them on every page change.
  useEffect(() => { document.documentElement.classList.remove('menu-open', 'pj-lock'); }, [path]);
  return null;
}
