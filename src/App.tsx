import { useCallback, useEffect, useRef, useState } from 'react';
import { GameScene } from './components/three/GameScene';
import {
  AuctionModal,
  BuyPropertyModal,
  CardModal,
  EmergencyBankruptcyModal,
  EndGameVoteModal,
  GameOverModal,
  IncomingTradeModal,
  OwnPropertyActionModal,
  PauseMenuModal,
  PlayerAssetModal,
  RentPaymentModal,
  TileInspectorModal,
} from './components/ui/ActionModal';
import { GameHUD } from './components/ui/GameHUD';
import { HallOfFameModal } from './components/ui/HallOfFameModal';
import { RulesModal } from './components/ui/RulesModal';
import { SettingsModal } from './components/ui/SettingsModal';
import { SetupOverlay } from './components/ui/SetupOverlay';
import { TradeModal } from './components/ui/TradeModal';
import {
  BOARD_TILES,
  CHANCE_CARDS,
  COMMUNITY_CARDS,
  GLOBAL_NEWS_EVENTS,
  JAIL_BAIL,
  PLAYER_PRESETS,
  START_PASS_BONUS,
  STARTING_MONEY,
} from './data/boardData';
import type {
  AuctionState,
  AutoRollOption,
  BoardSpecialEffect,
  BottomPanelTab,
  CameraPreset,
  CardAnimState,
  CashTransferEvent,
  ChatMessage,
  DebtItem,
  EmergencyInsolvency,
  EndGameVoteState,
  FinancialLog,
  FloatingEffectEvent,
  GameCard,
  GameEndReason,
  GamePhase,
  GameRulesConfig,
  GameSettings,
  GlobalNewsEvent,
  HallOfFameData,
  OnlineAction,
  OnlineFxEvent,
  OnlineLobbyMember,
  OnlineRole,
  OnlineSfxType,
  OnlineSyncPayload,
  PawnShape,
  PendingRent,
  Player,
  PlayerSetupConfig,
  PlayerStats,
  PropertyState,
  SavedMatchSnapshot,
  TileData,
  TradeOffer,
} from './types/game';
import {
  evaluateBotAuctionMaxBid,
  evaluateBotOwnTileAction,
  evaluateDebtSettlement,
  evaluateJailDecision,
  evaluatePropertyPurchase,
  evaluateRentPayment,
} from './utils/autoPilotAI';
import {
  DEFAULT_SETTINGS,
  loadGameSettings,
  saveGameSettings,
} from './utils/settingsStorage';
import { formatShortRupiah } from './utils/format';
import {
  clearSavedMatch,
  loadSavedMatch,
  saveMatchSnapshot,
} from './utils/gamePersistence';
import {
  generateRoomCode,
  getInitialRoomCodeFromUrl,
  normalizeRoomCode,
  OnlineGuestSession,
  OnlineHostSession,
  type HostWireMessage,
} from './utils/onlineMultiplayer';
import {
  buildMatchRecord,
  clearHallOfFame,
  EMPTY_HALL_OF_FAME,
  loadHallOfFame,
  recordMatchInHallOfFame,
} from './utils/hallOfFame';
import {
  calculateMaxLiquidationCash,
  countOwnedProperties,
  getEffectiveHouseCost,
  getMortgageValue,
  getSellHouseValue,
  getUnmortgageCost,
  hasActiveColorMonopoly,
  hasColorMonopoly,
} from './utils/monopolyRules';
import {
  bgClearInterval,
  bgClearTimeout,
  bgSetInterval,
  bgSetTimeout,
} from './utils/backgroundTimer';
import {
  playBuild,
  playCardFlip,
  playCashIn,
  playCashOut,
  playDiceRoll,
  playFinalCountdown,
  playJail,
  playPawnStep,
  playTick,
  playWin,
  soundEngine,
} from './utils/soundEngine';

const AUTO_ROLL_SECONDS = 10;
const PAUSE_MAX_SECONDS = 30;
const DEFAULT_GAME_RULES: GameRulesConfig = {
  durationMinutes: 10,
  targetProperties: null,
  targetMoney: null,
  botDifficulty: 'normal',
  enableGlobalEvents: true,
};

