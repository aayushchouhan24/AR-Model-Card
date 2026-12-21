import { useEffect, useState, Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment, useGLTF, useAnimations } from '@react-three/drei';
import * as THREE from 'three';

interface ModelProps {
  url: string;
  scale: number;
  rotation: [number, number, number];
  position: [number, number, number];
  animation?: string;
  loop?: boolean;
}

function Model({ url, scale, rotation, position, animation, loop }: ModelProps) {
  const { scene, animations } = useGLTF(url, 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  const { actions } = useAnimations(animations, scene);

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
      <primitive object={scene} />
    </group>
  );
}

function TargetPlane({ url }: { url: string }) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const [aspect, setAspect] = useState(1);

  useEffect(() => {
    const loader = new THREE.TextureLoader();
    loader.load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      setTexture(tex);
      setAspect(tex.image.width / tex.image.height);
    });
  }, [url]);

  if (!texture) return null;

  return (
    <mesh position={[0, 0, 0]}>
      {/* Target plane base width is 1 unit. Height is scaled by aspect ratio. */}
      <planeGeometry args={[1, 1 / aspect]} />
      <meshBasicMaterial map={texture} side={THREE.DoubleSide} transparent opacity={0.6} />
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
}

export default function LivePreview({
  targetImage,
  modelFile,
  fallbackTargetUrl,
  fallbackModelUrl,
  scale,
  rotationX,
  rotationY,
  rotationZ,
  positionX,
  positionY,
  positionZ,
  defaultAnimation,
  loopAnimation
}: LivePreviewProps) {
  const [modelUrl, setModelUrl] = useState<string | null>(null);
  const [targetUrl, setTargetUrl] = useState<string | null>(null);

  useEffect(() => {
    if (modelFile) {
      const url = URL.createObjectURL(modelFile);
      setModelUrl(url);
      return () => URL.revokeObjectURL(url);
    } else if (fallbackModelUrl) {
      setModelUrl(fallbackModelUrl);
    } else {
      setModelUrl(null);
    }
  }, [modelFile, fallbackModelUrl]);

  useEffect(() => {
    if (targetImage) {
      const url = URL.createObjectURL(targetImage);
      setTargetUrl(url);
      return () => URL.revokeObjectURL(url);
    } else if (fallbackTargetUrl) {
      setTargetUrl(fallbackTargetUrl);
    } else {
      setTargetUrl(null);
    }
  }, [targetImage, fallbackTargetUrl]);

  return (
    <div className="ink-panel w-full h-full relative cursor-grab active:cursor-grabbing bg-[#111]">
      <Canvas camera={{ position: [0, 0, 2], fov: 45 }}>
        <ambientLight intensity={0.5} />
        <directionalLight position={[5, 10, 7]} intensity={1.2} castShadow />
        <Environment preset="city" />
        
        <Suspense fallback={null}>
          {targetUrl && <TargetPlane url={targetUrl} />}
          {modelUrl && (
            <Model 
              url={modelUrl} 
              scale={scale}
              rotation={[
                THREE.MathUtils.degToRad(rotationX),
                THREE.MathUtils.degToRad(rotationY),
                THREE.MathUtils.degToRad(rotationZ)
              ]}
              position={[positionX, positionY, positionZ]}
              animation={defaultAnimation}
              loop={loopAnimation}
            />
          )}
        </Suspense>
        
        <OrbitControls makeDefault enablePan={true} enableZoom={true} />
      </Canvas>
    </div>
  );
}
