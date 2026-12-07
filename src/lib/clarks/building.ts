// Clarks Udaipur Resort & Spa, rebuilt procedurally from the client's front elevation (scripts/clarks/_elevation-ref.png)
// and site plan: five hip-roofed blocks (two glazed floors with full-width balconies over a plain base storey) on a long
// podium deck, a colonnade of glazed and stone bays under the deck, the entrance stair and stone retaining wall at the
// west end with a lower wing above it, planters with cypresses, trees behind and shrubs in front.
// Metres; x along the facade (centre 0), y up (arrival level 0), +z towards the road. Proportions are taken from the
// elevation drawing at one scale (apex 19 m above arrival, as its levels give); the drawing's "≈ 108 m" length does not
// match its own heights at that scale, so the drawn proportions win.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PAPER } from './config';
import { lineMaterial, pencilMaterial, rng, segmentsGeometry } from './pencil';
import { treeTexture, type TreeKind } from './trees';

export type Anim = { obj: THREE.Object3D; o: number }; // o: 0..1 along the facade, west to east (drives the stagger)

const BLOCKS = [-26.4, -13.2, 0, 13.2, 26.4];
const CORES = [-19.8, -6.6, 6.6, 19.8];
const PX = 31.9; // podium half length
const COLS = Array.from({ length: 11 }, (_, i) => -30.6 + i * 6.12);
const Z_FRONT = 6.4, Z_BACK = -24;
const DECK = 5.3; // podium deck level (+570)
const LV = { slab1: 9.5, gl1: 9.8, slab2: 12.3, gl2: 12.6, eave: 14.9, roof: 15.4 };
const BF = -8.6; // block front face
const ord = (x: number) => THREE.MathUtils.clamp((x + 45) / 90, 0, 1);

