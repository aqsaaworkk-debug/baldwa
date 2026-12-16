// Vector redraw of the Baldwa sunrise emblem (original PNG: /public/brand/baldwa-logo.png).
// Each part has a class (m-a … m-g, m-sun, m-word) so the intro can animate it.
// `id` keeps gradient ids unique when the logo appears several times on the page.
// The geometry is exported for the footer's logo animation (FooterMark.tsx), so both draw the same mark.

import type { SVGProps } from 'react';

const RAY_LENGTH: Record<number, number> = { 168: 132, 146: 150, 123: 158, 90: 186, 57: 158, 34: 150, 12: 132 };

/** The sun's centre on the horizon line (viewBox units). */
export const SUN = { cx: 687, cy: 810, r: 75 };
export const SUN_D = `M${SUN.cx - SUN.r} ${SUN.cy} A${SUN.r} ${SUN.r} 0 0 1 ${SUN.cx + SUN.r} ${SUN.cy}Z`;

/** The sun's rays, in order from left to right. */
export const RAYS = Object.entries(RAY_LENGTH).map(([deg, r2]) => {
  const cx = SUN.cx, cy = SUN.cy, a = (Number(deg) * Math.PI) / 180, w = 0.085, r1 = 92;
  const pts = [
    [cx + r2 * Math.cos(a), cy - r2 * Math.sin(a)],
    [cx + r1 * Math.cos(a + w), cy - r1 * Math.sin(a + w)],
    [cx + r1 * Math.cos(a - w), cy - r1 * Math.sin(a - w)],
  ];
  return 'M' + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L') + 'Z';
}).reverse();

/** The triangle's seven pieces (the last, the inner triangle, in its own flat gold). */
export const PIECES: { c: string; d: string; fill?: string }[] = [
  { c: 'm-a', d: 'M687 97 L735 183 L390 810 L290 810Z' },
  { c: 'm-b', d: 'M752 212 L763 231 L441 810 L429 810Z' },
  { c: 'm-c', d: 'M774 250 L785 269 L487 810 L475 810Z' },
  { c: 'm-d', d: 'M795 287 L1082 810 L982 810 L745 380Z' },
  { c: 'm-e', d: 'M724 416 L944 810 L931 810 L717 429Z' },
  { c: 'm-f', d: 'M705 452 L905 810 L892 810 L698 465Z' },
  { c: 'm-g', d: 'M687 485 L872 810 L503 810Z', fill: '#F9B514' },
];

/** The wordmark: two bars and BALDWA between them. */
export const BARS = [{ x: 287, y: 828, w: 800, h: 12 }, { x: 287, y: 1005, w: 806, h: 13 }];
export const WORD = { x: 687, y: 989, size: 170, length: 796 };

export function Gradient({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#FBCB36" />
      <stop offset="1" stopColor="#F4A30C" />
    </linearGradient>
  );
}

export function Word(props: SVGProps<SVGTextElement>) {
  return (
    <text x={WORD.x} y={WORD.y} textAnchor="middle" fontFamily="Archivo, 'Arial Black', sans-serif" fontWeight={900} fontSize={WORD.size}
      textLength={WORD.length} lengthAdjust="spacingAndGlyphs" {...props}>BALDWA</text>
  );
}

export default function Logo({ id, label = 'Baldwa' }: { id: string; label?: string }) {
  const grad = `url(#${id}g)`;
  return (
    <svg viewBox="278 86 822 940" xmlns="http://www.w3.org/2000/svg" role="img" aria-label={label}>
      <defs>
        <Gradient id={`${id}g`} />
      </defs>
      <g fill={grad}>
        {PIECES.map((p) => <path key={p.c} className={`m-p ${p.c}`} d={p.d} fill={p.fill} />)}
      </g>
      <g className="m-sun" fill="#EF5A12">
        <path d={SUN_D} />
        {RAYS.map((d) => <path key={d} d={d} />)}
      </g>
      <g className="m-word" fill={grad}>
        {BARS.map((b) => <rect key={b.y} x={b.x} y={b.y} width={b.w} height={b.h} />)}
        <Word />
      </g>
    </svg>
  );
}
