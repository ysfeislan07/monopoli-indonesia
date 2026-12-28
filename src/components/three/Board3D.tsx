import { Html } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { BOARD_TILES } from '../../data/boardData';
import type {
  BoardSpecialEffect,
  Player,
  PropertyState,
  TileData,
} from '../../types/game';
import { BOARD_SIZE, getTileTransform } from '../../utils/format';
import {
  getCenterBoardTexture,
  getPaperBumpTexture,
  getTileTexture,
  getWoodBumpTexture,
  getWoodTableTexture,
} from './tileTexture';

interface Board3DProps {
  properties: Record<number, PropertyState>;
  players: Player[];
  selectedTileId: number | null;
  hoveredTileId: number | null;
  activeTilePosition: number | null;
  specialEffect: BoardSpecialEffect | null;
  showCityLabels: boolean;
  isNightMode: boolean;
  onSelectTile: (tile: TileData) => void;
  onHoverTile: (tile: TileData | null) => void;
}

function ActiveTileHighlight({ tileId }: { tileId: number }) {
  const ringRef = useRef<THREE.Group>(null);
  const tf = useMemo(() => getTileTransform(tileId), [tileId]);
  const w = tf.width - 0.04;
  const d = tf.depth - 0.04;
  const t = 0.045;

  useFrame(({ clock }) => {
    if (!ringRef.current) return;
    const pulse = 0.65 + Math.sin(clock.getElapsedTime() * 4.5) * 0.35;
    ringRef.current.children.forEach((child) => {
      const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (mat) mat.emissiveIntensity = 0.7 + pulse * 0.9;
    });
  });

  return (
    <group
      ref={ringRef}
      position={[tf.x, 0.056, tf.z]}
      rotation={[0, tf.rotationY, 0]}
    >
      <mesh position={[0, 0, -d / 2 + t / 2]}>
        <boxGeometry args={[w, 0.014, t]} />
        <meshStandardMaterial color="#d4af37" emissive="#f59e0b" emissiveIntensity={1.1} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0, d / 2 - t / 2]}>
        <boxGeometry args={[w, 0.014, t]} />
        <meshStandardMaterial color="#d4af37" emissive="#f59e0b" emissiveIntensity={1.1} roughness={0.25} />
      </mesh>
      <mesh position={[-w / 2 + t / 2, 0, 0]}>
        <boxGeometry args={[t, 0.014, d]} />
        <meshStandardMaterial color="#d4af37" emissive="#f59e0b" emissiveIntensity={1.1} roughness={0.25} />
      </mesh>
      <mesh position={[w / 2 - t / 2, 0, 0]}>
        <boxGeometry args={[t, 0.014, d]} />
        <meshStandardMaterial color="#d4af37" emissive="#f59e0b" emissiveIntensity={1.1} roughness={0.25} />
      </mesh>
    </group>
  );
}

