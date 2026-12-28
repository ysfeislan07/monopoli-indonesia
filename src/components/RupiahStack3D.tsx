import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

export interface RupiahDenomination {
  value: number;
  color: string;
  primaryDark: string;
  primaryMid: string;
  primaryLight: string;
  accentColor: string;
  label: string;
  numericText: string;
  shortLabel: string;
  words: string;
  heroLabel: string;
  isDualPortrait?: boolean;
  serial: string;
}

export const RUPIAH_DENOMINATIONS: RupiahDenomination[] = [
  {
    value: 100_000,
    color: '#b8253c',
    primaryDark: '#8c1629',
    primaryMid: '#d6334c',
    primaryLight: '#f8cfd5',
    accentColor: '#fdecee',
    label: '100.000',
    numericText: '100000',
    shortLabel: '100rb',
    words: 'SERATUS RIBU RUPIAH',
    heroLabel: 'Ir. Soekarno · Drs. Moh. Hatta',
    isDualPortrait: true,
    serial: 'NKRI 100000',
  },
  {
    value: 50_000,
    color: '#1b58a6',
    primaryDark: '#123d75',
    primaryMid: '#2872cc',
    primaryLight: '#cbe0f9',
    accentColor: '#ebf3fc',
    label: '50.000',
    numericText: '50000',
    shortLabel: '50rb',
    words: 'LIMA PULUH RIBU RUPIAH',
    heroLabel: 'Ir. H. Djuanda Kartawidjaja',
    serial: 'NKRI 050000',
  },
  {
    value: 20_000,
    color: '#19754d',
    primaryDark: '#105235',
    primaryMid: '#259665',
    primaryLight: '#c8edd9',
    accentColor: '#eaf8f0',
    label: '20.000',
    numericText: '20000',
    shortLabel: '20rb',
    words: 'DUA PULUH RIBU RUPIAH',
    heroLabel: 'Dr. G.S.S.J. Ratulangi',
    serial: 'NKRI 020000',
  },
  {
    value: 10_000,
    color: '#6b3ca1',
    primaryDark: '#4a2673',
    primaryMid: '#8552bf',
    primaryLight: '#e0cef5',
    accentColor: '#f3ecfc',
    label: '10.000',
    numericText: '10000',
    shortLabel: '10rb',
    words: 'SEPULUH RIBU RUPIAH',
    heroLabel: 'Frans Kaisiepo',
    serial: 'NKRI 010000',
  },
  {
    value: 5_000,
    color: '#9c6326',
    primaryDark: '#6e4316',
    primaryMid: '#bf7f39',
    primaryLight: '#f2dec2',
    accentColor: '#fbf4ea',
    label: '5.000',
    numericText: '5000',
    shortLabel: '5rb',
    words: 'LIMA RIBU RUPIAH',
    heroLabel: 'Dr. K.H. Idham Chalid',
    serial: 'NKRI 005000',
  },
];

export interface DenominationStack {
  denom: RupiahDenomination;
  count: number;
}

export function splitToDenominations(amount: number): DenominationStack[] {
  const safeAmount = Math.max(0, Math.floor(amount));
  const counts = new Map<number, number>();
  for (const d of RUPIAH_DENOMINATIONS) counts.set(d.value, 0);

  if (safeAmount === 0) {
    return RUPIAH_DENOMINATIONS.map((denom) => ({ denom, count: 0 }));
  }

  let remaining = safeAmount;

  // For larger balances, keep a realistic mix of smaller bills alongside 100rb notes
  if (safeAmount >= 300_000) {
    const smallBudget = Math.min(350_000, Math.floor(safeAmount * 0.25));
    let smallRemaining = smallBudget;
    const smallDenoms = [50_000, 20_000, 10_000, 5_000];

    for (const val of smallDenoms) {
      const targetBills = val === 50_000 ? 3 : val === 20_000 ? 4 : 3;
      const take = Math.min(targetBills, Math.floor(smallRemaining / val));
      if (take > 0) {
        counts.set(val, take);
        smallRemaining -= take * val;
        remaining -= take * val;
      }
    }
  }

  for (const d of RUPIAH_DENOMINATIONS) {
    const take = Math.floor(remaining / d.value);
    if (take > 0) {
      counts.set(d.value, (counts.get(d.value) ?? 0) + take);
      remaining -= take * d.value;
    }
  }

  return RUPIAH_DENOMINATIONS.map((denom) => ({
    denom,
    count: counts.get(denom.value) ?? 0,
  }));
}

