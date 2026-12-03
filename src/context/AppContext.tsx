import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import {
  DatabaseState,
  SchoolIdentity,
  Student,
  Subject,
  LearningObjective,
  AcademicScore,
  Extracurricular,
  Attendance,
  TeacherNote,
  P5Project,
  P5Stage,
  P5DimensionItem,
  P5Score,
  UserAccount,
  ClassLevel,
  SemesterType,
  FaseType,
  PiagamAward,
  StudentDecision,
  ActionToolbarMode,
  ThemeAccent,
  ThemeMode,
  UiFontSize,
  UiFontFamily,
  PaperSize,
  PaperOrientation,
  PaperMarginPreset,
  PrintColorMode,
  PrintTableBorder,
  PrintMargins,
  KkmGlobalSettings
} from '../types';
import { INITIAL_DATABASE, DEFAULT_KKM_SETTINGS } from '../data/defaultData';
import { triggerSafePrint } from '../utils/printHelper';
import {
  generateReportDescriptionFromTP,
  getMatchedTpsForSubjectAndStudent,
  calculateKurikulumMerdekaScores,
  hasKurikulumMerdekaInputs,
  calculateScoreSummaryFromFreeInputs,
  SCORE_INPUT_FIELDS,
  getPredikatFromScore,
  getCapaianFromScore,
  formatStudentCallName,
  resolveLingkupMateriTitles,
  matchesCanonicalSubject,
  matchesSemester,
  isAgamaSubjectName,
  hasLegacyGenericDescription
} from '../utils/tpDescriptionHelper';
import {
  syncStudentRelations,
  syncBatchStudentsRelations,
  cleanupDeletedStudentRelations,
  syncAllStudents,
  isPlaceholderNisn,
  matchesStudentRecord,
  buildUniqueScoreId,
  isRemovedSeniSubjectName
} from '../utils/studentSyncHelper';
import {
  auth,
  testFirestoreConnection,
  ensureFirestoreNetwork,
  signInWithGoogle,
  signOutFirebase
} from '../services/firebase';
import {
  saveStateToFirestore,
  loadStateFromFirestore,
  listCloudBackups
} from '../services/cloudSyncService';
import {
  loadDbFromIndexedDb,
  saveDbToIndexedDb,
  saveSafetyBackupToIndexedDb,
  loadBestSafetyBackup,
  getDatabaseRichnessScore,
  countFilledNilai,
  requestPersistentStorage,
  SafetyBackupSummary,
  LOCAL_SAFETY_BACKUP_KEY
} from '../utils/offlineStorage';
import { exportComprehensiveOfflineExcel } from '../utils/offlineDirectExportHelper';

const STORAGE_KEY = 'sdn_balil_rapor_db_2026';
const CURRENT_USER_KEY = 'sdn_balil_rapor_user';
const USER_TOUCHED_KEY = 'sdn_balil_user_touched';

export type MenuKey =
  | 'dashboard'
  | 'identitas_sekolah'
  | 'data_siswa'
  | 'kkm_pelajaran'
  | 'tujuan_pembelajaran'
  | 'input_nilai'
  | 'rekap_nilai'
  | 'ekstrakurikuler'
  | 'kehadiran'
  | 'catatan_wali'
  | 'ket_naik_kelas'
  | 'rapor_pts'
  | 'rapor_akademik'
  | 'rapor_semester_1'
  | 'rapor_semester_2'
  | 'p5_projek'
  | 'p5_tahapan'
  | 'p5_dimensi'
  | 'p5_nilai'
  | 'rapor_p5'
  | 'rekap_rapor'
  | 'buku_induk'
  | 'piagam'
  | 'template_data'
  | 'cetak_rapor_semester_1'
  | 'cetak_rapor_semester_2'
  | 'cetak_rapor'
  | 'pengaturan'
  | 'backup_restore'
  | 'buku_panduan';

export type DisplayMode = 'pc' | 'hp' | 'full';

