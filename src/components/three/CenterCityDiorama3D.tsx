import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

function createSkyscraperTexture(
  baseColor: string,
  windowColor: string,
  litColor: string
): THREE.CanvasTexture {
  const width = 128;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, width, height);

  const cols = 6;
  const rows = 14;
  const padX = 8;
  const padY = 10;
  const cellW = (width - padX * 2) / cols;
  const cellH = (height - padY * 2) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isLit = (r * 7 + c * 13) % 5 === 0;
      ctx.fillStyle = isLit ? litColor : windowColor;
      ctx.fillRect(
        padX + c * cellW + 3,
        padY + r * cellH + 3,
        cellW - 6,
        cellH - 6
      );
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function MiniTree({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.08, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.032, 0.16, 8]} />
        <meshStandardMaterial color="#78350f" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.22, 0]} castShadow>
        <sphereGeometry args={[0.11, 10, 10]} />
        <meshStandardMaterial color="#15803d" roughness={0.75} />
      </mesh>
    </group>
  );
}

function Skyscraper({
  position,
  width,
  depth,
  height,
  texture,
  roofColor,
  hasSpire = false,
  stepped = false,
}: {
  position: [number, number, number];
  width: number;
  depth: number;
  height: number;
  texture: THREE.CanvasTexture;
  roofColor: string;
  hasSpire?: boolean;
  stepped?: boolean;
}) {
  const materials = useMemo(() => {
    const wall = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.28,
      metalness: 0.45,
    });
    const roof = new THREE.MeshStandardMaterial({
      color: roofColor,
      roughness: 0.5,
      metalness: 0.2,
    });
    return [wall, wall, roof, roof, wall, wall];
  }, [roofColor, texture]);

  return (
    <group position={position}>
      {/* Main tower shaft */}
      <mesh position={[0, height / 2, 0]} material={materials} castShadow receiveShadow>
        <boxGeometry args={[width, height, depth]} />
      </mesh>

      {/* Optional stepped upper crown */}
      {stepped && (
        <mesh
          position={[0, height + 0.18, 0]}
          material={materials}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[width * 0.68, 0.36, depth * 0.68]} />
        </mesh>
      )}

      {/* Optional rooftop antenna spire */}
      {hasSpire && (
        <mesh position={[0, height + (stepped ? 0.58 : 0.28), 0]} castShadow>
          <cylinderGeometry args={[0.012, 0.025, 0.56, 8]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.25} metalness={0.8} />
        </mesh>
      )}
    </group>
  );
}

function MonasCenterpiece({ position }: { position: [number, number, number] }) {
  const flameRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state) => {
    if (!flameRef.current) return;
    flameRef.current.emissiveIntensity =
      0.85 + Math.sin(state.clock.elapsedTime * 2.4) * 0.35;
  });

  return (
    <group position={position}>
      {/* Base plaza */}
      <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.72, 0.1, 0.72]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.55} />
      </mesh>
      {/* Cup pedestal */}
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.26, 0.16, 0.24, 4]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.45} />
      </mesh>
      {/* Tall obelisk shaft */}
      <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.075, 0.125, 1.48, 4]} />
        <meshStandardMaterial color="#ffffff" roughness={0.35} metalness={0.05} />
      </mesh>
      {/* Observation deck */}
      <mesh position={[0, 1.82, 0]} castShadow>
        <boxGeometry args={[0.22, 0.08, 0.22]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
      </mesh>
      {/* Golden flame */}
      <mesh position={[0, 2.0, 0]} castShadow>
        <coneGeometry args={[0.07, 0.28, 10]} />
        <meshStandardMaterial
          ref={flameRef}
          color="#facc15"
          emissive="#f59e0b"
          emissiveIntensity={1}
          roughness={0.2}
          metalness={0.85}
        />
      </mesh>
    </group>
  );
}

