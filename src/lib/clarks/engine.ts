// Clarks Udaipur pencil film: renderer, lights, post-processing, the GSAP master timeline and the camera spline.
// Everything on screen is a pure function of the timeline's time, so playing, scrubbing and the frame-by-frame MP4 export
// all show the same frames.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { gsap } from '@/lib/gsap';
import { CAM_A, CAM_B, CAM_SPLIT, DURATION, FPS, PAPER, SIZE, SLIDES, slideFiles, type CamKey } from './config';
import { buildClarks, type Anim } from './building';
import { PENCIL } from './pencil';
import { interiorShader } from './interiorPass';

// ---- camera spline: monotone cubic through the keys, per channel (no overshoot, smooth through every key)
const CH = ['az', 'el', 'd', 'tx', 'ty', 'tz', 'fov'] as const;
function track(keys: CamKey[], t: number) {
  const out = {} as Record<(typeof CH)[number], number>;
  const n = keys.length;
  if (t <= keys[0].t) { for (const c of CH) out[c] = keys[0][c]; return out; }
  if (t >= keys[n - 1].t) { for (const c of CH) out[c] = keys[n - 1][c]; return out; }
  let i = 0;
  while (keys[i + 1].t < t) i++;
  const k0 = keys[i], k1 = keys[i + 1];
  const h = k1.t - k0.t, s = (t - k0.t) / h;
  for (const c of CH) {
    const sec = (a: CamKey, b: CamKey) => (b[c] - a[c]) / (b.t - a.t);
    const tan = (j: number) => {
      if (j === 0 || j === n - 1) return 0;
      const a = sec(keys[j - 1], keys[j]), b = sec(keys[j], keys[j + 1]);
      if (a * b <= 0) return 0;
      const m = (a + b) / 2;
      return Math.sign(m) * Math.min(Math.abs(m), 3 * Math.abs(a), 3 * Math.abs(b));
    };
    const m0 = tan(i) * h, m1 = tan(i + 1) * h;
    const s2 = s * s, s3 = s2 * s;
    out[c] = (2 * s3 - 3 * s2 + 1) * k0[c] + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * k1[c] + (s3 - s2) * m1;
  }
  return out;
}

