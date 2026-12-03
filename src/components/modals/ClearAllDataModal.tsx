import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Eraser,
  Layers,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X
} from 'lucide-react';
import { useApp, MenuKey } from '../../context/AppContext';

const MENU_TITLE_MAP: Record<MenuKey, string> = {
  dashboard: 'Dashboard',
  buku_panduan: 'Buku Panduan Pengguna',
  identitas_sekolah: 'Identitas Sekolah',
  data_siswa: 'Data Siswa',
  kkm_pelajaran: 'KKM Semua Pelajaran',
  tujuan_pembelajaran: 'Tujuan Pembelajaran (TP)',
  input_nilai: 'Input Nilai Akademik',
  rekap_nilai: 'Rekap Nilai Akademik',
  ekstrakurikuler: 'Ekstrakurikuler',
  kehadiran: 'Kehadiran Siswa',
  catatan_wali: 'Catatan Wali Kelas',
  ket_naik_kelas: 'Keterangan Naik / Tinggal Kelas',
  rapor_pts: 'Rapor PTS',
  rapor_akademik: 'Rapor Akademik',
  rapor_semester_1: 'Rapor Semester 1',
  rapor_semester_2: 'Rapor Semester 2',
  p5_projek: 'Projek P5',
  p5_tahapan: 'Tahapan Projek P5',
  p5_dimensi: 'Dimensi & Elemen P5',
  p5_nilai: 'Input Capaian P5',
  rapor_p5: 'Rapor P5',
  rekap_rapor: 'Rekap Kelengkapan Rapor',
  buku_induk: 'Buku Induk Siswa',
  piagam: 'Piagam Penghargaan',
  template_data: 'Template Data Semua Menu',
  cetak_rapor: 'Pusat Cetak Rapor',
  cetak_rapor_semester_1: 'Cetak Rapor Semester 1',
  cetak_rapor_semester_2: 'Cetak Rapor Semester 2',
  pengaturan: 'Pengaturan',
  backup_restore: 'Backup & Restore DB'
};

const DATA_SPECIFIC_MENUS: Set<MenuKey> = new Set([
  'identitas_sekolah',
  'data_siswa',
  'kkm_pelajaran',
  'tujuan_pembelajaran',
  'input_nilai',
  'rekap_nilai',
  'ekstrakurikuler',
  'kehadiran',
  'catatan_wali',
  'ket_naik_kelas',
  'p5_projek',
  'p5_tahapan',
  'p5_dimensi',
  'p5_nilai',
  'rapor_p5',
  'piagam',
  'rapor_pts',
  'rapor_akademik',
  'rapor_semester_1',
  'rapor_semester_2',
  'rekap_rapor',
  'cetak_rapor',
  'cetak_rapor_semester_1',
  'cetak_rapor_semester_2'
]);

type SubjectScopeOption = 'nilai_only' | 'tp_only' | 'nilai_and_tp' | 'kkm_and_mapel';

