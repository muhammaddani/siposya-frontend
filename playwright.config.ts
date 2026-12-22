import { defineConfig, devices } from '@playwright/test';

/**
 * E2E SIPOSYA. Spec membuat/mengubah/menghapus data, jadi SELALU dijalankan terhadap
 * BE terisolasi (database posyandu_ilp_e2e), bukan BE dev. Lihat tests/README.md.
 *
 * - E2E_API_HOST : server BE e2e (default http://127.0.0.1:8001)
 * - FE e2e jalan di port 5174 (bukan 5173) dengan VITE_API_URL ke BE e2e, agar tidak
 *   memakai ulang dev server yang mengarah ke BE dev.
 */
const API_HOST = process.env.E2E_API_HOST ?? 'http://127.0.0.1:8001';
const FE_PORT = Number(process.env.E2E_FE_PORT ?? 5174);

// Tag ini menandai kasus yang membuka browser, termasuk di spec yang juga berisi kasus API.
const BROWSER_TAG = /@browser/;

export default defineConfig({
  testDir: './tests',
  testIgnore: ['**/helpers/**'],
  /* Satu worker untuk membatasi beban backend dan laju login pada server e2e. */
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'html',
  use: {
    baseURL: `http://localhost:${FE_PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'api', grepInvert: BROWSER_TAG },
    { name: 'ui', grep: BROWSER_TAG, use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: `npm run dev -- --port ${FE_PORT} --strictPort`,
    url: `http://localhost:${FE_PORT}`,
    reuseExistingServer: false,
    env: { VITE_API_URL: `${API_HOST}/api/v1` },
  },
});