export class ClarksFilm {
  readonly canvas: HTMLCanvasElement;
  readonly tl: gsap.core.Timeline;
  readonly ready: Promise<void>;
  onTick?: (t: number) => void;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(20, SIZE.w / SIZE.h, 2, 2500);
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private gtao: GTAOPass;
  private bokeh: BokehPass;
  private interior: ShaderPass;
  private c = buildClarks();
  private S = {
    plan: 0, planOp: 0.85, text: 0, detA: 0, detB: 0, hatch: 0, stone: 0, dof: 0, paper: 0,
  };
  // one state per image shot (SLIDES): visible, sketch drawn, colour washed in, push-in, pan
  private slides = SLIDES.map((s) => ({ alpha: 0, rev: 0, wash: 0, zoom: 1, pan: s.pan[0] as number }));
  private anims: Anim[] = [];
  private dirty = true;
  private exporting = false;
  private lastT = -1;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }));
    r.setPixelRatio(1);
    r.setSize(SIZE.w, SIZE.h, false);
    r.setClearColor(PAPER);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;

    this.scene.background = new THREE.Color(PAPER);
    this.scene.add(this.c.root);

    // lights: warm sky fill and a sun from the front left (physical units, x PI as in the site's other scenes)
    const hemi = new THREE.HemisphereLight('#FFFDF7', '#E6DECF', 0.38 * Math.PI);
    const sun = new THREE.DirectionalLight('#FFFFFF', 0.72 * Math.PI);
    sun.position.set(-70, 110, 85);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    const sc = sun.shadow.camera;
    sc.left = -70; sc.right = 70; sc.top = 60; sc.bottom = -60; sc.near = 20; sc.far = 400;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.04;
    sun.shadow.radius = 3;
    this.scene.add(hemi, sun, sun.target);

    // post: MSAA scene -> ambient occlusion -> depth of field -> paper / interiors -> sRGB
    const rt = new THREE.WebGLRenderTarget(SIZE.w, SIZE.h, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(r, rt);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.gtao = new GTAOPass(this.scene, this.camera, SIZE.w, SIZE.h);
    this.gtao.updateGtaoMaterial({ radius: 2.2, distanceExponent: 1, thickness: 3, scale: 1.1, samples: 16 });
    this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 8, rings: 2, samples: 16 });
    this.gtao.blendIntensity = 0.8;
    this.bokeh = new BokehPass(this.scene, this.camera, { focus: 100, aperture: 0, maxblur: 0.005 });
    // the billboard trees are flat cards: keep them out of the AO and depth-of-field depth renders
    for (const pass of [this.gtao, this.bokeh]) {
      const render = pass.render.bind(pass);
      pass.render = (...args: Parameters<typeof render>) => {
        this.c.treeGroup.visible = false;
        render(...args);
        this.c.treeGroup.visible = true;
      };
    }
    this.interior = new ShaderPass(interiorShader());
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.gtao);
    this.composer.addPass(this.bokeh);
    this.composer.addPass(this.interior);
    this.composer.addPass(new OutputPass());

    const A = this.c.A;
    this.anims = Object.values(A).flat();
    this.tl = this.buildTimeline();

    // image shots and the lettering's typeface
    const loader = new THREE.TextureLoader();
    const load = async (url: string, srgb: boolean) => {
      const t = await loader.loadAsync(url);
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = 8;
      return t;
    };
    const u = this.interior.uniforms;
    this.ready = Promise.all([
      ...SLIDES.flatMap((s, i) => {
        const f = slideFiles(s.key);
        return [load(f.sketch, false).then((t) => (u[`tSk${i}`].value = t)), load(f.color, true).then((t) => (u[`tCol${i}`].value = t))];
      }),
      document.fonts.load('300 150px "Josefin Sans Variable"').then(() => this.c.drawText('"Josefin Sans Variable", sans-serif')).catch(() => {}),
    ]).then(() => {
      // compile every program up front so the first seconds of playback do not stutter
      this.tl.time(13);
      this.draw();
      this.tl.time(18);
      this.draw();
      this.tl.time(0);
      this.dirty = true;
    });

    gsap.ticker.add(this.tick);
  }

  // ---------------------------------------------------------------------------------------------------------------
  private buildTimeline() {
    const tl = gsap.timeline({ paused: true });
    const S = this.S;
    const A = this.c.A;
    type Key = keyof typeof S;
    const tw = (key: Key, from: number, to: number, at: number, dur: number, ease = 'power1.inOut') =>
      tl.fromTo(S, { [key]: from }, { [key]: to, duration: dur, ease, immediateRender: false }, at);
    const grow = (list: Anim[], at: number, spread: number, dur: number, axis: 'y' | 'z' | 'x' | 'all', ease = 'power2.out', extra?: (a: Anim) => number) => {
      for (const a of list) {
        const from = { x: 1, y: 1, z: 1 };
        if (axis === 'all') { from.x = from.y = from.z = 0.0001; } else from[axis] = 0.0001;
        tl.fromTo(a.obj.scale, from, { x: 1, y: 1, z: 1, duration: dur, ease, immediateRender: false }, at + a.o * spread + (extra ? extra(a) : 0));
      }
    };

    // 0-3 s: the site plan is drawn on the sheet; the lettering follows
    tw('plan', 0, 1, 0.15, 2.75, 'power1.inOut');
    tw('text', 0, 1, 1.0, 1.9, 'power1.inOut');
    tw('planOp', 0.85, 0.5, 3.2, 2.8);

    // 3-6 s: walls and columns rise out of the paper
    grow(A.columns, 3.0, 0.8, 0.7, 'y', 'power2.out');
    grow(A.podium, 3.15, 0.7, 0.9, 'y', 'power2.out');
    grow(A.stair, 3.3, 0, 1.0, 'y', 'power2.out');
    grow(A.deck, 3.95, 0.25, 0.6, 'y', 'power2.out');
    grow(A.blocks, 4.25, 1.2, 1.1, 'y', 'power3.out');

    // 6-9 s: balconies slide out, glazing and rails go in, eaves, roofs pitch up
    grow(A.slabs, 6.0, 1.0, 0.6, 'z', 'power2.out', (a) => (a as Anim & { lvl: number }).lvl * 0.2);
    grow(A.spans, 6.25, 1.0, 0.7, 'x', 'power2.inOut');
    tw('detA', 0, 1, 6.3, 2.5, 'none');
    grow(A.rails, 6.8, 1.0, 0.5, 'y', 'power2.out');
    grow(A.eaves, 6.9, 1.0, 0.45, 'y', 'power2.out');
    for (const a of A.roofs) {
      tl.fromTo(a.obj.scale, { x: 0.86, y: 0.0001, z: 0.86 }, { x: 1, y: 1, z: 1, duration: 0.9, ease: 'back.out(1.5)', immediateRender: false }, 7.3 + a.o * 1.1);
    }
    grow(A.props, 7.6, 1.0, 0.5, 'all', 'back.out(1.6)');

    // 9-12 s: graphite shading, stone coursing, secondary lines, trees
    tw('hatch', 0, 1, 9.0, 1.8);
    tw('stone', 0, 1, 9.6, 1.8);
    tw('detB', 0, 1, 9.3, 2.2, 'none');
    grow(A.trees, 9.3, 1.9, 0.9, 'all', 'back.out(1.4)');

    // 12-15 s orbit (camera); depth of field comes up
    tw('dof', 0, 1, 12.0, 1.2);
    tw('dof', 1, 0.35, 15.0, 1.0);

    // 15-17 s: into the middle block's first-floor window, through to the paper
    tw('paper', 0, 1, 15.95, 0.8, 'power1.in');

    // an image shot: drawn on the paper, coloured, pushed in; it leaves (fades to paper) at `out` unless it is the last
    const shot = (i: number, at: number, draw: number, washAt: number, wash: number, out: number | null, zoomTo: number, moveEnd?: number) => {
      const o = this.slides[i];
      const end = moveEnd ?? (out === null ? DURATION : out + 0.6);
      const ft = (key: keyof typeof o, from: number, to: number, t0: number, dur: number, ease = 'power1.inOut') =>
        tl.fromTo(o, { [key]: from }, { [key]: to, duration: dur, ease, immediateRender: false }, t0);
      ft('alpha', 0, 1, at - 0.05, 0.05, 'none');
      ft('rev', 0, 1, at + 0.1, draw);
      ft('wash', 0, 1, washAt, wash, 'power2.inOut');
      ft('zoom', 1, zoomTo, at, end - at, 'none');
      ft('pan', SLIDES[i].pan[0], SLIDES[i].pan[1], at, end - at);
      if (out !== null) ft('alpha', 1, 0, out, 0.6);
    };

    // 17-22.8 s: bedroom; 22.8-27.5 s: bay-window lounge
    shot(0, 17.0, 2.7, 20.0, 1.6, 22.2, 1.07);
    shot(1, 22.8, 2.4, 25.6, 1.4, null, 1.06, 28.6);

    // 27.5-29.6 s: the paper clears onto the finished model, seen from the front left like the images that follow
    tw('paper', 1, 0, 27.5, 1.2, 'power1.inOut');
    tw('dof', 0.35, 0.8, 27.5, 1.0);
    tl.fromTo(this.slides[1], { alpha: 1 }, { alpha: 0, duration: 0.01, immediateRender: false }, 28.8);

    // 29.6-40 s (client, 2026-12-02: "at the end add the completed and construction image"): back to paper, the
    // construction photo drawn in pencil and washed into colour, then the completed resort washes straight in over it, with
    // no pencil stage of its own (client, same day); the film ends on it
    tw('paper', 0, 1, 29.4, 0.8, 'power1.inOut');
    shot(2, 30.3, 2.4, 33.0, 1.5, null, 1.05, 35.4);
    shot(3, 35.2, 0, 35.3, 1.9, null, 1.05);

    tl.to({}, { duration: 0 }, DURATION); // the film's length
    return tl;
  }

  // Everything that follows from the time (camera, uniforms, visibility, billboards).
  private applyTime(t: number) {
    const S = this.S;
    const cam = track(t < CAM_SPLIT ? CAM_A : CAM_B, t);
    const az = THREE.MathUtils.degToRad(cam.az), el = THREE.MathUtils.degToRad(cam.el);
    const tgt = new THREE.Vector3(cam.tx, cam.ty, cam.tz);
    this.camera.position.set(tgt.x + cam.d * Math.sin(az) * Math.cos(el), tgt.y + cam.d * Math.sin(el), tgt.z + cam.d * Math.cos(az) * Math.cos(el));
    this.camera.lookAt(tgt);
    if (this.camera.fov !== cam.fov) { this.camera.fov = cam.fov; this.camera.updateProjectionMatrix(); }

    const c = this.c;
    c.plan.uniforms.uDraw.value = S.plan * 1.06;
    c.plan.uniforms.uOpacity.value = S.planOp;
    c.text.uniforms.uReveal.value = S.text;
    c.detailA.uniforms.uDraw.value = S.detA;
    c.detailB.uniforms.uDraw.value = S.detB;
    PENCIL.uHatch.value = S.hatch;
    PENCIL.uStone.value = S.stone;

    for (const a of this.anims) {
      const s = a.obj.scale;
      a.obj.visible = Math.min(s.x, s.y, s.z) > 0.001;
    }
    for (const b of c.billboards) b.rotation.y = Math.atan2(this.camera.position.x - b.position.x, this.camera.position.z - b.position.z);

    const u = this.interior.uniforms;
    u.uPaperMix.value = S.paper;
    this.slides.forEach((o, i) => {
      u[`uAlpha${i}`].value = o.alpha; u[`uRev${i}`].value = o.rev; u[`uWash${i}`].value = o.wash;
      u[`uZoom${i}`].value = o.zoom; u[`uPan${i}`].value = o.pan;
    });

    // the 3D passes are skipped while the paper covers the frame
    const scene3d = S.paper < 0.999;
    this.renderPass.enabled = scene3d;
    this.gtao.enabled = scene3d;
    this.bokeh.enabled = scene3d && S.dof > 0.01;
    const bu = this.bokeh.uniforms as Record<string, THREE.IUniform<number>>;
    bu.focus.value = cam.d;
    bu.aperture.value = S.dof * 0.00005;
  }

  private draw() {
    this.applyTime(this.tl.time());
    this.composer.render();
  }

  private tick = () => {
    if (this.disposed || this.exporting) return;
    const t = this.tl.time();
    if (t !== this.lastT || this.dirty) {
      this.lastT = t;
      this.dirty = false;
      this.draw();
      this.onTick?.(t);
    }
  };

  // ---- transport
  get time() { return this.tl.time(); }
  get playing() { return !this.tl.paused() && this.tl.progress() < 1; }
  play() { if (this.tl.progress() >= 1) this.tl.time(0); this.tl.play(); }
  pause() { this.tl.pause(); }
  restart() { this.tl.time(0); this.tl.play(); }
  seek(t: number) { this.tl.time(THREE.MathUtils.clamp(t, 0, DURATION)); this.dirty = true; }

  // ---- export: frame by frame at 60 fps to H.264 MP4 (WebCodecs via mediabunny); real-time WebM where that is missing
  async exportVideo(onProgress: (p: number) => void, cancelled: () => boolean): Promise<'mp4' | 'webm' | 'cancelled'> {
    this.tl.pause();
    this.exporting = true;
    try {
      const mb = await import('mediabunny');
      const bitrate = 24_000_000;
      const ok = typeof VideoEncoder !== 'undefined' && (await mb.canEncodeVideo('avc', { width: SIZE.w, height: SIZE.h }));
      if (!ok) return await this.recordRealtime(onProgress, cancelled);
      const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mb.BufferTarget() });
      const source = new mb.CanvasSource(this.canvas, { codec: 'avc', bitrate, keyFrameInterval: 2 });
      output.addVideoTrack(source, { frameRate: FPS });
      await output.start();
      const frames = Math.round(DURATION * FPS);
      for (let i = 0; i <= frames; i++) {
        if (cancelled()) { await output.cancel(); return 'cancelled'; }
        const t = i / FPS;
        this.tl.time(t);
        this.draw();
        await source.add(t, 1 / FPS);
        if (i % 6 === 0) { onProgress(i / frames); await new Promise((r) => setTimeout(r, 0)); }
      }
      await output.finalize();
      download(new Blob([output.target.buffer!], { type: 'video/mp4' }), 'clarks-udaipur-pencil-film.mp4');
      return 'mp4';
    } finally {
      this.exporting = false;
      this.dirty = true;
    }
  }

  private recordRealtime(onProgress: (p: number) => void, cancelled: () => boolean): Promise<'webm' | 'cancelled'> {
    return new Promise((resolve) => {
      const stream = this.canvas.captureStream(FPS);
      const rec = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: 20_000_000 });
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (cancelled()) return resolve('cancelled');
        download(new Blob(chunks, { type: 'video/webm' }), 'clarks-udaipur-pencil-film.webm');
        resolve('webm');
      };
      this.exporting = false;
      this.tl.time(0);
      rec.start();
      this.tl.play();
      const watch = () => {
        onProgress(this.tl.progress());
        if (cancelled() || this.tl.progress() >= 1) { this.tl.pause(); rec.stop(); return; }
        requestAnimationFrame(watch);
      };
      watch();
    });
  }

  dispose() {
    this.disposed = true;
    gsap.ticker.remove(this.tick);
    this.tl.kill();
    this.composer.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose());
    });
    this.renderer.dispose();
  }
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
