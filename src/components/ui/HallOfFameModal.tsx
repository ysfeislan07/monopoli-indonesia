import { Award, Crown, History, Trash2, Trophy, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { GameEndReason, HallOfFameData } from '../../types/game';
import { formatRupiah, formatShortRupiah } from '../../utils/format';

interface HallOfFameModalProps {
  data: HallOfFameData;
  onClear: () => void;
  onClose: () => void;
}

const ALL_AWARDS = [
  'Juragan Tanah',
  'Sultan Dermawan',
  'Pengemplang Handal',
  'Langganan Lapas',
  'Raja Kasino / Hoki',
];

function getEndReasonText(reason: GameEndReason): string {
  switch (reason) {
    case 'timeout':
      return 'Waktu Habis';
    case 'property_target':
      return 'Target Properti';
    case 'money_target':
      return 'Target Uang';
    case 'manual':
      return 'Diakhiri';
    default:
      return 'Bangkrut';
  }
}

export function HallOfFameModal({
  data,
  onClear,
  onClose,
}: HallOfFameModalProps) {
  const [tab, setTab] = useState<'records' | 'history'>('records');
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const leaderboard = Object.values(data.playerWins).sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins;
    return b.bestNetWorth - a.bestNetWorth;
  });

  const medalStyles = [
    'bg-[#d4af37] text-[#1f1712] border-[#8c6d1f]',
    'bg-[#cbd5e1] text-[#1e293b] border-[#64748b]',
    'bg-[#cd7f32] text-[#fffaf0] border-[#7c4714]',
    'bg-[#e2d6be] text-[#5c4835] border-[#a68f68]',
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#140e0a]/78 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hall-of-fame-title"
        onClick={(e) => e.stopPropagation()}
        className="surface-parchment flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl"
      >
        {/* Ceremonial Header */}
        <div className="border-b-2 border-[#b89146] bg-[#153a2a] px-5 py-4 text-[#fffaf0]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#d4af37] bg-[#d4af37]/20 text-[#f2d58a]">
                <Trophy className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#f2d58a]">
                  Arsip Juara Nusantara
                </div>
                <h2
                  id="hall-of-fame-title"
                  className="font-display text-lg font-black tracking-wide sm:text-xl"
                >
                  HALL OF FAME · REKOR PERTANDINGAN
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Hall of Fame"
              className="rounded-lg p-1.5 text-[#e8dcc6] transition-colors hover:bg-black/25 hover:text-white"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Sub-tabs */}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => setTab('records')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                tab === 'records'
                  ? 'bg-[#d4af37] text-[#1f1712]'
                  : 'bg-black/25 text-[#e8dcc6] hover:bg-black/40'
              }`}
            >
              <Crown className="h-3.5 w-3.5" aria-hidden="true" />
              Rekor &amp; Papan Juara
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold tabular-nums transition-colors ${
                tab === 'history'
                  ? 'bg-[#d4af37] text-[#1f1712]'
                  : 'bg-black/25 text-[#e8dcc6] hover:bg-black/40'
              }`}
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              Riwayat ({data.recentMatches.length})
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {data.totalMatches === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-[#c8b288] bg-[#fbf7ef] px-6 py-10 text-center">
              <Trophy
                className="mx-auto h-10 w-10 text-[#b89146]/70"
                aria-hidden="true"
              />
              <h3 className="font-display mt-3 text-base font-black text-[#2c2219]">
                Belum Ada Rekor Tersimpan
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#6e563a]">
                Selesaikan satu pertandingan hingga layar Papan Juara untuk mencatat pemenang, kekayaan tertinggi, dan lencana gelar di sini.
              </p>
            </div>
          ) : tab === 'records' ? (
            <>
              {/* Hero Stats */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border-2 border-[#b89146] bg-[#fbf4e1] p-3.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-[#8c6d32]">
                    <Crown className="h-3.5 w-3.5 text-[#b89146]" aria-hidden="true" />
                    Rekor Kekayaan Tertinggi
                  </div>
                  {data.highestNetWorth ? (
                    <div className="mt-2">
                      <div className="font-display text-xl font-black text-[#1b5e3f] tabular-nums">
                        {formatRupiah(data.highestNetWorth.amount)}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-[#2c2219]">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#2c2219]/30"
                          style={{
                            backgroundColor: data.highestNetWorth.playerColor,
                          }}
                        />
                        <span className="truncate">
                          {data.highestNetWorth.playerName}
                        </span>
                        <span className="text-[10px] font-medium text-[#6e563a]">
                          · {data.highestNetWorth.playedAt}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2 text-xs text-[#6e563a]">-</div>
                  )}
                </div>

                <div className="rounded-lg border-2 border-[#c8b288] bg-[#fbf7ef] p-3.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-[#5c4835]">
                    <Trophy className="h-3.5 w-3.5 text-[#153a2a]" aria-hidden="true" />
                    Total Pertandingan Tercatat
                  </div>
                  <div className="font-display mt-2 text-2xl font-black text-[#2c2219] tabular-nums">
                    {data.totalMatches}×
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-[#6e563a] tabular-nums">
                    {leaderboard.length} juara unik tercatat di browser ini
                  </div>
                </div>
              </div>

              {/* All-time Wins Leaderboard */}
              <div>
                <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-widest text-[#5c4835]">
                  Klasemen Juara Sepanjang Masa
                </h3>
                <div className="space-y-1.5">
                  {leaderboard.map((entry, idx) => (
                    <div
                      key={entry.name}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#c8b288] bg-[#fbf7ef] px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-black tabular-nums ${
                            medalStyles[idx] ?? medalStyles[3]
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span
                          className="h-3 w-3 shrink-0 rounded-full border border-[#2c2219]/30"
                          style={{ backgroundColor: entry.color }}
                        />
                        <span className="font-display font-black text-[#2c2219]">
                          {entry.name}
                        </span>
                        {entry.isBot && (
                          <span className="rounded border border-[#b89146] bg-[#efe5d1] px-1.5 py-0.2 text-[9px] font-extrabold text-[#5c4835]">
                            AI
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="rounded border border-[#1b5e3f]/30 bg-[#1b5e3f]/10 px-2 py-0.5 font-extrabold text-[#1b5e3f] tabular-nums">
                          {entry.wins}× Menang
                        </span>
                        <span className="min-w-24 text-right font-extrabold text-[#5c4835] tabular-nums">
                          Maks {formatShortRupiah(entry.bestNetWorth)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Badge Counts */}
              <div>
                <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-widest text-[#5c4835]">
                  Statistik Gelar &amp; Lencana
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {ALL_AWARDS.map((title) => (
                    <div
                      key={title}
                      className="flex items-center justify-between rounded-lg border border-[#c8b288] bg-[#fbf7ef] px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-1.5 font-bold text-[#2c2219]">
                        <Award
                          className="h-3.5 w-3.5 text-[#b89146]"
                          aria-hidden="true"
                        />
                        {title}
                      </span>
                      <span className="rounded bg-[#efe5d1] px-2 py-0.5 font-extrabold text-[#5c4835] tabular-nums">
                        {data.badgeCounts[title] ?? 0}×
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-2.5">
              {data.recentMatches.map((m) => (
                <div
                  key={m.id}
                  className="rounded-lg border border-[#c8b288] bg-[#fbf7ef] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full border border-[#2c2219]/30"
                        style={{ backgroundColor: m.winnerColor }}
                      />
                      <span className="font-display text-sm font-black text-[#2c2219]">
                        {m.winnerName}
                      </span>
                      {m.winnerIsBot && (
                        <span className="rounded border border-[#b89146] bg-[#efe5d1] px-1.5 py-0.2 text-[9px] font-extrabold text-[#5c4835]">
                          AI
                        </span>
                      )}
                      <span className="rounded border border-[#c8b288] bg-[#f2e8d5] px-1.5 py-0.2 text-[10px] font-bold text-[#5c4835]">
                        {getEndReasonText(m.endReason)}
                      </span>
                    </div>
                    <span className="font-display text-sm font-black text-[#1b5e3f] tabular-nums">
                      {formatRupiah(m.winnerNetWorth)}
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-[#6e563a] tabular-nums">
                    <span>Tunai {formatShortRupiah(m.winnerCash)}</span>
                    <span>· {m.winnerProperties} properti</span>
                    <span>· {m.winnerMonopolies} monopoli</span>
                    <span>· {m.playerCount} pemain</span>
                    <span className="ml-auto text-[10px] font-medium text-[#8c7a62]">
                      {m.playedAt}
                    </span>
                  </div>

                  {m.awards.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1 border-t border-dotted border-[#2c2219]/20 pt-2">
                      {m.awards.map((a) => (
                        <span
                          key={`${m.id}-${a.title}`}
                          className="inline-flex items-center gap-1 rounded border border-[#d4c3a3] bg-white px-2 py-0.5 text-[10px] font-bold text-[#433425]"
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: a.playerColor }}
                          />
                          {a.title}: {a.playerName}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t-2 border-[#b89146]/60 bg-[#efe5d1] px-5 py-3">
          {data.totalMatches > 0 ? (
            confirmClear ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClear();
                    setConfirmClear(false);
                  }}
                  className="btn-bevel-crimson rounded-lg px-3 py-1.5 text-xs font-extrabold"
                >
                  Yakin Hapus?
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="btn-bevel-parchment rounded-lg px-3 py-1.5 text-xs font-extrabold"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="btn-bevel-parchment flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-extrabold text-[#9e1b22]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Hapus Semua Rekor
              </button>
            )
          ) : (
            <div />
          )}

          <button
            type="button"
            onClick={onClose}
            className="btn-bevel-emerald rounded-lg px-5 py-2 text-xs font-extrabold tracking-wide"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
