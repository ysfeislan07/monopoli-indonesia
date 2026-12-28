import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { CardAnimState } from '../../types/game';
import { STATION_SLOTS } from './TableCashSystem3D';

interface CardDecks3DProps {
  cardAnim: CardAnimState | null;
}

function createCardBackTexture(
  deck: 'chance' | 'community',
  maxAnisotropy: number
): THREE.CanvasTexture {
  const width = 512;
  const height = 320;
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const isChance = deck === 'chance';
  ctx.fillStyle = isChance ? '#c85216' : '#1a5288';
  ctx.fillRect(0, 0, width, height);

  // Vintage cream outer border + gold inner frame
  ctx.strokeStyle = '#f6efe2';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, width - 14, height - 14);

  ctx.strokeStyle = '#f2d58a';
  ctx.lineWidth = 5;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  // Corner gold diamonds
  ctx.fillStyle = '#f2d58a';
  for (const [kx, ky] of [
    [24, 24],
    [width - 24, 24],
    [24, height - 24],
    [width - 24, height - 24],
  ]) {
    ctx.fillRect(kx - 5, ky - 5, 10, 10);
  }

  // Inner emblem circle
  ctx.beginPath();
  ctx.arc(width / 2, height / 2 - 22, 54, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  ctx.fill();
  ctx.strokeStyle = '#f2d58a';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#fffaf0';
  ctx.font = '900 64px "Cinzel", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isChance ? '?' : '★', width / 2, height / 2 - 18);

  ctx.font = '900 32px "Cinzel", Georgia, serif';
  ctx.fillText(isChance ? 'KESEMPATAN' : 'DANA UMUM', width / 2, height - 62);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createCardFrontTexture(
  deck: 'chance' | 'community',
  maxAnisotropy: number
): THREE.CanvasTexture {
  const width = 512;
  const height = 320;
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const isChance = deck === 'chance';
  ctx.fillStyle = isChance ? '#fdf1dc' : '#edf4fa';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = isChance ? '#c85216' : '#1a5288';
  ctx.fillRect(0, 0, width, 74);

  ctx.fillStyle = '#fffaf0';
  ctx.font = '900 28px "Cinzel", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isChance ? 'KARTU KESEMPATAN' : 'KARTU DANA UMUM', width / 2, 38);

  // Clean decorative text lines representing vintage card body
  ctx.fillStyle = '#b8a58a';
  ctx.fillRect(72, 128, width - 144, 16);
  ctx.fillRect(96, 166, width - 192, 14);
  ctx.fillRect(128, 204, width - 256, 14);

  ctx.strokeStyle = '#b89146';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, width - 10, height - 10);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

const STACK_COUNT = 7;
const CARD_THICKNESS = 0.032;
const CARD_W = 1.62;
const CARD_D = 1.02;

function SingleCardDeck({
  deck,
  position,
  rotationY,
  animPhase,
  playerId,
}: {
  deck: 'chance' | 'community';
  position: [number, number, number];
  rotationY: number;
  animPhase: CardAnimState['phase'] | null;
  playerId: number | null;
}) {
  const stackGroupRef = useRef<THREE.Group>(null);
  const activeCardRef = useRef<THREE.Mesh>(null);
  const progressRef = useRef(0);
  const lastPhaseRef = useRef<CardAnimState['phase'] | null>(null);
  const lastPlayerIdRef = useRef<number>(0);

  if (playerId !== null) {
    lastPlayerIdRef.current = playerId;
  }

  // Compute local target coordinates & facing angle toward the active player's station side
  const { lx, ly, lz, targetLocalRotY } = useMemo(() => {
    const slot =
      STATION_SLOTS[lastPlayerIdRef.current % STATION_SLOTS.length] ??
      STATION_SLOTS[0];
    const worldHoldX = slot.position[0] * 0.72;
    const worldHoldZ = slot.position[2] * 0.72;
    const worldHoldY = 2.35;

    const wx = worldHoldX - position[0];
    const wz = worldHoldZ - position[2];
    const cosR = Math.cos(rotationY);
    const sinR = Math.sin(rotationY);

    const localX = wx * cosR - wz * sinR;
    const localZ = wx * sinR + wz * cosR;
    const localY = worldHoldY - position[1];

    const rawDiff = slot.rotationY - rotationY;
    const shortestRotY =
      ((rawDiff + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

    return {
      lx: localX,
      ly: localY,
      lz: localZ,
      targetLocalRotY: shortestRotY,
    };
  }, [position, rotationY, playerId]);

  const { gl } = useThree();
  const maxAniso = gl.capabilities.getMaxAnisotropy();

  const materials = useMemo(() => {
    const sideMat = new THREE.MeshStandardMaterial({
      color: '#ede3cf',
      roughness: 0.78,
    });
    const topMat = new THREE.MeshStandardMaterial({
      map: createCardBackTexture(deck, maxAniso),
      roughness: 0.55,
      metalness: 0.05,
    });
    const bottomMat = new THREE.MeshStandardMaterial({
      map: createCardFrontTexture(deck, maxAniso),
      roughness: 0.65,
      metalness: 0.02,
    });
    // BoxGeometry faces: +X, -X, +Y (top = back of card), -Y (bottom = front of card), +Z, -Z
    return [sideMat, sideMat, topMat, bottomMat, sideMat, sideMat];
  }, [deck, maxAniso]);

  const topY = (STACK_COUNT - 1) * CARD_THICKNESS + CARD_THICKNESS / 2;
  const tiltFaceX = Math.PI - 0.28;

  useFrame((state, delta) => {
    if (lastPhaseRef.current !== animPhase) {
      lastPhaseRef.current = animPhase;
      progressRef.current = 0;
    }

    const card = activeCardRef.current;
    const stack = stackGroupRef.current;
    if (!card || !stack) return;

    card.rotation.order = 'YXZ';

    if (!animPhase) {
      // Resting cleanly on top of the stack
      card.position.set(0, topY, 0);
      card.rotation.set(0, 0, 0);
      stack.position.y = THREE.MathUtils.lerp(stack.position.y, 0, Math.min(1, delta * 10));
      return;
    }

    if (animPhase === 'drawing') {
      // Lift top card up, flip face-up, and fly smoothly toward the active player's side
      progressRef.current = Math.min(1, progressRef.current + delta * 1.9);
      const t = progressRef.current;
      const ease = 1 - Math.pow(1 - t, 3);
      const arcY = Math.sin(t * Math.PI) * 0.85;
      card.position.set(
        THREE.MathUtils.lerp(0, lx, ease),
        THREE.MathUtils.lerp(topY, ly, ease) + arcY,
        THREE.MathUtils.lerp(0, lz, ease)
      );
      card.rotation.set(ease * tiltFaceX, ease * targetLocalRotY, 0);
      stack.position.y = THREE.MathUtils.lerp(stack.position.y, 0, Math.min(1, delta * 10));
      return;
    }

    if (animPhase === 'holding') {
      // Gently hover face-up facing the player's side while they read the card
      const bob = Math.sin(state.clock.elapsedTime * 2.5) * 0.06;
      card.position.set(lx, ly + bob, lz);
      card.rotation.set(tiltFaceX, targetLocalRotY, 0);
      return;
    }

    if (animPhase === 'returning') {
      // Arc back from the player's side, flip face-down, and slide underneath the bottom of the stack
      progressRef.current = Math.min(1, progressRef.current + delta * 1.75);
      const t = progressRef.current;

      if (t < 0.55) {
        const p = t / 0.55;
        const ease = p * p * (3 - 2 * p);
        const arcY = Math.sin(p * Math.PI) * 0.9;
        card.position.set(
          THREE.MathUtils.lerp(lx, 1.45, ease),
          THREE.MathUtils.lerp(ly, CARD_THICKNESS / 2, ease) + arcY,
          THREE.MathUtils.lerp(lz, 0, ease)
        );
        card.rotation.set(
          THREE.MathUtils.lerp(tiltFaceX, 0, ease),
          THREE.MathUtils.lerp(targetLocalRotY, 0, ease),
          0
        );
        stack.position.y = ease * (CARD_THICKNESS * 2.5);
      } else {
        const p = (t - 0.55) / 0.45;
        const ease = 1 - Math.pow(1 - p, 3);
        card.position.set(
          THREE.MathUtils.lerp(1.45, 0, ease),
          CARD_THICKNESS / 2,
          0
        );
        card.rotation.set(0, 0, 0);
        stack.position.y = THREE.MathUtils.lerp(
          CARD_THICKNESS * 2.5,
          CARD_THICKNESS,
          ease
        );
      }
    }
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Base stacked cards (layers 0 to STACK_COUNT - 2) */}
      <group ref={stackGroupRef}>
        {Array.from({ length: STACK_COUNT - 1 }).map((_, idx) => (
          <mesh
            key={idx}
            position={[
              (idx % 2 === 0 ? 1 : -1) * 0.006,
              idx * CARD_THICKNESS + CARD_THICKNESS / 2,
              (idx % 3 === 0 ? 1 : -1) * 0.005,
            ]}
            rotation={[0, (idx - 3) * 0.008, 0]}
            material={materials}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[CARD_W, CARD_THICKNESS, CARD_D]} />
          </mesh>
        ))}
      </group>

      {/* Top card that animates: draw -> flip -> hold -> slide to bottom */}
      <mesh
        ref={activeCardRef}
        position={[0, topY, 0]}
        material={materials}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[CARD_W, CARD_THICKNESS, CARD_D]} />
      </mesh>
    </group>
  );
}

export function CardDecks3D({ cardAnim }: CardDecks3DProps) {
  return (
    <group>
      {/* DANA UMUM deck on top-left center slot */}
      <SingleCardDeck
        deck="community"
        position={[-2.48, 0.058, -2.48]}
        rotationY={Math.PI / 4}
        animPhase={cardAnim?.deck === 'community' ? cardAnim.phase : null}
        playerId={cardAnim?.deck === 'community' ? cardAnim.playerId : null}
      />

      {/* KESEMPATAN deck on bottom-right center slot */}
      <SingleCardDeck
        deck="chance"
        position={[2.48, 0.058, 2.48]}
        rotationY={Math.PI / 4}
        animPhase={cardAnim?.deck === 'chance' ? cardAnim.phase : null}
        playerId={cardAnim?.deck === 'chance' ? cardAnim.playerId : null}
      />
    </group>
  );
}
