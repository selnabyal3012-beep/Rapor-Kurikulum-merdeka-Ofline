import { flushSync } from 'react-dom';

export interface SafePrintOptions {
  prepareDom?: () => void;
  onBeforePrint?: () => void;
  onAfterPrint?: () => void;
  onFallbackNotify?: (message: string) => void;
}

/**
 * Menjalankan perintah cetak browser secara sinkron di dalam event klik user
 * agar tidak diblokir oleh aturan user-activation browser atau iframe.
 */
export function triggerSafePrint(options?: SafePrintOptions): boolean {
  if (options?.prepareDom) {
    try {
      flushSync(() => {
        options.prepareDom?.();
      });
    } catch {
      options.prepareDom();
    }
  }

  options?.onBeforePrint?.();

  let printStarted = false;
  const markStarted = () => {
    printStarted = true;
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('beforeprint', markStarted, { once: true });
    if (options?.onAfterPrint) {
      window.addEventListener('afterprint', options.onAfterPrint, { once: true });
    }

    try {
      window.print();
      printStarted = true;
    } catch {
      printStarted = false;
    }

    window.setTimeout(() => {
      window.removeEventListener('beforeprint', markStarted);
      if (!printStarted && options?.onFallbackNotify) {
        options.onFallbackNotify(
          'Dialog cetak browser diblokir oleh mode pratinjau. Gunakan tombol Unduh HTML/PDF atau tekan Ctrl+P.'
        );
      }
    }, 350);
  }

  return printStarted;
}
