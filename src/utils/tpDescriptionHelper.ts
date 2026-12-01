import {
  LearningObjective,
  ClassLevel,
  KkmGlobalSettings,
  KktpRangeItem,
  BobotNilaiRapor
} from '../types';

const FALLBACK_KKTP_RANGES: KktpRangeItem[] = [
  {
    id: 'sangat_baik',
    min: 88,
    max: 100,
    predikat: 'Sangat Baik',
    labelPredikat: 'Sangat baik',
    kalimatAwal: 'Menunjukkan penguasaan yang sangat baik dalam'
  },
  {
    id: 'baik',
    min: 74,
    max: 87,
    predikat: 'Baik',
    labelPredikat: 'Baik',
    kalimatAwal: 'Menunjukkan penguasaan yang baik dalam'
  },
  {
    id: 'cukup',
    min: 60,
    max: 73,
    predikat: 'Cukup',
    labelPredikat: 'Cukup',
    kalimatAwal: 'Menunjukkan penguasaan yang cukup dalam'
  },
  {
    id: 'perlu_bimbingan',
    min: 0,
    max: 59,
    predikat: 'Perlu Bimbingan',
    labelPredikat: 'Perlu bimbingan',
    kalimatAwal: 'Perlu bimbingan dalam'
  }
];

export function formatStudentCallName(namaSiswa?: string, namaPanggilan?: string): string {
  const nick = (namaPanggilan || '').trim();
  if (nick) {
    return nick.charAt(0).toUpperCase() + nick.slice(1).toLowerCase();
  }
  const full = (namaSiswa || '').trim();
  if (!full) return '';
  const firstToken = full.split(/[\s.]+/).find((t) => t.length >= 2) || full.split(/\s+/)[0] || '';
  if (!firstToken) return '';
  return firstToken.charAt(0).toUpperCase() + firstToken.slice(1).toLowerCase();
}

export function resolveKktpRangeForScore(
  nilai: number,
  kktpRanges?: KktpRangeItem[]
): KktpRangeItem {
  const ranges = (kktpRanges && kktpRanges.length > 0 ? kktpRanges : FALLBACK_KKTP_RANGES)
    .slice()
    .sort((a, b) => b.min - a.min);
  const clamped = Math.min(100, Math.max(0, Math.round(nilai)));
  const found = ranges.find((r) => clamped >= r.min && clamped <= r.max);
  if (found) return found;
  return ranges.find((r) => clamped >= r.min) || ranges[ranges.length - 1];
}

export function buildKktpDescriptionSentence(
  scoreVal: number,
  phrase: string,
  kkmSettings?: KkmGlobalSettings,
  callName?: string
): string {
  const cleanPhrase = (phrase || '').trim().replace(/\.+$/, '');
  if (!cleanPhrase) return '';

  const useRangePredikat = kkmSettings?.deskripsiDenganRentangPredikat ?? true;
  const useNickname = kkmSettings?.deskripsiDiawaliNamaPanggilan ?? true;
  const matchedRange = resolveKktpRangeForScore(scoreVal, kkmSettings?.kktpRanges);

  const cukupMin =
    kkmSettings?.kktpRanges?.find((r) => r.id === 'cukup')?.min ?? 60;

  let prefix = useRangePredikat
    ? matchedRange.kalimatAwal.trim()
    : scoreVal < cukupMin
    ? 'Perlu bimbingan dalam'
    : 'Menguasai dalam';

  if (useNickname && callName) {
    const lowerPrefix = prefix.charAt(0).toLowerCase() + prefix.slice(1);
    return `${callName} ${lowerPrefix} ${cleanPhrase}.`;
  }

  return `${prefix} ${cleanPhrase}.`;
}

/**
 * Clean up common teacher prefixes from TP sentences so they integrate
 * smoothly into official report card sentences (e.g. "Siswa mampu memahami..." -> "memahami...")
 */
