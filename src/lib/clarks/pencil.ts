// Graphite-on-paper shading for the Clarks film.
// Surfaces are three's Lambert material (so shadows and the lights work as usual) with the output replaced: the lit
// brightness picks how many layers of world-space cross-hatching are drawn over the paper, so shading reads as pencil and
// the strokes stay on the surfaces while the camera moves. Before `uHatch` comes up the model is a plain paper model
// with outlines only (the "white card" look of the extrusion stage).
import * as THREE from 'three';
import { INK, PAPER } from './config';

// Shared by every pencil material; the timeline writes them.
export const PENCIL = {
  uHatch: { value: 0 }, // 0 = outlines on paper, 1 = full graphite shading
  uStone: { value: 0 }, // stone coursing on the podium and retaining wall
  uTone: { value: 0.3 }, // faint tonal wash before the hatching
  uPaper: { value: new THREE.Color(PAPER) },
  uInk: { value: new THREE.Color(INK) },
};

export const GLSL_NOISE = /* glsl */ `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}`;

const HATCH = /* glsl */ `
uniform float uHatch; uniform float uStone; uniform float uTone; uniform vec3 uPaper; uniform vec3 uInk;
varying vec3 vWPos; varying vec3 vWNorm;
${GLSL_NOISE}
// One layer of hand hatching: wobbly parallel strokes in world metres, broken into dashes (more gaps in light tones),
// fading to their average tone where they would be finer than a pixel (no moire far away).
float hatchL(vec2 uv, float a, float sp, float k, float seed){
  if (k < 0.002) return 0.0;
  vec2 d = vec2(cos(a), sin(a));
  float al = dot(uv, d) / sp;
  float ac = dot(uv, vec2(-d.y, d.x)) / sp;
  float id = floor(ac);
  float wob = 0.12 * sin(al * 0.35 + id * 1.7 + seed);
  float f = abs(fract(ac + wob) - 0.5) * 2.0;
  float w = fwidth(ac) * 1.5;
  // stroke width grows with darkness, but never past a couple of pixels (thin pencil lines in close-ups too)
  float hw = min(mix(0.10, 0.34, k), (0.9 + 1.4 * k) * w);
  float line = 1.0 - smoothstep(hw - w, hw + w, f);
  float seg = floor(al / 7.0 + h21(vec2(id, seed)) * 7.0);
  line *= step(0.25 * (1.0 - k), h21(vec2(id + seed, seg)));
  line = mix(line, hw * mix(0.7, 1.0, k), smoothstep(0.3, 0.9, w));
  return line * smoothstep(0.0, 0.25, k);
}
// thin lines at whole values of v (hw = half width as a fraction of the spacing), anti-aliased, fading out when sub-pixel
float gridLine(float v, float hw){
  float f = abs(fract(v) - 0.5) * 2.0; float w = fwidth(v) * 2.0;
  return smoothstep(1.0 - hw * 2.0 - w, 1.0 - hw * 2.0 + w, f) * (1.0 - smoothstep(0.25, 0.6, w));
}
`;

const SHADE = /* glsl */ `
#include <opaque_fragment>
{
  float L = pow(clamp(dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0), 1.0 / 2.2);
  vec3 an = abs(normalize(vWNorm));
  vec2 huv = an.y > max(an.x, an.z) ? vWPos.xz : (an.x > an.z ? vWPos.zy : vWPos.xy);
  float k1 = 1.0 - smoothstep(0.62, 0.88, L);
  float k2 = 1.0 - smoothstep(0.42, 0.66, L);
  float k3 = 1.0 - smoothstep(0.20, 0.46, L);
  float ink = hatchL(huv, 0.785, 0.30, k1, 1.0);
  ink = max(ink, hatchL(huv, -0.785, 0.30, k2, 2.0));
  ink = max(ink, hatchL(huv, 0.0, 0.21, k3, 3.0));
#ifdef ROOF
  // tile courses: level lines across every roof plane
  ink = max(ink, gridLine(vWPos.y / 0.36, 0.05) * 0.5);
#endif
#ifdef STONE
  {
    vec2 g = vec2(huv.x / 1.15, huv.y / 0.5);
    g.x += h21(vec2(floor(g.y), 7.0)) * 3.0;
    float mortar = max(gridLine(g.x + 0.5, 0.10), gridLine(g.y + 0.5, 0.16));
    float tone = h21(floor(g) + 3.0);
    float st = max(mortar * 0.8, hatchL(huv, 1.1, 0.16, tone * 0.7, 5.0) * 0.8);
    ink = max(ink, st * uStone * (1.0 - smoothstep(0.5, 0.8, an.y)));  // walls only, not the tops
  }
#endif
  float gr = 0.6 * vnoise(huv * 9.0) + 0.4 * vnoise(huv * 37.0);
  vec3 paper = uPaper * (0.975 + 0.05 * gr);
  vec3 flatC = paper * mix(1.0, 0.86 + 0.14 * L, uTone);
  vec3 shadeC = mix(paper * (0.80 + 0.20 * L), uInk, clamp(ink, 0.0, 1.0) * 0.82);
  gl_FragColor.rgb = mix(flatC, shadeC, uHatch);
}
`;

