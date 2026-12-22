import * as THREE from 'three';

/*
 * The detection intro. As soon as a target is found, a dense cloud of particles in the shape of the
 * uploaded image (its silhouette, extruded into a 3D slab) floats above the card. When the model has
 * loaded, the particles fly into a point-cloud copy of the model, hold a moment, then the solid model
 * builds up from the bottom as the points above the build line fade, and finally its real materials show.
 * The whole sequence always plays, however fast the model loads.
 * Everything is in target space (image 1 unit wide, +Z out of the card), so it rides the tracked pose.
 */

const COUNT = 14000;
const HOVER = 0.12; // target widths above the card
const THICKNESS = 0.07; // depth of the image slab
const DOT = 0.008; // dot size, in target widths
const MIN_HOVER_MS = 1500;
const MORPH_MS = 1500;
const HOLD_MS = 450;
const BUILD_MS = 1100;

export type IntroPhase = 'hover' | 'morph' | 'hold' | 'build' | 'done';

/** White core with a dark rim: readable on bright and dark scenes alike. */
const vertexShader = /* glsl */ `
  uniform float uSize;
  uniform float uViewport;
  uniform float uSweep;
  attribute vec3 color;
  attribute float aHeight;
  varying vec3 vColor;
  varying float vFade;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = max(1.5, uSize * projectionMatrix[1][1] * uViewport * 0.5 / -mv.z);
    vColor = color;
    vFade = smoothstep(uSweep - 0.06, uSweep + 0.02, aHeight); // points below the build line are now solid
  }
`;
const fragmentShader = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vFade;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    vec3 c = mix(vec3(0.06, 0.07, 0.12), vColor, smoothstep(0.46, 0.3, d));
    float a = smoothstep(0.5, 0.4, d) * uOpacity * vFade;
    if (a < 0.01) discard;
    gl_FragColor = vec4(c, a);
  }
