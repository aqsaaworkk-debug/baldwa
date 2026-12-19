import Link from 'next/link';
import { ABOUT, BRAND, HOME } from '@/data/site';

// About us preview on the homepage (client, 2026-12-08), between Process and On site: the small section label ("Meet the
// founder", renamed from "About us" on request the same day), the
// founder's portrait, his quote (ABOUT.founder.quote) and the design philosophy (HOME.thoughtful.text, no place names), his
// name and a link to /about.
// Styles: founder.css (stacked layout in responsive.css). The `.rv` parts rise in (ScrollReveal).

/* eslint-disable @next/next/no-img-element */
export default function FounderPreview() {
  const f = ABOUT.founder;
  return (
    <section id="about" className="fp gut" aria-labelledby="fp-title">
      <h2 className="eyebrow sec-label rv" id="fp-title">Meet the founder</h2>
      <div className="fp-in">
        <figure className="fp-photo rv">
          <img src={f.image.src} alt={f.image.alt} width={f.image.width} height={f.image.height} loading="lazy" decoding="async" />
        </figure>
        <div className="fp-copy rv">
          {/* the founder's quote (client, 2026-12-18), its second half in gold (client, 2026-12-10: gold accents); his name and
              role under the paragraph attribute it */}
          <p className="fp-quote">&ldquo;{f.quote[0]} <span className="g-word">{f.quote[1]}</span>&rdquo;</p>
          <p className="fp-text">{HOME.thoughtful.text}</p>
          <p className="fp-name"><strong>{f.name}</strong><span>{f.role}, {BRAND.name}</span></p>
          <Link href={ABOUT.path} className="btn-pop">More about us <svg width="22" height="10" viewBox="0 0 22 10" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M0 5h20M16 1l4 4-4 4" /></svg></Link>
        </div>
      </div>
    </section>
  );
}
