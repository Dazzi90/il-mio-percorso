import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Percorsi relativi: l'app funziona anche in una sottocartella (es. GitHub Pages).
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // "prompt": l'aggiornamento non ricarica mai la pagina mentre si compila un modulo.
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: './',
        name: 'Il mio percorso',
        short_name: 'Percorso',
        description: 'Alimentazione, turni, attività e progressi, salvati solo sul tuo telefono.',
        lang: 'it',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#faf7f2',
        theme_color: '#faf7f2',
        categories: ['health', 'lifestyle', 'food'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Diario', url: './#/diario' },
          { name: 'Mensa', url: './#/mensa' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Il motore di lettura delle foto pesa diversi MB: si scarica solo al primo uso, poi resta offline.
        globIgnores: ['tesseract/**'],
        navigateFallback: 'index.html',
        runtimeCaching: [{
          urlPattern: ({ url }) => url.pathname.includes('/tesseract/'),
          handler: 'CacheFirst',
          options: { cacheName: 'lettura-menu', expiration: { maxEntries: 10 } },
        }],
      },
    }),
  ],
  test: { include: ['src/tests/**/*.test.ts'], environment: 'node' },
})
