// Pencil trees for the Clarks film, drawn procedurally on a canvas (scalloped canopies, flicked cypress foliage, trunks,
// hatching on the shaded side) and stood up in the scene as camera-facing billboards. Canopies are filled with paper so
// a tree in front hides what is behind it, as in a hand drawing.
import * as THREE from 'three';
import { PAPER, INK } from './config';
import { rng } from './pencil';

export type TreeKind = 'broad' | 'cypress' | 'shrub';

// canvas colours are sRGB, straight from the hex (THREE.Color would hand back linear values)
const INK_RGB = [1, 3, 5].map((i) => parseInt(INK.slice(i, i + 2), 16)).join(',');
const inkA = (a: number) => `rgba(${INK_RGB},${a})`;
const hex = (h: string) => h;

function scallop(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a0: number, a1: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, a0, a1);
  ctx.stroke();
}

function hatchIn(ctx: CanvasRenderingContext2D, r: () => number, x0: number, y0: number, x1: number, y1: number, gap: number, ang: number, alpha: number) {
  const dx = Math.cos(ang), dy = Math.sin(ang);
  const len = Math.hypot(x1 - x0, y1 - y0);
  for (let s = -len; s < len; s += gap * (0.8 + r() * 0.5)) {
    const cx = (x0 + x1) / 2 - dy * s, cy = (y0 + y1) / 2 + dx * s;
    ctx.strokeStyle = inkA(alpha * (0.6 + r() * 0.4));
    ctx.lineWidth = 1.2 + r();
    ctx.beginPath();
    ctx.moveTo(cx - dx * len, cy - dy * len);
    ctx.lineTo(cx + dx * len, cy + dy * len);
    ctx.stroke();
  }
}

function broad(ctx: CanvasRenderingContext2D, W: number, H: number, r: () => number) {
  const cx = W / 2, cy = H * 0.4, rx = W * 0.4, ry = H * 0.33;
  ctx.lineCap = 'round';
  // trunk and branches
  ctx.strokeStyle = inkA(0.85);
  for (let i = 0; i < 4; i++) {
    ctx.lineWidth = 2.4 + r() * 1.5;
    const off = (i - 1.5) * W * 0.008;
    ctx.beginPath();
    ctx.moveTo(cx + off, H);
    ctx.bezierCurveTo(cx + off + (r() - 0.5) * 20, H * 0.82, cx + off + (r() - 0.5) * 30, H * 0.7, cx + off * 2 + (r() - 0.5) * 40, H * 0.55);
    ctx.stroke();
  }
  // canopy blobs: filled with paper, then outlined with scallops on the outer side
  const blobs: [number, number, number][] = [];
  for (let i = 0; i < 26; i++) {
    let x = 0, y = 0;
    do { x = (r() * 2 - 1); y = (r() * 2 - 1); } while (x * x + y * y > 1);
    blobs.push([cx + x * rx * 0.78, cy + y * ry * 0.78, W * (0.1 + r() * 0.07)]);
  }
  ctx.fillStyle = hex(PAPER);
  ctx.globalAlpha = 0.94;
  for (const [x, y, rr] of blobs) { ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
  // inner branches showing through
  ctx.strokeStyle = inkA(0.35);
  for (let i = 0; i < 7; i++) {
    ctx.lineWidth = 1.2 + r();
    ctx.beginPath();
    ctx.moveTo(cx + (r() - 0.5) * 20, H * 0.6);
    ctx.quadraticCurveTo(cx + (r() - 0.5) * rx, cy + r() * ry * 0.5, cx + (r() - 0.5) * rx * 1.4, cy - r() * ry * 0.6);
    ctx.stroke();
  }
  // silhouette scallops
  for (const [x, y, rr] of blobs) {
    const a = Math.atan2(y - cy, x - cx);
    const n = 3 + Math.floor(r() * 3);
    for (let j = 0; j < n; j++) {
      const aa = a + (j - n / 2) * 0.55 + (r() - 0.5) * 0.3;
      const px = x + Math.cos(aa) * rr * 0.85, py = y + Math.sin(aa) * rr * 0.85;
      ctx.strokeStyle = inkA(0.55 + r() * 0.35);
      ctx.lineWidth = 1.6 + r() * 1.2;
      scallop(ctx, px, py, rr * (0.22 + r() * 0.12), aa - 1.3, aa + 1.3);
    }
  }
  // leaf texture: small c-strokes, denser low and right (shade side)
  for (let i = 0; i < 260; i++) {
    let x = 0, y = 0;
    do { x = (r() * 2 - 1); y = (r() * 2 - 1); } while (x * x + y * y > 0.85);
    const shade = 0.5 + 0.5 * (x * 0.6 + y * 0.8);
    if (r() > 0.25 + shade * 0.75) continue;
    const px = cx + x * rx, py = cy + y * ry;
    ctx.strokeStyle = inkA(0.25 + shade * 0.45);
    ctx.lineWidth = 1.2 + r() * 0.8;
    const a = r() * Math.PI * 2;
    scallop(ctx, px, py, W * (0.012 + r() * 0.014), a, a + 2.4);
  }
  // shade hatching, clipped to the canopy, lower right
  ctx.save();
  ctx.beginPath();
  for (const [x, y, rr] of blobs) { ctx.moveTo(x + rr, y); ctx.arc(x, y, rr * 0.9, 0, Math.PI * 2); }
  ctx.clip();
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.35, cy + ry * 0.35, rx * 0.75, ry * 0.65, 0, 0, Math.PI * 2);
  ctx.clip();
  hatchIn(ctx, r, cx - rx * 0.4, cy - ry * 0.3, cx + rx, cy + ry, W * 0.016, -0.9, 0.35);
  ctx.restore();
}

