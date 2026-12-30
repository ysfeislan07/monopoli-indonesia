import {
  BookOpen,
  Bot,
  Check,
  Clock,
  Copy,
  Cpu,
  Globe,
  Link2,
  LogOut,
  Newspaper,
  Play,
  RotateCcw,
  Target,
  Timer,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  Wallet,
  Wifi,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  COLOR_OPTIONS,
  PAWN_SHAPE_OPTIONS,
  PLAYER_PRESETS,
  STARTING_MONEY,
} from '../../data/boardData';
import type {
  AutoRollOption,
  BotDifficulty,
  GameRulesConfig,
  OnlineLobbyMember,
  OnlineRole,
  PawnShape,
  PlayerSetupConfig,
  SavedMatchSnapshot,
} from '../../types/game';
import { formatRupiah } from '../../utils/format';
import { getRoomInviteUrl, normalizeRoomCode } from '../../utils/onlineMultiplayer';

interface SetupOverlayProps {
  savedMatch?: SavedMatchSnapshot | null;
  hallOfFameCount?: number;
  initialAutoRollSeconds?: AutoRollOption;
  onlineRole?: OnlineRole;
  onlineRoomCode?: string;
  onlineLobbyMembers?: OnlineLobbyMember[];
  onlineError?: string | null;
  onlineStatusText?: string | null;
  initialRoomCode?: string;
  onResumeMatch?: () => void;
  onDiscardSavedMatch?: () => void;
  onOpenRules?: () => void;
  onOpenHallOfFame?: () => void;
  onStartGame: (
    configs: PlayerSetupConfig[],
    rules: GameRulesConfig,
    autoRollSeconds: AutoRollOption
  ) => void;
  onCreateOnlineRoom?: (
    hostProfile: PlayerSetupConfig,
    startingMoney: number,
    rules: GameRulesConfig,
    autoRollSeconds: AutoRollOption
  ) => void;
  onJoinOnlineRoom?: (
    roomCode: string,
    guestProfile: {
      name: string;
      color: string;
      colorName: string;
      shape: PawnShape;
    }
  ) => void;
  onToggleRoomBotSlot?: (slotIndex: number) => void;
  onKickRoomGuest?: (peerId: string) => void;
  onLeaveOnlineRoom?: () => void;
  onStartOnlineGame?: (
    startingMoney: number,
    rules: GameRulesConfig,
    autoRollSeconds: AutoRollOption
  ) => void;
}

type DurationPreset = '10' | '20' | '30' | '45' | '60' | 'custom' | 'unlimited';

const DURATION_OPTIONS: { value: DurationPreset; label: string }[] = [
  { value: '10', label: '10 mnt' },
  { value: '20', label: '20 mnt' },
  { value: '30', label: '30 mnt' },
  { value: '45', label: '45 mnt' },
  { value: '60', label: '1 Jam' },
  { value: 'custom', label: 'Custom' },
  { value: 'unlimited', label: 'Bebas' },
];

const MONEY_PRESETS: { amount: number; label: string }[] = [
  { amount: 500_000, label: 'Rp500rb' },
  { amount: 1_000_000, label: 'Rp1jt' },
  { amount: 1_500_000, label: 'Rp1,5jt' },
  { amount: 2_000_000, label: 'Rp2jt' },
  { amount: 5_000_000, label: 'Rp5jt' },
];

const AUTO_ROLL_OPTIONS: { value: AutoRollOption; label: string }[] = [
  { value: 5, label: '5 detik' },
  { value: 10, label: '10 detik' },
  { value: 15, label: '15 detik' },
  { value: 0, label: 'Nonaktif' },
];

