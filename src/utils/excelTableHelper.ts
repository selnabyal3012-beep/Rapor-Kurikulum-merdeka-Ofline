import XLSX from 'xlsx-js-style';

export interface StyledExcelSheetOptions {
  title: string;
  subtitle?: string;
  headers: string[];
  rows: (string | number | undefined | null)[][];
  /** Minimal jumlah baris bernomor pada tabel (baris kosong berbingkai zebra otomatis ditambahkan jika kurang) */
  minTotalRows?: number;
  /** Tambahan baris kosong bernomor di bawah data (jika minTotalRows tidak mencukupi) */
  extraBlankRows?: number;
  /** Apakah kolom pertama adalah 'NO' (jika true dan rows belum punya kolom NO, tidak dipakai; caller biasa menyertakan 'NO') */
  customColWidths?: { wch: number }[];
  /** Aktifkan panah AutoFilter Excel di baris header tabel (default: true) */
  enableAutoFilter?: boolean;
  /** Jumlah baris footer ringkasan di akhir `rows` (mis. Jumlah / Rata-rata) agar diberi penekanan bold */
  summaryRowCount?: number;
}

const FONT_NAME = 'Calibri';

const TITLE_STYLE = {
  font: { name: FONT_NAME, sz: 11, bold: true, color: { rgb: '111827' } },
  alignment: { horizontal: 'left', vertical: 'center' }
};

const SUBTITLE_STYLE = {
  font: { name: FONT_NAME, sz: 10, bold: false, color: { rgb: '1F2937' } },
  alignment: { horizontal: 'left', vertical: 'center' }
};

const HEADER_BORDER = {
  top: { style: 'thin', color: { rgb: '76933C' } },
  bottom: { style: 'thin', color: { rgb: '76933C' } },
  left: { style: 'thin', color: { rgb: 'D7E4BC' } },
  right: { style: 'thin', color: { rgb: 'D7E4BC' } }
};

const DATA_BORDER = {
  top: { style: 'thin', color: { rgb: 'C4D79B' } },
  bottom: { style: 'thin', color: { rgb: 'C4D79B' } },
  left: { style: 'thin', color: { rgb: 'D7E4BC' } },
  right: { style: 'thin', color: { rgb: 'D7E4BC' } }
};

const SUMMARY_BORDER = {
  top: { style: 'thin', color: { rgb: '9BBB59' } },
  bottom: { style: 'thin', color: { rgb: '76933C' } },
  left: { style: 'thin', color: { rgb: 'C4D79B' } },
  right: { style: 'thin', color: { rgb: 'C4D79B' } }
};

const HEADER_STYLE = {
  font: { name: FONT_NAME, sz: 10.5, bold: true, color: { rgb: 'FFFFFF' } },
  fill: { patternType: 'solid', fgColor: { rgb: '9BBB59' } },
  border: HEADER_BORDER,
  alignment: { horizontal: 'left', vertical: 'center', wrapText: true }
};

function isTextIdentifierColumn(headerName: string): boolean {
  const lower = (headerName || '').toLowerCase();
  return (
    lower.includes('nisn') ||
    lower.includes('nis') ||
    lower.includes('nip') ||
    lower.includes('nik') ||
    lower.includes('telp') ||
    lower.includes('hp') ||
    lower.includes('kode') ||
    lower.includes('npsn') ||
    lower.includes('pos')
  );
}

function isLongTextColumn(headerName: string): boolean {
  const lower = (headerName || '').toLowerCase();
  return (
    lower.includes('tujuan') ||
    lower.includes('rumusan') ||
    lower.includes('deskripsi') ||
    lower.includes('catatan') ||
    lower.includes('indikator') ||
    lower.includes('materi') ||
    lower.includes('lingkup') ||
    lower.includes('alamat') ||
    lower.includes('keterangan') ||
    lower.includes('capaian') ||
    lower.includes('uraian') ||
    lower.includes('kegiatan') ||
    lower.includes('alasan')
  );
}

