export type TileType =
  | 'start'
  | 'property'
  | 'station'
  | 'utility'
  | 'tax'
  | 'chance'
  | 'community'
  | 'jail'
  | 'free_parking'
  | 'go_to_jail';

export type ColorGroup =
  | 'brown'
  | 'light_blue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'dark_blue'
  | 'station'
  | 'utility'
  | 'special';

export interface TileData {
  id: number;
  name: string;
  shortName: string;
  type: TileType;
  group: ColorGroup;
  color: string;
  price?: number;
  rent?: number[]; // [base, 1 house, 2 houses, 3 houses, 4 houses, hotel]
  houseCost?: number;
  taxAmount?: number;
  subtitle?: string;
}

export type PawnShape =
  | 'monas'
  | 'gunungan'
  | 'candi'
  | 'phinisi'
  | 'cylinder'
  | 'cone'
  | 'octahedron'
  | 'torus';

export interface Player {
  id: number;
  name: string;
  color: string;
  colorName: string;
  shape: PawnShape;
  isBot: boolean;
  money: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  jailFreeCards: number;
  bankrupt: boolean;
}

export interface PropertyState {
  ownerId: number | null;
  houses: number; // 0-4 houses, 5 = hotel
  mortgaged?: boolean;
}

export interface DebtItem {
  id: string;
  debtorId: number;
  creditorId: number | 'bank';
  tileId: number;
  tileName: string;
  amount: number;
}

export interface PendingRent {
  debtorId: number;
  creditorId: number;
  tile: TileData;
  amount: number;
  houses: number;
  monopolyBonus?: boolean;
}

export interface GameCard {
  id: string;
  deck: 'chance' | 'community';
  title: string;
  description: string;
  effect:
    | { type: 'money'; amount: number }
    | { type: 'move'; target: number; passStartBonus: boolean }
    | { type: 'move_relative'; steps: number }
    | { type: 'jail' }
    | { type: 'jail_free' };
}

export interface FinancialLog {
  id: string;
  playerId: number;
  playerName: string;
  playerColor: string;
  type: 'income' | 'expense';
  amount: number;
  title: string;
  detail: string;
  timestamp: string;
}

export interface CardAnimState {
  deck: 'chance' | 'community';
  phase: 'drawing' | 'holding' | 'returning';
  playerId: number;
}

export interface ActivityLog {
  id: string;
  message: string;
  playerColor?: string;
  timestamp: string;
}

export type GamePhase =
  | 'setup'
  | 'ready_to_roll'
  | 'rolling'
  | 'moving'
  | 'action_required'
  | 'turn_end'
  | 'game_over';

export type CameraPreset = 'default' | 'top' | 'follow';

export interface PlayerSetupConfig {
  name: string;
  color: string;
  colorName: string;
  shape: PawnShape;
  isBot: boolean;
  startingMoney?: number;
}

export type GameEndReason =
  | 'bankruptcy'
  | 'timeout'
  | 'manual'
  | 'property_target'
  | 'money_target';

export type BotDifficulty = 'casual' | 'normal' | 'strategic';

export type GlobalEventEffectType =
  | 'build_discount'
  | 'tax_holiday'
  | 'tourism_boom'
  | 'start_bonus'
  | 'transport_promo';

export interface GlobalNewsEvent {
  id: string;
  effect: GlobalEventEffectType;
  headline: string;
  summary: string;
  badge: string;
  remainingRounds: number;
}

export interface EmergencyInsolvency {
  playerId: number;
  amountOwed: number;
  reason: string;
  hadDouble: boolean;
  logTitle: string;
}

export interface GameRulesConfig {
  durationMinutes: number | null;
  targetProperties: number | null;
  targetMoney: number | null;
  botDifficulty: BotDifficulty;
  enableGlobalEvents: boolean;
}

export interface CashTransferEvent {
  id: string;
  from: 'bank' | number;
  to: 'bank' | number;
  amount: number;
}

export interface AuctionState {
  tile: TileData;
  currentBid: number;
  highestBidderId: number | null;
  endAt: number;
  durationSec: number;
}

export interface PlayerStats {
  housesBuilt: number;
  rentPaid: number;
  debtsCreated: number;
  debtCount: number;
  jailVisits: number;
  cardsDrawn: number;
  cardMoneyWon: number;
}

export type PlayerPanelPosition = 'left' | 'right' | 'compact';
export type LightingMode = 'day' | 'night';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type AnimationSpeed = 1 | 1.5;
export type AutoRollOption = 5 | 10 | 15 | 0;

export interface GameSettings {
  playerPanelPosition: PlayerPanelPosition;
  showCityLabels: boolean;
  showTableCash: boolean;
  showHoverTooltip: boolean;
  lightingMode: LightingMode;
  graphicsQuality: GraphicsQuality;
  followPawn: boolean;
  animationSpeed: AnimationSpeed;
  isMuted: boolean;
  volume: number;
  bgmEnabled: boolean;
  bgmVolume: number;
  autoRollSeconds: AutoRollOption;
}

export type EndGameVoteStatus = 'pending' | 'approved' | 'rejected';

export interface EndGameVoteState {
  requesterId: number;
  votes: Record<number, EndGameVoteStatus>;
}

export interface ChatMessage {
  id: string;
  senderId: number;
  senderName: string;
  senderColor: string;
  isBot: boolean;
  text: string;
  timestamp: string;
}

