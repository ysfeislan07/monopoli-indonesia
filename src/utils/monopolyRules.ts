import { BOARD_TILES } from '../data/boardData';
import type {
  ColorGroup,
  GlobalNewsEvent,
  PropertyState,
  TileData,
} from '../types/game';

export function getMortgageValue(tile: TileData): number {
  return Math.round((tile.price ?? 0) * 0.5);
}

export function getUnmortgageCost(tile: TileData): number {
  return Math.round(getMortgageValue(tile) * 1.1);
}

export function getSellHouseValue(tile: TileData): number {
  return Math.round((tile.houseCost ?? 0) * 0.5);
}

export function hasColorMonopoly(
  group: ColorGroup,
  ownerId: number,
  properties: Record<number, PropertyState>
): boolean {
  const groupTiles = BOARD_TILES.filter(
    (t) => t.type === 'property' && t.group === group
  );
  if (groupTiles.length === 0) return false;
  return groupTiles.every((t) => properties[t.id]?.ownerId === ownerId);
}

export function hasActiveColorMonopoly(
  group: ColorGroup,
  ownerId: number,
  properties: Record<number, PropertyState>
): boolean {
  const groupTiles = BOARD_TILES.filter(
    (t) => t.type === 'property' && t.group === group
  );
  if (groupTiles.length === 0) return false;
  return groupTiles.every((t) => {
    const p = properties[t.id];
    return p?.ownerId === ownerId && !p.mortgaged;
  });
}

export function countPlayerMonopolies(
  playerId: number,
  properties: Record<number, PropertyState>
): number {
  const groups = new Set<ColorGroup>();
  for (const tile of BOARD_TILES) {
    if (tile.type === 'property') {
      groups.add(tile.group);
    }
  }
  let count = 0;
  for (const group of groups) {
    if (hasColorMonopoly(group, playerId, properties)) {
      count += 1;
    }
  }
  return count;
}

export function getEffectiveHouseCost(
  tile: TileData,
  activeGlobalEvent: GlobalNewsEvent | null
): number {
  const base = tile.houseCost ?? 0;
  if (base <= 0) return 0;
  if (activeGlobalEvent?.effect === 'build_discount') {
    return Math.round((base * 0.75) / 1000) * 1000;
  }
  return base;
}

export function calculateMaxLiquidationCash(
  playerId: number,
  properties: Record<number, PropertyState>
): number {
  let total = 0;
  for (const tile of BOARD_TILES) {
    const prop = properties[tile.id];
    if (!prop || prop.ownerId !== playerId) continue;
    if (prop.houses > 0) {
      total += prop.houses * getSellHouseValue(tile);
    }
    if (!prop.mortgaged && tile.price) {
      total += getMortgageValue(tile);
    }
  }
  return total;
}

export function countOwnedProperties(
  playerId: number,
  properties: Record<number, PropertyState>
): number {
  let count = 0;
  for (const tile of BOARD_TILES) {
    if (properties[tile.id]?.ownerId === playerId) {
      count += 1;
    }
  }
  return count;
}
