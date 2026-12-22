import { defineConfig } from 'vitest/config';

/**
 * The panel is built into `panel/dist`, which the controller serves at its root.
 * `npm run dev -w panel` proxies the API to a running `npm run factory -- serve`.
 */
export default defineConfig({
  build: { outDir: 'dist', emptyOutDir: true },
  server: { proxy: Object.fromEntries(['/runs', '/components', '/executor', '/demo'].map((path) => [path, 'http://127.0.0.1:4177'])) },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
