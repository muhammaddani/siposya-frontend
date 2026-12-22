import { defineConfig, devices } from '@playwright/test';

/**
 * Pengujian untuk laporan TA (tests-ta/): 3 test case UI dengan screenshot. Terpisah dari suite
 * e2e reguler; jalankan terhadap BE e2e terisolasi dengan DB seeder segar. Lihat tests-ta/README.md.
 */
const API_HOST = process.env.E2E_API_HOST ?? 'http://127.0.0.1:8001';
const FE_PORT = Number(process.env.E2E_FE_PORT ?? 5174);

export default defineConfig({
  testDir: './tests-ta',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 180_000,
  reporter: 'line',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${FE_PORT}`,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npm run dev -- --port ${FE_PORT} --strictPort`,
    url: `http://localhost:${FE_PORT}`,
    reuseExistingServer: false,
    env: { VITE_API_URL: `${API_HOST}/api/v1` },
  },
});
