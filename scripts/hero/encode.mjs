// Encodes every PNG in public/hero as AVIF and WebP next to it (HeroZoom.tsx serves AVIF, then WebP, then the PNG), keeping
// the alpha channel and the canvas size. Uses sharp, which ships with Next.js. Rerun after replacing any layer.
// Run:  node scripts/hero/encode.mjs
import { readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'hero');
for (const f of readdirSync(dir).filter((n) => n.endsWith('.png'))) {
  const src = join(dir, f), base = src.slice(0, -4);
  await sharp(src).avif({ quality: 62, effort: 6 }).toFile(`${base}.avif`);
  await sharp(src).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toFile(`${base}.webp`);
  console.log('encoded', f);
}
