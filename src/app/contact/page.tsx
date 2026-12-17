import type { Metadata } from 'next';
import Contact from '@/components/Contact';
import PageShell from '@/components/PageShell';
import PageMotion from '@/components/PageMotion';
import { Row, Rule } from '@/components/Editorial';
import WhatsAppIcon from '@/components/WhatsAppIcon';
import InstagramIcon from '@/components/InstagramIcon';
import StudioMap from '@/components/StudioMap';
import { CONTACT, CONTACT_PAGE, FAQ, FAQ_LD } from '@/data/site';

export const metadata: Metadata = {
  title: CONTACT_PAGE.title,
  description: CONTACT_PAGE.description,
  alternates: { canonical: CONTACT_PAGE.path },
  openGraph: { title: CONTACT_PAGE.title, description: CONTACT_PAGE.description, type: 'website' },
};

// Contact (redesigned 2026-11-27, minimal editorial layout after the client's reference; Editorial.tsx, inner.css):
// the H1 beside a short line, the enquiry form as plain underlined fields, and the FAQ as a hairline list (native <details>,
// so every answer is in the page text; the same questions are published as FAQPage structured data). The form is the call to
// action, so there is no closing row.
// Service names on this page get capital initials (client, 2026-12-08; all capitals at first, then "only first letter"): the intro line and the FAQ answer that lists the
// services. Only the display changes (CSS text-transform), so the page text, meta description and FAQ data stay as written.
const SERVICE_TERMS = ['architectural planning', 'architecture', 'interior design', 'BIM engineering', 'Vastu consultation', 'project management'];
const SERVICE_RE = new RegExp(`(${SERVICE_TERMS.join('|')})`, 'g');
function capsServices(text: string) {
  return text.split(SERVICE_RE).map((part, i) => (i % 2 ? <span key={i} className="lx-svc">{part}</span> : part));
}
const listsServices = (q: string) => q.startsWith('What services');

export default function ContactPage() {
  return (
    <PageShell crumbs={[{ label: CONTACT_PAGE.nav }]} current={CONTACT_PAGE.path} showCta={false}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_LD) }} />
      <PageMotion />
      <article className="lx">
        <Row as="h1" id="contact-page" label={CONTACT_PAGE.nav} title={CONTACT_PAGE.h1} className="lx-open">
          <p className="lx-lead">{capsServices(CONTACT_PAGE.description)}</p>
        </Row>

        {/* order (client, 2026-12-10): the form, the studio's details, the map, then the FAQ */}
        <Rule />

        <Row id="enquiry" label="Enquiry" title="Tell us about your project">
          <Contact variant="card" />
        </Row>

        <Rule />

        {/* the studio's phone, chat, e-mail, Instagram and address, in that order (client, 2026-12-10; chat and e-mail 2026-12-16) */}
        <Row id="studio" label="Studio" title="Call, follow or visit">
          <dl className="lx-reach">
            <div>
              <dt>Phone</dt>
              <dd><a href={`tel:${CONTACT.tel}`}>{CONTACT.phone}</a></dd>
            </div>
            {/* chat number and e-mail (client, 2026-12-16) */}
            <div>
              <dt>Chat</dt>
              <dd><a href={CONTACT.chat.href} target="_blank" rel="noopener noreferrer"><WhatsAppIcon />{CONTACT.chat.label}</a></dd>
            </div>
            <div>
              <dt>E-mail</dt>
              <dd><a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a></dd>
            </div>
            <div>
              <dt>Instagram</dt>
              <dd><a href={CONTACT.instagram.href} target="_blank" rel="noopener noreferrer"><InstagramIcon />{CONTACT.instagram.handle}</a></dd>
            </div>
            <div>
              <dt>Address</dt>
              <dd><a href={CONTACT.address.map} target="_blank" rel="noopener noreferrer">{CONTACT.address.lines.map((l) => <span key={l}>{l}</span>)}</a></dd>
            </div>
          </dl>
          {/* the map, small, under the details in the same column (client, 2026-12-10) */}
          <div className="lx-map-row"><StudioMap /></div>
        </Row>

        <Rule />

        <Row id="faq" label="FAQ" title="Frequently asked questions">
          <div className="lx-faq">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary><h3>{f.q}</h3><span className="lx-plus" aria-hidden="true" /></summary>
                <p>{listsServices(f.q) ? capsServices(f.a) : f.a}</p>
              </details>
            ))}
          </div>
        </Row>
      </article>
    </PageShell>
  );
}
