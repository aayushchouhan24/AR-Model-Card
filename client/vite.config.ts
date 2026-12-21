import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import type { Plugin } from 'vite';

/**
 * MindAR's prod bundle imports deprecated Three.js symbols (sRGBEncoding, LinearEncoding, etc.)
 * that were removed in Three.js r152+. This plugin patches those imports at build time
 * so we can use the latest Three.js without downgrading.
 */
function mindARThreeCompat(): Plugin {
  return {
    name: 'mindar-three-compat',
    transform(code, id) {
      if (!id.includes('mindar-image-three.prod.js')) return null;

      let patched = code;

      /* Map removed symbols to their modern equivalents */
      const replacements: [RegExp, string][] = [
        [/\bsRGBEncoding\b/g, 'SRGBColorSpace'],
        [/\bLinearEncoding\b/g, 'LinearSRGBColorSpace'],
        [/\.outputEncoding\b/g, '.outputColorSpace'],
        [/\.encoding\b/g, '.colorSpace'],
      ];

      for (const [pattern, replacement] of replacements) {
        patched = patched.replace(pattern, replacement);
      }

      return patched !== code ? { code: patched, map: null } : null;
    },
  };
}

// Triggering Vite restart to reload Tailwind plugins
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), mindARThreeCompat()],
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, '../shared'),
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
  optimizeDeps: {
    exclude: ['mind-ar']
  }
});
