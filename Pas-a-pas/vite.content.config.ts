// SPDX-License-Identifier: AGPL-3.0-or-later
import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Gravador que s'injecta a les pàgines: un sol fitxer autònom (IIFE) → extension/recorder.js
export default defineConfig({
  publicDir: false,
  build: {
    outDir: resolve(__dirname, 'extension'),
    emptyOutDir: false,
    sourcemap: false,
    target: 'chrome116',
    lib: {
      entry: resolve(__dirname, 'src/content/recorder.ts'),
      name: 'pasapas_recorder',
      formats: ['iife'],
      fileName: () => 'recorder.js',
    },
  },
});
