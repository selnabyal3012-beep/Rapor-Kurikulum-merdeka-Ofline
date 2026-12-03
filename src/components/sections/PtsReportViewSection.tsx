import React, { useState, useEffect, useRef } from 'react';
import {
  Printer,
  ChevronLeft,
  ChevronRight,
  Download,
  ScrollText,
  CheckCircle,
  Upload,
  Eye,
  EyeOff
} from 'lucide-react';
import { useApp, PAPER_SIZE_MAP, getReportFontCssStack } from '../../context/AppContext';
import { ClassLevel, SemesterType } from '../../types';
import { StandardActionToolbar } from '../common/StandardActionToolbar';
import { StudentFilterSelect } from '../common/StudentFilterSelect';
import { SubjectPrintFilterBar } from '../common/SubjectPrintFilterBar';
import { PrintTypographyControl } from '../common/PrintTypographyControl';
import { DocumentPrintAndFormatBar, useWordFormattingBar } from '../print/DocumentPrintAndFormatBar';
import { ReportBottomSection } from '../print/ReportBottomSection';
import {
  ReportAcademicHeaderAndScores,
  ReportExtracurricularTable,
  splitAcademicScoresForPages
} from '../print/ReportAcademicTables';
import {
  generateReportDescriptionFromTP,
  getPredikatFromScore,
  getCapaianFromScore,
  calculateKurikulumMerdekaScores,
  hasKurikulumMerdekaInputs,
  getMatchedTpsForSubjectAndStudent,
  resolveLingkupMateriTitles,
  formatStudentCallName,
  hasLegacyGenericDescription
} from '../../utils/tpDescriptionHelper';
import {
  matchesStudentRecord,
  findBestMatchingScore
} from '../../utils/studentSyncHelper';
import { parseAndImportTemplate } from '../../utils/templateImporter';
import {
  buildStyledExcelSheet,
  createStyledWorkbook,
  appendStyledSheet,
  saveStyledWorkbook
} from '../../utils/excelTableHelper';

