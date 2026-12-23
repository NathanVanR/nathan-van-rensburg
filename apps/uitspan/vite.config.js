import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Relative base: the same build works at natevr.net/uitspan/ and on a local preview.
export default defineConfig({
  base: './',
  define: { __VERSION__: JSON.stringify(new Date().toISOString().slice(0, 16)) },   // shown in the menu
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,   // src/updates.js does it
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Uitspan',
        short_name: 'Uitspan',
        description: 'Grow three ox-wagons and a cooking fire into a town.',
        lang: 'en-ZA',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#38261a',
        theme_color: '#38261a',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: { importScripts: ['takeover.js'], globIgnores: ['takeover.js'], skipWaiting: true, clientsClaim: true, globPatterns: ['**/*.{js,css,html,svg,png}'], maximumFileSizeToCacheInBytes: 6 * 1024 * 1024 }
    })
  ],
  build: { chunkSizeWarningLimit: 1500 }
});