export function cleanTpPhrase(text: string): string {
  if (!text) return '';
  let cleaned = text.trim();

  // Strip trailing periods
  cleaned = cleaned.replace(/\.+$/, '');

  // Regex patterns to remove Indonesian pedagogical prefixes
  const prefixRegexes = [
    /^(peserta\s+didik\s+mampu\s+)/i,
    /^(peserta\s+didik\s+dapat\s+)/i,
    /^(siswa\s+mampu\s+)/i,
    /^(siswa\s+dapat\s+)/i,
    /^(murid\s+mampu\s+)/i,
    /^(anak\s+mampu\s+)/i,
    /^(mampu\s+)/i,
    /^(dapat\s+)/i,
    /^(diharapkan\s+mampu\s+)/i,
    /^(mampu\s+menunjukkan\s+)/i
  ];

  for (const regex of prefixRegexes) {
    if (regex.test(cleaned)) {
      cleaned = cleaned.replace(regex, '');
      break;
    }
  }

  cleaned = cleaned.trim();
  if (cleaned.length > 0) {
    // lowercase first character if not an acronym or proper noun
    const firstWord = cleaned.split(' ')[0];
    if (firstWord !== firstWord.toUpperCase()) {
      cleaned = cleaned.charAt(0).toLowerCase() + cleaned.slice(1);
    }
  }

  return cleaned;
}

export interface TpDescriptionResult {
  deskripsiRapor: string;
  deskripsiTercapai: string;
  deskripsiPerluPeningkatan: string;
  linkedTpKodes: string[];
  matchedTps: LearningObjective[];
}

