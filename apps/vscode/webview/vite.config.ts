import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  build: {
    outDir: 'media/dist',
    emptyOutDir: true,
    cssCodeSplit: false,
    rollupOptions: {
      input: {
        library: 'webview/src/library/index.tsx',
        meta: 'webview/src/meta/index.tsx'
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: '[name].js',
        manualChunks(id) {
          if (id.includes('node_modules') || id.includes('/packages/ui/')) {
            return 'shared';
          }
          return undefined;
        },
        assetFileNames: 'styles[extname]'
      }
    }
  }
});
