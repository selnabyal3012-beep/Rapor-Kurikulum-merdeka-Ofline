import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        devOptions: {
          enabled: true,
          type: 'classic',
          navigateFallback: 'index.html',
          suppressWarnings: true,
        },
        includeAssets: ['favicon.ico', 'icon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'],
        manifest: {
          id: '/',
          lang: 'id',
          name: 'Aplikasi Rapor Kurikulum Merdeka - SD Negeri Balil',
          short_name: 'Rapor Balil',
          description: 'Aplikasi Rapor Kurikulum Merdeka SD Negeri Balil Oksibil Papua Pegunungan. Bisa digunakan offline tanpa internet di komputer / laptop.',
          theme_color: '#0f172a',
          background_color: '#0f172a',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/icon-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icon-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
          ],
        },
        workbox: {
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: [
            '**/aplikasi-rapor-lengkap.html',
            '**/data-lengkap-aplikasi-rapor.html',
            '**/assets/aistudio/**',
            '**/dev-dist/**',
          ],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: ({ url, request }) =>
                url.origin === self.location.origin &&
                !url.pathname.startsWith('/api/') &&
                !url.pathname.includes('aplikasi-rapor-lengkap.html') &&
                !url.pathname.includes('data-lengkap-aplikasi-rapor.html') &&
                (request.destination === 'document' ||
                  request.destination === 'script' ||
                  request.destination === 'style' ||
                  request.destination === 'image' ||
                  request.destination === 'font'),
              handler: 'NetworkFirst',
              options: {
                cacheName: 'rapor-app-shell-cache',
                networkTimeoutSeconds: 2,
                expiration: {
                  maxEntries: 600,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve('.'),
      },
    },
    optimizeDeps: {
      entries: ['index.html'],
    },
    server: {
      hmr: false as const,
      ws: false as const,
      watch:
        process.env.DISABLE_HMR === 'true'
          ? null
          : {
              ignored: [
                '**/dev-dist/**',
                '**/dist-single/**',
                '**/public/aplikasi-rapor-lengkap.html',
                '**/public/data-lengkap-aplikasi-rapor.html',
              ],
            },
    },
  };
});
