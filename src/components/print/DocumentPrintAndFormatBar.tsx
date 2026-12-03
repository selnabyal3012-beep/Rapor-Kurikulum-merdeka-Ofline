import React, { useRef, useState } from 'react';
import { Printer, ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp, getReportFontCssStack } from '../../context/AppContext';
import { WordFormattingRibbon, SubjectSortOrder } from './WordFormattingRibbon';
import { triggerSafePrint } from '../../utils/printHelper';

export interface FormatPainterSnapshot {
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  fontStyle: string;
  textDecorationLine: string;
  color: string;
  backgroundColor: string;
  textAlign: string;
}

export interface StudentNavOption {
  id: string;
  label: string;
}

interface UseWordFormattingBarOptions {
  onCopyStudentSummary: () => string;
  sortLabels?: {
    asc: string;
    desc: string;
    default: string;
  };
}

export function useWordFormattingBar({
  onCopyStudentSummary,
  sortLabels
}: UseWordFormattingBarOptions) {
  const {
    printFontFamily,
    printFontSize,
    printTextBold,
    printTextItalic,
    printTextAlign,
    printTextUnderline,
    printTextStrikethrough,
    printScriptMode,
    printTextColor,
    printHighlightColor,
    showSaveNotification
  } = useApp();

  const [subjectSortOrder, setSubjectSortOrder] = useState<SubjectSortOrder>('default');
  const [showFormattingMarks, setShowFormattingMarks] = useState<boolean>(false);
  const [isFormatPainterActive, setIsFormatPainterActive] = useState<boolean>(false);
  const formatPainterStyleRef = useRef<FormatPainterSnapshot | null>(null);

  const reportFontCss = getReportFontCssStack(printFontFamily);

  const toggleSortOrder = () => {
    const next: SubjectSortOrder =
      subjectSortOrder === 'default' ? 'asc' : subjectSortOrder === 'asc' ? 'desc' : 'default';
    setSubjectSortOrder(next);
    showSaveNotification(
      next === 'asc'
        ? sortLabels?.asc || 'Urutan data diatur A → Z'
        : next === 'desc'
        ? sortLabels?.desc || 'Urutan data diatur Z → A'
        : sortLabels?.default || 'Urutan data dikembalikan ke standar'
    );
  };

  const toggleFormattingMarks = () => {
    setShowFormattingMarks((prev) => {
      const next = !prev;
      showSaveNotification(
        next
          ? 'Tanda paragraf (¶) & garis batas dokumen ditampilkan'
          : 'Tanda paragraf (¶) disembunyikan'
      );
      return next;
    });
  };

  const toggleFormatPainter = () => {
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
          'Format Painter aktif — klik sel, baris, atau paragraf untuk menerapkan format'
        );
      } else {
        formatPainterStyleRef.current = null;
      }
      return next;
    });
  };

  const handleStageFormatPainterClick = (e: React.MouseEvent<HTMLElement>) => {
    if (!isFormatPainterActive || !formatPainterStyleRef.current) return;
    const target = e.target as HTMLElement | null;
    const cell = target?.closest('td, th, p, div, input, textarea');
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
  };

  const stageClasses = [
    `report-script-${printScriptMode}`,
    showFormattingMarks ? 'show-formatting-marks' : '',
    isFormatPainterActive ? 'format-painter-active' : ''
  ]
    .filter(Boolean)
    .join(' ');

  return {
    subjectSortOrder,
    setSubjectSortOrder,
    showFormattingMarks,
    isFormatPainterActive,
    stageClasses,
    handleStageFormatPainterClick,
    ribbonProps: {
      subjectSortOrder,
      onToggleSortOrder: toggleSortOrder,
      showFormattingMarks,
      onToggleFormattingMarks: toggleFormattingMarks,
      isFormatPainterActive,
      onToggleFormatPainter: toggleFormatPainter,
      onCopyStudentSummary
    }
  };
}

interface DocumentPrintAndFormatBarProps {
  printLabel: string;
  onPrint?: () => void;
  contextLabel?: string;
  students?: StudentNavOption[];
  selectedStudentId?: string;
  onSelectStudent?: (id: string) => void;
  onPrevStudent?: () => void;
  onNextStudent?: () => void;
  rightSlot?: React.ReactNode;
  ribbonProps: {
    subjectSortOrder: SubjectSortOrder;
    onToggleSortOrder: () => void;
    showFormattingMarks: boolean;
    onToggleFormattingMarks: () => void;
    isFormatPainterActive: boolean;
    onToggleFormatPainter: () => void;
    onCopyStudentSummary: () => string;
  };
  className?: string;
}