export interface TradeOffer {
  proposerId: number;
  partnerId: number;
  offerTileIds: number[];
  requestTileIds: number[];
  offerCash: number;
  requestCash: number;
  offerJailFree: boolean;
  requestJailFree: boolean;
}

export interface FloatingEffectEvent {
  id: string;
  tilePosition: number;
  text: string;
  color: string;
}

export interface BoardSpecialEffect {
  id: string;
  type: 'jail' | 'monopoly';
  tileId: number;
}

export interface SavedMatchSnapshot {
  players: Player[];
  activePlayerIndex: number;
  properties: Record<number, PropertyState>;
  dice: [number, number];
  doublesCount: number;
  extraTurn: boolean;
  debts: DebtItem[];
  financialLogs: FinancialLog[];
  chatMessages: ChatMessage[];
  playerStats: Record<number, PlayerStats>;
  gameRules: GameRulesConfig;
  gameTimeLeft: number;
  chanceDeck: GameCard[];
  communityDeck: GameCard[];
  activeGlobalEvent?: GlobalNewsEvent | null;
  completedRounds?: number;
  savedAt: string;
}

export type BottomPanelTab = 'none' | 'ledger' | 'chat';

export interface HallOfFameAward {
  title: string;
  playerName: string;
  playerColor: string;
}

export interface HallOfFameMatch {
  id: string;
  playedAt: string;
  winnerName: string;
  winnerColor: string;
  winnerIsBot: boolean;
  winnerCash: number;
  winnerNetWorth: number;
  winnerProperties: number;
  winnerMonopolies: number;
  playerCount: number;
  endReason: GameEndReason;
  awards: HallOfFameAward[];
}

export interface HallOfFamePlayerRecord {
  name: string;
  color: string;
  wins: number;
  bestNetWorth: number;
  isBot: boolean;
}

export interface HallOfFameData {
  totalMatches: number;
  highestNetWorth: {
    amount: number;
    playerName: string;
    playerColor: string;
    playedAt: string;
  } | null;
  playerWins: Record<string, HallOfFamePlayerRecord>;
  badgeCounts: Record<string, number>;
  recentMatches: HallOfFameMatch[];
}

export type OnlineRole = 'none' | 'host' | 'guest';

export interface OnlineLobbyMember {
  slotIndex: number;
  peerId: string | null; // null = Host or AI Bot
  isHost: boolean;
  isBot: boolean;
  name: string;
  color: string;
  colorName: string;
  shape: PawnShape;
}

export type OnlineSfxType =
  | 'dice_roll'
  | 'pawn_step'
  | 'cash_in'
  | 'cash_out'
  | 'card_flip'
  | 'jail'
  | 'build'
  | 'tick'
  | 'win';

export interface OnlineFxEvent {
  sfx?: OnlineSfxType;
  cashTransfer?: Omit<CashTransferEvent, 'id'>;
  floatingEffect?: Omit<FloatingEffectEvent, 'id'>;
  specialEffect?: Omit<BoardSpecialEffect, 'id'>;
}

export type OnlineAction =
  | { type: 'roll_dice' }
  | { type: 'pay_bail' }
  | { type: 'use_jail_free' }
  | { type: 'buy_property' }
  | { type: 'skip_buy' }
  | { type: 'place_auction_bid'; amount: number }
  | { type: 'pay_rent_now' }
  | { type: 'pay_rent_later' }
  | { type: 'confirm_card' }
  | { type: 'build_house'; tileId: number }
  | { type: 'sell_house'; tileId: number }
  | { type: 'mortgage_property'; tileId: number }
  | { type: 'unmortgage_property'; tileId: number }
  | { type: 'finish_own_tile' }
  | { type: 'settle_debt'; debtId: string }
  | { type: 'emergency_sell_house'; tileId: number }
  | { type: 'emergency_mortgage'; tileId: number }
  | { type: 'emergency_pay_now' }
  | { type: 'emergency_convert_bank_debt' }
  | { type: 'emergency_declare_bankrupt' }
  | { type: 'propose_trade'; offer: TradeOffer }
  | { type: 'respond_trade'; accepted: boolean }
  | { type: 'send_chat'; text: string }
  | { type: 'request_end_game' }
  | { type: 'cast_end_vote'; decision: 'approved' | 'rejected' };

export interface OnlineSyncPayload {
  players: Player[];
  activePlayerIndex: number;
  properties: Record<number, PropertyState>;
  dice: [number, number];
  phase: GamePhase;
  doublesCount: number;
  extraTurn: boolean;
  pendingBuyTile: TileData | null;
  pendingOwnTile: TileData | null;
  pendingRent: PendingRent | null;
  pendingInsolvency: EmergencyInsolvency | null;
  pendingOnlineTrade: TradeOffer | null;
  activeAuction: AuctionState | null;
  activeCard: GameCard | null;
  cardAnim: CardAnimState | null;
  debts: DebtItem[];
  financialLogs: FinancialLog[];
  chatMessages: ChatMessage[];
  playerStats: Record<number, PlayerStats>;
  gameRules: GameRulesConfig;
  gameTimeLeft: number;
  autoRollTimeLeft: number;
  autoRollMaxSeconds: number;
  activeGlobalEvent: GlobalNewsEvent | null;
  newsFlashEvent: GlobalNewsEvent | null;
  endGameVote: EndGameVoteState | null;
  isPaused: boolean;
  pauseTimeLeft: number;
  endReason: GameEndReason;
  targetWinnerId: number | null;
}
