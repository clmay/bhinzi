import { defineConfig } from 'vitest/config';
import solid from '@solidjs/vite-plugin';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [
    solid(),
    VitePWA({
      // Asks first: a reload in the middle of a brew would lose its sound.
      registerType: 'prompt',
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      manifest: {
        // Told apart on a home screen that has more than one prototype.
        name: 'bhinzi (prototype 4)',
        short_name: 'bhinzi 4',
        description: 'Brew better coffee, one cup at a time.',
        display: 'standalone',
        id: process.env.BASE_PATH || '/',
        categories: ['food', 'lifestyle'],
        theme_color: '#2c1a10',
        background_color: '#2c1a10',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  // Its own port, so it can run beside the earlier prototypes.
  clearScreen: false,
  server: { port: 1434, strictPort: true },
  ssr: { resolve: { conditions: ['browser', 'development'] } },
  test: { environment: 'node', server: { deps: { inline: [/solid-js/, /@solidjs\//] } } },
});
