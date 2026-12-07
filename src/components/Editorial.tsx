import type { ReactNode } from 'react';

// Building blocks of the Contact page (minimal editorial layout, 2026-11-27, after essajeesatelier.com/about-essajees-atelier;
// About, Projects and Services have their own layouts since): one centred column on the almond page, each section a row with
// its heading on the left and its content on the right, hairline rules between sections. Styles: inner.css.

// A section: heading (and an optional small label above it) on the left, content on the right.
// `as="h1"` for the page's opening row; `sub` is a quieter second line of the heading (part of the same heading element).
export function Row({ id, label, title, sub, as: H = 'h2', children, className = '' }: {
  id?: string; label?: string; title: string; sub?: string; as?: 'h1' | 'h2'; children?: ReactNode; className?: string;
}) {
  const hid = id ? `${id}-title` : undefined;
  return (
    <section className={`lx-row ${className}`} id={id} aria-labelledby={hid}>
      <div className="lx-side lx-rv">
        {label && <p className="lx-label">{label}</p>}
        <H className="lx-title" id={hid}>{title}{sub && <span className="lx-title-sub">{sub}</span>}</H>
      </div>
      <div className="lx-main lx-rv">{children}</div>
    </section>
  );
}

export const Rule = () => <hr className="lx-rule" />;
