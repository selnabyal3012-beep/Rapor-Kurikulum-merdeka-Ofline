import React, { useEffect, useRef, useState } from 'react';
import {
  ClipboardPaste,
  Scissors,
  Copy,
  Paintbrush,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Subscript,
  Superscript,
  Highlighter,
  IndentDecrease,
  IndentIncrease,
  ArrowDownAZ,
  Pilcrow,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  PaintBucket,
  Grid2x2,
  Eraser,
  ChevronDown,
  ChevronUp,
  Sparkles
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AVAILABLE_FONTS, AVAILABLE_SIZES } from '../common/PrintTypographyControl';

export type SubjectSortOrder = 'default' | 'asc' | 'desc';

interface WordFormattingRibbonProps {
  subjectSortOrder: SubjectSortOrder;
  onToggleSortOrder: () => void;
  showFormattingMarks: boolean;
  onToggleFormattingMarks: () => void;
  isFormatPainterActive: boolean;
  onToggleFormatPainter: () => void;
  onCopyStudentSummary: () => string;
}

type OpenMenuId =
  | 'paste'
  | 'case'
  | 'underline'
  | 'effects'
  | 'highlight'
  | 'fontColor'
  | 'lineSpacing'
  | 'shading'
  | 'borders'
  | null;

const FONT_COLORS = [
  { label: 'Hitam Resmi', value: '#000000' },
  { label: 'Abu Gelap', value: '#334155' },
  { label: 'Biru Tua', value: '#1e3a8a' },
  { label: 'Hijau Tua', value: '#065f46' },
  { label: 'Merah Marun', value: '#991b1b' },
  { label: 'Ungu Tua', value: '#581c87' }
];

const HIGHLIGHT_COLORS = [
  { label: 'Tanpa Sorotan', value: 'transparent' },
  { label: 'Kuning Stabilo', value: '#fef08a' },
  { label: 'Hijau Muda', value: '#bbf7d0' },
  { label: 'Biru Muda', value: '#bae6fd' },
  { label: 'Merah Muda', value: '#fbcfe8' },
  { label: 'Oranye Muda', value: '#fed7aa' }
];

const SHADING_COLORS = [
  { label: 'Putih Polos', value: '#ffffff' },
  { label: 'Abu Lembut', value: '#f1f5f9' },
  { label: 'Biru Muda', value: '#eff6ff' },
  { label: 'Hijau Muda', value: '#ecfdf5' },
  { label: 'Kuning Lembut', value: '#fefce8' },
  { label: 'Krem Hangat', value: '#fffbeb' }
];

const LINE_SPACING_OPTIONS = [
  { label: '1.0 (Rapat)', value: '1.0' },
  { label: '1.15 (Word)', value: '1.15' },
  { label: '1.35 (Standar Rapor)', value: '1.35' },
  { label: '1.5 (Lega)', value: '1.5' },
  { label: '2.0 (Ganda)', value: '2.0' }
];

