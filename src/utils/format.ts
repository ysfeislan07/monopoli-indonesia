export function formatRupiah(amount: number): string {
  const abs = Math.abs(amount);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return amount < 0 ? `-Rp${formatted}` : `Rp${formatted}`;
}

export function formatShortRupiah(amount: number): string {
  if (amount >= 1_000_000) {
    const jt = amount / 1_000_000;
    return `Rp${Number.isInteger(jt) ? jt : jt.toFixed(1)}jt`;
  }
  return `Rp${Math.round(amount / 1_000)}rb`;
}

export interface TileTransform {
  x: number;
  z: number;
  width: number;
  depth: number;
  rotationY: number; // orientation so strip faces inward toward center
  isCorner: boolean;
}

// Board dimensions:
// 9 regular tiles of width 1.0 + 2 corner tiles of width 1.5 = 12.0 total size.
// Coordinates range from -6.0 to +6.0 on both X and Z axes.
export const CORNER_SIZE = 1.5;
export const TILE_WIDTH = 1.0;
export const TILE_DEPTH = 1.5;
export const BOARD_SIZE = 9 * TILE_WIDTH + 2 * CORNER_SIZE; // 12.0

export function getTileTransform(index: number): TileTransform {
  const half = BOARD_SIZE / 2; // 6.0
  const edgeOffset = half - TILE_DEPTH / 2; // 5.25

  // Bottom row: 0 (bottom-right) to 9 (bottom-left neighbor)
  if (index === 0) {
    return { x: edgeOffset, z: edgeOffset, width: CORNER_SIZE, depth: CORNER_SIZE, rotationY: 0, isCorner: true };
  }
  if (index >= 1 && index <= 9) {
    // x goes from +4.0 down to -4.0
    const x = 4.0 - (index - 1) * TILE_WIDTH;
    return { x, z: edgeOffset, width: TILE_WIDTH, depth: TILE_DEPTH, rotationY: 0, isCorner: false };
  }
  // Left row: 10 (bottom-left) to 19
  if (index === 10) {
    return { x: -edgeOffset, z: edgeOffset, width: CORNER_SIZE, depth: CORNER_SIZE, rotationY: -Math.PI / 2, isCorner: true };
  }
  if (index >= 11 && index <= 19) {
    // z goes from +4.0 down to -4.0
    const z = 4.0 - (index - 11) * TILE_WIDTH;
    return { x: -edgeOffset, z, width: TILE_WIDTH, depth: TILE_DEPTH, rotationY: -Math.PI / 2, isCorner: false };
  }
  // Top row: 20 (top-left) to 29
  if (index === 20) {
    return { x: -edgeOffset, z: -edgeOffset, width: CORNER_SIZE, depth: CORNER_SIZE, rotationY: Math.PI, isCorner: true };
  }
  if (index >= 21 && index <= 29) {
    // x goes from -4.0 up to +4.0
    const x = -4.0 + (index - 21) * TILE_WIDTH;
    return { x, z: -edgeOffset, width: TILE_WIDTH, depth: TILE_DEPTH, rotationY: Math.PI, isCorner: false };
  }
  // Right row: 30 (top-right) to 39
  if (index === 30) {
    return { x: edgeOffset, z: -edgeOffset, width: CORNER_SIZE, depth: CORNER_SIZE, rotationY: Math.PI / 2, isCorner: true };
  }
  // 31..39: z goes from -4.0 up to +4.0
  const z = -4.0 + (index - 31) * TILE_WIDTH;
  return { x: edgeOffset, z, width: TILE_WIDTH, depth: TILE_DEPTH, rotationY: Math.PI / 2, isCorner: false };
}

export function getPawnOffset(playerIndex: number, totalPlayersOnTile: number): [number, number] {
  if (totalPlayersOnTile <= 1) return [0, 0];
  const offsets: [number, number][] = [
    [-0.24, -0.24],
    [0.24, -0.24],
    [-0.24, 0.24],
    [0.24, 0.24],
  ];
  return offsets[playerIndex % 4];
}
