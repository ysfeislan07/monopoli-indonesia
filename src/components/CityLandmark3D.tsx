import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import type { TileData } from '../types/game';

interface CityLandmark3DProps {
  tile: TileData;
  isCorner: boolean;
}

function OrbitingPlane() {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime * 0.9;
    ref.current.rotation.y = t;
    ref.current.position.y = 0.28 + Math.sin(t * 2) * 0.025;
  });

  return (
    <group ref={ref} position={[0, 0.28, 0]}>
      <group position={[0.16, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        {/* Fuselage */}
        <mesh castShadow>
          <cylinderGeometry args={[0.022, 0.018, 0.22, 10]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.3} metalness={0.3} />
        </mesh>
        {/* Wings */}
        <mesh position={[0, 0.01, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <boxGeometry args={[0.02, 0.24, 0.06]} />
          <meshStandardMaterial color="#0284c7" roughness={0.35} metalness={0.2} />
        </mesh>
        {/* Tail */}
        <mesh position={[0, -0.09, 0.025]} castShadow>
          <boxGeometry args={[0.015, 0.05, 0.05]} />
          <meshStandardMaterial color="#dc2626" roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
}

function GlowingBeacon({
  position,
  color = '#fbbf24',
  radius = 0.04,
}: {
  position: [number, number, number];
  color?: string;
  radius?: number;
}) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  useFrame((state) => {
    if (!matRef.current) return;
    matRef.current.emissiveIntensity =
      0.85 + Math.sin(state.clock.elapsedTime * 2.4) * 0.35;
  });

  return (
    <mesh position={position} castShadow>
      <sphereGeometry args={[radius, 12, 12]} />
      <meshStandardMaterial
        ref={matRef}
        color={color}
        emissive={color}
        emissiveIntensity={1}
        roughness={0.2}
        metalness={0.5}
      />
    </mesh>
  );
}

function BobbingShip({ variant }: { variant: 'phinisi' | 'cargo' }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.z = Math.sin(state.clock.elapsedTime * 1.6) * 0.05;
  });

  if (variant === 'phinisi') {
    return (
      <group ref={ref}>
        {/* Wooden hull */}
        <mesh position={[0, 0.05, 0]} castShadow>
          <boxGeometry args={[0.34, 0.08, 0.12]} />
          <meshStandardMaterial color="#78350f" roughness={0.7} />
        </mesh>
        {/* Masts */}
        <mesh position={[-0.06, 0.19, 0]} castShadow>
          <cylinderGeometry args={[0.01, 0.012, 0.26, 8]} />
          <meshStandardMaterial color="#92400e" roughness={0.7} />
        </mesh>
        <mesh position={[0.07, 0.16, 0]} castShadow>
          <cylinderGeometry args={[0.009, 0.01, 0.2, 8]} />
          <meshStandardMaterial color="#92400e" roughness={0.7} />
        </mesh>
        {/* White sails */}
        <mesh position={[-0.06, 0.21, 0.01]} castShadow>
          <boxGeometry args={[0.1, 0.16, 0.012]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.85} />
        </mesh>
        <mesh position={[0.07, 0.18, 0.01]} castShadow>
          <boxGeometry args={[0.08, 0.13, 0.012]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.85} />
        </mesh>
      </group>
    );
  }

  return (
    <group ref={ref}>
      {/* Cargo ship hull */}
      <mesh position={[0, 0.05, 0]} castShadow>
        <boxGeometry args={[0.38, 0.08, 0.14]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.3} />
      </mesh>
      {/* Bridge */}
      <mesh position={[-0.12, 0.13, 0]} castShadow>
        <boxGeometry args={[0.08, 0.1, 0.1]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.4} />
      </mesh>
      {/* Containers */}
      <mesh position={[0.02, 0.12, 0]} castShadow>
        <boxGeometry args={[0.11, 0.06, 0.1]} />
        <meshStandardMaterial color="#dc2626" roughness={0.5} />
      </mesh>
      <mesh position={[0.13, 0.12, 0]} castShadow>
        <boxGeometry args={[0.09, 0.06, 0.1]} />
        <meshStandardMaterial color="#0284c7" roughness={0.5} />
      </mesh>
    </group>
  );
}

function LandmarkMesh({ tile }: { tile: TileData }) {
  // Special corners
  if (tile.type === 'start') {
    return (
      <group>
        {/* Mini START arch */}
        <mesh position={[-0.22, 0.15, 0]} castShadow>
          <boxGeometry args={[0.06, 0.3, 0.06]} />
          <meshStandardMaterial color="#dc2626" roughness={0.4} />
        </mesh>
        <mesh position={[0.22, 0.15, 0]} castShadow>
          <boxGeometry args={[0.06, 0.3, 0.06]} />
          <meshStandardMaterial color="#dc2626" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.3, 0]} castShadow>
          <boxGeometry args={[0.52, 0.07, 0.08]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.3} metalness={0.4} />
        </mesh>
      </group>
    );
  }

  if (tile.type === 'jail') {
    return (
      <group>
        {/* 3D iron bars cell */}
        <mesh position={[0, 0.02, 0]} receiveShadow>
          <boxGeometry args={[0.42, 0.04, 0.24]} />
          <meshStandardMaterial color="#475569" roughness={0.7} />
        </mesh>
        {[-0.16, -0.08, 0, 0.08, 0.16].map((x) => (
          <mesh key={x} position={[x, 0.16, 0.08]} castShadow>
            <cylinderGeometry args={[0.012, 0.012, 0.26, 8]} />
            <meshStandardMaterial color="#334155" roughness={0.35} metalness={0.75} />
          </mesh>
        ))}
        <mesh position={[0, 0.29, 0.08]} castShadow>
          <boxGeometry args={[0.4, 0.035, 0.04]} />
          <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
        </mesh>
      </group>
    );
  }

  if (tile.type === 'free_parking') {
    return (
      <group>
        {/* Parking sign post */}
        <mesh position={[0, 0.14, 0]} castShadow>
          <cylinderGeometry args={[0.018, 0.02, 0.28, 10]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.3} metalness={0.7} />
        </mesh>
        <mesh position={[0, 0.28, 0]} castShadow>
          <boxGeometry args={[0.2, 0.2, 0.03]} />
          <meshStandardMaterial color="#16a34a" roughness={0.4} />
        </mesh>
      </group>
    );
  }

  if (tile.type === 'go_to_jail') {
    return (
      <group>
        {/* Red stop octagonal sign */}
        <mesh position={[0, 0.14, 0]} castShadow>
          <cylinderGeometry args={[0.018, 0.02, 0.28, 10]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.3} metalness={0.7} />
        </mesh>
        <mesh position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.11, 0.11, 0.03, 8]} />
          <meshStandardMaterial color="#b91c1c" roughness={0.4} />
        </mesh>
      </group>
    );
  }

  // Transportation tiles
  if (tile.type === 'station') {
    if (tile.name.includes('Bandara')) {
      return (
        <group>
          {/* Control tower + orbiting mini plane */}
          <mesh position={[-0.14, 0.11, 0]} castShadow>
            <cylinderGeometry args={[0.035, 0.045, 0.22, 10]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
          </mesh>
          <mesh position={[-0.14, 0.23, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.045, 0.05, 10]} />
            <meshStandardMaterial color="#0284c7" roughness={0.2} metalness={0.5} />
          </mesh>
          <OrbitingPlane />
        </group>
      );
    }
    if (tile.name.includes('Pelabuhan')) {
      return <BobbingShip variant="cargo" />;
    }
    // Stasiun Gambir: mini locomotive
    return (
      <group>
        <mesh position={[0, 0.07, 0]} castShadow>
          <boxGeometry args={[0.36, 0.1, 0.13]} />
          <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.3} />
        </mesh>
        <mesh position={[-0.1, 0.15, 0]} castShadow>
          <boxGeometry args={[0.12, 0.09, 0.12]} />
          <meshStandardMaterial color="#dc2626" roughness={0.4} />
        </mesh>
        <mesh position={[0.1, 0.15, 0]} castShadow>
          <cylinderGeometry args={[0.025, 0.03, 0.08, 10]} />
          <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.5} />
        </mesh>
      </group>
    );
  }

  // Utilities
  if (tile.type === 'utility') {
    if (tile.shortName === 'PLN') {
      return (
        <group>
          {/* Transmission tower + glowing amber bulb */}
          <mesh position={[0, 0.14, 0]} castShadow>
            <coneGeometry args={[0.1, 0.28, 4]} />
            <meshStandardMaterial
              color="#475569"
              roughness={0.4}
              metalness={0.65}
              wireframe
            />
          </mesh>
          <GlowingBeacon position={[0, 0.31, 0]} color="#facc15" radius={0.048} />
        </group>
      );
    }
    // PDAM: blue water tower
    return (
      <group>
        <mesh position={[0, 0.1, 0]} castShadow>
          <cylinderGeometry args={[0.035, 0.06, 0.2, 8]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.4} metalness={0.5} />
        </mesh>
        <mesh position={[0, 0.24, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.1, 0.12, 14]} />
          <meshStandardMaterial color="#0284c7" roughness={0.3} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0.33, 0]} castShadow>
          <coneGeometry args={[0.11, 0.06, 14]} />
          <meshStandardMaterial color="#0369a1" roughness={0.4} />
        </mesh>
      </group>
    );
  }

  // City Landmarks by tile ID
  switch (tile.id) {
    case 1: // Sabang: Tugu Kilometer Nol
      return (
        <group>
          <mesh position={[0, 0.04, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.14, 0.08, 12]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.18, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.06, 0.22, 12]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.31, 0]} castShadow>
            <torusGeometry args={[0.055, 0.018, 8, 16]} />
            <meshStandardMaterial color="#eab308" roughness={0.3} metalness={0.6} />
          </mesh>
        </group>
      );

    case 3: // Banda Aceh: Masjid Raya Baiturrahman (dark dome + white minaret)
      return (
        <group>
          <mesh position={[-0.04, 0.07, 0]} castShadow>
            <boxGeometry args={[0.24, 0.14, 0.18]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.5} />
          </mesh>
          <mesh position={[-0.04, 0.15, 0]} castShadow>
            <sphereGeometry args={[0.095, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.2} />
          </mesh>
          <mesh position={[0.14, 0.15, 0]} castShadow>
            <cylinderGeometry args={[0.025, 0.032, 0.3, 10]} />
            <meshStandardMaterial color="#ffffff" roughness={0.45} />
          </mesh>
          <mesh position={[0.14, 0.31, 0]} castShadow>
            <coneGeometry args={[0.032, 0.05, 10]} />
            <meshStandardMaterial color="#1e293b" roughness={0.4} />
          </mesh>
        </group>
      );

    case 6: // Medan: Istana Maimun (golden-yellow palace)
      return (
        <group>
          <mesh position={[0, 0.08, 0]} castShadow>
            <boxGeometry args={[0.34, 0.14, 0.16]} />
            <meshStandardMaterial color="#eab308" roughness={0.4} metalness={0.25} />
          </mesh>
          <mesh position={[0, 0.18, 0]} castShadow>
            <sphereGeometry args={[0.075, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#a16207" roughness={0.35} metalness={0.35} />
          </mesh>
          <mesh position={[-0.12, 0.17, 0]} castShadow>
            <coneGeometry args={[0.045, 0.06, 6]} />
            <meshStandardMaterial color="#ca8a04" roughness={0.4} />
          </mesh>
          <mesh position={[0.12, 0.17, 0]} castShadow>
            <coneGeometry args={[0.045, 0.06, 6]} />
            <meshStandardMaterial color="#ca8a04" roughness={0.4} />
          </mesh>
        </group>
      );

    case 8: // Padang: Rumah Gadang (pointed gonjong roofs)
      return (
        <group>
          <mesh position={[0, 0.07, 0]} castShadow>
            <boxGeometry args={[0.28, 0.12, 0.14]} />
            <meshStandardMaterial color="#78350f" roughness={0.7} />
          </mesh>
          <mesh position={[-0.11, 0.19, 0]} rotation={[0, 0, 0.35]} castShadow>
            <coneGeometry args={[0.055, 0.16, 4]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} />
          </mesh>
          <mesh position={[0.11, 0.19, 0]} rotation={[0, 0, -0.35]} castShadow>
            <coneGeometry args={[0.055, 0.16, 4]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.17, 0]} castShadow>
            <coneGeometry args={[0.05, 0.12, 4]} />
            <meshStandardMaterial color="#334155" roughness={0.5} />
          </mesh>
        </group>
      );

    case 9: // Palembang: Jembatan Ampera (red bridge)
      return (
        <group>
          <mesh position={[0, 0.08, 0]} castShadow>
            <boxGeometry args={[0.42, 0.035, 0.1]} />
            <meshStandardMaterial color="#dc2626" roughness={0.45} />
          </mesh>
          <mesh position={[-0.12, 0.17, 0]} castShadow>
            <boxGeometry args={[0.05, 0.24, 0.11]} />
            <meshStandardMaterial color="#b91c1c" roughness={0.4} />
          </mesh>
          <mesh position={[0.12, 0.17, 0]} castShadow>
            <boxGeometry args={[0.05, 0.24, 0.11]} />
            <meshStandardMaterial color="#b91c1c" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.26, 0]} castShadow>
            <boxGeometry args={[0.28, 0.025, 0.04]} />
            <meshStandardMaterial color="#ef4444" roughness={0.4} />
          </mesh>
        </group>
      );

    case 11: // Bandung: Gedung Sate
      return (
        <group>
          <mesh position={[0, 0.08, 0]} castShadow>
            <boxGeometry args={[0.34, 0.14, 0.16]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.19, 0]} castShadow>
            <boxGeometry args={[0.12, 0.09, 0.12]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.45} />
          </mesh>
          {/* Iconic tusuk sate spire */}
          <mesh position={[0, 0.29, 0]} castShadow>
            <cylinderGeometry args={[0.01, 0.015, 0.14, 8]} />
            <meshStandardMaterial color="#334155" roughness={0.3} metalness={0.6} />
          </mesh>
        </group>
      );

    case 13: // Semarang: Lawang Sewu (colonial red roof)
      return (
        <group>
          <mesh position={[0, 0.08, 0]} castShadow>
            <boxGeometry args={[0.34, 0.14, 0.16]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.18, 0]} castShadow>
            <boxGeometry args={[0.36, 0.06, 0.18]} />
            <meshStandardMaterial color="#b91c1c" roughness={0.55} />
          </mesh>
          <mesh position={[-0.12, 0.24, 0]} castShadow>
            <coneGeometry args={[0.045, 0.09, 8]} />
            <meshStandardMaterial color="#991b1b" roughness={0.5} />
          </mesh>
          <mesh position={[0.12, 0.24, 0]} castShadow>
            <coneGeometry args={[0.045, 0.09, 8]} />
            <meshStandardMaterial color="#991b1b" roughness={0.5} />
          </mesh>
        </group>
      );

    case 14: // Yogyakarta: Tugu Pal Putih
      return (
        <group>
          <mesh position={[0, 0.05, 0]} castShadow>
            <boxGeometry args={[0.18, 0.1, 0.18]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.18, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.055, 0.2, 12]} />
            <meshStandardMaterial color="#ffffff" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.31, 0]} castShadow>
            <coneGeometry args={[0.045, 0.08, 12]} />
            <meshStandardMaterial color="#eab308" roughness={0.25} metalness={0.7} />
          </mesh>
        </group>
      );

    case 16: // Surabaya: Tugu Pahlawan
      return (
        <group>
          <mesh position={[0, 0.03, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.15, 0.06, 12]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.23, 0]} castShadow>
            <coneGeometry args={[0.048, 0.36, 10]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.35} metalness={0.15} />
          </mesh>
        </group>
      );

    case 18: // Malang: Tugu Malang + apple tree
      return (
        <group>
          <mesh position={[-0.07, 0.13, 0]} castShadow>
            <cylinderGeometry args={[0.035, 0.05, 0.24, 10]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.5} />
          </mesh>
          <mesh position={[0.11, 0.07, 0]} castShadow>
            <cylinderGeometry args={[0.02, 0.025, 0.12, 8]} />
            <meshStandardMaterial color="#78350f" roughness={0.7} />
          </mesh>
          <mesh position={[0.11, 0.17, 0]} castShadow>
            <sphereGeometry args={[0.08, 12, 12]} />
            <meshStandardMaterial color="#16a34a" roughness={0.7} />
          </mesh>
        </group>
      );

    case 19: // Solo: Gapura Keraton Jawa
      return (
        <group>
          <mesh position={[-0.12, 0.12, 0]} castShadow>
            <boxGeometry args={[0.08, 0.22, 0.1]} />
            <meshStandardMaterial color="#0284c7" roughness={0.5} />
          </mesh>
          <mesh position={[0.12, 0.12, 0]} castShadow>
            <boxGeometry args={[0.08, 0.22, 0.1]} />
            <meshStandardMaterial color="#0284c7" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.24, 0]} castShadow>
            <boxGeometry args={[0.34, 0.06, 0.12]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.45} />
          </mesh>
        </group>
      );

    case 21: // Denpasar: Gapura Candi Bentar
    case 23: // Ubud: Gapura Candi Bentar
      return (
        <group>
          <mesh position={[-0.1, 0.13, 0]} castShadow>
            <boxGeometry args={[0.09, 0.24, 0.1]} />
            <meshStandardMaterial color="#b45309" roughness={0.75} />
          </mesh>
          <mesh position={[0.1, 0.13, 0]} castShadow>
            <boxGeometry args={[0.09, 0.24, 0.1]} />
            <meshStandardMaterial color="#b45309" roughness={0.75} />
          </mesh>
          <mesh position={[-0.1, 0.28, 0]} castShadow>
            <coneGeometry args={[0.055, 0.08, 4]} />
            <meshStandardMaterial color="#92400e" roughness={0.75} />
          </mesh>
          <mesh position={[0.1, 0.28, 0]} castShadow>
            <coneGeometry args={[0.055, 0.08, 4]} />
            <meshStandardMaterial color="#92400e" roughness={0.75} />
          </mesh>
        </group>
      );

    case 24: // Labuan Bajo: Padar Island hills
    case 32: // Raja Ampat: Karst islands
      return (
        <group>
          <mesh position={[-0.1, 0.09, 0]} castShadow>
            <coneGeometry args={[0.1, 0.18, 7]} />
            <meshStandardMaterial color="#15803d" roughness={0.8} />
          </mesh>
          <mesh position={[0.09, 0.12, 0]} castShadow>
            <coneGeometry args={[0.11, 0.24, 7]} />
            <meshStandardMaterial color="#166534" roughness={0.8} />
          </mesh>
        </group>
      );

    case 26: // Makassar: Phinisi boat
      return <BobbingShip variant="phinisi" />;

    case 27: // Manado: Jembatan Soekarno + green hill
      return (
        <group>
          <mesh position={[0, 0.08, 0]} castShadow>
            <boxGeometry args={[0.4, 0.03, 0.09]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.17, 0]} castShadow>
            <coneGeometry args={[0.08, 0.22, 4]} />
            <meshStandardMaterial color="#dc2626" roughness={0.4} />
          </mesh>
        </group>
      );

    case 29: // Balikpapan: Modern oil refinery tower
      return (
        <group>
          <mesh position={[-0.08, 0.14, 0]} castShadow>
            <cylinderGeometry args={[0.04, 0.05, 0.28, 12]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.3} metalness={0.65} />
          </mesh>
          <mesh position={[0.09, 0.09, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.075, 0.14, 14]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.35} metalness={0.5} />
          </mesh>
        </group>
      );

    case 31: // Jayapura: Jembatan Youtefa arch
    case 34: // Ambon: Jembatan Merah Putih
      return (
        <group>
          <mesh position={[0, 0.07, 0]} castShadow>
            <boxGeometry args={[0.4, 0.03, 0.09]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.12, 0]} rotation={[0, 0, 0]} castShadow>
            <torusGeometry args={[0.14, 0.022, 8, 18, Math.PI]} />
            <meshStandardMaterial color="#dc2626" roughness={0.4} />
          </mesh>
        </group>
      );

    case 37: // Jakarta Selatan: SCBD Skyscraper + Monas with golden flame
      return (
        <group>
          {/* SCBD glass tower */}
          <mesh position={[-0.12, 0.15, 0]} castShadow>
            <boxGeometry args={[0.11, 0.3, 0.11]} />
            <meshStandardMaterial color="#38bdf8" roughness={0.15} metalness={0.7} />
          </mesh>
          {/* Monas */}
          <mesh position={[0.1, 0.04, 0]} castShadow>
            <boxGeometry args={[0.14, 0.06, 0.14]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.4} />
          </mesh>
          <mesh position={[0.1, 0.2, 0]} castShadow>
            <cylinderGeometry args={[0.025, 0.035, 0.28, 8]} />
            <meshStandardMaterial color="#ffffff" roughness={0.35} />
          </mesh>
          <GlowingBeacon position={[0.1, 0.36, 0]} color="#fbbf24" radius={0.038} />
        </group>
      );

    case 39: // IKN Nusantara: Istana Garuda (iconic golden-dark bird wings)
      return (
        <group>
          {/* Base pedestal */}
          <mesh position={[0, 0.05, 0]} castShadow>
            <boxGeometry args={[0.3, 0.09, 0.16]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
          </mesh>
          {/* Left wing */}
          <mesh position={[-0.13, 0.18, 0]} rotation={[0, 0, 0.42]} castShadow>
            <boxGeometry args={[0.2, 0.12, 0.04]} />
            <meshStandardMaterial color="#1e293b" roughness={0.3} metalness={0.75} />
          </mesh>
          {/* Right wing */}
          <mesh position={[0.13, 0.18, 0]} rotation={[0, 0, -0.42]} castShadow>
            <boxGeometry args={[0.2, 0.12, 0.04]} />
            <meshStandardMaterial color="#1e293b" roughness={0.3} metalness={0.75} />
          </mesh>
          {/* Golden Garuda crest */}
          <mesh position={[0, 0.21, 0.02]} castShadow>
            <coneGeometry args={[0.055, 0.14, 6]} />
            <meshStandardMaterial color="#eab308" roughness={0.25} metalness={0.8} />
          </mesh>
        </group>
      );

    default:
      return null;
  }
}

