import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import type { GraphicsQuality } from '../../types/game';

interface TableProps3DProps {
  isNightMode: boolean;
  graphicsQuality: GraphicsQuality;
}

/**
 * Banker's brass desk lamp with classic emerald glass shade.
 * Lights up warmly in Night Mode and adds a localized pointLight on medium/high graphics.
 */
function BankersDeskLamp3D({
  position,
  rotationY = 0,
  isNightMode,
  graphicsQuality,
}: {
  position: [number, number, number];
  rotationY?: number;
  isNightMode: boolean;
  graphicsQuality: GraphicsQuality;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Heavy stepped brass base */}
      <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.38, 0.44, 0.08, 24]} />
        <meshStandardMaterial color="#b89146" roughness={0.28} metalness={0.85} />
      </mesh>
      <mesh position={[0, 0.1, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.34, 0.05, 24]} />
        <meshStandardMaterial color="#a67c32" roughness={0.3} metalness={0.85} />
      </mesh>

      {/* Vertical brass stem */}
      <mesh position={[0, 0.62, -0.06]} castShadow>
        <cylinderGeometry args={[0.045, 0.055, 1.05, 16]} />
        <meshStandardMaterial color="#c9a354" roughness={0.25} metalness={0.88} />
      </mesh>

      {/* Curved neck joint */}
      <mesh position={[0, 1.15, 0.05]} rotation={[0.45, 0, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.045, 0.36, 14]} />
        <meshStandardMaterial color="#c9a354" roughness={0.25} metalness={0.88} />
      </mesh>

      {/* Pull-chain */}
      <mesh position={[0.08, 0.94, 0.12]}>
        <cylinderGeometry args={[0.008, 0.008, 0.24, 8]} />
        <meshStandardMaterial color="#d4af37" roughness={0.3} metalness={0.9} />
      </mesh>
      <mesh position={[0.08, 0.81, 0.12]}>
        <sphereGeometry args={[0.022, 10, 10]} />
        <meshStandardMaterial color="#d4af37" roughness={0.25} metalness={0.9} />
      </mesh>

      {/* Classic emerald banker glass shade */}
      <group position={[0, 1.18, 0.2]} rotation={[0.22, 0, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.22, 0.22, 0.68, 16, 1, false, 0, Math.PI]} />
          <meshStandardMaterial
            color={isNightMode ? '#1e7848' : '#155433'}
            emissive={isNightMode ? '#2fa866' : '#000000'}
            emissiveIntensity={isNightMode ? 0.55 : 0}
            roughness={0.22}
            metalness={0.12}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Brass end caps */}
        <mesh position={[-0.34, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.225, 0.225, 0.025, 16, 1, false, 0, Math.PI]} />
          <meshStandardMaterial color="#c9a354" roughness={0.25} metalness={0.85} />
        </mesh>
        <mesh position={[0.34, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.225, 0.225, 0.025, 16, 1, false, 0, Math.PI]} />
          <meshStandardMaterial color="#c9a354" roughness={0.25} metalness={0.85} />
        </mesh>

        {/* Warm bulb underneath shade */}
        <mesh position={[0, -0.05, 0]}>
          <sphereGeometry args={[0.075, 14, 14]} />
          <meshStandardMaterial
            color="#fff6d6"
            emissive="#ffcf70"
            emissiveIntensity={isNightMode ? 2.6 : 0.25}
            roughness={0.2}
          />
        </mesh>

        {isNightMode && graphicsQuality !== 'low' && (
          <pointLight
            position={[0, -0.18, 0.05]}
            color="#ffca7a"
            intensity={1.65}
            distance={8.5}
            decay={2}
          />
        )}
      </group>
    </group>
  );
}

/**
 * Nusantara ceramic coffee mug on a wooden coaster with gentle rising steam wisps.
 */
