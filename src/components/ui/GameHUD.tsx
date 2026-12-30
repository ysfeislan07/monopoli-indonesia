import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  Bot,
  Camera,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Dices,
  Eye,
  Flag,
  KeyRound,
  Menu,
  MessageSquare,
  Newspaper,
  RotateCcw,
  Send,
  Settings,
  Target,
  Timer,
  Unlock,
  Wifi,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { BOARD_TILES, JAIL_BAIL } from '../../data/boardData';
import type {
  BottomPanelTab,
  CameraPreset,
  ChatMessage,
  DebtItem,
  FinancialLog,
  GamePhase,
  GameRulesConfig,
  GlobalNewsEvent,
  OnlineRole,
  Player,
  PlayerPanelPosition,
  PropertyState,
  TileData,
} from '../../types/game';
import { formatRupiah, formatShortRupiah } from '../../utils/format';
import { countPlayerMonopolies, hasColorMonopoly } from '../../utils/monopolyRules';

interface GameHUDProps {
  players: Player[];
  activePlayerIndex: number;
  properties: Record<number, PropertyState>;
  debts: DebtItem[];
  financialLogs: FinancialLog[];
  chatMessages: ChatMessage[];
  dice: [number, number];
  phase: GamePhase;
  doublesCount: number;
  cameraPreset: CameraPreset;
  followPawn: boolean;
  playerPanelPosition: PlayerPanelPosition;
  showHoverTooltip: boolean;
  settingsOpen: boolean;
  hoveredTile: TileData | null;
  autoRollTimeLeft: number;
  autoRollMaxSeconds: number;
  showAutoRollTimer: boolean;
  gameTimeLeft: number;
  gameRules: GameRulesConfig;
  activeGlobalEvent: GlobalNewsEvent | null;
  newsFlashEvent: GlobalNewsEvent | null;
  onDismissNewsFlash: () => void;
  onlineRole?: OnlineRole;
  onlineRoomCode?: string;
  localPlayerId?: number | null;
  autoPilot: boolean;
  autoPilotNote: string | null;
  onRollDice: () => void;
  onPayBail: () => void;
  onUseJailFreeCard: () => void;
  onSettleDebt: (debtId: string) => void;
  onEndGameNow: () => void;
  onSendChatMessage: (senderId: number, text: string) => void;
  activeBottomPanel: BottomPanelTab;
  onChangeBottomPanel: (tab: BottomPanelTab) => void;
  canOpenTrade: boolean;
  onOpenTrade: () => void;
  onInspectPlayer: (playerId: number) => void;
  isPaused: boolean;
  onOpenMenu: () => void;
  onOpenSettings: () => void;
  onToggleAutoPilot: () => void;
  onSetCameraPreset: (preset: CameraPreset) => void;
  onResetGame: () => void;
}

