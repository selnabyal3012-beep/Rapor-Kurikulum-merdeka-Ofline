import React, { useEffect, useState } from 'react';
import {
  X,
  Printer,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  School,
  User,
  Award,
  Layers,
  ZoomIn,
  ZoomOut,
  Maximize2,
  CheckCircle2
} from 'lucide-react';
import { useApp, PAPER_SIZE_MAP, getReportFontCssStack } from '../../context/AppContext';
import { ReportCoverPage } from '../common/ReportCoverPage';
import { ReportSchoolIdentityPage } from '../common/ReportSchoolIdentityPage';
import { ReportStudentIdentityPage } from '../common/ReportStudentIdentityPage';
import { getFaseFromKelas, PaperSize } from '../../types';
import {
  generateReportDescriptionFromTP,
  getCapaianFromScore,
  getPredikatFromScore,
  matchesCanonicalSubject,
  calculateKurikulumMerdekaScores,
  hasKurikulumMerdekaInputs,
  getMatchedTpsForSubjectAndStudent,
  resolveLingkupMateriTitles,
  formatStudentCallName,
  hasLegacyGenericDescription
} from '../../utils/tpDescriptionHelper';
import {
  matchesStudentScore,
  matchesStudentRecord,
  findBestMatchingScore
} from '../../utils/studentSyncHelper';
import { triggerSafePrint } from '../../utils/printHelper';
import { AVAILABLE_FONTS, AVAILABLE_SIZES } from '../common/PrintTypographyControl';
import { ReportBottomSection } from '../print/ReportBottomSection';
import {
  ReportAcademicHeaderAndScores,
  ReportExtracurricularTable,
  splitAcademicScoresForPages
} from '../print/ReportAcademicTables';

interface ReportPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetStudentId?: string | null;
}

