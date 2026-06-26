import { useRef, useMemo } from 'react';
import * as THREE from 'three';

interface ParticleSystemProps {
  count?: number;
  color?: string;
  size?: number;
  spread?: number;
}

/**
 * Simple particle emitter using Three.js Points.
 * Add this as a child of a Three.js group for positioned particle effects.
 */
export function createParticleSystem({
  count = 50,
  color = '#a29bfe',
  size = 0.02,
  spread = 0.5,
}: ParticleSystemProps = {}): THREE.Points {
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * spread;
    positions[i * 3 + 1] = Math.random() * spread;
    positions[i * 3 + 2] = (Math.random() - 0.5) * spread;

    velocities[i * 3] = (Math.random() - 0.5) * 0.01;
    velocities[i * 3 + 1] = Math.random() * 0.02 + 0.005;
    velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.01;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const material = new THREE.PointsMaterial({
    color: new THREE.Color(color),
    size,
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const points = new THREE.Points(geometry, material);

  /* Store velocities for animation updates */
  (points as any)._velocities = velocities;
  (points as any)._spread = spread;

  return points;
}

/**
 * Update particle positions each frame.
 * Call this in your render loop.
 */
export function updateParticles(particles: THREE.Points): void {
  const positions = particles.geometry.attributes.position as THREE.BufferAttribute;
  const velocities = (particles as any)._velocities as Float32Array;
  const spread = (particles as any)._spread as number;

  for (let i = 0; i < positions.count; i++) {
    positions.array[i * 3] += velocities[i * 3];
    positions.array[i * 3 + 1] += velocities[i * 3 + 1];
    positions.array[i * 3 + 2] += velocities[i * 3 + 2];

    /* Reset particles that go too high */
    if (positions.array[i * 3 + 1] > spread) {
      positions.array[i * 3] = (Math.random() - 0.5) * spread;
      positions.array[i * 3 + 1] = 0;
      positions.array[i * 3 + 2] = (Math.random() - 0.5) * spread;
    }
  }

  positions.needsUpdate = true;
}
