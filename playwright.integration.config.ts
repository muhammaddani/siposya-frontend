import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:5184';

export default defineConfig({
  testDir: './tests-integration',
  workers: 1,
  reporter: 'line',
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    timezoneId: 'Asia/Jakarta',
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5184 --strictPort',
    url: baseURL,
    reuseExistingServer: false,
    env: { VITE_API_URL: baseURL + '/api/v1' },
  },
});
