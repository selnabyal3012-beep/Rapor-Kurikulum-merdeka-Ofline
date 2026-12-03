import { DatabaseState } from '../types';

const IDB_NAME = 'rapor_sdn_balil_offline_db';
const IDB_VERSION = 2;
const IDB_STORE = 'app_state';
const IDB_BACKUP_STORE = 'safety_backups';
const IDB_KEY = 'sdn_balil_rapor_db_2026';
const IDB_LATEST_BACKUP_KEY = 'latest_non_empty';
export const LOCAL_SAFETY_BACKUP_KEY = 'sdn_balil_rapor_db_safety_backup_2026';
export const OFFLINE_CORE_CACHE = 'rapor-balil-offline-core-v1';
export const OFFLINE_BUNDLE_CACHE = 'rapor-balil-offline-bundle-v1';

export interface SafetyBackupSummary {
  id: string;
  savedAt: string;
  timestampMs: number;
  reason: string;
  siswaCount: number;
  nilaiCount: number;
  filledNilaiCount: number;
}

export interface SafetyBackupEntry extends SafetyBackupSummary {
  data: DatabaseState;
}

export interface OfflineReadinessStatus {
  isStandaloneFile: boolean;
  swSupported: boolean;
  swActive: boolean;
  indexedDbReady: boolean;
  persisted: boolean;
  persistSupported: boolean;
  usageBytes: number | null;
  quotaBytes: number | null;
  cachedAssetsCount: number;
  hasOfflineBundleCached: boolean;
  checkedAt: string;
}

export function countFilledNilai(data?: DatabaseState | null): number {
  if (!data || !Array.isArray(data.nilaiAkademik)) return 0;
  return data.nilaiAkademik.filter((n) => {
    if (!n) return false;
    if ((n.nilaiAkhir ?? 0) > 0) return true;
    if ((n.pts ?? 0) > 0 || (n.pas ?? 0) > 0 || (n.formatif ?? 0) > 0 || (n.sumatif ?? 0) > 0) return true;
    if ((n.sasNonTes ?? 0) > 0 || (n.sasTes ?? 0) > 0) return true;
    if (n.tpScores && Object.values(n.tpScores).some((v) => typeof v === 'number' && v > 0)) return true;
    if (n.lmScores && Object.values(n.lmScores).some((v) => typeof v === 'number' && v > 0)) return true;
    if ((n.deskripsiRapor || '').trim().length > 0) return true;
    return false;
  }).length;
}

export function getDatabaseRichnessScore(data?: DatabaseState | null): number {
  if (!data) return 0;
  const siswaCount = Array.isArray(data.siswa) ? data.siswa.length : 0;
  const nilaiCount = Array.isArray(data.nilaiAkademik) ? data.nilaiAkademik.length : 0;
  const filledNilai = countFilledNilai(data);
  const tpCount = Array.isArray(data.tujuanPembelajaran) ? data.tujuanPembelajaran.length : 0;
  const p5Count = Array.isArray(data.p5Nilai) ? data.p5Nilai.length : 0;
  const catCount = Array.isArray(data.catatanWali) ? data.catatanWali.length : 0;
  return filledNilai * 100 + siswaCount * 25 + nilaiCount * 4 + tpCount * 2 + p5Count * 2 + catCount;
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
      if (!db.objectStoreNames.contains(IDB_BACKUP_STORE)) {
        db.createObjectStore(IDB_BACKUP_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka IndexedDB'));
  });
}