export function CenterCityDiorama3D() {
  const blueGlassTex = useMemo(
    () => createSkyscraperTexture('#1e3a5f', '#7dd3fc', '#fef08a'),
    []
  );
  const slateGlassTex = useMemo(
    () => createSkyscraperTexture('#334155', '#cbd5e1', '#fde68a'),
    []
  );
  const warmTowerTex = useMemo(
    () => createSkyscraperTexture('#78716c', '#e7e5e4', '#fef3c7'),
    []
  );
  const tealTowerTex = useMemo(
    () => createSkyscraperTexture('#0f766e', '#99f6e4', '#fef08a'),
    []
  );

  return (
    <group>
      {/* TOP-RIGHT QUADRANT: Jakarta SCBD Skyline + Monas Park */}
      <group position={[2.35, 0.058, -2.35]}>
        {/* Park & plaza base */}
        <mesh position={[0, 0.02, 0]} receiveShadow>
          <boxGeometry args={[2.8, 0.04, 2.8]} />
          <meshStandardMaterial color="#dce8d5" roughness={0.88} />
        </mesh>

        {/* Tall Monas landmark */}
        <MonasCenterpiece position={[-0.45, 0.04, 0.45]} />

        {/* Tall glass skyscrapers */}
        <Skyscraper
          position={[0.68, 0.04, -0.68]}
          width={0.62}
          depth={0.62}
          height={2.35}
          texture={blueGlassTex}
          roofColor="#0f172a"
          stepped
          hasSpire
        />
        <Skyscraper
          position={[-0.2, 0.04, -0.78]}
          width={0.56}
          depth={0.52}
          height={1.75}
          texture={slateGlassTex}
          roofColor="#1e293b"
          stepped
        />
        <Skyscraper
          position={[0.78, 0.04, 0.25]}
          width={0.54}
          depth={0.56}
          height={1.55}
          texture={tealTowerTex}
          roofColor="#134e4a"
        />
        <Skyscraper
          position={[0.25, 0.04, 0.82]}
          width={0.48}
          depth={0.46}
          height={1.15}
          texture={warmTowerTex}
          roofColor="#44403c"
        />

        {/* Mini park trees */}
        <MiniTree position={[-0.95, 0.04, -0.15]} />
        <MiniTree position={[-0.95, 0.04, 0.95]} />
        <MiniTree position={[0.92, 0.04, 0.95]} />
      </group>

      {/* BOTTOM-LEFT QUADRANT: Bundaran HI & Nusantara Modern Skyline */}
      <group position={[-2.35, 0.058, 2.35]}>
        {/* Urban plaza base */}
        <mesh position={[0, 0.02, 0]} receiveShadow>
          <boxGeometry args={[2.8, 0.04, 2.8]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.85} />
        </mesh>

        {/* Bundaran HI turquoise fountain roundabout */}
        <group position={[0.45, 0.04, -0.45]}>
          <mesh position={[0, 0.04, 0]} receiveShadow castShadow>
            <cylinderGeometry args={[0.46, 0.5, 0.08, 24]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.085, 0]}>
            <cylinderGeometry args={[0.38, 0.38, 0.02, 24]} />
            <meshStandardMaterial color="#38bdf8" roughness={0.15} metalness={0.25} />
          </mesh>
          {/* Welcome Monument pillar */}
          <mesh position={[0, 0.36, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.06, 0.56, 12]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.68, 0]} castShadow>
            <sphereGeometry args={[0.07, 12, 12]} />
            <meshStandardMaterial color="#eab308" roughness={0.25} metalness={0.75} />
          </mesh>
        </group>

        {/* Surrounding tall towers */}
        <Skyscraper
          position={[-0.68, 0.04, 0.65]}
          width={0.64}
          depth={0.6}
          height={2.15}
          texture={slateGlassTex}
          roofColor="#1e293b"
          stepped
          hasSpire
        />
        <Skyscraper
          position={[0.25, 0.04, 0.72]}
          width={0.54}
          depth={0.54}
          height={1.65}
          texture={blueGlassTex}
          roofColor="#0f172a"
        />
        <Skyscraper
          position={[-0.75, 0.04, -0.25]}
          width={0.52}
          depth={0.56}
          height={1.45}
          texture={warmTowerTex}
          roofColor="#57534e"
          stepped
        />

        {/* Cylindrical landmark tower */}
        <group position={[-0.52, 0.04, -0.92]}>
          <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.24, 0.28, 1.24, 18]} />
            <meshStandardMaterial
              map={tealTowerTex}
              roughness={0.25}
              metalness={0.5}
            />
          </mesh>
          <mesh position={[0, 1.28, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.24, 0.1, 18]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.35} />
          </mesh>
        </group>

        {/* Trees */}
        <MiniTree position={[0.98, 0.04, 0.15]} />
        <MiniTree position={[0.92, 0.04, -0.98]} />
        <MiniTree position={[-0.12, 0.04, -0.95]} />
      </group>
    </group>
  );
}
