import type Lenis from 'lenis';

// The site's Lenis instance (SmoothScroll.tsx), for code that must move the scroll position itself (the About slides);
// null under reduced motion or before it starts.
let current: Lenis | null = null;
export const setLenis = (l: Lenis | null) => { current = l; };
export const getLenis = () => current;

// Jump the page to y at once, stopping any smooth scroll still under way (so it can't carry on past y).
export function jumpTo(y: number) {
  const l = current;
  if (l) l.scrollTo(y, { immediate: true, force: true });
  else window.scrollTo({ top: y, behavior: 'instant' });
}