export function normalizeSubjectKey(name?: string): string {
  return (name || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function isAgamaSubjectName(mapelName: string): boolean {
  return normalizeSubjectKey(mapelName).includes('agama');
}

export function isPancasilaSubjectName(mapelName: string): boolean {
  const n = normalizeSubjectKey(mapelName);
  return (
    n === 'pendidikan pancasila' ||
    n === 'pancasila' ||
    n === 'ppkn' ||
    n === 'pkn' ||
    n.includes('pendidikan pancasila') ||
    n.includes('pancasila dan kewarganegaraan')
  );
}

export function isPjokSubjectName(mapelName: string): boolean {
  const n = normalizeSubjectKey(mapelName);
  return (
    n === 'pjok' ||
    n === 'penjas' ||
    n.includes('pendidikan jasmani') ||
    n.includes('olahraga, dan kesehatan') ||
    n.includes('olahraga dan kesehatan')
  );
}

export function isIpasSubjectName(mapelName: string): boolean {
  const n = normalizeSubjectKey(mapelName);
  return (
    n === 'ipas' ||
    n.includes('ilmu pengetahuan alam dan sosial')
  );
}

export function matchesCanonicalSubject(scoreMapel: string, catalogMapel: string): boolean {
  const a = normalizeSubjectKey(scoreMapel);
  const b = normalizeSubjectKey(catalogMapel);
  if (!a || !b) return false;
  if (a === b) return true;

  if (isAgamaSubjectName(a) && isAgamaSubjectName(b)) {
    const religions = ['islam', 'kristen', 'protestan', 'katolik', 'hindu', 'buddha', 'budha', 'khonghucu', 'konghucu'];
    const aRel = religions.find((r) => a.includes(r));
    const bRel = religions.find((r) => b.includes(r));
    if (aRel && bRel) {
      if ((aRel === 'kristen' || aRel === 'protestan') && (bRel === 'kristen' || bRel === 'protestan')) return true;
      if ((aRel === 'buddha' || aRel === 'budha') && (bRel === 'buddha' || bRel === 'budha')) return true;
      if ((aRel === 'khonghucu' || aRel === 'konghucu') && (bRel === 'khonghucu' || bRel === 'konghucu')) return true;
      return aRel === bRel;
    }
    return true;
  }

  if (isPancasilaSubjectName(a) && isPancasilaSubjectName(b)) return true;
  if (isPjokSubjectName(a) && isPjokSubjectName(b)) return true;
  if (isIpasSubjectName(a) && isIpasSubjectName(b)) return true;

  return false;
}

export function resolveBobotForSubject(
  kkmSettings: KkmGlobalSettings | undefined,
  mapelName: string
): BobotNilaiRapor {
  const globalBobot: BobotNilaiRapor = {
    namaPenilaianTp: kkmSettings?.bobot?.namaPenilaianTp || 'SUMATIF TUJUAN PEMBELAJARAN',
    bobotTp: kkmSettings?.bobot?.bobotTp ?? 1,
    bobotLm: kkmSettings?.bobot?.bobotLm ?? 1,
    bobotSas: kkmSettings?.bobot?.bobotSas ?? 2
  };

  const perMapel = kkmSettings?.bobotPerMapel;
  if (!perMapel || !mapelName) return globalBobot;

  if (perMapel[mapelName]) {
    return {
      namaPenilaianTp: perMapel[mapelName].namaPenilaianTp || globalBobot.namaPenilaianTp,
      bobotTp: perMapel[mapelName].bobotTp ?? globalBobot.bobotTp,
      bobotLm: perMapel[mapelName].bobotLm ?? globalBobot.bobotLm,
      bobotSas: perMapel[mapelName].bobotSas ?? globalBobot.bobotSas
    };
  }

  const targetNorm = normalizeSubjectKey(mapelName);
  const matchedKey = Object.keys(perMapel).find(
    (k) => normalizeSubjectKey(k) === targetNorm || matchesCanonicalSubject(k, mapelName)
  );
  if (matchedKey && perMapel[matchedKey]) {
    const custom = perMapel[matchedKey];
    return {
      namaPenilaianTp: custom.namaPenilaianTp || globalBobot.namaPenilaianTp,
      bobotTp: custom.bobotTp ?? globalBobot.bobotTp,
      bobotLm: custom.bobotLm ?? globalBobot.bobotLm,
      bobotSas: custom.bobotSas ?? globalBobot.bobotSas
    };
  }

  return globalBobot;
}

export function normalizeAgamaKey(agama?: string): string {
  const raw = (agama || '').trim();
  if (!raw) return 'Semua';
  const lower = raw.toLowerCase();
  if (lower === 'semua' || lower === 'semua agama' || lower === 'umum') return 'Semua';
  if (lower.includes('islam')) return 'Islam';
  if (lower.includes('katolik')) return 'Katolik';
  if (lower.includes('kristen') || lower.includes('protestan')) return 'Kristen';
  if (lower.includes('hindu') || lower.includes('indhu')) return 'Hindu';
  if (lower.includes('buddha') || lower.includes('budha')) return 'Buddha';
  if (lower.includes('khonghucu') || lower.includes('konghucu')) return 'Khonghucu';
  return raw;
}

export function getLingkupMateriScopeKey(
  kelas: ClassLevel | string,
  mapelName: string,
  agama?: string
): string {
  if (isAgamaSubjectName(mapelName)) {
    return `${kelas}::${mapelName}::${normalizeAgamaKey(agama)}`;
  }
  return `${kelas}::${mapelName}`;
}

export function resolveLingkupMateriTitles(
  allTitles: Record<string, Record<string, string>> | undefined,
  kelas: ClassLevel | string,
  mapelName: string,
  agama?: string
): Record<string, string> {
  if (!allTitles) return {};
  if (isAgamaSubjectName(mapelName)) {
    const agamaKey = normalizeAgamaKey(agama);
    const agamaScoped = allTitles[`${kelas}::${mapelName}::${agamaKey}`];
    if (agamaScoped) return agamaScoped;
    if (agamaKey === 'Semua') {
      return allTitles[`${kelas}::${mapelName}`] || {};
    }
    return {};
  }
  return allTitles[`${kelas}::${mapelName}`] || {};
}

function matchesSpecificReligionTp(tp: LearningObjective, targetAgamaNorm: string): boolean {
  const tpAgamaNorm = normalizeAgamaKey(tp.agama).toLowerCase();
  const tpMapel = (tp.mataPelajaran || '').toLowerCase();

  if (tpAgamaNorm === targetAgamaNorm) return true;
  if (targetAgamaNorm === 'kristen') {
    return tpMapel.includes('kristen') || tpMapel.includes('protestan');
  }
  if (targetAgamaNorm === 'katolik') {
    return tpMapel.includes('katolik');
  }
  if (targetAgamaNorm === 'islam') {
    return tpMapel.includes('islam');
  }
  if (targetAgamaNorm === 'hindu') {
    return tpMapel.includes('hindu') || tpMapel.includes('indhu');
  }
  if (targetAgamaNorm === 'buddha') {
    return tpMapel.includes('buddha') || tpMapel.includes('budha');
  }
  if (targetAgamaNorm === 'khonghucu') {
    return tpMapel.includes('khonghucu') || tpMapel.includes('konghucu');
  }
  return tpMapel.includes(targetAgamaNorm);
}

export function getMatchedTpsForSubjectAndStudent(
  mapelName: string,
  kelas: ClassLevel | string,
  allTPs: LearningObjective[],
  agamaSiswa?: string,
  strictAgamaIsolation = false
): LearningObjective[] {
  const isAgamaSubject = isAgamaSubjectName(mapelName);
  const agamaKey = normalizeAgamaKey(agamaSiswa);
  const normAgama = agamaKey.toLowerCase();

  if (isAgamaSubject) {
    if (normAgama !== 'semua') {
      const specificTps = allTPs.filter((tp) => {
        const kelasMatch = !kelas || tp.kelas === kelas;
        if (!kelasMatch) return false;
        return matchesSpecificReligionTp(tp, normAgama);
      });
      if (specificTps.length > 0 || strictAgamaIsolation) {
        return specificTps;
      }
      // Fallback hanya ke TP umum ('Semua'), jangan pernah bocor ke agama lain
      return allTPs.filter((tp) => {
        const kelasMatch = !kelas || tp.kelas === kelas;
        if (!kelasMatch) return false;
        const mapelMatch = isAgamaSubjectName(tp.mataPelajaran);
        const tpAgamaKey = normalizeAgamaKey(tp.agama);
        return mapelMatch && tpAgamaKey === 'Semua';
      });
    }

    // Jika filter Agama = 'Semua': pada mode strict (edit), hanya tampilkan TP bertanda 'Semua'
    return allTPs.filter((tp) => {
      const kelasMatch = !kelas || tp.kelas === kelas;
      if (!kelasMatch) return false;
      const mapelMatch = isAgamaSubjectName(tp.mataPelajaran);
      if (!mapelMatch) return false;
      if (strictAgamaIsolation) {
        return normalizeAgamaKey(tp.agama) === 'Semua';
      }
      return true;
    });
  }

  const exactMatches = allTPs.filter((tp) => {
    const kelasMatch = !kelas || tp.kelas === kelas;
    return (
      kelasMatch &&
      tp.mataPelajaran.trim().toLowerCase() === mapelName.trim().toLowerCase()
    );
  });
  if (exactMatches.length > 0) return exactMatches;

  return allTPs.filter((tp) => {
    const kelasMatch = !kelas || tp.kelas === kelas;
    return kelasMatch && matchesCanonicalSubject(tp.mataPelajaran, mapelName);
  });
}

/**
 * Generates official Kurikulum Merdeka report card descriptions dynamically
 * linked to the active Tujuan Pembelajaran (TP) for a specific subject and class.
 */
export function generateReportDescriptionFromTP(
  mapelName: string,
  kelas: ClassLevel | string,
  nilaiAkhir: number,
  allTPs: LearningObjective[],
  namaSiswa?: string,
  agamaSiswa?: string,
  kkmSettings?: KkmGlobalSettings,
  studentNickname?: string
): TpDescriptionResult {
  const matchedTps = getMatchedTpsForSubjectAndStudent(mapelName, kelas, allTPs, agamaSiswa);
  const linkedTpKodes = matchedTps.map((tp) => tp.kodeTp);
  const callName = formatStudentCallName(namaSiswa, studentNickname);

  // If no TP exists yet for this class, fallback to clean subject-based phrases
  if (matchedTps.length === 0) {
    const genericTp1 = `memahami materi inti pembelajaran ${mapelName}`;
    const genericTp2 = `mempraktikkan keterampilan dasar pembelajaran ${mapelName}`;
    const tercapai = buildKktpDescriptionSentence(nilaiAkhir, genericTp1, kkmSettings, callName);
    const perlu = buildKktpDescriptionSentence(nilaiAkhir, genericTp2, kkmSettings, callName);
    const perluNoName = buildKktpDescriptionSentence(nilaiAkhir, genericTp2, kkmSettings, undefined);

    return {
      deskripsiRapor: `${tercapai} ${perluNoName}`.trim(),
      deskripsiTercapai: tercapai,
      deskripsiPerluPeningkatan: perlu,
      linkedTpKodes: [],
      matchedTps: []
    };
  }

  const phrase1 = cleanTpPhrase(matchedTps[0].tujuanPembelajaran);
  const phrase2 = matchedTps[1]
    ? cleanTpPhrase(matchedTps[1].tujuanPembelajaran)
    : matchedTps.length > 2
    ? cleanTpPhrase(matchedTps[2].tujuanPembelajaran)
    : '';

  const deskripsiTercapai = buildKktpDescriptionSentence(nilaiAkhir, phrase1, kkmSettings, callName);
  const deskripsiPerluPeningkatan = phrase2
    ? buildKktpDescriptionSentence(nilaiAkhir, phrase2, kkmSettings, callName)
    : '';
  const deskripsiPerluNoName = phrase2
    ? buildKktpDescriptionSentence(nilaiAkhir, phrase2, kkmSettings, undefined)
    : '';
  const deskripsiRapor = deskripsiPerluNoName
    ? `${deskripsiTercapai} ${deskripsiPerluNoName}`
    : deskripsiTercapai;

  return {
    deskripsiRapor,
    deskripsiTercapai,
    deskripsiPerluPeningkatan,
    linkedTpKodes,
    matchedTps
  };
}

/**
 * Automatically adjusts the subject name for religion according to the student's religion
 * e.g. "Pendidikan Agama dan Budi Pekerti" + "Katolik" -> "Pendidikan Agama Katolik dan Budi Pekerti"
 */
export function getNamaPelajaranAgama(baseMapelName: string, agama?: string): string {
  if (!baseMapelName) return '';
  const lowerBase = baseMapelName.toLowerCase();
  if (!lowerBase.includes('agama')) {
    return baseMapelName;
  }
  const cleanAgama = (agama || '').trim();
  if (!cleanAgama) return baseMapelName;

  const lowerAgama = cleanAgama.toLowerCase();
  if (lowerBase.includes(lowerAgama)) {
    return baseMapelName;
  }

  // Indonesian standard Kurikulum Merdeka subject title for religion:
  return `Pendidikan Agama ${cleanAgama} dan Budi Pekerti`;
}

export function getPredikatFromScore(
  nilai: number,
  kktpRanges?: KktpRangeItem[]
): 'Sangat Baik' | 'Baik' | 'Cukup' | 'Perlu Bimbingan' {
  return resolveKktpRangeForScore(nilai, kktpRanges).predikat;
}

export function getCapaianFromScore(
  nilai: number,
  kktpRanges?: KktpRangeItem[]
): 'Sangat Baik' | 'Baik' | 'Cukup' | 'Perlu Pendampingan' {
  const predikat = resolveKktpRangeForScore(nilai, kktpRanges).predikat;
  if (predikat === 'Perlu Bimbingan') return 'Perlu Pendampingan';
  return predikat;
}

export function clampScore(val: any): number {
  const num = Number(val);
  if (isNaN(num)) return 0;
  return Math.min(100, Math.max(0, Math.round(num)));
}

export const SCORE_INPUT_FIELDS = [
  'formatif',
  'sumatif',
  'ph1',
  'ph2',
  'ph3',
  'pts',
  'pas',
  'praktik',
] as const;

export type ScoreInputField = (typeof SCORE_INPUT_FIELDS)[number];

export function calculateScoreSummaryFromFreeInputs(
  score: Partial<Record<ScoreInputField, number | undefined>>,
  fields: readonly ScoreInputField[] = SCORE_INPUT_FIELDS
): { jumlahNilai: number; nilaiAkhir: number; filledCount: number } {
  const filled = fields
    .map((key) => score[key])
    .filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));
  const jumlahNilai = filled.reduce((acc, v) => acc + v, 0);
  const nilaiAkhir = filled.length > 0 ? clampScore(Math.round(jumlahNilai / filled.length)) : 0;
  return { jumlahNilai, nilaiAkhir, filledCount: filled.length };
}

