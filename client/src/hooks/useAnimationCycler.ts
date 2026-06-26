import { useRef, useCallback, useEffect } from 'react';
import * as THREE from 'three';

/**
 * Hook for cycling through GLB animation clips on tap/click.
 * Manages the animation mixer and action transitions.
 */
export function useAnimationCycler(animations: THREE.AnimationClip[], scene: THREE.Object3D | null) {
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<THREE.AnimationAction[]>([]);
  const currentIndexRef = useRef(0);
  const clockRef = useRef(new THREE.Clock());

  /* Initialize mixer and actions when scene/animations change */
  useEffect(() => {
    if (!scene || animations.length === 0) return;

    const mixer = new THREE.AnimationMixer(scene);
    mixerRef.current = mixer;

    actionsRef.current = animations.map((clip) => {
      const action = mixer.clipAction(clip);
      action.setLoop(THREE.LoopRepeat, Infinity);
      return action;
    });

    /* Auto-play the first animation */
    if (actionsRef.current.length > 0) {
      actionsRef.current[0].play();
      currentIndexRef.current = 0;
    }

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
    };
  }, [scene, animations]);

  /* Update mixer every frame */
  const update = useCallback(() => {
    if (mixerRef.current) {
      mixerRef.current.update(clockRef.current.getDelta());
    }
  }, []);

  /* Cycle to the next animation on tap/click */
  const cycleAnimation = useCallback(() => {
    const actions = actionsRef.current;
    if (actions.length === 0) return;

    const currentAction = actions[currentIndexRef.current];
    const nextIndex = (currentIndexRef.current + 1) % actions.length;
    const nextAction = actions[nextIndex];

    /* Crossfade to next animation */
    currentAction.fadeOut(0.3);
    nextAction.reset().fadeIn(0.3).play();

    currentIndexRef.current = nextIndex;
  }, []);

  return { update, cycleAnimation, mixerRef };
}