export async function saveDbToIndexedDb(data: DatabaseState): Promise<boolean> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(data, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Gagal menulis IndexedDB'));
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function loadDbFromIndexedDb(): Promise<DatabaseState | null> {
  try {
    const db = await openOfflineDb();
    const result = await new Promise<DatabaseState | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => resolve((req.result as DatabaseState | undefined) ?? null);
      req.onerror = () => reject(req.error || new Error('Gagal membaca IndexedDB'));
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function saveSafetyBackupToIndexedDb(
  data: DatabaseState,
  reason = 'auto'
): Promise<SafetyBackupSummary | null> {
  if (!data || !data.sekolah) return null;
  const siswaCount = Array.isArray(data.siswa) ? data.siswa.length : 0;
  const nilaiCount = Array.isArray(data.nilaiAkademik) ? data.nilaiAkademik.length : 0;
  const filledNilaiCount = countFilledNilai(data);

  // Jangan pernah menimpa auto-backup jika data siswa dan nilai sama-sama kosong
  if (siswaCount === 0 && nilaiCount === 0) {
    return null;
  }

  const now = Date.now();
  const entry: SafetyBackupEntry = {
    id: `snap_${now}`,
    savedAt: new Date(now).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }),
    timestampMs: now,
    reason,
    siswaCount,
    nilaiCount,
    filledNilaiCount,
    data
  };

  // Simpan salinan cadangan sekunder di localStorage bila kapasitas mencukupi
  try {
    localStorage.setItem(LOCAL_SAFETY_BACKUP_KEY, JSON.stringify(entry));
  } catch {
    // Abaikan jika quota localStorage penuh; IndexedDB memiliki kapasitas besar
  }

  try {
    const idb = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(IDB_BACKUP_STORE, 'readwrite');
      const store = tx.objectStore(IDB_BACKUP_STORE);

      store.put(entry, IDB_LATEST_BACKUP_KEY);
      store.put(entry, entry.id);

      const keysReq = store.getAllKeys();
      keysReq.onsuccess = () => {
        const snapKeys = (keysReq.result || [])
          .map((k) => String(k))
          .filter((k) => k.startsWith('snap_'))
          .sort();
        if (snapKeys.length > 8) {
          const toDelete = snapKeys.slice(0, snapKeys.length - 8);
          toDelete.forEach((k) => store.delete(k));
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Gagal menyimpan auto-backup'));
    });
    idb.close();
  } catch {
    // Fallback tetap tersimpan di localStorage jika IDB gagal
  }

  return {
    id: entry.id,
    savedAt: entry.savedAt,
    timestampMs: entry.timestampMs,
    reason: entry.reason,
    siswaCount: entry.siswaCount,
    nilaiCount: entry.nilaiCount,
    filledNilaiCount: entry.filledNilaiCount
  };
}

export async function loadBestSafetyBackup(): Promise<SafetyBackupEntry | null> {
  const candidates: SafetyBackupEntry[] = [];

  try {
    const rawLocal = localStorage.getItem(LOCAL_SAFETY_BACKUP_KEY);
    if (rawLocal) {
      const parsed = JSON.parse(rawLocal) as SafetyBackupEntry;
      if (parsed && parsed.data && parsed.data.sekolah) {
        candidates.push(parsed);
      }
    }
  } catch {
    // ignore corrupted local backup JSON
  }

  try {
    const idb = await openOfflineDb();
    const idbEntries = await new Promise<SafetyBackupEntry[]>((resolve, reject) => {
      const tx = idb.transaction(IDB_BACKUP_STORE, 'readonly');
      const store = tx.objectStore(IDB_BACKUP_STORE);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as SafetyBackupEntry[]) || []);
      req.onerror = () => reject(req.error || new Error('Gagal membaca auto-backup'));
    });
    idb.close();
    idbEntries.forEach((e) => {
      if (e && e.data && e.data.sekolah) {
        candidates.push(e);
      }
    });
  } catch {
    // ignore IDB read failures
  }

  const nonEmpty = candidates.filter(
    (c) => (c.siswaCount ?? c.data.siswa?.length ?? 0) > 0 || (c.nilaiCount ?? c.data.nilaiAkademik?.length ?? 0) > 0
  );
  if (nonEmpty.length === 0) return null;

  // Prioritaskan snapshot paling baru yang non-kosong; jika timestamp sama pilih yang lebih kaya
  nonEmpty.sort((a, b) => {
    const tsDiff = (b.timestampMs || 0) - (a.timestampMs || 0);
    if (tsDiff !== 0) return tsDiff;
    return getDatabaseRichnessScore(b.data) - getDatabaseRichnessScore(a.data);
  });

  return nonEmpty[0];
}

export async function listSafetyBackups(): Promise<SafetyBackupEntry[]> {
  try {
    const idb = await openOfflineDb();
    const entries = await new Promise<SafetyBackupEntry[]>((resolve, reject) => {
      const tx = idb.transaction(IDB_BACKUP_STORE, 'readonly');
      const store = tx.objectStore(IDB_BACKUP_STORE);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as SafetyBackupEntry[]) || []);
      req.onerror = () => reject(req.error || new Error('Gagal membaca daftar auto-backup'));
    });
    idb.close();
    const map = new Map<string, SafetyBackupEntry>();
    entries.forEach((e) => {
      if (e && e.id && e.data && e.data.sekolah) {
        map.set(e.id, e);
      }
    });
    return Array.from(map.values()).sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
  } catch {
    const best = await loadBestSafetyBackup();
    return best ? [best] : [];
  }
}

