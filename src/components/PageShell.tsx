import type { ReactNode } from 'react';
import Header from './Header';
import Footer from './Footer';

// Frame for the inner pages: the header (page links shown in it, client 2026-11-24), the page's own content and the footer.
// `crumbs`, `current` and `showCta`
// are still accepted so older call sites need no change; the breadcrumb and the old Start a project band are gone.
export default function PageShell({ children }: {
  crumbs?: { label: string; href?: string }[];
  current?: string;
  children: ReactNode;
  showCta?: boolean;
}) {
  return (
    <>
      <Header inline />
      <main className="pg">{children}</main>
      <Footer showFilm={false} />
    </>
  );
}
