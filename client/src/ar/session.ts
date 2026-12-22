import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Experience } from '@shared/types';
import { PoseSmoother } from './smoothing';
import { applyPlacement, gltfLoader, normalizeModel } from './model';
import { TargetIntro, sampleImage, sampleModel } from './particles';

/*
 * One AR run: camera + MindAR tracker + three.js scene. Plain class, so React re-renders can never
 * remount the tracker; the React side only calls start() once and stop() on unmount.
 */

// Tracker tuning. MindAR defaults are warmup 5 / miss 5. Warmup 1 let one lucky frame flash a false
// detection; a long miss window (8 was tried) keeps the model frozen at a stale pose while the card
// moves away, which reads as the model floating beside the target.
const TRACKER = { warmupTolerance: 3, missTolerance: 5, filterMinCF: 0.001, filterBeta: 1000 };
const FADE_IN_MS = 180;
const FADE_OUT_MS = 180;
const HOLD_MS = 140; // keep the last pose this long after MindAR reports lost, before fading
const MIN_DETECTION_MS = 400; // shorter "detections" are noise, not views

export type SessionState = 'loading' | 'scanning' | 'tracking' | 'error';

export interface SessionCallbacks {
  onState(state: SessionState, info?: { error?: string; active?: Experience }): void;
  /** A target stayed tracked for `ms`. */
  onDetection?(experience: Experience, ms: number): void;
  /**
   * The model URL, asked for on first detection (models are never preloaded). Scan mode uses this to open
   * the experience then, which is also when its owner is charged. Default: experience.modelFileUrl.
   */
  resolveModel?(experience: Experience): Promise<string>;
  /**
   * The camera feed changed size (phone rotated, virtual webcam switched). MindAR sizes its tracker and
   * 3D camera once at start, so the session is stale: start a fresh one.
   */
  onRestart?(): void;
  /** Something the viewer should see, e.g. an experience over its monthly limit. */
  onNotice?(message: string): void;
}

