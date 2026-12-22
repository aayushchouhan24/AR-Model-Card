import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Experience } from '@shared/types';
import { PoseSmoother } from './smoothing';
import { applyPlacement, gltfLoader, normalizeModel } from './model';

/*
 * One AR run: camera + MindAR tracker + three.js scene. Plain class, so React re-renders can never
 * remount the tracker; the React side only calls start() once and stop() on unmount.
 */

// Tracker tuning. MindAR defaults are warmup 5 / miss 5; warmup 1 (the old value) let one lucky
// frame flash a false detection, and a too-short miss window drops the model on every blur.
const TRACKER = { warmupTolerance: 4, missTolerance: 8, filterMinCF: 0.001, filterBeta: 1000 };
const FADE_IN_MS = 220;
const FADE_OUT_MS = 300;
const HOLD_MS = 250; // keep the last pose this long after MindAR reports lost, before fading
const MIN_DETECTION_MS = 400; // shorter "detections" are noise, not views

export type SessionState = 'loading' | 'scanning' | 'tracking' | 'error';

export interface SessionCallbacks {
  onState(state: SessionState, info?: { error?: string; active?: Experience }): void;
  /** A target stayed tracked for `ms`. */
  onDetection?(experience: Experience, ms: number): void;
}

interface Slot {
  experience: Experience;
  anchor: { group: THREE.Group; visible: boolean };
  display: THREE.Group;
  smoother: PoseSmoother;
  mixer?: THREE.AnimationMixer;
  clips: THREE.AnimationClip[];
  clipIndex: number;
  materials: { m: THREE.Material; opacity: number; transparent: boolean }[];
  opacity: number;
  lastSeen: number;
  foundAt: number;
}

export function cameraErrorMessage(err: unknown): string {
  const name = (err as { name?: string })?.name;
  if (!window.isSecureContext) return 'The camera needs a secure (https) page.';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Camera permission was denied. Allow camera access in your browser settings and retry.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No camera was found on this device.';
  if (name === 'NotReadableError') return 'The camera is busy in another app. Close it and retry.';
  return 'Could not start the camera.';
}

export class ARSession {
  private mindar: any = null;
  private slots: Slot[] = [];
  private stopped = false;
  private clock = new THREE.Clock();
  private tmp = new THREE.Matrix4();
  private state: SessionState = 'loading';
  private onPointer = (e: PointerEvent) => this.handleTap(e);
  private packBlobUrl = '';
  private debug = new URLSearchParams(location.search).has('ardebug');

  constructor(
    private container: HTMLElement,
    private packUrl: string,
    private targets: (Experience | null)[],
    private cb: SessionCallbacks,
  ) {}

  async start(): Promise<void> {
    try {
      const [{ MindARThree }, pack] = await Promise.all([
        import('mind-ar/dist/mindar-image-three.prod.js'),
        // Fetch the .mind ourselves: MindAR swallows load errors inside a promise that then never settles.
        fetch(this.packUrl).then((r) => {
          if (!r.ok) throw new Error('Could not load the tracking data for this target.');
          return r.blob();
        }),
      ]);
      if (this.stopped) return;
      this.packBlobUrl = URL.createObjectURL(pack);
      const mindar = new MindARThree({
        container: this.container,
        imageTargetSrc: this.packBlobUrl,
        maxTrack: 1, // track one card at a time: each extra tracked target costs a full tracking pass per frame
        uiLoading: 'no',
        uiScanning: 'no',
        uiError: 'no',
        ...TRACKER,
      });
      this.mindar = mindar;
      // Phones report DPR 3; rendering at that fill rate steals GPU time from the tracker (same GL context family).
      mindar.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      mindar.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      const pmrem = new THREE.PMREMGenerator(mindar.renderer);
      mindar.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
      mindar.scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 0.6));
      const sun = new THREE.DirectionalLight(0xffffff, 1.2);
      sun.position.set(0.5, 1, 1);
      mindar.scene.add(sun);

      this.targets.forEach((experience, index) => {
        if (!experience) return;
        const anchor = mindar.addAnchor(index);
        const display = new THREE.Group();
        display.matrixAutoUpdate = false;
        display.visible = false;
        mindar.scene.add(display);
        const slot: Slot = { experience, anchor, display, smoother: new PoseSmoother(), clips: [], clipIndex: 0, materials: [], opacity: 0, lastSeen: 0, foundAt: 0 };
        anchor.onTargetFound = () => {
          slot.foundAt = performance.now();
        };
        anchor.onTargetLost = () => this.flushDetection(slot);
        this.slots.push(slot);
        this.loadModel(slot);
      });
      if (this.debug) (window as any).__arDisplay = this.slots[0]?.display; // hook for the fake-webcam tracking harness

      await this.withCameraConstraints(() => mindar.start());
      if (this.stopped) return this.teardown();

