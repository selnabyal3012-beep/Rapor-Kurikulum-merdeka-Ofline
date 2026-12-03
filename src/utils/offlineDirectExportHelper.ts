import { ClassLevel, DatabaseState, SemesterType } from '../types';
import {
  appendStyledSheet,
  buildStyledExcelSheet,
  createStyledWorkbook,
  saveStyledWorkbook
} from './excelTableHelper';
import { matchesSemester } from './tpDescriptionHelper';
import { isPlaceholderNisn } from './studentSyncHelper';

export interface OfflineDirectExportSummary {
  fileName: string;
  sheetCount: number;
  scoreCount: number;
  studentCount: number;
}

export function exportComprehensiveOfflineExcel(
  db: DatabaseState,
  selectedKelas?: ClassLevel,
  selectedSemester?: SemesterType
): OfflineDirectExportSummary {
  const wb = createStyledWorkbook();
  const schoolName = db.sekolah?.namaSekolah || 'SD NEGERI BALIL';
  const tahun = db.sekolah?.tahunPelajaran || '2026/2027';
  const kelasLabel = selectedKelas || (db.sekolah?.kelas as ClassLevel) || 'IV';
  const semLabel = selectedSemester || db.sekolah?.semester || 'Ganjil';
  const dateStamp = new Date().toISOString().slice(0, 10);

  // 1. Identitas Sekolah
  const wsSekolah = buildStyledExcelSheet({
    title: `IDENTITAS SEKOLAH — ${schoolName}`,
    subtitle: `Tahun Pelajaran ${tahun} • Mode Offline (Tanpa Internet)`,
    headers: ['NO', 'Komponen Identitas', 'Isi Data'],
    rows: [
      [1, 'Nama Pemerintah', db.sekolah.namaPemerintah || '-'],
      [2, 'Nama Instansi', db.sekolah.namaInstansi || '-'],
      [3, 'Nama Sekolah', schoolName],
      [4, 'NPSN / NSS', `${db.sekolah.npsn || '-'} / ${db.sekolah.nss || '-'}`],
      [5, 'Alamat Sekolah', db.sekolah.alamat || '-'],
      [6, 'Distrik / Kecamatan', db.sekolah.distrikKecamatan || '-'],
      [7, 'Kabupaten / Provinsi', `${db.sekolah.kabupaten || '-'} / ${db.sekolah.provinsi || '-'}`],
      [8, 'Kepala Sekolah', `${db.sekolah.namaKepalaSekolah || '-'} (NIP: ${db.sekolah.nipKepalaSekolah || '-'})`],
      [9, 'Wali Kelas Aktif', `${db.sekolah.waliKelas || '-'} (NIP: ${db.sekolah.nipWaliKelas || '-'})`],
      [10, 'Tahun Pelajaran & Semester', `${tahun} • Semester ${semLabel}`],
      [11, 'Tempat & Tanggal Rapor', `${db.sekolah.tempatRapor || '-'}, ${db.sekolah.tanggalRapor || '-'}`]
    ]
  });
  appendStyledSheet(wb, wsSekolah, '1. Identitas Sekolah');

  // 2. Data Siswa
  const students = [...(db.siswa || [])].sort((a, b) =>
    a.kelas !== b.kelas
      ? a.kelas.localeCompare(b.kelas)
      : a.namaSiswa.localeCompare(b.namaSiswa, 'id')
  );
  const wsSiswa = buildStyledExcelSheet({
    title: `DATA PESERTA DIDIK — ${schoolName}`,
    subtitle: `Total ${students.length} Siswa • Tahun Pelajaran ${tahun}`,
    headers: [
      'NO',
      'NISN',
      'NIS',
      'Nama Siswa',
      'L/P',
      'Agama',
      'Kelas',
      'Fase',
      'Tempat Lahir',
      'Tanggal Lahir',
      'Nama Ayah',
      'Nama Ibu',
      'Alamat',
      'Status'
    ],
    rows: students.map((s, idx) => [
      idx + 1,
      isPlaceholderNisn(s.nisn) ? '-' : s.nisn,
      s.nis || '-',
      s.namaSiswa,
      s.jenisKelamin,
      s.agama,
      s.kelas,
      s.fase,
      s.tempatLahir || '-',
      s.tanggalLahir || '-',
      s.namaAyah || '-',
      s.namaIbu || '-',
      s.alamat || '-',
      s.statusSiswa || 'Aktif'
    ])
  });
  appendStyledSheet(wb, wsSiswa, '2. Data Siswa');

  // 3. KKM & Mata Pelajaran
  const mapels = [...(db.mataPelajaran || [])].sort((a, b) => (a.urutan ?? 0) - (b.urutan ?? 0));
  const wsMapel = buildStyledExcelSheet({
    title: `STRUKTUR MATA PELAJARAN & KKM — ${schoolName}`,
    subtitle: `Tahun Pelajaran ${tahun}`,
    headers: [
      'NO',
      'Kode Mapel',
      'Mata Pelajaran',
      'Kelompok',
      'KKM',
      'Kompleksitas',
      'Daya Dukung',
      'Intake'
    ],
    rows: mapels.map((m, idx) => [
      idx + 1,
      m.kode || '-',
      m.mataPelajaran,
      m.kelompok,
      m.kkm ?? 75,
      m.kompleksitas ?? '-',
      m.dayaDukung ?? '-',
      m.intake ?? '-'
    ])
  });
  appendStyledSheet(wb, wsMapel, '3. KKM & Mapel');

  // 4. Tujuan Pembelajaran (TP)
  const tps = [...(db.tujuanPembelajaran || [])].sort((a, b) =>
    a.kelas !== b.kelas
      ? a.kelas.localeCompare(b.kelas)
      : a.mataPelajaran !== b.mataPelajaran
      ? a.mataPelajaran.localeCompare(b.mataPelajaran, 'id')
      : a.kodeTp.localeCompare(b.kodeTp, 'id', { numeric: true })
  );
  const wsTp = buildStyledExcelSheet({
    title: `TUJUAN PEMBELAJARAN (TP) — ${schoolName}`,
    subtitle: `Total ${tps.length} Tujuan Pembelajaran Terdaftar`,
    headers: ['NO', 'Kelas', 'Fase', 'Mata Pelajaran', 'Agama', 'Kode TP', 'Rumusan Tujuan Pembelajaran'],
    rows: tps.map((tp, idx) => [
      idx + 1,
      tp.kelas,
      tp.fase,
      tp.mataPelajaran,
      tp.agama || 'Semua',
      tp.kodeTp,
      tp.tujuanPembelajaran
    ])
  });
  appendStyledSheet(wb, wsTp, '4. Tujuan Pembelajaran');

  // 5. Nilai Akademik & Deskripsi Rapor
  const filteredScores = [...(db.nilaiAkademik || [])]
    .filter((n) => (!selectedKelas || n.kelas === selectedKelas) && (!selectedSemester || matchesSemester(n.semester, selectedSemester)))
    .sort((a, b) =>
      a.namaSiswa !== b.namaSiswa
        ? a.namaSiswa.localeCompare(b.namaSiswa, 'id')
        : a.mataPelajaran.localeCompare(b.mataPelajaran, 'id')
    );
  const scoresToExport = filteredScores.length > 0 ? filteredScores : db.nilaiAkademik || [];
  const wsNilai = buildStyledExcelSheet({
    title: `NILAI AKADEMIK & DESKRIPSI RAPOR — ${schoolName}`,
    subtitle: `Kelas ${kelasLabel} • Semester ${semLabel} • Tahun Pelajaran ${tahun}`,
    headers: [
      'NO',
      'NISN',
      'Nama Siswa',
      'Kelas',
      'Semester',
      'Mata Pelajaran',
      'KKM',
      'Formatif / TP',
      'Nilai PTS',
      'Nilai Akhir',
      'Predikat',
      'Deskripsi Capaian Tertinggi',
      'Deskripsi Capaian Terendah',
      'Deskripsi Rapor (Otomatis)'
    ],
    rows: scoresToExport.map((n, idx) => [
      idx + 1,
      isPlaceholderNisn(n.nisn) ? '-' : n.nisn,
      n.namaSiswa,
      n.kelas,
      n.semester,
      n.mataPelajaran,
      n.kkm ?? 75,
      n.naSumatifTp ?? n.formatif ?? '-',
      n.pts ?? '-',
      n.nilaiAkhir,
      n.predikat,
      n.deskripsiTercapai || '-',
      n.deskripsiPerluPeningkatan || '-',
      n.deskripsiRapor || '-'
    ])
  });
  appendStyledSheet(wb, wsNilai, '5. Nilai & Deskripsi');

  // 6. Kehadiran & Ekstrakurikuler
  const attendanceRows = (db.kehadiran || [])
    .filter((k) => (!selectedKelas || k.kelas === selectedKelas) && (!selectedSemester || matchesSemester(k.semester, selectedSemester)))
    .map((k, idx) => [
      idx + 1,
      isPlaceholderNisn(k.nisn) ? '-' : k.nisn,
      k.namaSiswa,
      k.kelas,
      k.semester,
      k.sakit,
      k.izin,
      k.alpa,
      k.totalHari
    ]);
  const wsKehadiran = buildStyledExcelSheet({
    title: `REKAP KEHADIRAN SISWA — ${schoolName}`,
    subtitle: `Kelas ${kelasLabel} • Semester ${semLabel}`,
    headers: ['NO', 'NISN', 'Nama Siswa', 'Kelas', 'Semester', 'Sakit', 'Izin', 'Alpa', 'Total Hari'],
    rows: attendanceRows
  });
  appendStyledSheet(wb, wsKehadiran, '6. Kehadiran');

  const ekskulRows = (db.ekstrakurikuler || [])
    .filter((e) => (!selectedKelas || e.kelas === selectedKelas) && (!selectedSemester || matchesSemester(e.semester, selectedSemester)))
    .map((e, idx) => [
      idx + 1,
      isPlaceholderNisn(e.nisn) ? '-' : e.nisn,
      e.namaSiswa,
      e.kelas,
      e.semester,
      e.jenisEkstrakurikuler,
      e.predikat,
      e.keterangan || '-'
    ]);
  const wsEkskul = buildStyledExcelSheet({
    title: `EKSTRAKURIKULER SISWA — ${schoolName}`,
    subtitle: `Kelas ${kelasLabel} • Semester ${semLabel}`,
    headers: ['NO', 'NISN', 'Nama Siswa', 'Kelas', 'Semester', 'Kegiatan Ekstrakurikuler', 'Predikat', 'Keterangan'],
    rows: ekskulRows
  });
  appendStyledSheet(wb, wsEkskul, '7. Ekstrakurikuler');

  // 8. Catatan Wali & Keputusan Naik Kelas
  const catatanRows = (db.catatanWali || [])
    .filter((c) => (!selectedKelas || c.kelas === selectedKelas) && (!selectedSemester || matchesSemester(c.semester, selectedSemester)))
    .map((c, idx) => {
      const dec = (db.keputusanSiswa || []).find(
        (d) =>
          (d.idSiswa && c.idSiswa && d.idSiswa === c.idSiswa) ||
          (d.nisn === c.nisn && d.kelas === c.kelas && matchesSemester(d.semester, c.semester))
      );
      return [
        idx + 1,
        isPlaceholderNisn(c.nisn) ? '-' : c.nisn,
        c.namaSiswa,
        c.kelas,
        c.semester,
        c.catatanWaliKelas || '-',
        dec?.statusKeputusan || '-',
        dec?.keteranganTambahan || '-'
      ];
    });
  const wsCatatan = buildStyledExcelSheet({
    title: `CATATAN WALI KELAS & KEPUTUSAN RAPOR — ${schoolName}`,
    subtitle: `Kelas ${kelasLabel} • Semester ${semLabel}`,
    headers: [
      'NO',
      'NISN',
      'Nama Siswa',
      'Kelas',
      'Semester',
      'Catatan Wali Kelas',
      'Status Naik/Tinggal/Lulus',
      'Keterangan Keputusan'
    ],
    rows: catatanRows
  });
  appendStyledSheet(wb, wsCatatan, '8. Catatan & Keputusan');

  // 9. P5 Projek & Capaian
  const p5Rows = (db.p5Nilai || [])
    .filter((p) => (!selectedKelas || p.kelas === selectedKelas) && (!selectedSemester || matchesSemester(p.semester, selectedSemester)))
    .map((p, idx) => {
      const proj = (db.p5Projek || []).find((pr) => pr.idProjek === p.idProjek);
      return [
        idx + 1,
        isPlaceholderNisn(p.nisn) ? '-' : p.nisn,
        p.namaSiswa,
        p.kelas,
        p.semester,
        proj?.namaProjek || p.idProjek,
        p.dimensi,
        p.elemen,
        p.capaian,
        p.deskripsi || '-'
      ];
    });
  const wsP5 = buildStyledExcelSheet({
    title: `PROJEK PENGUATAN PROFIL PELAJAR PANCASILA (P5) — ${schoolName}`,
    subtitle: `Kelas ${kelasLabel} • Semester ${semLabel}`,
    headers: [
      'NO',
      'NISN',
      'Nama Siswa',
      'Kelas',
      'Semester',
      'Nama Projek',
      'Dimensi',
      'Elemen',
      'Capaian (BB/MB/BSH/SB)',
      'Catatan Proses'
    ],
    rows: p5Rows
  });
  appendStyledSheet(wb, wsP5, '9. Capaian P5');

  // 10. Buku Induk & Piagam
  const wsBukuInduk = buildStyledExcelSheet({
    title: `BUKU INDUK & PIAGAM PENGHARGAAN — ${schoolName}`,
    subtitle: `Total ${students.length} Siswa & ${(db.piagam || []).length} Piagam`,
    headers: [
      'NO',
      'NISN',
      'NIS',
      'Nama Lengkap',
      'Nama Panggilan',
      'Asal TK/PAUD',
      'Diterima Kelas',
      'Tgl Diterima',
      'Anak Ke',
      'Bahasa Sehari-hari',
      'Hobi / Bakat',
      'Beasiswa / Prestasi',
      'No. Piagam Terbaru'
    ],
    rows: students.map((s, idx) => {
      const bi = s.bukuInduk || {};
      const piagam = (db.piagam || []).find(
        (p) => (p.idSiswa && p.idSiswa === s.idSiswa) || (!isPlaceholderNisn(s.nisn) && p.nisn === s.nisn)
      );
      return [
        idx + 1,
        isPlaceholderNisn(s.nisn) ? '-' : s.nisn,
        s.nis || '-',
        s.namaSiswa,
        bi.namaPanggilan || s.namaPanggilan || '-',
        bi.asalTkPaud || s.sekolahAsal || '-',
        s.diterimaKelas || '-',
        s.diterimaTanggal || '-',
        bi.anakKe || '-',
        bi.bahasaSehariHari || '-',
        [bi.hobiKesenian, bi.hobiOlahraga, bi.hobiOrganisasi, bi.hobiLain].filter(Boolean).join(', ') || '-',
        bi.beasiswa || '-',
        piagam ? `${piagam.nomorPiagam} (${piagam.judulPenghargaan})` : '-'
      ];
    })
  });
  appendStyledSheet(wb, wsBukuInduk, '10. Buku Induk');

  const safeSchoolSlug = schoolName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const fileName = `sinkron-ekspor-offline-${safeSchoolSlug || 'rapor'}-kls-${kelasLabel}-${dateStamp}.xlsx`;
  saveStyledWorkbook(wb, fileName);

  return {
    fileName,
    sheetCount: 10,
    scoreCount: scoresToExport.length,
    studentCount: students.length
  };
}
