# Pengujian untuk laporan TA

Tiga test case UI dengan screenshot dan catatan pengamatan nyata:
- TC1: pelayanan balita Langkah 1–5;
- TC2: MPASI sekali per triwulan setelah pindah posyandu;
- TC3: ekspor e-PPGBM Format 3.

Skrip ini terpisah dari suite e2e reguler (`tests/`), dan hanya untuk lingkungan e2e terisolasi. Jangan dijalankan ke DB dev.

Langkah menjalankan:

1. Siapkan basis data e2e dengan migrasi dan seeder. Ikuti langkah persiapan di [panduan pengujian](../tests/README.md).
2. Nyalakan BE e2e dengan `php artisan serve --env=e2e --host=127.0.0.1 --port=8001`.
3. Jalankan semua skenario dengan `npx playwright test -c playwright.ta.config.ts`, atau pilih satu dengan `npx playwright test -c playwright.ta.config.ts --grep "TC3 "`.

Hasilnya masuk ke `TA_OUT` (default `E:\laragon\www\SIPOSYA-TA`):
- `TC1-*.png`, `TC2-*.png`, `TC3-*.png`;
- file ekspor `TC3-*.xlsx`;
- `hasil.json` berisi prasyarat, pengamatan, waktu run, dan commit BE/FE.

Template pembanding TC3 dibaca dari `TA_TEMPLATE_MPASI` (default `E:\laragon\www\SIPOSYA-TA\contoh_format_mpasi.xls`).

Skrip `siapkan-data.php` membuat posyandu, petugas, jadwal sesi, dan balita khusus setiap skenario. TC2 menyiapkan evaluasi di posyandu asal pada triwulan yang sama. TC3 mencatat evaluasi pada balita khusus sebelum mengunduh dan memeriksa file ekspor.
