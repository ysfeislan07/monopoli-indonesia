import { BOARD_TILES, JAIL_BAIL } from '../data/boardData';
import type {
  BotDifficulty,
  DebtItem,
  Player,
  PropertyState,
  TileData,
  TradeOffer,
} from '../types/game';
import { getUnmortgageCost, hasColorMonopoly } from './monopolyRules';

export function evaluatePropertyPurchase(
  player: Player,
  tile: TileData,
  properties: Record<number, PropertyState>,
  debts: DebtItem[],
  difficulty: BotDifficulty = 'normal'
): { shouldBuy: boolean; reason: string } {
  if (!tile.price || player.money < tile.price) {
    return { shouldBuy: false, reason: 'Saldo tidak mencukupi' };
  }

  const totalDebt = debts
    .filter((d) => d.debtorId === player.id)
    .reduce((sum, d) => sum + d.amount, 0);

  let completesMonopoly = false;
  let blocksOpponentMonopoly = false;
  let hasGroupSynergy = false;

  if (tile.type === 'property') {
    const groupTiles = BOARD_TILES.filter(
      (t) => t.type === 'property' && t.group === tile.group && t.id !== tile.id
    );
    const owners = groupTiles.map((t) => properties[t.id]?.ownerId ?? null);

    completesMonopoly =
      groupTiles.length > 0 && owners.every((o) => o === player.id);

    const firstOtherOwner = owners.find((o) => o !== null && o !== player.id);
    blocksOpponentMonopoly =
      Boolean(firstOtherOwner !== undefined) &&
      groupTiles.length > 0 &&
      owners.every((o) => o === firstOtherOwner);

    hasGroupSynergy = owners.some((o) => o === player.id);
  } else if (tile.type === 'station') {
    const otherStations = BOARD_TILES.filter(
      (t) => t.type === 'station' && t.id !== tile.id
    );
    hasGroupSynergy = otherStations.some(
      (t) => properties[t.id]?.ownerId === player.id
    );
  } else if (tile.type === 'utility') {
    const otherUtilities = BOARD_TILES.filter(
      (t) => t.type === 'utility' && t.id !== tile.id
    );
    hasGroupSynergy = otherUtilities.some(
      (t) => properties[t.id]?.ownerId === player.id
    );
  }

  let minReserve =
    difficulty === 'casual'
      ? 280_000
      : difficulty === 'strategic'
        ? 110_000
        : 180_000;

  if (difficulty === 'casual') {
    if (completesMonopoly) {
      minReserve = 180_000;
    } else if (hasGroupSynergy) {
      minReserve = 220_000;
    }
  } else if (difficulty === 'strategic') {
    if (completesMonopoly || blocksOpponentMonopoly) {
      minReserve = 35_000;
    } else if (hasGroupSynergy) {
      minReserve = 70_000;
    }
  } else {
    if (completesMonopoly || blocksOpponentMonopoly) {
      minReserve = 80_000;
    } else if (hasGroupSynergy) {
      minReserve = 120_000;
    }
  }

  minReserve += Math.round(totalDebt * 0.5);

  const cashAfter = player.money - tile.price;
  if (cashAfter >= minReserve) {
    const reason = completesMonopoly
      ? 'Melengkapi monopoli warna'
      : blocksOpponentMonopoly
        ? 'Memblokir monopoli lawan'
        : hasGroupSynergy
          ? 'Sinergi grup/transportasi'
          : 'Investasi aman';
    return { shouldBuy: true, reason };
  }

  return {
    shouldBuy: false,
    reason:
      totalDebt > 0
        ? 'Menjaga saldo untuk lunasi hutang'
        : 'Menjaga saldo cadangan',
  };
}

export function evaluateRentPayment(
  player: Player,
  rentAmount: number,
  debts: DebtItem[]
): { action: 'pay_now' | 'pay_later'; reason: string } {
  if (player.money < rentAmount) {
    return {
      action: 'pay_later',
      reason: 'Saldo kurang, dicatat sebagai hutang',
    };
  }

  const playerDebtsCount = debts.filter((d) => d.debtorId === player.id).length;
  if (
    player.money - rentAmount >= 100_000 ||
    (rentAmount <= 40_000 && playerDebtsCount === 0)
  ) {
    return { action: 'pay_now', reason: 'Bayar sewa langsung' };
  }

  return { action: 'pay_later', reason: 'Tunda sewa demi jaga kas darurat' };
}

