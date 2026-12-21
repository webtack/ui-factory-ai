import { defineConfig } from 'vitest/config';

/**
 * Vite serves and builds the demo page from `demo/` into `dist/`.
 * Vitest runs the executor's own unit tests from `src/` in jsdom.
 */
export default defineConfig({
  root: 'demo',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
  test: {
    // The Vite root is `demo/`, but tests live next to the components in `src/`.
    root: '.',
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}', 'demo/**/*.test.ts', 'factory/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
