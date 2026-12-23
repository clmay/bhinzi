import { defineConfig } from 'vitest/config';
import solid from '@solidjs/vite-plugin';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // GitHub Pages serves the app under /bhinzi/ (set by the deploy workflow). Dev and
  // the Tauri shell serve it from the root.
  base: process.env.BASE_PATH || '/',
  plugins: [
    solid(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Bhinzi (prototype 1)',
        short_name: 'Bhinzi 1',
        description: 'Log coffee beans and brews',
        display: 'standalone',
        theme_color: '#3b2a20',
        background_color: '#f6f1ea',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
    }),
  ],
  // Web dev (`npm run dev`) serves on 1420. The desktop app runs its own server on 1421
  // (`dev:desktop`, started by `tauri dev`), so the two can run at the same time.
  clearScreen: false,
  server: { port: 1420, strictPort: true },
  // Unit tests run the client build of Solid (the default in Node is the server build).
  ssr: { resolve: { conditions: ['browser', 'development'] } },
  test: { environment: 'node', server: { deps: { inline: [/solid-js/, /@solidjs\//] } } },
});