export const WordFormattingRibbon: React.FC<WordFormattingRibbonProps> = ({
  subjectSortOrder,
  onToggleSortOrder,
  showFormattingMarks,
  onToggleFormattingMarks,
  isFormatPainterActive,
  onToggleFormatPainter,
  onCopyStudentSummary
}) => {
  const {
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
    printTableShading,
    setPrintTableShading,
    printBorderPreset,
    setPrintBorderPreset,
    resetWordFormatting,
    showSaveNotification
  } = useApp();

  const [isRibbonCollapsed, setIsRibbonCollapsed] = useState(false);
  const [openMenu, setOpenMenu] = useState<OpenMenuId>(null);
  const [internalClipboard, setInternalClipboard] = useState<string>('');
  const lastFocusedInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const ribbonRef = useRef<HTMLDivElement>(null);

  // Track last focused input outside the ribbon for Paste / Cut
  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) &&
        !ribbonRef.current?.contains(target)
      ) {
        lastFocusedInputRef.current = target;
      }
    };
    document.addEventListener('focusin', handleFocusIn);
    return () => document.removeEventListener('focusin', handleFocusIn);
  }, []);

  // Close popovers when clicking outside
  useEffect(() => {
    if (!openMenu) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (ribbonRef.current && !ribbonRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [openMenu]);

  const toggleMenu = (id: OpenMenuId) => {
    setOpenMenu((prev) => (prev === id ? null : id));
  };

  const changeFontSizeStep = (dir: 'up' | 'down') => {
    const cur = parseFloat(printFontSize) || 11;
    const next =
      dir === 'up'
        ? Math.min(24, Math.round((cur + (cur >= 16 ? 2 : cur >= 12 ? 1 : 0.5)) * 2) / 2)
        : Math.max(8, Math.round((cur - (cur > 16 ? 2 : cur > 12 ? 1 : 0.5)) * 2) / 2);
    const nextStr = `${next}pt`;
    setPrintFontSize(nextStr);
    showSaveNotification(`Ukuran huruf rapor: ${nextStr}`);
  };

  const getSelectedText = (): string => {
    const active = document.activeElement;
    if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
      const start = active.selectionStart ?? 0;
      const end = active.selectionEnd ?? 0;
      if (end > start) {
        return active.value.slice(start, end);
      }
    }
    return window.getSelection()?.toString() || '';
  };

  const writeClipboard = async (text: string) => {
    setInternalClipboard(text);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
    } catch {
      // Offline / iframe sandbox fallback kept in internalClipboard
    }
  };

  const handleCopy = async () => {
    const selected = getSelectedText().trim();
    const content = selected || onCopyStudentSummary();
    await writeClipboard(content);
    showSaveNotification(
      selected
        ? 'Teks terpilih berhasil disalin ke Clipboard'
        : 'Ringkasan nilai rapor siswa berhasil disalin ke Clipboard'
    );
  };

  const handleCut = async () => {
    const active = document.activeElement;
    if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
      const start = active.selectionStart ?? 0;
      const end = active.selectionEnd ?? 0;
      if (end > start) {
        const cutText = active.value.slice(start, end);
        await writeClipboard(cutText);
        const nextVal = active.value.slice(0, start) + active.value.slice(end);
        const setter = Object.getOwnPropertyDescriptor(
          Object.getPrototypeOf(active),
          'value'
        )?.set;
        setter?.call(active, nextVal);
        active.dispatchEvent(new Event('input', { bubbles: true }));
        active.setSelectionRange(start, start);
        showSaveNotification('Teks dipotong ke Clipboard');
        return;
      }
    }
    const selected = getSelectedText().trim();
    if (selected) {
      await writeClipboard(selected);
      showSaveNotification('Teks terpilih disalin ke Clipboard');
    } else {
      const summary = onCopyStudentSummary();
      await writeClipboard(summary);
      showSaveNotification('Ringkasan rapor disalin ke Clipboard');
    }
  };

  const handlePaste = async () => {
    let textToPaste = internalClipboard;
    try {
      if (navigator.clipboard?.readText) {
        const clip = await navigator.clipboard.readText();
        if (clip) textToPaste = clip;
      }
    } catch {
      // Fall back to internalClipboard
    }
    if (!textToPaste) {
      showSaveNotification('Clipboard masih kosong. Pilih teks lalu klik Copy terlebih dahulu.');
      return;
    }
    const targetInput =
      document.activeElement instanceof HTMLInputElement ||
      document.activeElement instanceof HTMLTextAreaElement
        ? document.activeElement
        : lastFocusedInputRef.current;

    if (targetInput && document.body.contains(targetInput)) {
      const start = targetInput.selectionStart ?? targetInput.value.length;
      const end = targetInput.selectionEnd ?? targetInput.value.length;
      const nextVal =
        targetInput.value.slice(0, start) + textToPaste + targetInput.value.slice(end);
      const setter = Object.getOwnPropertyDescriptor(
        Object.getPrototypeOf(targetInput),
        'value'
      )?.set;
      setter?.call(targetInput, nextVal);
      targetInput.dispatchEvent(new Event('input', { bubbles: true }));
      targetInput.focus();
      const cursor = start + textToPaste.length;
      targetInput.setSelectionRange(cursor, cursor);
      showSaveNotification('Teks dari Clipboard ditempel ke kolom aktif');
    } else {
      showSaveNotification(`Isi Clipboard siap (${textToPaste.slice(0, 40)}${textToPaste.length > 40 ? '...' : ''})`);
    }
  };

  const handleSubscript = () => {
    const next = printScriptMode === 'sub' ? 'normal' : 'sub';
    setPrintScriptMode(next);
    showSaveNotification(next === 'sub' ? 'Mode Subscript (x₂) aktif' : 'Mode teks normal aktif');
  };

  const handleSuperscript = () => {
    const next = printScriptMode === 'sup' ? 'normal' : 'sup';
    setPrintScriptMode(next);
    showSaveNotification(next === 'sup' ? 'Mode Superscript (x²) aktif' : 'Mode teks normal aktif');
  };

  const handleClearFormatting = () => {
    resetWordFormatting();
    setOpenMenu(null);
    showSaveNotification('Semua pemformatan teks & paragraf dikembalikan ke standar');
  };

  const numericSize = String(parseFloat(printFontSize) || 11);
  const iconBtnBase =
    'inline-flex items-center justify-center rounded transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600';

  if (isRibbonCollapsed) {
    return (
      <div
        ref={ribbonRef}
        className="no-print bg-white rounded-xl px-3 py-1.5 border border-slate-200 shadow-xs flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2 text-xs text-slate-700 font-semibold">
          <span className="font-bold text-slate-900">Pita Format Dokumen</span>
          <span className="text-slate-400">•</span>
          <span className="text-slate-600">
            {printFontFamily} {numericSize}pt • Spasi {printLineHeight}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setIsRibbonCollapsed(false)}
          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-[11px] font-semibold cursor-pointer"
        >
          <ChevronDown size={13} />
          <span>Tampilkan Tombol Format</span>
        </button>
      </div>
    );
  }

  return (
    <div
      ref={ribbonRef}
      className="no-print bg-white rounded-xl border border-slate-200 shadow-xs px-2.5 pt-2 pb-1.5 select-none"
      role="toolbar"
      aria-label="Pita Pemformatan Rapor"
    >
      <div className="flex items-stretch justify-between gap-2 overflow-x-auto pb-0.5">
        <div className="flex items-stretch gap-2.5 min-w-max">
          {/* GROUP 1: CLIPBOARD */}
          <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200">
            <div className="flex items-stretch gap-1">
              {/* Paste */}
              <div className="relative flex flex-col">
                <button
                  type="button"
                  onClick={handlePaste}
                  title="Tempel teks dari Clipboard"
                  className={`${iconBtnBase} flex-col px-2 py-1 min-w-[44px] h-[54px] text-slate-700 hover:bg-slate-100 active:bg-slate-200 border border-transparent hover:border-slate-200`}
                >
                  <ClipboardPaste size={20} className="text-amber-600 mb-0.5" />
                  <span className="text-[10.5px] font-medium leading-tight whitespace-nowrap flex items-center gap-0.5">
                    Paste
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleMenu('paste');
                      }}
                      className="inline-flex items-center hover:text-slate-900"
                    >
                      <ChevronDown size={10} />
                    </span>
                  </span>
                </button>
                {openMenu === 'paste' && (
                  <div className="absolute left-0 top-full mt-1 z-40 w-48 bg-white border border-slate-200 rounded-lg shadow-lg p-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        handlePaste();
                        setOpenMenu(null);
                      }}
                      className="w-full text-left px-2 py-1.5 rounded hover:bg-slate-100 text-slate-800 cursor-pointer"
                    >
                      Tempel Teks (Paste)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInternalClipboard('');
                        setOpenMenu(null);
                        showSaveNotification('Buffer Clipboard dikosongkan');
                      }}
                      className="w-full text-left px-2 py-1.5 rounded hover:bg-rose-50 text-rose-700 cursor-pointer"
                    >
                      Kosongkan Clipboard
                    </button>
                  </div>
                )}
              </div>

              {/* Cut, Copy, Format Painter */}
              <div className="flex flex-col justify-between gap-0.5">
                <button
                  type="button"
                  onClick={handleCut}
                  title="Potong teks terpilih (Cut)"
                  className={`${iconBtnBase} justify-start gap-1.5 px-1.5 h-[17px] text-[11px] text-slate-700 hover:bg-slate-100 whitespace-nowrap`}
                >
                  <Scissors size={12} className="text-slate-600 shrink-0" />
                  <span>Cut</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  title="Salin teks terpilih atau ringkasan nilai rapor (Copy)"
                  className={`${iconBtnBase} justify-start gap-1.5 px-1.5 h-[17px] text-[11px] text-slate-700 hover:bg-slate-100 whitespace-nowrap`}
                >
                  <Copy size={12} className="text-slate-600 shrink-0" />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleFormatPainter}
                  aria-pressed={isFormatPainterActive}
                  title="Salin & terapkan format ke bagian rapor (Format Painter)"
                  className={`${iconBtnBase} justify-start gap-1.5 px-1.5 h-[18px] text-[11px] whitespace-nowrap ${
                    isFormatPainterActive
                      ? 'bg-amber-100 text-amber-900 border border-amber-300 font-semibold'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Paintbrush size={12} className="text-amber-600 shrink-0" />
                  <span>Format Painter</span>
                </button>
              </div>
            </div>
            <div className="text-center text-[10px] text-slate-500 mt-1 leading-none">
              Clipboard
            </div>
          </div>

          {/* GROUP 2: FONT */}
          <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200">
            <div className="space-y-1">
              {/* Font Row 1 */}
              <div className="flex items-center gap-1">
                {/* Font Family */}
                <select
                  value={printFontFamily}
                  onChange={(e) => {
                    setPrintFontFamily(e.target.value);
                    showSaveNotification(`Jenis huruf diubah ke ${e.target.value}`);
                  }}
                  aria-label="Jenis Huruf (Font)"
                  title="Pilih jenis huruf rapor"
                  className="h-[25px] w-[142px] px-2 text-xs bg-white border border-slate-300 rounded text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600 cursor-pointer"
                >
                  {AVAILABLE_FONTS.map((font) => (
                    <option key={font.id} value={font.name}>
                      {font.name === 'Calibri' ? 'Calibri (Body)' : font.name}
                    </option>
                  ))}
                </select>

                {/* Font Size */}
                <select
                  value={printFontSize}
                  onChange={(e) => {
                    setPrintFontSize(e.target.value);
                    showSaveNotification(`Ukuran huruf diubah ke ${e.target.value}`);
                  }}
                  aria-label="Ukuran Huruf (Font Size)"
                  title="Pilih ukuran huruf rapor (pt)"
                  className="h-[25px] w-[54px] px-1.5 text-xs bg-white border border-slate-300 rounded text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600 cursor-pointer"
                >
                  {AVAILABLE_SIZES.map((sz) => (
                    <option key={sz.size} value={sz.size}>
                      {sz.numeric}
                    </option>
                  ))}
                </select>

                {/* Increase Font Size A^ */}
                <button
                  type="button"
                  onClick={() => changeFontSizeStep('up')}
                  title="Perbesar Ukuran Huruf (Increase Font Size)"
                  className={`${iconBtnBase} h-[25px] px-1.5 text-slate-800 hover:bg-slate-100 border border-transparent hover:border-slate-200 text-xs font-serif font-semibold`}
                >
                  <span>A</span>
                  <sup className="text-[9px] text-blue-700 font-bold leading-none">^</sup>
                </button>

                {/* Decrease Font Size Aˇ */}
                <button
                  type="button"
                  onClick={() => changeFontSizeStep('down')}
                  title="Perkecil Ukuran Huruf (Decrease Font Size)"
                  className={`${iconBtnBase} h-[25px] px-1.5 text-slate-800 hover:bg-slate-100 border border-transparent hover:border-slate-200 text-[11px] font-serif font-semibold`}
                >
                  <span>A</span>
                  <sup className="text-[9px] text-slate-600 font-bold leading-none">v</sup>
                </button>

                {/* Change Case Aa */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => toggleMenu('case')}
                    aria-expanded={openMenu === 'case'}
                    title="Ubah Huruf Besar/Kecil (Change Case)"
                    className={`${iconBtnBase} h-[25px] px-1.5 gap-0.5 text-xs border ${
                      printTextCase !== 'none'
                        ? 'bg-blue-50 text-blue-800 border-blue-300'
                        : 'text-slate-800 border-transparent hover:bg-slate-100 hover:border-slate-200'
                    }`}
                  >
                    <span className="font-sans">Aa</span>
                    <ChevronDown size={10} />
                  </button>
                  {openMenu === 'case' && (
                    <div className="absolute left-0 top-full mt-1 z-40 w-48 bg-white border border-slate-200 rounded-lg shadow-lg p-1 text-xs">
                      {(
                        [
                          { id: 'none', label: 'Normal (Sesuai Asli)' },
                          { id: 'lowercase', label: 'lowercase (huruf kecil)' },
                          { id: 'uppercase', label: 'UPPERCASE (HURUF BESAR)' },
                          { id: 'capitalize', label: 'Capitalize Each Word' }
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setPrintTextCase(opt.id);
                            setOpenMenu(null);
                            showSaveNotification(`Format kapitalisasi diatur: ${opt.label}`);
                          }}
                          className={`w-full text-left px-2 py-1.5 rounded cursor-pointer ${
                            printTextCase === opt.id
                              ? 'bg-blue-50 text-blue-800 font-semibold'
                              : 'hover:bg-slate-100 text-slate-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="w-px h-4 bg-slate-200 mx-0.5" />

                {/* Clear All Formatting */}
                <button
                  type="button"
                  onClick={handleClearFormatting}
                  title="Hapus Semua Pemformatan (Clear All Formatting)"
                  className={`${iconBtnBase} h-[25px] px-1.5 gap-0.5 text-slate-700 hover:bg-rose-50 hover:text-rose-700 border border-transparent hover:border-rose-200`}
                >
                  <span className="text-xs font-serif font-semibold">A</span>
                  <Eraser size={11} className="text-fuchsia-700" />
                </button>
              </div>

              {/* Font Row 2 */}
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setPrintTextBold(!printTextBold)}
                  aria-pressed={printTextBold}
                  title="Tebal (Bold)"
                  className={`${iconBtnBase} w-[26px] h-[25px] border ${
                    printTextBold
                      ? 'bg-slate-200 text-slate-950 border-slate-400'
                      : 'text-slate-700 border-transparent hover:bg-slate-100'
                  }`}
                >
                  <Bold size={13} strokeWidth={2.6} />
                </button>

                <button
                  type="button"
                  onClick={() => setPrintTextItalic(!printTextItalic)}
                  aria-pressed={printTextItalic}
                  title="Miring (Italic)"
                  className={`${iconBtnBase} w-[26px] h-[25px] border ${
                    printTextItalic
                      ? 'bg-slate-200 text-slate-950 border-slate-400'
                      : 'text-slate-700 border-transparent hover:bg-slate-100'
                  }`}
                >
                  <Italic size={13} />
                </button>

                {/* Underline + style menu */}
                <div className="relative inline-flex items-center">
                  <button
                    type="button"
                    onClick={() => setPrintTextUnderline(!printTextUnderline)}
                    aria-pressed={printTextUnderline}
                    title="Garis Bawah (Underline)"
                    className={`${iconBtnBase} w-[22px] h-[25px] rounded-r-none border ${
                      printTextUnderline
                        ? 'bg-slate-200 text-slate-950 border-slate-400'
                        : 'text-slate-700 border-transparent hover:bg-slate-100'
                    }`}
                  >
                    <Underline size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleMenu('underline')}
                    title="Pilih jenis garis bawah"
                    className={`${iconBtnBase} w-[13px] h-[25px] rounded-l-none text-slate-600 hover:bg-slate-100`}
                  >
                    <ChevronDown size={9} />
                  </button>
                  {openMenu === 'underline' && (
                    <div className="absolute left-0 top-full mt-1 z-40 w-44 bg-white border border-slate-200 rounded-lg shadow-lg p-1 text-xs">
                      {(
                        [
                          { id: 'solid', label: 'Garis Bawah Tunggal' },
                          { id: 'double', label: 'Garis Bawah Ganda' },
                          { id: 'dotted', label: 'Garis Bawah Titik-titik' }
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setPrintTextUnderlineStyle(opt.id);
                            setPrintTextUnderline(true);
                            setOpenMenu(null);
                          }}
                          className={`w-full text-left px-2 py-1.5 rounded cursor-pointer ${
                            printTextUnderline && printTextUnderlineStyle === opt.id
                              ? 'bg-blue-50 text-blue-800 font-semibold'
                              : 'hover:bg-slate-100 text-slate-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Strikethrough */}
                <button
                  type="button"
                  onClick={() => setPrintTextStrikethrough(!printTextStrikethrough)}
                  aria-pressed={printTextStrikethrough}
                  title="Coret Tengah (Strikethrough)"
                  className={`${iconBtnBase} w-[26px] h-[25px] border ${
                    printTextStrikethrough
                      ? 'bg-slate-200 text-slate-950 border-slate-400'
                      : 'text-slate-700 border-transparent hover:bg-slate-100'
                  }`}
                >
                  <Strikethrough size={13} />
                </button>

                {/* Subscript */}
                <button
                  type="button"
                  onClick={handleSubscript}
                  aria-pressed={printScriptMode === 'sub'}
                  title="Subscript (x₂)"
                  className={`${iconBtnBase} w-[26px] h-[25px] border ${
                    printScriptMode === 'sub'
                      ? 'bg-slate-200 text-slate-950 border-slate-400'
                      : 'text-slate-700 border-transparent hover:bg-slate-100'
                  }`}
                >
                  <Subscript size={13} />
                </button>

                {/* Superscript */}
                <button
                  type="button"
                  onClick={handleSuperscript}
                  aria-pressed={printScriptMode === 'sup'}
                  title="Superscript (x²)"
                  className={`${iconBtnBase} w-[26px] h-[25px] border ${
                    printScriptMode === 'sup'
                      ? 'bg-slate-200 text-slate-950 border-slate-400'
                      : 'text-slate-700 border-transparent hover:bg-slate-100'
                  }`}
                >
                  <Superscript size={13} />
                </button>

                <div className="w-px h-4 bg-slate-200 mx-0.5" />

                {/* Text Effects & Typography */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => toggleMenu('effects')}
                    aria-expanded={openMenu === 'effects'}
                    title="Efek Teks & Tipografi (Text Effects)"
                    className={`${iconBtnBase} h-[25px] px-1.5 gap-0.5 border ${
                      printTextEffect !== 'none'
                        ? 'bg-blue-50 text-blue-700 border-blue-300'
                        : 'text-blue-700 border-transparent hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className="text-sm font-black leading-none text-blue-600"
                      style={{ textShadow: '0 0 2px rgba(37,99,235,0.45)' }}
                    >
                      A
                    </span>
                    <ChevronDown size={9} className="text-slate-600" />
                  </button>
                  {openMenu === 'effects' && (
                    <div className="absolute left-0 top-full mt-1 z-40 w-44 bg-white border border-slate-200 rounded-lg shadow-lg p-1 text-xs">
                      {(
                        [
                          { id: 'none', label: 'Standar Polos' },
                          { id: 'shadow', label: 'Bayangan Halus' },
                          { id: 'outline', label: 'Garis Tepi Tegas' }
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setPrintTextEffect(opt.id);
                            setOpenMenu(null);
                            showSaveNotification(`Efek teks diatur: ${opt.label}`);
                          }}
                          className={`w-full text-left px-2 py-1.5 rounded cursor-pointer flex items-center gap-1.5 ${
                            printTextEffect === opt.id
                              ? 'bg-blue-50 text-blue-800 font-semibold'
                              : 'hover:bg-slate-100 text-slate-800'
                          }`}
                        >
                          <Sparkles size={11} />
                          <span>{opt.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Text Highlight Color */}
                <div className="relative inline-flex items-center">
                  <button
                    type="button"
                    onClick={() =>
                      setPrintHighlightColor(
                        printHighlightColor === 'transparent' ? '#fef08a' : 'transparent'
                      )
                    }
                    title="Warna Sorotan Teks (Text Highlight Color)"
                    className={`${iconBtnBase} flex-col w-[24px] h-[25px] rounded-r-none border ${
                      printHighlightColor !== 'transparent'
                        ? 'bg-amber-50 border-amber-300'
                        : 'border-transparent hover:bg-slate-100'
                    }`}
                  >
                    <Highlighter size={12} className="text-slate-700" />
                    <span
                      className="w-3.5 h-[3px] rounded-xs mt-0.5"
                      style={{
                        backgroundColor:
                          printHighlightColor === 'transparent' ? '#facc15' : printHighlightColor
                      }}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleMenu('highlight')}
                    title="Pilih warna stabilo"
                    className={`${iconBtnBase} w-[13px] h-[25px] rounded-l-none text-slate-600 hover:bg-slate-100`}
                  >
                    <ChevronDown size={9} />
                  </button>
                  {openMenu === 'highlight' && (
                    <div className="absolute left-0 top-full mt-1 z-40 w-44 bg-white border border-slate-200 rounded-lg shadow-lg p-1.5 text-xs">
                      {HIGHLIGHT_COLORS.map((c) => (
                        <button
                          key={c.label}
                          type="button"
                          onClick={() => {
                            setPrintHighlightColor(c.value);
                            setOpenMenu(null);
                            showSaveNotification(`Warna sorotan: ${c.label}`);
                          }}
                          className={`w-full text-left px-2 py-1 rounded flex items-center gap-2 cursor-pointer ${
                            printHighlightColor === c.value
                              ? 'bg-blue-50 text-blue-800 font-semibold'
                              : 'hover:bg-slate-100 text-slate-800'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded border border-slate-300 shrink-0"
                            style={{ backgroundColor: c.value === 'transparent' ? '#ffffff' : c.value }}
                          />
                          <span>{c.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Font Color */}
                <div className="relative inline-flex items-center">
                  <button
                    type="button"
                    onClick={() =>
                      setPrintTextColor(printTextColor === '#000000' ? '#1e3a8a' : '#000000')
                    }
                    title="Warna Huruf (Font Color)"
                    className={`${iconBtnBase} flex-col w-[24px] h-[25px] rounded-r-none text-slate-800 hover:bg-slate-100`}
                  >
                    <span className="text-[12px] font-bold leading-none">A</span>
                    <span
                      className="w-3.5 h-[3px] rounded-xs mt-0.5"
                      style={{
                        backgroundColor: printTextColor === '#000000' ? '#dc2626' : printTextColor
                      }}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleMenu('fontColor')}
                    title="Pilih warna huruf"
                    className={`${iconBtnBase} w-[13px] h-[25px] rounded-l-none text-slate-600 hover:bg-slate-100`}
                  >
                    <ChevronDown size={9} />
                  </button>
                  {openMenu === 'fontColor' && (
                    <div className="absolute left-0 top-full mt-1 z-40 w-44 bg-white border border-slate-200 rounded-lg shadow-lg p-1.5 text-xs">
                      {FONT_COLORS.map((c) => (
                        <button
                          key={c.value}
                          type="button"
                          onClick={() => {
                            setPrintTextColor(c.value);
                            setOpenMenu(null);
                            showSaveNotification(`Warna huruf: ${c.label}`);
                          }}
                          className={`w-full text-left px-2 py-1 rounded flex items-center gap-2 cursor-pointer ${
                            printTextColor === c.value
                              ? 'bg-blue-50 text-blue-800 font-semibold'
                              : 'hover:bg-slate-100 text-slate-800'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded border border-slate-300 shrink-0"
                            style={{ backgroundColor: c.value }}
                          />
                          <span>{c.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="text-center text-[10px] text-slate-500 mt-1 leading-none">Font</div>
          </div>

          {/* GROUP 3: PARAGRAPH */}
          <div className="flex flex-col justify-between pr-2">
            <div className="space-y-1">
              {/* Paragraph Row 1 */}
              <div className="flex items-center gap-0.5">
                {/* Decrease Indent */}
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.max(0, printTextIndentPx - 8);
                    setPrintTextIndentPx(next);
                    showSaveNotification(`Indentasi paragraf: ${next}px`);
                  }}
                  title="Kurangi Indentasi (Decrease Indent)"
                  className={`${iconBtnBase} w-[25px] h-[25px] text-slate-700 hover:bg-slate-100`}
                >
                  <IndentDecrease size={14} />
                </button>

                {/* Increase Indent */}
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.min(40, printTextIndentPx + 8);
                    setPrintTextIndentPx(next);
                    showSaveNotification(`Indentasi paragraf: ${next}px`);
                  }}
                  title="Tambah Indentasi (Increase Indent)"
                  className={`${iconBtnBase} w-[25px] h-[25px] text-slate-700 hover:bg-slate-100`}
                >
                  <IndentIncrease size={14} />
                </button>

                <div className="w-px h-4 bg-slate-200 mx-0.5" />

                {/* Sort A-Z */}
                <button
                  type="button"
                  onClick={onToggleSortOrder}
                  aria-pressed={subjectSortOrder !== 'default'}
                  title={
                    subjectSortOrder === 'default'
                      ? 'Urutkan Mata Pelajaran A → Z'
                      : subjectSortOrder === 'asc'
                      ? 'Urutkan Mata Pelajaran Z → A'
                      : 'Kembalikan Urutan Asli Mata Pelajaran'
                  }
                  className={`${iconBtnBase} w-[26px] h-[25px] border ${
                    subjectSortOrder !== 'default'
                      ? 'bg-blue-50 text-blue-800 border-blue-300'
                      : 'text-slate-700 border-transparent hover:bg-slate-100'
                  }`}
                >
                  <ArrowDownAZ size={14} className="text-blue-700" />
                </button>

                {/* Show / Hide Formatting Marks ¶ */}
                <button
                  type="button"
                  onClick={onToggleFormattingMarks}
                  aria-pressed={showFormattingMarks}
                  title="Tampilkan / Sembunyikan Tanda Paragraf & Batas Kertas (¶)"
                  className={`${iconBtnBase} w-[25px] h-[25px] border ${
                    showFormattingMarks
                      ? 'bg-blue-50 text-blue-800 border-blue-300'
                      : 'text-slate-700 border-transparent hover:bg-slate-100'
                  }`}
                >
                  <Pilcrow size={14} />
                </button>
              </div>

              {/* Paragraph Row 2 */}
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setPrintTextAlign('left')}
                  aria-pressed={printTextAlign === 'left'}
                  title="Rata Kiri (Align Left)"
                  className={`${iconBtnBase} w-[26px] h-[25px] border ${
                    printTextAlign === 'left'
                      ? 'bg-slate-200 text-slate-950 border-slate-400'
                      : 'text-slate-700 border-transparent hover:bg-slate-100'
                  }`}
                >
                  <AlignLeft size={14} />
                </button>

                <button
                  type="button"
                  onClick={() => setPrintTextAlign('center')}
                  aria-pressed={printTextAlign === 'center'}
                  title="Rata Tengah (Center)"
                  className={`${iconBtnBase} w-[26px] h-[25px] border ${
                    printTextAlign === 'center'
                      ? 'bg-slate-200 text-slate-950 border-slate-400'
                      : 'text-slate-700 border-transparent hover:bg-slate-100'
                  }`}
                >
                  <AlignCenter size={14} />
                </button>

                <button
                  type="button"
                  onClick={() => setPrintTextAlign('right')}
                  aria-pressed={printTextAlign === 'right'}
                  title="Rata Kanan (Align Right)"
                  className={`${iconBtnBase} w-[26px] h-[25px] border ${
                    printTextAlign === 'right'
                      ? 'bg-slate-200 text-slate-950 border-slate-400'
                      : 'text-slate-700 border-transparent hover:bg-slate-100'
                  }`}
                >
                  <AlignRight size={14} />
                </button>

                <button
                  type="button"
                  onClick={() => setPrintTextAlign('justify')}
                  aria-pressed={printTextAlign === 'justify'}
                  title="Rata Kanan Kiri (Justify)"
                  className={`${iconBtnBase} w-[26px] h-[25px] border ${
                    printTextAlign === 'justify'
                      ? 'bg-slate-200 text-slate-950 border-slate-400'
                      : 'text-slate-700 border-transparent hover:bg-slate-100'
                  }`}
                >
                  <AlignJustify size={14} />
                </button>

                <div className="w-px h-4 bg-slate-200 mx-0.5" />

                {/* Line and Paragraph Spacing */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => toggleMenu('lineSpacing')}
                    aria-expanded={openMenu === 'lineSpacing'}
                    title={`Spasi Baris & Paragraf (Saat ini: ${printLineHeight})`}
                    className={`${iconBtnBase} h-[25px] px-1.5 gap-0.5 text-slate-700 hover:bg-slate-100`}
                  >
                    <span className="text-[11px] font-bold text-blue-700 leading-none">↕</span>
                    <AlignJustify size={12} />
                    <ChevronDown size={9} />
                  </button>
                  {openMenu === 'lineSpacing' && (
                    <div className="absolute right-0 top-full mt-1 z-40 w-44 bg-white border border-slate-200 rounded-lg shadow-lg p-1 text-xs">
                      {LINE_SPACING_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setPrintLineHeight(opt.value);
                            setOpenMenu(null);
                            showSaveNotification(`Spasi baris diatur ke ${opt.value}`);
                          }}
                          className={`w-full text-left px-2 py-1.5 rounded cursor-pointer ${
                            printLineHeight === opt.value
                              ? 'bg-blue-50 text-blue-800 font-semibold'
                              : 'hover:bg-slate-100 text-slate-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Shading */}
                <div className="relative inline-flex items-center">
                  <button
                    type="button"
                    onClick={() =>
                      setPrintTableShading(printTableShading === '#ffffff' ? '#f1f5f9' : '#ffffff')
                    }
                    title="Warna Latar Kepala Tabel (Shading)"
                    className={`${iconBtnBase} flex-col w-[24px] h-[25px] rounded-r-none border ${
                      printTableShading !== '#ffffff'
                        ? 'bg-blue-50 border-blue-300'
                        : 'border-transparent hover:bg-slate-100'
                    }`}
                  >
                    <PaintBucket size={12} className="text-slate-700" />
                    <span
                      className="w-3.5 h-[3px] rounded-xs mt-0.5 border border-slate-300"
                      style={{ backgroundColor: printTableShading }}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleMenu('shading')}
                    title="Pilih warna shading tabel"
                    className={`${iconBtnBase} w-[13px] h-[25px] rounded-l-none text-slate-600 hover:bg-slate-100`}
                  >
                    <ChevronDown size={9} />
                  </button>
                  {openMenu === 'shading' && (
                    <div className="absolute right-0 top-full mt-1 z-40 w-44 bg-white border border-slate-200 rounded-lg shadow-lg p-1.5 text-xs">
                      {SHADING_COLORS.map((c) => (
                        <button
                          key={c.value}
                          type="button"
                          onClick={() => {
                            setPrintTableShading(c.value);
                            setOpenMenu(null);
                            showSaveNotification(`Warna shading tabel: ${c.label}`);
                          }}
                          className={`w-full text-left px-2 py-1 rounded flex items-center gap-2 cursor-pointer ${
                            printTableShading === c.value
                              ? 'bg-blue-50 text-blue-800 font-semibold'
                              : 'hover:bg-slate-100 text-slate-800'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded border border-slate-300 shrink-0"
                            style={{ backgroundColor: c.value }}
                          />
                          <span>{c.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Borders */}
                <div className="relative inline-flex items-center">
                  <button
                    type="button"
                    onClick={() =>
                      setPrintBorderPreset(printBorderPreset === 'solid' ? 'thick' : 'solid')
                    }
                    title="Garis Tepi Tabel (Borders)"
                    className={`${iconBtnBase} w-[24px] h-[25px] rounded-r-none border ${
                      printBorderPreset !== 'solid'
                        ? 'bg-blue-50 text-blue-800 border-blue-300'
                        : 'text-slate-700 border-transparent hover:bg-slate-100'
                    }`}
                  >
                    <Grid2x2 size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleMenu('borders')}
                    title="Pilih gaya garis tabel"
                    className={`${iconBtnBase} w-[13px] h-[25px] rounded-l-none text-slate-600 hover:bg-slate-100`}
                  >
                    <ChevronDown size={9} />
                  </button>
                  {openMenu === 'borders' && (
                    <div className="absolute right-0 top-full mt-1 z-40 w-48 bg-white border border-slate-200 rounded-lg shadow-lg p-1 text-xs">
                      {(
                        [
                          { id: 'solid', label: 'Semua Garis Standar (1px)' },
                          { id: 'thick', label: 'Garis Tegas Tebal (1.5px)' },
                          { id: 'subtle', label: 'Garis Halus Abu-abu' },
                          { id: 'none', label: 'Tanpa Garis Batas' }
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setPrintBorderPreset(opt.id);
                            setOpenMenu(null);
                            showSaveNotification(`Garis tabel: ${opt.label}`);
                          }}
                          className={`w-full text-left px-2 py-1.5 rounded cursor-pointer ${
                            printBorderPreset === opt.id
                              ? 'bg-blue-50 text-blue-800 font-semibold'
                              : 'hover:bg-slate-100 text-slate-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="text-center text-[10px] text-slate-500 mt-1 leading-none">
              Paragraph
            </div>
          </div>
        </div>

        {/* Collapse ribbon toggle */}
        <div className="flex items-start pl-1">
          <button
            type="button"
            onClick={() => setIsRibbonCollapsed(true)}
            title="Sembunyikan Pita Format"
            aria-label="Sembunyikan Pita Format"
            className="w-6 h-6 inline-flex items-center justify-center rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
          >
            <ChevronUp size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};
