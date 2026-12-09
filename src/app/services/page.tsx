import type { Metadata } from 'next';
import PageShell from '@/components/PageShell';
import ServiceDial from '@/components/ServiceDial';
import { sized } from '@/lib/imageSizes';
import { BRAND, SERVICES, SERVICES_PAGE, SERVICE_ART, SERVICE_GROUPS, SERVICE_PHOTOS } from '@/data/site';

export const metadata: Metadata = {
  title: SERVICES_PAGE.title,
  description: SERVICES_PAGE.description,
  alternates: { canonical: SERVICES_PAGE.path },
  openGraph: { title: SERVICES_PAGE.title, description: SERVICES_PAGE.description, type: 'website' },
};

// Structured data for every service (the services no longer have pages of their own).
const LD = SERVICES.map((s) => ({
  '@context': 'https://schema.org', '@type': 'Service', name: s.h1, serviceType: s.nav, description: s.body,
  provider: { '@type': 'ProfessionalService', name: BRAND.long, address: { '@type': 'PostalAddress', addressLocality: BRAND.city, addressRegion: BRAND.region, addressCountry: 'IN' } },
  areaServed: BRAND.city,
}));

// Services (client, 2026-12-09, after a dial reference and a screen recording; ServiceDial.tsx): the H1, a thin line under
// it with the three service groups numbered 01-03 along a large arc hanging from it, the chosen group's illustration beside
// its write-up (the brief's text), and its first four photos under them (SERVICE_PHOTOS in site.ts). The group follows the
// address (#pmc, #design, #bim), so the old service page addresses and the homepage links open the right one.
export default function ServicesPage() {
  const groups = SERVICE_GROUPS.map((g) => ({
    key: g.key,
    title: g.title,
    services: g.slugs.map((slug) => SERVICES.find((s) => s.slug === slug)!).map((s) => ({ h3: s.h1, body: s.body })),
    art: SERVICE_ART[g.key],
    photos: (SERVICE_PHOTOS[g.key] ?? []).slice(0, 4).map((p) => ({ ...p, ...sized(p.src) })),
  }));
  return (
    <PageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(LD) }} />
      <article className="lx lx--index">
        <ServiceDial title={SERVICES_PAGE.h1} groups={groups} />
      </article>
    </PageShell>
  );
}
