import type { Metadata } from 'next';
import Contact from '@/components/Contact';
import PageShell from '@/components/PageShell';
import PageMotion from '@/components/PageMotion';
import { Row, Rule } from '@/components/Editorial';
import { CONTACT_PAGE, FAQ, FAQ_LD } from '@/data/site';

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
export default function ContactPage() {
  return (
    <PageShell crumbs={[{ label: CONTACT_PAGE.nav }]} current={CONTACT_PAGE.path} showCta={false}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_LD) }} />
      <PageMotion />
      <article className="lx">
        <Row as="h1" id="contact-page" label={CONTACT_PAGE.nav} title={CONTACT_PAGE.h1} className="lx-open">
          <p className="lx-lead">{CONTACT_PAGE.description}</p>
        </Row>

        <Rule />

        <Row id="enquiry" label="Enquiry" title="Tell us about your project">
          <Contact variant="card" />
        </Row>

        <Rule />

        <Row id="faq" label="FAQ" title="Frequently asked questions">
          <div className="lx-faq">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary><h3>{f.q}</h3><span className="lx-plus" aria-hidden="true" /></summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </Row>
      </article>
    </PageShell>
  );
}
