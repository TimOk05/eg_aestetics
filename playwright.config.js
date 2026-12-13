import { defineConfig } from '@playwright/test';

const port = Number(process.env.EG_TEST_PORT ?? 4199);
const baseURL = `http://127.0.0.1:${port}/eg_aestetics/`;

export default defineConfig({
  testDir: './tests',
  workers: 2,
  use: {
    baseURL,
    browserName: 'chromium',
    reducedMotion: 'reduce',
    launchOptions: { args: ['--enable-unsafe-swiftshader'] }
  },
  webServer: {
    command: 'node scripts/serve.mjs',
    env: { PORT: String(port), DEMO_BUILD: '1' },
    url: baseURL
  }
});
