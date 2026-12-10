// Scroll memory for Back / Forward (client, 2026-12-04: "pressing back should take me to the section I was on, not the top
// of the homepage"). Each page's last scroll position is kept in sessionStorage by its path (ScrollMemory.tsx); a Back or
// Forward to that page jumps there once the page has grown tall enough (the homepage's scroll scenes add their height after
// they mount), and the logo intro is skipped. Clicking a link (a new visit) still opens the page at its top or its #section.
import { getLenis, jumpTo } from './smooth';

export const SCROLL_KEY = 'bw-scroll';

// While a Back / Forward is on its way to the saved place the page is hidden (html.bw-restore, base.css), so the visitor
// doesn't see the page's top (the homepage hero) and the steps down to it flash by first (client, 2026-12-10). Also set
// before paint by the inline script in layout.tsx on a full Back load.
export const RESTORE_CLASS = 'bw-restore';
export const hidePage = (on: boolean) => document.documentElement.classList.toggle(RESTORE_CLASS, on);

export function readPositions(): Record<string, number> {
  try { return JSON.parse(sessionStorage.getItem(SCROLL_KEY) || '{}'); } catch { return {}; }
}
export function savePosition(path: string, y: number) {
  try { const all = readPositions(); all[path] = Math.max(0, Math.round(y)); sessionStorage.setItem(SCROLL_KEY, JSON.stringify(all)); } catch { /* storage off: no memory */ }
}

// A full page load reached by Back / Forward (not a client navigation), with a position to go back to.
function loadedByHistory() {
  if (typeof window === 'undefined') return false;
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  return nav?.type === 'back_forward' && (readPositions()[location.pathname] ?? 0) > 0;
}

let restoring: boolean | null = null; // null: not decided yet (first load)
// True while a Back / Forward is putting the page back where it was (Intro.tsx then skips the logo intro).
export function isRestoring() {
  if (restoring === null) restoring = loadedByHistory();
  return restoring;
}
export const setRestoring = (v: boolean) => { restoring = v; };

// Jump to y, again on every frame while the page is still growing and settling, then stop. Any wheel, touch or key from
// the visitor ends it at once, so it never fights them.
export function restoreTo(y: number) {
  restoring = true;
  hidePage(true);
  const t0 = performance.now();
  let reached = 0, stop = false;
  const cancel = () => { stop = true; hidePage(false); };
  const evs = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
  evs.forEach((e) => window.addEventListener(e, cancel, { passive: true, once: true }));
  const done = () => { restoring = false; hidePage(false); evs.forEach((e) => window.removeEventListener(e, cancel)); };
  const step = () => {
    const now = performance.now();
    if (stop || now - t0 > 6000 || (reached && now - reached > 1200)) { done(); return; }
    // some sections only take their full height once they are near the screen (Why Baldwa, the films), so while the page
    // is still too short go as far down as it reaches: the sections there wake up and the page grows towards y
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const to = Math.min(y, max);
    // Lenis still holds the previous page's scroll limit for a moment after a client-side Back (it stopped the jump at the
    // About page's height): let it measure the new page first
    const l = getLenis();
    if (l && l.limit < to - 1) l.resize();
    if (Math.abs(window.scrollY - to) > 1) jumpTo(to);
    if (max >= y - 1 && !reached) reached = now;
    // there: show the page once the scenes have had a few frames at this place to draw themselves
    if (reached && now - reached > 120 && Math.abs(window.scrollY - y) <= 1) hidePage(false);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
