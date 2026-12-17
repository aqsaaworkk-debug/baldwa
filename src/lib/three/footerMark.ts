// The footer logo built in 3D (FooterMark.tsx; client, 2026-12-17: "it should give a feel like it's getting constructed ...
// first a grid then the drawing starts, but no circles, then it gets constructed, a realistic 3D effect").
// A drafting board (grid, straight construction lines and dimensions, then the logo's outlines in pen) on which the logo's
// parts are extruded into solids one by one, lit and casting shadows; then the finished mark stands up off the board to face
// the viewer. Everything is a pure function of the state `S` (written by the GSAP timeline in FooterMark.tsx), so rewinding
// it restores the scene. Units: logo viewBox units / 100; the sun's centre on the horizon line is the origin of the drawing.
import * as THREE from 'three';
import { BARS, PIECES, RAYS, SUN, WORD } from '@/components/Logo';

export const VB = { x: 258, y: 66, w: 862, h: 980 };
const FOV = 30;
const PI = Math.PI;
// the drawing's coordinates: x right, y up (the logo's y runs down)
const X = (x: number) => (x - SUN.cx) / 100;
const Y = (y: number) => (SUN.cy - y) / 100;
const FOOT = Y(BARS[1].y + BARS[1].h); // the foot of the lower bar: the mark stands on it
const MID = { x: X(VB.x + VB.w / 2), y: Y(VB.y + VB.h / 2) }; // the middle of the mark's box

// colours: the site's palette in light, on the footer's navy
const C = {
  deep: '#1c2836', paper: '#f2ede7', stone: '#d8cfc2', stoneDark: '#7d776f', gold: '#f4b251', sun: '#ef6a1f', sunGlow: '#f08a3a',
};

// order the parts are drawn in pen and then built (the foundation first, the sun last)
export const PARTS = ['bars', 'm-a', 'm-d', 'm-b', 'm-e', 'm-c', 'm-f', 'm-g', 'word', 'sun', 'rays'] as const;
export type Part = (typeof PARTS)[number];

export type State = {
  grid: number; hz: number; ax: number; sl: number; dim: number; draft: number;
  ol: Record<Part, number>; ex: Record<Part, number>;
  sun: number; edges: number; stand: number; board: number;
  az: number; el: number; dist: number; sheen: number;
};
export const initialState = (): State => ({
  grid: 0, hz: 0, ax: 0, sl: 0, dim: 0, draft: 1,
  ol: Object.fromEntries(PARTS.map((p) => [p, 0])) as Record<Part, number>,
  ex: Object.fromEntries(PARTS.map((p) => [p, 0])) as Record<Part, number>,
  sun: 0, edges: 0, stand: 0, board: 1,
  az: -22, el: 62, dist: 1.15, sheen: -1,
});

const pairs = (d: string) => {
  const n = d.match(/-?\d+(\.\d+)?/g)!.map(Number), out: [number, number][] = [];
  for (let i = 0; i < n.length; i += 2) out.push([X(n[i]), Y(n[i + 1])]);
  return out;
};
const shapeOf = (pts: [number, number][]) => {
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]);
  pts.slice(1).forEach(([x, y]) => s.lineTo(x, y)); s.closePath(); return s;
};
const rect = (x: number, y: number, w: number, h: number): [number, number][] =>
  [[X(x), Y(y)], [X(x + w), Y(y)], [X(x + w), Y(y + h)], [X(x), Y(y + h)]];
const SUN_R = SUN.r / 100;
const sunOutline = (): [number, number][] => [
  ...Array.from({ length: 41 }, (_, i) => { const a = PI - (PI * i) / 40; return [SUN_R * Math.cos(a), SUN_R * Math.sin(a)] as [number, number]; }),
  [-SUN_R, 0],
];

