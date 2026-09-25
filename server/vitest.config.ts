import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: ['./test/globalSetup.ts'],
    setupFiles: ['./test/setup.ts'],
    // One in-memory MongoDB per worker process keeps suites isolated.
    pool: 'forks',
    testTimeout: 20_000,
    hookTimeout: 120_000,
  },
});
