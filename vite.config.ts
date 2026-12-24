import { defineConfig } from 'vitest/config';
import solid from '@solidjs/vite-plugin';
import { VitePWA } from 'vite-plugin-pwa';
import { colophon } from './src/colophon';

const base = process.env.BASE_PATH || '/';

export default defineConfig({
  base,
  build: { rollupOptions: { input: ['index.html', 'colophon/index.html'] } },
  plugins: [
    solid(),
    { name: 'colophon', transformIndexHtml: { order: 'pre', handler: (html) => html.replace('<!-- colophon -->', () => colophon(base)) } },
    VitePWA({
      // Asks first: a reload in the middle of a brew would lose its sound.
      registerType: 'prompt',
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2,txt}'] },
      manifest: {
        name: 'Bhinzi',
        short_name: 'Bhinzi',
        description: 'Brew better coffee, one cup at a time.',
        display: 'standalone',
        id: base,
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
  clearScreen: false,
  server: { port: 1434, strictPort: true },
  ssr: { resolve: { conditions: ['browser', 'development'] } },
  test: { include: ['src/**/*.test.ts'], environment: 'node', server: { deps: { inline: [/solid-js/, /@solidjs\//] } } },
});