/** A line drawn by a pen: set(t) shows the first t of its length. Points in drawing coordinates, on the board. */
class Pen {
  line: THREE.Line; private pts: THREE.Vector3[]; private cum: number[]; private buf: Float32Array; private dashed: boolean;
  constructor(pts: [number, number][], mat: THREE.LineBasicMaterial | THREE.LineDashedMaterial, lift = .004) {
    this.pts = pts.map(([x, y]) => new THREE.Vector3(x, lift, -y));
    this.cum = [0]; for (let i = 1; i < this.pts.length; i++) this.cum.push(this.cum[i - 1] + this.pts[i].distanceTo(this.pts[i - 1]));
    this.buf = new Float32Array(this.pts.length * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.buf, 3));
    this.line = new THREE.Line(g, mat); this.line.frustumCulled = false;
    this.dashed = mat instanceof THREE.LineDashedMaterial;
    this.last = -1; this.set(0);
  }
  private last: number;
  set(t: number) {
    t = Math.min(1, Math.max(0, t)); if (t === this.last) return; this.last = t;
    const L = this.cum[this.cum.length - 1] * t; let p = this.pts[0];
    for (let i = 0; i < this.pts.length; i++) {
      if (this.cum[i] <= L) p = this.pts[i];
      else { const a = this.pts[i - 1], b = this.pts[i], k = (L - this.cum[i - 1]) / (this.cum[i] - this.cum[i - 1]); p = a.clone().lerp(b, k); }
      this.buf.set([p.x, p.y, p.z], i * 3);
      if (this.cum[i] > L) { for (let j = i + 1; j < this.pts.length; j++) this.buf.set([p.x, p.y, p.z], j * 3); break; }
    }
    this.line.geometry.attributes.position.needsUpdate = true;
    this.line.geometry.computeBoundingSphere();
    if (this.dashed) this.line.computeLineDistances();
    this.line.visible = t > 0;
  }
}

export type MarkScene = {
  render: (S: State, pointer: { x: number; y: number }, drift: number) => void;
  resize: (w: number, h: number, boxH: number) => void;
  dispose: () => void;
};

