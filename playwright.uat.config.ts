import { defineConfig, devices } from '@playwright/test';

/**
 * Gladi UAT (tests-uat/): menjalankan ke-35 test case rencana UAT di tampilan HP terhadap BE e2e
 * terisolasi dengan DB seeder segar. Lihat tests-uat/README.md.
 */
const API_HOST = process.env.E2E_API_HOST ?? 'http://127.0.0.1:8001';
const FE_PORT = 5174;

export default defineConfig({
  testDir: './tests-uat',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 900_000,
  reporter: 'line',
  expect: { timeout: 15_000 },
  use: {
    ...devices['Pixel 7'],
    baseURL: `http://localhost:${FE_PORT}`,
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npm run dev -- --port ${FE_PORT} --strictPort`,
    url: `http://localhost:${FE_PORT}`,
    reuseExistingServer: true,
    env: { VITE_API_URL: `${API_HOST}/api/v1` },
  },
});
