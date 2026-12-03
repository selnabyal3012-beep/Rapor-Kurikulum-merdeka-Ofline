import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  FileText,
  Printer,
  ChevronLeft,
  ChevronRight,
  User,
  School,
  Calendar,
  MapPin,
  Edit3,
  CheckCircle2,
  X,
  Save,
  Users,
  Award,
  AlertCircle,
  Filter,
  CheckSquare,
  Square,
  BookOpen,
  Layers,
  Eye,
  EyeOff,
  Minimize2,
  Maximize2,
  ChevronDown,
  ChevronUp,
  Zap,
  ArrowUp,
  ArrowDown,
  FileCheck2,
  Image as ImageIcon,
  PanelRightClose,
  PanelRightOpen,
  SlidersHorizontal
} from 'lucide-react';
import { useApp, PAPER_SIZE_MAP, getReportFontCssStack } from '../../context/AppContext';
import { ClassLevel, StudentDecision, SemesterType } from '../../types';
import { LogoKabupaten, LogoTutWuriHandayani } from '../common/OfficialLogos';
import { StandardActionToolbar } from '../common/StandardActionToolbar';
import { StudentFilterSelect } from '../common/StudentFilterSelect';
import { ReportCoverPage, CoverLogoEditorModal } from '../common/ReportCoverPage';
import { ReportSchoolIdentityPage } from '../common/ReportSchoolIdentityPage';
import { ReportStudentIdentityPage } from '../common/ReportStudentIdentityPage';
import { PrintTypographyControl } from '../common/PrintTypographyControl';
import {
  generateReportDescriptionFromTP,
  getNamaPelajaranAgama,
  matchesCanonicalSubject,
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
import { ReportBottomSection } from '../print/ReportBottomSection';
import {
  ReportAcademicHeaderAndScores,
  ReportExtracurricularTable,
  splitAcademicScoresForPages
} from '../print/ReportAcademicTables';
import { parseAndImportTemplate } from '../../utils/templateImporter';
import { triggerSafePrint } from '../../utils/printHelper';
import {
  buildStyledExcelSheet,
  createStyledWorkbook,
  appendStyledSheet,
  saveStyledWorkbook
} from '../../utils/excelTableHelper';

function getNextClass(current: ClassLevel): string {
  switch (current) {
    case 'I':
      return 'II (Dua)';
    case 'II':
      return 'III (Tiga)';
    case 'III':
      return 'IV (Empat)';
    case 'IV':
      return 'V (Lima)';
    case 'V':
      return 'VI (Enam)';
    case 'VI':
      return 'Lulus dari Satuan Pendidikan SD';
    case 'VII':
      return 'VIII (Delapan)';
    case 'VIII':
      return 'IX (Sembilan)';
    case 'IX':
      return 'Lulus dari Satuan Pendidikan SMP';
    case 'X':
      return 'XI (Sebelas)';
    case 'XI':
      return 'XII (Dua Belas)';
    case 'XII':
      return 'Lulus dari Satuan Pendidikan SMA/SMK';
    case 'XIII':
      return 'Lulus dari Satuan Pendidikan SMK Program 4 Tahun';
    default:
      return 'Tingkat Berikutnya';
  }
}

function getCurrentClassText(current: ClassLevel): string {
  switch (current) {
    case 'I':
      return 'I (Satu)';
    case 'II':
      return 'II (Dua)';
    case 'III':
      return 'III (Tiga)';
    case 'IV':
      return 'IV (Empat)';
    case 'V':
      return 'V (Lima)';
    case 'VI':
      return 'VI (Enam)';
    case 'VII':
      return 'VII (Tujuh)';
    case 'VIII':
      return 'VIII (Delapan)';
    case 'IX':
      return 'IX (Sembilan)';
    case 'X':
      return 'X (Sepuluh)';
    case 'XI':
      return 'XI (Sebelas)';
    case 'XII':
      return 'XII (Dua Belas)';
    case 'XIII':
      return 'XIII (Tiga Belas)';
    default:
      return `${current}`;
  }
}

interface AcademicReportViewSectionProps {
  forcedSemester?: 'Ganjil' | 'Genap';
}

export const AcademicReportViewSection: React.FC<AcademicReportViewSectionProps> = ({ forcedSemester }) => {
  const appContext = useApp();
  const {
    db,
    selectedKelas,
    selectedSemester,
    setSelectedSemester,
    selectedFase,
    filteredStudent,
    printTargetStudentId,
    setPrintTargetStudentId,
    saveKeputusanSiswa,
    bulkSaveKeputusanSiswa,
    syncAllScoresWithTPDescriptions,
    showSaveNotification,
    openReportPreview,
    printFontFamily,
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
    setPrintShowMapelPilihan,
    updateSekolah
  } = appContext;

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

  const adjustFontSize = (direction: 'up' | 'down') => {
    const cur = parseFloat(printFontSize) || 11;
    const next =
      direction === 'up'
        ? Math.min(24, Math.round((cur + (cur >= 16 ? 2 : cur >= 12 ? 1 : 0.5)) * 2) / 2)
        : Math.max(8, Math.round((cur - (cur > 16 ? 2 : cur > 12 ? 1 : 0.5)) * 2) / 2);
    const nextStr = `${next}pt`;
    setPrintFontSize(nextStr);
    showSaveNotification(`Ukuran tulisan rapor diubah ke ${nextStr}`);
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

  const [isTopControlsCollapsed, setIsTopControlsCollapsed] = useState<boolean>(true);
  const [isFullPaperWidth, setIsFullPaperWidth] = useState<boolean>(true);
  const [logoEditorModalOpen, setLogoEditorModalOpen] = useState<boolean>(false);
  const paperStageRef = useRef<HTMLDivElement>(null);
  const [deskWidthPx, setDeskWidthPx] = useState<number>(0);

  const paperSpec = PAPER_SIZE_MAP[paperSize] || PAPER_SIZE_MAP.F4;
  const effectivePaperWidthMm = paperOrientation === 'landscape' ? paperSpec.heightMm : paperSpec.widthMm;
  const effectivePaperHeightMm = paperOrientation === 'landscape' ? paperSpec.widthMm : paperSpec.heightMm;
  const finalPageCssSize =
    paperOrientation === 'landscape'
      ? `${paperSpec.heightMm}mm ${paperSpec.widthMm}mm`
      : `${paperSpec.widthMm}mm ${paperSpec.heightMm}mm`;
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

  const handleImportFile = async (file: File) => {
    try {
      const res = await parseAndImportTemplate(file, undefined, appContext);
      if (res.success) {
        showSaveNotification(res.message);
      } else {
        showSaveNotification(`Gagal Impor: ${res.message}`);
      }
    } catch (err: any) {
      showSaveNotification(`Gagal membaca file: ${err.message || 'Format tidak valid'}`);
    }
  };

  const activeSemester: SemesterType = forcedSemester || selectedSemester;

  useEffect(() => {
    if (
      filteredStudent &&
      filteredStudent.kelas === selectedKelas &&
      printTargetStudentId !== filteredStudent.idSiswa
    ) {
      setPrintTargetStudentId(filteredStudent.idSiswa);
    }
  }, [filteredStudent, selectedKelas, printTargetStudentId, setPrintTargetStudentId]);

  const siswaKelas = db.siswa.filter((s) => s.kelas === selectedKelas);
  const currentStudent = siswaKelas.find((s) => s.idSiswa === printTargetStudentId) || siswaKelas[0];

  const [openDecisionModal, setOpenDecisionModal] = useState(false);
  const [activePage, setActivePage] = useState<'kaver' | 'rapor_peserta_didik' | 'identitas' | 'rapor' | 'semua'>('semua');
  const [isRightPanelCollapsed, setIsRightPanelCollapsed] = useState(true);
  const [showInlineMargins, setShowInlineMargins] = useState(false);
  const [scrollBarMode, setScrollBarMode] = useState<'full' | 'compact' | 'hidden'>('full');

  // Cari keputusan siswa saat ini dari database
  const currentDecision = currentStudent
    ? db.keputusanSiswa?.find(
        (k) =>
          matchesStudentRecord(k, currentStudent) &&
          k.kelas === selectedKelas &&
          k.semester === activeSemester
      )
    : undefined;

  // Form state untuk modal keputusan
  const [decisionForm, setDecisionForm] = useState<{
    status: 'Naik Kelas' | 'Tinggal di Kelas' | 'Lulus' | 'Belum Ditetapkan';
    naikKelas: string;
    tinggalKelas: string;
    applyToAll: boolean;
  }>({
    status: currentDecision?.statusKeputusan || 'Naik Kelas',
    naikKelas: currentDecision?.naikKelas || getNextClass(selectedKelas),
    tinggalKelas: currentDecision?.tinggalKelas || '-',
    applyToAll: false
  });

  const handleOpenDecisionModal = () => {
    if (currentDecision) {
      setDecisionForm({
        status: currentDecision.statusKeputusan,
        naikKelas: currentDecision.naikKelas,
        tinggalKelas: currentDecision.tinggalKelas,
        applyToAll: false
      });
    } else {
      // Default naik kelas
      setDecisionForm({
        status: 'Naik Kelas',
        naikKelas: getNextClass(selectedKelas),
        tinggalKelas: '-',
        applyToAll: false
      });
    }
    setOpenDecisionModal(true);
  };

  // Filter Mata Pelajaran (Wajib / Pilihan)
  type MapelCategoryFilter = 'semua' | 'wajib' | 'pilihan';
  const [mapelCategoryFilter, setMapelCategoryFilter] = useState<MapelCategoryFilter>('semua');

  // Daftar mapel pilihan & muatan lokal yang ada di DB
  const mapelPilihanList = useMemo(() => {
    return db.mataPelajaran.filter((m) => m.kelompok === 'Pilihan' || m.kelompok === 'Muatan Lokal');
  }, [db.mataPelajaran]);

  // Set mata pelajaran pilihan yang aktif dicentang untuk ditampilkan di rapor
  const [activePilihanMapels, setActivePilihanMapels] = useState<string[]>(() => {
    return db.mataPelajaran
      .filter((m) => m.kelompok === 'Pilihan' || m.kelompok === 'Muatan Lokal')
      .map((m) => m.mataPelajaran);
  });

  useEffect(() => {
    const validNames = new Set(mapelPilihanList.map((m) => m.mataPelajaran));
    setActivePilihanMapels((prev) => {
      const cleaned = prev.filter((name) => validNames.has(name));
      const newSeniPilihan = mapelPilihanList
        .filter((m) => m.mataPelajaran.toLowerCase().startsWith('seni') && !cleaned.includes(m.mataPelajaran))
        .map((m) => m.mataPelajaran);
      if (cleaned.length === 0 && mapelPilihanList.length > 0) {
        return mapelPilihanList.map((m) => m.mataPelajaran);
      }
      if (cleaned.length !== prev.length || newSeniPilihan.length > 0) {
        return [...cleaned, ...newSeniPilihan];
      }
      return prev;
    });
  }, [mapelPilihanList]);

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

  // Filter Mata Pelajaran berdasarkan kategori dan pilihan aktif
  const filteredMataPelajaran = useMemo(() => {
    return db.mataPelajaran.filter((m) => {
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
  }, [db.mataPelajaran, mapelCategoryFilter, activePilihanMapels, printShowMapelPilihan]);

  const handleSelectStatus = (status: 'Naik Kelas' | 'Tinggal di Kelas' | 'Lulus' | 'Belum Ditetapkan') => {
    if (status === 'Naik Kelas') {
      setDecisionForm((prev) => ({
        ...prev,
        status,
        naikKelas: getNextClass(selectedKelas),
        tinggalKelas: '-'
      }));
    } else if (status === 'Tinggal di Kelas') {
      setDecisionForm((prev) => ({
        ...prev,
        status,
        naikKelas: '-',
        tinggalKelas: getCurrentClassText(selectedKelas)
      }));
    } else if (status === 'Lulus') {
      setDecisionForm((prev) => ({
        ...prev,
        status,
        naikKelas: 'Lulus dari Satuan Pendidikan SD Negeri Balil',
        tinggalKelas: '-'
      }));
    } else {
      setDecisionForm((prev) => ({
        ...prev,
        status,
        naikKelas: '........................................................',
        tinggalKelas: '........................................................'
      }));
    }
  };

  const handleSaveDecision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStudent) return;

    if (decisionForm.applyToAll) {
      // Terapkan ke semua siswa di kelas ini
      const decisions: StudentDecision[] = siswaKelas.map((s) => ({
        nisn: s.nisn,
        namaSiswa: s.namaSiswa,
        kelas: selectedKelas,
        semester: selectedSemester,
        tahunPelajaran: db.sekolah.tahunPelajaran,
        statusKeputusan: decisionForm.status,
        naikKelas: decisionForm.naikKelas,
        tinggalKelas: decisionForm.tinggalKelas
      }));
      bulkSaveKeputusanSiswa(decisions);
    } else {
      // Simpan hanya untuk siswa saat ini
      const decision: StudentDecision = {
        nisn: currentStudent.nisn,
        namaSiswa: currentStudent.namaSiswa,
        kelas: selectedKelas,
        semester: selectedSemester,
        tahunPelajaran: db.sekolah.tahunPelajaran,
        statusKeputusan: decisionForm.status,
        naikKelas: decisionForm.naikKelas,
        tinggalKelas: decisionForm.tinggalKelas
      };
      saveKeputusanSiswa(decision);
    }

    setOpenDecisionModal(false);
  };

  // Handler Cetak Otomatis Semua Halaman (Buku Rapor Lengkap Hal 1 s.d. 4)
  const handlePrintAllPages = () => {
    showSaveNotification('Mempersiapkan pencetakan semua halaman rapor (Kaver, Sekolah, Biodata Siswa, Nilai & TTD)...');
    triggerSafePrint({
      prepareDom: () => setActivePage('semua'),
      onFallbackNotify: (msg) => showSaveNotification(msg)
    });
  };

  // Handler Cetak Halaman Aktif Saja
  const handlePrintCurrentPage = () => {
    triggerSafePrint({
      onFallbackNotify: (msg) => showSaveNotification(msg)
    });
  };

  // Default print: Otomatis semua halaman
  const handlePrint = () => {
    handlePrintAllPages();
  };

  const reportPageIds = ['hal-1-kaver', 'hal-2-sekolah', 'hal-3-siswa', 'hal-4-rapor', 'hal-5-nilai', 'hal-5-keputusan'];

  // Navigasi scroll halus ke halaman spesifik rapor
  const scrollToReportPage = (elementId: string) => {
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activePage !== 'semua') {
      setActivePage('semua');
      setTimeout(() => {
        document.getElementById(elementId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  };

  const scrollToNextReportPage = () => {
    const scrollContainer = document.querySelector('main');
    if (!scrollContainer) return;
    const currentScroll = scrollContainer.scrollTop;
    for (const id of reportPageIds) {
      const el = document.getElementById(id);
      if (el && el.offsetTop > currentScroll + 80) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    scrollContainer.scrollTo({ top: scrollContainer.scrollHeight, behavior: 'smooth' });
  };

  const scrollToPrevReportPage = () => {
    const scrollContainer = document.querySelector('main');
    if (!scrollContainer) return;
    const currentScroll = scrollContainer.scrollTop;
    for (let i = reportPageIds.length - 1; i >= 0; i--) {
      const id = reportPageIds[i];
      const el = document.getElementById(id);
      if (el && el.offsetTop < currentScroll - 80) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    scrollContainer.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDownloadReportTemplate = () => {
    const schoolYear = db.sekolah.tahunPelajaran || '2026/2027';

    const wb = createStyledWorkbook();
    const columns = [
      'NISN',
      'Nama Siswa',
      'Kelas',
      'Semester',
      'Mata Pelajaran',
      'KKM',
      'Formatif',
      'Nilai PTS',
      'Nilai Akhir',
      'Capaian Kompetensi',
      'Deskripsi Capaian Pembelajaran',
      'Kehadiran (S/I/A)',
      'Catatan Wali Kelas',
      'Keputusan Kenaikan Kelas'
    ];

    const ws = buildStyledExcelSheet({
      title: `FORMAT RESMI RAPOR AKHIR SEMESTER: ${activeSemester === 'Ganjil' || activeSemester === '1' ? 'SEMESTER 1 (GANJIL)' : 'SEMESTER 2 (GENAP)'}`,
      subtitle: `Nama Siswa: ${currentStudent?.namaSiswa || '-'} (${currentStudent?.nisn || '-'}) • Kelas: ${selectedKelas} • Tahun Pelajaran: ${schoolYear}`,
      headers: ['NO', ...columns],
      rows: [
        ...studentScores.map((sc, i) => [
          i + 1,
          currentStudent?.nisn || '-',
          currentStudent?.namaSiswa || '-',
          selectedKelas,
          activeSemester,
          sc.mapel.mataPelajaran,
          sc.score.kkm,
          sc.score.formatif ?? '',
          sc.score.nilaiPts ?? '',
          sc.score.nilaiAkhir > 0 ? sc.score.nilaiAkhir : '',
          sc.score.capaianKompetensi,
          sc.score.deskripsiRapor,
          `${studentAttendance.sakit}S / ${studentAttendance.izin}I / ${studentAttendance.alpa}A`,
          studentNote,
          displayNaikKelas
        ]),
        ['', '', '', '', '', 'JUMLAH NILAI', '', '', '', totalNilai, '', '', '', '', ''],
        ['', '', '', '', '', 'RATA-RATA NILAI', '', '', '', Number(rataRataNilai), '', '', '', '', '']
      ],
      summaryRowCount: 2
    });

    appendStyledSheet(wb, ws, 'Template Rapor');
    saveStyledWorkbook(wb, `template-rapor-semester-${activeSemester}-kelas-${selectedKelas}.xlsx`);
    showSaveNotification('Template resmi Rapor Akhir Semester (.xlsx) berhasil diunduh!');
  };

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

  if (!currentStudent) {
    return (
      <div className="bg-white rounded-2xl p-12 text-center text-slate-500 border border-slate-200">
        Belum ada data siswa di kelas {selectedKelas}. Silakan tambahkan data siswa terlebih dahulu.
      </div>
    );
  }

  // Get matching academic scores dynamically linked to Tujuan Pembelajaran (TP)
  const studentScores = filteredMataPelajaran.map((m) => {
    const sc = findBestMatchingScore(
      db.nilaiAkademik,
      currentStudent,
      m.mataPelajaran,
      activeSemester,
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

    const capaianKompetensi =
      isManual && sc?.capaianKompetensi ? sc.capaianKompetensi : liveCapaian;

    return {
      mapel: m,
      score: {
        kkm,
        formatif,
        nilaiPts,
        nilaiAkhir,
        capaianKompetensi,
        deskripsiRapor,
        deskripsiTercapai,
        deskripsiPerluPeningkatan
      },
      linkedTpKodes: tpResult?.linkedTpKodes || []
    };
  });

  // Hitung Jumlah Nilai & Rata-Rata Nilai
  const totalNilai = studentScores.reduce((acc, curr) => acc + curr.score.nilaiAkhir, 0);
  const scoredCount = studentScores.filter((curr) => curr.score.nilaiAkhir > 0).length;
  const rataRataNilai = scoredCount > 0 ? (totalNilai / scoredCount).toFixed(2) : '0';

  // Ekstrakurikuler siswa
  const studentEkskul = db.ekstrakurikuler.filter(
    (e) => matchesStudentRecord(e, currentStudent) && e.kelas === selectedKelas && e.semester === activeSemester
  );

  // Kehadiran siswa
  const studentAttendance = db.kehadiran.find(
    (k) => matchesStudentRecord(k, currentStudent) && k.kelas === selectedKelas && k.semester === activeSemester
  ) || {
    sakit: 0,
    izin: 0,
    alpa: 0
  };

  // Catatan wali kelas (berbeda per semester)
  const studentNote =
    db.catatanWali.find(
      (c) => matchesStudentRecord(c, currentStudent) && c.kelas === selectedKelas && c.semester === activeSemester
    )?.catatanWaliKelas || '';

  // Wali Kelas info (terhubung langsung dari Profil Sekolah & Data Kelas)
  const waliKelasData = db.kelas.find((k) => k.namaKelas === selectedKelas);
  const waliKelasGuru = {
    namaGuru:
      db.sekolah.waliKelas ||
      waliKelasData?.waliKelas ||
      'Selpius Nabyal, S.Pd.Gr',
    nip: db.sekolah.nipWaliKelas || '-'
  };

  // Nilai teks keputusan untuk ditampilkan
  const displayNaikKelas =
    currentDecision?.statusKeputusan === 'Naik Kelas'
      ? currentDecision.naikKelas || getNextClass(selectedKelas)
      : currentDecision?.statusKeputusan === 'Tinggal di Kelas'
      ? '-'
      : currentDecision?.naikKelas || '........................................................';

  const displayTinggalKelas =
    currentDecision?.statusKeputusan === 'Tinggal di Kelas'
      ? currentDecision.tinggalKelas || getCurrentClassText(selectedKelas)
      : currentDecision?.statusKeputusan === 'Naik Kelas'
      ? '-'
      : currentDecision?.tinggalKelas || '........................................................';

  const { hasPart2 } = splitAcademicScoresForPages(studentScores);

  const activeNavPages = (() => {
    if (activePage === 'kaver') {
      return [{ id: 'hal-1-kaver', short: '1', label: 'Kaver Rapor', badgeClass: 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300' }];
    }
    if (activePage === 'rapor_peserta_didik') {
      return [{ id: 'hal-2-sekolah', short: '1', label: 'Profil Sekolah', badgeClass: 'bg-cyan-50 hover:bg-cyan-100 text-cyan-950 border-cyan-300' }];
    }
    if (activePage === 'identitas') {
      return [{ id: 'hal-3-siswa', short: '1', label: 'Identitas Siswa', badgeClass: 'bg-purple-50 hover:bg-purple-100 text-purple-950 border-purple-300' }];
    }
    if (activePage === 'rapor') {
      const list = [{ id: 'hal-4-rapor', short: '1', label: 'Lembar Nilai', badgeClass: 'bg-blue-50 hover:bg-blue-100 text-blue-950 border-blue-300' }];
      if (hasPart2) {
        list.push({ id: 'hal-5-nilai', short: '2', label: 'Lanjutan Nilai & Mulok', badgeClass: 'bg-sky-50 hover:bg-sky-100 text-sky-950 border-sky-300' });
      }
      list.push({
        id: 'hal-5-keputusan',
        short: hasPart2 ? '3' : '2',
        label: 'Ekskul, Keputusan & TTD',
        badgeClass: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border-emerald-300'
      });
      return list;
    }
    const allList = [
      { id: 'hal-1-kaver', short: '1', label: 'Kaver Rapor', badgeClass: 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300' },
      { id: 'hal-2-sekolah', short: '2', label: 'Profil Sekolah', badgeClass: 'bg-cyan-50 hover:bg-cyan-100 text-cyan-950 border-cyan-300' },
      { id: 'hal-3-siswa', short: '3', label: 'Identitas Siswa', badgeClass: 'bg-purple-50 hover:bg-purple-100 text-purple-950 border-purple-300' },
      { id: 'hal-4-rapor', short: '4', label: 'Lembar Nilai', badgeClass: 'bg-blue-50 hover:bg-blue-100 text-blue-950 border-blue-300' }
    ];
    if (hasPart2) {
      allList.push({ id: 'hal-5-nilai', short: '5', label: 'Lanjutan Nilai & Mulok', badgeClass: 'bg-sky-50 hover:bg-sky-100 text-sky-950 border-sky-300' });
    }
    allList.push({
      id: 'hal-5-keputusan',
      short: hasPart2 ? '6' : '5',
      label: 'Ekskul, Keputusan & TTD',
      badgeClass: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border-emerald-300'
    });
    return allList;
  })();

  return (
    <div className="space-y-2">
      {/* Control Bar (collapsed into 1 slim row by default so paper fills screen) */}
      {isTopControlsCollapsed ? (
        <div className="bg-white/95 rounded-xl px-2.5 py-1 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-1.5 no-print">
          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-white text-[10.5px] font-black ${
              activeSemester === 'Ganjil' || activeSemester === '1' ? 'bg-blue-600' : 'bg-emerald-600'
            }`}>
              <FileText size={11} />
              <span>Rapor {activeSemester === 'Ganjil' || activeSemester === '1' ? 'Sem 1' : 'Sem 2'}</span>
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
              Kls {selectedKelas}
            </span>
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
                value={currentStudent.idSiswa}
                onChange={(e) => setPrintTargetStudentId(e.target.value)}
                className="max-w-[180px] sm:max-w-[240px] px-2 py-0.5 border border-blue-300 bg-blue-50/50 rounded text-[11px] font-bold text-slate-900 focus:outline-hidden cursor-pointer truncate"
              >
                {siswaKelas.map((s) => (
                  <option key={s.idSiswa} value={s.idSiswa}>
                    {s.namaSiswa} ({s.nisn})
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
          </div>

          <div className="ml-auto flex items-center gap-1">
            {(activeSemester === 'Genap' || activeSemester === '2') && (
              <button
                type="button"
                onClick={handleOpenDecisionModal}
                className="w-6 h-6 inline-flex items-center justify-center bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-md cursor-pointer"
                title="Input Keputusan Naik Kelas"
              >
                <Edit3 size={11} />
              </button>
            )}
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
              onClick={() => openReportPreview(currentStudent.idSiswa)}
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
              className="inline-flex items-center gap-1 h-6 px-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-[10.5px] font-black shadow-2xs cursor-pointer"
              title="Cetak Semua Halaman Rapor"
            >
              <Printer size={11} className="text-amber-300" />
              <span>Cetak</span>
            </button>
            <button
              type="button"
              onClick={() => setIsTopControlsCollapsed(false)}
              className="inline-flex items-center gap-1 h-6 px-2 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-300 text-[10.5px] font-bold cursor-pointer"
              title="Tampilkan Menu Filter, Tab & Pengaturan Lengkap"
            >
              <SlidersHorizontal size={11} />
              <span>Menu Atas</span>
            </button>
          </div>
        </div>
      ) : (
        <>
      <div className="bg-white rounded-xl p-2.5 sm:p-3 border border-slate-200 shadow-xs space-y-2 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className={`p-1.5 rounded-lg shrink-0 ${
              activeSemester === 'Ganjil' || activeSemester === '1'
                ? 'bg-blue-50 text-blue-700'
                : 'bg-emerald-50 text-emerald-700'
            }`}>
              <FileText size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800 leading-tight">
                {!forcedSemester
                  ? `Rapor Gabungan Semester 1 & 2 • ${activeSemester === 'Ganjil' || activeSemester === '1' ? 'Semester 1 (Ganjil)' : 'Semester 2 (Genap)'}`
                  : activeSemester === 'Ganjil' || activeSemester === '1'
                  ? 'Pratinjau Rapor Semester 1 (Ganjil)'
                  : 'Pratinjau Rapor Semester 2 (Genap)'}
              </h2>
              <p className="text-[11px] text-slate-500">
                Kurikulum Merdeka • Kelas {selectedKelas} • {
                  activeSemester === 'Ganjil' || activeSemester === '1'
                    ? 'Semester 1 (Ganjil)'
                    : 'Semester 2 (Genap + Keputusan Kenaikan Kelas)'
                }
              </p>
            </div>
          </div>

          {/* Student Selector & Action Buttons */}
          <div className="flex flex-wrap items-center gap-1">
            <StudentFilterSelect compact />
            <button
              onClick={handlePrevStudent}
              className="w-7 h-7 inline-flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md transition-colors cursor-pointer"
              title="Siswa Sebelumnya"
            >
              <ChevronLeft size={14} />
            </button>

            <select
              value={currentStudent.idSiswa}
              onChange={(e) => setPrintTargetStudentId(e.target.value)}
              className="h-7 px-2 text-[11px] font-bold bg-slate-50 border border-slate-300 rounded-md text-slate-800 focus:outline-hidden max-w-[180px]"
            >
              {siswaKelas.map((s) => (
                <option key={s.idSiswa} value={s.idSiswa}>
                  {s.namaSiswa} ({s.nisn})
                </option>
              ))}
            </select>

            <button
              onClick={handleNextStudent}
              className="w-7 h-7 inline-flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md transition-colors cursor-pointer"
              title="Siswa Berikutnya"
            >
              <ChevronRight size={14} />
            </button>

            {/* Tombol Sinkronkan / Hubungkan TP ke Rapor */}
            <button
              type="button"
              onClick={() => {
                const count = syncAllScoresWithTPDescriptions(activeSemester);
                showSaveNotification(`Berhasil memperbarui ${count} data deskripsi dari TP ke rapor!`);
              }}
              className="w-7 h-7 inline-flex items-center justify-center bg-emerald-600 hover:bg-emerald-700 text-white rounded-md shadow-2xs transition-colors cursor-pointer"
              title="Hubungkan TP ke Rapor"
              aria-label="Hubungkan TP ke Rapor"
            >
              <Zap size={13} />
            </button>

            {/* Tombol Input Keputusan (Hanya Relevan untuk Semester 2) */}
            {(activeSemester === 'Genap' || activeSemester === '2') && (
              <button
                type="button"
                onClick={handleOpenDecisionModal}
                className="w-7 h-7 inline-flex items-center justify-center bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-md shadow-2xs transition-colors cursor-pointer"
                title="Input Keputusan Naik Kelas / Tinggal di Kelas"
                aria-label="Input Keputusan"
              >
                <Edit3 size={13} />
              </button>
            )}

            {/* Tombol Preview Rapor Layar Penuh (Pop-up Interaktif) */}
            <button
              type="button"
              onClick={() => openReportPreview(currentStudent.idSiswa)}
              className="w-7 h-7 inline-flex items-center justify-center bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-md shadow-2xs transition-all cursor-pointer ring-1 ring-purple-300"
              title="Preview Rapor Layar Penuh"
              aria-label="Preview Rapor"
            >
              <Eye size={13} className="text-amber-300" />
            </button>

            {/* Tombol Cetak Otomatis Semua Halaman (Buku Rapor Lengkap 1 s.d. 4) */}
            <button
              type="button"
              onClick={handlePrintAllPages}
              className="w-7 h-7 inline-flex items-center justify-center bg-gradient-to-r from-blue-700 to-indigo-800 hover:from-blue-800 hover:to-indigo-900 text-white rounded-md shadow-2xs transition-all cursor-pointer ring-1 ring-blue-300"
              title="Cetak Semua Halaman (Otomatis)"
              aria-label="Cetak Semua Halaman"
            >
              <Printer size={13} className="text-amber-300" />
            </button>

            {/* Tombol Cetak Lembar Aktif */}
            <button
              type="button"
              onClick={handlePrintCurrentPage}
              className="w-7 h-7 inline-flex items-center justify-center bg-white hover:bg-slate-100 text-slate-700 rounded-md shadow-2xs transition-colors cursor-pointer border border-slate-300"
              title="Cetak Lembar Ini"
              aria-label="Cetak Lembar Ini"
            >
              <FileCheck2 size={13} />
            </button>

            <button
              type="button"
              onClick={handleToggleMapelPilihan}
              className={`inline-flex items-center gap-1 h-7 px-2 rounded-md border text-[11px] font-bold transition-colors cursor-pointer ${
                printShowMapelPilihan
                  ? 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-300'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
              }`}
              title={printShowMapelPilihan ? 'Sembunyikan Mata Pelajaran Pilihan di Rapor' : 'Tampilkan Mata Pelajaran Pilihan di Rapor'}
            >
              {printShowMapelPilihan ? <Eye size={12} /> : <EyeOff size={12} />}
              <span>{printShowMapelPilihan ? 'Sembunyikan Mapel Pilihan' : 'Tampilkan Mapel Pilihan'}</span>
            </button>

            <button
              type="button"
              onClick={() => setPrintShowEkskul(!printShowEkskul)}
              className={`inline-flex items-center gap-1 h-7 px-2 rounded-md border text-[11px] font-bold transition-colors cursor-pointer ${
                printShowEkskul
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
              }`}
              title={printShowEkskul ? 'Sembunyikan tabel Ekstrakurikuler di Rapor' : 'Tampilkan tabel Ekstrakurikuler di Rapor'}
            >
              {printShowEkskul ? <Eye size={12} /> : <EyeOff size={12} />}
              <span>{printShowEkskul ? 'Sembunyikan Ekskul' : 'Tampilkan Ekskul'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsTopControlsCollapsed(true)}
              className="inline-flex items-center gap-1 h-7 px-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md border border-slate-300 text-[11px] font-bold cursor-pointer"
              title="Rampingkan / Sembunyikan tombol atas agar kertas penuh"
            >
              <EyeOff size={12} />
              <span>Rampingkan</span>
            </button>
          </div>
        </div>

        {/* TAB PILIHAN HALAMAN BUKU RAPOR: KAVER, RAPOR PESERTA DIDIK, IDENTITAS, DAN RAPOR */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[11px] font-bold text-slate-700 mr-0.5">Halaman:</span>
            <button
              type="button"
              onClick={() => setActivePage('kaver')}
              className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-black transition-all cursor-pointer border ${
                activePage === 'kaver'
                  ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>📘 Kaver</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePage('rapor_peserta_didik')}
              className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-black transition-all cursor-pointer border ${
                activePage === 'rapor_peserta_didik'
                  ? 'bg-cyan-700 text-white border-cyan-700 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>🏫 Rapor Peserta Didik</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePage('identitas')}
              className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-black transition-all cursor-pointer border ${
                activePage === 'identitas'
                  ? 'bg-purple-700 text-white border-purple-700 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>👤 Identitas</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePage('rapor')}
              className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-black transition-all cursor-pointer border ${
                activePage === 'rapor'
                  ? 'bg-blue-700 text-white border-blue-700 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>📄 Rapor Nilai</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePage('semua')}
              className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-black transition-all cursor-pointer border ${
                activePage === 'semua'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>📑 Semua Halaman</span>
            </button>
          </div>

          <div className="text-[10.5px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
            Aktif:{' '}
            <strong className="text-blue-900 uppercase">
              {activePage === 'kaver'
                ? 'Halaman Kaver'
                : activePage === 'rapor_peserta_didik'
                ? 'Rapor Peserta Didik'
                : activePage === 'identitas'
                ? 'Identitas Peserta Didik'
                : activePage === 'rapor'
                ? 'Rapor Nilai'
                : 'Semua Halaman'}
            </strong>
          </div>
        </div>

        {/* TAB PEMISAH RAPOR SEMESTER 1 SENDIRI vs SEMESTER 2 SENDIRI */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-700 mr-0.5">Semester:</span>
            <button
              type="button"
              onClick={() => setSelectedSemester('Ganjil')}
              className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-[11px] font-black transition-all cursor-pointer border ${
                activeSemester === 'Ganjil' || activeSemester === '1'
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>📄 SEMESTER 1 (GANJIL)</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedSemester('Genap')}
              className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-[11px] font-black transition-all cursor-pointer border ${
                activeSemester === 'Genap' || activeSemester === '2'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>🎓 SEMESTER 2 (GENAP + KENAIKAN)</span>
            </button>
          </div>

          <div className="text-[10.5px] text-slate-500 font-medium">
            {activeSemester === 'Ganjil' || activeSemester === '1' ? (
              <span className="text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200 font-bold">
                ✓ Rapor Semester 1 (Ganjil)
              </span>
            ) : (
              <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 font-bold">
                ✓ Rapor Semester 2 (Genap)
              </span>
            )}
          </div>
        </div>

        {/* ROW FILTER MATA PELAJARAN PILIHAN & WAJIB */}
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1 mr-0.5">
                <Filter size={12} className="text-indigo-600" />
                Filter Mapel:
              </span>
              <button
                type="button"
                onClick={() => setMapelCategoryFilter('semua')}
                className={`h-7 px-2.5 rounded-lg text-[11px] font-bold transition-all border cursor-pointer ${
                  mapelCategoryFilter === 'semua'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Semua Mapel ({db.mataPelajaran.length})
              </button>
              <button
                type="button"
                onClick={() => setMapelCategoryFilter('wajib')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                  mapelCategoryFilter === 'wajib'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs ring-2 ring-indigo-300'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Hanya Mapel Wajib ({db.mataPelajaran.filter((m) => m.kelompok === 'Wajib').length})
              </button>
              <button
                type="button"
                onClick={() => setMapelCategoryFilter('pilihan')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                  mapelCategoryFilter === 'pilihan'
                    ? 'bg-amber-600 text-white border-amber-600 shadow-xs ring-2 ring-amber-300'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Khusus Mapel Pilihan ({mapelPilihanList.length})
              </button>
              <button
                type="button"
                onClick={handleToggleMapelPilihan}
                className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-bold transition-all border cursor-pointer ${
                  printShowMapelPilihan
                    ? 'bg-sky-50 text-sky-800 border-sky-300 hover:bg-sky-100'
                    : 'bg-amber-100 text-amber-900 border-amber-400 hover:bg-amber-200'
                }`}
                title={printShowMapelPilihan ? 'Sembunyikan Mata Pelajaran Pilihan pada Rapor' : 'Tampilkan Mata Pelajaran Pilihan pada Rapor'}
              >
                {printShowMapelPilihan ? <Eye size={12} /> : <EyeOff size={12} />}
                <span>{printShowMapelPilihan ? 'Sembunyikan Mapel Pilihan' : 'Tampilkan Mapel Pilihan'}</span>
              </button>
            </div>

            <div className="text-[11px] text-slate-600 font-semibold bg-slate-100 px-3 py-1 rounded-lg border border-slate-200">
              Menampilkan <strong className="text-indigo-900">{filteredMataPelajaran.length}</strong> dari {db.mataPelajaran.length} mata pelajaran
            </div>
          </div>

          {/* CHECKLIST MATA PELAJARAN PILIHAN YANG AKTIF / DIAMBIL */}
          {mapelPilihanList.length > 0 && mapelCategoryFilter !== 'wajib' && (
            <div className="p-2.5 bg-amber-50/70 rounded-xl border border-amber-200 text-xs flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-amber-950 flex items-center gap-1.5 text-[11px]">
                  <BookOpen size={13} className="text-amber-700" />
                  Mata Pelajaran Pilihan yang Diambil Siswa (Centang untuk Tampilkan di Rapor):
                </span>
                {mapelPilihanList.map((m) => {
                  const isChecked = activePilihanMapels.includes(m.mataPelajaran);
                  return (
                    <button
                      key={m.mataPelajaran}
                      type="button"
                      onClick={() => togglePilihanMapel(m.mataPelajaran)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                        isChecked
                          ? 'bg-white text-amber-950 border-amber-400 shadow-xs ring-1 ring-amber-300'
                          : 'bg-white/60 text-slate-400 border-slate-300 line-through'
                      }`}
                      title={isChecked ? 'Klik untuk sembunyikan dari rapor' : 'Klik untuk tampilkan di rapor'}
                    >
                      {isChecked ? (
                        <CheckSquare size={13} className="text-amber-600" />
                      ) : (
                        <Square size={13} className="text-slate-400" />
                      )}
                      <span>{m.mataPelajaran}</span>
                      <span className="text-[9px] px-1 rounded bg-amber-100 text-amber-800 font-semibold">
                        {m.kelompok}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={selectAllPilihan}
                  title="Pilih Semua Mata Pelajaran Pilihan"
                  aria-label="Pilih Semua"
                  className="w-7 h-7 inline-flex items-center justify-center bg-white hover:bg-amber-100 text-amber-800 rounded-lg border border-amber-300 cursor-pointer"
                >
                  <CheckSquare size={13} />
                </button>
                <button
                  type="button"
                  onClick={clearAllPilihan}
                  title="Hapus Semua Pilihan"
                  aria-label="Hapus Pilihan"
                  className="w-7 h-7 inline-flex items-center justify-center bg-white hover:bg-slate-100 text-slate-600 rounded-lg border border-slate-300 cursor-pointer"
                >
                  <Square size={13} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* BARIS TOMBOL AKSI LENGKAP RAPOR AKHIR SEMESTER DI SAMPING / DI ATAS INPUT */}
      <StandardActionToolbar
        title="Aksi Rapor Akhir Semester"
        badge={currentStudent?.namaSiswa || 'Siswa Terpilih'}
        onSave={() => showSaveNotification('Lembar rapor siswa berhasil disimpan!')}
        saveLabel="Simpan Rapor"
        onUpdate={() => showSaveNotification('Tampilan Rapor Akhir Semester diperbarui!')}
        updateLabel="Update Rapor"
        onEdit={handleOpenDecisionModal}
        editLabel="Input Keputusan"
        onCancel={() => {}}
        cancelLabel="Batal"
        onDelete={() => {}}
        deleteLabel="Bersihkan Filter"
        onImport={handleImportFile}
        importLabel="Impor Data"
        onUpload={handleImportFile}
        uploadLabel="Upload File"
        onExport={() => {
          const wb = createStyledWorkbook();
          const ws = buildStyledExcelSheet({
            title: 'RAPOR (LAPORAN HASIL BELAJAR PESERTA DIDIK)',
            subtitle: `Nama Siswa: ${currentStudent?.namaSiswa || '-'} (${currentStudent?.nisn || '-'}) • Kelas: ${selectedKelas} • Semester: ${activeSemester}`,
            headers: ['NO', 'MATA PELAJARAN', 'KKM', 'FORMATIF', 'NILAI PTS', 'NILAI AKHIR', 'CAPAIAN KOMPETENSI', 'DESKRIPSI CAPAIAN PEMBELAJARAN'],
            rows: [
              ...studentScores.map((sc, i) => [
                i + 1,
                sc.mapel.mataPelajaran,
                sc.score.kkm,
                sc.score.formatif ?? '',
                sc.score.nilaiPts ?? '',
                sc.score.nilaiAkhir > 0 ? sc.score.nilaiAkhir : '',
                sc.score.capaianKompetensi,
                sc.score.deskripsiRapor
              ]),
              ['', 'JUMLAH NILAI', '', '', '', totalNilai, '', ''],
              ['', 'RATA-RATA NILAI', '', '', '', Number(rataRataNilai), '', '']
            ],
            summaryRowCount: 2
          });
          appendStyledSheet(wb, ws, 'Rapor Siswa');
          saveStyledWorkbook(wb, `rapor-${currentStudent?.namaSiswa || 'siswa'}-kelas-${selectedKelas}.xlsx`);
        }}
        exportLabel="Expor Excel (.xlsx)"
        onClear={() => {}}
        clearLabel="Bersihkan"
        onPrint={handlePrint}
        onTemplate={handleDownloadReportTemplate}
        templateLabel="Template Rapor"
      />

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
          body {
            background-color: #fff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print, header, nav, aside, button:not(.allow-print) {
            display: none !important;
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
          .print-last-sheet {
            page-break-after: auto !important;
            break-after: auto !important;
          }
          .printable-area {
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
            background: #ffffff !important;
          }
        }
      `}</style>

      {/* PENGATURAN BENTUK HURUF & UKURAN HURUF CETAK RAPOR */}
      <PrintTypographyControl className="mb-2" />
        </>
      )}

      {/* FLOATING STICKY QUICK SCROLL BAR UNTUK SEMUA HALAMAN RAPOR */}
      {scrollBarMode === 'hidden' ? (
        <div className="no-print flex justify-end mb-3">
          <button
            type="button"
            onClick={() => setScrollBarMode('full')}
            className="w-8 h-8 bg-slate-900 hover:bg-slate-800 text-white rounded-lg shadow-md border border-slate-700 cursor-pointer inline-flex items-center justify-center transition-all ring-1 ring-blue-400"
            title="Tampilkan Bilah Navigasi Halaman & Cetak"
            aria-label="Tampilkan Navigasi Halaman"
          >
            <Eye size={14} className="text-amber-400" />
          </button>
        </div>
      ) : (
        <div className="no-print sticky top-2 z-20 bg-white/95 backdrop-blur-md py-1 px-2.5 border border-slate-300 rounded-xl shadow-md mb-1 flex flex-wrap items-center justify-between gap-1.5 transition-all">
          <div className="flex items-center gap-1">
            <span className="font-extrabold text-blue-900 text-[11px]">
              Hal:
            </span>
            {scrollBarMode === 'full' && (
              <div className="flex flex-wrap items-center gap-0.5">
                {activeNavPages.map((pg) => (
                  <button
                    key={pg.id}
                    type="button"
                    onClick={() => scrollToReportPage(pg.id)}
                    className={`w-6 h-6 inline-flex items-center justify-center border rounded text-[10.5px] font-black cursor-pointer ${pg.badgeClass}`}
                    title={`Lompat ke Hal ${pg.short}: ${pg.label}`}
                    aria-label={`Halaman ${pg.short}`}
                  >
                    {pg.short}
                  </button>
                ))}
              </div>
            )}

            <div className="inline-flex items-center bg-slate-100 rounded p-0.5 border border-slate-200 gap-0.5">
              <button
                type="button"
                onClick={scrollToPrevReportPage}
                className="w-5 h-5 inline-flex items-center justify-center hover:bg-white text-slate-700 rounded cursor-pointer"
                title="Halaman Sebelumnya"
              >
                <ArrowUp size={11} />
              </button>
              <button
                type="button"
                onClick={scrollToNextReportPage}
                className="w-5 h-5 inline-flex items-center justify-center hover:bg-white text-slate-700 rounded cursor-pointer"
                title="Halaman Berikutnya"
              >
                <ArrowDown size={11} />
              </button>
            </div>
          </div>

          <div className="ml-auto flex items-center justify-end flex-wrap gap-1">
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
              onClick={() => openReportPreview(currentStudent.idSiswa)}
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
              className="h-6 px-2 inline-flex items-center gap-1 bg-blue-700 hover:bg-blue-800 text-white rounded-md text-[10px] font-black cursor-pointer shadow-2xs"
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
                  title="Tampilkan nomor halaman"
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
          className="printable-print-zone w-full xl:flex-1 min-w-0 overflow-x-auto space-y-6 print:space-y-0 print:overflow-visible print:block scroll-smooth pb-4 print:pb-0 bg-white"
          id="academic-report-scroll-container"
          style={{ ['--screen-paper-zoom' as string]: effectiveScreenZoom.toFixed(3) }}
        >
          {/* 1. HALAMAN KAVER RAPOR */}
          {(activePage === 'kaver' || activePage === 'semua') && (
            <div id="hal-1-kaver" className="scroll-mt-20">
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
                className={`report-typography-scope report-paper-sheet bg-white ${sheetOrientationClass} mx-auto shadow-2xs border border-slate-200 print:border-none print:shadow-none print:p-0 print:m-0 print:bg-white print:max-w-none print:w-full ${activePage === 'semua' ? 'print-page-break' : 'print-last-sheet'} relative`}
                style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
              >
                <ReportCoverPage sekolah={db.sekolah} student={currentStudent} paperSize={paperSize} paperOrientation={paperOrientation} fontFamily={printFontFamily} fontSize={printFontSize} />
              </div>
            </div>
          )}

          {/* 2. HALAMAN RAPOR PESERTA DIDIK (IDENTITAS SEKOLAH) */}
          {(activePage === 'rapor_peserta_didik' || activePage === 'semua') && (
            <div id="hal-2-sekolah" className="scroll-mt-20">
              <div
                className="no-print mx-auto mb-1.5 flex items-center justify-between text-[10.5px] font-bold text-slate-700 px-1"
                style={{ maxWidth: displayedPaperWidthPx > 0 ? displayedPaperWidthPx : undefined }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-white">
                    Halaman {activePage === 'rapor_peserta_didik' ? 1 : 2}
                  </span>
                  <span>Identitas Satuan Pendidikan</span>
                </span>
              </div>
              <div
                className={`report-typography-scope report-paper-sheet bg-white ${sheetOrientationClass} mx-auto shadow-2xs border border-slate-200 print:border-none print:shadow-none print:p-0 print:m-0 print:bg-white print:max-w-none print:w-full ${activePage === 'semua' ? 'print-page-break' : 'print-last-sheet'} relative`}
                style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
              >
                <ReportSchoolIdentityPage sekolah={db.sekolah} paperSize={paperSize} paperOrientation={paperOrientation} fontFamily={printFontFamily} fontSize={printFontSize} />
              </div>
            </div>
          )}

          {/* 3. HALAMAN IDENTITAS PESERTA DIDIK (BIODATA LENGKAP SISWA) */}
          {(activePage === 'identitas' || activePage === 'semua') && (
            <div id="hal-3-siswa" className="scroll-mt-20">
              <div
                className="no-print mx-auto mb-1.5 flex items-center justify-between text-[10.5px] font-bold text-slate-700 px-1"
                style={{ maxWidth: displayedPaperWidthPx > 0 ? displayedPaperWidthPx : undefined }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-white">
                    Halaman {activePage === 'identitas' ? 1 : 3}
                  </span>
                  <span>Identitas Peserta Didik</span>
                </span>
              </div>
              <div
                className={`report-typography-scope report-paper-sheet bg-white ${sheetOrientationClass} mx-auto shadow-2xs border border-slate-200 print:border-none print:shadow-none print:p-0 print:m-0 print:bg-white print:max-w-none print:w-full ${activePage === 'semua' ? 'print-page-break' : 'print-last-sheet'} relative`}
                style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
              >
                <ReportStudentIdentityPage sekolah={db.sekolah} student={currentStudent} paperSize={paperSize} paperOrientation={paperOrientation} fontFamily={printFontFamily} fontSize={printFontSize} />
              </div>
            </div>
          )}

          {/* 4. HALAMAN RAPOR (LEMBAR NILAI BAGIAN 1) */}
          {(activePage === 'rapor' || activePage === 'semua') && (
            <div id="hal-4-rapor" className="scroll-mt-20">
              <div
                className="no-print mx-auto mb-1.5 flex items-center justify-between text-[10.5px] font-bold text-slate-700 px-1"
                style={{ maxWidth: displayedPaperWidthPx > 0 ? displayedPaperWidthPx : undefined }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-blue-700 text-white">
                    Halaman {activePage === 'rapor' ? 1 : 4}
                  </span>
                  <span>Laporan Hasil Belajar (Nilai &amp; Capaian)</span>
                </span>
              </div>
              <div
                className={`report-typography-scope report-paper-sheet bg-white ${sheetOrientationClass} mx-auto printable-area text-slate-900 leading-normal shadow-2xs border border-slate-200 print:border-none print:shadow-none print:p-0 print:m-0 print:bg-white print:max-w-none print:w-full print-page-break`}
                style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
              >
                <ReportAcademicHeaderAndScores
                  student={currentStudent}
                  sekolah={db.sekolah}
                  selectedKelas={selectedKelas}
                  selectedFase={selectedFase}
                  semester={activeSemester}
                  studentScores={studentScores}
                  pagePart={hasPart2 ? 'part1' : 'all'}
                />
              </div>
            </div>
          )}

          {/* 5. LANJUTAN TABEL NILAI (BAGIAN 2 + MUATAN LOKAL) */}
          {(activePage === 'rapor' || activePage === 'semua') && hasPart2 && (
            <div id="hal-5-nilai" className="scroll-mt-20">
              <div
                className="no-print mx-auto mb-1.5 flex items-center justify-between text-[10.5px] font-bold text-slate-700 px-1"
                style={{ maxWidth: displayedPaperWidthPx > 0 ? displayedPaperWidthPx : undefined }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-blue-700 text-white">
                    Halaman {activePage === 'rapor' ? 2 : 5}
                  </span>
                  <span>Lanjutan Capaian Pembelajaran &amp; Muatan Lokal</span>
                </span>
              </div>
              <div
                className={`report-typography-scope report-paper-sheet bg-white ${sheetOrientationClass} mx-auto printable-area text-slate-900 leading-normal shadow-2xs border border-slate-200 print:border-none print:shadow-none print:p-0 print:m-0 print:bg-white print:max-w-none print:w-full print-page-break`}
                style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
              >
                <ReportAcademicHeaderAndScores
                  student={currentStudent}
                  sekolah={db.sekolah}
                  selectedKelas={selectedKelas}
                  selectedFase={selectedFase}
                  semester={activeSemester}
                  studentScores={studentScores}
                  pagePart="part2"
                />
              </div>
            </div>
          )}

          {/* 6. HALAMAN EKSTRAKURIKULER, KETIDAKHADIRAN, KEPUTUSAN & TTD */}
          {(activePage === 'rapor' || activePage === 'semua') && (
            <div id="hal-5-keputusan" className="scroll-mt-20">
              <div
                className="no-print mx-auto mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-bold text-slate-700 px-1"
                style={{ maxWidth: displayedPaperWidthPx > 0 ? displayedPaperWidthPx : undefined }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-emerald-700 text-white">
                    Halaman {activePage === 'rapor' ? (hasPart2 ? 3 : 2) : hasPart2 ? 6 : 5}
                  </span>
                  <span>
                    {printShowEkskul
                      ? 'Ekstrakurikuler, Ketidakhadiran, Keputusan & Pengesahan'
                      : 'Ketidakhadiran, Keputusan & Pengesahan (Ekskul Disembunyikan)'}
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
                  title={printShowEkskul ? 'Sembunyikan tabel Ekstrakurikuler pada halaman ini' : 'Tampilkan kembali tabel Ekstrakurikuler'}
                >
                  {printShowEkskul ? <EyeOff size={11} /> : <Eye size={11} />}
                  <span>{printShowEkskul ? 'Sembunyikan Ekstrakurikuler' : 'Tampilkan Ekstrakurikuler'}</span>
                </button>
              </div>
              <div
                className={`report-typography-scope report-paper-sheet bg-white ${sheetOrientationClass} mx-auto printable-area text-slate-900 leading-normal shadow-2xs border border-slate-200 print:border-none print:shadow-none print:p-0 print:m-0 print:bg-white print:max-w-none print:w-full print-last-sheet`}
                style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
              >
                {/* EKSTRAKURIKULER (5 BARIS) */}
                {printShowEkskul && (
                  <ReportExtracurricularTable studentEkskul={studentEkskul} minRows={5} />
                )}

                {/* KETIDAKHADIRAN, KEPUTUSAN (KHUSUS SEM 2), CATATAN WALI & TTD */}
                <ReportBottomSection
                  semester={activeSemester}
                  student={currentStudent}
                  selectedKelas={selectedKelas}
                  sekolah={db.sekolah}
                  waliKelasGuru={waliKelasGuru}
                  catatanWaliKelas={studentNote}
                  kehadiran={studentAttendance}
                  keputusan={currentDecision}
                  pengesahanOleh={pengesahanOleh}
                  onEditKeputusan={activeSemester === 'Genap' || activeSemester === '2' ? handleOpenDecisionModal : undefined}
                />
              </div>
            </div>
          )}
        </div>

        {/* PANEL KONTROL SAMPING KANAN */}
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
                Pilih <strong className="text-blue-700">SEMESTER 1</strong> atau <strong className="text-emerald-700">SEMESTER 2</strong> di atas.
              </li>
              <li>
                Gunakan <strong className="text-cyan-700">Lebar-/+</strong> &amp; <strong className="text-amber-700">Skala-/+</strong> untuk mengatur lebar &amp; skala kertas.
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
                list="pengesahan-view-options"
                value={pengesahanOleh}
                onChange={(e) => setPengesahanOleh(e.target.value)}
                placeholder="Kepala Sekolah"
                className="w-full bg-white border-2 border-[#ff0000] px-2 py-1 text-[11px] font-semibold text-black focus:outline-none"
              />
              <datalist id="pengesahan-view-options">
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

      <CoverLogoEditorModal
        isOpen={logoEditorModalOpen}
        initialSlot="top"
        onClose={() => setLogoEditorModalOpen(false)}
      />

      {/* POP-UP MODAL INPUT KEPUTUSAN */}
      {openDecisionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 no-print">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-slate-900 text-white p-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award size={18} className="text-amber-400" />
                <h3 className="font-bold text-sm">
                  Input Keputusan Rapor Kenaikan Kelas
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpenDecisionModal(false)}
                className="text-white/70 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveDecision} className="p-5 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[11px] text-slate-500 font-medium">Siswa Penerima:</span>
                <div className="font-bold text-sm text-slate-900 mt-0.5">
                  {currentStudent.namaSiswa}
                </div>
                <div className="text-[10px] text-slate-500 font-mono">
                  NISN: {currentStudent.nisn} • Kelas {selectedKelas} • Semester {selectedSemester}
                </div>
              </div>

              {/* Pilihan Cepat Keputusan */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Pilih Penetapan Keputusan:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectStatus('Naik Kelas')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                      decisionForm.status === 'Naik Kelas'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-bold shadow-2xs'
                        : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="font-bold text-xs flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                      <span>Naik Kelas</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      Ke Kelas {getNextClass(selectedKelas)}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectStatus('Tinggal di Kelas')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                      decisionForm.status === 'Tinggal di Kelas'
                        ? 'bg-rose-50 border-rose-500 text-rose-900 font-bold shadow-2xs'
                        : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="font-bold text-xs flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                      <span>Tinggal di Kelas</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      Tetap di Kelas {getCurrentClassText(selectedKelas)}
                    </div>
                  </button>

                  {selectedKelas === 'VI' && (
                    <button
                      type="button"
                      onClick={() => handleSelectStatus('Lulus')}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all col-span-2 ${
                        decisionForm.status === 'Lulus'
                          ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold shadow-2xs'
                          : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="font-bold text-xs flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                        <span>Lulus dari Satuan Pendidikan</span>
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        Tamatan Kelas VI SD Negeri Balil
                      </div>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleSelectStatus('Belum Ditetapkan')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all col-span-2 ${
                      decisionForm.status === 'Belum Ditetapkan'
                        ? 'bg-amber-50 border-amber-500 text-amber-900 font-bold shadow-2xs'
                        : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="font-bold text-xs flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                      <span>Format Titik-Titik (Diisi Manual)</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      Dikosongkan bergaris titik-titik untuk ditandatangani manual
                    </div>
                  </button>
                </div>
              </div>

              {/* Rincian Kolom Teks */}
              <div className="space-y-3 pt-1">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Teks &ldquo;Naik Kelas :&rdquo;
                  </label>
                  <input
                    type="text"
                    value={decisionForm.naikKelas}
                    onChange={(e) =>
                      setDecisionForm((prev) => ({ ...prev, naikKelas: e.target.value }))
                    }
                    placeholder="Contoh: V (Lima) atau -"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold text-slate-900 bg-white"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Isi dengan nama kelas tujuan atau tanda &apos;-&apos; jika tinggal kelas.
                  </span>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Teks &ldquo;Tinggal di Kelas :&rdquo;
                  </label>
                  <input
                    type="text"
                    value={decisionForm.tinggalKelas}
                    onChange={(e) =>
                      setDecisionForm((prev) => ({ ...prev, tinggalKelas: e.target.value }))
                    }
                    placeholder="Contoh: - atau IV (Empat)"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold text-slate-900 bg-white"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Isi dengan &apos;-&apos; jika siswa naik kelas, atau nama kelas saat ini jika tinggal kelas.
                  </span>
                </div>
              </div>

              {/* Opsi Terapkan ke Seluruh Kelas */}
              <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={decisionForm.applyToAll}
                    onChange={(e) =>
                      setDecisionForm((prev) => ({ ...prev, applyToAll: e.target.checked }))
                    }
                    className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <div>
                    <span className="font-bold text-indigo-950 block">
                      Terapkan keputusan ini untuk SEMUA ({siswaKelas.length}) siswa di Kelas {selectedKelas}
                    </span>
                    <span className="text-[10px] text-indigo-700 block mt-0.5">
                      Hemat waktu: Semua siswa di kelas ini akan langsung otomatis mendapatkan keputusan kenaikan kelas yang sama.
                    </span>
                  </div>
                </label>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setOpenDecisionModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl shadow-md cursor-pointer flex items-center gap-1.5"
                >
                  <Save size={14} />
                  <span>Simpan Keputusan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
