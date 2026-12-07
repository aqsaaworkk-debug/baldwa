import type { Metadata } from 'next';
import PageShell from '@/components/PageShell';
import AboutSlides from '@/components/AboutSlides';
import { ABOUT, ORG_LD } from '@/data/site';

export const metadata: Metadata = {
  title: ABOUT.title,
  description: ABOUT.description,
  alternates: { canonical: ABOUT.path },
  openGraph: { title: ABOUT.title, description: ABOUT.description, type: 'website' },
};

// About (client, 2026-11-27, after "Recording 2026-11-27 165937.mp4"): five full-screen slides on dark navy, moved sideways by
// the scroll (AboutSlides.tsx, about-slides.css). The SEO H1 is the grey line under the first slide's "About Us".
export default function AboutPage() {
  return (
    <PageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ORG_LD) }} />
      <AboutSlides />
    </PageShell>
  );
}
