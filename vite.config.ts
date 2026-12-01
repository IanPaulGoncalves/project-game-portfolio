import { defineConfig } from 'vite';
export default defineConfig({
  cacheDir: 'node_modules/.vite-hub',
  server: {
    host: '127.0.0.1', port: 5173, strictPort: true,
    proxy: {
      '/nox/': { target: 'http://127.0.0.1:5174', ws: true },
      '/dont-trust-me/': { target: 'http://127.0.0.1:5175', ws: true },
    },
  },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true, proxy: {} },
  build: { outDir: 'dist', emptyOutDir: true },
});
