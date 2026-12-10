import Link from 'next/link';
import { ABOUT, BRAND, HOME } from '@/data/site';

// About us preview on the homepage (client, 2026-12-08), between Process and On site: the small section label ("Meet the
// founder", renamed from "About us" on request the same day), the
// founder's portrait, the brief's statement and paragraph (HOME.thoughtful, no place names), his name and a link to /about.
// Styles: founder.css (stacked layout in responsive.css). The `.rv` parts rise in (ScrollReveal).

/* eslint-disable @next/next/no-img-element */
export default function FounderPreview() {
  const f = ABOUT.founder;
  const sentences = HOME.thoughtful.founder.split(/(?<=\.)\s+/);
  const last = sentences.length > 1 ? sentences.pop() : '';
  const lead = sentences.join(' ');
  return (
    <section id="about" className="fp gut" aria-labelledby="fp-title">
      <h2 className="eyebrow sec-label rv" id="fp-title">Meet the founder</h2>
      <div className="fp-in">
        <figure className="fp-photo rv">
          <img src={f.image.src} alt={f.image.alt} width={f.image.width} height={f.image.height} loading="lazy" decoding="async" />
        </figure>
        <div className="fp-copy rv">
          {/* the statement's last sentence in gold (client, 2026-12-10: gold accents) */}
          <p className="fp-quote">{lead}{last && <> <span className="g-word">{last}</span></>}</p>
          <p className="fp-text">{HOME.thoughtful.text}</p>
          <p className="fp-name"><strong>{f.name}</strong><span>{f.role}, {BRAND.name}</span></p>
          <Link href={ABOUT.path} className="btn-pop">More about us <svg width="22" height="10" viewBox="0 0 22 10" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M0 5h20M16 1l4 4-4 4" /></svg></Link>
        </div>
      </div>
    </section>
  );
}
