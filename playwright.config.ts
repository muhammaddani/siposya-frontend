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
const FE_PORT = 5174;

// Spec yang memakai browser (page). Spec lain murni memanggil API.
const SPEC_UI = /(autentikasi-profil|penugasan-nakes)\.spec\.ts/;

export default defineConfig({
  testDir: './tests',
  testIgnore: ['**/helpers/**'],
  /* Spec saling bergantung pada data yang dibuat berurutan; jangan paralel. */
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
    // Spec API tidak butuh browser, cukup sekali jalan (sebelumnya diulang di 3 browser
    // sehingga data tertulis 3x).
    { name: 'api', testIgnore: SPEC_UI },
    { name: 'ui', testMatch: SPEC_UI, use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: `npm run dev -- --port ${FE_PORT} --strictPort`,
    url: `http://localhost:${FE_PORT}`,
    reuseExistingServer: !process.env.CI,
    env: { VITE_API_URL: `${API_HOST}/api/v1` },
  },
});
