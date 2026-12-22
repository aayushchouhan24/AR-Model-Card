import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import type { Experience } from '@shared/types';

export const DRACO_PATH = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';

let loader: GLTFLoader | null = null;
export function gltfLoader() {
  if (!loader) {
    loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath(DRACO_PATH);
    loader.setDRACOLoader(draco);
  }
  return loader;
}

/**
 * Normalises a loaded model so it does not matter what units it was authored in:
 * largest side = 1 (one target width), centred on X/Z, standing on y = 0.
 * Legacy experiences (fit undefined/'raw') keep the file's own size.
 */
export function normalizeModel(root: THREE.Object3D, fit: Experience['fit']): THREE.Group {
  const norm = new THREE.Group();
  norm.add(root);
  if (fit !== 'auto') return norm;
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const max = Math.max(size.x, size.y, size.z);
  if (!Number.isFinite(max) || max <= 0) return norm;
  const s = 1 / max;
  const c = box.getCenter(new THREE.Vector3());
  norm.scale.setScalar(s);
  norm.position.set(-c.x * s, -box.min.y * s, -c.z * s);
  return norm;
}

/** Applies the experience's placement (target-width units, degrees) to a wrapper group. */
export function applyPlacement(obj: THREE.Object3D, e: Pick<Experience, 'scale' | 'rotationX' | 'rotationY' | 'rotationZ' | 'positionX' | 'positionY' | 'positionZ'>) {
  const d = THREE.MathUtils.degToRad;
  obj.scale.setScalar(e.scale);
  obj.position.set(e.positionX, e.positionY, e.positionZ);
  obj.rotation.set(d(e.rotationX), d(e.rotationY), d(e.rotationZ));
}
