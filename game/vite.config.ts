import { defineConfig } from 'vite';

/**
 * Old browsers: Windows 7 tops out at Chrome 109 / Firefox ESR 115 / Yandex Browser (Chromium 1xx),
 * many people still run older builds, so the bundle is lowered to ES2019 syntax
 * (no ?. ?? class fields / static blocks in the output) and old-API polyfills live in src/compat.ts.
 */
export default defineConfig({
  base: './',
  build: { target: ['es2019', 'chrome70', 'firefox68', 'safari12', 'edge79'], cssTarget: ['chrome61', 'firefox60', 'safari11'], chunkSizeWarningLimit: 900 },
  server: { host: true, proxy: { '/house-api':'http://127.0.0.1:8790', '/api': 'http://127.0.0.1:8787' } }, // dev only: like the vercel.json rewrite
  preview: { proxy: { '/house-api':'http://127.0.0.1:8790' }, host: '0.0.0.0', port: 4173 },
});