function computeDefaultColWidths(
  headers: string[],
  dataRows: (string | number)[][]
): { wch: number }[] {
  return headers.map((colName, cIdx) => {
    const lower = (colName || '').toLowerCase().trim();
    let maxDataLen = colName.length;
    dataRows.forEach((r) => {
      const val = r[cIdx];
      if (val !== undefined && val !== null) {
        const len = String(val).length;
        if (len > maxDataLen) maxDataLen = len;
      }
    });

    if (lower === 'no' || lower === 'no.' || lower === 'rank') return { wch: 7 };
    if (lower === 'jk' || lower === 'jk (l/p)' || lower === 'l/p') return { wch: 10 };
    if (lower === 'kelas' || lower === 'fase') return { wch: 10 };
    if (lower.includes('semester')) return { wch: 13 };
    if (lower.includes('kode')) return { wch: 14 };
    if (lower.includes('nisn') || lower.includes('nik')) return { wch: 18 };
    if (lower.includes('nis')) return { wch: 14 };
    if (lower.includes('nip')) return { wch: 22 };
    if (lower.includes('lahir') || lower.includes('tanggal')) return { wch: 18 };
    if (lower.includes('nama')) return { wch: Math.min(34, Math.max(24, maxDataLen + 3)) };
    if (lower.includes('mapel') || lower.includes('pelajaran')) return { wch: 30 };
    if (isLongTextColumn(colName)) return { wch: Math.min(54, Math.max(30, maxDataLen + 4)) };
    return { wch: Math.min(36, Math.max(colName.length + 5, Math.min(28, maxDataLen + 4), 12)) };
  });
}

