import * as THREE from 'three';
import type { ColorGroup, TileData } from '../../types/game';
import { formatShortRupiah } from '../../utils/format';

const tileTextureCache = new Map<number, THREE.CanvasTexture>();
let centerTextureCache: THREE.CanvasTexture | null = null;
let woodTableTextureCache: THREE.CanvasTexture | null = null;
let woodBumpTextureCache: THREE.CanvasTexture | null = null;
let paperBumpTextureCache: THREE.CanvasTexture | null = null;

const GROUP_REGION_LABEL: Partial<Record<ColorGroup, string>> = {
  brown: 'ACEH',
  light_blue: 'SUMATRA',
  pink: 'JAWA BARAT & TENGAH',
  orange: 'JAWA TIMUR & SOLO',
  red: 'BALI & NTT',
  yellow: 'SULAWESI & KALIMANTAN',
  green: 'PAPUA & MALUKU',
  dark_blue: 'IBU KOTA',
};

const COASTAL_TILE_IDS = new Set([1, 3, 21, 24, 26, 32, 34]);
const MOUNTAIN_TILE_IDS = new Set([8, 11, 14, 18, 19, 23, 27, 31]);

export function getWoodTableTexture(maxAnisotropy = 16): THREE.CanvasTexture {
  if (woodTableTextureCache) {
    if (woodTableTextureCache.anisotropy !== maxAnisotropy) {
      woodTableTextureCache.anisotropy = maxAnisotropy;
      woodTableTextureCache.needsUpdate = true;
    }
    return woodTableTextureCache;
  }

  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#422d1e');
  grad.addColorStop(0.5, '#543926');
  grad.addColorStop(1, '#362418');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i++) {
    const y = (i / 240) * size;
    ctx.strokeStyle =
      i % 3 === 0 ? 'rgba(20, 11, 6, 0.18)' : 'rgba(150, 110, 74, 0.09)';
    ctx.lineWidth = 2 + (i % 6);
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= size; x += 64) {
      const wave = Math.sin(x * 0.005 + i * 0.35) * 10;
      ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  // Plank seams with subtle bevel highlight
  for (let p = 1; p < 4; p++) {
    const py = (p * size) / 4;
    ctx.strokeStyle = 'rgba(16, 9, 4, 0.36)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(size, py);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(180, 138, 96, 0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, py + 4);
    ctx.lineTo(size, py + 4);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  woodTableTextureCache = texture;
  return texture;
}

export function getWoodBumpTexture(maxAnisotropy = 16): THREE.CanvasTexture {
  if (woodBumpTextureCache) {
    if (woodBumpTextureCache.anisotropy !== maxAnisotropy) {
      woodBumpTextureCache.anisotropy = maxAnisotropy;
      woodBumpTextureCache.needsUpdate = true;
    }
    return woodBumpTextureCache;
  }

  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 180; i++) {
    const y = (i / 180) * size;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(40,40,40,0.22)' : 'rgba(220,220,220,0.16)';
    ctx.lineWidth = 2 + (i % 4);
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= size; x += 64) {
      const wave = Math.sin(x * 0.008 + i * 0.35) * 6;
      ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(15, 15, 15, 0.7)';
  ctx.lineWidth = 4;
  for (let p = 1; p < 4; p++) {
    const py = (p * size) / 4;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(size, py);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  woodBumpTextureCache = texture;
  return texture;
}

export function getPaperBumpTexture(maxAnisotropy = 16): THREE.CanvasTexture {
  if (paperBumpTextureCache) {
    if (paperBumpTextureCache.anisotropy !== maxAnisotropy) {
      paperBumpTextureCache.anisotropy = maxAnisotropy;
      paperBumpTextureCache.needsUpdate = true;
    }
    return paperBumpTextureCache;
  }

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(220, 220, 220, 0.25)';
  ctx.lineWidth = 1;
  for (let i = 0; i < size; i += 4) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }

  let s = 1337;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = 0; i < 900; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(45,45,45,0.22)' : 'rgba(235,235,235,0.22)';
    ctx.fillRect(x, y, 2, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 6);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  paperBumpTextureCache = texture;
  return texture;
}

function drawPaperGrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  seed: number
) {
  ctx.save();

  // Subtle linen cross-hatch fibers
  ctx.strokeStyle = 'rgba(92, 72, 53, 0.035)';
  ctx.lineWidth = 1;
  for (let y = 0; y < height; y += 12) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  for (let x = 0; x < width; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  // Subtle retro halftone dot matrix
  ctx.fillStyle = 'rgba(92, 72, 53, 0.055)';
  const dotStep = 24;
  for (let y = 12; y < height; y += dotStep) {
    const offsetX = (Math.floor(y / dotStep) % 2) * (dotStep / 2);
    for (let x = 12 + offsetX; x < width; x += dotStep) {
      ctx.beginPath();
      ctx.arc(x, y, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Deterministic subtle parchment speckles
  let s = (seed + 1) * 9301 + 49297;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = 0; i < 220; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const r = 1 + rand() * 2;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(120, 95, 65, 0.06)' : 'rgba(255, 250, 240, 0.09)';
    ctx.fillRect(x, y, r, r);
  }
  ctx.restore();
}

function drawArtDecoCorners(
  ctx: CanvasRenderingContext2D,
  left: number,
  top: number,
  right: number,
  bottom: number
) {
  ctx.save();
  const len = 26;
  const inner = 10;
  const corners = [
    [left, top, 1, 1],
    [right, top, -1, 1],
    [left, bottom, 1, -1],
    [right, bottom, -1, -1],
  ] as const;

  for (const [cx, cy, sx, sy] of corners) {
    ctx.strokeStyle = '#2c2219';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx + sx * inner, cy + sy * (inner + len));
    ctx.lineTo(cx + sx * inner, cy + sy * inner);
    ctx.lineTo(cx + sx * (inner + len), cy + sy * inner);
    ctx.stroke();

    ctx.fillStyle = '#b89146';
    ctx.fillRect(cx + sx * 6 - 4, cy + sy * 6 - 4, 8, 8);
  }
  ctx.restore();
}

function drawKawungMotif(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number
) {
  const offsets = [
    [0, -r],
    [r, 0],
    [0, r],
    [-r, 0],
  ];
  for (const [dx, dy] of offsets) {
    ctx.beginPath();
    ctx.ellipse(
      cx + dx * 0.65,
      cy + dy * 0.65,
      dx === 0 ? r * 0.34 : r * 0.52,
      dy === 0 ? r * 0.34 : r * 0.52,
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

function drawTileWatermark(
  ctx: CanvasRenderingContext2D,
  tile: TileData,
  width: number,
  centerY: number
) {
  ctx.save();
  const cx = width / 2;

  if (tile.type === 'property') {
    // Vintage travel-poster sunburst rays (12 rays from lower center)
    const sunY = centerY + 62;
    ctx.save();
    ctx.beginPath();
    ctx.rect(36, centerY - 125, width - 72, 215);
    ctx.clip();

    for (let i = 0; i < 12; i++) {
      const a1 = -Math.PI + (i * Math.PI) / 12;
      const a2 = a1 + Math.PI / 24;
      ctx.fillStyle = 'rgba(184, 145, 70, 0.16)';
      ctx.beginPath();
      ctx.moveTo(cx, sunY);
      ctx.lineTo(cx + Math.cos(a1) * 260, sunY + Math.sin(a1) * 260);
      ctx.lineTo(cx + Math.cos(a2) * 260, sunY + Math.sin(a2) * 260);
      ctx.closePath();
      ctx.fill();
    }

    if (COASTAL_TILE_IDS.has(tile.id)) {
      // Layered sea waves + sailboat / island silhouette
      ctx.fillStyle = 'rgba(26, 82, 136, 0.18)';
      ctx.beginPath();
      ctx.moveTo(46, sunY + 12);
      ctx.quadraticCurveTo(110, sunY - 8, 175, sunY + 12);
      ctx.quadraticCurveTo(256, sunY + 32, 336, sunY + 10);
      ctx.quadraticCurveTo(400, sunY - 8, 466, sunY + 12);
      ctx.lineTo(466, sunY + 55);
      ctx.lineTo(46, sunY + 55);
      ctx.closePath();
      ctx.fill();

      // Sailboat silhouette
      ctx.fillStyle = 'rgba(44, 34, 25, 0.15)';
      ctx.beginPath();
      ctx.moveTo(cx - 46, sunY - 2);
      ctx.lineTo(cx + 46, sunY - 2);
      ctx.lineTo(cx + 32, sunY + 16);
      ctx.lineTo(cx - 32, sunY + 16);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx - 4, sunY - 78);
      ctx.lineTo(cx + 34, sunY - 8);
      ctx.lineTo(cx - 4, sunY - 8);
      ctx.closePath();
      ctx.fill();
    } else if (MOUNTAIN_TILE_IDS.has(tile.id)) {
      // Mountain peaks + traditional Nusantara roof silhouette
      ctx.fillStyle = 'rgba(27, 94, 63, 0.17)';
      ctx.beginPath();
      ctx.moveTo(46, sunY + 40);
      ctx.lineTo(136, sunY - 58);
      ctx.lineTo(222, sunY + 8);
      ctx.lineTo(318, sunY - 78);
      ctx.lineTo(466, sunY + 40);
      ctx.closePath();
      ctx.fill();

      // Traditional pointed roof
      ctx.fillStyle = 'rgba(44, 34, 25, 0.15)';
      ctx.beginPath();
      ctx.moveTo(cx - 56, sunY + 26);
      ctx.lineTo(cx - 44, sunY - 12);
      ctx.quadraticCurveTo(cx, sunY + 4, cx + 44, sunY - 12);
      ctx.lineTo(cx + 56, sunY + 26);
      ctx.closePath();
      ctx.fill();
    } else {
      // Metropolitan skyline silhouette
      ctx.fillStyle = 'rgba(44, 34, 25, 0.15)';
      const baseY = sunY + 42;
      const bars = [
        [62, 34, 58],
        [102, 42, 92],
        [150, 32, 68],
        [188, 50, 118],
        [244, 38, 86],
        [288, 54, 108],
        [348, 40, 74],
        [394, 46, 56],
      ];
      for (const [x, w, h] of bars) {
        ctx.fillRect(x, baseY - h, w, h);
      }
    }
    ctx.restore();
    ctx.restore();
    return;
  }

  // Retro badge / emblem for non-property regular tiles
  const cy = centerY + 10;

  if (tile.type === 'chance') {
    // Classic dashed gold ring + bold serif '?' with offset shadow
    ctx.strokeStyle = 'rgba(184, 145, 70, 0.55)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(cx, cy, 86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '900 132px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Offset drop-shadow
    ctx.fillStyle = 'rgba(44, 34, 25, 0.22)';
    ctx.fillText('?', cx + 7, cy + 12);
    ctx.fillStyle = 'rgba(200, 82, 22, 0.34)';
    ctx.fillText('?', cx, cy + 5);
    ctx.restore();
    return;
  }

  ctx.strokeStyle = 'rgba(184, 145, 70, 0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 86, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(44, 34, 25, 0.16)';
  ctx.strokeStyle = 'rgba(44, 34, 25, 0.24)';
  ctx.lineWidth = 6;

  if (tile.type === 'station') {
    if (tile.name.includes('Bandara')) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 56);
      ctx.lineTo(cx + 12, cy - 12);
      ctx.lineTo(cx + 58, cy + 8);
      ctx.lineTo(cx + 58, cy + 20);
      ctx.lineTo(cx + 12, cy + 10);
      ctx.lineTo(cx + 10, cy + 40);
      ctx.lineTo(cx + 26, cy + 50);
      ctx.lineTo(cx + 26, cy + 58);
      ctx.lineTo(cx, cy + 50);
      ctx.lineTo(cx - 26, cy + 58);
      ctx.lineTo(cx - 26, cy + 50);
      ctx.lineTo(cx - 10, cy + 40);
      ctx.lineTo(cx - 12, cy + 10);
      ctx.lineTo(cx - 58, cy + 20);
      ctx.lineTo(cx - 58, cy + 8);
      ctx.lineTo(cx - 12, cy - 12);
      ctx.closePath();
      ctx.fill();
    } else if (tile.name.includes('Pelabuhan')) {
      ctx.beginPath();
      ctx.arc(cx, cy - 38, 12, 0, Math.PI * 2);
      ctx.moveTo(cx, cy - 26);
      ctx.lineTo(cx, cy + 46);
      ctx.moveTo(cx - 32, cy - 10);
      ctx.lineTo(cx + 32, cy - 10);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy + 12, 40, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    } else {
      // Classic locomotive wheel + railway tracks
      ctx.beginPath();
      ctx.arc(cx, cy, 42, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * 42, cy + Math.sin(a) * 42);
        ctx.stroke();
      }
    }
  } else if (tile.type === 'utility') {
    if (tile.shortName === 'PLN') {
      ctx.beginPath();
      ctx.moveTo(cx + 12, cy - 56);
      ctx.lineTo(cx - 28, cy + 4);
      ctx.lineTo(cx + 2, cy + 4);
      ctx.lineTo(cx - 14, cy + 56);
      ctx.lineTo(cx + 30, cy - 6);
      ctx.lineTo(cx, cy - 6);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 54);
      ctx.bezierCurveTo(cx + 44, cy, cx + 44, cy + 48, cx, cy + 52);
      ctx.bezierCurveTo(cx - 44, cy + 48, cx - 44, cy, cx, cy - 54);
      ctx.fill();
    }
  } else if (tile.type === 'tax') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 46);
    ctx.lineTo(cx, cy + 44);
    ctx.moveTo(cx - 46, cy - 22);
    ctx.lineTo(cx + 46, cy - 22);
    ctx.moveTo(cx - 28, cy + 44);
    ctx.lineTo(cx + 28, cy + 44);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - 40, cy + 4, 18, 0, Math.PI);
    ctx.arc(cx + 40, cy + 4, 18, 0, Math.PI);
    ctx.stroke();
  } else if (tile.type === 'community') {
    // Classic envelope with red wax seal
    ctx.strokeRect(cx - 50, cy - 30, 100, 62);
    ctx.beginPath();
    ctx.moveTo(cx - 50, cy - 30);
    ctx.lineTo(cx, cy + 8);
    ctx.lineTo(cx + 50, cy - 30);
    ctx.stroke();
    ctx.fillStyle = 'rgba(158, 27, 34, 0.32)';
    ctx.beginPath();
    ctx.arc(cx, cy + 8, 13, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function getTileTexture(
  tile: TileData,
  isCorner: boolean,
  maxAnisotropy = 16
): THREE.CanvasTexture {
  const cached = tileTextureCache.get(tile.id);
  if (cached) {
    if (cached.anisotropy !== maxAnisotropy) {
      cached.anisotropy = maxAnisotropy;
      cached.needsUpdate = true;
    }
    return cached;
  }

  // Logical coordinate system preserved 100%, rendered at 2x / high-DPI pixel density
  const width = isCorner ? 768 : 512;
  const height = 768;
  const pixelWidth = 1024;
  const pixelHeight = isCorner ? 1024 : 1536;
  const scaleX = pixelWidth / width;
  const scaleY = pixelHeight / height;

  const canvas = document.createElement('canvas');
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scaleX, scaleY);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Warm aged parchment base (richer vintage ivory, darker on corners)
  const bgGrad = ctx.createRadialGradient(
    width / 2,
    height / 2,
    width * 0.1,
    width / 2,
    height / 2,
    height * 0.72
  );
  bgGrad.addColorStop(0, isCorner ? '#e6d7b8' : '#efe6d2');
  bgGrad.addColorStop(1, isCorner ? '#d4c09a' : '#dfd1b3');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  drawPaperGrain(ctx, width, height, tile.id);

  // Double collector border (espresso + antique brass)
  ctx.strokeStyle = '#2c2219';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, width - 14, height - 14);

  ctx.strokeStyle = '#b89146';
  ctx.lineWidth = 5;
  ctx.strokeRect(22, 22, width - 44, height - 44);

  drawArtDecoCorners(ctx, 26, 26, width - 26, height - 26);

  if (isCorner) {
    if (tile.type === 'start') {
      ctx.fillStyle = '#9e1b22';
      ctx.fillRect(36, 36, width - 72, 134);
      ctx.strokeStyle = '#f2d58a';
      ctx.lineWidth = 4;
      ctx.strokeRect(46, 46, width - 92, 114);

      ctx.fillStyle = '#fffaf0';
      ctx.font = '900 72px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('MULAI', width / 2, 104);

      // Bold classic red directional arrow
      ctx.fillStyle = '#9e1b22';
      ctx.beginPath();
      ctx.moveTo(136, 380);
      ctx.lineTo(295, 275);
      ctx.lineTo(295, 334);
      ctx.lineTo(615, 334);
      ctx.lineTo(615, 426);
      ctx.lineTo(295, 426);
      ctx.lineTo(295, 485);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#2c2219';
      ctx.lineWidth = 7;
      ctx.stroke();

      ctx.fillStyle = '#fffaf0';
      ctx.font = '900 54px "Cinzel", Georgia, serif';
      ctx.fillText('GO', 420, 382);

      ctx.fillStyle = '#2c2219';
      ctx.font = '800 46px "Playfair Display", Georgia, serif';
      ctx.fillText('Bonus Rp200rb', width / 2, 608);
    } else if (tile.type === 'jail') {
      // Centered classic orange header
      ctx.fillStyle = '#c85216';
      ctx.fillRect(36, 36, width - 72, 134);
      ctx.strokeStyle = '#f2d58a';
      ctx.lineWidth = 4;
      ctx.strokeRect(46, 46, width - 92, 114);

      ctx.fillStyle = '#fffaf0';
      ctx.font = '900 62px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PENJARA', width / 2, 104);

      // Centered prison cell icon with symmetric iron bars
      const cellSize = 270;
      const cellX = width / 2 - cellSize / 2;
      const cellY = 236;
      ctx.fillStyle = '#c85216';
      ctx.fillRect(cellX, cellY, cellSize, cellSize);
      ctx.strokeStyle = '#2c2219';
      ctx.lineWidth = 8;
      ctx.strokeRect(cellX, cellY, cellSize, cellSize);

      ctx.strokeStyle = '#f2d58a';
      ctx.lineWidth = 4;
      ctx.strokeRect(cellX + 12, cellY + 12, cellSize - 24, cellSize - 24);

      ctx.fillStyle = '#2c2219';
      for (const offset of [-92, -46, 0, 46, 92]) {
        ctx.fillRect(width / 2 + offset - 8, cellY + 8, 16, cellSize - 16);
      }
      ctx.fillRect(cellX + 8, cellY + 84, cellSize - 16, 14);
      ctx.fillRect(cellX + 8, cellY + 178, cellSize - 16, 14);

      ctx.fillStyle = '#2c2219';
      ctx.font = '800 44px "Playfair Display", Georgia, serif';
      ctx.fillText('HANYA LEWAT', width / 2, 616);
    } else if (tile.type === 'free_parking') {
      ctx.fillStyle = '#1b5e3f';
      ctx.fillRect(36, 36, width - 72, 134);
      ctx.strokeStyle = '#f2d58a';
      ctx.lineWidth = 4;
      ctx.strokeRect(46, 46, width - 92, 114);

      ctx.fillStyle = '#fffaf0';
      ctx.font = '900 54px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PARKIR BEBAS', width / 2, 104);

      // Classic framed P sign
      ctx.fillStyle = '#1b5e3f';
      ctx.strokeStyle = '#2c2219';
      ctx.lineWidth = 8;
      ctx.fillRect(width / 2 - 125, 250, 250, 250);
      ctx.strokeRect(width / 2 - 125, 250, 250, 250);
      ctx.strokeStyle = '#f2d58a';
      ctx.lineWidth = 5;
      ctx.strokeRect(width / 2 - 107, 268, 214, 214);

      ctx.fillStyle = '#fffaf0';
      ctx.font = '900 156px "Cinzel", Georgia, serif';
      ctx.fillText('P', width / 2, 382);

      ctx.fillStyle = '#2c2219';
      ctx.font = '800 44px "Playfair Display", Georgia, serif';
      ctx.fillText('Santai Sejenak', width / 2, 616);
    } else {
      // MASUK PENJARA: diagonal caution stripes + bold STOP emblem
      ctx.save();
      ctx.beginPath();
      ctx.rect(36, 36, width - 72, 134);
      ctx.clip();
      ctx.fillStyle = '#9e1b22';
      ctx.fillRect(36, 36, width - 72, 134);
      ctx.fillStyle = 'rgba(242, 213, 138, 0.25)';
      for (let sx = -100; sx < width + 100; sx += 70) {
        ctx.beginPath();
        ctx.moveTo(sx, 36);
        ctx.lineTo(sx + 34, 36);
        ctx.lineTo(sx - 16, 170);
        ctx.lineTo(sx - 50, 170);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      ctx.fillStyle = '#fffaf0';
      ctx.font = '900 56px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('KE PENJARA', width / 2, 104);

      // Octagonal STOP badge
      ctx.beginPath();
      const octR = 132;
      for (let i = 0; i < 8; i++) {
        const a = Math.PI / 8 + (i * Math.PI) / 4;
        const px = width / 2 + Math.cos(a) * octR;
        const py = 382 + Math.sin(a) * octR;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = '#9e1b22';
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#f2d58a';
      ctx.stroke();

      ctx.fillStyle = '#fffaf0';
      ctx.font = '900 66px "Cinzel", Georgia, serif';
      ctx.fillText('STOP', width / 2, 386);

      ctx.fillStyle = '#2c2219';
      ctx.font = '800 42px "Playfair Display", Georgia, serif';
      ctx.fillText('Langsung Ditahan', width / 2, 616);
    }
  } else {
    // Regular tile: textured color strip with diagonal pattern + gold pinstripe + region label
    const stripHeight = 164;
    ctx.save();
    ctx.beginPath();
    ctx.rect(26, 26, width - 52, stripHeight);
    ctx.clip();

    ctx.fillStyle = tile.color;
    ctx.fillRect(26, 26, width - 52, stripHeight);

    ctx.strokeStyle = 'rgba(255, 250, 240, 0.14)';
    ctx.lineWidth = 3;
    for (let sx = -stripHeight; sx < width + stripHeight; sx += 24) {
      ctx.beginPath();
      ctx.moveTo(sx, 26);
      ctx.lineTo(sx + stripHeight, 26 + stripHeight);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(242, 213, 138, 0.8)';
    ctx.lineWidth = 4;
    ctx.strokeRect(34, 34, width - 68, stripHeight - 16);

    ctx.fillStyle = '#2c2219';
    ctx.fillRect(22, 26 + stripHeight, width - 44, 7);

    // Subtle inner antique brass frame around tile body
    ctx.strokeStyle = 'rgba(158, 122, 56, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(
      32,
      26 + stripHeight + 12,
      width - 64,
      height - (26 + stripHeight + 44)
    );

    // Region / Category label inside strip
    ctx.fillStyle = '#fffaf0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const titleStartY = 26 + stripHeight + 90;
    if (tile.type === 'property') {
      const region = GROUP_REGION_LABEL[tile.group] ?? 'NUSANTARA';
      ctx.font = '800 26px "Cinzel", Georgia, serif';
      ctx.fillText(region, width / 2, 26 + stripHeight / 2);
    } else {
      ctx.font = '800 30px "Cinzel", Georgia, serif';
      const label =
        tile.type === 'station'
          ? 'TRANSPORTASI'
          : tile.type === 'utility'
            ? 'UTILITAS'
            : tile.type === 'chance'
              ? 'KESEMPATAN'
              : tile.type === 'community'
                ? 'DANA UMUM'
                : 'PAJAK';
      ctx.fillText(label, width / 2, 26 + stripHeight / 2);
    }

    // Retro illustration watermark in lower-middle space (no 3D landmark blocking it!)
    drawTileWatermark(ctx, tile, width, 465);

    // Large classic serif city name
    ctx.fillStyle = '#1f1712';
    let fontSize = 68;
    ctx.font = `900 ${fontSize}px "Playfair Display", Georgia, serif`;
    let lines = wrapText(ctx, tile.shortName, width - 68);

    while (
      fontSize > 44 &&
      (lines.length > 2 ||
        lines.some((line) => ctx.measureText(line).width > width - 64))
    ) {
      fontSize -= 4;
      ctx.font = `900 ${fontSize}px "Playfair Display", Georgia, serif`;
      lines = wrapText(ctx, tile.shortName, width - 68);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lineHeight = fontSize + 10;
    lines.forEach((line, i) => {
      ctx.fillText(line, width / 2, titleStartY + i * lineHeight);
    });

    // Brass-bordered price plaque neatly at bottom of tile
    const bottomText = tile.price
      ? formatShortRupiah(tile.price)
      : tile.taxAmount
        ? `-${formatShortRupiah(tile.taxAmount)}`
        : tile.subtitle ?? '';

    if (bottomText) {
      const priceY = height - 104;
      const pillW = Math.min(width - 96, 300);
      const pillX = (width - pillW) / 2;

      ctx.fillStyle = '#e8dac0';
      ctx.fillRect(pillX, priceY - 36, pillW, 70);
      ctx.strokeStyle = '#b89146';
      ctx.lineWidth = 4;
      ctx.strokeRect(pillX, priceY - 36, pillW, 70);

      ctx.fillStyle = '#2c2219';
      ctx.font = '800 46px Inter, Georgia, serif';
      ctx.fillText(bottomText, width / 2, priceY);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  tileTextureCache.set(tile.id, texture);
  return texture;
}

export function getCenterBoardTexture(
  maxAnisotropy = 16,
  maxTextureSize = 2048
): THREE.CanvasTexture {
  if (centerTextureCache) {
    if (centerTextureCache.anisotropy !== maxAnisotropy) {
      centerTextureCache.anisotropy = maxAnisotropy;
      centerTextureCache.needsUpdate = true;
    }
    return centerTextureCache;
  }

  // Collector's Edition Center Board CanvasTexture (4096x4096 when GPU supports it, else 2048x2048)
  const size = 2048;
  const pixelSize = maxTextureSize >= 4096 ? 4096 : 2048;
  const scale = pixelSize / size;

  const canvas = document.createElement('canvas');
  canvas.width = pixelSize;
  canvas.height = pixelSize;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Vintage mint/sage parchment base with soft edge vignette
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    180,
    size / 2,
    size / 2,
    size * 0.72
  );
  grad.addColorStop(0, '#cfe3d2');
  grad.addColorStop(0.75, '#c1d9c6');
  grad.addColorStop(1, '#b8d1bd');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Soft outer vignette for depth
  const vignette = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.34,
    size / 2,
    size / 2,
    size * 0.72
  );
  vignette.addColorStop(0, 'rgba(44, 34, 25, 0)');
  vignette.addColorStop(1, 'rgba(44, 34, 25, 0.22)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, size, size);

  drawPaperGrain(ctx, size, size, 99);

  // Nusantara Batik Kawung watermark along inner border (clearly visible)
  ctx.save();
  ctx.strokeStyle = 'rgba(139, 105, 52, 0.22)';
  ctx.fillStyle = 'rgba(139, 105, 52, 0.18)';
  ctx.lineWidth = 3;
  const step = 96;
  for (let x = 140; x <= size - 140; x += step) {
    drawKawungMotif(ctx, x, 132, 30);
    drawKawungMotif(ctx, x, size - 132, 30);
  }
  for (let y = 228; y <= size - 228; y += step) {
    drawKawungMotif(ctx, 132, y, 30);
    drawKawungMotif(ctx, size - 132, y, 30);
  }
  ctx.restore();

  // Mega Mendung cloud ornament in the 4 inner corners
  const drawMegaMendungCorner = (cx: number, cy: number, sx: number, sy: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    ctx.strokeStyle = 'rgba(27, 94, 63, 0.22)';
    ctx.fillStyle = 'rgba(184, 145, 70, 0.14)';
    ctx.lineWidth = 4;
    for (let layer = 0; layer < 3; layer++) {
      const r = 48 + layer * 32;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 0.5);
      ctx.arc(r * 0.45, 0, r * 0.35, Math.PI * 0.5, Math.PI * 1.15);
      ctx.stroke();
      if (layer === 0) ctx.fill();
    }
    ctx.restore();
  };
  drawMegaMendungCorner(115, 115, 1, 1);
  drawMegaMendungCorner(size - 115, 115, -1, 1);
  drawMegaMendungCorner(115, size - 115, 1, -1);
  drawMegaMendungCorner(size - 115, size - 115, -1, -1);

  // Art-Deco gold L-frames at 4 inner corners
  ctx.save();
  ctx.strokeStyle = '#b89146';
  ctx.lineWidth = 5;
  const cornerLen = 140;
  const cOff = 104;
  const decoCorners = [
    [cOff, cOff, 1, 1],
    [size - cOff, cOff, -1, 1],
    [cOff, size - cOff, 1, -1],
    [size - cOff, size - cOff, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of decoCorners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * cornerLen);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * cornerLen, cy);
    ctx.stroke();
    ctx.fillStyle = 'rgba(242, 213, 138, 0.65)';
    ctx.fillRect(cx - 8, cy - 8, 16, 16);
  }
  ctx.restore();

  // Mini Inner Ring-Road (Aspal + Trotoar + Marka Putih)
  ctx.save();
  const roadMargin = 208;
  const roadSize = size - roadMargin * 2;
  ctx.strokeStyle = '#c8bea8';
  ctx.lineWidth = 74;
  ctx.strokeRect(roadMargin, roadMargin, roadSize, roadSize);
  ctx.strokeStyle = '#3d3935';
  ctx.lineWidth = 52;
  ctx.strokeRect(roadMargin, roadMargin, roadSize, roadSize);
  ctx.strokeStyle = 'rgba(250, 243, 228, 0.72)';
  ctx.lineWidth = 5;
  ctx.setLineDash([28, 24]);
  ctx.strokeRect(roadMargin, roadMargin, roadSize, roadSize);
  ctx.setLineDash([]);
  ctx.restore();

  // Classic Double Outer Frame + Brass Corner Medallions
  ctx.strokeStyle = '#3b2a1a';
  ctx.lineWidth = 14;
  ctx.strokeRect(36, 36, size - 72, size - 72);

  ctx.strokeStyle = '#b89146';
  ctx.lineWidth = 10;
  ctx.strokeRect(64, 64, size - 128, size - 128);

  const cornerPts = [
    [64, 64],
    [size - 116, 64],
    [64, size - 116],
    [size - 116, size - 116],
  ];
  for (const [cx, cy] of cornerPts) {
    ctx.fillStyle = '#b89146';
    ctx.fillRect(cx, cy, 52, 52);
    ctx.strokeStyle = '#3b2a1a';
    ctx.lineWidth = 4;
    ctx.strokeRect(cx + 8, cy + 8, 36, 36);
  }

  // Classic Vintage Compass Rose + Minimalist Indonesia Archipelago Silhouette
  ctx.save();
  ctx.translate(size / 2, size / 2);

  ctx.strokeStyle = 'rgba(162, 120, 46, 0.36)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 440, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(162, 120, 46, 0.24)';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 12]);
  ctx.beginPath();
  ctx.arc(0, 0, 412, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    const len = i % 2 === 0 ? 430 : 300;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(162, 120, 46, 0.30)' : 'rgba(27, 94, 63, 0.24)';
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.lineTo(28, 0);
    ctx.lineTo(-28, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Cardinal direction letters (U, T, S, B)
  ctx.fillStyle = 'rgba(120, 86, 32, 0.45)';
  ctx.font = '900 38px "Cinzel", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('U', 0, -474);
  ctx.fillText('S', 0, 476);
  ctx.fillText('T', 476, 0);
  ctx.fillText('B', -476, 0);

  // Abstract Nusantara Archipelago islands behind the banner
  ctx.fillStyle = 'rgba(27, 94, 63, 0.26)';
  ctx.strokeStyle = 'rgba(162, 120, 46, 0.35)';
  ctx.lineWidth = 3;
  const islands: Array<[number, number, number, number, number]> = [
    [-310, -20, 120, 38, Math.PI / 4],
    [-110, 125, 118, 22, 0.08],
    [-20, -55, 92, 82, -0.15],
    [135, -18, 34, 72, 0.25],
    [85, 145, 86, 14, 0.05],
    [335, 35, 112, 52, 0.2],
  ];
  for (const [ix, iy, rx, ry, rot] of islands) {
    ctx.beginPath();
    ctx.ellipse(ix, iy, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Dedicated Dashed-Gold Card Deck Slots (aligned with 3D CardDecks3D)
  const drawCardSlot = (
    cx: number,
    cy: number,
    accent: string,
    tint: string,
    title: string,
    edgeLabel: string
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = tint;
    ctx.fillRect(-254, -162, 508, 324);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 10;
    ctx.strokeRect(-254, -162, 508, 324);
    ctx.strokeStyle = '#b89146';
    ctx.lineWidth = 6;
    ctx.setLineDash([18, 12]);
    ctx.strokeRect(-228, -136, 456, 272);
    ctx.setLineDash([]);

    // Gold corner squares
    ctx.fillStyle = '#b89146';
    for (const [kx, ky] of [
      [-254, -162],
      [238, -162],
      [-254, 146],
      [238, 146],
    ]) {
      ctx.fillRect(kx, ky, 16, 16);
    }

    ctx.fillStyle = accent;
    ctx.font = '900 46px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 0, 0);

    ctx.fillStyle = 'rgba(44, 34, 25, 0.72)';
    ctx.font = '800 18px "Inter", system-ui, sans-serif';
    ctx.fillText(edgeLabel, 0, -184);
    ctx.restore();
  };

  drawCardSlot(
    460,
    460,
    '#1a5288',
    'rgba(26, 82, 136, 0.16)',
    'DANA UMUM',
    'KARTU DANA UMUM'
  );
  drawCardSlot(
    size - 460,
    size - 460,
    '#c85216',
    'rgba(200, 82, 22, 0.16)',
    'KESEMPATAN',
    'KARTU KESEMPATAN'
  );

  // Iconic Diagonal Crimson & Gold "MONOPOLI INDONESIA" Center Banner
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(-Math.PI / 4);

  ctx.fillStyle = 'rgba(20, 12, 6, 0.25)';
  ctx.fillRect(-588, -136, 1200, 296);

  ctx.fillStyle = '#2c2219';
  ctx.fillRect(-596, -148, 1192, 296);

  ctx.fillStyle = '#9e1b22';
  ctx.fillRect(-580, -132, 1160, 264);

  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 10;
  ctx.strokeRect(-552, -108, 1104, 216);

  ctx.fillStyle = '#fffaf0';
  ctx.font = '900 102px "Cinzel", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MONOPOLI', 0, -28);

  ctx.fillStyle = '#f2d58a';
  ctx.font = '800 48px "Cinzel", Georgia, serif';
  ctx.fillText('INDONESIA', 0, 58);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  centerTextureCache = texture;
  return texture;
}
