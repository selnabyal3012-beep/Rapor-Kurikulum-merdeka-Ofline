import {createRoot} from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && window.location.protocol !== 'file:' && 'serviceWorker' in navigator) {
  if (import.meta.env.DEV) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    void navigator.serviceWorker
      .getRegistrations()
      .then(async (registrations) => {
        await Promise.all(registrations.map((reg) => reg.unregister()));
        if (typeof caches !== 'undefined') {
          const keys = await caches.keys();
          await Promise.all(
            keys
              .filter(
                (key) =>
                  key.includes('workbox') ||
                  key.includes('rapor-app-shell-cache') ||
                  key.includes('precache')
              )
              .map((key) => caches.delete(key))
          );
        }
        if (hadController && registrations.length > 0 && sessionStorage.getItem('vite_dev_sw_reset') !== '1') {
          sessionStorage.setItem('vite_dev_sw_reset', '1');
          window.location.reload();
        }
      })
      .catch(() => {});
  } else {
    registerSW({
      immediate: true,
      onOfflineReady() {
        window.dispatchEvent(new CustomEvent('rapor-pwa-offline-ready'));
      },
      onRegisteredSW() {
        window.dispatchEvent(new CustomEvent('rapor-pwa-sw-registered'));
      },
    });
  }
}

createRoot(document.getElementById('root')!).render(<App />);