export const PtsReportViewSection: React.FC = () => {
  const appContext = useApp();
  const {
    db,
    selectedKelas,
    setSelectedKelas,
    selectedSemester,
    setSelectedSemester,
    filteredStudent,
    printTargetStudentId,
    setPrintTargetStudentId,
    printableMataPelajaran,
    syncAllScoresWithTPDescriptions,
    showSaveNotification,
    printFontFamily,
    printFontSize,
    printLineHeight,
    paperSize,
    paperOrientation,
    paperMargins,
    printScale,
    paperWidthPercent,
    printShowEkskul,
    setPrintShowEkskul,
    printShowMapelPilihan,
    setPrintShowMapelPilihan
  } = appContext;

  const paperStageRef = useRef<HTMLDivElement>(null);
  const [deskWidthPx, setDeskWidthPx] = useState<number>(0);

  const paperSpec = PAPER_SIZE_MAP[paperSize] || PAPER_SIZE_MAP.F4;
  const effectivePaperWidthMm = paperOrientation === 'landscape' ? paperSpec.heightMm : paperSpec.widthMm;
  const finalPageCssSize =
    paperOrientation === 'landscape'
      ? `${paperSpec.heightMm}mm ${paperSpec.widthMm}mm`
      : `${paperSpec.widthMm}mm ${paperSpec.heightMm}mm`;
  const reportFontCss = getReportFontCssStack(printFontFamily);
  const sheetMaxWClass =
    paperOrientation === 'landscape'
      ? 'report-paper-sheet--landscape'
      : 'report-paper-sheet--portrait';

  useEffect(() => {
    const el = paperStageRef.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth > 0) setDeskWidthPx(el.clientWidth);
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
    deskWidthPx > 0 ? Math.min(1.36, Math.max(0.42, (deskWidthPx - 32) / sheetPhysicalPxWidth)) : 1;
  const effectiveScreenZoom = Math.min(1.48, Math.max(0.4, fitScreenRatio * ((printScale || 100) / 100)));

  const handleImportFile = async (file: File) => {
    try {
      const res = await parseAndImportTemplate(file, 'template_nilai_pts', appContext);
      if (res.success) {
        showSaveNotification(res.message);
      } else {
        showSaveNotification(`Gagal Impor: ${res.message}`);
      }
    } catch (err: any) {
      showSaveNotification(`Gagal membaca file: ${err.message || 'Format tidak valid'}`);
    }
  };

  const studentsInClass = db.siswa.filter(
    (s) => s.kelas === selectedKelas && s.statusSiswa === 'Aktif'
  );

  useEffect(() => {
    if (
      filteredStudent &&
      studentsInClass.some((s) => s.idSiswa === filteredStudent.idSiswa)
    ) {
      if (printTargetStudentId !== filteredStudent.idSiswa) {
        setPrintTargetStudentId(filteredStudent.idSiswa);
      }
      return;
    }
    if (
      studentsInClass.length > 0 &&
      !studentsInClass.some((s) => s.idSiswa === printTargetStudentId)
    ) {
      setPrintTargetStudentId(studentsInClass[0].idSiswa);
    }
  }, [selectedKelas, db.siswa, filteredStudent, printTargetStudentId, setPrintTargetStudentId]);

  const currentStudent =
    studentsInClass.find((s) => s.idSiswa === printTargetStudentId) ||
    studentsInClass[0] ||
    db.siswa[0];

  const currentStudentIndex = studentsInClass.findIndex(
    (s) => s.idSiswa === currentStudent?.idSiswa
  );

  const handlePrev = () => {
    if (currentStudentIndex > 0) {
      setPrintTargetStudentId(studentsInClass[currentStudentIndex - 1].idSiswa);
    }
  };

  const handleNext = () => {
    if (currentStudentIndex < studentsInClass.length - 1) {
      setPrintTargetStudentId(studentsInClass[currentStudentIndex + 1].idSiswa);
    }
  };

  // Nilai PTS siswa (Mengikuti format 4 kolom Kurikulum Merdeka: No | Mata Pelajaran | Nilai Akhir | Capaian Kompetensi)
  const studentScores = printableMataPelajaran.map((mapel) => {
    const sc = currentStudent
      ? findBestMatchingScore(
          db.nilaiAkademik,
          currentStudent,
          mapel.mataPelajaran,
          selectedSemester,
          selectedKelas
        )
      : undefined;

    const kkm = mapel.kkm ?? sc?.kkm ?? 75;
    const formatif = sc?.formatif;
    const ptsScore = sc?.pts;
    const ptsParts = [formatif, ptsScore].filter(
      (v): v is number => typeof v === 'number' && !Number.isNaN(v)
    );

    const hasKm = Boolean(sc && hasKurikulumMerdekaInputs(sc));
    const matchedTps = currentStudent
      ? getMatchedTpsForSubjectAndStudent(
          mapel.mataPelajaran,
          selectedKelas,
          db.tujuanPembelajaran,
          currentStudent.agama
        )
      : [];
    const lmTitles = currentStudent
      ? resolveLingkupMateriTitles(
          db.lingkupMateriTitles,
          selectedKelas,
          mapel.mataPelajaran,
          currentStudent.agama
        )
      : {};
    const callName = currentStudent
      ? formatStudentCallName(currentStudent.namaSiswa, currentStudent.bukuInduk?.namaPanggilan)
      : '';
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

    // Nilai Tengah Semester: rata-rata Formatif & PTS bila diisi, jika tidak pakai NA KM / nilaiAkhir
    const nilaiTengahSemester =
      ptsParts.length > 0
        ? Math.round(ptsParts.reduce((a, b) => a + b, 0) / ptsParts.length)
        : km && km.nilaiAkhir > 0
        ? km.nilaiAkhir
        : sc?.nilaiAkhir || 0;

    const livePredikat =
      nilaiTengahSemester > 0
        ? getPredikatFromScore(nilaiTengahSemester, db.kkmSettings?.kktpRanges, kkm, db.kkmSettings)
        : '-';
    const liveCapaian =
      nilaiTengahSemester > 0
        ? getCapaianFromScore(nilaiTengahSemester, db.kkmSettings?.kktpRanges, kkm, db.kkmSettings)
        : '-';

    const tpResult =
      nilaiTengahSemester > 0
        ? generateReportDescriptionFromTP(
            mapel.mataPelajaran,
            selectedKelas,
            nilaiTengahSemester,
            db.tujuanPembelajaran,
            currentStudent?.namaSiswa,
            currentStudent?.agama,
            db.kkmSettings,
            currentStudent?.bukuInduk?.namaPanggilan,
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
      sc.kkm !== kkm ||
      (ptsParts.length > 0 && nilaiTengahSemester !== sc?.nilaiAkhir);

    const deskripsiTercapai = isManual
      ? sc?.deskripsiTercapai || ''
      : ptsParts.length > 0
      ? tpResult?.deskripsiTercapai || ''
      : km?.deskripsiTercapai ||
        (hasStaleDesc ? tpResult?.deskripsiTercapai : sc?.deskripsiTercapai) ||
        tpResult?.deskripsiTercapai ||
        '';

    const deskripsiPerluPeningkatan = isManual
      ? sc?.deskripsiPerluPeningkatan || ''
      : ptsParts.length > 0
      ? tpResult?.deskripsiPerluPeningkatan || ''
      : km?.deskripsiPerluPeningkatan ||
        (hasStaleDesc
          ? tpResult?.deskripsiPerluPeningkatan
          : sc?.deskripsiPerluPeningkatan) ||
        tpResult?.deskripsiPerluPeningkatan ||
        '';

    const deskripsiRapor = isManual
      ? sc?.deskripsiRapor?.trim() || tpResult?.deskripsiRapor || '-'
      : ptsParts.length > 0
      ? tpResult?.deskripsiRapor || '-'
      : km?.deskripsiRapor ||
        (hasStaleDesc ? tpResult?.deskripsiRapor : sc?.deskripsiRapor) ||
        tpResult?.deskripsiRapor ||
        '-';

    const predikat = isManual && sc?.predikat ? sc.predikat : livePredikat;
    const capaianKompetensi =
      isManual && sc?.capaianKompetensi ? sc.capaianKompetensi : liveCapaian;

    return {
      mapel,
      score: {
        kkm,
        formatif,
        nilaiPts: ptsScore,
        nilaiAkhir: nilaiTengahSemester,
        predikat,
        capaianKompetensi,
        deskripsiRapor,
        deskripsiTercapai,
        deskripsiPerluPeningkatan
      },
      kkm,
      formatif,
      ptsScore,
      nilaiTengahSemester,
      predikat,
      capaianKompetensi,
      catatan: deskripsiRapor || deskripsiTercapai || '-',
      linkedTpKodes: tpResult?.linkedTpKodes || []
    };
  });

  const wordBar = useWordFormattingBar({
    onCopyStudentSummary: () => {
      if (!currentStudent) return '';
      const lines = studentScores.map(
        (s, idx) =>
          `${idx + 1}. ${s.mapel.mataPelajaran}: ${
            s.nilaiTengahSemester > 0 ? s.nilaiTengahSemester : '-'
          }`
      );
      return [
        `RAPOR PTS — ${currentStudent.namaSiswa}`,
        `Kelas: ${selectedKelas} | Semester: ${selectedSemester}`,
        ...lines
      ].join('\n');
    },
    sortLabels: {
      asc: 'Mata pelajaran diurutkan A → Z',
      desc: 'Mata pelajaran diurutkan Z → A',
      default: 'Urutan mata pelajaran dikembalikan ke susunan kurikulum'
    }
  });

  const sortedStudentScores =
    wordBar.subjectSortOrder === 'default'
      ? studentScores
      : [...studentScores].sort((a, b) =>
          wordBar.subjectSortOrder === 'asc'
            ? a.mapel.mataPelajaran.localeCompare(b.mapel.mataPelajaran, 'id')
            : b.mapel.mataPelajaran.localeCompare(a.mapel.mataPelajaran, 'id')
        );

  const { hasPart2 } = splitAcademicScoresForPages(sortedStudentScores);
  const waliKelasData = db.kelas.find((k) => k.namaKelas === selectedKelas);
  const waliKelasGuru = {
    namaGuru: db.sekolah.waliKelas || waliKelasData?.waliKelas || 'Selpius Nabyal, S.Pd.Gr',
    nip: db.sekolah.nipWaliKelas || '-'
  };

  // Ekstrakurikuler siswa
  const studentEkskul = currentStudent
    ? db.ekstrakurikuler.filter(
        (e) =>
          matchesStudentRecord(e, currentStudent) &&
          e.kelas === selectedKelas &&
          e.semester === selectedSemester
      )
    : [];

  // Kehadiran siswa
  const studentAttendance =
    (currentStudent
      ? db.kehadiran.find(
          (k) => matchesStudentRecord(k, currentStudent) && k.semester === selectedSemester
        )
      : undefined) || {
      sakit: 0,
      izin: 1,
      alpa: 0
    };

  // Catatan wali kelas
  const studentNote =
    (currentStudent
      ? db.catatanWali.find(
          (c) => matchesStudentRecord(c, currentStudent) && c.semester === selectedSemester
        )?.catatanWaliKelas
      : undefined) ||
    'Pertahankan semangat belajar dan keaktifan di kelas pada paruh semester berikutnya. Tetap tekun dan rajin!';

  // Hitung rata-rata
  const totalPts = studentScores.reduce((acc, curr) => acc + curr.nilaiTengahSemester, 0);
  const scoredPtsCount = studentScores.filter((curr) => curr.nilaiTengahSemester > 0).length;
  const avgPts = scoredPtsCount > 0 ? (totalPts / scoredPtsCount).toFixed(1) : '0';

  const handlePrint = () => {
    window.print();
  };

  const exportPtsCsv = () => {
    if (!currentStudent) return;
    let csv = `sep=;\r\n`;
    csv += `RAPOR PENILAIAN TENGAH SEMESTER (PTS)\r\n`;
    csv += `Nama Sekolah;${db.sekolah.namaSekolah}\r\n`;
    csv += `Nama Siswa;${currentStudent.namaSiswa}\r\n`;
    csv += `NISN;${currentStudent.nisn}\r\n`;
    csv += `Kelas;${selectedKelas}\r\n`;
    csv += `Semester;Tengah Semester ${selectedSemester}\r\n`;
    csv += `Tahun Pelajaran;${db.sekolah.tahunPelajaran}\r\n\r\n`;
    csv += `No;Mata Pelajaran;KKM;Nilai Formatif;Nilai PTS;Nilai Akhir;Capaian Kompetensi;Deskripsi Capaian Pembelajaran\r\n`;
    studentScores.forEach((item, idx) => {
      csv += `${idx + 1};"${item.mapel.mataPelajaran}";${item.kkm};${item.formatif ?? ''};${item.ptsScore ?? ''};${item.nilaiTengahSemester > 0 ? item.nilaiTengahSemester : ''};"${item.capaianKompetensi}";"${item.catatan.replace(/"/g, '""')}"\r\n`;
    });
    csv += `\r\nJUMLAH NILAI;${totalPts}\r\n`;
    csv += `RATA-RATA NILAI;${avgPts}\r\n`;

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rapor-pts-${currentStudent.namaSiswa.toLowerCase().replace(/\s+/g, '-')}-kelas-${selectedKelas}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPtsTemplate = () => {
    const schoolYear = db.sekolah.tahunPelajaran || '2026/2027';

    const wb = createStyledWorkbook();
    const columns = [
      'NISN',
      'Nama Siswa',
      'Mata Pelajaran',
      'KKM',
      'Nilai Formatif (0-100)',
      'Nilai PTS (0-100)',
      'Nilai Akhir',
      'Capaian Kompetensi',
      'Kode TP Terhubung',
      'Deskripsi Capaian Pembelajaran'
    ];

    const ws = buildStyledExcelSheet({
      title: 'FORMAT RESMI NILAI RAPOR PENILAIAN TENGAH SEMESTER (PTS)',
      subtitle: `Kelas: ${selectedKelas} • Semester: Tengah Semester ${selectedSemester} • Tahun Pelajaran: ${schoolYear}`,
      headers: ['NO', ...columns],
      rows: [
        ...studentScores.map((sc, i) => [
          i + 1,
          currentStudent?.nisn || '-',
          currentStudent?.namaSiswa || '-',
          sc.mapel.mataPelajaran,
          sc.kkm,
          sc.formatif ?? '',
          sc.ptsScore ?? '',
          sc.nilaiTengahSemester > 0 ? sc.nilaiTengahSemester : '',
          sc.capaianKompetensi,
          sc.linkedTpKodes?.join(', ') || 'TP001',
          sc.catatan
        ]),
        ['', '', '', 'JUMLAH NILAI', '', '', '', totalPts, '', '', ''],
        ['', '', '', 'RATA-RATA NILAI', '', '', '', Number(avgPts), '', '', '']
      ],
      summaryRowCount: 2
    });

    appendStyledSheet(wb, ws, 'Template PTS');
    saveStyledWorkbook(wb, `template-nilai-pts-kelas-${selectedKelas}.xlsx`);
    showSaveNotification('Template resmi Rapor PTS (.xlsx) berhasil diunduh!');
  };

  return (
    <div className="space-y-2.5">
      {/* Action Bar (Hidden on print) */}
      <div className="bg-white rounded-xl p-2.5 sm:p-3 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-2 no-print">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-amber-50 text-amber-700 rounded-lg border border-amber-100 shrink-0">
            <ScrollText size={18} />
          </div>
          <div>
            <span className="text-[10px] font-bold tracking-wider uppercase text-amber-700 block leading-none">
              Penilaian Tengah Semester
            </span>
            <h2 className="text-sm sm:text-base font-bold text-slate-800 leading-tight">
              Rapor PTS / Sisipan Kurikulum Merdeka
            </h2>
          </div>
        </div>

        {/* Filter & Controls */}
        <div className="flex flex-wrap items-center gap-1">
          <StudentFilterSelect compact />
          {/* Kelas */}
          <select
            value={selectedKelas}
            onChange={(e) => setSelectedKelas(e.target.value as ClassLevel)}
            className="h-7 px-2 border rounded-lg text-[11px] font-bold bg-white text-slate-700"
          >
            <optgroup label="── SD / MI (Kelas 1-6) ──">
              {['I', 'II', 'III', 'IV', 'V', 'VI'].map((k) => (
                <option key={k} value={k}>Kelas {k} (SD)</option>
              ))}
            </optgroup>
            <optgroup label="── SMP / MTs (Kelas 7-9) ──">
              {['VII', 'VIII', 'IX'].map((k) => (
                <option key={k} value={k}>Kelas {k} (SMP)</option>
              ))}
            </optgroup>
            <optgroup label="── SMA / MA (Kelas 10-12) ──">
              {['X', 'XI', 'XII'].map((k) => (
                <option key={k} value={k}>Kelas {k} (SMA)</option>
              ))}
            </optgroup>
            <optgroup label="── SMK / MAK (Kejuruan) ──">
              <option value="X">Kelas X (SMK)</option>
              <option value="XI">Kelas XI (SMK)</option>
              <option value="XII">Kelas XII (SMK)</option>
              <option value="XIII">Kelas XIII (SMK 4 Tahun)</option>
            </optgroup>
          </select>

          {/* Semester */}
          <select
            value={selectedSemester}
            onChange={(e) => setSelectedSemester(e.target.value as SemesterType)}
            className="h-7 px-2 border rounded-lg text-[11px] font-bold bg-white text-slate-700"
          >
            <option value="Ganjil">Tengah Semester Ganjil</option>
            <option value="Genap">Tengah Semester Genap</option>
          </select>

          {/* Student Selector */}
          <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
            <button
              onClick={handlePrev}
              disabled={currentStudentIndex <= 0}
              className="w-6 h-6 inline-flex items-center justify-center rounded hover:bg-white disabled:opacity-30 cursor-pointer"
              title="Siswa Sebelumnya"
            >
              <ChevronLeft size={14} />
            </button>
            <select
              value={currentStudent?.idSiswa}
              onChange={(e) => setPrintTargetStudentId(e.target.value)}
              className="px-1.5 h-6 text-[11px] font-bold bg-transparent border-none text-slate-800 focus:outline-hidden max-w-[175px]"
            >
              {studentsInClass.map((s) => (
                <option key={s.idSiswa} value={s.idSiswa}>
                  {s.namaSiswa} ({s.nisn || s.nis || '-'})
                </option>
              ))}
            </select>
            <button
              onClick={handleNext}
              disabled={currentStudentIndex >= studentsInClass.length - 1}
              className="w-6 h-6 inline-flex items-center justify-center rounded hover:bg-white disabled:opacity-30 cursor-pointer"
              title="Siswa Berikutnya"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <button
            onClick={() => {
              const count = syncAllScoresWithTPDescriptions();
              showSaveNotification(`Berhasil memperbarui ${count} data deskripsi dari TP ke rapor PTS!`);
            }}
            className="w-7 h-7 inline-flex items-center justify-center bg-emerald-600 hover:bg-emerald-700 text-white rounded-md shadow-2xs cursor-pointer transition-colors"
            title="Hubungkan TP ke Rapor PTS"
            aria-label="Hubungkan TP"
          >
            <CheckCircle size={13} />
          </button>

          <button
            onClick={exportPtsCsv}
            className="w-7 h-7 inline-flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md cursor-pointer border border-slate-200"
            title="Ekspor CSV"
            aria-label="Ekspor CSV"
          >
            <Download size={13} />
          </button>

          <label
            className="px-2 h-7 inline-flex items-center justify-center gap-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md text-[11px] font-bold shadow-2xs cursor-pointer transition-colors"
            title="Impor Nilai PTS dari Excel/CSV (.xlsx, .xls, .csv)"
          >
            <Upload size={12} />
            <span>Impor</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImportFile(f);
                e.target.value = '';
              }}
            />
          </label>

          <button
            type="button"
            onClick={() => setPrintShowMapelPilihan(!printShowMapelPilihan)}
            className={`h-7 px-2 inline-flex items-center gap-1 rounded-md border text-[11px] font-bold transition-all shadow-2xs cursor-pointer ${
              printShowMapelPilihan
                ? 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-300'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
            }`}
            title={printShowMapelPilihan ? 'Sembunyikan Mata Pelajaran Pilihan' : 'Tampilkan Mata Pelajaran Pilihan'}
          >
            {printShowMapelPilihan ? <Eye size={12} /> : <EyeOff size={12} />}
            <span>{printShowMapelPilihan ? 'Sembunyikan Mapel Pilihan' : 'Tampilkan Mapel Pilihan'}</span>
          </button>

          <button
            type="button"
            onClick={() => setPrintShowEkskul(!printShowEkskul)}
            className={`h-7 px-2 inline-flex items-center gap-1 rounded-md border text-[11px] font-bold transition-all shadow-2xs cursor-pointer ${
              printShowEkskul
                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
            }`}
            title={printShowEkskul ? 'Sembunyikan tabel Ekstrakurikuler' : 'Tampilkan tabel Ekstrakurikuler'}
          >
            {printShowEkskul ? <Eye size={12} /> : <EyeOff size={12} />}
            <span>{printShowEkskul ? 'Sembunyikan Ekskul' : 'Tampilkan Ekskul'}</span>
          </button>

          <button
            onClick={handlePrint}
            className="w-7 h-7 inline-flex items-center justify-center bg-amber-600 hover:bg-amber-700 text-white rounded-md transition-all shadow-2xs cursor-pointer"
            title="Cetak Rapor PTS (A4)"
            aria-label="Cetak Rapor PTS"
          >
            <Printer size={13} />
          </button>
        </div>
      </div>

      {/* FILTER MATA PELAJARAN PILIHAN (SESUAI KEADAAN SATUAN PENDIDIKAN) */}
      <SubjectPrintFilterBar className="mb-2.5" />

      {/* BARIS TOMBOL AKSI LENGKAP RAPOR PTS DI SAMPING / DI ATAS INPUT */}
      <StandardActionToolbar
        title="Aksi Rapor PTS"
        badge={currentStudent.namaSiswa}
        onSave={() => showSaveNotification('Rapor PTS siswa tersimpan!')}
        saveLabel="Simpan Rapor PTS"
        onUpdate={() => showSaveNotification('Tampilan Rapor PTS diperbarui!')}
        updateLabel="Update Rapor"
        onEdit={() => {}}
        editLabel="Edit Siswa"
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
            title: 'RAPOR PENILAIAN TENGAH SEMESTER (PTS)',
            subtitle: `Nama Siswa: ${currentStudent.namaSiswa} (${currentStudent.nisn}) • Kelas: ${selectedKelas} • Semester: ${selectedSemester}`,
            headers: ['NO', 'MATA PELAJARAN', 'KKM', 'FORMATIF', 'NILAI PTS', 'NILAI AKHIR', 'CAPAIAN KOMPETENSI', 'DESKRIPSI CAPAIAN PEMBELAJARAN'],
            rows: [
              ...studentScores.map((sc, i) => [
                i + 1,
                sc.mapel.mataPelajaran,
                sc.kkm,
                sc.formatif ?? '',
                sc.ptsScore ?? '',
                sc.nilaiTengahSemester > 0 ? sc.nilaiTengahSemester : '',
                sc.capaianKompetensi,
                sc.catatan
              ]),
              ['', 'JUMLAH NILAI', '', '', '', totalPts, '', ''],
              ['', 'RATA-RATA NILAI', '', '', '', Number(avgPts), '', '']
            ],
            summaryRowCount: 2
          });
          appendStyledSheet(wb, ws, 'Rapor PTS');
          saveStyledWorkbook(wb, `rapor-pts-${currentStudent.namaSiswa.toLowerCase().replace(/\s+/g, '-')}.xlsx`);
        }}
        exportLabel="Expor Excel (.xlsx)"
        onClear={() => {}}
        clearLabel="Bersihkan"
        onPrint={handlePrint}
        onTemplate={downloadPtsTemplate}
        templateLabel="Template PTS"
      />

      <style>{`
        @media print {
          @page {
            size: ${finalPageCssSize};
            margin: ${paperMargins.top}mm ${paperMargins.right}mm ${paperMargins.bottom}mm ${paperMargins.left}mm;
          }
          body {
            background-color: #fff !important;
          }
          .no-print, header, nav, aside {
            display: none !important;
          }
          .printable-area {
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
          }
        }
      `}</style>

      {/* QUICK SCROLL / STATUS BAR */}
      <div className="no-print sticky top-2 z-20 bg-white/95 backdrop-blur-md py-1.5 px-3.5 border border-slate-300 rounded-xl shadow-md mb-2.5 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="font-extrabold text-amber-900 flex items-center gap-1.5">
            <span>📜 Pratinjau Rapor PTS:</span>
            <span className="font-mono text-slate-800">{currentStudent.namaSiswa} ({currentStudent.nisn})</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 font-bold text-[11px]">
            {paperOrientation === 'portrait' ? '▯ Vertikal' : '▭ Horizontal'} ({paperSize}) • {printFontSize}
          </span>
          <button
            type="button"
            onClick={handlePrint}
            title="Cetak Rapor PTS"
            aria-label="Cetak Rapor PTS"
            className="w-7 h-7 bg-amber-600 hover:bg-amber-700 text-white rounded-lg cursor-pointer inline-flex items-center justify-center shadow-xs transition-colors"
          >
            <Printer size={14} />
          </button>
        </div>
      </div>

      {/* PENGATURAN BENTUK HURUF & UKURAN HURUF CETAK RAPOR PTS */}
      <PrintTypographyControl className="mb-2" />

      {/* TOMBOL CETAK, KERTAS & PITA FORMAT GAYA WORD */}
      <DocumentPrintAndFormatBar
        printLabel="Cetak Rapor PTS"
        onPrint={handlePrint}
        contextLabel={`Kls ${selectedKelas} • ${
          selectedSemester === 'Genap' || selectedSemester === '2' ? 'Sem 2' : 'Sem 1'
        }`}
        students={studentsInClass.map((s) => ({
          id: s.idSiswa,
          label: `${s.namaSiswa} (${s.nisn || s.nis || '-'})`
        }))}
        selectedStudentId={currentStudent?.idSiswa}
        onSelectStudent={(id) => setPrintTargetStudentId(id)}
        onPrevStudent={handlePrev}
        onNextStudent={handleNext}
        ribbonProps={wordBar.ribbonProps}
      />

      {/* Main Printable Area (Paper Document - Format Resmi 4 Kolom Kurikulum Merdeka) */}
      <div
        ref={paperStageRef}
        onClick={wordBar.handleStageFormatPainterClick}
        className={`printable-print-zone ${wordBar.stageClasses} bg-white p-1 sm:p-2 overflow-x-auto print:bg-white print:p-0 print:border-none print:overflow-visible print:block space-y-6 print:space-y-0`}
        style={{ ['--screen-paper-zoom' as string]: effectiveScreenZoom.toFixed(3) }}
      >
        {/* LEMBAR 1: IDENTITAS & TABEL NILAI PTS (WAJIB + SENI PILIHAN) */}
        <div
          className={`report-typography-scope report-paper-sheet bg-white shadow-2xs border border-slate-200 print:border-none print:shadow-none ${sheetMaxWClass} mx-auto printable-area text-slate-900 leading-normal scroll-smooth print:max-w-none print:w-full print-page-break ${!hasPart2 ? 'print-last-sheet' : ''}`}
          style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
        >
          <ReportAcademicHeaderAndScores
            student={currentStudent}
            sekolah={db.sekolah}
            selectedKelas={selectedKelas}
            selectedFase={currentStudent?.fase || 'B'}
            semester={selectedSemester}
            studentScores={sortedStudentScores}
            pagePart={hasPart2 ? 'part1' : 'all'}
            reportTitle="LAPORAN HASIL BELAJAR TENGAH SEMESTER (PTS)"
            semesterLabel={`Tengah Semester ${selectedSemester === 'Genap' || selectedSemester === '2' ? '2 (Genap)' : '1 (Ganjil)'}`}
          />

          {!hasPart2 && (
            <>
              {printShowEkskul && (
                <div className="mt-4">
                  <ReportExtracurricularTable studentEkskul={studentEkskul} minRows={5} />
                </div>
              )}
              <ReportBottomSection
                semester={selectedSemester}
                student={currentStudent}
                selectedKelas={selectedKelas}
                sekolah={db.sekolah}
                waliKelasGuru={waliKelasGuru}
                catatanWaliKelas={studentNote}
                kehadiran={studentAttendance}
                hideKeputusan
              />
            </>
          )}
        </div>

        {/* LEMBAR 2 (BILA ADA LANJUTAN MAPEL / MUATAN LOKAL): LANJUTAN TABEL NILAI + EKSKUL + KEHADIRAN + CATATAN + TTD */}
        {hasPart2 && (
          <div
            className={`report-typography-scope report-paper-sheet bg-white shadow-2xs border border-slate-200 print:border-none print:shadow-none ${sheetMaxWClass} mx-auto printable-area text-slate-900 leading-normal scroll-smooth print:max-w-none print:w-full print-page-break print-last-sheet`}
            style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
          >
            <ReportAcademicHeaderAndScores
              student={currentStudent}
              sekolah={db.sekolah}
              selectedKelas={selectedKelas}
              selectedFase={currentStudent?.fase || 'B'}
              semester={selectedSemester}
              studentScores={sortedStudentScores}
              pagePart="part2"
              reportTitle="LAPORAN HASIL BELAJAR TENGAH SEMESTER (PTS)"
              semesterLabel={`Tengah Semester ${selectedSemester === 'Genap' || selectedSemester === '2' ? '2 (Genap)' : '1 (Ganjil)'}`}
            />

            {printShowEkskul && (
              <div className="mt-4">
                <ReportExtracurricularTable studentEkskul={studentEkskul} minRows={5} />
              </div>
            )}

            <ReportBottomSection
              semester={selectedSemester}
              student={currentStudent}
              selectedKelas={selectedKelas}
              sekolah={db.sekolah}
              waliKelasGuru={waliKelasGuru}
              catatanWaliKelas={studentNote}
              kehadiran={studentAttendance}
              hideKeputusan
            />
          </div>
        )}
      </div>
    </div>
  );
};
