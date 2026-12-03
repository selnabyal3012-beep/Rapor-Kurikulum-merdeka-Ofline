import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Printer,
  FileText,
  FileCheck2,
  Download,
  Eye,
  Check,
  CheckCircle2,
  Calendar,
  School,
  Search,
  Filter,
  CheckSquare,
  Square,
  Users,
  Compass,
  Layers,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  EyeOff,
  ChevronDown,
  ChevronUp,
  Zap,
  Trash2,
  ArrowUp,
  ArrowDown,
  Image as ImageIcon,
  PanelRightClose,
  PanelRightOpen,
  SlidersHorizontal
} from 'lucide-react';
import { useApp, PAPER_SIZE_MAP, getReportFontCssStack } from '../../context/AppContext';
import { ClassLevel, SemesterType } from '../../types';
import { LogoKabupaten, LogoTutWuriHandayani } from '../common/OfficialLogos';
import { ReportCoverPage, CoverLogoEditorModal } from '../common/ReportCoverPage';
import { ReportSchoolIdentityPage } from '../common/ReportSchoolIdentityPage';
import { ReportStudentIdentityPage } from '../common/ReportStudentIdentityPage';
import { StudentFilterSelect } from '../common/StudentFilterSelect';
import { PrintTypographyControl } from '../common/PrintTypographyControl';
import {
  generateReportDescriptionFromTP,
  getCapaianFromScore,
  getPredikatFromScore,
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
import { ReportBottomSection } from '../print/ReportBottomSection';
import {
  ReportAcademicHeaderAndScores,
  ReportExtracurricularTable,
  splitAcademicScoresForPages
} from '../print/ReportAcademicTables';
import { WordFormattingRibbon, SubjectSortOrder } from '../print/WordFormattingRibbon';

function getNextClass(current: ClassLevel): string {
  switch (current) {
    case 'I': return 'II (Dua)';
    case 'II': return 'III (Tiga)';
    case 'III': return 'IV (Empat)';
    case 'IV': return 'V (Lima)';
    case 'V': return 'VI (Enam)';
    case 'VI': return 'Lulus dari Satuan Pendidikan SD';
    case 'VII': return 'VIII (Delapan)';
    case 'VIII': return 'IX (Sembilan)';
    case 'IX': return 'Lulus dari Satuan Pendidikan SMP';
    case 'X': return 'XI (Sebelas)';
    case 'XI': return 'XII (Dua Belas)';
    case 'XII': return 'Lulus dari Satuan Pendidikan SMA/SMK';
    case 'XIII': return 'Lulus dari Satuan Pendidikan SMK Program 4 Tahun';
    default: return 'Tingkat Berikutnya';
  }
}

function getCurrentClassText(current: ClassLevel): string {
  switch (current) {
    case 'I': return 'I (Satu)';
    case 'II': return 'II (Dua)';
    case 'III': return 'III (Tiga)';
    case 'IV': return 'IV (Empat)';
    case 'V': return 'V (Lima)';
    case 'VI': return 'VI (Enam)';
    case 'VII': return 'VII (Tujuh)';
    case 'VIII': return 'VIII (Delapan)';
    case 'IX': return 'IX (Sembilan)';
    case 'X': return 'X (Sepuluh)';
    case 'XI': return 'XI (Sebelas)';
    case 'XII': return 'XII (Dua Belas)';
    case 'XIII': return 'XIII (Tiga Belas)';
    default: return `${current}`;
  }
}

function getPaperCssSize(pSize?: string, orientation: 'portrait' | 'landscape' = 'portrait'): string {
  const key = (pSize as keyof typeof PAPER_SIZE_MAP) || 'F4';
  const spec = PAPER_SIZE_MAP[key] || PAPER_SIZE_MAP.F4;
  return orientation === 'landscape'
    ? `${spec.heightMm}mm ${spec.widthMm}mm`
    : `${spec.widthMm}mm ${spec.heightMm}mm`;
}

interface PrintReportSectionProps {
  forcedSemester?: 'Ganjil' | 'Genap';
}

export const PrintReportSection: React.FC<PrintReportSectionProps> = ({ forcedSemester }) => {
  const {
    db,
    selectedKelas,
    setSelectedKelas,
    selectedSemester,
    setSelectedSemester,
    selectedFase,
    filteredStudent,
    printTargetStudentId,
    setPrintTargetStudentId,
    setActiveMenu,
    printMode,
    setPrintMode,
    syncAllScoresWithTPDescriptions,
    showSaveNotification,
    openReportPreview,
    printFontFamily,
    printFontSize,
    setPrintFontSize,
    printLineHeight,
    printTextBold,
    printTextItalic,
    printTextAlign,
    printTextUnderline,
    printTextUnderlineStyle,
    printTextStrikethrough,
    printScriptMode,
    printTextCase,
    printTextEffect,
    printTextColor,
    printHighlightColor,
    printTextIndentPx,
    printTableShading,
    printBorderPreset,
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
    printLogoScale,
    setPrintLogoScale,
    printShowEkskul,
    setPrintShowEkskul,
    printShowMapelPilihan,
    setPrintShowMapelPilihan,
    openClearDataModal,
    updateSekolah
  } = useApp();

  const [tempatTanggalInput, setTempatTanggalInput] = useState<string>(
    db.sekolah.tempatTanggalRapor ||
      (db.sekolah.tempatRapor && db.sekolah.tanggalRapor
        ? `${db.sekolah.tempatRapor}, ${db.sekolah.tanggalRapor}`
        : db.sekolah.tanggalRapor || '')
  );
  const [pengesahanOleh, setPengesahanOleh] = useState<string>('Kepala Sekolah');

  useEffect(() => {
    if (db.sekolah.tempatTanggalRapor) {
      setTempatTanggalInput(db.sekolah.tempatTanggalRapor);
    }
  }, [db.sekolah.tempatTanggalRapor]);

  const handleTempatTanggalChange = (val: string) => {
    setTempatTanggalInput(val);
    updateSekolah({
      ...db.sekolah,
      tempatTanggalRapor: val
    });
  };

  const [isTopControlsCollapsed, setIsTopControlsCollapsed] = useState<boolean>(true);
  const [isFullPaperWidth, setIsFullPaperWidth] = useState<boolean>(true);
  const [logoEditorModalOpen, setLogoEditorModalOpen] = useState<boolean>(false);
  const [subjectSortOrder, setSubjectSortOrder] = useState<SubjectSortOrder>('default');
  const [showFormattingMarks, setShowFormattingMarks] = useState<boolean>(false);
  const [isFormatPainterActive, setIsFormatPainterActive] = useState<boolean>(false);
  const formatPainterStyleRef = useRef<{
    fontFamily: string;
    fontSize: string;
    fontWeight: string;
    fontStyle: string;
    textDecorationLine: string;
    color: string;
    backgroundColor: string;
    textAlign: string;
  } | null>(null);
  const paperStageRef = useRef<HTMLDivElement>(null);
  const [deskWidthPx, setDeskWidthPx] = useState<number>(0);

  const paperSpec = PAPER_SIZE_MAP[paperSize] || PAPER_SIZE_MAP.F4;
  const effectivePaperWidthMm = paperOrientation === 'landscape' ? paperSpec.heightMm : paperSpec.widthMm;
  const effectivePaperHeightMm = paperOrientation === 'landscape' ? paperSpec.widthMm : paperSpec.heightMm;
  const finalPageCssSize = getPaperCssSize(paperSize, paperOrientation);
  const reportFontCss = getReportFontCssStack(printFontFamily);
  const sheetOrientationClass =
    paperOrientation === 'landscape'
      ? 'report-paper-sheet--landscape'
      : 'report-paper-sheet--portrait';

  useEffect(() => {
    const el = paperStageRef.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth > 0) {
        setDeskWidthPx(el.clientWidth);
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const obs = new ResizeObserver(() => measure());
      obs.observe(el);
      return () => obs.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const sheetPhysicalPxWidth = effectivePaperWidthMm * ((paperWidthPercent || 100) / 100) * (96 / 25.4);
  const fitScreenRatio =
    isFullPaperWidth && deskWidthPx > 0
      ? Math.min(1.36, Math.max(0.42, (deskWidthPx - 32) / sheetPhysicalPxWidth))
      : 1;
  const effectiveScreenZoom = isFullPaperWidth
    ? Math.min(1.48, Math.max(0.4, fitScreenRatio * ((printScale || 100) / 100)))
    : (printScale || 100) / 100;
  const displayedPaperWidthPx = Math.round(sheetPhysicalPxWidth * effectiveScreenZoom);

  const adjustFontSize = (direction: 'up' | 'down') => {
    const cur = parseFloat(printFontSize) || 11;
    const next =
      direction === 'up'
        ? Math.min(24, Math.round((cur + (cur >= 16 ? 2 : cur >= 12 ? 1 : 0.5)) * 2) / 2)
        : Math.max(8, Math.round((cur - (cur > 16 ? 2 : cur > 12 ? 1 : 0.5)) * 2) / 2);
    const nextStr = `${next}pt`;
    setPrintFontSize(nextStr);
    showSaveNotification(`Ukuran huruf cetak diubah ke ${nextStr}`);
  };

  const adjustPaperMargin = (side: 'top' | 'bottom' | 'left' | 'right', delta: number) => {
    const nextVal = Math.max(0, Math.min(60, (paperMargins[side] ?? 0) + delta));
    setPaperMargins({
      ...paperMargins,
      [side]: nextVal
    });
    const labels = { top: 'Atas', bottom: 'Bawah', left: 'Kiri', right: 'Kanan' };
    showSaveNotification(`Batas kertas ${labels[side]} diatur ke ${nextVal} mm`);
  };

  const adjustPaperScale = (delta: number) => {
    const next = Math.max(60, Math.min(160, (printScale || 100) + delta));
    setPrintScale(next);
  };

  const adjustPaperWidth = (delta: number) => {
    const next = Math.max(70, Math.min(160, (paperWidthPercent || 100) + delta));
    setPaperWidthPercent(next);
  };

  const resetPaperLayout = () => {
    setPaperMargins({ top: 20, bottom: 20, left: 25, right: 20 });
    setPrintScale(100);
    setPaperWidthPercent(100);
    showSaveNotification('Ukuran, lebar kertas & margin (Kiri/Kanan/Atas/Bawah) dikembalikan ke standar');
  };

  // Pilihan semester cetak terpadu: Semester 1, Semester 2, atau Satukan Semester 1 & 2
  const [printSemesterScope, setPrintSemesterScope] = useState<'Ganjil' | 'Genap' | 'Gabungan'>(
    () => forcedSemester || (selectedSemester === 'Genap' || selectedSemester === '2' ? 'Genap' : 'Ganjil')
  );

  // Sinkronkan bila selectedSemester berubah dari header
  useEffect(() => {
    if (!forcedSemester) {
      setPrintSemesterScope((prev) =>
        prev === 'Gabungan'
          ? 'Gabungan'
          : selectedSemester === 'Genap' || selectedSemester === '2'
          ? 'Genap'
          : 'Ganjil'
      );
    }
  }, [selectedSemester, forcedSemester]);

  // Semester efektif untuk tombol sinkronisasi & tampilan header
  const currentSemester: SemesterType =
    printSemesterScope === 'Gabungan' ? selectedSemester : printSemesterScope;

  // Pengaturan Khusus Cetak & Mode Pratinjau
  const [isPreviewMode, setIsPreviewMode] = useState<boolean>(true);
  const [printScope, setPrintScope] = useState<'single' | 'batch'>('single');
  const [searchStudent, setSearchStudent] = useState<string>('');

  // Mode tampilan panel filter & navigasi scroll cetak (full | compact | hidden)
  const [filterPanelMode, setFilterPanelMode] = useState<'full' | 'compact' | 'hidden'>('hidden');
  const [scrollBarMode, setScrollBarMode] = useState<'full' | 'compact' | 'hidden'>('full');
  const [showAllStudentChips, setShowAllStudentChips] = useState(false);
  const [isRightPanelCollapsed, setIsRightPanelCollapsed] = useState(true);
  const [showInlineMargins, setShowInlineMargins] = useState(false);

  // Filter Mata Pelajaran (Wajib / Pilihan)
  type MapelCategoryFilter = 'semua' | 'wajib' | 'pilihan';
  const [mapelCategoryFilter, setMapelCategoryFilter] = useState<MapelCategoryFilter>('semua');

  // Daftar mapel pilihan & muatan lokal yang ada di DB
  const mapelPilihanList = useMemo(() => {
    return db.mataPelajaran.filter((m) => m.kelompok === 'Pilihan' || m.kelompok === 'Muatan Lokal');
  }, [db.mataPelajaran]);

  // Set mata pelajaran pilihan yang aktif dicentang untuk dicetak
  const [activePilihanMapels, setActivePilihanMapels] = useState<string[]>(() => {
    return db.mataPelajaran
      .filter((m) => m.kelompok === 'Pilihan' || m.kelompok === 'Muatan Lokal')
      .map((m) => m.mataPelajaran);
  });

  const togglePilihanMapel = (namaMapel: string) => {
    setActivePilihanMapels((prev) =>
      prev.includes(namaMapel) ? prev.filter((m) => m !== namaMapel) : [...prev, namaMapel]
    );
  };

  const selectAllPilihan = () => {
    setActivePilihanMapels(mapelPilihanList.map((m) => m.mataPelajaran));
  };

  const clearAllPilihan = () => {
    setActivePilihanMapels([]);
  };

  const handleToggleMapelPilihan = () => {
    const next = !printShowMapelPilihan;
    setPrintShowMapelPilihan(next);
    if (next && mapelCategoryFilter === 'wajib') {
      setMapelCategoryFilter('semua');
    }
  };

  // Filter Mata Pelajaran berdasarkan kategori, pilihan aktif, dan urutan Sort A-Z
  const filteredMataPelajaran = useMemo(() => {
    const base = db.mataPelajaran.filter((m) => {
      if (!printShowMapelPilihan && m.kelompok === 'Pilihan') {
        return false;
      }
      if (mapelCategoryFilter === 'wajib') {
        return m.kelompok === 'Wajib';
      }
      if (mapelCategoryFilter === 'pilihan') {
        return (m.kelompok === 'Pilihan' || m.kelompok === 'Muatan Lokal') && activePilihanMapels.includes(m.mataPelajaran);
      }
      // 'semua': Wajib selalu ada, Pilihan/Mulok ada jika aktif dicentang
      if (m.kelompok === 'Pilihan' || m.kelompok === 'Muatan Lokal') {
        return activePilihanMapels.includes(m.mataPelajaran);
      }
      return true;
    });
    if (subjectSortOrder === 'default') return base;
    return [...base].sort((a, b) =>
      subjectSortOrder === 'asc'
        ? a.mataPelajaran.localeCompare(b.mataPelajaran, 'id')
        : b.mataPelajaran.localeCompare(a.mataPelajaran, 'id')
    );
  }, [db.mataPelajaran, mapelCategoryFilter, activePilihanMapels, printShowMapelPilihan, subjectSortOrder]);

  // Sinkronkan filter nama siswa global ke target cetak rapor
  useEffect(() => {
    if (
      filteredStudent &&
      filteredStudent.kelas === selectedKelas &&
      printTargetStudentId !== filteredStudent.idSiswa
    ) {
      setPrintTargetStudentId(filteredStudent.idSiswa);
    }
  }, [filteredStudent, selectedKelas, printTargetStudentId, setPrintTargetStudentId]);

  // Siswa pada kelas yang dipilih
  const siswaKelas = useMemo(() => {
    return db.siswa.filter((s) => s.kelas === selectedKelas);
  }, [db.siswa, selectedKelas]);

  // Siswa terfilter dengan filter nama global & pencarian
  const filteredStudents = useMemo(() => {
    const base =
      filteredStudent && filteredStudent.kelas === selectedKelas
        ? siswaKelas.filter((s) => s.idSiswa === filteredStudent.idSiswa)
        : siswaKelas;
    if (!searchStudent.trim()) return base;
    const q = searchStudent.toLowerCase();
    return base.filter(
      (s) => s.namaSiswa.toLowerCase().includes(q) || s.nisn.includes(q) || s.nis.includes(q)
    );
  }, [siswaKelas, searchStudent, filteredStudent, selectedKelas]);

  // State untuk Batch Printing (Checkbox pilihan multi siswa)
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  // Update selected IDs saat kelas atau daftar siswa berganti
  const siswaIdsKey = siswaKelas.map((s) => s.idSiswa).join(',');
  useEffect(() => {
    const allIds = siswaKelas.map((s) => s.idSiswa);
    setSelectedStudentIds(allIds);
  }, [selectedKelas, siswaIdsKey]);

  // Siswa saat ini untuk mode Single
  const currentStudent =
    (filteredStudent && filteredStudent.kelas === selectedKelas ? filteredStudent : undefined) ||
    siswaKelas.find((s) => s.idSiswa === printTargetStudentId) ||
    siswaKelas[0];

  // Daftar siswa yang akan di-render untuk dicetak
  const studentsToPrint = useMemo(() => {
    if (printScope === 'single') {
      return currentStudent ? [currentStudent] : [];
    }
    if (filteredStudent && filteredStudent.kelas === selectedKelas) {
      return [filteredStudent];
    }
    // Batch mode: ambil siswa yang dicentang
    return siswaKelas.filter((s) => selectedStudentIds.includes(s.idSiswa));
  }, [printScope, currentStudent, filteredStudent, selectedKelas, siswaKelas, selectedStudentIds]);

  // Handler Cetak Otomatis Semua Halaman (Buku Rapor Lengkap 1 s.d. 4)
  const handlePrintAllPages = () => {
    showSaveNotification('Mempersiapkan pencetakan semua halaman rapor (Kaver, Satuan Pendidikan, Siswa, Lembar Nilai & Keputusan)...');
    triggerSafePrint({
      prepareDom: () => {
        setIsPreviewMode(true);
        setPrintMode('keduanya');
      },
      onFallbackNotify: (msg) => showSaveNotification(msg)
    });
  };

  // Handler Print Standar (Otomatis semua halaman secara default)
  const handlePrint = () => {
    handlePrintAllPages();
  };

  const handlePrintCurrentMode = () => {
    triggerSafePrint({
      prepareDom: () => {
        setIsPreviewMode(true);
      },
      onFallbackNotify: (msg) => showSaveNotification(msg)
    });
  };

  const previewSampleHasPart2 = useMemo(() => {
    const sampleStudent = studentsToPrint[0] || currentStudent;
    if (!sampleStudent) return true;
    const semCheck: SemesterType = printSemesterScope === 'Gabungan' ? 'Ganjil' : printSemesterScope;
    const sampleScores = filteredMataPelajaran.map((m) => {
      const sc = findBestMatchingScore(
        db.nilaiAkademik,
        sampleStudent,
        m.mataPelajaran,
        semCheck,
        selectedKelas
      );
      const nilaiAkhir = sc ? sc.nilaiAkhir : 0;
      return {
        mapel: m,
        score: {
          nilaiAkhir,
          deskripsiRapor: sc?.deskripsiRapor || '-',
          deskripsiTercapai: sc?.deskripsiTercapai || '',
          deskripsiPerluPeningkatan: sc?.deskripsiPerluPeningkatan || ''
        }
      };
    });
    return splitAcademicScoresForPages(sampleScores).hasPart2;
  }, [studentsToPrint, currentStudent, printSemesterScope, filteredMataPelajaran, db.nilaiAkademik, selectedKelas]);

  const activeNavPages = useMemo(() => {
    if (printMode === 'kaver') {
      return [{ id: 'print-hal-1-kaver', short: '1', label: 'Kaver Rapor', badgeClass: 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300' }];
    }
    if (printMode === 'identitas') {
      return [
        { id: 'print-hal-2-sekolah', short: '1', label: 'Identitas Sekolah', badgeClass: 'bg-cyan-50 hover:bg-cyan-100 text-cyan-950 border-cyan-300' },
        { id: 'print-hal-3-siswa', short: '2', label: 'Biodata Siswa', badgeClass: 'bg-purple-50 hover:bg-purple-100 text-purple-950 border-purple-300' }
      ];
    }
    if (printMode === 'akademik') {
      const list = [
        { id: 'print-hal-4-rapor', short: '1', label: 'Lembar Nilai', badgeClass: 'bg-blue-50 hover:bg-blue-100 text-blue-950 border-blue-300' }
      ];
      if (previewSampleHasPart2) {
        list.push({ id: 'print-hal-5-nilai', short: '2', label: 'Lanjutan Nilai & Mulok', badgeClass: 'bg-sky-50 hover:bg-sky-100 text-sky-950 border-sky-300' });
      }
      list.push({
        id: 'print-hal-5-ttd',
        short: previewSampleHasPart2 ? '3' : '2',
        label: 'Ekskul & Pengesahan',
        badgeClass: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border-emerald-300'
      });
      return list;
    }
    if (printMode === 'pts') {
      return [{ id: 'print-hal-pts', short: 'PTS', label: 'Rapor PTS', badgeClass: 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300' }];
    }
    if (printMode === 'p5') {
      return [{ id: 'print-hal-6-p5', short: 'P5', label: 'Rapor P5', badgeClass: 'bg-violet-50 hover:bg-violet-100 text-violet-950 border-violet-300' }];
    }
    // Mode Lengkap ('keduanya')
    const list = [
      { id: 'print-hal-1-kaver', short: '1', label: 'Kaver Rapor', badgeClass: 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300' },
      { id: 'print-hal-2-sekolah', short: '2', label: 'Identitas Sekolah', badgeClass: 'bg-cyan-50 hover:bg-cyan-100 text-cyan-950 border-cyan-300' },
      { id: 'print-hal-3-siswa', short: '3', label: 'Biodata Siswa', badgeClass: 'bg-purple-50 hover:bg-purple-100 text-purple-950 border-purple-300' },
      { id: 'print-hal-4-rapor', short: '4', label: 'Lembar Nilai', badgeClass: 'bg-blue-50 hover:bg-blue-100 text-blue-950 border-blue-300' }
    ];
    if (previewSampleHasPart2) {
      list.push({ id: 'print-hal-5-nilai', short: '5', label: 'Lanjutan Nilai & Mulok', badgeClass: 'bg-sky-50 hover:bg-sky-100 text-sky-950 border-sky-300' });
    }
    list.push({
      id: 'print-hal-5-ttd',
      short: previewSampleHasPart2 ? '6' : '5',
      label: 'Ekskul & Pengesahan',
      badgeClass: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border-emerald-300'
    });
    list.push({ id: 'print-hal-6-p5', short: 'P5', label: 'Rapor P5', badgeClass: 'bg-violet-50 hover:bg-violet-100 text-violet-950 border-violet-300' });
    return list;
  }, [printMode, previewSampleHasPart2]);

  const scrollToPrintSection = (elementId: string) => {
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (printMode !== 'keduanya') {
      setPrintMode('keduanya');
      setTimeout(() => {
        document.getElementById(elementId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  };

  const scrollToNextSection = () => {
    const scrollContainer = document.querySelector('main');
    if (!scrollContainer) return;
    const currentScroll = scrollContainer.scrollTop;
    for (const page of activeNavPages) {
      const el = document.getElementById(page.id);
      if (el && el.offsetTop > currentScroll + 80) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    scrollContainer.scrollTo({ top: scrollContainer.scrollHeight, behavior: 'smooth' });
  };

  const scrollToPrevSection = () => {
    const scrollContainer = document.querySelector('main');
    if (!scrollContainer) return;
    const currentScroll = scrollContainer.scrollTop;
    for (let i = activeNavPages.length - 1; i >= 0; i--) {
      const el = document.getElementById(activeNavPages[i].id);
      if (el && el.offsetTop < currentScroll - 80) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    scrollContainer.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Handler Download PDF / HTML Dokumen Resmi
  const handleExportPdfHtml = () => {
    const printArea = document.querySelector('.printable-print-zone');
    if (!printArea) return;

    const studentTitle =
      printScope === 'single'
        ? currentStudent?.namaSiswa || 'Siswa'
        : `Batch-${selectedKelas}-${studentsToPrint.length}-Siswa`;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Rapor ${studentTitle} - ${db.sekolah.namaSekolah}</title>
        <style>
          @page {
            size: ${finalPageCssSize};
            margin: ${paperMargins.top}mm ${paperMargins.right}mm ${paperMargins.bottom}mm ${paperMargins.left}mm;
          }
          body {
            font-family: ${reportFontCss};
            font-size: ${printFontSize};
            line-height: ${printLineHeight};
            font-style: ${printTextItalic ? 'italic' : 'normal'};
            padding: 10px;
            color: ${printTextColor || '#111'};
            background: #fff;
          }
          .report-typography-scope, .report-typography-scope * {
            font-family: ${reportFontCss} !important;
            line-height: ${printLineHeight};
            color: ${printTextColor || '#000000'};
          }
          .report-typography-scope {
            font-size: ${printFontSize} !important;
          }
          .report-desc-cell, .report-catatan-cell {
            text-align: ${printTextAlign};
            font-weight: ${printTextBold ? '700' : 'normal'};
            text-decoration-line: ${
              [printTextUnderline ? 'underline' : '', printTextStrikethrough ? 'line-through' : '']
                .filter(Boolean)
                .join(' ') || 'none'
            };
            text-decoration-style: ${printTextUnderlineStyle};
            text-transform: ${printTextCase === 'sentence' ? 'none' : printTextCase};
            padding-left: calc(7px + ${printTextIndentPx}px) !important;
            background-color: ${printHighlightColor} !important;
            text-shadow: ${
              printTextEffect === 'shadow'
                ? '0.6px 0.8px 1.2px rgba(15, 23, 42, 0.28)'
                : printTextEffect === 'outline'
                ? '0 0 0.6px rgba(15, 23, 42, 0.55)'
                : 'none'
            };
          }
          table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
          th, td {
            border: ${
              printBorderPreset === 'thick'
                ? '1.5px solid #000'
                : printBorderPreset === 'subtle'
                ? '1px solid #64748b'
                : printBorderPreset === 'none'
                ? '0px solid transparent'
                : '1px solid #000'
            };
            padding: 5px 7px;
            font-size: 1em;
            background: #ffffff;
          }
          thead tr, thead th, .report-shading-row > td { background: ${printTableShading || '#ffffff'} !important; }
          .center { text-align: center; }
          .print-page-break {
            page-break-after: always;
            break-after: page;
            margin-bottom: 24px;
          }
          @media print {
            body { padding: 0; margin: 0; }
            .printable-area { zoom: ${printScale / 100}; }
            .no-print { display: none !important; }
          }
        </style>
      </head>
      <body>
        ${printArea.innerHTML}
      </body>
      </html>
    `;
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rapor-${selectedKelas.toLowerCase()}-${studentTitle.toLowerCase().replace(/\s+/g, '-')}-${paperSize.toLowerCase()}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showSaveNotification(`Berkas cetak PDF/HTML (${studentsToPrint.length} Siswa) berhasil diunduh!`);
  };

  // Batch Selection Helpers
  const handleSelectAll = () => {
    const allFilteredIds = filteredStudents.map((s) => s.idSiswa);
    setSelectedStudentIds((prev) => {
      const merged = new Set([...prev, ...allFilteredIds]);
      return Array.from(merged);
    });
  };

  const handleDeselectAll = () => {
    const filteredSet = new Set(filteredStudents.map((s) => s.idSiswa));
    setSelectedStudentIds((prev) => prev.filter((id) => !filteredSet.has(id)));
  };

  const handleSelectGender = (gender: 'L' | 'P') => {
    const genderIds = filteredStudents.filter((s) => s.jenisKelamin === gender).map((s) => s.idSiswa);
    setSelectedStudentIds((prev) => {
      const merged = new Set([...prev, ...genderIds]);
      return Array.from(merged);
    });
  };

  const toggleStudentSelection = (id: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Navigasi Siswa Sebelumnya / Berikutnya
  const handlePrevStudent = () => {
    if (!currentStudent) return;
    const currentIdx = siswaKelas.findIndex((s) => s.idSiswa === currentStudent.idSiswa);
    if (currentIdx > 0) {
      setPrintTargetStudentId(siswaKelas[currentIdx - 1].idSiswa);
    }
  };

  const handleNextStudent = () => {
    if (!currentStudent) return;
    const currentIdx = siswaKelas.findIndex((s) => s.idSiswa === currentStudent.idSiswa);
    if (currentIdx < siswaKelas.length - 1) {
      setPrintTargetStudentId(siswaKelas[currentIdx + 1].idSiswa);
    }
  };

  // Wali Kelas data (terhubung langsung dari Profil Sekolah & Data Kelas)
  const waliKelasData = db.kelas.find((k) => k.namaKelas === selectedKelas);
  const waliKelasGuru = {
    namaGuru:
      db.sekolah.waliKelas ||
      waliKelasData?.waliKelas ||
      'Selpius Nabyal, S.Pd.Gr',
    nip: db.sekolah.nipWaliKelas || '-'
  };

  return (
    <div className="space-y-2">
      {/* Dynamic Print CSS for Accurate Paper Size, Orientation & Margins */}
      <style>{`
        @media print {
          @page {
            size: ${finalPageCssSize};
            margin: ${paperMargins.top}mm ${paperMargins.right}mm ${paperMargins.bottom}mm ${paperMargins.left}mm;
          }
          html, body, #root, #root > div, main {
            overflow: visible !important;
            height: auto !important;
            max-height: none !important;
            position: static !important;
            width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
            background: #ffffff !important;
          }
          .print-page-break {
            page-break-after: always !important;
            break-after: page !important;
            clear: both !important;
            display: block !important;
            margin-bottom: 0 !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: #ffffff !important;
          }
          .print-avoid-break, .report-cover-page, tr, .signature-box, .catatan-box {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          .no-print, header, nav, aside, button:not(.allow-print) {
            display: none !important;
          }
          body {
            background-color: white !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>

      {/* 1. BILAH ATAS SUPER RAMPING (DEFAULT TERSEMBUNYI AGAR KERTAS FULL) */}
      {isTopControlsCollapsed ? (
        <div className="bg-white/95 rounded-xl px-2.5 py-1 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-1.5 no-print">
          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10.5px] font-black">
              <Printer size={11} />
              <span>Cetak Rapor</span>
            </span>

            {/* Pilihan Kertas & Orientasi Cepat */}
            <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-md border border-slate-200 gap-0.5">
              {(['F4', 'A4', 'Legal', 'Letter'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setPaperSize(sz)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-black cursor-pointer transition-colors ${
                    paperSize === sz ? 'bg-amber-500 text-slate-950 shadow-2xs' : 'text-slate-600 hover:bg-white'
                  }`}
                  title={`Ukuran Kertas ${sz}`}
                >
                  {sz === 'Legal' ? 'LGL' : sz === 'Letter' ? 'LTR' : sz}
                </button>
              ))}
              <div className="h-3 w-px bg-slate-300 mx-0.5" />
              <button
                type="button"
                onClick={() => setPaperOrientation('portrait')}
                className={`w-5 h-5 rounded inline-flex items-center justify-center cursor-pointer ${
                  paperOrientation === 'portrait' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-white'
                }`}
                title="Vertikal (Portrait)"
              >
                <span className="inline-block w-1.5 h-2.5 border-[1.5px] border-current rounded-[1px]" />
              </button>
              <button
                type="button"
                onClick={() => setPaperOrientation('landscape')}
                className={`w-5 h-5 rounded inline-flex items-center justify-center cursor-pointer ${
                  paperOrientation === 'landscape' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-white'
                }`}
                title="Horizontal (Landscape)"
              >
                <span className="inline-block w-2.5 h-1.5 border-[1.5px] border-current rounded-[1px]" />
              </button>
            </div>

            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-bold">
              Kls {selectedKelas} • {printSemesterScope === 'Gabungan' ? 'Sem 1&2' : printSemesterScope === 'Genap' ? 'Sem 2' : 'Sem 1'}
            </span>

            {printScope === 'single' && filteredStudents.length > 0 && (
              <div className="inline-flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={handlePrevStudent}
                  className="w-6 h-6 inline-flex items-center justify-center bg-slate-50 hover:bg-slate-100 text-slate-700 rounded border border-slate-300 cursor-pointer"
                  title="Siswa Sebelumnya"
                >
                  <ChevronLeft size={12} />
                </button>
                <select
                  value={currentStudent?.idSiswa}
                  onChange={(e) => setPrintTargetStudentId(e.target.value)}
                  className="max-w-[170px] sm:max-w-[230px] px-2 py-0.5 border border-blue-300 bg-blue-50/50 rounded text-[11px] font-bold text-slate-900 focus:outline-hidden cursor-pointer truncate"
                >
                  {filteredStudents.map((s) => (
                    <option key={s.idSiswa} value={s.idSiswa}>
                      {s.namaSiswa} ({s.nisn || '-'})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleNextStudent}
                  className="w-6 h-6 inline-flex items-center justify-center bg-slate-50 hover:bg-slate-100 text-slate-700 rounded border border-slate-300 cursor-pointer"
                  title="Siswa Berikutnya"
                >
                  <ChevronRight size={12} />
                </button>
              </div>
            )}
          </div>

          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={handleToggleMapelPilihan}
              className={`inline-flex items-center gap-1 h-6 px-2 rounded-md border text-[10.5px] font-bold shadow-2xs cursor-pointer transition-colors ${
                printShowMapelPilihan
                  ? 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-300'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
              }`}
              title={printShowMapelPilihan ? 'Sembunyikan Mata Pelajaran Pilihan pada Rapor' : 'Tampilkan Mata Pelajaran Pilihan pada Rapor'}
            >
              {printShowMapelPilihan ? <Eye size={11} /> : <EyeOff size={11} />}
              <span>{printShowMapelPilihan ? 'Sembunyikan Mapel Pilihan' : 'Tampilkan Mapel Pilihan'}</span>
            </button>
            <button
              type="button"
              onClick={() => setPrintShowEkskul(!printShowEkskul)}
              className={`inline-flex items-center gap-1 h-6 px-2 rounded-md border text-[10.5px] font-bold shadow-2xs cursor-pointer transition-colors ${
                printShowEkskul
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
              }`}
              title={printShowEkskul ? 'Sembunyikan tabel Ekstrakurikuler pada Rapor' : 'Tampilkan tabel Ekstrakurikuler pada Rapor'}
            >
              {printShowEkskul ? <Eye size={11} /> : <EyeOff size={11} />}
              <span>{printShowEkskul ? 'Sembunyikan Ekskul' : 'Tampilkan Ekskul'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPreviewMode(true);
                openReportPreview(currentStudent?.idSiswa);
              }}
              className="inline-flex items-center gap-1 h-6 px-2 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[10.5px] font-bold shadow-2xs cursor-pointer"
              title="Preview Rapor Layar Penuh"
              aria-label="Preview Rapor"
            >
              <Eye size={11} className="text-amber-300" />
              <span>Preview</span>
            </button>
            <button
              type="button"
              onClick={handlePrintAllPages}
              className="inline-flex items-center gap-1 h-6 px-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-black shadow-2xs cursor-pointer"
              title="Cetak Semua Halaman Rapor"
            >
              <Printer size={11} className="text-amber-300" />
              <span>Cetak</span>
            </button>
            <button
              type="button"
              onClick={handleExportPdfHtml}
              className="w-6 h-6 inline-flex items-center justify-center rounded-md bg-slate-800 hover:bg-slate-900 text-white cursor-pointer"
              title="Unduh PDF/HTML"
            >
              <Download size={11} />
            </button>
            <button
              type="button"
              onClick={() => setIsTopControlsCollapsed(false)}
              className="inline-flex items-center gap-1 h-6 px-2 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-300 text-[10.5px] font-bold cursor-pointer"
              title="Tampilkan tombol Filter, Huruf, Kertas & Pengaturan Lengkap"
            >
              <SlidersHorizontal size={11} />
              <span>Menu Atas</span>
            </button>
          </div>
        </div>
      ) : (
        <>
      {/* 1. HEADER PUSAT CETAK RAMPING */}
      <div className="bg-white rounded-xl px-3.5 py-2 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-2.5 no-print">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 bg-blue-600 text-white rounded-lg shadow-xs shrink-0">
            <Printer size={18} />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-black text-slate-900 truncate">
              Cetak Rapor Semester 1 &amp; Semester 2
            </h2>
            <p className="text-[11px] text-slate-500 truncate">
              {db.sekolah.namaSekolah} •{' '}
              <strong className="text-slate-700">
                {printSemesterScope === 'Gabungan'
                  ? 'Sem 1 & 2'
                  : printSemesterScope === 'Genap'
                  ? 'Semester 2'
                  : 'Semester 1'}
              </strong>{' '}
              • {paperSize} ({paperOrientation === 'portrait' ? 'V' : 'H'}) • Lebar{' '}
              <strong className="text-cyan-700">{paperWidthPercent}%</strong> • Skala{' '}
              <strong className="text-slate-700">{printScale}%</strong> • {printFontSize}
            </p>
          </div>
        </div>

        {/* TOMBOL AKSI RAMPING */}
        <div className="flex flex-wrap items-center gap-1 ml-auto">
          <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 gap-0.5">
            {(['F4', 'A4', 'Legal', 'Letter'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setPaperSize(sz)}
                title={`Ukuran Kertas ${sz}`}
                className={`px-1.5 py-0.5 rounded text-[10.5px] font-black transition-all cursor-pointer ${
                  paperSize === sz
                    ? 'bg-amber-500 text-slate-950 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                {sz === 'Legal' ? 'LGL' : sz === 'Letter' ? 'LTR' : sz}
              </button>
            ))}

            <div className="h-3.5 w-px bg-slate-300 dark:bg-slate-600 mx-0.5" />

            <button
              type="button"
              onClick={() => {
                setPaperOrientation('portrait');
                showSaveNotification('Bentuk kertas diatur ke Vertikal (Portrait)');
              }}
              title="Vertikal (Portrait)"
              aria-label="Vertikal"
              className={`w-6 h-6 rounded transition-all cursor-pointer inline-flex items-center justify-center ${
                paperOrientation === 'portrait'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white'
              }`}
            >
              <span className="inline-block w-2 h-3 border-2 border-current rounded-[2px]" />
            </button>
            <button
              type="button"
              onClick={() => {
                setPaperOrientation('landscape');
                showSaveNotification('Bentuk kertas diatur ke Horizontal (Landscape)');
              }}
              title="Horizontal (Landscape)"
              aria-label="Horizontal"
              className={`w-6 h-6 rounded transition-all cursor-pointer inline-flex items-center justify-center ${
                paperOrientation === 'landscape'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white'
              }`}
            >
              <span className="inline-block w-3 h-2 border-2 border-current rounded-[2px]" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const count = syncAllScoresWithTPDescriptions(currentSemester);
              showSaveNotification(`Berhasil memperbarui ${count} data deskripsi dari TP ke rapor cetak!`);
            }}
            title="Hubungkan TP ke Rapor"
            aria-label="Hubungkan TP ke Rapor"
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-2xs transition-all cursor-pointer"
          >
            <Zap size={13} />
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPreviewMode(true);
              openReportPreview(currentStudent?.idSiswa);
            }}
            title="Preview Rapor Layar Penuh"
            aria-label="Preview Rapor"
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs transition-all cursor-pointer"
          >
            <Eye size={13} className="text-amber-300" />
          </button>

          <button
            type="button"
            onClick={() => setIsPreviewMode((prev) => !prev)}
            title={isPreviewMode ? 'Sembunyikan Lembar Kertas' : 'Tampilkan Lembar Kertas'}
            aria-label="Alihkan Lembar Aktif"
            className={`inline-flex items-center justify-center w-7 h-7 rounded-lg transition-all cursor-pointer border ${
              isPreviewMode
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                : 'bg-amber-500 text-slate-950 border-amber-500 animate-pulse'
            }`}
          >
            <FileText size={13} />
          </button>

          <button
            type="button"
            onClick={handleExportPdfHtml}
            title="Unduh / Simpan dokumen rapor PDF/HTML"
            aria-label="Unduh PDF"
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-900 text-white shadow-2xs transition-all cursor-pointer"
          >
            <Download size={13} />
          </button>

          <button
            type="button"
            onClick={handlePrintAllPages}
            title="Cetak Semua Halaman Rapor"
            aria-label="Cetak Semua Halaman"
            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black shadow-2xs transition-all cursor-pointer"
          >
            <Printer size={13} className="text-amber-300" />
            <span>Cetak</span>
          </button>

          <button
            type="button"
            onClick={handlePrintCurrentMode}
            title="Cetak Hanya Lembar Mode Ini"
            aria-label="Cetak Mode Ini"
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition-all cursor-pointer"
          >
            <FileCheck2 size={13} />
          </button>

          <button
            type="button"
            onClick={() => openClearDataModal()}
            title="Bersihkan Data 1 Mata Pelajaran / Menu / Semua"
            aria-label="Bersihkan Data"
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-2xs transition-all cursor-pointer"
          >
            <Trash2 size={13} />
          </button>

          <button
            type="button"
            onClick={handleToggleMapelPilihan}
            title={printShowMapelPilihan ? 'Sembunyikan Mata Pelajaran Pilihan pada Rapor' : 'Tampilkan Mata Pelajaran Pilihan pada Rapor'}
            className={`inline-flex items-center gap-1 h-7 px-2 rounded-lg border text-[10.5px] font-bold transition-all cursor-pointer ${
              printShowMapelPilihan
                ? 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-300'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
            }`}
          >
            {printShowMapelPilihan ? <Eye size={12} /> : <EyeOff size={12} />}
            <span>{printShowMapelPilihan ? 'Sembunyikan Mapel Pilihan' : 'Tampilkan Mapel Pilihan'}</span>
          </button>

          <button
            type="button"
            onClick={() => setPrintShowEkskul(!printShowEkskul)}
            title={printShowEkskul ? 'Sembunyikan tabel Ekstrakurikuler pada Rapor' : 'Tampilkan tabel Ekstrakurikuler pada Rapor'}
            className={`inline-flex items-center gap-1 h-7 px-2 rounded-lg border text-[10.5px] font-bold transition-all cursor-pointer ${
              printShowEkskul
                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
            }`}
          >
            {printShowEkskul ? <Eye size={12} /> : <EyeOff size={12} />}
            <span>{printShowEkskul ? 'Sembunyikan Ekskul' : 'Tampilkan Ekskul'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsTopControlsCollapsed(true)}
            title="Sembunyikan / Rampingkan tombol atas agar kertas rapor lebih penuh"
            aria-label="Sembunyikan tombol atas"
            className="inline-flex items-center gap-1 h-7 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-[10.5px] font-bold transition-all cursor-pointer"
          >
            <EyeOff size={12} />
            <span>Rampingkan</span>
          </button>
        </div>
      </div>

      {/* PENGATURAN BENTUK HURUF & UKURAN HURUF CETAK RAPOR */}
      <PrintTypographyControl className="mb-1" />

      {/* 2. PANEL FILTER RAMPING CETAK RAPOR */}
      {filterPanelMode === 'hidden' ? (
        <div className="bg-white rounded-xl px-3 py-1.5 border border-dashed border-slate-300 shadow-xs flex flex-wrap items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-1.5 text-[11px] flex-wrap">
            <span className="font-bold text-slate-800">Filter:</span>
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-100 text-blue-900 border border-blue-200">
              Kls {selectedKelas}
            </span>
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
              {printSemesterScope === 'Gabungan' ? 'Sem 1 & 2' : `Sem ${currentSemester}`}
            </span>
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-100 text-purple-900 border border-purple-200">
              {printMode === 'keduanya' ? 'Lengkap' : printMode}
            </span>
            <span className="text-slate-700 font-semibold truncate max-w-[200px]">
              • {currentStudent?.namaSiswa || 'Semua Siswa'}
            </span>
          </div>

          <div className="ml-auto flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => setFilterPanelMode('compact')}
              className="w-6 h-6 inline-flex items-center justify-center bg-blue-600 hover:bg-blue-700 text-white rounded-md transition-all shadow-2xs cursor-pointer"
              title="Tampilkan Filter & Siswa"
              aria-label="Tampilkan Filter"
            >
              <Eye size={13} />
            </button>
            <button
              type="button"
              onClick={() => setFilterPanelMode('full')}
              className="w-6 h-6 inline-flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md border border-slate-300 cursor-pointer"
              title="Buka Penuh"
              aria-label="Buka Penuh"
            >
              <Maximize2 size={12} />
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl p-2.5 sm:p-3 border border-slate-200 shadow-xs space-y-2 no-print">
          {/* Header Panel Filter Ramping */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-black text-slate-800 uppercase tracking-wide">
                Filter &amp; Pilihan Siswa
              </span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                {filteredStudents.length} Siswa
              </span>
              <StudentFilterSelect compact />
            </div>

            <div className="ml-auto inline-flex items-center rounded-lg bg-slate-100 p-0.5 border border-slate-300 gap-0.5">
              {filterPanelMode === 'compact' ? (
                <button
                  type="button"
                  onClick={() => setFilterPanelMode('full')}
                  className="w-6 h-6 inline-flex items-center justify-center rounded text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
                  title="Perluas panel filter"
                  aria-label="Perluas"
                >
                  <Maximize2 size={12} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setFilterPanelMode('compact')}
                  className="w-6 h-6 inline-flex items-center justify-center rounded text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                  title="Rampingkan panel filter"
                  aria-label="Rampingkan"
                >
                  <Minimize2 size={12} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setFilterPanelMode('hidden')}
                className="w-6 h-6 inline-flex items-center justify-center rounded text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                title="Sembunyikan panel filter"
                aria-label="Hilangkan"
              >
                <EyeOff size={12} />
              </button>
            </div>
          </div>

          {/* ROW 1: FILTER KELAS, SEMESTER, DAN JENIS RAPOR (RAMPING 1 BARIS) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 pb-2 border-b border-slate-100">
            <div className="lg:col-span-3">
              <select
                value={selectedKelas}
                onChange={(e) => setSelectedKelas(e.target.value as ClassLevel)}
                className="w-full px-2.5 py-1.5 text-xs font-bold bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden cursor-pointer"
                title="Filter Kelas Satuan Pendidikan"
              >
                <optgroup label="── SD / MI (Kelas 1 - 6) ──">
                  <option value="I">Kelas I (Fase A - SD)</option>
                  <option value="II">Kelas II (Fase A - SD)</option>
                  <option value="III">Kelas III (Fase B - SD)</option>
                  <option value="IV">Kelas IV (Fase B - SD)</option>
                  <option value="V">Kelas V (Fase C - SD)</option>
                  <option value="VI">Kelas VI (Fase C - SD)</option>
                </optgroup>
                <optgroup label="── SMP / MTs (Kelas 7 - 9) ──">
                  <option value="VII">Kelas VII (Fase D - SMP)</option>
                  <option value="VIII">Kelas VIII (Fase D - SMP)</option>
                  <option value="IX">Kelas IX (Fase D - SMP)</option>
                </optgroup>
                <optgroup label="── SMA / MA & SMK (Kelas 10 - 12/13) ──">
                  <option value="X">Kelas X (Fase E - SMA/SMK)</option>
                  <option value="XI">Kelas XI (Fase F - SMA/SMK)</option>
                  <option value="XII">Kelas XII (Fase F - SMA/SMK)</option>
                  <option value="XIII">Kelas XIII (Fase F - SMK 4 Tahun)</option>
                </optgroup>
              </select>
            </div>

            <div className="lg:col-span-4 grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => {
                  setPrintSemesterScope('Ganjil');
                  setSelectedSemester('Ganjil');
                }}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-black transition-all border cursor-pointer truncate ${
                  printSemesterScope === 'Ganjil'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Sem 1 (Ganjil)
              </button>
              <button
                type="button"
                onClick={() => {
                  setPrintSemesterScope('Genap');
                  setSelectedSemester('Genap');
                }}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-black transition-all border cursor-pointer truncate ${
                  printSemesterScope === 'Genap'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Sem 2 (+Naik)
              </button>
              <button
                type="button"
                onClick={() => setPrintSemesterScope('Gabungan')}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-black transition-all border cursor-pointer truncate ${
                  printSemesterScope === 'Gabungan'
                    ? 'bg-indigo-700 text-white border-indigo-700 shadow-2xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Sem 1 &amp; 2
              </button>
            </div>

            <div className="lg:col-span-5 grid grid-cols-3 sm:grid-cols-6 gap-1">
              <button
                type="button"
                onClick={() => setPrintMode('kaver')}
                className={`py-1.5 px-1 rounded-lg text-[11px] font-bold transition-all text-center border cursor-pointer ${
                  printMode === 'kaver'
                    ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Kaver
              </button>
              <button
                type="button"
                onClick={() => setPrintMode('identitas')}
                className={`py-1.5 px-1 rounded-lg text-[11px] font-bold transition-all text-center border cursor-pointer ${
                  printMode === 'identitas'
                    ? 'bg-cyan-700 text-white border-cyan-700 shadow-2xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Identitas
              </button>
              <button
                type="button"
                onClick={() => setPrintMode('akademik')}
                className={`py-1.5 px-1 rounded-lg text-[11px] font-bold transition-all text-center border cursor-pointer ${
                  printMode === 'akademik'
                    ? 'bg-blue-700 text-white border-blue-700 shadow-2xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Rapor
              </button>
              <button
                type="button"
                onClick={() => setPrintMode('pts')}
                className={`py-1.5 px-1 rounded-lg text-[11px] font-bold transition-all text-center border cursor-pointer ${
                  printMode === 'pts'
                    ? 'bg-amber-700 text-white border-amber-700 shadow-2xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                PTS
              </button>
              <button
                type="button"
                onClick={() => setPrintMode('p5')}
                className={`py-1.5 px-1 rounded-lg text-[11px] font-bold transition-all text-center border cursor-pointer ${
                  printMode === 'p5'
                    ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                P5
              </button>
              <button
                type="button"
                onClick={() => setPrintMode('keduanya')}
                className={`py-1.5 px-1 rounded-lg text-[11px] font-bold transition-all text-center border cursor-pointer ${
                  printMode === 'keduanya'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Lengkap
              </button>
            </div>
          </div>

          {/* ROW 2: METODE CETAK, PILIH SISWA & PENCARIAN TERPADU */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 gap-0.5">
                <button
                  type="button"
                  onClick={() => setPrintScope('single')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-black transition-all cursor-pointer ${
                    printScope === 'single'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  <Users size={12} />
                  <span>1 Siswa</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintScope('batch')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-black transition-all cursor-pointer ${
                    printScope === 'batch'
                      ? 'bg-purple-700 text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  <CheckSquare size={12} />
                  <span>Batch ({studentsToPrint.length})</span>
                </button>
              </div>

              {printScope === 'single' && (
                <div className="flex items-center gap-1 flex-1 min-w-[220px] max-w-md">
                  <button
                    type="button"
                    onClick={handlePrevStudent}
                    className="w-7 h-7 inline-flex items-center justify-center bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg border border-slate-300 transition-colors cursor-pointer shrink-0"
                    title="Siswa Sebelumnya"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <select
                    value={currentStudent?.idSiswa}
                    onChange={(e) => setPrintTargetStudentId(e.target.value)}
                    className="flex-1 min-w-0 px-2.5 py-1 border border-blue-300 bg-blue-50/40 rounded-lg text-xs font-bold text-slate-900 focus:outline-hidden cursor-pointer truncate"
                  >
                    {filteredStudents.map((s) => (
                      <option key={s.idSiswa} value={s.idSiswa}>
                        {s.namaSiswa} ({s.nisn || '-'}) • {s.jenisKelamin === 'L' ? 'L' : 'P'}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleNextStudent}
                    className="w-7 h-7 inline-flex items-center justify-center bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg border border-slate-300 transition-colors cursor-pointer shrink-0"
                    title="Siswa Berikutnya"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              )}

              <div className="flex items-center gap-1.5 ml-auto">
                <div className="relative w-44 sm:w-52">
                  <Search size={12} className="absolute left-2.5 top-2 text-slate-400" />
                  <input
                    type="text"
                    value={searchStudent}
                    onChange={(e) => setSearchStudent(e.target.value)}
                    placeholder="Cari nama/NISN..."
                    className="w-full pl-7 pr-2.5 py-1 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
                  />
                </div>
                {printScope === 'single' && filterPanelMode === 'compact' && (
                  <button
                    type="button"
                    onClick={() => setShowAllStudentChips(!showAllStudentChips)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:bg-blue-50 bg-white px-2 py-1 rounded-lg border border-blue-300 cursor-pointer shrink-0"
                  >
                    {showAllStudentChips ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                    <span>Chip ({filteredStudents.length})</span>
                  </button>
                )}
              </div>
            </div>

            {printScope === 'single' && (filterPanelMode === 'full' || showAllStudentChips) && (
              <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto p-1.5 bg-blue-50/50 rounded-lg border border-blue-200">
                {filteredStudents.map((s) => {
                  const isSelected = currentStudent?.idSiswa === s.idSiswa;
                  return (
                    <button
                      key={s.idSiswa}
                      type="button"
                      onClick={() => setPrintTargetStudentId(s.idSiswa)}
                      className={`px-2 py-0.5 rounded text-[11px] font-bold transition-all cursor-pointer border ${
                        isSelected
                          ? 'bg-blue-600 text-white border-blue-700 shadow-2xs'
                          : 'bg-white hover:bg-blue-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      <span>{s.namaSiswa}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {printScope === 'batch' && (
              <div className="p-2.5 bg-purple-50/60 rounded-lg border border-purple-200 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="px-2 py-0.5 bg-white hover:bg-purple-100 text-purple-800 rounded border border-purple-300 font-bold text-[10.5px] cursor-pointer"
                    >
                      Semua ({filteredStudents.length})
                    </button>
                    <button
                      type="button"
                      onClick={handleDeselectAll}
                      className="px-2 py-0.5 bg-white hover:bg-slate-100 text-slate-700 rounded border border-slate-300 font-bold text-[10.5px] cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectGender('L')}
                      className="px-2 py-0.5 bg-white hover:bg-blue-100 text-blue-800 rounded border border-blue-300 font-bold text-[10.5px] cursor-pointer"
                    >
                      Laki-laki
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectGender('P')}
                      className="px-2 py-0.5 bg-white hover:bg-pink-100 text-pink-800 rounded border border-pink-300 font-bold text-[10.5px] cursor-pointer"
                    >
                      Perempuan
                    </button>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-purple-700 text-white font-bold text-[10px]">
                    ✓ {studentsToPrint.length} Terpilih
                  </span>
                </div>

                <div className="max-h-36 overflow-y-auto bg-white p-2 rounded-lg border border-purple-200 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5">
                  {filteredStudents.map((s) => {
                    const isChecked = selectedStudentIds.includes(s.idSiswa);
                    return (
                      <label
                        key={s.idSiswa}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded border transition-all cursor-pointer select-none text-[11px] ${
                          isChecked
                            ? 'bg-purple-50/70 border-purple-300 text-purple-950 font-bold'
                            : 'bg-slate-50/50 border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleStudentSelection(s.idSiswa)}
                          className="rounded text-purple-600 focus:ring-purple-500 cursor-pointer"
                        />
                        <span className="truncate flex-1">{s.namaSiswa}</span>
                        <span
                          className={`text-[9px] px-1 rounded font-black ${
                            s.jenisKelamin === 'L' ? 'bg-blue-100 text-blue-700' : 'bg-pink-100 text-pink-700'
                          }`}
                        >
                          {s.jenisKelamin}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
        </>
      )}

      {/* PITA TOMBOL FORMAT DOKUMEN (GAYA MS WORD HOME RIBBON) */}
      <WordFormattingRibbon
        subjectSortOrder={subjectSortOrder}
        onToggleSortOrder={() => {
          const next: SubjectSortOrder =
            subjectSortOrder === 'default' ? 'asc' : subjectSortOrder === 'asc' ? 'desc' : 'default';
          setSubjectSortOrder(next);
          showSaveNotification(
            next === 'asc'
              ? 'Mata pelajaran diurutkan A → Z'
              : next === 'desc'
              ? 'Mata pelajaran diurutkan Z → A'
              : 'Urutan mata pelajaran dikembalikan ke susunan kurikulum'
          );
        }}
        showFormattingMarks={showFormattingMarks}
        onToggleFormattingMarks={() => {
          setShowFormattingMarks((prev) => {
            const next = !prev;
            showSaveNotification(
              next
                ? 'Tanda paragraf (¶) & garis batas kertas ditampilkan'
                : 'Tanda paragraf (¶) disembunyikan'
            );
            return next;
          });
        }}
        isFormatPainterActive={isFormatPainterActive}
        onToggleFormatPainter={() => {
          setIsFormatPainterActive((prev) => {
            const next = !prev;
            if (next) {
              const deco = [
                printTextUnderline ? 'underline' : '',
                printTextStrikethrough ? 'line-through' : ''
              ]
                .filter(Boolean)
                .join(' ');
              formatPainterStyleRef.current = {
                fontFamily: reportFontCss,
                fontSize: printFontSize,
                fontWeight: printTextBold ? '700' : 'normal',
                fontStyle: printTextItalic ? 'italic' : 'normal',
                textDecorationLine: deco || 'none',
                color: printTextColor || '#000000',
                backgroundColor: printHighlightColor || 'transparent',
                textAlign: printTextAlign
              };
              showSaveNotification(
                'Format Painter aktif — klik sel atau paragraf di lembar rapor untuk menerapkan format'
              );
            } else {
              formatPainterStyleRef.current = null;
            }
            return next;
          });
        }}
        onCopyStudentSummary={() => {
          if (!currentStudent) return '';
          const semLabel =
            printSemesterScope === 'Gabungan' ? selectedSemester : printSemesterScope;
          const lines = filteredMataPelajaran.map((m, idx) => {
            const sc = findBestMatchingScore(
              db.nilaiAkademik,
              currentStudent,
              m.mataPelajaran,
              semLabel,
              selectedKelas
            );
            return `${idx + 1}. ${m.mataPelajaran}: ${sc?.nilaiAkhir || '-'}`;
          });
          return [
            `Nama: ${currentStudent.namaSiswa}`,
            `Kelas: ${selectedKelas} | Semester: ${semLabel}`,
            ...lines
          ].join('\n');
        }}
      />

      {/* 3. PRINTABLE PAPER AREA (LIVE PREVIEW & TARGET CETAK RESMI) */}
      {!isPreviewMode ? (
        <div className="bg-white rounded-2xl p-8 text-center text-slate-600 border border-slate-200 shadow-xs no-print">
          <div className="inline-flex p-3 rounded-full bg-indigo-50 text-indigo-600 mb-2">
            <Eye size={24} />
          </div>
          <h3 className="font-bold text-slate-900">Mode Pratinjau Kertas Dinonaktifkan</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto mb-4">
            Klik tombol di bawah untuk mengaktifkan kembali tampilan lembar kertas atau membuka pop-up pratinjau interaktif.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setIsPreviewMode(true)}
              title="Aktifkan Preview Lembar Kertas"
              aria-label="Aktifkan Preview Lembar Kertas"
              className="w-8 h-8 inline-flex items-center justify-center bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-xs cursor-pointer"
            >
              <Eye size={16} />
            </button>
            <button
              type="button"
              onClick={() => openReportPreview(currentStudent?.idSiswa)}
              title="Buka Preview Pop-up"
              aria-label="Buka Preview Pop-up"
              className="w-8 h-8 inline-flex items-center justify-center bg-slate-800 hover:bg-slate-900 text-white rounded-lg shadow-xs cursor-pointer"
            >
              <Maximize2 size={15} />
            </button>
          </div>
        </div>
      ) : studentsToPrint.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center text-slate-500 border border-slate-200 shadow-xs">
          <p className="font-semibold text-slate-700">
            Tidak ada siswa yang dipilih untuk dicetak.
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Silakan pilih siswa pada panel filter di atas untuk memulai pencetakan.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {/* FLOATING STICKY QUICK SCROLL BAR RAMPING */}
          {scrollBarMode === 'hidden' ? (
            <div className="no-print flex justify-end mb-1">
              <button
                type="button"
                onClick={() => setScrollBarMode('full')}
                className="w-7 h-7 bg-slate-900 hover:bg-slate-800 text-white rounded-lg shadow-md border border-slate-700 cursor-pointer inline-flex items-center justify-center transition-all ring-1 ring-blue-400"
                title="Tampilkan Navigasi & Pengaturan Kertas"
                aria-label="Tampilkan Navigasi Halaman"
              >
                <Eye size={13} className="text-amber-400" />
              </button>
            </div>
          ) : (
            <div className="no-print sticky top-2 z-20 bg-white/95 backdrop-blur-md py-1 px-2.5 border border-slate-300 rounded-xl shadow-md flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-1">
                <Compass size={13} className="text-blue-700" />
                <span className="font-extrabold text-blue-900 text-[11px]">Hal:</span>
                {scrollBarMode === 'full' && (
                  <div className="flex items-center gap-0.5 flex-wrap">
                    {activeNavPages.map((pg) => (
                      <button
                        key={pg.id}
                        type="button"
                        onClick={() => scrollToPrintSection(pg.id)}
                        className={`min-w-6 px-1 h-6 inline-flex items-center justify-center border rounded text-[10.5px] font-bold cursor-pointer ${pg.badgeClass}`}
                        title={`Hal ${pg.short}: ${pg.label}`}
                      >
                        {pg.short}
                      </button>
                    ))}
                  </div>
                )}
                <div className="inline-flex items-center bg-slate-100 rounded p-0.5 border border-slate-200 gap-0.5">
                  <button
                    type="button"
                    onClick={scrollToPrevSection}
                    className="w-5 h-5 inline-flex items-center justify-center hover:bg-white text-slate-700 rounded cursor-pointer"
                    title="Halaman Sebelumnya"
                  >
                    <ArrowUp size={11} />
                  </button>
                  <button
                    type="button"
                    onClick={scrollToNextSection}
                    className="w-5 h-5 inline-flex items-center justify-center hover:bg-white text-slate-700 rounded cursor-pointer"
                    title="Halaman Berikutnya"
                  >
                    <ArrowDown size={11} />
                  </button>
                </div>
              </div>

              <div className="ml-auto flex items-center justify-end flex-wrap gap-1">
                {/* Huruf A-/A+ */}
                <div className="inline-flex items-center bg-blue-50 border border-blue-200 rounded-md p-0.5 gap-0.5">
                  <button
                    type="button"
                    onClick={() => adjustFontSize('down')}
                    className="px-1 h-5 inline-flex items-center justify-center bg-white hover:bg-slate-100 text-slate-800 rounded text-[10px] font-black border border-slate-200 cursor-pointer"
                    title="Perkecil tulisan"
                  >
                    A-
                  </button>
                  <span className="px-1 text-[10px] font-black text-blue-900">{printFontSize}</span>
                  <button
                    type="button"
                    onClick={() => adjustFontSize('up')}
                    className="px-1 h-5 inline-flex items-center justify-center bg-blue-600 hover:bg-blue-700 text-white rounded text-[10px] font-black cursor-pointer"
                    title="Perbesar tulisan"
                  >
                    A+
                  </button>
                </div>

                {/* Logo -/+ & Atur Logo Kaver */}
                <div className="inline-flex items-center bg-emerald-50 border border-emerald-200 rounded-md p-0.5 gap-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.max(50, printLogoScale - 10);
                      setPrintLogoScale(next);
                      showSaveNotification(`Ukuran logo rapor diubah ke ${next}%`);
                    }}
                    className="px-1 h-5 inline-flex items-center justify-center bg-white hover:bg-slate-100 text-slate-800 rounded text-[10px] font-black border border-slate-200 cursor-pointer"
                    title="Perkecil logo"
                  >
                    -
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogoEditorModalOpen(true)}
                    className="px-1 h-5 inline-flex items-center gap-0.5 text-[10px] font-black text-emerald-900 hover:bg-emerald-100 rounded cursor-pointer"
                    title="Klik untuk ganti & atur ukuran logo kaver (cm)"
                  >
                    <ImageIcon size={10} />
                    <span>{printLogoScale}%</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.min(200, printLogoScale + 10);
                      setPrintLogoScale(next);
                      showSaveNotification(`Ukuran logo rapor diubah ke ${next}%`);
                    }}
                    className="px-1 h-5 inline-flex items-center justify-center bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-black cursor-pointer"
                    title="Perbesar logo"
                  >
                    +
                  </button>
                </div>

                {/* Lebar Kertas (- / +) */}
                <div className="inline-flex items-center bg-cyan-50 border border-cyan-300 rounded-md p-0.5 gap-0.5" title="Perbesar / Perkecil Lebar Kertas">
                  <button
                    type="button"
                    onClick={() => adjustPaperWidth(-5)}
                    className="px-1.5 h-5 inline-flex items-center justify-center bg-white hover:bg-slate-100 text-slate-800 rounded text-[10px] font-black border border-slate-200 cursor-pointer"
                    title="Perkecil lebar kertas (-5%)"
                  >
                    Lebar-
                  </button>
                  <span className="px-1 text-[10px] font-black text-cyan-950">{paperWidthPercent}%</span>
                  <button
                    type="button"
                    onClick={() => adjustPaperWidth(5)}
                    className="px-1.5 h-5 inline-flex items-center justify-center bg-cyan-600 hover:bg-cyan-700 text-white rounded text-[10px] font-black cursor-pointer"
                    title="Perbesar lebar kertas (+5%)"
                  >
                    Lebar+
                  </button>
                </div>

                {/* Skala Kertas (- / +) */}
                <div className="inline-flex items-center bg-amber-50 border border-amber-300 rounded-md p-0.5 gap-0.5" title="Perbesar / Perkecil Skala Kertas">
                  <button
                    type="button"
                    onClick={() => adjustPaperScale(-5)}
                    className="px-1.5 h-5 inline-flex items-center justify-center bg-white hover:bg-slate-100 text-slate-800 rounded text-[10px] font-black border border-slate-200 cursor-pointer"
                    title="Perkecil skala kertas (-5%)"
                  >
                    Skala-
                  </button>
                  <span className="px-1 text-[10px] font-black text-amber-950">{printScale}%</span>
                  <button
                    type="button"
                    onClick={() => adjustPaperScale(5)}
                    className="px-1.5 h-5 inline-flex items-center justify-center bg-amber-600 hover:bg-amber-700 text-white rounded text-[10px] font-black cursor-pointer"
                    title="Perbesar skala kertas (+5%)"
                  >
                    Skala+
                  </button>
                </div>

                {/* Toggle Margin Inline (Ki/Ka/At/Bw) */}
                <button
                  type="button"
                  onClick={() => setShowInlineMargins((v) => !v)}
                  className={`h-6 px-1.5 inline-flex items-center gap-1 rounded-md text-[10px] font-bold border cursor-pointer transition-colors ${
                    showInlineMargins
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                  }`}
                  title="Tampilkan / Sembunyikan kontrol batas Ki/Ka/At/Bw"
                >
                  <SlidersHorizontal size={11} />
                  <span>Margin</span>
                </button>

                {showInlineMargins && (
                  <div className="inline-flex items-center bg-indigo-50 border border-indigo-200 rounded-md p-0.5 gap-0.5">
                    {(
                      [
                        { side: 'left', short: 'Ki', title: 'Kiri' },
                        { side: 'right', short: 'Ka', title: 'Kanan' },
                        { side: 'top', short: 'At', title: 'Atas' },
                        { side: 'bottom', short: 'Bw', title: 'Bawah' }
                      ] as const
                    ).map(({ side, short, title }) => (
                      <div key={side} className="inline-flex items-center gap-0.5 bg-white border border-indigo-200 rounded px-0.5">
                        <span className="text-[9px] font-black text-indigo-900" title={`Batas ${title}`}>
                          {short}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustPaperMargin(side, -2)}
                          className="w-4 h-4 inline-flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-800 rounded text-[9px] font-black cursor-pointer"
                        >
                          -
                        </button>
                        <span className="text-[9px] font-mono font-bold text-slate-800 min-w-[14px] text-center">
                          {paperMargins[side]}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustPaperMargin(side, 2)}
                          className="w-4 h-4 inline-flex items-center justify-center bg-indigo-600 hover:bg-indigo-700 text-white rounded text-[9px] font-black cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={resetPaperLayout}
                      className="px-1.5 h-4 inline-flex items-center justify-center bg-white hover:bg-slate-100 text-blue-700 border border-indigo-200 rounded text-[9px] font-bold cursor-pointer"
                      title="Kembalikan margin & ukuran kertas standar"
                    >
                      Reset
                    </button>
                  </div>
                )}

                {/* Fit Layar vs 1:1 Ukuran Kertas Asli */}
                <button
                  type="button"
                  onClick={() => setIsFullPaperWidth((v) => !v)}
                  className={`h-6 px-1.5 inline-flex items-center gap-1 rounded-md text-[10px] font-bold border cursor-pointer transition-colors ${
                    isFullPaperWidth
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                  title={isFullPaperWidth ? 'Kertas otomatis Fit penuh ke lebar layar (proporsi kertas tetap terjaga)' : 'Klik agar kertas memenuhi lebar layar secara proporsional'}
                >
                  {isFullPaperWidth ? <Maximize2 size={11} /> : <Minimize2 size={11} />}
                  <span>{isFullPaperWidth ? 'Fit' : '1:1'}</span>
                </button>

                {/* Perluas Kertas (Sembunyikan/Buka Panel Samping Kanan) */}
                <button
                  type="button"
                  onClick={() => setIsRightPanelCollapsed((v) => !v)}
                  className={`h-6 px-1.5 inline-flex items-center gap-1 rounded-md text-[10px] font-bold border cursor-pointer transition-colors ${
                    isRightPanelCollapsed
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                  }`}
                  title={isRightPanelCollapsed ? 'Tampilkan panel samping kanan' : 'Sembunyikan panel kanan agar kertas lebih luas'}
                >
                  {isRightPanelCollapsed ? <PanelRightOpen size={11} /> : <PanelRightClose size={11} />}
                  <span className="hidden sm:inline">{isRightPanelCollapsed ? 'Panel' : 'Luas'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => openReportPreview(currentStudent?.idSiswa)}
                  className="h-6 px-1.5 inline-flex items-center gap-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md text-[10px] font-bold cursor-pointer shadow-2xs"
                  title="Preview Rapor Layar Penuh"
                  aria-label="Preview Rapor"
                >
                  <Eye size={11} className="text-amber-300" />
                  <span className="hidden sm:inline">Preview</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintAllPages}
                  className="h-6 px-2 inline-flex items-center gap-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-[10px] font-black cursor-pointer shadow-2xs"
                  title="Cetak Semua Halaman"
                  aria-label="Cetak Semua Halaman"
                >
                  <Printer size={11} className="text-amber-300" />
                  <span>Cetak</span>
                </button>

                <div className="inline-flex items-center rounded-md bg-slate-100 p-0.5 border border-slate-300 gap-0.5">
                  {scrollBarMode === 'compact' ? (
                    <button
                      type="button"
                      onClick={() => setScrollBarMode('full')}
                      className="w-5 h-5 inline-flex items-center justify-center rounded text-blue-700 hover:bg-blue-50 cursor-pointer"
                      title="Tampilkan nomor halaman 1-6"
                    >
                      <Maximize2 size={11} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setScrollBarMode('compact')}
                      className="w-5 h-5 inline-flex items-center justify-center rounded text-slate-700 hover:bg-slate-200 cursor-pointer"
                      title="Rampingkan bilah"
                    >
                      <Minimize2 size={11} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setScrollBarMode('hidden')}
                    className="w-5 h-5 inline-flex items-center justify-center rounded text-rose-700 hover:bg-rose-50 cursor-pointer"
                    title="Sembunyikan bilah ini"
                  >
                    <EyeOff size={11} />
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white p-1 sm:p-2 print:bg-white print:p-0 print:border-none print:block flex flex-col xl:flex-row items-start justify-center gap-3">
            <div
              ref={paperStageRef}
              onClick={(e) => {
                if (!isFormatPainterActive || !formatPainterStyleRef.current) return;
                const target = e.target as HTMLElement | null;
                const cell = target?.closest('td, th, p, div');
                if (cell instanceof HTMLElement && !cell.classList.contains('no-print')) {
                  const snap = formatPainterStyleRef.current;
                  cell.style.fontFamily = snap.fontFamily;
                  cell.style.fontWeight = snap.fontWeight;
                  cell.style.fontStyle = snap.fontStyle;
                  cell.style.textDecorationLine = snap.textDecorationLine;
                  cell.style.color = snap.color;
                  if (snap.backgroundColor !== 'transparent') {
                    cell.style.backgroundColor = snap.backgroundColor;
                  }
                  cell.style.textAlign = snap.textAlign;
                  setIsFormatPainterActive(false);
                  formatPainterStyleRef.current = null;
                  showSaveNotification('Format Painter berhasil diterapkan ke bagian terpilih');
                }
              }}
              className={`printable-print-zone report-script-${printScriptMode} ${
                showFormattingMarks ? 'show-formatting-marks' : ''
              } ${
                isFormatPainterActive ? 'format-painter-active' : ''
              } w-full xl:flex-1 min-w-0 overflow-x-auto space-y-6 print:space-y-0 print:overflow-visible print:block scroll-smooth pb-4 print:pb-0 bg-white`}
              style={{ ['--screen-paper-zoom' as string]: effectiveScreenZoom.toFixed(3) }}
            >
            {studentsToPrint.map((student, sIndex) => {
              const semestersToRender: SemesterType[] =
                printSemesterScope === 'Gabungan' ? ['Ganjil', 'Genap'] : [printSemesterScope];
              const studentP5Projek = db.p5Projek.filter((p) => p.kelas === selectedKelas);

            return (
              <div key={student.idSiswa} className="print-student-container space-y-6 print:space-y-0">
                {/* Indikator halaman untuk mode batch preview di layar */}
                {printScope === 'batch' && (
                  <div
                    className="no-print mx-auto flex items-center justify-between text-xs text-slate-700 bg-white/90 px-3 py-1.5 rounded-lg border border-slate-300 shadow-2xs font-mono"
                    style={{ maxWidth: displayedPaperWidthPx > 0 ? displayedPaperWidthPx : undefined }}
                  >
                    <span>
                      Siswa ke-{sIndex + 1} dari {studentsToPrint.length}
                    </span>
                    <span className="font-bold text-slate-900">{student.namaSiswa}</span>
                  </div>
                )}

                {/* HALAMAN 1: KAVER RAPOR */}
                {(printMode === 'kaver' || printMode === 'keduanya') && (
                  <div id="print-hal-1-kaver" className="scroll-mt-20">
                    <div
                      className="no-print mx-auto mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-bold text-slate-700 px-1"
                      style={{ maxWidth: displayedPaperWidthPx > 0 ? displayedPaperWidthPx : undefined }}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-white">Halaman 1</span>
                        <span>Kaver Rapor</span>
                        <span className="text-slate-500 font-mono font-normal">
                          • {paperSize} {paperOrientation === 'portrait' ? 'Vertikal' : 'Horizontal'} ({effectivePaperWidthMm}×{effectivePaperHeightMm}mm)
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setLogoEditorModalOpen(true)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white hover:bg-blue-50 text-blue-700 border border-blue-300 shadow-2xs cursor-pointer"
                      >
                        <ImageIcon size={11} />
                        <span>Atur &amp; Ganti Logo Kaver</span>
                      </button>
                    </div>
                    <div
                      className={`report-typography-scope report-paper-sheet bg-white ${sheetOrientationClass} mx-auto shadow-2xs border border-slate-200 print:border-none print:shadow-none print:p-0 print:m-0 print:bg-white print:max-w-none print:w-full text-slate-900 print-page-break ${printMode === 'kaver' ? 'print-last-sheet' : ''} relative`}
                      style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
                    >
                      <ReportCoverPage sekolah={db.sekolah} student={student} paperSize={paperSize} paperOrientation={paperOrientation} fontFamily={printFontFamily} fontSize={printFontSize} />
                    </div>
                  </div>
                )}

                {/* HALAMAN 2: RAPOR PESERTA DIDIK (IDENTITAS SEKOLAH) */}
                {(printMode === 'identitas' || printMode === 'keduanya') && (
                  <div id="print-hal-2-sekolah" className="scroll-mt-20">
                    <div
                      className="no-print mx-auto mb-1.5 flex items-center justify-between text-[10.5px] font-bold text-slate-700 px-1"
                      style={{ maxWidth: displayedPaperWidthPx > 0 ? displayedPaperWidthPx : undefined }}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-white">
                          Halaman {printMode === 'identitas' ? 1 : 2}
                        </span>
                        <span>Identitas Satuan Pendidikan</span>
                      </span>
                    </div>
                    <div
                      className={`report-typography-scope report-paper-sheet bg-white ${sheetOrientationClass} mx-auto shadow-2xs border border-slate-200 print:border-none print:shadow-none print:p-0 print:m-0 print:bg-white print:max-w-none print:w-full text-slate-900 print-page-break relative`}
                      style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
                    >
                      <ReportSchoolIdentityPage sekolah={db.sekolah} paperSize={paperSize} paperOrientation={paperOrientation} fontFamily={printFontFamily} fontSize={printFontSize} />
                    </div>
                  </div>
                )}

                {/* HALAMAN 3: IDENTITAS PESERTA DIDIK (BIODATA LENGKAP SISWA) */}
                {(printMode === 'identitas' || printMode === 'keduanya') && (
                  <div id="print-hal-3-siswa" className="scroll-mt-20">
                    <div
                      className="no-print mx-auto mb-1.5 flex items-center justify-between text-[10.5px] font-bold text-slate-700 px-1"
                      style={{ maxWidth: displayedPaperWidthPx > 0 ? displayedPaperWidthPx : undefined }}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-white">
                          Halaman {printMode === 'identitas' ? 2 : 3}
                        </span>
                        <span>Identitas Peserta Didik</span>
                      </span>
                    </div>
                    <div
                      className={`report-typography-scope report-paper-sheet bg-white ${sheetOrientationClass} mx-auto shadow-2xs border border-slate-200 print:border-none print:shadow-none print:p-0 print:m-0 print:bg-white print:max-w-none print:w-full text-slate-900 print-page-break ${printMode === 'identitas' ? 'print-last-sheet' : ''} relative`}
                      style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
                    >
                      <ReportStudentIdentityPage sekolah={db.sekolah} student={student} paperSize={paperSize} paperOrientation={paperOrientation} fontFamily={printFontFamily} fontSize={printFontSize} />
                    </div>
                  </div>
                )}

                {semestersToRender.map((semItem, semIdx) => {
                  const isSem2 = semItem === 'Genap' || semItem === '2';

                  // Nilai akademik siswa per semester
                  const studentScores = filteredMataPelajaran.map((m) => {
                    const sc = findBestMatchingScore(
                      db.nilaiAkademik,
                      student,
                      m.mataPelajaran,
                      semItem,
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
                      student.agama
                    );
                    const lmTitles = resolveLingkupMateriTitles(
                      db.lingkupMateriTitles,
                      selectedKelas,
                      m.mataPelajaran,
                      student.agama
                    );
                    const callName = formatStudentCallName(student.namaSiswa, student.bukuInduk?.namaPanggilan);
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
                        ? getPredikatFromScore(
                            nilaiAkhir,
                            db.kkmSettings?.kktpRanges,
                            kkm,
                            db.kkmSettings
                          )
                        : '-';
                    const liveCapaian =
                      nilaiAkhir > 0
                        ? getCapaianFromScore(
                            nilaiAkhir,
                            db.kkmSettings?.kktpRanges,
                            kkm,
                            db.kkmSettings
                          )
                        : '-';

                    const tpResult =
                      nilaiAkhir > 0
                        ? generateReportDescriptionFromTP(
                            m.mataPelajaran,
                            selectedKelas,
                            nilaiAkhir,
                            db.tujuanPembelajaran,
                            student.namaSiswa,
                            student.agama,
                            db.kkmSettings,
                            student.bukuInduk?.namaPanggilan,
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
                        (hasStaleDesc
                          ? tpResult?.deskripsiPerluPeningkatan
                          : sc?.deskripsiPerluPeningkatan) ||
                        tpResult?.deskripsiPerluPeningkatan ||
                        '';
                    const deskripsiRapor = isManual
                      ? sc?.deskripsiRapor?.trim() || tpResult?.deskripsiRapor || '-'
                      : km?.deskripsiRapor ||
                        (hasStaleDesc ? tpResult?.deskripsiRapor : sc?.deskripsiRapor) ||
                        tpResult?.deskripsiRapor ||
                        '-';

                    const predikat = isManual && sc?.predikat ? sc.predikat : livePredikat;
                    const capaianKompetensi =
                      isManual && sc?.capaianKompetensi ? sc.capaianKompetensi : liveCapaian;

                    return {
                      mapel: m,
                      score: {
                        kkm,
                        formatif,
                        nilaiPts,
                        nilaiAkhir,
                        predikat,
                        capaianKompetensi,
                        deskripsiRapor,
                        deskripsiTercapai,
                        deskripsiPerluPeningkatan
                      },
                      linkedTpKodes: tpResult?.linkedTpKodes || []
                    };
                  });

                  const totalNilai = studentScores.reduce((acc, curr) => acc + curr.score.nilaiAkhir, 0);
                  const scoredCount = studentScores.filter((curr) => curr.score.nilaiAkhir > 0).length;
                  const rataRataNilai = scoredCount > 0 ? (totalNilai / scoredCount).toFixed(2) : '0';

                  const studentEkskul = db.ekstrakurikuler.filter(
                    (e) =>
                      matchesStudentRecord(e, student) &&
                      e.kelas === selectedKelas &&
                      e.semester === semItem
                  );

                  const studentAtt = db.kehadiran.find(
                    (h) =>
                      matchesStudentRecord(h, student) &&
                      h.kelas === selectedKelas &&
                      h.semester === semItem
                  ) || { sakit: 0, izin: 0, alpa: 0 };

                  const studentNote =
                    db.catatanWali.find(
                      (c) =>
                        matchesStudentRecord(c, student) &&
                        c.kelas === selectedKelas &&
                        c.semester === semItem
                    )?.catatanWaliKelas || '';

                  const studentDecision = db.keputusanSiswa?.find(
                    (k) =>
                      matchesStudentRecord(k, student) &&
                      k.kelas === selectedKelas &&
                      k.semester === semItem
                  );

                  const { hasPart2 } = splitAcademicScoresForPages(studentScores);

                  return (
                    <React.Fragment key={semItem}>
                      {/* Penanda Semester di layar saat mode Gabungan */}
                      {printSemesterScope === 'Gabungan' && (
                        <div
                          className="no-print mx-auto px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold flex items-center justify-between"
                          style={{ maxWidth: displayedPaperWidthPx > 0 ? displayedPaperWidthPx : undefined }}
                        >
                          <span>
                            {isSem2 ? '🎓 RAPOR SEMESTER 2 (GENAP) — + KEPUTUSAN' : '📄 RAPOR SEMESTER 1 (GANJIL)'}
                          </span>
                          <span className="text-[10px] text-slate-300 font-mono">{student.namaSiswa}</span>
                        </div>
                      )}

                      {/* HALAMAN 4: LAPORAN HASIL BELAJAR (BAGIAN 1: WAJIB + SENI PILIHAN) */}
                      {(printMode === 'akademik' || printMode === 'keduanya') && (
                        <div id={semIdx === 0 ? 'print-hal-4-rapor' : undefined} className="scroll-mt-20">
                          <div
                            className="no-print mx-auto mb-1.5 flex items-center justify-between text-[10.5px] font-bold text-slate-700 px-1"
                            style={{ maxWidth: displayedPaperWidthPx > 0 ? displayedPaperWidthPx : undefined }}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded bg-slate-800 text-white">
                                Halaman {printMode === 'akademik' ? 1 : 4}
                              </span>
                              <span>Laporan Hasil Belajar (Nilai 1)</span>
                            </span>
                          </div>
                          <div
                            className={`report-typography-scope report-paper-sheet bg-white ${sheetOrientationClass} mx-auto shadow-2xs border border-slate-200 print:border-none print:shadow-none print:p-0 print:m-0 print:bg-white print:max-w-none print:w-full text-slate-900 print-page-break relative`}
                            style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
                          >
                            <ReportAcademicHeaderAndScores
                              student={student}
                              sekolah={db.sekolah}
                              selectedKelas={selectedKelas}
                              selectedFase={selectedFase}
                              semester={semItem}
                              studentScores={studentScores}
                              pagePart={hasPart2 ? 'part1' : 'all'}
                            />
                          </div>
                        </div>
                      )}

                      {/* HALAMAN 5: LANJUTAN TABEL NILAI (SISA MAPEL + MUATAN LOKAL) */}
                      {(printMode === 'akademik' || printMode === 'keduanya') && hasPart2 && (
                        <div id={semIdx === 0 ? 'print-hal-5-nilai' : undefined} className="scroll-mt-20">
                          <div
                            className="no-print mx-auto mb-1.5 flex items-center justify-between text-[10.5px] font-bold text-slate-700 px-1"
                            style={{ maxWidth: displayedPaperWidthPx > 0 ? displayedPaperWidthPx : undefined }}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded bg-slate-800 text-white">
                                Halaman {printMode === 'akademik' ? 2 : 5}
                              </span>
                              <span>Lanjutan Nilai &amp; Muatan Lokal</span>
                            </span>
                          </div>
                          <div
                            className={`report-typography-scope report-paper-sheet bg-white ${sheetOrientationClass} mx-auto shadow-2xs border border-slate-200 print:border-none print:shadow-none print:p-0 print:m-0 print:bg-white print:max-w-none print:w-full text-slate-900 print-page-break relative`}
                            style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
                          >
                            <ReportAcademicHeaderAndScores
                              student={student}
                              sekolah={db.sekolah}
                              selectedKelas={selectedKelas}
                              selectedFase={selectedFase}
                              semester={semItem}
                              studentScores={studentScores}
                              pagePart="part2"
                            />
                          </div>
                        </div>
                      )}

                      {/* HALAMAN 6: EKSTRAKURIKULER, KETIDAKHADIRAN, KEPUTUSAN (SEM 2) & TTD */}
                      {(printMode === 'akademik' || printMode === 'keduanya') && (
                        <div id={semIdx === 0 ? 'print-hal-5-ttd' : undefined} className="scroll-mt-20">
                          <div
                            className="no-print mx-auto mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-bold text-slate-700 px-1"
                            style={{ maxWidth: displayedPaperWidthPx > 0 ? displayedPaperWidthPx : undefined }}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded bg-slate-800 text-white">
                                Halaman {printMode === 'akademik' ? (hasPart2 ? 3 : 2) : (hasPart2 ? 6 : 5)}
                              </span>
                              <span>
                                {printShowEkskul
                                  ? 'Ekstrakurikuler, Ketidakhadiran & Pengesahan'
                                  : 'Ketidakhadiran & Pengesahan (Ekskul Disembunyikan)'}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setPrintShowEkskul(!printShowEkskul)}
                              className={`inline-flex items-center gap-1 h-6 px-2 rounded-md border text-[10.5px] font-bold cursor-pointer transition-colors ${
                                printShowEkskul
                                  ? 'bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 border-slate-300'
                                  : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-2xs'
                              }`}
                              title={printShowEkskul ? 'Sembunyikan tabel Ekstrakurikuler' : 'Tampilkan kembali tabel Ekstrakurikuler'}
                            >
                              {printShowEkskul ? <EyeOff size={11} /> : <Eye size={11} />}
                              <span>{printShowEkskul ? 'Sembunyikan Ekstrakurikuler' : 'Tampilkan Ekstrakurikuler'}</span>
                            </button>
                          </div>
                          <div
                            className={`report-typography-scope report-paper-sheet bg-white ${sheetOrientationClass} mx-auto shadow-2xs border border-slate-200 print:border-none print:shadow-none print:p-0 print:m-0 print:bg-white print:max-w-none print:w-full text-slate-900 print-page-break ${printMode === 'akademik' && semIdx === semestersToRender.length - 1 ? 'print-last-sheet' : ''} flex flex-col justify-between relative`}
                            style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
                          >
                            <div>
                              {/* EKSTRAKURIKULER (5 BARIS) */}
                              {printShowEkskul && (
                                <ReportExtracurricularTable studentEkskul={studentEkskul} minRows={5} />
                              )}

                              {/* KETIDAKHADIRAN, KEPUTUSAN (SEMESTER 2), CATATAN WALI & TTD */}
                              <ReportBottomSection
                                semester={semItem}
                                student={student}
                                selectedKelas={selectedKelas}
                                sekolah={db.sekolah}
                                waliKelasGuru={waliKelasGuru}
                                catatanWaliKelas={studentNote}
                                kehadiran={studentAtt}
                                keputusan={studentDecision}
                                pengesahanOleh={pengesahanOleh}
                                onEditKeputusan={
                                  isSem2 ? () => setActiveMenu('ket_naik_kelas') : undefined
                                }
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      {/* HALAMAN CETAK RAPOR PTS (PENILAIAN TENGAH SEMESTER - FORMAT 4 KOLOM KURIKULUM MERDEKA) */}
                      {printMode === 'pts' && (() => {
                        const ptsStudentScores = filteredMataPelajaran.map((mapel) => {
                          const sc = findBestMatchingScore(
                            db.nilaiAkademik,
                            student,
                            mapel.mataPelajaran,
                            semItem,
                            selectedKelas
                          );
                          const kkm = mapel.kkm ?? sc?.kkm ?? 75;
                          const formatif = sc?.formatif;
                          const ptsScore = sc?.pts;
                          const ptsParts = [formatif, ptsScore].filter(
                            (v): v is number => typeof v === 'number' && !Number.isNaN(v)
                          );
                          const hasKm = Boolean(sc && hasKurikulumMerdekaInputs(sc));
                          const matchedTps = getMatchedTpsForSubjectAndStudent(
                            mapel.mataPelajaran,
                            selectedKelas,
                            db.tujuanPembelajaran,
                            student.agama
                          );
                          const lmTitles = resolveLingkupMateriTitles(
                            db.lingkupMateriTitles,
                            selectedKelas,
                            mapel.mataPelajaran,
                            student.agama
                          );
                          const callName = formatStudentCallName(
                            student.namaSiswa,
                            student.bukuInduk?.namaPanggilan
                          );
                          const km =
                            hasKm && sc
                              ? calculateKurikulumMerdekaScores(
                                  sc,
                                  matchedTps,
                                  mapel.mataPelajaran,
                                  lmTitles,
                                  db.kkmSettings,
                                  callName,
                                  kkm
                                )
                              : null;

                          const nilaiAkhir =
                            ptsParts.length > 0
                              ? Math.round(ptsParts.reduce((a, b) => a + b, 0) / ptsParts.length)
                              : km && km.nilaiAkhir > 0
                              ? km.nilaiAkhir
                              : sc?.nilaiAkhir || 0;

                          const livePredikat =
                            nilaiAkhir > 0
                              ? getPredikatFromScore(
                                  nilaiAkhir,
                                  db.kkmSettings?.kktpRanges,
                                  kkm,
                                  db.kkmSettings
                                )
                              : '-';
                          const liveCapaian =
                            nilaiAkhir > 0
                              ? getCapaianFromScore(
                                  nilaiAkhir,
                                  db.kkmSettings?.kktpRanges,
                                  kkm,
                                  db.kkmSettings
                                )
                              : '-';
                          const tpRes =
                            nilaiAkhir > 0
                              ? generateReportDescriptionFromTP(
                                  mapel.mataPelajaran,
                                  selectedKelas,
                                  nilaiAkhir,
                                  db.tujuanPembelajaran,
                                  student.namaSiswa,
                                  student.agama,
                                  db.kkmSettings,
                                  student.bukuInduk?.namaPanggilan,
                                  kkm
                                )
                              : null;

                          const isManual = Boolean(sc?.isManualDescription);
                          const hasStaleDesc =
                            !sc?.deskripsiRapor?.trim() ||
                            hasLegacyGenericDescription(sc) ||
                            (livePredikat !== 'Cukup' &&
                              (sc.deskripsiRapor.toLowerCase().includes('penguasaan yang cukup') ||
                                (sc.deskripsiTercapai || '')
                                  .toLowerCase()
                                  .includes('penguasaan yang cukup'))) ||
                            sc.predikat !== livePredikat ||
                            sc.kkm !== kkm ||
                            (ptsParts.length > 0 && nilaiAkhir !== sc?.nilaiAkhir);

                          const deskripsiTercapai = isManual
                            ? sc?.deskripsiTercapai || ''
                            : ptsParts.length > 0
                            ? tpRes?.deskripsiTercapai || ''
                            : km?.deskripsiTercapai ||
                              (hasStaleDesc ? tpRes?.deskripsiTercapai : sc?.deskripsiTercapai) ||
                              tpRes?.deskripsiTercapai ||
                              '';

                          const deskripsiPerluPeningkatan = isManual
                            ? sc?.deskripsiPerluPeningkatan || ''
                            : ptsParts.length > 0
                            ? tpRes?.deskripsiPerluPeningkatan || ''
                            : km?.deskripsiPerluPeningkatan ||
                              (hasStaleDesc
                                ? tpRes?.deskripsiPerluPeningkatan
                                : sc?.deskripsiPerluPeningkatan) ||
                              tpRes?.deskripsiPerluPeningkatan ||
                              '';

                          const deskripsiRapor = isManual
                            ? sc?.deskripsiRapor?.trim() || tpRes?.deskripsiRapor || '-'
                            : ptsParts.length > 0
                            ? tpRes?.deskripsiRapor || '-'
                            : km?.deskripsiRapor ||
                              (hasStaleDesc ? tpRes?.deskripsiRapor : sc?.deskripsiRapor) ||
                              tpRes?.deskripsiRapor ||
                              '-';

                          return {
                            mapel,
                            score: {
                              kkm,
                              formatif,
                              nilaiPts: ptsScore,
                              nilaiAkhir,
                              predikat: isManual && sc?.predikat ? sc.predikat : livePredikat,
                              capaianKompetensi:
                                isManual && sc?.capaianKompetensi ? sc.capaianKompetensi : liveCapaian,
                              deskripsiRapor,
                              deskripsiTercapai,
                              deskripsiPerluPeningkatan
                            },
                            linkedTpKodes: tpRes?.linkedTpKodes || []
                          };
                        });

                        const { hasPart2: ptsHasPart2 } = splitAcademicScoresForPages(ptsStudentScores);
                        const ptsSemLabel = `Tengah Semester ${!isSem2 ? '1 (Ganjil)' : '2 (Genap)'}`;

                        return (
                          <div id={semIdx === 0 ? 'print-hal-pts' : undefined} className="scroll-mt-20 space-y-6 print:space-y-0">
                            <div>
                              <div
                                className="no-print mx-auto mb-1.5 flex items-center justify-between text-[10.5px] font-bold text-slate-700 px-1"
                                style={{ maxWidth: displayedPaperWidthPx > 0 ? displayedPaperWidthPx : undefined }}
                              >
                                <span className="inline-flex items-center gap-1.5">
                                  <span className="px-2 py-0.5 rounded bg-amber-700 text-white">PTS</span>
                                  <span>Laporan Hasil Belajar Tengah Semester (Bagian 1)</span>
                                </span>
                              </div>
                              <div
                                className={`report-typography-scope report-paper-sheet bg-white ${sheetOrientationClass} mx-auto shadow-2xs border border-slate-200 print:border-none print:shadow-none print:p-0 print:m-0 print:bg-white print:max-w-none print:w-full text-slate-900 print-page-break ${!ptsHasPart2 && semIdx === semestersToRender.length - 1 ? 'print-last-sheet' : ''}`}
                                style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
                              >
                                <ReportAcademicHeaderAndScores
                                  student={student}
                                  sekolah={db.sekolah}
                                  selectedKelas={selectedKelas}
                                  selectedFase={selectedFase}
                                  semester={semItem}
                                  studentScores={ptsStudentScores}
                                  pagePart={ptsHasPart2 ? 'part1' : 'all'}
                                  reportTitle="LAPORAN HASIL BELAJAR TENGAH SEMESTER (PTS)"
                                  semesterLabel={ptsSemLabel}
                                />
                                {!ptsHasPart2 && (
                                  <>
                                    {printShowEkskul && (
                                      <div className="mt-4">
                                        <ReportExtracurricularTable studentEkskul={studentEkskul} minRows={5} />
                                      </div>
                                    )}
                                    <ReportBottomSection
                                      semester={semItem}
                                      student={student}
                                      selectedKelas={selectedKelas}
                                      sekolah={db.sekolah}
                                      waliKelasGuru={waliKelasGuru}
                                      catatanWaliKelas={studentNote}
                                      kehadiran={studentAtt}
                                      pengesahanOleh={pengesahanOleh}
                                      hideKeputusan
                                    />
                                  </>
                                )}
                              </div>
                            </div>

                            {ptsHasPart2 && (
                              <div>
                                <div
                                  className="no-print mx-auto mb-1.5 flex items-center justify-between text-[10.5px] font-bold text-slate-700 px-1"
                                  style={{ maxWidth: displayedPaperWidthPx > 0 ? displayedPaperWidthPx : undefined }}
                                >
                                  <span className="inline-flex items-center gap-1.5">
                                    <span className="px-2 py-0.5 rounded bg-amber-700 text-white">PTS</span>
                                    <span>Lanjutan Nilai PTS, Muatan Lokal &amp; Pengesahan</span>
                                  </span>
                                </div>
                                <div
                                  className={`report-typography-scope report-paper-sheet bg-white ${sheetOrientationClass} mx-auto shadow-2xs border border-slate-200 print:border-none print:shadow-none print:p-0 print:m-0 print:bg-white print:max-w-none print:w-full text-slate-900 print-page-break ${semIdx === semestersToRender.length - 1 ? 'print-last-sheet' : ''}`}
                                  style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
                                >
                                  <ReportAcademicHeaderAndScores
                                    student={student}
                                    sekolah={db.sekolah}
                                    selectedKelas={selectedKelas}
                                    selectedFase={selectedFase}
                                    semester={semItem}
                                    studentScores={ptsStudentScores}
                                    pagePart="part2"
                                    reportTitle="LAPORAN HASIL BELAJAR TENGAH SEMESTER (PTS)"
                                    semesterLabel={ptsSemLabel}
                                  />
                                  {printShowEkskul && (
                                    <div className="mt-4">
                                      <ReportExtracurricularTable studentEkskul={studentEkskul} minRows={5} />
                                    </div>
                                  )}
                                  <ReportBottomSection
                                    semester={semItem}
                                    student={student}
                                    selectedKelas={selectedKelas}
                                    sekolah={db.sekolah}
                                    waliKelasGuru={waliKelasGuru}
                                    catatanWaliKelas={studentNote}
                                    kehadiran={studentAtt}
                                    pengesahanOleh={pengesahanOleh}
                                    hideKeputusan
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* HALAMAN P5 (PROJEK PENGUATAN PROFIL PELAJAR PANCASILA) */}
                      {(printMode === 'p5' || printMode === 'keduanya') && (
                        <div id={semIdx === 0 ? 'print-hal-6-p5' : undefined} className="scroll-mt-20">
                          <div
                            className="no-print mx-auto mb-1.5 flex items-center justify-between text-[10.5px] font-bold text-slate-700 px-1"
                            style={{ maxWidth: displayedPaperWidthPx > 0 ? displayedPaperWidthPx : undefined }}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded bg-violet-700 text-white">P5</span>
                              <span>Rapor Projek Penguatan Profil Pelajar Pancasila</span>
                            </span>
                          </div>
                          <div
                            className={`report-typography-scope report-paper-sheet bg-white ${sheetOrientationClass} mx-auto shadow-2xs border border-slate-200 print:border-none print:shadow-none print:p-0 print:m-0 print:bg-white print:max-w-none print:w-full text-slate-900 print-page-break ${semIdx === semestersToRender.length - 1 ? 'print-last-sheet' : ''}`}
                            style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
                          >
                            <div className="print-kop-header pb-4 border-b-2 border-slate-900 mb-6 flex items-center justify-between gap-4">
                              <div className="shrink-0 flex items-center justify-center min-w-[64px]">
                                <LogoKabupaten
                                  url={db.sekolah.logoKiriUrl}
                                  size={68}
                                  maxScale={145}
                                  label="Logo Pemda"
                                />
                              </div>

                              <div className="flex-1 text-center min-w-0">
                                <div className="uppercase tracking-widest text-xs font-bold text-slate-700">
                                  {db.sekolah.namaPemerintah ||
                                    'PEMERINTAH KABUPATEN PEGUNUNGAN BINTANG'}
                                </div>
                                <div className="uppercase tracking-widest text-xs font-bold text-slate-700">
                                  {db.sekolah.namaInstansi || 'DINAS PENDIDIKAN DAN PENGAJARAN'}
                                </div>
                                <h1 className="text-xl sm:text-2xl font-black tracking-wide text-slate-900 uppercase my-0.5">
                                  {db.sekolah.namaSekolah}
                                </h1>
                                <p className="text-[11px] text-slate-600 leading-tight">
                                  Alamat: {db.sekolah.alamat}, Distrik {db.sekolah.distrikKecamatan},
                                  Kab. {db.sekolah.kabupaten}, Prov. {db.sekolah.provinsi}
                                </p>
                              </div>

                              <div className="shrink-0 flex items-center justify-center min-w-[64px]">
                                <LogoTutWuriHandayani
                                  url={db.sekolah.logoKananUrl}
                                  size={68}
                                  maxScale={145}
                                  label="Logo Tut Wuri Handayani"
                                />
                              </div>
                            </div>

                            <div className="text-center mb-6">
                              <h2 className="text-sm font-extrabold tracking-wider uppercase underline underline-offset-4">
                                RAPOR PROJEK PENGUATAN PROFIL PELAJAR PANCASILA (P5)
                              </h2>
                              <span className="text-[11px] font-semibold text-slate-600 block mt-1">
                                TAHUN PELAJARAN {db.sekolah.tahunPelajaran} • SEMESTER{' '}
                                {semItem.toUpperCase()}
                              </span>
                            </div>

                            {/* IDENTITAS */}
                            <div className="grid grid-cols-2 gap-x-8 gap-y-1.5 text-xs pb-4 border-b border-slate-300 mb-6">
                              <div className="space-y-1">
                                <div className="flex">
                                  <span className="w-[9.5em] shrink-0 text-slate-600">Nama Siswa</span>
                                  <span className="w-[1.1em] shrink-0">:</span>
                                  <span className="font-bold text-slate-900">{student.namaSiswa}</span>
                                </div>
                                <div className="flex">
                                  <span className="w-[9.5em] shrink-0 text-slate-600">NISN / NIS</span>
                                  <span className="w-[1.1em] shrink-0">:</span>
                                  <span className="font-mono text-slate-800">
                                    {student.nisn &&
                                    !student.nisn.startsWith('BLM_') &&
                                    student.nisn !== '-'
                                      ? student.nisn
                                      : '-'}{' '}
                                    /{' '}
                                    {student.nis && student.nis !== '-' ? student.nis : '-'}
                                  </span>
                                </div>
                              </div>

                              <div className="space-y-1">
                                <div className="flex">
                                  <span className="w-[9.5em] shrink-0 text-slate-600">Kelas / Rombel</span>
                                  <span className="w-[1.1em] shrink-0">:</span>
                                  <span className="font-bold text-slate-900">
                                    {selectedKelas}{' '}
                                    {db.sekolah.rombel && db.sekolah.kelas === selectedKelas
                                      ? `(${db.sekolah.rombel})`
                                      : ''}
                                  </span>
                                </div>
                                <div className="flex">
                                  <span className="w-[9.5em] shrink-0 text-slate-600">Fase</span>
                                  <span className="w-[1.1em] shrink-0">:</span>
                                  <span className="font-bold text-slate-900">Fase {selectedFase}</span>
                                </div>
                                <div className="flex">
                                  <span className="w-[9.5em] shrink-0 text-slate-600">Tahun Pelajaran</span>
                                  <span className="w-[1.1em] shrink-0">:</span>
                                  <span className="font-semibold text-slate-800">
                                    {db.sekolah.tahunPelajaran}
                                  </span>
                                </div>
                              </div>
                            </div>

                          {/* PROJEK ROWS */}
                          {studentP5Projek.map((pr, pIdx) => {
                            const studentP5Scores = db.p5Nilai.filter(
                              (n) => n.idProjek === pr.idProjek && matchesStudentRecord(n, student)
                            );

                            return (
                              <div key={pr.idProjek} className="mb-6">
                                <div className="bg-white p-2.5 border border-slate-900 border-b-0">
                                  <span className="text-[10px] font-bold text-slate-900 uppercase block">
                                    Projek {pIdx + 1} • {pr.tema}
                                  </span>
                                  <h4 className="text-xs font-bold text-slate-900">{pr.namaProjek}</h4>
                                </div>

                                <table className="w-full text-[11px] border-collapse border border-slate-900 bg-white">
                                  <thead>
                                    <tr className="bg-white text-slate-900">
                                      <th
                                        rowSpan={2}
                                        className="border border-slate-900 py-1.5 px-2 text-center w-8"
                                      >
                                        No
                                      </th>
                                      <th
                                        rowSpan={2}
                                        className="border border-slate-900 py-1.5 px-3 text-left w-52"
                                      >
                                        Dimensi &amp; Elemen
                                      </th>
                                      <th
                                        colSpan={4}
                                        className="border border-slate-900 py-1 px-1 text-center"
                                      >
                                        Capaian
                                      </th>
                                      <th
                                        rowSpan={2}
                                        className="border border-slate-900 py-1.5 px-3 text-left"
                                      >
                                        Catatan Perkembangan
                                      </th>
                                    </tr>
                                    <tr className="bg-white text-slate-900 text-[10px]">
                                      <th className="border border-slate-900 py-1 px-1 text-center w-10">BB</th>
                                      <th className="border border-slate-900 py-1 px-1 text-center w-10">MB</th>
                                      <th className="border border-slate-900 py-1 px-1 text-center w-10">BSH</th>
                                      <th className="border border-slate-900 py-1 px-1 text-center w-10">SB</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {studentP5Scores.map((sc, scIdx) => (
                                      <tr key={`${sc.id}_${sc.dimensi}_${scIdx}`} className="border-t border-slate-900">
                                        <td className="border border-slate-900 py-1.5 px-2 text-center font-mono">
                                          {scIdx + 1}
                                        </td>
                                        <td className="border border-slate-900 py-1.5 px-3 font-semibold text-slate-800">
                                          {sc.dimensi} ({sc.elemen})
                                        </td>
                                        <td className="border border-slate-900 py-1.5 px-1 text-center font-black">
                                          {sc.capaian === 'BB' && '✓'}
                                        </td>
                                        <td className="border border-slate-900 py-1.5 px-1 text-center font-black">
                                          {sc.capaian === 'MB' && '✓'}
                                        </td>
                                        <td className="border border-slate-900 py-1.5 px-1 text-center font-black">
                                          {sc.capaian === 'BSH' && '✓'}
                                        </td>
                                        <td className="border border-slate-900 py-1.5 px-1 text-center font-black">
                                          {sc.capaian === 'SB' && '✓'}
                                        </td>
                                        <td className="border border-slate-900 py-1.5 px-3 text-slate-700">
                                          {sc.deskripsi}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            );
                          })}

                          {/* TANDA TANGAN */}
                          <div className="text-xs pt-4">
                            <div className="text-right mb-6">
                              <span>
                                {db.sekolah.tempatRapor || 'Balil'},{' '}
                                {db.sekolah.tanggalRapor || '19 Desember 2026'}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-8 text-center">
                              <div>
                                <p className="font-semibold text-slate-800 mb-16">Wali Murid</p>
                                <div className="border-b border-slate-900 w-48 mx-auto"></div>
                                <p className="text-[11px] text-slate-500 mt-1">
                                  ( ............................................ )
                                </p>
                              </div>

                              <div>
                                <p className="font-semibold text-slate-800 mb-16">
                                  Wali Kelas {selectedKelas}
                                </p>
                                <p className="font-bold underline text-slate-900">
                                  {waliKelasGuru.namaGuru}
                                </p>
                                <p className="text-[11px] font-mono text-slate-600">
                                  NIP. {waliKelasGuru.nip || '-'}
                                </p>
                              </div>
                            </div>

                            <div className="text-center mt-8">
                              <p className="font-semibold text-slate-800 mb-16">
                                Kepala Sekolah {db.sekolah.namaSekolah}
                              </p>
                              <p className="font-bold underline text-slate-900">
                                {db.sekolah.namaKepalaSekolah}
                              </p>
                              <p className="text-[11px] font-mono text-slate-600">
                                NIP. {db.sekolah.nipKepalaSekolah}
                              </p>
                            </div>
                          </div>
                          </div>
                        </div>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            );
          })}
          </div>

          {/* PANEL KONTROL SAMPING KANAN (DAPAT DISEMBUNYIKAN AGAR KERTAS LEBIH LEBAR) */}
          {isRightPanelCollapsed ? (
            <div className="no-print print:hidden sticky top-16 shrink-0">
              <button
                type="button"
                onClick={() => setIsRightPanelCollapsed(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-blue-50 text-blue-800 border-2 border-[#0022dd] rounded-lg shadow-md text-[11px] font-bold cursor-pointer"
                title="Buka panel samping kanan"
              >
                <PanelRightOpen size={14} />
                <span>Panel</span>
              </button>
            </div>
          ) : (
          <aside className="w-full xl:w-[225px] shrink-0 space-y-3 no-print print:hidden sticky top-16">
            <div className="bg-white border border-slate-400 p-2 text-[11px] text-black shadow-md space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Petunjuk :</span>
                <button
                  type="button"
                  onClick={() => setIsRightPanelCollapsed(true)}
                  className="inline-flex items-center gap-0.5 text-[10px] font-bold text-blue-700 hover:underline cursor-pointer"
                  title="Sembunyikan panel kanan agar kertas lebih lebar"
                >
                  <PanelRightClose size={12} />
                  <span>Tutup</span>
                </button>
              </div>
              <ol className="list-decimal pl-4 space-y-0.5 text-[10px] leading-snug">
                <li>
                  Pilih <strong className="text-red-600">Lengkap</strong> lalu klik <strong className="text-emerald-700">Cetak</strong>.
                </li>
                <li>
                  Gunakan <strong className="text-cyan-700">Lebar-/+</strong> &amp; <strong className="text-amber-700">Skala-/+</strong> untuk atur lebar &amp; skala kertas.
                </li>
              </ol>
            </div>

            <div className="space-y-2">
              <div>
                <label className="block bg-black text-white font-serif font-bold text-[11px] px-2 py-0.5">
                  Ganti Tempat dan Tanggal
                </label>
                <input
                  type="text"
                  value={tempatTanggalInput}
                  onChange={(e) => handleTempatTanggalChange(e.target.value)}
                  placeholder="Contoh: Balil, 23 Desember 2026"
                  className="w-full bg-white border-2 border-[#ff0000] px-2 py-1 text-[11px] font-semibold text-black focus:outline-none"
                />
              </div>

              <div>
                <label className="block bg-black text-white font-serif font-bold text-[11px] px-2 py-0.5">
                  Pengesahan Oleh
                </label>
                <input
                  type="text"
                  list="pengesahan-rapor-options"
                  value={pengesahanOleh}
                  onChange={(e) => setPengesahanOleh(e.target.value)}
                  placeholder="Kepala Sekolah"
                  className="w-full bg-white border-2 border-[#ff0000] px-2 py-1 text-[11px] font-semibold text-black focus:outline-none"
                />
                <datalist id="pengesahan-rapor-options">
                  <option value="Kepala Sekolah" />
                  <option value="Plt. Kepala Sekolah" />
                  <option value="Komite Sekolah" />
                </datalist>
              </div>

              {/* KONTROL LEBAR, SKALA KERTAS & BATAS KIRI, KANAN, ATAS, BAWAH */}
              <div className="bg-white border-2 border-[#0022dd] p-2 shadow-md space-y-1.5 text-[11px] text-black">
                <div className="flex items-center justify-between border-b border-slate-300 pb-1">
                  <span className="font-serif font-bold text-[11px] text-slate-900">
                    Atur Kertas &amp; Batas (Print)
                  </span>
                  <button
                    type="button"
                    onClick={resetPaperLayout}
                    className="text-[10px] font-bold text-blue-700 hover:underline cursor-pointer"
                    title="Kembalikan margin, lebar & ukuran kertas standar"
                  >
                    Reset
                  </button>
                </div>

                {/* Lebar Kertas */}
                <div className="flex items-center justify-between gap-1 bg-cyan-50 border border-cyan-300 px-2 py-1 rounded">
                  <span className="font-bold text-[10.5px] text-cyan-950">Lebar Kertas</span>
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => adjustPaperWidth(-5)}
                      className="w-5 h-5 inline-flex items-center justify-center bg-white hover:bg-slate-100 border border-slate-400 rounded font-black text-xs cursor-pointer"
                      title="Perkecil lebar kertas (-5%)"
                    >
                      -
                    </button>
                    <span className="w-9 text-center font-mono font-black text-[10.5px] text-cyan-950">
                      {paperWidthPercent}%
                    </span>
                    <button
                      type="button"
                      onClick={() => adjustPaperWidth(5)}
                      className="w-5 h-5 inline-flex items-center justify-center bg-cyan-600 hover:bg-cyan-700 text-white rounded font-black text-xs cursor-pointer"
                      title="Perbesar lebar kertas (+5%)"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Skala Kertas */}
                <div className="flex items-center justify-between gap-1 bg-amber-50 border border-amber-200 px-2 py-1 rounded">
                  <span className="font-bold text-[10.5px] text-amber-950">Ukuran Kertas</span>
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => adjustPaperScale(-5)}
                      className="w-5 h-5 inline-flex items-center justify-center bg-white hover:bg-slate-100 border border-slate-400 rounded font-black text-xs cursor-pointer"
                      title="Perkecil skala kertas (-5%)"
                    >
                      -
                    </button>
                    <span className="w-9 text-center font-mono font-black text-[10.5px] text-amber-950">
                      {printScale}%
                    </span>
                    <button
                      type="button"
                      onClick={() => adjustPaperScale(5)}
                      className="w-5 h-5 inline-flex items-center justify-center bg-amber-600 hover:bg-amber-700 text-white rounded font-black text-xs cursor-pointer"
                      title="Perbesar skala kertas (+5%)"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Batas Kiri, Kanan, Atas, Bawah */}
                <div className="space-y-1">
                  {(
                    [
                      { side: 'left', label: 'Samping Kiri' },
                      { side: 'right', label: 'Samping Kanan' },
                      { side: 'top', label: 'Bagian Atas' },
                      { side: 'bottom', label: 'Bagian Bawah' }
                    ] as const
                  ).map(({ side, label }) => (
                    <div key={side} className="flex items-center justify-between gap-1 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded">
                      <span className="font-semibold text-[10px] text-slate-800">{label}</span>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => adjustPaperMargin(side, -2)}
                          className="w-5 h-4 inline-flex items-center justify-center bg-white hover:bg-slate-200 border border-slate-400 rounded font-black text-[11px] cursor-pointer"
                          title={`Perkecil ${label} (-2mm)`}
                        >
                          -
                        </button>
                        <span className="w-9 text-center font-mono font-bold text-[10px] text-indigo-900">
                          {paperMargins[side]}mm
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustPaperMargin(side, 2)}
                          className="w-5 h-4 inline-flex items-center justify-center bg-blue-600 hover:bg-blue-700 text-white rounded font-black text-[11px] cursor-pointer"
                          title={`Perbesar ${label} (+2mm)`}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* TOMBOL ATUR & GANTI LOGO KAVER */}
              <button
                type="button"
                onClick={() => setLogoEditorModalOpen(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-xs text-[11px] font-bold cursor-pointer"
              >
                <ImageIcon size={13} />
                <span>Ganti &amp; Atur Logo Kaver (cm)</span>
              </button>
            </div>
          </aside>
          )}
        </div>
        </div>
      )}

      {/* Modal Editor Logo dari Toolbar / Sidebar */}
      <CoverLogoEditorModal
        isOpen={logoEditorModalOpen}
        initialSlot="top"
        onClose={() => setLogoEditorModalOpen(false)}
      />
    </div>
  );
};
