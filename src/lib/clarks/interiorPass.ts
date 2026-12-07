// Last pass of the Clarks film: the paper the camera "goes through" at the window, the image shots drawn onto it (SLIDES
// in config.ts: the two interiors, then the construction photo and the completed resort at the end). In each shot the
// graphite sketch appears stroke by stroke, firm lines first, then the client's colour image washes in from the left
// behind a ragged watercolour edge, keeping a trace of the pencil; where the image's alpha is clear (the sky of the
// exterior renders) the paper stays. Slow push-ins and pans, and the paper grain and vignette over the whole frame.
import * as THREE from 'three';
import { GLSL_NOISE, PENCIL } from './pencil';
import { SIZE, SLIDES, VIGNETTE } from './config';

const N = SLIDES.length;
const each = (f: (i: number) => string) => Array.from({ length: N }, (_, i) => f(i)).join('\n');

export function interiorShader() {
  const uniforms: Record<string, THREE.IUniform> = {
    tDiffuse: { value: null },
    uFrame: { value: SIZE.w / SIZE.h },
    uPaper: PENCIL.uPaper,
    uInk: PENCIL.uInk,
    uPaperMix: { value: 0 },
    uVignette: { value: VIGNETTE },
  };
  SLIDES.forEach((s, i) => {
    Object.assign(uniforms, {
      [`tSk${i}`]: { value: null }, [`tCol${i}`]: { value: null }, [`uAsp${i}`]: { value: s.aspect }, [`uSk${i}`]: { value: s.sketch ? 1 : 0 },
      [`uAlpha${i}`]: { value: 0 }, [`uRev${i}`]: { value: 0 }, [`uWash${i}`]: { value: 0 }, [`uZoom${i}`]: { value: 1 }, [`uPan${i}`]: { value: 0 },
    });
  });
  return {
    uniforms,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
uniform sampler2D tDiffuse;
uniform float uFrame;
uniform vec3 uPaper, uInk;
uniform float uPaperMix, uVignette;
${each((i) => `uniform sampler2D tSk${i}, tCol${i}; uniform float uAsp${i}, uSk${i}, uAlpha${i}, uRev${i}, uWash${i}, uZoom${i}, uPan${i};`)}
varying vec2 vUv;
${GLSL_NOISE}
vec2 coverUV(float asp, float zoom, float pan){
  vec2 s = asp > uFrame ? vec2(uFrame / asp, 1.0) : vec2(1.0, asp / uFrame);
  s /= zoom;
  vec2 c = vec2(0.5, 0.5 + pan * (1.0 - s.y) * 0.5);
  return c + (vUv - 0.5) * s;
}
vec3 slide(sampler2D sk, sampler2D col, float asp, float zoom, float pan, float rev, float wash, float pencil, vec3 under, vec3 paper){
  vec2 uv = coverUV(asp, zoom, pan);
  float g = texture2D(sk, uv).r;
  float dark = 1.0 - g;
  // pencil strokes: streaks along a 30 degree drawing direction sweep across the sheet, firm lines come first
  vec2 q = mat2(0.866, -0.5, 0.5, 0.866) * vUv;
  float streak = vnoise(vec2(q.x * 3.0, q.y * 90.0)) * 0.6 + vnoise(vUv * 14.0) * 0.4;
  float thr = vUv.x * 0.62 + (1.0 - vUv.y) * 0.18 + streak * 0.28 - dark * 0.35;
  float m = smoothstep(thr - 0.03, thr + 0.03, rev * 1.55 - 0.42);
  // without a pencil stage the colour washes in over whatever is under it (the shot before)
  vec3 drawn = pencil > 0.5 ? mix(paper, mix(paper, uInk, dark * 0.92), m) : under;
  // colour wash from the left, ragged edge, a trace of the pencil left over the colour; clear alpha keeps the paper
  vec4 c4 = texture2D(col, uv);
  vec3 c = c4.rgb * mix(1.0, pow(g, 2.2), 0.16 * pencil);
  float wn = vnoise(vUv * vec2(6.0, 3.0)) * 0.18 + vnoise(vUv * 40.0) * 0.05;
  float e = wash * 1.6 - 0.2;
  float wm = 1.0 - smoothstep(e - 0.1, e + 0.1, vUv.x + wn);
  // inside the washed area: the colour image, and plain paper where it is clear (its sky), never the shot under it
  return mix(drawn, mix(paper, c, c4.a), wm);
}
void main(){
  vec3 base = texture2D(tDiffuse, vUv).rgb;
  float gr = 0.6 * vnoise(vUv * vec2(480.0, 270.0)) + 0.4 * vnoise(vUv * vec2(1500.0, 840.0));
  vec3 paper = uPaper * (0.975 + 0.05 * gr);
  vec3 col = base;
  if (uPaperMix > 0.0005) {
    vec3 layer = paper;
${each((i) => `    if (uAlpha${i} > 0.0005) layer = mix(layer, slide(tSk${i}, tCol${i}, uAsp${i}, uZoom${i}, uPan${i}, uRev${i}, uWash${i}, uSk${i}, layer, paper), uAlpha${i});`)}
    col = mix(base, layer, uPaperMix);
  }
  // fine tooth of the paper over everything, and a soft graphite vignette
  col *= 0.985 + 0.03 * gr;
  vec2 d = (vUv - 0.5) * vec2(1.0, 0.8);
  col *= 1.0 - uVignette * smoothstep(0.3, 0.75, length(d));
  gl_FragColor = vec4(col, 1.0);
}`,
  };
}
