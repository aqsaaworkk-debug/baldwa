'use client';
import { gsap, useGSAP } from '@/lib/gsap';
import { prefersReducedMotion } from '@/lib/dom';

// Inner page motion (About, Projects, Services, Contact), kept quiet: blocks marked .lx-rv rise in softly as they reach the
// screen, and a photo settles from a slight zoom as it appears. Nothing is hidden without JS or under reduced motion.
export default function PageMotion() {
  useGSAP(() => {
    if (prefersReducedMotion()) return;
    const page = document.querySelector<HTMLElement>('.lx');
    if (!page) return;
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.lx-rv').forEach((el) => {
        const st = { trigger: el, start: 'top 90%', once: true };
        gsap.from(el, { y: 26, opacity: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: st });
        const img = el.matches('.lx-fig') ? el.querySelector('img') : null;
        if (img) gsap.from(img, { scale: 1.06, duration: 1.8, ease: 'power2.out', scrollTrigger: st });
      });
    }, page);
    return () => ctx.revert();
  });
  return null;
}
