import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
// `npm run build` makes two things: dist/ (to put on a web host) and BLACKBOX.html (one file that opens with a double-click).
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwind()], base: './',
  build: mode === 'single'
    ? { target: 'es2022', outDir: 'node_modules/.single', emptyOutDir: true, copyPublicDir: false, assetsInlineLimit: 1e8, cssCodeSplit: false, chunkSizeWarningLimit: 9000, modulePreload: false, rollupOptions: { output: { inlineDynamicImports: true } } }
    : { target: 'es2022', assetsInlineLimit: 4096, chunkSizeWarningLimit: 4000 },
}));
