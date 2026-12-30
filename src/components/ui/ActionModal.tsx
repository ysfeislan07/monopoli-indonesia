import {
  AlertTriangle,
  ArrowLeftRight,
  Award,
  Building2,
  Check,
  Clock,
  Crown,
  Flag,
  Gavel,
  Home,
  KeyRound,
  LogOut,
  Pause,
  Play,
  Settings,
  Timer,
  TrendingDown,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { BOARD_TILES } from '../../data/boardData';
import type {
  AuctionState,
  DebtItem,
  EmergencyInsolvency,
  EndGameVoteState,
  FinancialLog,
  GameCard,
  GameEndReason,
  GameRulesConfig,
  PendingRent,
  Player,
  PlayerStats,
  PropertyState,
  TileData,
  TradeOffer,
} from '../../types/game';
import { bgClearInterval, bgSetInterval } from '../../utils/backgroundTimer';
import { formatRupiah, formatShortRupiah } from '../../utils/format';
import {
  countPlayerMonopolies,
  getMortgageValue,
  getSellHouseValue,
  getUnmortgageCost,
  hasColorMonopoly,
} from '../../utils/monopolyRules';
import { playCardFlip, playTick } from '../../utils/soundEngine';

const BUY_DECISION_SECONDS = 10;
const CARD_DECISION_SECONDS = 10;
const RENT_DECISION_SECONDS = 10;
const OWN_TILE_DECISION_SECONDS = 10;
const EMERGENCY_DECISION_SECONDS = 15;
const END_VOTE_SECONDS = 15;

interface BuyModalProps {
  tile: TileData;
  player: Player;
  paused?: boolean;
  onBuy: () => void;
  onSkip: () => void;
}

export function BuyPropertyModal({
  tile,
  player,
  paused = false,
  onBuy,
  onSkip,
}: BuyModalProps) {
  const canAfford = (tile.price ?? 0) <= player.money;
  const [timeLeft, setTimeLeft] = useState(BUY_DECISION_SECONDS);
  const timeLeftRef = useRef(BUY_DECISION_SECONDS);
  const skippedRef = useRef(false);
  const lastTickRef = useRef<number | null>(null);

  useEffect(() => {
    setTimeLeft(BUY_DECISION_SECONDS);
    timeLeftRef.current = BUY_DECISION_SECONDS;
    skippedRef.current = false;
    lastTickRef.current = null;
  }, [tile.id]);

  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !paused) onSkip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSkip, paused]);

  useEffect(() => {
    if (paused) return;
    const endAt = Date.now() + timeLeftRef.current * 1000;
    const intervalId = bgSetInterval(() => {
      const remaining = Math.max(
        0,
        Number(((endAt - Date.now()) / 1000).toFixed(1))
      );
      setTimeLeft(remaining);
    }, 100);
    return () => bgClearInterval(intervalId);
  }, [paused, tile.id]);

  useEffect(() => {
    const sec = Math.ceil(timeLeft);
    if (sec >= 1 && sec <= 3 && lastTickRef.current !== sec) {
      lastTickRef.current = sec;
      playTick();
    }
    if (timeLeft <= 0 && !skippedRef.current) {
      skippedRef.current = true;
      onSkip();
    }
  }, [onSkip, timeLeft]);

  const secondsDisplay = Math.ceil(timeLeft);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#140e0a]/65 p-4">
      {/* Authentic Monopoly Title Deed Card (Kartu Sertifikat Hak Milik) */}
      <div className="w-full max-w-sm overflow-hidden rounded-xl border-2 border-[#b89146] bg-[#fbf7ef] p-2.5 shadow-2xl">
        <div className="overflow-hidden rounded-lg border-2 border-[#2c2219] bg-[#fbf7ef]">
          {/* Bold Color Group Header */}
          <div
            className="border-b-2 border-[#2c2219] px-4 py-3.5 text-center text-white"
            style={{ backgroundColor: tile.color }}
          >
            <div className="text-[10px] font-bold uppercase tracking-[0.22em] opacity-95">
              Sertifikat Hak Milik
            </div>
            <h3 className="font-display mt-1 text-2xl font-black tracking-wide drop-shadow-sm">
              {tile.name}
            </h3>
          </div>

          <div className="p-4 text-[#2c2219]">
            {/* Price banner */}
            <div className="mb-3.5 flex items-center justify-between border-y border-[#2c2219]/25 bg-[#f2e8d5] px-3 py-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#5c4835]">
                Harga Beli
              </span>
              <span className="text-lg font-extrabold text-[#2c2219] tabular-nums">
                {formatRupiah(tile.price ?? 0)}
              </span>
            </div>

            {/* Classic Title Deed Rent Table */}
            {tile.rent && tile.type === 'property' && (
              <div className="mb-4 space-y-1.5 text-xs">
                <div className="flex justify-between border-b border-dotted border-[#2c2219]/25 pb-1">
                  <span className="text-[#5c4835]">Sewa Tanah Kosong</span>
                  <span className="font-bold tabular-nums">
                    {formatRupiah(tile.rent[0])}
                  </span>
                </div>
                <div className="flex justify-between border-b border-dotted border-[#2c2219]/25 pb-1">
                  <span className="text-[#5c4835]">Dengan 1 Rumah</span>
                  <span className="font-bold tabular-nums">
                    {formatRupiah(tile.rent[1])}
                  </span>
                </div>
                <div className="flex justify-between border-b border-dotted border-[#2c2219]/25 pb-1">
                  <span className="text-[#5c4835]">Dengan 2 Rumah</span>
                  <span className="font-bold tabular-nums">
                    {formatRupiah(tile.rent[2])}
                  </span>
                </div>
                <div className="flex justify-between border-b border-dotted border-[#2c2219]/25 pb-1">
                  <span className="text-[#5c4835]">Dengan 3 Rumah</span>
                  <span className="font-bold tabular-nums">
                    {formatRupiah(tile.rent[3])}
                  </span>
                </div>
                <div className="flex justify-between border-b border-dotted border-[#2c2219]/25 pb-1">
                  <span className="text-[#5c4835]">Dengan 4 Rumah</span>
                  <span className="font-bold tabular-nums">
                    {formatRupiah(tile.rent[4])}
                  </span>
                </div>
                <div className="flex justify-between border-b border-[#2c2219]/30 pb-1.5 font-semibold">
                  <span className="text-[#9e1b22]">Dengan 1 HOTEL</span>
                  <span className="font-extrabold text-[#9e1b22] tabular-nums">
                    {formatRupiah(tile.rent[5])}
                  </span>
                </div>
                {tile.houseCost && (
                  <div className="flex justify-between pt-1 text-[11px] text-[#5c4835]">
                    <span>Biaya Bangun per Rumah/Hotel</span>
                    <span className="font-bold text-[#2c2219] tabular-nums">
                      {formatRupiah(tile.houseCost)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {tile.type === 'station' && tile.rent && (
              <div className="mb-4 space-y-1.5 text-xs">
                <div className="flex justify-between border-b border-dotted border-[#2c2219]/25 pb-1">
                  <span className="text-[#5c4835]">1 Transportasi dimiliki</span>
                  <span className="font-bold tabular-nums">
                    {formatRupiah(tile.rent[0])}
                  </span>
                </div>
                <div className="flex justify-between border-b border-dotted border-[#2c2219]/25 pb-1">
                  <span className="text-[#5c4835]">2 Transportasi dimiliki</span>
                  <span className="font-bold tabular-nums">
                    {formatRupiah(tile.rent[1])}
                  </span>
                </div>
                <div className="flex justify-between border-b border-dotted border-[#2c2219]/25 pb-1">
                  <span className="text-[#5c4835]">3 Transportasi dimiliki</span>
                  <span className="font-bold tabular-nums">
                    {formatRupiah(tile.rent[2])}
                  </span>
                </div>
                <div className="flex justify-between pb-1">
                  <span className="text-[#5c4835]">4 Transportasi dimiliki</span>
                  <span className="font-bold tabular-nums">
                    {formatRupiah(tile.rent[3])}
                  </span>
                </div>
              </div>
            )}

            {tile.type === 'utility' && (
              <p className="mb-4 rounded border border-[#c8b288] bg-[#f2e8d5]/70 px-3 py-2 text-xs leading-relaxed text-[#5c4835]">
                Sewa sebesar <strong>4× angka dadu × Rp1.000</strong> (1 utilitas) atau{' '}
                <strong>10× angka dadu × Rp1.000</strong> (2 utilitas dimiliki).
              </p>
            )}

            {/* Action buttons */}
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={onSkip}
                className="btn-bevel-parchment flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-sm font-extrabold"
              >
                <span>LEWATI</span>
                <span
                  className={`text-xs tabular-nums ${
                    timeLeft <= 3 ? 'text-[#9e1b22]' : 'text-[#6e563a]'
                  }`}
                >
                  ({secondsDisplay}s)
                </span>
              </button>
              <button
                type="button"
                disabled={!canAfford}
                onClick={onBuy}
                className="btn-bevel-emerald flex-1 rounded-lg px-3 py-2.5 text-sm font-extrabold tracking-wide disabled:border-stone-400 disabled:bg-stone-300 disabled:text-stone-500"
              >
                {canAfford ? 'BELI' : 'SALDO KURANG'}
              </button>
            </div>
          </div>

          {/* 10s Timer Bar along the bottom edge of the Title Deed */}
          <div className="flex items-center gap-2 border-t border-[#2c2219]/20 bg-[#efe5d1] px-3 py-1.5">
            <Timer
              className={`h-3.5 w-3.5 shrink-0 ${
                timeLeft <= 3 ? 'text-[#9e1b22]' : 'text-[#6e563a]'
              }`}
              aria-hidden="true"
            />
            <div className="h-2 flex-1 overflow-hidden rounded-full border border-[#b89146]/60 bg-[#dfd2b9]">
              <div
                className={`h-full transition-[width,background-color] duration-100 ease-linear ${
                  timeLeft <= 3
                    ? 'bg-[#9e1b22]'
                    : timeLeft <= 5
                      ? 'bg-[#d97706]'
                      : 'bg-[#1b5e3f]'
                }`}
                style={{
                  width: `${Math.max(0, Math.min(100, (timeLeft / BUY_DECISION_SECONDS) * 100))}%`,
                }}
              />
            </div>
            <span
              className={`text-xs font-extrabold tabular-nums ${
                timeLeft <= 3 ? 'text-[#9e1b22]' : 'text-[#5c4835]'
              }`}
            >
              {secondsDisplay}s
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

interface CardModalProps {
  card: GameCard;
  paused?: boolean;
  onConfirm: () => void;
}

export function CardModal({ card, paused = false, onConfirm }: CardModalProps) {
  const isChance = card.deck === 'chance';
  const [flipped, setFlipped] = useState(false);
  const [timeLeft, setTimeLeft] = useState(CARD_DECISION_SECONDS);
  const timeLeftRef = useRef(CARD_DECISION_SECONDS);
  const confirmedRef = useRef(false);
  const lastTickRef = useRef<number | null>(null);

  useEffect(() => {
    setFlipped(false);
    setTimeLeft(CARD_DECISION_SECONDS);
    timeLeftRef.current = CARD_DECISION_SECONDS;
    confirmedRef.current = false;
    lastTickRef.current = null;
    const id = window.setTimeout(() => {
      setFlipped(true);
      playCardFlip();
    }, 180);
    return () => window.clearTimeout(id);
  }, [card.id]);

  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);

  useEffect(() => {
    if (paused) return;
    const endAt = Date.now() + timeLeftRef.current * 1000;
    const intervalId = bgSetInterval(() => {
      const remaining = Math.max(
        0,
        Number(((endAt - Date.now()) / 1000).toFixed(1))
      );
      setTimeLeft(remaining);
    }, 100);
    return () => bgClearInterval(intervalId);
  }, [card.id, paused]);

  useEffect(() => {
    const sec = Math.ceil(timeLeft);
    if (sec >= 1 && sec <= 3 && lastTickRef.current !== sec) {
      lastTickRef.current = sec;
      playTick();
    }
    if (timeLeft <= 0 && !confirmedRef.current) {
      confirmedRef.current = true;
      onConfirm();
    }
  }, [onConfirm, timeLeft]);

  const handleConfirmClick = () => {
    if (confirmedRef.current) return;
    confirmedRef.current = true;
    onConfirm();
  };

  const secondsDisplay = Math.ceil(timeLeft);
  const progressPct = Math.max(
    0,
    Math.min(100, (timeLeft / CARD_DECISION_SECONDS) * 100)
  );

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#140e0a]/70 p-4">
      <div className="card-perspective w-full max-w-sm">
        <div
          className="card-flip-inner relative min-h-68 w-full"
          style={{ transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
        >
          {/* Vintage Card Back */}
          <div
            className={`card-flip-face absolute inset-0 flex flex-col items-center justify-center rounded-xl border-4 border-[#f6efe2] p-3 text-[#fffaf0] shadow-2xl ${
              isChance ? 'bg-[#c85216]' : 'bg-[#1a5288]'
            }`}
          >
            <div className="flex h-full w-full flex-col items-center justify-center rounded-lg border-2 border-[#f2d58a]/80 p-5">
              <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#f2d58a] bg-black/15 font-display text-5xl font-black">
                {isChance ? '?' : '★'}
              </div>
              <div className="font-display mt-4 text-xl font-black tracking-[0.18em]">
                {isChance ? 'KESEMPATAN' : 'DANA UMUM'}
              </div>
              <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.22em] text-[#f2d58a]">
                Monopoli Indonesia
              </div>
            </div>
          </div>

          {/* Vintage Card Front */}
          <div
            className={`card-flip-face card-flip-front rounded-xl border-2 border-[#b89146] p-2.5 shadow-2xl ${
              isChance ? 'bg-[#fdf1dc]' : 'bg-[#edf4fa]'
            }`}
          >
            <div
              className={`overflow-hidden rounded-lg border-2 text-center ${
                isChance ? 'border-[#c85216]' : 'border-[#1a5288]'
              }`}
            >
              <div className="p-5">
                <div
                  className={`inline-block rounded border px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.2em] ${
                    isChance
                      ? 'border-[#c85216] bg-[#c85216] text-[#fffaf0]'
                      : 'border-[#1a5288] bg-[#1a5288] text-[#fffaf0]'
                  }`}
                >
                  {isChance ? 'Kartu Kesempatan' : 'Kartu Dana Umum'}
                </div>

                <div
                  className={`mx-auto my-3 flex h-12 w-12 items-center justify-center rounded-full border-2 font-display text-2xl font-black ${
                    isChance
                      ? 'border-[#c85216] bg-[#c85216]/10 text-[#c85216]'
                      : 'border-[#1a5288] bg-[#1a5288]/10 text-[#1a5288]'
                  }`}
                >
                  {isChance ? '?' : '★'}
                </div>

                <h3 className="font-display text-lg font-extrabold text-[#2c2219]">
                  {card.title}
                </h3>

                <p className="mt-2 mb-5 border-y border-dotted border-[#2c2219]/25 py-3 text-sm leading-relaxed text-[#433425]">
                  {card.description}
                </p>

                <button
                  type="button"
                  onClick={handleConfirmClick}
                  className={`w-full rounded-lg px-4 py-2.5 text-sm font-extrabold tracking-wide ${
                    isChance ? 'btn-bevel-crimson' : 'btn-bevel-emerald'
                  }`}
                >
                  Lanjutkan &amp; Kembalikan Kartu{' '}
                  <span className="tabular-nums">({secondsDisplay}s)</span>
                </button>
              </div>

              {/* 10s Timer Bar along the bottom edge */}
              <div className="flex items-center gap-2 border-t border-[#2c2219]/20 bg-[#efe5d1] px-3 py-1.5">
                <Timer
                  className={`h-3.5 w-3.5 shrink-0 ${
                    timeLeft <= 3 ? 'text-[#9e1b22]' : 'text-[#6e563a]'
                  }`}
                  aria-hidden="true"
                />
                <div className="h-2 flex-1 overflow-hidden rounded-full border border-[#b89146]/60 bg-[#dfd2b9]">
                  <div
                    className={`h-full transition-[width,background-color] duration-100 ease-linear ${
                      timeLeft <= 3
                        ? 'bg-[#9e1b22]'
                        : timeLeft <= 5
                          ? 'bg-[#d97706]'
                          : 'bg-[#1b5e3f]'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <span
                  className={`text-xs font-extrabold tabular-nums ${
                    timeLeft <= 3 ? 'text-[#9e1b22]' : 'text-[#5c4835]'
                  }`}
                >
                  {secondsDisplay}s
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface OwnPropertyActionModalProps {
  tile: TileData;
  propState?: PropertyState;
  player: Player;
  isMonopoly: boolean;
  effectiveHouseCost?: number;
  paused?: boolean;
  onBuild: (tileId: number) => void;
  onSellHouse: (tileId: number) => void;
  onMortgage: (tileId: number) => void;
  onUnmortgage: (tileId: number) => void;
  onFinish: () => void;
}

export function OwnPropertyActionModal({
  tile,
  propState,
  player,
  isMonopoly,
  effectiveHouseCost,
  paused = false,
  onBuild,
  onSellHouse,
  onMortgage,
  onUnmortgage,
  onFinish,
}: OwnPropertyActionModalProps) {
  const [timeLeft, setTimeLeft] = useState(OWN_TILE_DECISION_SECONDS);
  const timeLeftRef = useRef(OWN_TILE_DECISION_SECONDS);
  const finishedRef = useRef(false);
  const lastTickRef = useRef<number | null>(null);

  const houses = propState?.houses ?? 0;
  const isMortgaged = Boolean(propState?.mortgaged);
  const effectiveRent =
    tile.type === 'property' && tile.rent
      ? isMortgaged
        ? 0
        : houses === 0 && isMonopoly
          ? tile.rent[0] * 2
          : tile.rent[houses]
      : null;

  useEffect(() => {
    setTimeLeft(OWN_TILE_DECISION_SECONDS);
    timeLeftRef.current = OWN_TILE_DECISION_SECONDS;
    finishedRef.current = false;
    lastTickRef.current = null;
  }, [tile.id]);

  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !paused && !finishedRef.current) {
        finishedRef.current = true;
        onFinish();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onFinish, paused]);

  useEffect(() => {
    if (paused) return;
    const endAt = Date.now() + timeLeftRef.current * 1000;
    const intervalId = bgSetInterval(() => {
      const remaining = Math.max(
        0,
        Number(((endAt - Date.now()) / 1000).toFixed(1))
      );
      setTimeLeft(remaining);
    }, 100);
    return () => bgClearInterval(intervalId);
  }, [paused, tile.id]);

  useEffect(() => {
    const sec = Math.ceil(timeLeft);
    if (sec >= 1 && sec <= 3 && lastTickRef.current !== sec) {
      lastTickRef.current = sec;
      playTick();
    }
    if (timeLeft <= 0 && !finishedRef.current) {
      finishedRef.current = true;
      onFinish();
    }
  }, [onFinish, timeLeft]);

  const handleFinishClick = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinish();
  };

  const houseCost = effectiveHouseCost ?? tile.houseCost ?? 0;
  const hasDiscount = Boolean(tile.houseCost && houseCost < tile.houseCost);

  const canBuild = Boolean(
    tile.type === 'property' &&
      houseCost > 0 &&
      !isMortgaged &&
      houses < 5 &&
      player.money >= houseCost
  );
  const canSellHouse = Boolean(
    tile.type === 'property' && tile.houseCost && houses > 0
  );
  const canMortgage = Boolean(tile.price && houses === 0 && !isMortgaged);
  const canUnmortgage = Boolean(
    tile.price && isMortgaged && player.money >= getUnmortgageCost(tile)
  );

  const secondsDisplay = Math.ceil(timeLeft);
  const progressPct = Math.max(
    0,
    Math.min(100, (timeLeft / OWN_TILE_DECISION_SECONDS) * 100)
  );

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#140e0a]/65 p-4">
      <div className="w-full max-w-sm overflow-hidden rounded-xl border-2 border-[#b89146] bg-[#fbf7ef] p-2.5 shadow-2xl">
        <div className="overflow-hidden rounded-lg border-2 border-[#2c2219] bg-[#fbf7ef] text-[#2c2219]">
          <div
            className="border-b-2 border-[#2c2219] px-4 py-3.5 text-center text-white"
            style={{ backgroundColor: tile.color }}
          >
            <div className="text-[10px] font-bold uppercase tracking-[0.22em] opacity-95">
              Kelola Properti Anda
            </div>
            <h3 className="font-display mt-0.5 text-xl font-black tracking-wide drop-shadow-sm">
              {tile.name}
            </h3>
          </div>

          <div className="space-y-2.5 p-4 text-xs">
            {(isMonopoly || isMortgaged) && (
              <div className="flex flex-wrap gap-1.5">
                {isMonopoly && (
                  <span className="rounded border border-[#b89146] bg-[#d4af37]/25 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#6e4c10]">
                    MONOPOLI 2×
                  </span>
                )}
                {isMortgaged && (
                  <span className="rounded border border-[#9e1b22] bg-[#9e1b22]/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#9e1b22]">
                    DIGADAI
                  </span>
                )}
              </div>
            )}

            <div className="flex justify-between border-b border-dotted border-[#2c2219]/25 pb-1.5">
              <span className="text-[#5c4835]">Bangunan Saat Ini</span>
              <span className="font-extrabold">
                {houses === 5
                  ? '1 Hotel'
                  : houses > 0
                    ? `${houses} Rumah`
                    : 'Tanah Kosong'}
              </span>
            </div>

            {effectiveRent !== null && (
              <div className="flex justify-between border-b border-dotted border-[#2c2219]/25 pb-1.5">
                <span className="text-[#5c4835]">Sewa Saat Ini</span>
                <span
                  className={`font-extrabold tabular-nums ${
                    isMortgaged ? 'text-[#9e1b22]' : 'text-[#1b5e3f]'
                  }`}
                >
                  {isMortgaged ? 'Rp0 (Digadai)' : formatRupiah(effectiveRent)}
                </span>
              </div>
            )}

            {tile.type === 'property' && tile.houseCost && (
              <div className="flex items-center justify-between border-b border-dotted border-[#2c2219]/25 pb-1.5">
                <span className="text-[#5c4835]">Biaya Bangun</span>
                <div className="flex items-center gap-1.5">
                  {hasDiscount && (
                    <>
                      <span className="rounded bg-[#b89146]/25 px-1.5 py-0.2 text-[9px] font-black text-[#6e4c10]">
                        -25%
                      </span>
                      <span className="text-[11px] text-[#8c7a62] line-through tabular-nums">
                        {formatShortRupiah(tile.houseCost)}
                      </span>
                    </>
                  )}
                  <span
                    className={`font-bold tabular-nums ${
                      hasDiscount ? 'text-[#1b5e3f]' : ''
                    }`}
                  >
                    {formatRupiah(houseCost)}
                  </span>
                </div>
              </div>
            )}

            <div className="flex justify-between rounded border border-[#c8b288] bg-[#f2e8d5] px-2.5 py-1.5">
              <span className="font-bold text-[#5c4835]">Saldo Anda</span>
              <span className="font-extrabold text-[#1b5e3f] tabular-nums">
                {formatRupiah(player.money)}
              </span>
            </div>

            <div className="space-y-2 pt-1">
              {tile.type === 'property' && houseCost > 0 && houses < 5 && (
                <button
                  type="button"
                  disabled={!canBuild}
                  onClick={() => onBuild(tile.id)}
                  className="btn-bevel-emerald flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-extrabold disabled:border-stone-400 disabled:bg-stone-300 disabled:text-stone-500"
                >
                  {houses === 4 ? (
                    <Building2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Home className="h-4 w-4" aria-hidden="true" />
                  )}
                  {houses === 4 ? 'BANGUN HOTEL' : 'BANGUN RUMAH'} (
                  {formatRupiah(houseCost)})
                </button>
              )}

              {tile.type === 'property' && tile.houseCost && houses > 0 && (
                <button
                  type="button"
                  disabled={!canSellHouse}
                  onClick={() => onSellHouse(tile.id)}
                  className="btn-bevel-parchment flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-extrabold"
                >
                  <TrendingDown
                    className="h-4 w-4 text-[#9e1b22]"
                    aria-hidden="true"
                  />
                  {houses === 5 ? 'JUAL HOTEL' : 'JUAL RUMAH'} (+
                  {formatRupiah(getSellHouseValue(tile))})
                </button>
              )}

              {tile.price && houses === 0 && !isMortgaged && (
                <button
                  type="button"
                  disabled={!canMortgage}
                  onClick={() => onMortgage(tile.id)}
                  className="btn-bevel-brass flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-extrabold"
                >
                  GADAI (+{formatRupiah(getMortgageValue(tile))})
                </button>
              )}

              {tile.price && isMortgaged && (
                <button
                  type="button"
                  disabled={!canUnmortgage}
                  onClick={() => onUnmortgage(tile.id)}
                  className="btn-bevel-emerald flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-extrabold disabled:border-stone-400 disabled:bg-stone-300 disabled:text-stone-500"
                >
                  TEBUS GADAI ({formatRupiah(getUnmortgageCost(tile))})
                </button>
              )}

              <button
                type="button"
                onClick={handleFinishClick}
                className="btn-bevel-parchment flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-extrabold"
              >
                LANJUTKAN{' '}
                <span className="tabular-nums">({secondsDisplay}s)</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 border-t border-[#2c2219]/20 bg-[#efe5d1] px-3 py-1.5">
            <Timer
              className={`h-3.5 w-3.5 shrink-0 ${
                timeLeft <= 3 ? 'text-[#9e1b22]' : 'text-[#6e563a]'
              }`}
              aria-hidden="true"
            />
            <div className="h-2 flex-1 overflow-hidden rounded-full border border-[#b89146]/60 bg-[#dfd2b9]">
              <div
                className={`h-full transition-[width,background-color] duration-100 ease-linear ${
                  timeLeft <= 3
                    ? 'bg-[#9e1b22]'
                    : timeLeft <= 5
                      ? 'bg-[#d97706]'
                      : 'bg-[#1b5e3f]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span
              className={`text-xs font-extrabold tabular-nums ${
                timeLeft <= 3 ? 'text-[#9e1b22]' : 'text-[#5c4835]'
              }`}
            >
              {secondsDisplay}s
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

interface EmergencyBankruptcyModalProps {
  insolvency: EmergencyInsolvency;
  player: Player;
  properties: Record<number, PropertyState>;
  paused?: boolean;
  onEmergencySellHouse: (tileId: number) => void;
  onEmergencyMortgage: (tileId: number) => void;
  onPayNow: () => void;
  onConvertToBankDebt: () => void;
  onDeclareBankrupt: () => void;
}

export function EmergencyBankruptcyModal({
  insolvency,
  player,
  properties,
  paused = false,
  onEmergencySellHouse,
  onEmergencyMortgage,
  onPayNow,
  onConvertToBankDebt,
  onDeclareBankrupt,
}: EmergencyBankruptcyModalProps) {
  const [timeLeft, setTimeLeft] = useState(EMERGENCY_DECISION_SECONDS);
  const timeLeftRef = useRef(EMERGENCY_DECISION_SECONDS);
  const resolvedRef = useRef(false);
  const lastTickRef = useRef<number | null>(null);

  useEffect(() => {
    setTimeLeft(EMERGENCY_DECISION_SECONDS);
    timeLeftRef.current = EMERGENCY_DECISION_SECONDS;
    resolvedRef.current = false;
    lastTickRef.current = null;
  }, [insolvency.playerId, insolvency.amountOwed, insolvency.reason]);

  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);

  useEffect(() => {
    if (paused) return;
    const endAt = Date.now() + timeLeftRef.current * 1000;
    const intervalId = bgSetInterval(() => {
      const remaining = Math.max(
        0,
        Number(((endAt - Date.now()) / 1000).toFixed(1))
      );
      setTimeLeft(remaining);
    }, 100);
    return () => bgClearInterval(intervalId);
  }, [paused, insolvency.playerId, insolvency.amountOwed, insolvency.reason]);

  const canPayFull = player.money >= insolvency.amountOwed;

  useEffect(() => {
    const sec = Math.ceil(timeLeft);
    if (sec >= 1 && sec <= 3 && lastTickRef.current !== sec) {
      lastTickRef.current = sec;
      playTick();
    }
    if (timeLeft <= 0 && !resolvedRef.current) {
      resolvedRef.current = true;
      if (canPayFull) {
        onPayNow();
      } else {
        onConvertToBankDebt();
      }
    }
  }, [canPayFull, onConvertToBankDebt, onPayNow, timeLeft]);

  const ownedTiles = BOARD_TILES.filter(
    (t) => properties[t.id]?.ownerId === player.id
  );
  const shortfall = Math.max(0, insolvency.amountOwed - player.money);
  const secondsDisplay = Math.ceil(timeLeft);
  const progressPct = Math.max(
    0,
    Math.min(100, (timeLeft / EMERGENCY_DECISION_SECONDS) * 100)
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#140e0a]/75 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="emergency-bankruptcy-title"
        className="w-full max-w-md overflow-hidden rounded-xl border-2 border-[#b89146] bg-[#fbf7ef] p-2.5 shadow-2xl"
      >
        <div className="overflow-hidden rounded-lg border-2 border-[#2c2219] bg-[#fbf7ef] text-[#2c2219]">
          <div className="border-b-2 border-[#2c2219] bg-[#9e1b22] px-4 py-3 text-center text-[#fffaf0]">
            <div className="flex items-center justify-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#f2d58a]">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              Perlindungan Darurat Kas
            </div>
            <h3
              id="emergency-bankruptcy-title"
              className="font-display mt-0.5 text-lg font-black tracking-wide"
            >
              Tagihan Bank — {insolvency.reason}
            </h3>
          </div>

          <div className="space-y-3 p-4 text-xs">
            <div className="space-y-1.5 rounded-lg border border-[#c8b288] bg-[#f2e8d5] p-3">
              <div className="flex justify-between">
                <span className="font-semibold text-[#5c4835]">Tagihan Bank</span>
                <span className="font-extrabold text-[#9e1b22] tabular-nums">
                  {formatRupiah(insolvency.amountOwed)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold text-[#5c4835]">Saldo Saat Ini</span>
                <span className="font-extrabold text-[#2c2219] tabular-nums">
                  {formatRupiah(player.money)}
                </span>
              </div>
              <div className="flex justify-between border-t border-dotted border-[#2c2219]/25 pt-1.5">
                <span className="font-bold text-[#5c4835]">Status</span>
                {canPayFull ? (
                  <span className="font-extrabold text-[#1b5e3f]">
                    Cukup untuk dibayar!
                  </span>
                ) : (
                  <span className="font-extrabold text-[#9e1b22] tabular-nums">
                    Kurang {formatRupiah(shortfall)}
                  </span>
                )}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5c4835]">
                Likuidasi Aset ({ownedTiles.length} Properti)
              </div>
              <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                {ownedTiles.map((tile) => {
                  const prop = properties[tile.id];
                  const houses = prop?.houses ?? 0;
                  const isMortgaged = Boolean(prop?.mortgaged);
                  return (
                    <div
                      key={tile.id}
                      className="flex items-center justify-between gap-2 rounded border border-[#c8b288] bg-white px-2.5 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#2c2219]/30"
                            style={{ backgroundColor: tile.color }}
                          />
                          <span className="truncate font-extrabold text-[#2c2219]">
                            {tile.name}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] font-semibold text-[#6e563a]">
                          {houses === 5
                            ? '1 Hotel'
                            : houses > 0
                              ? `${houses} Rumah`
                              : isMortgaged
                                ? 'Sudah Digadai'
                                : 'Tanah Kosong'}
                        </div>
                      </div>

                      {houses > 0 ? (
                        <button
                          type="button"
                          onClick={() => onEmergencySellHouse(tile.id)}
                          className="btn-bevel-parchment shrink-0 rounded px-2.5 py-1 text-[11px] font-extrabold text-[#9e1b22]"
                        >
                          Jual (+{formatShortRupiah(getSellHouseValue(tile))})
                        </button>
                      ) : !isMortgaged && tile.price ? (
                        <button
                          type="button"
                          onClick={() => onEmergencyMortgage(tile.id)}
                          className="btn-bevel-brass shrink-0 rounded px-2.5 py-1 text-[11px] font-extrabold"
                        >
                          Gadai (+{formatShortRupiah(getMortgageValue(tile))})
                        </button>
                      ) : (
                        <span className="rounded bg-[#efe5d1] px-2 py-0.5 text-[10px] font-bold text-[#8c7a62]">
                          Digadai
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={!canPayFull}
                onClick={() => {
                  if (resolvedRef.current) return;
                  resolvedRef.current = true;
                  onPayNow();
                }}
                className="btn-bevel-emerald flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-extrabold disabled:border-stone-400 disabled:bg-stone-300 disabled:text-stone-500"
              >
                <Wallet className="h-4 w-4" aria-hidden="true" />
                Bayar Tagihan ({formatRupiah(insolvency.amountOwed)})
              </button>

              {!canPayFull && (
                <button
                  type="button"
                  onClick={() => {
                    if (resolvedRef.current) return;
                    resolvedRef.current = true;
                    onConvertToBankDebt();
                  }}
                  className="btn-bevel-brass w-full rounded-lg px-3 py-2 text-xs font-extrabold"
                >
                  Catat Sisa sebagai Hutang Bank (
                  {formatShortRupiah(shortfall)})
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (resolvedRef.current) return;
                  resolvedRef.current = true;
                  onDeclareBankrupt();
                }}
                className="w-full py-1 text-center text-[11px] font-bold text-[#9e1b22] underline-offset-2 hover:underline"
              >
                Menyerah &amp; Nyatakan Bangkrut
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 border-t border-[#2c2219]/20 bg-[#efe5d1] px-3 py-1.5">
            <Timer
              className={`h-3.5 w-3.5 shrink-0 ${
                timeLeft <= 3 ? 'text-[#9e1b22]' : 'text-[#6e563a]'
              }`}
              aria-hidden="true"
            />
            <div className="h-2 flex-1 overflow-hidden rounded-full border border-[#b89146]/60 bg-[#dfd2b9]">
              <div
                className={`h-full transition-[width,background-color] duration-100 ease-linear ${
                  timeLeft <= 3
                    ? 'bg-[#9e1b22]'
                    : timeLeft <= 5
                      ? 'bg-[#d97706]'
                      : 'bg-[#1b5e3f]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span
              className={`text-xs font-extrabold tabular-nums ${
                timeLeft <= 3 ? 'text-[#9e1b22]' : 'text-[#5c4835]'
              }`}
            >
              {secondsDisplay}s
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

interface TileInspectorModalProps {
  tile: TileData;
  propState?: PropertyState;
  owner?: Player;
  isMonopoly: boolean;
  onClose: () => void;
}

export function TileInspectorModal({
  tile,
  propState,
  owner,
  isMonopoly,
  onClose,
}: TileInspectorModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const houses = propState?.houses ?? 0;
  const isMortgaged = Boolean(propState?.mortgaged);
  const isHumanOwner = Boolean(owner && !owner.isBot);
  const effectiveRent =
    tile.type === 'property' && tile.rent
      ? isMortgaged
        ? 0
        : houses === 0 && isMonopoly
          ? tile.rent[0] * 2
          : tile.rent[houses]
      : null;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#140e0a]/55 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xs overflow-hidden rounded-xl border-2 border-[#b89146] bg-[#fbf7ef] p-2 shadow-2xl"
      >
        <div className="overflow-hidden rounded-lg border-2 border-[#2c2219] bg-[#fbf7ef]">
          <div
            className="flex items-center justify-between border-b-2 border-[#2c2219] px-3.5 py-2.5 text-white"
            style={{ backgroundColor: tile.color }}
          >
            <h3 className="font-display text-base font-extrabold tracking-wide">
              {tile.name}
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup detail petak"
              className="rounded p-1 text-white/90 hover:bg-black/25"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-2.5 p-4 text-sm text-[#2c2219]">
            {(isMonopoly || isMortgaged) && (
              <div className="flex flex-wrap gap-1.5">
                {isMonopoly && (
                  <span className="rounded border border-[#b89146] bg-[#d4af37]/25 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#6e4c10]">
                    MONOPOLI 2×
                  </span>
                )}
                {isMortgaged && (
                  <span className="rounded border border-[#9e1b22] bg-[#9e1b22]/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#9e1b22]">
                    DIGADAI
                  </span>
                )}
              </div>
            )}

            {tile.price && (
              <div className="flex justify-between border-b border-dotted border-[#2c2219]/25 pb-1.5">
                <span className="text-[#5c4835]">Harga</span>
                <span className="font-extrabold tabular-nums">
                  {formatRupiah(tile.price)}
                </span>
              </div>
            )}

            <div className="flex justify-between border-b border-dotted border-[#2c2219]/25 pb-1.5">
              <span className="text-[#5c4835]">Pemilik</span>
              <span className="flex items-center gap-1.5 font-bold">
                {owner && (
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: owner.color }}
                  />
                )}
                {owner ? owner.name : 'Belum dimiliki'}
              </span>
            </div>

            {tile.type === 'property' && (
              <div className="flex justify-between border-b border-dotted border-[#2c2219]/25 pb-1.5">
                <span className="text-[#5c4835]">Bangunan</span>
                <span className="font-bold">
                  {houses === 5
                    ? '1 Hotel'
                    : houses > 0
                      ? `${houses} Rumah`
                      : 'Tanah Kosong'}
                </span>
              </div>
            )}

            {effectiveRent !== null && (
              <div className="flex justify-between border-b border-dotted border-[#2c2219]/25 pb-1.5">
                <span className="text-[#5c4835]">Sewa Saat Ini</span>
                <span
                  className={`font-extrabold tabular-nums ${
                    isMortgaged ? 'text-[#9e1b22]' : 'text-[#1b5e3f]'
                  }`}
                >
                  {isMortgaged ? 'Rp0 (Digadai)' : formatRupiah(effectiveRent)}
                </span>
              </div>
            )}

            {tile.type === 'property' && tile.houseCost && (
              <div className="flex justify-between pb-1">
                <span className="text-[#5c4835]">Biaya Bangun</span>
                <span className="font-bold text-[#2c2219] tabular-nums">
                  {formatRupiah(tile.houseCost)}
                </span>
              </div>
            )}

            {isHumanOwner && (
              <div className="rounded border border-[#b89146]/60 bg-[#efe5d1] px-2.5 py-2 text-[11px] font-semibold leading-snug text-[#5c4835]">
                Bangun rumah/hotel, jual bangunan, atau gadai dilakukan otomatis saat pion Anda berhenti kembali di petak ini (setelah memutar papan).
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function GameOverModal({
  players,
  properties,
  debts,
  financialLogs,
  playerStats,
  endReason,
  gameRules,
  targetWinnerId,
  isNewWealthRecord = false,
  onOpenHallOfFame,
  onRestart,
}: {
  players: Player[];
  properties: Record<number, PropertyState>;
  debts: DebtItem[];
  financialLogs: FinancialLog[];
  playerStats: Record<number, PlayerStats>;
  endReason: GameEndReason;
  gameRules: GameRulesConfig;
  targetWinnerId: number | null;
  isNewWealthRecord?: boolean;
  onOpenHallOfFame?: () => void;
  onRestart: () => void;
}) {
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

      const totalIncome = financialLogs
        .filter((l) => l.playerId === player.id && l.type === 'income')
        .reduce((sum, l) => sum + l.amount, 0);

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
        assetValue,
        totalDebt,
        totalIncome,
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

  // Compute fun award recipients (highest > 0)
  const pickAwardWinner = (
    getter: (item: (typeof summaries)[number]) => number
  ): number | null => {
    let bestId: number | null = null;
    let bestVal = 0;
    for (const item of summaries) {
      const val = getter(item);
      if (val > bestVal) {
        bestVal = val;
        bestId = item.player.id;
      }
    }
    return bestVal > 0 ? bestId : null;
  };

  const juraganTanahId = pickAwardWinner(
    (s) => s.ownedTiles.length + s.totalHouses
  );
  const sultanDermawanId = pickAwardWinner((s) => s.stats.rentPaid);
  const pengemplangId = pickAwardWinner((s) => s.stats.debtsCreated);
  const langgananLapasId = pickAwardWinner((s) => s.stats.jailVisits);
  const rajaHokiId = pickAwardWinner((s) => s.stats.cardMoneyWon);

  const getBadgesForPlayer = (playerId: number) => {
    const list: { label: string; style: string }[] = [];
    if (juraganTanahId === playerId) {
      list.push({
        label: 'Juragan Tanah',
        style: 'border-[#1b5e3f] bg-[#1b5e3f] text-[#fffaf0]',
      });
    }
    if (sultanDermawanId === playerId) {
      list.push({
        label: 'Sultan Dermawan',
        style: 'border-[#b89146] bg-[#d4af37] text-[#1f1712]',
      });
    }
    if (pengemplangId === playerId) {
      list.push({
        label: 'Pengemplang Handal',
        style: 'border-[#9e1b22] bg-[#9e1b22] text-[#fffaf0]',
      });
    }
    if (langgananLapasId === playerId) {
      list.push({
        label: 'Langganan Lapas',
        style: 'border-[#475569] bg-[#334155] text-[#f8fafc]',
      });
    }
    if (rajaHokiId === playerId) {
      list.push({
        label: 'Raja Kasino / Hoki',
        style: 'border-[#7c3aed] bg-[#6d28d9] text-[#fffaf0]',
      });
    }
    return list;
  };

  const winner = summaries[0];
  const reasonLabel =
    endReason === 'timeout'
      ? `Waktu Permainan ${gameRules.durationMinutes ?? 10} Menit Habis`
      : endReason === 'property_target'
        ? `Target ${gameRules.targetProperties} Properti Tercapai`
        : endReason === 'money_target'
          ? `Target Uang ${formatRupiah(gameRules.targetMoney ?? 0)} Tercapai`
          : endReason === 'manual'
            ? 'Permainan Diakhiri'
            : 'Pemenang Terakhir Bertahan';

  const medalStyles = [
    'bg-[#d4af37] text-[#1f1712] border-[#8c6d1f]',
    'bg-[#cbd5e1] text-[#1e293b] border-[#64748b]',
    'bg-[#cd7f32] text-[#fffaf0] border-[#7c4714]',
    'bg-[#e2d6be] text-[#5c4835] border-[#a68f68]',
  ];

  const confettiPieces = Array.from({ length: 28 }, (_, i) => {
    const colors = ['#d4af37', '#9e1b22', '#1b5e3f', '#f6efe2', '#0ea5e9'];
    return {
      left: `${(i * 37) % 100}%`,
      delay: `${((i * 19) % 24) / 10}s`,
      duration: `${3.2 + ((i * 7) % 18) / 10}s`,
      color: colors[i % colors.length],
      width: i % 2 === 0 ? 8 : 6,
      height: i % 2 === 0 ? 16 : 12,
    };
  });

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#140e0a]/78 p-4">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        {confettiPieces.map((c, idx) => (
          <span
            key={idx}
            className="confetti-piece absolute top-0 rounded-xs"
            style={{
              left: c.left,
              width: `${c.width}px`,
              height: `${c.height}px`,
              backgroundColor: c.color,
              animationDelay: c.delay,
              animationDuration: c.duration,
            }}
          />
        ))}
      </div>
      <div className="surface-parchment relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl">
        {/* Ceremonial Papan Juara Header */}
        <div className="border-b-2 border-[#b89146] bg-[#153a2a] px-6 py-5 text-[#fffaf0]">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#d4af37] bg-[#d4af37]/20 text-[#f2d58a]">
              <Trophy className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#f2d58a]">
                  {reasonLabel}
                </div>
                {isNewWealthRecord && (
                  <span className="rounded border border-[#f2d58a] bg-[#d4af37] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#1f1712]">
                    ★ Rekor Kekayaan Baru!
                  </span>
                )}
              </div>
              <h2 className="font-display mt-0.5 text-xl font-black tracking-wide sm:text-2xl">
                Papan Juara · {winner?.player.name} Unggul!
              </h2>
            </div>
          </div>
        </div>

        {/* Scrollable Player Breakdown */}
        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {summaries.map((item, idx) => {
            const badges = getBadgesForPlayer(item.player.id);
            return (
              <div
                key={item.player.id}
                className={`rounded-lg border-2 p-4 ${
                  idx === 0
                    ? 'border-[#b89146] bg-[#fbf4e1]'
                    : 'border-[#d4c3a3] bg-[#fbf7ef]'
                }`}
              >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-black tabular-nums ${
                      medalStyles[idx] ?? medalStyles[3]
                    }`}
                  >
                    {idx === 0 ? (
                      <Award className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      `#${idx + 1}`
                    )}
                  </span>
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-[#2c2219]/40"
                    style={{ backgroundColor: item.player.color }}
                  />
                  <span className="font-display text-base font-extrabold text-[#2c2219]">
                    {item.player.name}
                  </span>
                  {item.player.isBot && (
                    <span className="rounded border border-[#b89146] bg-[#efe5d1] px-1.5 py-0.5 text-[10px] font-bold text-[#5c4835]">
                      AI
                    </span>
                  )}
                  {item.player.bankrupt && (
                    <span className="rounded border border-[#9e1b22] bg-[#9e1b22]/10 px-1.5 py-0.5 text-[10px] font-extrabold text-[#9e1b22]">
                      BANGKRUT
                    </span>
                  )}
                </div>

                <div className="text-right">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-[#6e563a]">
                    Total Kekayaan
                  </div>
                  <div className="text-base font-extrabold text-[#2c2219] tabular-nums">
                    {formatRupiah(item.netWorth)}
                  </div>
                </div>
              </div>

              {/* Funny Title Badges */}
              {badges.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {badges.map((badge) => (
                    <span
                      key={badge.label}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shadow-xs ${badge.style}`}
                    >
                      <Award className="h-3 w-3" aria-hidden="true" />
                      {badge.label}
                    </span>
                  ))}
                </div>
              )}

              {/* Financial metrics */}
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <div className="rounded border border-[#d4c3a3] bg-white px-2.5 py-2">
                  <div className="text-[#6e563a]">Uang Tunai</div>
                  <div className="font-extrabold text-[#2c2219] tabular-nums">
                    {formatRupiah(item.player.money)}
                  </div>
                </div>
                <div className="rounded border border-[#d4c3a3] bg-white px-2.5 py-2">
                  <div className="text-[#6e563a]">Nilai Properti</div>
                  <div className="font-extrabold text-[#1b5e3f] tabular-nums">
                    {formatRupiah(item.assetValue)}
                  </div>
                </div>
                <div className="rounded border border-[#d4c3a3] bg-white px-2.5 py-2">
                  <div className="text-[#6e563a]">Total Income</div>
                  <div className="font-extrabold text-[#1a5288] tabular-nums">
                    +{formatRupiah(item.totalIncome)}
                  </div>
                </div>
                <div className="rounded border border-[#d4c3a3] bg-white px-2.5 py-2">
                  <div className="text-[#6e563a]">Sisa Hutang</div>
                  <div
                    className={`font-extrabold tabular-nums ${
                      item.totalDebt > 0 ? 'text-[#9e1b22]' : 'text-[#8c7a62]'
                    }`}
                  >
                    {formatRupiah(item.totalDebt)}
                  </div>
                </div>
              </div>

              {/* Compact game statistics */}
              <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t border-dotted border-[#2c2219]/20 pt-2 text-[11px] font-semibold text-[#5c4835]">
                <span className="tabular-nums">
                  Bangun: {item.stats.housesBuilt}
                </span>
                <span className="tabular-nums">
                  Sewa Dibayar: {formatRupiah(item.stats.rentPaid)}
                </span>
                <span className="tabular-nums">
                  Penjara: {item.stats.jailVisits}×
                </span>
                <span className="tabular-nums">
                  Kartu: {item.stats.cardsDrawn}×
                </span>
              </div>

              {/* Owned properties list */}
              <div className="mt-3">
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-[#6e563a]">
                  Properti Dimiliki ({item.ownedTiles.length})
                </div>
                {item.ownedTiles.length === 0 ? (
                  <p className="text-xs italic text-[#8c7a62]">
                    Belum memiliki properti.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {item.ownedTiles.map(({ tile, houses, mortgaged }) => (
                      <span
                        key={tile.id}
                        className="inline-flex items-center gap-1.5 rounded border border-[#c8b288] bg-white px-2 py-0.5 text-xs font-semibold text-[#2c2219]"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-sm"
                          style={{ backgroundColor: tile.color }}
                        />
                        {tile.name}
                        {houses > 0 && (
                          <span className="text-[10px] font-extrabold text-[#1b5e3f]">
                            {houses === 5 ? '· Hotel' : `· ${houses}R`}
                          </span>
                        )}
                        {mortgaged && (
                          <span className="text-[10px] font-extrabold text-[#9e1b22]">
                            · Digadai
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
            );
          })}
        </div>

        {/* Footer */}
        <div
          className={`border-t-2 border-[#b89146]/60 bg-[#efe5d1] px-5 py-3.5 ${
            onOpenHallOfFame ? 'grid grid-cols-1 gap-2 sm:grid-cols-2' : ''
          }`}
        >
          {onOpenHallOfFame && (
            <button
              type="button"
              onClick={onOpenHallOfFame}
              className="btn-bevel-brass font-display flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-extrabold tracking-wider"
            >
              <Trophy className="h-4 w-4" aria-hidden="true" />
              HALL OF FAME
            </button>
          )}
          <button
            type="button"
            onClick={onRestart}
            className="btn-bevel-crimson font-display w-full rounded-lg px-4 py-3 text-sm font-extrabold tracking-widest"
          >
            MAIN LAGI
          </button>
        </div>
      </div>
    </div>
  );
}

interface AuctionModalProps {
  auction: AuctionState;
  players: Player[];
  localPlayerId?: number | null;
  onPlaceBid: (playerId: number, amount: number) => void;
  onFinishAuction: () => void;
}

export function AuctionModal({
  auction,
  players,
  localPlayerId = null,
  onPlaceBid,
  onFinishAuction,
}: AuctionModalProps) {
  const isOnline = localPlayerId !== null && localPlayerId !== undefined;
  const humanBidders = players.filter((p) => !p.isBot && !p.bankrupt);
  const [selectedBidderId, setSelectedBidderId] = useState<number>(
    () => (isOnline ? localPlayerId! : humanBidders[0]?.id ?? 0)
  );
  const [timeLeft, setTimeLeft] = useState<number>(auction.durationSec);
  const finishedRef = useRef(false);
  const lastTickRef = useRef<number | null>(null);

  useEffect(() => {
    finishedRef.current = false;
    lastTickRef.current = null;
  }, [auction.tile.id]);

  useEffect(() => {
    const intervalId = bgSetInterval(() => {
      const remaining = Math.max(
        0,
        Number(((auction.endAt - Date.now()) / 1000).toFixed(1))
      );
      setTimeLeft(remaining);
    }, 100);
    return () => bgClearInterval(intervalId);
  }, [auction.endAt]);

  useEffect(() => {
    const sec = Math.ceil(timeLeft);
    if (sec >= 1 && sec <= 3 && lastTickRef.current !== sec) {
      lastTickRef.current = sec;
      playTick();
    }
    if (timeLeft <= 0 && !finishedRef.current) {
      finishedRef.current = true;
      onFinishAuction();
    }
  }, [onFinishAuction, timeLeft]);

  const activeBidder = isOnline
    ? players.find((p) => p.id === localPlayerId && !p.bankrupt) ?? null
    : humanBidders.find((p) => p.id === selectedBidderId) ?? humanBidders[0];
  const highestBidder =
    auction.highestBidderId !== null
      ? players.find((p) => p.id === auction.highestBidderId)
      : null;

  const isFirstBid = auction.highestBidderId === null;
  const bidPlus10k = isFirstBid ? 10_000 : auction.currentBid + 10_000;
  const bidPlus50k = isFirstBid ? 50_000 : auction.currentBid + 50_000;
  const alreadyHighest = Boolean(
    activeBidder && auction.highestBidderId === activeBidder.id
  );

  const secondsDisplay = Math.ceil(timeLeft);
  const progressPct = Math.max(
    0,
    Math.min(100, (timeLeft / auction.durationSec) * 100)
  );

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#140e0a]/68 p-4">
      <div className="w-full max-w-sm overflow-hidden rounded-xl border-2 border-[#b89146] bg-[#fbf7ef] p-2.5 shadow-2xl">
        <div className="overflow-hidden rounded-lg border-2 border-[#2c2219] bg-[#fbf7ef] text-[#2c2219]">
          {/* Header */}
          <div
            className="border-b-2 border-[#2c2219] px-4 py-3 text-center text-white"
            style={{ backgroundColor: auction.tile.color }}
          >
            <div className="flex items-center justify-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.22em] opacity-95">
              <Gavel className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lelang Properti Cepat</span>
            </div>
            <h3 className="font-display mt-0.5 text-xl font-black tracking-wide drop-shadow-sm">
              {auction.tile.name}
            </h3>
            {auction.tile.price && (
              <div className="mt-0.5 text-[11px] font-semibold opacity-90 tabular-nums">
                Harga Normal: {formatRupiah(auction.tile.price)}
              </div>
            )}
          </div>

          <div className="space-y-3.5 p-4">
            {/* Current Highest Bid */}
            <div className="rounded-lg border border-[#c8b288] bg-[#f2e8d5] p-3 text-center">
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#6e563a]">
                {highestBidder ? 'Penawaran Tertinggi' : 'Harga Pembukaan'}
              </div>
              <div className="mt-0.5 text-2xl font-black text-[#9e1b22] tabular-nums">
                {formatRupiah(auction.currentBid)}
              </div>
              <div className="mt-1 flex items-center justify-center gap-1.5 text-xs font-bold text-[#2c2219]">
                {highestBidder ? (
                  <>
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-[#2c2219]/40"
                      style={{ backgroundColor: highestBidder.color }}
                    />
                    <span>{highestBidder.name}</span>
                  </>
                ) : (
                  <span className="italic text-[#6e563a]">
                    Belum ada penawar
                  </span>
                )}
              </div>
            </div>

            {/* Bidder selector when > 1 human player (local Pass & Play only) */}
            {!isOnline && humanBidders.length > 1 && (
              <div>
                <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-[#5c4835]">
                  Penawar Aktif
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {humanBidders.map((hb) => (
                    <button
                      key={hb.id}
                      type="button"
                      onClick={() => setSelectedBidderId(hb.id)}
                      className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-bold ${
                        activeBidder?.id === hb.id
                          ? 'btn-bevel-brass'
                          : 'btn-bevel-parchment'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: hb.color }}
                      />
                      {hb.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Bid Buttons */}
            {activeBidder && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#5c4835]">
                  <span>Saldo {activeBidder.name}:</span>
                  <span className="font-extrabold text-[#1b5e3f] tabular-nums">
                    {formatRupiah(activeBidder.money)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={alreadyHighest || activeBidder.money < bidPlus10k}
                    onClick={() => onPlaceBid(activeBidder.id, bidPlus10k)}
                    className="btn-bevel-emerald rounded-lg px-3 py-2.5 text-xs font-extrabold tabular-nums disabled:border-stone-400 disabled:bg-stone-300 disabled:text-stone-500"
                  >
                    {isFirstBid ? 'Bid Rp10.000' : '+Rp10.000'}
                  </button>
                  <button
                    type="button"
                    disabled={alreadyHighest || activeBidder.money < bidPlus50k}
                    onClick={() => onPlaceBid(activeBidder.id, bidPlus50k)}
                    className="btn-bevel-crimson rounded-lg px-3 py-2.5 text-xs font-extrabold tabular-nums disabled:border-stone-400 disabled:bg-stone-300 disabled:text-stone-500"
                  >
                    {isFirstBid ? 'Bid Rp50.000' : '+Rp50.000'}
                  </button>
                </div>
                {alreadyHighest && (
                  <p className="text-center text-[11px] font-bold text-[#1b5e3f]">
                    Anda memegang penawaran tertinggi saat ini!
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Auction Countdown Bar */}
          <div className="flex items-center gap-2 border-t border-[#2c2219]/20 bg-[#efe5d1] px-3 py-1.5">
            <Timer
              className={`h-3.5 w-3.5 shrink-0 ${
                timeLeft <= 2 ? 'text-[#9e1b22]' : 'text-[#6e563a]'
              }`}
              aria-hidden="true"
            />
            <div className="h-2 flex-1 overflow-hidden rounded-full border border-[#b89146]/60 bg-[#dfd2b9]">
              <div
                className={`h-full transition-[width,background-color] duration-100 ease-linear ${
                  timeLeft <= 2
                    ? 'bg-[#9e1b22]'
                    : timeLeft <= 3
                      ? 'bg-[#d97706]'
                      : 'bg-[#1b5e3f]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span
              className={`text-xs font-extrabold tabular-nums ${
                timeLeft <= 2 ? 'text-[#9e1b22]' : 'text-[#5c4835]'
              }`}
            >
              {secondsDisplay}s
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

interface RentPaymentModalProps {
  pendingRent: PendingRent;
  debtor: Player;
  creditor: Player;
  paused?: boolean;
  onPayNow: () => void;
  onPayLater: () => void;
}

export function RentPaymentModal({
  pendingRent,
  debtor,
  creditor,
  paused = false,
  onPayNow,
  onPayLater,
}: RentPaymentModalProps) {
  const canAfford = debtor.money >= pendingRent.amount;
  const [timeLeft, setTimeLeft] = useState(RENT_DECISION_SECONDS);
  const timeLeftRef = useRef(RENT_DECISION_SECONDS);
  const resolvedRef = useRef(false);
  const lastTickRef = useRef<number | null>(null);

  useEffect(() => {
    setTimeLeft(RENT_DECISION_SECONDS);
    timeLeftRef.current = RENT_DECISION_SECONDS;
    resolvedRef.current = false;
    lastTickRef.current = null;
  }, [pendingRent.tile.id, pendingRent.debtorId, pendingRent.amount]);

  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);

  useEffect(() => {
    if (paused) return;
    const endAt = Date.now() + timeLeftRef.current * 1000;
    const intervalId = bgSetInterval(() => {
      const remaining = Math.max(
        0,
        Number(((endAt - Date.now()) / 1000).toFixed(1))
      );
      setTimeLeft(remaining);
    }, 100);
    return () => bgClearInterval(intervalId);
  }, [paused, pendingRent.tile.id, pendingRent.debtorId, pendingRent.amount]);

  useEffect(() => {
    const sec = Math.ceil(timeLeft);
    if (sec >= 1 && sec <= 3 && lastTickRef.current !== sec) {
      lastTickRef.current = sec;
      playTick();
    }
    if (timeLeft <= 0 && !resolvedRef.current) {
      resolvedRef.current = true;
      if (canAfford) {
        onPayNow();
      } else {
        onPayLater();
      }
    }
  }, [canAfford, onPayLater, onPayNow, timeLeft]);

  const handlePayNowClick = () => {
    if (!canAfford || resolvedRef.current) return;
    resolvedRef.current = true;
    onPayNow();
  };

  const handlePayLaterClick = () => {
    if (resolvedRef.current) return;
    resolvedRef.current = true;
    onPayLater();
  };

  const secondsDisplay = Math.ceil(timeLeft);
  const progressPct = Math.max(
    0,
    Math.min(100, (timeLeft / RENT_DECISION_SECONDS) * 100)
  );

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#140e0a]/65 p-4">
      {/* Classic Receipt / Invoice Style (Surat Tagihan / Kuitansi Sewa) */}
      <div className="w-full max-w-sm rounded-xl border-2 border-[#b89146] bg-[#fbf7ef] p-2.5 shadow-2xl">
        <div className="relative overflow-hidden rounded-lg border-2 border-[#2c2219] bg-[#fbf7ef] text-[#2c2219]">
          <div className="p-5">
            {/* Subtle Maroon Stamp */}
            <div className="pointer-events-none absolute top-3 right-3 rotate-6 rounded border-2 border-[#9e1b22]/55 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-[#9e1b22]/75">
              TAGIHAN SEWA
            </div>

            <div className="border-b-2 border-dashed border-[#2c2219]/30 pb-3">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#6e563a]">
                Kuitansi Sewa Properti
              </div>
              <div className="mt-1 flex items-center gap-2">
                <span
                  className="h-3.5 w-3.5 rounded-sm border border-[#2c2219]/40"
                  style={{ backgroundColor: pendingRent.tile.color }}
                />
                <h3 className="font-display text-xl font-black text-[#2c2219]">
                  {pendingRent.tile.name}
                </h3>
              </div>
            </div>

            <div className="my-4 space-y-2 text-xs">
              <div className="flex items-center justify-between border-b border-dotted border-[#2c2219]/25 pb-1.5">
                <span className="text-[#6e563a]">Pemilik Properti</span>
                <span className="flex items-center gap-1.5 font-extrabold text-[#2c2219]">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: creditor.color }}
                  />
                  {creditor.name}
                </span>
              </div>

              {pendingRent.tile.type === 'property' && (
                <div className="flex items-center justify-between border-b border-dotted border-[#2c2219]/25 pb-1.5">
                  <span className="text-[#6e563a]">Status Bangunan</span>
                  <span className="flex items-center gap-1.5 font-bold text-[#2c2219]">
                    {pendingRent.monopolyBonus && (
                      <span className="rounded border border-[#b89146] bg-[#d4af37]/25 px-1.5 py-0.2 text-[9px] font-black text-[#6e4c10]">
                        MONOPOLI 2×
                      </span>
                    )}
                    {pendingRent.houses === 5
                      ? '1 Hotel'
                      : pendingRent.houses > 0
                        ? `${pendingRent.houses} Rumah`
                        : 'Tanah Kosong'}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between rounded-lg border border-[#c8b288] bg-[#f2e8d5] px-3 py-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#5c4835]">
                  Total Tagihan
                </span>
                <span className="text-xl font-extrabold text-[#9e1b22] tabular-nums">
                  {formatRupiah(pendingRent.amount)}
                </span>
              </div>
            </div>

            {!canAfford && (
              <p className="mb-3 rounded border border-[#9e1b22]/30 bg-[#9e1b22]/10 px-3 py-2 text-xs font-semibold text-[#9e1b22]">
                Saldo Anda ({formatRupiah(debtor.money)}) tidak cukup. Pilih Bayar Nanti untuk mencatat sebagai hutang.
              </p>
            )}

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={handlePayLaterClick}
                className="btn-bevel-brass flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-extrabold"
              >
                <Clock className="h-4 w-4" aria-hidden="true" />
                BAYAR NANTI{' '}
                {!canAfford && (
                  <span className="tabular-nums">({secondsDisplay}s)</span>
                )}
              </button>
              <button
                type="button"
                disabled={!canAfford}
                onClick={handlePayNowClick}
                className="btn-bevel-crimson flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-extrabold disabled:border-stone-400 disabled:bg-stone-300 disabled:text-stone-500"
              >
                <Wallet className="h-4 w-4" aria-hidden="true" />
                BAYAR SEKARANG{' '}
                {canAfford && (
                  <span className="tabular-nums">({secondsDisplay}s)</span>
                )}
              </button>
            </div>
          </div>

          {/* 10s Timer Bar along the bottom edge */}
          <div className="flex items-center gap-2 border-t border-[#2c2219]/20 bg-[#efe5d1] px-3 py-1.5">
            <Timer
              className={`h-3.5 w-3.5 shrink-0 ${
                timeLeft <= 3 ? 'text-[#9e1b22]' : 'text-[#6e563a]'
              }`}
              aria-hidden="true"
            />
            <div className="h-2 flex-1 overflow-hidden rounded-full border border-[#b89146]/60 bg-[#dfd2b9]">
              <div
                className={`h-full transition-[width,background-color] duration-100 ease-linear ${
                  timeLeft <= 3
                    ? 'bg-[#9e1b22]'
                    : timeLeft <= 5
                      ? 'bg-[#d97706]'
                      : 'bg-[#1b5e3f]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span
              className={`text-xs font-extrabold tabular-nums ${
                timeLeft <= 3 ? 'text-[#9e1b22]' : 'text-[#5c4835]'
              }`}
            >
              {secondsDisplay}s
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

interface EndGameVoteModalProps {
  voteState: EndGameVoteState;
  players: Player[];
  localPlayerId?: number | null;
  onVote: (playerId: number, decision: 'approved' | 'rejected') => void;
  onCancel: () => void;
}

export function EndGameVoteModal({
  voteState,
  players,
  localPlayerId = null,
  onVote,
  onCancel,
}: EndGameVoteModalProps) {
  const isOnline = localPlayerId !== null && localPlayerId !== undefined;
  const alivePlayers = players.filter((p) => !p.bankrupt);
  const requester = players.find((p) => p.id === voteState.requesterId);
  const allApproved =
    alivePlayers.length > 0 &&
    alivePlayers.every((p) => voteState.votes[p.id] === 'approved');
  const rejectedPlayer = alivePlayers.find(
    (p) => voteState.votes[p.id] === 'rejected'
  );

  const [timeLeft, setTimeLeft] = useState(END_VOTE_SECONDS);
  const timedOutRef = useRef(false);

  useEffect(() => {
    setTimeLeft(END_VOTE_SECONDS);
    timedOutRef.current = false;
  }, [voteState.requesterId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !allApproved) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [allApproved, onCancel]);

  useEffect(() => {
    if (allApproved || rejectedPlayer) return;
    const endAt = Date.now() + END_VOTE_SECONDS * 1000;
    const intervalId = bgSetInterval(() => {
      const remaining = Math.max(
        0,
        Number(((endAt - Date.now()) / 1000).toFixed(1))
      );
      setTimeLeft(remaining);
    }, 100);
    return () => bgClearInterval(intervalId);
  }, [allApproved, rejectedPlayer, voteState.requesterId]);

  useEffect(() => {
    if (allApproved || rejectedPlayer) return;
    if (timeLeft <= 0 && !timedOutRef.current) {
      timedOutRef.current = true;
      onCancel();
    }
  }, [allApproved, onCancel, rejectedPlayer, timeLeft]);

  const secondsDisplay = Math.ceil(timeLeft);
  const progressPct = Math.max(
    0,
    Math.min(100, (timeLeft / END_VOTE_SECONDS) * 100)
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#140e0a]/72 p-4"
      onClick={() => {
        if (!allApproved) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="end-vote-title"
        onClick={(e) => e.stopPropagation()}
        className="surface-parchment w-full max-w-md overflow-hidden rounded-xl"
      >
        <div className="flex items-center justify-between border-b-2 border-[#b89146] bg-[#153a2a] px-5 py-3.5 text-[#fffaf0]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#d4af37] bg-[#9e1b22] text-[#fffaf0]">
              <Flag className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="end-vote-title"
                className="font-display text-sm font-black tracking-wider text-[#f6efe2] sm:text-base"
              >
                USULAN AKHIRI PERMAINAN
              </h2>
              <p className="text-[11px] font-medium text-[#d8e6dc]">
                Perlu persetujuan seluruh pemain aktif
              </p>
            </div>
          </div>

          {!allApproved && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Batalkan usulan akhiri permainan"
              className="rounded-lg p-1.5 text-[#f2d58a] transition-colors hover:bg-black/25"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="space-y-3 p-4">
          <p className="rounded-lg border border-[#c8b288] bg-[#efe5d1] px-3 py-2 text-xs leading-relaxed text-[#433425]">
            <strong className="text-[#2c2219]">
              {requester?.name ?? 'Pemain'}
            </strong>{' '}
            mengusulkan untuk mengakhiri permainan lebih awal. Semua pemain lain
            harus menyetujui agar Papan Juara dihitung sekarang.
          </p>

          <div className="space-y-2">
            {alivePlayers.map((p) => {
              const status = voteState.votes[p.id] ?? 'pending';
              const isRequester = p.id === voteState.requesterId;

              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#c8b288] bg-[#fbf7ef] px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full border border-[#2c2219]/40"
                      style={{ backgroundColor: p.color }}
                    />
                    <span className="font-display truncate text-xs font-extrabold text-[#2c2219]">
                      {p.name}
                    </span>
                    {p.isBot && (
                      <span className="rounded border border-[#b89146] bg-[#efe5d1] px-1.5 py-0.2 text-[9px] font-extrabold text-[#5c4835]">
                        AI
                      </span>
                    )}
                  </div>

                  {isRequester ? (
                    <span className="inline-flex items-center gap-1 rounded border border-[#1b5e3f]/40 bg-[#1b5e3f]/15 px-2 py-1 text-[11px] font-extrabold text-[#1b5e3f]">
                      <Check className="h-3 w-3" aria-hidden="true" />
                      Pengusul · Setuju
                    </span>
                  ) : status === 'approved' ? (
                    <span className="inline-flex items-center gap-1 rounded border border-[#1b5e3f]/40 bg-[#1b5e3f]/15 px-2 py-1 text-[11px] font-extrabold text-[#1b5e3f]">
                      <Check className="h-3 w-3" aria-hidden="true" />
                      Setuju
                    </span>
                  ) : status === 'rejected' ? (
                    <span className="inline-flex items-center gap-1 rounded border border-[#9e1b22]/40 bg-[#9e1b22]/15 px-2 py-1 text-[11px] font-extrabold text-[#9e1b22]">
                      <X className="h-3 w-3" aria-hidden="true" />
                      Menolak
                    </span>
                  ) : p.isBot ? (
                    <span className="rounded border border-[#c8b288] bg-[#efe5d1] px-2 py-1 text-[11px] font-bold italic text-[#6e563a]">
                      Menimbang...
                    </span>
                  ) : rejectedPlayer ? (
                    <span className="text-[11px] font-semibold text-[#8c7a62]">
                      Dibatalkan
                    </span>
                  ) : isOnline && p.id !== localPlayerId ? (
                    <span className="rounded border border-[#c8b288] bg-[#efe5d1] px-2 py-1 text-[11px] font-bold italic text-[#6e563a]">
                      Menunggu...
                    </span>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onVote(p.id, 'approved')}
                        className="btn-bevel-emerald flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-extrabold"
                      >
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Setuju
                      </button>
                      <button
                        type="button"
                        onClick={() => onVote(p.id, 'rejected')}
                        className="btn-bevel-crimson flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-extrabold"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                        Tolak
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {allApproved && (
            <div className="rounded-lg border border-[#1b5e3f] bg-[#1b5e3f]/15 px-3 py-2 text-center text-xs font-extrabold text-[#1b5e3f]">
              Semua pemain menyetujui! Menghitung Papan Juara...
            </div>
          )}

          {rejectedPlayer && (
            <div className="rounded-lg border border-[#9e1b22] bg-[#9e1b22]/12 px-3 py-2 text-center text-xs font-extrabold text-[#9e1b22]">
              Usulan ditolak oleh {rejectedPlayer.name}. Permainan dilanjutkan!
            </div>
          )}

          {!allApproved && (
            <button
              type="button"
              onClick={onCancel}
              className="btn-bevel-parchment w-full rounded-lg px-4 py-2 text-xs font-extrabold"
            >
              {rejectedPlayer ? 'Lanjutkan Permainan' : 'Batalkan Usulan'}
            </button>
          )}
        </div>

        {/* 15s Voting Countdown Bar */}
        {!allApproved && !rejectedPlayer && (
          <div className="flex items-center gap-2 border-t border-[#2c2219]/20 bg-[#efe5d1] px-3 py-1.5">
            <Timer
              className={`h-3.5 w-3.5 shrink-0 ${
                timeLeft <= 4 ? 'text-[#9e1b22]' : 'text-[#6e563a]'
              }`}
              aria-hidden="true"
            />
            <div className="h-2 flex-1 overflow-hidden rounded-full border border-[#b89146]/60 bg-[#dfd2b9]">
              <div
                className={`h-full transition-[width,background-color] duration-100 ease-linear ${
                  timeLeft <= 4
                    ? 'bg-[#9e1b22]'
                    : timeLeft <= 7
                      ? 'bg-[#d97706]'
                      : 'bg-[#1b5e3f]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span
              className={`text-xs font-extrabold tabular-nums ${
                timeLeft <= 4 ? 'text-[#9e1b22]' : 'text-[#5c4835]'
              }`}
            >
              {secondsDisplay}s
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

interface PlayerAssetModalProps {
  player: Player;
  properties: Record<number, PropertyState>;
  debts: DebtItem[];
  onSelectTile: (tile: TileData) => void;
  onClose: () => void;
}

export function PlayerAssetModal({
  player,
  properties,
  debts,
  onSelectTile,
  onClose,
}: PlayerAssetModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const ownedTiles = BOARD_TILES.filter(
    (t) => properties[t.id]?.ownerId === player.id
  ).map((tile) => ({
    tile,
    prop: properties[tile.id]!,
  }));

  const assetValue = ownedTiles.reduce((sum, { tile, prop }) => {
    const base = tile.price ?? 0;
    const propVal = prop.mortgaged ? Math.round(base * 0.5) : base;
    const buildVal = (tile.houseCost ?? 0) * prop.houses;
    return sum + propVal + buildVal;
  }, 0);

  const totalDebt = debts
    .filter((d) => d.debtorId === player.id)
    .reduce((sum, d) => sum + d.amount, 0);

  const netWorth = player.money + assetValue - totalDebt;
  const monopolies = countPlayerMonopolies(player.id, properties);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#140e0a]/68 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="player-asset-title"
        onClick={(e) => e.stopPropagation()}
        className="surface-parchment flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-xl"
      >
        <div className="flex items-center justify-between border-b-2 border-[#b89146] bg-[#153a2a] px-5 py-3.5 text-[#fffaf0]">
          <div className="flex items-center gap-2.5">
            <span
              className="h-4 w-4 shrink-0 rounded-full border-2 border-[#f2d58a]"
              style={{ backgroundColor: player.color }}
            />
            <div>
              <h2
                id="player-asset-title"
                className="font-display text-base font-black tracking-wide"
              >
                ASET · {player.name.toUpperCase()}
              </h2>
              <p className="text-[11px] font-medium text-[#d8e6dc]">
                Klik properti untuk melihat detail tarif &amp; status
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup ringkasan aset"
            className="rounded-lg p-1.5 text-[#f2d58a] transition-colors hover:bg-black/25"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded border border-[#c8b288] bg-[#fbf7ef] px-3 py-2">
              <div className="text-[#6e563a]">Uang Tunai</div>
              <div className="font-extrabold text-[#2c2219] tabular-nums">
                {formatRupiah(player.money)}
              </div>
            </div>
            <div className="rounded border border-[#c8b288] bg-[#fbf7ef] px-3 py-2">
              <div className="text-[#6e563a]">Nilai Properti</div>
              <div className="font-extrabold text-[#1b5e3f] tabular-nums">
                {formatRupiah(assetValue)}
              </div>
            </div>
            <div className="rounded border border-[#c8b288] bg-[#fbf7ef] px-3 py-2">
              <div className="text-[#6e563a]">Sisa Hutang</div>
              <div
                className={`font-extrabold tabular-nums ${
                  totalDebt > 0 ? 'text-[#9e1b22]' : 'text-[#8c7a62]'
                }`}
              >
                {formatRupiah(totalDebt)}
              </div>
            </div>
            <div className="rounded border border-[#b89146] bg-[#efe5d1] px-3 py-2">
              <div className="text-[#5c4835]">Total Kekayaan</div>
              <div className="font-extrabold text-[#2c2219] tabular-nums">
                {formatRupiah(netWorth)}
              </div>
            </div>
          </div>

          {(monopolies > 0 || player.jailFreeCards > 0) && (
            <div className="flex flex-wrap gap-2">
              {monopolies > 0 && (
                <span className="inline-flex items-center gap-1 rounded border border-[#b89146] bg-[#d4af37]/25 px-2.5 py-1 text-xs font-extrabold text-[#6e4c10]">
                  <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                  {monopolies} Grup Monopoli
                </span>
              )}
              {player.jailFreeCards > 0 && (
                <span className="inline-flex items-center gap-1 rounded border border-[#1b5e3f]/40 bg-[#1b5e3f]/15 px-2.5 py-1 text-xs font-extrabold text-[#1b5e3f]">
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  {player.jailFreeCards}× Kartu Bebas Penjara
                </span>
              )}
            </div>
          )}

          <div>
            <div className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#5c4835]">
              Daftar Properti ({ownedTiles.length})
            </div>
            {ownedTiles.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#c8b288] bg-[#fbf7ef] py-5 text-center text-xs italic text-[#8c7a62]">
                Belum memiliki properti.
              </p>
            ) : (
              <div className="space-y-1.5">
                {ownedTiles.map(({ tile, prop }) => {
                  const isMono =
                    tile.type === 'property' &&
                    hasColorMonopoly(tile.group, player.id, properties);
                  const rentVal =
                    tile.type === 'property' && tile.rent
                      ? prop.mortgaged
                        ? 0
                        : prop.houses === 0 && isMono
                          ? tile.rent[0] * 2
                          : tile.rent[prop.houses]
                      : null;

                  return (
                    <button
                      key={tile.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectTile(tile);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#c8b288] bg-[#fbf7ef] px-3 py-2 text-left text-xs transition-colors hover:bg-[#efe5d1]"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-sm border border-[#2c2219]/30"
                          style={{ backgroundColor: tile.color }}
                        />
                        <div className="min-w-0">
                          <div className="truncate font-extrabold text-[#2c2219]">
                            {tile.name}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-[#6e563a]">
                            {prop.mortgaged ? (
                              <span className="font-extrabold text-[#9e1b22]">
                                Digadai
                              </span>
                            ) : prop.houses === 5 ? (
                              <span className="font-extrabold text-[#1b5e3f]">
                                1 Hotel
                              </span>
                            ) : prop.houses > 0 ? (
                              <span className="font-extrabold text-[#1b5e3f]">
                                {prop.houses} Rumah
                              </span>
                            ) : (
                              <span>Tanah Kosong</span>
                            )}
                            {isMono && !prop.mortgaged && prop.houses === 0 && (
                              <span className="rounded bg-[#d4af37]/30 px-1 font-black text-[#6e4c10]">
                                2×
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right tabular-nums">
                        {rentVal !== null ? (
                          <span className="font-extrabold text-[#1b5e3f]">
                            Sewa {formatRupiah(rentVal)}
                          </span>
                        ) : (
                          <span className="font-bold text-[#5c4835]">
                            {formatRupiah(tile.price ?? 0)}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-[#c8b288] bg-[#efe5d1] px-4 py-2.5">
          <button
            type="button"
            onClick={onClose}
            className="btn-bevel-parchment w-full rounded-lg px-4 py-2 text-xs font-extrabold"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

interface PauseMenuModalProps {
  timeLeft: number;
  maxSeconds: number;
  onResume: () => void;
  onOpenSettings: () => void;
  onQuitAndSave: () => void;
}

export function PauseMenuModal({
  timeLeft,
  maxSeconds,
  onResume,
  onOpenSettings,
  onQuitAndSave,
}: PauseMenuModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onResume();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onResume]);

  const secondsDisplay = Math.ceil(timeLeft);
  const progressPct = Math.max(0, Math.min(100, (timeLeft / maxSeconds) * 100));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#140e0a]/75 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-menu-title"
        className="surface-parchment w-full max-w-sm overflow-hidden rounded-xl"
      >
        {/* Felt & Brass Header */}
        <div className="flex items-center justify-between border-b-2 border-[#b89146] bg-[#153a2a] px-5 py-3.5 text-[#fffaf0]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#d4af37] bg-[#0d261b] text-[#f2d58a]">
              <Pause className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="pause-menu-title"
                className="font-display text-base font-black tracking-wider text-[#f6efe2]"
              >
                PERMAINAN DIJEDA
              </h2>
              <p className="text-[11px] font-medium text-[#d8e6dc]">
                Batas waktu jeda maksimal {maxSeconds} detik
              </p>
            </div>
          </div>

          <span
            className={`rounded border px-2.5 py-1 text-xs font-black tabular-nums ${
              timeLeft <= 5
                ? 'border-[#fca5a5] bg-[#7f1d1d] text-[#fecaca]'
                : timeLeft <= 10
                  ? 'border-[#fde68a] bg-[#78350f] text-[#fde68a]'
                  : 'border-[#d4af37] bg-[#0d261b] text-[#f2d58a]'
            }`}
          >
            {secondsDisplay}s
          </span>
        </div>

        <div className="space-y-3 p-5">
          <div className="rounded-lg border border-[#c8b288] bg-[#efe5d1] px-3 py-2 text-center text-xs font-semibold text-[#5c4835]">
            Jeda otomatis berakhir dalam{' '}
            <strong
              className={`tabular-nums ${
                timeLeft <= 5 ? 'text-[#9e1b22]' : 'text-[#2c2219]'
              }`}
            >
              {secondsDisplay} detik
            </strong>
          </div>

          <button
            type="button"
            onClick={onResume}
            className="btn-bevel-emerald flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-extrabold tracking-wide"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            Resume (Lanjutkan)
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="btn-bevel-brass flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-extrabold tracking-wide"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            Pengaturan
          </button>

          <button
            type="button"
            onClick={onQuitAndSave}
            className="btn-bevel-crimson flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-extrabold tracking-wide"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Quit &amp; Save Game
          </button>
        </div>

        {/* 30s Pause Countdown Bar */}
        <div className="flex items-center gap-2 border-t border-[#2c2219]/20 bg-[#efe5d1] px-3 py-2">
          <Timer
            className={`h-3.5 w-3.5 shrink-0 ${
              timeLeft <= 5 ? 'text-[#9e1b22]' : 'text-[#6e563a]'
            }`}
            aria-hidden="true"
          />
          <div className="h-2 flex-1 overflow-hidden rounded-full border border-[#b89146]/60 bg-[#dfd2b9]">
            <div
              className={`h-full transition-[width,background-color] duration-100 ease-linear ${
                timeLeft <= 5
                  ? 'bg-[#9e1b22]'
                  : timeLeft <= 10
                    ? 'bg-[#d97706]'
                    : 'bg-[#1b5e3f]'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span
            className={`text-xs font-extrabold tabular-nums ${
              timeLeft <= 5 ? 'text-[#9e1b22]' : 'text-[#5c4835]'
            }`}
          >
            {secondsDisplay}s
          </span>
        </div>
      </div>
    </div>
  );
}

interface IncomingTradeModalProps {
  offer: TradeOffer;
  proposer: Player;
  partner: Player;
  onRespond: (accepted: boolean) => void;
}

export function IncomingTradeModal({
  offer,
  proposer,
  partner,
  onRespond,
}: IncomingTradeModalProps) {
  const [timeLeft, setTimeLeft] = useState(15);
  const respondedRef = useRef(false);

  useEffect(() => {
    setTimeLeft(15);
    respondedRef.current = false;
    const endAt = Date.now() + 15_000;
    const intervalId = bgSetInterval(() => {
      setTimeLeft(Math.max(0, Number(((endAt - Date.now()) / 1000).toFixed(1))));
    }, 100);
    return () => bgClearInterval(intervalId);
  }, [offer]);

  useEffect(() => {
    if (timeLeft <= 0 && !respondedRef.current) {
      respondedRef.current = true;
      onRespond(false);
    }
  }, [onRespond, timeLeft]);

  const reply = (accepted: boolean) => {
    if (respondedRef.current) return;
    respondedRef.current = true;
    onRespond(accepted);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#140e0a]/72 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="surface-parchment w-full max-w-md overflow-hidden rounded-xl"
      >
        <div className="flex items-center justify-between border-b-2 border-[#b89146] bg-[#153a2a] px-5 py-3.5 text-[#fffaf0]">
          <div className="flex items-center gap-2.5">
            <ArrowLeftRight className="h-5 w-5 text-[#f2d58a]" aria-hidden="true" />
            <div>
              <h3 className="font-display text-sm font-black tracking-wide">
                TAWARAN TUKAR DARI {proposer.name.toUpperCase()}
              </h3>
              <p className="text-[11px] text-[#d8e6dc]">
                Untuk {partner.name} · Jawab dalam {Math.ceil(timeLeft)}s
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3 p-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[#c8b288] bg-[#fbf7ef] p-3">
              <div className="font-extrabold text-[#1b5e3f]">
                Anda Menerima:
              </div>
              <ul className="mt-1.5 space-y-1 text-[#2c2219]">
                {offer.offerTileIds.map((id) => (
                  <li key={id}>• {BOARD_TILES[id]?.name}</li>
                ))}
                {offer.offerCash > 0 && (
                  <li className="font-bold text-[#1b5e3f] tabular-nums">
                    • Tunai {formatRupiah(offer.offerCash)}
                  </li>
                )}
                {offer.offerJailFree && <li>• Kartu Bebas Penjara</li>}
                {offer.offerTileIds.length === 0 &&
                  offer.offerCash === 0 &&
                  !offer.offerJailFree && (
                    <li className="italic text-[#8c7a62]">Tidak ada</li>
                  )}
              </ul>
            </div>

            <div className="rounded-lg border border-[#c8b288] bg-[#fbf7ef] p-3">
              <div className="font-extrabold text-[#9e1b22]">
                Anda Memberikan:
              </div>
              <ul className="mt-1.5 space-y-1 text-[#2c2219]">
                {offer.requestTileIds.map((id) => (
                  <li key={id}>• {BOARD_TILES[id]?.name}</li>
                ))}
                {offer.requestCash > 0 && (
                  <li className="font-bold text-[#9e1b22] tabular-nums">
                    • Tunai {formatRupiah(offer.requestCash)}
                  </li>
                )}
                {offer.requestJailFree && <li>• Kartu Bebas Penjara</li>}
                {offer.requestTileIds.length === 0 &&
                  offer.requestCash === 0 &&
                  !offer.requestJailFree && (
                    <li className="italic text-[#8c7a62]">Tidak ada</li>
                  )}
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => reply(false)}
              className="btn-bevel-crimson rounded-lg py-2.5 text-xs font-extrabold"
            >
              Tolak
            </button>
            <button
              type="button"
              onClick={() => reply(true)}
              className="btn-bevel-emerald rounded-lg py-2.5 text-xs font-extrabold"
            >
              Terima
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
