import { useState, useEffect } from 'react';
import {
  getOfflineReadinessStatus,
  warmOfflineCache,
  type OfflineReadinessStatus,
} from '../utils/offlineStorage';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PWAStateSnapshot {
  isOnline: boolean;
  offlineOnlyMode: boolean;
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  isIOS: boolean;
  isInIframe: boolean;
  isOfflineReady: boolean;
  isStandaloneFile: boolean;
  offlineStatus: OfflineReadinessStatus | null;
  isPreparingOffline: boolean;
}

const OFFLINE_MODE_STORAGE_KEY = 'sdn_balil_offline_only_mode';

const readOfflineOnlyPreference = (): boolean => {
  if (typeof window === 'undefined') return true;
  try {
    const val = window.localStorage.getItem(OFFLINE_MODE_STORAGE_KEY);
    if (val === null) {
      window.localStorage.setItem(OFFLINE_MODE_STORAGE_KEY, 'true');
      return true;
    }
    return val !== 'false';
  } catch {
    return true;
  }
};

const listeners = new Set<() => void>();

const checkStandalone = (): boolean => {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
};

const checkStandaloneFile = (): boolean => {
  if (typeof window === 'undefined') return false;
  return window.location.protocol === 'file:';
};

const checkInIframe = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
};

const state: PWAStateSnapshot = {
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : false,
  offlineOnlyMode: readOfflineOnlyPreference(),
  deferredPrompt: null,
  isInstalled: checkStandalone(),
  isIOS:
    typeof window !== 'undefined'
      ? /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase())
      : false,
  isInIframe: checkInIframe(),
  isOfflineReady: checkStandaloneFile() || readOfflineOnlyPreference(),
  isStandaloneFile: checkStandaloneFile(),
  offlineStatus: null,
  isPreparingOffline: false,
};

let initialized = false;

const notify = () => {
  listeners.forEach((fn) => fn());
};

export async function refreshOfflineStatus(): Promise<OfflineReadinessStatus> {
  const status = await getOfflineReadinessStatus();
  state.offlineStatus = status;
  if (status.isStandaloneFile || status.swActive || status.cachedAssetsCount > 0) {
    state.isOfflineReady = true;
  }
  notify();
  return status;
}

export async function prepareOfflineMode(
  includePortableBundle = true
): Promise<OfflineReadinessStatus> {
  state.isPreparingOffline = true;
  notify();
  try {
    const status = await warmOfflineCache(includePortableBundle);
    state.offlineStatus = status;
    if (status.isStandaloneFile || status.swActive || status.cachedAssetsCount > 0) {
      state.isOfflineReady = true;
    }
    return status;
  } finally {
    state.isPreparingOffline = false;
    notify();
  }
}

const initGlobalListeners = () => {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('online', () => {
    state.isOnline = true;
    notify();
    void refreshOfflineStatus();
  });

  window.addEventListener('offline', () => {
    state.isOnline = false;
    notify();
  });

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    state.deferredPrompt = e as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    state.isInstalled = true;
    state.deferredPrompt = null;
    notify();
    void prepareOfflineMode(true);
  });

  window.addEventListener('rapor-pwa-offline-ready', () => {
    state.isOfflineReady = true;
    notify();
    void refreshOfflineStatus();
  });

  window.addEventListener('rapor-pwa-sw-registered', () => {
    state.isOfflineReady = true;
    notify();
    void refreshOfflineStatus();
  });

  if (window.location.protocol !== 'file:' && 'serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        if (reg && (reg.active || reg.installing || reg.waiting)) {
          state.isOfflineReady = true;
          notify();
        }
      })
      .catch(() => {});

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      state.isOfflineReady = true;
      notify();
      void refreshOfflineStatus();
    });
  }

  void refreshOfflineStatus().then((status) => {
    if (
      window.location.protocol !== 'file:' &&
      navigator.onLine !== false &&
      (!status.hasOfflineBundleCached || status.cachedAssetsCount === 0)
    ) {
      void prepareOfflineMode(true);
    }
  });

  const displayMedia = window.matchMedia('(display-mode: standalone)');
  const handleDisplayChange = (e: MediaQueryListEvent) => {
    state.isInstalled = e.matches;
    notify();
  };
  if (displayMedia.addEventListener) {
    displayMedia.addEventListener('change', handleDisplayChange);
  }
};

initGlobalListeners();

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(state.isOnline);

  useEffect(() => {
    initGlobalListeners();
    const sync = () => setIsOnline(state.isOnline);
    listeners.add(sync);
    sync();
    return () => {
      listeners.delete(sync);
    };
  }, []);

  return isOnline;
}

export function usePWAInstall() {
  const [, setTick] = useState(0);

  useEffect(() => {
    initGlobalListeners();
    const sync = () => setTick((t) => t + 1);
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    if (!state.deferredPrompt) {
      return false;
    }
    try {
      await state.deferredPrompt.prompt();
      const choice = await state.deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        state.isInstalled = true;
        state.deferredPrompt = null;
        notify();
        void prepareOfflineMode(true);
        return true;
      }
    } catch (err) {
      console.warn('Install prompt error:', err);
    }
    return false;
  };

  return {
    isInstallable: !!state.deferredPrompt,
    isInstalled: state.isInstalled,
    isIOS: state.isIOS,
    isInIframe: state.isInIframe,
    isOfflineReady: state.isOfflineReady,
    isStandaloneFile: state.isStandaloneFile,
    offlineStatus: state.offlineStatus,
    isPreparingOffline: state.isPreparingOffline,
    deferredPrompt: state.deferredPrompt,
    install,
    refreshOfflineStatus,
    prepareOfflineMode,
  };
}

export function usePWA() {
  const isOnline = useOnlineStatus();
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isInIframe,
    isOfflineReady,
    isStandaloneFile,
    offlineStatus,
    isPreparingOffline,
    deferredPrompt,
    install,
  } = usePWAInstall();

  return {
    isOnline,
    isInstallable,
    isInstalled,
    isIOS,
    isInIframe,
    isOfflineReady,
    isStandaloneFile,
    offlineStatus,
    isPreparingOffline,
    triggerInstall: install,
    install,
    refreshOfflineStatus,
    prepareOfflineMode,
    deferredPrompt,
  };
}
