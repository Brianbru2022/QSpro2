import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    // loadEnv keeps local developer config available for tooling, but AI keys are no longer injected into the frontend bundle.
    loadEnv(mode, '.', '');
    return {
      root: '.',
      base: './',
      build: {
        outDir: 'dist',
        emptyOutDir: true,
        rollupOptions: {
          output: {
            manualChunks(id) {
              const normalizedId = id.replace(/\\/g, '/');

              if (normalizedId.includes('node_modules')) {
                if (
                  normalizedId.includes('/exceljs')
                ) {
                  return 'excel-vendor';
                }

                if (
                  normalizedId.includes('/jspdf') ||
                  normalizedId.includes('/jspdf-autotable')
                ) {
                  return 'pdf-vendor';
                }

                if (normalizedId.includes('/html2canvas')) {
                  return 'capture-vendor';
                }

                if (
                  normalizedId.includes('/react/') ||
                  normalizedId.includes('/react-dom/') ||
                  normalizedId.includes('/scheduler/')
                ) {
                  return 'react-vendor';
                }

                if (
                  normalizedId.includes('/@tauri-apps/') ||
                  normalizedId.includes('/@tanstack/')
                ) {
                  return 'desktop-vendor';
                }

                if (normalizedId.includes('/@google/genai/')) {
                  return 'ai-vendor';
                }

                if (normalizedId.includes('/lucide-react/')) {
                  return 'ui-vendor';
                }

                if (normalizedId.includes('/dompurify/')) {
                  return 'sanitizer-vendor';
                }
              }
            },
          },
        },
      },
      server: {
        port: 1420,
        strictPort: true,
        host: '127.0.0.1',
        hmr: {
          host: '127.0.0.1',
        },
      },
      clearScreen: false,
      plugins: [react()],
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
