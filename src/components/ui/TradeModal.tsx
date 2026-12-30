import {
  ArrowLeftRight,
  Check,
  KeyRound,
  Timer,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BOARD_TILES } from '../../data/boardData';
import type { BotDifficulty, Player, PropertyState, TradeOffer } from '../../types/game';
import { evaluateTradeOffer } from '../../utils/autoPilotAI';
import { bgClearInterval, bgClearTimeout, bgSetInterval, bgSetTimeout } from '../../utils/backgroundTimer';
import { formatRupiah, formatShortRupiah } from '../../utils/format';

interface TradeModalProps {
  proposer: Player;
  players: Player[];
  properties: Record<number, PropertyState>;
  botDifficulty?: BotDifficulty;
  isOnline?: boolean;
  onExecuteTrade: (offer: TradeOffer) => void;
  onClose: () => void;
}

const TRADE_REVIEW_SECONDS = 15;

export function TradeModal({
  proposer,
  players,
  properties,
  botDifficulty = 'normal',
  isOnline = false,
  onExecuteTrade,
  onClose,
}: TradeModalProps) {
  const partners = useMemo(
    () => players.filter((p) => !p.bankrupt && p.id !== proposer.id),
    [players, proposer.id]
  );

  const [partnerId, setPartnerId] = useState<number>(partners[0]?.id ?? 0);
  const [offerTileIds, setOfferTileIds] = useState<number[]>([]);
  const [requestTileIds, setRequestTileIds] = useState<number[]>([]);
  const [offerCash, setOfferCash] = useState(0);
  const [requestCash, setRequestCash] = useState(0);
  const [offerJailFree, setOfferJailFree] = useState(false);
  const [requestJailFree, setRequestJailFree] = useState(false);

  const [stage, setStage] = useState<'draft' | 'review'>('draft');
  const [botResult, setBotResult] = useState<{
    accepted: boolean;
    reason: string;
  } | null>(null);
  const [rejectedMsg, setRejectedMsg] = useState<string | null>(null);
  const [reviewTimeLeft, setReviewTimeLeft] = useState(TRADE_REVIEW_SECONDS);
  const timedOutRef = useRef(false);

  const partner = partners.find((p) => p.id === partnerId) ?? partners[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const proposerTiles = useMemo(
    () =>
      BOARD_TILES.filter((t) => {
        const p = properties[t.id];
        return p?.ownerId === proposer.id && p.houses === 0;
      }),
    [properties, proposer.id]
  );

  const partnerTiles = useMemo(
    () =>
      partner
        ? BOARD_TILES.filter((t) => {
            const p = properties[t.id];
            return p?.ownerId === partner.id && p.houses === 0;
          })
        : [],
    [partner, properties]
  );

  const currentOffer: TradeOffer = {
    proposerId: proposer.id,
    partnerId: partner?.id ?? 0,
    offerTileIds,
    requestTileIds,
    offerCash,
    requestCash,
    offerJailFree,
    requestJailFree,
  };

  const hasAnyOffer =
    offerTileIds.length > 0 || offerCash > 0 || offerJailFree;
  const hasAnyRequest =
    requestTileIds.length > 0 || requestCash > 0 || requestJailFree;
  const canSubmit = Boolean(partner && (hasAnyOffer || hasAnyRequest));

  const calcSideTotal = (
    tileIds: number[],
    cash: number,
    jailFree: boolean
  ) => {
    const propSum = tileIds.reduce((sum, id) => {
      const price = BOARD_TILES[id]?.price ?? 0;
      return sum + (properties[id]?.mortgaged ? Math.round(price * 0.5) : price);
    }, 0);
    return propSum + cash + (jailFree ? 50_000 : 0);
  };

  const offerTotal = calcSideTotal(offerTileIds, offerCash, offerJailFree);
  const requestTotal = calcSideTotal(requestTileIds, requestCash, requestJailFree);

  const toggleTile = (id: number, list: number[], setter: (v: number[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleSelectPartner = (nextId: number) => {
    setPartnerId(nextId);
    setRequestTileIds([]);
    setRequestCash(0);
    setRequestJailFree(false);
    setRejectedMsg(null);
  };

  // Bot evaluation during review stage
  useEffect(() => {
    if (stage !== 'review' || !partner || !partner.isBot) return;
    setBotResult(null);

    let executeTimer: number | null = null;
    const evalTimer = bgSetTimeout(() => {
      const res = evaluateTradeOffer(
        currentOffer,
        proposer,
        partner,
        properties,
        botDifficulty
      );
      setBotResult(res);
      if (res.accepted) {
        executeTimer = bgSetTimeout(() => {
          onExecuteTrade(currentOffer);
        }, 750);
      }
    }, 900);

    return () => {
      bgClearTimeout(evalTimer);
      if (executeTimer !== null) bgClearTimeout(executeTimer);
    };
  }, [stage, partner?.id]);

  // Human Pass & Play 15s review countdown
  useEffect(() => {
    if (stage !== 'review' || !partner || partner.isBot) return;
    setReviewTimeLeft(TRADE_REVIEW_SECONDS);
    timedOutRef.current = false;

    const endAt = Date.now() + TRADE_REVIEW_SECONDS * 1000;
    const intervalId = bgSetInterval(() => {
      const remaining = Math.max(
        0,
        Number(((endAt - Date.now()) / 1000).toFixed(1))
      );
      setReviewTimeLeft(remaining);
    }, 100);

    return () => bgClearInterval(intervalId);
  }, [stage, partner]);

  useEffect(() => {
    if (stage !== 'review' || !partner || partner.isBot) return;
    if (reviewTimeLeft <= 0 && !timedOutRef.current) {
      timedOutRef.current = true;
      onClose();
    }
  }, [onClose, partner, reviewTimeLeft, stage]);

  if (!partner) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#140e0a]/72 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="trade-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="surface-parchment flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#b89146] bg-[#153a2a] px-5 py-3.5 text-[#fffaf0]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#d4af37] bg-[#0d261b] text-[#f2d58a]">
              <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="trade-modal-title"
                className="font-display text-sm font-black tracking-wider text-[#f6efe2] sm:text-base"
              >
                NEGOSIASI &amp; TUKAR PROPERTI
              </h2>
              <p className="text-[11px] font-medium text-[#d8e6dc]">
                Tukar kota kosong, uang tunai, atau kartu Bebas Penjara
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup negosiasi"
            className="rounded-lg p-1.5 text-[#f2d58a] transition-colors hover:bg-black/25"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {stage === 'draft' ? (
          <>
            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
              {rejectedMsg && (
                <div className="rounded-lg border border-[#9e1b22] bg-[#9e1b22]/10 px-3 py-2 text-xs font-bold text-[#9e1b22]">
                  {rejectedMsg}
                </div>
              )}

              {/* Partner Selector */}
              <div>
                <div className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#5c4835]">
                  Pilih Rekan Negosiasi
                </div>
                <div className="flex flex-wrap gap-2">
                  {partners.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPartner(p.id)}
                      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                        p.id === partner.id
                          ? 'btn-bevel-brass'
                          : 'btn-bevel-parchment opacity-85 hover:opacity-100'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-[#2c2219]/40"
                        style={{ backgroundColor: p.color }}
                      />
                      <span>{p.name}</span>
                      {p.isBot && (
                        <span className="rounded border border-[#2c2219]/30 bg-white/60 px-1 text-[9px] font-black">
                          AI
                        </span>
                      )}
                      <span className="text-[11px] opacity-80 tabular-nums">
                        ({formatShortRupiah(p.money)})
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Two-column Trade Builder */}
              <div className="grid gap-3 sm:grid-cols-2">
                {/* Proposer Column */}
                <div className="rounded-lg border-2 border-[#b89146] bg-[#fbf7ef] p-3">
                  <div className="mb-2 flex items-center justify-between border-b border-[#2c2219]/15 pb-1.5">
                    <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#2c2219]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: proposer.color }}
                      />
                      Tawaran {proposer.name}
                    </span>
                    <span className="text-[11px] font-bold text-[#1b5e3f] tabular-nums">
                      {formatRupiah(offerTotal)}
                    </span>
                  </div>

                  <div className="max-h-36 space-y-1 overflow-y-auto pr-0.5">
                    {proposerTiles.length === 0 ? (
                      <p className="py-3 text-center text-[11px] italic text-[#8c7a62]">
                        Tidak ada properti tanpa bangunan.
                      </p>
                    ) : (
                      proposerTiles.map((tile) => {
                        const selected = offerTileIds.includes(tile.id);
                        const mortgaged = Boolean(properties[tile.id]?.mortgaged);
                        return (
                          <button
                            key={tile.id}
                            type="button"
                            onClick={() =>
                              toggleTile(tile.id, offerTileIds, setOfferTileIds)
                            }
                            className={`flex w-full items-center justify-between gap-2 rounded border px-2 py-1.5 text-left text-xs transition-colors ${
                              selected
                                ? 'border-[#1b5e3f] bg-[#1b5e3f]/15 font-extrabold text-[#153a2a]'
                                : 'border-[#d4c3a3] bg-white text-[#2c2219] hover:bg-[#f2e8d5]'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-sm"
                                style={{ backgroundColor: tile.color }}
                              />
                              <span className="truncate">{tile.name}</span>
                              {mortgaged && (
                                <span className="rounded bg-[#9e1b22] px-1 text-[9px] font-black text-white">
                                  Digadai
                                </span>
                              )}
                            </span>
                            <span className="shrink-0 text-[11px] tabular-nums">
                              {formatShortRupiah(tile.price ?? 0)}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {/* Cash offer */}
                  <div className="mt-3 border-t border-dotted border-[#2c2219]/20 pt-2.5">
                    <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-[#5c4835]">
                      <span>Tambah Uang Tunai</span>
                      <span className="font-extrabold text-[#2c2219] tabular-nums">
                        {formatRupiah(offerCash)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={proposer.money}
                      step={10_000}
                      value={offerCash}
                      onChange={(e) => setOfferCash(Number(e.target.value))}
                      className="h-2 w-full cursor-pointer accent-[#1b5e3f]"
                    />
                    <div className="mt-1 flex gap-1.5">
                      <button
                        type="button"
                        disabled={offerCash + 50_000 > proposer.money}
                        onClick={() =>
                          setOfferCash((c) => Math.min(proposer.money, c + 50_000))
                        }
                        className="btn-bevel-parchment rounded px-2 py-0.5 text-[10px] font-bold disabled:opacity-45"
                      >
                        +50rb
                      </button>
                      {offerCash > 0 && (
                        <button
                          type="button"
                          onClick={() => setOfferCash(0)}
                          className="btn-bevel-parchment rounded px-2 py-0.5 text-[10px] font-bold"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>

                  {proposer.jailFreeCards > 0 && (
                    <button
                      type="button"
                      onClick={() => setOfferJailFree((v) => !v)}
                      className={`mt-2.5 flex w-full items-center justify-between rounded border px-2.5 py-1.5 text-[11px] font-bold ${
                        offerJailFree
                          ? 'border-[#1b5e3f] bg-[#1b5e3f] text-white'
                          : 'border-[#c8b288] bg-[#efe5d1] text-[#2c2219]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                        Kartu Bebas Penjara
                      </span>
                      <span>{offerJailFree ? 'Disertakan' : 'Sertakan'}</span>
                    </button>
                  )}
                </div>

                {/* Partner Column */}
                <div className="rounded-lg border-2 border-[#b89146] bg-[#fbf7ef] p-3">
                  <div className="mb-2 flex items-center justify-between border-b border-[#2c2219]/15 pb-1.5">
                    <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#2c2219]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: partner.color }}
                      />
                      Minta dari {partner.name}
                    </span>
                    <span className="text-[11px] font-bold text-[#9e1b22] tabular-nums">
                      {formatRupiah(requestTotal)}
                    </span>
                  </div>

                  <div className="max-h-36 space-y-1 overflow-y-auto pr-0.5">
                    {partnerTiles.length === 0 ? (
                      <p className="py-3 text-center text-[11px] italic text-[#8c7a62]">
                        {partner.name} belum punya properti tanpa bangunan.
                      </p>
                    ) : (
                      partnerTiles.map((tile) => {
                        const selected = requestTileIds.includes(tile.id);
                        const mortgaged = Boolean(properties[tile.id]?.mortgaged);
                        return (
                          <button
                            key={tile.id}
                            type="button"
                            onClick={() =>
                              toggleTile(tile.id, requestTileIds, setRequestTileIds)
                            }
                            className={`flex w-full items-center justify-between gap-2 rounded border px-2 py-1.5 text-left text-xs transition-colors ${
                              selected
                                ? 'border-[#9e1b22] bg-[#9e1b22]/12 font-extrabold text-[#9e1b22]'
                                : 'border-[#d4c3a3] bg-white text-[#2c2219] hover:bg-[#f2e8d5]'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-sm"
                                style={{ backgroundColor: tile.color }}
                              />
                              <span className="truncate">{tile.name}</span>
                              {mortgaged && (
                                <span className="rounded bg-[#9e1b22] px-1 text-[9px] font-black text-white">
                                  Digadai
                                </span>
                              )}
                            </span>
                            <span className="shrink-0 text-[11px] tabular-nums">
                              {formatShortRupiah(tile.price ?? 0)}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {/* Cash request */}
                  <div className="mt-3 border-t border-dotted border-[#2c2219]/20 pt-2.5">
                    <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-[#5c4835]">
                      <span>Minta Uang Tunai</span>
                      <span className="font-extrabold text-[#2c2219] tabular-nums">
                        {formatRupiah(requestCash)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={partner.money}
                      step={10_000}
                      value={requestCash}
                      onChange={(e) => setRequestCash(Number(e.target.value))}
                      className="h-2 w-full cursor-pointer accent-[#9e1b22]"
                    />
                    <div className="mt-1 flex gap-1.5">
                      <button
                        type="button"
                        disabled={requestCash + 50_000 > partner.money}
                        onClick={() =>
                          setRequestCash((c) => Math.min(partner.money, c + 50_000))
                        }
                        className="btn-bevel-parchment rounded px-2 py-0.5 text-[10px] font-bold disabled:opacity-45"
                      >
                        +50rb
                      </button>
                      {requestCash > 0 && (
                        <button
                          type="button"
                          onClick={() => setRequestCash(0)}
                          className="btn-bevel-parchment rounded px-2 py-0.5 text-[10px] font-bold"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>

                  {partner.jailFreeCards > 0 && (
                    <button
                      type="button"
                      onClick={() => setRequestJailFree((v) => !v)}
                      className={`mt-2.5 flex w-full items-center justify-between rounded border px-2.5 py-1.5 text-[11px] font-bold ${
                        requestJailFree
                          ? 'border-[#9e1b22] bg-[#9e1b22] text-white'
                          : 'border-[#c8b288] bg-[#efe5d1] text-[#2c2219]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                        Kartu Bebas Penjara
                      </span>
                      <span>{requestJailFree ? 'Diminta' : 'Minta'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Draft Footer */}
            <div className="flex items-center justify-between gap-3 border-t-2 border-[#b89146]/60 bg-[#efe5d1] px-5 py-3">
              <button
                type="button"
                onClick={onClose}
                className="btn-bevel-parchment rounded-lg px-4 py-2 text-xs font-extrabold"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!canSubmit}
                onClick={() => {
                  setRejectedMsg(null);
                  if (isOnline && !partner.isBot) {
                    onExecuteTrade(currentOffer);
                    return;
                  }
                  setStage('review');
                }}
                className="btn-bevel-emerald rounded-lg px-5 py-2 text-xs font-extrabold tracking-wide disabled:opacity-45"
              >
                Ajukan Penawaran
              </button>
            </div>
          </>
        ) : (
          /* Review Stage */
          <div className="flex flex-col">
            <div className="space-y-4 p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-[#c8b288] bg-[#fbf7ef] p-3 text-xs">
                  <div className="font-extrabold text-[#1b5e3f]">
                    {proposer.name} Memberi:
                  </div>
                  <ul className="mt-1.5 space-y-1 text-[#2c2219]">
                    {offerTileIds.map((id) => (
                      <li key={id} className="font-semibold">
                        • {BOARD_TILES[id]?.name}
                      </li>
                    ))}
                    {offerCash > 0 && (
                      <li className="font-extrabold tabular-nums">
                        • Tunai {formatRupiah(offerCash)}
                      </li>
                    )}
                    {offerJailFree && <li>• 1× Kartu Bebas Penjara</li>}
                    {!hasAnyOffer && (
                      <li className="italic text-[#8c7a62]">Tidak ada</li>
                    )}
                  </ul>
                </div>

                <div className="rounded-lg border border-[#c8b288] bg-[#fbf7ef] p-3 text-xs">
                  <div className="font-extrabold text-[#9e1b22]">
                    {partner.name} Memberi:
                  </div>
                  <ul className="mt-1.5 space-y-1 text-[#2c2219]">
                    {requestTileIds.map((id) => (
                      <li key={id} className="font-semibold">
                        • {BOARD_TILES[id]?.name}
                      </li>
                    ))}
                    {requestCash > 0 && (
                      <li className="font-extrabold tabular-nums">
                        • Tunai {formatRupiah(requestCash)}
                      </li>
                    )}
                    {requestJailFree && <li>• 1× Kartu Bebas Penjara</li>}
                    {!hasAnyRequest && (
                      <li className="italic text-[#8c7a62]">Tidak ada</li>
                    )}
                  </ul>
                </div>
              </div>

              {partner.isBot ? (
                <div className="space-y-3">
                  {!botResult ? (
                    <div className="rounded-lg border border-[#b89146] bg-[#efe5d1] px-4 py-3 text-center text-xs font-bold text-[#5c4835]">
                      {partner.name} sedang mempertimbangkan penawaran...
                    </div>
                  ) : botResult.accepted ? (
                    <div className="rounded-lg border border-[#1b5e3f] bg-[#1b5e3f]/15 px-4 py-3 text-center text-xs font-extrabold text-[#1b5e3f]">
                      {partner.name}: &ldquo;{botResult.reason}&rdquo;
                    </div>
                  ) : (
                    <>
                      <div className="rounded-lg border border-[#9e1b22] bg-[#9e1b22]/12 px-4 py-3 text-center text-xs font-extrabold text-[#9e1b22]">
                        {partner.name}: &ldquo;{botResult.reason}&rdquo;
                      </div>
                      <div className="flex gap-2.5">
                        <button
                          type="button"
                          onClick={() => setStage('draft')}
                          className="btn-bevel-brass flex-1 rounded-lg px-4 py-2 text-xs font-extrabold"
                        >
                          Ubah Penawaran
                        </button>
                        <button
                          type="button"
                          onClick={onClose}
                          className="btn-bevel-parchment flex-1 rounded-lg px-4 py-2 text-xs font-extrabold"
                        >
                          Tutup
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-center text-xs font-bold text-[#433425]">
                    Konfirmasi persetujuan dari{' '}
                    <strong className="text-[#2c2219]">{partner.name}</strong>:
                  </p>
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setRejectedMsg(`${partner.name} menolak penawaran.`);
                        setStage('draft');
                      }}
                      className="btn-bevel-crimson flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-extrabold"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                      Tolak
                    </button>
                    <button
                      type="button"
                      onClick={() => onExecuteTrade(currentOffer)}
                      className="btn-bevel-emerald flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-extrabold"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Terima Tukar
                    </button>
                  </div>
                </div>
              )}
            </div>

            {!partner.isBot && (
              <div className="flex items-center gap-2 border-t border-[#2c2219]/20 bg-[#efe5d1] px-3 py-1.5">
                <Timer className="h-3.5 w-3.5 shrink-0 text-[#6e563a]" aria-hidden="true" />
                <div className="h-2 flex-1 overflow-hidden rounded-full border border-[#b89146]/60 bg-[#dfd2b9]">
                  <div
                    className="h-full bg-[#1b5e3f] transition-[width] duration-100 ease-linear"
                    style={{
                      width: `${Math.max(0, Math.min(100, (reviewTimeLeft / TRADE_REVIEW_SECONDS) * 100))}%`,
                    }}
                  />
                </div>
                <span className="text-xs font-extrabold text-[#5c4835] tabular-nums">
                  {Math.ceil(reviewTimeLeft)}s
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