export const DocumentPrintAndFormatBar: React.FC<DocumentPrintAndFormatBarProps> = ({
  printLabel,
  onPrint,
  contextLabel,
  students,
  selectedStudentId,
  onSelectStudent,
  onPrevStudent,
  onNextStudent,
  rightSlot,
  ribbonProps,
  className = ''
}) => {
  const {
    selectedKelas,
    selectedSemester,
    paperSize,
    setPaperSize,
    paperOrientation,
    setPaperOrientation,
    showSaveNotification
  } = useApp();

  const handlePrintClick = () => {
    if (onPrint) {
      onPrint();
    } else {
      triggerSafePrint({
        onFallbackNotify: (msg) => showSaveNotification(msg)
      });
    }
  };

  const defaultContextLabel = `Kls ${selectedKelas} • ${
    selectedSemester === 'Genap' || selectedSemester === '2' ? 'Sem 2' : 'Sem 1'
  }`;

  const currentIdx =
    students && selectedStudentId ? students.findIndex((s) => s.id === selectedStudentId) : -1;

  return (
    <div className={`no-print space-y-1.5 ${className}`}>
      {/* BARIS ATAS: CETAK, UKURAN KERTAS (F4/A4/LGL/LTR), ORIENTASI, KELAS/SEMESTER & NAVIGASI SISWA */}
      <div className="bg-white/95 rounded-xl px-2.5 py-1 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          <button
            type="button"
            onClick={handlePrintClick}
            title={`${printLabel} (${paperSize} ${paperOrientation === 'portrait' ? 'Portrait' : 'Landscape'})`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[10.5px] font-black shadow-2xs cursor-pointer transition-colors"
          >
            <Printer size={11} />
            <span>{printLabel}</span>
          </button>

          {/* Pilihan Kertas & Orientasi Cepat */}
          <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-md border border-slate-200 gap-0.5">
            {(['F4', 'A4', 'Legal', 'Letter'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => {
                  setPaperSize(sz);
                  showSaveNotification(`Ukuran kertas diatur ke ${sz}`);
                }}
                className={`px-1.5 py-0.5 rounded text-[10px] font-black cursor-pointer transition-colors ${
                  paperSize === sz
                    ? 'bg-amber-500 text-slate-950 shadow-2xs'
                    : 'text-slate-600 hover:bg-white'
                }`}
                title={`Ukuran Kertas ${sz}`}
              >
                {sz === 'Legal' ? 'LGL' : sz === 'Letter' ? 'LTR' : sz}
              </button>
            ))}
            <div className="h-3 w-px bg-slate-300 mx-0.5" />
            <button
              type="button"
              onClick={() => {
                setPaperOrientation('portrait');
                showSaveNotification('Orientasi kertas: Vertikal (Portrait)');
              }}
              className={`w-5 h-5 rounded inline-flex items-center justify-center cursor-pointer transition-colors ${
                paperOrientation === 'portrait'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:bg-white'
              }`}
              title="Vertikal (Portrait)"
              aria-label="Vertikal (Portrait)"
            >
              <span className="inline-block w-1.5 h-2.5 border-[1.5px] border-current rounded-[1px]" />
            </button>
            <button
              type="button"
              onClick={() => {
                setPaperOrientation('landscape');
                showSaveNotification('Orientasi kertas: Horizontal (Landscape)');
              }}
              className={`w-5 h-5 rounded inline-flex items-center justify-center cursor-pointer transition-colors ${
                paperOrientation === 'landscape'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-white'
              }`}
              title="Horizontal (Landscape)"
              aria-label="Horizontal (Landscape)"
            >
              <span className="inline-block w-2.5 h-1.5 border-[1.5px] border-current rounded-[1px]" />
            </button>
          </div>

          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-bold">
            {contextLabel || defaultContextLabel}
          </span>

          {students && students.length > 0 && onSelectStudent && (
            <div className="inline-flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => {
                  if (onPrevStudent) {
                    onPrevStudent();
                  } else if (currentIdx > 0) {
                    onSelectStudent(students[currentIdx - 1].id);
                  }
                }}
                disabled={!onPrevStudent && currentIdx <= 0}
                className="w-6 h-6 inline-flex items-center justify-center bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 rounded border border-slate-300 cursor-pointer"
                title="Siswa Sebelumnya"
                aria-label="Siswa Sebelumnya"
              >
                <ChevronLeft size={12} />
              </button>
              <select
                value={selectedStudentId || students[0]?.id || ''}
                onChange={(e) => onSelectStudent(e.target.value)}
                aria-label="Pilih Siswa"
                className="max-w-[180px] sm:max-w-[235px] px-2 py-0.5 border border-blue-300 bg-blue-50/50 rounded text-[11px] font-bold text-slate-900 focus:outline-hidden cursor-pointer truncate"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  if (onNextStudent) {
                    onNextStudent();
                  } else if (currentIdx >= 0 && currentIdx < students.length - 1) {
                    onSelectStudent(students[currentIdx + 1].id);
                  }
                }}
                disabled={!onNextStudent && (currentIdx < 0 || currentIdx >= students.length - 1)}
                className="w-6 h-6 inline-flex items-center justify-center bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 rounded border border-slate-300 cursor-pointer"
                title="Siswa Berikutnya"
                aria-label="Siswa Berikutnya"
              >
                <ChevronRight size={12} />
              </button>
            </div>
          )}
        </div>

        {rightSlot && <div className="ml-auto flex items-center gap-1 flex-wrap">{rightSlot}</div>}
      </div>

      {/* PITA TOMBOL FORMAT DOKUMEN (GAYA MS WORD HOME RIBBON) */}
      <WordFormattingRibbon {...ribbonProps} />
    </div>
  );
};