export const TP_COLUMN_KEYS = [
  'tp1', 'tp2', 'tp3', 'tp4', 'tp5', 'tp6',
  'tp7', 'tp8', 'tp9', 'tp10', 'tp11', 'tp12'
] as const;

export const LM_COLUMN_KEYS = [
  'lm1', 'lm2', 'lm3', 'lm4', 'lm5', 'lm6', 'lm7', 'lm8'
] as const;

export interface KurikulumMerdekaScoreInput {
  tpScores?: Record<string, number | undefined>;
  lmScores?: Record<string, number | undefined>;
  sasNonTes?: number;
  sasTes?: number;
}

export function hasKurikulumMerdekaInputs(score: KurikulumMerdekaScoreInput): boolean {
  const tpCount = Object.values(score.tpScores || {}).filter(
    (v): v is number => typeof v === 'number' && !Number.isNaN(v)
  ).length;
  const lmCount = Object.values(score.lmScores || {}).filter(
    (v): v is number => typeof v === 'number' && !Number.isNaN(v)
  ).length;
  const hasSas =
    (typeof score.sasNonTes === 'number' && !Number.isNaN(score.sasNonTes)) ||
    (typeof score.sasTes === 'number' && !Number.isNaN(score.sasTes));
  return tpCount > 0 || lmCount > 0 || hasSas;
}