export function evaluateDebtSettlement(
  player: Player,
  debts: DebtItem[]
): DebtItem | null {
  const payable = debts
    .filter(
      (d) => d.debtorId === player.id && player.money - d.amount >= 200_000
    )
    .sort((a, b) => a.amount - b.amount);

  return payable[0] ?? null;
}

export function evaluateJailDecision(player: Player): 'pay_bail' | 'roll' {
  if (
    player.money >= 350_000 ||
    (player.jailTurns >= 2 && player.money >= JAIL_BAIL + 100_000)
  ) {
    return 'pay_bail';
  }
  return 'roll';
}

export function evaluateBestBuildTarget(
  player: Player,
  properties: Record<number, PropertyState>,
  debts: DebtItem[]
): TileData | null {
  const totalDebt = debts
    .filter((d) => d.debtorId === player.id)
    .reduce((sum, d) => sum + d.amount, 0);

  if (player.money < 380_000 || totalDebt > 100_000) {
    return null;
  }

  const candidates = BOARD_TILES.filter((tile) => {
    if (tile.type !== 'property' || !tile.houseCost || !tile.rent) return false;
    const prop = properties[tile.id];
    if (!prop || prop.ownerId !== player.id || prop.mortgaged || prop.houses >= 5) {
      return false;
    }
    return player.money - tile.houseCost >= 250_000;
  });

  if (candidates.length === 0) return null;

  let bestTile: TileData | null = null;
  let bestScore = -Infinity;

  for (const tile of candidates) {
    const houses = properties[tile.id]?.houses ?? 0;
    const houseCost = tile.houseCost!;
    const rent = tile.rent!;

    const groupTiles = BOARD_TILES.filter(
      (t) => t.type === 'property' && t.group === tile.group
    );
    const ownsFullGroup =
      groupTiles.length > 0 &&
      groupTiles.every((t) => properties[t.id]?.ownerId === player.id);

    const rentGain = (rent[houses + 1] ?? rent[houses]) - rent[houses];
    const roiScore = rentGain / houseCost;
    const monopolyBonus = ownsFullGroup ? 2.5 : 0;
    const evenBuildPenalty = houses * 0.35;

    const score = monopolyBonus + roiScore - evenBuildPenalty;
    if (score > bestScore) {
      bestScore = score;
      bestTile = tile;
    }
  }

  return bestTile;
}

export function evaluateBotAuctionMaxBid(
  player: Player,
  tile: TileData,
  properties: Record<number, PropertyState>,
  difficulty: BotDifficulty = 'normal'
): number {
  const basePrice = tile.price ?? 100_000;

  let completesMonopoly = false;
  let blocksOpponentMonopoly = false;
  if (tile.type === 'property') {
    const groupTiles = BOARD_TILES.filter(
      (t) => t.type === 'property' && t.group === tile.group && t.id !== tile.id
    );
    const owners = groupTiles.map((t) => properties[t.id]?.ownerId ?? null);
    completesMonopoly =
      groupTiles.length > 0 && owners.every((o) => o === player.id);
    const firstOtherOwner = owners.find((o) => o !== null && o !== player.id);
    blocksOpponentMonopoly =
      firstOtherOwner !== undefined &&
      groupTiles.length > 0 &&
      owners.every((o) => o === firstOtherOwner);
  }

  if (difficulty === 'casual') {
    return Math.min(
      Math.floor(basePrice * 0.85),
      Math.max(0, player.money - 260_000)
    );
  }

  if (difficulty === 'strategic') {
    if (completesMonopoly || blocksOpponentMonopoly) {
      return Math.min(
        Math.floor(basePrice * 1.45),
        Math.max(0, player.money - 70_000)
      );
    }
    return Math.min(
      Math.floor(basePrice * 1.25),
      Math.max(0, player.money - 110_000)
    );
  }

  return Math.min(
    Math.floor(basePrice * 1.15),
    Math.max(0, player.money - 160_000)
  );
}