export function GameHUD({
  players,
  activePlayerIndex,
  properties,
  debts,
  financialLogs,
  chatMessages,
  dice,
  phase,
  doublesCount,
  cameraPreset,
  followPawn,
  playerPanelPosition,
  showHoverTooltip,
  settingsOpen,
  hoveredTile,
  autoRollTimeLeft,
  autoRollMaxSeconds,
  showAutoRollTimer,
  gameTimeLeft,
  gameRules,
  activeGlobalEvent,
  newsFlashEvent,
  onDismissNewsFlash,
  onlineRole = 'none',
  onlineRoomCode = '',
  localPlayerId = null,
  autoPilot,
  autoPilotNote,
  onRollDice,
  onPayBail,
  onUseJailFreeCard,
  onSettleDebt,
  onEndGameNow,
  onSendChatMessage,
  activeBottomPanel,
  onChangeBottomPanel,
  canOpenTrade,
  onOpenTrade,
  onInspectPlayer,
  isPaused,
  onOpenMenu,
  onOpenSettings,
  onToggleAutoPilot,
  onSetCameraPreset,
  onResetGame,
}: GameHUDProps) {
  const activePlayer = players[activePlayerIndex];
  const isOnline = onlineRole !== 'none';
  const isHumanTurn = Boolean(
    activePlayer &&
      !activePlayer.isBot &&
      (!isOnline || activePlayer.id === localPlayerId)
  );
  const currentTile = activePlayer ? BOARD_TILES[activePlayer.position] : null;
  const [logFilterPlayerId, setLogFilterPlayerId] = useState<number | 'all'>('all');
  const [chatInput, setChatInput] = useState('');
  const [chatSenderId, setChatSenderId] = useState<number>(
    () => players.find((p) => !p.isBot)?.id ?? players[0]?.id ?? 0
  );
  const [seenChatCount, setSeenChatCount] = useState(0);
  const chatListRef = useRef<HTMLDivElement>(null);

  const humanPlayers = players.filter((p) => !p.isBot && !p.bankrupt);

  useEffect(() => {
    if (isOnline && localPlayerId !== null) {
      setChatSenderId(localPlayerId);
      return;
    }
    if (activePlayer && !activePlayer.isBot && !activePlayer.bankrupt) {
      setChatSenderId(activePlayer.id);
    } else if (humanPlayers.length > 0 && !humanPlayers.some((p) => p.id === chatSenderId)) {
      setChatSenderId(humanPlayers[0].id);
    }
  }, [activePlayer, activePlayerIndex, chatSenderId, humanPlayers, isOnline, localPlayerId]);

  useEffect(() => {
    if (activeBottomPanel === 'chat') {
      setSeenChatCount(chatMessages.length);
      if (chatListRef.current) {
        chatListRef.current.scrollTop = chatListRef.current.scrollHeight;
      }
    }
  }, [activeBottomPanel, chatMessages.length]);

  const unreadChatCount =
    activeBottomPanel === 'chat'
      ? 0
      : Math.max(0, chatMessages.length - seenChatCount);

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const sender =
      humanPlayers.find((p) => p.id === chatSenderId) ??
      humanPlayers[0] ??
      players[0];
    if (!sender) return;
    onSendChatMessage(sender.id, chatInput);
    setChatInput('');
  };

  const filteredLogs =
    logFilterPlayerId === 'all'
      ? financialLogs
      : financialLogs.filter((l) => l.playerId === logFilterPlayerId);

  const totalIncome = filteredLogs
    .filter((l) => l.type === 'income')
    .reduce((sum, l) => sum + l.amount, 0);

  const totalExpense = filteredLogs
    .filter((l) => l.type === 'expense')
    .reduce((sum, l) => sum + l.amount, 0);

  const minutes = Math.floor(gameTimeLeft / 60);
  const seconds = gameTimeLeft % 60;
  const formattedGameTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const countOwned = (playerId: number) =>
    Object.values(properties).filter((p) => p.ownerId === playerId).length;

  const totalDebtFor = (playerId: number) =>
    debts
      .filter((d) => d.debtorId === playerId)
      .reduce((sum, d) => sum + d.amount, 0);

  const hoveredProp = hoveredTile ? properties[hoveredTile.id] : undefined;
  const hoveredOwner =
    hoveredProp?.ownerId != null
      ? players.find((p) => p.id === hoveredProp.ownerId)
      : undefined;

  const renderPlayerList = (compactMode = false) => {
    if (compactMode) {
      return (
        <section
          aria-label="Daftar Pemain Ringkas"
          className="pointer-events-auto flex max-w-[calc(100vw-24rem)] flex-wrap items-center gap-1.5"
        >
          {players.map((player, idx) => {
            const isTurn = idx === activePlayerIndex;
            const playerDebt = totalDebtFor(player.id);
            return (
              <button
                key={player.id}
                type="button"
                onClick={() => onInspectPlayer(player.id)}
                title={`Klik untuk lihat ringkasan aset ${player.name}`}
                className={`flex items-center gap-1.5 rounded-lg border-2 px-2.5 py-1.5 text-left text-xs transition-all hover:brightness-[1.03] ${
                  player.bankrupt
                    ? 'border-[#5c4835]/50 bg-[#e6dcc8]/75 text-[#6e563a] line-through opacity-75'
                    : isTurn
                      ? 'border-[#d4af37] bg-[#fbf7ef] text-[#2c2219] shadow-[0_0_0_2px_rgba(212,175,55,0.4)]'
                      : 'border-[#9e8048] bg-[#f3ead8]/95 text-[#2c2219] shadow-sm'
                }`}
                style={{ borderLeftWidth: '5px', borderLeftColor: player.color }}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#2c2219]/40"
                  style={{ backgroundColor: player.color }}
                />
                <span className="font-display max-w-20 truncate font-black">
                  {player.name}
                </span>
                <span className="rounded border border-[#c8b288] bg-[#f2e8d5] px-1.5 py-0.2 text-[11px] font-extrabold tabular-nums">
                  {formatShortRupiah(player.money)}
                </span>
                {playerDebt > 0 && (
                  <span
                    title={`Hutang ${formatRupiah(playerDebt)}`}
                    className="rounded bg-[#9e1b22] px-1 py-0.2 text-[9px] font-extrabold text-[#fffaf0] tabular-nums"
                  >
                    -{formatShortRupiah(playerDebt)}
                  </span>
                )}
                {isTurn && !player.bankrupt && (
                  <span className="rounded bg-[#9e1b22] px-1 py-0.2 text-[9px] font-black text-[#f2d58a]">
                    GILIRAN
                  </span>
                )}
              </button>
            );
          })}
        </section>
      );
    }

    return (
      <section
        aria-label="Daftar Pemain"
        className="pointer-events-auto w-56 space-y-1.5 sm:w-64"
      >
        {players.map((player, idx) => {
          const isTurn = idx === activePlayerIndex;
          const playerDebt = totalDebtFor(player.id);
          return (
            <button
              key={player.id}
              type="button"
              onClick={() => onInspectPlayer(player.id)}
              title={`Klik untuk lihat ringkasan aset ${player.name}`}
              className={`relative block w-full overflow-hidden rounded-lg border-2 px-2.5 py-2 text-left transition-all hover:brightness-[1.03] ${
                player.bankrupt
                  ? 'border-[#5c4835]/50 bg-[#e6dcc8]/75 text-[#6e563a] line-through opacity-75'
                  : isTurn
                    ? 'border-[#d4af37] bg-[#fbf7ef] text-[#2c2219] shadow-[0_0_0_2px_rgba(212,175,55,0.45),0_6px_14px_rgba(12,8,5,0.45)]'
                    : 'border-[#9e8048] bg-[#f3ead8]/95 text-[#2c2219] shadow-md'
              }`}
              style={{ borderLeftWidth: '6px', borderLeftColor: player.color }}
            >
              {/* Active turn ribbon */}
              {isTurn && !player.bankrupt && (
                <span className="absolute top-0 right-0 rounded-bl bg-[#9e1b22] px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-[#f2d58a]">
                  GILIRAN
                </span>
              )}

              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full border border-[#2c2219]/40"
                      style={{ backgroundColor: player.color }}
                    />
                    <span className="font-display truncate text-xs font-black tracking-wide text-[#2c2219]">
                      {player.name}
                    </span>
                    {isOnline && player.id === localPlayerId && (
                      <span className="rounded bg-[#153a2a] px-1 py-0.2 text-[9px] font-extrabold text-[#f2d58a]">
                        ANDA
                      </span>
                    )}
                    {player.isBot && (
                      <span className="rounded border border-[#b89146] bg-[#efe5d1] px-1 py-0.2 text-[9px] font-extrabold text-[#5c4835]">
                        AI ·{' '}
                        {gameRules.botDifficulty === 'strategic'
                          ? 'Strategis'
                          : gameRules.botDifficulty === 'casual'
                            ? 'Santai'
                            : 'Normal'}
                      </span>
                    )}
                    {player.inJail && (
                      <span className="rounded bg-[#9e1b22] px-1 py-0.2 text-[9px] font-extrabold text-[#fffaf0]">
                        SEL
                      </span>
                    )}
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#6e563a]">
                    <span>{countOwned(player.id)} properti</span>
                    {countPlayerMonopolies(player.id, properties) > 0 && (
                      <span
                        title="Memiliki grup warna lengkap (sewa tanah 2×)"
                        className="inline-flex items-center gap-0.5 rounded border border-[#b89146] bg-[#d4af37]/25 px-1 py-0.2 text-[10px] font-extrabold text-[#6e4c10] tabular-nums"
                      >
                        <Crown className="h-2.5 w-2.5" aria-hidden="true" />
                        ×{countPlayerMonopolies(player.id, properties)}
                      </span>
                    )}
                    {player.jailFreeCards > 0 && (
                      <span
                        title="Kartu Bebas Penjara Gratis"
                        className="inline-flex items-center gap-0.5 rounded border border-[#1b5e3f]/40 bg-[#1b5e3f]/15 px-1 py-0.2 text-[10px] font-extrabold text-[#1b5e3f] tabular-nums"
                      >
                        <KeyRound className="h-2.5 w-2.5" aria-hidden="true" />
                        ×{player.jailFreeCards}
                      </span>
                    )}
                    {playerDebt > 0 && (
                      <span className="rounded bg-[#9e1b22] px-1.5 py-0.2 text-[10px] font-bold text-[#fffaf0] tabular-nums">
                        Hutang {formatRupiah(playerDebt)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Gold-trimmed balance box */}
                <div className="shrink-0 rounded border border-[#c8b288] bg-[#f2e8d5] px-2 py-1 text-right">
                  <span className="font-serif-title text-xs font-extrabold text-[#2c2219] tabular-nums">
                    {formatRupiah(player.money)}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </section>
    );
  };

  const renderDebtList = () => {
    if (debts.length === 0) return null;
    return (
      <section
        aria-label="Daftar Hutang"
        className="surface-parchment pointer-events-auto max-h-52 w-56 overflow-y-auto rounded-lg p-2.5 sm:w-64"
      >
        <div className="mb-1.5 flex items-center justify-between border-b border-[#2c2219]/20 pb-1">
          <h2 className="font-display text-[11px] font-black uppercase tracking-wider text-[#9e1b22]">
            Daftar Hutang
          </h2>
          <span className="rounded bg-[#9e1b22] px-1.5 py-0.2 text-[10px] font-extrabold text-[#fffaf0] tabular-nums">
            {debts.length}
          </span>
        </div>

        <div className="space-y-1.5">
          {debts.map((debt) => {
            const debtor = players.find((p) => p.id === debt.debtorId);
            const isBankDebt = debt.creditorId === 'bank';
            const creditor = isBankDebt
              ? null
              : players.find((p) => p.id === debt.creditorId);
            if (!debtor || (!isBankDebt && !creditor)) return null;
            const canPay =
              debtor.money >= debt.amount &&
              (!isOnline || debtor.id === localPlayerId);

            return (
              <div
                key={debt.id}
                className="rounded border border-[#c8b288] bg-[#fbf7ef] p-2 text-xs"
              >
                <div className="flex items-center gap-1 font-bold text-[#2c2219]">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: debtor.color }}
                  />
                  <span className="truncate">{debtor.name}</span>
                  <span className="text-[#8c7a62]">→</span>
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: isBankDebt
                        ? '#d4af37'
                        : creditor?.color ?? '#d4af37',
                    }}
                  />
                  <span className="truncate">
                    {isBankDebt ? 'BANK' : creditor?.name}
                  </span>
                </div>

                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-[10px] font-medium text-[#6e563a]">
                      {isBankDebt ? debt.tileName : `Sewa ${debt.tileName}`}
                    </div>
                    <div className="font-extrabold text-[#9e1b22] tabular-nums">
                      {formatRupiah(debt.amount)}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canPay}
                    onClick={() => onSettleDebt(debt.id)}
                    className="btn-bevel-emerald shrink-0 rounded px-2.5 py-1 text-[11px] font-extrabold disabled:border-stone-400 disabled:bg-stone-300 disabled:text-stone-500"
                  >
                    Lunasi
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4">
      {/* Mini Title Deed Hover Tooltip (top-center, below top toolbar) */}
      {showHoverTooltip && hoveredTile && (
        <div className="pointer-events-none fixed top-16 left-1/2 z-30 -translate-x-1/2 sm:top-18">
          <div className="w-56 overflow-hidden rounded-lg border-2 border-[#b89146] bg-[#fbf7ef] p-1 shadow-xl">
            <div className="overflow-hidden rounded border border-[#2c2219]">
              <div
                className="border-b border-[#2c2219] px-2.5 py-1 text-center text-white"
                style={{ backgroundColor: hoveredTile.color }}
              >
                <div className="font-display truncate text-xs font-black tracking-wide">
                  {hoveredTile.name}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 bg-[#fbf7ef] px-2.5 py-1.5 text-[11px] text-[#2c2219]">
                {hoveredTile.price ? (
                  <span className="font-extrabold text-[#2c2219] tabular-nums">
                    {formatRupiah(hoveredTile.price)}
                  </span>
                ) : hoveredTile.taxAmount ? (
                  <span className="font-extrabold text-[#9e1b22] tabular-nums">
                    Pajak {formatRupiah(hoveredTile.taxAmount)}
                  </span>
                ) : (
                  <span className="font-semibold text-[#5c4835]">
                    {hoveredTile.subtitle ?? 'Petak Spesial'}
                  </span>
                )}

                {hoveredOwner ? (
                  <span className="flex items-center gap-1 font-bold text-[#5c4835]">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: hoveredOwner.color }}
                    />
                    <span className="max-w-20 truncate">{hoveredOwner.name}</span>
                    {hoveredProp?.mortgaged ? (
                      <span className="rounded bg-[#9e1b22] px-1 text-[9px] font-black text-white">
                        DIGADAI
                      </span>
                    ) : hoveredProp && hoveredProp.houses > 0 ? (
                      <span className="text-[#1b5e3f]">
                        {hoveredProp.houses === 5 ? '· H' : `· ${hoveredProp.houses}R`}
                      </span>
                    ) : hoveredTile.type === 'property' &&
                      hasColorMonopoly(hoveredTile.group, hoveredOwner.id, properties) ? (
                      <span className="rounded bg-[#d4af37]/30 px-1 text-[9px] font-black text-[#6e4c10]">
                        2×
                      </span>
                    ) : null}
                  </span>
                ) : hoveredTile.price ? (
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-[#1b5e3f]">
                    Tersedia
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Brief Kabar Nusantara Newspaper Flash Banner (top-center) */}
      {newsFlashEvent && !(showHoverTooltip && hoveredTile) && (
        <div className="pointer-events-auto fixed top-16 left-1/2 z-30 w-80 max-w-[92vw] -translate-x-1/2 sm:top-18">
          <button
            type="button"
            onClick={onDismissNewsFlash}
            className="w-full overflow-hidden rounded-xl border-2 border-[#b89146] bg-[#fbf7ef] p-1 text-left shadow-2xl transition-transform hover:scale-[1.01]"
          >
            <div className="overflow-hidden rounded-lg border border-[#2c2219]">
              <div className="flex items-center justify-between border-b border-[#2c2219] bg-[#9e1b22] px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-[#f2d58a]">
                <span className="flex items-center gap-1.5">
                  <Newspaper className="h-3.5 w-3.5" aria-hidden="true" />
                  Kabar Nusantara
                </span>
                <span className="rounded bg-black/25 px-1.5 py-0.2 text-[#fffaf0]">
                  {newsFlashEvent.remainingRounds} Putaran
                </span>
              </div>
              <div className="px-3.5 py-2.5 text-[#2c2219]">
                <div className="font-display text-sm font-black leading-snug">
                  {newsFlashEvent.headline}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#433425]">
                  {newsFlashEvent.summary}
                </p>
                <div className="mt-1.5 text-right text-[10px] font-bold uppercase tracking-wider text-[#8c6d32]">
                  Klik untuk tutup
                </div>
              </div>
            </div>
          </button>
        </div>
      )}

      {/* Top row: Top-Left Menu + Kabar Nusantara Pill + Player Cards/Debt & Toolbar (right) */}
      <div className="flex items-start justify-between gap-3">
        {/* Left column: Top-Left Menu Button + Active News Pill + Player Cards */}
        <div className="flex flex-col items-start gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenMenu}
              aria-expanded={isPaused}
              title={
                onlineRole === 'guest'
                  ? 'Keluar atau Pengaturan'
                  : 'Buka Menu & Jeda Permainan (maks. 30 detik)'
              }
              className={`surface-wood pointer-events-auto flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold tracking-wide transition-colors ${
                isPaused
                  ? 'bg-[#b89146] text-[#1f1712] ring-2 ring-[#f2d58a]'
                  : 'text-[#f2d58a] hover:bg-[#3a2a1f]'
              }`}
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
              <span className="font-display">Menu</span>
              <kbd className="hidden rounded border border-[#b89146]/60 bg-black/25 px-1 font-sans text-[9px] font-bold opacity-80 md:inline-flex">
                M
              </kbd>
            </button>

            {isOnline && onlineRoomCode && (
              <div
                title={`Mode Online · Kode Room ${onlineRoomCode}`}
                className="pointer-events-auto flex items-center gap-1.5 rounded-lg border-2 border-[#d4af37] bg-[#153a2a]/95 px-2.5 py-1 text-[11px] font-extrabold text-[#f2d58a] shadow"
              >
                <Wifi className="h-3.5 w-3.5 text-[#4ade80]" aria-hidden="true" />
                <span className="tracking-wider">{onlineRoomCode}</span>
              </div>
            )}

            {activeGlobalEvent && (
              <div
                title={`${activeGlobalEvent.headline} — ${activeGlobalEvent.summary}`}
                className="surface-parchment pointer-events-auto flex items-center gap-1.5 rounded-lg border-2 border-[#b89146] px-2.5 py-1 text-[11px] font-extrabold text-[#2c2219]"
              >
                <Newspaper className="h-3.5 w-3.5 text-[#9e1b22]" aria-hidden="true" />
                <span>{activeGlobalEvent.badge}</span>
                <span className="rounded bg-[#9e1b22] px-1.5 py-0.2 text-[9px] font-black text-[#f2d58a] tabular-nums">
                  {activeGlobalEvent.remainingRounds}P
                </span>
              </div>
            )}
          </div>

          {playerPanelPosition === 'left' && (
            <>
              {renderPlayerList(false)}
              {renderDebtList()}
            </>
          )}
          {playerPanelPosition === 'compact' && (
            <>
              {renderPlayerList(true)}
              {renderDebtList()}
            </>
          )}
        </div>

        {/* Right column: Decluttered Top-Right Toolbar (+ Player List when position === 'right') */}
        <div className="flex flex-col items-end gap-2">
          <div className="surface-wood pointer-events-auto flex flex-wrap items-center justify-end gap-1.5 rounded-lg p-1.5">
            {/* Classic Board Game Clock */}
            <div
              title={
                gameRules.durationMinutes === null
                  ? 'Durasi permainan: Bebas (tanpa batas waktu)'
                  : `Sisa waktu permainan (${gameRules.durationMinutes} menit)`
              }
              className={`flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-extrabold tabular-nums ${
                gameRules.durationMinutes === null
                  ? 'border-[#b89146] bg-[#1a120d] text-[#f2d58a]'
                  : gameTimeLeft <= 15
                    ? 'border-[#ef4444] bg-[#7f1d1d] text-[#fecaca]'
                    : gameTimeLeft <= 60
                      ? 'border-[#d4af37] bg-[#78350f] text-[#fde68a]'
                      : 'border-[#b89146] bg-[#1a120d] text-[#f2d58a]'
              }`}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {gameRules.durationMinutes === null ? 'Bebas' : formattedGameTime}
            </div>

            {(gameRules.targetProperties !== null ||
              gameRules.targetMoney !== null) && (
              <div
                title="Target kemenangan custom"
                className="hidden items-center gap-1 rounded border border-[#b89146]/60 bg-[#1a120d] px-2 py-1 text-[11px] font-bold text-[#e8dcc6] md:flex"
              >
                <Target className="h-3 w-3 text-[#d4af37]" aria-hidden="true" />
                <span className="tabular-nums">
                  {[
                    gameRules.targetProperties !== null
                      ? `${gameRules.targetProperties} prop`
                      : null,
                    gameRules.targetMoney !== null
                      ? formatShortRupiah(gameRules.targetMoney)
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => onSetCameraPreset('default')}
              title="Reset Kamera (R)"
              className={`flex items-center gap-1 rounded px-2 py-1 text-xs font-bold transition-colors ${
                cameraPreset === 'default' && !followPawn
                  ? 'bg-[#b89146] text-[#1f1712]'
                  : 'text-[#e8dcc6] hover:bg-[#3d2c20]'
              }`}
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Reset View</span>
              <kbd className="hidden rounded border border-current/35 px-1 font-sans text-[9px] font-bold opacity-75 md:inline-flex">
                R
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => onSetCameraPreset('top')}
              title="Tampilan Atas / Top View (T)"
              aria-label="Top View"
              className={`flex items-center gap-1 rounded px-2 py-1 text-xs font-bold transition-colors ${
                cameraPreset === 'top' && !followPawn
                  ? 'bg-[#b89146] text-[#1f1712]'
                  : 'text-[#e8dcc6] hover:bg-[#3d2c20]'
              }`}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-expanded={settingsOpen}
              title="Pengaturan Tampilan, Grafis & Audio"
              className={`flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-bold transition-colors ${
                settingsOpen
                  ? 'border-[#f2d58a] bg-[#b89146] text-[#1f1712]'
                  : 'border-[#b89146]/60 bg-[#3a2a1f] text-[#f2d58a] hover:bg-[#4a3628]'
              }`}
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Pengaturan</span>
            </button>

            <button
              type="button"
              onClick={onEndGameNow}
              className="btn-bevel-crimson flex items-center gap-1 rounded px-2.5 py-1 text-xs font-extrabold"
            >
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Akhiri</span>
            </button>

            {onlineRole !== 'guest' && (
              <button
                type="button"
                onClick={onResetGame}
                title="Mulai ulang permainan"
                aria-label="Mulai ulang permainan"
                className="flex items-center justify-center rounded p-1.5 text-[#d9c8a9] transition-colors hover:bg-[#3d2c20] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {playerPanelPosition === 'right' && (
            <div className="flex max-h-[calc(100vh-14.5rem)] flex-col items-end gap-2 overflow-y-auto pr-0.5">
              {renderPlayerList(false)}
              {renderDebtList()}
            </div>
          )}
        </div>
      </div>

      {/* Bottom area: Buku Kas Ledger (bottom-left) + Dice Console (bottom-right) */}
      <div className="flex flex-col-reverse items-stretch justify-between gap-2.5 sm:flex-row sm:items-end">
        {/* Bottom-Left: Classic Accounting Ledger (Buku Kas) & Table Chat */}
        <div className="pointer-events-auto flex w-full flex-col items-start gap-2 sm:w-auto">
          {activeBottomPanel === 'ledger' && (
            <section
              aria-label="Buku Kas Keuangan"
              className="surface-parchment flex w-full flex-col overflow-hidden rounded-lg sm:w-96"
            >
              {/* Ledger Header */}
              <div className="border-b-2 border-[#b89146] bg-[#153a2a] px-3.5 py-2.5 text-[#f6efe2]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-[#f2d58a]" aria-hidden="true" />
                    <h2 className="font-display text-xs font-extrabold tracking-wider">
                      BUKU KAS KEUANGAN
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangeBottomPanel('none')}
                    className="flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold text-[#e2d5bc] hover:bg-black/25"
                  >
                    Tutup
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {/* Player filter tabs */}
                <div className="mt-2 flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setLogFilterPlayerId('all')}
                    className={`rounded px-2 py-0.5 text-[11px] font-bold transition-colors ${
                      logFilterPlayerId === 'all'
                        ? 'bg-[#d4af37] text-[#1f1712]'
                        : 'bg-black/20 text-[#e2d5bc] hover:bg-black/35'
                    }`}
                  >
                    Semua
                  </button>
                  {players.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setLogFilterPlayerId(p.id)}
                      className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold transition-colors ${
                        logFilterPlayerId === p.id
                          ? 'bg-[#d4af37] text-[#1f1712]'
                          : 'bg-black/20 text-[#e2d5bc] hover:bg-black/35'
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: p.color }}
                      />
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Debit / Kredit summary columns */}
              <div className="grid grid-cols-2 divide-x divide-[#c8b288] border-b border-[#c8b288] bg-[#efe5d1] text-[11px]">
                <div className="px-3 py-1.5">
                  <span className="font-bold uppercase tracking-wider text-[#1b5e3f]">
                    Debit (Masuk)
                  </span>
                  <div className="text-xs font-extrabold text-[#1b5e3f] tabular-nums">
                    +{formatRupiah(totalIncome)}
                  </div>
                </div>
                <div className="px-3 py-1.5">
                  <span className="font-bold uppercase tracking-wider text-[#9e1b22]">
                    Kredit (Keluar)
                  </span>
                  <div className="text-xs font-extrabold text-[#9e1b22] tabular-nums">
                    -{formatRupiah(totalExpense)}
                  </div>
                </div>
              </div>

              {/* Ruled ledger rows */}
              <div className="max-h-52 overflow-y-auto bg-[#fbf7ef] px-3 py-1.5">
                {filteredLogs.length === 0 ? (
                  <p className="py-4 text-center text-xs italic text-[#8c7a62]">
                    Belum ada catatan transaksi.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#d8c8aa]">
                    {filteredLogs.map((entry) => {
                      const isIncome = entry.type === 'income';
                      return (
                        <li
                          key={entry.id}
                          className="flex items-start justify-between gap-2 py-2 text-xs"
                        >
                          <div className="flex min-w-0 items-start gap-2">
                            <span
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                                isIncome
                                  ? 'border-[#1b5e3f]/40 bg-[#1b5e3f]/10 text-[#1b5e3f]'
                                  : 'border-[#9e1b22]/40 bg-[#9e1b22]/10 text-[#9e1b22]'
                              }`}
                            >
                              {isIncome ? (
                                <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: entry.playerColor }}
                                />
                                <span className="font-extrabold text-[#2c2219]">
                                  {entry.playerName}
                                </span>
                                <span className="text-[#8c7a62]">·</span>
                                <span className="truncate font-semibold text-[#5c4835]">
                                  {entry.title}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[11px] leading-snug text-[#6e563a]">
                                {entry.detail}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <div
                              className={`font-extrabold tabular-nums ${
                                isIncome ? 'text-[#1b5e3f]' : 'text-[#9e1b22]'
                              }`}
                            >
                              {isIncome ? '+' : '-'}
                              {formatRupiah(entry.amount)}
                            </div>
                            <div className="text-[10px] text-[#8c7a62] tabular-nums">
                              {entry.timestamp}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </section>
          )}

          {activeBottomPanel === 'chat' && (
            <section
              aria-label="Obrolan Meja"
              className="surface-parchment flex w-full flex-col overflow-hidden rounded-lg sm:w-96"
            >
              <div className="border-b-2 border-[#b89146] bg-[#153a2a] px-3.5 py-2.5 text-[#f6efe2]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-[#f2d58a]" aria-hidden="true" />
                    <h2 className="font-display text-xs font-extrabold tracking-wider">
                      OBROLAN MEJA
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangeBottomPanel('none')}
                    className="flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold text-[#e2d5bc] hover:bg-black/25"
                  >
                    Tutup
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {!isOnline && humanPlayers.length > 1 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-[#d8e6dc]">
                      Kirim sbg:
                    </span>
                    {humanPlayers.map((hp) => (
                      <button
                        key={hp.id}
                        type="button"
                        onClick={() => setChatSenderId(hp.id)}
                        className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold transition-colors ${
                          chatSenderId === hp.id
                            ? 'bg-[#d4af37] text-[#1f1712]'
                            : 'bg-black/20 text-[#e2d5bc] hover:bg-black/35'
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: hp.color }}
                        />
                        {hp.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div
                ref={chatListRef}
                className="max-h-48 min-h-32 space-y-2 overflow-y-auto bg-[#fbf7ef] px-3 py-2.5"
              >
                {chatMessages.length === 0 ? (
                  <p className="py-6 text-center text-xs italic text-[#8c7a62]">
                    Belum ada obrolan. Sapa pemain lain di meja!
                  </p>
                ) : (
                  chatMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className="rounded border border-[#d8c8aa] bg-[#f4ecdc] px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#2c2219]/30"
                            style={{ backgroundColor: msg.senderColor }}
                          />
                          <span className="font-extrabold text-[#2c2219]">
                            {msg.senderName}
                          </span>
                          {msg.isBot && (
                            <span className="rounded border border-[#b89146] bg-[#efe5d1] px-1 py-0.2 text-[9px] font-extrabold text-[#5c4835]">
                              AI
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-[#8c7a62] tabular-nums">
                          {msg.timestamp}
                        </span>
                      </div>
                      <p className="mt-1 break-words text-[12px] leading-snug text-[#2c2219]">
                        {msg.text}
                      </p>
                    </div>
                  ))
                )}
              </div>

              {/* Quick banter chips */}
              <div className="flex flex-wrap gap-1 border-t border-[#c8b288] bg-[#efe5d1] px-2.5 py-1.5">
                {['Mantap!', 'Hoki banget!', 'Bayar sewa!', 'Awas penjara!'].map(
                  (quick) => (
                    <button
                      key={quick}
                      type="button"
                      onClick={() => {
                        const sender =
                          humanPlayers.find((p) => p.id === chatSenderId) ??
                          humanPlayers[0] ??
                          players[0];
                        if (sender) onSendChatMessage(sender.id, quick);
                      }}
                      className="rounded border border-[#b89146]/70 bg-[#fbf7ef] px-2 py-0.5 text-[10px] font-bold text-[#433425] transition-colors hover:bg-[#e8dac0]"
                    >
                      {quick}
                    </button>
                  )
                )}
              </div>

              <form
                onSubmit={handleChatSubmit}
                className="flex items-center gap-1.5 border-t border-[#c8b288] bg-[#e8dcc4] p-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  maxLength={180}
                  placeholder="Tulis pesan obrolan..."
                  className="min-w-0 flex-1 rounded border border-[#b89146] bg-[#fbf7ef] px-2.5 py-1.5 text-xs font-medium text-[#2c2219] placeholder:text-[#8c7a62]"
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim()}
                  aria-label="Kirim pesan"
                  className="btn-bevel-emerald flex items-center gap-1 rounded px-3 py-1.5 text-xs font-extrabold disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kirim</span>
                </button>
              </form>
            </section>
          )}

          {/* Mutually Exclusive Buku Kas & Chat Toggle Buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onChangeBottomPanel(activeBottomPanel === 'ledger' ? 'none' : 'ledger')
              }
              aria-expanded={activeBottomPanel === 'ledger'}
              title="Buka/Tutup Buku Kas (B)"
              className={`surface-wood flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-extrabold tracking-wide transition-colors ${
                activeBottomPanel === 'ledger'
                  ? 'ring-2 ring-[#d4af37] bg-[#3a2a1f] text-[#f2d58a]'
                  : 'text-[#f6efe2] hover:bg-[#3a2a1f]'
              }`}
            >
              <BookOpen className="h-4 w-4 text-[#f2d58a]" aria-hidden="true" />
              <span className="font-display">Buku Kas</span>
              <kbd className="hidden rounded border border-[#b89146]/50 bg-black/25 px-1 font-sans text-[9px] font-bold opacity-80 md:inline-flex">
                B
              </kbd>
              {financialLogs.length > 0 && (
                <span className="rounded border border-[#b89146] bg-[#1a120d] px-1.5 py-0.2 text-[10px] font-bold text-[#f2d58a] tabular-nums">
                  {financialLogs.length}
                </span>
              )}
              {activeBottomPanel === 'ledger' ? (
                <ChevronDown className="h-3.5 w-3.5 text-[#d4af37]" aria-hidden="true" />
              ) : (
                <ChevronUp className="h-3.5 w-3.5 text-[#d4af37]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                onChangeBottomPanel(activeBottomPanel === 'chat' ? 'none' : 'chat')
              }
              aria-expanded={activeBottomPanel === 'chat'}
              title="Buka/Tutup Obrolan Meja (C)"
              className={`surface-wood flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-extrabold tracking-wide transition-colors ${
                activeBottomPanel === 'chat'
                  ? 'ring-2 ring-[#d4af37] bg-[#3a2a1f] text-[#f2d58a]'
                  : 'text-[#f6efe2] hover:bg-[#3a2a1f]'
              }`}
            >
              <MessageSquare className="h-4 w-4 text-[#f2d58a]" aria-hidden="true" />
              <span className="font-display">Chat</span>
              <kbd className="hidden rounded border border-[#b89146]/50 bg-black/25 px-1 font-sans text-[9px] font-bold opacity-80 md:inline-flex">
                C
              </kbd>
              {unreadChatCount > 0 ? (
                <span className="rounded bg-[#9e1b22] px-1.5 py-0.2 text-[10px] font-extrabold text-[#fffaf0] tabular-nums">
                  {unreadChatCount}
                </span>
              ) : chatMessages.length > 0 ? (
                <span className="rounded border border-[#b89146] bg-[#1a120d] px-1.5 py-0.2 text-[10px] font-bold text-[#f2d58a] tabular-nums">
                  {chatMessages.length}
                </span>
              ) : null}
              {activeBottomPanel === 'chat' ? (
                <ChevronDown className="h-3.5 w-3.5 text-[#d4af37]" aria-hidden="true" />
              ) : (
                <ChevronUp className="h-3.5 w-3.5 text-[#d4af37]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              disabled={!canOpenTrade}
              onClick={onOpenTrade}
              title={
                canOpenTrade
                  ? 'Ajukan tukar properti & uang dengan pemain lain'
                  : 'Tersedia saat giliran Anda sebelum melempar dadu'
              }
              className="surface-wood flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-extrabold tracking-wide text-[#f6efe2] transition-colors hover:bg-[#3a2a1f] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-[#f2d58a]" aria-hidden="true" />
              <span className="font-display">Tukar</span>
            </button>
          </div>
        </div>

        {/* Bottom-Right: Classic Tabletop Dice & Turn Action Console */}
        {activePlayer && (
          <section
            aria-label="Kontrol Giliran"
            className="surface-felt pointer-events-auto flex w-full flex-col gap-2 rounded-xl px-4 py-3 sm:w-auto sm:min-w-80"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-[#f6efe2]/70"
                    style={{ backgroundColor: activePlayer.color }}
                  />
                  <span className="font-display truncate text-sm font-black tracking-wide text-[#fffaf0]">
                    Giliran {activePlayer.name}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] font-medium text-[#d8e6dc]">
                  {currentTile?.name ?? '-'}
                  {doublesCount > 0 ? ` · Double ×${doublesCount}` : ''}
                </p>
              </div>

              {/* Classic Ivory Dice Readout + Auto Pilot Chip */}
              <div className="flex items-center gap-2">
                {!isOnline && (
                  <button
                    type="button"
                    onClick={onToggleAutoPilot}
                    aria-pressed={autoPilot}
                    title="Toggle Auto Pilot"
                    className={`flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-extrabold tracking-wide transition-colors ${
                      autoPilot
                        ? 'border-[#d4af37] bg-[#d4af37] text-[#1f1712]'
                        : 'border-[#b89146]/60 bg-[#0d261b] text-[#e8dcc6] hover:bg-[#1e4a35]'
                    }`}
                  >
                    <Bot className="h-3 w-3" aria-hidden="true" />
                    <span>{autoPilot ? 'AUTO ON' : 'AUTO'}</span>
                  </button>
                )}

                <div className="flex items-center gap-1.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded border-2 border-[#b89146] bg-[#fbf7ef] text-sm font-black text-[#2c2219] shadow-inner tabular-nums">
                    {dice[0]}
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded border-2 border-[#b89146] bg-[#fbf7ef] text-sm font-black text-[#2c2219] shadow-inner tabular-nums">
                    {dice[1]}
                  </span>
                </div>
              </div>
            </div>

            {/* Auto Pilot active status & decision note */}
            {autoPilot && (
              <div className="flex items-center justify-between gap-2 rounded border border-[#d4af37]/60 bg-[#0d261b] px-2.5 py-1.5 text-[11px]">
                <div className="flex min-w-0 items-center gap-1.5 text-[#f2d58a]">
                  <Bot className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate font-semibold">
                    {autoPilotNote ?? 'Auto Pilot Aktif — mengambil keputusan cerdas'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onToggleAutoPilot}
                  className="shrink-0 font-bold text-[#fca5a5] underline hover:text-white"
                >
                  Matikan
                </button>
              </div>
            )}

            {/* 10s Brass Auto-Roll Countdown Bar */}
            {showAutoRollTimer && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="flex items-center gap-1 text-[#d8e6dc]">
                    <Timer className="h-3 w-3 text-[#f2d58a]" aria-hidden="true" />
                    Auto-roll
                  </span>
                  <span
                    className={`tabular-nums ${
                      autoRollTimeLeft <= 3
                        ? 'text-[#fca5a5]'
                        : autoRollTimeLeft <= 5
                          ? 'text-[#fde68a]'
                          : 'text-[#f2d58a]'
                    }`}
                  >
                    {Math.ceil(autoRollTimeLeft)}s
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full border border-[#b89146]/50 bg-[#0d261b]">
                  <div
                    className={`h-full transition-[width,background-color] duration-100 ease-linear ${
                      autoRollTimeLeft <= 3
                        ? 'bg-[#dc2626]'
                        : autoRollTimeLeft <= 5
                          ? 'bg-[#f59e0b]'
                          : 'bg-[#d4af37]'
                    }`}
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, (autoRollTimeLeft / autoRollMaxSeconds) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {activePlayer.inJail &&
                phase === 'ready_to_roll' &&
                isHumanTurn &&
                activePlayer.jailFreeCards > 0 && (
                  <button
                    type="button"
                    onClick={onUseJailFreeCard}
                    className="btn-bevel-emerald flex items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-extrabold"
                  >
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    Kartu Bebas
                  </button>
                )}

              {activePlayer.inJail && phase === 'ready_to_roll' && isHumanTurn && (
                <button
                  type="button"
                  disabled={activePlayer.money < JAIL_BAIL}
                  onClick={onPayBail}
                  className="btn-bevel-brass flex items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-extrabold disabled:opacity-45"
                >
                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  Tebus {formatRupiah(JAIL_BAIL)}
                </button>
              )}

              <button
                type="button"
                disabled={!isHumanTurn || autoPilot || phase !== 'ready_to_roll'}
                onClick={onRollDice}
                className="btn-bevel-crimson font-display flex flex-1 items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-black tracking-wider disabled:border-[#4b6357] disabled:bg-[#234736] disabled:text-[#8aa698]"
              >
                <Dices className="h-4 w-4" aria-hidden="true" />
                <span>
                  {phase === 'rolling'
                    ? 'MELEMPAR DADU...'
                    : phase === 'moving'
                      ? 'BIDAK MELANGKAH...'
                      : phase === 'turn_end'
                        ? 'BERPINDAH GILIRAN...'
                        : !isHumanTurn
                          ? `GILIRAN ${activePlayer.name.toUpperCase()}...`
                          : autoPilot
                            ? 'AUTO PILOT BERJALAN...'
                            : 'LEMPAR DADU'}
                </span>
                {isHumanTurn && !autoPilot && phase === 'ready_to_roll' && (
                  <kbd className="hidden rounded border border-[#f2d58a]/40 bg-black/20 px-1.5 py-0.2 font-sans text-[10px] font-bold text-[#f2d58a]/90 md:inline-flex">
                    Spasi
                  </kbd>
                )}
                {showAutoRollTimer && (
                  <span
                    className={`ml-1 rounded border px-1.5 py-0.2 font-sans text-xs font-extrabold tabular-nums ${
                      autoRollTimeLeft <= 3
                        ? 'border-[#fca5a5] bg-[#5c0d12] text-[#fecaca]'
                        : 'border-[#f2d58a]/60 bg-black/25 text-[#f2d58a]'
                    }`}
                  >
                    {Math.ceil(autoRollTimeLeft)}s
                  </span>
                )}
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
