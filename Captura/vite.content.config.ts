// SPDX-License-Identifier: AGPL-3.0-or-later
import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Scripts injectats a la pàgina: un sol fitxer autònom (IIFE) per a cadascun.
//   --mode content → extension/content.js (motor de captura)
//   --mode reader  → extension/reader.js (extracció del document net)
export default defineConfig(({ mode }) => {
  const name = mode === 'reader' ? 'reader' : 'content';
  const entry = mode === 'reader' ? 'src/content/reader.ts' : 'src/content/capture.ts';
  return {
    publicDir: false,
    build: {
      outDir: resolve(__dirname, 'extension'),
      emptyOutDir: false,
      sourcemap: false,
      target: 'chrome116',
      lib: {
        entry: resolve(__dirname, entry),
        name: `captura_${name}`,
        formats: ['iife'],
        fileName: () => `${name}.js`,
      },
    },
  };
});