export const ReportPreviewModal: React.FC<ReportPreviewModalProps> = ({
  isOpen,
  onClose,
  targetStudentId
}) => {
  const {
    db,
    selectedKelas,
    selectedSemester,
    printTargetStudentId,
    setPrintTargetStudentId,
    showSaveNotification,
    printFontFamily,
    setPrintFontFamily,
    printFontSize,
    setPrintFontSize,
    printLineHeight,
    printLogoScale,
    setPrintLogoScale,
    paperSize,
    setPaperSize,
    paperOrientation,
    setPaperOrientation,
    paperMargins,
    setPaperMargins,
    printScale,
    setPrintScale,
    paperWidthPercent,
    setPaperWidthPercent,
    printShowEkskul,
    setPrintShowEkskul,
    printShowMapelPilihan,
    setPrintShowMapelPilihan
  } = useApp();

  const adjustMargin = (side: 'top' | 'bottom' | 'left' | 'right', delta: number) => {
    const next = Math.max(0, Math.min(60, (paperMargins[side] ?? 0) + delta));
    setPaperMargins({ ...paperMargins, [side]: next });
  };

  const [activeTab, setActiveTab] = useState<'semua' | 'kaver' | 'sekolah' | 'siswa' | 'nilai' | 'ttd' | 'p5'>('semua');
  const [zoomLevel, setZoomLevel] = useState<number>(100);

  const paperSpec = PAPER_SIZE_MAP[paperSize] || PAPER_SIZE_MAP.F4;
  const finalPageCssSize =
    paperOrientation === 'landscape'
      ? `${paperSpec.heightMm}mm ${paperSpec.widthMm}mm`
      : `${paperSpec.widthMm}mm ${paperSpec.heightMm}mm`;
  const reportFontCss = getReportFontCssStack(printFontFamily);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const siswaKelas = db.siswa.filter((s) => s.kelas === selectedKelas);
  const effectiveStudentId = targetStudentId || printTargetStudentId || (siswaKelas[0]?.idSiswa ?? null);
  const currentStudent = siswaKelas.find((s) => s.idSiswa === effectiveStudentId) || siswaKelas[0];

  if (!currentStudent) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
        <div className="bg-white rounded-2xl p-8 max-w-md w-full text-center space-y-4">
          <p className="font-bold text-slate-800">Belum ada siswa di kelas {selectedKelas}</p>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 text-white rounded-xl text-xs font-bold"
          >
            Tutup
          </button>
        </div>
      </div>
    );
  }

  // Navigasi siswa
  const currentIdx = siswaKelas.findIndex((s) => s.idSiswa === currentStudent.idSiswa);
  const handlePrevStudent = () => {
    if (currentIdx > 0) {
      setPrintTargetStudentId(siswaKelas[currentIdx - 1].idSiswa);
    }
  };
  const handleNextStudent = () => {
    if (currentIdx < siswaKelas.length - 1) {
      setPrintTargetStudentId(siswaKelas[currentIdx + 1].idSiswa);
    }
  };

  // Nilai akademik siswa
  const studentScores = db.mataPelajaran
    .filter((m) => (printShowMapelPilihan ? true : m.kelompok !== 'Pilihan'))
    .map((m) => {
    const sc = findBestMatchingScore(
      db.nilaiAkademik,
      currentStudent,
      m.mataPelajaran,
      selectedSemester,
      selectedKelas
    );
    const kkm = m.kkm ?? sc?.kkm ?? 75;
    const formatif = sc?.formatif;
    const nilaiPts = sc?.pts;
    const hasKm = Boolean(sc && hasKurikulumMerdekaInputs(sc));
    const matchedTps = getMatchedTpsForSubjectAndStudent(
      m.mataPelajaran,
      selectedKelas,
      db.tujuanPembelajaran,
      currentStudent.agama
    );
    const lmTitles = resolveLingkupMateriTitles(
      db.lingkupMateriTitles,
      selectedKelas,
      m.mataPelajaran,
      currentStudent.agama
    );
    const callName = formatStudentCallName(currentStudent.namaSiswa, currentStudent.bukuInduk?.namaPanggilan);
    const km = hasKm && sc
      ? calculateKurikulumMerdekaScores(
          sc,
          matchedTps,
          m.mataPelajaran,
          lmTitles,
          db.kkmSettings,
          callName,
          kkm
        )
      : null;
    const rawNilaiAkhir = sc ? sc.nilaiAkhir : 0;
    const nilaiAkhir = km && km.nilaiAkhir > 0 ? km.nilaiAkhir : rawNilaiAkhir;
    const livePredikat =
      nilaiAkhir > 0
        ? getPredikatFromScore(nilaiAkhir, db.kkmSettings?.kktpRanges, kkm, db.kkmSettings)
        : '-';
    const liveCapaian =
      nilaiAkhir > 0
        ? getCapaianFromScore(nilaiAkhir, db.kkmSettings?.kktpRanges, kkm, db.kkmSettings)
        : '-';
    const tpResult =
      nilaiAkhir > 0
        ? generateReportDescriptionFromTP(
            m.mataPelajaran,
            selectedKelas,
            nilaiAkhir,
            db.tujuanPembelajaran,
            currentStudent.namaSiswa,
            currentStudent.agama,
            db.kkmSettings,
            currentStudent.bukuInduk?.namaPanggilan,
            kkm
          )
        : null;

    const isManual = Boolean(sc?.isManualDescription);
    const hasStaleDesc =
      !sc?.deskripsiRapor?.trim() ||
      hasLegacyGenericDescription(sc) ||
      (livePredikat !== 'Cukup' &&
        (sc.deskripsiRapor.toLowerCase().includes('penguasaan yang cukup') ||
          (sc.deskripsiTercapai || '').toLowerCase().includes('penguasaan yang cukup'))) ||
      sc.predikat !== livePredikat ||
      sc.kkm !== kkm;

    const deskripsiTercapai = isManual
      ? sc?.deskripsiTercapai || ''
      : km?.deskripsiTercapai ||
        (hasStaleDesc ? tpResult?.deskripsiTercapai : sc?.deskripsiTercapai) ||
        tpResult?.deskripsiTercapai ||
        '';
    const deskripsiPerluPeningkatan = isManual
      ? sc?.deskripsiPerluPeningkatan || ''
      : km?.deskripsiPerluPeningkatan ||
        (hasStaleDesc ? tpResult?.deskripsiPerluPeningkatan : sc?.deskripsiPerluPeningkatan) ||
        tpResult?.deskripsiPerluPeningkatan ||
        '';
    const deskripsiRapor = isManual
      ? sc?.deskripsiRapor?.trim() || tpResult?.deskripsiRapor || '-'
      : km?.deskripsiRapor ||
        (hasStaleDesc ? tpResult?.deskripsiRapor : sc?.deskripsiRapor) ||
        tpResult?.deskripsiRapor ||
        '-';

    return {
      mapel: m,
      score: {
        kkm,
        formatif,
        nilaiPts,
        nilaiAkhir,
        predikat: isManual && sc?.predikat ? sc.predikat : livePredikat,
        capaianKompetensi: isManual && sc?.capaianKompetensi ? sc.capaianKompetensi : liveCapaian,
        deskripsiRapor,
        deskripsiTercapai,
        deskripsiPerluPeningkatan
      }
    };
  });
  const { hasPart2 } = splitAcademicScoresForPages(studentScores);
  const totalPages = hasPart2 ? 6 : 5;

  // Ekstrakurikuler
  const studentEkskul = db.ekstrakurikuler.filter(
    (e) => matchesStudentRecord(e, currentStudent) && e.kelas === selectedKelas && e.semester === selectedSemester
  );

  // Kehadiran
  const studentAtt = db.kehadiran.find(
    (h) => matchesStudentRecord(h, currentStudent) && h.kelas === selectedKelas && h.semester === selectedSemester
  ) || { sakit: 0, izin: 0, alpa: 0 };

  // Catatan wali kelas (berbeda tiap semester)
  const studentNote =
    db.catatanWali.find(
      (c) => matchesStudentRecord(c, currentStudent) && c.kelas === selectedKelas && c.semester === selectedSemester
    )?.catatanWaliKelas || '';

  // Keputusan (khusus Semester 2)
  const studentDecision = db.keputusanSiswa?.find(
    (k) => matchesStudentRecord(k, currentStudent) && k.kelas === selectedKelas && k.semester === selectedSemester
  );

  const waliKelasData = db.kelas.find((k) => k.namaKelas === selectedKelas);
  const waliKelasGuru = {
    namaGuru: db.sekolah.waliKelas || waliKelasData?.waliKelas || 'Selpius Nabyal, S.Pd.Gr',
    nip: db.sekolah.nipWaliKelas || '-'
  };

  const handlePrint = () => {
    triggerSafePrint({
      onFallbackNotify: (msg) => showSaveNotification(msg)
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white overflow-hidden animate-in fade-in duration-200 print:static print:inset-auto print:bg-white print:overflow-visible print:block print:h-auto">
      <style>{`
        @media print {
          @page {
            size: ${finalPageCssSize};
            margin: ${paperMargins.top}mm ${paperMargins.right}mm ${paperMargins.bottom}mm ${paperMargins.left}mm;
          }
          .report-preview-zoom-stage {
            transform: none !important;
            zoom: 1 !important;
            width: 100% !important;
            max-width: 100% !important;
            background: #ffffff !important;
          }
          .print-last-sheet {
            page-break-after: auto !important;
            break-after: auto !important;
          }
        }
      `}</style>
      {/* Top Header Controls (Hidden on Print) */}
      <div className="bg-slate-900 border-b border-slate-800 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg no-print shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-600 rounded-xl text-white shadow-xs">
            <Eye size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-400 bg-indigo-950/80 px-2 py-0.5 rounded-md border border-indigo-500/30">
                PRATINJAU RAPOR RESMI
              </span>
              <span className="text-xs font-mono text-slate-400">
                Kertas: <strong>{paperSize} ({paperOrientation === 'portrait' ? 'Vertikal' : 'Horizontal'})</strong> • Margin:{' '}
                <strong>{paperMargins.top}/{paperMargins.bottom}/{paperMargins.left}/{paperMargins.right}mm</strong> • Zoom:{' '}
                <strong>{zoomLevel}%</strong>
              </span>
            </div>
            <h2 className="text-sm sm:text-base font-black text-white">
              {currentStudent.namaSiswa} ({currentStudent.nisn || '-'})
            </h2>
          </div>
        </div>

        {/* Student Navigator & Switcher */}
        <div className="flex items-center gap-1.5 bg-slate-800/90 p-1 rounded-xl border border-slate-700">
          <button
            onClick={handlePrevStudent}
            disabled={currentIdx <= 0}
            className="p-1.5 hover:bg-slate-700 text-slate-300 disabled:opacity-30 rounded-lg cursor-pointer"
            title="Siswa Sebelumnya"
          >
            <ChevronLeft size={16} />
          </button>
          <select
            value={currentStudent.idSiswa}
            onChange={(e) => setPrintTargetStudentId(e.target.value)}
            className="bg-transparent text-xs font-bold text-amber-300 px-2 py-1 focus:outline-hidden cursor-pointer max-w-[200px] truncate"
          >
            {siswaKelas.map((s, idx) => (
              <option key={s.idSiswa} value={s.idSiswa} className="bg-slate-900 text-white">
                {idx + 1}. {s.namaSiswa}
              </option>
            ))}
          </select>
          <button
            onClick={handleNextStudent}
            disabled={currentIdx >= siswaKelas.length - 1}
            className="p-1.5 hover:bg-slate-700 text-slate-300 disabled:opacity-30 rounded-lg cursor-pointer"
            title="Siswa Berikutnya"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Action Buttons: Kertas, Font, Size, Zoom, Sync, Print, Close */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Paper Size & Vertikal/Horizontal Switcher */}
          <div className="inline-flex items-center bg-slate-800 p-0.5 rounded-lg border border-slate-700 text-xs gap-1">
            <select
              value={paperSize}
              onChange={(e) => setPaperSize(e.target.value as PaperSize)}
              className="bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-bold text-amber-300 focus:outline-hidden cursor-pointer"
              title="Pilih Ukuran Kertas"
            >
              <option value="F4">F4</option>
              <option value="A4">A4</option>
              <option value="Legal">Legal</option>
              <option value="Letter">Letter</option>
            </select>
            <button
              type="button"
              onClick={() => setPaperOrientation('portrait')}
              className={`w-7 h-7 inline-flex items-center justify-center rounded cursor-pointer ${
                paperOrientation === 'portrait'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-700 hover:bg-slate-600 text-slate-300'
              }`}
              title="Bentuk Kertas Vertikal (Portrait)"
              aria-label="Kertas Vertikal"
            >
              <span className="inline-block w-2.5 h-3.5 border-2 border-current rounded-[2px]" />
            </button>
            <button
              type="button"
              onClick={() => setPaperOrientation('landscape')}
              className={`w-7 h-7 inline-flex items-center justify-center rounded cursor-pointer ${
                paperOrientation === 'landscape'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-700 hover:bg-slate-600 text-slate-300'
              }`}
              title="Bentuk Kertas Horizontal (Landscape)"
              aria-label="Kertas Horizontal"
            >
              <span className="inline-block w-3.5 h-2.5 border-2 border-current rounded-[2px]" />
            </button>
          </div>

          {/* Bentuk Huruf (Font Family) */}
          <div className="inline-flex items-center bg-slate-800 px-2 py-0.5 rounded-lg border border-slate-700 text-xs gap-1.5">
            <span className="text-[10px] text-slate-400 font-bold uppercase hidden md:inline">Font:</span>
            <select
              value={printFontFamily}
              onChange={(e) => {
                setPrintFontFamily(e.target.value);
                showSaveNotification(`Bentuk huruf diubah ke ${e.target.value}`);
              }}
              className="bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-bold text-amber-300 focus:outline-hidden cursor-pointer max-w-[130px] truncate"
              style={{ fontFamily: reportFontCss }}
              title="Pilih Bentuk Huruf Cetak Rapor"
            >
              {AVAILABLE_FONTS.map((f) => (
                <option key={f.id} value={f.name} style={{ fontFamily: f.family }} className="bg-slate-900 text-white">
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          {/* Ukuran Huruf (Font Size) */}
          <div className="inline-flex items-center bg-slate-800 px-2 py-0.5 rounded-lg border border-slate-700 text-xs gap-1">
            <span className="text-[10px] text-slate-400 font-bold uppercase hidden md:inline">Size:</span>
            <select
              value={printFontSize}
              onChange={(e) => {
                setPrintFontSize(e.target.value);
                showSaveNotification(`Ukuran huruf diatur ke ${e.target.value}`);
              }}
              className="bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-bold text-blue-300 focus:outline-hidden cursor-pointer"
              title="Pilih Ukuran Huruf Rapor"
            >
              {AVAILABLE_SIZES.map((s) => (
                <option key={s.size} value={s.size} className="bg-slate-900 text-white">
                  {s.size}
                </option>
              ))}
            </select>
            <div className="inline-flex items-center ml-0.5 border-l border-slate-700 pl-1 gap-0.5">
              <button
                type="button"
                onClick={() => {
                  const currentNum = parseFloat(printFontSize) || 11;
                  const step = currentNum > 16 ? 2 : currentNum > 12 ? 1 : 0.5;
                  const nextNum = Math.max(8, Math.round((currentNum - step) * 2) / 2);
                  setPrintFontSize(`${nextNum}pt`);
                }}
                className="px-1.5 py-0.5 hover:bg-slate-700 text-slate-300 rounded text-[10px] font-bold cursor-pointer"
                title="Perkecil Ukuran Huruf"
              >
                Aˇ
              </button>
              <button
                type="button"
                onClick={() => {
                  const currentNum = parseFloat(printFontSize) || 11;
                  const step = currentNum >= 16 ? 2 : currentNum >= 12 ? 1 : 0.5;
                  const nextNum = Math.min(24, Math.round((currentNum + step) * 2) / 2);
                  setPrintFontSize(`${nextNum}pt`);
                }}
                className="px-1.5 py-0.5 bg-blue-600 hover:bg-blue-500 text-white rounded text-[10px] font-black cursor-pointer"
                title="Perbesar Ukuran Huruf (hingga 24pt)"
              >
                A^
              </button>
            </div>
          </div>

          {/* Perkecil / Perbesar Logo di dalam Rapor */}
          <div className="inline-flex items-center bg-slate-800 px-2 py-0.5 rounded-lg border border-slate-700 text-xs gap-1">
            <span className="text-[10px] text-slate-400 font-bold uppercase hidden md:inline">Logo:</span>
            <button
              type="button"
              onClick={() => setPrintLogoScale(Math.max(50, printLogoScale - 10))}
              className="px-1.5 py-0.5 hover:bg-slate-700 text-slate-300 rounded text-[10px] font-bold cursor-pointer"
              title="Perkecil Ukuran Logo Rapor"
            >
              -
            </button>
            <span className="text-[11px] font-mono font-bold text-emerald-300">{printLogoScale}%</span>
            <button
              type="button"
              onClick={() => setPrintLogoScale(Math.min(200, printLogoScale + 10))}
              className="px-1.5 py-0.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[10px] font-black cursor-pointer"
              title="Perbesar Ukuran Logo Rapor"
            >
              +
            </button>
          </div>

          {/* Lebar & Besar / Kecil Kertas */}
          <div className="inline-flex items-center bg-slate-800 px-2 py-0.5 rounded-lg border border-cyan-600/60 text-xs gap-1">
            <span className="text-[10px] text-cyan-300 font-bold hidden md:inline">Lebar:</span>
            <button
              type="button"
              onClick={() => setPaperWidthPercent(Math.max(70, paperWidthPercent - 5))}
              className="px-1.5 py-0.5 hover:bg-slate-700 text-slate-200 rounded text-[10px] font-bold cursor-pointer"
              title="Perkecil Lebar Kertas (-5%)"
            >
              -
            </button>
            <span className="text-[11px] font-mono font-bold text-cyan-300">{paperWidthPercent}%</span>
            <button
              type="button"
              onClick={() => setPaperWidthPercent(Math.min(160, paperWidthPercent + 5))}
              className="px-1.5 py-0.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-[10px] font-black cursor-pointer"
              title="Perbesar Lebar Kertas (+5%)"
            >
              +
            </button>
          </div>

          <div className="inline-flex items-center bg-slate-800 px-2 py-0.5 rounded-lg border border-slate-700 text-xs gap-1">
            <span className="text-[10px] text-amber-300 font-bold hidden md:inline">Skala:</span>
            <button
              type="button"
              onClick={() => setPrintScale(Math.max(60, printScale - 5))}
              className="px-1.5 py-0.5 hover:bg-slate-700 text-slate-200 rounded text-[10px] font-bold cursor-pointer"
              title="Perkecil Ukuran Kertas (-5%)"
            >
              -
            </button>
            <span className="text-[11px] font-mono font-bold text-amber-300">{printScale}%</span>
            <button
              type="button"
              onClick={() => setPrintScale(Math.min(160, printScale + 5))}
              className="px-1.5 py-0.5 bg-amber-600 hover:bg-amber-500 text-white rounded text-[10px] font-black cursor-pointer"
              title="Perbesar Ukuran Kertas (+5%)"
            >
              +
            </button>
          </div>

          <div className="inline-flex items-center bg-slate-800 px-1.5 py-0.5 rounded-lg border border-slate-700 text-[10px] gap-1">
            {(
              [
                { side: 'left', short: 'Ki', title: 'Samping Kiri' },
                { side: 'right', short: 'Ka', title: 'Samping Kanan' },
                { side: 'top', short: 'At', title: 'Atas' },
                { side: 'bottom', short: 'Bw', title: 'Bawah' }
              ] as const
            ).map(({ side, short, title }) => (
              <div key={side} className="inline-flex items-center gap-0.5 bg-slate-900 px-1 py-0.5 rounded border border-slate-700">
                <span className="text-slate-400 font-bold" title={title}>{short}</span>
                <button
                  type="button"
                  onClick={() => adjustMargin(side, -2)}
                  className="px-1 hover:bg-slate-700 text-slate-200 rounded font-black cursor-pointer"
                  title={`Perkecil ${title}`}
                >
                  -
                </button>
                <span className="font-mono text-indigo-300 font-bold">{paperMargins[side]}</span>
                <button
                  type="button"
                  onClick={() => adjustMargin(side, 2)}
                  className="px-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded font-black cursor-pointer"
                  title={`Perbesar ${title}`}
                >
                  +
                </button>
              </div>
            ))}
          </div>

          {/* Zoom controls */}
          <div className="inline-flex items-center bg-slate-800 p-0.5 rounded-lg border border-slate-700 text-xs text-slate-300">
            <button
              onClick={() => setZoomLevel((z) => Math.max(60, z - 10))}
              className="p-1 hover:text-white rounded cursor-pointer"
              title="Perkecil Tampilan"
            >
              <ZoomOut size={14} />
            </button>
            <span className="px-1.5 text-[11px] font-mono">{zoomLevel}%</span>
            <button
              onClick={() => setZoomLevel((z) => Math.min(140, z + 10))}
              className="p-1 hover:text-white rounded cursor-pointer"
              title="Perbesar Tampilan"
            >
              <ZoomIn size={14} />
            </button>
          </div>

          {/* Toggle Show/Hide Mapel Pilihan */}
          <button
            type="button"
            onClick={() => setPrintShowMapelPilihan(!printShowMapelPilihan)}
            className={`h-7 px-2 inline-flex items-center gap-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
              printShowMapelPilihan
                ? 'bg-slate-800 hover:bg-slate-700 text-sky-300 border-sky-500/40'
                : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border-amber-400/50'
            }`}
            title={printShowMapelPilihan ? 'Sembunyikan Mata Pelajaran Pilihan' : 'Tampilkan Mata Pelajaran Pilihan'}
          >
            {printShowMapelPilihan ? <Eye size={12} /> : <EyeOff size={12} />}
            <span>{printShowMapelPilihan ? 'Sembunyikan Mapel Pilihan' : 'Tampilkan Mapel Pilihan'}</span>
          </button>

          {/* Toggle Show/Hide Ekstrakurikuler */}
          <button
            type="button"
            onClick={() => setPrintShowEkskul(!printShowEkskul)}
            className={`h-7 px-2 inline-flex items-center gap-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
              printShowEkskul
                ? 'bg-slate-800 hover:bg-slate-700 text-emerald-300 border-emerald-500/40'
                : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border-amber-400/50'
            }`}
            title={printShowEkskul ? 'Sembunyikan tabel Ekstrakurikuler' : 'Tampilkan tabel Ekstrakurikuler'}
          >
            {printShowEkskul ? <Eye size={12} /> : <EyeOff size={12} />}
            <span>{printShowEkskul ? 'Sembunyikan Ekskul' : 'Tampilkan Ekskul'}</span>
          </button>

          {/* Print Button */}
          <button
            type="button"
            onClick={handlePrint}
            className="h-7 px-2.5 inline-flex items-center gap-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-lg text-xs font-extrabold shadow-xs cursor-pointer transition-all ring-1 ring-emerald-400/40"
            title="Cetak Sekarang (Printer / PDF)"
            aria-label="Cetak Sekarang"
          >
            <Printer size={14} className="text-amber-300" />
            <span>Cetak</span>
          </button>

          {/* Close Modal */}
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl border border-slate-700 transition-colors cursor-pointer"
            title="Tutup Pratinjau (ESC)"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Secondary Bar: Tab Switcher Halaman Rapor */}
      <div className="bg-slate-900/90 border-b border-slate-800 px-4 py-2 flex flex-wrap items-center justify-between gap-2 no-print shrink-0">
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
          <span className="text-slate-400 mr-1 text-[11px]">Pilih Lembar:</span>
          <button
            onClick={() => setActiveTab('semua')}
            className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
              activeTab === 'semua'
                ? 'bg-slate-100 text-slate-900 shadow-xs'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            📑 Semua Halaman
          </button>
          <button
            onClick={() => setActiveTab('kaver')}
            className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
              activeTab === 'kaver'
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            📘 Hal 1 (Kaver)
          </button>
          <button
            onClick={() => setActiveTab('sekolah')}
            className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
              activeTab === 'sekolah'
                ? 'bg-cyan-500 text-slate-950 shadow-xs'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            🏫 Hal 2 (Sekolah)
          </button>
          <button
            onClick={() => setActiveTab('siswa')}
            className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
              activeTab === 'siswa'
                ? 'bg-purple-500 text-white shadow-xs'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            👤 Hal 3 (Biodata)
          </button>
          <button
            onClick={() => setActiveTab('nilai')}
            className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
              activeTab === 'nilai'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            📄 {hasPart2 ? 'Hal 4-5 (Nilai)' : 'Hal 4 (Nilai)'}
          </button>
          <button
            onClick={() => setActiveTab('ttd')}
            className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
              activeTab === 'ttd'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            📝 {hasPart2 ? 'Hal 6 (Ekskul & TTD)' : 'Hal 5 (Ekskul & TTD)'}
          </button>
        </div>

        <div className="text-[11px] text-slate-400">
          Gunakan mouse scroll untuk melihat lembar rapor ke bawah
        </div>
      </div>

      {/* Main Preview Scroll Area */}
      <div className="flex-1 overflow-auto p-3 sm:p-6 bg-white print:p-0 print:overflow-visible print:bg-white print:block flex justify-center">
        <div
          className={`report-preview-zoom-stage space-y-6 transition-transform origin-top w-fit min-w-0 bg-white ${
            paperOrientation === 'landscape'
              ? 'report-paper-sheet--landscape'
              : 'report-paper-sheet--portrait'
          } print:max-w-none print:w-full print:space-y-0`}
          style={{
            transform: `scale(${zoomLevel / 100})`,
            transformOrigin: 'top center',
            ['--screen-paper-zoom' as string]: '1'
          }}
        >
          {/* HAL 1: KAVER */}
          {(activeTab === 'semua' || activeTab === 'kaver') && (
            <div className={`report-typography-scope report-paper-sheet bg-white border border-slate-200 shadow-2xs overflow-hidden print:border-none print:shadow-none print:p-0 print-page-break print:m-0 mx-auto ${activeTab === 'kaver' ? 'print-last-sheet' : ''}`}>
              <ReportCoverPage sekolah={db.sekolah} student={currentStudent} paperSize={paperSize} paperOrientation={paperOrientation} fontFamily={printFontFamily} fontSize={printFontSize} />
            </div>
          )}

          {/* HAL 2: SEKOLAH */}
          {(activeTab === 'semua' || activeTab === 'sekolah') && (
            <div className={`report-typography-scope report-paper-sheet bg-white border border-slate-200 shadow-2xs overflow-hidden print:border-none print:shadow-none print:p-0 print-page-break print:m-0 mx-auto ${activeTab === 'sekolah' ? 'print-last-sheet' : ''}`}>
              <ReportSchoolIdentityPage sekolah={db.sekolah} paperSize={paperSize} paperOrientation={paperOrientation} fontFamily={printFontFamily} fontSize={printFontSize} />
            </div>
          )}

          {/* HAL 3: SISWA */}
          {(activeTab === 'semua' || activeTab === 'siswa') && (
            <div className={`report-typography-scope report-paper-sheet bg-white border border-slate-200 shadow-2xs overflow-hidden print:border-none print:shadow-none print:p-0 print-page-break print:m-0 mx-auto ${activeTab === 'siswa' ? 'print-last-sheet' : ''}`}>
              <ReportStudentIdentityPage sekolah={db.sekolah} student={currentStudent} paperSize={paperSize} paperOrientation={paperOrientation} fontFamily={printFontFamily} fontSize={printFontSize} />
            </div>
          )}

          {/* HAL 4: LEMBAR NILAI (BAGIAN 1) */}
          {(activeTab === 'semua' || activeTab === 'nilai') && (
            <div
              className="report-typography-scope report-paper-sheet bg-white border border-slate-200 shadow-2xs overflow-hidden print:border-none print:shadow-none print:p-0 print:m-0 print-page-break text-slate-900"
              style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
            >
              <ReportAcademicHeaderAndScores
                student={currentStudent}
                sekolah={db.sekolah}
                selectedKelas={selectedKelas}
                selectedFase={getFaseFromKelas(selectedKelas)}
                semester={selectedSemester}
                studentScores={studentScores}
                pagePart={hasPart2 ? 'part1' : 'all'}
              />
              <div className="pt-3 border-t border-slate-300 flex justify-between text-[10px] text-slate-500 font-mono mt-4 no-print">
                <span>Rapor Peserta Didik • {currentStudent.namaSiswa}</span>
                <span>Halaman 4 dari {totalPages}</span>
              </div>
            </div>
          )}

          {/* HAL 5: LANJUTAN LEMBAR NILAI (BAGIAN 2 + MUATAN LOKAL) */}
          {(activeTab === 'semua' || activeTab === 'nilai') && hasPart2 && (
            <div
              className="report-typography-scope report-paper-sheet bg-white border border-slate-200 shadow-2xs overflow-hidden print:border-none print:shadow-none print:p-0 print:m-0 print-page-break text-slate-900"
              style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
            >
              <ReportAcademicHeaderAndScores
                student={currentStudent}
                sekolah={db.sekolah}
                selectedKelas={selectedKelas}
                selectedFase={getFaseFromKelas(selectedKelas)}
                semester={selectedSemester}
                studentScores={studentScores}
                pagePart="part2"
              />
              <div className="pt-3 border-t border-slate-300 flex justify-between text-[10px] text-slate-500 font-mono mt-4 no-print">
                <span>Rapor Peserta Didik • {currentStudent.namaSiswa}</span>
                <span>Halaman 5 dari {totalPages}</span>
              </div>
            </div>
          )}

          {/* HAL 6: EKSTRAKURIKULER, KETIDAKHADIRAN, KEPUTUSAN (SEM 2) & TTD */}
          {(activeTab === 'semua' || activeTab === 'ttd') && (
            <div
              className="report-typography-scope report-paper-sheet bg-white border border-slate-200 shadow-2xs overflow-hidden print:border-none print:shadow-none print:p-0 print:m-0 print-last-sheet text-slate-900"
              style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
            >
              {printShowEkskul && (
                <ReportExtracurricularTable studentEkskul={studentEkskul} minRows={5} />
              )}

              {/* Catatan Wali Kelas, Ketidakhadiran, Keputusan (Semester 2) & Tanda Tangan */}
              <ReportBottomSection
                semester={selectedSemester}
                student={currentStudent}
                selectedKelas={selectedKelas}
                sekolah={db.sekolah}
                waliKelasGuru={waliKelasGuru}
                catatanWaliKelas={studentNote}
                kehadiran={studentAtt}
                keputusan={studentDecision}
              />

              <div className="pt-4 border-t border-slate-300 flex justify-between text-[10px] text-slate-500 font-mono mt-6 no-print">
                <span>Rapor Peserta Didik • {currentStudent.namaSiswa}</span>
                <span>Halaman {totalPages} dari {totalPages}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
