import * as THREE from 'three';

/*
 * The detection intro: as soon as a target is found, a cloud of particles in the shape and colours of the
 * target image hovers just above it while the model downloads. When the model is ready the particles fly
 * onto the model's surface, the model appears in one solid colour, then its real materials come in.
 * Everything is in target space (image 1 unit wide, +Z out of the card), so it rides the tracked pose.
 */

const COUNT = 2600;
const HOVER = 0.1; // target widths above the card
const MORPH_MS = 1300;
const DOT = 0.022; // dot size, in target widths
const SOLID_MS = 450; // solid-colour stage after the morph, before real materials

export type IntroPhase = 'hover' | 'morph' | 'solid' | 'done';

let dotTexture: THREE.Texture | null = null;
function dot() {
  if (dotTexture) return dotTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(255,255,255,.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return (dotTexture = new THREE.CanvasTexture(c));
}

/** Pixels of the target image, downscaled: positions on the card plane plus their colours. */
export async function sampleImage(url: string): Promise<{ pos: Float32Array; col: Float32Array }> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  await img.decode();
  const w = 96, h = Math.max(1, Math.round((96 * img.naturalHeight) / img.naturalWidth));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, w, h);
  const data = g.getImageData(0, 0, w, h).data;
  const pos = new Float32Array(COUNT * 3), col = new Float32Array(COUNT * 3);
  const aspect = w / h;
  for (let i = 0; i < COUNT; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    const p = ((y | 0) * w + (x | 0)) * 4;
    pos.set([x / w - 0.5, (0.5 - y / h) / aspect, 0], i * 3);
    col.set([data[p] / 255, data[p + 1] / 255, data[p + 2] / 255], i * 3);
  }
  return { pos, col };
}

/** Random vertices of every mesh under `root`, skinning included, in `space`'s local frame. */
export function sampleModel(root: THREE.Object3D, space: THREE.Object3D): Float32Array {
  space.updateMatrixWorld(true);
  const toSpace = new THREE.Matrix4().copy(space.matrixWorld).invert();
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  const counts = meshes.map((m) => m.geometry.getAttribute('position')?.count ?? 0);
  const total = counts.reduce((a, b) => a + b, 0);
  const out = new Float32Array(COUNT * 3);
  if (!total) return out;
  const v = new THREE.Vector3(), m = new THREE.Matrix4();
  for (let i = 0; i < COUNT; i++) {
    // pick a mesh in proportion to its vertex count, then a vertex in it
    let r = Math.random() * total, k = 0;
    while (r >= counts[k]) r -= counts[k++];
    const mesh = meshes[k];
    (mesh as THREE.SkinnedMesh).skeleton?.update();
    mesh.getVertexPosition(r | 0, v);
    v.applyMatrix4(m.multiplyMatrices(toSpace, mesh.matrixWorld));
    out.set([v.x, v.y, v.z], i * 3);
  }
  return out;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class TargetIntro {
  readonly points: THREE.Points;
  phase: IntroPhase = 'hover';
  private from: Float32Array;
  private to: Float32Array | null = null;
  private baseCol: Float32Array;
  private seed = new Float32Array(COUNT);
  private t0 = 0;
  private mat: THREE.PointsMaterial;

  constructor(image: { pos: Float32Array; col: Float32Array }) {
    this.from = image.pos;
    this.baseCol = image.col;
    for (let i = 0; i < COUNT; i++) this.seed[i] = Math.random();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(image.pos.slice(), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(image.col.slice(), 3));
    this.mat = new THREE.PointsMaterial({ size: DOT, map: dot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.NormalBlending });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
  }

  /** Model is ready: fly the particles onto these points (same frame as `points`). */
  morphTo(target: Float32Array) {
    this.to = target;
    this.phase = 'morph';
    this.t0 = performance.now();
  }

  /** Advances the animation; returns the phase so the caller knows when to show the model. */
  /** `worldScale`: size of one target width in scene units (MindAR works in pixels, not 1 unit = 1 card). */
  update(now: number, opacity: number, worldScale = 1): IntroPhase {
    // PointsMaterial.size ignores the object's scale, so scale the dots with the card ourselves
    this.mat.size = DOT * worldScale;
    const pos = this.points.geometry.getAttribute('position') as THREE.BufferAttribute;
    const col = this.points.geometry.getAttribute('color') as THREE.BufferAttribute;
    const p = pos.array as Float32Array, c = col.array as Float32Array;
    const s = now / 1000;
    if (this.phase === 'hover') {
      for (let i = 0; i < COUNT; i++) {
        const k = this.seed[i] * 6.28;
        p[i * 3] = this.from[i * 3] + Math.sin(s * 1.7 + k) * 0.004;
        p[i * 3 + 1] = this.from[i * 3 + 1] + Math.cos(s * 1.3 + k) * 0.004;
        p[i * 3 + 2] = HOVER + Math.sin(s * 2.2 + k) * 0.012;
      }
    } else if (this.to) {
      const t = (now - this.t0) / MORPH_MS;
      for (let i = 0; i < COUNT; i++) {
        // staggered start so the cloud peels off the card instead of moving as one sheet
        const e = ease(Math.min(Math.max((t - this.seed[i] * 0.35) / 0.65, 0), 1));
        const lift = Math.sin(Math.PI * e) * 0.18;
        for (let a = 0; a < 3; a++) {
          const fromA = a === 2 ? HOVER : this.from[i * 3 + a];
          p[i * 3 + a] = fromA + (this.to[i * 3 + a] - fromA) * e + (a === 2 ? lift : 0);
          c[i * 3 + a] = this.baseCol[i * 3 + a] + (1 - this.baseCol[i * 3 + a]) * e; // to the solid colour
        }
      }
      col.needsUpdate = true;
      if (this.phase === 'morph' && t >= 1) this.phase = 'solid';
      if (this.phase === 'solid' && now - this.t0 >= MORPH_MS + SOLID_MS) this.phase = 'done';
    }
    pos.needsUpdate = true;
    const fade = this.phase === 'solid' ? 1 - (now - this.t0 - MORPH_MS) / SOLID_MS : this.phase === 'done' ? 0 : 1;
    this.mat.opacity = Math.max(0, fade) * opacity;
    this.points.visible = this.mat.opacity > 0.001;
    return this.phase;
  }

  dispose() {
    this.points.geometry.dispose();
    this.mat.dispose();
  }
}