      this.container.addEventListener('pointerdown', this.onPointer);
      this.clock.start();
      mindar.renderer.setAnimationLoop(() => this.frame());
      this.setState('scanning');
    } catch (err) {
      if (this.stopped) return;
      this.teardown();
      this.setState('error', { error: (err as Error)?.message || cameraErrorMessage(err) });
    }
  }

  stop() {
    if (this.stopped) return;
    this.stopped = true;
    this.slots.forEach((s) => this.flushDetection(s));
    this.teardown();
  }

  /** Ask for the back camera, a tracker-friendly resolution and continuous focus; turn camera failures into readable errors. */
  private async withCameraConstraints(run: () => Promise<void>) {
    const md = navigator.mediaDevices;
    if (!md?.getUserMedia) throw new Error(cameraErrorMessage(null));
    const original = md.getUserMedia.bind(md);
    let camErr: unknown = null;
    md.getUserMedia = (c?: MediaStreamConstraints) => {
      const video = typeof c?.video === 'object' ? c.video : {};
      // 640x480 is MindAR's sweet spot: it processes every pixel, so higher res lowers the tracking rate.
      return original({ audio: false, video: { facingMode: 'environment', ...video, width: { ideal: 640 }, height: { ideal: 480 }, advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] } })
        .catch((e) => { camErr = e; throw e; });
    };
    try {
      await run();
    } catch (e) {
      throw new Error(camErr ? cameraErrorMessage(camErr) : 'Could not load the tracking data for this target.');
    } finally {
      md.getUserMedia = original;
    }
  }

  private async loadModel(slot: Slot) {
    try {
      const gltf = await gltfLoader().loadAsync(slot.experience.modelFileUrl);
      if (this.stopped) return;
      const placed = new THREE.Group();
      const clip = gltf.animations.find((a) => a.name === slot.experience.defaultAnimation) ?? gltf.animations[0];
      placed.add(normalizeModel(gltf.scene, slot.experience.fit, clip));
      applyPlacement(placed, slot.experience);
      placed.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.frustumCulled = false; // skinned meshes cull on bind-pose bounds and pop in/out
        for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          slot.materials.push({ m, opacity: m.opacity, transparent: m.transparent });
        }
      });
      slot.display.add(placed);
      slot.clips = gltf.animations;
      if (gltf.animations.length) {
        slot.mixer = new THREE.AnimationMixer(gltf.scene);
        const i = Math.max(0, gltf.animations.findIndex((a) => a.name === slot.experience.defaultAnimation));
        slot.clipIndex = i;
        slot.mixer.clipAction(gltf.animations[i]).setLoop(slot.experience.loopAnimation ? THREE.LoopRepeat : THREE.LoopOnce, Infinity).play();
      }
      this.applyOpacity(slot);
    } catch (err) {
      console.error(`Model failed for ${slot.experience.name}:`, err);
    }
  }

  private frame() {
    const now = performance.now();
    const dt = Math.min(this.clock.getDelta() * 1000, 100);
    let active: Slot | null = null;

    for (const s of this.slots) {
      if (s.anchor.visible) {
        s.lastSeen = now;
        s.smoother.update(s.anchor.group.matrix, dt);
        s.opacity = Math.min(1, s.opacity + dt / FADE_IN_MS);
      } else if (now - s.lastSeen > HOLD_MS) {
        s.opacity = Math.max(0, s.opacity - dt / FADE_OUT_MS);
        if (s.opacity === 0) s.smoother.reset(); // next detection snaps instead of sliding in from the old spot
      }
      s.display.visible = s.opacity > 0;
      if (s.display.visible) {
        s.smoother.compose(s.display.matrix);
        s.display.matrixWorldNeedsUpdate = true;
        this.applyOpacity(s);
        s.mixer?.update(dt / 1000);
      }
      if (s.anchor.visible || s.opacity > 0.5) active = active ?? s;
    }
    if (this.debug) (window as any).__arOpacity = this.slots[0]?.opacity;

    const next: SessionState = active ? 'tracking' : 'scanning';
    if (next !== this.state || (active && active.experience !== this.activeExp)) {
      this.activeExp = active?.experience;
      this.setState(next, { active: active?.experience });
    }
    this.mindar.renderer.render(this.mindar.scene, this.mindar.camera);
  }
  private activeExp?: Experience;

  private applyOpacity(s: Slot) {
    const fading = s.opacity < 1;
    for (const { m, opacity, transparent } of s.materials) {
      // only switch to transparent while fading: permanent transparency breaks depth sorting
      if (m.transparent !== (fading || transparent)) {
        m.transparent = fading || transparent;
        m.needsUpdate = true;
      }
      m.opacity = opacity * s.opacity;
    }
  }

  private handleTap(e: PointerEvent) {
    const rect = this.container.getBoundingClientRect();
    const p = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(p, this.mindar.camera);
    for (const s of this.slots) {
      if (!s.display.visible || s.clips.length < 2 || !s.mixer) continue;
      if (!ray.intersectObject(s.display, true).length) continue;
      const cur = s.mixer.clipAction(s.clips[s.clipIndex]);
      s.clipIndex = (s.clipIndex + 1) % s.clips.length;
      cur.fadeOut(0.3);
      s.mixer.clipAction(s.clips[s.clipIndex]).reset().fadeIn(0.3).play();
    }
  }

  private flushDetection(s: Slot) {
    if (!s.foundAt) return;
    const ms = performance.now() - s.foundAt;
    s.foundAt = 0;
    if (ms >= MIN_DETECTION_MS) this.cb.onDetection?.(s.experience, Math.round(ms));
  }

  private setState(state: SessionState, info?: { error?: string; active?: Experience }) {
    this.state = state;
    this.cb.onState(state, info);
  }

  private teardown() {
    const m = this.mindar;
    this.container.removeEventListener('pointerdown', this.onPointer);
    if (!m) return;
    this.mindar = null;
    try {
      m.renderer.setAnimationLoop(null);
      if (m.controller) {
        m.stop();
        m.controller.dispose?.();
      }
    } catch (e) {
      console.warn('AR stop:', e);
    }
    // MindAR's window resize listener can't be removed; with no video it returns early.
    m.video?.srcObject?.getTracks?.().forEach((t: MediaStreamTrack) => t.stop());
    m.video = null;
    this.slots.forEach((s) => {
      s.mixer?.stopAllAction();
      s.display.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) mat.dispose();
      });
    });
    m.scene.environment?.dispose();
    m.renderer.dispose();
    this.container.innerHTML = '';
    URL.revokeObjectURL(this.packBlobUrl);
    this.slots = [];
  }
}
