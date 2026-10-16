# Pengujian untuk laporan TA

Tiga test case UI dengan screenshot dan catatan pengamatan nyata:
- TC1: pelayanan balita Langkah 1–5;
- TC2: MPASI sekali per triwulan setelah pindah posyandu;
- TC3: ekspor e-PPGBM Format 3.

Skrip ini terpisah dari suite e2e reguler (`tests/`), dan hanya untuk lingkungan e2e terisolasi. Jangan dijalankan ke DB dev.

Langkah menjalankan:

1. Seed ulang DB e2e (wajib, karena skrip memilih data seeder lalu mengubahnya):
   `php artisan migrate:fresh --seed --env=e2e --force` di `api-posyandu-ilp`.
2. Nyalakan BE e2e: `php artisan serve --env=e2e --host=127.0.0.1 --port=8001`.
3. Jalankan: `npx playwright test -c playwright.ta.config.ts`.

Hasilnya masuk ke `TA_OUT` (default `E:\laragon\www\SIPOSYA-TA`):
- `TC1-*.png`, `TC2-*.png`, `TC3-*.png`;
- file ekspor `TC3-*.xlsx`;
- `hasil.json` berisi prasyarat, pengamatan, waktu run, dan commit BE/FE.

Template pembanding TC3 dibaca dari `TA_TEMPLATE_MPASI` (default `E:\laragon\www\SIPOSYA-TA\contoh_format_mpasi.xls`).

Prasyarat (`siapkan-data.php`, lewat tinker e2e):
- memilih sesi mendatang ber-MPASI di triwulan berjalan, lalu menggeser tanggalnya ke hari ini;
- memilih balita TC1 dari posyandu sesi itu, dan balita TC2 yang sudah dievaluasi MPASI triwulan ini di posyandu lain.

Skrip butuh sesi seperti itu di triwulan berjalan. Bila tidak ada, skrip berhenti dengan pesan yang jelas.