export function buildClarks() {
  const root = new THREE.Group();
  const M = {
    wall: pencilMaterial('#F1ECE2'),
    glass: pencilMaterial('#7E8386'),
    railGlass: pencilMaterial('#C9CCCB'),
    stone: pencilMaterial('#D9D2C5', 'stone'),
    roof: pencilMaterial('#E4DED2', 'roof'),
    pot: pencilMaterial('#D2CABC'),
    ground: pencilMaterial(PAPER, 'ground', false),
  };
  const edge = lineMaterial(0.82, 1);
  let seed = 1;

  const A = {
    columns: [] as Anim[], podium: [] as Anim[], deck: [] as Anim[], stair: [] as Anim[], blocks: [] as Anim[],
    slabs: [] as (Anim & { lvl: number })[], spans: [] as Anim[], rails: [] as Anim[], eaves: [] as Anim[],
    roofs: [] as Anim[], props: [] as Anim[], trees: [] as Anim[],
  };

  const withLines = (mesh: THREE.Mesh, deg = 30) => {
    const e = new THREE.EdgesGeometry(mesh.geometry, deg);
    mesh.add(new THREE.LineSegments(segmentsGeometry(e.attributes.position.array, { overshoot: true, sketch: true, jitter: 0.035, seed: seed++ }), edge));
    e.dispose();
    return mesh;
  };
  const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = root) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    withLines(m);
    parent.add(m);
    return m;
  };
  // box from extents; 'b' = grows up from its base, 'k' = grows forward (+z) from its back face, 'c' = centred base (scale x)
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, anchor: 'b' | 'k' = 'b') => {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    if (anchor === 'k') return mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, d / 2), mat, (x0 + x1) / 2, y0, z0);
    return mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), mat, (x0 + x1) / 2, y0, (z0 + z1) / 2);
  };

  // ---- ground: the drawing paper
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), M.ground);
  ground.receiveShadow = true;
  root.add(ground);

  // ---- podium: arrival storey, colonnade, deck
  A.podium.push({ obj: box(-PX, PX, 0, 4.7, Z_BACK, 4.3, M.wall), o: 0.3 });
  COLS.forEach((x) => A.columns.push({ obj: box(x - 0.35, x + 0.35, 0, 4.7, 5.25, 5.95, M.wall), o: ord(x) }));
  const detA: number[] = []; // windows, mullions, rails: drawn in the assembly stage
  const detB: number[] = []; // paving, joints and secondary lines: drawn with the shading
  const seg = (arr: number[], a: number[], b: number[]) => arr.push(a[0], a[1], a[2], b[0], b[1], b[2]);
  const rectV = (arr: number[], x0: number, x1: number, y0: number, y1: number, z: number) => {
    seg(arr, [x0, y0, z], [x1, y0, z]); seg(arr, [x1, y0, z], [x1, y1, z]); seg(arr, [x1, y1, z], [x0, y1, z]); seg(arr, [x0, y1, z], [x0, y0, z]);
  };
  const rectSide = (arr: number[], x: number, z0: number, z1: number, y0: number, y1: number) => {
    seg(arr, [x, y0, z0], [x, y0, z1]); seg(arr, [x, y0, z1], [x, y1, z1]); seg(arr, [x, y1, z1], [x, y1, z0]); seg(arr, [x, y1, z0], [x, y0, z0]);
  };
  for (let i = 0; i < COLS.length - 1; i++) {
    const x0 = COLS[i] + 0.35, x1 = COLS[i + 1] - 0.35, cx = (x0 + x1) / 2;
    const glass = i % 2 === 0;
    A.podium.push({ obj: box(x0, x1, 0, 4.7, 4.3, 4.5, glass ? M.glass : M.stone), o: ord(cx) });
    if (glass) {
      for (const f of [-0.25, 0, 0.25]) seg(detA, [cx + f * (x1 - x0), 0, 4.52], [cx + f * (x1 - x0), 4.7, 4.52]);
      seg(detA, [x0, 3.7, 4.52], [x1, 3.7, 4.52]);
    }
  }
  A.deck.push({ obj: box(-PX, PX, 4.7, DECK, Z_BACK, Z_FRONT, M.wall), o: 0.5 });
  A.deck.push({ obj: box(-PX, PX, DECK, DECK + 0.6, 6.0, Z_FRONT, M.wall), o: 0.5 });
  A.deck.push({ obj: box(-PX, -PX + 0.4, DECK, DECK + 0.6, -8, 6.0, M.wall), o: 0.1 });
  A.deck.push({ obj: box(PX - 0.4, PX, DECK, DECK + 0.6, -8, 6.0, M.wall), o: 0.9 });
  COLS.forEach((x) => A.props.push({ obj: box(x - 0.11, x + 0.11, DECK + 0.6, DECK + 1.35, 6.09, 6.31, M.wall), o: ord(x) }));
  A.spans.push({ obj: box(-PX, PX, DECK + 1.3, DECK + 1.42, 6.08, 6.32, M.wall), o: 0.5 });
  // deck paving
  for (let z = -6; z < 6; z += 3) seg(detB, [-PX + 0.4, DECK + 0.01, z], [PX - 0.4, DECK + 0.01, z]);
  for (let x = -30; x <= 30; x += 3) seg(detB, [x, DECK + 0.01, -7.5], [x, DECK + 0.01, 5.9]);

  // ---- west end: stone retaining wall, entrance stair, lower wing
  A.podium.push({ obj: box(-44, -PX, 0, DECK, Z_BACK, 1, M.stone), o: 0.05 });
  {
    const n = 16, rise = DECK / n, run = 0.5, x0 = -PX - n * run;
    const s = new THREE.Shape();
    s.moveTo(x0, 0);
    for (let i = 0; i < n; i++) { s.lineTo(x0 + i * run, (i + 1) * rise); s.lineTo(x0 + (i + 1) * run, (i + 1) * rise); }
    s.lineTo(-PX, 0);
    s.lineTo(x0, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false });
    A.stair.push({ obj: mesh(g, M.wall, 0, 0, 1.2), o: 0.08 });
    // handrail with posts
    seg(detA, [x0, 1.0, 4.12], [-PX, DECK + 1.0, 4.12]);
    for (let i = 0; i <= n; i += 3) { const x = x0 + i * run; const y = Math.min(DECK, (i + 1) * rise); seg(detA, [x, y, 4.12], [x, y + 1.0, 4.12]); }
  }
  A.blocks.push({ obj: box(-42, -35, DECK, 13.2, -20, -8, M.wall), o: 0.06 });
  A.eaves.push({ obj: box(-42.2, -34.8, 13.2, 13.7, -20.2, -7.8, M.wall), o: 0.06 });
  rectV(detA, -41.2, -35.8, 9.8, 12.2, -7.98);
  for (const x of [-39.4, -37.6]) seg(detA, [x, 9.8, -7.98], [x, 12.2, -7.98]);
  rectV(detA, -40.4, -38.4, DECK, 8.2, -7.98);

  // ---- blocks
  const roofGeo = (hx: number, hz: number, h: number) => {
    const p = [
      [-hx, 0, hz], [hx, 0, hz], [0, h, 0], [hx, 0, hz], [hx, 0, -hz], [0, h, 0],
      [hx, 0, -hz], [-hx, 0, -hz], [0, h, 0], [-hx, 0, -hz], [-hx, 0, hz], [0, h, 0],
      [-hx, 0, hz], [-hx, 0, -hz], [hx, 0, -hz], [-hx, 0, hz], [hx, 0, -hz], [hx, 0, hz], // soffit
    ].flat();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    return g;
  };
  BLOCKS.forEach((cx) => {
    const o = ord(cx);
    A.blocks.push({ obj: box(cx - 5.15, cx + 5.15, DECK, LV.eave, -19, BF, M.wall), o });
    for (const s of [-1, 1]) A.blocks.push({ obj: box(cx + s * 4.9 - 0.25, cx + s * 4.9 + 0.25, DECK, LV.eave, BF, -8.0, M.wall), o });
    A.spans.push({ obj: box(cx - 4.65, cx + 4.65, LV.gl1, LV.slab2, BF, BF + 0.15, M.glass), o });
    A.spans.push({ obj: box(cx - 4.65, cx + 4.65, LV.gl2, LV.eave, BF, BF + 0.15, M.glass), o });
    [LV.slab1, LV.slab2].forEach((y, lvl) => {
      A.slabs.push({ obj: box(cx - 4.9, cx + 4.9, y, y + 0.3, BF, BF + 1.7, M.wall, 'k'), o, lvl });
      A.rails.push({ obj: box(cx - 4.9, cx + 4.9, y + 0.3, y + 1.4, BF + 1.62, BF + 1.7, M.railGlass), o });
    });
    A.eaves.push({ obj: box(cx - 5.4, cx + 5.4, LV.eave, LV.roof, -19.3, -7.8, M.wall), o });
    // roof: fascia and hip roof in one group that pitches up from the eave plane
    const roof = new THREE.Group();
    roof.position.set(cx, LV.roof, -13.5);
    mesh(new THREE.BoxGeometry(12.6, 0.25, 13.4).translate(0, 0.125, 0), M.wall, 0, 0, 0, roof);
    mesh(roofGeo(6.3, 6.7, 3.6), M.roof, 0, 0.25, 0, roof);
    root.add(roof);
    A.roofs.push({ obj: roof, o });
    // mullions and transoms on both glazed floors, side windows, base doors
    for (const [y0, y1] of [[LV.gl1, LV.slab2], [LV.gl2, LV.eave]]) {
      for (let i = 1; i < 7; i++) { const x = cx - 4.65 + (9.3 * i) / 7; seg(detA, [x, y0, BF + 0.16], [x, y1, BF + 0.16]); }
      seg(detA, [cx - 4.65, y1 - 0.55, BF + 0.16], [cx + 4.65, y1 - 0.55, BF + 0.16]);
      for (const s of [-1, 1]) { rectSide(detA, cx + s * 5.16, -16.5, -13, y0 + 0.2, y1 - 0.3); rectSide(detA, cx + s * 5.16, -12.2, -10, y0 + 0.2, y1 - 0.3); }
    }
    for (const dx of [-3, 0, 3]) rectV(detA, cx + dx - 0.9, cx + dx + 0.9, DECK, DECK + 2.9, BF - 0.01);
    // planters and shrubs on the deck in front of each block
    for (const s of [-1, 1]) A.props.push({ obj: box(cx + s * 4.2 - 0.7, cx + s * 4.2 + 0.7, DECK, DECK + 0.6, -6.6, -5.6, M.pot), o });
  });
  CORES.forEach((x) => {
    A.blocks.push({ obj: box(x - 1.45, x + 1.45, DECK, 16.3, -17, -10.5, M.wall), o: ord(x) });
    rectV(detB, x - 0.6, x + 0.6, 8, 14.5, -10.49);
  });
  // cypress pots in the recesses between blocks and at the ends
  const potX = [...CORES, -30.9, 30.9];
  potX.forEach((x) => {
    const p = mesh(new THREE.CylinderGeometry(0.55, 0.42, 0.9, 20).translate(0, 0.45, 0), M.pot, x, DECK, -9.4);
    A.props.push({ obj: p, o: ord(x) });
  });

  // ---- trees: camera-facing pencil billboards
  const treeGroup = new THREE.Group();
  root.add(treeGroup);
  const variants: Record<TreeKind, { texture: THREE.Texture; aspect: number }[]> = {
    broad: [1, 2, 3, 4].map((s) => treeTexture('broad', s)),
    cypress: [1, 2].map((s) => treeTexture('cypress', s + 10)),
    shrub: [1, 2, 3].map((s) => treeTexture('shrub', s + 20)),
  };
  const treeMats = new Map<THREE.Texture, THREE.MeshBasicMaterial>();
  const billboards: THREE.Mesh[] = [];
  const r = rng(42);
  const tree = (kind: TreeKind, x: number, y: number, z: number, h: number) => {
    const v = variants[kind][Math.floor(r() * variants[kind].length)];
    let mat = treeMats.get(v.texture);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ map: v.texture, transparent: true, depthWrite: false, alphaTest: 0.02, toneMapped: false });
      treeMats.set(v.texture, mat);
    }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(h * v.aspect, h).translate(0, h / 2, 0), mat);
    m.position.set(x, y, z);
    m.scale.setScalar(0.0001);
    treeGroup.add(m);
    billboards.push(m);
    A.trees.push({ obj: m, o: ord(x) });
    return m;
  };
  potX.forEach((x) => tree('cypress', x, DECK + 0.85, -9.4, 4.4 + r() * 0.6));
  BLOCKS.forEach((cx) => [-1, 1].forEach((s) => tree('shrub', cx + s * 4.2, DECK + 0.5, -6.1, 1.3)));
  for (let x = -50; x <= 50; x += 7 + r() * 3) tree('broad', x + (r() - 0.5) * 3, 0, -29 - r() * 6, 16 + r() * 8);
  for (const [x, z, h] of [[-50, -8, 13], [-52, 4, 11], [-47, 12, 8], [40, -14, 14], [43, -2, 12], [41, 10, 9], [-42.5, -4, 7], [-40.5, -1, 6]] as const) {
    tree('broad', x, x < -40 && x > -44 ? DECK : 0, z, h);
  }
  for (let x = -40; x <= 37; x += 3 + r() * 1.5) tree('shrub', x, 0, 8.2 + r() * 1.2, 1.3 + r() * 0.8);
  for (let x = -40; x <= -34; x += 2.2) tree('shrub', x, DECK, -2 + r(), 1.2);

  // ---- the site plan drawn on the paper (0-3 s)
  const planSets: { segs: number[]; press: number; o0: number; o1: number }[] = [];
  const set = (press: number, o0: number, o1: number) => { const s = { segs: [] as number[], press, o0, o1 }; planSets.push(s); return s.segs; };
  const Y = 0.03;
  const rectP = (arr: number[], x0: number, x1: number, z0: number, z1: number) => {
    seg(arr, [x0, Y, z0], [x1, Y, z0]); seg(arr, [x1, Y, z0], [x1, Y, z1]); seg(arr, [x1, Y, z1], [x0, Y, z1]); seg(arr, [x0, Y, z1], [x0, Y, z0]);
  };
  const cons = set(0.32, 0, 0.14);
  for (const z of [Z_FRONT, Z_BACK, BF]) seg(cons, [-80, Y, z], [80, Y, z]);
  for (const x of [-PX, PX, -44]) seg(cons, [x, Y, -60], [x, Y, 40]);
  const main = set(1, 0.1, 0.5);
  rectP(main, -PX, PX, Z_BACK, Z_FRONT);
  rectP(main, -44, -PX, Z_BACK, 1);
  COLS.forEach((x) => rectP(main, x - 0.35, x + 0.35, 5.25, 5.95));
  seg(main, [-PX, Y, 4.3], [PX, Y, 4.3]);
  BLOCKS.forEach((cx) => rectP(main, cx - 5.15, cx + 5.15, -19, -8));
  rectP(main, -42, -35, -20, -8);
  const sec = set(0.85, 0.35, 0.75);
  BLOCKS.forEach((cx) => {
    rectP(sec, cx - 6.3, cx + 6.3, -20.2, -6.8);
    for (const [x, z] of [[-6.3, -6.7], [6.3, -6.7], [6.3, 6.7], [-6.3, 6.7]]) seg(sec, [cx + x, Y, -13.5 + z], [cx, Y, -13.5]);
    seg(sec, [cx - 4.9, Y, -6.9], [cx + 4.9, Y, -6.9]);
  });
  CORES.forEach((x) => rectP(sec, x - 1.45, x + 1.45, -17, -10.5));
  { const x0 = -PX - 8; rectP(sec, x0, -PX, 1.2, 4.2); for (let i = 1; i < 16; i++) seg(sec, [x0 + i * 0.5, Y, 1.2], [x0 + i * 0.5, Y, 4.2]); }
  const ctx = set(0.7, 0.55, 0.95);
  // the road sweeping round the front of the site (site plan), drawn as two kerb lines
  const road = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-90, 0, 40), new THREE.Vector3(-58, 0, 22), new THREE.Vector3(-30, 0, 17), new THREE.Vector3(10, 0, 18),
    new THREE.Vector3(42, 0, 14), new THREE.Vector3(54, 0, -4), new THREE.Vector3(60, 0, -40), new THREE.Vector3(66, 0, -80),
  ]);
  for (const off of [-3.5, 3.5]) {
    const pts = road.getSpacedPoints(90);
    for (let i = 0; i < pts.length - 1; i++) {
      const t = road.getTangentAt(i / (pts.length - 1));
      const n = new THREE.Vector3(-t.z, 0, t.x).multiplyScalar(off);
      const t2 = road.getTangentAt((i + 1) / (pts.length - 1));
      const n2 = new THREE.Vector3(-t2.z, 0, t2.x).multiplyScalar(off);
      seg(ctx, [pts[i].x + n.x, Y, pts[i].z + n.z], [pts[i + 1].x + n2.x, Y, pts[i + 1].z + n2.z]);
    }
  }
  // path from the road to the stair
  seg(ctx, [-41, Y, 4.2], [-44, Y, 15]); seg(ctx, [-38, Y, 4.2], [-40, Y, 15.5]);
  // tree crowns in plan: scribbled circles
  const circ = (cx: number, cz: number, rad: number) => {
    const n = 22;
    let prev: number[] | null = null;
    for (let i = 0; i <= n * 1.25; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = rad * (1 + Math.sin(a * 7 + cx) * 0.06 + (r() - 0.5) * 0.06);
      const p = [cx + Math.cos(a) * rr, Y, cz + Math.sin(a) * rr];
      if (prev) seg(ctx, prev, p);
      prev = p;
    }
  };
  A.trees.forEach(({ obj }) => {
    const m = obj as THREE.Mesh<THREE.PlaneGeometry>;
    if (m.position.y < 1) circ(m.position.x, m.position.z, Math.max(0.8, m.geometry.parameters.width * 0.32));
  });
  // dimension line along the front, with ticks
  const dz = 12;
  seg(ctx, [-PX, Y, dz], [PX, Y, dz]);
  for (const x of [-PX, PX]) { seg(ctx, [x, Y, Z_FRONT + 1], [x, Y, dz + 1.5]); seg(ctx, [x - 0.8, Y, dz + 0.8], [x + 0.8, Y, dz - 0.8]); }
  // north arrow (site plan) with an N
  { const nx = -50, nz = 26; circ(nx, nz, 3); seg(ctx, [nx, Y, nz + 3.6], [nx, Y, nz - 4.2]); seg(ctx, [nx, Y, nz - 4.2], [nx - 0.9, Y, nz - 2.6]); seg(ctx, [nx, Y, nz - 4.2], [nx + 0.9, Y, nz - 2.6]);
    const lz = nz - 6.5; seg(ctx, [nx - 0.7, Y, lz + 0.9], [nx - 0.7, Y, lz - 0.9]); seg(ctx, [nx - 0.7, Y, lz - 0.9], [nx + 0.7, Y, lz + 0.9]); seg(ctx, [nx + 0.7, Y, lz + 0.9], [nx + 0.7, Y, lz - 0.9]); }

  const planGeos = planSets.map((s, i) => segmentsGeometry(s.segs, {
    overshoot: true, sketch: true, jitter: 0.08, press: s.press, seed: 100 + i,
    order: (mx) => s.o0 + (s.o1 - s.o0 - 0.06) * ord(mx),
  }));
  const plan = lineMaterial(0.85, 0, 0.06);
  root.add(new THREE.LineSegments(mergeGeometries(planGeos), plan));
  planGeos.forEach((g) => g.dispose());

  const detailA = lineMaterial(0.75, 0, 0.08);
  root.add(new THREE.LineSegments(segmentsGeometry(detA, { overshoot: true, sketch: true, jitter: 0.03, seed: 200, order: (mx) => 0.9 * ord(mx) }), detailA));
  const detailB = lineMaterial(0.4, 0, 0.1);
  root.add(new THREE.LineSegments(segmentsGeometry(detB, { overshoot: true, seed: 300, order: (mx) => 0.88 * ord(mx) }), detailB));

  // ---- title lettering on the sheet, front right (from the client's site plan sheet)
  const textCanvas = document.createElement('canvas');
  textCanvas.width = 2048;
  textCanvas.height = 640;
  const textTex = new THREE.CanvasTexture(textCanvas);
  textTex.anisotropy = 8;
  const text = new THREE.ShaderMaterial({
    uniforms: { map: { value: textTex }, uReveal: { value: 0 }, uColor: { value: edge.uniforms.uColor.value }, uOpacity: { value: 0.85 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float uReveal; uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv;
      void main(){ float a = texture2D(map, vUv).a; float m = smoothstep(vUv.x - 0.05, vUv.x, uReveal * 1.1 - 0.03); gl_FragColor = vec4(uColor, a * m * uOpacity); }`,
    transparent: true,
    depthWrite: false,
  });
  const textPlane = new THREE.Mesh(new THREE.PlaneGeometry(40, 12.5).rotateX(-Math.PI / 2), text);
  textPlane.position.set(24, 0.04, 31);
  root.add(textPlane);
  const drawText = (family: string) => {
    const c = textCanvas.getContext('2d')!;
    c.clearRect(0, 0, textCanvas.width, textCanvas.height);
    c.fillStyle = '#000';
    c.strokeStyle = '#000';
    c.textBaseline = 'alphabetic';
    c.font = `300 150px ${family}`;
    c.letterSpacing = '22px';
    c.fillText('CLARKS UDAIPUR', 40, 200);
    c.font = `400 64px ${family}`;
    c.letterSpacing = '30px';
    c.fillText('RESORT & SPA', 46, 320);
    c.lineWidth = 3;
    c.beginPath(); c.moveTo(40, 380); c.lineTo(1500, 384); c.stroke();
    c.font = `300 58px ${family}`;
    c.letterSpacing = '6px';
    c.fillText('Site plan (top view)', 46, 480);
    textTex.needsUpdate = true;
  };
  drawText('sans-serif');

  // hide every animated part until the timeline brings it in
  for (const list of Object.values(A)) for (const a of list) {
    if (A.trees.includes(a)) continue;
    a.obj.scale.set(1, 0.0001, 1);
  }

  return { root, A, plan, detailA, detailB, edge, text, drawText, treeGroup, billboards, materials: M };
}

export type Clarks = ReturnType<typeof buildClarks>;
