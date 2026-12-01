import { defineConfig } from 'vite';
export default defineConfig({
  root: decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/^\/(\w:)/, '$1'),
  base: '/dont-trust-me/',
  cacheDir: '../../node_modules/.vite-trust',
  server: { host: '127.0.0.1', port: 5175, strictPort: true },
  build: { outDir: '../../dist/dont-trust-me', emptyOutDir: true },
});
