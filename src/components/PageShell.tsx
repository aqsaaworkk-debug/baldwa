import type { ReactNode } from 'react';
import Header from './Header';
import Footer from './Footer';

// Frame for the inner pages: the header (page links shown in it, client 2026-11-24), the page's own content and the footer.
// `crumbs` and `current` are still accepted so older call sites need no change (the breadcrumb is gone). `showCta={false}`
// leaves the footer's Start a project link out (the Contact page, client 2026-12-10).
export default function PageShell({ children, showCta = true }: {
  crumbs?: { label: string; href?: string }[];
  current?: string;
  children: ReactNode;
  showCta?: boolean;
}) {
  return (
    <>
      <Header inline />
      <main className="pg">{children}</main>
      <Footer showFilm={false} showCta={showCta} />
    </>
  );
}
