# Gladi UAT di tampilan HP

Menjalankan ke-35 test case `SIPOSYA-TA/uat/rencana-uat.md` di emulasi HP (Pixel 7, Chromium) sebelum
UAT dengan responden. Tujuannya memastikan setiap test case bisa dijalankan dan hasilnya sesuai harapan
(verifikasi lingkungan uji), bukan menggantikan UAT oleh responden.

Hanya untuk lingkungan e2e terisolasi. Jangan dijalankan ke DB dev, dan jangan bersamaan dengan
sesi lain yang memakai DB e2e.

Langkah:

1. Di `api-posyandu-ilp`: seed ulang DB e2e: `php artisan migrate:fresh --seed --env=e2e --force`.
   Berkas pilihan UAT dipisah per database (`storage/app/uat/<nama DB>/`) dan dipilih ulang otomatis
   bila tidak cocok dengan isi DB, jadi tidak perlu dihapus manual.
2. Nyalakan BE e2e: `php artisan serve --env=e2e --host=127.0.0.1 --port=8001`.
3. Di `web-posyandu-ilp`: `npx playwright test -c playwright.uat.config.ts` (sekitar 10 menit).

Skrip memanggil `php artisan uat:siapkan --env=e2e --json` untuk menyiapkan sesi hari ini dan data
acuan, lalu menjalankan test case berurutan dengan akun tiap peran. Satu test case yang gagal tidak
menghentikan gladi; semuanya dicatat.

Hasil di `UAT_OUT` (default `E:\laragon\www\SIPOSYA-TA\uat\gladi`):
- `hasil-gladi.json`: status Sesuai/Tidak Sesuai, pengamatan, commit BE/FE, akun yang dipakai;
- `<ID test case>.png`: tampilan HP setelah tiap test case;
- berkas ekspor yang diunduh.

Kata sandi akun uji dibaca dari seeder saat dijalankan dan tidak ditulis ke berkas hasil.
