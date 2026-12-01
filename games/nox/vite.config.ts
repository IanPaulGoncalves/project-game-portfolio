import { defineConfig } from 'vite';
export default defineConfig({
  root: decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/^\/(\w:)/, '$1'),
  base: '/nox/',
  cacheDir: '../../node_modules/.vite-nox',
  optimizeDeps: { include: ['react', 'react-dom/client', 'react/jsx-dev-runtime', '@react-three/fiber', 'three', 'three/addons/utils/BufferGeometryUtils.js'] },
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
  build: { outDir: '../../dist/nox', emptyOutDir: true },
});