const billTextureCache = new Map<number, THREE.CanvasTexture>();
const sideTextureCache = new Map<string, THREE.CanvasTexture>();

function drawGarudaEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number
) {
  ctx.save();
  // Wings
  ctx.fillStyle = '#d4af37';
  ctx.strokeStyle = '#6e4f12';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.55);
  ctx.lineTo(cx + r * 1.05, cy - r * 0.25);
  ctx.lineTo(cx + r * 0.72, cy + r * 0.65);
  ctx.lineTo(cx, cy + r * 0.95);
  ctx.lineTo(cx - r * 0.72, cy + r * 0.65);
  ctx.lineTo(cx - r * 1.05, cy - r * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Center shield
  ctx.fillStyle = '#9e1b22';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.34, cy - r * 0.28);
  ctx.lineTo(cx + r * 0.34, cy - r * 0.28);
  ctx.lineTo(cx + r * 0.28, cy + r * 0.36);
  ctx.lineTo(cx, cy + r * 0.56);
  ctx.lineTo(cx - r * 0.28, cy + r * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f2d58a';
  ctx.stroke();
  ctx.restore();
}

function drawHeroPortrait(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  darkColor: string,
  withPeci: boolean
) {
  ctx.save();
  // Suit & collar
  ctx.fillStyle = darkColor;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 72, 54, 42, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // White shirt V-neck & tie
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.moveTo(cx - 18, cy + 32);
  ctx.lineTo(cx + 18, cy + 32);
  ctx.lineTo(cx, cy + 68);
  ctx.closePath();
  ctx.fill();

  // Face oval
  ctx.fillStyle = '#f1d9c6';
  ctx.strokeStyle = darkColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 29, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Peci (for Soekarno & Hatta) or hair
  ctx.fillStyle = '#1f1712';
  if (withPeci) {
    ctx.beginPath();
    ctx.roundRect(cx - 28, cy - 36, 56, 22, [6, 6, 2, 2]);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(cx, cy - 22, 29, 14, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  // Subtle intaglio facial features
  ctx.strokeStyle = darkColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy - 2);
  ctx.lineTo(cx - 5, cy - 2);
  ctx.moveTo(cx + 5, cy - 2);
  ctx.lineTo(cx + 13, cy - 2);
  ctx.moveTo(cx - 6, cy + 16);
  ctx.lineTo(cx + 6, cy + 16);
  ctx.stroke();
  ctx.restore();
}

function drawNusantaraFlower(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  petalColor: string
) {
  ctx.save();
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((i * Math.PI * 2) / 5);
    ctx.fillStyle = petalColor;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.52, r * 0.3, r * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.24, 0, Math.PI * 2);
  ctx.fillStyle = '#eab308';
  ctx.fill();
  ctx.restore();
}

