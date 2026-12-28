import { BOARD_TILES } from '../data/boardData';
import type {
  DebtItem,
  GameEndReason,
  HallOfFameAward,
  HallOfFameData,
  HallOfFameMatch,
  Player,
  PlayerStats,
  PropertyState,
} from '../types/game';
import { countPlayerMonopolies } from './monopolyRules';

export const HALL_OF_FAME_KEY = 'monopoli-indonesia-hall-of-fame-v1';

export const EMPTY_HALL_OF_FAME: HallOfFameData = {
  totalMatches: 0,
  highestNetWorth: null,
  playerWins: {},
  badgeCounts: {},
  recentMatches: [],
};

export function loadHallOfFame(): HallOfFameData {
  if (typeof window === 'undefined') return EMPTY_HALL_OF_FAME;
  try {
    const raw = window.localStorage.getItem(HALL_OF_FAME_KEY);
    if (!raw) return EMPTY_HALL_OF_FAME;
    const parsed = JSON.parse(raw) as Partial<HallOfFameData>;
    if (!parsed || typeof parsed.totalMatches !== 'number') {
      return EMPTY_HALL_OF_FAME;
    }
    return {
      totalMatches: parsed.totalMatches,
      highestNetWorth: parsed.highestNetWorth ?? null,
      playerWins: parsed.playerWins ?? {},
      badgeCounts: parsed.badgeCounts ?? {},
      recentMatches: Array.isArray(parsed.recentMatches)
        ? parsed.recentMatches
        : [],
    };
  } catch {
    return EMPTY_HALL_OF_FAME;
  }
}

export function saveHallOfFame(data: HallOfFameData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HALL_OF_FAME_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function clearHallOfFame(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(HALL_OF_FAME_KEY);
  } catch {
    // ignore storage errors
  }
}

export function buildMatchRecord(params: {
  players: Player[];
  properties: Record<number, PropertyState>;
  debts: DebtItem[];
  playerStats: Record<number, PlayerStats>;
  endReason: GameEndReason;
  targetWinnerId: number | null;
}): HallOfFameMatch | null {
  const {
    players,
    properties,
    debts,
    playerStats,
    endReason,
    targetWinnerId,
  } = params;
  if (players.length === 0) return null;

  const summaries = players
    .map((player) => {
      const ownedTiles = BOARD_TILES.filter(
        (tile) => properties[tile.id]?.ownerId === player.id
      ).map((tile) => ({
        tile,
        houses: properties[tile.id]?.houses ?? 0,
        mortgaged: Boolean(properties[tile.id]?.mortgaged),
      }));

      const totalHouses = ownedTiles.reduce((sum, item) => sum + item.houses, 0);
      const assetValue = ownedTiles.reduce((sum, item) => {
        const base = item.tile.price ?? 0;
        const propVal = item.mortgaged ? Math.round(base * 0.5) : base;
        const buildVal = (item.tile.houseCost ?? 0) * item.houses;
        return sum + propVal + buildVal;
      }, 0);

      const totalDebt = debts
        .filter((d) => d.debtorId === player.id)
        .reduce((sum, d) => sum + d.amount, 0);

      const netWorth = player.money + assetValue - totalDebt;
      const stats: PlayerStats = playerStats[player.id] ?? {
        housesBuilt: 0,
        rentPaid: 0,
        debtsCreated: 0,
        debtCount: 0,
        jailVisits: 0,
        cardsDrawn: 0,
        cardMoneyWon: 0,
      };

      return {
        player,
        ownedTiles,
        totalHouses,
        netWorth,
        stats,
      };
    })
    .sort((a, b) => {
      if (targetWinnerId !== null) {
        if (a.player.id === targetWinnerId) return -1;
        if (b.player.id === targetWinnerId) return 1;
      }
      if (a.player.bankrupt !== b.player.bankrupt) {
        return a.player.bankrupt ? 1 : -1;
      }
      return b.netWorth - a.netWorth;
    });

  const winner = summaries[0];
  if (!winner) return null;

  const pickAwardWinner = (
    getter: (item: (typeof summaries)[number]) => number
  ) => {
    let best: (typeof summaries)[number] | null = null;
    let bestVal = 0;
    for (const item of summaries) {
      const val = getter(item);
      if (val > bestVal) {
        bestVal = val;
        best = item;
      }
    }
    return bestVal > 0 ? best : null;
  };

  const awards: HallOfFameAward[] = [];
  const candidates: {
    title: string;
    recipient: (typeof summaries)[number] | null;
  }[] = [
    {
      title: 'Juragan Tanah',
      recipient: pickAwardWinner((s) => s.ownedTiles.length + s.totalHouses),
    },
    {
      title: 'Sultan Dermawan',
      recipient: pickAwardWinner((s) => s.stats.rentPaid),
    },
    {
      title: 'Pengemplang Handal',
      recipient: pickAwardWinner((s) => s.stats.debtsCreated),
    },
    {
      title: 'Langganan Lapas',
      recipient: pickAwardWinner((s) => s.stats.jailVisits),
    },
    {
      title: 'Raja Kasino / Hoki',
      recipient: pickAwardWinner((s) => s.stats.cardMoneyWon),
    },
  ];

  for (const c of candidates) {
    if (c.recipient) {
      awards.push({
        title: c.title,
        playerName: c.recipient.player.name,
        playerColor: c.recipient.player.color,
      });
    }
  }

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    playedAt: new Date().toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    winnerName: winner.player.name,
    winnerColor: winner.player.color,
    winnerIsBot: winner.player.isBot,
    winnerCash: winner.player.money,
    winnerNetWorth: winner.netWorth,
    winnerProperties: winner.ownedTiles.length,
    winnerMonopolies: countPlayerMonopolies(winner.player.id, properties),
    playerCount: players.length,
    endReason,
    awards,
  };
}

export function recordMatchInHallOfFame(match: HallOfFameMatch): {
  updated: HallOfFameData;
  isNewWealthRecord: boolean;
} {
  const cur = loadHallOfFame();
  const isNewWealthRecord =
    match.winnerNetWorth > 0 &&
    (!cur.highestNetWorth || match.winnerNetWorth > cur.highestNetWorth.amount);

  const highestNetWorth = isNewWealthRecord
    ? {
        amount: match.winnerNetWorth,
        playerName: match.winnerName,
        playerColor: match.winnerColor,
        playedAt: match.playedAt,
      }
    : cur.highestNetWorth;

  const key = match.winnerName.trim().toLowerCase() || 'pemain';
  const prevPlayer = cur.playerWins[key];
  const playerWins = {
    ...cur.playerWins,
    [key]: {
      name: match.winnerName,
      color: match.winnerColor,
      wins: (prevPlayer?.wins ?? 0) + 1,
      bestNetWorth: Math.max(prevPlayer?.bestNetWorth ?? 0, match.winnerNetWorth),
      isBot: match.winnerIsBot,
    },
  };

  const badgeCounts = { ...cur.badgeCounts };
  for (const award of match.awards) {
    badgeCounts[award.title] = (badgeCounts[award.title] ?? 0) + 1;
  }

  const updated: HallOfFameData = {
    totalMatches: cur.totalMatches + 1,
    highestNetWorth,
    playerWins,
    badgeCounts,
    recentMatches: [match, ...cur.recentMatches].slice(0, 15),
  };

  saveHallOfFame(updated);
  return { updated, isNewWealthRecord };
}
