import { IMAGE_SIZES } from '@/data/imageSizes';

// Pixel size and srcset for a gallery image (performance, 2026-12-03): the smaller copies from scripts/thumbs.py plus the
// original as the largest candidate. Used on the server (Projects and Services pages), so the size table never ships as JS.
export function sized(src: string) {
  const s = IMAGE_SIZES[src];
  if (!s) return {};
  return { w: s.w, h: s.h, srcSet: s.s.length ? [...s.s.map(([p, w]) => `${p} ${w}w`), `${src} ${s.w}w`].join(', ') : undefined };
}
