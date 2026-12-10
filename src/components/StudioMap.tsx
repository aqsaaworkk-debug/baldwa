import { CONTACT } from '@/data/site';

// Contact page map (client, 2026-12-10, after a reference: a single-tone map with a mark at the studio, the
// whole map one link to the location; then the same day: the page's own almond, exactly, and small, under the details).
// The map is Google's embed (no key, loaded only when near the screen), turned grey and set so its ground has the page colour's
// brightness; a page-colour layer over it in the 'color' blend mode then gives it the page's hue, so its ground comes out the page's
// almond exactly (measured: same pixel values as the page beside it), roads a touch lighter, labels and buildings darker. Labels stay
// dark. It can't be dragged (the mark must stay on the studio): a click opens the client's map link instead. Google's own
// logo and terms stay visible at its foot.
export default function StudioMap() {
  const [lat, lng] = CONTACT.address.coords;
  const src = `https://maps.google.com/maps?ll=${lat},${lng}&z=15&t=m&hl=en&output=embed`;
  return (
    <a className="lx-map" href={CONTACT.address.map} target="_blank" rel="noopener noreferrer" aria-label="Open the studio's location in Maps (opens in a new tab)">
      <iframe src={src} title="Map of the area around the studio" loading="lazy" referrerPolicy="no-referrer-when-downgrade" tabIndex={-1} aria-hidden="true" />
      <span className="lx-map-tint" aria-hidden="true" />
      <span className="lx-map-pin" aria-hidden="true">
        <svg viewBox="0 0 24 32" focusable="false"><path d="M12 0C5.4 0 0 5.3 0 11.9 0 20.5 12 32 12 32s12-11.5 12-20.1C24 5.3 18.6 0 12 0Z" fill="currentColor" /><circle cx="12" cy="11.8" r="4.3" fill="var(--paper)" /></svg>
      </span>
    </a>
  );
}
