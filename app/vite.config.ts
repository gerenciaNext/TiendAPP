import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import basicSsl from '@vitejs/plugin-basic-ssl';

// El API real corre en :8787. La PWA se sirve por HTTPS (para que cámara,
// micrófono y OCR funcionen en el celular por la LAN), así que todas las
// llamadas al API pasan por un proxy same-origin bajo "/api" para evitar
// el bloqueo de "contenido mixto" (https -> http) del navegador.
const API_TARGET = process.env.VITE_API_TARGET ?? 'http://localhost:8787';
const proxy = {
  '/api': {
    target: API_TARGET,
    changeOrigin: true,
    secure: false,
    rewrite: (p: string) => p.replace(/^\/api/, ''),
  },
};

export default defineConfig({
  plugins: [
    // HTTPS con certificado autofirmado en dev Y preview. En el celular se
    // acepta una sola vez ("Avanzado → Continuar"). Habilita contexto seguro.
    basicSsl(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'tiendapp-icon.png', 'tiendapp-icon-192.png', 'tiendapp-splash.png'],
      manifest: {
        name: 'TiendAPP — Su caja registradora',
        short_name: 'TiendAPP',
        description: 'Punto de venta para tenderos de barrio. Funciona sin internet.',
        lang: 'es-CO',
        dir: 'ltr',
        theme_color: '#1A365D',
        background_color: '#1A365D',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'tiendapp-icon.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'tiendapp-icon.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'tiendapp-icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: 'index.html',
        // No interceptar el proxy del API ni los documentos servidos por el server.
        navigateFallbackDenylist: [/^\/api/, /^\/pagar/],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Imágenes de producto cacheadas localmente: disponibles offline.
            urlPattern: /\/productos\/.*\.(?:png|jpg|jpeg|webp)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'imagenes-productos',
              expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 60 },
            },
          },
          {
            // Imágenes de Open Food Facts (ODbL): cuando el tendero escanea un
            // producto nuevo, su foto viene de OFF como URL remota. Las cacheamos
            // al vuelo (CacheFirst) para que el producto recién creado muestre su
            // foto también sin internet (A-08).
            urlPattern: /^https:\/\/(?:images|static)\.openfoodfacts\.org\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'imagenes-off',
              expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  // Code-splitting: separar las librerías pesadas para que el arranque en frío
  // en un Galaxy A04 no tenga que bajar/parsear un solo bundle gigante (F-16).
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('html5-qrcode')) return 'escaner';
            if (id.includes('qrcode')) return 'qr';
            if (id.includes('fuse.js')) return 'buscador';
            if (id.includes('dexie')) return 'dexie';
          }
        },
      },
    },
  },
  server: { host: '0.0.0.0', port: 5173, proxy },
  preview: { host: '0.0.0.0', port: 4173, proxy },
});