export function SetupOverlay({
  savedMatch,
  hallOfFameCount = 0,
  initialAutoRollSeconds = 10,
  onlineRole = 'none',
  onlineRoomCode = '',
  onlineLobbyMembers = [],
  onlineError = null,
  onlineStatusText = null,
  initialRoomCode = '',
  onResumeMatch,
  onDiscardSavedMatch,
  onOpenRules,
  onOpenHallOfFame,
  onStartGame,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onToggleRoomBotSlot,
  onKickRoomGuest,
  onLeaveOnlineRoom,
  onStartOnlineGame,
}: SetupOverlayProps) {
  const [mode, setMode] = useState<'pass_and_play' | 'vs_bot' | 'online'>(() =>
    initialRoomCode ? 'online' : 'vs_bot'
  );
  const [onlineTab, setOnlineTab] = useState<'create' | 'join'>(() =>
    initialRoomCode ? 'join' : 'create'
  );
  const [joinCode, setJoinCode] = useState<string>(initialRoomCode);
  const [onlineName, setOnlineName] = useState<string>(() =>
    initialRoomCode ? 'Pemain Tamu' : 'Host'
  );
  const [onlineColor, setOnlineColor] = useState<string>(
    initialRoomCode ? COLOR_OPTIONS[1].hex : COLOR_OPTIONS[0].hex
  );
  const [onlineColorName, setOnlineColorName] = useState<string>(
    initialRoomCode ? COLOR_OPTIONS[1].name : COLOR_OPTIONS[0].name
  );
  const [onlineShape, setOnlineShape] = useState<PawnShape>(
    initialRoomCode ? 'gunungan' : 'monas'
  );
  const [onlineStartingMoney, setOnlineStartingMoney] =
    useState<number>(STARTING_MONEY);
  const [copiedField, setCopiedField] = useState<'code' | 'link' | null>(null);

  useEffect(() => {
    if (initialRoomCode) {
      setMode('online');
      setOnlineTab('join');
      setJoinCode(initialRoomCode);
    }
  }, [initialRoomCode]);
  const [playerCount, setPlayerCount] = useState<number>(2);
  const [configs, setConfigs] = useState<PlayerSetupConfig[]>(() =>
    PLAYER_PRESETS.map((p, idx) => ({
      ...p,
      name: idx === 0 ? 'Anda' : `Bot ${idx}`,
      isBot: idx > 0,
      startingMoney: STARTING_MONEY,
    }))
  );

  const [durationPreset, setDurationPreset] = useState<DurationPreset>('10');
  const [customMinutes, setCustomMinutes] = useState<number>(15);
  const [usePropertyTarget, setUsePropertyTarget] = useState<boolean>(false);
  const [targetProperties, setTargetProperties] = useState<number>(8);
  const [useMoneyTarget, setUseMoneyTarget] = useState<boolean>(false);
  const [targetMoney, setTargetMoney] = useState<number>(3_000_000);
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('normal');
  const [enableGlobalEvents, setEnableGlobalEvents] = useState<boolean>(true);
  const [autoRollSeconds, setAutoRollSeconds] = useState<AutoRollOption>(
    initialAutoRollSeconds
  );

  const handleModeChange = (
    nextMode: 'pass_and_play' | 'vs_bot' | 'online'
  ) => {
    if (onlineRole !== 'none' && nextMode !== 'online') {
      onLeaveOnlineRoom?.();
    }
    setMode(nextMode);
    if (nextMode === 'online') return;
    setConfigs((prev) =>
      prev.map((p, idx) => ({
        ...p,
        isBot: nextMode === 'vs_bot' ? idx > 0 : false,
        name:
          nextMode === 'vs_bot'
            ? idx === 0
              ? 'Anda'
              : `Bot ${idx}`
            : `Pemain ${idx + 1}`,
      }))
    );
  };

  const buildRules = (): GameRulesConfig => {
    const durationMinutes =
      durationPreset === 'unlimited'
        ? null
        : durationPreset === 'custom'
          ? Math.max(1, Math.min(180, customMinutes || 1))
          : Number(durationPreset);

    return {
      durationMinutes,
      targetProperties: usePropertyTarget
        ? Math.max(1, Math.min(28, targetProperties || 1))
        : null,
      targetMoney: useMoneyTarget
        ? Math.max(500_000, targetMoney || 500_000)
        : null,
      botDifficulty,
      enableGlobalEvents,
    };
  };

  const copyText = (text: string, which: 'code' | 'link') => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
      setCopiedField(which);
      setTimeout(() => setCopiedField(null), 1800);
    }
  };

  const updatePlayer = (idx: number, patch: Partial<PlayerSetupConfig>) => {
    setConfigs((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, ...patch } : p))
    );
  };

  const applyMoneyToAll = (amount: number) => {
    setConfigs((prev) => prev.map((p) => ({ ...p, startingMoney: amount })));
  };

  const activeConfigs = configs.slice(0, playerCount);

  const handleStart = () => {
    const rules = buildRules();

    onStartGame(
      activeConfigs.map((p, i) => ({
        ...p,
        name: p.name.trim() || `Pemain ${i + 1}`,
        startingMoney: Math.max(50_000, p.startingMoney || STARTING_MONEY),
      })),
      rules,
      autoRollSeconds
    );
  };

  const onlineInviteUrl = onlineRoomCode ? getRoomInviteUrl(onlineRoomCode) : '';
  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1');

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#140e0a]/72 p-4">
      <div className="surface-parchment max-h-[94vh] w-full max-w-lg overflow-y-auto rounded-xl p-5 sm:p-6">
        {/* Classic Framed Tabletop Title Banner */}
        <div className="mb-3 rounded-lg border-2 border-[#b89146] bg-[#9e1b22] px-4 py-4 text-center shadow-inner">
          <div className="border border-[#f2d58a]/60 px-3 py-2.5">
            <h1 className="font-display text-2xl font-black tracking-wider text-[#fffaf0] sm:text-3xl">
              MONOPOLI INDONESIA
            </h1>
            <p className="mt-1 text-xs font-semibold uppercase tracking-[0.2em] text-[#f2d58a]">
              Edisi Tabletop 3D · Sabang sampai IKN
            </p>
          </div>
        </div>

        {(onOpenHallOfFame || onOpenRules) && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            {onOpenHallOfFame ? (
              <button
                type="button"
                onClick={onOpenHallOfFame}
                className="btn-bevel-brass flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold"
              >
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hall of Fame</span>
                {hallOfFameCount > 0 && (
                  <span className="rounded bg-[#2c2219] px-1.5 py-0.2 text-[10px] font-black text-[#f2d58a] tabular-nums">
                    {hallOfFameCount}
                  </span>
                )}
              </button>
            ) : (
              <div />
            )}

            {onOpenRules && (
              <button
                type="button"
                onClick={onOpenRules}
                className="btn-bevel-parchment flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold"
              >
                <BookOpen className="h-3.5 w-3.5 text-[#153a2a]" aria-hidden="true" />
                Baca Peraturan Lengkap
              </button>
            )}
          </div>
        )}

        {/* Auto-Saved Resume Match Card */}
        {savedMatch && onResumeMatch && (
          <div className="mb-5 rounded-lg border-2 border-[#1b5e3f] bg-[#e6f0ea] p-3.5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#153a2a]">
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Lanjutkan Permainan Terakhir
                </div>
                <p className="mt-0.5 truncate text-xs font-bold text-[#2c2219]">
                  {savedMatch.players.map((p) => p.name).join(' · ')}
                </p>
                <p className="text-[11px] font-medium text-[#4e6b5b] tabular-nums">
                  Tersimpan {savedMatch.savedAt}
                  {savedMatch.gameRules.durationMinutes !== null
                    ? ` · Sisa ${Math.floor(savedMatch.gameTimeLeft / 60)}m ${savedMatch.gameTimeLeft % 60}d`
                    : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {onDiscardSavedMatch && (
                  <button
                    type="button"
                    onClick={onDiscardSavedMatch}
                    title="Hapus simpanan"
                    aria-label="Hapus simpanan permainan"
                    className="btn-bevel-parchment rounded-lg p-2 text-[#9e1b22]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onResumeMatch}
                  className="btn-bevel-emerald flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  Lanjutkan
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Mode selection (Large Tactile Board-Game Cards) */}
        <div className="mb-4">
          <label className="mb-2 block text-[11px] font-bold uppercase tracking-widest text-[#5c4835]">
            Mode Permainan
          </label>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => handleModeChange('vs_bot')}
              className={`flex flex-col items-center gap-1 rounded-lg px-2 py-2.5 text-center transition-all ${
                mode === 'vs_bot'
                  ? 'btn-bevel-emerald'
                  : 'btn-bevel-parchment opacity-85 hover:opacity-100'
              }`}
            >
              <Bot className="h-5 w-5" aria-hidden="true" />
              <span className="font-display text-xs font-extrabold tracking-wide sm:text-sm">
                Vs Bot AI
              </span>
              <span className="text-[10px] opacity-85">
                Lawan komputer
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleModeChange('pass_and_play')}
              className={`flex flex-col items-center gap-1 rounded-lg px-2 py-2.5 text-center transition-all ${
                mode === 'pass_and_play'
                  ? 'btn-bevel-emerald'
                  : 'btn-bevel-parchment opacity-85 hover:opacity-100'
              }`}
            >
              <Users className="h-5 w-5" aria-hidden="true" />
              <span className="font-display text-xs font-extrabold tracking-wide sm:text-sm">
                Pass &amp; Play
              </span>
              <span className="text-[10px] opacity-85">
                1 perangkat 2–4 org
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleModeChange('online')}
              className={`flex flex-col items-center gap-1 rounded-lg px-2 py-2.5 text-center transition-all ${
                mode === 'online'
                  ? 'btn-bevel-emerald'
                  : 'btn-bevel-parchment opacity-85 hover:opacity-100'
              }`}
            >
              <Globe className="h-5 w-5" aria-hidden="true" />
              <span className="font-display text-xs font-extrabold tracking-wide sm:text-sm">
                Main Online
              </span>
              <span className="text-[10px] opacity-85">
                Room &amp; Link
              </span>
            </button>
          </div>
        </div>

        {(mode === 'vs_bot' ||
          (mode === 'online' && onlineRole !== 'guest')) && (
          <div className="mb-4 rounded-lg border border-[#c8b288] bg-[#fbf7ef] p-3">
            <label className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#5c4835]">
              <Cpu className="h-3.5 w-3.5 text-[#8c6d32]" aria-hidden="true" />
              Level Bot AI
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'casual', label: 'Santai' },
                  { id: 'normal', label: 'Normal' },
                  { id: 'strategic', label: 'Strategis' },
                ] as const
              ).map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setBotDifficulty(lvl.id)}
                  className={`rounded-lg py-1.5 text-xs font-extrabold ${
                    botDifficulty === lvl.id
                      ? 'btn-bevel-brass'
                      : 'btn-bevel-parchment'
                  }`}
                >
                  {lvl.label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] font-medium text-[#6e563a]">
              {botDifficulty === 'casual'
                ? 'Pasif di lelang, menjaga kas besar & jarang membangun.'
                : botDifficulty === 'strategic'
                  ? 'Aktif memblokir monopoli lawan, menawar ketat & agresif membangun.'
                  : 'Seimbang dalam membeli properti, lelang & membangun rumah.'}
            </p>
          </div>
        )}

        {/* Online Multiplayer Room Lobby OR Local Player Setup */}
        {mode === 'online' ? (
          <div className="mb-4 space-y-3 rounded-lg border-2 border-[#b89146] bg-[#fbf7ef] p-3.5">
            {onlineRole === 'none' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setOnlineTab('create')}
                  className={`rounded-lg py-2 text-xs font-extrabold ${
                    onlineTab === 'create'
                      ? 'btn-bevel-brass'
                      : 'btn-bevel-parchment'
                  }`}
                >
                  Buat Room (Host)
                </button>
                <button
                  type="button"
                  onClick={() => setOnlineTab('join')}
                  className={`rounded-lg py-2 text-xs font-extrabold ${
                    onlineTab === 'join'
                      ? 'btn-bevel-brass'
                      : 'btn-bevel-parchment'
                  }`}
                >
                  Gabung Room (Tamu)
                </button>
              </div>
            )}

            {onlineError && (
              <div className="rounded border border-[#9e1b22] bg-[#9e1b22]/10 px-3 py-2 text-xs font-bold text-[#9e1b22]">
                {onlineError}
              </div>
            )}

            {onlineStatusText && onlineRole === 'none' && (
              <div className="rounded border border-[#b89146] bg-[#efe5d1] px-3 py-2 text-xs font-bold text-[#5c4835]">
                {onlineStatusText}
              </div>
            )}

            {/* Profile form before creating/joining */}
            {onlineRole === 'none' && (
              <div className="space-y-2.5 rounded-lg border border-[#c8b288] bg-white p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={onlineName}
                    maxLength={18}
                    aria-label="Nama pemain online"
                    onChange={(e) => setOnlineName(e.target.value)}
                    placeholder={
                      onlineTab === 'create' ? 'Nama Host' : 'Nama Anda'
                    }
                    className="min-w-0 flex-1 rounded border border-[#c8b288] bg-[#fbf7ef] px-2.5 py-1.5 text-sm font-semibold text-[#2c2219] focus:border-[#9e1b22] focus:outline-none"
                  />
                  <div className="flex items-center gap-1.5">
                    {COLOR_OPTIONS.map((c) => {
                      const selected = onlineColor === c.hex;
                      return (
                        <button
                          key={c.hex}
                          type="button"
                          aria-label={`Pilih warna ${c.name}`}
                          onClick={() => {
                            setOnlineColor(c.hex);
                            setOnlineColorName(c.name);
                          }}
                          className={`h-6 w-6 rounded-full border border-[#2c2219]/30 transition-transform ${
                            selected
                              ? 'scale-110 ring-2 ring-[#b89146] ring-offset-2 ring-offset-white'
                              : 'opacity-75 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dotted border-[#2c2219]/20 pt-2 text-xs">
                  <span className="font-bold text-[#5c4835]">Bidak 3D</span>
                  <div className="flex flex-wrap gap-1">
                    {PAWN_SHAPE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setOnlineShape(opt.value)}
                        className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                          onlineShape === opt.value
                            ? 'btn-bevel-brass'
                            : 'btn-bevel-parchment opacity-85 hover:opacity-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {onlineTab === 'create' ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dotted border-[#2c2219]/20 pt-2 text-xs">
                      <span className="flex items-center gap-1.5 font-bold text-[#5c4835]">
                        <Wallet
                          className="h-3.5 w-3.5 text-[#8c6d32]"
                          aria-hidden="true"
                        />
                        Uang Awal Semua
                      </span>
                      <div className="flex flex-wrap items-center gap-1">
                        {MONEY_PRESETS.map((preset) => (
                          <button
                            key={preset.amount}
                            type="button"
                            onClick={() => setOnlineStartingMoney(preset.amount)}
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                              onlineStartingMoney === preset.amount
                                ? 'btn-bevel-brass'
                                : 'btn-bevel-parchment'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onCreateOnlineRoom?.(
                          {
                            name: onlineName.trim() || 'Host',
                            color: onlineColor,
                            colorName: onlineColorName,
                            shape: onlineShape,
                            isBot: false,
                            startingMoney: onlineStartingMoney,
                          },
                          onlineStartingMoney,
                          buildRules(),
                          autoRollSeconds
                        )
                      }
                      className="btn-bevel-emerald flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-extrabold tracking-wide"
                    >
                      <Wifi className="h-4 w-4" aria-hidden="true" />
                      Buat Room Online
                    </button>
                  </>
                ) : (
                  <div className="space-y-2 border-t border-dotted border-[#2c2219]/20 pt-2">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5c4835]">
                      Masukkan Kode Room
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={joinCode}
                        maxLength={6}
                        onChange={(e) =>
                          setJoinCode(normalizeRoomCode(e.target.value))
                        }
                        placeholder="CONTOH: K7M9P2"
                        className="min-w-0 flex-1 rounded border-2 border-[#b89146] bg-[#fbf7ef] px-3 py-2 text-center font-display text-base font-black tracking-[0.25em] text-[#2c2219] uppercase focus:border-[#9e1b22] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={normalizeRoomCode(joinCode).length < 4}
                        onClick={() =>
                          onJoinOnlineRoom?.(normalizeRoomCode(joinCode), {
                            name: onlineName.trim() || 'Pemain Tamu',
                            color: onlineColor,
                            colorName: onlineColorName,
                            shape: onlineShape,
                          })
                        }
                        className="btn-bevel-emerald shrink-0 rounded-lg px-4 py-2 text-xs font-extrabold disabled:opacity-45"
                      >
                        Gabung
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Active Host or Guest Room Lobby */}
            {onlineRole !== 'none' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border-2 border-[#1b5e3f] bg-[#e6f0ea] px-3 py-2.5">
                  <div>
                    <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-[#153a2a]">
                      <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                      {onlineRole === 'host'
                        ? 'Room Aktif (Anda Host)'
                        : 'Terhubung ke Room'}
                    </div>
                    <div className="font-display text-xl font-black tracking-[0.22em] text-[#2c2219]">
                      {onlineRoomCode}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyText(onlineRoomCode, 'code')}
                      className="btn-bevel-parchment flex items-center gap-1 rounded px-2.5 py-1.5 text-[11px] font-extrabold"
                    >
                      {copiedField === 'code' ? (
                        <Check className="h-3.5 w-3.5 text-[#1b5e3f]" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {copiedField === 'code' ? 'Tersalin' : 'Salin Kode'}
                    </button>

                    <button
                      type="button"
                      onClick={() => copyText(onlineInviteUrl, 'link')}
                      className="btn-bevel-brass flex items-center gap-1 rounded px-2.5 py-1.5 text-[11px] font-extrabold"
                    >
                      {copiedField === 'link' ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {copiedField === 'link' ? 'Link Disalin' : 'Salin Link'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onLeaveOnlineRoom?.()}
                      className="btn-bevel-crimson flex items-center gap-1 rounded px-2.5 py-1.5 text-[11px] font-extrabold"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      Keluar
                    </button>
                  </div>
                </div>

                {onlineRole === 'host' && isLocalhost && (
                  <p className="rounded border border-[#d97706]/50 bg-[#fef3c7] px-2.5 py-1.5 text-[11px] font-semibold text-[#78350f]">
                    Anda sedang membuka via <code>localhost</code>. Untuk bermain dari HP/laptop lain di Wi-Fi, buka menggunakan IP lokal komputer atau deploy ke Vercel/Netlify agar link undangan bisa dibuka teman.
                  </p>
                )}

                {/* Live 4-slot Lobby Roster */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#5c4835]">
                    Pemain di Room ({onlineLobbyMembers.length}/4)
                  </div>
                  {[0, 1, 2, 3].map((slotIdx) => {
                    const member = onlineLobbyMembers.find(
                      (m) => m.slotIndex === slotIdx
                    );
                    if (!member) {
                      return (
                        <div
                          key={slotIdx}
                          className="flex items-center justify-between rounded border border-dashed border-[#c8b288] bg-white/70 px-3 py-2 text-xs text-[#8c7a62]"
                        >
                          <span>Slot {slotIdx + 1} · Menunggu pemain masuk...</span>
                          {onlineRole === 'host' && onToggleRoomBotSlot && (
                            <button
                              type="button"
                              onClick={() => onToggleRoomBotSlot(slotIdx)}
                              className="btn-bevel-parchment flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-extrabold text-[#2c2219]"
                            >
                              <UserPlus className="h-3 w-3" aria-hidden="true" />
                              + Bot AI
                            </button>
                          )}
                        </div>
                      );
                    }

                    return (
                      <div
                        key={slotIdx}
                        className="flex items-center justify-between rounded border border-[#c8b288] bg-white px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-3 w-3 rounded-full border border-[#2c2219]/30"
                            style={{ backgroundColor: member.color }}
                          />
                          <span className="font-display font-black text-[#2c2219]">
                            {member.name}
                          </span>
                          {member.isHost && (
                            <span className="rounded bg-[#153a2a] px-1.5 py-0.2 text-[9px] font-extrabold text-[#f2d58a]">
                              HOST
                            </span>
                          )}
                          {member.isBot && (
                            <span className="rounded border border-[#b89146] bg-[#efe5d1] px-1.5 py-0.2 text-[9px] font-extrabold text-[#5c4835]">
                              BOT
                            </span>
                          )}
                          {!member.isHost && !member.isBot && (
                            <span className="rounded bg-[#1b5e3f]/15 px-1.5 py-0.2 text-[9px] font-extrabold text-[#1b5e3f]">
                              ONLINE
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-semibold uppercase text-[#6e563a]">
                            {member.shape}
                          </span>
                          {onlineRole === 'host' &&
                            member.isBot &&
                            onToggleRoomBotSlot && (
                              <button
                                type="button"
                                onClick={() => onToggleRoomBotSlot(slotIdx)}
                                title="Hapus Bot"
                                className="rounded p-0.5 text-[#9e1b22] hover:bg-[#9e1b22]/10"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          {onlineRole === 'host' &&
                            !member.isHost &&
                            !member.isBot &&
                            member.peerId &&
                            onKickRoomGuest && (
                              <button
                                type="button"
                                onClick={() => onKickRoomGuest(member.peerId!)}
                                title="Keluarkan pemain"
                                className="rounded p-0.5 text-[#9e1b22] hover:bg-[#9e1b22]/10"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {onlineRole === 'guest' && (
                  <div className="rounded-lg border border-[#b89146] bg-[#efe5d1] px-3 py-2.5 text-center text-xs font-extrabold text-[#5c4835]">
                    Menunggu Host memulai permainan...
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Player count */}
            <div className="mb-4">
              <label className="mb-2 block text-[11px] font-bold uppercase tracking-widest text-[#5c4835]">
                Jumlah Pemain
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                {[2, 3, 4].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setPlayerCount(count)}
                    className={`rounded-lg py-2 text-sm font-bold tabular-nums ${
                      playerCount === count
                        ? 'btn-bevel-brass'
                        : 'btn-bevel-parchment'
                    }`}
                  >
                    {count} Pemain
                  </button>
                ))}
              </div>
            </div>

            {/* Player names, pawn colors & per-player starting money */}
            <div className="mb-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-[11px] font-bold uppercase tracking-widest text-[#5c4835]">
                  Pemain, Warna Bidak &amp; Uang Awal
                </label>
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[10px] font-semibold text-[#6e563a]">
                    Set Semua:
                  </span>
                  {MONEY_PRESETS.map((preset) => (
                    <button
                      key={preset.amount}
                      type="button"
                      onClick={() => applyMoneyToAll(preset.amount)}
                      className="btn-bevel-parchment rounded px-1.5 py-0.5 text-[10px] font-bold tabular-nums"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {activeConfigs.map((player, idx) => {
                const moneyVal = player.startingMoney ?? STARTING_MONEY;
                return (
                  <div
                    key={idx}
                    className="space-y-2 rounded-lg border border-[#c8b288] bg-[#fbf7ef] p-2.5"
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        type="text"
                        value={player.name}
                        maxLength={18}
                        aria-label={`Nama pemain ${idx + 1}`}
                        onChange={(e) => updatePlayer(idx, { name: e.target.value })}
                        className="min-w-0 flex-1 rounded border border-[#c8b288] bg-white px-2.5 py-1.5 text-sm font-semibold text-[#2c2219] focus:border-[#9e1b22] focus:outline-none"
                        placeholder={`Pemain ${idx + 1}`}
                      />
                      {player.isBot && (
                        <span className="rounded border border-[#b89146] bg-[#efe5d1] px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-[#5c4835]">
                          BOT
                        </span>
                      )}
                      <div className="flex items-center gap-1.5">
                        {COLOR_OPTIONS.map((c) => {
                          const selected = player.color === c.hex;
                          return (
                            <button
                              key={c.hex}
                              type="button"
                              aria-label={`Pilih warna ${c.name} untuk pemain ${idx + 1}`}
                              onClick={() =>
                                updatePlayer(idx, { color: c.hex, colorName: c.name })
                              }
                              className={`h-6 w-6 rounded-full border border-[#2c2219]/30 transition-transform ${
                                selected
                                  ? 'scale-110 ring-2 ring-[#b89146] ring-offset-2 ring-offset-[#fbf7ef]'
                                  : 'opacity-75 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: c.hex }}
                            />
                          );
                        })}
                      </div>
                    </div>

                    {/* Per-player starting money */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dotted border-[#2c2219]/20 pt-2 text-xs">
                      <span className="flex items-center gap-1.5 font-bold text-[#5c4835]">
                        <Wallet className="h-3.5 w-3.5 text-[#8c6d32]" aria-hidden="true" />
                        Uang Awal
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={50000}
                          step={50000}
                          value={moneyVal}
                          aria-label={`Uang awal ${player.name || `Pemain ${idx + 1}`}`}
                          onChange={(e) =>
                            updatePlayer(idx, {
                              startingMoney: Math.max(
                                50_000,
                                Number(e.target.value) || 50_000
                              ),
                            })
                          }
                          className="w-28 rounded border border-[#c8b288] bg-white px-2 py-1 text-right font-extrabold text-[#2c2219] tabular-nums focus:border-[#9e1b22] focus:outline-none"
                        />
                        <span className="min-w-22 text-right font-extrabold text-[#1b5e3f] tabular-nums">
                          {formatRupiah(moneyVal)}
                        </span>
                      </div>
                    </div>

                    {/* Nusantara Pawn Silhouette Selector */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dotted border-[#2c2219]/20 pt-2 text-xs">
                      <span className="font-bold text-[#5c4835]">Bidak 3D</span>
                      <div className="flex flex-wrap gap-1">
                        {PAWN_SHAPE_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => updatePlayer(idx, { shape: opt.value })}
                            className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                              player.shape === opt.value
                                ? 'btn-bevel-brass'
                                : 'btn-bevel-parchment opacity-85 hover:opacity-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {(mode !== 'online' || onlineRole === 'host') && (
          <>

        {/* Game Duration Presets + Custom */}
        <div className="mb-4">
          <label className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#5c4835]">
            <Clock className="h-3.5 w-3.5 text-[#8c6d32]" aria-hidden="true" />
            Durasi Permainan
          </label>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {DURATION_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDurationPreset(opt.value)}
                className={`rounded-lg px-1.5 py-2 text-xs font-bold tabular-nums ${
                  durationPreset === opt.value
                    ? 'btn-bevel-brass'
                    : 'btn-bevel-parchment'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {durationPreset === 'custom' && (
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-[#c8b288] bg-[#fbf7ef] px-3 py-2 text-xs">
              <span className="font-bold text-[#5c4835]">Durasi Custom:</span>
              <input
                type="number"
                min={1}
                max={180}
                value={customMinutes}
                aria-label="Durasi custom dalam menit"
                onChange={(e) =>
                  setCustomMinutes(
                    Math.max(1, Math.min(180, Number(e.target.value) || 1))
                  )
                }
                className="w-20 rounded border border-[#c8b288] bg-white px-2 py-1 text-center font-extrabold text-[#2c2219] tabular-nums focus:border-[#9e1b22] focus:outline-none"
              />
              <span className="font-semibold text-[#6e563a]">menit (1–180)</span>
            </div>
          )}
        </div>

        {/* Auto-Roll Turn Timer */}
        <div className="mb-4">
          <label className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#5c4835]">
            <Timer className="h-3.5 w-3.5 text-[#8c6d32]" aria-hidden="true" />
            Timer Auto-Roll Giliran Pemain
          </label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {AUTO_ROLL_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setAutoRollSeconds(opt.value)}
                className={`rounded-lg px-2.5 py-2 text-xs font-extrabold tabular-nums ${
                  autoRollSeconds === opt.value
                    ? 'btn-bevel-emerald'
                    : 'btn-bevel-parchment'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-[#6e563a]">
            Otomatis melempar dadu jika pemain tidak menekan tombol sebelum waktu habis.
          </p>
        </div>

        {/* Optional Custom Win Targets */}
        <div className="mb-5 space-y-2">
          <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#5c4835]">
            <Target className="h-3.5 w-3.5 text-[#8c6d32]" aria-hidden="true" />
            Target Kemenangan Custom (Opsional)
          </label>

          {/* Target Properti */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#c8b288] bg-[#fbf7ef] px-3 py-2 text-xs">
            <label className="flex cursor-pointer items-center gap-2 font-bold text-[#2c2219]">
              <input
                type="checkbox"
                checked={usePropertyTarget}
                onChange={(e) => setUsePropertyTarget(e.target.checked)}
                className="h-4 w-4 accent-[#1b5e3f]"
              />
              <span>Target Properti</span>
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                max={28}
                disabled={!usePropertyTarget}
                value={targetProperties}
                aria-label="Target jumlah properti"
                onChange={(e) =>
                  setTargetProperties(
                    Math.max(1, Math.min(28, Number(e.target.value) || 1))
                  )
                }
                className="w-16 rounded border border-[#c8b288] bg-white px-2 py-1 text-center font-extrabold text-[#2c2219] tabular-nums disabled:bg-[#efe5d1] disabled:text-[#8c7a62]"
              />
              <span className="font-semibold text-[#6e563a]">properti</span>
            </div>
          </div>

          {/* Target Uang */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#c8b288] bg-[#fbf7ef] px-3 py-2 text-xs">
            <label className="flex cursor-pointer items-center gap-2 font-bold text-[#2c2219]">
              <input
                type="checkbox"
                checked={useMoneyTarget}
                onChange={(e) => setUseMoneyTarget(e.target.checked)}
                className="h-4 w-4 accent-[#1b5e3f]"
              />
              <span>Target Uang</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={500000}
                step={100000}
                disabled={!useMoneyTarget}
                value={targetMoney}
                aria-label="Target nominal uang"
                onChange={(e) =>
                  setTargetMoney(
                    Math.max(500_000, Number(e.target.value) || 500_000)
                  )
                }
                className="w-28 rounded border border-[#c8b288] bg-white px-2 py-1 text-right font-extrabold text-[#2c2219] tabular-nums disabled:bg-[#efe5d1] disabled:text-[#8c7a62]"
              />
              <span className="min-w-20 text-right font-bold text-[#1b5e3f] tabular-nums">
                {formatRupiah(targetMoney)}
              </span>
            </div>
          </div>

          {/* Kabar Nusantara Global Events */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#c8b288] bg-[#fbf7ef] px-3 py-2 text-xs">
            <label className="flex cursor-pointer items-center gap-2 font-bold text-[#2c2219]">
              <input
                type="checkbox"
                checked={enableGlobalEvents}
                onChange={(e) => setEnableGlobalEvents(e.target.checked)}
                className="h-4 w-4 accent-[#1b5e3f]"
              />
              <Newspaper className="h-3.5 w-3.5 text-[#8c6d32]" aria-hidden="true" />
              <span>Event Global &ldquo;Kabar Nusantara&rdquo;</span>
            </label>
            <span className="text-[11px] font-medium text-[#6e563a]">
              Tiap 2 putaran (diskon bangun, bebas pajak, wisata)
            </span>
          </div>
        </div>

        {mode !== 'online' ? (
          <button
            type="button"
            onClick={handleStart}
            className="btn-bevel-crimson font-display flex w-full items-center justify-center gap-2.5 rounded-lg px-4 py-3.5 text-base font-extrabold tracking-wider"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            MULAI PERMAINAN
          </button>
        ) : onlineRole === 'host' ? (
          <button
            type="button"
            disabled={onlineLobbyMembers.length < 2}
            onClick={() =>
              onStartOnlineGame?.(
                onlineStartingMoney,
                buildRules(),
                autoRollSeconds
              )
            }
            className="btn-bevel-crimson font-display flex w-full items-center justify-center gap-2.5 rounded-lg px-4 py-3.5 text-base font-extrabold tracking-wider disabled:opacity-45"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            {onlineLobbyMembers.length < 2
              ? 'TUNGGU MINIMAL 2 PEMAIN...'
              : `MULAI PERMAINAN ONLINE (${onlineLobbyMembers.length} PEMAIN)`}
          </button>
        ) : null}
          </>
        )}
      </div>
    </div>
  );
}