export function extractTpSlotIndex(kodeTp?: string): number | null {
  if (!kodeTp) return null;
  const match = kodeTp.trim().match(/^(?:tp[\s_-]*)?0*(\d{1,2})$/i);
  if (!match) return null;
  const num = parseInt(match[1], 10);
  if (num >= 1 && num <= TP_COLUMN_KEYS.length) {
    return num - 1;
  }
  return null;
}

export function resolveTpSlots(matchedTps: LearningObjective[]): (LearningObjective | undefined)[] {
  const slots: (LearningObjective | undefined)[] = Array(TP_COLUMN_KEYS.length).fill(undefined);
  const leftovers: LearningObjective[] = [];

  matchedTps.forEach((tp) => {
    const slotIdx = extractTpSlotIndex(tp.kodeTp);
    if (slotIdx !== null && !slots[slotIdx]) {
      slots[slotIdx] = tp;
    } else {
      leftovers.push(tp);
    }
  });

  leftovers.forEach((tp) => {
    const emptyIdx = slots.findIndex((s) => s === undefined);
    if (emptyIdx >= 0) {
      slots[emptyIdx] = tp;
    }
  });

  return slots;
}

export function calculateKurikulumMerdekaScores(
  score: KurikulumMerdekaScoreInput & Partial<Record<ScoreInputField, number | undefined>>,
  matchedTps: LearningObjective[],
  mapelName: string,
  lingkupMateriTitles?: Record<string, string>,
  kkmSettings?: KkmGlobalSettings,
  studentCallName?: string
): {
  naSumatifTp: number | undefined;
  naSumatifLm: number | undefined;
  naSumatifSas: number | undefined;
  nilaiAkhir: number;
  jumlahNilai: number;
  filledCount: number;
  hasKmInputs: boolean;
  deskripsiTercapai: string;
  deskripsiPerluPeningkatan: string;
  deskripsiRapor: string;
} {
  const tpEntries: { key: string; idx: number; val: number }[] = [];
  TP_COLUMN_KEYS.forEach((key, idx) => {
    const raw = score.tpScores?.[key];
    if (typeof raw === 'number' && !Number.isNaN(raw)) {
      tpEntries.push({ key, idx, val: raw });
    }
  });

  const lmEntries: { key: string; idx: number; val: number }[] = [];
  const lmValues: number[] = [];
  LM_COLUMN_KEYS.forEach((key, idx) => {
    const raw = score.lmScores?.[key];
    if (typeof raw === 'number' && !Number.isNaN(raw)) {
      lmEntries.push({ key, idx, val: raw });
      lmValues.push(raw);
    }
  });

  const sasValues: number[] = [];
  if (typeof score.sasNonTes === 'number' && !Number.isNaN(score.sasNonTes)) {
    sasValues.push(score.sasNonTes);
  }
  if (typeof score.sasTes === 'number' && !Number.isNaN(score.sasTes)) {
    sasValues.push(score.sasTes);
  }

  const rawAvgTp =
    tpEntries.length > 0
      ? tpEntries.reduce((acc, item) => acc + item.val, 0) / tpEntries.length
      : undefined;
  const rawAvgLm =
    lmValues.length > 0
      ? lmValues.reduce((acc, v) => acc + v, 0) / lmValues.length
      : undefined;
  const rawAvgSas =
    sasValues.length > 0
      ? sasValues.reduce((acc, v) => acc + v, 0) / sasValues.length
      : undefined;

  const naSumatifTp = rawAvgTp !== undefined ? Number(rawAvgTp.toFixed(2)) : undefined;
  const naSumatifLm = rawAvgLm !== undefined ? Number(rawAvgLm.toFixed(2)) : undefined;
  const naSumatifSas = rawAvgSas !== undefined ? Number(rawAvgSas.toFixed(2)) : undefined;

  // Hitung NA RAPOR berdasarkan Bobot Nilai Rapor per Mata Pelajaran (atau global)
  const resolvedBobot = resolveBobotForSubject(kkmSettings, mapelName);
  const bobotTp =
    resolvedBobot.namaPenilaianTp === 'FORMATIF'
      ? 0
      : resolvedBobot.bobotTp ?? 1;
  const bobotLm = resolvedBobot.bobotLm ?? 1;
  const bobotSas = resolvedBobot.bobotSas ?? 2;

  const weightedPairs: { avg: number; weight: number }[] = [];
  if (rawAvgTp !== undefined && bobotTp > 0) weightedPairs.push({ avg: rawAvgTp, weight: bobotTp });
  if (rawAvgLm !== undefined && bobotLm > 0) weightedPairs.push({ avg: rawAvgLm, weight: bobotLm });
  if (rawAvgSas !== undefined && bobotSas > 0) weightedPairs.push({ avg: rawAvgSas, weight: bobotSas });

  const totalActiveWeight = weightedPairs.reduce((acc, p) => acc + p.weight, 0);
  const weightedSum = weightedPairs.reduce((acc, p) => acc + p.avg * p.weight, 0);

  const kmFilledCount = tpEntries.length + lmValues.length + sasValues.length;
  const kmTotalSum =
    tpEntries.reduce((acc, i) => acc + i.val, 0) +
    lmValues.reduce((acc, v) => acc + v, 0) +
    sasValues.reduce((acc, v) => acc + v, 0);

  const hasKm = kmFilledCount > 0;
  const legacySummary = calculateScoreSummaryFromFreeInputs(score, SCORE_INPUT_FIELDS);

  const nilaiAkhir = hasKm
    ? totalActiveWeight > 0
      ? clampScore(Math.round(weightedSum / totalActiveWeight))
      : 0
    : legacySummary.nilaiAkhir;

  let deskripsiTercapai = '';
  let deskripsiPerluPeningkatan = '';
  let deskripsiRapor = '';

  const tpSlots = resolveTpSlots(matchedTps);

  if (tpEntries.length > 0) {
    let highest = tpEntries[0];
    let lowest = tpEntries[0];
    tpEntries.forEach((entry) => {
      if (entry.val > highest.val) highest = entry;
      if (entry.val < lowest.val) lowest = entry;
    });

    if (tpEntries.length > 1 && highest.key === lowest.key) {
      const distinctTp = [...tpEntries]
        .reverse()
        .find((e) => e.key !== highest.key && tpSlots[e.idx]?.tujuanPembelajaran);
      lowest = distinctTp || tpEntries[tpEntries.length - 1];
    }

    const resolveTpPhrase = (entry: { idx: number }) => {
      const tpObj = tpSlots[entry.idx] || matchedTps[entry.idx];
      if (tpObj?.tujuanPembelajaran) {
        return cleanTpPhrase(tpObj.tujuanPembelajaran);
      }
      return `menguasai tujuan pembelajaran ${entry.idx + 1} pada ${mapelName}`;
    };

    const highestPhrase = resolveTpPhrase(highest);
    const lowestPhrase = resolveTpPhrase(lowest);

    deskripsiTercapai = buildKktpDescriptionSentence(
      highest.val,
      highestPhrase,
      kkmSettings,
      studentCallName
    );
    deskripsiPerluPeningkatan = buildKktpDescriptionSentence(
      lowest.val,
      lowestPhrase,
      kkmSettings,
      studentCallName
    );

    const hasSecondClause =
      tpEntries.length > 1 && highest.key !== lowest.key && highestPhrase !== lowestPhrase;

    if (hasSecondClause) {
      const lowestWithoutName = buildKktpDescriptionSentence(
        lowest.val,
        lowestPhrase,
        kkmSettings,
        undefined
      );
      deskripsiRapor = `${deskripsiTercapai} ${lowestWithoutName}`;
    } else {
      deskripsiRapor = deskripsiTercapai;
    }
  } else if (lmEntries.length > 0) {
    let highestLm = lmEntries[0];
    let lowestLm = lmEntries[0];
    lmEntries.forEach((entry) => {
      if (entry.val > highestLm.val) highestLm = entry;
      if (entry.val < lowestLm.val) lowestLm = entry;
    });

    const resolveLmPhrase = (entry: { key: string; idx: number }) => {
      const lmName = lingkupMateriTitles?.[entry.key];
      if (lmName && lmName.trim()) {
        return `memahami lingkup materi ${lmName.trim()}`;
      }
      return `menguasai lingkup materi ${entry.idx + 1} pada ${mapelName}`;
    };

    const highLmPhrase = resolveLmPhrase(highestLm);
    const lowLmPhrase = resolveLmPhrase(lowestLm);

    deskripsiTercapai = buildKktpDescriptionSentence(
      highestLm.val,
      highLmPhrase,
      kkmSettings,
      studentCallName
    );
    deskripsiPerluPeningkatan = buildKktpDescriptionSentence(
      lowestLm.val,
      lowLmPhrase,
      kkmSettings,
      studentCallName
    );

    if (lmEntries.length > 1 && highestLm.key !== lowestLm.key && highLmPhrase !== lowLmPhrase) {
      const lowWithoutName = buildKktpDescriptionSentence(
        lowestLm.val,
        lowLmPhrase,
        kkmSettings,
        undefined
      );
      deskripsiRapor = `${deskripsiTercapai} ${lowWithoutName}`;
    } else {
      deskripsiRapor = deskripsiTercapai;
    }
  }

  return {
    naSumatifTp,
    naSumatifLm,
    naSumatifSas,
    nilaiAkhir,
    jumlahNilai: hasKm ? kmTotalSum : legacySummary.jumlahNilai,
    filledCount: hasKm ? kmFilledCount : legacySummary.filledCount,
    hasKmInputs: hasKm,
    deskripsiTercapai,
    deskripsiPerluPeningkatan,
    deskripsiRapor
  };
}


