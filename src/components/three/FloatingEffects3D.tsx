import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import type { FloatingEffectEvent } from '../../types/game';
import { getTileTransform } from '../../utils/format';

function SingleFloatingEffect({ effect }: { effect: FloatingEffectEvent }) {
  const groupRef = useRef<THREE.Group>(null);
  const elapsedRef = useRef(0);
  const tf = getTileTransform(effect.tilePosition);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    elapsedRef.current += delta;
    const t = Math.min(1, elapsedRef.current / 1.35);
    const ease = 1 - Math.pow(1 - t, 3);
    groupRef.current.position.y = 0.78 + ease * 1.15;
  });

  return (
    <group ref={groupRef} position={[tf.x, 0.78, tf.z]}>
      <Html center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div
          className="animate-pulse whitespace-nowrap rounded-md border-2 border-[#b89146] bg-[#fbf7ef]/95 px-2.5 py-1 text-xs font-black tracking-wide shadow-lg tabular-nums"
          style={{ color: effect.color }}
        >
          {effect.text}
        </div>
      </Html>
    </group>
  );
}

export function FloatingEffects3D({
  effects,
}: {
  effects: FloatingEffectEvent[];
}) {
  return (
    <group>
      {effects.map((effect) => (
        <SingleFloatingEffect key={effect.id} effect={effect} />
      ))}
    </group>
  );
}
