import type { Metadata } from 'next';
import PageShell from '@/components/PageShell';
import MasonryIndex from '@/components/MasonryIndex';
import { PROJECTS_PAGE } from '@/data/site';
import { PROJECT_PHOTOS } from '@/data/projects';
import { sized } from '@/lib/imageSizes';

export const metadata: Metadata = {
  title: PROJECTS_PAGE.title,
  description: PROJECTS_PAGE.description,
  alternates: { canonical: PROJECTS_PAGE.path },
  openGraph: { title: PROJECTS_PAGE.title, description: PROJECTS_PAGE.description, type: 'website' },
};

// Projects (client, 2026-11-27, after an "ALL PROJECTS" reference image): "All projects" in capitals, the SEO H1 as the grey
// line under it, a hairline, the categories as centred text filters, and every photo in a four-column masonry
// (MasonryIndex.tsx). Photos: PROJECT_PHOTOS in src/data/projects.ts. Categories with no photos are left out.
const CATS = ['Residential', 'Commercial', 'Industrial', 'Hospitality', 'Healthcare'] as const; // Healthcare: hospital and clinic renders (client, 2026-12-17)

export default function ProjectsPage() {
  const filters = CATS.filter((c) => PROJECT_PHOTOS.some((p) => p.category === c)).map((c) => ({ key: c.toLowerCase(), label: c }));
  const items = PROJECT_PHOTOS.map((p) => ({ src: p.src, alt: p.alt, label: p.label, tags: [p.category.toLowerCase()], colBreak: p.colBreak, ...sized(p.src) }));
  return (
    <PageShell>
      <article className="lx lx--index">
        <MasonryIndex title="All projects" sub={PROJECTS_PAGE.h1} h1="sub" filters={filters} items={items} />
      </article>
    </PageShell>
  );
}
