// The site plan drawn in pen on card 6, the industrial plant (WalkStory.tsx; client, 2026-12-07: "same as the first card").
// Like the house's plan (housePlan.ts) it is drawn in the photo's pixels (industrial-plant.webp, 1448 x 1086) so that
// when the sheet tilts back (62 degrees about y = 905) the shed's long side lies along the foot of its long side in the
// photo: the near corner N and the long side's far end (N + U) land within ~20 px of the photo's (406,828 and 1340,701
// against 400,810 and 1360,690). The photo is taken from the shed's corner, so the footprint is turned a little on the
// sheet; its gable end (V) is square to the long side, so the drawing reads as a plan (it then runs back behind the shed
// rather than along the photo's gable, which the shed's drawing covers). Everything is placed in the footprint's own
// coordinates (u along the long side, v along the gable, 0..1 inside it). The layout inside is a plausible one only (no real plan was supplied); no names or sizes on it.
import type { PlanItem } from './housePlan';

const N = [390, 800], U = [1040, -200], V = [-68, -354]; // near corner, long side, gable end (sheet px)
const at = (u: number, v: number) => [N[0] + u * U[0] + v * V[0], N[1] + u * U[1] + v * V[1]].map((n) => Math.round(n));
const pt = (u: number, v: number) => at(u, v).join(' ');
const line = (...p: [number, number][]) => 'M' + p.map(([u, v]) => pt(u, v)).join('L');
const quad = (u0: number, v0: number, u1: number, v1: number) => line([u0, v0], [u1, v0], [u1, v1], [u0, v1]) + 'Z';
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const ring = (u: number, v: number, r: number) => { const [x, y] = at(u, v); return circle(x, y, r); };

const P: PlanItem[] = [];
const add = (d: string, w: number, o?: number) => P.push({ d, w, o });

// grid lines along the bays (portal frames every fifth of the long side) and across, with their bubbles
const GU = [0, .2, .4, .6, .8, 1], GV = [0, .5, 1];
GU.forEach((u, i) => { const [x, y] = at(u, 1.2); P.push({ d: line([u, -.5], [u, 1.12]) + circle(x, y, 15), w: 1, o: .5, label: { x, y, t: String(i + 1) } }); });
GV.forEach((v, i) => { const [x, y] = at(-.1, v); P.push({ d: line([-.06, v], [1.1, v]) + circle(x, y, 15), w: 1, o: .5, label: { x, y, t: 'ABC'[i] } }); });
add('M60 230H1390V1040H60Z', 1.2, .55); // plot boundary

// the shed's outside walls, with the gable end's three roller shutters and the long side's two doors left open
add(line([.04, 0], [0, 0], [0, .16]) + line([0, .3], [0, .42]) + line([0, .56], [0, .68]) + line([0, .82], [0, 1], [1, 1], [1, 0], [.62, 0]) + line([.56, 0], [.25, 0]) + line([.21, 0], [.08, 0]), 10);
// columns at every grid crossing
add(GU.flatMap((u) => GV.map((v) => quad(u - .008, v - .025, u + .008, v + .025))).join(''), 2.2);
// shutters (a leaf drawn across each opening) and the canopies over them outside the gable end
add([.16, .42, .68].map((v) => line([0, v], [0, v + .14])).join(''), 1.6);
add([.13, .39, .65].map((v) => quad(-.11, v, -.005, v + .2)).join(''), 1.4);
// doors on the long side (leaf and swing)
add(line([.04, 0], [.04, .1]) + line([.21, 0], [.21, .1]) + line([.56, 0], [.56, .11]) + line([.62, 0], [.62, .11]), 1.6);
// inside: the office and amenities block at the far end, its rooms and a stair; machine lines down the hall
add(line([.84, 0], [.84, 1]) + line([.84, .5], [1, .5]) + line([.92, 0], [.92, .5]) + line([.92, .75], [1, .75]), 6);
add(Array.from({ length: 7 }, (_, i) => line([.86, .56 + i * .05], [.9, .56 + i * .05])).join(''), 1.2);
add([.15, .38, .61].map((v) => quad(.12, v, .74, v + .1)).join(''), 1.6);
add([.15, .38, .61].flatMap((v) => [.22, .34, .46, .58].map((u) => quad(u, v + .02, u + .06, v + .08))).join(''), 1.1, .8);

// the equipment yard along the long side: its kerb, the pipe rack, the scrubber, the cooling tower, the panel room,
// pumps and the tank canopy at the end
add(line([.06, -.02], [.06, -.24], [1.04, -.24], [1.04, -.02]), 1.6);
add(line([.1, -.07], [.76, -.07]) + line([.1, -.1], [.76, -.1]), 1.2);
add(ring(.12, -.15, 24) + ring(.12, -.15, 14), 1.6);
add(quad(.47, -.04, .58, -.21) + ring(.525, -.125, 26), 1.6);
add(quad(.64, -.04, .72, -.2) + line([.64, -.12], [.72, -.12]), 1.4);
add(ring(.26, -.16, 9) + ring(.3, -.16, 9) + ring(.92, -.16, 9) + ring(.96, -.16, 9), 1.1);
add(quad(.78, -.03, 1.02, -.22) + line([.78, -.03], [1.02, -.22]) + line([1.02, -.03], [.78, -.22]) + ring(.85, -.12, 14), 1.1);
// the chimney behind the far end, and its foundation
add(ring(.93, 1.14, 20) + ring(.93, 1.14, 32), 1.6);

// paving: the drain along the gable end's apron, the road edge, the drive's lane lines
add(line([-.3, -.2], [-.3, 1.1]) + line([-.33, -.2], [-.33, 1.1]), 1.2, .7);
add(line([-.2, -.42], [1.1, -.42]) + line([-.2, -.62], [1.1, -.62]), 1.2, .6);
add([0, .15, .3, .45, .6, .75, .9].map((u) => line([u, -.51], [u + .08, -.51])).join(''), 1, .55);

// dimension lines along the long side and the gable end, north point
add(line([0, -.36], [1, -.36]) + GU.map((u) => line([u - .006, -.34], [u + .006, -.38])).join(''), 1, .6);
add(line([-.2, 0], [-.2, 1]) + GV.map((v) => line([-.19, v - .02], [-.21, v + .02])).join(''), 1, .6);
P.push({ d: circle(150, 160, 26) + 'M150 194V126M138 146L150 126L162 146', w: 1.3, label: { x: 150, y: 216, t: 'N' } });

export const PLANT_PLAN: PlanItem[] = P;