export function buildStyledExcelSheet(options: StyledExcelSheetOptions): XLSX.WorkSheet {
  const {
    title,
    subtitle,
    headers,
    rows,
    minTotalRows = 0,
    extraBlankRows = 0,
    customColWidths,
    enableAutoFilter = true,
    summaryRowCount = 0
  } = options;

  const colCount = headers.length;
  const hasNoCol =
    headers[0] && ['no', 'no.'].includes(headers[0].trim().toLowerCase());

  // Normalize rows to exact header width
  const normalizedDataRows: (string | number)[][] = rows.map((row) =>
    headers.map((_, idx) => {
      const v = row[idx];
      if (v === undefined || v === null) return '';
      return v;
    })
  );

  // Append clean empty numbered rows so templates match the tidy Excel sheet style
  const regularRowCount = Math.max(0, normalizedDataRows.length - summaryRowCount);
  const targetMinRows = Math.max(regularRowCount + extraBlankRows, minTotalRows);
  const blanksNeeded = Math.max(0, targetMinRows - regularRowCount);

  if (blanksNeeded > 0) {
    const summaryTail =
      summaryRowCount > 0 ? normalizedDataRows.splice(regularRowCount, summaryRowCount) : [];
    for (let i = 0; i < blanksNeeded; i++) {
      const blankRow: (string | number)[] = headers.map((_, idx) =>
        idx === 0 && hasNoCol ? regularRowCount + i + 1 : ''
      );
      normalizedDataRows.push(blankRow);
    }
    if (summaryTail.length > 0) {
      normalizedDataRows.push(...summaryTail);
    }
  }

  const aoa: (string | number)[][] = [
    [title],
    ...(subtitle ? [[subtitle]] : []),
    [],
    headers,
    ...normalizedDataRows
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  const headerRowIdx = subtitle ? 3 : 2;
  const firstDataRowIdx = headerRowIdx + 1;
  const lastRowIdx = aoa.length - 1;
  const firstSummaryRowIdx =
    summaryRowCount > 0 ? lastRowIdx - summaryRowCount + 1 : lastRowIdx + 1;

  // Title & Subtitle styles
  const titleAddr = XLSX.utils.encode_cell({ r: 0, c: 0 });
  if (ws[titleAddr]) ws[titleAddr].s = TITLE_STYLE;

  if (subtitle) {
    const subAddr = XLSX.utils.encode_cell({ r: 1, c: 0 });
    if (ws[subAddr]) ws[subAddr].s = SUBTITLE_STYLE;
  }

  // Row heights
  const rowHeights: { hpt?: number }[] = [];
  rowHeights[0] = { hpt: 19 };
  if (subtitle) rowHeights[1] = { hpt: 16 };
  rowHeights[headerRowIdx - 1] = { hpt: 10 };
  rowHeights[headerRowIdx] = { hpt: 22 };

  // Header row styling (Olive green #9BBB59 + white bold text)
  for (let c = 0; c < colCount; c++) {
    const addr = XLSX.utils.encode_cell({ r: headerRowIdx, c });
    if (!ws[addr]) ws[addr] = { t: 's', v: headers[c] ?? '' };
    ws[addr].t = 's';
    ws[addr].s = {
      ...HEADER_STYLE,
      alignment: {
        horizontal: c === 0 && hasNoCol ? 'left' : 'left',
        vertical: 'center',
        wrapText: false
      }
    };
  }

  // AutoFilter dropdown arrows on header row
  if (enableAutoFilter && colCount > 0) {
    const endColLetter = XLSX.utils.encode_col(colCount - 1);
    const filterEndRow = Math.max(headerRowIdx + 1, lastRowIdx + 1);
    ws['!autofilter'] = {
      ref: `A${headerRowIdx + 1}:${endColLetter}${filterEndRow}`
    };
  }

  // Banded zebra-striped rows + borders
  for (let r = firstDataRowIdx; r <= lastRowIdx; r++) {
    const dataOffset = r - firstDataRowIdx;
    const isSummary = r >= firstSummaryRowIdx;
    const isEvenZebra = dataOffset % 2 === 1;
    const bgHex = isSummary ? 'D7E4BC' : isEvenZebra ? 'EBF1DE' : 'FFFFFF';
    rowHeights[r] = { hpt: 18 };

    for (let c = 0; c < colCount; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      if (!ws[addr]) {
        ws[addr] = { t: 's', v: '' };
      }
      const cell = ws[addr];
      const headerName = headers[c] || '';

      if (typeof cell.v === 'string' || (isTextIdentifierColumn(headerName) && cell.v !== '')) {
        cell.v = String(cell.v ?? '');
        cell.t = 's';
      }

      const isNumber = cell.t === 'n' || (c === 0 && hasNoCol && typeof cell.v === 'number');
      const useWrap = isLongTextColumn(headerName);

      cell.s = {
        font: {
          name: FONT_NAME,
          sz: 10.5,
          bold: isSummary,
          color: { rgb: '111827' }
        },
        fill: {
          patternType: 'solid',
          fgColor: { rgb: bgHex }
        },
        border: isSummary ? SUMMARY_BORDER : DATA_BORDER,
        alignment: {
          horizontal: isNumber ? 'right' : 'left',
          vertical: 'center',
          wrapText: useWrap
        }
      };
    }
  }

  ws['!rows'] = rowHeights;
  ws['!cols'] = customColWidths || computeDefaultColWidths(headers, normalizedDataRows);
  ws['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: lastRowIdx, c: Math.max(0, colCount - 1) }
  });

  return ws;
}

export function createStyledWorkbook(): XLSX.WorkBook {
  return XLSX.utils.book_new();
}

export function appendStyledSheet(
  wb: XLSX.WorkBook,
  ws: XLSX.WorkSheet,
  sheetName: string
): void {
  const cleanName = sheetName.replace(/[:\\/?*[\]]/g, '').trim().slice(0, 31) || 'Sheet1';
  XLSX.utils.book_append_sheet(wb, ws, cleanName);
}

export function saveStyledWorkbook(wb: XLSX.WorkBook, filename: string): void {
  XLSX.writeFile(wb, filename);
}
