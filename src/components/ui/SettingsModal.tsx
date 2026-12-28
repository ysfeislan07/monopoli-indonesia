import {
  Camera,
  Keyboard,
  Layout,
  Moon,
  Music,
  RotateCcw,
  Settings,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  AnimationSpeed,
  AutoRollOption,
  GameSettings,
  GraphicsQuality,
  PlayerPanelPosition,
} from '../../types/game';
import { playTick } from '../../utils/soundEngine';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onReset: () => void;
  onClose: () => void;
}

type SettingsTab = 'layout' | 'graphics' | 'audio';

function ToggleRow({
  label,
  description,
  checked,
  onToggle,
}: {
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-[#c8b288] bg-[#fbf7ef] px-3.5 py-2.5">
      <div className="min-w-0">
        <div className="text-xs font-extrabold text-[#2c2219]">{label}</div>
        <div className="text-[11px] leading-snug text-[#6e563a]">
          {description}
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`relative h-6 w-11 shrink-0 rounded-full border-2 transition-colors ${
          checked
            ? 'border-[#0e3623] bg-[#1b5e3f]'
            : 'border-[#8c6d32] bg-[#dfd2b9]'
        }`}
      >
        <span
          className={`block h-4 w-4 rounded-full border border-[#2c2219]/30 bg-[#fbf7ef] shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0.5'
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsModal({
  settings,
  onChange,
  onReset,
  onClose,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('layout');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const panelOptions: { value: PlayerPanelPosition; label: string }[] = [
    { value: 'left', label: 'Kiri' },
    { value: 'right', label: 'Kanan' },
    { value: 'compact', label: 'Ringkas' },
  ];

  const graphicsOptions: {
    value: GraphicsQuality;
    label: string;
    hint: string;
  }[] = [
    {
      value: 'low',
      label: 'Rendah',
      hint: 'DPR 1 · Tanpa bayangan kontak (paling ringan)',
    },
    {
      value: 'medium',
      label: 'Sedang',
      hint: 'DPR 1–1.5 · Bayangan standar seimbang',
    },
    {
      value: 'high',
      label: 'Tinggi / HD',
      hint: 'DPR 2 · Bayangan penuh 2048px paling tajam',
    },
  ];

  const speedOptions: { value: AnimationSpeed; label: string }[] = [
    { value: 1, label: 'Normal (1×)' },
    { value: 1.5, label: 'Cepat (1.5×)' },
  ];

  const autoRollOptions: { value: AutoRollOption; label: string }[] = [
    { value: 5, label: '5 detik' },
    { value: 10, label: '10 detik' },
    { value: 15, label: '15 detik' },
    { value: 0, label: 'Nonaktif' },
  ];

  const activeGraphicsHint =
    graphicsOptions.find((g) => g.value === settings.graphicsQuality)?.hint ?? '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#140e0a]/72 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="surface-parchment flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl"
      >
        {/* Classic Felt & Brass Header */}
        <div className="flex items-center justify-between border-b-2 border-[#b89146] bg-[#153a2a] px-5 py-3.5 text-[#fffaf0]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#d4af37] bg-[#0d261b] text-[#f2d58a]">
              <Settings className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="settings-modal-title"
                className="font-display text-base font-black tracking-wider text-[#f6efe2]"
              >
                PENGATURAN
              </h2>
              <p className="text-[11px] font-medium text-[#d8e6dc]">
                Tersimpan otomatis di browser Anda
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="rounded-lg p-1.5 text-[#f2d58a] transition-colors hover:bg-black/25"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* 3 Section Tabs */}
        <div className="grid grid-cols-3 gap-2 border-b border-[#c8b288] bg-[#efe5d1] px-4 py-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('layout')}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-extrabold ${
              activeTab === 'layout'
                ? 'btn-bevel-brass'
                : 'btn-bevel-parchment opacity-85 hover:opacity-100'
            }`}
          >
            <Layout className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Tampilan</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('graphics')}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-extrabold ${
              activeTab === 'graphics'
                ? 'btn-bevel-brass'
                : 'btn-bevel-parchment opacity-85 hover:opacity-100'
            }`}
          >
            <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Grafis &amp; Kamera</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('audio')}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-extrabold ${
              activeTab === 'audio'
                ? 'btn-bevel-brass'
                : 'btn-bevel-parchment opacity-85 hover:opacity-100'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Audio &amp; Gameplay</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {activeTab === 'layout' && (
            <>
              <div>
                <div className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#5c4835]">
                  Posisi Panel Pemain
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {panelOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChange({ playerPanelPosition: opt.value })}
                      className={`rounded-lg px-3 py-2 text-xs font-extrabold ${
                        settings.playerPanelPosition === opt.value
                          ? 'btn-bevel-emerald'
                          : 'btn-bevel-parchment'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#5c4835]">
                  Elemen Tampilan
                </div>
                <ToggleRow
                  label="Label Kota 3D"
                  description="Tampilkan papan nama kecil melayang di atas setiap petak."
                  checked={settings.showCityLabels}
                  onToggle={() =>
                    onChange({ showCityLabels: !settings.showCityLabels })
                  }
                />
                <ToggleRow
                  label="Tumpukan Uang 3D di Meja"
                  description="Tampilkan baki Bank, uang Rupiah fisik di sisi meja, & animasi uang terbang."
                  checked={settings.showTableCash}
                  onToggle={() =>
                    onChange({ showTableCash: !settings.showTableCash })
                  }
                />
                <ToggleRow
                  label="Hover Tooltip Petak"
                  description="Tampilkan kartu info ringkas di atas saat kursor diarahkan ke petak."
                  checked={settings.showHoverTooltip}
                  onToggle={() =>
                    onChange({ showHoverTooltip: !settings.showHoverTooltip })
                  }
                />
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#5c4835]">
                  Suasana Pencahayaan Meja
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onChange({ lightingMode: 'day' })}
                    className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-extrabold ${
                      settings.lightingMode === 'day'
                        ? 'btn-bevel-brass'
                        : 'btn-bevel-parchment'
                    }`}
                  >
                    <Sun className="h-4 w-4" aria-hidden="true" />
                    Mode Siang
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ lightingMode: 'night' })}
                    className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-extrabold ${
                      settings.lightingMode === 'night'
                        ? 'btn-bevel-emerald'
                        : 'btn-bevel-parchment'
                    }`}
                  >
                    <Moon className="h-4 w-4" aria-hidden="true" />
                    Mode Malam
                  </button>
                </div>
              </div>
            </>
          )}

          {activeTab === 'graphics' && (
            <>
              <div>
                <div className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#5c4835]">
                  Kualitas Grafis 3D
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {graphicsOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChange({ graphicsQuality: opt.value })}
                      className={`rounded-lg px-2.5 py-2 text-xs font-extrabold ${
                        settings.graphicsQuality === opt.value
                          ? 'btn-bevel-emerald'
                          : 'btn-bevel-parchment'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 rounded border border-[#c8b288] bg-[#efe5d1] px-2.5 py-1.5 text-[11px] font-semibold text-[#5c4835]">
                  {activeGraphicsHint}
                </p>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#5c4835]">
                  Kamera Papan
                </div>
                <ToggleRow
                  label="Ikuti Pion (Auto-Rotate)"
                  description="Putar sudut meja otomatis mengikuti sisi papan pion yang sedang berjalan."
                  checked={settings.followPawn}
                  onToggle={() => onChange({ followPawn: !settings.followPawn })}
                />
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#5c4835]">
                  Kecepatan Animasi Game
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {speedOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChange({ animationSpeed: opt.value })}
                      className={`rounded-lg px-3 py-2.5 text-xs font-extrabold ${
                        settings.animationSpeed === opt.value
                          ? 'btn-bevel-emerald'
                          : 'btn-bevel-parchment'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[11px] text-[#6e563a]">
                  Berlaku untuk lompatan pion, lemparan dadu, dan animasi uang terbang.
                </p>
              </div>
            </>
          )}

          {activeTab === 'audio' && (
            <>
              <div className="space-y-3">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#5c4835]">
                  Efek Suara (Web Audio)
                </div>

                <div className="rounded-lg border border-[#c8b288] bg-[#fbf7ef] p-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      {settings.isMuted || settings.volume === 0 ? (
                        <VolumeX
                          className="h-4 w-4 text-[#9e1b22]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Volume2
                          className="h-4 w-4 text-[#1b5e3f]"
                          aria-hidden="true"
                        />
                      )}
                      <span className="text-xs font-extrabold text-[#2c2219]">
                        {settings.isMuted ? 'Suara Dibisukan' : 'Efek Suara Aktif'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const nextMuted = !settings.isMuted;
                        onChange({ isMuted: nextMuted });
                        if (!nextMuted && settings.volume > 0) {
                          window.setTimeout(() => playTick(), 20);
                        }
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                        settings.isMuted
                          ? 'btn-bevel-crimson'
                          : 'btn-bevel-emerald'
                      }`}
                    >
                      {settings.isMuted ? 'Aktifkan' : 'Bisukan'}
                    </button>
                  </div>

                  <div className="mt-3.5">
                    <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-[#5c4835]">
                      <span>Volume Efek Suara</span>
                      <span className="font-extrabold text-[#2c2219] tabular-nums">
                        {settings.isMuted ? 0 : settings.volume}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={settings.isMuted ? 0 : settings.volume}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onChange({
                          volume: val,
                          isMuted: val === 0,
                        });
                      }}
                      onPointerUp={() => playTick()}
                      onKeyUp={() => playTick()}
                      aria-label="Volume efek suara"
                      className="h-2 w-full cursor-pointer accent-[#1b5e3f]"
                    />
                  </div>
                </div>

                {/* Relaxed Procedural Tabletop BGM Card */}
                <div className="rounded-lg border border-[#c8b288] bg-[#fbf7ef] p-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Music
                        className={`h-4 w-4 ${
                          settings.bgmEnabled ? 'text-[#1b5e3f]' : 'text-[#8c7a62]'
                        }`}
                        aria-hidden="true"
                      />
                      <div>
                        <div className="text-xs font-extrabold text-[#2c2219]">
                          Musik Latar (BGM) Santai
                        </div>
                        <div className="text-[11px] text-[#6e563a]">
                          Melodi pelog lembut bergaya tabletop lounge
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onChange({ bgmEnabled: !settings.bgmEnabled })
                      }
                      className={`rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                        settings.bgmEnabled
                          ? 'btn-bevel-emerald'
                          : 'btn-bevel-parchment'
                      }`}
                    >
                      {settings.bgmEnabled ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </div>

                  <div className="mt-3.5">
                    <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-[#5c4835]">
                      <span>Volume Musik Latar</span>
                      <span className="font-extrabold text-[#2c2219] tabular-nums">
                        {settings.bgmEnabled ? settings.bgmVolume : 0}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={settings.bgmEnabled ? settings.bgmVolume : 0}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onChange({
                          bgmVolume: val,
                          bgmEnabled: val > 0,
                        });
                      }}
                      aria-label="Volume musik latar"
                      className="h-2 w-full cursor-pointer accent-[#b89146]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#5c4835]">
                  Timer Auto-Roll Giliran Pemain
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {autoRollOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChange({ autoRollSeconds: opt.value })}
                      className={`rounded-lg px-2.5 py-2 text-xs font-extrabold tabular-nums ${
                        settings.autoRollSeconds === opt.value
                          ? 'btn-bevel-emerald'
                          : 'btn-bevel-parchment'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[11px] text-[#6e563a]">
                  Otomatis melempar dadu jika pemain tidak menekan tombol sebelum waktu habis.
                </p>
              </div>

              {/* PC Keyboard Shortcuts Legend */}
              <div className="rounded-lg border border-[#c8b288] bg-[#fbf7ef] p-3">
                <div className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#5c4835]">
                  <Keyboard className="h-3.5 w-3.5 text-[#8c6d32]" aria-hidden="true" />
                  Pintasan Keyboard (PC)
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  {[
                    { key: 'Spasi', label: 'Lempar Dadu' },
                    { key: 'R', label: 'Reset Kamera' },
                    { key: 'T', label: 'Top View' },
                    { key: 'M', label: 'Menu Jeda / Lanjut' },
                    { key: 'B', label: 'Buku Kas' },
                    { key: 'C', label: 'Obrolan Meja' },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between rounded border border-[#d8c8aa] bg-[#f4ecdc] px-2 py-1"
                    >
                      <span className="font-semibold text-[#433425]">
                        {item.label}
                      </span>
                      <kbd className="rounded border border-[#b89146] bg-white px-1.5 py-0.2 font-sans text-[10px] font-extrabold text-[#2c2219]">
                        {item.key}
                      </kbd>
                    </div>
                  ))}
                </div>
                <p className="mt-1.5 text-[10px] text-[#6e563a]">
                  Otomatis nonaktif saat mengetik di kolom teks.
                </p>
              </div>
            </>
          )}
        </div>

        {/* Footer with Reset & Done */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t-2 border-[#b89146]/60 bg-[#efe5d1] px-5 py-3">
          <button
            type="button"
            onClick={onReset}
            className="btn-bevel-parchment flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset ke Pengaturan Awal
          </button>

          <button
            type="button"
            onClick={onClose}
            className="btn-bevel-emerald rounded-lg px-5 py-2 text-xs font-extrabold tracking-wide"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
