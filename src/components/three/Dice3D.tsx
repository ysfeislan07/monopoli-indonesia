import { RoundedBox } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { AnimationSpeed } from '../../types/game';

interface Dice3DProps {
  values: [number, number];
  isRolling: boolean;
  animationSpeed?: AnimationSpeed;
}

const dieFaceCache = new Map<number, THREE.CanvasTexture>();

function createDieFaceTexture(
  pips: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const cached = dieFaceCache.get(pips);
  if (cached) {
    if (cached.anisotropy !== maxAnisotropy) {
      cached.anisotropy = maxAnisotropy;
      cached.needsUpdate = true;
    }
    return cached;
  }

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#faf3e3';
  ctx.fillRect(0, 0, size, size);

  const coords: Record<number, [number, number][]> = {
    1: [[256, 256]],
    2: [
      [142, 142],
      [370, 370],
    ],
    3: [
      [142, 142],
      [256, 256],
      [370, 370],
    ],
    4: [
      [142, 142],
      [370, 142],
      [142, 370],
      [370, 370],
    ],
    5: [
      [142, 142],
      [370, 142],
      [256, 256],
      [142, 370],
      [370, 370],
    ],
    6: [
      [146, 128],
      [366, 128],
      [146, 256],
      [366, 256],
      [146, 384],
      [366, 384],
    ],
  };

  const radius = pips === 1 ? 56 : 42;
  const isOne = pips === 1;

  for (const [x, y] of coords[pips] || []) {
    // Subtle recessed rim highlight
    ctx.beginPath();
    ctx.arc(x, y + 3, radius + 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.fill();

    // Recessed dimple gradient
    const pipGrad = ctx.createRadialGradient(
      x - radius * 0.2,
      y - radius * 0.2,
      radius * 0.1,
      x,
      y,
      radius
    );
    if (isOne) {
      pipGrad.addColorStop(0, '#c8232c');
      pipGrad.addColorStop(1, '#7a1117');
    } else {
      pipGrad.addColorStop(0, '#3a2e25');
      pipGrad.addColorStop(1, '#140e0a');
    }
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = pipGrad;
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  dieFaceCache.set(pips, texture);
  return texture;
}

const FACE_ROTATIONS: Record<number, [number, number, number]> = {
  1: [0, 0, 0],
  6: [Math.PI, 0, 0],
  2: [-Math.PI / 2, 0, 0],
  5: [Math.PI / 2, 0, 0],
  3: [0, 0, Math.PI / 2],
  4: [0, 0, -Math.PI / 2],
};

// Matches face order: +X(3), -X(4), +Y(1), -Y(6), +Z(2), -Z(5)
const DIE_FACES: {
  pips: number;
  pos: [number, number, number];
  rot: [number, number, number];
}[] = [
  { pips: 3, pos: [0.311, 0, 0], rot: [0, Math.PI / 2, 0] },
  { pips: 4, pos: [-0.311, 0, 0], rot: [0, -Math.PI / 2, 0] },
  { pips: 1, pos: [0, 0.311, 0], rot: [-Math.PI / 2, 0, 0] },
  { pips: 6, pos: [0, -0.311, 0], rot: [Math.PI / 2, 0, 0] },
  { pips: 2, pos: [0, 0, 0.311], rot: [0, 0, 0] },
  { pips: 5, pos: [0, 0, -0.311], rot: [0, Math.PI, 0] },
];

function SingleDie({
  value,
  isRolling,
  basePosition,
  spinSeed,
  animationSpeed,
  maxAniso,
}: {
  value: number;
  isRolling: boolean;
  basePosition: [number, number, number];
  spinSeed: number;
  animationSpeed: AnimationSpeed;
  maxAniso: number;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const targetPos = useMemo(
    () => new THREE.Vector3(...basePosition),
    [basePosition]
  );

  const faceTextures = useMemo(
    () => DIE_FACES.map((f) => createDieFaceTexture(f.pips, maxAniso)),
    [maxAniso]
  );

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    if (isRolling) {
      const t = state.clock.elapsedTime * animationSpeed;
      groupRef.current.rotation.x += delta * (11 + spinSeed * 3) * animationSpeed;
      groupRef.current.rotation.y += delta * (13 + spinSeed * 2) * animationSpeed;
      groupRef.current.rotation.z += delta * (9 + spinSeed * 4) * animationSpeed;
      const bounce = Math.abs(Math.sin(t * 14 + spinSeed)) * 0.7;
      groupRef.current.position.set(
        basePosition[0] + Math.sin(t * 8 + spinSeed) * 0.25,
        basePosition[1] + bounce,
        basePosition[2] + Math.cos(t * 7 + spinSeed) * 0.25
      );
    } else {
      const [rx, ry, rz] = FACE_ROTATIONS[value] || [0, 0, 0];
      const settle = Math.min(1, delta * 12 * animationSpeed);
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        rx,
        settle
      );
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        ry,
        settle
      );
      groupRef.current.rotation.z = THREE.MathUtils.lerp(
        groupRef.current.rotation.z,
        rz,
        settle
      );
      groupRef.current.position.lerp(targetPos, settle);
    }
  });

  return (
    <group ref={groupRef} position={basePosition}>
      <RoundedBox args={[0.62, 0.62, 0.62]} radius={0.085} smoothness={4} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#faf3e3"
          roughness={0.22}
          metalness={0.04}
          clearcoat={0.55}
          clearcoatRoughness={0.18}
        />
      </RoundedBox>

      {DIE_FACES.map((face, idx) => (
        <mesh key={face.pips} position={face.pos} rotation={face.rot}>
          <planeGeometry args={[0.45, 0.45]} />
          <meshStandardMaterial
            map={faceTextures[idx]}
            roughness={0.28}
            metalness={0.02}
          />
        </mesh>
      ))}
    </group>
  );
}

export function Dice3D({
  values,
  isRolling,
  animationSpeed = 1,
}: Dice3DProps) {
  const { gl } = useThree();
  const maxAniso = gl.capabilities.getMaxAnisotropy();

  return (
    <group>
      <SingleDie
        value={values[0]}
        isRolling={isRolling}
        basePosition={[-0.65, 0.36, 0.35]}
        spinSeed={1}
        animationSpeed={animationSpeed}
        maxAniso={maxAniso}
      />
      <SingleDie
        value={values[1]}
        isRolling={isRolling}
        basePosition={[0.65, 0.36, -0.35]}
        spinSeed={2.3}
        animationSpeed={animationSpeed}
        maxAniso={maxAniso}
      />
    </group>
  );
}
