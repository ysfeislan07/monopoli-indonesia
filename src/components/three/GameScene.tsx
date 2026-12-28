import { ContactShadows, Environment, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type {
  AnimationSpeed,
  BoardSpecialEffect,
  CameraPreset,
  CardAnimState,
  CashTransferEvent,
  FloatingEffectEvent,
  GraphicsQuality,
  LightingMode,
  Player,
  PropertyState,
  TileData,
} from '../../types/game';
import { Board3D } from './Board3D';
import { CardDecks3D } from './CardDecks3D';
import { Dice3D } from './Dice3D';
import { FloatingEffects3D } from './FloatingEffects3D';
import { PlayerPawns } from './PlayerPawns';
import { TableCashSystem3D } from './TableCashSystem3D';
import { TableProps3D } from './TableProps3D';

interface GameSceneProps {
  players: Player[];
  activePlayerId: number;
  trackedTilePosition: number;
  activeTilePosition: number | null;
  specialEffect: BoardSpecialEffect | null;
  properties: Record<number, PropertyState>;
  dice: [number, number];
  isRolling: boolean;
  cardAnim: CardAnimState | null;
  cashTransfers: CashTransferEvent[];
  onCashTransferLanded: () => void;
  cameraPreset: CameraPreset;
  cameraResetTrigger: number;
  followPawn: boolean;
  selectedTileId: number | null;
  hoveredTileId: number | null;
  showCityLabels: boolean;
  lightingMode: LightingMode;
  graphicsQuality: GraphicsQuality;
  showTableCash: boolean;
  animationSpeed: AnimationSpeed;
  floatingEffects: FloatingEffectEvent[];
  onSelectTile: (tile: TileData) => void;
  onHoverTile: (tile: TileData | null) => void;
}

function SceneExposureController({ isNight }: { isNight: boolean }) {
  const { gl } = useThree();
  useEffect(() => {
    gl.toneMappingExposure = isNight ? 0.88 : 0.98;
  }, [gl, isNight]);
  return null;
}

// Target azimuth angle around Y-axis so each board side sits directly in front of the viewer:
// Side 0 (tiles 0-9, Bottom +Z): 0
// Side 1 (tiles 10-19, Left -X): -PI/2
// Side 2 (tiles 20-29, Top -Z): PI
// Side 3 (tiles 30-39, Right +X): PI/2
const SIDE_ANGLES = [0, -Math.PI / 2, Math.PI, Math.PI / 2];

function CameraController({
  cameraPreset,
  cameraResetTrigger,
  followPawn,
  trackedTilePosition,
}: {
  cameraPreset: CameraPreset;
  cameraResetTrigger: number;
  followPawn: boolean;
  trackedTilePosition: number;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const desiredPos = useRef<THREE.Vector3 | null>(null);
  const desiredTarget = useRef<THREE.Vector3 | null>(null);
  const desiredSideAngle = useRef<number | null>(null);

  const trackedSide = Math.floor((((trackedTilePosition % 40) + 40) % 40) / 10);

  useEffect(() => {
    if (followPawn) {
      desiredPos.current = null;
      desiredTarget.current = new THREE.Vector3(0, 0, 0);
      desiredSideAngle.current = SIDE_ANGLES[trackedSide] ?? 0;
    } else {
      desiredSideAngle.current = null;
    }
  }, [followPawn, trackedSide]);

  useEffect(() => {
    if (followPawn) return;
    if (cameraPreset === 'top') {
      desiredSideAngle.current = null;
      desiredPos.current = new THREE.Vector3(0, 19.5, 0.01);
      desiredTarget.current = new THREE.Vector3(0, 0, 0);
    } else if (cameraPreset === 'default') {
      desiredSideAngle.current = null;
      desiredPos.current = new THREE.Vector3(0, 13.6, 13.8);
      desiredTarget.current = new THREE.Vector3(0, 0, 0);
    }
  }, [cameraPreset, cameraResetTrigger, followPawn]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    // Smooth circular orbit to put the active side directly in front of the player,
    // preserving the user's chosen vertical tilt (Y) and zoom distance (radius).
    if (followPawn && desiredSideAngle.current !== null) {
      const dx = camera.position.x - controls.target.x;
      const dz = camera.position.z - controls.target.z;
      const currentRadius = Math.hypot(dx, dz);
      const currentAngle = Math.atan2(dx, dz);
      const targetAngle = desiredSideAngle.current;
      const diff =
        ((targetAngle - currentAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const step = Math.min(1, delta * 5);
      const nextAngle = currentAngle + diff * step;

      const isTopDown = currentRadius < 0.5;
      const nextRadius = isTopDown
        ? THREE.MathUtils.lerp(currentRadius, 13.8, step)
        : currentRadius;
      const nextY = isTopDown
        ? THREE.MathUtils.lerp(camera.position.y, 13.6, step)
        : camera.position.y;

      camera.position.set(
        controls.target.x + Math.sin(nextAngle) * nextRadius,
        nextY,
        controls.target.z + Math.cos(nextAngle) * nextRadius
      );
      controls.update();

      if (Math.abs(diff) < 0.006 && !isTopDown) {
        desiredSideAngle.current = null;
      }
      return;
    }

    if (desiredPos.current && desiredTarget.current) {
      camera.position.lerp(desiredPos.current, Math.min(1, delta * 5));
      controls.target.lerp(desiredTarget.current, Math.min(1, delta * 5));
      controls.update();
      if (
        camera.position.distanceTo(desiredPos.current) < 0.08 &&
        controls.target.distanceTo(desiredTarget.current) < 0.08
      ) {
        desiredPos.current = null;
        desiredTarget.current = null;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={5.5}
      maxDistance={34}
      maxPolarAngle={Math.PI / 2 - 0.1}
      minPolarAngle={0.05}
      onStart={() => {
        desiredPos.current = null;
        desiredTarget.current = null;
        desiredSideAngle.current = null;
      }}
    />
  );
}

export function GameScene({
  players,
  activePlayerId,
  trackedTilePosition,
  activeTilePosition,
  specialEffect,
  properties,
  dice,
  isRolling,
  cardAnim,
  cashTransfers,
  onCashTransferLanded,
  cameraPreset,
  cameraResetTrigger,
  followPawn,
  selectedTileId,
  hoveredTileId,
  showCityLabels,
  lightingMode,
  graphicsQuality,
  showTableCash,
  animationSpeed,
  floatingEffects,
  onSelectTile,
  onHoverTile,
}: GameSceneProps) {
  const activePawnRef = useRef(new THREE.Vector3(5.25, 0.1, 5.25));
  const isNight = lightingMode === 'night';

  const dpr: number | [number, number] =
    graphicsQuality === 'low'
      ? 1
      : graphicsQuality === 'medium'
        ? [1, 1.5]
        : [
            Math.max(
              typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
              1.5
            ),
            2,
          ];

  const shadowSize: [number, number] =
    graphicsQuality === 'high' ? [2048, 2048] : [1024, 1024];

  return (
    <Canvas
      shadows={graphicsQuality === 'low' ? false : 'percentage'}
      dpr={dpr}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: isNight ? 0.88 : 0.98,
      }}
      camera={{ position: [0, 13.6, 13.8], fov: 42, near: 0.1, far: 120 }}
      className="h-full w-full"
    >
      <SceneExposureController isNight={isNight} />

      {/* Warm classic wooden game-room backdrop (Day / Night) */}
      <color attach="background" args={[isNight ? '#0e0b0a' : '#1f1712']} />
      <fog attach="fog" args={[isNight ? '#0e0b0a' : '#1f1712', 42, 78]} />

      {/* Realistic IBL reflections & ambient fill */}
      <Environment
        preset="city"
        environmentIntensity={isNight ? 0.18 : 0.55}
      />
      <ambientLight
        intensity={isNight ? 0.22 : 0.45}
        color={isNight ? '#93c5fd' : '#ffffff'}
      />
      <hemisphereLight
        args={
          isNight
            ? ['#94a3b8', '#1e1b4b', 0.18]
            : ['#ffffff', '#cbd5e1', 0.35]
        }
      />

      {isNight && (
        <pointLight
          position={[0, 7.5, 0]}
          intensity={2.2}
          distance={24}
          decay={1.5}
          color="#ffbe6b"
        />
      )}

      {/* Main key directional light (tighter shadow frustum for sharper 2048px shadows) */}
      <directionalLight
        key={graphicsQuality}
        position={[10, 18, 12]}
        intensity={isNight ? 0.72 : 1.15}
        color={isNight ? '#ffd89b' : '#fffaf0'}
        castShadow={graphicsQuality !== 'low'}
        shadow-mapSize={shadowSize}
        shadow-camera-left={-9.5}
        shadow-camera-right={9.5}
        shadow-camera-top={9.5}
        shadow-camera-bottom={-9.5}
        shadow-camera-near={2}
        shadow-camera-far={38}
        shadow-bias={-0.0003}
        shadow-normalBias={0.02}
      />

      {/* Lightweight rim/fill light for crisp 3D edges on pawns, dice & buildings */}
      <directionalLight
        position={[-11, 10, -10]}
        intensity={isNight ? 0.28 : 0.36}
        color={isNight ? '#93c5fd' : '#fff3db'}
      />

      {/* Baked static contact shadow beneath the board frame (frames={1} for high FPS) */}
      {graphicsQuality !== 'low' && (
        <ContactShadows
          position={[0, -0.205, 0]}
          frames={1}
          opacity={isNight ? 0.6 : 0.45}
          scale={20}
          blur={1.6}
          far={4}
          resolution={graphicsQuality === 'high' ? 1024 : 512}
          color="#1e293b"
        />
      )}

      <Board3D
        properties={properties}
        players={players}
        selectedTileId={selectedTileId}
        hoveredTileId={hoveredTileId}
        activeTilePosition={activeTilePosition}
        specialEffect={specialEffect}
        showCityLabels={showCityLabels}
        isNightMode={isNight}
        onSelectTile={onSelectTile}
        onHoverTile={onHoverTile}
      />

      <PlayerPawns
        players={players}
        activePlayerId={activePlayerId}
        activePawnRef={activePawnRef}
        animationSpeed={animationSpeed}
      />

      <Dice3D
        values={dice}
        isRolling={isRolling}
        animationSpeed={animationSpeed}
      />

      <CardDecks3D cardAnim={cardAnim} />

      <FloatingEffects3D effects={floatingEffects} />

      <TableProps3D
        isNightMode={isNight}
        graphicsQuality={graphicsQuality}
      />

      {showTableCash && (
        <TableCashSystem3D
          players={players}
          activePlayerId={activePlayerId}
          properties={properties}
          cashTransfers={cashTransfers}
          onTransferLanded={onCashTransferLanded}
          animationSpeed={animationSpeed}
        />
      )}

      <CameraController
        cameraPreset={cameraPreset}
        cameraResetTrigger={cameraResetTrigger}
        followPawn={followPawn}
        trackedTilePosition={trackedTilePosition}
      />
    </Canvas>
  );
}