export function evaluateBotOwnTileAction(
  player: Player,
  tile: TileData,
  prop: PropertyState | undefined,
  properties: Record<number, PropertyState>,
  debts: DebtItem[],
  effectiveHouseCost: number,
  difficulty: BotDifficulty = 'normal'
): 'unmortgage' | 'build' | 'none' {
  if (!prop || prop.ownerId !== player.id) return 'none';

  const totalDebt = debts
    .filter((d) => d.debtorId === player.id)
    .reduce((sum, d) => sum + d.amount, 0);

  if (prop.mortgaged && tile.price) {
    const unmortgageCost = getUnmortgageCost(tile);
    const minUnmortgageReserve =
      difficulty === 'casual'
        ? 360_000
        : difficulty === 'strategic'
          ? 140_000
          : 250_000;
    if (player.money - unmortgageCost >= minUnmortgageReserve) {
      return 'unmortgage';
    }
    return 'none';
  }

  if (
    tile.type === 'property' &&
    effectiveHouseCost > 0 &&
    !prop.mortgaged &&
    prop.houses < 5
  ) {
    if (difficulty === 'casual') {
      if (
        prop.houses < 2 &&
        totalDebt === 0 &&
        player.money - effectiveHouseCost >= 420_000
      ) {
        return 'build';
      }
      return 'none';
    }

    if (difficulty === 'strategic') {
      const ownsGroup = hasColorMonopoly(tile.group, player.id, properties);
      const reserve = ownsGroup ? 100_000 : 150_000;
      if (totalDebt <= 160_000 && player.money - effectiveHouseCost >= reserve) {
        return 'build';
      }
      return 'none';
    }

    if (
      totalDebt <= 100_000 &&
      player.money - effectiveHouseCost >= 250_000
    ) {
      return 'build';
    }
  }

  return 'none';
}

export function evaluateTradeOffer(
  offer: TradeOffer,
  proposer: Player,
  partner: Player,
  properties: Record<number, PropertyState>,
  difficulty: BotDifficulty = 'normal'
): { accepted: boolean; reason: string } {
  const cashAfter = partner.money + offer.offerCash - offer.requestCash;
  const minCashAfter = difficulty === 'strategic' ? 80_000 : 30_000;
  if (cashAfter < minCashAfter) {
    return {
      accepted: false,
      reason: 'Uang tunai saya tidak cukup untuk penawaran ini.',
    };
  }

  const getTileBaseValue = (tileId: number): number => {
    const tile = BOARD_TILES[tileId];
    if (!tile?.price) return 0;
    return properties[tileId]?.mortgaged
      ? Math.round(tile.price * 0.55)
      : tile.price;
  };

  let receivedValue = offer.offerCash + (offer.offerJailFree ? 50_000 : 0);
  for (const tileId of offer.offerTileIds) {
    const tile = BOARD_TILES[tileId];
    let val = getTileBaseValue(tileId);
    if (tile?.type === 'property') {
      const groupTiles = BOARD_TILES.filter(
        (t) => t.type === 'property' && t.group === tile.group && t.id !== tile.id
      );
      const partnerOwnsOthers =
        groupTiles.length > 0 &&
        groupTiles.every(
          (t) =>
            properties[t.id]?.ownerId === partner.id ||
            offer.offerTileIds.includes(t.id)
        );
      if (partnerOwnsOthers) {
        val = Math.round(val * 1.35);
      }
    }
    receivedValue += val;
  }

  let givenValue = offer.requestCash + (offer.requestJailFree ? 50_000 : 0);
  for (const tileId of offer.requestTileIds) {
    const tile = BOARD_TILES[tileId];
    let val = getTileBaseValue(tileId);
    if (tile?.type === 'property') {
      const groupTiles = BOARD_TILES.filter(
        (t) => t.type === 'property' && t.group === tile.group && t.id !== tile.id
      );
      const breaksPartnerMonopoly =
        groupTiles.length > 0 &&
        groupTiles.every((t) => properties[t.id]?.ownerId === partner.id);
      const completesProposerMonopoly =
        groupTiles.length > 0 &&
        groupTiles.every(
          (t) =>
            properties[t.id]?.ownerId === proposer.id ||
            offer.requestTileIds.includes(t.id)
        );
      const monopolyPenalty =
        difficulty === 'casual'
          ? 1.1
          : difficulty === 'strategic'
            ? 1.55
            : 1.25;
      if (breaksPartnerMonopoly || completesProposerMonopoly) {
        val = Math.round(val * monopolyPenalty);
      }
    }
    givenValue += val;
  }

  if (receivedValue <= 0 && givenValue > 0) {
    return {
      accepted: false,
      reason: 'Saya tidak menerima imbalan yang sepadan.',
    };
  }

  const acceptThreshold =
    difficulty === 'casual'
      ? 0.82
      : difficulty === 'strategic'
        ? 1.08
        : 0.92;

  if (receivedValue >= givenValue * acceptThreshold) {
    return {
      accepted: true,
      reason: 'Penawaran adil dan menguntungkan, saya setuju!',
    };
  }

  return {
    accepted: false,
    reason: 'Nilai penawaran masih di bawah harga properti yang diminta.',
  };
}
