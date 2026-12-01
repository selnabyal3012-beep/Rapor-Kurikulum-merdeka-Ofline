import React, { useRef, useState } from 'react';
import { Upload, RotateCcw, Image as ImageIcon, X, Lock, Unlock, CheckCircle2 } from 'lucide-react';
import { SchoolIdentity, Student, PaperSize, PaperOrientation } from '../../types';
import {
  LogoTutWuriHandayani,
  LogoProfilPelajarPancasila,
  compressLogoImageFile
} from './OfficialLogos';
import { useApp, getReportFontCssStack } from '../../context/AppContext';

interface ReportCoverPageProps {
  sekolah: SchoolIdentity;
  student: Student;
  paperSize?: PaperSize | string;
  paperOrientation?: PaperOrientation;
  fontFamily?: string;
  fontSize?: string;
  editableLogos?: boolean;
}

const CM_TO_PX = 37.795;

export const CoverLogoEditorModal: React.FC<{
  isOpen: boolean;
  initialSlot: 'top' | 'bottom';
  onClose: () => void;
}> = ({ isOpen, initialSlot, onClose }) => {
  const {
    db,
    updateSekolah,
    printLogoScale,
    setPrintLogoScale,
    coverLogoDimensions,
    setCoverLogoDimensions,
    resetCoverLogoDimensions,
    showSaveNotification
  } = useApp();

  const [activeSlot, setActiveSlot] = useState<'top' | 'bottom'>(initialSlot);
  const [lockRatio, setLockRatio] = useState<boolean>(true);
  const [lastCompressedInfo, setLastCompressedInfo] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    setActiveSlot(initialSlot);
    setLastCompressedInfo(null);
  }, [initialSlot, isOpen]);

  if (!isOpen) return null;

  const isTop = activeSlot === 'top';
  const currentUrl = isTop ? db.sekolah.logoKiriUrl : db.sekolah.logoKananUrl;
  const currentWidthCm = isTop ? coverLogoDimensions.topWidthCm : coverLogoDimensions.bottomWidthCm;
  const currentHeightCm = isTop ? coverLogoDimensions.topHeightCm : coverLogoDimensions.bottomHeightCm;

  const handleSizeChange = (axis: 'width' | 'height', nextVal: number) => {
    const clamped = Math.max(1.5, Math.min(7.5, Math.round(nextVal * 10) / 10));
    const ratio = currentHeightCm > 0 ? currentWidthCm / currentHeightCm : 1;

    if (isTop) {
      if (lockRatio) {
        if (axis === 'width') {
          setCoverLogoDimensions({
            ...coverLogoDimensions,
            topWidthCm: clamped,
            topHeightCm: Math.max(1.5, Math.min(7.5, Math.round((clamped / ratio) * 10) / 10))
          });
        } else {
          setCoverLogoDimensions({
            ...coverLogoDimensions,
            topHeightCm: clamped,
            topWidthCm: Math.max(1.5, Math.min(7.5, Math.round(clamped * ratio * 10) / 10))
          });
        }
      } else {
        setCoverLogoDimensions({
          ...coverLogoDimensions,
          [axis === 'width' ? 'topWidthCm' : 'topHeightCm']: clamped
        });
      }
    } else {
      if (lockRatio) {
        if (axis === 'width') {
          setCoverLogoDimensions({
            ...coverLogoDimensions,
            bottomWidthCm: clamped,
            bottomHeightCm: Math.max(1.5, Math.min(7.5, Math.round((clamped / ratio) * 10) / 10))
          });
        } else {
          setCoverLogoDimensions({
            ...coverLogoDimensions,
            bottomHeightCm: clamped,
            bottomWidthCm: Math.max(1.5, Math.min(7.5, Math.round(clamped * ratio * 10) / 10))
          });
        }
      } else {
        setCoverLogoDimensions({
          ...coverLogoDimensions,
          [axis === 'width' ? 'bottomWidthCm' : 'bottomHeightCm']: clamped
        });
      }
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { dataUrl, sizeKb } = await compressLogoImageFile(file, 48 * 1024);
      updateSekolah({
        ...db.sekolah,
        [isTop ? 'logoKiriUrl' : 'logoKananUrl']: dataUrl
      });
      setLastCompressedInfo(`Tersimpan (${sizeKb} KB — ringan di bawah 50 KB)`);
      showSaveNotification(
        `${isTop ? 'Logo Sekolah/Atas' : 'Logo Tut Wuri/Tengah'} diperbarui (${sizeKb} KB)!`
      );
    } catch {
      showSaveNotification('Gagal memuat berkas gambar logo.');
    }
  };

  const handleRestoreDefaultLogo = () => {
    updateSekolah({
      ...db.sekolah,
      [isTop ? 'logoKiriUrl' : 'logoKananUrl']: ''
    });
    setLastCompressedInfo('Menggunakan lambang bawaan resmi (SVG)');
    showSaveNotification(
      `${isTop ? 'Logo Atas' : 'Logo Tut Wuri Handayani'} dikembalikan ke lambang bawaan`
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 no-print"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden text-xs text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ImageIcon size={16} className="text-amber-400" />
            <span className="font-black text-sm">Atur &amp; Ganti Logo Kaver Rapor</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1 rounded-lg cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 space-y-3.5">
          {/* Pilihan Slot Logo */}
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setActiveSlot('top');
                setLastCompressedInfo(null);
              }}
              className={`py-1.5 px-2 rounded-lg font-bold transition-all cursor-pointer ${
                isTop ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-700 hover:bg-white'
              }`}
            >
              1. Logo Atas (Sekolah / P5)
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveSlot('bottom');
                setLastCompressedInfo(null);
              }}
              className={`py-1.5 px-2 rounded-lg font-bold transition-all cursor-pointer ${
                !isTop ? 'bg-emerald-600 text-white shadow-2xs' : 'text-slate-700 hover:bg-white'
              }`}
            >
              2. Logo Tengah (Tut Wuri)
            </button>
          </div>

          {/* Pratinjau Logo Saat Ini */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center gap-4">
            <div className="w-24 h-24 bg-white border border-slate-200 rounded-lg flex items-center justify-center p-2 shrink-0 overflow-hidden">
              {isTop ? (
                <LogoProfilPelajarPancasila url={currentUrl} size={76} maxScale={110} />
              ) : (
                <LogoTutWuriHandayani url={currentUrl} size={76} maxScale={110} />
              )}
            </div>
            <div className="flex-1 space-y-2">
              <div className="font-bold text-slate-900">
                {isTop ? 'Logo Sekolah / Profil Pancasila' : 'Logo Tut Wuri Handayani'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold cursor-pointer"
                >
                  <Upload size={12} />
                  <span>Ganti Logo</span>
                </button>
                {currentUrl && currentUrl.trim() !== '' && (
                  <button
                    type="button"
                    onClick={handleRestoreDefaultLogo}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg font-bold cursor-pointer"
                  >
                    <RotateCcw size={12} />
                    <span>Default</span>
                  </button>
                )}
              </div>
              <p className="text-[10px] text-slate-500 leading-snug">
                Otomatis dikompres di bawah <strong>50 KB</strong> agar ringan dibuka offline.
              </p>
              {lastCompressedInfo && (
                <div className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                  <CheckCircle2 size={11} />
                  <span>{lastCompressedInfo}</span>
                </div>
              )}
            </div>
          </div>

          {/* Pengaturan Tinggi & Lebar (cm) seperti Picture Format */}
          <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-black text-slate-800">Ukuran Logo Kaver (cm)</span>
              <button
                type="button"
                onClick={() => setLockRatio((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer ${
                  lockRatio
                    ? 'bg-indigo-50 text-indigo-800 border-indigo-300'
                    : 'bg-slate-100 text-slate-600 border-slate-300'
                }`}
                title="Kunci perbandingan tinggi & lebar"
              >
                {lockRatio ? <Lock size={10} /> : <Unlock size={10} />}
                <span>{lockRatio ? 'Proporsi Terkunci' : 'Bebas'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Tinggi (Height)
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleSizeChange('height', currentHeightCm - 0.2)}
                    className="w-7 h-7 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded font-black cursor-pointer"
                  >
                    -
                  </button>
                  <div className="flex-1 text-center font-mono font-black bg-slate-50 border border-slate-200 rounded py-1">
                    {currentHeightCm.toFixed(1)} cm
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSizeChange('height', currentHeightCm + 0.2)}
                    className="w-7 h-7 bg-blue-600 hover:bg-blue-700 text-white rounded font-black cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Lebar (Width)
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleSizeChange('width', currentWidthCm - 0.2)}
                    className="w-7 h-7 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded font-black cursor-pointer"
                  >
                    -
                  </button>
                  <div className="flex-1 text-center font-mono font-black bg-slate-50 border border-slate-200 rounded py-1">
                    {currentWidthCm.toFixed(1)} cm
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSizeChange('width', currentWidthCm + 0.2)}
                    className="w-7 h-7 bg-blue-600 hover:bg-blue-700 text-white rounded font-black cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Skala Global Semua Logo */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-700">Skala Global Semua Logo:</span>
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPrintLogoScale(Math.max(50, printLogoScale - 10))}
                  className="w-6 h-6 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded font-black cursor-pointer"
                >
                  -
                </button>
                <span className="w-11 text-center font-mono font-black text-emerald-800">
                  {printLogoScale}%
                </span>
                <button
                  type="button"
                  onClick={() => setPrintLogoScale(Math.min(200, printLogoScale + 10))}
                  className="w-6 h-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-black cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={resetCoverLogoDimensions}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg font-bold border border-slate-300 cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>Reset Ukuran</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-bold cursor-pointer"
            >
              Selesai
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ReportCoverPage: React.FC<ReportCoverPageProps> = ({
  sekolah,
  student,
  paperOrientation,
  fontFamily,
  fontSize,
  editableLogos = true
}) => {
  const {
    printFontFamily,
    printFontSize,
    printLineHeight,
    paperOrientation: ctxOrientation,
    coverLogoDimensions
  } = useApp();
  const [editorSlot, setEditorSlot] = useState<'top' | 'bottom' | null>(null);

  const effectiveOrientation = paperOrientation || ctxOrientation || 'portrait';
  const isLandscape = effectiveOrientation === 'landscape';
  const effectiveFont = getReportFontCssStack(fontFamily || printFontFamily || 'Times New Roman');
  const effectiveSize = fontSize || printFontSize || '11pt';

  const topW = Math.round(coverLogoDimensions.topWidthCm * CM_TO_PX);
  const topH = Math.round(coverLogoDimensions.topHeightCm * CM_TO_PX);
  const bottomW = Math.round(coverLogoDimensions.bottomWidthCm * CM_TO_PX);
  const bottomH = Math.round(coverLogoDimensions.bottomHeightCm * CM_TO_PX);

  const openEditor = (slot: 'top' | 'bottom', e?: React.MouseEvent) => {
    if (!editableLogos) return;
    if (e) e.preventDefault();
    setEditorSlot(slot);
  };

  return (
    <div
      className="report-cover-page report-typography-scope relative bg-white text-slate-900 mx-auto printable-area print-avoid-break select-none box-border flex flex-col w-full"
      style={{
        boxSizing: 'border-box',
        width: '100%',
        fontFamily: effectiveFont,
        fontSize: effectiveSize,
        lineHeight: printLineHeight
      }}
    >
      {/* BINGKAI GANDA DENGAN SUDUT ORNAMEN KLASIK */}
      <div className="w-full h-full border-[3px] border-black p-1 box-border flex flex-col bg-white flex-1 min-h-0">
        <div
          className={`w-full h-full border border-black relative box-border flex flex-col justify-between bg-white flex-1 min-h-0 ${
            isLandscape ? 'px-6 py-4' : 'px-6 py-5 sm:px-8 sm:py-6 print:px-6 print:py-5'
          }`}
        >
          {/* Sudut Ornamen Kiri Atas */}
          <svg className="absolute -top-1 -left-1 w-10 h-10 text-black pointer-events-none" viewBox="0 0 100 100" fill="currentColor">
            <path d="M0,0 L100,0 C70,10 60,30 50,50 C40,70 20,80 0,100 Z" opacity="0.9" />
            <circle cx="18" cy="18" r="6" />
            <circle cx="36" cy="12" r="4" />
            <circle cx="12" cy="36" r="4" />
          </svg>
          {/* Sudut Ornamen Kanan Atas */}
          <svg className="absolute -top-1 -right-1 w-10 h-10 text-black pointer-events-none" viewBox="0 0 100 100" fill="currentColor">
            <path d="M100,0 L0,0 C30,10 40,30 50,50 C60,70 80,80 100,100 Z" opacity="0.9" />
            <circle cx="82" cy="18" r="6" />
            <circle cx="64" cy="12" r="4" />
            <circle cx="88" cy="36" r="4" />
          </svg>
          {/* Sudut Ornamen Kiri Bawah */}
          <svg className="absolute -bottom-1 -left-1 w-10 h-10 text-black pointer-events-none" viewBox="0 0 100 100" fill="currentColor">
            <path d="M0,100 L100,100 C70,90 60,70 50,50 C40,30 20,20 0,0 Z" opacity="0.9" />
            <circle cx="18" cy="82" r="6" />
            <circle cx="36" cy="88" r="4" />
            <circle cx="12" cy="64" r="4" />
          </svg>
          {/* Sudut Ornamen Kanan Bawah */}
          <svg className="absolute -bottom-1 -right-1 w-10 h-10 text-black pointer-events-none" viewBox="0 0 100 100" fill="currentColor">
            <path d="M100,100 L0,100 C30,90 40,70 50,50 C60,30 80,20 100,0 Z" opacity="0.9" />
            <circle cx="82" cy="82" r="6" />
            <circle cx="64" cy="88" r="4" />
            <circle cx="88" cy="64" r="4" />
          </svg>

          {isLandscape ? (
            <>
              {/* TATA LETAK LANDSCAPE (MENDATAR): LOGO SEKOLAH / P5 + TUT WURI + JUDUL */}
              <div className="w-full flex items-center justify-between gap-4 pt-1 px-4">
                <div
                  onClick={(e) => openEditor('top', e)}
                  onContextMenu={(e) => openEditor('top', e)}
                  className={`shrink-0 flex flex-col items-center justify-center rounded-xl transition-all ${
                    editableLogos
                      ? 'cursor-pointer hover:ring-2 hover:ring-blue-400 hover:bg-blue-50/40 p-1 print:p-0 print:ring-0'
                      : ''
                  }`}
                  title={editableLogos ? 'Klik / Klik kanan untuk ganti & atur ukuran Logo Sekolah / Profil Pancasila' : undefined}
                >
                  <LogoProfilPelajarPancasila
                    url={sekolah.logoKiriUrl}
                    widthPx={Math.min(topW, 118)}
                    heightPx={Math.min(topH, 118)}
                    maxScale={140}
                    label="Logo Sekolah / Profil Pelajar Pancasila"
                  />
                </div>

                <div className="flex-1 text-center space-y-0.5">
                  <h1 className="text-2xl font-black tracking-widest uppercase text-black">
                    RAPOR PESERTA DIDIK
                  </h1>
                  <h2 className="text-lg font-black tracking-wide uppercase text-black">
                    SEKOLAH DASAR (SD)
                  </h2>
                  <p className="text-xs font-bold uppercase text-black">
                    {sekolah.namaSekolah || 'SD Negeri Balil'}
                  </p>
                </div>

                <div
                  onClick={(e) => openEditor('bottom', e)}
                  onContextMenu={(e) => openEditor('bottom', e)}
                  className={`shrink-0 flex flex-col items-center justify-center rounded-xl transition-all ${
                    editableLogos
                      ? 'cursor-pointer hover:ring-2 hover:ring-emerald-400 hover:bg-emerald-50/40 p-1 print:p-0 print:ring-0'
                      : ''
                  }`}
                  title={editableLogos ? 'Klik / Klik kanan untuk ganti & atur ukuran Logo Tut Wuri Handayani' : undefined}
                >
                  <LogoTutWuriHandayani
                    url={sekolah.logoKananUrl}
                    widthPx={Math.min(bottomW, 124)}
                    heightPx={Math.min(bottomH, 124)}
                    maxScale={140}
                    label="Logo Tut Wuri Handayani"
                  />
                </div>
              </div>

              {/* KOTAK NAMA SISWA & NISN LANDSCAPE */}
              <div className="w-full max-w-2xl mx-auto px-4 grid grid-cols-2 gap-5 my-auto py-3">
                <div>
                  <p className="text-xs font-bold text-black mb-1 text-center">
                    Nama Peserta Didik :
                  </p>
                  <div className="border-2 border-black py-2 px-4 text-center bg-white">
                    <span className="text-base font-black uppercase text-black tracking-wider break-words">
                      {student.namaSiswa || '-'}
                    </span>
                  </div>
                </div>
                <div>
                  <p className="text-xs font-bold text-black mb-1 text-center">
                    NISN / NIS :
                  </p>
                  <div className="border-2 border-black py-2 px-4 text-center bg-white">
                    <span className="text-sm font-bold text-black tracking-widest">
                      {student.nisn && !student.nisn.startsWith('BLM_') && student.nisn !== '-'
                        ? student.nisn
                        : '-'}
                      {student.nis && student.nis !== '-' ? ` / ${student.nis}` : ''}
                    </span>
                  </div>
                </div>
              </div>

              {/* KEMENTERIAN BAWAH */}
              <div className="w-full text-center pb-1 pt-1">
                <h3 className="text-xs font-black tracking-wide uppercase text-black leading-snug">
                  KEMENTERIAN PENDIDIKAN, KEBUDAYAAN, RISET, DAN TEKNOLOGI
                </h3>
                <h4 className="text-xs font-bold tracking-wider uppercase text-black mt-0.5">
                  REPUBLIK INDONESIA
                </h4>
              </div>
            </>
          ) : (
            <>
              {/* TATA LETAK PORTRAIT SESUAI KAVER RESMI:
                  1. LOGO ATAS (PROFIL PELAJAR PANCASILA / LOGO SEKOLAH)
                  2. JUDUL RAPOR PESERTA DIDIK SEKOLAH DASAR (SD)
                  3. LOGO TENGAH (TUT WURI HANDAYANI)
                  4. NAMA PESERTA DIDIK & NISN/NIS
                  5. KEMENTERIAN PENDIDIKAN... REPUBLIK INDONESIA */}
              <div className="w-full flex flex-col items-center justify-evenly flex-1 min-h-0 gap-3 py-2">
                {/* 1. LOGO ATAS: PROFIL PELAJAR PANCASILA / LOGO SEKOLAH */}
                <div className="w-full flex flex-col items-center justify-center">
                  <div
                    onClick={(e) => openEditor('top', e)}
                    onContextMenu={(e) => openEditor('top', e)}
                    className={`group relative inline-flex flex-col items-center justify-center rounded-xl transition-all ${
                      editableLogos
                        ? 'cursor-pointer hover:ring-2 hover:ring-blue-400 hover:bg-blue-50/30 p-1 print:p-0 print:ring-0'
                        : ''
                    }`}
                    title={editableLogos ? 'Klik / Klik kanan untuk ganti Logo Sekolah atau atur ukuran (cm)' : undefined}
                  >
                    <LogoProfilPelajarPancasila
                      url={sekolah.logoKiriUrl}
                      widthPx={topW}
                      heightPx={topH}
                      maxScale={155}
                      label="Logo Sekolah / Profil Pelajar Pancasila"
                    />
                    {editableLogos && (
                      <span className="no-print opacity-0 group-hover:opacity-100 transition-opacity absolute -bottom-4 whitespace-nowrap bg-slate-900/90 text-white text-[9px] font-sans font-bold px-2 py-0.5 rounded shadow-xs pointer-events-none">
                        Klik untuk Ganti / Atur Logo Atas
                      </span>
                    )}
                  </div>
                </div>

                {/* 2. JUDUL RESMI BUKU RAPOR */}
                <div className="space-y-0.5 text-center">
                  <h1 className="text-2xl sm:text-3xl font-black tracking-widest uppercase text-black leading-tight">
                    RAPOR
                  </h1>
                  <h2 className="text-lg sm:text-xl font-black tracking-wider uppercase text-black leading-tight">
                    PESERTA DIDIK
                  </h2>
                  <h3 className="text-base sm:text-lg font-black tracking-wide uppercase text-black leading-tight">
                    SEKOLAH DASAR
                  </h3>
                  <h4 className="text-base sm:text-lg font-black uppercase text-black leading-tight">
                    (SD)
                  </h4>
                </div>

                {/* 3. LOGO TENGAH: TUT WURI HANDAYANI */}
                <div className="w-full flex flex-col items-center justify-center">
                  <div
                    onClick={(e) => openEditor('bottom', e)}
                    onContextMenu={(e) => openEditor('bottom', e)}
                    className={`group relative inline-flex flex-col items-center justify-center rounded-xl transition-all ${
                      editableLogos
                        ? 'cursor-pointer hover:ring-2 hover:ring-emerald-400 hover:bg-emerald-50/30 p-1 print:p-0 print:ring-0'
                        : ''
                    }`}
                    title={editableLogos ? 'Klik / Klik kanan untuk ganti atau atur ukuran Logo Tut Wuri Handayani (cm)' : undefined}
                  >
                    <LogoTutWuriHandayani
                      url={sekolah.logoKananUrl}
                      widthPx={bottomW}
                      heightPx={bottomH}
                      maxScale={155}
                      label="Logo Tut Wuri Handayani"
                    />
                    {editableLogos && (
                      <span className="no-print opacity-0 group-hover:opacity-100 transition-opacity absolute -bottom-4 whitespace-nowrap bg-slate-900/90 text-white text-[9px] font-sans font-bold px-2 py-0.5 rounded shadow-xs pointer-events-none">
                        Klik untuk Ganti / Atur Logo Tut Wuri
                      </span>
                    )}
                  </div>
                </div>

                {/* 4. KOTAK NAMA SISWA & NISN/NIS */}
                <div className="w-full max-w-md mx-auto px-3 space-y-2.5">
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-black mb-1 text-center">
                      Nama Peserta Didik :
                    </p>
                    <div className="border-2 border-black py-2 px-4 text-center bg-white min-h-[2.4em] flex items-center justify-center">
                      <span className="text-base sm:text-lg font-black uppercase text-black tracking-wider break-words">
                        {student.namaSiswa || '-'}
                      </span>
                    </div>
                  </div>

                  <div>
                    <p className="text-xs sm:text-sm font-bold text-black mb-1 text-center">
                      NISN / NIS :
                    </p>
                    <div className="border-2 border-black py-1.5 px-4 text-center bg-white min-h-[2.1em] flex items-center justify-center">
                      <span className="text-sm sm:text-base font-bold text-black tracking-widest">
                        {student.nisn && !student.nisn.startsWith('BLM_') && student.nisn !== '-'
                          ? student.nisn
                          : '-'}
                        {student.nis && student.nis !== '-' ? ` / ${student.nis}` : ''}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 5. BAGIAN BAWAH: KEMENTERIAN PENDIDIKAN, KEBUDAYAAN, RISET, DAN TEKNOLOGI REPUBLIK INDONESIA */}
              <div className="w-full text-center pt-2 pb-1">
                <h3 className="text-xs sm:text-sm font-black tracking-wide uppercase text-black leading-snug">
                  KEMENTERIAN PENDIDIKAN, KEBUDAYAAN, RISET, DAN TEKNOLOGI
                </h3>
                <h4 className="text-xs sm:text-sm font-bold tracking-wider uppercase text-black mt-0.5">
                  REPUBLIK INDONESIA
                </h4>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Modal Pengaturan & Ganti Logo Interaktif (Tidak ikut tercetak) */}
      <CoverLogoEditorModal
        isOpen={editorSlot !== null}
        initialSlot={editorSlot || 'top'}
        onClose={() => setEditorSlot(null)}
      />
    </div>
  );
};
