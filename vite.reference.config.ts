import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
export default defineConfig({
  build: {
    outDir:'output/kolchi-preview',
    emptyOutDir:false,
    rollupOptions: { input:fileURLToPath(new URL('./kolchi.html',import.meta.url)) },
  },
});
