// SPDX-License-Identifier: AGPL-3.0-or-later
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    root: __dirname,
    include: ['tests/**/*.test.ts'],
    globals: true,
    environment: 'node',
  },
});
