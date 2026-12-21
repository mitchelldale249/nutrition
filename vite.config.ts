import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the build works on GitHub Pages or any static host.
export default defineConfig({
  base: './',
  plugins: [react()],
  // The bundled AFCD data (~430 kB, ~100 kB gzipped) is most of the bundle.
  build: { chunkSizeWarningLimit: 1000 },
});
