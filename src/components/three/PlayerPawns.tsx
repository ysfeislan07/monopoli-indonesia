import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import type { AnimationSpeed, Player } from '../../types/game';
import { getPawnOffset, getTileTransform } from '../../utils/format';

interface PlayerPawnsProps {
  players: Player[];
  activePlayerId: number;
  activePawnRef: React.MutableRefObject<THREE.Vector3>;
  animationSpeed?: AnimationSpeed;
}

interface SinglePawnProps {
  player: Player;
  isActive: boolean;
  offset: [number, number];
  activePawnRef: React.MutableRefObject<THREE.Vector3>;
  animationSpeed: AnimationSpeed;
}

function SinglePawn({
  player,
  isActive,
  offset,
  activePawnRef,
  animationSpeed,
}: SinglePawnProps) {
  const groupRef = useRef<THREE.Group>(null);
  const currentPosRef = useRef<THREE.Vector3 | null>(null);
  const hopProgressRef = useRef(1);
  const fromPosRef = useRef(new THREE.Vector3());
  const toPosRef = useRef(new THREE.Vector3());
  const lastTileRef = useRef(player.position);

  const tf = getTileTransform(player.position);
  const targetX = tf.x + offset[0];
  const targetZ = tf.z + offset[1];

  if (!currentPosRef.current) {
    currentPosRef.current = new THREE.Vector3(targetX, 0.1, targetZ);
    fromPosRef.current.set(targetX, 0.1, targetZ);
    toPosRef.current.set(targetX, 0.1, targetZ);
  }

  if (lastTileRef.current !== player.position) {
    lastTileRef.current = player.position;
    fromPosRef.current.copy(currentPosRef.current);
    toPosRef.current.set(targetX, 0.1, targetZ);
    hopProgressRef.current = 0;
  } else {
    toPosRef.current.set(targetX, 0.1, targetZ);
  }

  useFrame((_, delta) => {
    if (!groupRef.current || !currentPosRef.current) return;

    if (hopProgressRef.current < 1) {
      hopProgressRef.current = Math.min(
        1,
        hopProgressRef.current + delta * 5.2 * animationSpeed
      );
      const t = hopProgressRef.current;
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      currentPosRef.current.lerpVectors(fromPosRef.current, toPosRef.current, eased);
      // Smooth hop arc
      const arcHeight = Math.sin(t * Math.PI) * 0.55;
      groupRef.current.position.set(
        currentPosRef.current.x,
        0.1 + arcHeight,
        currentPosRef.current.z
      );
    } else {
      currentPosRef.current.lerp(
        toPosRef.current,
        Math.min(1, delta * 10 * animationSpeed)
      );
      groupRef.current.position.set(
        currentPosRef.current.x,
        0.1,
        currentPosRef.current.z
      );
    }

    if (isActive) {
      activePawnRef.current.copy(groupRef.current.position);
    }
  });

  if (player.bankrupt) return null;

  return (
    <group
      ref={groupRef}
      position={[currentPosRef.current.x, 0.1, currentPosRef.current.z]}
    >
      {/* Base disc + polished brass trim collar */}
      <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.18, 0.21, 0.1, 32]} />
        <meshPhysicalMaterial
          color={player.color}
          roughness={0.2}
          metalness={0.28}
          clearcoat={0.55}
          clearcoatRoughness={0.18}
        />
      </mesh>
      <mesh position={[0, 0.015, 0]} castShadow>
        <cylinderGeometry args={[0.195, 0.215, 0.025, 32]} />
        <meshStandardMaterial color="#d4af37" roughness={0.22} metalness={0.82} />
      </mesh>

      {/* Nusantara themed silhouettes */}
      {player.shape === 'monas' && (
        <>
          <mesh position={[0, 0.14, 0]} castShadow>
            <boxGeometry args={[0.24, 0.08, 0.24]} />
            <meshPhysicalMaterial color={player.color} roughness={0.2} metalness={0.28} clearcoat={0.55} clearcoatRoughness={0.18} />
          </mesh>
          <mesh position={[0, 0.37, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <cylinderGeometry args={[0.042, 0.085, 0.38, 4]} />
            <meshPhysicalMaterial color={player.color} roughness={0.2} metalness={0.28} clearcoat={0.55} clearcoatRoughness={0.18} />
          </mesh>
          <mesh position={[0, 0.59, 0]} castShadow>
            <coneGeometry args={[0.045, 0.09, 14]} />
            <meshStandardMaterial
              color="#d4af37"
              emissive="#f59e0b"
              emissiveIntensity={0.4}
              roughness={0.22}
              metalness={0.8}
            />
          </mesh>
        </>
      )}

      {player.shape === 'gunungan' && (
        <>
          <mesh position={[0, 0.22, 0]} castShadow>
            <boxGeometry args={[0.24, 0.22, 0.06]} />
            <meshPhysicalMaterial color={player.color} roughness={0.2} metalness={0.28} clearcoat={0.55} clearcoatRoughness={0.18} />
          </mesh>
          <mesh position={[0, 0.43, 0]} castShadow>
            <coneGeometry args={[0.14, 0.26, 4]} />
            <meshPhysicalMaterial color={player.color} roughness={0.2} metalness={0.28} clearcoat={0.55} clearcoatRoughness={0.18} />
          </mesh>
          <mesh position={[0, 0.58, 0]} castShadow>
            <sphereGeometry args={[0.036, 16, 16]} />
            <meshStandardMaterial color="#d4af37" roughness={0.22} metalness={0.82} />
          </mesh>
        </>
      )}

      {player.shape === 'candi' && (
        <>
          <mesh position={[0, 0.14, 0]} castShadow>
            <boxGeometry args={[0.28, 0.08, 0.28]} />
            <meshPhysicalMaterial color={player.color} roughness={0.22} metalness={0.26} clearcoat={0.5} clearcoatRoughness={0.2} />
          </mesh>
          <mesh position={[0, 0.23, 0]} castShadow>
            <boxGeometry args={[0.21, 0.09, 0.21]} />
            <meshPhysicalMaterial color={player.color} roughness={0.22} metalness={0.26} clearcoat={0.5} clearcoatRoughness={0.2} />
          </mesh>
          <mesh position={[0, 0.32, 0]} castShadow>
            <boxGeometry args={[0.14, 0.09, 0.14]} />
            <meshPhysicalMaterial color={player.color} roughness={0.22} metalness={0.26} clearcoat={0.5} clearcoatRoughness={0.2} />
          </mesh>
          <mesh position={[0, 0.43, 0]} castShadow>
            <coneGeometry args={[0.065, 0.14, 18]} />
            <meshStandardMaterial color="#d4af37" roughness={0.22} metalness={0.78} />
          </mesh>
        </>
      )}

      {player.shape === 'phinisi' && (
        <>
          <mesh position={[0, 0.15, 0]} castShadow>
            <boxGeometry args={[0.13, 0.09, 0.32]} />
            <meshPhysicalMaterial color={player.color} roughness={0.22} metalness={0.26} clearcoat={0.5} clearcoatRoughness={0.2} />
          </mesh>
          <mesh position={[0, 0.34, 0.04]} castShadow>
            <cylinderGeometry args={[0.014, 0.014, 0.32, 10]} />
            <meshStandardMaterial color="#5c3a21" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.34, 0.03]} scale={[0.15, 1, 1]} castShadow>
            <coneGeometry args={[0.14, 0.24, 4]} />
            <meshStandardMaterial color="#fbf7ef" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.48, 0.04]} castShadow>
            <boxGeometry args={[0.02, 0.05, 0.09]} />
            <meshPhysicalMaterial color={player.color} roughness={0.22} clearcoat={0.4} />
          </mesh>
        </>
      )}

      {/* Distinct silhouette per player (legacy fallback) */}
      {player.shape === 'cylinder' && (
        <>
          <mesh position={[0, 0.24, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.15, 0.3, 18]} />
            <meshStandardMaterial color={player.color} roughness={0.2} metalness={0.3} />
          </mesh>
          <mesh position={[0, 0.45, 0]} castShadow>
            <sphereGeometry args={[0.13, 18, 18]} />
            <meshStandardMaterial color={player.color} roughness={0.18} metalness={0.35} />
          </mesh>
        </>
      )}

      {player.shape === 'cone' && (
        <mesh position={[0, 0.32, 0]} castShadow>
          <coneGeometry args={[0.16, 0.46, 6]} />
          <meshStandardMaterial color={player.color} roughness={0.2} metalness={0.3} />
        </mesh>
      )}

      {player.shape === 'octahedron' && (
        <mesh position={[0, 0.34, 0]} castShadow>
          <octahedronGeometry args={[0.18, 0]} />
          <meshStandardMaterial color={player.color} roughness={0.18} metalness={0.4} />
        </mesh>
      )}

      {player.shape === 'torus' && (
        <>
          <mesh position={[0, 0.22, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.12, 0.26, 16]} />
            <meshStandardMaterial color={player.color} roughness={0.2} metalness={0.3} />
          </mesh>
          <mesh position={[0, 0.4, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.12, 0.045, 12, 24]} />
            <meshStandardMaterial color={player.color} roughness={0.18} metalness={0.35} />
          </mesh>
        </>
      )}

      {/* Subtle active ring indicator on board */}
      {isActive && (
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.24, 0.3, 24]} />
          <meshBasicMaterial color="#0f172a" />
        </mesh>
      )}
    </group>
  );
}

export function PlayerPawns({
  players,
  activePlayerId,
  activePawnRef,
  animationSpeed = 1,
}: PlayerPawnsProps) {
  return (
    <group>
      {players.map((player) => {
        const playersOnSameTile = players.filter(
          (p) => !p.bankrupt && p.position === player.position
        );
        const idxOnTile = playersOnSameTile.findIndex((p) => p.id === player.id);
        const offset = getPawnOffset(idxOnTile, playersOnSameTile.length);

        return (
          <SinglePawn
            key={player.id}
            player={player}
            isActive={player.id === activePlayerId}
            offset={offset}
            activePawnRef={activePawnRef}
            animationSpeed={animationSpeed}
          />
        );
      })}
    </group>
  );
}