interface Slot {
  experience: Experience;
  anchor: { group: THREE.Group; visible: boolean };
  display: THREE.Group;
  smoother: PoseSmoother;
  mixer?: THREE.AnimationMixer;
  clips: THREE.AnimationClip[];
  clipIndex: number;
  model: 'idle' | 'loading' | 'ready' | 'failed';
  placed?: THREE.Group;
  /** wraps `placed`; scaled for the appear/disappear pop (opacity fades made models see-through) */
  pop: THREE.Group;
  intro?: TargetIntro;
  /** model up axis in display space, and its height range, for the build sweep */
  up: THREE.Vector3;
  heightRange: [number, number];
  /** mesh -> its own material, while the solid-colour stage shows */
  originals?: Map<THREE.Mesh, THREE.Material | THREE.Material[]>;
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
  private tmpV = new THREE.Vector3();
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
      mindar.renderer.localClippingEnabled = true; // the intro's build sweep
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
        const slot: Slot = { experience, anchor, display, smoother: new PoseSmoother(), clips: [], clipIndex: 0, pop: new THREE.Group(), up: new THREE.Vector3(0, 1, 0), heightRange: [0, 1], model: 'idle', opacity: 0, lastSeen: 0, foundAt: 0 };
        anchor.onTargetFound = () => {
          slot.foundAt = performance.now();
        };
        anchor.onTargetLost = () => this.flushDetection(slot);
        this.slots.push(slot);
        // the particle cloud needs only the (small) image; the model waits for a detection
        const img = experience.thumbnailUrl || `${experience.targetImageUrl}?tr=w-256`;
        sampleImage(img).then((sample) => {
          if (this.stopped || slot.model === 'ready') return;
          slot.intro = new TargetIntro(sample);
          display.add(slot.intro.points);
        }).catch(() => {}); // no intro: the model just fades in
      });
      if (this.debug) (window as any).__arDisplay = this.slots[0]?.display; // hook for the fake-webcam tracking harness

      await this.withCameraConstraints(() => mindar.start());
      if (this.stopped) return this.teardown();

      this.container.addEventListener('pointerdown', this.onPointer);
      this.clock.start();
      this.videoSize = this.currentVideoSize();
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
      // ~640 px wide is MindAR's sweet spot (it processes every pixel). Only the width is asked for: forcing
      // 640x480 made portrait cameras (phones, phone-as-webcam apps) pad their picture into a landscape frame.
      return original({ audio: false, video: { facingMode: 'environment', ...video, width: { ideal: 640 }, advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] } })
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
    slot.model = 'loading';
    try {
      const url = this.cb.resolveModel ? await this.cb.resolveModel(slot.experience) : slot.experience.modelFileUrl;
      const gltf = await gltfLoader().loadAsync(url);
      if (this.stopped) return;
      const placed = new THREE.Group();
      const clip = gltf.animations.find((a) => a.name === slot.experience.defaultAnimation) ?? gltf.animations[0];
      placed.add(normalizeModel(gltf.scene, slot.experience.fit, clip));
      applyPlacement(placed, slot.experience);
      placed.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.frustumCulled = false; // skinned meshes cull on bind-pose bounds and pop in/out
      });
      slot.pop.add(placed);
      slot.display.add(slot.pop);
      slot.placed = placed;
      slot.clips = gltf.animations;
      if (gltf.animations.length) {
        slot.mixer = new THREE.AnimationMixer(gltf.scene);
        const i = Math.max(0, gltf.animations.findIndex((a) => a.name === slot.experience.defaultAnimation));
        slot.clipIndex = i;
        slot.mixer.clipAction(gltf.animations[i]).setLoop(slot.experience.loopAnimation ? THREE.LoopRepeat : THREE.LoopOnce, Infinity).play();
      }
      slot.mixer?.update(0);
      if (slot.intro) {
        // sample at full size: the pop scale may be mid-animation right now
        const popScale = slot.pop.scale.x;
        slot.pop.scale.setScalar(1);
        slot.pop.updateMatrix();
        slot.up.set(0, 1, 0).transformDirection(placed.matrix);
        const sample = sampleModel(placed, slot.display, slot.up);
        slot.pop.scale.setScalar(popScale);
        slot.intro.morphTo(sample);
        slot.heightRange = [sample.min ?? 0, sample.max ?? 1];
        this.setSolid(slot, true);
        placed.visible = false;
      }
      slot.model = 'ready';
      this.applyOpacity(slot);
    } catch (err) {
      slot.model = 'failed';
      console.error(`Model failed for ${slot.experience.name}:`, err);
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      this.cb.onNotice?.(msg || `Could not load the model for ${slot.experience.name}.`);
      if (slot.intro) {
        slot.display.remove(slot.intro.points);
        slot.intro.dispose();
        slot.intro = undefined;
      }
    }
  }

  private clip = new THREE.Plane();
  private solid = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.55, metalness: 0.05, clippingPlanes: [this.clip], clipShadows: true });

  /** Solid-colour stage of the intro: every mesh in one material, then back to its own. */
  private setSolid(slot: Slot, on: boolean) {
    if (!slot.placed) return;
    if (on) {
      slot.originals = new Map();
      slot.placed.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        slot.originals!.set(mesh, mesh.material);
        mesh.material = this.solid;
      });
    } else if (slot.originals) {
      slot.originals.forEach((m, mesh) => { mesh.material = m; });
      slot.originals = undefined;
    }
  }

  private videoSize = '';
  private currentVideoSize() {
    const v = this.mindar?.video as HTMLVideoElement | undefined;
    return v ? `${v.videoWidth}x${v.videoHeight}` : '';
  }

  private frame() {
    if (this.currentVideoSize() !== this.videoSize) {
      this.stop();
      this.cb.onRestart?.();
      return;
    }
    const now = performance.now();
    const dt = Math.min(this.clock.getDelta() * 1000, 100);
    let active: Slot | null = null;

    for (const s of this.slots) {
      if (s.anchor.visible) {
        if (s.model === 'idle') this.loadModel(s);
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
        if (!s.intro) s.mixer?.update(dt / 1000); // paused during the intro so the point cloud matches the pose
      }
      if (s.intro && s.intro.phase !== 'done') {
        const phase = s.intro.update(now, s.opacity, s.smoother.scale.x, this.mindar.renderer.domElement.height);
        if (s.placed) s.placed.visible = phase === 'build' || phase === 'done';
        if (phase === 'build') {
          // show the solid model below the build line: plane in display space, then to world
          const [lo, hi] = s.heightRange;
          this.clip.set(this.tmpV.copy(s.up).negate(), lo + s.intro.sweep * (hi - lo)).applyMatrix4(s.display.matrixWorld);
        }
        if (phase === 'done') {
          this.setSolid(s, false);
          s.display.remove(s.intro.points);
          s.intro.dispose();
          s.intro = undefined;
        }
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
    // scale pop with a slight overshoot; materials stay opaque so depth sorting never breaks
    const t = s.opacity, back = 1.6;
    s.pop.scale.setScalar(Math.max(0.001, 1 + (back + 1) * (t - 1) ** 3 + back * (t - 1) ** 2));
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
    this.slots.forEach((s) => s.intro?.dispose());
    this.solid.dispose();
    m.scene.environment?.dispose();
    m.renderer.dispose();
    this.container.innerHTML = '';
    URL.revokeObjectURL(this.packBlobUrl);
    this.slots = [];
  }
}