function NusantaraCoffeeMug3D({ position }: { position: [number, number, number] }) {
  const steamRef1 = useRef<THREE.Mesh>(null);
  const steamRef2 = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (steamRef1.current) {
      const cycle1 = (t * 0.45) % 1;
      steamRef1.current.position.y = 0.44 + cycle1 * 0.36;
      steamRef1.current.position.x = Math.sin(t * 1.8) * 0.03;
      steamRef1.current.scale.setScalar(0.75 + cycle1 * 0.7);
      const mat = steamRef1.current.material as THREE.MeshStandardMaterial;
      mat.opacity = Math.sin(cycle1 * Math.PI) * 0.24;
    }
    if (steamRef2.current) {
      const cycle2 = (t * 0.45 + 0.5) % 1;
      steamRef2.current.position.y = 0.44 + cycle2 * 0.36;
      steamRef2.current.position.x = Math.cos(t * 1.6) * 0.03;
      steamRef2.current.scale.setScalar(0.7 + cycle2 * 0.75);
      const mat = steamRef2.current.material as THREE.MeshStandardMaterial;
      mat.opacity = Math.sin(cycle2 * Math.PI) * 0.22;
    }
  });

  return (
    <group position={position}>
      {/* Wooden coaster */}
      <mesh position={[0, 0.015, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.31, 0.33, 0.03, 24]} />
        <meshStandardMaterial color="#4a3120" roughness={0.75} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0.031, 0]}>
        <cylinderGeometry args={[0.27, 0.27, 0.005, 24]} />
        <meshStandardMaterial color="#8c6734" roughness={0.5} metalness={0.35} />
      </mesh>

      {/* Ceramic mug body */}
      <mesh position={[0, 0.21, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.18, 0.36, 22]} />
        <meshStandardMaterial color="#efe6d2" roughness={0.32} metalness={0.05} />
      </mesh>
      {/* Gold rim band */}
      <mesh position={[0, 0.375, 0]}>
        <cylinderGeometry args={[0.203, 0.203, 0.025, 22]} />
        <meshStandardMaterial color="#b89146" roughness={0.28} metalness={0.75} />
      </mesh>
      {/* Coffee surface */}
      <mesh position={[0, 0.365, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.175, 20]} />
        <meshStandardMaterial color="#2a160c" roughness={0.18} metalness={0.08} />
      </mesh>
      {/* Mug handle */}
      <mesh position={[0.2, 0.21, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
        <torusGeometry args={[0.095, 0.026, 10, 18, Math.PI]} />
        <meshStandardMaterial color="#efe6d2" roughness={0.32} metalness={0.05} />
      </mesh>

      {/* Rising steam wisps */}
      <mesh ref={steamRef1} position={[0, 0.5, 0]}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshStandardMaterial color="#f8f4ea" transparent opacity={0.2} roughness={1} depthWrite={false} />
      </mesh>
      <mesh ref={steamRef2} position={[0.02, 0.62, -0.02]}>
        <sphereGeometry args={[0.048, 10, 10]} />
        <meshStandardMaterial color="#f8f4ea" transparent opacity={0.18} roughness={1} depthWrite={false} />
      </mesh>
    </group>
  );
}

/**
 * Collector's velvet-lined wooden valet tray with 3 decorative brass/emerald game tokens.
 */
function CollectorValetTray3D({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Wooden base */}
      <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.08, 0.06, 0.72]} />
        <meshStandardMaterial color="#3b2618" roughness={0.62} metalness={0.12} />
      </mesh>
      {/* Velvet felt inset */}
      <mesh position={[0, 0.062, 0]} receiveShadow>
        <boxGeometry args={[0.94, 0.01, 0.58]} />
        <meshStandardMaterial color="#153a2a" roughness={0.94} metalness={0.02} />
      </mesh>
      {/* Brass corner trims */}
      {[
        [-0.51, -0.33],
        [0.51, -0.33],
        [-0.51, 0.33],
        [0.51, 0.33],
      ].map(([cx, cz], idx) => (
        <mesh key={idx} position={[cx, 0.065, cz]}>
          <boxGeometry args={[0.08, 0.012, 0.08]} />
          <meshStandardMaterial color="#b89146" roughness={0.3} metalness={0.85} />
        </mesh>
      ))}

      {/* 3 Decorative collector tokens inside tray */}
      <mesh position={[-0.24, 0.085, 0.04]} castShadow>
        <cylinderGeometry args={[0.09, 0.09, 0.03, 18]} />
        <meshStandardMaterial color="#d4af37" roughness={0.25} metalness={0.88} />
      </mesh>
      <mesh position={[0.04, 0.085, -0.06]} castShadow>
        <cylinderGeometry args={[0.085, 0.085, 0.03, 18]} />
        <meshStandardMaterial color="#9e2a2b" roughness={0.38} metalness={0.3} />
      </mesh>
      <mesh position={[0.28, 0.085, 0.05]} castShadow>
        <cylinderGeometry args={[0.085, 0.085, 0.03, 18]} />
        <meshStandardMaterial color="#b89146" roughness={0.28} metalness={0.85} />
      </mesh>
    </group>
  );
}

export function TableProps3D({ isNightMode, graphicsQuality }: TableProps3DProps) {
  return (
    <group>
      {/* Top-right table corner: Banker's Brass Desk Lamp */}
      <BankersDeskLamp3D
        position={[8.35, -0.21, -8.25]}
        rotationY={-Math.PI * 0.75}
        isNightMode={isNightMode}
        graphicsQuality={graphicsQuality}
      />

      {/* Bottom-right table corner: Nusantara Coffee Mug */}
      <NusantaraCoffeeMug3D position={[8.35, -0.21, 8.15]} />

      {/* Top-left table corner: Collector's Valet Tray */}
      <CollectorValetTray3D position={[-8.35, -0.21, -8.25]} rotationY={0.28} />
    </group>
  );
}