export const ClearAllDataModal: React.FC = () => {
  const {
    db,
    activeMenu,
    selectedKelas,
    selectedSemester,
    selectedTpMapel,
    isClearDataModalOpen,
    setIsClearDataModalOpen,
    clearCurrentMenuData,
    clearAllData,
    clearSingleSubjectData,
    activeSubjectForClear,
    clearModalTargetSubject,
    safetyBackupInfo,
    restoreLatestSafetyBackup
  } = useApp();

  const [includeSekolah, setIncludeSekolah] = useState(true);
  const [showAllDangerSection, setShowAllDangerSection] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<'single' | 'menu' | 'all' | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);

  // Daftar seluruh mata pelajaran unik dari db.mataPelajaran, nilaiAkademik, & tujuanPembelajaran
  const availableSubjects = useMemo(() => {
    const map = new Map<string, string>();
    db.mataPelajaran.forEach((m) => {
      const name = (m.mataPelajaran || '').trim();
      if (name && !map.has(name.toLowerCase())) {
        map.set(name.toLowerCase(), name);
      }
    });
    db.nilaiAkademik.forEach((n) => {
      const name = (n.mataPelajaran || '').trim();
      if (name && !map.has(name.toLowerCase())) {
        map.set(name.toLowerCase(), name);
      }
    });
    db.tujuanPembelajaran.forEach((tp) => {
      const name = (tp.mataPelajaran || '').trim();
      if (name && !map.has(name.toLowerCase())) {
        map.set(name.toLowerCase(), name);
      }
    });
    return Array.from(map.values());
  }, [db.mataPelajaran, db.nilaiAkademik, db.tujuanPembelajaran]);

  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [subjectScope, setSubjectScope] = useState<SubjectScopeOption>('nilai_only');
  const [kelasOnly, setKelasOnly] = useState<boolean>(true);
  const [semesterOnly, setSemesterOnly] = useState<boolean>(true);

  useEffect(() => {
    if (!isClearDataModalOpen) return;
    setShowAllDangerSection(false);
    setPendingConfirm(null);

    const preferred =
      clearModalTargetSubject ||
      activeSubjectForClear ||
      (selectedTpMapel && selectedTpMapel !== 'SEMUA' ? selectedTpMapel : '') ||
      availableSubjects[0] ||
      '';

    const matched =
      availableSubjects.find((s) => s.toLowerCase() === preferred.toLowerCase()) ||
      availableSubjects[0] ||
      '';
    setSelectedSubject(matched);

    if (activeMenu === 'tujuan_pembelajaran') {
      setSubjectScope('tp_only');
    } else if (activeMenu === 'kkm_pelajaran') {
      setSubjectScope('kkm_and_mapel');
    } else {
      setSubjectScope('nilai_only');
    }

    setKelasOnly(true);
    setSemesterOnly(true);
  }, [
    isClearDataModalOpen,
    clearModalTargetSubject,
    activeSubjectForClear,
    selectedTpMapel,
    availableSubjects,
    activeMenu
  ]);

  const targetCounts = useMemo(() => {
    const norm = selectedSubject.trim().toLowerCase();
    if (!norm) {
      return { nilaiCount: 0, tpCount: 0, otherNilaiCount: 0, otherTpCount: 0 };
    }
    const matchingNilai = db.nilaiAkademik.filter((n) => {
      if ((n.mataPelajaran || '').trim().toLowerCase() !== norm) return false;
      if (subjectScope !== 'kkm_and_mapel') {
        if (kelasOnly && n.kelas !== selectedKelas) return false;
        if (semesterOnly && n.semester !== selectedSemester) return false;
      }
      return true;
    }).length;

    const matchingTp = db.tujuanPembelajaran.filter((tp) => {
      if ((tp.mataPelajaran || '').trim().toLowerCase() !== norm) return false;
      if (subjectScope !== 'kkm_and_mapel' && kelasOnly && tp.kelas !== selectedKelas) return false;
      return true;
    }).length;

    const otherNilai = db.nilaiAkademik.filter(
      (n) => (n.mataPelajaran || '').trim().toLowerCase() !== norm
    ).length;
    const otherTp = db.tujuanPembelajaran.filter(
      (tp) => (tp.mataPelajaran || '').trim().toLowerCase() !== norm
    ).length;

    return {
      nilaiCount: matchingNilai,
      tpCount: matchingTp,
      otherNilaiCount: otherNilai,
      otherTpCount: otherTp
    };
  }, [
    db.nilaiAkademik,
    db.tujuanPembelajaran,
    selectedSubject,
    subjectScope,
    kelasOnly,
    semesterOnly,
    selectedKelas,
    selectedSemester
  ]);

  if (!isClearDataModalOpen) return null;

  const activeMenuTitle = MENU_TITLE_MAP[activeMenu] || 'Menu Aktif';
  const supportsSingleMenuClear = DATA_SPECIFIC_MENUS.has(activeMenu);

  const summaryCounts = [
    { label: 'Data Siswa', count: db.siswa.length },
    { label: 'Mata Pelajaran', count: db.mataPelajaran.length },
    { label: 'Tujuan Pembelajaran', count: db.tujuanPembelajaran.length },
    { label: 'Nilai Akademik', count: db.nilaiAkademik.length },
    { label: 'Ekstrakurikuler', count: db.ekstrakurikuler.length },
    { label: 'Kehadiran Siswa', count: db.kehadiran.length },
    { label: 'Catatan Wali', count: db.catatanWali.length },
    {
      label: 'Projek/Tahap/Dimensi P5',
      count: db.p5Projek.length + db.p5Tahapan.length + db.p5Dimensi.length
    },
    { label: 'Capaian Nilai P5', count: db.p5Nilai.length },
    {
      label: 'Piagam & Keputusan',
      count: (db.piagam?.length || 0) + (db.keputusanSiswa?.length || 0)
    }
  ];

  const handleClearSingleSubject = () => {
    if (!selectedSubject) return;
    if (pendingConfirm !== 'single') {
      setPendingConfirm('single');
      return;
    }
    clearSingleSubjectData(selectedSubject, {
      scope: subjectScope,
      kelasOnly,
      semesterOnly
    });
    setPendingConfirm(null);
    setIsClearDataModalOpen(false);
  };

  const handleClearMenuOnly = () => {
    if (pendingConfirm !== 'menu') {
      setPendingConfirm('menu');
      return;
    }
    clearCurrentMenuData(activeMenu);
    setPendingConfirm(null);
    setIsClearDataModalOpen(false);
  };

  const handleClearAll = () => {
    if (pendingConfirm !== 'all') {
      setPendingConfirm('all');
      return;
    }
    clearAllData(includeSekolah);
    setPendingConfirm(null);
    setIsClearDataModalOpen(false);
  };

  const handleRestoreSafety = async () => {
    setIsRestoring(true);
    try {
      const res = await restoreLatestSafetyBackup();
      if (res.success) {
        setIsClearDataModalOpen(false);
      }
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs no-print animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-xl w-full shadow-2xl border border-rose-200 dark:border-rose-900/60 overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-rose-700 via-red-700 to-rose-800 px-4 py-3 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-white/15 rounded-lg border border-white/20">
              <Trash2 size={18} className="text-amber-300" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black tracking-wide leading-tight">
                Bersihkan Data (1 Mata Pelajaran atau Menu)
              </h3>
              <p className="text-[11px] text-rose-100">
                Menu Aktif: <strong>{activeMenuTitle}</strong> • Kelas {selectedKelas} ({selectedSemester})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsClearDataModalOpen(false)}
            className="w-7 h-7 inline-flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            title="Tutup"
            aria-label="Tutup"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3 text-xs overflow-y-auto">
          {/* PILIHAN UTAMA: BERSIHKAN 1 MATA PELAJARAN SAJA */}
          <div className="rounded-xl border-2 border-blue-300 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 p-3 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-blue-600 text-white shrink-0">
                  <BookOpen size={15} />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-blue-950 dark:text-blue-100 leading-tight">
                    Bersihkan 1 Mata Pelajaran Saja (Mapel Lain Aman)
                  </h4>
                  <p className="text-[11px] text-blue-800 dark:text-blue-300">
                    Jika salah mengisi salah satu pelajaran, hapus mapel itu saja tanpa perlu mengisi ulang mapel lainnya.
                  </p>
                </div>
              </div>
            </div>

            {availableSubjects.length === 0 ? (
              <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] border border-blue-200">
                Belum ada mata pelajaran tersimpan di database saat ini.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-extrabold uppercase tracking-wider text-blue-900 dark:text-blue-200 mb-1">
                      Pilih Mata Pelajaran yang Salah Isi:
                    </label>
                    <select
                      value={selectedSubject}
                      onChange={(e) => setSelectedSubject(e.target.value)}
                      className="w-full h-8 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-blue-300 dark:border-blue-700 text-xs font-bold text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    >
                      {availableSubjects.map((subj) => (
                        <option key={subj} value={subj}>
                          {subj}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-extrabold uppercase tracking-wider text-blue-900 dark:text-blue-200 mb-1">
                      Bagian Data yang Dibersihkan:
                    </label>
                    <select
                      value={subjectScope}
                      onChange={(e) => setSubjectScope(e.target.value as SubjectScopeOption)}
                      className="w-full h-8 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-blue-300 dark:border-blue-700 text-xs font-bold text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    >
                      <option value="nilai_only">Nilai Akademik Mapel Ini Saja</option>
                      <option value="tp_only">Tujuan Pembelajaran (TP) &amp; LM Saja</option>
                      <option value="nilai_and_tp">Nilai Akademik + TP Mapel Ini</option>
                      <option value="kkm_and_mapel">Hapus Mapel + KKM + Nilai + TP</option>
                    </select>
                  </div>
                </div>

                {subjectScope !== 'kkm_and_mapel' && (
                  <div className="flex flex-wrap items-center gap-3 pt-0.5">
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={kelasOnly}
                        onChange={(e) => setKelasOnly(e.target.checked)}
                        className="w-3.5 h-3.5 rounded text-blue-600 cursor-pointer"
                      />
                      <span>Hanya Kelas {selectedKelas}</span>
                    </label>

                    {(subjectScope === 'nilai_only' || subjectScope === 'nilai_and_tp') && (
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={semesterOnly}
                          onChange={(e) => setSemesterOnly(e.target.checked)}
                          className="w-3.5 h-3.5 rounded text-blue-600 cursor-pointer"
                        />
                        <span>Hanya Semester {selectedSemester}</span>
                      </label>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-blue-200/80 dark:border-blue-800/60">
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-800 dark:text-emerald-300 font-semibold">
                    <ShieldCheck size={14} className="text-emerald-600 shrink-0" />
                    <span>
                      Akan dihapus:{' '}
                      <strong>
                        {subjectScope === 'tp_only'
                          ? `${targetCounts.tpCount} TP`
                          : subjectScope === 'nilai_only'
                          ? `${targetCounts.nilaiCount} nilai`
                          : `${targetCounts.nilaiCount} nilai & ${targetCounts.tpCount} TP`}
                      </strong>
                      {' • '}
                      <span className="text-slate-600 dark:text-slate-300">
                        {targetCounts.otherNilaiCount} nilai &amp; {targetCounts.otherTpCount} TP mapel lain tetap aman
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {pendingConfirm === 'single' && (
                      <button
                        type="button"
                        onClick={() => setPendingConfirm(null)}
                        className="h-8 px-2.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs cursor-pointer"
                      >
                        Batal
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleClearSingleSubject}
                      disabled={!selectedSubject}
                      className={`h-8 px-3 inline-flex items-center gap-1.5 rounded-lg text-white font-black text-xs shadow-xs transition-all cursor-pointer disabled:opacity-50 ${
                        pendingConfirm === 'single'
                          ? 'bg-red-700 hover:bg-red-800 ring-2 ring-red-300 animate-pulse'
                          : 'bg-rose-600 hover:bg-rose-700'
                      }`}
                    >
                      <Trash2 size={13} />
                      <span>
                        {pendingConfirm === 'single'
                          ? `Klik Sekali Lagi untuk Hapus ${selectedSubject}`
                          : `Bersihkan Mapel: ${selectedSubject}`}
                      </span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Info Undo & Auto-Backup Aman */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-900 dark:text-emerald-200">
            <div className="flex items-center gap-2">
              <RotateCcw size={13} className="text-emerald-600 shrink-0" />
              <span>
                <strong>Perlindungan Otomatis:</strong> Cadangan data siswa &amp; nilai dibuat otomatis sebelum hapus.
                {safetyBackupInfo && (
                  <span className="block text-[10.5px] text-emerald-700 dark:text-emerald-300 font-semibold">
                    Cadangan terakhir: {safetyBackupInfo.siswaCount} siswa • {safetyBackupInfo.filledNilaiCount} nilai terisi ({safetyBackupInfo.savedAt})
                  </span>
                )}
              </span>
            </div>
            {safetyBackupInfo && (
              <button
                type="button"
                onClick={handleRestoreSafety}
                disabled={isRestoring}
                className="h-7 px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 shrink-0"
              >
                <RotateCcw size={12} />
                <span>{isRestoring ? 'Memulihkan...' : 'Pulihkan Data Terakhir'}</span>
              </button>
            )}
          </div>

          {/* Opsi Lanjutan (Menu Aktif / Semua Data) */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                <Layers size={13} />
                <span>Opsi Bersihkan Menu / Semua Data</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAllDangerSection((v) => !v)}
                className="text-[11px] font-bold text-rose-700 hover:underline cursor-pointer"
              >
                {showAllDangerSection ? 'Tutup Ringkasan Semua Data' : 'Lihat Ringkasan Semua Data'}
              </button>
            </div>

            {showAllDangerSection && (
              <div className="space-y-2.5 pt-1">
                <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-200 text-[11px] flex items-start gap-2">
                  <AlertTriangle size={14} className="text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Tombol <strong>Bersihkan Menu Ini</strong> akan mengosongkan semua isi pada menu{' '}
                    <strong>{activeMenuTitle}</strong>. Tombol <strong>Bersihkan Semua Menu</strong> akan menghapus seluruh database.
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-36 overflow-y-auto pr-1">
                  {summaryCounts.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between px-2 py-1 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    >
                      <span className="text-[10.5px] text-slate-600 dark:text-slate-300 truncate pr-1">
                        {item.label}
                      </span>
                      <span className="font-mono font-black text-[10.5px] text-slate-900 dark:text-white shrink-0">
                        {item.count}
                      </span>
                    </div>
                  ))}
                </div>

                <label className="flex items-center gap-2 p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeSekolah}
                    onChange={(e) => setIncludeSekolah(e.target.checked)}
                    className="w-3.5 h-3.5 rounded text-rose-600 focus:ring-rose-500 cursor-pointer"
                  />
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                    Ikut bersihkan Identitas Sekolah, KOP &amp; Logo saat Bersihkan Semua Menu
                  </span>
                </label>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
              {pendingConfirm && (
                <button
                  type="button"
                  onClick={() => setPendingConfirm(null)}
                  className="h-7 px-2.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-[11px] cursor-pointer"
                >
                  Batal
                </button>
              )}
              {supportsSingleMenuClear && (
                <button
                  type="button"
                  onClick={handleClearMenuOnly}
                  className={`h-7 px-2.5 inline-flex items-center gap-1 rounded-lg font-black text-[11px] shadow-2xs transition-all cursor-pointer ${
                    pendingConfirm === 'menu'
                      ? 'bg-amber-600 text-white ring-2 ring-amber-300'
                      : 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                  }`}
                >
                  <Eraser size={12} />
                  <span>
                    {pendingConfirm === 'menu'
                      ? `Konfirmasi Kosongkan ${activeMenuTitle}`
                      : `Bersihkan Menu Ini (${activeMenuTitle})`}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={handleClearAll}
                className={`h-7 px-2.5 inline-flex items-center gap-1 rounded-lg border font-black text-[11px] transition-all cursor-pointer ${
                  pendingConfirm === 'all'
                    ? 'bg-red-700 text-white border-red-800 ring-2 ring-red-300'
                    : 'bg-rose-100 hover:bg-rose-600 text-rose-800 hover:text-white border-rose-300'
                }`}
              >
                <Trash2 size={12} />
                <span>
                  {pendingConfirm === 'all'
                    ? 'Klik Sekali Lagi: Hapus Semua Menu'
                    : 'Bersihkan Semua Menu'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsClearDataModalOpen(false)}
            className="h-7 px-3 rounded-lg bg-white dark:bg-slate-700 hover:bg-slate-100 text-slate-700 dark:text-slate-200 font-bold text-xs border border-slate-300 dark:border-slate-600 transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
