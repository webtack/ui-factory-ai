import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

/** Playwright runs one flow against the real controller with the stub executor (see `e2e/server.ts`). */
const stateFile = join(tmpdir(), `panel-e2e-state.json`);
process.env.E2E_STATE = stateFile;

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.spec.ts',
  timeout: 60_000,
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:4187' },
  webServer: {
    command: 'npm run build && node --experimental-strip-types --disable-warning=ExperimentalWarning e2e/server.ts',
    url: 'http://127.0.0.1:4187/',
    timeout: 120_000,
    reuseExistingServer: false,
    env: { E2E_STATE: stateFile },
  },
});
