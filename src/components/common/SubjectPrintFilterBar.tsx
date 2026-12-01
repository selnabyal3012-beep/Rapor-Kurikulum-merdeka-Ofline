import React, { useState } from 'react';
import {
  CheckSquare,
  Square,
  Filter,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface SubjectPrintFilterBarProps {
  className?: string;
  compact?: boolean;
}

export const SubjectPrintFilterBar: React.FC<SubjectPrintFilterBarProps> = ({
  className = '',
  compact = true
}) => {
  const {
    db,
    toggleMapelForPrint,
    setMapelPrintPreset,
    isMapelActiveForPrint,
    printableMataPelajaran
  } = useApp();

  const [isOpen, setIsOpen] = useState(!compact);
  const [isHidden, setIsHidden] = useState(false);

  const totalMapel = db.mataPelajaran.length;
  const activeCount = printableMataPelajaran.length;

  const wajibCount = db.mataPelajaran.filter((m) => m.kelompok === 'Wajib').length;
  const activePilihanCount = printableMataPelajaran.filter((m) => m.kelompok === 'Pilihan').length;
  const activeMulokCount = printableMataPelajaran.filter((m) => m.kelompok === 'Muatan Lokal').length;

  if (isHidden) {
    return (
      <div className={`flex items-center justify-end no-print ${className}`}>
        <button
          type="button"
          onClick={() => setIsHidden(false)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-[11px] font-bold shadow-2xs cursor-pointer transition-colors"
          title="Tampilkan Filter Mata Pelajaran"
        >
          <Eye size={12} />
          <span>Filter Mapel ({activeCount}/{totalMapel})</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className={`bg-gradient-to-r from-blue-50/90 via-white to-indigo-50/80 border border-blue-200 rounded-xl px-3 py-2 shadow-xs no-print transition-all ${className}`}
    >
      {/* Baris Tunggal Ramping: Judul Ringkas + Preset Cepat + Toggle Checklist + Sembunyikan */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-black text-slate-800 uppercase tracking-tight mr-0.5">
            <Filter size={12} className="text-blue-600" />
            <span>Mapel Rapor:</span>
          </span>

          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-blue-100 text-blue-800 border border-blue-200">
            {activeCount}/{totalMapel}
          </span>

          <div className="h-4 w-px bg-slate-200 mx-0.5 hidden sm:block" />

          {/* Preset Cepat Ramping */}
          <button
            type="button"
            onClick={() => setMapelPrintPreset('semua')}
            className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
              activeCount === totalMapel
                ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
            title="Tampilkan semua mata pelajaran"
          >
            Semua ({totalMapel})
          </button>

          <button
            type="button"
            onClick={() => setMapelPrintPreset('wajib_saja')}
            className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
              activeCount === wajibCount && activePilihanCount === 0 && activeMulokCount === 0
                ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-amber-50'
            }`}
            title="Hanya mata pelajaran wajib"
          >
            Wajib ({wajibCount})
          </button>

          <button
            type="button"
            onClick={() => setMapelPrintPreset('wajib_pilihan')}
            className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
              activePilihanCount > 0 && activeMulokCount === 0
                ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-purple-50'
            }`}
            title="Wajib + Bahasa Inggris (Pilihan)"
          >
            + B.Inggris
          </button>

          <button
            type="button"
            onClick={() => setMapelPrintPreset('wajib_mulok')}
            className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
              activeMulokCount > 0 && activePilihanCount === 0
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50'
            }`}
            title="Wajib + Muatan Lokal (Papua)"
          >
            + Mulok
          </button>
        </div>

        {/* Tombol Ramping Kanan: Pilih Satuan + Reset + Sembunyikan */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            className={`h-7 px-2 inline-flex items-center gap-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
              isOpen
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
            title={isOpen ? 'Tutup daftar centang mapel' : 'Pilih mata pelajaran satu per satu'}
          >
            <span>{isOpen ? 'Tutup' : 'Pilih Mapel'}</span>
            {isOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>

          <button
            type="button"
            onClick={() => setMapelPrintPreset('semua')}
            title="Reset: Aktifkan semua mata pelajaran"
            aria-label="Reset Semua Mata Pelajaran"
            className="w-7 h-7 inline-flex items-center justify-center rounded-lg bg-white text-slate-600 hover:text-blue-700 hover:bg-blue-50 border border-slate-200 transition-colors cursor-pointer"
          >
            <RotateCcw size={12} />
          </button>

          <button
            type="button"
            onClick={() => setIsHidden(true)}
            title="Sembunyikan panel filter mapel"
            aria-label="Sembunyikan Filter Mapel"
            className="w-7 h-7 inline-flex items-center justify-center rounded-lg bg-white text-slate-500 hover:text-slate-800 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
          >
            <EyeOff size={12} />
          </button>
        </div>
      </div>

      {/* Daftar Checklist Ramping (Hanya muncul saat tombol "Pilih Mapel" diklik) */}
      {isOpen && (
        <div className="mt-2 pt-2 border-t border-blue-100 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-1.5">
          {db.mataPelajaran.map((m, idx) => {
            const isActive = isMapelActiveForPrint(m.mataPelajaran);
            const isPilihan = m.kelompok === 'Pilihan';
            const isMulok = m.kelompok === 'Muatan Lokal';

            return (
              <button
                key={m.kode || m.mataPelajaran || idx}
                type="button"
                onClick={() => toggleMapelForPrint(m.mataPelajaran)}
                className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-left border transition-colors cursor-pointer ${
                  isActive
                    ? isPilihan
                      ? 'bg-purple-50 border-purple-300 text-purple-950 hover:bg-purple-100'
                      : isMulok
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950 hover:bg-emerald-100'
                      : 'bg-blue-50 border-blue-200 text-slate-900 hover:bg-blue-100'
                    : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100 line-through opacity-70'
                }`}
                title={`${m.mataPelajaran} (${m.kelompok}) — Klik untuk ${isActive ? 'sembunyikan' : 'tampilkan'}`}
              >
                <span className="shrink-0">
                  {isActive ? (
                    <CheckSquare
                      size={13}
                      className={
                        isPilihan
                          ? 'text-purple-600'
                          : isMulok
                          ? 'text-emerald-600'
                          : 'text-blue-600'
                      }
                    />
                  ) : (
                    <Square size={13} className="text-slate-400" />
                  )}
                </span>
                <span className="text-[11px] font-bold truncate flex-1">{m.mataPelajaran}</span>
                <span
                  className={`text-[9px] font-extrabold px-1 py-0.2 rounded shrink-0 ${
                    isPilihan
                      ? 'bg-purple-200 text-purple-900'
                      : isMulok
                      ? 'bg-emerald-200 text-emerald-900'
                      : 'bg-blue-200/80 text-blue-900'
                  }`}
                >
                  {isMulok ? 'Mulok' : m.kelompok}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
