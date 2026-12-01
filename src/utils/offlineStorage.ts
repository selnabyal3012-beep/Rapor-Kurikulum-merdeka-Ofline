import { DatabaseState } from '../types';

const IDB_NAME = 'rapor_sdn_balil_offline_db';
const IDB_VERSION = 1;
const IDB_STORE = 'app_state';
const IDB_KEY = 'sdn_balil_rapor_db_2026';
export const OFFLINE_CORE_CACHE = 'rapor-balil-offline-core-v1';
export const OFFLINE_BUNDLE_CACHE = 'rapor-balil-offline-bundle-v1';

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

  await requestPersistentStorage();

  if (!isStandaloneFile && typeof caches !== 'undefined') {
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