function cypress(ctx: CanvasRenderingContext2D, W: number, H: number, r: () => number) {
  const cx = W / 2, top = H * 0.03, bot = H * 0.93, hw = W * 0.4;
  const prof = (t: number) => hw * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.08)), 0.75) * (0.6 + 0.4 * t);
  ctx.lineCap = 'round';
  ctx.strokeStyle = inkA(0.8);
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(cx, H); ctx.lineTo(cx, bot - 10); ctx.stroke();
  ctx.fillStyle = hex(PAPER);
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) { const t = i / 40; ctx.lineTo(cx - prof(t), top + (bot - top) * t); }
  for (let i = 40; i >= 0; i--) { const t = i / 40; ctx.lineTo(cx + prof(t), top + (bot - top) * t); }
  ctx.fill();
  // wavy outline
  for (const side of [-1, 1]) {
    ctx.strokeStyle = inkA(0.85);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const x = cx + side * (prof(t) + Math.sin(t * 60 + side) * W * 0.015);
      const y = top + (bot - top) * t;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // foliage flicks, heavier on the right
  for (let i = 0; i < 420; i++) {
    const t = r();
    const w = prof(t);
    const x = cx + (r() * 2 - 1) * w * 0.9;
    const y = top + (bot - top) * t;
    const shade = (x - cx) / (w + 1);
    if (r() > 0.45 + shade * 0.5) continue;
    ctx.strokeStyle = inkA(0.45 + Math.max(0, shade) * 0.4);
    ctx.lineWidth = 1.2 + r() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + W * 0.03, y - H * 0.01, x + W * 0.02 * (r() - 0.3), y - H * 0.03);
    ctx.stroke();
  }
}

function shrub(ctx: CanvasRenderingContext2D, W: number, H: number, r: () => number) {
  const blobs: [number, number, number][] = [];
  for (let i = 0; i < 9; i++) blobs.push([W * (0.15 + 0.7 * r()), H * (0.45 + 0.3 * r()), H * (0.2 + r() * 0.16)]);
  ctx.fillStyle = hex(PAPER);
  for (const [x, y, rr] of blobs) { ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillRect(W * 0.12, H * 0.7, W * 0.76, H * 0.3);
  ctx.lineCap = 'round';
  for (const [x, y, rr] of blobs) {
    for (let j = 0; j < 4; j++) {
      const a = -Math.PI / 2 + (j - 1.5) * 0.7 + (r() - 0.5) * 0.4;
      ctx.strokeStyle = inkA(0.5 + r() * 0.4);
      ctx.lineWidth = 1.6 + r();
      scallop(ctx, x + Math.cos(a) * rr * 0.8, y + Math.sin(a) * rr * 0.8, rr * 0.3, a - 1.2, a + 1.2);
    }
  }
  for (let i = 0; i < 70; i++) {
    const x = W * (0.15 + 0.7 * r()), y = H * (0.4 + 0.55 * r());
    ctx.strokeStyle = inkA(0.2 + (y / H) * 0.4);
    ctx.lineWidth = 1.2;
    const a = r() * Math.PI * 2;
    scallop(ctx, x, y, H * 0.03, a, a + 2.2);
  }
  ctx.strokeStyle = inkA(0.7);
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(W * 0.08, H * 0.985); ctx.lineTo(W * 0.92, H * 0.985); ctx.stroke();
}

const DIMS: Record<TreeKind, [number, number]> = { broad: [1024, 1024], cypress: [384, 1024], shrub: [768, 384] };

export function treeTexture(kind: TreeKind, seed: number) {
  const [W, H] = DIMS[kind];
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const r = rng(seed * 977 + 13);
  if (kind === 'broad') broad(ctx, W, H, r);
  else if (kind === 'cypress') cypress(ctx, W, H, r);
  else shrub(ctx, W, H, r);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return { texture: t, aspect: W / H };
}
