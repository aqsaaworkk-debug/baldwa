import type { Metadata } from 'next';
import PageShell from '@/components/PageShell';
import MasonryIndex from '@/components/MasonryIndex';
import { sized } from '@/lib/imageSizes';
import { BRAND, SERVICES, SERVICES_PAGE, SERVICE_GROUPS, SERVICE_PHOTOS } from '@/data/site';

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

// Services (client, 2026-11-27, laid out like the Projects page after the "ALL PROJECTS" reference image): the H1 in capitals,
// the services as a grey line under it, a hairline, the three service groups as centred filters (no "All"; the first group
// starts selected; they follow the address: #pmc, #design, #bim), then the chosen group's write-up first and its photos under
// it in the four-column masonry (SERVICE_PHOTOS in site.ts), so the brief's text leads (client, 2026-11-27).
export default function ServicesPage() {
  const filters = SERVICE_GROUPS.map((g) => ({ key: g.key, label: g.title }));
  const items = SERVICE_GROUPS.flatMap((g) => (SERVICE_PHOTOS[g.key] ?? []).map((p) => ({ ...p, tags: [g.key], ...sized(p.src) })));
  const details = Object.fromEntries(SERVICE_GROUPS.map((g) => [g.key, (
    <section className="mx-group" aria-labelledby={`mx-g-${g.key}`}>
      <h2 className="mx-group-title" id={`mx-g-${g.key}`}>{g.title}</h2>
      {g.slugs.map((slug) => SERVICES.find((s) => s.slug === slug)!).map((s) => (
        <article key={s.slug} className="mx-service">
          <h3>{s.h1}</h3>
          <p>{s.body}</p>
        </article>
      ))}
    </section>
  )]));
  return (
    <PageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(LD) }} />
      <article className="lx lx--index">
        <MasonryIndex title={SERVICES_PAGE.h1} sub="PMC / Architecture / Interior design / BIM" h1="title"
          filters={filters} items={items} details={details} hash all={false} />
      </article>
    </PageShell>
  );
}
