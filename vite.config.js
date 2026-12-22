import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [tailwindcss()],
  build: {
    outDir: 'assets',
    emptyOutDir: false,
    manifest: false,
    rolldownOptions: {
      input: {
        'jxe-theme': 'frontend/entrypoints/theme.js',
        base: 'frontend/entrypoints/theme.css',
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'jxe-[name].js',
        assetFileNames: '[name][extname]',
      },
    },
  },
});
