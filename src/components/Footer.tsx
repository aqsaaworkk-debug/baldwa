'use client';
import Link from 'next/link';
import Logo from './Logo';
import FooterMark from './FooterMark';
import NavLink from './NavLink';
import InstagramIcon from './InstagramIcon';
import { BRAND, CONTACT, CONTACT_PAGE, CREDIT, CREDIT_URL, HOME_FOOTER_LINKS, PAGE_LINKS } from '@/data/site';

// Sign-off on the dark navy end of the page (PageTone.tsx): the mark and one line on the left, the sections on the right,
// and a quiet base row. The sun film that sat behind it was taken out on request (client, 2026-12-12). `home`: the homepage
// footer (full screen, service links); inner pages pass false for the compact one.
export default function Footer({ home = true, showCta = true }: { home?: boolean; showCta?: boolean }) {
  const links = home ? HOME_FOOTER_LINKS : PAGE_LINKS;

  return (
    <footer className={`foot gut${home ? '' : ' foot--quiet'}`}>
      <div className="wrap foot-in">
        <div className="foot-main">
          <div className="foot-left">
            <NavLink to="home" className="brand" label={`${BRAND.name}, home`}><Logo id="mf" /></NavLink>
            <p className="foot-line">{BRAND.tagline}</p>
          </div>
          {/* homepage, wide screens: the logo drawn as a blueprint in the middle (client, 2026-12-16; FooterMark.tsx) */}
          {home && <FooterMark />}
          <nav className="foot-nav" aria-label="Footer">
            {links.map((l) => <Link key={`${l.href} ${l.label}`} href={l.href}>{l.label}</Link>)}
            {/* homepage: its own contact section; inner pages: the Contact page (client, 2026-12-10) */}
            {showCta && (home
              ? <NavLink to="contact" className="foot-cta">Start a project</NavLink>
              : <Link href={CONTACT_PAGE.path} className="foot-cta">Start a project</Link>)}
          </nav>
        </div>
        {/* base row: copyright, the studio's Instagram and the site credit (client, 2026-12-10; no phone number here, on
            request: it is on the Contact page) */}
        <div className="foot-base">
          <small>© {new Date().getFullYear()} {BRAND.name}<span className="foot-sep"> · </span><span className="foot-svc">PMC, Architecture, BIM engineering &amp; Interior design</span></small>
          <div className="foot-reach">
            <a href={CONTACT.instagram.href} target="_blank" rel="noopener noreferrer" aria-label={`Instagram, ${CONTACT.instagram.handle}`}>
              <InstagramIcon />{CONTACT.instagram.handle}
            </a>
          </div>
          <small className="foot-credit"><a href={CREDIT_URL} target="_blank" rel="noopener noreferrer">{CREDIT}</a></small>
        </div>
      </div>
    </footer>
  );
}
