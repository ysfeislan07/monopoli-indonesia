import {
  ArrowLeftRight,
  BookOpen,
  Building2,
  Check,
  Clock,
  Crown,
  Dices,
  Gavel,
  KeyRound,
  Lock,
  ScrollText,
  Trophy,
} from 'lucide-react';
import { useState } from 'react';

interface RulesModalProps {
  onAccept: () => void;
}

type RuleCategory = 'all' | 'basic' | 'property' | 'strategy' | 'win';

interface RuleSection {
  id: string;
  category: Exclude<RuleCategory, 'all'>;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  items: { label: string; detail: string }[];
}

const RULE_SECTIONS: RuleSection[] = [
  {
    id: 'board-turn',
    category: 'basic',
    title: '1. Papan, Modal Awal & Alur Giliran',
    icon: Dices,
    items: [
      {
        label: 'Papan 40 Petak Nusantara',
        detail:
          'Berisi kota khas Indonesia dari Sabang sampai IKN Nusantara, 4 Transportasi (Stasiun/Bandara/Pelabuhan), 2 Utilitas (PLN & PDAM), Pajak Penghasilan, Pajak Barang Mewah, Dana Umum, Kesempatan, serta 4 sudut (MULAI, PENJARA, PARKIR BEBAS, MASUK PENJARA).',
      },
      {
        label: 'Mode Permainan, Level Bot AI & Bidak 3D',
        detail:
          'Bermain untuk 2–4 pemain dalam mode Vs Bot AI (pilih level Santai, Normal, atau Strategis) atau Pass & Play. Tiap pemain dapat mengatur nama, warna, uang awal (bawaan Rp1.500.000), dan bentuk Bidak 3D Nusantara (Monas, Gunungan, Candi, atau Phinisi).',
      },
      {
        label: 'Bonus Petak MULAI',
        detail:
          'Setiap melewati atau berhenti di petak MULAI (termasuk efek kartu maju ke MULAI), pemain otomatis menerima bonus Rp200.000.',
      },
      {
        label: 'Aturan Dadu Double & Auto-Advance',
        detail:
          'Jika 2 dadu kembar (Double), pemain mendapat giliran lempar dadu lagi. Namun jika mendapat 3× Double berturut-turut, pemain langsung masuk Penjara. Setelah semua aksi selesai, giliran otomatis berpindah (~0,8 detik).',
      },
    ],
  },
  {
    id: 'timers-pause',
    category: 'basic',
    title: '2. Sistem Timer Otomatis & Menu Jeda',
    icon: Clock,
    items: [
      {
        label: 'Timer Auto-Roll Giliran',
        detail:
          'Saat giliran pemain manusia dimulai, hitung mundur berjalan (bawaan 10 detik; dapat diatur ke 5s, 10s, 15s, atau Nonaktif di layar Setup sebelum mulai). Jika waktu habis, sistem otomatis melempar dadu.',
      },
      {
        label: 'Countdown 10 Detik pada Modal Aksi',
        detail:
          'Modal Beli Properti (otomatis Lewati → Lelang saat 0s), Kelola Properti Sendiri (otomatis Lanjutkan saat 0s), Tagihan Sewa (otomatis Bayar Sekarang jika saldo cukup, atau Bayar Nanti jika kurang), dan Kartu Kesempatan/Dana Umum (otomatis lanjut saat 0s) masing-masing memiliki batas waktu 10 detik.',
      },
      {
        label: 'Tetap Berjalan di Background Tab',
        detail:
          'Jam pertandingan dan seluruh timer tetap berjalan akurat meskipun Anda berpindah tab Chrome.',
      },
      {
        label: 'Menu Jeda Kiri Atas (Maks. 30 Detik)',
        detail:
          'Tombol Menu di kiri atas langsung menjeda seluruh timer, dadu, AI, dan jam pertandingan maksimal 30 detik. Di dalamnya tersedia Resume, Pengaturan, serta Quit & Save Game.',
      },
    ],
  },
  {
    id: 'buy-auction-rent',
    category: 'property',
    title: '3. Beli Properti, Lelang Cepat, Sewa & Hutang',
    icon: Gavel,
    items: [
      {
        label: 'Beli Properti & Lelang Cepat 10 Detik',
        detail:
          'Mendarat di kota/transportasi/utilitas kosong memunculkan Sertifikat Hak Milik. Jika ditekan Lewati atau waktu 10 detik habis, Lelang Cepat otomatis dimulai dari Rp10.000 (10 detik, reset ke 5 detik setiap bid baru; tombol +Rp10.000 / +Rp50.000; Bot AI ikut menawar secara wajar).',
      },
      {
        label: 'Tarif Sewa Kota & Bonus Monopoli 2×',
        detail:
          'Berhenti di properti milik lawan wajib membayar sewa sesuai tingkat bangunan (Tanah Kosong, 1–4 Rumah, atau 1 Hotel). Jika pemilik menguasai 1 grup warna lengkap tanpa ada yang digadai, sewa tanah kosong otomatis berlipat 2× (MONOPOLI 2×).',
      },
      {
        label: 'Sewa Transportasi & Utilitas',
        detail:
          'Transportasi: Rp25.000 (1 unit), Rp50.000 (2 unit), Rp100.000 (3 unit), atau Rp200.000 (4 unit aktif). Utilitas PLN/PDAM: 4× angka dadu × Rp1.000 (1 unit) atau 10× angka dadu × Rp1.000 (2 unit aktif).',
      },
      {
        label: 'Bayar Nanti & Perlindungan Darurat Kas',
        detail:
          'Saat ditagih sewa, pemain dapat memilih Bayar Nanti ke Daftar Hutang. Jika saldo tidak cukup membayar tagihan Bank (Pajak/Kartu) namun masih punya properti, modal Perlindungan Darurat muncul selama 15 detik untuk menjual rumah/menggadai aset atau mencatat sisa sebagai Hutang Bank sebelum bangkrut.',
      },
    ],
  },
  {
    id: 'build-mortgage-trade',
    category: 'strategy',
    title: '4. Bangunan, Gadai Properti & Tukar (Trade)',
    icon: Building2,
    items: [
      {
        label: 'Bangun & Jual Rumah / Hotel',
        detail:
          'Bangun 1–4 Rumah lalu upgrade ke 1 Hotel (atau jual kembali bangunan dengan pengembalian 50% harga bangun) hanya dapat dilakukan saat pion Anda berputar dan berhenti kembali di petak kota milik Anda tersebut (bukan langsung setelah membeli). Modal kelola properti akan muncul otomatis saat pion mendarat.',
      },
      {
        label: 'Gadai & Tebus Properti',
        detail:
          'Gadai properti tanpa bangunan ke Bank (menerima 50% harga; sewa Rp0; bertanda DIGADAI) serta Tebus Gadai (55% harga) juga dilakukan saat pion Anda berhenti kembali di petak milik Anda tersebut melalui modal kelola properti.',
      },
      {
        label: 'Negosiasi Tukar Properti (Trade)',
        detail:
          'Gunakan tombol Tukar di kiri bawah (saat giliran Anda sebelum lempar dadu) untuk menukar kombinasi properti tanpa bangunan, uang tunai, dan Kartu Bebas Penjara dengan pemain lain atau Bot AI.',
      },
    ],
  },
  {
    id: 'jail-tax-cards',
    category: 'strategy',
    title: '5. Penjara, Pajak & Tumpukan Kartu 3D',
    icon: Lock,
    items: [
      {
        label: 'Masuk & Bebas dari Penjara',
        detail:
          'Masuk Penjara terjadi jika mendarat di Masuk Penjara, mendapat kartu Penjara, atau 3× Double. Untuk keluar: gunakan Kartu Bebas Penjara Gratis, bayar tebusan Rp50.000 sebelum lempar dadu, atau coba lempar dadu Double (maksimal 3 giliran; gagal di giliran ke-3 otomatis membayar Rp50.000 dan maju).',
      },
      {
        label: 'Pajak Daerah & Barang Mewah',
        detail:
          'Berhenti di Pajak Penghasilan membayar Rp200.000 dan Pajak Barang Mewah membayar Rp100.000 langsung ke Baki Bank.',
      },
      {
        label: 'Kartu Kesempatan & Dana Umum',
        detail:
          'Kartu teratas diambil dari tumpukan 3D di tengah papan, dibalik, lalu dikembalikan ke paling bawah tumpukan. Termasuk efek uang, pindah posisi, masuk penjara, serta Kartu Bebas Penjara Gratis yang tersimpan di inventaris.',
      },
      {
        label: 'Event Global "Kabar Nusantara" (Opsional)',
        detail:
          'Jika diaktifkan di layar awal, setiap 2 putaran penuh muncul berita nasional sementara selama 2 putaran: Diskon Bangun 25%, Hari Bebas Pajak, Festival Wisata (+25% sewa kota), Stimulus MULAI (+Rp100rb), atau Subsidi Transportasi (-30%).',
      },
    ],
  },
  {
    id: 'win-hud',
    category: 'win',
    title: '6. Syarat Menang, Voting Akhiri & Fitur Meja',
    icon: Trophy,
    items: [
      {
        label: 'Kondisi Berakhirnya Permainan',
        detail:
          'Permainan berakhir jika: (1) Tersisa 1 pemain yang tidak bangkrut, (2) Waktu pertandingan (10–60 menit / custom) habis, (3) Target custom jumlah properti atau uang tunai tercapai, atau (4) Tombol Akhiri disetujui oleh seluruh pemain aktif lewat Voting Persetujuan 15 detik.',
      },
      {
        label: 'Papan Juara & 5 Gelar Khusus',
        detail:
          'Peringkat dihitung dari Total Kekayaan (Uang Tunai + Nilai Properti & Bangunan − Sisa Hutang) serta menganugerahkan gelar: Juragan Tanah, Sultan Dermawan, Pengemplang Handal, Langganan Lapas, dan Raja Kasino / Hoki.',
      },
      {
        label: 'Fitur Pendukung Lengkap',
        detail:
          'Tersedia Auto Pilot cerdas, Buku Kas Keuangan (filter per pemain), Obrolan Meja (Chat), klik Kartu Pemain untuk Ringkasan Aset, Simpan Otomatis & Lanjutkan Permainan, Kamera 3D (Orbit, Top View, Ikuti Pion), serta Pengaturan (Layout panel, Siang/Malam, Kualitas Grafis, Kecepatan 1×/1.5×, SFX & Musik Latar).',
      },
      {
        label: 'Pintasan Keyboard PC & Hall of Fame',
        detail:
          'Di PC gunakan Spasi (Lempar Dadu), R (Reset View), T (Top View), M (Menu Jeda), B (Buku Kas), dan C (Chat) — otomatis nonaktif saat mengetik. Setiap akhir permainan otomatis tercatat ke Hall of Fame lokal (rekor kekayaan tertinggi, jumlah kemenangan & riwayat).',
      },
    ],
  },
];