`;

/**
 * Particles in the uploaded image's own shape: its foreground pixels (alpha, or whatever differs from the
 * border colour), spread through a slab so the image reads as a 3D object. Colours: white, tinted by the image.
 */
export async function sampleImage(url: string): Promise<{ pos: Float32Array; col: Float32Array }> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  await img.decode();
  const w = 160, h = Math.max(1, Math.round((160 * img.naturalHeight) / img.naturalWidth));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, w, h);
  const data = g.getImageData(0, 0, w, h).data;

  // background = average border colour; foreground = opaque pixels far enough from it
  let br = 0, bg = 0, bb = 0, n = 0;
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) { const p = (y * w + x) * 4; br += data[p]; bg += data[p + 1]; bb += data[p + 2]; n++; }
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) { const p = (y * w + x) * 4; br += data[p]; bg += data[p + 1]; bb += data[p + 2]; n++; }
  br /= n; bg /= n; bb /= n;
  const fg: number[] = [];
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    const diff = Math.abs(data[p] - br) + Math.abs(data[p + 1] - bg) + Math.abs(data[p + 2] - bb);
    if (data[p + 3] > 128 && diff > 60) fg.push(i);
  }
  // a busy full-bleed image has no clear silhouette: use all of it
  const pick = fg.length > w * h * 0.04 && fg.length < w * h * 0.92 ? fg : Array.from({ length: w * h }, (_, i) => i);

  const pos = new Float32Array(COUNT * 3), col = new Float32Array(COUNT * 3);
  const aspect = w / h;
  for (let i = 0; i < COUNT; i++) {
    const px = pick[(Math.random() * pick.length) | 0];
    const x = (px % w) + Math.random(), y = ((px / w) | 0) + Math.random();
    const p = px * 4;
    const lum = (data[p] + data[p + 1] + data[p + 2]) / 765;
    // brighter pixels sit a little proud of the slab: the image gets some relief
    const z = (Math.random() - 0.5) * THICKNESS + lum * THICKNESS * 0.6;
    pos.set([x / w - 0.5, (0.5 - y / h) / aspect, z], i * 3);
    col.set([0.8 + data[p] / 1275, 0.8 + data[p + 1] / 1275, 0.8 + data[p + 2] / 1275], i * 3);
  }
  return { pos, col };
}

/**
 * Points spread over the surface of every mesh under `root` (area-weighted triangles, skinning applied),
 * in `space`'s frame. Also returns each point's height along `up` (0 = bottom, 1 = top) for the build sweep.
 */
export function sampleModel(root: THREE.Object3D, space: THREE.Object3D, up: THREE.Vector3) {
  space.updateMatrixWorld(true);
  const toSpace = new THREE.Matrix4().copy(space.matrixWorld).invert();
  const tris: { mesh: THREE.Mesh; a: number; b: number; c: number }[] = [];
  const areas: number[] = [];
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geo = mesh.geometry, p = geo.getAttribute('position');
    if (!p) return;
    const idx = geo.index;
    const n = idx ? idx.count : p.count;
    const step = Math.max(3, Math.floor(n / 3 / 60000) * 3); // cap work on huge meshes
    for (let i = 0; i + 2 < n; i += step) {
      const a = idx ? idx.getX(i) : i, b = idx ? idx.getX(i + 1) : i + 1, c = idx ? idx.getX(i + 2) : i + 2;
      va.fromBufferAttribute(p, a); vb.fromBufferAttribute(p, b); vc.fromBufferAttribute(p, c);
      tris.push({ mesh, a, b, c });
      areas.push(vb.sub(va).cross(vc.sub(va)).length() * mesh.matrixWorld.getMaxScaleOnAxis() ** 2);
    }
  });
  const pos = new Float32Array(COUNT * 3), height = new Float32Array(COUNT);
  if (!tris.length) return { pos, height };
  const cum = new Float64Array(areas.length);
  areas.reduce((s, a, i) => (cum[i] = s + a), 0);
  const total = cum[cum.length - 1] || 1;
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  for (let i = 0; i < COUNT; i++) {
    const r = Math.random() * total;
    let lo = 0, hi = cum.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < r) lo = mid + 1; else hi = mid; }
    const t = tris[lo];
    t.mesh.getVertexPosition(t.a, va);
    t.mesh.getVertexPosition(t.b, vb);
    t.mesh.getVertexPosition(t.c, vc);
    let u = Math.random(), w = Math.random();
    if (u + w > 1) { u = 1 - u; w = 1 - w; }
    v.copy(va).addScaledVector(vb.sub(va), u).addScaledVector(vc.sub(va), w);
    v.applyMatrix4(m.multiplyMatrices(toSpace, t.mesh.matrixWorld));
    pos.set([v.x, v.y, v.z], i * 3);
    height[i] = v.dot(up);
  }
  let min = Infinity, max = -Infinity;
  for (const h of height) { min = Math.min(min, h); max = Math.max(max, h); }
  for (let i = 0; i < COUNT; i++) height[i] = (height[i] - min) / (max - min || 1);
  return { pos, height, min, max };
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class TargetIntro {
  readonly points: THREE.Points;
  phase: IntroPhase = 'hover';
  /** 0..1 height of the build line (model up axis); the solid model is shown below it. */
  sweep = 0;
  private from: Float32Array;
  private to: Float32Array | null = null;
  private start: Float32Array | null = null; // positions when the morph began
  private seed = new Float32Array(COUNT);
  private shownAt = 0;
  private t0 = 0;
  private mat: THREE.ShaderMaterial;

  constructor(image: { pos: Float32Array; col: Float32Array }) {
    this.from = image.pos;
    for (let i = 0; i < COUNT; i++) this.seed[i] = Math.random();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(image.pos.slice(), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(image.col, 3));
    geo.setAttribute('aHeight', new THREE.BufferAttribute(new Float32Array(COUNT).fill(1), 1));
    this.mat = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, transparent: true, depthWrite: false,
      uniforms: { uSize: { value: DOT }, uViewport: { value: 800 }, uOpacity: { value: 1 }, uSweep: { value: -1 } },
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
  }

  /** Model is ready: after the minimum hover, fly the particles onto these points (same frame as `points`). */
  morphTo(target: { pos: Float32Array; height: Float32Array }) {
    this.to = target.pos;
    (this.points.geometry.getAttribute('aHeight') as THREE.BufferAttribute).copyArray(target.height).needsUpdate = true;
  }

  /**
   * Advances the animation. `worldScale`: one target width in scene units (MindAR works in pixels);
   * `viewport`: drawing-buffer height in pixels.
   */
  update(now: number, opacity: number, worldScale: number, viewport: number): IntroPhase {
    if (opacity > 0 && !this.shownAt) this.shownAt = now;
    if (this.phase === 'hover' && this.to && this.shownAt && now - this.shownAt >= MIN_HOVER_MS) {
      this.phase = 'morph';
      this.t0 = now;
    }
    const p = (this.points.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
    if (this.phase === 'morph' && !this.start) this.start = p.slice();
    const s = now / 1000;
    const since = now - this.t0;
    if (this.phase === 'hover') {
      // the image slab floats and sways gently above the card
      const sway = Math.sin(s * 0.9) * 0.25, cs = Math.cos(sway), sn = Math.sin(sway);
      const rise = Math.min(1, (now - (this.shownAt || now)) / 600);
      for (let i = 0; i < COUNT; i++) {
        const k = this.seed[i] * 6.283;
        const x = this.from[i * 3], y = this.from[i * 3 + 1], z = this.from[i * 3 + 2];
        p[i * 3] = x * cs + z * sn + Math.sin(s * 2.1 + k) * 0.002;
        p[i * 3 + 1] = y + Math.cos(s * 1.7 + k) * 0.002;
        p[i * 3 + 2] = HOVER * ease(rise) + Math.sin(s * 1.4) * 0.01 + (-x * sn + z * cs);
      }
    } else if (this.phase === 'morph' && this.to && this.start) {
      const t = since / MORPH_MS;
      for (let i = 0; i < COUNT; i++) {
        // staggered, with a swirl at mid-flight, so the cloud dissolves and re-forms instead of sliding
        const e = ease(Math.min(Math.max((t - this.seed[i] * 0.3) / 0.7, 0), 1));
        const swirl = Math.sin(Math.PI * e) * 0.15, k = this.seed[i] * 6.283 + t * 4;
        const fx = this.start[i * 3], fy = this.start[i * 3 + 1], fz = this.start[i * 3 + 2];
        p[i * 3] = fx + (this.to[i * 3] - fx) * e + Math.cos(k) * swirl;
        p[i * 3 + 1] = fy + (this.to[i * 3 + 1] - fy) * e + Math.sin(k) * swirl;
        p[i * 3 + 2] = fz + (this.to[i * 3 + 2] - fz) * e + swirl * 0.5;
      }
      if (t >= 1) { this.phase = 'hold'; this.t0 = now; }
    } else if (this.to) {
      for (let i = 0; i < COUNT; i++) {
        const k = this.seed[i] * 6.283;
        for (let a = 0; a < 3; a++) p[i * 3 + a] = this.to[i * 3 + a] + Math.sin(s * 3 + k + a) * 0.0015;
      }
      if (this.phase === 'hold' && since >= HOLD_MS) { this.phase = 'build'; this.t0 = now; }
      if (this.phase === 'build') {
        this.sweep = ease(Math.min(1, since / BUILD_MS)) * 1.05;
        if (since >= BUILD_MS) this.phase = 'done';
      }
    }
    (this.points.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    this.mat.uniforms.uSize.value = DOT * worldScale;
    this.mat.uniforms.uViewport.value = viewport;
    this.mat.uniforms.uOpacity.value = this.phase === 'done' ? 0 : opacity;
    this.mat.uniforms.uSweep.value = this.phase === 'build' || this.phase === 'done' ? this.sweep : -1;
    this.points.visible = opacity > 0.001 && this.phase !== 'done';
    return this.phase;
  }

  dispose() {
    this.points.geometry.dispose();
    this.mat.dispose();
  }
}
