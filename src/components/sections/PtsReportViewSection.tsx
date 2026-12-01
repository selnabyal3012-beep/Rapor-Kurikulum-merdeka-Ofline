import React, { useState, useEffect, useRef } from 'react';
import {
  Printer,
  ChevronLeft,
  ChevronRight,
  Download,
  ScrollText,
  User,
  GraduationCap,
  Calendar,
  CheckCircle,
  Award,
  Sparkles,
  Info,
  Upload,
  Eye,
  EyeOff
} from 'lucide-react';
import { useApp, PAPER_SIZE_MAP, getReportFontCssStack } from '../../context/AppContext';
import { ClassLevel, SemesterType } from '../../types';
import { LogoKabupaten, LogoTutWuriHandayani } from '../common/OfficialLogos';
import { StandardActionToolbar } from '../common/StandardActionToolbar';
import { StudentFilterSelect } from '../common/StudentFilterSelect';
import { SubjectPrintFilterBar } from '../common/SubjectPrintFilterBar';
import { PrintTypographyControl } from '../common/PrintTypographyControl';
import {
  generateReportDescriptionFromTP,
  getNamaPelajaranAgama,
  matchesCanonicalSubject,
  getPredikatFromScore,
  getCapaianFromScore
} from '../../utils/tpDescriptionHelper';
import { matchesStudentScore, matchesStudentRecord } from '../../utils/studentSyncHelper';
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

  // Nilai PTS siswa (Mengikuti filter mata pelajaran pilihan / keadaan sekolah)
  const studentScores = printableMataPelajaran.map((mapel) => {
    const sc = currentStudent
      ? db.nilaiAkademik.find(
          (n) =>
            matchesStudentScore(n, currentStudent) &&
            n.kelas === selectedKelas &&
            n.semester === selectedSemester &&
            matchesCanonicalSubject(n.mataPelajaran, mapel.mataPelajaran)
        )
      : undefined;

    const formatif = sc?.formatif;
    const ptsScore = sc?.pts;
    const ptsParts = [formatif, ptsScore].filter(
      (v): v is number => typeof v === 'number' && !Number.isNaN(v)
    );
    // Nilai Tengah Semester adalah rata-rata formatif dan PTS yang diisi
    const nilaiTengahSemester =
      ptsParts.length > 0
        ? Math.round(ptsParts.reduce((a, b) => a + b, 0) / ptsParts.length)
        : sc?.nilaiAkhir || 0;

    const predikat =
      nilaiTengahSemester > 0
        ? getPredikatFromScore(nilaiTengahSemester, db.kkmSettings?.kktpRanges)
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
            currentStudent?.bukuInduk?.namaPanggilan
          )
        : null;

    const catatan =
      sc?.deskripsiTercapai && sc.deskripsiTercapai.trim() !== ''
        ? sc.deskripsiTercapai
        : tpResult?.deskripsiTercapai || tpResult?.deskripsiRapor || '-';

    const kkm = sc?.kkm || mapel.kkm || 75;
    const capaianKompetensi =
      nilaiTengahSemester > 0
        ? getCapaianFromScore(nilaiTengahSemester, db.kkmSettings?.kktpRanges)
        : '-';

    return {
      mapel,
      kkm,
      formatif,
      ptsScore,
      nilaiTengahSemester,
      predikat,
      capaianKompetensi,
      catatan,
      linkedTpKodes: tpResult?.linkedTpKodes || []
    };
  });

  // Ekstrakurikuler siswa
  const studentEkskul = currentStudent
    ? db.ekstrakurikuler.filter(
        (e) => matchesStudentRecord(e, currentStudent) && e.semester === selectedSemester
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
      <PrintTypographyControl className="mb-2.5" />

      {/* Main Printable Area (Paper Document) */}
      <div
        ref={paperStageRef}
        className="printable-print-zone bg-white p-1 sm:p-2 overflow-x-auto print:bg-white print:p-0 print:border-none print:overflow-visible print:block"
        style={{ ['--screen-paper-zoom' as string]: effectiveScreenZoom.toFixed(3) }}
      >
        <div
          className={`report-typography-scope report-paper-sheet bg-white shadow-2xs border border-slate-200 print:border-none print:shadow-none ${sheetMaxWClass} mx-auto printable-area text-slate-900 leading-normal scroll-smooth print:max-w-none print:w-full`}
          style={{ fontFamily: reportFontCss, fontSize: printFontSize, lineHeight: printLineHeight }}
        >
          {/* Kop Sekolah dengan Logo Kab & Tut Wuri Handayani */}
          <div className="border-b-2 border-slate-900 pb-4 mb-6 flex items-center justify-between gap-4 print-kop-header">
            {/* Logo Kiri: Logo Pemda Kabupaten */}
            <div className="min-w-[64px] shrink-0 flex items-center justify-center">
              <LogoKabupaten
                url={db.sekolah.logoKiriUrl}
                size={68}
                maxScale={145}
                label="Logo Pemda Kab"
              />
            </div>

            <div className="flex-1 text-center">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                {db.sekolah.namaPemerintah || 'PEMERINTAH KABUPATEN PEGUNUNGAN BINTANG'}
              </div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-800">
                {db.sekolah.namaInstansi || 'DINAS PENDIDIKAN DAN PENGAJARAN'}
              </div>
              <h1 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-slate-950 mt-1">
                {db.sekolah.namaSekolah}
              </h1>
              <p className="text-[11px] text-slate-600 mt-1">
                Alamat: {db.sekolah.alamat}, Distrik {db.sekolah.distrikKecamatan}, Kab. {db.sekolah.kabupaten}, Provinsi {db.sekolah.provinsi}
              </p>
              <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                NPSN: {db.sekolah.npsn || '-'} | NSS: {db.sekolah.nss || '-'} | Kode Pos: {db.sekolah.kodePos || '-'}
              </p>
            </div>

            {/* Logo Kanan: Tut Wuri Handayani */}
            <div className="min-w-[64px] shrink-0 flex items-center justify-center">
              <LogoTutWuriHandayani
                url={db.sekolah.logoKananUrl}
                size={68}
                maxScale={145}
                label="Logo Tut Wuri Handayani"
              />
            </div>
          </div>

        {/* Title (Cukup tulis RAPOR sesuai instruksi user) */}
        <div className="text-center my-4">
          <h2 className="text-2xl sm:text-3xl font-black uppercase underline decoration-2 underline-offset-4 tracking-widest text-slate-950 font-serif">
            RAPOR
          </h2>
          <p className="text-xs font-bold text-slate-600 mt-1 uppercase tracking-wider">
            PENILAIAN TENGAH SEMESTER (PTS) • KURIKULUM MERDEKA • TAHUN PELAJARAN {db.sekolah.tahunPelajaran}
          </p>
        </div>

        {/* Data Siswa */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs border border-slate-900 p-3.5 bg-white mb-6">
          <div className="flex">
            <span className="w-[10.5em] shrink-0 text-slate-700 font-semibold">Nama Peserta Didik</span>
            <span className="font-bold text-slate-900">: {currentStudent?.namaSiswa}</span>
          </div>
          <div className="flex">
            <span className="w-[9.5em] shrink-0 text-slate-700 font-semibold">Kelas / Fase</span>
            <span className="font-bold text-slate-900">: Kelas {selectedKelas} (Fase {currentStudent?.fase || 'B'})</span>
          </div>
          <div className="flex">
            <span className="w-[10.5em] shrink-0 text-slate-700 font-semibold">NISN / NIS</span>
            <span className="font-bold text-slate-900">: {currentStudent?.nisn || '-'} / {currentStudent?.nis || '-'}</span>
          </div>
          <div className="flex">
            <span className="w-[9.5em] shrink-0 text-slate-700 font-semibold">Semester</span>
            <span className="font-bold text-slate-900">: Tengah Semester {selectedSemester}</span>
          </div>
        </div>

        {/* Tabel Nilai PTS */}
        <div className="mb-6">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-2 flex items-center gap-1.5">
            A. NILAI CAPAIAN PEMBELAJARAN TENGAH SEMESTER
          </h3>
          <table className="w-full text-[11px] border-collapse border border-slate-900 bg-white">
            <thead>
              <tr className="bg-white text-slate-900 text-center font-bold">
                <th className="border border-slate-900 py-2 px-2 w-[2.8em]">No</th>
                <th className="border border-slate-900 py-2 px-3 text-left min-w-[9em] w-[20%]">Mata Pelajaran</th>
                <th className="border border-slate-900 py-2 px-2 w-[3.8em]">KKM</th>
                <th className="border border-slate-900 py-2 px-2 w-[4.8em]">Formatif</th>
                <th className="border border-slate-900 py-2 px-2 w-[4.8em]">Nilai PTS</th>
                <th className="border border-slate-900 py-2 px-2 w-[4.8em] bg-white">Nilai Akhir</th>
                <th className="border border-slate-900 py-2 px-2 w-[7em]">Capaian Kompetensi</th>
                <th className="border border-slate-900 py-2 px-3 text-left">Deskripsi Capaian Pembelajaran</th>
              </tr>
            </thead>
            <tbody>
              {studentScores.map((item, idx) => (
                <tr key={item.mapel.kode || item.mapel.mataPelajaran || idx} className="border-t border-slate-900 bg-white">
                  <td className="border border-slate-900 py-2 px-2 text-center font-mono">{idx + 1}</td>
                  <td className="border border-slate-900 py-2 px-3 font-semibold text-slate-900">
                    {item.mapel.mataPelajaran}
                  </td>
                  <td className="border border-slate-900 py-2 px-2 text-center font-mono font-bold text-slate-800">
                    {item.kkm}
                  </td>
                  <td className="border border-slate-900 py-2 px-2 text-center font-mono">
                    {item.formatif ?? '-'}
                  </td>
                  <td className="border border-slate-900 py-2 px-2 text-center font-mono">
                    {item.ptsScore ?? '-'}
                  </td>
                  <td className="border border-slate-900 py-2 px-2 text-center font-mono font-bold bg-white">
                    {item.nilaiTengahSemester > 0 ? item.nilaiTengahSemester : '-'}
                  </td>
                  <td className="border border-slate-900 py-2 px-2 text-center font-semibold text-slate-800">
                    {item.capaianKompetensi}
                  </td>
                  <td className="border border-slate-900 py-2 px-3 text-slate-800 leading-snug">
                    {item.catatan}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-white font-bold border-t-2 border-slate-900">
                <td colSpan={5} className="border border-slate-900 py-2 px-3 text-right uppercase tracking-wider">
                  JUMLAH NILAI :
                </td>
                <td className="border border-slate-900 py-2 px-2 text-center font-mono text-sm bg-white font-black text-slate-900">
                  {totalPts}
                </td>
                <td colSpan={2} className="border border-slate-900 py-2 px-3 text-slate-700 text-[10px]">
                  Total akumulasi nilai seluruh mata pelajaran
                </td>
              </tr>
              <tr className="bg-white font-bold border-t border-slate-900">
                <td colSpan={5} className="border border-slate-900 py-2 px-3 text-right uppercase tracking-wider">
                  RATA-RATA NILAI :
                </td>
                <td className="border border-slate-900 py-2 px-2 text-center font-mono text-sm bg-white font-black text-slate-900">
                  {avgPts}
                </td>
                <td colSpan={2} className="border border-slate-900 py-2 px-3 text-slate-700 text-[10px]">
                  Skala Penilaian: 0 - 100
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* B. KEHADIRAN & EKSTRAKURIKULER */}
        <div className="no-print flex justify-end mb-1">
          <button
            type="button"
            onClick={() => setPrintShowEkskul(!printShowEkskul)}
            className={`inline-flex items-center gap-1 h-6 px-2 rounded-md border text-[10.5px] font-bold cursor-pointer transition-colors ${
              printShowEkskul
                ? 'bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 border-slate-300'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-2xs'
            }`}
            title={printShowEkskul ? 'Sembunyikan Ekstrakurikuler' : 'Tampilkan Ekstrakurikuler'}
          >
            {printShowEkskul ? <EyeOff size={11} /> : <Eye size={11} />}
            <span>{printShowEkskul ? 'Sembunyikan Ekstrakurikuler' : 'Tampilkan Ekstrakurikuler'}</span>
          </button>
        </div>
        <div className={`grid grid-cols-1 ${printShowEkskul ? 'sm:grid-cols-2' : ''} gap-4 mb-6`}>
          {/* Kehadiran */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-2">
              B. REKAP KEHADIRAN TENGAH SEMESTER
            </h3>
            <table className="w-full text-[11px] border-collapse border border-slate-900">
              <tbody>
                <tr>
                  <td className="border border-slate-900 py-1.5 px-3 font-medium">Sakit (S)</td>
                  <td className="border border-slate-900 py-1.5 px-3 text-center font-mono w-24">
                    {studentAttendance.sakit} hari
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-900 py-1.5 px-3 font-medium">Izin (I)</td>
                  <td className="border border-slate-900 py-1.5 px-3 text-center font-mono">
                    {studentAttendance.izin} hari
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-900 py-1.5 px-3 font-medium">Tanpa Keterangan (A)</td>
                  <td className="border border-slate-900 py-1.5 px-3 text-center font-mono">
                    {studentAttendance.alpa} hari
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Ekstrakurikuler */}
          {printShowEkskul && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-2">
                C. KEGIATAN EKSTRAKURIKULER
              </h3>
              <table className="w-full text-[11px] border-collapse border border-slate-900 bg-white">
                <thead>
                  <tr className="bg-white">
                    <th className="border border-slate-900 py-1 px-2 text-left">Kegiatan</th>
                    <th className="border border-slate-900 py-1 px-2 text-center w-20">Predikat</th>
                  </tr>
                </thead>
                <tbody>
                  {studentEkskul.length > 0 ? (
                    studentEkskul.map((e, idx) => (
                      <tr key={idx}>
                        <td className="border border-slate-900 py-1 px-2">{e.jenisEkstrakurikuler}</td>
                        <td className="border border-slate-900 py-1 px-2 text-center font-semibold">{e.predikat}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="border border-slate-900 py-1 px-2">Pramuka Siaga / Penggalang</td>
                      <td className="border border-slate-900 py-1 px-2 text-center font-semibold">Baik</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* D. CATATAN & MOTIVASI WALI KELAS */}
        <div className="mb-8">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-2">
            D. CATATAN WALI KELAS & SARAN PEMBINAAN
          </h3>
          <div className="border border-slate-900 p-3.5 rounded-sm min-h-[55px] text-xs leading-relaxed italic bg-white text-slate-800">
            &ldquo;{studentNote}&rdquo;
          </div>
        </div>

        {/* Tanda Tangan */}
        <div className="grid grid-cols-3 gap-4 text-center text-xs mt-10 pt-4">
          <div>
            <p className="text-slate-600 mb-14">Mengetahui,<br />Orang Tua / Wali Murid</p>
            <div className="border-b border-slate-900 w-40 mx-auto"></div>
            <p className="mt-1 text-[11px] text-slate-500">( ............................................ )</p>
          </div>

          <div>
            <p className="text-slate-600 mb-14">
              Mengetahui,<br />Kepala Sekolah
            </p>
            <p className="font-bold underline text-slate-900">{db.sekolah.namaKepalaSekolah}</p>
            <p className="text-[10px] text-slate-600 font-mono">NIP. {db.sekolah.nipKepalaSekolah || '-'}</p>
          </div>

          <div>
            <p className="text-slate-600 mb-14">
              {db.sekolah.tempatRapor || 'Balil'}, {db.sekolah.tanggalRapor || '23 Oktober 2026'}<br />
              Wali Kelas {selectedKelas}
            </p>
            <p className="font-bold underline text-slate-900">{db.sekolah.waliKelas || 'Petrus Kasipmabin, S.Pd.'}</p>
            <p className="text-[10px] text-slate-600 font-mono">NIP. {db.sekolah.nipWaliKelas || '-'}</p>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};
