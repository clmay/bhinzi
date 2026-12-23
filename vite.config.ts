import { defineConfig } from 'vitest/config';
import solid from '@solidjs/vite-plugin';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [
    solid(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      manifest: {
        name: 'Bhinzi',
        short_name: 'Bhinzi',
        description: 'Brew better coffee, one cup at a time.',
        display: 'standalone',
        theme_color: '#0c1511',
        background_color: '#0c1511',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  // 1430 for the web, 1431 for the desktop shell, so both can run beside prototype 1.
  clearScreen: false,
  server: { port: 1430, strictPort: true },
  ssr: { resolve: { conditions: ['browser', 'development'] } },
  test: { environment: 'node', server: { deps: { inline: [/solid-js/, /@solidjs\//] } } },
});
