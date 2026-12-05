// SPDX-License-Identifier: AGPL-3.0-or-later
import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Pàgines de l'extensió (finestra emergent, editor, document net i biblioteca) i Service Worker.
// Els scripts que s'injecten a les pàgines web es compilen a part (vite.content.config.ts).
export default defineConfig({
  root: resolve(__dirname, 'pages'),
  base: './',
  publicDir: resolve(__dirname, 'public'),
  build: {
    outDir: resolve(__dirname, 'extension'),
    emptyOutDir: true,
    sourcemap: false,
    target: 'chrome116',
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'pages/popup.html'),
        editor: resolve(__dirname, 'pages/editor.html'),
        document: resolve(__dirname, 'pages/document.html'),
        library: resolve(__dirname, 'pages/library.html'),
        welcome: resolve(__dirname, 'pages/welcome.html'),
        background: resolve(__dirname, 'src/background/background.ts'),
      },
      output: {
        entryFileNames: (chunk) => (chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js'),
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});
