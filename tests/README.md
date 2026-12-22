# E2E SIPOSYA (Playwright)

Spec e2e **membuat, mengubah, dan menghapus data**, dan beberapa spec menjalankan
`artisan` (mis. `sasaran:graduate`). Karena itu e2e selalu dijalankan terhadap BE
**terisolasi** dengan database `posyandu_ilp_e2e`, bukan BE dev (`api-posyandu-ilp.test`).

## Persiapan (sekali)

Di repo BE (`api-posyandu-ilp`):

```bash
cp .env.e2e.example .env.e2e        # isi APP_KEY & kredensial DB; DB_DATABASE harus posyandu_ilp_e2e
php artisan migrate:fresh --seed --env=e2e
```

Pastikan `.env.e2e` benar-benar mengarah ke database e2e sebelum `migrate:fresh`:

```bash
php artisan tinker --env=e2e --execute="echo config('database.connections.pgsql.database');"
```

## Menjalankan

1. Jalankan BE e2e (terminal terpisah, di repo BE):

   ```bash
   php artisan serve --env=e2e --host=127.0.0.1 --port=8001
   ```

2. Jalankan Playwright (di repo FE):

   ```bash
   npx playwright test                 # semua
   npx playwright test --project=api   # 325 kasus melalui API
   npx playwright test --project=ui    # 4 kasus bertag @browser
   npx playwright test --grep "M5A-26 " # satu skenario, termasuk prasyaratnya
   ```

   FE untuk e2e dijalankan otomatis di port **5174** dengan `VITE_API_URL` ke BE e2e,
   sehingga tidak memakai ulang dev server (5173) yang mengarah ke BE dev. Kosongkan port 5174 sebelum menjalankan Playwright karena tes selalu memulai server FE sendiri.

3. Untuk mengulang dari data bersih: `php artisan migrate:fresh --seed --env=e2e`.

## Variabel lingkungan (opsional)

| Variabel | Default | Fungsi |
|---|---|---|
| `E2E_FE_PORT` | `5174` | Port frontend, samakan origin di `CORS_ALLOWED_ORIGINS` backend |
| `E2E_API_HOST` | `http://127.0.0.1:8001` | Server BE e2e |
| `E2E_ARTISAN_ENV` | `e2e` | Nilai `--env` untuk perintah artisan dari spec |
| `E2E_BE_DIR` | `E:\laragon\www\api-posyandu-ilp` | Lokasi repo BE |
| `E2E_PHP_BIN` | PHP 8.3 Laragon | PHP untuk menjalankan artisan |

Semua URL API dan perintah artisan di spec memakai `tests/helpers/e2e.ts`; jangan
menulis URL BE atau path PHP langsung di spec.

## Catatan

- Setiap skenario bisa dipilih dengan `--grep`. Fixture menyiapkan akun, jadwal, dan status awal yang diperlukan. Suite tetap memakai satu worker untuk membatasi beban backend uji.
- Beberapa skenario menggunakan akun atau data dasar dari seeder. Gunakan basis data e2e terisolasi dan mulai putaran penuh dari hasil seeder segar.
- Jadwal MPASI dapat dibuat di bulan mana pun dengan batas satu jadwal per posyandu per triwulan.
- Aturan bisnis yang tidak butuh alur lintas-endpoint diuji di PHPUnit BE
  (`php artisan test` untuk Unit dan Integration, atau `composer test:pgsql` untuk Integration di PostgreSQL).

## Unit test frontend

Jalankan `npm run test:unit` dari repo frontend. Suite ini menguji fungsi tanggal dan umur secara langsung dengan Node.js, tanpa browser, server aplikasi, atau basis data.

## Integrasi frontend dengan API tiruan

Jalankan `npm run test:integration` setelah Chromium Playwright terpasang (`npx playwright install chromium`). Suite ini memulai frontend di port 5184 dan mencegat semua permintaan API dengan fixture. Kalender lintas peran, konfirmasi pendaftaran sasaran, dan tampilan matriks MPASI diperiksa tanpa backend atau basis data.

Suite sistem tetap dilaporkan sebagai 332 skenario *Black Box Testing*.
