import { useEffect, useRef, useCallback, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import type { Experience } from '@shared/types';
import { useARStore } from '../../stores/ar.store';
import { recordDetection } from '../../api/experiences.api';
import { motion, AnimatePresence } from 'framer-motion';
import ARLoadingOverlay from './ARLoadingOverlay';

interface ARSceneProps {
  experiences: Experience[];
}

interface ModelCache {
  loading: boolean;
  scene: THREE.Group;
  wrapper: THREE.Group;
  animations: THREE.AnimationClip[];
  mixer: THREE.AnimationMixer;
  currentAnimIndex: number;
}

export default function ARScene({ experiences }: ARSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mindarRef = useRef<any>(null);
  const modelCacheRef = useRef<Map<string, ModelCache>>(new Map());
  const anchorGroupsRef = useRef<Map<string, THREE.Group>>(new Map());
  const clockRef = useRef(new THREE.Clock());
  const [isReady, setIsReady] = useState(false);
  const { isLoading, setLoading, setTargetVisible, trackedTargets } = useARStore();

  /* GLTF loader with DRACO support */
  const loaderRef = useRef<GLTFLoader | null>(null);
  if (!loaderRef.current) {
    const loader = new GLTFLoader();
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    loader.setDRACOLoader(dracoLoader);
    loaderRef.current = loader;
  }

  /* Load a GLB model and add it to the anchor group */
  const loadModel = useCallback(async (experience: Experience, anchorGroup: THREE.Group) => {
    if (modelCacheRef.current.has(experience._id)) {
      /* Reuse cached model */
      const cached = modelCacheRef.current.get(experience._id)!;
      if (!cached.loading && cached.wrapper) {
        cached.wrapper.visible = true;
      }
      return;
    }

    modelCacheRef.current.set(experience._id, { loading: true } as any);

    try {
      const gltf = await loaderRef.current!.loadAsync(experience.modelFileUrl);
      const model = gltf.scene;

      /* Apply transforms to a wrapper to preserve the GLTF's native root rotations */
      const wrapper = new THREE.Group();
      wrapper.scale.setScalar(experience.scale);
      wrapper.position.set(experience.positionX, experience.positionY, experience.positionZ);
      wrapper.rotation.set(
        THREE.MathUtils.degToRad(experience.rotationX),
        THREE.MathUtils.degToRad(experience.rotationY),
        THREE.MathUtils.degToRad(experience.rotationZ),
      );
      
      wrapper.add(model);
      wrapper.visible = false; // Hide until scanned

      /* Enable shadows */
      wrapper.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });

      anchorGroup.add(wrapper);

      /* Setup animation mixer */
      const mixer = new THREE.AnimationMixer(model);
      const cache: ModelCache = {
        loading: false,
        scene: model,
        wrapper: wrapper,
        animations: gltf.animations,
        mixer,
        currentAnimIndex: 0,
      };

      /* Auto-play first animation */
      if (gltf.animations.length > 0) {
        const defaultIndex = experience.defaultAnimation
          ? gltf.animations.findIndex((a) => a.name === experience.defaultAnimation)
          : 0;
        const idx = defaultIndex >= 0 ? defaultIndex : 0;
        const action = mixer.clipAction(gltf.animations[idx]);
        action.setLoop(experience.loopAnimation ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
        action.play();
        cache.currentAnimIndex = idx;
      }

      modelCacheRef.current.set(experience._id, cache);
    } catch (err) {
      console.error(`Failed to load model for ${experience.name}:`, err);
      modelCacheRef.current.delete(experience._id);
    }
  }, []);

  /* Cycle animation on click/tap */
  const handleModelClick = useCallback((experienceId: string) => {
    const cache = modelCacheRef.current.get(experienceId);
    if (!cache || cache.animations.length === 0) return;

    const currentAction = cache.mixer.clipAction(cache.animations[cache.currentAnimIndex]);
    const nextIndex = (cache.currentAnimIndex + 1) % cache.animations.length;
    const nextAction = cache.mixer.clipAction(cache.animations[nextIndex]);

    currentAction.fadeOut(0.3);
    nextAction.reset().fadeIn(0.3).play();
    cache.currentAnimIndex = nextIndex;
  }, []);

  /* Initialize MindAR */
  useEffect(() => {
    if (!containerRef.current || experiences.length === 0) return;

    let cancelled = false;

    async function init() {
      setLoading(true);

      try {
        const { MindARThree } = await import('mind-ar/dist/mindar-image-three.prod.js');

        if (cancelled) return;

        let trackingUrl = experiences[0].trackingFileUrl;
        let cleanupUrl = false;

        // Compile a single master .mind file on the fly for multiple targets
        if (experiences.length > 1) {
          const { compileMultipleImageTargets } = await import('../../utils/mindar-compiler');
          const targetImageUrls = experiences.map((e) => e.targetImageUrl);
          const buffer = await compileMultipleImageTargets(targetImageUrls);
          const blob = new Blob([buffer]);
          trackingUrl = URL.createObjectURL(blob);
          cleanupUrl = true;
        }

        const mindarThree = new MindARThree({
          container: containerRef.current!,
          imageTargetSrc: trackingUrl,
          maxTrack: experiences.length,
          warmupTolerance: 1,
          missTolerance: 10,
          uiLoading: 'no',
          uiScanning: 'no',
        } as any);

        // Store the url to clean it up later if we created one
        if (cleanupUrl) {
          mindarRef.current = Object.assign(mindarThree, { _blobUrl: trackingUrl });
        } else {
          mindarRef.current = mindarThree;
        }

        /* Add lighting to the scene */
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
        mindarThree.scene.add(ambientLight);
        const directionalLight = new THREE.DirectionalLight(0xffffff, 1.2);
        directionalLight.position.set(5, 10, 7);
        directionalLight.castShadow = true;
        mindarThree.scene.add(directionalLight);

        experiences.forEach((experience, index) => {
          const anchor = mindarThree.addAnchor(index);
          anchorGroupsRef.current.set(experience._id, anchor.group);

          /* Handle raycasting for click on this anchor's models */
          const raycaster = new THREE.Raycaster();
          const pointer = new THREE.Vector2();

          function onPointerDown(event: PointerEvent) {
            const rect = containerRef.current!.getBoundingClientRect();
            pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
            pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
            raycaster.setFromCamera(pointer, mindarThree.camera);
            const intersects = raycaster.intersectObjects(anchor.group.children, true);
            if (intersects.length > 0) {
              handleModelClick(experience._id);
            }
          }

          containerRef.current!.addEventListener('pointerdown', onPointerDown);

          /* Preload the model immediately to make scanning instant */
          loadModel(experience, anchor.group);

          anchor.onTargetFound = () => {
            anchor.group.userData.hasBeenFound = true;
            setTargetVisible(experience._id, true);
            
            const cache = modelCacheRef.current.get(experience._id);
            if (cache && cache.wrapper) {
              cache.wrapper.visible = true;
            }
          };

          anchor.onTargetLost = () => {
            const target = useARStore.getState().getTarget(experience._id);
            if (target?.detectionStartTime) {
              const duration = Date.now() - target.detectionStartTime;
              recordDetection(experience._id, duration).catch(() => {});
            }
            // Intentionally NOT setting target invisible to pin it to screen
          };
        });

        /* Force ultra-high quality and continuous auto-focus by intercepting getUserMedia */
        const originalGetUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia = async (constraints: MediaStreamConstraints = {}) => {
          if (constraints.video) {
            constraints.video = {
              ...(typeof constraints.video === 'object' ? constraints.video : {}),
              facingMode: 'environment',
              advanced: [
                { focusMode: 'continuous' },
                { whiteBalanceMode: 'continuous' }
              ] as any
            };
          }
          return originalGetUserMedia(constraints);
        };

        try {
          await mindarThree.start();
        } finally {
          navigator.mediaDevices.getUserMedia = originalGetUserMedia; // Restore immediately
        }

        /* Animation render loop */
        mindarThree.renderer.setAnimationLoop(() => {
          const delta = clockRef.current.getDelta();

          /* Update all active mixers */
          modelCacheRef.current.forEach((cache) => {
            if (!cache.loading && cache.wrapper && cache.wrapper.visible) {
              cache.mixer.update(delta);
            }
          });

          // Pin the model to the screen if it was found
          anchorGroupsRef.current.forEach((group) => {
            if (group.userData.hasBeenFound) {
              group.visible = true;
            }
          });

          mindarThree.renderer.render(mindarThree.scene, mindarThree.camera);
        });

        setIsReady(true);
        setLoading(false);
      } catch (err) {
        console.error('Failed to initialize AR:', err);
        setLoading(false);
      }
    }

    init();

    return () => {
      cancelled = true;
      
      if (mindarRef.current) {
        try {
          mindarRef.current.renderer?.setAnimationLoop(null);
          mindarRef.current.stop();
          if (mindarRef.current._blobUrl) {
            URL.revokeObjectURL(mindarRef.current._blobUrl);
          }
        } catch (e) {
          console.warn('MindAR stop error:', e);
        }
        mindarRef.current = null;
      }

      /* Force stop all media streams and remove video tags from DOM */
      const videoElements = document.querySelectorAll('video');
      videoElements.forEach((video) => {
        try {
          const stream = video.srcObject as MediaStream;
          stream?.getTracks().forEach((track) => track.stop());
          video.srcObject = null;
          video.remove();
        } catch (e) {
          console.warn('Video track cleanup error:', e);
        }
      });

      /* Clean container HTML */
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }

      /* Dispose all cached models */
      modelCacheRef.current.forEach((cache) => {
        cache.mixer.stopAllAction();
        cache.scene.traverse((child: any) => {
          if (child.geometry) child.geometry.dispose();
          if (child.material) {
            if (Array.isArray(child.material)) {
              child.material.forEach((m: THREE.Material) => m.dispose());
            } else {
              child.material.dispose();
            }
          }
        });
      });
      modelCacheRef.current.clear();
      anchorGroupsRef.current.clear();
    };
  }, [experiences, setLoading, setTargetVisible, loadModel, handleModelClick]);

  const isAnyTargetVisible = Array.from(trackedTargets.values()).some((t) => t.isVisible);

  return (
    <div className="ink-panel">
      <div ref={containerRef} className="ar-container" />
      
      <AnimatePresence>
        {isLoading && <ARLoadingOverlay key="loading" />}
        
        {isReady && !isLoading && !isAnyTargetVisible && (
          <motion.div
            key="scanner"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-40 pointer-events-none flex flex-col items-center justify-center bg-black/40 backdrop-blur-[1px]"
          >
            {/* Sci-Fi Scanner Frame */}
            <div className="relative w-64 h-64 md:w-80 md:h-80 flex items-center justify-center animate-pulse-bracket">
              {/* Corner Brackets */}
              <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-primary rounded-tl-2xl" />
              <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-primary rounded-tr-2xl" />
              <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-primary rounded-bl-2xl" />
              <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-primary rounded-br-2xl" />

              {/* Glowing vertical scanning line */}
              <div className="absolute left-3 right-3 h-1 bg-gradient-to-r from-transparent via-primary to-transparent animate-scan-line shadow-[0_0_15px_rgba(108,92,231,0.8)]" />
            </div>

            {/* Instruction Badge */}
            <div className="mt-8 text-center px-5 py-3 rounded-full bg-zinc-950/80 border border-white/5 shadow-2xl backdrop-blur-md">
              <p className="text-white text-sm font-semibold tracking-wide flex items-center gap-2.5">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                </span>
                Point your camera at the tracking card
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
