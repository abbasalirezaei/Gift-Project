const { defineConfig } = require('@playwright/test');

const webOrigin = 'http://127.0.0.1:3382';
const apiOrigin = 'http://127.0.0.1:4382';

module.exports = defineConfig({
  testDir: './tests/e2e',
  use: {
    baseURL: webOrigin,
    channel: process.env.GIFT_E2E_BROWSER_CHANNEL || undefined,
    trace: 'retain-on-failure',
  },
  webServer: [
    { command: 'node tests/e2e/api-fixture.cjs', url: apiOrigin + '/api/health' },
    {
      command: 'pnpm --filter @gift/web dev --port 3382',
      url: webOrigin + '/login',
      timeout: 120_000,
      env: { GIFT_API_ORIGIN: apiOrigin, NEXT_PUBLIC_GIFT_API_ORIGIN: apiOrigin },
    },
  ],
});