function BoardSpecialEffect3D({ effect }: { effect: BoardSpecialEffect }) {
  const groupRef = useRef<THREE.Group>(null);
  const progressRef = useRef(0);
  const tf = useMemo(() => getTileTransform(effect.tileId), [effect.tileId]);

  useFrame((_, delta) => {
    progressRef.current = Math.min(1, progressRef.current + delta / 2.2);
    if (!groupRef.current) return;
    const p = progressRef.current;

    if (effect.type === 'jail') {
      const barsUp = Math.sin(Math.min(1, p * 2.2) * (Math.PI / 2));
      const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
      groupRef.current.children.forEach((child, idx) => {
        if (idx === 0) {
          const s = 0.85 + Math.sin(p * Math.PI * 4) * 0.08;
          child.scale.set(s, s, 1);
          const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (mat) mat.opacity = 0.75 * fade;
        } else {
          child.position.y = 0.35 * barsUp;
          child.scale.y = Math.max(0.05, barsUp);
          const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (mat) mat.opacity = 0.9 * fade;
        }
      });
    } else {
      const haloScale = 0.7 + p * 0.85;
      const fade = p > 0.65 ? Math.max(0, 1 - (p - 0.65) / 0.35) : 1;
      groupRef.current.children.forEach((child, idx) => {
        if (idx === 0) {
          child.scale.set(haloScale, haloScale, 1);
          const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (mat) mat.opacity = 0.8 * fade;
        } else {
          child.position.y = 0.15 + p * 0.85;
          child.rotation.y += delta * 2.5;
          const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (mat) mat.opacity = 0.85 * fade;
        }
      });
    }
  });

  if (effect.type === 'jail') {
    const barOffsets = [-0.28, -0.1, 0.1, 0.28];
    return (
      <group
        key={effect.id}
        ref={groupRef}
        position={[tf.x, 0.08, tf.z]}
        rotation={[0, tf.rotationY, 0]}
      >
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[0.42, 0.56, 28]} />
          <meshStandardMaterial
            color="#dc2626"
            emissive="#ef4444"
            emissiveIntensity={1.4}
            transparent
            opacity={0.8}
            side={THREE.DoubleSide}
          />
        </mesh>
        {barOffsets.map((bx, i) => (
          <mesh key={i} position={[bx, 0.05, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.72, 10]} />
            <meshStandardMaterial
              color="#94a3b8"
              emissive="#475569"
              emissiveIntensity={0.4}
              metalness={0.85}
              roughness={0.25}
              transparent
              opacity={0.9}
            />
          </mesh>
        ))}
      </group>
    );
  }

  const pillarOffsets: [number, number][] = [
    [-0.32, -0.32],
    [0.32, -0.32],
    [-0.32, 0.32],
    [0.32, 0.32],
  ];
  return (
    <group
      key={effect.id}
      ref={groupRef}
      position={[tf.x, 0.08, tf.z]}
      rotation={[0, tf.rotationY, 0]}
    >
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[0.44, 0.62, 32]} />
        <meshStandardMaterial
          color="#fbbf24"
          emissive="#f59e0b"
          emissiveIntensity={1.6}
          transparent
          opacity={0.85}
          side={THREE.DoubleSide}
        />
      </mesh>
      {pillarOffsets.map(([px, pz], i) => (
        <mesh key={i} position={[px, 0.25, pz]}>
          <octahedronGeometry args={[0.075, 0]} />
          <meshStandardMaterial
            color="#fde68a"
            emissive="#f59e0b"
            emissiveIntensity={1.8}
            transparent
            opacity={0.9}
          />
        </mesh>
      ))}
    </group>
  );
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function PopInGroup({
  position,
  children,
}: {
  position: [number, number, number];
  children: React.ReactNode;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const progressRef = useRef(0);

  useFrame((_, delta) => {
    if (!groupRef.current || progressRef.current >= 1) return;
    progressRef.current = Math.min(1, progressRef.current + delta / 0.35);
    const s = Math.max(0.01, easeOutBack(progressRef.current));
    groupRef.current.scale.set(s, s, s);
  });

  return (
    <group ref={groupRef} position={position} scale={[0.01, 0.01, 0.01]}>
      {children}
    </group>
  );
}

function HouseModel({
  position,
  isNightMode,
}: {
  position: [number, number, number];
  isNightMode: boolean;
}) {
  const windowGlow = isNightMode ? 1.65 : 0.35;
  return (
    <PopInGroup position={position}>
      {/* Warm cream/ivory cottage body */}
      <mesh position={[0, 0.065, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.16, 0.13, 0.16]} />
        <meshStandardMaterial color="#f6efe2" roughness={0.62} metalness={0.04} />
      </mesh>

      {/* Classic emerald green pitched gable roof (2 sloped panels + ridge) */}
      <mesh
        position={[0, 0.155, 0.044]}
        rotation={[0.62, 0, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[0.19, 0.022, 0.125]} />
        <meshStandardMaterial color="#1b5e3f" roughness={0.32} metalness={0.08} />
      </mesh>
      <mesh
        position={[0, 0.155, -0.044]}
        rotation={[-0.62, 0, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[0.19, 0.022, 0.125]} />
        <meshStandardMaterial color="#13462e" roughness={0.32} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.192, 0]} castShadow>
        <boxGeometry args={[0.192, 0.018, 0.024]} />
        <meshStandardMaterial color="#12422b" roughness={0.35} />
      </mesh>

      {/* Wooden front door & warm-lit micro windows */}
      <mesh position={[0, 0.042, 0.082]}>
        <boxGeometry args={[0.04, 0.075, 0.006]} />
        <meshStandardMaterial color="#6b3f23" roughness={0.7} />
      </mesh>
      <mesh position={[-0.048, 0.078, 0.082]}>
        <boxGeometry args={[0.03, 0.032, 0.006]} />
        <meshStandardMaterial
          color="#fde68a"
          emissive="#f59e0b"
          emissiveIntensity={windowGlow}
        />
      </mesh>
      <mesh position={[0.048, 0.078, 0.082]}>
        <boxGeometry args={[0.03, 0.032, 0.006]} />
        <meshStandardMaterial
          color="#fde68a"
          emissive="#f59e0b"
          emissiveIntensity={windowGlow}
        />
      </mesh>
      {/* Back micro windows */}
      <mesh position={[-0.04, 0.078, -0.082]}>
        <boxGeometry args={[0.03, 0.032, 0.006]} />
        <meshStandardMaterial
          color="#fde68a"
          emissive="#f59e0b"
          emissiveIntensity={windowGlow}
        />
      </mesh>
      <mesh position={[0.04, 0.078, -0.082]}>
        <boxGeometry args={[0.03, 0.032, 0.006]} />
        <meshStandardMaterial
          color="#fde68a"
          emissive="#f59e0b"
          emissiveIntensity={windowGlow}
        />
      </mesh>
    </PopInGroup>
  );
}

function HotelModel({
  position,
  isNightMode,
}: {
  position: [number, number, number];
  isNightMode: boolean;
}) {
  const windowGlow = isNightMode ? 1.75 : 0.4;
  return (
    <PopInGroup position={position}>
      {/* Tall classic crimson/maroon hotel tower */}
      <mesh position={[0, 0.15, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.42, 0.3, 0.24]} />
        <meshStandardMaterial color="#9e1b22" roughness={0.38} metalness={0.1} />
      </mesh>

      {/* Cream cornice trim */}
      <mesh position={[0, 0.305, 0]} castShadow>
        <boxGeometry args={[0.44, 0.024, 0.26]} />
        <meshStandardMaterial color="#f6efe2" roughness={0.55} />
      </mesh>

      {/* Dark maroon sloped roof + small golden cupola */}
      <mesh position={[0, 0.345, 0]} castShadow>
        <boxGeometry args={[0.38, 0.06, 0.2]} />
        <meshStandardMaterial color="#6e1116" roughness={0.4} metalness={0.15} />
      </mesh>
      <mesh position={[0, 0.4, 0]} castShadow>
        <sphereGeometry args={[0.045, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#d4af37" roughness={0.25} metalness={0.75} />
      </mesh>

      {/* Entrance canopy & brass hotel nameplate */}
      <mesh position={[0, 0.055, 0.138]} castShadow>
        <boxGeometry args={[0.13, 0.02, 0.045]} />
        <meshStandardMaterial color="#b89146" roughness={0.3} metalness={0.7} />
      </mesh>
      <mesh position={[0, 0.265, 0.123]}>
        <boxGeometry args={[0.16, 0.028, 0.006]} />
        <meshStandardMaterial color="#d4af37" roughness={0.28} metalness={0.75} />
      </mesh>

      {/* 2 rows x 3 warm-lit windows on front and back */}
      {[-0.12, 0, 0.12].map((wx, cIdx) =>
        [0.12, 0.2].map((wy, rIdx) => (
          <group key={`${cIdx}-${rIdx}`}>
            <mesh position={[wx, wy, 0.122]}>
              <boxGeometry args={[0.05, 0.042, 0.006]} />
              <meshStandardMaterial
                color="#fde68a"
                emissive="#f59e0b"
                emissiveIntensity={windowGlow}
              />
            </mesh>
            <mesh position={[wx, wy, -0.122]}>
              <boxGeometry args={[0.05, 0.042, 0.006]} />
              <meshStandardMaterial
                color="#fde68a"
                emissive="#f59e0b"
                emissiveIntensity={windowGlow}
              />
            </mesh>
          </group>
        ))
      )}
    </PopInGroup>
  );
}

export function Board3D({
  properties,
  players,
  selectedTileId,
  hoveredTileId,
  activeTilePosition,
  specialEffect,
  showCityLabels,
  isNightMode,
  onSelectTile,
  onHoverTile,
}: Board3DProps) {
  const { gl } = useThree();
  const maxAniso = gl.capabilities.getMaxAnisotropy();
  const maxTexSize = gl.capabilities.maxTextureSize;

  const centerTexture = useMemo(
    () => getCenterBoardTexture(maxAniso, maxTexSize),
    [maxAniso, maxTexSize]
  );
  const woodTableTexture = useMemo(
    () => getWoodTableTexture(maxAniso),
    [maxAniso]
  );
  const woodBumpTexture = useMemo(
    () => getWoodBumpTexture(maxAniso),
    [maxAniso]
  );
  const paperBumpTexture = useMemo(
    () => getPaperBumpTexture(maxAniso),
    [maxAniso]
  );
  const tileTextures = useMemo(
    () =>
      BOARD_TILES.map((tile) => {
        const tf = getTileTransform(tile.id);
        return getTileTexture(tile, tf.isCorner, maxAniso);
      }),
    [maxAniso]
  );

  const playerColorById = useMemo(() => {
    const map = new Map<number, string>();
    players.forEach((p) => map.set(p.id, p.color));
    return map;
  }, [players]);

  return (
    <group>
      {/* Warm walnut wooden tabletop */}
      <mesh position={[0, -0.46, 0]} receiveShadow>
        <boxGeometry args={[32, 0.5, 32]} />
        <meshStandardMaterial
          map={woodTableTexture}
          bumpMap={woodBumpTexture}
          bumpScale={0.018}
          roughness={0.58}
          metalness={0.06}
          envMapIntensity={0.45}
        />
      </mesh>

      {/* Raised dark walnut wood board frame */}
      <mesh position={[0, -0.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[BOARD_SIZE + 0.72, 0.28, BOARD_SIZE + 0.72]} />
        <meshStandardMaterial
          map={woodTableTexture}
          bumpMap={woodBumpTexture}
          bumpScale={0.012}
          color="#7d5f49"
          roughness={0.42}
          metalness={0.1}
        />
      </mesh>

      {/* 4 Polished brass corner-guard caps */}
      {[
        [BOARD_SIZE / 2 + 0.28, BOARD_SIZE / 2 + 0.28],
        [-(BOARD_SIZE / 2 + 0.28), BOARD_SIZE / 2 + 0.28],
        [BOARD_SIZE / 2 + 0.28, -(BOARD_SIZE / 2 + 0.28)],
        [-(BOARD_SIZE / 2 + 0.28), -(BOARD_SIZE / 2 + 0.28)],
      ].map(([cx, cz], idx) => (
        <mesh key={idx} position={[cx, 0.048, cz]} castShadow receiveShadow>
          <boxGeometry args={[0.24, 0.032, 0.24]} />
          <meshStandardMaterial color="#d4af37" roughness={0.22} metalness={0.85} />
        </mesh>
      ))}

      {/* Subtle brushed-gold inlay bezel around the board */}
      <mesh position={[0, 0.045, 0]} receiveShadow>
        <boxGeometry args={[BOARD_SIZE + 0.24, 0.02, BOARD_SIZE + 0.24]} />
        <meshStandardMaterial color="#c9a24b" roughness={0.26} metalness={0.8} />
      </mesh>

      {/* Center board area (HD Collector's Edition texture) */}
      <mesh position={[0, 0.056, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[9.0, 9.0]} />
        <meshStandardMaterial
          map={centerTexture}
          bumpMap={paperBumpTexture}
          bumpScale={0.004}
          roughness={0.92}
          metalness={0}
          envMapIntensity={0.1}
        />
      </mesh>

      {/* Raised physical 3D inner brass/wood bezel separating center board from tiles */}
      <group position={[0, 0.072, 0]}>
        <mesh position={[0, 0, 4.5]} receiveShadow castShadow>
          <boxGeometry args={[9.06, 0.032, 0.055]} />
          <meshStandardMaterial color="#b89146" roughness={0.32} metalness={0.72} />
        </mesh>
        <mesh position={[0, 0, -4.5]} receiveShadow castShadow>
          <boxGeometry args={[9.06, 0.032, 0.055]} />
          <meshStandardMaterial color="#b89146" roughness={0.32} metalness={0.72} />
        </mesh>
        <mesh position={[4.5, 0, 0]} receiveShadow castShadow>
          <boxGeometry args={[0.055, 0.032, 9.06]} />
          <meshStandardMaterial color="#b89146" roughness={0.32} metalness={0.72} />
        </mesh>
        <mesh position={[-4.5, 0, 0]} receiveShadow castShadow>
          <boxGeometry args={[0.055, 0.032, 9.06]} />
          <meshStandardMaterial color="#b89146" roughness={0.32} metalness={0.72} />
        </mesh>
      </group>

      {/* 40 procedural tiles */}
      {BOARD_TILES.map((tile, idx) => {
        const tf = getTileTransform(tile.id);
        const propState = properties[tile.id];
        const ownerColor =
          propState?.ownerId != null
            ? playerColorById.get(propState.ownerId)
            : undefined;
        const houses = propState?.houses ?? 0;
        const isMortgaged = Boolean(propState?.mortgaged);
        const isSelected = selectedTileId === tile.id;
        const isHovered = hoveredTileId === tile.id;

        return (
          <group
            key={tile.id}
            position={[tf.x, 0.055, tf.z]}
            rotation={[0, tf.rotationY, 0]}
          >
            {/* Tile slab */}
            <mesh
              receiveShadow
              castShadow
              onClick={(e) => {
                e.stopPropagation();
                onSelectTile(tile);
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                onHoverTile(tile);
                document.body.style.cursor = 'pointer';
              }}
              onPointerOut={(e) => {
                e.stopPropagation();
                onHoverTile(null);
                document.body.style.cursor = 'auto';
              }}
            >
              <boxGeometry args={[tf.width - 0.03, 0.08, tf.depth - 0.03]} />
              <meshStandardMaterial
                color={isSelected ? '#f2d58a' : isHovered ? '#fae8b6' : '#dfd2b5'}
                roughness={0.78}
                metalness={0}
                envMapIntensity={0.25}
              />
            </mesh>

            {/* Crisp matte HD CanvasTexture top face (no glare washout) */}
            <mesh
              position={[0, 0.042, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              receiveShadow
              onClick={(e) => {
                e.stopPropagation();
                onSelectTile(tile);
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                onHoverTile(tile);
                document.body.style.cursor = 'pointer';
              }}
              onPointerOut={(e) => {
                e.stopPropagation();
                onHoverTile(null);
                document.body.style.cursor = 'auto';
              }}
            >
              <planeGeometry args={[tf.width - 0.04, tf.depth - 0.04]} />
              <meshStandardMaterial
                map={tileTextures[idx]}
                bumpMap={paperBumpTexture}
                bumpScale={0.0025}
                color={isSelected || isHovered ? '#fffbeb' : '#ffffff'}
                roughness={0.92}
                metalness={0}
                envMapIntensity={0.1}
              />
            </mesh>

            {/* Optional floating billboard city label (classic mini brass/ivory street plaque) */}
            {showCityLabels && (
              <Html
                position={[0, 0.45, -0.05]}
                center
                zIndexRange={[10, 0]}
                style={{ pointerEvents: 'none' }}
              >
                <div className="flex items-center gap-1 whitespace-nowrap rounded-sm border border-[#b89146] bg-[#f6efe2]/95 px-1.5 py-0.5 text-[10px] font-bold tracking-tight text-[#2c2219] shadow-sm">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full ring-1 ring-[#2c2219]/25"
                    style={{ backgroundColor: tile.color }}
                  />
                  <span>{tile.shortName}</span>
                  {isMortgaged && (
                    <span className="rounded bg-[#9e1b22] px-1 text-[8px] font-black text-white">
                      G
                    </span>
                  )}
                </div>
              </Html>
            )}

            {/* Physical 3D bevel divider ridge between adjacent tiles */}
            <mesh position={[tf.width / 2 - 0.01, 0.045, 0]} receiveShadow>
              <boxGeometry args={[0.022, 0.016, tf.depth - 0.02]} />
              <meshStandardMaterial color="#3b2a1a" roughness={0.6} metalness={0.15} />
            </mesh>

            {/* Ownership indicator bar along outer edge of the tile */}
            {ownerColor && (
              <group>
                <mesh position={[0, 0.068, tf.depth / 2 - 0.06]} castShadow>
                  <boxGeometry args={[tf.width - 0.12, 0.06, 0.08]} />
                  <meshStandardMaterial
                    color={isMortgaged ? '#475569' : ownerColor}
                    roughness={0.28}
                    metalness={0.35}
                  />
                </mesh>
                {isMortgaged && (
                  <mesh position={[0, 0.105, tf.depth / 2 - 0.06]}>
                    <boxGeometry args={[tf.width - 0.24, 0.02, 0.03]} />
                    <meshStandardMaterial color="#9e1b22" roughness={0.45} />
                  </mesh>
                )}
              </group>
            )}

            {/* Procedural 3D Houses (1-4) or Hotel (5) appearing only when upgraded */}
            {houses > 0 && houses < 5 && (
              <group position={[0, 0.042, -tf.depth / 2 + 0.19]}>
                {Array.from({ length: houses }).map((_, hIdx) => {
                  const spacing = 0.21;
                  const startX = -((houses - 1) * spacing) / 2;
                  return (
                    <HouseModel
                      key={hIdx}
                      position={[startX + hIdx * spacing, 0, 0]}
                      isNightMode={isNightMode}
                    />
                  );
                })}
              </group>
            )}

            {houses === 5 && (
              <HotelModel
                position={[0, 0.042, -tf.depth / 2 + 0.19]}
                isNightMode={isNightMode}
              />
            )}
          </group>
        );
      })}

      {/* Pulsing gold border around active player's current tile */}
      {activeTilePosition !== null && (
        <ActiveTileHighlight tileId={activeTilePosition} />
      )}

      {/* Special moment effect (Jail bars or Monopoly golden halo) */}
      {specialEffect && <BoardSpecialEffect3D effect={specialEffect} />}
    </group>
  );
}