export async function requestPersistentStorage(): Promise<{
  supported: boolean;
  persisted: boolean;
  usageBytes: number | null;
  quotaBytes: number | null;
}> {
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return { supported: false, persisted: false, usageBytes: null, quotaBytes: null };
  }

  let persisted = false;
  try {
    if (typeof navigator.storage.persisted === 'function') {
      persisted = await navigator.storage.persisted();
    }
    if (!persisted && typeof navigator.storage.persist === 'function') {
      persisted = await navigator.storage.persist();
    }
  } catch {
    persisted = false;
  }

  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  try {
    if (typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      usageBytes = typeof est.usage === 'number' ? est.usage : null;
      quotaBytes = typeof est.quota === 'number' ? est.quota : null;
    }
  } catch {
    // ignore estimate failures
  }

  return {
    supported: typeof navigator.storage.persist === 'function',
    persisted,
    usageBytes,
    quotaBytes,
  };
}

export async function getOfflineReadinessStatus(): Promise<OfflineReadinessStatus> {
  const isStandaloneFile =
    typeof window !== 'undefined' && window.location.protocol === 'file:';
  const swSupported =
    !isStandaloneFile && typeof navigator !== 'undefined' && 'serviceWorker' in navigator;

  let swActive = false;
  if (swSupported) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      swActive = Boolean(reg && (reg.active || reg.waiting || reg.installing));
    } catch {
      swActive = false;
    }
  }

  let indexedDbReady = false;
  try {
    const db = await openOfflineDb();
    indexedDbReady = true;
    db.close();
  } catch {
    indexedDbReady = false;
  }

  const persistInfo = await requestPersistentStorage();

  let cachedAssetsCount = 0;
  let hasOfflineBundleCached = false;
  if (!isStandaloneFile && typeof caches !== 'undefined') {
    try {
      const cacheNames = await caches.keys();
      for (const name of cacheNames) {
        const cache = await caches.open(name);
        const keys = await cache.keys();
        cachedAssetsCount += keys.length;
        if (keys.some((req) => req.url.includes('aplikasi-rapor-lengkap.html'))) {
          hasOfflineBundleCached = true;
        }
      }
    } catch {
      // ignore cache API errors
    }
  }

  return {
    isStandaloneFile,
    swSupported,
    swActive,
    indexedDbReady,
    persisted: persistInfo.persisted,
    persistSupported: persistInfo.supported,
    usageBytes: persistInfo.usageBytes,
    quotaBytes: persistInfo.quotaBytes,
    cachedAssetsCount,
    hasOfflineBundleCached,
    checkedAt: new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
  };
}

export async function warmOfflineCache(
  includePortableBundle = true
): Promise<OfflineReadinessStatus> {
  const isStandaloneFile =
    typeof window !== 'undefined' && window.location.protocol === 'file:';
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;

  await requestPersistentStorage();

  if (!isStandaloneFile && isOnline && typeof caches !== 'undefined') {
    const coreUrls = [
      '/',
      '/index.html',
      '/manifest.webmanifest',
      '/icon-192.png',
      '/icon-512.png',
      '/apple-touch-icon.png',
      '/icon.svg',
      '/favicon.ico',
    ];

    try {
      const coreCache = await caches.open(OFFLINE_CORE_CACHE);
      await Promise.allSettled(
        coreUrls.map(async (url) => {
          const resp = await fetch(url, { cache: 'reload' });
          if (resp.ok) {
            await coreCache.put(url, resp.clone());
          }
        })
      );
    } catch {
      // Ignore network errors while offline
    }

    if (includePortableBundle) {
      try {
        const bundleCache = await caches.open(OFFLINE_BUNDLE_CACHE);
        const resp = await fetch('/aplikasi-rapor-lengkap.html');
        if (resp.ok) {
          await bundleCache.put('/aplikasi-rapor-lengkap.html', resp.clone());
        }
      } catch {
        // Ignore if offline and not cached yet
      }
    }

    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        await reg?.update();
      } catch {
        // ignore update failures offline
      }
    }
  }

  return getOfflineReadinessStatus();
}
