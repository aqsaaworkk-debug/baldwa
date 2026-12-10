import type { Metadata, Viewport } from 'next';

// Self-hosted fonts (no request to Google at runtime). One family for the whole site (weight + optical size axes);
// Archivo is only for the BALDWA wordmark inside the logo.
import '@fontsource-variable/josefin-sans/wght.css'; // its latin-ext and vietnamese faces, for any rarer letters
import localFont from 'next/font/local';
import '@fontsource/archivo/700.css'; // homepage headings (--f-head), stand-in for Vástago Grotesk
import '@fontsource/archivo/900.css';

import { BRAND, HOME } from '@/data/site';

// The same Josefin Sans file (its latin part, copied from @fontsource-variable) through next/font (performance, 2026-12-09):
// it is preloaded in the head and gets a fallback sized to match it, so text no longer jumps when the font arrives (on the
// Services page the whole page moved on a phone). It comes first in --f-sans (base.css); the look is unchanged.
const josefin = localFont({ src: './fonts/josefin-sans-latin-wght-normal.woff2', weight: '100 700', display: 'swap', variable: '--font-josefin', adjustFontFallback: 'Arial' });
import SmoothScroll from '@/components/SmoothScroll';
import ScrollMemory from '@/components/ScrollMemory';
import '@/styles/base.css';
import '@/styles/intro.css';
import '@/styles/header.css';
import '@/styles/menu.css';
import '@/styles/journey.css';
import 'lenis/dist/lenis.css';
import '@/styles/paper-story.css';
import '@/styles/hero-zoom.css'; // also holds the site-wide film grain (.grain)
import '@/styles/villa-plan.css';
import '@/styles/process.css';
import '@/styles/founder.css';
import '@/styles/realwork.css';
import '@/styles/why.css';
import '@/styles/philosophy.css';
import '@/styles/contact.css';
import '@/styles/footer.css';
import '@/styles/pages.css';
import '@/styles/inner.css';
import '@/styles/about-slides.css';
import '@/styles/responsive.css';
// projects.css, featured-film.css, project-grid.css, walk-story.css and clarks.css are imported by Projects.tsx,
// FeaturedFilm.tsx, ProjectGrid.tsx, WalkStory.tsx and the /clarks page
// (performance, 2026-12-03): those sections aren't on the site's pages now, so their styles only load where they are used.

// Defaults are the homepage's SEO title and description (SEO brief); inner pages set their own.
export const metadata: Metadata = {
  title: HOME.title,
  description: HOME.description,
  keywords: HOME.keywords,
  applicationName: BRAND.name,
  openGraph: { title: HOME.title, description: HOME.description, siteName: BRAND.name, type: 'website', locale: 'en_IN' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#f2ede7',
};

// Runs before first paint so the homepage starts hidden behind the logo intro (inner pages only get the js class).
// Intro.tsx removes these classes; the timeout is a safety net if scripts fail. Not when the page is loaded by Back / Forward
// with a saved position (ScrollMemory.tsx returns there; same test as isRestoring in src/lib/scrollMemory.ts): then any page
// starts hidden (bw-restore) until it is back in place, so its top doesn't flash first (client, 2026-12-10).
const introGate = `(function(){var D=document.documentElement;D.classList.add('js');try{var N=performance.getEntriesByType('navigation')[0];if(N&&N.type==='back_forward'&&(JSON.parse(sessionStorage.getItem('bw-scroll')||'{}')[location.pathname]||0)>0){D.classList.add('bw-restore');setTimeout(function(){D.classList.remove('bw-restore');},7000);return;}}catch(e){}if(location.pathname!=='/')return;D.classList.add('intro-on','intro-lock','brand-wait');setTimeout(function(){D.classList.remove('intro-on','intro-lock','brand-wait');var i=document.getElementById('intro');if(i)i.style.display='none';},6000);})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={josefin.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: introGate }} />
      </head>
      <body>
        {children}
        <SmoothScroll />
        <ScrollMemory />
        <div className="grain" aria-hidden="true" />
      </body>
    </html>
  );
}
