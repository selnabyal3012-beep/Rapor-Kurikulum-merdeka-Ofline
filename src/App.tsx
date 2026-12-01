/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';

// Sections
import { DashboardSection } from './components/sections/DashboardSection';
import { SchoolIdentitySection } from './components/sections/SchoolIdentitySection';
import { StudentSection } from './components/sections/StudentSection';
import { KkmSection } from './components/sections/KkmSection';
import { LearningObjectiveSection } from './components/sections/LearningObjectiveSection';
import { AcademicScoreSection } from './components/sections/AcademicScoreSection';
import { AcademicRecapSection } from './components/sections/AcademicRecapSection';
import { ExtracurricularSection } from './components/sections/ExtracurricularSection';
import { AttendanceSection } from './components/sections/AttendanceSection';
import { TeacherNoteSection } from './components/sections/TeacherNoteSection';
import { KeteranganNaikKelasSection } from './components/sections/KeteranganNaikKelasSection';
import { PtsReportViewSection } from './components/sections/PtsReportViewSection';
import { AcademicReportViewSection } from './components/sections/AcademicReportViewSection';
import { P5ProjectSection } from './components/sections/P5ProjectSection';
import { P5StagesSection } from './components/sections/P5StagesSection';
import { P5DimensionSection } from './components/sections/P5DimensionSection';
import { P5ScoreSection } from './components/sections/P5ScoreSection';
import { P5ReportViewSection } from './components/sections/P5ReportViewSection';
import { ReportSummarySection } from './components/sections/ReportSummarySection';
import { BukuIndukSection } from './components/sections/BukuIndukSection';
import { PiagamSection } from './components/sections/PiagamSection';
import { TemplateDataSection } from './components/sections/TemplateDataSection';
import { PrintReportSection } from './components/sections/PrintReportSection';
import { SettingsSection } from './components/sections/SettingsSection';
import { BackupRestoreSection } from './components/sections/BackupRestoreSection';
import { GoogleSheetsSection } from './components/sections/GoogleSheetsSection';
import { UserGuideSection } from './components/sections/UserGuideSection';
import { SaveNotificationToast } from './components/common/SaveNotificationToast';
import { OfflineIndicator } from './components/common/PWAInstallControl';
import { ReportPreviewModal } from './components/modals/ReportPreviewModal';
import { ClearAllDataModal } from './components/modals/ClearAllDataModal';
import { LoginRegisterModal } from './components/modals/LoginRegisterModal';

const MainContent: React.FC = () => {
  const {
    activeMenu,
    displayMode,
    isLoggedIn,
    isReportPreviewModalOpen,
    setIsReportPreviewModalOpen
  } = useApp();

  const renderSection = () => {
    switch (activeMenu) {
      case 'dashboard':
        return <DashboardSection />;
      case 'identitas_sekolah':
        return <SchoolIdentitySection />;
      case 'data_siswa':
        return <StudentSection />;
      case 'kkm_pelajaran':
        return <KkmSection />;
      case 'tujuan_pembelajaran':
        return <LearningObjectiveSection />;
      case 'input_nilai':
        return <AcademicScoreSection />;
      case 'rekap_nilai':
        return <AcademicRecapSection />;
      case 'ekstrakurikuler':
        return <ExtracurricularSection />;
      case 'kehadiran':
        return <AttendanceSection />;
      case 'catatan_wali':
        return <TeacherNoteSection />;
      case 'ket_naik_kelas':
        return <KeteranganNaikKelasSection />;
      case 'rapor_pts':
        return <PtsReportViewSection />;
      case 'rapor_semester_1':
        return <AcademicReportViewSection forcedSemester="Ganjil" />;
      case 'rapor_semester_2':
        return <AcademicReportViewSection forcedSemester="Genap" />;
      case 'rapor_akademik':
        return <AcademicReportViewSection />;
      case 'p5_projek':
        return <P5ProjectSection />;
      case 'p5_tahapan':
        return <P5StagesSection />;
      case 'p5_dimensi':
        return <P5DimensionSection />;
      case 'p5_nilai':
        return <P5ScoreSection />;
      case 'rapor_p5':
        return <P5ReportViewSection />;
      case 'rekap_rapor':
        return <ReportSummarySection />;
      case 'buku_induk':
        return <BukuIndukSection />;
      case 'piagam':
        return <PiagamSection />;
      case 'template_data':
        return <TemplateDataSection />;
      case 'cetak_rapor_semester_1':
      case 'cetak_rapor_semester_2':
      case 'cetak_rapor':
        return <PrintReportSection />;
      case 'pengaturan':
        return <SettingsSection />;
      case 'backup_restore':
        return <BackupRestoreSection />;
      case 'google_sheets':
        return <GoogleSheetsSection />;
      case 'buku_panduan':
        return <UserGuideSection />;
      default:
        return <DashboardSection />;
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-[#1e2430] flex items-center justify-center p-4 font-sans antialiased">
        <LoginRegisterModal
          isOpen={true}
          onClose={() => {}}
          lockUntilLogin={true}
        />
        <OfflineIndicator />
        <SaveNotificationToast />
      </div>
    );
  }

  const isReportViewMenu = [
    'cetak_rapor',
    'cetak_rapor_semester_1',
    'cetak_rapor_semester_2',
    'rapor_akademik',
    'rapor_semester_1',
    'rapor_semester_2',
    'rapor_p5',
    'rapor_pts'
  ].includes(activeMenu);

  return (
    <div
      className={`min-h-screen flex flex-col font-sans text-slate-800 dark:text-slate-100 antialiased print:bg-white print:h-auto print:min-h-0 print:block transition-colors duration-200 ${
        isReportViewMenu ? 'bg-white dark:bg-white dark:text-slate-900' : 'bg-slate-100 dark:bg-slate-950'
      }`}
    >
      <div className={isReportPreviewModalOpen ? 'print:hidden' : ''}>
        <Header />
        <div className="flex flex-1 overflow-hidden print:overflow-visible print:h-auto print:block">
          <Sidebar />
          <main
            className={`flex-1 overflow-y-auto h-[calc(100vh-89px)] print:overflow-visible print:h-auto print:block print:p-0 print:m-0 print:w-full print:max-w-none print:bg-white transition-colors duration-200 ${
              isReportViewMenu
                ? 'p-1 sm:p-2 bg-white dark:bg-white'
                : displayMode === 'full'
                ? 'p-1.5 sm:p-2.5'
                : displayMode === 'hp'
                ? 'p-2 sm:p-3 bg-slate-200/50 dark:bg-slate-900/80'
                : 'p-4 sm:p-6 lg:p-8 dark:bg-slate-900'
            }`}
          >
            <div
              className={`${
                displayMode === 'full' || isReportViewMenu
                  ? 'max-w-none w-full'
                  : displayMode === 'hp'
                  ? 'max-w-3xl mx-auto'
                  : 'max-w-7xl mx-auto'
              } print:max-w-none print:w-full print:p-0 print:m-0 print:bg-white`}
            >
              {renderSection()}
            </div>
          </main>
        </div>
      </div>
      <OfflineIndicator />
      <SaveNotificationToast />
      <ReportPreviewModal
        isOpen={isReportPreviewModalOpen}
        onClose={() => setIsReportPreviewModalOpen(false)}
      />
      <ClearAllDataModal />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainContent />
    </AppProvider>
  );
}
