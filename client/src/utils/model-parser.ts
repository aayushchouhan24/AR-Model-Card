import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Parses a GLB file client-side and extracts animation clip names.
 * Used in the admin form to populate the animation selector dropdown.
 */
export async function extractAnimationNames(file: File): Promise<string[]> {
  const buffer = await file.arrayBuffer();
  const loader = new GLTFLoader();

  return new Promise((resolve, reject) => {
    loader.parse(
      buffer,
      '',
      (gltf) => {
        const names = gltf.animations.map((clip: THREE.AnimationClip) => clip.name || `Animation ${gltf.animations.indexOf(clip)}`);
        resolve(names);
      },
      (error) => reject(error),
    );
  });
}
