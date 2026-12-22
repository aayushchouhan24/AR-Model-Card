import { useEffect, useMemo, useState, Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment, useGLTF, useAnimations } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Experience } from '@shared/types';
import { DRACO_PATH, normalizeModel } from '../../ar/model';

interface ModelProps {
  url: string;
  scale: number;
  rotation: [number, number, number];
  position: [number, number, number];
  animation?: string;
  loop?: boolean;
  fit: Experience['fit'];
}

function Model({ url, scale, rotation, position, animation, loop, fit }: ModelProps) {
  const { scene, animations } = useGLTF(url, DRACO_PATH);
  // Clone per memo run: normalizeModel reparents its root, and reparenting the cached scene lets a
  // second (StrictMode) run steal it from the group on screen. Same normalisation as the AR viewer.
  const { root, fitted } = useMemo(() => {
    const root = cloneSkinned(scene);
    const clip = animations.find((a) => a.name === animation) ?? animations[0];
    return { root, fitted: normalizeModel(root, fit, clip) };
  }, [scene, fit, animations, animation]);
  const { actions } = useAnimations(animations, root);

  useEffect(() => {
    if (animation && actions[animation]) {
      const action = actions[animation];
      action.reset().fadeIn(0.3).play();
      action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
      return () => { action.fadeOut(0.3); };
    }
  }, [animation, actions, loop]);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <primitive object={fitted} />
    </group>
  );
}

function TargetPlane({ url }: { url: string }) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const [aspect, setAspect] = useState(1);

  useEffect(() => {
    new THREE.TextureLoader().load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      setTexture(tex);
      setAspect(tex.image.width / tex.image.height);
    });
  }, [url]);

  if (!texture) return null;
  // MindAR's target space: the image lies in the XY plane, 1 unit wide, +Z points out of the card.
  return (
    <mesh>
      <planeGeometry args={[1, 1 / aspect]} />
      <meshBasicMaterial map={texture} side={THREE.DoubleSide} transparent opacity={0.85} />
    </mesh>
  );
}

interface LivePreviewProps {
  targetImage: File | null;
  modelFile: File | null;
  fallbackTargetUrl?: string;
  fallbackModelUrl?: string;
  scale: number;
  rotationX: number;
  rotationY: number;
  rotationZ: number;
  positionX: number;
  positionY: number;
  positionZ: number;
  defaultAnimation: string;
  loopAnimation: boolean;
  fit: Experience['fit'];
}

/** Object URL for a picked file, else the saved URL. */
function useFileUrl(file: File | null, fallback?: string) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return setUrl(fallback ?? null);
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file, fallback]);
  return url;
}

export default function LivePreview(p: LivePreviewProps) {
  const modelUrl = useFileUrl(p.modelFile, p.fallbackModelUrl);
  const targetUrl = useFileUrl(p.targetImage, p.fallbackTargetUrl);
  const d = THREE.MathUtils.degToRad;

  return (
    <div className="ink-panel w-full h-full relative cursor-grab active:cursor-grabbing bg-[#111]">
      {/* looking down at the card from in front, like a phone held over it */}
      <Canvas camera={{ position: [0, -1.3, 1.5], fov: 45 }}>
        <ambientLight intensity={0.5} />
        <directionalLight position={[5, 10, 7]} intensity={1.2} />
        <Environment preset="city" />
        <Suspense fallback={null}>
          {targetUrl && <TargetPlane url={targetUrl} />}
          {modelUrl && (
            <Model
              url={modelUrl}
              scale={p.scale}
              rotation={[d(p.rotationX), d(p.rotationY), d(p.rotationZ)]}
              position={[p.positionX, p.positionY, p.positionZ]}
              animation={p.defaultAnimation}
              loop={p.loopAnimation}
              fit={p.fit}
            />
          )}
        </Suspense>
        <OrbitControls makeDefault />
      </Canvas>
    </div>
  );
}