export type PencilKind = 'plain' | 'roof' | 'stone' | 'ground';

export function pencilMaterial(color: string, kind: PencilKind = 'plain', offset = true) {
  const m = new THREE.MeshLambertMaterial({ color });
  if (kind === 'roof') m.defines = { ROOF: '' };
  if (kind === 'stone') m.defines = { STONE: '' };
  if (kind === 'ground') m.defines = { GROUND: '' };
  // faces sit a hair behind their own outlines so the pencil lines never z-fight with them
  if (offset) {
    m.polygonOffset = true;
    m.polygonOffsetFactor = 1;
    m.polygonOffsetUnits = 1;
  }
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, PENCIL);
    shader.vertexShader = 'varying vec3 vWPos; varying vec3 vWNorm;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vWNorm = normalize(mat3(modelMatrix) * objectNormal);`,
    );
    shader.fragmentShader = HATCH + shader.fragmentShader.replace('#include <opaque_fragment>', SHADE);
  };
  return m;
}

// ---------------------------------------------------------------------------------------------------------------------
// Pencil lines. Each segment carries aT (0 at its start, 1 at its end), aOrder (when it starts drawing, 0..1 of the
// material's uDraw) and aPress (pencil pressure: opacity). A segment draws from its start to its end as uDraw passes it.

const LINE_VS = /* glsl */ `
attribute float aT; attribute float aOrder; attribute float aPress;
uniform float uDraw; uniform float uDur;
varying float vT; varying float vLocal; varying float vPress;
void main(){
  vT = aT; vPress = aPress;
  vLocal = clamp((uDraw - aOrder) / uDur, 0.0, 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const LINE_FS = /* glsl */ `
uniform vec3 uColor; uniform float uOpacity;
varying float vT; varying float vLocal; varying float vPress;
void main(){
  if (vLocal <= 0.0 || vT > vLocal) discard;
  gl_FragColor = vec4(uColor, uOpacity * vPress);
}`;

export function lineMaterial(opacity = 0.85, draw = 1, dur = 0.08) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(INK) },
      uOpacity: { value: opacity },
      uDraw: { value: draw },
      uDur: { value: dur },
    },
    vertexShader: LINE_VS,
    fragmentShader: LINE_FS,
    transparent: true,
    depthWrite: false,
  });
}

// Deterministic random (so the drawing is the same every run and in every export).
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type SegOpts = {
  overshoot?: boolean; // architect's overshoot past the corners
  sketch?: boolean; // a second, lighter, slightly offset stroke per segment
  press?: number; // base pressure
  order?: (mx: number, my: number, mz: number) => number;
  jitter?: number;
  seed?: number;
};

// Flat list [x1,y1,z1, x2,y2,z2, ...] -> line geometry with the drawing attributes.
export function segmentsGeometry(src: ArrayLike<number>, o: SegOpts = {}) {
  const r = rng(o.seed ?? 7);
  const jit = o.jitter ?? 0.05;
  const pos: number[] = [];
  const t: number[] = [];
  const ord: number[] = [];
  const pr: number[] = [];
  const push = (a: number[], b: number[], order: number, press: number) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    t.push(0, 1);
    ord.push(order, order);
    pr.push(press, press);
  };
  for (let i = 0; i + 5 < src.length; i += 6) {
    let a = [src[i], src[i + 1], src[i + 2]];
    let b = [src[i + 3], src[i + 4], src[i + 5]];
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len = Math.hypot(d[0], d[1], d[2]);
    if (len < 1e-5) continue;
    if (o.overshoot) {
      const e = Math.min(0.35, len * 0.06) / len;
      a = [a[0] - d[0] * e, a[1] - d[1] * e, a[2] - d[2] * e];
      b = [b[0] + d[0] * e, b[1] + d[1] * e, b[2] + d[2] * e];
    }
    const order = o.order ? o.order((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2) : 0;
    const press = (o.press ?? 1) * (0.7 + 0.3 * r());
    push(a, b, order, press);
    if (o.sketch) {
      const j = () => (r() - 0.5) * 2 * jit;
      push([a[0] + j(), a[1] + j(), a[2] + j()], [b[0] + j(), b[1] + j(), b[2] + j()], Math.min(1, order + 0.02), press * 0.45);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 1));
  g.setAttribute('aOrder', new THREE.Float32BufferAttribute(ord, 1));
  g.setAttribute('aPress', new THREE.Float32BufferAttribute(pr, 1));
  return g;
}