const COASTAL_TILE_IDS = new Set([1, 3, 21, 24, 25, 26, 32, 34]);
const GREEN_TILE_IDS = new Set([8, 11, 14, 18, 19, 23, 27, 31]);

function MicroDioramaBase({ tile }: { tile: TileData }) {
  if (COASTAL_TILE_IDS.has(tile.id)) {
    // Coastal turquoise water + warm sand shore strip
    return (
      <group>
        <mesh position={[0, 0.008, 0]} receiveShadow>
          <boxGeometry args={[0.58, 0.016, 0.34]} />
          <meshStandardMaterial color="#e8d5a8" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.017, 0.05]} receiveShadow>
          <boxGeometry args={[0.54, 0.008, 0.2]} />
          <meshStandardMaterial
            color="#2aa198"
            roughness={0.22}
            metalness={0.18}
          />
        </mesh>
      </group>
    );
  }

  if (GREEN_TILE_IDS.has(tile.id)) {
    // Mountain / Highland green turf + 2 mini pine trees
    return (
      <group>
        <mesh position={[0, 0.009, 0]} receiveShadow>
          <boxGeometry args={[0.58, 0.018, 0.34]} />
          <meshStandardMaterial color="#3b7a47" roughness={0.88} />
        </mesh>
        {/* Left mini pine tree */}
        <group position={[-0.22, 0.018, 0.08]}>
          <mesh position={[0, 0.025, 0]} castShadow>
            <cylinderGeometry args={[0.012, 0.015, 0.05, 6]} />
            <meshStandardMaterial color="#6b4226" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.075, 0]} castShadow>
            <coneGeometry args={[0.045, 0.09, 6]} />
            <meshStandardMaterial color="#1f5c32" roughness={0.8} />
          </mesh>
        </group>
        {/* Right mini bush */}
        <mesh position={[0.22, 0.042, 0.09]} castShadow>
          <sphereGeometry args={[0.036, 8, 8]} />
          <meshStandardMaterial color="#2d6a3e" roughness={0.82} />
        </mesh>
      </group>
    );
  }

  // Metropolitan / Transport / Utility stone plaza + micro brass streetlamp
  return (
    <group>
      <mesh position={[0, 0.009, 0]} receiveShadow>
        <boxGeometry args={[0.58, 0.018, 0.34]} />
        <meshStandardMaterial color="#59534c" roughness={0.82} />
      </mesh>
      {/* Micro classic streetlamp */}
      <group position={[0.23, 0.018, 0.09]}>
        <mesh position={[0, 0.06, 0]} castShadow>
          <cylinderGeometry args={[0.007, 0.009, 0.12, 6]} />
          <meshStandardMaterial color="#2c2219" roughness={0.4} metalness={0.65} />
        </mesh>
        <mesh position={[0, 0.125, 0]}>
          <sphereGeometry args={[0.016, 8, 8]} />
          <meshStandardMaterial
            color="#fde68a"
            emissive="#f59e0b"
            emissiveIntensity={0.85}
          />
        </mesh>
      </group>
    </group>
  );
}

export function CityLandmark3D({ tile, isCorner }: CityLandmark3DProps) {
  // Don't render landmarks on chance/community/tax tiles so they stay clean
  if (tile.type === 'chance' || tile.type === 'community' || tile.type === 'tax') {
    return null;
  }

  // Position at the back/outer area of the tile so pawns & city text remain unobstructed,
  // and houses/hotels (at z = -0.56 on the color strip) never collide with it.
  const zPos = isCorner ? 0.42 : 0.43;

  return (
    <group position={[0, 0.045, zPos]}>
      {!isCorner && <MicroDioramaBase tile={tile} />}
      <group position={[0, isCorner ? 0 : 0.018, 0]}>
        <LandmarkMesh tile={tile} />
      </group>
    </group>
  );
}