export function getRupiahBillTexture(
  denom: RupiahDenomination,
  maxAnisotropy = 16
): THREE.CanvasTexture {
  const cached = billTextureCache.get(denom.value);
  if (cached) {
    if (cached.anisotropy !== maxAnisotropy) {
      cached.anisotropy = maxAnisotropy;
      cached.needsUpdate = true;
    }
    return cached;
  }

  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Outer crisp banknote paper margin
  ctx.fillStyle = '#faf6ee';
  ctx.fillRect(0, 0, width, height);

  // Main banknote field with left watermark-window light gradient -> rich denom color
  const bgGrad = ctx.createLinearGradient(16, 0, width - 16, 0);
  bgGrad.addColorStop(0, denom.accentColor);
  bgGrad.addColorStop(0.28, denom.primaryLight);
  bgGrad.addColorStop(0.62, denom.primaryMid);
  bgGrad.addColorStop(1, denom.primaryDark);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(16, 16, width - 32, height - 32);

  // Guilloche security wave pattern across the entire note
  ctx.save();
  ctx.beginPath();
  ctx.rect(16, 16, width - 32, height - 32);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.22)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 18; row++) {
    const baseY = 24 + row * 28;
    ctx.beginPath();
    for (let x = 16; x <= width - 16; x += 16) {
      const y = baseY + Math.sin(x * 0.025 + row * 0.7) * 10;
      if (x === 16) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Subtle Archipelago map silhouette on right side
  ctx.fillStyle = 'rgba(255, 250, 240, 0.16)';
  ctx.beginPath();
  ctx.ellipse(735, 195, 58, 18, Math.PI / 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(815, 248, 52, 11, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(840, 175, 42, 36, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(905, 195, 18, 34, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(952, 225, 42, 20, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Tactile blind-code diagonal bars along left & right edges
  ctx.save();
  ctx.strokeStyle = denom.primaryDark;
  ctx.lineWidth = 5;
  for (let i = 0; i < 8; i++) {
    const y = 135 + i * 28;
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(36, y - 10);
    ctx.moveTo(width - 36, y - 10);
    ctx.lineTo(width - 16, y);
    ctx.stroke();
  }
  ctx.restore();

  // Vertical dashed gold-silver security thread
  ctx.save();
  for (let y = 24; y < height - 24; y += 34) {
    ctx.fillStyle = y % 68 === 0 ? '#e5c158' : '#cbd5e1';
    ctx.fillRect(344, y, 9, 22);
  }
  ctx.restore();

  // Left watermark oval window
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(175, 286, 86, 112, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 252, 246, 0.65)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(184, 145, 70, 0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Faint watermark silhouette inside oval
  ctx.fillStyle = 'rgba(140, 110, 95, 0.16)';
  ctx.beginPath();
  ctx.ellipse(175, 268, 28, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(175, 344, 48, 34, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Top-left nominal + Garuda Pancasila
  ctx.save();
  ctx.font = '900 58px Inter, Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#fffaf0';
  ctx.strokeText(denom.numericText, 56, 76);
  ctx.fillStyle = denom.primaryDark;
  ctx.fillText(denom.numericText, 56, 76);
  drawGarudaEmblem(ctx, 294, 76, 28);
  ctx.restore();

  // Bottom-left black serial number
  ctx.fillStyle = '#1f1712';
  ctx.font = '700 22px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(denom.serial, 58, height - 42);

  // Center header: NEGARA KESATUAN REPUBLIK INDONESIA
  ctx.fillStyle = '#fffaf0';
  ctx.font = '800 23px "Cinzel", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('NEGARA KESATUAN REPUBLIK INDONESIA', 562, 56);

  // Center engraved vignette frame for national heroes
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(540, 245, 165, 138, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 250, 240, 0.84)';
  ctx.fill();
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.clip();

  if (denom.isDualPortrait) {
    // Rp100.000 dual Soekarno & Hatta portrait
    drawHeroPortrait(ctx, 488, 224, denom.primaryDark, true);
    drawHeroPortrait(ctx, 592, 232, denom.primaryDark, true);
  } else {
    drawHeroPortrait(ctx, 540, 226, denom.primaryDark, false);
  }
  ctx.restore();

  // Hero names & stylized signatures below portrait
  ctx.fillStyle = '#fffaf0';
  ctx.font = '700 18px "Playfair Display", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(denom.heroLabel, 540, 405);

  ctx.strokeStyle = 'rgba(255, 250, 240, 0.78)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(430, 444);
  ctx.bezierCurveTo(455, 426, 475, 456, 505, 438);
  ctx.moveTo(575, 444);
  ctx.bezierCurveTo(600, 426, 620, 456, 650, 438);
  ctx.stroke();
  ctx.font = '600 12px Inter, sans-serif';
  ctx.fillStyle = 'rgba(255, 250, 240, 0.88)';
  ctx.fillText('GUBERNUR BANK INDONESIA', 468, 464);
  ctx.fillText('MENTERI KEUANGAN RI', 612, 464);

  // Right side: red serial, Nusantara flower, OVI emblem, large nominal + words
  ctx.fillStyle = '#fffaf0';
  ctx.font = '700 22px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(denom.serial, width - 56, 68);

  drawNusantaraFlower(ctx, 895, 198, 46, 'rgba(255, 245, 240, 0.88)');

  // OVI gold flower emblem
  drawNusantaraFlower(ctx, 765, 345, 24, '#e5c158');

  // Large bottom-right nominal & words
  ctx.textAlign = 'right';
  ctx.font = '900 72px Inter, Georgia, serif';
  ctx.lineWidth = 7;
  ctx.strokeStyle = denom.primaryDark;
  ctx.strokeText(denom.numericText, width - 54, height - 104);
  ctx.fillStyle = '#fffaf0';
  ctx.fillText(denom.numericText, width - 54, height - 104);

  ctx.fillStyle = '#fffaf0';
  ctx.font = '800 22px "Cinzel", Georgia, serif';
  ctx.fillText(denom.words, width - 54, height - 48);

  // Subtle inner gold border
  ctx.strokeStyle = 'rgba(242, 213, 138, 0.72)';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, width - 44, height - 44);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  billTextureCache.set(denom.value, texture);
  return texture;
}

function getBillSideTexture(
  color: string,
  maxAnisotropy = 16
): THREE.CanvasTexture {
  const cached = sideTextureCache.get(color);
  if (cached) {
    if (cached.anisotropy !== maxAnisotropy) {
      cached.anisotropy = maxAnisotropy;
      cached.needsUpdate = true;
    }
    return cached;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#efe5cf';
  ctx.fillRect(0, 0, 64, 128);

  for (let y = 0; y < 128; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? color : 'rgba(44, 34, 25, 0.22)';
    ctx.fillRect(0, y, 64, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  sideTextureCache.set(color, texture);
  return texture;
}

function AnimatedBillPile({
  denom,
  targetHeight,
  positionX,
  billWidth,
  billDepth,
  maxAniso,
}: {
  denom: RupiahDenomination;
  targetHeight: number;
  positionX: number;
  billWidth: number;
  billDepth: number;
  maxAniso: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const currentHeightRef = useRef(targetHeight);

  const materials = useMemo(() => {
    const topMat = new THREE.MeshStandardMaterial({
      map: getRupiahBillTexture(denom, maxAniso),
      roughness: 0.72,
      metalness: 0.02,
    });
    const sideMat = new THREE.MeshStandardMaterial({
      map: getBillSideTexture(denom.color, maxAniso),
      roughness: 0.8,
      metalness: 0.02,
    });
    return [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];
  }, [denom, maxAniso]);

  useFrame((_, delta) => {
    if (!meshRef.current) return;
    currentHeightRef.current = THREE.MathUtils.lerp(
      currentHeightRef.current,
      targetHeight,
      Math.min(1, delta * 9)
    );
    const h = currentHeightRef.current;
    meshRef.current.visible = h > 0.008;
    meshRef.current.scale.y = Math.max(0.01, h);
    meshRef.current.position.y = h / 2;
  });

  return (
    <mesh
      ref={meshRef}
      position={[positionX, targetHeight / 2, 0]}
      scale={[1, Math.max(0.01, targetHeight), 1]}
      material={materials}
      castShadow
      receiveShadow
    >
      <boxGeometry args={[billWidth, 1, billDepth]} />
    </mesh>
  );
}

interface RupiahStack3DProps {
  amount: number;
  position?: [number, number, number];
  scale?: number;
  compact?: boolean;
  fixedFull?: boolean;
}

export function RupiahStack3D({
  amount,
  position = [0, 0, 0],
  scale = 1,
  compact = false,
  fixedFull = false,
}: RupiahStack3DProps) {
  const { gl } = useThree();
  const maxAniso = gl.capabilities.getMaxAnisotropy();

  const stacks = useMemo(() => {
    if (fixedFull) {
      return RUPIAH_DENOMINATIONS.map((denom) => ({ denom, count: 16 }));
    }
    return splitToDenominations(amount);
  }, [amount, fixedFull]);

  // Exact 2:1 banknote aspect ratio matching 1024x512 CanvasTexture
  const billWidth = compact ? 0.58 : 0.88;
  const billDepth = compact ? 0.29 : 0.44;
  const spacing = compact ? 0.62 : 0.94;
  const startX = -((RUPIAH_DENOMINATIONS.length - 1) * spacing) / 2;

  return (
    <group position={position} scale={[scale, scale, scale]}>
      {stacks.map((stack, idx) => {
        const targetHeight = fixedFull
          ? 0.48
          : stack.count <= 0
            ? 0
            : Math.min(0.95, 0.04 + Math.min(stack.count, 24) * 0.036);

        return (
          <AnimatedBillPile
            key={stack.denom.value}
            denom={stack.denom}
            targetHeight={targetHeight}
            positionX={startX + idx * spacing}
            billWidth={billWidth}
            billDepth={billDepth}
            maxAniso={maxAniso}
          />
        );
      })}
    </group>
  );
}