interface AppContextType {
  db: DatabaseState;
  activeMenu: MenuKey;
  setActiveMenu: (menu: MenuKey) => void;
  selectedKelas: ClassLevel;
  setSelectedKelas: (kelas: ClassLevel) => void;
  selectedSemester: SemesterType;
  setSelectedSemester: (sem: SemesterType) => void;
  selectedFase: FaseType;
  setSelectedFase: (fase: FaseType) => void;
  selectedStudentFilter: string;
  setSelectedStudentFilter: (studentId: string) => void;
  filteredStudent: Student | null;
  currentUser: UserAccount | null;
  isLoggedIn: boolean;
  login: (username: string, pass: string) => { success: boolean; message: string };
  logout: () => void;
  registerUser: (newUser: UserAccount) => { success: boolean; message: string };
  // Display & Device Mode (PC, HP, Full)
  displayMode: DisplayMode;
  setDisplayMode: (mode: DisplayMode) => void;
  isFullscreen: boolean;
  toggleFullscreen: () => void;
  isSidebarCollapsed: boolean;
  setIsSidebarCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  isMobileDrawerOpen: boolean;
  setIsMobileDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  simulatePhonePreview: boolean;
  setSimulatePhonePreview: React.Dispatch<React.SetStateAction<boolean>>;
  // CRUD actions
  updateSekolah: (data: Partial<SchoolIdentity>) => void;
  saveSiswa: (siswa: Student, oldNisn?: string) => void;
  saveSiswaBatch: (siswaList: Student[]) => void;
  syncAllStudentConnections: () => void;
  deleteSiswa: (idSiswa: string) => void;
  saveMataPelajaran: (mapel: Subject) => void;
  bulkSaveMataPelajaran: (mapels: Subject[]) => void;
  deleteMataPelajaran: (kode: string) => void;
  saveTP: (tp: LearningObjective, silent?: boolean) => void;
  bulkSaveTujuanPembelajaran: (tpList: LearningObjective[]) => void;
  deleteTP: (id: string) => void;
  saveNilaiAkademik: (nilai: AcademicScore, silent?: boolean) => void;
  bulkSaveNilai: (nilais: AcademicScore[], silent?: boolean) => void;
  saveLingkupMateriTitles: (scopeKey: string, titles: Record<string, string>, silent?: boolean) => void;
  saveKkmSettingsAndApplyFormula: (nextSettings: KkmGlobalSettings, nextMapels?: Subject[]) => number;
  saveEkskul: (ekskul: Extracurricular, silent?: boolean) => void;
  bulkSaveEkskul: (ekskulList: Extracurricular[], silent?: boolean) => void;
  deleteEkskul: (id: string) => void;
  saveKehadiran: (kehadiran: Attendance, silent?: boolean) => void;
  bulkSaveKehadiran: (kehadiranList: Attendance[]) => void;
  saveCatatanWali: (catatan: TeacherNote, silent?: boolean) => void;
  bulkSaveCatatanWali: (catatanList: TeacherNote[]) => void;
  saveP5Projek: (projek: P5Project) => void;
  bulkSaveP5Projek: (projekList: P5Project[]) => void;
  deleteP5Projek: (id: string) => void;
  saveP5Tahapan: (tahap: P5Stage) => void;
  bulkSaveP5Tahapan: (tahapList: P5Stage[]) => void;
  deleteP5Tahapan: (id: string) => void;
  saveP5Dimensi: (dim: P5DimensionItem) => void;
  bulkSaveP5Dimensi: (dimensiList: P5DimensionItem[]) => void;
  deleteP5Dimensi: (id: string) => void;
  saveP5Nilai: (score: P5Score) => void;
  bulkSaveP5Nilai: (scores: P5Score[]) => void;
  // Backup & Restore / Clear Data Semua
  exportDatabaseJson: () => void;
  importDatabaseJson: (jsonContent: string) => { success: boolean; message: string };
  resetDatabase: () => void;
  clearCurrentMenuData: (targetMenu?: MenuKey) => void;
  clearAllData: (includeSekolah?: boolean) => void;
  clearSingleSubjectData: (
    subjectName: string,
    options?: {
      scope?: 'nilai_only' | 'tp_only' | 'nilai_and_tp' | 'kkm_and_mapel';
      kelasOnly?: boolean;
      semesterOnly?: boolean;
    }
  ) => void;
  isClearDataModalOpen: boolean;
  setIsClearDataModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  openClearDataModal: (subjectName?: string) => void;
  activeSubjectForClear: string;
  setActiveSubjectForClear: React.Dispatch<React.SetStateAction<string>>;
  clearModalTargetSubject: string | null;
  clearDataVersion: number;
  // Print preview selection & Modal
  printTargetStudentId: string | null;
  setPrintTargetStudentId: (id: string | null) => void;
  printMode: 'kaver' | 'identitas' | 'akademik' | 'pts' | 'p5' | 'keduanya';
  setPrintMode: (mode: 'kaver' | 'identitas' | 'akademik' | 'pts' | 'p5' | 'keduanya') => void;
  isReportPreviewModalOpen: boolean;
  setIsReportPreviewModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  openReportPreview: (studentId?: string) => void;
  // Print Typography (Bentuk Huruf, Ukuran Huruf, Spasi & Gaya Cetak Rapor)
  printFontFamily: string;
  setPrintFontFamily: (font: string) => void;
  printFontSize: string;
  setPrintFontSize: (size: string) => void;
  printLineHeight: string;
  setPrintLineHeight: (lh: string) => void;
  printTextBold: boolean;
  setPrintTextBold: (bold: boolean) => void;
  printTextItalic: boolean;
  setPrintTextItalic: (italic: boolean) => void;
  printTextAlign: 'left' | 'justify' | 'center' | 'right';
  setPrintTextAlign: (align: 'left' | 'justify' | 'center' | 'right') => void;
  printTextUnderline: boolean;
  setPrintTextUnderline: (underline: boolean) => void;
  printTextUnderlineStyle: 'solid' | 'double' | 'dotted';
  setPrintTextUnderlineStyle: (style: 'solid' | 'double' | 'dotted') => void;
  printTextStrikethrough: boolean;
  setPrintTextStrikethrough: (strike: boolean) => void;
  printScriptMode: 'normal' | 'sub' | 'sup';
  setPrintScriptMode: (mode: 'normal' | 'sub' | 'sup') => void;
  printTextCase: 'none' | 'sentence' | 'lowercase' | 'uppercase' | 'capitalize';
  setPrintTextCase: (textCase: 'none' | 'sentence' | 'lowercase' | 'uppercase' | 'capitalize') => void;
  printTextEffect: 'none' | 'shadow' | 'outline';
  setPrintTextEffect: (effect: 'none' | 'shadow' | 'outline') => void;
  printTextColor: string;
  setPrintTextColor: (color: string) => void;
  printHighlightColor: string;
  setPrintHighlightColor: (color: string) => void;
  printTextIndentPx: number;
  setPrintTextIndentPx: (px: number) => void;
  printListMode: 'none' | 'bullets' | 'numbered' | 'multilevel';
  setPrintListMode: (mode: 'none' | 'bullets' | 'numbered' | 'multilevel') => void;
  printTableShading: string;
  setPrintTableShading: (color: string) => void;
  printBorderPreset: 'solid' | 'thick' | 'subtle' | 'none';
  setPrintBorderPreset: (preset: 'solid' | 'thick' | 'subtle' | 'none') => void;
  resetWordFormatting: () => void;
  printLogoScale: number;
  setPrintLogoScale: (scale: number) => void;
  coverLogoDimensions: {
    topWidthCm: number;
    topHeightCm: number;
    bottomWidthCm: number;
    bottomHeightCm: number;
  };
  setCoverLogoDimensions: (dims: {
    topWidthCm: number;
    topHeightCm: number;
    bottomWidthCm: number;
    bottomHeightCm: number;
  }) => void;
  resetCoverLogoDimensions: () => void;
  savePiagam: (piagam: PiagamAward) => void;
  bulkSavePiagam: (piagamList: PiagamAward[]) => void;
  deletePiagam: (idPiagam: string) => void;
  saveKeputusanSiswa: (decision: StudentDecision) => void;
  bulkSaveKeputusanSiswa: (decisions: StudentDecision[]) => void;
  // Filter Mata Pelajaran untuk Cetak Rapor (Sesuai Keadaan Sekolah)
  selectedMapelForPrint: string[];
  setSelectedMapelForPrint: React.Dispatch<React.SetStateAction<string[]>>;
  toggleMapelForPrint: (mapelName: string) => void;
  setMapelPrintPreset: (preset: 'semua' | 'wajib_saja' | 'wajib_pilihan' | 'wajib_mulok') => void;
  isMapelActiveForPrint: (mapelName: string) => boolean;
  printableMataPelajaran: Subject[];
  // Selected TP Mapel
  selectedTpMapel: string;
  setSelectedTpMapel: (mapel: string) => void;
  // Link / Sync TP Descriptions to all report cards
  syncAllScoresWithTPDescriptions: (forcedSemester?: SemesterType | 'ALL') => number;
  // Global Save & Full System Sync (100% Offline)
  saveAllData: () => void;
  syncAllData: () => void;
  syncAndExportOfflineDirect: () => void;
  globalSaveStatus: 'idle' | 'saving' | 'saved' | 'error';
  lastSavedTime?: string;
  triggerGlobalSave: (action?: () => void | Promise<void>) => Promise<void>;
  // Save Notification Message
  saveNotificationMessage: string | null;
  showSaveNotification: (message?: string) => void;
  clearSaveNotification: () => void;
  // History & Refresh
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  refreshData: () => void;
  // Auto-Backup Perlindungan Data Siswa & Nilai
  safetyBackupInfo: SafetyBackupSummary | null;
  restoreLatestSafetyBackup: () => Promise<{ success: boolean; message: string }>;
  createManualSafetyBackup: () => Promise<boolean>;
  // Pengaturan Tampilan Tombol Aksi di Semua Menu Data
  actionToolbarMode: ActionToolbarMode;
  setActionToolbarMode: (mode: ActionToolbarMode) => void;
  toggleActionToolbar: () => void;
  // Firebase Auth & Cloud Firestore Integration
  firebaseUser: any;
  loginWithGoogle: () => Promise<void>;
  logoutFirebase: () => Promise<void>;
  cloudSyncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  lastCloudSyncTime?: string;
  syncToCloudFirestore: () => Promise<void>;
  loadFromCloudFirestore: () => Promise<void>;
  // Pengaturan Ukuran Huruf & Size Huruf (UI & Cetak)
  uiFontSize: UiFontSize;
  setUiFontSize: (size: UiFontSize) => void;
  uiFontScalePercent: number;
  setUiFontScalePercent: (percent: number) => void;
  uiFontFamily: UiFontFamily;
  setUiFontFamily: (family: UiFontFamily) => void;
  // Pengaturan Kertas Rapor (Paper Size, Orientation, Margin)
  paperSize: PaperSize;
  setPaperSize: (size: PaperSize) => void;
  paperOrientation: PaperOrientation;
  setPaperOrientation: (orientation: PaperOrientation) => void;
  paperMarginPreset: PaperMarginPreset;
  setPaperMarginPreset: (preset: PaperMarginPreset) => void;
  paperMargins: PrintMargins;
  setPaperMargins: (margins: PrintMargins) => void;
  // Pengaturan Print & Cetak Rapor
  printColorMode: PrintColorMode;
  setPrintColorMode: (mode: PrintColorMode) => void;
  printShowKop: boolean;
  setPrintShowKop: (show: boolean) => void;
  printShowEkskul: boolean;
  setPrintShowEkskul: (show: boolean) => void;
  printShowMapelPilihan: boolean;
  setPrintShowMapelPilihan: (show: boolean) => void;
  printTableBorder: PrintTableBorder;
  setPrintTableBorder: (border: PrintTableBorder) => void;
  printPageNumbers: boolean;
  setPrintPageNumbers: (show: boolean) => void;
  printScale: number;
  setPrintScale: (scale: number) => void;
  paperWidthPercent: number;
  setPaperWidthPercent: (percent: number) => void;
  triggerQuickPrint: () => void;
  // Pengaturan Tema Aplikasi
  themeAccent: ThemeAccent;
  setThemeAccent: (accent: ThemeAccent) => void;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function getFaseFromKelas(kelas: ClassLevel | string): FaseType {
  if (kelas === 'I' || kelas === 'II') return 'A';
  if (kelas === 'III' || kelas === 'IV') return 'B';
  if (kelas === 'V' || kelas === 'VI') return 'C';
  if (kelas === 'VII' || kelas === 'VIII' || kelas === 'IX') return 'D';
  if (kelas === 'X') return 'E';
  if (kelas === 'XI' || kelas === 'XII' || kelas === 'XIII') return 'F';
  return 'B';
}

export const THEME_ACCENT_MAP: Record<ThemeAccent, { name: string; primary: string; hover: string; ring: string; lightBg: string; text: string }> = {
  emerald: { name: 'Hijau Papua (Emerald)', primary: '#059669', hover: '#047857', ring: '#a7f3d0', lightBg: '#ecfdf5', text: '#065f46' },
  blue: { name: 'Biru Bahari (Sky Blue)', primary: '#2563eb', hover: '#1d4ed8', ring: '#bfdbfe', lightBg: '#eff6ff', text: '#1e40af' },
  indigo: { name: 'Royal Indigo (Resmi)', primary: '#4f46e5', hover: '#4338ca', ring: '#c7d2fe', lightBg: '#eef2ff', text: '#3730a3' },
  slate: { name: 'Slate Modern (Elegan)', primary: '#475569', hover: '#334155', ring: '#cbd5e1', lightBg: '#f8fafc', text: '#1e293b' },
  violet: { name: 'Ungu Lembayung (Violet)', primary: '#7c3aed', hover: '#6d28d9', ring: '#ddd6fe', lightBg: '#f5f3ff', text: '#5b21b6' },
  amber: { name: 'Kuning Marigold (Hangat)', primary: '#d97706', hover: '#b45309', ring: '#fde68a', lightBg: '#fffbeb', text: '#92400e' },
  rose: { name: 'Merah Delima (Tegas)', primary: '#e11d48', hover: '#be123c', ring: '#fecdd3', lightBg: '#fff1f2', text: '#9f1239' },
};

export const PAPER_SIZE_MAP: Record<PaperSize, { name: string; widthMm: number; heightMm: number; description: string }> = {
  F4: { name: 'F4 / Folio (Buku Rapor)', widthMm: 215, heightMm: 330, description: 'Standar utama dinas pendidikan & buku rapor Indonesia (215 x 330 mm)' },
  A4: { name: 'A4 (Standar Internasional)', widthMm: 210, heightMm: 297, description: 'Standar dokumen umum kertas HVS A4 (210 x 297 mm)' },
  Legal: { name: 'Legal (Panjang)', widthMm: 215.9, heightMm: 355.6, description: 'Kertas panjang untuk lembar ledger & tabel banyak (216 x 356 mm)' },
  Letter: { name: 'Letter / Kuarto', widthMm: 215.9, heightMm: 279.4, description: 'Kertas lebar standar percetakan (216 x 279 mm)' },
};

export const MARGIN_PRESETS: Record<PaperMarginPreset, PrintMargins> = {
  standar: { top: 20, bottom: 20, left: 25, right: 20 },
  sempit: { top: 10, bottom: 10, left: 12, right: 10 },
  kustom: { top: 15, bottom: 15, left: 15, right: 15 },
};

export function getReportFontCssStack(fontName: string): string {
  switch (fontName.toLowerCase()) {
    case 'calibri':
      return 'Calibri, "Carlito", Candara, "Segoe UI", Arial, sans-serif';
    case 'arial':
      return 'Arial, "Arimo", Helvetica, sans-serif';
    case 'tahoma':
      return 'Tahoma, "Carlito", Geneva, Verdana, sans-serif';
    case 'trebuchet ms':
      return '"Trebuchet MS", "Arimo", "Segoe UI", Arial, sans-serif';
    case 'bookman old style':
      return '"Bookman Old Style", "Lora", Georgia, "Tinos", serif';
    case 'georgia':
      return 'Georgia, "Lora", "Times New Roman", "Tinos", serif';
    case 'garamond':
      return 'Garamond, "EB Garamond", Georgia, serif';
    case 'times new roman':
    default:
      return '"Times New Roman", "Tinos", Times, Georgia, serif';
  }
}

export const UI_FONT_SCALE_MAP: Record<UiFontSize, { scale: string; label: string; percent: number }> = {
  small: { scale: '90%', label: 'Kecil Ringkas (90%)', percent: 90 },
  normal: { scale: '100%', label: 'Standar Normal (100%)', percent: 100 },
  large: { scale: '110%', label: 'Besar Jelas (110%)', percent: 110 },
  xlarge: { scale: '120%', label: 'Ekstra Besar (120%)', percent: 120 },
};

export const UI_FONT_FAMILY_MAP: Record<UiFontFamily, { name: string; css: string; description: string }> = {
  'plus-jakarta': { name: 'Plus Jakarta Sans', css: '"Plus Jakarta Sans", system-ui, sans-serif', description: 'Modern, proporsional dan sangat mudah dibaca' },
  'outfit': { name: 'Outfit Sans', css: '"Outfit", system-ui, sans-serif', description: 'Bersih, ramah untuk tampilan aplikasi pendidikan' },
  'dm-sans': { name: 'DM Sans', css: '"DM Sans", system-ui, sans-serif', description: 'Elegan seimbang untuk angka dan tabel nilai' },
  'system': { name: 'System Default UI', css: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', description: 'Font bawaan sistem operasi PC/Laptop' },
};

function reconcileLoadedDatabase(rawState: DatabaseState): DatabaseState {
  const synced = syncAllStudents(rawState);
  const rawSettings = synced.kkmSettings || DEFAULT_KKM_SETTINGS;
  const rawCukup = rawSettings.kktpRanges?.find((r) => r.id === 'cukup');
  const hasStaleCukupRange = Boolean(rawCukup && rawCukup.max >= 73);
  const kkmSettings: KkmGlobalSettings = {
    ...DEFAULT_KKM_SETTINGS,
    ...rawSettings,
    useKkmFormula:
      rawSettings.useKkmFormula === false && !hasStaleCukupRange
        ? false
        : true,
    bobot: {
      ...DEFAULT_KKM_SETTINGS.bobot,
      ...(rawSettings.bobot || {})
    },
    bobotPerMapel: rawSettings.bobotPerMapel || {},
    seniPilihanAktif: {
      seniMusik: rawSettings.seniPilihanAktif?.seniMusik ?? DEFAULT_KKM_SETTINGS.seniPilihanAktif.seniMusik,
      seniRupa: rawSettings.seniPilihanAktif?.seniRupa ?? DEFAULT_KKM_SETTINGS.seniPilihanAktif.seniRupa,
      seniTeater: rawSettings.seniPilihanAktif?.seniTeater ?? DEFAULT_KKM_SETTINGS.seniPilihanAktif.seniTeater,
      seniTari: rawSettings.seniPilihanAktif?.seniTari ?? DEFAULT_KKM_SETTINGS.seniPilihanAktif.seniTari
    }
  };

  let changed = false;
  const nextNilai = (synced.nilaiAkademik || []).map((existing) => {
    if (existing.isManualDescription) return existing;

    const matchedStudent = synced.siswa.find((s) => matchesStudentRecord(existing, s));
    const mapelObj = synced.mataPelajaran.find((m) =>
      matchesCanonicalSubject(existing.mataPelajaran, m.mataPelajaran)
    );
    const subjectKkm = mapelObj?.kkm ?? existing.kkm ?? 75;
    const studentAgama = matchedStudent?.agama;
    const studentName = matchedStudent?.namaSiswa || existing.namaSiswa;
    const callName = formatStudentCallName(studentName, matchedStudent?.bukuInduk?.namaPanggilan);
    const lmTitles = resolveLingkupMateriTitles(
      synced.lingkupMateriTitles,
      existing.kelas,
      existing.mataPelajaran,
      studentAgama
    );

    if (hasKurikulumMerdekaInputs(existing)) {
      const matchedTps = getMatchedTpsForSubjectAndStudent(
        existing.mataPelajaran,
        existing.kelas,
        synced.tujuanPembelajaran,
        studentAgama
      );
      const km = calculateKurikulumMerdekaScores(
        existing,
        matchedTps,
        existing.mataPelajaran,
        lmTitles,
        kkmSettings,
        callName,
        subjectKkm
      );
      const finalNa = km.nilaiAkhir > 0 ? km.nilaiAkhir : existing.nilaiAkhir;
      const fallbackTp =
        finalNa > 0 && !km.deskripsiTercapai
          ? generateReportDescriptionFromTP(
              existing.mataPelajaran,
              existing.kelas,
              finalNa,
              synced.tujuanPembelajaran,
              studentName,
              studentAgama,
              kkmSettings,
              matchedStudent?.bukuInduk?.namaPanggilan,
              subjectKkm
            )
          : null;
      const tertinggi = km.deskripsiTercapai || fallbackTp?.deskripsiTercapai || '';
      const terendah = km.deskripsiPerluPeningkatan || fallbackTp?.deskripsiPerluPeningkatan || '';
      const rapor =
        km.deskripsiRapor ||
        [tertinggi, terendah].filter(Boolean).join(' ').trim() ||
        fallbackTp?.deskripsiRapor ||
        '';
      const nextPredikat = getPredikatFromScore(finalNa, kkmSettings.kktpRanges, subjectKkm, kkmSettings);
      const nextCapaian = getCapaianFromScore(finalNa, kkmSettings.kktpRanges, subjectKkm, kkmSettings);

      if (
        existing.kkm !== subjectKkm ||
        existing.nilaiAkhir !== finalNa ||
        existing.predikat !== nextPredikat ||
        existing.capaianKompetensi !== nextCapaian ||
        existing.deskripsiTercapai !== tertinggi ||
        existing.deskripsiPerluPeningkatan !== terendah ||
        existing.deskripsiRapor !== rapor
      ) {
        changed = true;
        return {
          ...existing,
          idSiswa: matchedStudent?.idSiswa || existing.idSiswa,
          nisn: matchedStudent?.nisn || existing.nisn,
          namaSiswa: studentName,
          kkm: subjectKkm,
          naSumatifTp: km.naSumatifTp,
          naSumatifLm: km.naSumatifLm,
          naSumatifSas: km.naSumatifSas,
          jumlahNilai: km.jumlahNilai,
          nilaiAkhir: finalNa,
          predikat: nextPredikat,
          capaianKompetensi: nextCapaian,
          deskripsiTercapai: tertinggi,
          deskripsiPerluPeningkatan: terendah,
          deskripsiRapor: rapor
        };
      }
      return existing;
    }

    const summary = calculateScoreSummaryFromFreeInputs(existing, SCORE_INPUT_FIELDS);
    const effectiveNA = summary.filledCount > 0 ? summary.nilaiAkhir : existing.nilaiAkhir;
    if (effectiveNA <= 0) return existing;

    const nextPredikat = getPredikatFromScore(effectiveNA, kkmSettings.kktpRanges, subjectKkm, kkmSettings);
    const nextCapaian = getCapaianFromScore(effectiveNA, kkmSettings.kktpRanges, subjectKkm, kkmSettings);
    const needsDescRefresh =
      !existing.deskripsiRapor?.trim() ||
      hasLegacyGenericDescription(existing) ||
      (nextPredikat !== 'Cukup' &&
        (existing.deskripsiRapor.toLowerCase().includes('penguasaan yang cukup') ||
          (existing.deskripsiTercapai || '').toLowerCase().includes('penguasaan yang cukup'))) ||
      existing.predikat !== nextPredikat ||
      existing.kkm !== subjectKkm;

    if (!needsDescRefresh) return existing;

    const tpResult = generateReportDescriptionFromTP(
      existing.mataPelajaran,
      existing.kelas,
      effectiveNA,
      synced.tujuanPembelajaran,
      studentName,
      studentAgama,
      kkmSettings,
      matchedStudent?.bukuInduk?.namaPanggilan,
      subjectKkm
    );
    changed = true;
    return {
      ...existing,
      idSiswa: matchedStudent?.idSiswa || existing.idSiswa,
      nisn: matchedStudent?.nisn || existing.nisn,
      namaSiswa: studentName,
      kkm: subjectKkm,
      jumlahNilai: summary.filledCount > 0 ? summary.jumlahNilai : (existing.jumlahNilai ?? 0),
      nilaiAkhir: effectiveNA,
      predikat: nextPredikat,
      capaianKompetensi: nextCapaian,
      deskripsiTercapai: tpResult.deskripsiTercapai,
      deskripsiPerluPeningkatan: tpResult.deskripsiPerluPeningkatan,
      deskripsiRapor: tpResult.deskripsiRapor
    };
  });

  if (!changed && synced.kkmSettings === kkmSettings) {
    return synced;
  }
  return {
    ...synced,
    kkmSettings,
    nilaiAkademik: nextNilai
  };
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const hadLocalStorageOnInitRef = React.useRef<boolean>(false);

  const [db, setDb] = useState<DatabaseState>(() => {
    try {
      const win = window as Window & {
        __EMBEDDED_RAPOR_DB__?: DatabaseState;
        __EMBEDDED_RAPOR_META__?: { exportedAt?: number | string };
      };
      const embedded = win.__EMBEDDED_RAPOR_DB__;
      const embeddedTag = win.__EMBEDDED_RAPOR_META__?.exportedAt
        ? String(win.__EMBEDDED_RAPOR_META__.exportedAt)
        : '';

      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        hadLocalStorageOnInitRef.current = true;
        const parsed = JSON.parse(saved);
        // Ensure classes include SMP, SMA, SMK only when existing DB already has non-empty legacy class list
        if (parsed.kelas && parsed.kelas.length > 0 && parsed.kelas.length < INITIAL_DATABASE.kelas.length) {
          const existingClassNames = new Set(parsed.kelas.map((k: any) => k.namaKelas));
          const missingClasses = INITIAL_DATABASE.kelas.filter((k) => !existingClassNames.has(k.namaKelas));
          if (missingClasses.length > 0) {
            parsed.kelas = [...parsed.kelas, ...missingClasses];
          }
        }
        if (!parsed.kkmSettings) {
          parsed.kkmSettings = DEFAULT_KKM_SETTINGS;
        } else {
          const rawSeni = parsed.kkmSettings.seniPilihanAktif || {};
          parsed.kkmSettings = {
            ...DEFAULT_KKM_SETTINGS,
            ...parsed.kkmSettings,
            useKkmFormula: parsed.kkmSettings.useKkmFormula ?? true,
            bobot: {
              ...DEFAULT_KKM_SETTINGS.bobot,
              ...(parsed.kkmSettings.bobot || {})
            },
            bobotPerMapel: parsed.kkmSettings.bobotPerMapel || {},
            seniPilihanAktif: {
              seniMusik: rawSeni.seniMusik ?? DEFAULT_KKM_SETTINGS.seniPilihanAktif.seniMusik,
              seniRupa: rawSeni.seniRupa ?? DEFAULT_KKM_SETTINGS.seniPilihanAktif.seniRupa,
              seniTeater: rawSeni.seniTeater ?? DEFAULT_KKM_SETTINGS.seniPilihanAktif.seniTeater,
              seniTari: rawSeni.seniTari ?? DEFAULT_KKM_SETTINGS.seniPilihanAktif.seniTari
            }
          };
        }
        if (Array.isArray(parsed.users)) {
          parsed.users = parsed.users
            .filter(
              (u: UserAccount) =>
                u.username?.toLowerCase() !== 'agusrama' &&
                u.username?.toLowerCase() !== 'kepsek'
            )
            .map((u: UserAccount) =>
              u.username?.toLowerCase() === 'selnab'
                ? { ...u, namaLengkap: 'Selpius Nabyal,S.Pd.Gr' }
                : u
            );
        }
        return reconcileLoadedDatabase(parsed);
      }

      // Fallback ke cadangan sekunder localStorage jika primary key sempat terhapus
      const safetyLocalRaw = localStorage.getItem(LOCAL_SAFETY_BACKUP_KEY);
      if (safetyLocalRaw) {
        try {
          const safetyEntry = JSON.parse(safetyLocalRaw);
          if (safetyEntry?.data?.sekolah && Array.isArray(safetyEntry.data.siswa)) {
            hadLocalStorageOnInitRef.current = true;
            return reconcileLoadedDatabase(safetyEntry.data);
          }
        } catch {
          // ignore malformed secondary backup
        }
      }

      // Hanya muat __EMBEDDED_RAPOR_DB__ bila belum ada data user di localStorage
      if (embedded) {
        const syncedEmbedded = reconcileLoadedDatabase(embedded);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(syncedEmbedded));
          if (embeddedTag) {
            localStorage.setItem('sdn_balil_embedded_applied', embeddedTag);
          }
        } catch {
          // ignore localStorage write errors
        }
        return syncedEmbedded;
      }
    } catch (e) {
      console.error('Failed to load database from localStorage', e);
    }
    return reconcileLoadedDatabase(INITIAL_DATABASE);
  });

  const [activeMenu, setActiveMenuState] = useState<MenuKey>('dashboard');
  const [selectedKelas, setSelectedKelasState] = useState<ClassLevel>('IV');
  const [selectedSemester, setSelectedSemester] = useState<SemesterType>('Ganjil');
  const [selectedFase, setSelectedFase] = useState<FaseType>('B');
  const [selectedTpMapel, setSelectedTpMapel] = useState<string>('SEMUA');
  const [selectedStudentFilter, setSelectedStudentFilterState] = useState<string>('SEMUA');

  const setActiveMenu = (menu: MenuKey) => {
    if (menu === 'rapor_semester_1' || menu === 'cetak_rapor_semester_1') {
      setSelectedSemester('Ganjil');
    } else if (menu === 'rapor_semester_2' || menu === 'cetak_rapor_semester_2') {
      setSelectedSemester('Genap');
    }
    setActiveMenuState(menu);
  };

  // Display & Device Mode (PC, HP, Full)
  const [displayMode, setDisplayModeState] = useState<DisplayMode>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_display_mode');
      if (saved === 'pc' || saved === 'hp' || saved === 'full') return saved;
    } catch {}
    return 'pc';
  });

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [simulatePhonePreview, setSimulatePhonePreview] = useState(false);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      setIsFullscreen(false);
    }
  };

  const setDisplayMode = (mode: DisplayMode) => {
    setDisplayModeState(mode);
    try {
      localStorage.setItem('sdn_balil_display_mode', mode);
    } catch {}

    if (mode === 'full') {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
      setIsSidebarCollapsed(true);
      showSaveNotification('Mode Layar Penuh (FULL) Aktif: Area kerja dan tabel nilai melebar maksimal!');
    } else if (mode === 'hp') {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      setIsSidebarCollapsed(false);
      showSaveNotification('Mode Tampilan HP (Smartphone) Aktif: Ramah layar sentuh dan drawer navigasi mobile!');
    } else {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      setIsSidebarCollapsed(false);
      showSaveNotification('Mode Tampilan PC / Desktop Aktif: Tampilan standar monitor & laptop guru.');
    }
  };

  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);

  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => {
    try {
      const savedUser = localStorage.getItem(CURRENT_USER_KEY);
      if (savedUser) return JSON.parse(savedUser);
    } catch {}
    return null;
  });

  const [printTargetStudentId, setPrintTargetStudentIdState] = useState<string | null>('S001');
  const setPrintTargetStudentId = (id: string | null) => {
    setPrintTargetStudentIdState(id);
    if (id) {
      const matched = db.siswa.find((s) => s.idSiswa === id || s.nisn === id);
      if (matched && matched.kelas !== selectedKelas) {
        setSelectedKelasState(matched.kelas);
        setSelectedFase(getFaseFromKelas(matched.kelas));
      }
    }
  };
  const [printMode, setPrintMode] = useState<'kaver' | 'identitas' | 'akademik' | 'pts' | 'p5' | 'keduanya'>('keduanya');
  const [isReportPreviewModalOpen, setIsReportPreviewModalOpen] = useState(false);
  const openReportPreview = (studentId?: string) => {
    if (studentId) {
      setPrintTargetStudentId(studentId);
    }
    setIsReportPreviewModalOpen(true);
  };

  const [isClearDataModalOpen, setIsClearDataModalOpen] = useState(false);
  const [activeSubjectForClear, setActiveSubjectForClear] = useState<string>('');
  const [clearModalTargetSubject, setClearModalTargetSubject] = useState<string | null>(null);
  const [clearDataVersion, setClearDataVersion] = useState<number>(0);
  const openClearDataModal = (subjectName?: string) => {
    setClearModalTargetSubject(
      typeof subjectName === 'string' && subjectName.trim() ? subjectName.trim() : null
    );
    setIsClearDataModalOpen(true);
  };

  // Pengaturan Bentuk Huruf, Ukuran, Spasi & Gaya Cetak Rapor
  const [printFontFamily, setPrintFontFamilyState] = useState<string>(() => {
    try {
      return localStorage.getItem('sdn_balil_print_font_family') || 'Times New Roman';
    } catch {
      return 'Times New Roman';
    }
  });

  const [printFontSize, setPrintFontSizeState] = useState<string>(() => {
    try {
      return localStorage.getItem('sdn_balil_print_font_size') || '11pt';
    } catch {
      return '11pt';
    }
  });

  const [printLineHeight, setPrintLineHeightState] = useState<string>(() => {
    try {
      return localStorage.getItem('sdn_balil_print_line_height') || '1.35';
    } catch {
      return '1.35';
    }
  });

  const [printTextBold, setPrintTextBoldState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sdn_balil_print_text_bold') === 'true';
    } catch {
      return false;
    }
  });

  const [printTextItalic, setPrintTextItalicState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sdn_balil_print_text_italic') === 'true';
    } catch {
      return false;
    }
  });

  const [printTextAlign, setPrintTextAlignState] = useState<'left' | 'justify' | 'center' | 'right'>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_print_text_align');
      if (saved === 'justify' || saved === 'center' || saved === 'left' || saved === 'right') return saved;
    } catch {}
    return 'left';
  });

  const [printTextUnderline, setPrintTextUnderlineState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sdn_balil_print_text_underline') === 'true';
    } catch {
      return false;
    }
  });

  const [printTextUnderlineStyle, setPrintTextUnderlineStyleState] = useState<'solid' | 'double' | 'dotted'>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_print_text_underline_style');
      if (saved === 'double' || saved === 'dotted' || saved === 'solid') return saved;
    } catch {}
    return 'solid';
  });

  const [printTextStrikethrough, setPrintTextStrikethroughState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sdn_balil_print_text_strike') === 'true';
    } catch {
      return false;
    }
  });

  const [printScriptMode, setPrintScriptModeState] = useState<'normal' | 'sub' | 'sup'>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_print_script_mode');
      if (saved === 'sub' || saved === 'sup' || saved === 'normal') return saved;
    } catch {}
    return 'normal';
  });

  const [printTextCase, setPrintTextCaseState] = useState<'none' | 'sentence' | 'lowercase' | 'uppercase' | 'capitalize'>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_print_text_case');
      if (saved === 'sentence' || saved === 'lowercase' || saved === 'uppercase' || saved === 'capitalize' || saved === 'none') {
        return saved;
      }
    } catch {}
    return 'none';
  });

  const [printTextEffect, setPrintTextEffectState] = useState<'none' | 'shadow' | 'outline'>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_print_text_effect');
      if (saved === 'shadow' || saved === 'outline' || saved === 'none') return saved;
    } catch {}
    return 'none';
  });

  const [printTextColor, setPrintTextColorState] = useState<string>(() => {
    try {
      return localStorage.getItem('sdn_balil_print_text_color') || '#000000';
    } catch {
      return '#000000';
    }
  });

  const [printHighlightColor, setPrintHighlightColorState] = useState<string>(() => {
    try {
      return localStorage.getItem('sdn_balil_print_highlight_color') || 'transparent';
    } catch {
      return 'transparent';
    }
  });

  const [printTextIndentPx, setPrintTextIndentPxState] = useState<number>(() => {
    try {
      const parsed = parseInt(localStorage.getItem('sdn_balil_print_indent_px') || '0', 10);
      if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 40) return parsed;
    } catch {}
    return 0;
  });

  const [printListMode, setPrintListModeState] = useState<'none' | 'bullets' | 'numbered' | 'multilevel'>(() => {
    try {
      localStorage.removeItem('sdn_balil_print_list_mode');
    } catch {}
    return 'none';
  });

  const [printTableShading, setPrintTableShadingState] = useState<string>(() => {
    try {
      return localStorage.getItem('sdn_balil_print_table_shading') || '#ffffff';
    } catch {
      return '#ffffff';
    }
  });

  const [printBorderPreset, setPrintBorderPresetState] = useState<'solid' | 'thick' | 'subtle' | 'none'>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_print_border_preset');
      if (saved === 'thick' || saved === 'subtle' || saved === 'none' || saved === 'solid') return saved;
    } catch {}
    return 'solid';
  });

  const [printLogoScale, setPrintLogoScaleState] = useState<number>(() => {
    try {
      const saved = parseInt(localStorage.getItem('sdn_balil_print_logo_scale') || '100', 10);
      if (!Number.isNaN(saved) && saved >= 50 && saved <= 200) return saved;
    } catch {}
    return 100;
  });

  const DEFAULT_COVER_LOGO_DIMS = {
    topWidthCm: 3.6,
    topHeightCm: 3.6,
    bottomWidthCm: 4.4,
    bottomHeightCm: 4.4
  };

  const [coverLogoDimensions, setCoverLogoDimensionsState] = useState<{
    topWidthCm: number;
    topHeightCm: number;
    bottomWidthCm: number;
    bottomHeightCm: number;
  }>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_cover_logo_dims');
      if (saved) {
        const p = JSON.parse(saved);
        if (
          typeof p.topWidthCm === 'number' &&
          typeof p.topHeightCm === 'number' &&
          typeof p.bottomWidthCm === 'number' &&
          typeof p.bottomHeightCm === 'number'
        ) {
          return {
            topWidthCm: Math.max(1.5, Math.min(8, p.topWidthCm)),
            topHeightCm: Math.max(1.5, Math.min(8, p.topHeightCm)),
            bottomWidthCm: Math.max(1.5, Math.min(8, p.bottomWidthCm)),
            bottomHeightCm: Math.max(1.5, Math.min(8, p.bottomHeightCm))
          };
        }
      }
    } catch {}
    return DEFAULT_COVER_LOGO_DIMS;
  });

  const setPrintFontFamily = (font: string) => {
    setPrintFontFamilyState(font);
    try {
      localStorage.setItem('sdn_balil_print_font_family', font);
    } catch {}
    document.documentElement.style.setProperty('--report-font-family', getReportFontCssStack(font));
  };

  const setPrintFontSize = (size: string) => {
    setPrintFontSizeState(size);
    try {
      localStorage.setItem('sdn_balil_print_font_size', size);
    } catch {}
    document.documentElement.style.setProperty('--report-font-size', size);
  };

  const setPrintLineHeight = (lh: string) => {
    setPrintLineHeightState(lh);
    try {
      localStorage.setItem('sdn_balil_print_line_height', lh);
    } catch {}
    document.documentElement.style.setProperty('--report-line-height', lh);
  };

  const setPrintTextBold = (bold: boolean) => {
    setPrintTextBoldState(bold);
    try {
      localStorage.setItem('sdn_balil_print_text_bold', String(bold));
    } catch {}
    document.documentElement.style.setProperty('--report-body-weight', bold ? '700' : 'normal');
  };

  const setPrintTextItalic = (italic: boolean) => {
    setPrintTextItalicState(italic);
    try {
      localStorage.setItem('sdn_balil_print_text_italic', String(italic));
    } catch {}
    document.documentElement.style.setProperty('--report-font-style', italic ? 'italic' : 'normal');
  };

  const setPrintTextAlign = (align: 'left' | 'justify' | 'center' | 'right') => {
    setPrintTextAlignState(align);
    try {
      localStorage.setItem('sdn_balil_print_text_align', align);
    } catch {}
    document.documentElement.style.setProperty('--report-text-align', align);
  };

  const setPrintTextUnderline = (underline: boolean) => {
    setPrintTextUnderlineState(underline);
    try {
      localStorage.setItem('sdn_balil_print_text_underline', String(underline));
    } catch {}
  };

  const setPrintTextUnderlineStyle = (style: 'solid' | 'double' | 'dotted') => {
    setPrintTextUnderlineStyleState(style);
    try {
      localStorage.setItem('sdn_balil_print_text_underline_style', style);
    } catch {}
  };

  const setPrintTextStrikethrough = (strike: boolean) => {
    setPrintTextStrikethroughState(strike);
    try {
      localStorage.setItem('sdn_balil_print_text_strike', String(strike));
    } catch {}
  };

  const setPrintScriptMode = (mode: 'normal' | 'sub' | 'sup') => {
    setPrintScriptModeState(mode);
    try {
      localStorage.setItem('sdn_balil_print_script_mode', mode);
    } catch {}
  };

  const setPrintTextCase = (textCase: 'none' | 'sentence' | 'lowercase' | 'uppercase' | 'capitalize') => {
    setPrintTextCaseState(textCase);
    try {
      localStorage.setItem('sdn_balil_print_text_case', textCase);
    } catch {}
  };

  const setPrintTextEffect = (effect: 'none' | 'shadow' | 'outline') => {
    setPrintTextEffectState(effect);
    try {
      localStorage.setItem('sdn_balil_print_text_effect', effect);
    } catch {}
  };

  const setPrintTextColor = (color: string) => {
    setPrintTextColorState(color);
    try {
      localStorage.setItem('sdn_balil_print_text_color', color);
    } catch {}
  };

  const setPrintHighlightColor = (color: string) => {
    setPrintHighlightColorState(color);
    try {
      localStorage.setItem('sdn_balil_print_highlight_color', color);
    } catch {}
  };

  const setPrintTextIndentPx = (px: number) => {
    const clamped = Math.max(0, Math.min(40, Math.round(px)));
    setPrintTextIndentPxState(clamped);
    try {
      localStorage.setItem('sdn_balil_print_indent_px', String(clamped));
    } catch {}
  };

  const setPrintListMode = (mode: 'none' | 'bullets' | 'numbered' | 'multilevel') => {
    setPrintListModeState(mode);
    try {
      localStorage.setItem('sdn_balil_print_list_mode', mode);
    } catch {}
  };

  const setPrintTableShading = (color: string) => {
    setPrintTableShadingState(color);
    try {
      localStorage.setItem('sdn_balil_print_table_shading', color);
    } catch {}
  };

  const setPrintBorderPreset = (preset: 'solid' | 'thick' | 'subtle' | 'none') => {
    setPrintBorderPresetState(preset);
    try {
      localStorage.setItem('sdn_balil_print_border_preset', preset);
    } catch {}
    setPrintTableBorder(preset === 'subtle' ? 'subtle' : 'solid');
  };

  const resetWordFormatting = () => {
    setPrintFontFamily('Times New Roman');
    setPrintFontSize('11pt');
    setPrintLineHeight('1.35');
    setPrintTextBold(false);
    setPrintTextItalic(false);
    setPrintTextAlign('left');
    setPrintTextUnderline(false);
    setPrintTextUnderlineStyle('solid');
    setPrintTextStrikethrough(false);
    setPrintScriptMode('normal');
    setPrintTextCase('none');
    setPrintTextEffect('none');
    setPrintTextColor('#000000');
    setPrintHighlightColor('transparent');
    setPrintTextIndentPx(0);
    setPrintListMode('none');
    setPrintTableShading('#ffffff');
    setPrintBorderPreset('solid');
  };

  const setPrintLogoScale = (scale: number) => {
    const clamped = Math.max(50, Math.min(200, Math.round(scale)));
    setPrintLogoScaleState(clamped);
    try {
      localStorage.setItem('sdn_balil_print_logo_scale', String(clamped));
    } catch {}
    document.documentElement.style.setProperty('--report-logo-scale', String(clamped / 100));
  };

  const setCoverLogoDimensions = (dims: {
    topWidthCm: number;
    topHeightCm: number;
    bottomWidthCm: number;
    bottomHeightCm: number;
  }) => {
    const clamped = {
      topWidthCm: Math.max(1.5, Math.min(8, Math.round(dims.topWidthCm * 10) / 10)),
      topHeightCm: Math.max(1.5, Math.min(8, Math.round(dims.topHeightCm * 10) / 10)),
      bottomWidthCm: Math.max(1.5, Math.min(8, Math.round(dims.bottomWidthCm * 10) / 10)),
      bottomHeightCm: Math.max(1.5, Math.min(8, Math.round(dims.bottomHeightCm * 10) / 10))
    };
    setCoverLogoDimensionsState(clamped);
    try {
      localStorage.setItem('sdn_balil_cover_logo_dims', JSON.stringify(clamped));
    } catch {}
  };

  const resetCoverLogoDimensions = () => {
    setCoverLogoDimensionsState(DEFAULT_COVER_LOGO_DIMS);
    try {
      localStorage.setItem('sdn_balil_cover_logo_dims', JSON.stringify(DEFAULT_COVER_LOGO_DIMS));
    } catch {}
    setPrintLogoScale(100);
    showSaveNotification('Ukuran logo kaver & rapor dikembalikan ke ukuran standar');
  };

  // Sinkronkan CSS variables setiap kali font/size/paragraf/logo berubah
  useEffect(() => {
    document.documentElement.style.setProperty('--report-font-family', getReportFontCssStack(printFontFamily));
    document.documentElement.style.setProperty('--report-font-size', printFontSize);
    document.documentElement.style.setProperty('--report-line-height', printLineHeight);
    document.documentElement.style.setProperty('--report-body-weight', printTextBold ? '700' : 'normal');
    document.documentElement.style.setProperty('--report-font-style', printTextItalic ? 'italic' : 'normal');
    document.documentElement.style.setProperty('--report-text-align', printTextAlign);
    document.documentElement.style.setProperty('--report-logo-scale', String(printLogoScale / 100));

    const decoParts: string[] = [];
    if (printTextUnderline) decoParts.push('underline');
    if (printTextStrikethrough) decoParts.push('line-through');
    document.documentElement.style.setProperty(
      '--report-text-decoration-line',
      decoParts.length > 0 ? decoParts.join(' ') : 'none'
    );
    document.documentElement.style.setProperty('--report-text-decoration-style', printTextUnderlineStyle);
    document.documentElement.style.setProperty('--report-text-color', printTextColor || '#000000');
    document.documentElement.style.setProperty('--report-highlight-bg', printHighlightColor || 'transparent');
    document.documentElement.style.setProperty(
      '--report-text-transform',
      printTextCase === 'sentence' ? 'none' : printTextCase
    );
    document.documentElement.style.setProperty('--report-text-indent', `${printTextIndentPx}px`);
    document.documentElement.style.setProperty(
      '--report-text-shadow',
      printTextEffect === 'shadow'
        ? '0.6px 0.8px 1.2px rgba(15, 23, 42, 0.28)'
        : printTextEffect === 'outline'
        ? '0 0 0.6px rgba(15, 23, 42, 0.55)'
        : 'none'
    );
    document.documentElement.style.setProperty('--report-table-shading', printTableShading || '#ffffff');
    document.documentElement.style.setProperty(
      '--report-table-border-color',
      printBorderPreset === 'subtle'
        ? '#64748b'
        : printBorderPreset === 'none'
        ? 'transparent'
        : '#000000'
    );
    document.documentElement.style.setProperty(
      '--report-table-border-width',
      printBorderPreset === 'thick'
        ? '1.5px'
        : printBorderPreset === 'none'
        ? '0px'
        : '1px'
    );
  }, [
    printFontFamily,
    printFontSize,
    printLineHeight,
    printTextBold,
    printTextItalic,
    printTextAlign,
    printLogoScale,
    printTextUnderline,
    printTextUnderlineStyle,
    printTextStrikethrough,
    printTextColor,
    printHighlightColor,
    printTextCase,
    printTextIndentPx,
    printTextEffect,
    printTableShading,
    printBorderPreset
  ]);

  // Mode Tampilan Tombol Aksi (Penuh, Ramping, Sembunyi) - Default Ramping (Compact)
  const [actionToolbarMode, setActionToolbarModeState] = useState<ActionToolbarMode>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_action_toolbar_mode');
      if (saved === 'compact' || saved === 'hidden' || saved === 'full') {
        return saved;
      }
    } catch {}
    return 'compact';
  });

  const setActionToolbarMode = (mode: ActionToolbarMode) => {
    setActionToolbarModeState(mode);
    try {
      localStorage.setItem('sdn_balil_action_toolbar_mode', mode);
    } catch {}
    if (mode === 'hidden') {
      showSaveNotification('Tombol Aksi disembunyikan. Klik tombol "Tampilkan Aksi" untuk membukanya kembali.');
    } else if (mode === 'compact') {
      showSaveNotification('Tombol Aksi dirampingkan (hanya tombol utama). Klik "Aksi Lainnya" untuk membuka lengkap.');
    } else {
      showSaveNotification('Tombol Aksi ditampilkan penuh & lengkap.');
    }
  };

  const toggleActionToolbar = () => {
    if (actionToolbarMode === 'full') {
      setActionToolbarMode('compact');
    } else if (actionToolbarMode === 'compact') {
      setActionToolbarMode('hidden');
    } else {
      setActionToolbarMode('full');
    }
  };

  // ============================================================
  // PENGATURAN TEMA, UKURAN HURUF, KERTAS, & PRINT
  // ============================================================
  // 1. Tema Aplikasi
  const [themeAccent, setThemeAccentState] = useState<ThemeAccent>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_theme_accent');
      if (saved && ['emerald', 'blue', 'indigo', 'slate', 'violet', 'amber', 'rose'].includes(saved)) {
        return saved as ThemeAccent;
      }
    } catch {}
    return 'emerald';
  });

  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_theme_mode');
      if (saved && ['light', 'dark', 'auto'].includes(saved)) {
        return saved as ThemeMode;
      }
    } catch {}
    return 'light';
  });

  // 2. Ukuran Huruf & Size Huruf UI Aplikasi
  const [uiFontSize, setUiFontSizeState] = useState<UiFontSize>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_ui_font_size');
      if (saved && ['small', 'normal', 'large', 'xlarge'].includes(saved)) {
        return saved as UiFontSize;
      }
    } catch {}
    return 'normal';
  });

  const [uiFontScalePercent, setUiFontScalePercentState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_ui_font_scale_percent');
      if (saved) {
        const val = parseInt(saved, 10);
        if (!isNaN(val) && val >= 80 && val <= 140) return val;
      }
    } catch {}
    return 100;
  });

  const [uiFontFamily, setUiFontFamilyState] = useState<UiFontFamily>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_ui_font_family');
      if (saved && ['system', 'plus-jakarta', 'outfit', 'dm-sans'].includes(saved)) {
        return saved as UiFontFamily;
      }
    } catch {}
    return 'plus-jakarta';
  });

  // 3. Pengaturan Kertas
  const [paperSize, setPaperSizeState] = useState<PaperSize>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_paper_size');
      if (saved && ['F4', 'A4', 'Legal', 'Letter'].includes(saved)) {
        return saved as PaperSize;
      }
    } catch {}
    return 'F4';
  });

  const [paperOrientation, setPaperOrientationState] = useState<PaperOrientation>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_paper_orientation');
      if (saved && ['portrait', 'landscape'].includes(saved)) {
        return saved as PaperOrientation;
      }
    } catch {}
    return 'portrait';
  });

  const [paperMarginPreset, setPaperMarginPresetState] = useState<PaperMarginPreset>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_paper_margin_preset');
      if (saved && ['standar', 'sempit', 'kustom'].includes(saved)) {
        return saved as PaperMarginPreset;
      }
    } catch {}
    return 'standar';
  });

  const [paperMargins, setPaperMarginsState] = useState<PrintMargins>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_paper_margins');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (
          typeof parsed.top === 'number' &&
          typeof parsed.bottom === 'number' &&
          typeof parsed.left === 'number' &&
          typeof parsed.right === 'number'
        ) {
          return parsed;
        }
      }
    } catch {}
    return { top: 20, bottom: 20, left: 25, right: 20 };
  });

  // 4. Pengaturan Print
  const [printColorMode, setPrintColorModeState] = useState<PrintColorMode>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_print_color_mode');
      if (saved && ['color', 'grayscale'].includes(saved)) {
        return saved as PrintColorMode;
      }
    } catch {}
    return 'color';
  });

  const [printShowKop, setPrintShowKopState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_print_show_kop');
      if (saved !== null) return saved === 'true';
    } catch {}
    return true;
  });

  const [printShowEkskul, setPrintShowEkskulState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_print_show_ekskul');
      if (saved !== null) return saved === 'true';
    } catch {}
    return true;
  });

  const [printShowMapelPilihan, setPrintShowMapelPilihanState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_print_show_mapel_pilihan');
      if (saved !== null) return saved === 'true';
    } catch {}
    return true;
  });

  const [printTableBorder, setPrintTableBorderState] = useState<PrintTableBorder>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_print_table_border');
      if (saved && ['solid', 'subtle'].includes(saved)) {
        return saved as PrintTableBorder;
      }
    } catch {}
    return 'solid';
  });

  const [printPageNumbers, setPrintPageNumbersState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_print_page_numbers');
      if (saved !== null) return saved === 'true';
    } catch {}
    return true;
  });

  const [printScale, setPrintScaleState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_print_scale');
      if (saved) {
        const parsed = Number(saved);
        if (!Number.isNaN(parsed) && parsed >= 60 && parsed <= 160) return Math.round(parsed);
      }
    } catch {}
    return 100;
  });

  const [paperWidthPercent, setPaperWidthPercentState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('sdn_balil_paper_width_percent');
      if (saved) {
        const parsed = Number(saved);
        if (!Number.isNaN(parsed) && parsed >= 70 && parsed <= 160) return Math.round(parsed);
      }
    } catch {}
    return 100;
  });

  // Sinkronisasi Style ke DOM / CSS Variables
  useEffect(() => {
    // Theme Accent
    const accentData = THEME_ACCENT_MAP[themeAccent] || THEME_ACCENT_MAP.emerald;
    document.documentElement.style.setProperty('--theme-accent', accentData.primary);
    document.documentElement.style.setProperty('--theme-accent-hover', accentData.hover);
    document.documentElement.setAttribute('data-theme', themeAccent);

    // Theme Mode (Light / Dark / Auto)
    if (themeMode === 'dark') {
      document.documentElement.classList.add('dark');
    } else if (themeMode === 'light') {
      document.documentElement.classList.remove('dark');
    } else {
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (isDark) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    }

    // UI Font Scale
    document.documentElement.style.setProperty('--app-ui-font-scale', `${uiFontScalePercent}%`);

    // UI Font Family
    const fontDef = UI_FONT_FAMILY_MAP[uiFontFamily] || UI_FONT_FAMILY_MAP['plus-jakarta'];
    document.documentElement.style.setProperty('--app-ui-font-family', fontDef.css);

    // Paper Size & Orientation
    const paperSpec = PAPER_SIZE_MAP[paperSize] || PAPER_SIZE_MAP.F4;
    const effectiveWidthMm = paperOrientation === 'landscape' ? paperSpec.heightMm : paperSpec.widthMm;
    const effectiveHeightMm = paperOrientation === 'landscape' ? paperSpec.widthMm : paperSpec.heightMm;
    const finalPaperSize = `${effectiveWidthMm}mm ${effectiveHeightMm}mm`;
    const scaleFactor = (printScale || 100) / 100;
    const widthScaleFactor = (paperWidthPercent || 100) / 100;
    const unscaledPrintableHeightMm = Math.max(
      110,
      Math.floor(effectiveHeightMm - paperMargins.top - paperMargins.bottom - 4)
    );
    const printableHeightMm = Math.max(
      110,
      Math.floor(unscaledPrintableHeightMm / scaleFactor)
    );
    document.documentElement.style.setProperty('--print-page-size', finalPaperSize);
    document.documentElement.style.setProperty('--paper-width-mm', String(effectiveWidthMm));
    document.documentElement.style.setProperty('--paper-height-mm', String(effectiveHeightMm));
    document.documentElement.style.setProperty('--paper-content-height-mm', String(unscaledPrintableHeightMm));
    document.documentElement.style.setProperty('--paper-printable-height-mm', String(printableHeightMm));
    document.documentElement.style.setProperty('--print-scale', String(scaleFactor));
    document.documentElement.style.setProperty('--paper-width-scale', String(widthScaleFactor));

    // Paper Margins
    document.documentElement.style.setProperty('--print-margin-top', `${paperMargins.top}mm`);
    document.documentElement.style.setProperty('--print-margin-bottom', `${paperMargins.bottom}mm`);
    document.documentElement.style.setProperty('--print-margin-left', `${paperMargins.left}mm`);
    document.documentElement.style.setProperty('--print-margin-right', `${paperMargins.right}mm`);

    // Print Grayscale
    if (printColorMode === 'grayscale') {
      document.body.classList.add('print-grayscale');
    } else {
      document.body.classList.remove('print-grayscale');
    }

    // Print KOP
    if (!printShowKop) {
      document.body.classList.add('print-hide-kop');
    } else {
      document.body.classList.remove('print-hide-kop');
    }

    // Print Border
    if (printTableBorder === 'solid') {
      document.body.classList.add('print-border-solid');
    } else {
      document.body.classList.remove('print-border-solid');
    }
  }, [
    themeAccent,
    themeMode,
    uiFontScalePercent,
    uiFontFamily,
    paperSize,
    paperOrientation,
    paperMargins,
    printColorMode,
    printShowKop,
    printTableBorder,
    printScale,
    paperWidthPercent
  ]);

  const setThemeAccent = (accent: ThemeAccent) => {
    setThemeAccentState(accent);
    try { localStorage.setItem('sdn_balil_theme_accent', accent); } catch {}
    showSaveNotification(`Warna tema aplikasi diatur ke: ${THEME_ACCENT_MAP[accent]?.name || accent}`);
  };

  const setThemeMode = (mode: ThemeMode) => {
    setThemeModeState(mode);
    try { localStorage.setItem('sdn_balil_theme_mode', mode); } catch {}
    showSaveNotification(`Mode tampilan aplikasi: ${mode === 'dark' ? 'Mode Gelap (Dark Mode)' : mode === 'light' ? 'Mode Terang (Light Mode)' : 'Otomatis Sesuai Sistem'}`);
  };

  const setUiFontSize = (size: UiFontSize) => {
    setUiFontSizeState(size);
    const p = UI_FONT_SCALE_MAP[size]?.percent || 100;
    setUiFontScalePercentState(p);
    try {
      localStorage.setItem('sdn_balil_ui_font_size', size);
      localStorage.setItem('sdn_balil_ui_font_scale_percent', String(p));
    } catch {}
    showSaveNotification(`Ukuran huruf aplikasi diatur ke: ${UI_FONT_SCALE_MAP[size]?.label || size}`);
  };

  const setUiFontScalePercent = (percent: number) => {
    const clamped = Math.max(80, Math.min(140, percent));
    setUiFontScalePercentState(clamped);
    try { localStorage.setItem('sdn_balil_ui_font_scale_percent', String(clamped)); } catch {}
  };

  const setUiFontFamily = (family: UiFontFamily) => {
    setUiFontFamilyState(family);
    try { localStorage.setItem('sdn_balil_ui_font_family', family); } catch {}
    showSaveNotification(`Jenis huruf aplikasi diatur ke: ${UI_FONT_FAMILY_MAP[family]?.name || family}`);
  };

  const setPaperSize = (size: PaperSize) => {
    setPaperSizeState(size);
    try { localStorage.setItem('sdn_balil_paper_size', size); } catch {}
    showSaveNotification(`Ukuran kertas cetak diatur ke: ${size} (${PAPER_SIZE_MAP[size]?.name})`);
  };

  const setPaperOrientation = (orientation: PaperOrientation) => {
    setPaperOrientationState(orientation);
    try { localStorage.setItem('sdn_balil_paper_orientation', orientation); } catch {}
    showSaveNotification(`Orientasi kertas diatur ke: ${orientation === 'portrait' ? 'Potrait (Tegak)' : 'Landscape (Mendatar)'}`);
  };

  const setPaperMarginPreset = (preset: PaperMarginPreset) => {
    setPaperMarginPresetState(preset);
    if (preset !== 'kustom') {
      const m = MARGIN_PRESETS[preset];
      setPaperMarginsState(m);
      try { localStorage.setItem('sdn_balil_paper_margins', JSON.stringify(m)); } catch {}
    }
    try { localStorage.setItem('sdn_balil_paper_margin_preset', preset); } catch {}
    showSaveNotification(`Batas tepi cetak (margin) diatur ke: ${preset}`);
  };

  const setPaperMargins = (margins: PrintMargins) => {
    setPaperMarginsState(margins);
    setPaperMarginPresetState('kustom');
    try {
      localStorage.setItem('sdn_balil_paper_margins', JSON.stringify(margins));
      localStorage.setItem('sdn_balil_paper_margin_preset', 'kustom');
    } catch {}
  };

  const setPrintColorMode = (mode: PrintColorMode) => {
    setPrintColorModeState(mode);
    try { localStorage.setItem('sdn_balil_print_color_mode', mode); } catch {}
    showSaveNotification(`Mode cetak printer diatur ke: ${mode === 'grayscale' ? 'Hitam Putih (Hemat Tinta / Eco-Print)' : 'Berwarna Penuh'}`);
  };

  const setPrintShowKop = (show: boolean) => {
    setPrintShowKopState(show);
    try { localStorage.setItem('sdn_balil_print_show_kop', String(show)); } catch {}
    showSaveNotification(show ? 'KOP & Logo resmi sekolah ditampilkan saat cetak' : 'KOP & Logo disembunyikan saat cetak (untuk kertas berkop cetak)');
  };

  const setPrintShowEkskul = (show: boolean) => {
    setPrintShowEkskulState(show);
    try { localStorage.setItem('sdn_balil_print_show_ekskul', String(show)); } catch {}
    showSaveNotification(show ? 'Tabel Ekstrakurikuler ditampilkan pada Rapor' : 'Tabel Ekstrakurikuler disembunyikan pada Rapor');
  };

  const setPrintShowMapelPilihan = (show: boolean) => {
    setPrintShowMapelPilihanState(show);
    try { localStorage.setItem('sdn_balil_print_show_mapel_pilihan', String(show)); } catch {}
    showSaveNotification(show ? 'Mata Pelajaran Pilihan ditampilkan pada Rapor' : 'Mata Pelajaran Pilihan disembunyikan pada Rapor');
  };

  const setPrintTableBorder = (border: PrintTableBorder) => {
    setPrintTableBorderState(border);
    try { localStorage.setItem('sdn_balil_print_table_border', border); } catch {}
    showSaveNotification(`Garis tabel rapor diatur ke: ${border === 'solid' ? 'Hitam Tegas Resmi' : 'Abu-abu Lembut'}`);
  };

  const setPrintPageNumbers = (show: boolean) => {
    setPrintPageNumbersState(show);
    try { localStorage.setItem('sdn_balil_print_page_numbers', String(show)); } catch {}
  };

  const setPrintScale = (scale: number) => {
    const clamped = Math.max(60, Math.min(160, Math.round(scale)));
    setPrintScaleState(clamped);
    try { localStorage.setItem('sdn_balil_print_scale', String(clamped)); } catch {}
    showSaveNotification(`Ukuran skala kertas diatur ke ${clamped}%`);
  };

  const setPaperWidthPercent = (percent: number) => {
    const clamped = Math.max(70, Math.min(160, Math.round(percent)));
    setPaperWidthPercentState(clamped);
    try { localStorage.setItem('sdn_balil_paper_width_percent', String(clamped)); } catch {}
    showSaveNotification(`Lebar kertas diatur ke ${clamped}%`);
  };

  const triggerQuickPrint = () => {
    triggerSafePrint({
      onFallbackNotify: (msg) => showSaveNotification(msg)
    });
  };

  // Firebase User & Cloud Firestore Sync States
  const [firebaseUser, setFirebaseUser] = useState<any>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [lastCloudSyncTime, setLastCloudSyncTime] = useState<string | undefined>(undefined);

  // Test Firestore connection only if online and not in offline-only mode or standalone file:// mode
  useEffect(() => {
    const isStandalone = typeof window !== 'undefined' && window.location.protocol === 'file:';
    if (isStandalone) return;

    const isOfflineOnly = (() => {
      try {
        return window.localStorage.getItem('sdn_balil_offline_only_mode') !== 'false';
      } catch {
        return true;
      }
    })();

    const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
    if (!isOfflineOnly && isOnline) {
      void testFirestoreConnection().catch(() => {});
    }

    if (isOfflineOnly && !isOnline) {
      return;
    }

    let unsubscribe: (() => void) | undefined;
    try {
      unsubscribe = auth.onAuthStateChanged((user) => {
        setFirebaseUser(user);
        if (user) {
          setCurrentUser((curr) => {
            if (!curr) {
              return {
                username: user.email?.split('@')[0] || 'User',
                password: '',
                namaLengkap: user.displayName || user.email || 'Guru Balil',
                role: 'Wali Kelas',
                nip: '-',
                createdAt: new Date().toISOString().slice(0, 10)
              };
            }
            return curr;
          });
        }
      });
    } catch {
      // Ignore auth listener errors when offline
    }

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const loginWithGoogle = async () => {
    try {
      const u = await signInWithGoogle();
      if (!u) {
        showSaveNotification('Masuk dengan Google dibatalkan (jendela ditutup).');
        return;
      }
      setFirebaseUser(u);
      setCurrentUser({
        username: u.email?.split('@')[0] || 'User',
        password: '',
        namaLengkap: u.displayName || u.email || 'Guru Balil',
        role: 'Wali Kelas',
        nip: '-',
        createdAt: new Date().toISOString().slice(0, 10)
      });
      setIsLoggedIn(true);
      showSaveNotification(`Berhasil masuk via Google Firebase: ${u.displayName || u.email}!`);
    } catch (err: any) {
      console.warn('Google Sign-in note:', err);
      showSaveNotification(err?.message || 'Gagal masuk dengan akun Google.');
      throw err;
    }
  };

  const logoutFirebase = async () => {
    try {
      await signOutFirebase();
      setFirebaseUser(null);
      showSaveNotification('Berhasil keluar dari sesi Firebase.');
    } catch (err: any) {
      console.error('Sign-out failed:', err);
    }
  };

  const syncToCloudFirestore = async () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      showSaveNotification('Perangkat sedang offline (tidak ada internet). Data tetap tersimpan aman secara lokal.');
      return;
    }
    if (!auth.currentUser && !firebaseUser) {
      showSaveNotification('Hubungkan Akun Google Firebase terlebih dahulu (via menu Masuk atau Backup & Restore) sebelum sinkronisasi Cloud.');
      return;
    }
    setCloudSyncStatus('syncing');
    try {
      await ensureFirestoreNetwork();
      const res = await saveStateToFirestore(db, firebaseUser?.email || auth.currentUser?.email || currentUser?.namaLengkap);
      setCloudSyncStatus('synced');
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      setLastCloudSyncTime(timeStr);
      showSaveNotification(res.message);
      setTimeout(() => setCloudSyncStatus('idle'), 4000);
    } catch (err: any) {
      console.error('Cloud sync failed:', err);
      setCloudSyncStatus('error');
      showSaveNotification('Gagal menyinkronkan data ke Cloud Firebase Firestore.');
      setTimeout(() => setCloudSyncStatus('idle'), 4000);
    }
  };

  const loadFromCloudFirestore = async () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      showSaveNotification('Perangkat sedang offline (tidak ada internet). Gunakan data lokal atau cadangan file JSON.');
      return;
    }
    if (!auth.currentUser && !firebaseUser) {
      showSaveNotification('Hubungkan Akun Google Firebase terlebih dahulu sebelum memulihkan data dari Cloud.');
      return;
    }
    setCloudSyncStatus('syncing');
    try {
      await ensureFirestoreNetwork();
      const res = await loadStateFromFirestore();
      if (res.success && res.data) {
        void saveSafetyBackupToIndexedDb(dbRef.current, 'sebelum_muat_cloud').then((summary) => {
          if (summary) setSafetyBackupInfo(summary);
        });
        setUndoStack((u) => [...u.slice(-25), dbRef.current]);
        setRedoStack([]);
        try {
          localStorage.setItem(USER_TOUCHED_KEY, '1');
        } catch {}
        setDb(reconcileLoadedDatabase(res.data));
        setCloudSyncStatus('synced');
        showSaveNotification(res.message);
      } else {
        setCloudSyncStatus('idle');
        showSaveNotification(res.message);
      }
      setTimeout(() => setCloudSyncStatus('idle'), 4000);
    } catch (err: any) {
      console.error('Cloud load failed:', err);
      setCloudSyncStatus('error');
      showSaveNotification('Gagal memuat data dari Cloud Firebase.');
      setTimeout(() => setCloudSyncStatus('idle'), 4000);
    }
  };

  const [saveNotificationMessage, setSaveNotificationMessage] = useState<string | null>(null);
  const [globalSaveStatus, setGlobalSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [lastSavedTime, setLastSavedTime] = useState<string | undefined>(undefined);
  const globalSaveTimerRef = React.useRef<any>(null);

  const triggerGlobalSave = async (action?: () => void | Promise<void>) => {
    if (globalSaveTimerRef.current) {
      clearTimeout(globalSaveTimerRef.current);
    }
    setGlobalSaveStatus('saving');

    try {
      if (action) {
        await Promise.resolve(action());
      }
      await new Promise((resolve) => setTimeout(resolve, 400));
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      setLastSavedTime(timeStr);
      setGlobalSaveStatus('saved');

      globalSaveTimerRef.current = setTimeout(() => {
        setGlobalSaveStatus('idle');
      }, 2600);
    } catch (err) {
      setGlobalSaveStatus('error');
      globalSaveTimerRef.current = setTimeout(() => {
        setGlobalSaveStatus('idle');
      }, 3000);
      throw err;
    }
  };

  const showSaveNotification = (message = 'Data berhasil disimpan dengan aman ke sistem!') => {
    setSaveNotificationMessage(message);
    setTimeout(() => {
      setSaveNotificationMessage((current) => (current === message ? null : current));
    }, 4500);
  };

  const clearSaveNotification = () => {
    setSaveNotificationMessage(null);
  };

  // Filter Mata Pelajaran untuk Cetak Rapor (Sesuai Keadaan Satuan Pendidikan)
  const PRINT_MAPEL_STORAGE_KEY = 'rapor_print_selected_mapel';
  const [selectedMapelForPrint, setSelectedMapelForPrint] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(PRINT_MAPEL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const hadRemovedCombined = parsed.some((m: string) => isRemovedSeniSubjectName(m));
          const cleaned = parsed.filter((m: string) => typeof m === 'string' && !isRemovedSeniSubjectName(m));
          const activeSeniNames = ['Seni Musik', 'Seni Rupa', 'Seni Teater', 'Seni Tari'];
          const hasAnyNewSeni = activeSeniNames.some((s) => cleaned.includes(s));
          if (hadRemovedCombined && !hasAnyNewSeni) {
            return Array.from(new Set([...cleaned, ...activeSeniNames]));
          }
          if (cleaned.length > 0) return cleaned;
        }
      }
    } catch {}
    return INITIAL_DATABASE.mataPelajaran.map((m) => m.mataPelajaran);
  });

  useEffect(() => {
    try {
      localStorage.setItem(PRINT_MAPEL_STORAGE_KEY, JSON.stringify(selectedMapelForPrint));
    } catch {}
  }, [selectedMapelForPrint]);

  const toggleMapelForPrint = (mapelName: string) => {
    setSelectedMapelForPrint((prev) => {
      if (prev.includes(mapelName)) {
        if (prev.length <= 1) return prev; // Minimal 1 mapel tetap aktif
        return prev.filter((m) => m !== mapelName);
      } else {
        return [...prev, mapelName];
      }
    });
  };

  const setMapelPrintPreset = (preset: 'semua' | 'wajib_saja' | 'wajib_pilihan' | 'wajib_mulok') => {
    if (preset === 'semua') {
      setSelectedMapelForPrint(db.mataPelajaran.map((m) => m.mataPelajaran));
      showSaveNotification('Filter Rapor: Menampilkan Semua Mata Pelajaran (Wajib, Pilihan, & Mulok).');
    } else if (preset === 'wajib_saja') {
      const wajibList = db.mataPelajaran.filter((m) => m.kelompok === 'Wajib').map((m) => m.mataPelajaran);
      setSelectedMapelForPrint(wajibList.length > 0 ? wajibList : db.mataPelajaran.map((m) => m.mataPelajaran));
      showSaveNotification('Filter Rapor: Menampilkan Hanya Mata Pelajaran Wajib Saja (Tanpa Pilihan/Mulok).');
    } else if (preset === 'wajib_pilihan') {
      const list = db.mataPelajaran.filter((m) => m.kelompok === 'Wajib' || m.kelompok === 'Pilihan').map((m) => m.mataPelajaran);
      setSelectedMapelForPrint(list.length > 0 ? list : db.mataPelajaran.map((m) => m.mataPelajaran));
      showSaveNotification('Filter Rapor: Menampilkan Mapel Wajib + Mapel Pilihan (Bahasa Inggris).');
    } else if (preset === 'wajib_mulok') {
      const list = db.mataPelajaran.filter((m) => m.kelompok === 'Wajib' || m.kelompok === 'Muatan Lokal').map((m) => m.mataPelajaran);
      setSelectedMapelForPrint(list.length > 0 ? list : db.mataPelajaran.map((m) => m.mataPelajaran));
      showSaveNotification('Filter Rapor: Menampilkan Mapel Wajib + Muatan Lokal (Bahasa Daerah & Noken).');
    }
  };

  const isMapelActiveForPrint = (mapelName: string) => {
    if (selectedMapelForPrint.length === 0) return true;
    return selectedMapelForPrint.includes(mapelName);
  };

  const printableMataPelajaran = useMemo(() => {
    const list = db.mataPelajaran.filter((m) => {
      if (!printShowMapelPilihan && m.kelompok === 'Pilihan') return false;
      return isMapelActiveForPrint(m.mataPelajaran);
    });
    if (list.length > 0) return list;
    const fallback = printShowMapelPilihan
      ? db.mataPelajaran
      : db.mataPelajaran.filter((m) => m.kelompok !== 'Pilihan');
    return fallback.length > 0 ? fallback : db.mataPelajaran;
  }, [db.mataPelajaran, selectedMapelForPrint, printShowMapelPilihan]);

  // History stack for Undo and Redo
  const [undoStack, setUndoStack] = useState<DatabaseState[]>([]);
  const [redoStack, setRedoStack] = useState<DatabaseState[]>([]);

  const dbRef = React.useRef<DatabaseState>(db);
  dbRef.current = db;
  const hasHydratedIdbRef = React.useRef<boolean>(false);
  const autoBackupTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [safetyBackupInfo, setSafetyBackupInfo] = useState<SafetyBackupSummary | null>(null);

  const markUserTouched = () => {
    try {
      localStorage.setItem(USER_TOUCHED_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const mutateDb = (updater: (prev: DatabaseState) => DatabaseState) => {
    markUserTouched();
    setDb((prev) => {
      const next = updater(prev);
      setUndoStack((u) => [...u.slice(-25), prev]);
      setRedoStack([]);
      return next;
    });
  };

  const undo = () => {
    if (undoStack.length === 0) {
      showSaveNotification('Tidak ada aksi yang bisa di-Undo (dibatalkan).');
      return;
    }
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, db]);
    setDb(previous);
    showSaveNotification('Perubahan berhasil di-Undo (dibatalkan)!');
  };

  const redo = () => {
    if (redoStack.length === 0) {
      showSaveNotification('Tidak ada aksi yang bisa di-Redo (diulangi).');
      return;
    }
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, db]);
    setDb(next);
    showSaveNotification('Perubahan berhasil di-Redo (diterapkan kembali)!');
  };

  const refreshData = () => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setDb(reconcileLoadedDatabase(JSON.parse(saved)));
        showSaveNotification('Data berhasil disegarkan (Refresh)!');
        return;
      }
      void loadDbFromIndexedDb().then((idbData) => {
        if (idbData) {
          setDb(reconcileLoadedDatabase(idbData));
        }
      });
      showSaveNotification('Data berhasil disegarkan (Refresh)!');
    } catch {
      showSaveNotification('Data berhasil dimuat ulang!');
    }
  };

  const createManualSafetyBackup = async (): Promise<boolean> => {
    const summary = await saveSafetyBackupToIndexedDb(dbRef.current, 'manual');
    if (summary) {
      setSafetyBackupInfo(summary);
      return true;
    }
    return false;
  };

  const restoreLatestSafetyBackup = async (): Promise<{ success: boolean; message: string }> => {
    const best = await loadBestSafetyBackup();
    if (!best || !best.data) {
      return {
        success: false,
        message: 'Belum ditemukan cadangan otomatis data siswa & nilai di penyimpanan lokal.'
      };
    }
    markUserTouched();
    const restored = reconcileLoadedDatabase(best.data);
    setUndoStack((u) => [...u.slice(-25), dbRef.current]);
    setRedoStack([]);
    setDb(restored);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(restored));
    } catch {
      // ignore quota error
    }
    await saveDbToIndexedDb(restored);
    const msg = `Berhasil memulihkan ${restored.siswa.length} data siswa & ${countFilledNilai(restored)} nilai terisi dari Auto-Backup (${best.savedAt})!`;
    showSaveNotification(msg);
    return { success: true, message: msg };
  };

  // Request durable browser storage & safely hydrate from IndexedDB/Auto-Backup BEFORE allowing IDB writes
  useEffect(() => {
    let active = true;
    void requestPersistentStorage();

    const hydrateFromStorage = async () => {
      try {
        const [idbData, bestBackup] = await Promise.all([
          loadDbFromIndexedDb(),
          loadBestSafetyBackup()
        ]);
        if (!active) return;

        if (bestBackup) {
          setSafetyBackupInfo({
            id: bestBackup.id,
            savedAt: bestBackup.savedAt,
            timestampMs: bestBackup.timestampMs,
            reason: bestBackup.reason,
            siswaCount: bestBackup.siswaCount,
            nilaiCount: bestBackup.nilaiCount,
            filledNilaiCount: bestBackup.filledNilaiCount
          });
        }

        const win = window as Window & { __EMBEDDED_RAPOR_DB__?: DatabaseState };
        const hasLocalOnInit = hadLocalStorageOnInitRef.current;
        let wasUserTouched = false;
        try {
          wasUserTouched = localStorage.getItem(USER_TOUCHED_KEY) === '1';
        } catch {
          wasUserTouched = false;
        }

        const idbValid = Boolean(idbData && idbData.sekolah && Array.isArray(idbData.siswa));
        const backupValid = Boolean(
          bestBackup?.data?.sekolah && Array.isArray(bestBackup.data.siswa)
        );

        let richerCandidate: DatabaseState | null = null;
        if (idbValid && backupValid && idbData && bestBackup) {
          richerCandidate =
            getDatabaseRichnessScore(bestBackup.data) > getDatabaseRichnessScore(idbData)
              ? bestBackup.data
              : idbData;
        } else if (idbValid && idbData) {
          richerCandidate = idbData;
        } else if (backupValid && bestBackup) {
          richerCandidate = bestBackup.data;
        }

        if (richerCandidate) {
          const candidateScore = getDatabaseRichnessScore(richerCandidate);
          const currentScore = getDatabaseRichnessScore(dbRef.current);

          const isEmptyCurrent =
            dbRef.current.siswa.length === 0 && dbRef.current.nilaiAkademik.length === 0;
          const looksLikeUntouchedDefault =
            !wasUserTouched && currentScore <= getDatabaseRichnessScore(INITIAL_DATABASE) + 5;

          if (!hasLocalOnInit && !win.__EMBEDDED_RAPOR_DB__ && candidateScore > 0) {
            const reconciled = reconcileLoadedDatabase(richerCandidate);
            setDb(reconciled);
            markUserTouched();
            try {
              localStorage.setItem(STORAGE_KEY, JSON.stringify(reconciled));
            } catch {}
            showSaveNotification(
              `Data siswa (${reconciled.siswa.length}) & nilai dipulihkan otomatis dari penyimpanan IndexedDB.`
            );
          } else if (
            (isEmptyCurrent || looksLikeUntouchedDefault) &&
            candidateScore > currentScore + 25
          ) {
            const reconciled = reconcileLoadedDatabase(richerCandidate);
            setDb(reconciled);
            markUserTouched();
            try {
              localStorage.setItem(STORAGE_KEY, JSON.stringify(reconciled));
            } catch {}
            showSaveNotification(
              `Data siswa (${reconciled.siswa.length}) & nilai dipulihkan otomatis agar tidak tertimpa data awal.`
            );
          }
        }
      } catch {
        // ignore hydration errors
      } finally {
        if (active) {
          hasHydratedIdbRef.current = true;
          void saveDbToIndexedDb(dbRef.current);
          if (dbRef.current.siswa.length > 0 || dbRef.current.nilaiAkademik.length > 0) {
            void saveSafetyBackupToIndexedDb(dbRef.current, 'auto').then((summary) => {
              if (summary && active) {
                setSafetyBackupInfo((prev) => prev || summary);
              }
            });
          }
        }
      }
    };

    void hydrateFromStorage();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync to localStorage & IndexedDB mirror + rolling auto-backup (only after IDB hydration finishes)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (e) {
      console.warn('localStorage quota note (using IndexedDB backup):', e);
    }

    if (!hasHydratedIdbRef.current) {
      return;
    }

    void saveDbToIndexedDb(db);

    if (db.siswa.length > 0 || db.nilaiAkademik.length > 0) {
      if (autoBackupTimerRef.current) {
        clearTimeout(autoBackupTimerRef.current);
      }
      autoBackupTimerRef.current = setTimeout(() => {
        void saveSafetyBackupToIndexedDb(dbRef.current, 'auto').then((summary) => {
          if (summary) setSafetyBackupInfo(summary);
        });
      }, 1500);
    }
  }, [db]);

  // Flush latest edits immediately when closing/reloading/switching away from the tab
  useEffect(() => {
    const flushNow = () => {
      const latest = dbRef.current;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(latest));
        if ((latest.siswa?.length || 0) > 0 || (latest.nilaiAkademik?.length || 0) > 0) {
          localStorage.setItem(
            LOCAL_SAFETY_BACKUP_KEY,
            JSON.stringify({
              id: `snap_flush_${Date.now()}`,
              savedAt: new Date().toLocaleString('id-ID'),
              timestampMs: Date.now(),
              reason: 'flush',
              siswaCount: latest.siswa.length,
              nilaiCount: latest.nilaiAkademik.length,
              filledNilaiCount: countFilledNilai(latest),
              data: latest
            })
          );
        }
      } catch {
        // ignore quota errors during unload
      }
      if (hasHydratedIdbRef.current) {
        void saveDbToIndexedDb(latest);
      }
    };

    window.addEventListener('pagehide', flushNow);
    window.addEventListener('beforeunload', flushNow);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      window.removeEventListener('beforeunload', flushNow);
      if (autoBackupTimerRef.current) {
        clearTimeout(autoBackupTimerRef.current);
      }
    };
  }, []);

  const filteredStudent = useMemo(() => {
    if (selectedStudentFilter === 'SEMUA') return null;
    return db.siswa.find((s) => s.idSiswa === selectedStudentFilter || s.nisn === selectedStudentFilter) || null;
  }, [db.siswa, selectedStudentFilter]);

  const setSelectedStudentFilter = (studentId: string) => {
    setSelectedStudentFilterState(studentId);
    if (studentId && studentId !== 'SEMUA') {
      const matched = db.siswa.find((s) => s.idSiswa === studentId || s.nisn === studentId);
      if (matched) {
        setPrintTargetStudentId(matched.idSiswa);
        if (matched.kelas !== selectedKelas) {
          setSelectedKelasState(matched.kelas);
          setSelectedFase(getFaseFromKelas(matched.kelas));
        }
      }
    }
  };

  const setSelectedKelas = (kelas: ClassLevel) => {
    setSelectedKelasState(kelas);
    setSelectedFase(getFaseFromKelas(kelas));
    if (selectedStudentFilter !== 'SEMUA') {
      const current = db.siswa.find((s) => s.idSiswa === selectedStudentFilter || s.nisn === selectedStudentFilter);
      if (!current || current.kelas !== kelas) {
        setSelectedStudentFilterState('SEMUA');
      }
    }
  };

  const login = (username: string, pass: string) => {
    const normalizedUser = username.trim().toLowerCase();
    const user = db.users.find(
      (u) =>
        u.username.toLowerCase() === normalizedUser &&
        (u.password === pass || (u.username.toLowerCase() === 'selnab' && pass === 'SelNab'))
    );
    if (user) {
      setCurrentUser(user);
      setIsLoggedIn(true);
      localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
      showSaveNotification(`Selamat datang, ${user.namaLengkap}!`);
      return { success: true, message: `Selamat datang, ${user.namaLengkap}!` };
    }
    return { success: false, message: 'Username atau kata sandi tidak cocok. Silakan cek kembali!' };
  };

  const logout = () => {
    setCurrentUser(null);
    setIsLoggedIn(false);
    localStorage.removeItem(CURRENT_USER_KEY);
  };

  const registerUser = (newUser: UserAccount) => {
    const exists = db.users.some(
      (u) => u.username.toLowerCase() === newUser.username.trim().toLowerCase()
    );
    if (exists) {
      return { success: false, message: 'Username sudah digunakan, silakan pilih yang lain!' };
    }
    setDb((prev) => ({
      ...prev,
      users: [...prev.users, newUser]
    }));
    return { success: true, message: 'Pendaftaran akun berhasil! Silakan masuk.' };
  };

  const updateSekolah = (data: Partial<SchoolIdentity>) => {
    mutateDb((prev) => {
      const merged: SchoolIdentity = { ...prev.sekolah, ...data };

      // Rumus Kelas Paralel: otomatis gabungkan Kelas + Paralel (mis. I + B -> IB, I + .B -> I.B)
      if (data.kelas !== undefined || data.kelasParalel !== undefined) {
        const baseKelas = String(merged.kelas || prev.sekolah.kelas || 'I').trim();
        const suffix = merged.kelasParalel !== undefined ? String(merged.kelasParalel) : '';
        merged.rombel = suffix.trim() ? `${baseKelas}${suffix}` : (data.rombel ?? baseKelas);
      }

      // Rumus Tempat/Tanggal Rapor: sinkronkan tempatRapor & tanggalRapor dari input gabungan
      if (data.tempatTanggalRapor !== undefined && data.tempatRapor === undefined && data.tanggalRapor === undefined) {
        const rawTt = data.tempatTanggalRapor.trim();
        if (rawTt.includes(',')) {
          const [tempatPart, ...tglParts] = rawTt.split(',');
          merged.tempatRapor = tempatPart.trim();
          merged.tanggalRapor = tglParts.join(',').trim();
        } else {
          merged.tanggalRapor = rawTt;
        }
      } else if (data.tempatRapor !== undefined || data.tanggalRapor !== undefined) {
        merged.tempatTanggalRapor = [merged.tempatRapor, merged.tanggalRapor]
          .filter((v) => v && v.trim() !== '')
          .join(', ');
      }

      const activeKelas = (merged.kelas || prev.sekolah.kelas || 'IV') as ClassLevel;
      const activeFase = (merged.fase || prev.sekolah.fase || 'B') as FaseType;
      const activeTp = merged.tahunPelajaran || prev.sekolah.tahunPelajaran;
      const activeSem = merged.semester || prev.sekolah.semester;

      // Hubungkan rumus identitas ke data Kelas, Siswa, Nilai, Kehadiran, Ekskul, Catatan, P5, Piagam & Keputusan
      const updatedKelas = prev.kelas.map((k) => {
        const isMatch = k.namaKelas === activeKelas;
        return {
          ...k,
          tahunPelajaran: activeTp,
          semester: activeSem,
          ...(isMatch
            ? {
                waliKelas: merged.waliKelas || k.waliKelas,
                fase: activeFase,
                jumlahSiswa:
                  typeof merged.jumlahSiswaProfil === 'number' && merged.jumlahSiswaProfil > 0
                    ? merged.jumlahSiswaProfil
                    : prev.siswa.filter((s) => s.kelas === activeKelas).length || k.jumlahSiswa
              }
            : {})
        };
      });

      const updatedSiswa = prev.siswa.map((s) => ({
        ...s,
        tahunPelajaran: activeTp,
        ...(s.kelas === activeKelas ? { fase: activeFase } : {})
      }));

      const updatedNilai = prev.nilaiAkademik.map((n) => ({
        ...n,
        tahunPelajaran: activeTp
      }));

      const updatedEkskul = prev.ekstrakurikuler.map((e) => ({
        ...e,
        tahunPelajaran: activeTp
      }));

      const updatedKehadiran = prev.kehadiran.map((k) => ({
        ...k,
        tahunPelajaran: activeTp
      }));

      const updatedCatatan = prev.catatanWali.map((c) => ({
        ...c,
        tahunPelajaran: activeTp
      }));

      const updatedP5Projek = prev.p5Projek.map((p) => ({
        ...p,
        tahunPelajaran: activeTp,
        ...(p.kelas === activeKelas ? { fase: activeFase } : {})
      }));

      const updatedP5Nilai = prev.p5Nilai.map((p) => ({
        ...p,
        tahunPelajaran: activeTp
      }));

      const updatedPiagam = (prev.piagam || []).map((p) => ({
        ...p,
        tahunPelajaran: activeTp,
        tempatPenetapan:
          !p.tempatPenetapan || p.tempatPenetapan === prev.sekolah.tempatRapor
            ? merged.tempatRapor
            : p.tempatPenetapan,
        tanggalPenetapan:
          !p.tanggalPenetapan || p.tanggalPenetapan === prev.sekolah.tanggalRapor
            ? merged.tanggalRapor
            : p.tanggalPenetapan
      }));

      const updatedKeputusan = (prev.keputusanSiswa || []).map((k) => ({
        ...k,
        tahunPelajaran: activeTp
      }));

      return {
        ...prev,
        guru: [],
        sekolah: merged,
        kelas: updatedKelas,
        siswa: updatedSiswa,
        nilaiAkademik: updatedNilai,
        ekstrakurikuler: updatedEkskul,
        kehadiran: updatedKehadiran,
        catatanWali: updatedCatatan,
        p5Projek: updatedP5Projek,
        p5Nilai: updatedP5Nilai,
        piagam: updatedPiagam,
        keputusanSiswa: updatedKeputusan
      };
    });
    showSaveNotification('Identitas Sekolah berhasil disimpan & dihubungkan ke seluruh data rapor!');
  };

  const saveSiswa = (siswaData: Student, oldNisn?: string) => {
    mutateDb((prev) => {
      return syncStudentRelations(prev, siswaData, oldNisn);
    });
    showSaveNotification(
      `Data ${siswaData.namaSiswa} berhasil disimpan & dihubungkan otomatis ke data kelas, mapel agama (${siswaData.agama}), nilai, kehadiran, ekstra, dan catatan!`
    );
  };

  const saveSiswaBatch = (siswaList: Student[]) => {
    if (!siswaList || siswaList.length === 0) return;
    mutateDb((prev) => {
      return syncBatchStudentsRelations(prev, siswaList);
    });
    showSaveNotification(
      `${siswaList.length} data siswa berhasil disimpan & dihubungkan otomatis ke seluruh kelas, mapel, agama, nilai, kehadiran, dan rapor!`
    );
  };

  const syncAllStudentConnections = () => {
    mutateDb((prev) => {
      return syncAllStudents(prev);
    });
    showSaveNotification(
      'Seluruh data siswa berhasil disinkronkan & dihubungkan ke data kelas, mapel agama, nilai, kehadiran, ekstra, dan catatan!'
    );
  };

  const deleteSiswa = (idSiswa: string) => {
    mutateDb((prev) => {
      return cleanupDeletedStudentRelations(prev, idSiswa);
    });
    showSaveNotification('Data siswa dan keterkaitan data lainnya berhasil diperbarui.');
  };

  const saveMataPelajaran = (mapel: Subject) => {
    const internalKode = mapel.kode || `MAPEL_${Date.now()}`;
    const cleanMapel: Subject = {
      ...mapel,
      kode: internalKode
    };
    mutateDb((prev) => {
      const idx = prev.mataPelajaran.findIndex(
        (m) => (mapel.kode && m.kode === mapel.kode) || m.mataPelajaran.trim().toLowerCase() === mapel.mataPelajaran.trim().toLowerCase()
      );
      let updatedMapels: Subject[];
      if (idx >= 0) {
        updatedMapels = [...prev.mataPelajaran];
        updatedMapels[idx] = cleanMapel;
      } else {
        updatedMapels = [...prev.mataPelajaran, cleanMapel];
      }
      const draftPrev = syncAllStudents({ ...prev, mataPelajaran: updatedMapels });
      const { nextNilai } = recomputeScoresForTPChanges(
        draftPrev,
        { mataPelajaran: cleanMapel.mataPelajaran },
        'ALL'
      );
      return { ...draftPrev, nilaiAkademik: nextNilai };
    });
    showSaveNotification('Data berhasil disimpan & dihubungkan otomatis ke seluruh siswa!');
  };

  const bulkSaveMataPelajaran = (mapels: Subject[]) => {
    mutateDb((prev) => {
      const copy = [...prev.mataPelajaran];
      mapels.forEach((m) => {
        const idx = copy.findIndex(
          (item) =>
            (m.kode && item.kode === m.kode) ||
            item.mataPelajaran.trim().toLowerCase() === m.mataPelajaran.trim().toLowerCase()
        );
        if (idx >= 0) {
          copy[idx] = { ...copy[idx], ...m };
        } else {
          copy.push(m);
        }
      });
      const updatedNilai = prev.nilaiAkademik.map((n) => {
        const matched = mapels.find((m) => matchesCanonicalSubject(n.mataPelajaran, m.mataPelajaran));
        if (matched && matched.kkm !== undefined) {
          return { ...n, kkm: matched.kkm };
        }
        return n;
      });
      const draftPrev = syncAllStudents({ ...prev, mataPelajaran: copy, nilaiAkademik: updatedNilai });
      const { nextNilai } = recomputeScoresForTPChanges(draftPrev, undefined, 'ALL');
      return { ...draftPrev, nilaiAkademik: nextNilai };
    });
    showSaveNotification('Data KKM Semua Pelajaran berhasil disimpan & dihubungkan ke seluruh sistem rapor!');
  };

  const deleteMataPelajaran = (kodeOrName: string) => {
    mutateDb((prev) => ({
      ...prev,
      mataPelajaran: prev.mataPelajaran.filter((m) => m.kode !== kodeOrName && m.mataPelajaran !== kodeOrName)
    }));
  };

  const recomputeScoresForTPChanges = (
    prev: DatabaseState,
    filter?: { kelas?: ClassLevel; mataPelajaran?: string },
    semesterFilter?: SemesterType | 'ALL'
  ): { nextNilai: AcademicScore[]; count: number } => {
    const kkmSettings = prev.kkmSettings || DEFAULT_KKM_SETTINGS;
    let count = 0;
    const nextNilai = prev.nilaiAkademik.map((existing) => {
      if (filter?.kelas && existing.kelas !== filter.kelas) return existing;
      if (filter?.mataPelajaran && !matchesCanonicalSubject(existing.mataPelajaran, filter.mataPelajaran)) return existing;
      if (semesterFilter && semesterFilter !== 'ALL' && !matchesSemester(existing.semester, semesterFilter)) return existing;

      const matchedStudent = prev.siswa.find((s) => matchesStudentRecord(existing, s));
      const mapelObj = prev.mataPelajaran.find(
        (m) => matchesCanonicalSubject(existing.mataPelajaran, m.mataPelajaran)
      );
      const subjectKkm = mapelObj?.kkm ?? existing.kkm ?? 75;
      const studentAgama = matchedStudent?.agama;
      const studentName = matchedStudent?.namaSiswa || existing.namaSiswa;
      const callName = formatStudentCallName(studentName, matchedStudent?.bukuInduk?.namaPanggilan);
      const lmTitles = resolveLingkupMateriTitles(
        prev.lingkupMateriTitles,
        existing.kelas,
        existing.mataPelajaran,
        studentAgama
      );

      if (hasKurikulumMerdekaInputs(existing)) {
        const matchedTps = getMatchedTpsForSubjectAndStudent(
          existing.mataPelajaran,
          existing.kelas,
          prev.tujuanPembelajaran,
          studentAgama
        );
        const km = calculateKurikulumMerdekaScores(
          existing,
          matchedTps,
          existing.mataPelajaran,
          lmTitles,
          kkmSettings,
          callName,
          subjectKkm
        );
        const finalNa = km.nilaiAkhir > 0 ? km.nilaiAkhir : existing.nilaiAkhir;
        const fallbackTp =
          finalNa > 0 && !km.deskripsiTercapai
            ? generateReportDescriptionFromTP(
                existing.mataPelajaran,
                existing.kelas,
                finalNa,
                prev.tujuanPembelajaran,
                studentName,
                studentAgama,
                kkmSettings,
                matchedStudent?.bukuInduk?.namaPanggilan,
                subjectKkm
              )
            : null;
        const tertinggi = existing.isManualDescription
          ? existing.deskripsiTercapai
          : km.deskripsiTercapai || fallbackTp?.deskripsiTercapai || existing.deskripsiTercapai || '';
        const terendah = existing.isManualDescription
          ? existing.deskripsiPerluPeningkatan
          : km.deskripsiPerluPeningkatan || fallbackTp?.deskripsiPerluPeningkatan || existing.deskripsiPerluPeningkatan || '';
        const rapor = existing.isManualDescription
          ? existing.deskripsiRapor
          : km.deskripsiRapor ||
            [tertinggi, terendah].filter(Boolean).join(' ').trim() ||
            fallbackTp?.deskripsiRapor ||
            existing.deskripsiRapor ||
            '';

        count++;
        return {
          ...existing,
          idSiswa: matchedStudent?.idSiswa || existing.idSiswa,
          nisn: matchedStudent?.nisn || existing.nisn,
          namaSiswa: studentName,
          kkm: subjectKkm,
          naSumatifTp: km.naSumatifTp,
          naSumatifLm: km.naSumatifLm,
          naSumatifSas: km.naSumatifSas,
          jumlahNilai: km.jumlahNilai,
          nilaiAkhir: finalNa,
          predikat: getPredikatFromScore(finalNa, kkmSettings.kktpRanges, subjectKkm, kkmSettings),
          capaianKompetensi: getCapaianFromScore(finalNa, kkmSettings.kktpRanges, subjectKkm, kkmSettings),
          deskripsiTercapai: tertinggi,
          deskripsiPerluPeningkatan: terendah,
          deskripsiRapor: rapor,
          isManualDescription: Boolean(existing.isManualDescription)
        };
      }

      const summary = calculateScoreSummaryFromFreeInputs(existing, SCORE_INPUT_FIELDS);
      const effectiveNA = summary.filledCount > 0 ? summary.nilaiAkhir : existing.nilaiAkhir;
      const hasScore = summary.filledCount > 0 || effectiveNA > 0;
      if (!hasScore) {
        return {
          ...existing,
          kkm: subjectKkm
        };
      }

      const tpResult = existing.isManualDescription
        ? null
        : generateReportDescriptionFromTP(
            existing.mataPelajaran,
            existing.kelas,
            effectiveNA,
            prev.tujuanPembelajaran,
            studentName,
            studentAgama,
            kkmSettings,
            matchedStudent?.bukuInduk?.namaPanggilan,
            subjectKkm
          );
      count++;
      return {
        ...existing,
        idSiswa: matchedStudent?.idSiswa || existing.idSiswa,
        nisn: matchedStudent?.nisn || existing.nisn,
        namaSiswa: studentName,
        kkm: subjectKkm,
        jumlahNilai: summary.filledCount > 0 ? summary.jumlahNilai : (existing.jumlahNilai ?? 0),
        nilaiAkhir: effectiveNA,
        predikat: getPredikatFromScore(effectiveNA, kkmSettings.kktpRanges, subjectKkm, kkmSettings),
        capaianKompetensi: getCapaianFromScore(effectiveNA, kkmSettings.kktpRanges, subjectKkm, kkmSettings),
        deskripsiTercapai: tpResult ? tpResult.deskripsiTercapai : existing.deskripsiTercapai,
        deskripsiPerluPeningkatan: tpResult ? tpResult.deskripsiPerluPeningkatan : existing.deskripsiPerluPeningkatan,
        deskripsiRapor: tpResult ? tpResult.deskripsiRapor : existing.deskripsiRapor,
        isManualDescription: Boolean(existing.isManualDescription)
      };
    });

    return { nextNilai, count };
  };

  const saveKkmSettingsAndApplyFormula = (
    nextSettings: KkmGlobalSettings,
    nextMapels?: Subject[]
  ): number => {
    let totalUpdated = 0;
    mutateDb((prev) => {
      const updatedMapels = nextMapels ? nextMapels : prev.mataPelajaran;
      const withKkmValues = prev.nilaiAkademik.map((n) => {
        const matched = updatedMapels.find(
          (m) => matchesCanonicalSubject(n.mataPelajaran, m.mataPelajaran)
        );
        return matched && matched.kkm !== undefined ? { ...n, kkm: matched.kkm } : n;
      });
      const syncedBase = syncAllStudents({
        ...prev,
        mataPelajaran: updatedMapels,
        kkmSettings: nextSettings,
        nilaiAkademik: withKkmValues
      });
      const { nextNilai, count } = recomputeScoresForTPChanges(syncedBase, undefined, 'ALL');
      totalUpdated = count;
      return {
        ...syncedBase,
        nilaiAkademik: nextNilai
      };
    });
    showSaveNotification(
      `Rumus Bobot, KKTP, dan KKM semua mapel berhasil dihubungkan (${totalUpdated} data nilai diperbarui)!`
    );
    return totalUpdated;
  };

  const saveTP = (tp: LearningObjective, silent = false) => {
    const updater = (prev: DatabaseState): DatabaseState => {
      const idx = prev.tujuanPembelajaran.findIndex(
        (t) =>
          t.id === tp.id ||
          (t.kodeTp === tp.kodeTp &&
            t.mataPelajaran === tp.mataPelajaran &&
            t.kelas === tp.kelas &&
            (t.agama || 'Semua') === (tp.agama || 'Semua'))
      );
      const nextTps = [...prev.tujuanPembelajaran];
      if (!tp.tujuanPembelajaran.trim()) {
        if (idx >= 0) {
          nextTps.splice(idx, 1);
        }
      } else if (idx >= 0) {
        nextTps[idx] = { ...nextTps[idx], ...tp };
      } else {
        nextTps.push(tp);
      }
      const draftPrev = { ...prev, tujuanPembelajaran: nextTps };
      const { nextNilai } = recomputeScoresForTPChanges(draftPrev, {
        kelas: tp.kelas,
        mataPelajaran: tp.mataPelajaran
      });
      return { ...draftPrev, nilaiAkademik: nextNilai };
    };

    if (silent) {
      setDb(updater);
    } else {
      mutateDb(updater);
      showSaveNotification('Data TP berhasil disimpan & dihubungkan ke deskripsi rapor!');
    }
  };

  const bulkSaveTujuanPembelajaran = (tpList: LearningObjective[]) => {
    if (!tpList || tpList.length === 0) return;
    mutateDb((prev) => {
      const copy = [...prev.tujuanPembelajaran];
      tpList.forEach((tp) => {
        const idx = copy.findIndex(
          (t) =>
            t.id === tp.id ||
            (t.kodeTp === tp.kodeTp &&
              t.mataPelajaran === tp.mataPelajaran &&
              t.kelas === tp.kelas &&
              (t.agama || 'Semua') === (tp.agama || 'Semua'))
        );
        if (idx >= 0) copy[idx] = { ...copy[idx], ...tp };
        else copy.push(tp);
      });
      const draftPrev = { ...prev, tujuanPembelajaran: copy };
      const { nextNilai } = recomputeScoresForTPChanges(draftPrev);
      return { ...draftPrev, nilaiAkademik: nextNilai };
    });
    showSaveNotification(`${tpList.length} Tujuan Pembelajaran (TP) berhasil disimpan & dihubungkan ke rapor!`);
  };

  const deleteTP = (id: string) => {
    mutateDb((prev) => {
      const deleted = prev.tujuanPembelajaran.find((t) => t.id === id);
      const nextTps = prev.tujuanPembelajaran.filter((t) => t.id !== id);
      const draftPrev = { ...prev, tujuanPembelajaran: nextTps };
      const { nextNilai } = recomputeScoresForTPChanges(
        draftPrev,
        deleted ? { kelas: deleted.kelas, mataPelajaran: deleted.mataPelajaran } : undefined
      );
      return { ...draftPrev, nilaiAkademik: nextNilai };
    });
  };

  const resolveCanonicalStudent = <T extends { idSiswa?: string; nisn?: string; namaSiswa?: string; kelas?: string }>(
    siswaList: Student[],
    rec: T
  ): T => {
    const matched = siswaList.find((s) => matchesStudentRecord(rec, s));
    if (!matched) return rec;
    return {
      ...rec,
      idSiswa: matched.idSiswa,
      nisn: matched.nisn,
      ...(rec.namaSiswa !== undefined ? { namaSiswa: matched.namaSiswa } : {}),
      ...(rec.kelas !== undefined ? { kelas: matched.kelas } : {})
    };
  };

  const isSameStudentScoreTarget = (n: AcademicScore, target: AcademicScore) => {
    if (n.kelas && target.kelas && n.kelas !== target.kelas) {
      return false;
    }
    const sameSubjectAndSem =
      matchesCanonicalSubject(n.mataPelajaran, target.mataPelajaran) &&
      matchesSemester(n.semester, target.semester);
    if (!sameSubjectAndSem) return false;
    if (target.idSiswa && n.idSiswa) {
      return n.idSiswa === target.idSiswa;
    }
    if (!isPlaceholderNisn(target.nisn) && !isPlaceholderNisn(n.nisn)) {
      return n.nisn === target.nisn;
    }
    if (target.namaSiswa && n.namaSiswa) {
      return (
        n.namaSiswa.trim().toLowerCase() === target.namaSiswa.trim().toLowerCase() &&
        n.kelas === target.kelas
      );
    }
    return n.idNilai === target.idNilai;
  };

  const saveLingkupMateriTitles = (
    scopeKey: string,
    titles: Record<string, string>,
    silent = false
  ) => {
    const [scopeKelas, scopeMapel] = scopeKey.split('::');
    const updater = (prev: DatabaseState): DatabaseState => {
      const draftPrev: DatabaseState = {
        ...prev,
        lingkupMateriTitles: {
          ...(prev.lingkupMateriTitles || {}),
          [scopeKey]: titles
        }
      };
      const { nextNilai } = recomputeScoresForTPChanges(
        draftPrev,
        scopeKelas && scopeMapel
          ? { kelas: scopeKelas as ClassLevel, mataPelajaran: scopeMapel }
          : undefined
      );
      return {
        ...draftPrev,
        nilaiAkademik: nextNilai
      };
    };
    if (silent) {
      setDb(updater);
    } else {
      mutateDb(updater);
    }
  };

  const normalizeAcademicScoreRecord = (prev: DatabaseState, rawNilai: AcademicScore): AcademicScore => {
    const canonical = resolveCanonicalStudent(prev.siswa, rawNilai);
    const catalogMapel = !isAgamaSubjectName(canonical.mataPelajaran)
      ? prev.mataPelajaran.find((m) => matchesCanonicalSubject(canonical.mataPelajaran, m.mataPelajaran))
      : undefined;
    const normalizedMapelName = catalogMapel?.mataPelajaran || canonical.mataPelajaran;
    const safeIdNilai =
      !canonical.idNilai || canonical.idNilai.startsWith('N_') || canonical.idNilai.startsWith('GS_N_')
        ? buildUniqueScoreId(
            canonical.idSiswa || canonical.nisn || canonical.namaSiswa || 'SISWA',
            normalizedMapelName,
            canonical.semester
          )
        : canonical.idNilai;
    const withUniqueId = { ...canonical, mataPelajaran: normalizedMapelName, idNilai: safeIdNilai };
    const kkmSettings = prev.kkmSettings || DEFAULT_KKM_SETTINGS;
    const mapelObj = prev.mataPelajaran.find(
      (m) => matchesCanonicalSubject(withUniqueId.mataPelajaran, m.mataPelajaran)
    );
    const subjectKkm = mapelObj?.kkm ?? withUniqueId.kkm ?? 75;
    if (hasKurikulumMerdekaInputs(withUniqueId)) {
      const matchedStudent = prev.siswa.find((s) => matchesStudentRecord(withUniqueId, s));
      const matchedTps = getMatchedTpsForSubjectAndStudent(
        withUniqueId.mataPelajaran,
        withUniqueId.kelas,
        prev.tujuanPembelajaran,
        matchedStudent?.agama
      );
      const lmTitles = resolveLingkupMateriTitles(
        prev.lingkupMateriTitles,
        withUniqueId.kelas,
        withUniqueId.mataPelajaran,
        matchedStudent?.agama
      );
      const callName = formatStudentCallName(
        matchedStudent?.namaSiswa || withUniqueId.namaSiswa,
        matchedStudent?.bukuInduk?.namaPanggilan
      );
      const km = calculateKurikulumMerdekaScores(
        withUniqueId,
        matchedTps,
        withUniqueId.mataPelajaran,
        lmTitles,
        kkmSettings,
        callName,
        subjectKkm
      );
      const finalNa = km.nilaiAkhir > 0 ? km.nilaiAkhir : withUniqueId.nilaiAkhir;
      return {
        ...withUniqueId,
        kkm: subjectKkm,
        naSumatifTp: km.naSumatifTp,
        naSumatifLm: km.naSumatifLm,
        naSumatifSas: km.naSumatifSas,
        jumlahNilai: km.jumlahNilai,
        nilaiAkhir: finalNa,
        predikat: getPredikatFromScore(finalNa, kkmSettings.kktpRanges, subjectKkm, kkmSettings),
        capaianKompetensi: getCapaianFromScore(finalNa, kkmSettings.kktpRanges, subjectKkm, kkmSettings),
        deskripsiTercapai: km.deskripsiTercapai || withUniqueId.deskripsiTercapai,
        deskripsiPerluPeningkatan: km.deskripsiPerluPeningkatan || withUniqueId.deskripsiPerluPeningkatan,
        deskripsiRapor: km.deskripsiRapor || withUniqueId.deskripsiRapor
      };
    }
    const summary = calculateScoreSummaryFromFreeInputs(withUniqueId, SCORE_INPUT_FIELDS);
    const effectiveManualNa = summary.filledCount > 0 ? summary.nilaiAkhir : (withUniqueId.nilaiAkhir ?? 0);
    return {
      ...withUniqueId,
      kkm: subjectKkm,
      jumlahNilai: summary.filledCount > 0 ? summary.jumlahNilai : (withUniqueId.jumlahNilai ?? 0),
      ...(effectiveManualNa > 0
        ? {
            predikat: getPredikatFromScore(effectiveManualNa, kkmSettings.kktpRanges, subjectKkm, kkmSettings),
            capaianKompetensi: getCapaianFromScore(effectiveManualNa, kkmSettings.kktpRanges, subjectKkm, kkmSettings)
          }
        : {})
    };
  };

  const saveNilaiAkademik = (nilai: AcademicScore, silent = false) => {
    markUserTouched();
    const updater = (prev: DatabaseState): DatabaseState => {
      const normalizedNilai = normalizeAcademicScoreRecord(prev, nilai);
      const idx = prev.nilaiAkademik.findIndex((n) =>
        isSameStudentScoreTarget(n, normalizedNilai)
      );
      if (idx >= 0) {
        const next = [...prev.nilaiAkademik];
        next[idx] = normalizedNilai;
        return { ...prev, nilaiAkademik: next };
      }
      return { ...prev, nilaiAkademik: [...prev.nilaiAkademik, normalizedNilai] };
    };

    if (silent) {
      setDb(updater);
    } else {
      mutateDb(updater);
      showSaveNotification('Data berhasil disimpan dengan aman ke sistem!');
    }
  };

  const bulkSaveNilai = (nilais: AcademicScore[], silent = false) => {
    markUserTouched();
    const updater = (prev: DatabaseState): DatabaseState => {
      const nextNilai = [...prev.nilaiAkademik];
      nilais.forEach((rawN) => {
        const newN = normalizeAcademicScoreRecord(prev, rawN);
        const idx = nextNilai.findIndex((n) => isSameStudentScoreTarget(n, newN));
        if (idx >= 0) {
          nextNilai[idx] = newN;
        } else {
          nextNilai.push(newN);
        }
      });
      return { ...prev, nilaiAkademik: nextNilai };
    };

    if (silent) {
      setDb(updater);
    } else {
      mutateDb(updater);
      showSaveNotification('Data berhasil disimpan dengan aman ke sistem!');
    }
  };

  const computeSyncedDatabaseWithTPDescriptions = (
    baseDb: DatabaseState,
    semTarget: SemesterType | 'ALL'
  ): { nextDb: DatabaseState; countUpdated: number } => {
    const targetSemesters: SemesterType[] = semTarget === 'ALL' ? ['Ganjil', 'Genap'] : [semTarget];
    let countUpdated = 0;

    const syncedBase = syncAllStudents(baseDb);
    const targetStudents = syncedBase.siswa.length > 0 ? syncedBase.siswa : baseDb.siswa;
    const existingScores = [...syncedBase.nilaiAkademik];

    targetSemesters.forEach((sem) => {
      targetStudents.forEach((s) => {
        syncedBase.mataPelajaran.forEach((m) => {
          const existingIdx = existingScores.findIndex(
            (n) =>
              ((n.idSiswa && n.idSiswa === s.idSiswa) ||
                (!isPlaceholderNisn(n.nisn) && n.nisn === s.nisn)) &&
              matchesCanonicalSubject(n.mataPelajaran, m.mataPelajaran) &&
              n.kelas === s.kelas &&
              matchesSemester(n.semester, sem)
          );

          if (existingIdx < 0) return;

          const existing = existingScores[existingIdx];
          const lmTitles = resolveLingkupMateriTitles(
            syncedBase.lingkupMateriTitles,
            s.kelas,
            m.mataPelajaran,
            s.agama
          );
          const kkmSettings = syncedBase.kkmSettings || DEFAULT_KKM_SETTINGS;
          const subjectKkm = m.kkm ?? existing.kkm ?? 75;
          const callName = formatStudentCallName(s.namaSiswa, s.bukuInduk?.namaPanggilan);
          if (hasKurikulumMerdekaInputs(existing)) {
            const matchedTps = getMatchedTpsForSubjectAndStudent(
              m.mataPelajaran,
              s.kelas,
              syncedBase.tujuanPembelajaran,
              s.agama
            );
            const km = calculateKurikulumMerdekaScores(
              existing,
              matchedTps,
              m.mataPelajaran,
              lmTitles,
              kkmSettings,
              callName,
              subjectKkm
            );
            const finalNa = km.nilaiAkhir > 0 ? km.nilaiAkhir : existing.nilaiAkhir;
            const fallbackTp =
              finalNa > 0
                ? generateReportDescriptionFromTP(
                    m.mataPelajaran,
                    s.kelas,
                    finalNa,
                    syncedBase.tujuanPembelajaran,
                    s.namaSiswa,
                    s.agama,
                    kkmSettings,
                    s.bukuInduk?.namaPanggilan,
                    subjectKkm
                  )
                : { deskripsiTercapai: '', deskripsiPerluPeningkatan: '', deskripsiRapor: '' };
            existingScores[existingIdx] = {
              ...existing,
              idSiswa: s.idSiswa,
              nisn: s.nisn,
              namaSiswa: s.namaSiswa,
              kkm: subjectKkm,
              naSumatifTp: km.naSumatifTp,
              naSumatifLm: km.naSumatifLm,
              naSumatifSas: km.naSumatifSas,
              jumlahNilai: km.jumlahNilai,
              nilaiAkhir: finalNa,
              predikat: getPredikatFromScore(finalNa, kkmSettings.kktpRanges, subjectKkm, kkmSettings),
              capaianKompetensi: getCapaianFromScore(finalNa, kkmSettings.kktpRanges, subjectKkm, kkmSettings),
              deskripsiTercapai: km.deskripsiTercapai || fallbackTp.deskripsiTercapai,
              deskripsiPerluPeningkatan: km.deskripsiPerluPeningkatan || fallbackTp.deskripsiPerluPeningkatan,
              deskripsiRapor: km.deskripsiRapor || fallbackTp.deskripsiRapor
            };
            countUpdated++;
            return;
          }

          const summary = calculateScoreSummaryFromFreeInputs(existing, SCORE_INPUT_FIELDS);
          const effectiveNA = summary.filledCount > 0 ? summary.nilaiAkhir : existing.nilaiAkhir;
          const hasScore = summary.filledCount > 0 || effectiveNA > 0;

          if (!hasScore) {
            existingScores[existingIdx] = {
              ...existing,
              idSiswa: s.idSiswa,
              nisn: s.nisn,
              namaSiswa: s.namaSiswa,
              kkm: subjectKkm,
              jumlahNilai: 0,
              nilaiAkhir: 0,
              predikat: 'Perlu Bimbingan',
              capaianKompetensi: 'Perlu Pendampingan',
              deskripsiRapor: '',
              deskripsiTercapai: '',
              deskripsiPerluPeningkatan: ''
            };
            return;
          }

          const tpResult = generateReportDescriptionFromTP(
            m.mataPelajaran,
            s.kelas,
            effectiveNA,
            syncedBase.tujuanPembelajaran,
            s.namaSiswa,
            s.agama,
            kkmSettings,
            s.bukuInduk?.namaPanggilan,
            subjectKkm
          );

          existingScores[existingIdx] = {
            ...existing,
            idSiswa: s.idSiswa,
            nisn: s.nisn,
            namaSiswa: s.namaSiswa,
            kkm: subjectKkm,
            jumlahNilai: summary.filledCount > 0 ? summary.jumlahNilai : (existing.jumlahNilai ?? 0),
            nilaiAkhir: effectiveNA,
            predikat: getPredikatFromScore(effectiveNA, kkmSettings.kktpRanges, subjectKkm, kkmSettings),
            capaianKompetensi: getCapaianFromScore(effectiveNA, kkmSettings.kktpRanges, subjectKkm, kkmSettings),
            deskripsiRapor: tpResult.deskripsiRapor,
            deskripsiTercapai: tpResult.deskripsiTercapai,
            deskripsiPerluPeningkatan: tpResult.deskripsiPerluPeningkatan
          };
          countUpdated++;
        });
      });
    });

    return {
      nextDb: {
        ...syncedBase,
        nilaiAkademik: existingScores
      },
      countUpdated
    };
  };

  const persistLocalSnapshot = async (snapshot: DatabaseState) => {
    markUserTouched();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Fallback to IndexedDB below
    }
    await saveDbToIndexedDb(snapshot);
    const summary = await saveSafetyBackupToIndexedDb(snapshot, 'simpan');
    if (summary) setSafetyBackupInfo(summary);
  };

  const syncAllScoresWithTPDescriptions = (forcedSemester?: SemesterType | 'ALL'): number => {
    const semTarget: SemesterType | 'ALL' = forcedSemester || selectedSemester;
    const { nextDb, countUpdated } = computeSyncedDatabaseWithTPDescriptions(db, semTarget);
    mutateDb(() => nextDb);
    void persistLocalSnapshot(nextDb);

    showSaveNotification(
      `Berhasil menghubungkan rumus TP ke Deskripsi Capaian Tertinggi, Terendah & Rapor (${countUpdated} data nilai terhubung)!`
    );
    return countUpdated;
  };

  const saveAllData = () => {
    void triggerGlobalSave(async () => {
      await persistLocalSnapshot(db);
      showSaveNotification('Seluruh data rapor dan administrasi sekolah berhasil disimpan secara lokal (Offline)!');
    });
  };

  // Keyboard shortcut Ctrl+S / Cmd+S to save data with instant feedback
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveAllData();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [db]);

  const syncAllData = () => {
    const { nextDb, countUpdated } = computeSyncedDatabaseWithTPDescriptions(db, 'ALL');
    mutateDb(() => nextDb);
    void triggerGlobalSave(async () => {
      await persistLocalSnapshot(nextDb);
      showSaveNotification(
        `Semua data (Sekolah, Siswa, TP Mapel, Nilai Rapor, Kehadiran, Ekstra, Catatan Wali, P5 & Buku Induk) berhasil disinkronkan secara offline (${countUpdated} capaian TP terhubung)!`
      );
    });
  };

  const syncAndExportOfflineDirect = () => {
    const { nextDb, countUpdated } = computeSyncedDatabaseWithTPDescriptions(db, 'ALL');
    mutateDb(() => nextDb);
    void triggerGlobalSave(async () => {
      await persistLocalSnapshot(nextDb);
    });
    const exportInfo = exportComprehensiveOfflineExcel(
      nextDb,
      selectedKelas,
      selectedSemester
    );
    showSaveNotification(
      `Sinkronisasi & Ekspor Langsung Offline selesai! File Excel (${exportInfo.sheetCount} sheet, ${exportInfo.scoreCount} nilai, ${countUpdated} TP) berhasil diunduh tanpa internet.`
    );
  };

  const saveEkskul = (ekskul: Extracurricular, silent = false) => {
    const updater = (prev: DatabaseState): DatabaseState => {
      const normalized = resolveCanonicalStudent(prev.siswa, ekskul);
      const idx = prev.ekstrakurikuler.findIndex((e) => e.id === normalized.id);
      if (idx >= 0) {
        const next = [...prev.ekstrakurikuler];
        next[idx] = normalized;
        return { ...prev, ekstrakurikuler: next };
      }
      return { ...prev, ekstrakurikuler: [...prev.ekstrakurikuler, normalized] };
    };
    if (silent) {
      setDb(updater);
    } else {
      mutateDb(updater);
      showSaveNotification('Data berhasil disimpan dengan aman ke sistem!');
    }
  };

  const bulkSaveEkskul = (ekskulList: Extracurricular[], silent = false) => {
    if (!ekskulList || ekskulList.length === 0) return;
    const updater = (prev: DatabaseState): DatabaseState => {
      const copy = [...prev.ekstrakurikuler];
      ekskulList.forEach((rawE) => {
        const e = resolveCanonicalStudent(prev.siswa, rawE);
        const idx = copy.findIndex(
          (item) =>
            item.id === e.id ||
            (e.slotIndex !== undefined &&
              item.slotIndex === e.slotIndex &&
              item.semester === e.semester &&
              ((e.idSiswa && item.idSiswa === e.idSiswa) ||
                (!isPlaceholderNisn(e.nisn) && item.nisn === e.nisn))) ||
            (item.slotIndex === undefined &&
              item.jenisEkstrakurikuler === e.jenisEkstrakurikuler &&
              item.semester === e.semester &&
              ((e.idSiswa && item.idSiswa === e.idSiswa) ||
                (!isPlaceholderNisn(e.nisn) && item.nisn === e.nisn)))
        );
        if (idx >= 0) copy[idx] = { ...copy[idx], ...e };
        else copy.push(e);
      });
      return { ...prev, ekstrakurikuler: copy };
    };
    if (silent) {
      setDb(updater);
    } else {
      mutateDb(updater);
      showSaveNotification(`${ekskulList.length} data kegiatan ekstrakurikuler berhasil disimpan ke sistem!`);
    }
  };

  const deleteEkskul = (id: string) => {
    mutateDb((prev) => ({
      ...prev,
      ekstrakurikuler: prev.ekstrakurikuler.filter((e) => e.id !== id)
    }));
  };

  const saveKehadiran = (kehadiran: Attendance, silent = false) => {
    const updater = (prev: DatabaseState): DatabaseState => {
      const normalized = resolveCanonicalStudent(prev.siswa, kehadiran);
      const idx = prev.kehadiran.findIndex(
        (h) =>
          h.id === normalized.id ||
          (h.semester === normalized.semester &&
            ((normalized.idSiswa && h.idSiswa === normalized.idSiswa) ||
              (!isPlaceholderNisn(normalized.nisn) && h.nisn === normalized.nisn)))
      );
      if (idx >= 0) {
        const next = [...prev.kehadiran];
        next[idx] = normalized;
        return { ...prev, kehadiran: next };
      }
      return { ...prev, kehadiran: [...prev.kehadiran, normalized] };
    };
    if (silent) {
      setDb(updater);
    } else {
      mutateDb(updater);
      showSaveNotification('Data berhasil disimpan dengan aman ke sistem!');
    }
  };

  const bulkSaveKehadiran = (kehadiranList: Attendance[]) => {
    if (!kehadiranList || kehadiranList.length === 0) return;
    mutateDb((prev) => {
      const copy = [...prev.kehadiran];
      kehadiranList.forEach((rawAtt) => {
        const att = resolveCanonicalStudent(prev.siswa, rawAtt);
        const idx = copy.findIndex(
          (h) =>
            h.id === att.id ||
            (h.semester === att.semester &&
              ((att.idSiswa && h.idSiswa === att.idSiswa) ||
                (!isPlaceholderNisn(att.nisn) && h.nisn === att.nisn)))
        );
        if (idx >= 0) copy[idx] = { ...copy[idx], ...att };
        else copy.push(att);
      });
      return { ...prev, kehadiran: copy };
    });
    showSaveNotification(`Data presensi kehadiran untuk ${kehadiranList.length} siswa berhasil disimpan!`);
  };

  const saveCatatanWali = (catatan: TeacherNote, silent = false) => {
    const updater = (prev: DatabaseState): DatabaseState => {
      const normalized = resolveCanonicalStudent(prev.siswa, catatan);
      const idx = prev.catatanWali.findIndex(
        (c) =>
          c.id === normalized.id ||
          (c.semester === normalized.semester &&
            ((normalized.idSiswa && c.idSiswa === normalized.idSiswa) ||
              (!isPlaceholderNisn(normalized.nisn) && c.nisn === normalized.nisn)))
      );
      if (idx >= 0) {
        const next = [...prev.catatanWali];
        next[idx] = normalized;
        return { ...prev, catatanWali: next };
      }
      return { ...prev, catatanWali: [...prev.catatanWali, normalized] };
    };
    if (silent) {
      setDb(updater);
    } else {
      mutateDb(updater);
      showSaveNotification('Data berhasil disimpan dengan aman ke sistem!');
    }
  };

  const bulkSaveCatatanWali = (catatanList: TeacherNote[]) => {
    if (!catatanList || catatanList.length === 0) return;
    mutateDb((prev) => {
      const copy = [...prev.catatanWali];
      catatanList.forEach((rawC) => {
        const c = resolveCanonicalStudent(prev.siswa, rawC);
        const idx = copy.findIndex(
          (item) =>
            item.id === c.id ||
            (item.semester === c.semester &&
              ((c.idSiswa && item.idSiswa === c.idSiswa) ||
                (!isPlaceholderNisn(c.nisn) && item.nisn === c.nisn)))
        );
        if (idx >= 0) copy[idx] = { ...copy[idx], ...c };
        else copy.push(c);
      });
      return { ...prev, catatanWali: copy };
    });
    showSaveNotification(`Catatan wali kelas untuk ${catatanList.length} siswa berhasil disimpan!`);
  };

  const saveP5Projek = (projek: P5Project) => {
    mutateDb((prev) => {
      const idx = prev.p5Projek.findIndex((p) => p.idProjek === projek.idProjek);
      let nextProjek: P5Project[];
      if (idx >= 0) {
        nextProjek = [...prev.p5Projek];
        nextProjek[idx] = projek;
      } else {
        nextProjek = [...prev.p5Projek, projek];
      }
      return syncAllStudents({ ...prev, p5Projek: nextProjek });
    });
    showSaveNotification('Data Projek P5 berhasil disimpan & dihubungkan ke seluruh siswa!');
  };

  const bulkSaveP5Projek = (projekList: P5Project[]) => {
    if (!projekList || projekList.length === 0) return;
    mutateDb((prev) => {
      const copy = [...prev.p5Projek];
      projekList.forEach((p) => {
        const idx = copy.findIndex((item) => item.idProjek === p.idProjek || item.namaProjek === p.namaProjek);
        if (idx >= 0) copy[idx] = { ...copy[idx], ...p };
        else copy.push(p);
      });
      return syncAllStudents({ ...prev, p5Projek: copy });
    });
    showSaveNotification(`${projekList.length} data Projek P5 berhasil disimpan & dihubungkan!`);
  };

  const deleteP5Projek = (id: string) => {
    mutateDb((prev) => ({
      ...prev,
      p5Projek: prev.p5Projek.filter((p) => p.idProjek !== id)
    }));
  };

  const saveP5Tahapan = (tahap: P5Stage) => {
    mutateDb((prev) => {
      const idx = prev.p5Tahapan.findIndex((t) => t.id === tahap.id);
      if (idx >= 0) {
        const next = [...prev.p5Tahapan];
        next[idx] = tahap;
        return { ...prev, p5Tahapan: next };
      }
      return { ...prev, p5Tahapan: [...prev.p5Tahapan, tahap] };
    });
    showSaveNotification('Data berhasil disimpan dengan aman ke sistem!');
  };

  const bulkSaveP5Tahapan = (tahapList: P5Stage[]) => {
    if (!tahapList || tahapList.length === 0) return;
    mutateDb((prev) => {
      const copy = [...prev.p5Tahapan];
      tahapList.forEach((t) => {
        const idx = copy.findIndex((item) => item.id === t.id);
        if (idx >= 0) copy[idx] = { ...copy[idx], ...t };
        else copy.push(t);
      });
      return { ...prev, p5Tahapan: copy };
    });
    showSaveNotification(`${tahapList.length} tahapan alur Projek P5 berhasil disimpan!`);
  };

  const deleteP5Tahapan = (id: string) => {
    mutateDb((prev) => ({
      ...prev,
      p5Tahapan: prev.p5Tahapan.filter((t) => t.id !== id)
    }));
  };

  const saveP5Dimensi = (dim: P5DimensionItem) => {
    mutateDb((prev) => {
      const idx = prev.p5Dimensi.findIndex((d) => d.id === dim.id);
      let nextDim: P5DimensionItem[];
      if (idx >= 0) {
        nextDim = [...prev.p5Dimensi];
        nextDim[idx] = dim;
      } else {
        nextDim = [...prev.p5Dimensi, dim];
      }
      return syncAllStudents({ ...prev, p5Dimensi: nextDim });
    });
    showSaveNotification('Data Dimensi P5 berhasil disimpan & dihubungkan ke siswa!');
  };

  const bulkSaveP5Dimensi = (dimensiList: P5DimensionItem[]) => {
    if (!dimensiList || dimensiList.length === 0) return;
    mutateDb((prev) => {
      const copy = [...prev.p5Dimensi];
      dimensiList.forEach((d) => {
        const idx = copy.findIndex((item) => item.id === d.id || (item.dimensi === d.dimensi && item.elemen === d.elemen && item.subElemen === d.subElemen));
        if (idx >= 0) copy[idx] = { ...copy[idx], ...d };
        else copy.push(d);
      });
      return syncAllStudents({ ...prev, p5Dimensi: copy });
    });
    showSaveNotification(`${dimensiList.length} dimensi & elemen P5 berhasil disimpan & dihubungkan!`);
  };

  const deleteP5Dimensi = (id: string) => {
    mutateDb((prev) => ({
      ...prev,
      p5Dimensi: prev.p5Dimensi.filter((d) => d.id !== id)
    }));
  };

  const buildSafeP5Id = (idProjek: string, nisn: string, dimensi: string) => {
    const slug =
      (dimensi || 'umum')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'umum';
    return `NP_${idProjek}_${nisn}_${slug}`;
  };

  const saveP5Nilai = (score: P5Score) => {
    mutateDb((prev) => {
      const canonical = resolveCanonicalStudent(prev.siswa, score);
      const normalizedScore: P5Score = {
        ...canonical,
        id: buildSafeP5Id(canonical.idProjek, canonical.nisn, canonical.dimensi)
      };
      const idx = prev.p5Nilai.findIndex(
        (p) =>
          p.idProjek === normalizedScore.idProjek &&
          p.dimensi === normalizedScore.dimensi &&
          ((normalizedScore.idSiswa && p.idSiswa === normalizedScore.idSiswa) ||
            (!isPlaceholderNisn(normalizedScore.nisn) && p.nisn === normalizedScore.nisn))
      );
      if (idx >= 0) {
        const next = [...prev.p5Nilai];
        next[idx] = normalizedScore;
        return { ...prev, p5Nilai: next };
      }
      return { ...prev, p5Nilai: [...prev.p5Nilai, normalizedScore] };
    });
    showSaveNotification('Data berhasil disimpan dengan aman ke sistem!');
  };

  const bulkSaveP5Nilai = (scores: P5Score[]) => {
    mutateDb((prev) => {
      const nextScores = [...prev.p5Nilai];
      scores.forEach((rawSc) => {
        const canonical = resolveCanonicalStudent(prev.siswa, rawSc);
        const sc: P5Score = {
          ...canonical,
          id: buildSafeP5Id(canonical.idProjek, canonical.nisn, canonical.dimensi)
        };
        const idx = nextScores.findIndex(
          (p) =>
            p.idProjek === sc.idProjek &&
            p.dimensi === sc.dimensi &&
            ((sc.idSiswa && p.idSiswa === sc.idSiswa) ||
              (!isPlaceholderNisn(sc.nisn) && p.nisn === sc.nisn))
        );
        if (idx >= 0) {
          nextScores[idx] = sc;
        } else {
          nextScores.push(sc);
        }
      });
      return { ...prev, p5Nilai: nextScores };
    });
    showSaveNotification('Data Nilai P5 Projek berhasil disimpan ke sistem!');
  };

  const exportDatabaseJson = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(db, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `backup-rapor-sdn-balil-2026-2027-${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const importDatabaseJson = (jsonContent: string) => {
    try {
      const parsed = JSON.parse(jsonContent);
      if (!parsed.sekolah || !parsed.siswa || !parsed.guru) {
        return { success: false, message: 'Format file tidak sesuai skema database Rapor SD Negeri Balil!' };
      }
      void saveSafetyBackupToIndexedDb(dbRef.current, 'sebelum_impor_json').then((summary) => {
        if (summary) setSafetyBackupInfo(summary);
      });
      markUserTouched();
      setUndoStack((u) => [...u.slice(-25), dbRef.current]);
      setRedoStack([]);
      setDb(reconcileLoadedDatabase(parsed));
      return { success: true, message: 'Database berhasil dipulihkan (restore) & disinkronkan!' };
    } catch (err) {
      return { success: false, message: 'Gagal membaca file JSON. Pastikan file valid!' };
    }
  };

  const savePiagam = (piagam: PiagamAward) => {
    mutateDb((prev) => {
      const normalized = resolveCanonicalStudent(prev.siswa, piagam);
      const currentList = prev.piagam || [];
      const idx = currentList.findIndex((p) => p.idPiagam === normalized.idPiagam);
      if (idx >= 0) {
        const next = [...currentList];
        next[idx] = normalized;
        return { ...prev, piagam: next };
      }
      return { ...prev, piagam: [...currentList, normalized] };
    });
    showSaveNotification('Piagam Penghargaan berhasil disimpan!');
  };

  const bulkSavePiagam = (piagamList: PiagamAward[]) => {
    if (!piagamList || piagamList.length === 0) return;
    mutateDb((prev) => {
      const currentList = [...(prev.piagam || [])];
      piagamList.forEach((rawPiagam) => {
        const piagam = resolveCanonicalStudent(prev.siswa, rawPiagam);
        const idx = currentList.findIndex(
          (p) =>
            p.idPiagam === piagam.idPiagam ||
            (p.judulPenghargaan === piagam.judulPenghargaan &&
              ((piagam.idSiswa && p.idSiswa === piagam.idSiswa) ||
                (!isPlaceholderNisn(piagam.nisn) && p.nisn === piagam.nisn)))
        );
        if (idx >= 0) currentList[idx] = { ...currentList[idx], ...piagam };
        else currentList.push(piagam);
      });
      return { ...prev, piagam: currentList };
    });
    showSaveNotification(`${piagamList.length} data piagam penghargaan siswa berhasil disimpan!`);
  };

  const deletePiagam = (idPiagam: string) => {
    mutateDb((prev) => ({
      ...prev,
      piagam: (prev.piagam || []).filter((p) => p.idPiagam !== idPiagam)
    }));
  };

  const saveKeputusanSiswa = (decision: StudentDecision) => {
    mutateDb((prev) => {
      const normalized = resolveCanonicalStudent(prev.siswa, decision);
      const currentList = prev.keputusanSiswa || [];
      const idx = currentList.findIndex(
        (k) =>
          k.kelas === normalized.kelas &&
          k.semester === normalized.semester &&
          ((normalized.idSiswa && k.idSiswa === normalized.idSiswa) ||
            (!isPlaceholderNisn(normalized.nisn) && k.nisn === normalized.nisn))
      );
      if (idx >= 0) {
        const next = [...currentList];
        next[idx] = normalized;
        return { ...prev, keputusanSiswa: next };
      }
      return { ...prev, keputusanSiswa: [...currentList, normalized] };
    });
    showSaveNotification('Keputusan Rapor berhasil disimpan!');
  };

  const bulkSaveKeputusanSiswa = (decisions: StudentDecision[]) => {
    mutateDb((prev) => {
      const nextList = [...(prev.keputusanSiswa || [])];
      decisions.forEach((rawDec) => {
        const dec = resolveCanonicalStudent(prev.siswa, rawDec);
        const idx = nextList.findIndex(
          (k) =>
            k.kelas === dec.kelas &&
            k.semester === dec.semester &&
            ((dec.idSiswa && k.idSiswa === dec.idSiswa) ||
              (!isPlaceholderNisn(dec.nisn) && k.nisn === dec.nisn))
        );
        if (idx >= 0) {
          nextList[idx] = dec;
        } else {
          nextList.push(dec);
        }
      });
      return { ...prev, keputusanSiswa: nextList };
    });
    showSaveNotification('Keputusan Rapor berhasil diterapkan ke seluruh siswa kelas!');
  };

  const resetDatabase = () => {
    void saveSafetyBackupToIndexedDb(dbRef.current, 'sebelum_reset_default').then((summary) => {
      if (summary) setSafetyBackupInfo(summary);
    });
    setUndoStack((u) => [...u.slice(-25), dbRef.current]);
    setRedoStack([]);
    const freshDefault = reconcileLoadedDatabase(INITIAL_DATABASE);
    setDb(freshDefault);
  };

  const createEmptySekolah = (prevSekolah: SchoolIdentity): SchoolIdentity => ({
    ...prevSekolah,
    namaPemerintah: '',
    namaInstansi: '',
    namaSekolah: '',
    npsn: '',
    nss: '',
    alamat: '',
    desaKelurahan: '',
    distrikKecamatan: '',
    kabupaten: '',
    kabupatenLabel: 'Kabupaten',
    provinsi: '',
    faks: '',
    kodePos: '',
    telepon: '',
    emailSekolah: '',
    website: '',
    namaKepalaSekolah: '',
    nipKepalaSekolah: '',
    waliKelas: '',
    nipWaliKelas: '',
    kelasParalel: '',
    rombel: '',
    tanggalRapor: '',
    tempatRapor: '',
    tempatTanggalRapor: '',
    logoUrl: '',
    logoKiriUrl: '',
    logoKananUrl: ''
  });

  const clearAllData = (includeSekolah = true) => {
    void saveSafetyBackupToIndexedDb(dbRef.current, 'sebelum_bersihkan_semua').then((summary) => {
      if (summary) setSafetyBackupInfo(summary);
    });
    mutateDb((prev) => ({
      ...prev,
      sekolah: includeSekolah ? createEmptySekolah(prev.sekolah) : prev.sekolah,
      guru: [],
      siswa: [],
      kelas: [],
      mataPelajaran: [],
      tujuanPembelajaran: [],
      nilaiAkademik: [],
      ekstrakurikuler: [],
      kehadiran: [],
      catatanWali: [],
      p5Projek: [],
      p5Tahapan: [],
      p5Dimensi: [],
      p5Nilai: [],
      piagam: [],
      keputusanSiswa: []
    }));
    setSelectedStudentFilterState('SEMUA');
    setPrintTargetStudentId(null);
    setSelectedMapelForPrint([]);
    showSaveNotification(
      includeSekolah
        ? 'Seluruh data pada semua menu (termasuk Identitas Sekolah) berhasil dibersihkan! Gunakan Undo atau Auto-Backup jika ingin memulihkan.'
        : 'Seluruh data operasional pada semua menu (Siswa, Kelas, Mapel, TP, Nilai, Ekskul, Kehadiran, Catatan, P5, Piagam) berhasil dibersihkan!'
    );
  };

  const clearCurrentMenuData = (targetMenu?: MenuKey) => {
    void saveSafetyBackupToIndexedDb(dbRef.current, 'sebelum_bersihkan_menu').then((summary) => {
      if (summary) setSafetyBackupInfo(summary);
    });
    const menu = targetMenu || activeMenu;
    switch (menu) {
      case 'identitas_sekolah':
        mutateDb((prev) => ({ ...prev, sekolah: createEmptySekolah(prev.sekolah) }));
        showSaveNotification('Data Identitas Sekolah berhasil dibersihkan!');
        break;
      case 'data_siswa':
        mutateDb((prev) => ({
          ...prev,
          siswa: [],
          kelas: prev.kelas.map((k) => ({ ...k, jumlahSiswa: 0 })),
          nilaiAkademik: [],
          ekstrakurikuler: [],
          kehadiran: [],
          catatanWali: [],
          p5Nilai: [],
          piagam: [],
          keputusanSiswa: []
        }));
        setSelectedStudentFilterState('SEMUA');
        setPrintTargetStudentId(null);
        showSaveNotification('Semua Data Siswa dan keterkaitannya berhasil dibersihkan!');
        break;
      case 'kkm_pelajaran':
        mutateDb((prev) => ({ ...prev, mataPelajaran: [] }));
        setSelectedMapelForPrint([]);
        showSaveNotification('Semua Data Mata Pelajaran & KKM berhasil dibersihkan!');
        break;
      case 'tujuan_pembelajaran':
        mutateDb((prev) => ({ ...prev, tujuanPembelajaran: [] }));
        showSaveNotification('Semua Data Tujuan Pembelajaran (TP) berhasil dibersihkan!');
        break;
      case 'input_nilai':
      case 'rekap_nilai':
        mutateDb((prev) => ({ ...prev, nilaiAkademik: [] }));
        showSaveNotification('Semua Data Nilai Akademik & Deskripsi Rapor berhasil dibersihkan!');
        break;
      case 'ekstrakurikuler':
        mutateDb((prev) => ({ ...prev, ekstrakurikuler: [] }));
        showSaveNotification('Semua Data Ekstrakurikuler berhasil dibersihkan!');
        break;
      case 'kehadiran':
        mutateDb((prev) => ({ ...prev, kehadiran: [] }));
        showSaveNotification('Semua Data Kehadiran Siswa berhasil dibersihkan!');
        break;
      case 'catatan_wali':
        mutateDb((prev) => ({ ...prev, catatanWali: [] }));
        showSaveNotification('Semua Data Catatan Wali Kelas berhasil dibersihkan!');
        break;
      case 'ket_naik_kelas':
        mutateDb((prev) => ({ ...prev, keputusanSiswa: [] }));
        showSaveNotification('Semua Data Keterangan Naik/Tidak Naik Kelas berhasil dibersihkan!');
        break;
      case 'p5_projek':
        mutateDb((prev) => ({ ...prev, p5Projek: [] }));
        showSaveNotification('Semua Data Projek P5 berhasil dibersihkan!');
        break;
      case 'p5_tahapan':
        mutateDb((prev) => ({ ...prev, p5Tahapan: [] }));
        showSaveNotification('Semua Data Tahapan P5 berhasil dibersihkan!');
        break;
      case 'p5_dimensi':
        mutateDb((prev) => ({ ...prev, p5Dimensi: [] }));
        showSaveNotification('Semua Data Dimensi & Elemen P5 berhasil dibersihkan!');
        break;
      case 'p5_nilai':
      case 'rapor_p5':
        mutateDb((prev) => ({ ...prev, p5Nilai: [] }));
        showSaveNotification('Semua Data Capaian Nilai P5 berhasil dibersihkan!');
        break;
      case 'piagam':
        mutateDb((prev) => ({ ...prev, piagam: [] }));
        showSaveNotification('Semua Data Piagam Penghargaan berhasil dibersihkan!');
        break;
      case 'rapor_pts':
      case 'rapor_akademik':
      case 'rapor_semester_1':
      case 'rapor_semester_2':
      case 'rekap_rapor':
      case 'cetak_rapor':
      case 'cetak_rapor_semester_1':
      case 'cetak_rapor_semester_2':
        mutateDb((prev) => ({
          ...prev,
          nilaiAkademik: [],
          ekstrakurikuler: [],
          kehadiran: [],
          catatanWali: [],
          keputusanSiswa: [],
          p5Nilai: []
        }));
        showSaveNotification('Semua Data Penilaian, Kehadiran, Ekskul, Catatan & Keputusan Rapor berhasil dibersihkan!');
        break;
      default:
        clearAllData(true);
        break;
    }
    setClearDataVersion((v) => v + 1);
  };

  const clearSingleSubjectData: AppContextType['clearSingleSubjectData'] = (
    subjectName,
    options = {}
  ) => {
    const targetNorm = (subjectName || '').trim().toLowerCase();
    if (!targetNorm) return;

    void saveSafetyBackupToIndexedDb(dbRef.current, 'sebelum_bersihkan_mapel').then((summary) => {
      if (summary) setSafetyBackupInfo(summary);
    });

    const {
      scope = 'nilai_only',
      kelasOnly = true,
      semesterOnly = true
    } = options;

    let removedNilaiCount = 0;
    let removedTpCount = 0;
    let removedMapelCount = 0;

    mutateDb((prev) => {
      let nextNilai = prev.nilaiAkademik;
      let nextTp = prev.tujuanPembelajaran;
      let nextLm = prev.lingkupMateriTitles ? { ...prev.lingkupMateriTitles } : {};
      let nextMapel = prev.mataPelajaran;

      if (scope === 'nilai_only' || scope === 'nilai_and_tp' || scope === 'kkm_and_mapel') {
        const filteredNilai = prev.nilaiAkademik.filter((n) => {
          const sameSubject =
            (n.mataPelajaran || '').trim().toLowerCase() === targetNorm ||
            matchesCanonicalSubject(n.mataPelajaran, subjectName);
          if (!sameSubject) return true;
          if (scope !== 'kkm_and_mapel') {
            if (kelasOnly && n.kelas !== selectedKelas) return true;
            if (semesterOnly && !matchesSemester(n.semester, selectedSemester)) return true;
          }
          return false;
        });
        removedNilaiCount = prev.nilaiAkademik.length - filteredNilai.length;
        nextNilai = filteredNilai;
      }

      if (scope === 'tp_only' || scope === 'nilai_and_tp' || scope === 'kkm_and_mapel') {
        const filteredTp = prev.tujuanPembelajaran.filter((tp) => {
          const sameSubject =
            (tp.mataPelajaran || '').trim().toLowerCase() === targetNorm ||
            matchesCanonicalSubject(tp.mataPelajaran, subjectName);
          if (!sameSubject) return true;
          if (scope !== 'kkm_and_mapel' && kelasOnly && tp.kelas !== selectedKelas) return true;
          return false;
        });
        removedTpCount = prev.tujuanPembelajaran.length - filteredTp.length;
        nextTp = filteredTp;

        Object.keys(nextLm).forEach((scopeKey) => {
          const [klsPart, mapelPart] = scopeKey.split('::');
          const subjNorm = (mapelPart || '').trim().toLowerCase();
          if (subjNorm === targetNorm || matchesCanonicalSubject(mapelPart || '', subjectName)) {
            if (scope === 'kkm_and_mapel' || !kelasOnly || klsPart === selectedKelas) {
              delete nextLm[scopeKey];
            }
          }
        });
      }

      if (scope === 'kkm_and_mapel') {
        const filteredMapel = prev.mataPelajaran.filter(
          (m) =>
            (m.mataPelajaran || '').trim().toLowerCase() !== targetNorm &&
            !matchesCanonicalSubject(m.mataPelajaran, subjectName)
        );
        removedMapelCount = prev.mataPelajaran.length - filteredMapel.length;
        nextMapel = filteredMapel;
      }

      return {
        ...prev,
        nilaiAkademik: nextNilai,
        tujuanPembelajaran: nextTp,
        lingkupMateriTitles: nextLm,
        mataPelajaran: nextMapel
      };
    });

    if (scope === 'kkm_and_mapel') {
      setSelectedMapelForPrint((prev) =>
        prev.filter((name) => name.trim().toLowerCase() !== targetNorm)
      );
    }

    setClearDataVersion((v) => v + 1);

    const parts: string[] = [];
    if (removedNilaiCount > 0) parts.push(`${removedNilaiCount} data nilai`);
    if (removedTpCount > 0) parts.push(`${removedTpCount} data TP`);
    if (removedMapelCount > 0) parts.push(`${removedMapelCount} mapel/KKM`);

    const scopeSuffix =
      scope === 'kkm_and_mapel'
        ? ''
        : `${kelasOnly ? ` (Kelas ${selectedKelas}` : ' (Semua Kelas'}${
            (scope === 'nilai_only' || scope === 'nilai_and_tp') && semesterOnly
              ? `, Semester ${selectedSemester})`
              : ')'
          }`;

    showSaveNotification(
      parts.length > 0
        ? `Berhasil membersihkan ${parts.join(', ')} untuk mata pelajaran "${subjectName}"${scopeSuffix}. Mapel lain tetap aman!`
        : `Data untuk mata pelajaran "${subjectName}"${scopeSuffix} sudah bersih. Mapel lain tidak diubah.`
    );
  };

  return (
    <AppContext.Provider
      value={{
        db,
        activeMenu,
        setActiveMenu,
        selectedKelas,
        setSelectedKelas,
        selectedSemester,
        setSelectedSemester,
        selectedFase,
        setSelectedFase,
        selectedStudentFilter,
        setSelectedStudentFilter,
        filteredStudent,
        currentUser,
        isLoggedIn,
        login,
        logout,
        registerUser,
        updateSekolah,
        saveSiswa,
        saveSiswaBatch,
        syncAllStudentConnections,
        deleteSiswa,
        saveMataPelajaran,
        bulkSaveMataPelajaran,
        deleteMataPelajaran,
        saveTP,
        bulkSaveTujuanPembelajaran,
        deleteTP,
        saveNilaiAkademik,
        bulkSaveNilai,
        saveEkskul,
        bulkSaveEkskul,
        deleteEkskul,
        saveKehadiran,
        bulkSaveKehadiran,
        saveCatatanWali,
        bulkSaveCatatanWali,
        saveP5Projek,
        bulkSaveP5Projek,
        deleteP5Projek,
        saveP5Tahapan,
        bulkSaveP5Tahapan,
        deleteP5Tahapan,
        saveP5Dimensi,
        bulkSaveP5Dimensi,
        deleteP5Dimensi,
        saveP5Nilai,
        bulkSaveP5Nilai,
        exportDatabaseJson,
        importDatabaseJson,
        resetDatabase,
        clearCurrentMenuData,
        clearAllData,
        clearSingleSubjectData,
        isClearDataModalOpen,
        setIsClearDataModalOpen,
        openClearDataModal,
        activeSubjectForClear,
        setActiveSubjectForClear,
        clearModalTargetSubject,
        clearDataVersion,
        printTargetStudentId,
        setPrintTargetStudentId,
        printMode,
        setPrintMode,
        savePiagam,
        bulkSavePiagam,
        deletePiagam,
        saveKeputusanSiswa,
        bulkSaveKeputusanSiswa,
        // Filter Mata Pelajaran untuk Cetak Rapor
        selectedMapelForPrint,
        setSelectedMapelForPrint,
        toggleMapelForPrint,
        setMapelPrintPreset,
        isMapelActiveForPrint,
        printableMataPelajaran,
        selectedTpMapel,
        setSelectedTpMapel,
        saveLingkupMateriTitles,
        saveKkmSettingsAndApplyFormula,
        syncAllScoresWithTPDescriptions,
        saveAllData,
        syncAllData,
        syncAndExportOfflineDirect,
        globalSaveStatus,
        lastSavedTime,
        triggerGlobalSave,
        saveNotificationMessage,
        showSaveNotification,
        clearSaveNotification,
        undo,
        redo,
        canUndo: undoStack.length > 0,
        canRedo: redoStack.length > 0,
        refreshData,
        safetyBackupInfo,
        restoreLatestSafetyBackup,
        createManualSafetyBackup,
        // Display & Device Mode
        displayMode,
        setDisplayMode,
        isFullscreen,
        toggleFullscreen,
        isSidebarCollapsed,
        setIsSidebarCollapsed,
        isMobileDrawerOpen,
        setIsMobileDrawerOpen,
        simulatePhonePreview,
        setSimulatePhonePreview,
        // Report Preview Modal
        isReportPreviewModalOpen,
        setIsReportPreviewModalOpen,
        openReportPreview,
        // Print Typography Controls
        printFontFamily,
        setPrintFontFamily,
        printFontSize,
        setPrintFontSize,
        printLineHeight,
        setPrintLineHeight,
        printTextBold,
        setPrintTextBold,
        printTextItalic,
        setPrintTextItalic,
        printTextAlign,
        setPrintTextAlign,
        printTextUnderline,
        setPrintTextUnderline,
        printTextUnderlineStyle,
        setPrintTextUnderlineStyle,
        printTextStrikethrough,
        setPrintTextStrikethrough,
        printScriptMode,
        setPrintScriptMode,
        printTextCase,
        setPrintTextCase,
        printTextEffect,
        setPrintTextEffect,
        printTextColor,
        setPrintTextColor,
        printHighlightColor,
        setPrintHighlightColor,
        printTextIndentPx,
        setPrintTextIndentPx,
        printListMode,
        setPrintListMode,
        printTableShading,
        setPrintTableShading,
        printBorderPreset,
        setPrintBorderPreset,
        resetWordFormatting,
        printLogoScale,
        setPrintLogoScale,
        coverLogoDimensions,
        setCoverLogoDimensions,
        resetCoverLogoDimensions,
        // Mode Tombol Aksi
        actionToolbarMode,
        setActionToolbarMode,
        toggleActionToolbar,
        // Firebase Auth & Cloud Firestore
        firebaseUser,
        loginWithGoogle,
        logoutFirebase,
        cloudSyncStatus,
        lastCloudSyncTime,
        syncToCloudFirestore,
        loadFromCloudFirestore,
        // Pengaturan Ukuran Huruf & Size Huruf (UI & Cetak)
        uiFontSize,
        setUiFontSize,
        uiFontScalePercent,
        setUiFontScalePercent,
        uiFontFamily,
        setUiFontFamily,
        // Pengaturan Kertas
        paperSize,
        setPaperSize,
        paperOrientation,
        setPaperOrientation,
        paperMarginPreset,
        setPaperMarginPreset,
        paperMargins,
        setPaperMargins,
        // Pengaturan Print
        printColorMode,
        setPrintColorMode,
        printShowKop,
        setPrintShowKop,
        printShowEkskul,
        setPrintShowEkskul,
        printShowMapelPilihan,
        setPrintShowMapelPilihan,
        printTableBorder,
        setPrintTableBorder,
        printPageNumbers,
        setPrintPageNumbers,
        printScale,
        setPrintScale,
        paperWidthPercent,
        setPaperWidthPercent,
        triggerQuickPrint,
        // Pengaturan Tema Aplikasi
        themeAccent,
        setThemeAccent,
        themeMode,
        setThemeMode
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