export function RulesModal({ onAccept }: RulesModalProps) {
  const [category, setCategory] = useState<RuleCategory>('all');

  const tabs: { value: RuleCategory; label: string }[] = [
    { value: 'all', label: 'Semua Aturan' },
    { value: 'basic', label: 'Dasar & Timer' },
    { value: 'property', label: 'Properti & Sewa' },
    { value: 'strategy', label: 'Strategi & Sel' },
    { value: 'win', label: 'Menang & Fitur' },
  ];

  const visibleSections =
    category === 'all'
      ? RULE_SECTIONS
      : RULE_SECTIONS.filter((s) => s.category === category);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#140e0a]/78 p-3 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rules-modal-title"
        className="surface-parchment flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl"
      >
        {/* Classic Tabletop Header */}
        <div className="border-b-2 border-[#b89146] bg-[#153a2a] px-5 py-4 text-[#fffaf0]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-[#d4af37] bg-[#0d261b] text-[#f2d58a]">
              <ScrollText className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#f2d58a]">
                Panduan Resmi Monopoli Indonesia 3D
              </div>
              <h1
                id="rules-modal-title"
                className="font-display text-lg font-black tracking-wider text-[#fffaf0] sm:text-xl"
              >
                PERATURAN PERMAINAN LENGKAP
              </h1>
            </div>
          </div>

          {/* Quick highlights */}
          <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-bold">
            <span className="inline-flex items-center gap-1 rounded border border-[#d4af37]/60 bg-[#0d261b] px-2 py-0.5 text-[#f2d58a]">
              <Crown className="h-3 w-3" aria-hidden="true" />
              Monopoli Grup 2×
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-[#d4af37]/60 bg-[#0d261b] px-2 py-0.5 text-[#f2d58a]">
              <Gavel className="h-3 w-3" aria-hidden="true" />
              Lelang Cepat 10s
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-[#d4af37]/60 bg-[#0d261b] px-2 py-0.5 text-[#f2d58a]">
              <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
              Gadai &amp; Tukar
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-[#d4af37]/60 bg-[#0d261b] px-2 py-0.5 text-[#f2d58a]">
              <KeyRound className="h-3 w-3" aria-hidden="true" />
              Kartu Bebas Sel
            </span>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-[#c8b288] bg-[#efe5d1] px-4 py-2.5">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setCategory(tab.value)}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold ${
                category === tab.value
                  ? 'btn-bevel-brass'
                  : 'btn-bevel-parchment opacity-85 hover:opacity-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Scrollable Rules Body */}
        <div className="flex-1 space-y-3.5 overflow-y-auto p-4 sm:p-5">
          {visibleSections.map((section) => {
            const Icon = section.icon;
            return (
              <section
                key={section.id}
                className="rounded-lg border-2 border-[#c8b288] bg-[#fbf7ef] p-3.5 shadow-xs"
              >
                <div className="mb-2.5 flex items-center gap-2 border-b border-[#2c2219]/15 pb-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-[#b89146] bg-[#efe5d1] text-[#153a2a]">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <h2 className="font-display text-sm font-black tracking-wide text-[#2c2219]">
                    {section.title}
                  </h2>
                </div>

                <ul className="space-y-2 text-xs leading-relaxed">
                  {section.items.map((item) => (
                    <li
                      key={item.label}
                      className="rounded border border-[#e2d4b7] bg-white/80 px-3 py-2"
                    >
                      <div className="font-extrabold text-[#153a2a]">
                        {item.label}
                      </div>
                      <p className="mt-0.5 text-[#433425]">{item.detail}</p>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        {/* Sticky Footer CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-[#b89146]/70 bg-[#efe5d1] px-5 py-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#5c4835]">
            <BookOpen className="h-3.5 w-3.5 text-[#153a2a]" aria-hidden="true" />
            <span>Dapat dibaca ulang dari layar Pengaturan Game.</span>
          </div>

          <button
            type="button"
            onClick={onAccept}
            className="btn-bevel-emerald font-display flex w-full items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-black tracking-wider sm:w-auto"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            MENGERTI &amp; LANJUT KE SETTING GAME
          </button>
        </div>
      </div>
    </div>
  );
}