function shuffleCards(cards: GameCard[]): GameCard[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createInitialPlayers(configs: PlayerSetupConfig[]): Player[] {
  return configs.map((cfg, idx) => ({
    id: idx,
    name: cfg.name,
    color: cfg.color,
    colorName: cfg.colorName,
    shape: cfg.shape,
    isBot: cfg.isBot,
    money: Math.max(50_000, cfg.startingMoney ?? STARTING_MONEY),
    position: 0,
    inJail: false,
    jailTurns: 0,
    jailFreeCards: 0,
    bankrupt: false,
  }));
}

export default function App() {
  const [settings, setSettings] = useState<GameSettings>(() =>
    loadGameSettings(soundEngine.isMuted())
  );
  const [showSettings, setShowSettings] = useState(false);
  const [showTradeModal, setShowTradeModal] = useState(false);
  const [endGameVote, setEndGameVote] = useState<EndGameVoteState | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [pauseTimeLeft, setPauseTimeLeft] = useState(PAUSE_MAX_SECONDS);
  const [savedMatch, setSavedMatch] = useState<SavedMatchSnapshot | null>(() =>
    loadSavedMatch()
  );
  const [inspectedPlayerId, setInspectedPlayerId] = useState<number | null>(null);
  const [floatingEffects, setFloatingEffects] = useState<FloatingEffectEvent[]>([]);
  const [specialEffect, setSpecialEffect] = useState<BoardSpecialEffect | null>(null);
  const [completedRounds, setCompletedRounds] = useState(0);
  const [activeGlobalEvent, setActiveGlobalEvent] = useState<GlobalNewsEvent | null>(null);
  const [newsFlashEvent, setNewsFlashEvent] = useState<GlobalNewsEvent | null>(null);
  const [pendingInsolvency, setPendingInsolvency] = useState<EmergencyInsolvency | null>(null);
  const lastGlobalEventIdRef = useRef<string | null>(null);
  const [activeBottomPanel, setActiveBottomPanel] = useState<BottomPanelTab>('none');
  const [hallOfFame, setHallOfFame] = useState<HallOfFameData>(() => loadHallOfFame());
  const [showHallOfFame, setShowHallOfFame] = useState(false);
  const [isNewWealthRecord, setIsNewWealthRecord] = useState(false);
  const recordedGameOverRef = useRef(false);

  // Cross-device Online Multiplayer (PeerJS WebRTC)
  const [onlineRole, setOnlineRole] = useState<OnlineRole>('none');
  const [onlineRoomCode, setOnlineRoomCode] = useState('');
  const [localPlayerId, setLocalPlayerId] = useState<number | null>(null);
  const [onlineLobbyMembers, setOnlineLobbyMembers] = useState<OnlineLobbyMember[]>([]);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [onlineStatusText, setOnlineStatusText] = useState<string | null>(null);
  const [pendingOnlineTrade, setPendingOnlineTrade] = useState<TradeOffer | null>(null);
  const [initialRoomCode] = useState(() => getInitialRoomCodeFromUrl());
  const hostSessionRef = useRef<OnlineHostSession | null>(null);
  const guestSessionRef = useRef<OnlineGuestSession | null>(null);
  const onlineMembersRef = useRef<OnlineLobbyMember[]>([]);
  const onlineRulesRef = useRef<GameRulesConfig>(DEFAULT_GAME_RULES);
  const onlineStartingMoneyRef = useRef<number>(STARTING_MONEY);
  const guestActionHandlerRef = useRef<(peerId: string, action: OnlineAction) => void>(
    () => {}
  );

  const [phase, setPhase] = useState<GamePhase>('setup');
  const [hasAcceptedRules, setHasAcceptedRules] = useState(false);
  const [players, setPlayers] = useState<Player[]>(() =>
    createInitialPlayers(PLAYER_PRESETS.slice(0, 2))
  );
  const [activePlayerIndex, setActivePlayerIndex] = useState(0);
  const [properties, setProperties] = useState<Record<number, PropertyState>>({});
  const [dice, setDice] = useState<[number, number]>([1, 1]);
  const [doublesCount, setDoublesCount] = useState(0);
  const [extraTurn, setExtraTurn] = useState(false);
  const [rollPromptKey, setRollPromptKey] = useState(0);
  const [autoRollTimeLeft, setAutoRollTimeLeft] = useState<number>(
    () => settings.autoRollSeconds || AUTO_ROLL_SECONDS
  );
  const [gameRules, setGameRules] = useState<GameRulesConfig>(DEFAULT_GAME_RULES);
  const [gameTimeLeft, setGameTimeLeft] = useState(
    (DEFAULT_GAME_RULES.durationMinutes ?? 10) * 60
  );
  const [endReason, setEndReason] = useState<GameEndReason>('bankruptcy');
  const [targetWinnerId, setTargetWinnerId] = useState<number | null>(null);

  const [pendingBuyTile, setPendingBuyTile] = useState<TileData | null>(null);
  const [pendingOwnTile, setPendingOwnTile] = useState<TileData | null>(null);
  const [activeAuction, setActiveAuction] = useState<AuctionState | null>(null);
  const [pendingRent, setPendingRent] = useState<PendingRent | null>(null);
  const [debts, setDebts] = useState<DebtItem[]>([]);
  const [financialLogs, setFinancialLogs] = useState<FinancialLog[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [playerStats, setPlayerStats] = useState<Record<number, PlayerStats>>({});
  const [cashTransfers, setCashTransfers] = useState<CashTransferEvent[]>([]);
  const [activeCard, setActiveCard] = useState<GameCard | null>(null);
  const [cardAnim, setCardAnim] = useState<CardAnimState | null>(null);
  const [chanceDeck, setChanceDeck] = useState<GameCard[]>(() =>
    shuffleCards(CHANCE_CARDS)
  );
  const [communityDeck, setCommunityDeck] = useState<GameCard[]>(() =>
    shuffleCards(COMMUNITY_CARDS)
  );
  const [inspectedTile, setInspectedTile] = useState<TileData | null>(null);
  const [hoveredTile, setHoveredTile] = useState<TileData | null>(null);

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('default');
  const [cameraResetTrigger, setCameraResetTrigger] = useState(0);
  const [autoPilot, setAutoPilot] = useState(false);
  const [autoPilotNote, setAutoPilotNote] = useState<string | null>(null);

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings({ ...DEFAULT_SETTINGS });
  }, []);

  useEffect(() => {
    saveGameSettings(settings);
    soundEngine.setMuted(settings.isMuted);
    soundEngine.setVolume(settings.volume);
    soundEngine.setBgmEnabled(settings.bgmEnabled);
    soundEngine.setBgmVolume(settings.bgmVolume);
  }, [settings]);

  const timersRef = useRef<number[]>([]);
  const lastAutoRollTickRef = useRef<number | null>(null);
  const gameEndTimeRef = useRef<number | null>(null);
  const autoRollEndRef = useRef<number | null>(null);
  const pauseEndRef = useRef<number | null>(null);
  const lastPauseTickRef = useRef<number | null>(null);
  const pausedRemainingMsRef = useRef<number | null>(null);
  const lastFinalCountdownRef = useRef<number | null>(null);

  const clearTimers = () => {
    timersRef.current.forEach((id) => bgClearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  useEffect(() => {
    const unlockAudio = () => soundEngine.unlock();
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  const addLog = useCallback((_message: string, _playerColor?: string) => {}, []);

  const bumpStat = useCallback(
    (playerId: number, delta: Partial<PlayerStats>) => {
      setPlayerStats((prev) => {
        const cur: PlayerStats = prev[playerId] ?? {
          housesBuilt: 0,
          rentPaid: 0,
          debtsCreated: 0,
          debtCount: 0,
          jailVisits: 0,
          cardsDrawn: 0,
          cardMoneyWon: 0,
        };
        return {
          ...prev,
          [playerId]: {
            housesBuilt: cur.housesBuilt + (delta.housesBuilt ?? 0),
            rentPaid: cur.rentPaid + (delta.rentPaid ?? 0),
            debtsCreated: cur.debtsCreated + (delta.debtsCreated ?? 0),
            debtCount: cur.debtCount + (delta.debtCount ?? 0),
            jailVisits: cur.jailVisits + (delta.jailVisits ?? 0),
            cardsDrawn: cur.cardsDrawn + (delta.cardsDrawn ?? 0),
            cardMoneyWon: cur.cardMoneyWon + (delta.cardMoneyWon ?? 0),
          },
        };
      });
    },
    []
  );

  const emitOnlineFx = useCallback((fx: OnlineFxEvent) => {
    hostSessionRef.current?.broadcast({ type: 'fx_event', fx });
  }, []);

  const playAndSyncSfx = useCallback(
    (sfx: OnlineSfxType) => {
      switch (sfx) {
        case 'dice_roll':
          playDiceRoll();
          break;
        case 'pawn_step':
          playPawnStep();
          break;
        case 'cash_in':
          playCashIn();
          break;
        case 'cash_out':
          playCashOut();
          break;
        case 'card_flip':
          playCardFlip();
          break;
        case 'jail':
          playJail();
          break;
        case 'build':
          playBuild();
          break;
        case 'tick':
          playTick();
          break;
        case 'win':
          playWin();
          break;
      }
      emitOnlineFx({ sfx });
    },
    [emitOnlineFx]
  );

  const triggerFloatingEffect = useCallback(
    (tilePosition: number, text: string, color: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setFloatingEffects((prev) => [...prev.slice(-8), { id, tilePosition, text, color }]);
      const timerId = bgSetTimeout(() => {
        setFloatingEffects((prev) => prev.filter((item) => item.id !== id));
      }, 1450);
      timersRef.current.push(timerId);
      emitOnlineFx({ floatingEffect: { tilePosition, text, color } });
    },
    [emitOnlineFx]
  );

  const triggerSpecialEffect = useCallback(
    (type: 'jail' | 'monopoly', tileId: number) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setSpecialEffect({ id, type, tileId });
      const timerId = bgSetTimeout(() => {
        setSpecialEffect((prev) => (prev?.id === id ? null : prev));
      }, 2300);
      timersRef.current.push(timerId);
      emitOnlineFx({ specialEffect: { type, tileId } });
    },
    [emitOnlineFx]
  );

  const triggerCashTransfer = useCallback(
    (from: 'bank' | number, to: 'bank' | number, amount: number) => {
      if (amount <= 0) return;
      emitOnlineFx({ cashTransfer: { from, to, amount } });
      if (!settings.showTableCash) return;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setCashTransfers((prev) => [...prev, { id, from, to, amount }]);
      const timerId = bgSetTimeout(() => {
        setCashTransfers((prev) => prev.filter((item) => item.id !== id));
      }, Math.round(950 / settings.animationSpeed));
      timersRef.current.push(timerId);
    },
    [emitOnlineFx, settings.animationSpeed, settings.showTableCash]
  );

  const addFinancialLog = useCallback(
    (
      player: Pick<Player, 'id' | 'name' | 'color'>,
      type: 'income' | 'expense',
      amount: number,
      title: string,
      detail: string
    ) => {
      if (amount <= 0) return;
      setFinancialLogs((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          playerId: player.id,
          playerName: player.name,
          playerColor: player.color,
          type,
          amount,
          title,
          detail,
          timestamp: new Date().toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
        ...prev.slice(0, 79),
      ]);
    },
    []
  );

  const handleStartGame = (
    configs: PlayerSetupConfig[],
    rules: GameRulesConfig,
    autoRollSeconds: AutoRollOption,
    preserveOnlineRoom = false
  ) => {
    if (!preserveOnlineRoom && onlineRole !== 'none') {
      handleLeaveOnlineRoom();
    }
    clearTimers();
    const initial = createInitialPlayers(configs);
    setPlayers(initial);
    setActivePlayerIndex(0);
    setProperties({});
    setDice([1, 1]);
    setDoublesCount(0);
    setExtraTurn(false);
    setPendingBuyTile(null);
    setActiveAuction(null);
    setPendingRent(null);
    setDebts([]);
    setFinancialLogs([]);
    setChatMessages([]);
    setPlayerStats({});
    setCashTransfers([]);
    setActiveCard(null);
    setCardAnim(null);
    setChanceDeck(shuffleCards(CHANCE_CARDS));
    setCommunityDeck(shuffleCards(COMMUNITY_CARDS));
    setInspectedTile(null);
    setInspectedPlayerId(null);
    setShowTradeModal(false);
    setEndGameVote(null);
    setFloatingEffects([]);
    setSpecialEffect(null);
    setPendingInsolvency(null);
    setPendingOnlineTrade(null);
    setActiveGlobalEvent(null);
    setNewsFlashEvent(null);
    setCompletedRounds(0);
    lastGlobalEventIdRef.current = null;
    recordedGameOverRef.current = false;
    setIsNewWealthRecord(false);
    setShowHallOfFame(false);
    setActiveBottomPanel('none');
    clearSavedMatch();
    setSavedMatch(null);
    setRollPromptKey((k) => k + 1);
    updateSettings({ autoRollSeconds });
    setAutoRollTimeLeft(autoRollSeconds || AUTO_ROLL_SECONDS);
    setGameRules(rules);
    setTargetWinnerId(null);
    if (rules.durationMinutes !== null) {
      const totalSec = rules.durationMinutes * 60;
      setGameTimeLeft(totalSec);
      gameEndTimeRef.current = Date.now() + totalSec * 1000;
    } else {
      setGameTimeLeft(0);
      gameEndTimeRef.current = null;
    }
    setEndReason('bankruptcy');
    setAutoPilot(false);
    setAutoPilotNote(null);
    setIsPaused(false);
    setPauseTimeLeft(PAUSE_MAX_SECONDS);
    pauseEndRef.current = null;
    pausedRemainingMsRef.current = null;
    setPhase('ready_to_roll');
    addLog(`Permainan dimulai! Giliran pertama: ${initial[0].name}.`, initial[0].color);
  };

  const handleLeaveOnlineRoom = useCallback(() => {
    hostSessionRef.current?.destroy();
    hostSessionRef.current = null;
    guestSessionRef.current?.destroy();
    guestSessionRef.current = null;
    onlineMembersRef.current = [];
    setOnlineLobbyMembers([]);
    setOnlineRole('none');
    setOnlineRoomCode('');
    setLocalPlayerId(null);
    setOnlineError(null);
    setOnlineStatusText(null);
    setPendingOnlineTrade(null);
  }, []);

  useEffect(() => {
    return () => {
      hostSessionRef.current?.destroy();
      guestSessionRef.current?.destroy();
    };
  }, []);

  const broadcastLobbyToGuests = useCallback((members: OnlineLobbyMember[], code: string) => {
    const session = hostSessionRef.current;
    if (!session) return;
    for (const m of members) {
      if (m.peerId) {
        session.sendTo(m.peerId, {
          type: 'lobby_state',
          roomCode: code,
          assignedPlayerId: m.slotIndex,
          members,
          rules: onlineRulesRef.current,
        });
      }
    }
  }, []);

  const prevGuestPhaseRef = useRef<GamePhase>('setup');
  const prevGuestActivePosRef = useRef<number>(-1);

  const applySyncPayload = useCallback(
    (s: OnlineSyncPayload) => {
      if (s.phase === 'rolling' && prevGuestPhaseRef.current !== 'rolling') {
        playDiceRoll();
      }
      if (s.phase === 'game_over' && prevGuestPhaseRef.current !== 'game_over') {
        playWin();
      }
      const nextActivePos = s.players[s.activePlayerIndex]?.position ?? -1;
      if (
        s.phase === 'moving' &&
        prevGuestActivePosRef.current !== -1 &&
        nextActivePos !== prevGuestActivePosRef.current
      ) {
        playPawnStep();
      }
      prevGuestPhaseRef.current = s.phase;
      prevGuestActivePosRef.current = nextActivePos;

      setPlayers(s.players);
      setActivePlayerIndex(s.activePlayerIndex);
      setProperties(s.properties);
      setDice(s.dice);
      setPhase(s.phase);
      setDoublesCount(s.doublesCount);
      setExtraTurn(s.extraTurn);
      setPendingBuyTile(s.pendingBuyTile);
      setPendingOwnTile(s.pendingOwnTile);
      setPendingRent(s.pendingRent);
      setPendingInsolvency(s.pendingInsolvency);
      setPendingOnlineTrade(s.pendingOnlineTrade);
      setActiveAuction(s.activeAuction);
      setActiveCard(s.activeCard);
      setCardAnim(s.cardAnim);
      setDebts(s.debts);
      setFinancialLogs(s.financialLogs);
      setChatMessages(s.chatMessages);
      setPlayerStats(s.playerStats);
      setGameRules(s.gameRules);
      setGameTimeLeft(s.gameTimeLeft);
      setAutoRollTimeLeft(s.autoRollTimeLeft);
      updateSettings({ autoRollSeconds: s.autoRollMaxSeconds as AutoRollOption });
      setActiveGlobalEvent(s.activeGlobalEvent);
      setNewsFlashEvent(s.newsFlashEvent);
      setEndGameVote(s.endGameVote);
      setIsPaused(s.isPaused);
      setPauseTimeLeft(s.pauseTimeLeft);
      setEndReason(s.endReason);
      setTargetWinnerId(s.targetWinnerId);
    },
    [updateSettings]
  );

  const applyRemoteFx = useCallback(
    (fx: OnlineFxEvent) => {
      if (fx.sfx) {
        playAndSyncSfx(fx.sfx);
      }
      if (fx.floatingEffect) {
        const { tilePosition, text, color } = fx.floatingEffect;
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        setFloatingEffects((prev) => [
          ...prev.slice(-8),
          { id, tilePosition, text, color },
        ]);
        const tId = bgSetTimeout(() => {
          setFloatingEffects((prev) => prev.filter((item) => item.id !== id));
        }, 1450);
        timersRef.current.push(tId);
      }
      if (fx.specialEffect) {
        const { type, tileId } = fx.specialEffect;
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        setSpecialEffect({ id, type, tileId });
        const tId = bgSetTimeout(() => {
          setSpecialEffect((prev) => (prev?.id === id ? null : prev));
        }, 2300);
        timersRef.current.push(tId);
      }
      if (fx.cashTransfer && settings.showTableCash) {
        const { from, to, amount } = fx.cashTransfer;
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        setCashTransfers((prev) => [...prev, { id, from, to, amount }]);
        const tId = bgSetTimeout(() => {
          setCashTransfers((prev) => prev.filter((item) => item.id !== id));
        }, Math.round(950 / settings.animationSpeed));
        timersRef.current.push(tId);
      }
    },
    [playAndSyncSfx, settings.animationSpeed, settings.showTableCash]
  );

  const handleCreateOnlineRoom = useCallback(
    (
      hostProfile: PlayerSetupConfig,
      startingMoney: number,
      rules: GameRulesConfig,
      autoRollSeconds: AutoRollOption
    ) => {
      handleLeaveOnlineRoom();
      const code = generateRoomCode();
      onlineRulesRef.current = rules;
      onlineStartingMoneyRef.current = startingMoney;
      updateSettings({ autoRollSeconds });
      setOnlineError(null);
      setOnlineStatusText(`Membuka room ${code}...`);

      const initialHost: OnlineLobbyMember = {
        slotIndex: 0,
        peerId: null,
        isHost: true,
        isBot: false,
        name: hostProfile.name,
        color: hostProfile.color,
        colorName: hostProfile.colorName,
        shape: hostProfile.shape,
      };
      const session = new OnlineHostSession(code);
      hostSessionRef.current = session;

      session.start({
        onOpen: (openedCode) => {
          onlineMembersRef.current = [initialHost];
          setOnlineLobbyMembers([initialHost]);
          setOnlineRole('host');
          setOnlineRoomCode(openedCode);
          setLocalPlayerId(0);
          setOnlineStatusText(null);
        },
        onGuestJoin: (peerId, profile) => {
          const cur = onlineMembersRef.current;
          const existing = cur.find((m) => m.peerId === peerId);
          if (existing) {
            broadcastLobbyToGuests(cur, code);
            return;
          }
          const usedSlots = new Set(cur.map((m) => m.slotIndex));
          let freeSlot = [1, 2, 3].find((s) => !usedSlots.has(s));
          if (freeSlot === undefined) {
            const botSlot = cur.find((m) => m.isBot);
            if (!botSlot) {
              session.kickPeer(peerId, 'Room sudah penuh (maksimal 4 pemain).');
              return;
            }
            freeSlot = botSlot.slotIndex;
          }

          const newMember: OnlineLobbyMember = {
            slotIndex: freeSlot,
            peerId,
            isHost: false,
            isBot: false,
            name: profile.name.trim() || `Pemain ${freeSlot + 1}`,
            color: profile.color,
            colorName: profile.colorName,
            shape: profile.shape,
          };
          const next = [
            ...cur.filter((m) => m.slotIndex !== freeSlot),
            newMember,
          ].sort((a, b) => a.slotIndex - b.slotIndex);
          onlineMembersRef.current = next;
          setOnlineLobbyMembers(next);
          broadcastLobbyToGuests(next, code);
        },
        onGuestLeave: (peerId) => {
          const cur = onlineMembersRef.current;
          const leaving = cur.find((m) => m.peerId === peerId);
          if (!leaving) return;
          const next = cur.filter((m) => m.peerId !== peerId);
          onlineMembersRef.current = next;
          setOnlineLobbyMembers(next);
          broadcastLobbyToGuests(next, code);

          // If match already running, mark disconnected guest as AI Bot so game continues smoothly
          setPlayers((prev) =>
            prev.map((p) =>
              p.id === leaving.slotIndex
                ? { ...p, isBot: true, name: `${p.name} (Bot)` }
                : p
            )
          );
        },
        onGuestAction: (peerId, action) => {
          guestActionHandlerRef.current(peerId, action);
        },
        onError: (msg) => {
          setOnlineError(msg);
          setOnlineStatusText(null);
        },
      });
    },
    [broadcastLobbyToGuests, handleLeaveOnlineRoom, updateSettings]
  );

  const handleJoinOnlineRoom = useCallback(
    (
      rawCode: string,
      guestProfile: {
        name: string;
        color: string;
        colorName: string;
        shape: PawnShape;
      }
    ) => {
      handleLeaveOnlineRoom();
      const code = normalizeRoomCode(rawCode);
      setOnlineError(null);
      setOnlineStatusText(`Menghubungkan ke room ${code}...`);

      const session = new OnlineGuestSession();
      guestSessionRef.current = session;

      session.connect(code, guestProfile, {
        onConnected: () => {
          setOnlineStatusText('Menunggu konfirmasi Host...');
        },
        onMessage: (msg: HostWireMessage) => {
          if (msg.type === 'lobby_state') {
            setOnlineRole('guest');
            setOnlineRoomCode(msg.roomCode);
            setLocalPlayerId(msg.assignedPlayerId);
            setOnlineLobbyMembers(msg.members);
            setGameRules(msg.rules);
            setOnlineStatusText(null);
            setOnlineError(null);
          } else if (msg.type === 'game_started') {
            setOnlineRole('guest');
            setLocalPlayerId(msg.assignedPlayerId);
            setOnlineStatusText(null);
            setOnlineError(null);
            applySyncPayload(msg.state);
          } else if (msg.type === 'state_sync') {
            applySyncPayload(msg.state);
          } else if (msg.type === 'fx_event') {
            applyRemoteFx(msg.fx);
          } else if (msg.type === 'room_closed') {
            handleLeaveOnlineRoom();
            setPhase('setup');
            setOnlineError(msg.reason);
          }
        },
        onDisconnect: (reason) => {
          handleLeaveOnlineRoom();
          setPhase('setup');
          setOnlineError(reason);
        },
        onError: (msg) => {
          setOnlineError(msg);
          setOnlineStatusText(null);
        },
      });
    },
    [applyRemoteFx, applySyncPayload, handleLeaveOnlineRoom]
  );

  const handleToggleRoomBotSlot = useCallback(
    (slotIndex: number) => {
      if (onlineRole !== 'host' || slotIndex === 0) return;
      const cur = onlineMembersRef.current;
      const existing = cur.find((m) => m.slotIndex === slotIndex);
      if (existing && !existing.isBot) return;

      let next: OnlineLobbyMember[];
      if (existing?.isBot) {
        next = cur.filter((m) => m.slotIndex !== slotIndex);
      } else {
        const preset = PLAYER_PRESETS[slotIndex] ?? PLAYER_PRESETS[1];
        next = [
          ...cur,
          {
            slotIndex,
            peerId: null,
            isHost: false,
            isBot: true,
            name: `Bot ${slotIndex}`,
            color: preset.color,
            colorName: preset.colorName,
            shape: preset.shape,
          },
        ].sort((a, b) => a.slotIndex - b.slotIndex);
      }
      onlineMembersRef.current = next;
      setOnlineLobbyMembers(next);
      broadcastLobbyToGuests(next, onlineRoomCode);
    },
    [broadcastLobbyToGuests, onlineRole, onlineRoomCode]
  );

  const handleKickRoomGuest = useCallback(
    (peerId: string) => {
      if (onlineRole !== 'host') return;
      hostSessionRef.current?.kickPeer(peerId);
      const next = onlineMembersRef.current.filter((m) => m.peerId !== peerId);
      onlineMembersRef.current = next;
      setOnlineLobbyMembers(next);
      broadcastLobbyToGuests(next, onlineRoomCode);
    },
    [broadcastLobbyToGuests, onlineRole, onlineRoomCode]
  );

  const handleStartOnlineGame = useCallback(
    (
      startingMoney: number,
      rules: GameRulesConfig,
      autoRollSeconds: AutoRollOption
    ) => {
      if (onlineRole !== 'host') return;
      const members = [...onlineMembersRef.current].sort(
        (a, b) => a.slotIndex - b.slotIndex
      );
      if (members.length < 2) return;

      const configs: PlayerSetupConfig[] = members.map((m) => ({
        name: m.name,
        color: m.color,
        colorName: m.colorName,
        shape: m.shape,
        isBot: m.isBot,
        startingMoney,
      }));
      const normalized = members.map((m, idx) => ({ ...m, slotIndex: idx }));
      onlineMembersRef.current = normalized;
      setOnlineLobbyMembers(normalized);
      onlineRulesRef.current = rules;
      onlineStartingMoneyRef.current = startingMoney;

      handleStartGame(configs, rules, autoRollSeconds, true);
    },
    [onlineRole]
  );

  const handleResetGame = () => {
    clearTimers();
    handleLeaveOnlineRoom();
    setPhase('setup');
    setPendingBuyTile(null);
    setPendingOwnTile(null);
    setActiveAuction(null);
    setPendingRent(null);
    setDebts([]);
    setFinancialLogs([]);
    setChatMessages([]);
    setPlayerStats({});
    setCashTransfers([]);
    setActiveCard(null);
    setCardAnim(null);
    setInspectedTile(null);
    setInspectedPlayerId(null);
    setShowTradeModal(false);
    setEndGameVote(null);
    setFloatingEffects([]);
    setSpecialEffect(null);
    setPendingInsolvency(null);
    setPendingOnlineTrade(null);
    setActiveGlobalEvent(null);
    setNewsFlashEvent(null);
    setCompletedRounds(0);
    recordedGameOverRef.current = false;
    setIsNewWealthRecord(false);
    setShowHallOfFame(false);
    setActiveBottomPanel('none');
    setSavedMatch(loadSavedMatch());
    setTargetWinnerId(null);
    setGameTimeLeft((gameRules.durationMinutes ?? 10) * 60);
    gameEndTimeRef.current = null;
    setAutoPilot(false);
    setAutoPilotNote(null);
    setIsPaused(false);
    setPauseTimeLeft(PAUSE_MAX_SECONDS);
    pauseEndRef.current = null;
    pausedRemainingMsRef.current = null;
  };

  const handleResumeMatch = useCallback(() => {
    if (!savedMatch) return;
    clearTimers();
    setPlayers(
      savedMatch.players.map((p) => ({
        ...p,
        jailFreeCards: p.jailFreeCards ?? 0,
      }))
    );
    setActivePlayerIndex(savedMatch.activePlayerIndex);
    setProperties(savedMatch.properties);
    setDice(savedMatch.dice);
    setDoublesCount(savedMatch.doublesCount);
    setExtraTurn(savedMatch.extraTurn);
    setDebts(savedMatch.debts);
    setFinancialLogs(savedMatch.financialLogs);
    setChatMessages(savedMatch.chatMessages);
    setPlayerStats(savedMatch.playerStats);
    setGameRules({
      ...savedMatch.gameRules,
      botDifficulty: savedMatch.gameRules.botDifficulty ?? 'normal',
      enableGlobalEvents: savedMatch.gameRules.enableGlobalEvents ?? true,
    });
    setGameTimeLeft(savedMatch.gameTimeLeft);
    setActiveGlobalEvent(savedMatch.activeGlobalEvent ?? null);
    setCompletedRounds(savedMatch.completedRounds ?? 0);
    setNewsFlashEvent(null);
    setPendingInsolvency(null);
    setSpecialEffect(null);
    recordedGameOverRef.current = false;
    setIsNewWealthRecord(false);
    setShowHallOfFame(false);
    setActiveBottomPanel('none');
    gameEndTimeRef.current =
      savedMatch.gameRules.durationMinutes !== null
        ? Date.now() + savedMatch.gameTimeLeft * 1000
        : null;
    if (savedMatch.chanceDeck?.length) setChanceDeck(savedMatch.chanceDeck);
    if (savedMatch.communityDeck?.length) setCommunityDeck(savedMatch.communityDeck);
    setPendingBuyTile(null);
    setPendingOwnTile(null);
    setActiveAuction(null);
    setPendingRent(null);
    setActiveCard(null);
    setCardAnim(null);
    setInspectedTile(null);
    setInspectedPlayerId(null);
    setShowTradeModal(false);
    setEndGameVote(null);
    setFloatingEffects([]);
    setAutoPilot(false);
    setAutoPilotNote(null);
    setIsPaused(false);
    setPauseTimeLeft(PAUSE_MAX_SECONDS);
    pauseEndRef.current = null;
    pausedRemainingMsRef.current = null;
    setRollPromptKey((k) => k + 1);
    setPhase('ready_to_roll');
  }, [savedMatch]);

  const handleDiscardSavedMatch = useCallback(() => {
    clearSavedMatch();
    setSavedMatch(null);
  }, []);

  const handleSendChatMessage = useCallback(
    (senderId: number, rawText: string) => {
      const text = rawText.trim();
      if (!text) return;
      const sender = players.find((p) => p.id === senderId);
      if (!sender) return;

      const makeMsg = (who: Player, msgText: string): ChatMessage => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        senderId: who.id,
        senderName: who.name,
        senderColor: who.color,
        isBot: who.isBot,
        text: msgText,
        timestamp: new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      });

      setChatMessages((prev) => [...prev.slice(-99), makeMsg(sender, text)]);

      if (!sender.isBot) {
        const aliveBots = players.filter((p) => p.isBot && !p.bankrupt);
        if (aliveBots.length > 0) {
          const bot = aliveBots[Math.floor(Math.random() * aliveBots.length)];
          const lower = text.toLowerCase();
          const replies = lower.includes('sewa') || lower.includes('bayar')
            ? ['Siap-siap bayar sewa mahal nanti!', 'Jangan lupa siapkan uang tunai ya!']
            : lower.includes('penjara') || lower.includes('sel')
              ? ['Semoga tidak masuk sel 3 kali double!', 'Hati-hati mendarat di Masuk Penjara!']
              : lower.includes('hoki') || lower.includes('mantap')
                ? ['Giliran berikutnya pasti lebih seru!', 'Tunggu saja pembalasan dari saya!']
                : [
                    'Ayo lanjut lempar dadunya!',
                    'Saya incar properti strategis berikutnya.',
                    'Permainan makin panas nih!',
                  ];
          const reply = replies[Math.floor(Math.random() * replies.length)];
          const timerId = bgSetTimeout(() => {
            setChatMessages((prev) => [...prev.slice(-99), makeMsg(bot, reply)]);
          }, 950);
          timersRef.current.push(timerId);
        }
      }
    },
    [players]
  );

  const finalizeEndGameManual = useCallback(() => {
    clearTimers();
    gameEndTimeRef.current = null;
    setPendingBuyTile(null);
    setPendingOwnTile(null);
    setActiveAuction(null);
    setPendingRent(null);
    setActiveCard(null);
    setCardAnim(null);
    setInspectedTile(null);
    setShowSettings(false);
    setShowTradeModal(false);
    setEndGameVote(null);
    setIsPaused(false);
    pauseEndRef.current = null;
    pausedRemainingMsRef.current = null;
    setEndReason('manual');
    setPhase('game_over');
  }, []);

  const handleEndGameNow = useCallback(() => {
    const alivePlayers = players.filter((p) => !p.bankrupt);
    if (alivePlayers.length <= 1) {
      finalizeEndGameManual();
      return;
    }

    const active = players[activePlayerIndex];
    const requester =
      active && !active.isBot && !active.bankrupt
        ? active
        : alivePlayers.find((p) => !p.isBot) ?? alivePlayers[0];

    const votes: EndGameVoteState['votes'] = {};
    for (const p of alivePlayers) {
      votes[p.id] = p.id === requester.id ? 'approved' : 'pending';
    }

    setShowSettings(false);
    setEndGameVote({ requesterId: requester.id, votes });
  }, [activePlayerIndex, finalizeEndGameManual, players]);

  const handleCastEndGameVote = useCallback(
    (playerId: number, decision: 'approved' | 'rejected') => {
      setEndGameVote((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          votes: {
            ...prev.votes,
            [playerId]: decision,
          },
        };
      });
    },
    []
  );

  const checkWinner = useCallback((updatedPlayers: Player[]) => {
    const alive = updatedPlayers.filter((p) => !p.bankrupt);
    if (alive.length <= 1) {
      setEndReason('bankruptcy');
      setPhase('game_over');
      return true;
    }
    return false;
  }, []);

  const finishLanding = useCallback(
    (hadDouble: boolean) => {
      if (hadDouble) {
        setRollPromptKey((k) => k + 1);
        setPhase('ready_to_roll');
      } else {
        setPhase('turn_end');
      }
    },
    []
  );

  const chargeBankExpense = useCallback(
    (
      player: Player,
      amount: number,
      reason: string,
      tileIndex: number,
      hadDouble: boolean,
      logTitle: string
    ) => {
      if (player.money >= amount) {
        setPlayers((prev) =>
          prev.map((p) =>
            p.id === player.id ? { ...p, money: p.money - amount } : p
          )
        );
        playCashOut();
        triggerCashTransfer(player.id, 'bank', amount);
        triggerFloatingEffect(
          tileIndex,
          `-${formatShortRupiah(amount)}`,
          '#9e1b22'
        );
        addFinancialLog(player, 'expense', amount, logTitle, reason);
        finishLanding(hadDouble);
        return;
      }

      const ownedCount = countOwnedProperties(player.id, properties);
      if (ownedCount === 0) {
        playCashOut();
        addLog(`${player.name} bangkrut (${reason})!`, player.color);
        setPlayers((prev) => {
          const next = prev.map((p) =>
            p.id === player.id ? { ...p, money: 0, bankrupt: true } : p
          );
          checkWinner(next);
          return next;
        });
        finishLanding(false);
        return;
      }

      if (!player.isBot && !autoPilot) {
        setPendingInsolvency({
          playerId: player.id,
          amountOwed: amount,
          reason,
          hadDouble,
          logTitle,
        });
        setPhase('action_required');
        return;
      }

      // Automated emergency liquidation for AI Bot or Human Auto-Pilot
      const nextProps = { ...properties };
      let cash = player.money;
      let liquidatedTotal = 0;

      const houseTiles = BOARD_TILES.filter(
        (t) =>
          nextProps[t.id]?.ownerId === player.id && nextProps[t.id].houses > 0
      ).sort((a, b) => (a.houseCost ?? 0) - (b.houseCost ?? 0));

      for (const tile of houseTiles) {
        while (cash < amount && nextProps[tile.id].houses > 0) {
          const refund = getSellHouseValue(tile);
          nextProps[tile.id] = {
            ...nextProps[tile.id],
            houses: nextProps[tile.id].houses - 1,
          };
          cash += refund;
          liquidatedTotal += refund;
        }
        if (cash >= amount) break;
      }

      if (cash < amount) {
        const mortgageTiles = BOARD_TILES.filter(
          (t) =>
            nextProps[t.id]?.ownerId === player.id &&
            nextProps[t.id].houses === 0 &&
            !nextProps[t.id].mortgaged &&
            Boolean(t.price)
        ).sort((a, b) => (a.price ?? 0) - (b.price ?? 0));

        for (const tile of mortgageTiles) {
          if (cash >= amount) break;
          const mVal = getMortgageValue(tile);
          nextProps[tile.id] = { ...nextProps[tile.id], mortgaged: true };
          cash += mVal;
          liquidatedTotal += mVal;
        }
      }

      if (liquidatedTotal > 0) {
        setProperties(nextProps);
        addFinancialLog(
          player,
          'income',
          liquidatedTotal,
          'Likuidasi Darurat',
          `Menjual/gadai aset untuk ${reason}`
        );
      }

      if (cash >= amount) {
        setPlayers((prev) =>
          prev.map((p) =>
            p.id === player.id ? { ...p, money: cash - amount } : p
          )
        );
        playCashOut();
        triggerCashTransfer(player.id, 'bank', amount);
        triggerFloatingEffect(
          tileIndex,
          `-${formatShortRupiah(amount)}`,
          '#9e1b22'
        );
        addFinancialLog(player, 'expense', amount, logTitle, reason);
        finishLanding(hadDouble);
        return;
      }

      const existingBankDebt = debts
        .filter((d) => d.debtorId === player.id && d.creditorId === 'bank')
        .reduce((sum, d) => sum + d.amount, 0);

      if (
        calculateMaxLiquidationCash(player.id, nextProps) === 0 &&
        existingBankDebt >= 300_000
      ) {
        playCashOut();
        addLog(`${player.name} bangkrut (${reason})!`, player.color);
        setPlayers((prev) => {
          const next = prev.map((p) =>
            p.id === player.id ? { ...p, money: 0, bankrupt: true } : p
          );
          checkWinner(next);
          return next;
        });
        finishLanding(false);
        return;
      }

      const paidNow = Math.max(0, cash);
      const shortfall = amount - paidNow;
      setPlayers((prev) =>
        prev.map((p) => (p.id === player.id ? { ...p, money: 0 } : p))
      );
      if (paidNow > 0) {
        triggerCashTransfer(player.id, 'bank', paidNow);
        addFinancialLog(
          player,
          'expense',
          paidNow,
          logTitle,
          `${reason} (sebagian tunai)`
        );
      }
      playCashOut();
      bumpStat(player.id, { debtsCreated: shortfall, debtCount: 1 });
      setDebts((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          debtorId: player.id,
          creditorId: 'bank',
          tileId: tileIndex,
          tileName: reason,
          amount: shortfall,
        },
      ]);
      addLog(
        `${player.name} mencatat hutang darurat ${formatShortRupiah(shortfall)} ke Bank.`,
        player.color
      );
      finishLanding(hadDouble);
    },
    [
      addFinancialLog,
      addLog,
      autoPilot,
      bumpStat,
      checkWinner,
      debts,
      finishLanding,
      properties,
      triggerCashTransfer,
      triggerFloatingEffect,
    ]
  );

  const resolveTileLanding = useCallback(
    (
      player: Player,
      tileIndex: number,
      diceTotal: number,
      hadDouble: boolean
    ) => {
      const tile = BOARD_TILES[tileIndex];

      if (tile.type === 'start' || tile.type === 'jail' || tile.type === 'free_parking') {
        finishLanding(hadDouble);
        return;
      }

      if (tile.type === 'go_to_jail') {
        playJail();
        bumpStat(player.id, { jailVisits: 1 });
        triggerFloatingEffect(10, 'MASUK SEL!', '#9e1b22');
        triggerSpecialEffect('jail', 10);
        addLog(`${player.name} mendarat di Masuk Penjara!`, player.color);
        setPlayers((prev) =>
          prev.map((p) =>
            p.id === player.id ? { ...p, position: 10, inJail: true, jailTurns: 0 } : p
          )
        );
        setExtraTurn(false);
        setDoublesCount(0);
        setPhase('turn_end');
        return;
      }

      if (tile.type === 'tax' && tile.taxAmount) {
        if (activeGlobalEvent?.effect === 'tax_holiday') {
          triggerFloatingEffect(tileIndex, 'BEBAS PAJAK!', '#1b5e3f');
          addLog(
            `Hari Bebas Pajak! ${player.name} bebas dari ${tile.name}.`,
            '#1b5e3f'
          );
          finishLanding(hadDouble);
          return;
        }
        chargeBankExpense(
          player,
          tile.taxAmount,
          tile.name,
          tileIndex,
          hadDouble,
          'Pajak'
        );
        return;
      }

      if (tile.type === 'chance' || tile.type === 'community') {
        const deckType = tile.type;
        const currentDeck = deckType === 'chance' ? chanceDeck : communityDeck;
        const topCard =
          currentDeck[0] ??
          (deckType === 'chance' ? CHANCE_CARDS[0] : COMMUNITY_CARDS[0]);

        // Rotate drawn top card to the bottom of the deck
        if (deckType === 'chance') {
          setChanceDeck((prev) => [...prev.slice(1), topCard]);
        } else {
          setCommunityDeck((prev) => [...prev.slice(1), topCard]);
        }

        setPhase('action_required');
        bumpStat(player.id, { cardsDrawn: 1 });
        // Phase 1: Lift & flip top card off the 3D deck toward the active player's side
        playCardFlip();
        setCardAnim({ deck: deckType, phase: 'drawing', playerId: player.id });

        const holdTimerId = bgSetTimeout(() => {
          setCardAnim({ deck: deckType, phase: 'holding', playerId: player.id });
          setActiveCard(topCard);
        }, 560);
        timersRef.current.push(holdTimerId);
        return;
      }

      // Property, Station, or Utility
      const prop = properties[tile.id];
      if (!prop || prop.ownerId === null) {
        setPendingBuyTile(tile);
        setPhase('action_required');
        return;
      }

      if (prop.ownerId === player.id) {
        addLog(`${player.name} singgah kembali di properti miliknya (${tile.name}).`, player.color);
        setPendingOwnTile(tile);
        setPhase('action_required');
        return;
      }

      // Pay rent to owner (skip if mortgaged)
      if (prop.mortgaged) {
        addLog(`${tile.name} sedang digadai, bebas uang sewa.`, player.color);
        finishLanding(hadDouble);
        return;
      }

      const owner = players.find((p) => p.id === prop.ownerId);
      if (!owner || owner.bankrupt) {
        finishLanding(hadDouble);
        return;
      }

      let rentAmount = 0;
      let monopolyBonus = false;
      if (tile.type === 'property' && tile.rent) {
        monopolyBonus =
          prop.houses === 0 &&
          hasActiveColorMonopoly(tile.group, owner.id, properties);
        rentAmount = monopolyBonus
          ? tile.rent[0] * 2
          : tile.rent[prop.houses] ?? tile.rent[0];
        if (activeGlobalEvent?.effect === 'tourism_boom') {
          rentAmount = Math.round((rentAmount * 1.25) / 1000) * 1000;
        }
      } else if (tile.type === 'station' && tile.rent) {
        const ownedStations = BOARD_TILES.filter(
          (t) =>
            t.type === 'station' &&
            properties[t.id]?.ownerId === owner.id &&
            !properties[t.id]?.mortgaged
        ).length;
        rentAmount = tile.rent[Math.max(0, ownedStations - 1)] ?? 25_000;
        if (activeGlobalEvent?.effect === 'transport_promo') {
          rentAmount = Math.round((rentAmount * 0.7) / 1000) * 1000;
        }
      } else if (tile.type === 'utility') {
        const ownedUtilities = BOARD_TILES.filter(
          (t) =>
            t.type === 'utility' &&
            properties[t.id]?.ownerId === owner.id &&
            !properties[t.id]?.mortgaged
        ).length;
        rentAmount = diceTotal * (ownedUtilities >= 2 ? 10_000 : 4_000);
      }

      // Human player gets RentPaymentModal (Pay Now or Pay Later as Debt)
      if (!player.isBot) {
        setPendingRent({
          debtorId: player.id,
          creditorId: owner.id,
          tile,
          amount: rentAmount,
          houses: prop.houses,
          monopolyBonus,
        });
        setPhase('action_required');
        return;
      }

      // AI Bot pays immediately if affordable, otherwise records a debt
      if (player.money >= rentAmount) {
        setPlayers((prev) =>
          prev.map((p) => {
            if (p.id === player.id) return { ...p, money: p.money - rentAmount };
            if (p.id === owner.id) return { ...p, money: p.money + rentAmount };
            return p;
          })
        );
        addFinancialLog(
          player,
          'expense',
          rentAmount,
          'Bayar Sewa',
          `Ke ${owner.name} (berhenti di ${tile.name})`
        );
        bumpStat(player.id, { rentPaid: rentAmount });
        addFinancialLog(
          owner,
          'income',
          rentAmount,
          'Sewa Masuk',
          `Dari ${player.name} (berhenti di ${tile.name})`
        );
        triggerCashTransfer(player.id, owner.id, rentAmount);
        if (!owner.isBot) {
          playCashIn();
        } else {
          playCashOut();
        }
      } else {
        bumpStat(player.id, { debtsCreated: rentAmount, debtCount: 1 });
        setDebts((prev) => [
          ...prev,
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            debtorId: player.id,
            creditorId: owner.id,
            tileId: tile.id,
            tileName: tile.name,
            amount: rentAmount,
          },
        ]);
      }
      finishLanding(hadDouble);
    },
    [
      activeGlobalEvent,
      addFinancialLog,
      addLog,
      bumpStat,
      chanceDeck,
      chargeBankExpense,
      communityDeck,
      finishLanding,
      players,
      properties,
      triggerCashTransfer,
      triggerFloatingEffect,
      triggerSpecialEffect,
    ]
  );

  const animateSteps = useCallback(
    (player: Player, steps: number, diceTotal: number, hadDouble: boolean) => {
      setPhase('moving');
      let currentStep = 0;
      let pos = player.position;
      let runningMoney = player.money;
      const startBonus =
        activeGlobalEvent?.effect === 'start_bonus'
          ? START_PASS_BONUS + 100_000
          : START_PASS_BONUS;

      const stepOnce = () => {
        currentStep += 1;
        pos = (pos + 1) % 40;
        const passedStart = pos === 0;
        if (passedStart) {
          runningMoney += startBonus;
        }
        playPawnStep();

        setPlayers((prev) =>
          prev.map((p) => {
            if (p.id !== player.id) return p;
            return {
              ...p,
              position: pos,
              money: passedStart ? p.money + startBonus : p.money,
            };
          })
        );

        if (passedStart) {
          playCashIn();
          triggerCashTransfer('bank', player.id, startBonus);
          triggerFloatingEffect(0, `+${formatShortRupiah(startBonus)}`, '#1b5e3f');
          addFinancialLog(
            player,
            'income',
            startBonus,
            'Bonus MULAI',
            activeGlobalEvent?.effect === 'start_bonus'
              ? 'Melewati petak MULAI (+Stimulus Ekonomi)'
              : 'Melewati petak MULAI'
          );
        }

        if (currentStep < steps) {
          const id = bgSetTimeout(
            stepOnce,
            Math.round(190 / settings.animationSpeed)
          );
          timersRef.current.push(id);
        } else {
          const id = bgSetTimeout(() => {
            resolveTileLanding(
              { ...player, position: pos, money: runningMoney },
              pos,
              diceTotal,
              hadDouble
            );
          }, Math.round(260 / settings.animationSpeed));
          timersRef.current.push(id);
        }
      };

      const id = bgSetTimeout(
        stepOnce,
        Math.round(180 / settings.animationSpeed)
      );
      timersRef.current.push(id);
    },
    [
      activeGlobalEvent,
      addFinancialLog,
      resolveTileLanding,
      settings.animationSpeed,
      triggerCashTransfer,
      triggerFloatingEffect,
    ]
  );

  const handleRollDice = useCallback((isAutoRoll = false) => {
    const player = players[activePlayerIndex];
    if (!player || phase !== 'ready_to_roll') return;

    setAutoRollTimeLeft(settings.autoRollSeconds || AUTO_ROLL_SECONDS);
    setPhase('rolling');
    playDiceRoll();
    if (isAutoRoll) {
      addLog(`Waktu habis! Auto-roll untuk ${player.name}.`, player.color);
    }
    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    const isDouble = d1 === d2;
    const total = d1 + d2;

    const id = bgSetTimeout(() => {
      setDice([d1, d2]);

      // Handle jail turn
      if (player.inJail) {
        if (isDouble) {
          addLog(
            `${player.name} mendapat double (${d1}+${d2}) dan bebas dari Penjara!`,
            player.color
          );
          setPlayers((prev) =>
            prev.map((p) =>
              p.id === player.id ? { ...p, inJail: false, jailTurns: 0 } : p
            )
          );
          setExtraTurn(false);
          animateSteps({ ...player, inJail: false }, total, total, false);
        } else {
          const nextTurns = player.jailTurns + 1;
          if (nextTurns >= 3) {
            playCashOut();
            triggerCashTransfer(player.id, 'bank', JAIL_BAIL);
            addFinancialLog(
              player,
              'expense',
              JAIL_BAIL,
              'Tebusan Penjara',
              'Bebas setelah 3 giliran di Penjara'
            );
            setPlayers((prev) =>
              prev.map((p) =>
                p.id === player.id
                  ? { ...p, inJail: false, jailTurns: 0, money: Math.max(0, p.money - JAIL_BAIL) }
                  : p
              )
            );
            animateSteps({ ...player, inJail: false }, total, total, false);
          } else {
            addLog(
              `${player.name} melempar ${d1}+${d2} dan masih di Penjara (${nextTurns}/3).`,
              player.color
            );
            setPlayers((prev) =>
              prev.map((p) =>
                p.id === player.id ? { ...p, jailTurns: nextTurns } : p
              )
            );
            setPhase('turn_end');
          }
        }
        return;
      }

      // Check 3x consecutive doubles -> Jail
      const nextDoubles = isDouble ? doublesCount + 1 : 0;
      setDoublesCount(nextDoubles);

      if (nextDoubles >= 3) {
        playJail();
        bumpStat(player.id, { jailVisits: 1 });
        triggerFloatingEffect(10, '3× DOUBLE! SEL', '#9e1b22');
        triggerSpecialEffect('jail', 10);
        addLog(
          `${player.name} mendapat 3x double berturut-turut! Masuk Penjara.`,
          player.color
        );
        setPlayers((prev) =>
          prev.map((p) =>
            p.id === player.id ? { ...p, position: 10, inJail: true, jailTurns: 0 } : p
          )
        );
        setDoublesCount(0);
        setExtraTurn(false);
        setPhase('turn_end');
        return;
      }

      addLog(
        `${player.name} melempar dadu ${d1} + ${d2} = ${total}${isDouble ? ' (Double!)' : ''}.`,
        player.color
      );
      if (isDouble) {
        triggerFloatingEffect(player.position, 'DOUBLE!', '#d97706');
      }
      setExtraTurn(isDouble);
      animateSteps(player, total, total, isDouble);
    }, Math.round(650 / settings.animationSpeed));
    timersRef.current.push(id);
  }, [activePlayerIndex, addFinancialLog, addLog, animateSteps, bumpStat, doublesCount, phase, players, settings.animationSpeed, settings.autoRollSeconds, triggerCashTransfer]);

  const handlePayBail = useCallback(() => {
    const player = players[activePlayerIndex];
    if (!player || !player.inJail || player.money < JAIL_BAIL) return;
    setPlayers((prev) =>
      prev.map((p) =>
        p.id === player.id
          ? { ...p, inJail: false, jailTurns: 0, money: p.money - JAIL_BAIL }
          : p
      )
    );
    playCashOut();
    triggerCashTransfer(player.id, 'bank', JAIL_BAIL);
    addFinancialLog(
      player,
      'expense',
      JAIL_BAIL,
      'Tebusan Penjara',
      'Membayar tebusan keluar dari Penjara'
    );
    setRollPromptKey((k) => k + 1);
  }, [activePlayerIndex, addFinancialLog, players, triggerCashTransfer]);

  const handleBuyProperty = useCallback(() => {
    const player = players[activePlayerIndex];
    if (!player || !pendingBuyTile || !pendingBuyTile.price) return;
    if (player.money < pendingBuyTile.price) return;

    setPlayers((prev) =>
      prev.map((p) =>
        p.id === player.id ? { ...p, money: p.money - pendingBuyTile.price! } : p
      )
    );
    const nextProps = {
      ...properties,
      [pendingBuyTile.id]: { ownerId: player.id, houses: 0 },
    };
    setProperties(nextProps);
    if (
      pendingBuyTile.group &&
      hasColorMonopoly(pendingBuyTile.group, player.id, nextProps)
    ) {
      triggerSpecialEffect('monopoly', pendingBuyTile.id);
    }
    playCashOut();
    triggerCashTransfer(player.id, 'bank', pendingBuyTile.price);
    addFinancialLog(
      player,
      'expense',
      pendingBuyTile.price,
      'Beli Properti',
      `Membeli ${pendingBuyTile.name}`
    );
    setPendingBuyTile(null);
    finishLanding(extraTurn);
  }, [activePlayerIndex, addFinancialLog, extraTurn, finishLanding, pendingBuyTile, players, properties, triggerCashTransfer, triggerSpecialEffect]);

  const handleSkipBuy = useCallback(() => {
    const player = players[activePlayerIndex];
    const skippedTile = pendingBuyTile;
    if (player && skippedTile) {
      addLog(`${player.name} melewati pembelian ${skippedTile.name}.`, player.color);
    }
    setPendingBuyTile(null);

    const aliveCount = players.filter((p) => !p.bankrupt).length;
    if (skippedTile && aliveCount >= 2) {
      setActiveAuction({
        tile: skippedTile,
        currentBid: 10_000,
        highestBidderId: null,
        endAt: Date.now() + 10_000,
        durationSec: 10,
      });
      setPhase('action_required');
      return;
    }

    finishLanding(extraTurn);
  }, [activePlayerIndex, addLog, extraTurn, finishLanding, pendingBuyTile, players]);

  const handlePlaceAuctionBid = useCallback(
    (bidderId: number, amount: number) => {
      setActiveAuction((prev) => {
        if (!prev) return prev;
        const bidder = players.find((p) => p.id === bidderId);
        if (!bidder || bidder.bankrupt || bidder.money < amount) return prev;
        if (prev.highestBidderId === bidderId) return prev;

        const minRequired =
          prev.highestBidderId === null ? 10_000 : prev.currentBid + 10_000;
        if (amount < minRequired) return prev;

        playTick();
        return {
          ...prev,
          currentBid: amount,
          highestBidderId: bidderId,
          endAt: Date.now() + 5_000,
          durationSec: 5,
        };
      });
    },
    [players]
  );

  const handleFinishAuction = useCallback(() => {
    if (!activeAuction) return;
    const { tile, currentBid, highestBidderId } = activeAuction;
    setActiveAuction(null);

    if (highestBidderId !== null) {
      const winner = players.find((p) => p.id === highestBidderId);
      if (winner && !winner.bankrupt && winner.money >= currentBid) {
        setPlayers((prev) =>
          prev.map((p) =>
            p.id === winner.id ? { ...p, money: p.money - currentBid } : p
          )
        );
        const nextProps = {
          ...properties,
          [tile.id]: { ownerId: winner.id, houses: 0 },
        };
        setProperties(nextProps);
        if (tile.group && hasColorMonopoly(tile.group, winner.id, nextProps)) {
          triggerSpecialEffect('monopoly', tile.id);
        }
        playCashIn();
        triggerCashTransfer(winner.id, 'bank', currentBid);
        addFinancialLog(
          winner,
          'expense',
          currentBid,
          'Menang Lelang',
          `Memenangkan lelang ${tile.name}`
        );
      }
    }

    finishLanding(extraTurn);
  }, [
    activeAuction,
    addFinancialLog,
    extraTurn,
    finishLanding,
    players,
    properties,
    triggerCashTransfer,
    triggerSpecialEffect,
  ]);

  const handlePayRentNow = useCallback(() => {
    if (!pendingRent) return;
    const { debtorId, creditorId, amount, tile } = pendingRent;
    const debtor = players.find((p) => p.id === debtorId);
    const creditor = players.find((p) => p.id === creditorId);
    if (!debtor || !creditor || debtor.money < amount) return;

    setPlayers((prev) =>
      prev.map((p) => {
        if (p.id === debtorId) return { ...p, money: p.money - amount };
        if (p.id === creditorId) return { ...p, money: p.money + amount };
        return p;
      })
    );
    playCashOut();
    bumpStat(debtor.id, { rentPaid: amount });
    triggerCashTransfer(debtor.id, creditor.id, amount);
    triggerFloatingEffect(debtor.position, `-${formatShortRupiah(amount)}`, '#9e1b22');
    addFinancialLog(
      debtor,
      'expense',
      amount,
      'Bayar Sewa',
      `Ke ${creditor.name} (berhenti di ${tile.name})`
    );
    addFinancialLog(
      creditor,
      'income',
      amount,
      'Sewa Masuk',
      `Dari ${debtor.name} (berhenti di ${tile.name})`
    );
    setPendingRent(null);
    finishLanding(extraTurn);
  }, [addFinancialLog, bumpStat, extraTurn, finishLanding, pendingRent, players, triggerCashTransfer]);

  const handlePayRentLater = useCallback(() => {
    if (!pendingRent) return;
    bumpStat(pendingRent.debtorId, {
      debtsCreated: pendingRent.amount,
      debtCount: 1,
    });
    setDebts((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        debtorId: pendingRent.debtorId,
        creditorId: pendingRent.creditorId,
        tileId: pendingRent.tile.id,
        tileName: pendingRent.tile.name,
        amount: pendingRent.amount,
      },
    ]);
    setPendingRent(null);
    finishLanding(extraTurn);
  }, [bumpStat, extraTurn, finishLanding, pendingRent]);

  const handleSettleDebt = useCallback(
    (debtId: string) => {
      const debt = debts.find((d) => d.id === debtId);
      if (!debt) return;
      const debtor = players.find((p) => p.id === debt.debtorId);
      const isBankDebt = debt.creditorId === 'bank';
      const creditor = isBankDebt
        ? null
        : players.find((p) => p.id === debt.creditorId);
      if (!debtor || (!isBankDebt && !creditor) || debtor.money < debt.amount) {
        return;
      }

      setPlayers((prev) =>
        prev.map((p) => {
          if (p.id === debt.debtorId) return { ...p, money: p.money - debt.amount };
          if (!isBankDebt && p.id === debt.creditorId) {
            return { ...p, money: p.money + debt.amount };
          }
          return p;
        })
      );
      if (!isBankDebt && creditor && !creditor.isBot && debtor.isBot) {
        playCashIn();
      } else {
        playCashOut();
      }
      triggerCashTransfer(
        debtor.id,
        isBankDebt ? 'bank' : creditor!.id,
        debt.amount
      );
      if (!isBankDebt) {
        bumpStat(debtor.id, { rentPaid: debt.amount });
      }
      addFinancialLog(
        debtor,
        'expense',
        debt.amount,
        isBankDebt ? 'Lunasi Hutang Bank' : 'Lunasi Hutang',
        isBankDebt
          ? debt.tileName
          : `Ke ${creditor!.name} (sewa ${debt.tileName})`
      );
      if (!isBankDebt && creditor) {
        addFinancialLog(
          creditor,
          'income',
          debt.amount,
          'Pelunasan Hutang',
          `Dari ${debtor.name} (sewa ${debt.tileName})`
        );
      }
      setDebts((prev) => prev.filter((d) => d.id !== debtId));
    },
    [addFinancialLog, bumpStat, debts, players, triggerCashTransfer]
  );

  const handleEmergencySellHouse = useCallback(
    (tileId: number) => {
      if (!pendingInsolvency) return;
      const player = players.find((p) => p.id === pendingInsolvency.playerId);
      const tile = BOARD_TILES[tileId];
      const prop = properties[tileId];
      if (!player || !tile || !prop || prop.ownerId !== player.id || prop.houses <= 0) {
        return;
      }
      const refund = getSellHouseValue(tile);
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === player.id ? { ...p, money: p.money + refund } : p
        )
      );
      setProperties((prev) => ({
        ...prev,
        [tileId]: { ...prop, houses: prop.houses - 1 },
      }));
      playCashIn();
      triggerCashTransfer('bank', player.id, refund);
      addFinancialLog(
        player,
        'income',
        refund,
        'Jual Darurat',
        `Menjual bangunan di ${tile.name}`
      );
    },
    [addFinancialLog, pendingInsolvency, players, properties, triggerCashTransfer]
  );

  const handleEmergencyMortgage = useCallback(
    (tileId: number) => {
      if (!pendingInsolvency) return;
      const player = players.find((p) => p.id === pendingInsolvency.playerId);
      const tile = BOARD_TILES[tileId];
      const prop = properties[tileId];
      if (
        !player ||
        !tile ||
        !tile.price ||
        !prop ||
        prop.ownerId !== player.id ||
        prop.houses > 0 ||
        prop.mortgaged
      ) {
        return;
      }
      const mVal = getMortgageValue(tile);
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === player.id ? { ...p, money: p.money + mVal } : p
        )
      );
      setProperties((prev) => ({
        ...prev,
        [tileId]: { ...prop, mortgaged: true },
      }));
      playCashIn();
      triggerCashTransfer('bank', player.id, mVal);
      addFinancialLog(
        player,
        'income',
        mVal,
        'Gadai Darurat',
        `Menggadaikan ${tile.name}`
      );
    },
    [addFinancialLog, pendingInsolvency, players, properties, triggerCashTransfer]
  );

  const handleEmergencyPayNow = useCallback(() => {
    if (!pendingInsolvency) return;
    const player = players.find((p) => p.id === pendingInsolvency.playerId);
    if (!player || player.money < pendingInsolvency.amountOwed) return;
    const { amountOwed, reason, hadDouble, logTitle } = pendingInsolvency;
    setPendingInsolvency(null);
    setPlayers((prev) =>
      prev.map((p) =>
        p.id === player.id ? { ...p, money: p.money - amountOwed } : p
      )
    );
    playCashOut();
    triggerCashTransfer(player.id, 'bank', amountOwed);
    triggerFloatingEffect(
      player.position,
      `-${formatShortRupiah(amountOwed)}`,
      '#9e1b22'
    );
    addFinancialLog(player, 'expense', amountOwed, logTitle, reason);
    finishLanding(hadDouble);
  }, [
    addFinancialLog,
    finishLanding,
    pendingInsolvency,
    players,
    triggerCashTransfer,
    triggerFloatingEffect,
  ]);

  const handleEmergencyConvertToBankDebt = useCallback(() => {
    if (!pendingInsolvency) return;
    const player = players.find((p) => p.id === pendingInsolvency.playerId);
    if (!player) return;
    const { amountOwed, reason, hadDouble, logTitle } = pendingInsolvency;
    const paidNow = Math.min(player.money, amountOwed);
    const shortfall = Math.max(0, amountOwed - paidNow);
    setPendingInsolvency(null);
    setPlayers((prev) =>
      prev.map((p) =>
        p.id === player.id ? { ...p, money: p.money - paidNow } : p
      )
    );
    if (paidNow > 0) {
      triggerCashTransfer(player.id, 'bank', paidNow);
      addFinancialLog(
        player,
        'expense',
        paidNow,
        logTitle,
        `${reason} (sebagian tunai)`
      );
    }
    playCashOut();
    if (shortfall > 0) {
      bumpStat(player.id, { debtsCreated: shortfall, debtCount: 1 });
      setDebts((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          debtorId: player.id,
          creditorId: 'bank',
          tileId: player.position,
          tileName: reason,
          amount: shortfall,
        },
      ]);
      addLog(
        `${player.name} mencatat hutang darurat ${formatShortRupiah(shortfall)} ke Bank.`,
        player.color
      );
    }
    finishLanding(hadDouble);
  }, [
    addFinancialLog,
    addLog,
    bumpStat,
    finishLanding,
    pendingInsolvency,
    players,
    triggerCashTransfer,
  ]);

  const handleEmergencyDeclareBankrupt = useCallback(() => {
    if (!pendingInsolvency) return;
    const player = players.find((p) => p.id === pendingInsolvency.playerId);
    const reason = pendingInsolvency.reason;
    setPendingInsolvency(null);
    if (player) {
      playCashOut();
      addLog(`${player.name} menyatakan bangkrut (${reason})!`, player.color);
      setPlayers((prev) => {
        const next = prev.map((p) =>
          p.id === player.id ? { ...p, money: 0, bankrupt: true } : p
        );
        checkWinner(next);
        return next;
      });
    }
    finishLanding(false);
  }, [addLog, checkWinner, finishLanding, pendingInsolvency, players]);

  const handleConfirmCard = useCallback(() => {
    const player = players[activePlayerIndex];
    if (!player || !activeCard) return;

    const drawnCard = activeCard;
    const eff = drawnCard.effect;
    setActiveCard(null);

    // Phase 3: Animate card flipping back face-down & sliding underneath the bottom of the 3D deck
    playCardFlip();
    setCardAnim({
      deck: drawnCard.deck,
      phase: 'returning',
      playerId: player.id,
    });

    const finishCardId = bgSetTimeout(() => {
      setCardAnim(null);

      if (eff.type === 'money') {
        if (eff.amount >= 0) {
          playCashIn();
          bumpStat(player.id, { cardMoneyWon: eff.amount });
          triggerCashTransfer('bank', player.id, eff.amount);
          triggerFloatingEffect(player.position, `+${formatShortRupiah(eff.amount)}`, '#1b5e3f');
          addFinancialLog(
            player,
            'income',
            eff.amount,
            drawnCard.deck === 'chance' ? 'Kartu Kesempatan' : 'Kartu Dana Umum',
            drawnCard.title
          );
          setPlayers((prev) =>
            prev.map((p) =>
              p.id === player.id ? { ...p, money: p.money + eff.amount } : p
            )
          );
          finishLanding(extraTurn);
        } else {
          chargeBankExpense(
            player,
            Math.abs(eff.amount),
            drawnCard.title,
            player.position,
            extraTurn,
            drawnCard.deck === 'chance' ? 'Kartu Kesempatan' : 'Kartu Dana Umum'
          );
        }
        return;
      }

      if (eff.type === 'jail_free') {
        playCashIn();
        triggerFloatingEffect(player.position, 'BEBAS SEL!', '#1b5e3f');
        setPlayers((prev) =>
          prev.map((p) =>
            p.id === player.id
              ? { ...p, jailFreeCards: p.jailFreeCards + 1 }
              : p
          )
        );
        addLog(`${player.name} menyimpan Kartu Bebas Penjara!`, player.color);
        finishLanding(extraTurn);
        return;
      }

      if (eff.type === 'jail') {
        playJail();
        bumpStat(player.id, { jailVisits: 1 });
        triggerFloatingEffect(10, 'MASUK SEL!', '#9e1b22');
        triggerSpecialEffect('jail', 10);
        setPlayers((prev) =>
          prev.map((p) =>
            p.id === player.id ? { ...p, position: 10, inJail: true, jailTurns: 0 } : p
          )
        );
        setExtraTurn(false);
        setDoublesCount(0);
        setPhase('turn_end');
        return;
      }

      if (eff.type === 'move') {
        const passedStart = eff.passStartBonus && eff.target <= player.position;
        const startBonus =
          activeGlobalEvent?.effect === 'start_bonus'
            ? START_PASS_BONUS + 100_000
            : START_PASS_BONUS;
        setPlayers((prev) =>
          prev.map((p) =>
            p.id === player.id
              ? {
                  ...p,
                  position: eff.target,
                  money: passedStart ? p.money + startBonus : p.money,
                }
              : p
          )
        );
        if (passedStart) {
          playCashIn();
          triggerCashTransfer('bank', player.id, startBonus);
          triggerFloatingEffect(0, `+${formatShortRupiah(startBonus)}`, '#1b5e3f');
          addFinancialLog(
            player,
            'income',
            startBonus,
            'Bonus MULAI',
            activeGlobalEvent?.effect === 'start_bonus'
              ? 'Melewati petak MULAI (+Stimulus Ekonomi)'
              : 'Melewati petak MULAI'
          );
        }
        resolveTileLanding(
          {
            ...player,
            position: eff.target,
            money: passedStart ? player.money + startBonus : player.money,
          },
          eff.target,
          dice[0] + dice[1],
          extraTurn
        );
        return;
      }

      if (eff.type === 'move_relative') {
        const target = (player.position + eff.steps + 40) % 40;
        setPlayers((prev) =>
          prev.map((p) => (p.id === player.id ? { ...p, position: target } : p))
        );
        resolveTileLanding(
          { ...player, position: target },
          target,
          dice[0] + dice[1],
          extraTurn
        );
      }
    }, 600);
    timersRef.current.push(finishCardId);
  }, [
    activeCard,
    activeGlobalEvent,
    activePlayerIndex,
    addFinancialLog,
    bumpStat,
    chargeBankExpense,
    dice,
    extraTurn,
    finishLanding,
    players,
    resolveTileLanding,
    triggerCashTransfer,
  ]);

  const handleFinishOwnTile = useCallback(() => {
    setPendingOwnTile(null);
    finishLanding(extraTurn);
  }, [extraTurn, finishLanding]);

  const handleBuildHouse = useCallback(
    (tileId: number) => {
      const player = players[activePlayerIndex];
      const tile = BOARD_TILES[tileId];
      const prop = properties[tileId];
      if (!player || !tile || !tile.houseCost || !prop) return;
      if (pendingOwnTile?.id !== tileId || player.position !== tileId) return;
      const houseCost = getEffectiveHouseCost(tile, activeGlobalEvent);
      if (
        prop.ownerId !== player.id ||
        prop.mortgaged ||
        prop.houses >= 5 ||
        houseCost <= 0 ||
        player.money < houseCost
      ) {
        return;
      }

      const nextHouses = prop.houses + 1;
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === player.id ? { ...p, money: p.money - houseCost } : p
        )
      );
      setProperties((prev) => ({
        ...prev,
        [tileId]: { ...prop, houses: nextHouses },
      }));
      playBuild();
      bumpStat(player.id, { housesBuilt: 1 });
      triggerCashTransfer(player.id, 'bank', houseCost);
      triggerFloatingEffect(tileId, `-${formatShortRupiah(houseCost)}`, '#9e1b22');
      addFinancialLog(
        player,
        'expense',
        houseCost,
        nextHouses === 5 ? 'Bangun Hotel' : 'Bangun Rumah',
        `Membangun di ${tile.name}`
      );
    },
    [activeGlobalEvent, activePlayerIndex, addFinancialLog, bumpStat, pendingOwnTile, players, properties, triggerCashTransfer, triggerFloatingEffect]
  );

  const handleSellHouse = useCallback(
    (tileId: number) => {
      const player = players[activePlayerIndex];
      const tile = BOARD_TILES[tileId];
      const prop = properties[tileId];
      if (!player || !tile || !tile.houseCost || !prop) return;
      if (pendingOwnTile?.id !== tileId || player.position !== tileId) return;
      if (prop.ownerId !== player.id || prop.houses <= 0) return;

      const refund = getSellHouseValue(tile);
      const nextHouses = prop.houses - 1;
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === player.id ? { ...p, money: p.money + refund } : p
        )
      );
      setProperties((prev) => ({
        ...prev,
        [tileId]: { ...prop, houses: nextHouses },
      }));
      playCashIn();
      triggerCashTransfer('bank', player.id, refund);
      triggerFloatingEffect(tileId, `+${formatShortRupiah(refund)}`, '#1b5e3f');
      addFinancialLog(
        player,
        'income',
        refund,
        prop.houses === 5 ? 'Jual Hotel' : 'Jual Rumah',
        `Menjual bangunan di ${tile.name}`
      );
    },
    [activePlayerIndex, addFinancialLog, pendingOwnTile, players, properties, triggerCashTransfer, triggerFloatingEffect]
  );

  const handleUseJailFreeCard = useCallback(() => {
    const player = players[activePlayerIndex];
    if (!player || !player.inJail || player.jailFreeCards <= 0) return;
    playCashIn();
    setPlayers((prev) =>
      prev.map((p) =>
        p.id === player.id
          ? {
              ...p,
              inJail: false,
              jailTurns: 0,
              jailFreeCards: Math.max(0, p.jailFreeCards - 1),
            }
          : p
      )
    );
    addLog(`${player.name} memakai Kartu Bebas Penjara!`, player.color);
    setRollPromptKey((k) => k + 1);
  }, [activePlayerIndex, addLog, players]);

  const handleMortgageProperty = useCallback(
    (tileId: number) => {
      const player = players[activePlayerIndex];
      const tile = BOARD_TILES[tileId];
      const prop = properties[tileId];
      if (!player || !tile || !tile.price || !prop) return;
      if (pendingOwnTile?.id !== tileId || player.position !== tileId) return;
      if (prop.ownerId !== player.id || prop.houses > 0 || prop.mortgaged) return;

      const value = getMortgageValue(tile);
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === player.id ? { ...p, money: p.money + value } : p
        )
      );
      setProperties((prev) => ({
        ...prev,
        [tileId]: { ...prop, mortgaged: true },
      }));
      playCashIn();
      triggerCashTransfer('bank', player.id, value);
      addFinancialLog(
        player,
        'income',
        value,
        'Gadai Properti',
        `Menggadaikan ${tile.name}`
      );
    },
    [activePlayerIndex, addFinancialLog, pendingOwnTile, players, properties, triggerCashTransfer]
  );

  const handleUnmortgageProperty = useCallback(
    (tileId: number) => {
      const player = players[activePlayerIndex];
      const tile = BOARD_TILES[tileId];
      const prop = properties[tileId];
      if (!player || !tile || !tile.price || !prop) return;
      if (pendingOwnTile?.id !== tileId || player.position !== tileId) return;
      const cost = getUnmortgageCost(tile);
      if (prop.ownerId !== player.id || !prop.mortgaged || player.money < cost) {
        return;
      }

      setPlayers((prev) =>
        prev.map((p) =>
          p.id === player.id ? { ...p, money: p.money - cost } : p
        )
      );
      setProperties((prev) => ({
        ...prev,
        [tileId]: { ...prop, mortgaged: false },
      }));
      playCashOut();
      triggerCashTransfer(player.id, 'bank', cost);
      addFinancialLog(
        player,
        'expense',
        cost,
        'Tebus Gadai',
        `Menebus gadai ${tile.name}`
      );
    },
    [activePlayerIndex, addFinancialLog, pendingOwnTile, players, properties, triggerCashTransfer]
  );

  const handleExecuteTrade = useCallback(
    (offer: TradeOffer) => {
      const proposer = players.find((p) => p.id === offer.proposerId);
      const partner = players.find((p) => p.id === offer.partnerId);
      if (!proposer || !partner) return;

      const netProposerDelta = offer.requestCash - offer.offerCash;
      if (proposer.money + netProposerDelta < 0 || partner.money - netProposerDelta < 0) {
        return;
      }

      const nextProps = { ...properties };
      for (const id of offer.offerTileIds) {
        if (nextProps[id]?.ownerId === proposer.id) {
          nextProps[id] = { ...nextProps[id], ownerId: partner.id };
        }
      }
      for (const id of offer.requestTileIds) {
        if (nextProps[id]?.ownerId === partner.id) {
          nextProps[id] = { ...nextProps[id], ownerId: proposer.id };
        }
      }
      setProperties(nextProps);

      for (const id of offer.offerTileIds) {
        const tile = BOARD_TILES[id];
        if (tile?.group && hasColorMonopoly(tile.group, partner.id, nextProps)) {
          triggerSpecialEffect('monopoly', tile.id);
          break;
        }
      }
      for (const id of offer.requestTileIds) {
        const tile = BOARD_TILES[id];
        if (tile?.group && hasColorMonopoly(tile.group, proposer.id, nextProps)) {
          triggerSpecialEffect('monopoly', tile.id);
          break;
        }
      }

      const jailDelta =
        (offer.requestJailFree ? 1 : 0) - (offer.offerJailFree ? 1 : 0);

      setPlayers((prev) =>
        prev.map((p) => {
          if (p.id === proposer.id) {
            return {
              ...p,
              money: p.money + netProposerDelta,
              jailFreeCards: Math.max(0, p.jailFreeCards + jailDelta),
            };
          }
          if (p.id === partner.id) {
            return {
              ...p,
              money: p.money - netProposerDelta,
              jailFreeCards: Math.max(0, p.jailFreeCards - jailDelta),
            };
          }
          return p;
        })
      );

      if (netProposerDelta > 0) {
        playCashIn();
        triggerCashTransfer(partner.id, proposer.id, netProposerDelta);
        addFinancialLog(
          proposer,
          'income',
          netProposerDelta,
          'Tukar Properti',
          `Dari ${partner.name}`
        );
        addFinancialLog(
          partner,
          'expense',
          netProposerDelta,
          'Tukar Properti',
          `Ke ${proposer.name}`
        );
      } else if (netProposerDelta < 0) {
        const amt = Math.abs(netProposerDelta);
        playCashOut();
        triggerCashTransfer(proposer.id, partner.id, amt);
        addFinancialLog(
          proposer,
          'expense',
          amt,
          'Tukar Properti',
          `Ke ${partner.name}`
        );
        addFinancialLog(
          partner,
          'income',
          amt,
          'Tukar Properti',
          `Dari ${proposer.name}`
        );
      } else {
        playCardFlip();
      }

      addLog(
        `Kesepakatan tukar antara ${proposer.name} dan ${partner.name} selesai!`,
        proposer.color
      );
      setShowTradeModal(false);
    },
    [addFinancialLog, addLog, players, properties, triggerCashTransfer, triggerSpecialEffect]
  );

  const handleEndTurn = useCallback(() => {
    let nextIdx = activePlayerIndex;
    for (let offset = 1; offset <= players.length; offset++) {
      const candidate = (activePlayerIndex + offset) % players.length;
      if (!players[candidate].bankrupt) {
        nextIdx = candidate;
        break;
      }
    }

    const wrappedRound = nextIdx <= activePlayerIndex;
    setDoublesCount(0);
    setExtraTurn(false);
    setActivePlayerIndex(nextIdx);
    setRollPromptKey((k) => k + 1);
    setPhase('ready_to_roll');

    if (wrappedRound && gameRules.enableGlobalEvents) {
      const nextRound = completedRounds + 1;
      setCompletedRounds(nextRound);

      if (activeGlobalEvent) {
        if (activeGlobalEvent.remainingRounds <= 1) {
          addLog(
            `Kabar Nusantara berakhir: ${activeGlobalEvent.headline}.`,
            '#8c6d32'
          );
          setActiveGlobalEvent(null);
        } else {
          setActiveGlobalEvent({
            ...activeGlobalEvent,
            remainingRounds: activeGlobalEvent.remainingRounds - 1,
          });
        }
      } else if (nextRound >= 2 && nextRound % 2 === 0) {
        const pool = GLOBAL_NEWS_EVENTS.filter(
          (ev) => ev.id !== lastGlobalEventIdRef.current
        );
        const picked = pool[Math.floor(Math.random() * pool.length)] ?? GLOBAL_NEWS_EVENTS[0];
        const newEvent: GlobalNewsEvent = { ...picked, remainingRounds: 2 };
        lastGlobalEventIdRef.current = newEvent.id;
        setActiveGlobalEvent(newEvent);
        setNewsFlashEvent(newEvent);
        playCardFlip();
        addLog(
          `KABAR NUSANTARA: ${newEvent.headline} — ${newEvent.badge}!`,
          '#b89146'
        );
        const flashId = bgSetTimeout(() => {
          setNewsFlashEvent((cur) => (cur?.id === newEvent.id ? null : cur));
        }, 4800);
        timersRef.current.push(flashId);
      }
    }
  }, [
    activeGlobalEvent,
    activePlayerIndex,
    addLog,
    completedRounds,
    gameRules.enableGlobalEvents,
    players,
  ]);

  const isGameActive = phase !== 'setup' && phase !== 'game_over';

  const handleOpenPauseMenu = useCallback(() => {
    if (!isGameActive || isPaused) return;
    if (gameEndTimeRef.current !== null) {
      pausedRemainingMsRef.current = Math.max(
        0,
        gameEndTimeRef.current - Date.now()
      );
      gameEndTimeRef.current = null;
    }
    autoRollEndRef.current = null;
    setPauseTimeLeft(PAUSE_MAX_SECONDS);
    pauseEndRef.current = Date.now() + PAUSE_MAX_SECONDS * 1000;
    lastPauseTickRef.current = null;
    setIsPaused(true);
  }, [isGameActive, isPaused]);

  const handleResumeFromPause = useCallback(() => {
    if (
      pausedRemainingMsRef.current !== null &&
      gameRules.durationMinutes !== null
    ) {
      gameEndTimeRef.current = Date.now() + pausedRemainingMsRef.current;
      pausedRemainingMsRef.current = null;
    }
    pauseEndRef.current = null;
    lastPauseTickRef.current = null;
    setIsPaused(false);
  }, [gameRules.durationMinutes]);

  const handleQuitAndSave = useCallback(() => {
    const remainingSec =
      pausedRemainingMsRef.current !== null
        ? Math.ceil(pausedRemainingMsRef.current / 1000)
        : gameTimeLeft;

    saveMatchSnapshot({
      players,
      activePlayerIndex,
      properties,
      dice,
      doublesCount,
      extraTurn,
      debts,
      financialLogs,
      chatMessages,
      playerStats,
      gameRules,
      gameTimeLeft: remainingSec,
      chanceDeck,
      communityDeck,
      activeGlobalEvent,
      completedRounds,
      savedAt: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    });

    clearTimers();
    gameEndTimeRef.current = null;
    pausedRemainingMsRef.current = null;
    pauseEndRef.current = null;
    autoRollEndRef.current = null;
    setIsPaused(false);
    setPendingBuyTile(null);
    setPendingOwnTile(null);
    setActiveAuction(null);
    setPendingRent(null);
    setActiveCard(null);
    setCardAnim(null);
    setInspectedTile(null);
    setInspectedPlayerId(null);
    setShowTradeModal(false);
    setShowSettings(false);
    setEndGameVote(null);
    setFloatingEffects([]);
    setSpecialEffect(null);
    setPendingInsolvency(null);
    setPendingOnlineTrade(null);
    setActiveGlobalEvent(null);
    setNewsFlashEvent(null);
    recordedGameOverRef.current = false;
    setIsNewWealthRecord(false);
    setShowHallOfFame(false);
    setActiveBottomPanel('none');
    setAutoPilot(false);
    setAutoPilotNote(null);
    setSavedMatch(loadSavedMatch());
    setPhase('setup');
  }, [
    activePlayerIndex,
    chanceDeck,
    chatMessages,
    communityDeck,
    debts,
    dice,
    doublesCount,
    extraTurn,
    financialLogs,
    gameRules,
    gameTimeLeft,
    playerStats,
    players,
    properties,
  ]);

  // 30-second Pause Menu countdown
  useEffect(() => {
    if (onlineRole === 'guest' || !isPaused || !isGameActive) return;

    if (pauseEndRef.current === null) {
      pauseEndRef.current = Date.now() + PAUSE_MAX_SECONDS * 1000;
    }

    const intervalId = bgSetInterval(() => {
      if (pauseEndRef.current === null) return;
      const remaining = Math.max(
        0,
        Number(((pauseEndRef.current - Date.now()) / 1000).toFixed(1))
      );
      setPauseTimeLeft(remaining);
    }, 100);

    return () => bgClearInterval(intervalId);
  }, [isGameActive, isPaused]);

  useEffect(() => {
    if (!isPaused || !isGameActive) return;

    const sec = Math.ceil(pauseTimeLeft);
    if (sec >= 1 && sec <= 3 && lastPauseTickRef.current !== sec) {
      lastPauseTickRef.current = sec;
      playTick();
    }

    if (pauseTimeLeft <= 0) {
      handleResumeFromPause();
    }
  }, [handleResumeFromPause, isGameActive, isPaused, pauseTimeLeft]);

  // Match countdown timer (runs continuously regardless of turn phase or tab focus, paused during Pause Menu)
  useEffect(() => {
    if (onlineRole === 'guest' || !isGameActive || isPaused || gameRules.durationMinutes === null) return;

    if (gameEndTimeRef.current === null) {
      gameEndTimeRef.current =
        Date.now() +
        (gameTimeLeft > 0 ? gameTimeLeft : gameRules.durationMinutes * 60) * 1000;
    }

    const updateClock = () => {
      if (gameEndTimeRef.current === null) return;
      const remaining = Math.max(
        0,
        Math.ceil((gameEndTimeRef.current - Date.now()) / 1000)
      );
      setGameTimeLeft(remaining);

      if (remaining <= 0) {
        clearTimers();
        gameEndTimeRef.current = null;
        pausedRemainingMsRef.current = null;
        pauseEndRef.current = null;
        setIsPaused(false);
        setPendingBuyTile(null);
        setPendingOwnTile(null);
        setActiveAuction(null);
        setPendingRent(null);
        setActiveCard(null);
        setCardAnim(null);
        setInspectedTile(null);
        setShowSettings(false);
        setEndGameVote(null);
        setPendingInsolvency(null);
        setNewsFlashEvent(null);
        setEndReason('timeout');
        setPhase('game_over');
      }
    };

    updateClock();
    const intervalId = bgSetInterval(updateClock, 250);
    return () => bgClearInterval(intervalId);
  }, [gameRules.durationMinutes, isGameActive, isPaused]);

  // Custom win targets monitor (property count and/or money threshold)
  useEffect(() => {
    if (onlineRole === 'guest' || !isGameActive) return;
    if (gameRules.targetProperties === null && gameRules.targetMoney === null) {
      return;
    }

    for (const player of players) {
      if (player.bankrupt) continue;

      if (gameRules.targetProperties !== null) {
        const ownedCount = Object.values(properties).filter(
          (p) => p.ownerId === player.id
        ).length;
        if (ownedCount >= gameRules.targetProperties) {
          clearTimers();
          gameEndTimeRef.current = null;
          setPendingBuyTile(null);
          setActiveAuction(null);
          setPendingRent(null);
          setActiveCard(null);
          setCardAnim(null);
          setInspectedTile(null);
          setShowSettings(false);
          setEndGameVote(null);
          setPendingInsolvency(null);
          setNewsFlashEvent(null);
          setTargetWinnerId(player.id);
          setEndReason('property_target');
          setPhase('game_over');
          return;
        }
      }

      if (
        gameRules.targetMoney !== null &&
        player.money >= gameRules.targetMoney
      ) {
        clearTimers();
        gameEndTimeRef.current = null;
        setPendingBuyTile(null);
        setPendingOwnTile(null);
        setActiveAuction(null);
        setPendingRent(null);
        setActiveCard(null);
        setCardAnim(null);
        setInspectedTile(null);
        setShowSettings(false);
        setEndGameVote(null);
        setPendingInsolvency(null);
        setNewsFlashEvent(null);
        setTargetWinnerId(player.id);
        setEndReason('money_target');
        setPhase('game_over');
        return;
      }
    }
  }, [
    gameRules.targetMoney,
    gameRules.targetProperties,
    isGameActive,
    players,
    properties,
  ]);

  // Play celebratory fanfare when game ends & clear saved snapshot
  useEffect(() => {
    if (phase === 'game_over') {
      playWin();
      clearSavedMatch();
      setSavedMatch(null);
    }
  }, [phase]);

  // Dramatic audio cue for the final 10 seconds of a timed match
  useEffect(() => {
    if (
      !isGameActive ||
      isPaused ||
      gameRules.durationMinutes === null ||
      gameTimeLeft > 10 ||
      gameTimeLeft <= 0
    ) {
      if (!isGameActive || gameTimeLeft > 10) {
        lastFinalCountdownRef.current = null;
      }
      return;
    }

    if (lastFinalCountdownRef.current !== gameTimeLeft) {
      lastFinalCountdownRef.current = gameTimeLeft;
      playFinalCountdown(gameTimeLeft);
    }
  }, [gameRules.durationMinutes, gameTimeLeft, isGameActive, isPaused]);

  // Auto-save match progress to localStorage
  useEffect(() => {
    if (onlineRole !== 'none' || !isGameActive) return;
    saveMatchSnapshot({
      players,
      activePlayerIndex,
      properties,
      dice,
      doublesCount,
      extraTurn,
      debts,
      financialLogs,
      chatMessages,
      playerStats,
      gameRules,
      gameTimeLeft,
      chanceDeck,
      communityDeck,
      activeGlobalEvent,
      completedRounds,
      savedAt: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    });
  }, [
    activePlayerIndex,
    chanceDeck,
    chatMessages,
    communityDeck,
    debts,
    dice,
    doublesCount,
    extraTurn,
    financialLogs,
    gameRules,
    gameTimeLeft,
    isGameActive,
    playerStats,
    players,
    properties,
  ]);

  // Bot AI auto-voting on End Game Consent proposal
  useEffect(() => {
    if (onlineRole === 'guest' || !endGameVote || !isGameActive) return;
    const alivePlayers = players.filter((p) => !p.bankrupt);
    const hasRejection = alivePlayers.some(
      (p) => endGameVote.votes[p.id] === 'rejected'
    );
    if (hasRejection) return;

    const pendingBots = alivePlayers.filter(
      (p) => p.isBot && endGameVote.votes[p.id] === 'pending'
    );
    if (pendingBots.length === 0) return;

    const ids = pendingBots.map((bot, idx) =>
      bgSetTimeout(() => {
        handleCastEndGameVote(bot.id, 'approved');
      }, 900 + idx * 450)
    );
    return () => ids.forEach((id) => bgClearTimeout(id));
  }, [endGameVote, handleCastEndGameVote, isGameActive, players]);

  // Resolve End Game Consent proposal when all approve or any rejects
  useEffect(() => {
    if (!endGameVote || !isGameActive) return;
    const alivePlayers = players.filter((p) => !p.bankrupt);
    const hasRejection = alivePlayers.some(
      (p) => endGameVote.votes[p.id] === 'rejected'
    );
    if (hasRejection) {
      const id = bgSetTimeout(() => {
        setEndGameVote(null);
      }, 1600);
      return () => bgClearTimeout(id);
    }

    const allApproved =
      alivePlayers.length > 0 &&
      alivePlayers.every((p) => endGameVote.votes[p.id] === 'approved');
    if (allApproved) {
      const id = bgSetTimeout(() => {
        finalizeEndGameManual();
      }, 650);
      return () => bgClearTimeout(id);
    }
  }, [endGameVote, finalizeEndGameManual, isGameActive, players]);

  // Reset auto-roll countdown whenever a new roll prompt or setting begins
  useEffect(() => {
    setAutoRollTimeLeft(settings.autoRollSeconds || AUTO_ROLL_SECONDS);
    autoRollEndRef.current = null;
    lastAutoRollTickRef.current = null;
  }, [rollPromptKey, activePlayerIndex, settings.autoRollSeconds]);

  // Auto-Roll countdown for human players (Host/local authoritative)
  useEffect(() => {
    const current = players[activePlayerIndex];
    const shouldTick =
      onlineRole !== 'guest' &&
      settings.autoRollSeconds > 0 &&
      !isPaused &&
      !autoPilot &&
      phase === 'ready_to_roll' &&
      Boolean(current) &&
      !current.isBot &&
      !current.bankrupt &&
      !pendingBuyTile &&
      !pendingOwnTile &&
      !pendingInsolvency &&
      !activeAuction &&
      !pendingRent &&
      !activeCard;

    if (!shouldTick) {
      autoRollEndRef.current = null;
      return;
    }

    if (autoRollEndRef.current === null) {
      autoRollEndRef.current = Date.now() + autoRollTimeLeft * 1000;
    }

    const intervalId = bgSetInterval(() => {
      if (autoRollEndRef.current === null) return;
      const remaining = Math.max(
        0,
        Number(((autoRollEndRef.current - Date.now()) / 1000).toFixed(1))
      );
      setAutoRollTimeLeft(remaining);
    }, 100);

    return () => bgClearInterval(intervalId);
  }, [
    activeAuction,
    activeCard,
    activePlayerIndex,
    autoPilot,
    pendingBuyTile,
    pendingInsolvency,
    pendingOwnTile,
    pendingRent,
    phase,
    players,
    isPaused,
    settings.autoRollSeconds,
  ]);

  // Trigger tick at <= 3s & auto-roll when countdown reaches 0
  useEffect(() => {
    const current = players[activePlayerIndex];
    const isActiveHumanCountdown =
      onlineRole !== 'guest' &&
      settings.autoRollSeconds > 0 &&
      !isPaused &&
      !autoPilot &&
      phase === 'ready_to_roll' &&
      Boolean(current) &&
      !current.isBot &&
      !current.bankrupt &&
      !pendingBuyTile &&
      !pendingOwnTile &&
      !pendingInsolvency &&
      !activeAuction &&
      !pendingRent &&
      !activeCard;

    if (!isActiveHumanCountdown) return;

    const sec = Math.ceil(autoRollTimeLeft);
    if (sec >= 1 && sec <= 3 && lastAutoRollTickRef.current !== sec) {
      lastAutoRollTickRef.current = sec;
      playTick();
    }

    if (autoRollTimeLeft <= 0) {
      autoRollEndRef.current = null;
      handleRollDice(true);
    }
  }, [
    activeCard,
    activePlayerIndex,
    autoPilot,
    autoRollTimeLeft,
    handleRollDice,
    pendingBuyTile,
    pendingInsolvency,
    pendingOwnTile,
    pendingRent,
    phase,
    players,
    isPaused,
    settings.autoRollSeconds,
  ]);

  // Human Auto Pilot: smart automated turn & financial decision engine (Host/local only)
  useEffect(() => {
    const current = players[activePlayerIndex];
    if (onlineRole !== 'none' || isPaused || !autoPilot || !current || current.isBot || current.bankrupt) {
      return;
    }

    if (
      phase === 'setup' ||
      phase === 'game_over' ||
      phase === 'rolling' ||
      phase === 'moving' ||
      phase === 'turn_end'
    ) {
      return;
    }

    if (phase === 'ready_to_roll') {
      const debtToSettle = evaluateDebtSettlement(current, debts);
      if (debtToSettle) {
        const id = bgSetTimeout(() => {
          setAutoPilotNote(`Melunasi hutang sewa ${debtToSettle.tileName}`);
          handleSettleDebt(debtToSettle.id);
        }, 550);
        return () => bgClearTimeout(id);
      }

      if (current.inJail && current.jailFreeCards > 0) {
        const id = bgSetTimeout(() => {
          setAutoPilotNote('Memakai Kartu Bebas Penjara');
          handleUseJailFreeCard();
        }, 550);
        return () => bgClearTimeout(id);
      }

      if (
        current.inJail &&
        evaluateJailDecision(current) === 'pay_bail' &&
        current.money >= JAIL_BAIL
      ) {
        const id = bgSetTimeout(() => {
          setAutoPilotNote('Membayar tebusan keluar Penjara');
          handlePayBail();
        }, 550);
        return () => bgClearTimeout(id);
      }

      const id = bgSetTimeout(() => {
        setAutoPilotNote('Melempar dadu otomatis...');
        handleRollDice(false);
      }, 650);
      return () => bgClearTimeout(id);
    }

    if (phase === 'action_required') {
      if (pendingBuyTile) {
        const id = bgSetTimeout(() => {
          const decision = evaluatePropertyPurchase(
            current,
            pendingBuyTile,
            properties,
            debts
          );
          if (decision.shouldBuy) {
            setAutoPilotNote(`Beli ${pendingBuyTile.name}: ${decision.reason}`);
            handleBuyProperty();
          } else {
            setAutoPilotNote(`Lewati ${pendingBuyTile.name}: ${decision.reason}`);
            handleSkipBuy();
          }
        }, 850);
        return () => bgClearTimeout(id);
      }

      if (pendingRent) {
        const id = bgSetTimeout(() => {
          const decision = evaluateRentPayment(
            current,
            pendingRent.amount,
            debts
          );
          setAutoPilotNote(`${pendingRent.tile.name}: ${decision.reason}`);
          if (decision.action === 'pay_now') {
            handlePayRentNow();
          } else {
            handlePayRentLater();
          }
        }, 850);
        return () => bgClearTimeout(id);
      }

      if (activeCard) {
        const id = bgSetTimeout(() => {
          setAutoPilotNote(`Menerapkan kartu: ${activeCard.title}`);
          handleConfirmCard();
        }, 1100);
        return () => bgClearTimeout(id);
      }

      if (pendingOwnTile) {
        const id = bgSetTimeout(() => {
          const prop = properties[pendingOwnTile.id];
          const totalDebt = debts
            .filter((d) => d.debtorId === current.id)
            .reduce((sum, d) => sum + d.amount, 0);

          const houseCost = getEffectiveHouseCost(pendingOwnTile, activeGlobalEvent);
          if (
            prop?.mortgaged &&
            current.money - getUnmortgageCost(pendingOwnTile) >= 250_000
          ) {
            setAutoPilotNote(`Menebus gadai ${pendingOwnTile.name}`);
            handleUnmortgageProperty(pendingOwnTile.id);
          } else if (
            pendingOwnTile.type === 'property' &&
            houseCost > 0 &&
            prop &&
            !prop.mortgaged &&
            prop.houses < 5 &&
            totalDebt <= 100_000 &&
            current.money - houseCost >= 250_000
          ) {
            setAutoPilotNote(`Membangun di ${pendingOwnTile.name}`);
            handleBuildHouse(pendingOwnTile.id);
          } else {
            setAutoPilotNote(`Singgah di ${pendingOwnTile.name}`);
          }
          handleFinishOwnTile();
        }, 850);
        return () => bgClearTimeout(id);
      }
    }
  }, [
    activeCard,
    activeGlobalEvent,
    activePlayerIndex,
    autoPilot,
    debts,
    handleBuildHouse,
    handleBuyProperty,
    handleConfirmCard,
    handleFinishOwnTile,
    handlePayBail,
    handlePayRentLater,
    handlePayRentNow,
    handleRollDice,
    handleSettleDebt,
    handleSkipBuy,
    handleUnmortgageProperty,
    pendingBuyTile,
    pendingOwnTile,
    pendingRent,
    phase,
    players,
    properties,
    isPaused,
  ]);

  // Auto-advance turn after ~800ms once landing & all action modals are complete
  useEffect(() => {
    if (
      onlineRole === 'guest' ||
      isPaused ||
      phase !== 'turn_end' ||
      pendingBuyTile ||
      pendingOwnTile ||
      pendingInsolvency ||
      pendingOnlineTrade ||
      activeAuction ||
      pendingRent ||
      activeCard
    ) {
      return;
    }

    const id = bgSetTimeout(() => {
      handleEndTurn();
    }, 800);

    return () => bgClearTimeout(id);
  }, [activeAuction, activeCard, handleEndTurn, isPaused, pendingBuyTile, pendingInsolvency, pendingOwnTile, pendingRent, phase]);

  // AI Bot & Auto Pilot participation in Quick Auction
  useEffect(() => {
    if (onlineRole === 'guest' || !activeAuction || !isGameActive || isPaused) return;

    const nextMinBid =
      activeAuction.highestBidderId === null
        ? 10_000
        : activeAuction.currentBid + 10_000;

    const eligible = players.filter((p) => {
      if (p.bankrupt) return false;
      if (!p.isBot && !autoPilot) return false;
      if (p.id === activeAuction.highestBidderId) return false;
      const safeCap = evaluateBotAuctionMaxBid(
        p,
        activeAuction.tile,
        properties,
        p.isBot ? gameRules.botDifficulty : 'normal'
      );
      return safeCap >= nextMinBid;
    });

    if (eligible.length === 0) return;

    const bidder = eligible[Math.floor(Math.random() * eligible.length)];
    const bidderCap = evaluateBotAuctionMaxBid(
      bidder,
      activeAuction.tile,
      properties,
      bidder.isBot ? gameRules.botDifficulty : 'normal'
    );
    const jumpAmount =
      bidder.isBot &&
      gameRules.botDifficulty === 'strategic' &&
      bidderCap >= nextMinBid + 40_000 &&
      activeAuction.currentBid < (activeAuction.tile.price ?? 100_000) * 0.7
        ? nextMinBid + 40_000
        : nextMinBid;

    const id = bgSetTimeout(() => {
      handlePlaceAuctionBid(bidder.id, jumpAmount);
    }, 900);

    return () => bgClearTimeout(id);
  }, [activeAuction, autoPilot, gameRules.botDifficulty, handlePlaceAuctionBid, isGameActive, isPaused, players, properties]);

  // AI Bot automation
  useEffect(() => {
    const activePlayer = players[activePlayerIndex];
    if (onlineRole === 'guest' || isPaused || !activePlayer || !activePlayer.isBot || activePlayer.bankrupt) return;
    if (
      phase === 'setup' ||
      phase === 'game_over' ||
      phase === 'rolling' ||
      phase === 'moving' ||
      phase === 'turn_end'
    ) {
      return;
    }

    const diff = gameRules.botDifficulty;
    const id = bgSetTimeout(() => {
      if (phase === 'ready_to_roll') {
        if (diff === 'strategic') {
          const debtToSettle = evaluateDebtSettlement(activePlayer, debts);
          if (debtToSettle) {
            handleSettleDebt(debtToSettle.id);
            return;
          }
        }
        if (activePlayer.inJail && activePlayer.jailFreeCards > 0) {
          handleUseJailFreeCard();
        } else if (
          activePlayer.inJail &&
          (diff === 'strategic' || (diff === 'normal' && activePlayer.jailTurns >= 2)) &&
          evaluateJailDecision(activePlayer) === 'pay_bail' &&
          activePlayer.money >= JAIL_BAIL
        ) {
          handlePayBail();
        } else {
          handleRollDice(false);
        }
      } else if (phase === 'action_required') {
        if (pendingBuyTile) {
          const decision = evaluatePropertyPurchase(
            activePlayer,
            pendingBuyTile,
            properties,
            debts,
            diff
          );
          if (decision.shouldBuy) {
            handleBuyProperty();
          } else {
            handleSkipBuy();
          }
        } else if (activeCard) {
          handleConfirmCard();
        } else if (pendingOwnTile) {
          const prop = properties[pendingOwnTile.id];
          const action = evaluateBotOwnTileAction(
            activePlayer,
            pendingOwnTile,
            prop,
            properties,
            debts,
            getEffectiveHouseCost(pendingOwnTile, activeGlobalEvent),
            diff
          );
          if (action === 'unmortgage') {
            handleUnmortgageProperty(pendingOwnTile.id);
          } else if (action === 'build') {
            handleBuildHouse(pendingOwnTile.id);
          }
          handleFinishOwnTile();
        }
      }
    }, 750);

    return () => bgClearTimeout(id);
  }, [
    activeCard,
    activeGlobalEvent,
    activePlayerIndex,
    debts,
    gameRules.botDifficulty,
    handleBuildHouse,
    handleBuyProperty,
    handleConfirmCard,
    handleFinishOwnTile,
    handlePayBail,
    handleRollDice,
    handleSettleDebt,
    handleSkipBuy,
    handleUnmortgageProperty,
    handleUseJailFreeCard,
    pendingBuyTile,
    pendingOwnTile,
    phase,
    players,
    properties,
    isPaused,
  ]);

  const activePlayer = players[activePlayerIndex];
  const isOnline = onlineRole !== 'none';
  const isLocalTurn = !isOnline || activePlayer?.id === localPlayerId;
  const trackedPlayer =
    isOnline && localPlayerId !== null
      ? players.find((p) => p.id === localPlayerId) ?? activePlayer
      : activePlayer && !activePlayer.isBot
        ? activePlayer
        : players.find((p) => !p.isBot && !p.bankrupt) ?? activePlayer;

  const inspectedOwner = inspectedTile
    ? players.find((p) => p.id === properties[inspectedTile.id]?.ownerId)
    : undefined;

  const isInspectedMonopoly = Boolean(
    inspectedTile &&
      inspectedTile.type === 'property' &&
      inspectedOwner &&
      hasColorMonopoly(inspectedTile.group, inspectedOwner.id, properties)
  );

  const isPendingOwnMonopoly = Boolean(
    pendingOwnTile &&
      pendingOwnTile.type === 'property' &&
      activePlayer &&
      hasColorMonopoly(pendingOwnTile.group, activePlayer.id, properties)
  );

  const canOpenTrade = Boolean(
    activePlayer &&
      !activePlayer.isBot &&
      !activePlayer.bankrupt &&
      isLocalTurn &&
      !pendingInsolvency &&
      !pendingOnlineTrade &&
      phase === 'ready_to_roll' &&
      players.filter((p) => !p.bankrupt && p.id !== activePlayer.id).length > 0
  );

  // Host: broadcast authoritative state_sync to all connected Guests
  useEffect(() => {
    if (onlineRole !== 'host' || phase === 'setup') return;
    const session = hostSessionRef.current;
    if (!session) return;

    const payload: OnlineSyncPayload = {
      players,
      activePlayerIndex,
      properties,
      dice,
      phase,
      doublesCount,
      extraTurn,
      pendingBuyTile,
      pendingOwnTile,
      pendingRent,
      pendingInsolvency,
      pendingOnlineTrade,
      activeAuction,
      activeCard,
      cardAnim,
      debts,
      financialLogs,
      chatMessages,
      playerStats,
      gameRules,
      gameTimeLeft,
      autoRollTimeLeft,
      autoRollMaxSeconds: settings.autoRollSeconds || AUTO_ROLL_SECONDS,
      activeGlobalEvent,
      newsFlashEvent,
      endGameVote,
      isPaused,
      pauseTimeLeft,
      endReason,
      targetWinnerId,
    };

    session.broadcast({ type: 'state_sync', state: payload });
  }, [
    activeAuction,
    activeCard,
    activeGlobalEvent,
    activePlayerIndex,
    autoRollTimeLeft,
    cardAnim,
    chatMessages,
    debts,
    dice,
    doublesCount,
    endGameVote,
    endReason,
    extraTurn,
    financialLogs,
    gameRules,
    gameTimeLeft,
    isPaused,
    newsFlashEvent,
    onlineRole,
    pauseTimeLeft,
    pendingBuyTile,
    pendingInsolvency,
    pendingOnlineTrade,
    pendingOwnTile,
    pendingRent,
    phase,
    playerStats,
    players,
    properties,
    settings.autoRollSeconds,
    targetWinnerId,
  ]);

  // Host: handle incoming player_action from a connected Guest
  useEffect(() => {
    guestActionHandlerRef.current = (peerId: string, action: OnlineAction) => {
      if (onlineRole !== 'host') return;
      const member = onlineMembersRef.current.find((m) => m.peerId === peerId);
      if (!member) return;
      const senderId = member.slotIndex;
      const currentTurnId = players[activePlayerIndex]?.id;

      switch (action.type) {
        case 'roll_dice':
          if (currentTurnId === senderId) handleRollDice(false);
          break;
        case 'pay_bail':
          if (currentTurnId === senderId) handlePayBail();
          break;
        case 'use_jail_free':
          if (currentTurnId === senderId) handleUseJailFreeCard();
          break;
        case 'buy_property':
          if (currentTurnId === senderId) handleBuyProperty();
          break;
        case 'skip_buy':
          if (currentTurnId === senderId) handleSkipBuy();
          break;
        case 'place_auction_bid':
          handlePlaceAuctionBid(senderId, action.amount);
          break;
        case 'pay_rent_now':
          if (pendingRent?.debtorId === senderId) handlePayRentNow();
          break;
        case 'pay_rent_later':
          if (pendingRent?.debtorId === senderId) handlePayRentLater();
          break;
        case 'confirm_card':
          if (currentTurnId === senderId) handleConfirmCard();
          break;
        case 'build_house':
          if (currentTurnId === senderId) handleBuildHouse(action.tileId);
          break;
        case 'sell_house':
          if (currentTurnId === senderId) handleSellHouse(action.tileId);
          break;
        case 'mortgage_property':
          if (currentTurnId === senderId) handleMortgageProperty(action.tileId);
          break;
        case 'unmortgage_property':
          if (currentTurnId === senderId) handleUnmortgageProperty(action.tileId);
          break;
        case 'finish_own_tile':
          if (currentTurnId === senderId) handleFinishOwnTile();
          break;
        case 'settle_debt': {
          const d = debts.find((item) => item.id === action.debtId);
          if (d && d.debtorId === senderId) handleSettleDebt(action.debtId);
          break;
        }
        case 'emergency_sell_house':
          if (pendingInsolvency?.playerId === senderId) {
            handleEmergencySellHouse(action.tileId);
          }
          break;
        case 'emergency_mortgage':
          if (pendingInsolvency?.playerId === senderId) {
            handleEmergencyMortgage(action.tileId);
          }
          break;
        case 'emergency_pay_now':
          if (pendingInsolvency?.playerId === senderId) handleEmergencyPayNow();
          break;
        case 'emergency_convert_bank_debt':
          if (pendingInsolvency?.playerId === senderId) {
            handleEmergencyConvertToBankDebt();
          }
          break;
        case 'emergency_declare_bankrupt':
          if (pendingInsolvency?.playerId === senderId) {
            handleEmergencyDeclareBankrupt();
          }
          break;
        case 'propose_trade':
          if (
            currentTurnId === senderId &&
            action.offer.proposerId === senderId
          ) {
            const partner = players.find((p) => p.id === action.offer.partnerId);
            if (partner && !partner.isBot) {
              setPendingOnlineTrade(action.offer);
            } else {
              handleExecuteTrade(action.offer);
            }
          }
          break;
        case 'respond_trade':
          if (pendingOnlineTrade && pendingOnlineTrade.partnerId === senderId) {
            const offer = pendingOnlineTrade;
            setPendingOnlineTrade(null);
            if (action.accepted) {
              handleExecuteTrade(offer);
            } else {
              const partner = players.find((p) => p.id === senderId);
              if (partner) {
                handleSendChatMessage(
                  partner.id,
                  'Penawaran tukar properti ditolak.'
                );
              }
            }
          }
          break;
        case 'send_chat':
          handleSendChatMessage(senderId, action.text);
          break;
        case 'request_end_game':
          handleEndGameNow();
          break;
        case 'cast_end_vote':
          handleCastEndGameVote(senderId, action.decision);
          break;
      }
    };
  });

  const dispatchAction = useCallback(
    (action: OnlineAction, localFn: () => void) => {
      if (onlineRole === 'guest') {
        guestSessionRef.current?.sendAction(action);
      } else {
        localFn();
      }
    },
    [onlineRole]
  );

  // Record finished match into Hall of Fame (localStorage) once per game_over
  useEffect(() => {
    if (phase !== 'game_over' || recordedGameOverRef.current) return;
    recordedGameOverRef.current = true;
    const match = buildMatchRecord({
      players,
      properties,
      debts,
      playerStats,
      endReason,
      targetWinnerId,
    });
    if (match) {
      const res = recordMatchInHallOfFame(match);
      setHallOfFame(res.updated);
      setIsNewWealthRecord(res.isNewWealthRecord);
    }
  }, [debts, endReason, phase, playerStats, players, properties, targetWinnerId]);

  // PC Keyboard Shortcuts (auto-disabled while typing in inputs)
  useEffect(() => {
    if (!isGameActive) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;

      const target = e.target as HTMLElement | null;
      const activeEl = document.activeElement as HTMLElement | null;
      const isTyping = (el: HTMLElement | null) =>
        Boolean(
          el &&
            (el.tagName === 'INPUT' ||
              el.tagName === 'TEXTAREA' ||
              el.tagName === 'SELECT' ||
              el.isContentEditable)
        );
      if (isTyping(target) || isTyping(activeEl)) return;

      if (e.code === 'Space' || e.key === ' ') {
        const canRoll =
          !isPaused &&
          !showSettings &&
          !showHallOfFame &&
          !showTradeModal &&
          !endGameVote &&
          !inspectedTile &&
          inspectedPlayerId === null &&
          !pendingBuyTile &&
          !pendingOwnTile &&
          !pendingInsolvency &&
          !pendingOnlineTrade &&
          !activeAuction &&
          !pendingRent &&
          !activeCard &&
          !autoPilot &&
          isLocalTurn &&
          phase === 'ready_to_roll' &&
          Boolean(activePlayer) &&
          !activePlayer.isBot &&
          !activePlayer.bankrupt;

        if (canRoll) {
          e.preventDefault();
          dispatchAction({ type: 'roll_dice' }, () => handleRollDice(false));
        }
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'm') {
        if (!showSettings && !showHallOfFame && !showTradeModal && !endGameVote) {
          e.preventDefault();
          if (isPaused) {
            handleResumeFromPause();
          } else {
            handleOpenPauseMenu();
          }
        }
        return;
      }

      if (isPaused || showSettings || showHallOfFame || showTradeModal) return;

      if (key === 'r') {
        e.preventDefault();
        updateSettings({ followPawn: false });
        setCameraPreset('default');
        setCameraResetTrigger((n) => n + 1);
      } else if (key === 't') {
        e.preventDefault();
        updateSettings({ followPawn: false });
        setCameraPreset('top');
        setCameraResetTrigger((n) => n + 1);
      } else if (key === 'b') {
        e.preventDefault();
        setActiveBottomPanel((p) => (p === 'ledger' ? 'none' : 'ledger'));
      } else if (key === 'c') {
        e.preventDefault();
        setActiveBottomPanel((p) => (p === 'chat' ? 'none' : 'chat'));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeAuction,
    activeCard,
    activePlayer,
    autoPilot,
    endGameVote,
    handleOpenPauseMenu,
    handleResumeFromPause,
    handleRollDice,
    inspectedPlayerId,
    inspectedTile,
    isGameActive,
    isPaused,
    pendingBuyTile,
    pendingInsolvency,
    pendingOwnTile,
    pendingRent,
    phase,
    showHallOfFame,
    showSettings,
    showTradeModal,
    updateSettings,
  ]);

  const showFinalCountdown =
    isGameActive &&
    !isPaused &&
    gameRules.durationMinutes !== null &&
    gameTimeLeft >= 1 &&
    gameTimeLeft <= 10;

  return (
    <main
      className={`relative h-screen w-screen overflow-hidden ${
        settings.lightingMode === 'night' ? 'bg-[#0e0b0a]' : 'bg-[#1f1712]'
      }`}
    >
      {/* Subtle warm tabletop room vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10"
        style={{
          background:
            'radial-gradient(circle at center, transparent 58%, rgba(18, 12, 8, 0.55) 100%)',
        }}
      />
      <GameScene
        players={players}
        activePlayerId={activePlayer?.id ?? 0}
        trackedTilePosition={trackedPlayer?.position ?? 0}
        activeTilePosition={
          phase !== 'setup' && activePlayer ? activePlayer.position : null
        }
        specialEffect={specialEffect}
        properties={properties}
        dice={dice}
        isRolling={phase === 'rolling'}
        cardAnim={cardAnim}
        cashTransfers={cashTransfers}
        onCashTransferLanded={playCardFlip}
        cameraPreset={cameraPreset}
        cameraResetTrigger={cameraResetTrigger}
        followPawn={settings.followPawn}
        selectedTileId={inspectedTile?.id ?? null}
        hoveredTileId={hoveredTile?.id ?? null}
        showCityLabels={settings.showCityLabels && phase !== 'setup'}
        lightingMode={settings.lightingMode}
        graphicsQuality={settings.graphicsQuality}
        showTableCash={settings.showTableCash}
        animationSpeed={settings.animationSpeed}
        floatingEffects={floatingEffects}
        onSelectTile={(tile) => {
          if (phase !== 'setup') setInspectedTile(tile);
        }}
        onHoverTile={(tile) => {
          if (phase !== 'setup') setHoveredTile(tile);
        }}
      />

      {phase === 'setup' && !hasAcceptedRules && (
        <RulesModal onAccept={() => setHasAcceptedRules(true)} />
      )}

      {phase === 'setup' && hasAcceptedRules && (
        <SetupOverlay
          savedMatch={savedMatch}
          hallOfFameCount={hallOfFame.totalMatches}
          initialAutoRollSeconds={settings.autoRollSeconds}
          onlineRole={onlineRole}
          onlineRoomCode={onlineRoomCode}
          onlineLobbyMembers={onlineLobbyMembers}
          onlineError={onlineError}
          onlineStatusText={onlineStatusText}
          initialRoomCode={initialRoomCode}
          onResumeMatch={handleResumeMatch}
          onDiscardSavedMatch={handleDiscardSavedMatch}
          onOpenRules={() => setHasAcceptedRules(false)}
          onOpenHallOfFame={() => setShowHallOfFame(true)}
          onStartGame={handleStartGame}
          onCreateOnlineRoom={handleCreateOnlineRoom}
          onJoinOnlineRoom={handleJoinOnlineRoom}
          onToggleRoomBotSlot={handleToggleRoomBotSlot}
          onKickRoomGuest={handleKickRoomGuest}
          onLeaveOnlineRoom={handleLeaveOnlineRoom}
          onStartOnlineGame={handleStartOnlineGame}
        />
      )}

      {phase !== 'setup' && (
        <GameHUD
          players={players}
          activePlayerIndex={activePlayerIndex}
          properties={properties}
          debts={debts}
          financialLogs={financialLogs}
          chatMessages={chatMessages}
          dice={dice}
          phase={phase}
          doublesCount={doublesCount}
          cameraPreset={cameraPreset}
          followPawn={settings.followPawn}
          playerPanelPosition={settings.playerPanelPosition}
          showHoverTooltip={settings.showHoverTooltip && !showSettings}
          settingsOpen={showSettings}
          hoveredTile={
            pendingBuyTile ||
            pendingOwnTile ||
            pendingInsolvency ||
            activeAuction ||
            pendingRent ||
            activeCard ||
            inspectedTile
              ? null
              : hoveredTile
          }
          autoRollTimeLeft={autoRollTimeLeft}
          autoRollMaxSeconds={settings.autoRollSeconds || AUTO_ROLL_SECONDS}
          gameTimeLeft={gameTimeLeft}
          gameRules={gameRules}
          activeGlobalEvent={activeGlobalEvent}
          newsFlashEvent={newsFlashEvent}
          onDismissNewsFlash={() => setNewsFlashEvent(null)}
          onlineRole={onlineRole}
          onlineRoomCode={onlineRoomCode}
          localPlayerId={localPlayerId}
          autoPilot={autoPilot}
          autoPilotNote={autoPilotNote}
          showAutoRollTimer={
            settings.autoRollSeconds > 0 &&
            !autoPilot &&
            phase === 'ready_to_roll' &&
            Boolean(activePlayer) &&
            !activePlayer.isBot &&
            !activePlayer.bankrupt &&
            !pendingBuyTile &&
            !pendingOwnTile &&
            !pendingInsolvency &&
            !pendingOnlineTrade &&
            !activeAuction &&
            !pendingRent &&
            !activeCard
          }
          onRollDice={() =>
            dispatchAction({ type: 'roll_dice' }, () => handleRollDice(false))
          }
          onPayBail={() => dispatchAction({ type: 'pay_bail' }, handlePayBail)}
          onUseJailFreeCard={() =>
            dispatchAction({ type: 'use_jail_free' }, handleUseJailFreeCard)
          }
          onSettleDebt={(debtId) =>
            dispatchAction({ type: 'settle_debt', debtId }, () =>
              handleSettleDebt(debtId)
            )
          }
          onEndGameNow={() =>
            dispatchAction({ type: 'request_end_game' }, handleEndGameNow)
          }
          onSendChatMessage={(senderId, text) =>
            dispatchAction({ type: 'send_chat', text }, () =>
              handleSendChatMessage(senderId, text)
            )
          }
          activeBottomPanel={activeBottomPanel}
          onChangeBottomPanel={setActiveBottomPanel}
          canOpenTrade={canOpenTrade}
          onOpenTrade={() => setShowTradeModal(true)}
          onInspectPlayer={(id) => setInspectedPlayerId(id)}
          isPaused={isPaused}
          onOpenMenu={() => {
            if (onlineRole === 'guest') {
              setShowSettings(true);
            } else {
              handleOpenPauseMenu();
            }
          }}
          onOpenSettings={() => setShowSettings(true)}
          onToggleAutoPilot={() => {
            setInspectedTile(null);
            setAutoPilot((prev) => {
              const next = !prev;
              if (!next) setAutoPilotNote(null);
              return next;
            });
          }}
          onSetCameraPreset={(preset) => {
            updateSettings({ followPawn: false });
            setCameraPreset(preset);
            setCameraResetTrigger((n) => n + 1);
          }}
          onResetGame={handleResetGame}
        />
      )}

      {pendingBuyTile && activePlayer && !activePlayer.isBot && isLocalTurn && (
        <BuyPropertyModal
          tile={pendingBuyTile}
          player={activePlayer}
          paused={isPaused}
          onBuy={() => dispatchAction({ type: 'buy_property' }, handleBuyProperty)}
          onSkip={() => dispatchAction({ type: 'skip_buy' }, handleSkipBuy)}
        />
      )}

      {pendingOwnTile && activePlayer && !activePlayer.isBot && isLocalTurn && (
        <OwnPropertyActionModal
          tile={pendingOwnTile}
          propState={properties[pendingOwnTile.id]}
          player={activePlayer}
          isMonopoly={isPendingOwnMonopoly}
          effectiveHouseCost={getEffectiveHouseCost(
            pendingOwnTile,
            activeGlobalEvent
          )}
          paused={isPaused}
          onBuild={(tileId) =>
            dispatchAction({ type: 'build_house', tileId }, () =>
              handleBuildHouse(tileId)
            )
          }
          onSellHouse={(tileId) =>
            dispatchAction({ type: 'sell_house', tileId }, () =>
              handleSellHouse(tileId)
            )
          }
          onMortgage={(tileId) =>
            dispatchAction({ type: 'mortgage_property', tileId }, () =>
              handleMortgageProperty(tileId)
            )
          }
          onUnmortgage={(tileId) =>
            dispatchAction({ type: 'unmortgage_property', tileId }, () =>
              handleUnmortgageProperty(tileId)
            )
          }
          onFinish={() =>
            dispatchAction({ type: 'finish_own_tile' }, handleFinishOwnTile)
          }
        />
      )}

      {pendingInsolvency &&
        (!isOnline || pendingInsolvency.playerId === localPlayerId) && (() => {
        const target = players.find((p) => p.id === pendingInsolvency.playerId);
        if (!target) return null;
        return (
          <EmergencyBankruptcyModal
            insolvency={pendingInsolvency}
            player={target}
            properties={properties}
            paused={isPaused}
            onEmergencySellHouse={(tileId) =>
              dispatchAction({ type: 'emergency_sell_house', tileId }, () =>
                handleEmergencySellHouse(tileId)
              )
            }
            onEmergencyMortgage={(tileId) =>
              dispatchAction({ type: 'emergency_mortgage', tileId }, () =>
                handleEmergencyMortgage(tileId)
              )
            }
            onPayNow={() =>
              dispatchAction(
                { type: 'emergency_pay_now' },
                handleEmergencyPayNow
              )
            }
            onConvertToBankDebt={() =>
              dispatchAction(
                { type: 'emergency_convert_bank_debt' },
                handleEmergencyConvertToBankDebt
              )
            }
            onDeclareBankrupt={() =>
              dispatchAction(
                { type: 'emergency_declare_bankrupt' },
                handleEmergencyDeclareBankrupt
              )
            }
          />
        );
      })()}

      {activeAuction && (
        <AuctionModal
          auction={activeAuction}
          players={players}
          localPlayerId={isOnline ? localPlayerId : null}
          onPlaceBid={(playerId, amount) =>
            dispatchAction({ type: 'place_auction_bid', amount }, () =>
              handlePlaceAuctionBid(playerId, amount)
            )
          }
          onFinishAuction={handleFinishAuction}
        />
      )}

      {pendingRent &&
        (!isOnline || pendingRent.debtorId === localPlayerId) && (() => {
        const debtor = players.find((p) => p.id === pendingRent.debtorId);
        const creditor = players.find((p) => p.id === pendingRent.creditorId);
        if (!debtor || !creditor) return null;
        return (
          <RentPaymentModal
            pendingRent={pendingRent}
            debtor={debtor}
            creditor={creditor}
            paused={isPaused}
            onPayNow={() =>
              dispatchAction({ type: 'pay_rent_now' }, handlePayRentNow)
            }
            onPayLater={() =>
              dispatchAction({ type: 'pay_rent_later' }, handlePayRentLater)
            }
          />
        );
      })()}

      {activeCard && activePlayer && !activePlayer.isBot && isLocalTurn && (
        <CardModal
          card={activeCard}
          paused={isPaused}
          onConfirm={() =>
            dispatchAction({ type: 'confirm_card' }, handleConfirmCard)
          }
        />
      )}

      {pendingOnlineTrade &&
        (!isOnline || pendingOnlineTrade.partnerId === localPlayerId) && (() => {
        const proposer = players.find(
          (p) => p.id === pendingOnlineTrade.proposerId
        );
        const partner = players.find(
          (p) => p.id === pendingOnlineTrade.partnerId
        );
        if (!proposer || !partner) return null;
        return (
          <IncomingTradeModal
            offer={pendingOnlineTrade}
            proposer={proposer}
            partner={partner}
            onRespond={(accepted) => {
              if (onlineRole === 'guest') {
                guestSessionRef.current?.sendAction({
                  type: 'respond_trade',
                  accepted,
                });
              } else {
                const offer = pendingOnlineTrade;
                setPendingOnlineTrade(null);
                if (accepted) {
                  handleExecuteTrade(offer);
                } else {
                  handleSendChatMessage(
                    partner.id,
                    'Penawaran tukar properti ditolak.'
                  );
                }
              }
            }}
          />
        );
      })()}

      {inspectedTile &&
        !pendingBuyTile &&
        !pendingOwnTile &&
        !pendingInsolvency &&
        !activeAuction &&
        !pendingRent &&
        !activeCard && (
        <TileInspectorModal
          tile={inspectedTile}
          propState={properties[inspectedTile.id]}
          owner={inspectedOwner}
          isMonopoly={isInspectedMonopoly}
          onClose={() => setInspectedTile(null)}
        />
      )}

      {inspectedPlayerId !== null && isGameActive && (() => {
        const targetPlayer = players.find((p) => p.id === inspectedPlayerId);
        if (!targetPlayer) return null;
        return (
          <PlayerAssetModal
            player={targetPlayer}
            properties={properties}
            debts={debts}
            onSelectTile={(tile) => setInspectedTile(tile)}
            onClose={() => setInspectedPlayerId(null)}
          />
        );
      })()}

      {showTradeModal &&
        activePlayer &&
        !activePlayer.isBot &&
        isLocalTurn &&
        isGameActive && (
        <TradeModal
          proposer={activePlayer}
          players={players}
          properties={properties}
          botDifficulty={gameRules.botDifficulty}
          isOnline={isOnline}
          onExecuteTrade={(offer) => {
            if (onlineRole === 'guest') {
              guestSessionRef.current?.sendAction({
                type: 'propose_trade',
                offer,
              });
              setShowTradeModal(false);
            } else {
              const partner = players.find((p) => p.id === offer.partnerId);
              if (isOnline && partner && !partner.isBot) {
                setPendingOnlineTrade(offer);
                setShowTradeModal(false);
              } else {
                handleExecuteTrade(offer);
              }
            }
          }}
          onClose={() => setShowTradeModal(false)}
        />
      )}

      {phase === 'game_over' && (
        <GameOverModal
          players={players}
          properties={properties}
          debts={debts}
          financialLogs={financialLogs}
          playerStats={playerStats}
          endReason={endReason}
          gameRules={gameRules}
          targetWinnerId={targetWinnerId}
          isNewWealthRecord={isNewWealthRecord}
          onOpenHallOfFame={() => setShowHallOfFame(true)}
          onRestart={handleResetGame}
        />
      )}

      {showHallOfFame && (
        <HallOfFameModal
          data={hallOfFame}
          onClear={() => {
            clearHallOfFame();
            setHallOfFame(EMPTY_HALL_OF_FAME);
            setIsNewWealthRecord(false);
          }}
          onClose={() => setShowHallOfFame(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={updateSettings}
          onReset={resetSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {endGameVote && isGameActive && (
        <EndGameVoteModal
          voteState={endGameVote}
          players={players}
          localPlayerId={isOnline ? localPlayerId : null}
          onVote={(playerId, decision) =>
            dispatchAction({ type: 'cast_end_vote', decision }, () =>
              handleCastEndGameVote(playerId, decision)
            )
          }
          onCancel={() => {
            if (onlineRole !== 'guest') setEndGameVote(null);
          }}
        />
      )}

      {isPaused && isGameActive && (
        <PauseMenuModal
          timeLeft={pauseTimeLeft}
          maxSeconds={PAUSE_MAX_SECONDS}
          onResume={handleResumeFromPause}
          onOpenSettings={() => setShowSettings(true)}
          onQuitAndSave={handleQuitAndSave}
        />
      )}

      {showFinalCountdown && (
        <div
          aria-live="assertive"
          className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center"
        >
          <div
            key={gameTimeLeft}
            className="final-countdown-pop flex flex-col items-center text-center select-none"
          >
            <div
              className={`font-display text-8xl font-black leading-none tabular-nums sm:text-9xl ${
                gameTimeLeft <= 3
                  ? 'text-[#ef4444]'
                  : gameTimeLeft <= 5
                    ? 'text-[#f59e0b]'
                    : 'text-[#f2d58a]'
              }`}
              style={{
                textShadow:
                  '0 6px 24px rgba(15, 8, 4, 0.9), 0 2px 0 #2c2219, -2px -2px 0 #2c2219, 2px -2px 0 #2c2219, -2px 2px 0 #2c2219, 2px 2px 0 #2c2219',
              }}
            >
              {gameTimeLeft}
            </div>
            <div
              className={`mt-2 rounded-full border-2 border-[#b89146] px-4 py-1 font-display text-xs font-black uppercase tracking-[0.22em] text-[#fffaf0] shadow-xl ${
                gameTimeLeft <= 3 ? 'bg-[#9e1b22]' : 'bg-[#153a2a]'
              }`}
            >
              Waktu Hampir Habis
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
