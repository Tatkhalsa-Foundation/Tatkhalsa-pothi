import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: [],
      manifest: {
        id: '/',
        name: 'Tatkhalsa Pothi Sahib',
        short_name: 'Pothi Sahib',
        description:
          'Free Seva digital Pothi Sahib, Sundar Gutka across 15 isolated Sampardai traditions, Sehaj Paath Reader, Presenter Mode, and Unicode Gurbani Searcher.',
        theme_color: '#0B1220',
        background_color: '#FAF5E8',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        shortcuts: [
          {
            name: 'Simran Counter',
            short_name: 'Simran',
            description: 'Offline Gurmantar & Mool Mantar Mala Counter with Tanpura',
            url: '/simran',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Japneesan',
            short_name: 'Japneesan',
            description: 'Open Amrit Vela Japneesan (ਜਪੁਨੀਸਾਣੁ) directly in Reader',
            url: '/reader?baani=japji-sahib',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Rehras Sahib',
            short_name: 'Rehras',
            description: 'Open Evening Rehras Sahib directly in Reader',
            url: '/reader?baani=rehras-sahib',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Gurbani Searcher',
            short_name: 'Searcher',
            description: 'Instant first-letter Gurmukhi & Five Granths search',
            url: '/searcher',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
      },
      workbox: {
        cacheId: 'tatkhalsa-pothi-v4',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,webp,avif,woff,woff2,json}'],
        globIgnores: ['**/data/**'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [
          /^\/api\//,
          /^\/assets\//,
          /^\/data\//,
          /^\/sitemap\.xml$/,
          /^\/robots\.txt$/,
          /^\/llms\.txt$/,
        ],
        runtimeCaching: [
          {
            urlPattern: /\/data\/.*\.(sqlite|wasm)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'tatkhalsa-pothi-sqlite-cache-v2',
              expiration: {
                maxEntries: 6,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
              cacheableResponse: {
                statuses: [200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 15,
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
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
        type: 'module',
      },
    }),
  ],
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'lucide-react'],
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
    hmr: process.env.DISABLE_HMR !== 'true',
  },
  preview: {
    port: 3000,
    host: '0.0.0.0',
  },
  worker: {
    format: 'es',
  },
  esbuild: {
    target: 'es2022',
  },
  build: {
    target: 'es2022',
    modulePreload: {
      polyfill: false,
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (
              id.includes('/react/') ||
              id.includes('/react-dom/') ||
              id.includes('/scheduler/')
            ) {
              return 'vendor-react';
            }
          }
          if (id.includes('/src/data/granthCatalog')) {
            return 'granth-catalog';
          }
          if (
            id.includes('/src/data/sampardaiPothis') ||
            id.includes('/src/data/nitnemBaanis')
          ) {
            return 'corpus-gutka';
          }
          if (id.includes('/src/data/gurbaniCorpus')) {
            return 'corpus-gurbani';
          }
          return undefined;
        },
      },
    },
  },
});
