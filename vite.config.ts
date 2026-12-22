// We set up the web bundler, Tailwind styling, offline PWA service worker, and test runner in one workbench file.
// Source: https://vite.dev/config/ and https://vite-pwa-org.netlify.app/guide/
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// We package all static app files so BARFiq keeps working offline in a kitchen or basement freezer room.
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'pwa-192x192.png', 'pwa-512x512.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
      },
      manifest: {
        name: 'BARFiq - BARF deník a plánovač',
        short_name: 'BARFiq',
        lang: 'cs',
        description: 'Deterministický BARF deník, kontrola alergenů, analýza živin a domácí plánovač zásob.',
        theme_color: '#0A5E4E',
        background_color: '#F0EDE4',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('scheduler')) return 'vendor-react';
            if (id.includes('@supabase')) return 'vendor-supabase';
            if (id.includes('dexie')) return 'vendor-dexie';
            if (id.includes('i18next')) return 'vendor-i18n';
            if (
              id.includes('jspdf') ||
              id.includes('html2canvas') ||
              id.includes('canvg') ||
              id.includes('dompurify')
            ) {
              return 'vendor-pdf';
            }
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    testTimeout: 20000,
  },
});