export async function createMarkScene(canvas: HTMLCanvasElement): Promise<MarkScene> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  // drawn at twice the screen's resolution (three at most), so the mark's edges stay crisp (client, 2026-12-17: "blurry")
  renderer.setPixelRatio(Math.min((window.devicePixelRatio || 1) * 2, 3));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(C.deep, 30, 80);
  const camera = new THREE.PerspectiveCamera(FOV, 1, .5, 200);
  let restDist = 30;

  // light: a soft sky, a warm key from the upper left that casts the shadows, a cool fill, a passing sheen, the sun's own glow
  scene.add(new THREE.HemisphereLight('#c9d3dd', C.deep, .5 * PI));
  const key = new THREE.DirectionalLight('#fff1dc', 1.5 * PI);
  key.position.set(-6, 11, 8); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.shadow.radius = 4;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight('#9fb3c8', .35 * PI); fill.position.set(7, 3, 6); scene.add(fill);
  const sheen = new THREE.DirectionalLight('#fff6e6', 0); sheen.position.set(-8, 4, 10); scene.add(sheen);

  // the board: a grid (a line every 0.54, a stronger one every 2.16, through the sun's centre) and a floor that only
  // catches shadows
  const board = new THREE.Group(); scene.add(board);
  const gridLines = (step: number, every: number, skip: boolean) => {
    const v: number[] = [], R = 22, n = Math.round(R / step);
    for (let i = -n; i <= n; i++) {
      if (skip && i % every === 0) continue;
      const c = i * step;
      v.push(c, 0, -R, c, 0, R, -R, 0, c, R, 0, c);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g;
  };
  const gMinorMat = new THREE.LineBasicMaterial({ color: C.paper, transparent: true, opacity: 0, depthWrite: false });
  const gMajorMat = new THREE.LineBasicMaterial({ color: C.paper, transparent: true, opacity: 0, depthWrite: false });
  const minor = new THREE.LineSegments(gridLines(.54, 4, true), gMinorMat);
  const major = new THREE.LineSegments(gridLines(2.16, 1, false), gMajorMat);
  [minor, major].forEach((l) => { l.position.y = .001; board.add(l); });
  const floorMat = new THREE.ShadowMaterial({ color: '#0a1119', opacity: .5, depthWrite: false });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), floorMat);
  floor.rotation.x = -PI / 2; floor.receiveShadow = true; board.add(floor);

  // pen lines: construction (straight only), then the logo's outlines
  const mk = (opacity: number, dashed = false) => dashed
    ? new THREE.LineDashedMaterial({ color: C.paper, transparent: true, opacity, dashSize: .16, gapSize: .11, depthWrite: false })
    : new THREE.LineBasicMaterial({ color: C.paper, transparent: true, opacity, depthWrite: false });
  const solidMat = mk(.55), dashMat = mk(.36, true), dimMat = mk(.42), inkMat = new THREE.LineBasicMaterial({ color: '#fff6ea', transparent: true, opacity: .9, depthWrite: false });
  const base = { solid: .55, dash: .36, dim: .42, ink: .9 };
  // the outer sides, run on past the apex and below the horizon (x on the left side's line at height y; mirrored right)
  const slope = (SUN.cx - 290) / (SUN.cy - 97), apexY = Y(97);
  const left = (y: number) => X(290) + slope * y, right = (y: number) => -left(y);
  const pens = {
    hz: new Pen([[-13, 0], [13, 0]], solidMat),
    ax: new Pen([[0, -5.5], [0, 11]], solidMat),
    sl: [new Pen([[left(-2.6), -2.6], [left(apexY + 1.4), apexY + 1.4]], dashMat), new Pen([[right(-2.6), -2.6], [right(apexY + 1.4), apexY + 1.4]], dashMat)],
    dim: [] as Pen[],
    ol: {} as Record<Part, Pen[]>,
  };
  // dimensions: the base's width under the mark, with extension lines and ticks (the height on the right was taken out on
  // request, client 2026-12-17: "one extra line")
  const dy = FOOT - .7, t = .16;
  pens.dim = [
    new Pen([[X(290), -.05], [X(290), dy - .2]], dashMat), new Pen([[X(1082), -.05], [X(1082), dy - .2]], dashMat),
    new Pen([[X(290), dy], [X(1082), dy]], dimMat),
    new Pen([[X(290) - t, dy - t], [X(290) + t, dy + t]], dimMat), new Pen([[X(1082) - t, dy - t], [X(1082) + t, dy + t]], dimMat),
  ];
  const closed = (p: [number, number][]) => [...p, p[0]];
  PARTS.forEach((p) => { pens.ol[p] = []; });
  BARS.forEach((b) => pens.ol.bars.push(new Pen(closed(rect(b.x, b.y, b.w, b.h)), inkMat, .006)));
  PIECES.forEach((pc) => pens.ol[pc.c as Part].push(new Pen(closed(pairs(pc.d)), inkMat, .006)));
  pens.ol.sun.push(new Pen(sunOutline(), inkMat, .006));
  RAYS.forEach((d) => pens.ol.rays.push(new Pen(closed(pairs(d)), inkMat, .006)));
  // the name: its letters' box, as a draftsman would block it in
  pens.ol.word.push(new Pen(closed(rect(BARS[1].x + 6, BARS[0].y + 34, WORD.length, WORD.y - BARS[0].y - 34)), dashMat, .006));
  const allPens = [pens.hz, pens.ax, ...pens.sl, ...pens.dim, ...PARTS.flatMap((p) => pens.ol[p])];
  allPens.forEach((p) => board.add(p.line));

  // the mark: solids extruded from the drawing. It turns about the foot of the lower bar, so it lies on the board while
  // it is built and stands on that edge at the end.
  const mark = new THREE.Group(); mark.position.set(0, 0, -FOOT); scene.add(mark);
  const inner = new THREE.Group(); inner.position.y = -FOOT; mark.add(inner);
  const stone = new THREE.MeshStandardMaterial({ color: C.stone, roughness: .55, metalness: .04 });
  const strip = new THREE.MeshStandardMaterial({ color: '#e6ded2', roughness: .5, metalness: .04 });
  const core = new THREE.MeshStandardMaterial({ color: C.gold, roughness: .42, metalness: .08, emissive: C.gold, emissiveIntensity: .1 });
  // the sun and its rays in the logo's own orange, standing a little proud of the gold triangle
  const sunMat = new THREE.MeshStandardMaterial({ color: C.sun, roughness: .4, emissive: C.sunGlow, emissiveIntensity: .1 });
  const rayMat = new THREE.MeshStandardMaterial({ color: C.sun, roughness: .45, emissive: C.sunGlow, emissiveIntensity: .08 });
  const edgeMat = new THREE.LineBasicMaterial({ color: '#fff6ea', transparent: true, opacity: 0, depthWrite: false });
  // as the mark stands up it takes the logo's own colours (client, 2026-12-17; Logo.tsx): the gold gradient #FBCB36 to
  // #F4A30C running from top left to bottom right over the triangle and, separately, over the bars and name; the inner
  // triangle #F9B514; the sun and rays #EF5A12. Each part gets its own material so it can take its place on the gradient.
  const tints: [THREE.Color, THREE.Color, THREE.Color][] = [];
  const tint = (m: THREE.MeshStandardMaterial, to: THREE.Color | string) => { tints.push([m.color, m.color.clone(), new THREE.Color(to)]); return m; };
  const GOLD_A = new THREE.Color('#FBCB36'), GOLD_B = new THREE.Color('#F4A30C');
  // exactly the logo's colours (client, 2026-12-17; a softened gold was tried the same day and taken back)
  const gold = (t: number) => GOLD_A.clone().lerp(GOLD_B, t);
  // where a point falls on the gradient: (u + v) / 2 over its group's box (the triangle 290-1082 x 97-810; bars and name 287-1093 x 828-1018)
  const onTri = (x: number, y: number) => ((x - 290) / 792 + (y - 97) / 713) / 2;
  const onWord = (x: number, y: number) => ((x - 287) / 806 + (y - 828) / 190) / 2;
  tint(core, '#F9B514'); tint(sunMat, '#EF5A12'); tint(rayMat, '#EF5A12');
  [sunMat, rayMat].forEach((m) => tints.push([m.emissive, m.emissive.clone(), new THREE.Color('#EF5A12')])); // its glow too
  const solids: Record<Part, THREE.Object3D[]> = Object.fromEntries(PARTS.map((p) => [p, []])) as unknown as Record<Part, THREE.Object3D[]>;
  const extrude = (shape: THREE.Shape, depth: number, mat: THREE.Material, part: Part) => {
    const bt = Math.min(.025, depth * .1);
    const g = new THREE.ExtrudeGeometry(shape, { depth: depth - bt * 2, bevelEnabled: true, bevelThickness: bt, bevelSize: .01, bevelSegments: 2, curveSegments: 40 });
    g.translate(0, 0, bt);
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true;
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), edgeMat); m.add(e);
    inner.add(m); solids[part].push(m); return m;
  };
  BARS.forEach((b) => extrude(shapeOf(rect(b.x, b.y, b.w, b.h)), .3, tint(stone.clone(), gold(onWord(b.x + b.w / 2, b.y + b.h / 2))), 'bars'));
  PIECES.forEach((pc) => {
    const part = pc.c as Part, outer = part === 'm-a' || part === 'm-d';
    const n = pc.d.match(/\d+/g)!.map(Number), cx = n.filter((_, i) => i % 2 === 0), cy = n.filter((_, i) => i % 2 === 1);
    const at = onTri(cx.reduce((a, b) => a + b) / cx.length, cy.reduce((a, b) => a + b) / cy.length);
    extrude(shapeOf(pairs(pc.d)), part === 'm-g' ? .42 : outer ? .62 : .5, part === 'm-g' ? core : tint((outer ? stone : strip).clone(), gold(at)), part);
  });
  const sunShape = new THREE.Shape(); sunShape.moveTo(-SUN_R, 0); sunShape.absarc(0, 0, SUN_R, PI, 0, true); sunShape.closePath();
  extrude(sunShape, .6, sunMat, 'sun');
  RAYS.forEach((d) => extrude(shapeOf(pairs(d)), .52, rayMat, 'rays'));
  // the name: its letters cut from a canvas, stacked in thin slices for depth (the front one lit, the ones behind darker)
  await document.fonts?.load?.(`900 ${WORD.size}px Archivo`).catch(() => undefined);
  const k = 2, cw = (BARS[1].w + 20) * k, ch = (BARS[1].y - BARS[0].y) * k;
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const ctx = cv.getContext('2d')!;
  ctx.font = `900 ${WORD.size * k}px Archivo, 'Arial Black', sans-serif`; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fff';
  const tw = ctx.measureText('BALDWA').width;
  ctx.setTransform((WORD.length * k) / tw, 0, 0, 1, (cw - WORD.length * k) / 2, 0);
  ctx.fillText('BALDWA', 0, (WORD.y - BARS[0].y) * k);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const word = new THREE.Group(); inner.add(word); solids.word.push(word);
  const plane = new THREE.PlaneGeometry(cw / k / 100, ch / k / 100);
  const wx = X(SUN.cx), wy = Y(BARS[0].y + (BARS[1].y - BARS[0].y) / 2);
  const SL = 12, WD = .24;
  for (let i = 0; i < SL; i++) {
    const front = i === SL - 1;
    const m = new THREE.Mesh(plane, tint(new THREE.MeshStandardMaterial({
      map: tex, alphaTest: .5, roughness: .55,
      color: front ? C.stone : new THREE.Color(C.stoneDark).lerp(new THREE.Color(C.stone), i / SL * .5),
    }), front ? gold(onWord(SUN.cx, 925)) : new THREE.Color('#7a5410').lerp(gold(onWord(SUN.cx, 925)), i / SL * .5)));
    m.position.set(wx, wy, (WD * (i + 1)) / SL); word.add(m);
  }
  // the sun's own light, growing as it rises
  const sunLight = new THREE.PointLight('#ffb862', 0, 5, 2); sunLight.position.set(0, .9, 1.4); inner.add(sunLight);

  // the fog fades the far board, never the mark
  inner.traverse((o) => { const m = (o as THREE.Mesh).material; if (m && !Array.isArray(m)) (m as THREE.MeshStandardMaterial).fog = false; });

  const KEY = new THREE.Vector3(-6, 11, 8), LEAN = .1;
  const target = new THREE.Vector3(), flatC = new THREE.Vector3(MID.x, 0, -MID.y), standC = new THREE.Vector3();
  let pX = 0, pY = 0;

  const render = (S: State, pointer: { x: number; y: number }, drift: number) => {
    gMinorMat.opacity = .075 * S.grid * S.board; gMajorMat.opacity = .14 * S.grid * S.board;
    floorMat.opacity = .5 * S.board;
    pens.hz.set(S.hz); pens.ax.set(S.ax);
    pens.sl.forEach((p) => p.set(S.sl));
    pens.dim.forEach((p, i) => p.set(S.dim * pens.dim.length - i * .55));
    PARTS.forEach((p) => pens.ol[p].forEach((pen, i) => pen.set(S.ol[p] * (1 + pens.ol[p].length * .15) - i * .15)));
    solidMat.opacity = base.solid * S.draft; dashMat.opacity = base.dash * S.draft; dimMat.opacity = base.dim * S.draft; inkMat.opacity = base.ink * S.draft;
    PARTS.forEach((p) => solids[p].forEach((o) => { const e = S.ex[p]; o.scale.z = Math.max(e, 1e-3); o.visible = e > .002; }));
    edgeMat.opacity = .5 * S.edges;
    const k = THREE.MathUtils.smoothstep(S.stand, .25, 1); // the colours change while it stands up, then hold
    tints.forEach(([c, a, b]) => c.copy(a).lerp(b, k));
    sunMat.emissiveIntensity = .1 + .45 * S.sun; rayMat.emissiveIntensity = .08 + .3 * S.sun; core.emissiveIntensity = .08 + .08 * S.sun;
    sunLight.intensity = 1.6 * PI * S.sun;

    // the pointer and the drift turn the standing mark a little
    pX += (pointer.x - pX) * .06; pY += (pointer.y - pY) * .06;
    // standing, it leans back a little (client, 2026-12-17: "a little laid back, it's coming too much in front")
    mark.rotation.x = -PI / 2 * (1 - S.stand) + S.stand * (-LEAN + pY * .1 + drift * .015);
    mark.rotation.y = S.stand * (pX * .18 + drift * .07);

    // the camera: on a sphere round what it looks at, from the board's middle to the standing mark's middle
    standC.set(MID.x, MID.y - FOOT, -FOOT + .3);
    target.copy(flatC).lerp(standC, S.stand);
    const r = S.dist * restDist, el = S.el * PI / 180, az = S.az * PI / 180;
    camera.position.set(target.x + r * Math.sin(az) * Math.cos(el), target.y + r * Math.sin(el), target.z + r * Math.cos(az) * Math.cos(el));
    camera.lookAt(target);
    key.target.position.copy(target); key.position.copy(target).add(KEY); // the shadows follow what the camera looks at

    sheen.position.set(S.sheen * 10, 5, 10); sheen.intensity = 1.1 * PI * Math.max(0, 1 - S.sheen * S.sheen);
    renderer.render(scene, camera);
  };

  // the camera's distance at rest puts the mark's box exactly over the page's box for it (boxH px of the canvas's h)
  const resize = (w: number, h: number, boxH: number) => {
    renderer.setSize(w, h, true);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const visH = (VB.h / 100) * (h / boxH);
    restDist = visH / (2 * Math.tan((FOV * PI) / 360));
    Object.assign(scene.fog as THREE.Fog, { near: restDist * 1.1, far: restDist * 2.6 });
  };

  const dispose = () => {
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      mats.forEach((x) => x.dispose());
    });
    tex.dispose(); renderer.dispose();
  };

  return { render, resize, dispose };
}
