import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { BOARD_TILES } from '../../data/boardData';
import type {
  AnimationSpeed,
  CashTransferEvent,
  Player,
  PropertyState,
} from '../../types/game';
import {
  getRupiahBillTexture,
  RUPIAH_DENOMINATIONS,
  RupiahStack3D,
  splitToDenominations,
  type RupiahDenomination,
} from '../RupiahStack3D';
import { getPaperBumpTexture } from './tileTexture';

export const STATION_SLOTS: {
  position: [number, number, number];
  rotationY: number;
}[] = [
  { position: [0, -0.21, 8.15], rotationY: 0 }, // Side 0: Bottom (+Z)
  { position: [-8.15, -0.21, 0], rotationY: -Math.PI / 2 }, // Side 1: Left (-X)
  { position: [0, -0.21, -8.15], rotationY: Math.PI }, // Side 2: Top (-Z)
  { position: [8.15, -0.21, 0], rotationY: Math.PI / 2 }, // Side 3: Right (+X)
];

export const BANK_TRAY_POS: [number, number, number] = [-8.25, -0.21, 8.1];
export const BANK_TRAY_ROT_Y = Math.PI / 4;

const plaqueCache = new Map<string, THREE.CanvasTexture>();

function getNamePlaqueTexture(
  title: string,
  color: string | null,
  isActive: boolean,
  isEmpty: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const key = `${title}|${color ?? 'none'}|${isActive}|${isEmpty}`;
  const cached = plaqueCache.get(key);
  if (cached) {
    if (cached.anisotropy !== maxAniso) {
      cached.anisotropy = maxAniso;
      cached.needsUpdate = true;
    }
    return cached;
  }

  const width = 512;
  const height = 128;
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (isEmpty) {
    ctx.fillStyle = '#2d2118';
    ctx.fillRect(0, 0, width, height);
  } else {
    const brassGrad = ctx.createLinearGradient(0, 0, width, 0);
    if (isActive) {
      brassGrad.addColorStop(0, '#c89b3c');
      brassGrad.addColorStop(0.5, '#f2d58a');
      brassGrad.addColorStop(1, '#c89b3c');
    } else {
      brassGrad.addColorStop(0, '#a67f32');
      brassGrad.addColorStop(0.5, '#d4af5a');
      brassGrad.addColorStop(1, '#a67f32');
    }
    ctx.fillStyle = brassGrad;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.strokeStyle = '#2c2219';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, width - 8, height - 8);

  ctx.strokeStyle = isEmpty ? '#6e563a' : '#fff7dc';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, width - 24, height - 24);

  // Corner brass rivets
  if (!isEmpty) {
    ctx.fillStyle = '#3b2a1a';
    for (const [rx, ry] of [
      [22, 22],
      [width - 22, 22],
      [22, height - 22],
      [width - 22, height - 22],
    ]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (color && !isEmpty) {
    ctx.beginPath();
    ctx.arc(54, height / 2, 22, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#2c2219';
    ctx.stroke();
  }

  ctx.fillStyle = isEmpty ? '#8c7a62' : '#1f1712';
  ctx.font = '900 44px "Cinzel", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const textX = color && !isEmpty ? width / 2 + 16 : width / 2;
  ctx.fillText(title.toUpperCase(), textX, height / 2 + 2, width - 110);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = maxAniso;
  texture.needsUpdate = true;
  plaqueCache.set(key, texture);
  return texture;
}

function PlayerStation3D({
  player,
  slotIndex,
  isActive,
  properties,
  maxAniso,
}: {
  player: Player | undefined;
  slotIndex: number;
  isActive: boolean;
  properties: Record<number, PropertyState>;
  maxAniso: number;
}) {
  const slot = STATION_SLOTS[slotIndex];
  const isEmpty = !player || player.bankrupt;
  const label = player
    ? player.bankrupt
      ? `${player.name} (BANGKRUT)`
      : player.name
    : 'KOSONG';

  const plaqueTex = useMemo(
    () =>
      getNamePlaqueTexture(
        label,
        player?.color ?? null,
        isActive,
        isEmpty,
        maxAniso
      ),
    [isActive, isEmpty, label, maxAniso, player?.color]
  );
  const feltBumpTex = useMemo(() => getPaperBumpTexture(maxAniso), [maxAniso]);

  return (
    <group position={slot.position} rotation={[0, slot.rotationY, 0]}>
      {/* Felt/wood tabletop mat */}
      <mesh position={[0, 0.02, 0]} receiveShadow castShadow>
        <boxGeometry args={[5.4, 0.04, 2.35]} />
        <meshStandardMaterial
          color={isEmpty ? '#261c15' : '#153a2a'}
          bumpMap={feltBumpTex}
          bumpScale={0.006}
          roughness={0.86}
          metalness={0.05}
        />
      </mesh>

      {/* Brass border trim (soft warm glow when active turn) */}
      <mesh position={[0, 0.015, 0]} receiveShadow>
        <boxGeometry args={[5.52, 0.03, 2.47]} />
        <meshStandardMaterial
          color="#b89146"
          emissive={isActive ? '#f59e0b' : '#000000'}
          emissiveIntensity={isActive ? 0.55 : 0}
          roughness={0.3}
          metalness={0.75}
        />
      </mesh>

      {/* Angled 3D Brass Nameplate facing outward */}
      <group position={[0, 0.19, 0.88]} rotation={[-0.45, 0, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.55, 0.44, 0.08]} />
          <meshStandardMaterial
            color="#8c6d32"
            emissive={isActive ? '#d97706' : '#000000'}
            emissiveIntensity={isActive ? 0.45 : 0}
            roughness={0.32}
            metalness={0.72}
          />
        </mesh>
        <mesh position={[0, 0, 0.043]}>
          <planeGeometry args={[2.45, 0.38]} />
          <meshStandardMaterial
            map={plaqueTex}
            roughness={0.4}
            metalness={0.25}
          />
        </mesh>
      </group>

      {/* Physical 3D Rupiah cash stacks in front of the nameplate */}
      {player && !player.bankrupt && (
        <RupiahStack3D amount={player.money} position={[0, 0.04, -0.22]} />
      )}

      {/* Miniature 3D Title Deed cards for owned properties */}
      {player && !player.bankrupt && (
        <TitleDeedStack3D playerId={player.id} properties={properties} />
      )}
    </group>
  );
}

function TitleDeedStack3D({
  playerId,
  properties,
}: {
  playerId: number;
  properties: Record<number, PropertyState>;
}) {
  const ownedDeeds = useMemo(
    () =>
      BOARD_TILES.filter((tile) => properties[tile.id]?.ownerId === playerId),
    [playerId, properties]
  );

  if (ownedDeeds.length === 0) return null;

  const maxPerRow = 10;
  const spacingX = 0.39;

  return (
    <group position={[0, 0.045, -0.82]}>
      {ownedDeeds.map((tile, idx) => {
        const propState = properties[tile.id];
        const isMortgaged = Boolean(propState?.mortgaged);
        const row = Math.floor(idx / maxPerRow);
        const col = idx % maxPerRow;
        const countInRow = Math.min(
          maxPerRow,
          ownedDeeds.length - row * maxPerRow
        );
        const offsetX = (col - (countInRow - 1) / 2) * spacingX;
        const offsetY = row * 0.018;
        const offsetZ = row * 0.055;
        const stripColor =
          tile.color || (tile.type === 'station' ? '#334155' : '#0f766e');

        return (
          <group
            key={tile.id}
            position={[offsetX, offsetY, offsetZ]}
            rotation={[0, ((idx % 3) - 1) * 0.025, 0]}
          >
            {/* Card body */}
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.34, 0.014, 0.44]} />
              <meshStandardMaterial
                color={isMortgaged ? '#64748b' : '#fbf7ef'}
                roughness={0.78}
                metalness={0.04}
              />
            </mesh>
            {/* Group color header strip */}
            <mesh position={[0, 0.008, -0.155]}>
              <boxGeometry args={[0.31, 0.004, 0.095]} />
              <meshStandardMaterial
                color={isMortgaged ? '#475569' : stripColor}
                roughness={0.62}
                metalness={0.08}
              />
            </mesh>
            {/* Subtle printed text lines */}
            <mesh position={[0, 0.008, 0.02]}>
              <boxGeometry args={[0.22, 0.003, 0.02]} />
              <meshStandardMaterial color="#8c7a62" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.008, 0.08]}>
              <boxGeometry args={[0.18, 0.003, 0.018]} />
              <meshStandardMaterial color="#a89882" roughness={0.85} />
            </mesh>
            {/* Mortgaged crimson stamp bar */}
            {isMortgaged && (
              <mesh position={[0, 0.01, 0.04]} rotation={[0, -0.25, 0]}>
                <boxGeometry args={[0.26, 0.004, 0.055]} />
                <meshStandardMaterial color="#9e2a2b" roughness={0.6} />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}

function BankTray3D({ maxAniso }: { maxAniso: number }) {
  const bankPlaqueTex = useMemo(
    () => getNamePlaqueTexture('BANK', '#d4af37', false, false, maxAniso),
    [maxAniso]
  );

  return (
    <group position={BANK_TRAY_POS} rotation={[0, BANK_TRAY_ROT_Y, 0]}>
      {/* Dark walnut bank box base */}
      <mesh position={[0, 0.04, 0]} receiveShadow castShadow>
        <boxGeometry args={[3.55, 0.08, 1.85]} />
        <meshStandardMaterial color="#2c1e14" roughness={0.55} metalness={0.1} />
      </mesh>

      {/* Outer brass-trimmed walls */}
      <mesh position={[0, 0.15, -0.88]} castShadow>
        <boxGeometry args={[3.55, 0.22, 0.08]} />
        <meshStandardMaterial color="#3b281b" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.15, 0.88]} castShadow>
        <boxGeometry args={[3.55, 0.22, 0.08]} />
        <meshStandardMaterial color="#3b281b" roughness={0.5} />
      </mesh>
      <mesh position={[-1.73, 0.15, 0]} castShadow>
        <boxGeometry args={[0.08, 0.22, 1.85]} />
        <meshStandardMaterial color="#3b281b" roughness={0.5} />
      </mesh>
      <mesh position={[1.73, 0.15, 0]} castShadow>
        <boxGeometry args={[0.08, 0.22, 1.85]} />
        <meshStandardMaterial color="#3b281b" roughness={0.5} />
      </mesh>

      {/* 4 inner compartment dividers */}
      {[-0.93, -0.31, 0.31, 0.93].map((x) => (
        <mesh key={x} position={[x, 0.14, -0.15]} castShadow>
          <boxGeometry args={[0.03, 0.2, 1.25]} />
          <meshStandardMaterial color="#b89146" roughness={0.35} metalness={0.65} />
        </mesh>
      ))}

      {/* Angled BANK brass nameplate */}
      <group position={[0, 0.23, 0.92]} rotation={[-0.4, 0, 0]}>
        <mesh castShadow>
          <boxGeometry args={[1.65, 0.34, 0.07]} />
          <meshStandardMaterial color="#b89146" roughness={0.3} metalness={0.75} />
        </mesh>
        <mesh position={[0, 0, 0.038]}>
          <planeGeometry args={[1.56, 0.28]} />
          <meshStandardMaterial
            map={bankPlaqueTex}
            roughness={0.38}
            metalness={0.3}
          />
        </mesh>
      </group>

      {/* Overflowing Bank Rupiah stacks */}
      <RupiahStack3D
        amount={5_000_000}
        position={[0, 0.08, -0.15]}
        compact
        fixedFull
      />
    </group>
  );
}

function getEndpointWorldPos(endpoint: 'bank' | number): THREE.Vector3 {
  if (endpoint === 'bank') {
    return new THREE.Vector3(BANK_TRAY_POS[0], 0.35, BANK_TRAY_POS[2]);
  }
  const slot = STATION_SLOTS[endpoint % 4] ?? STATION_SLOTS[0];
  return new THREE.Vector3(slot.position[0], 0.35, slot.position[2]);
}

function pickFlyingBills(amount: number): RupiahDenomination[] {
  const stacks = splitToDenominations(amount);
  const bills: RupiahDenomination[] = [];
  for (const s of stacks) {
    if (s.count <= 0) continue;
    const take = Math.min(2, s.count);
    for (let i = 0; i < take; i++) {
      bills.push(s.denom);
      if (bills.length >= 5) return bills;
    }
  }
  if (bills.length === 0) bills.push(RUPIAH_DENOMINATIONS[0]);
  if (bills.length === 1) bills.push(bills[0]);
  return bills;
}

function FlyingBill({
  from,
  to,
  denom,
  delaySec,
  isLast,
  onLastLanded,
  maxAniso,
  animationSpeed,
}: {
  from: THREE.Vector3;
  to: THREE.Vector3;
  denom: RupiahDenomination;
  delaySec: number;
  isLast: boolean;
  onLastLanded?: () => void;
  maxAniso: number;
  animationSpeed: AnimationSpeed;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const elapsedRef = useRef(-delaySec);
  const landedRef = useRef(false);

  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: getRupiahBillTexture(denom, maxAniso),
        roughness: 0.6,
        side: THREE.DoubleSide,
      }),
    [denom, maxAniso]
  );

  useFrame((_, delta) => {
    if (!meshRef.current || landedRef.current) return;
    elapsedRef.current += delta;
    if (elapsedRef.current < 0) {
      meshRef.current.visible = false;
      return;
    }

    const duration = 0.66 / animationSpeed;
    const t = Math.min(1, elapsedRef.current / duration);
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

    meshRef.current.visible = true;
    const x = THREE.MathUtils.lerp(from.x, to.x, ease);
    const z = THREE.MathUtils.lerp(from.z, to.z, ease);
    const arc = Math.sin(t * Math.PI) * (2.5 + delaySec * 3.2);
    const y = THREE.MathUtils.lerp(from.y, to.y, ease) + arc;

    meshRef.current.position.set(x, y, z);
    meshRef.current.rotation.set(
      Math.sin(t * Math.PI * 2) * 0.25,
      t * Math.PI * 2.5,
      Math.cos(t * Math.PI * 2) * 0.18
    );

    if (t >= 1) {
      landedRef.current = true;
      meshRef.current.visible = false;
      if (isLast && onLastLanded) {
        onLastLanded();
      }
    }
  });

  return (
    <mesh
      ref={meshRef}
      position={[from.x, from.y, from.z]}
      rotation={[-Math.PI / 2, 0, 0]}
      material={material}
      castShadow
    >
      <boxGeometry args={[0.96, 0.024, 0.48]} />
    </mesh>
  );
}

function CashTransferAnimation3D({
  transfers,
  onTransferLanded,
  maxAniso,
  animationSpeed,
}: {
  transfers: CashTransferEvent[];
  onTransferLanded?: () => void;
  maxAniso: number;
  animationSpeed: AnimationSpeed;
}) {
  const landedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const activeIds = new Set(transfers.map((t) => t.id));
    for (const id of Array.from(landedIdsRef.current)) {
      if (!activeIds.has(id)) landedIdsRef.current.delete(id);
    }
  }, [transfers]);

  return (
    <group>
      {transfers.map((tr) => {
        const from = getEndpointWorldPos(tr.from);
        const to = getEndpointWorldPos(tr.to);
        const bills = pickFlyingBills(tr.amount);

        return (
          <group key={tr.id}>
            {bills.map((denom, idx) => (
              <FlyingBill
                key={`${tr.id}-${idx}`}
                from={from}
                to={to}
                denom={denom}
                delaySec={(idx * 0.045) / animationSpeed}
                isLast={idx === bills.length - 1}
                onLastLanded={() => {
                  if (!landedIdsRef.current.has(tr.id)) {
                    landedIdsRef.current.add(tr.id);
                    onTransferLanded?.();
                  }
                }}
                maxAniso={maxAniso}
                animationSpeed={animationSpeed}
              />
            ))}
          </group>
        );
      })}
    </group>
  );
}

interface TableCashSystem3DProps {
  players: Player[];
  activePlayerId: number;
  properties: Record<number, PropertyState>;
  cashTransfers: CashTransferEvent[];
  onTransferLanded?: () => void;
  animationSpeed?: AnimationSpeed;
}

export function TableCashSystem3D({
  players,
  activePlayerId,
  properties,
  cashTransfers,
  onTransferLanded,
  animationSpeed = 1,
}: TableCashSystem3DProps) {
  const { gl } = useThree();
  const maxAniso = gl.capabilities.getMaxAnisotropy();

  return (
    <group>
      {[0, 1, 2, 3].map((slotIdx) => {
        const player = players[slotIdx];
        return (
          <PlayerStation3D
            key={slotIdx}
            player={player}
            slotIndex={slotIdx}
            isActive={Boolean(player && !player.bankrupt && player.id === activePlayerId)}
            properties={properties}
            maxAniso={maxAniso}
          />
        );
      })}

      <BankTray3D maxAniso={maxAniso} />

      <CashTransferAnimation3D
        transfers={cashTransfers}
        onTransferLanded={onTransferLanded}
        maxAniso={maxAniso}
        animationSpeed={animationSpeed}
      />
    </group>
  );
}
