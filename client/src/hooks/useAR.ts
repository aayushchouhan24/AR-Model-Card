import { useEffect, useRef, useCallback } from 'react';
import * as THREE from 'three';
import type { Experience } from '@shared/types';
import { useARStore } from '../stores/ar.store';
import { recordDetection } from '../api/experiences.api';

interface MindARInstance {
  start: () => Promise<void>;
  stop: () => void;
  addAnchor: (index: number) => { group: THREE.Group; onTargetFound: Event; onTargetLost: Event };
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.Camera;
}

declare const window: Window & { MINDAR: any };

/**
 * Hook encapsulating MindAR lifecycle: init, start, stop, cleanup.
 * Uses the vanilla MindARThree API (not R3F) since MindAR manages its own renderer.
 */
export function useAR(containerRef: React.RefObject<HTMLDivElement | null>, experiences: Experience[]) {
  const mindarRef = useRef<MindARInstance | null>(null);
  const anchorsRef = useRef<Map<string, { group: THREE.Group }>>(new Map());
  const { setInitialized, setLoading, setTargetVisible } = useARStore();

  const startAR = useCallback(async () => {
    if (!containerRef.current || experiences.length === 0) return;

    setLoading(true);

    try {
      /* Dynamically import MindAR's Three.js module */
      const { MindARThree } = await import('mind-ar/dist/mindar-image-three.prod.js');

      /* Build array of tracking file URLs */
      const trackingUrls = experiences.map((e) => e.trackingFileUrl);

      const mindarThree = new MindARThree({
        container: containerRef.current,
        imageTargetSrc: trackingUrls,
      }) as MindARInstance;

      mindarRef.current = mindarThree;

      /* Create anchors — one per experience, each gets its own target index */
      experiences.forEach((experience, index) => {
        const anchor = mindarThree.addAnchor(index);
        anchorsRef.current.set(experience._id, anchor);

        /* Target found */
        anchor.onTargetFound = (() => {
          setTargetVisible(experience._id, true);
        }) as unknown as Event;

        /* Target lost — record detection duration */
        anchor.onTargetLost = (() => {
          const target = useARStore.getState().getTarget(experience._id);
          if (target?.detectionStartTime) {
            const duration = Date.now() - target.detectionStartTime;
            recordDetection(experience._id, duration).catch(() => {});
          }
          setTargetVisible(experience._id, false);
        }) as unknown as Event;
      });

      await mindarThree.start();

      /* Render loop */
      mindarThree.renderer.setAnimationLoop(() => {
        mindarThree.renderer.render(mindarThree.scene, mindarThree.camera);
      });

      setInitialized(true);
      setLoading(false);
    } catch (error) {
      console.error('Failed to start AR:', error);
      setLoading(false);
    }
  }, [containerRef, experiences, setInitialized, setLoading, setTargetVisible]);

  const stopAR = useCallback(() => {
    if (mindarRef.current) {
      mindarRef.current.renderer.setAnimationLoop(null);
      mindarRef.current.stop();
      mindarRef.current = null;
    }
    anchorsRef.current.clear();
    setInitialized(false);
  }, [setInitialized]);

  /* Cleanup on unmount */
  useEffect(() => {
    return () => stopAR();
  }, [stopAR]);

  return { startAR, stopAR, anchorsRef, mindarRef };
}
